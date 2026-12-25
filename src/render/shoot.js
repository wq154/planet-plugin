import fs from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { pluginRoot, getCfg } from "../config/config.js"
import { localizeHtmlImages } from "./imageCache.js"

const TEMP_DIR = path.join(process.cwd(), "temp", "planet-plugin-src")
let rendererPromise = null

const log = (level, msg) => globalThis.logger?.[level]?.(`[星布谷地] ${msg}`)

/** 懒加载宿主渲染器（优先用 Yunzai 自己的 puppeteer，避免重复安装 Chromium） */
async function getRenderer() {
  if (rendererPromise) return rendererPromise
  rendererPromise = (async () => {
    // 插件根是 <Yunzai>/plugins/planet-plugin，所以 ../../lib 就是宿主的 lib
    const candidates = [
      path.join(pluginRoot, "..", "..", "lib", "puppeteer", "puppeteer.js"),
      path.join(process.cwd(), "lib", "puppeteer", "puppeteer.js")
    ]
    for (const file of candidates) {
      try {
        if (!fs.existsSync(file)) continue
        const mod = await import(pathToFileURL(file).href)
        if (mod.default) return mod.default
      } catch (err) {
        log("error", `渲染器加载失败(${file})：${err.message}`)
      }
    }
    log("error", "没有找到宿主的 lib/puppeteer/puppeteer.js，出图将回退纯文本")
    return null
  })()
  return rendererPromise
}

function withTimeout(promise, ms) {
  if (!ms) return promise
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`渲染超时 ${ms}ms`)), ms)
    promise.then(
      (v) => { clearTimeout(timer); resolve(v) },
      (e) => { clearTimeout(timer); reject(e) }
    )
  })
}

/**
 * HTML → PNG Buffer
 * @param {string} html 完整 HTML
 * @param {object} opts { tag, timeout, scale }
 * @returns {Promise<{ok:boolean, buffer?:Buffer, reason?:string}>}
 */
export async function shoot(html, opts = {}) {
  const cfg = getCfg().render || {}
  if (cfg.enabled === false) return { ok: false, reason: "render-disabled" }

  const renderer = await getRenderer()
  if (!renderer) return { ok: false, reason: "renderer-unavailable" }

  const tag = String(opts.tag || "card").replace(/[^\w-]/g, "").slice(0, 24)
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  const saveId = `planet-${tag}-${stamp}`

  try {
    fs.mkdirSync(TEMP_DIR, { recursive: true })
  } catch (err) {
    log("error", `临时目录创建失败：${err.message}`)
    return { ok: false, reason: "temp-dir" }
  }

  const tmpFile = path.join(TEMP_DIR, `${saveId}.html`)
  try {
    let finalHtml = html
    if (cfg.imageCache !== false && opts.imageCache !== false) {
      try {
        finalHtml = await localizeHtmlImages(html, {
          timeoutMs: Number(cfg.imageCacheTimeout || 3000)
        })
      } catch (err) {
        log("warn", `图标缓存跳过(${tag})：${err.message}`)
      }
    }
    fs.writeFileSync(tmpFile, finalHtml, "utf8")
    const timeout = Number(opts.timeout || cfg.timeout || 15000)
    // 注意：宿主 lib/puppeteer/puppeteer.js 的 screenshot() 会把结果包成 segment，
    // 这里要的是原始 Buffer，所以走渲染器实例的 render()（= Puppeteer.screenshot）。
    const fn = typeof renderer.render === "function" ? renderer.render : renderer.screenshot
    const shot = fn.call(renderer, saveId, {
      tplFile: tmpFile.replace(/\\/g, "/"),
      saveId,
      imgType: "png",
      quality: 96,
      deviceScaleFactor: Number(opts.scale || cfg.scale || 2),
      omitBackground: false
    })
    const ret = await withTimeout(Promise.resolve(shot), timeout)
    const buffer = Array.isArray(ret) ? ret[0] : ret
    if (!buffer || !buffer.length) return { ok: false, reason: "empty-buffer" }
    return { ok: true, buffer }
  } catch (err) {
    log("error", `出图失败(${tag})：${err.message}`)
    return { ok: false, reason: err.message }
  } finally {
    try { fs.unlinkSync(tmpFile) } catch { /* 清理失败不影响结果 */ }
  }
}

/** 出图缓存（同 HTML 24h 内复用），默认关闭 */
const cache = new Map()
export function cacheGet(key) {
  const hit = cache.get(key)
  if (!hit) return null
  if (Date.now() - hit.at > 24 * 3600 * 1000) {
    cache.delete(key)
    return null
  }
  return hit.buffer
}
export function cacheSet(key, buffer) {
  if (!buffer) return
  if (cache.size > 60) cache.delete(cache.keys().next().value)
  cache.set(key, { buffer, at: Date.now() })
}
