import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { spawn } from "node:child_process"
import { pluginRoot, getCfg } from "../config/config.js"
import { catalogItems, crops } from "../codex/store.js"

/**
 * 截图识别：调用本地离线 OCR，再把识别文本对齐到图鉴词表。
 * OCR 会把物品名截断或认错一两个字，靠词表做前缀/包含/编辑距离纠错。
 */

const SCRIPT = path.join(pluginRoot, "scripts", "ocr.py")

/** 去掉标点空白，统一小写，便于比对 */
const norm = (s) =>
  String(s || "")
    .replace(/[\s\u00a0·・,，.。:：!！?？~～\-—_/\\|()（）[\]{}「」『』【】《》"'`*+]/g, "")
    .toLowerCase()

let dict = null

/** 图鉴数据热更新后调用，下次识别时重建词表 */
export function resetOcrDict() {
  dict = null
}
function getDict() {
  if (dict) return dict
  const list = []
  for (const c of catalogItems()) if (c.name) list.push({ name: c.name, icon: c.icon || "" })
  for (const c of crops()) {
    for (const v of c.varieties || []) if (v.name) list.push({ name: v.name, icon: v.icon || "" })
  }
  const byNorm = new Map()
  for (const it of list) {
    const k = norm(it.name)
    if (k && !byNorm.has(k)) byNorm.set(k, it)
  }
  dict = { byNorm }
  return dict
}

/** 编辑距离，长度差超过 limit 直接放弃 */
function distance(a, b, limit = 2) {
  if (Math.abs(a.length - b.length) > limit) return limit + 1
  const m = a.length
  const n = b.length
  let prev = Array.from({ length: n + 1 }, (_, j) => j)
  for (let i = 1; i <= m; i++) {
    const cur = [i]
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    prev = cur
  }
  return prev[n]
}

/** 把一段识别文本对到图鉴条目 */
export function matchItem(text) {
  const t = norm(text)
  if (t.length < 2) return null
  const { byNorm } = getDict()

  if (byNorm.has(t)) return { ...byNorm.get(t), how: "exact" }

  // OCR 常把长名字截断，用前缀补全
  for (const [k, v] of byNorm) {
    if (k.length > t.length && k.startsWith(t) && k.length - t.length <= 4) return { ...v, how: "prefix" }
  }
  for (const [k, v] of byNorm) if (k.includes(t)) return { ...v, how: "contains" }

  let best = null
  let bestD = 99
  for (const [k, v] of byNorm) {
    const d = distance(t, k)
    if (d < bestD) {
      bestD = d
      best = v
    }
  }
  if (best && bestD <= 2) return { ...best, how: "fuzzy" }
  return null
}

/** 跑一次 OCR，返回文本段 */
export function runOcr(imagePath) {
  const cfg = getCfg()?.ocr || {}
  const python = cfg.python || "python"
  const outFile = path.join(os.tmpdir(), `planet-ocr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.json`)

  return new Promise((resolve) => {
    let child
    try {
      child = spawn(python, [SCRIPT, imagePath, outFile], { windowsHide: true, stdio: "ignore" })
    } catch (err) {
      resolve({ ok: false, error: `无法启动 OCR：${err.message}` })
      return
    }

    const timer = setTimeout(() => {
      try {
        child.kill()
      } catch {
        /* 忽略 */
      }
    }, cfg.timeout || 90000)

    child.on("error", (err) => {
      clearTimeout(timer)
      resolve({ ok: false, error: `无法启动 OCR：${err.message}（检查 ocr.python 配置）` })
    })
    child.on("close", () => {
      clearTimeout(timer)
      try {
        const data = JSON.parse(fs.readFileSync(outFile, "utf8"))
        fs.unlinkSync(outFile)
        resolve(data)
      } catch {
        resolve({ ok: false, error: "OCR 没有产出结果" })
      }
    })
  })
}

/**
 * 识别一张商店截图，返回 { items, codes, carriers }
 * items 里已去重并按图鉴名对齐
 */
export async function recognizeShop(imagePath) {
  const r = await runOcr(imagePath)
  if (!r.ok) return { ok: false, error: r.error }

  const items = []
  const codes = []
  const seen = new Set()
  const codeRe = /^[A-Z0-9]{6,12}$/

  for (const it of r.items || []) {
    const raw = String(it.text || "").trim()
    if (!raw) continue
    if (/^\d+\s*件$/.test(raw)) continue
    if (codeRe.test(raw.replace(/\s/g, "")) && /\d/.test(raw)) {
      if (!codes.includes(raw)) codes.push(raw)
      continue
    }
    const m = matchItem(raw)
    if (!m || seen.has(m.name)) continue
    seen.add(m.name)
    items.push({ name: m.name, icon: m.icon, emoji: "", how: m.how })
  }

  return { ok: true, elapsed: r.elapsed, items, codes, total: (r.items || []).length }
}
