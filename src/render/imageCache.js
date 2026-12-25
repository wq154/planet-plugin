import crypto from "node:crypto"
import fs from "node:fs/promises"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { pluginRoot } from "../config/config.js"

const DEFAULT_DIR = path.join(pluginRoot, "data", "img-cache")
const DEFAULT_TTL_MS = 30 * 24 * 3600 * 1000 // 30 天
const DEFAULT_TIMEOUT_MS = 3000             // 单图短超时，避免死链拖垮整张卡片
const DEFAULT_MAX_FILE_BYTES = 5 * 1024 * 1024
const DEFAULT_MAX_FILES = 2000
const DEFAULT_MAX_BYTES = 200 * 1024 * 1024
const PRUNE_INTERVAL_MS = 3600 * 1000
const UA = "planet-plugin/2.3 (image-cache)"

const ALLOWED_EXT = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".avif"])
const CONTENT_EXT = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/svg+xml": ".svg",
  "image/avif": ".avif"
}

const inflight = new Map()
let lastPruneAt = 0

/** 根据 URL 生成确定性缓存文件名 */
export function cacheKeyFor(url) {
  const hash = crypto.createHash("sha256").update(String(url)).digest("hex").slice(0, 32)
  let ext = ""
  try {
    const parsed = new URL(url)
    const rawExt = path.extname(parsed.pathname || "").toLowerCase()
    if (ALLOWED_EXT.has(rawExt)) ext = rawExt
  } catch {
    /* 忽略异常 URL */
  }
  return `${hash}${ext || ".img"}`
}

