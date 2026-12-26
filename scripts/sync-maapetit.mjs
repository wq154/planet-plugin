// 同步 MaaPetit 的手册数据（生物 / 作物 / 花卉 / 友邻 / 星海 / 料理）
// 数据来自 GitHub 仓库 architect9331/MaaPetit（AGPL-3.0），只读拉取到本地缓存。
// 策略：优先直连 raw.githubusercontent.com（支持 If-None-Match / 304 跳过与可选 githubProxy），
// 失败再回退 GitHub Contents API，避开匿名 API 每小时 60 次限流。
// 用法：
//   node scripts/sync-maapetit.mjs           只同步有变化的
//   node scripts/sync-maapetit.mjs --force   强制重写
//   node scripts/sync-maapetit.mjs --dry     只看会改什么
import crypto from "node:crypto"
import fs from "node:fs/promises"
import fsSync from "node:fs"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const OUT = path.join(ROOT, "data", "maapetit")
const STATE = path.join(OUT, "sync-state.json")
const REPO = "architect9331/MaaPetit"
const BRANCH = "main"
const UA = "planet-plugin/2.3 (data sync; low rate)"

const args = process.argv.slice(2)
const FORCE = args.includes("--force")
const DRY = args.includes("--dry")

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a)

const FILES = [
  { file: "creatures.json", path: "client/src/data/handbook/creatures.json", label: "生物" },
  { file: "cropDetails.json", path: "client/src/data/handbook/cropDetails.json", label: "作物" },
  { file: "flowerDetails.json", path: "client/src/data/handbook/flowerDetails.json", label: "花卉" },
  { file: "neighbors.json", path: "client/src/data/handbook/neighbors.json", label: "友邻" },
  { file: "starsea.json", path: "client/src/data/handbook/starsea.json", label: "星海" },
  { file: "cookingDetails.json", path: "client/src/data/handbook/cookingDetails.json", label: "料理详情" },
  { file: "cuisine_recipes.json", path: "resource/data/cuisine_recipes.json", label: "料理" },
  { file: "material_prices.json", path: "resource/data/material_prices.json", label: "材料价格" }
]

/** 构造 raw.githubusercontent.com 地址，支持可选 githubProxy 前缀或 {url} 模板 */
export function buildRawUrl(filePath, githubProxy = "") {
  const raw = `https://raw.githubusercontent.com/${REPO}/${BRANCH}/${filePath}`
  const proxy = String(githubProxy || "").trim()
  if (!proxy) return raw
  if (proxy.includes("{url}")) return proxy.replace("{url}", raw)
  return `${proxy.replace(/\/+$/, "")}/${raw}`
}

async function resolveGithubProxy() {
  const envProxy = String(process.env.GITHUB_PROXY || "").trim()
  if (envProxy) return envProxy
  try {
    const { getCfg } = await import("../src/config/config.js")
    return String(getCfg()?.sync?.githubProxy || "").trim()
  } catch {
    return ""
  }
}

async function fetchWithEtag(url, { etag = "", retries = 2, timeout = 25000, fetchImpl = fetch } = {}) {
  for (let i = 0; i <= retries; i++) {
    const ac = new AbortController()
    const timer = setTimeout(() => ac.abort(), timeout)
    try {
      const headers = { "User-Agent": UA, Accept: "*/*" }
      if (etag) headers["If-None-Match"] = etag
      const r = await fetchImpl(url, { headers, signal: ac.signal })
      if (r.status === 304) {
        return { notModified: true, etag: r.headers?.get?.("etag") || etag, text: "" }
      }
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      return { notModified: false, etag: r.headers?.get?.("etag") || "", text: await r.text() }
    } catch (err) {
      if (i === retries) throw err
      await new Promise((res) => setTimeout(res, 1200 * (i + 1)))
    } finally {
      clearTimeout(timer)
    }
  }
}

/**
 * 优先请求 raw.githubusercontent.com（支持 ETag/304 与 githubProxy），
 * 失败再回退 GitHub Contents API。
 */
export async function fetchMaaFile(filePath, { etag = "", githubProxy = "", fetchImpl = fetch, retries = 2 } = {}) {
  const rawUrl = buildRawUrl(filePath, githubProxy)
  try {
    return await fetchWithEtag(rawUrl, { etag, retries, fetchImpl })
  } catch {
    const apiUrl = `https://api.github.com/repos/${REPO}/contents/${filePath}?ref=${BRANCH}`
    const res = await fetchWithEtag(apiUrl, { etag, retries: Math.min(retries, 1), fetchImpl })
    if (res.notModified) return res
    const j = JSON.parse(res.text)
    if (j?.content) {
      return {
        notModified: false,
        etag: res.etag,
        text: Buffer.from(j.content, "base64").toString("utf8")
      }
    }
    throw new Error("接口未返回 content")
  }
}

const sha256 = (text) => crypto.createHash("sha256").update(text).digest("hex")

async function readState() {
  try {
    return JSON.parse(await fs.readFile(STATE, "utf8"))
  } catch {
    return { files: {}, updatedAt: "" }
  }
}

async function main() {
  const state = await readState()
  const githubProxy = await resolveGithubProxy()
  await fs.mkdir(OUT, { recursive: true })

  let changed = 0
  let ok = 0
  let failed = 0
  const summary = []

  for (const job of FILES) {
    try {
      const prev = state.files?.[job.file]
      const localPath = path.join(OUT, job.file)
      const hasLocal = fsSync.existsSync(localPath)
      const useEtag = !FORCE && hasLocal ? prev?.etag || "" : ""

      const res = await fetchMaaFile(job.path, { etag: useEtag, githubProxy })
      if (res.notModified) {
        ok++
        if (res.etag && res.etag !== prev?.etag) {
          state.files = { ...(state.files || {}), [job.file]: { ...prev, etag: res.etag } }
        }
        log(`= ${job.label} 未变化（304），跳过`)
        summary.push(`${job.label} 未变`)
        continue
      }

      const text = res.text
      const hash = sha256(text)
      if (!FORCE && hasLocal && prev?.sha256 === hash) {
        ok++
        if (res.etag && res.etag !== prev?.etag) {
          state.files = { ...(state.files || {}), [job.file]: { ...prev, etag: res.etag } }
        }
        log(`= ${job.label} 未变化，跳过`)
        summary.push(`${job.label} 未变`)
        continue
      }

      if (DRY) {
        log(`[dry] 会写入 ${job.file}（${text.length} 字节）`)
      } else {
        await fs.writeFile(localPath, text, "utf8")
      }
      state.files = {
        ...(state.files || {}),
        [job.file]: { sha256: hash, bytes: text.length, etag: res.etag || "" }
      }
      changed++
      ok++
      log(`✓ ${job.label} 已更新（${(text.length / 1024).toFixed(0)}KB）`)
      summary.push(`${job.label} 更新`)
    } catch (err) {
      failed++
      log(`✗ ${job.label} 同步失败：${err.message}`)
      summary.push(`${job.label} 失败`)
    }
    await new Promise((r) => setTimeout(r, 300))
  }

  if (!DRY && ok > 0) {
    state.updatedAt = new Date().toISOString()
    state.changed = changed
    await fs.writeFile(STATE, JSON.stringify(state, null, 1), "utf8")
  }

  log(`完成：${changed} 个文件有更新`)
  console.log(summary.join(" | "))
  if (ok === 0 && failed > 0) {
    throw new Error(`全部 ${failed} 个文件同步失败`)
  }
  return changed
}

export { main as syncMaapetit }

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    await main()
  } catch (err) {
    log(`✗ ${err.message}`)
    process.exitCode = 1
  }
}