function decodeHtmlAttr(s) {
  return String(s || "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
}

/**
 * 确保单张外链图片已缓存到本地。
 *  - 命中未过期且非空的本地文件直接返回
 *  - 未命中时以短超时拉取并原子落盘（tmp + rename）
 *  - 失败时静默返回 { ok: false }，调用方自动回退原链
 */
export async function ensureCachedImage(
  url,
  {
    cacheDir = DEFAULT_DIR,
    ttlMs = DEFAULT_TTL_MS,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    maxFileBytes = DEFAULT_MAX_FILE_BYTES,
    fetchImpl = fetch,
    now = () => Date.now()
  } = {}
) {
  const cleanUrl = String(url || "").trim()
  if (!/^https?:\/\//i.test(cleanUrl)) {
    return { ok: false, reason: "unsupported-scheme" }
  }

  const filePath = path.join(cacheDir, cacheKeyFor(cleanUrl))
  try {
    const st = await fs.stat(filePath)
    if (st.isFile() && st.size > 0 && now() - st.mtimeMs < ttlMs) {
      return { ok: true, path: filePath, cached: true }
    }
  } catch {
    /* 未命中缓存 */
  }

  const inflightKey = `${cacheDir}::${cleanUrl}`
  if (inflight.has(inflightKey)) return inflight.get(inflightKey)

  const job = (async () => {
    const ac = new AbortController()
    const timer = setTimeout(() => ac.abort(), timeoutMs)
    let tmpFile = ""
    try {
      const r = await fetchImpl(cleanUrl, {
        headers: { "User-Agent": UA, Accept: "image/*,*/*;q=0.8" },
        signal: ac.signal
      })
      if (!r.ok) return { ok: false, reason: `http-${r.status}` }

      const ct = String(r.headers?.get?.("content-type") || "").split(";")[0].trim().toLowerCase()
      if (ct && !ct.startsWith("image/") && ct !== "application/octet-stream") {
        return { ok: false, reason: `non-image:${ct}` }
      }

      const buf = Buffer.from(await r.arrayBuffer())
      if (!buf.length || buf.length > maxFileBytes) {
        return { ok: false, reason: buf.length ? "too-large" : "empty" }
      }

      // 若 URL 无有效扩展名但响应带 image/* Content-Type，保留确定性路径（Puppeteer 会按内容嗅探）
      await fs.mkdir(cacheDir, { recursive: true })
      const suffix = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      tmpFile = `${filePath}.${suffix}.tmp`
      await fs.writeFile(tmpFile, buf)
      await fs.rename(tmpFile, filePath)
      tmpFile = ""
      return { ok: true, path: filePath, cached: false, extHint: CONTENT_EXT[ct] || "" }
    } catch (err) {
      return { ok: false, reason: err?.name === "AbortError" ? "timeout" : (err?.message || "fetch-error") }
    } finally {
      clearTimeout(timer)
      if (tmpFile) {
        await fs.unlink(tmpFile).catch(() => {})
      }
      inflight.delete(inflightKey)
    }
  })()

  inflight.set(inflightKey, job)
  return job
}

/** 清理过期或超出文件数/总容量上限的缓存（按 mtime 从旧到新淘汰） */
export async function pruneImageCache(
  cacheDir = DEFAULT_DIR,
  {
    maxFiles = DEFAULT_MAX_FILES,
    maxBytes = DEFAULT_MAX_BYTES,
    ttlMs = DEFAULT_TTL_MS,
    now = () => Date.now()
  } = {}
) {
  let names
  try {
    names = await fs.readdir(cacheDir)
  } catch {
    return { removed: 0, kept: 0 }
  }

  const t = now()
  const entries = []
  let removed = 0

  for (const name of names) {
    if (name.endsWith(".tmp")) continue
    const full = path.join(cacheDir, name)
    try {
      const st = await fs.stat(full)
      if (!st.isFile()) continue
      if (t - st.mtimeMs >= ttlMs || st.size === 0) {
        await fs.unlink(full).catch(() => {})
        removed++
      } else {
        entries.push({ full, size: st.size, mtimeMs: st.mtimeMs })
      }
    } catch {
      /* 忽略并发删除 */
    }
  }

  // 按最旧优先淘汰，直到同时满足文件数和总字节数上限
  entries.sort((a, b) => a.mtimeMs - b.mtimeMs)
  let totalBytes = entries.reduce((sum, e) => sum + e.size, 0)
  let start = 0
  while (start < entries.length && (entries.length - start > maxFiles || totalBytes > maxBytes)) {
    const victim = entries[start++]
    await fs.unlink(victim.full).catch(() => {})
    totalBytes -= victim.size
    removed++
  }

  return { removed, kept: entries.length - start }
}

/**
 * 扫描 HTML 中的 <img src="https?://...">，按需并发拉取到本地缓存并替换为 file:// URL。
 * 拉取失败/超时的图片保留原链，不影响卡片正常渲染。
 */
export async function localizeHtmlImages(
  html,
  {
    cacheDir = DEFAULT_DIR,
    ttlMs = DEFAULT_TTL_MS,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    concurrency = 6,
    fetchImpl = fetch,
    now = () => Date.now(),
    skipPrune = false
  } = {}
) {
  const input = String(html || "")
  const imgRe = /(<img\b[^>]*?\bsrc=)(["'])(https?:\/\/[^"']+)\2/gi
  const rawUrls = new Set()
  for (const m of input.matchAll(imgRe)) {
    rawUrls.add(m[3])
  }
  if (!rawUrls.size) return input

  const queue = [...rawUrls]
  const replacements = new Map()
  let downloaded = 0
  const workers = Math.min(Math.max(1, concurrency), queue.length)

  await Promise.all(
    Array.from({ length: workers }, async () => {
      while (queue.length) {
        const raw = queue.shift()
        const decoded = decodeHtmlAttr(raw)
        const res = await ensureCachedImage(decoded, { cacheDir, ttlMs, timeoutMs, fetchImpl, now })
        if (res.ok && res.path) {
          replacements.set(raw, pathToFileURL(res.path).href)
          if (!res.cached) downloaded++
        }
      }
    })
  )

  if (!skipPrune && downloaded > 0 && now() - lastPruneAt >= PRUNE_INTERVAL_MS) {
    lastPruneAt = now()
    pruneImageCache(cacheDir, { ttlMs, now }).catch(() => {})
  }

  if (!replacements.size) return input
  return input.replace(imgRe, (full, prefix, quote, rawUrl) => {
    const local = replacements.get(rawUrl)
    return local ? `${prefix}${quote}${local}${quote}` : full
  })
}
