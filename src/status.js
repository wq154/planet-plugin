import fs from "node:fs"
import path from "node:path"
import { pluginRoot } from "./config/config.js"
import { codexStats } from "./codex/store.js"
import { mpStats } from "./maapetit/store.js"

function readJson(rel, fallback) {
  try {
    return JSON.parse(fs.readFileSync(path.join(pluginRoot, rel), "utf8")) || fallback
  } catch {
    return fallback
  }
}

function fmtCst(iso) {
  const ms = Date.parse(String(iso || ""))
  if (!Number.isFinite(ms)) return "—"
  const cst = new Date(ms + 8 * 3600 * 1000)
  return cst.toISOString().replace("T", " ").slice(0, 16)
}

function ageHours(iso, now) {
  const ms = Date.parse(String(iso || ""))
  if (!Number.isFinite(ms)) return null
  return Math.max(0, Math.floor((now - ms) / 3600000))
}

function ageText(hours) {
  if (hours === null) return "未知"
  if (hours < 1) return "不到 1 小时前"
  if (hours < 24) return `${hours} 小时前`
  return `${Math.floor(hours / 24)} 天前`
}

export function getDataStatus(now = Date.now()) {
  const codexState = readJson("data/codex/sync-state.json", {})
  const mpState = readJson("data/maapetit/sync-state.json", {})
  const codes = readJson("data/codex/codes.json", { items: [] })
  const holyfox = readJson("data/codex/codes-holyfox.json", { items: [] })
  let stats = null
  let mp = null
  try {
    stats = codexStats()
  } catch {
    stats = null
  }
  try {
    mp = mpStats()
  } catch {
    mp = null
  }
  return {
    now,
    codex: {
      versions: codexState.versions || {},
      updatedAt: codexState.updatedAt || "",
      changed: Number(codexState.changed || 0),
      hours: ageHours(codexState.updatedAt, now)
    },
    maapetit: {
      updatedAt: mpState.updatedAt || "",
      files: Object.keys(mpState.files || {}),
      hours: ageHours(mpState.updatedAt, now)
    },
    codes: {
      xinggu: Array.isArray(codes.items) ? codes.items.length : 0,
      holyfox: Array.isArray(holyfox.items) ? holyfox.items.length : 0
    },
    stats,
    mp
  }
}

export function formatDataStatus(s) {
  if (!s) return "【数据状态】暂时无法读取。"
  const v = s.codex?.versions || {}
  const lines = ["【星布谷地数据状态】"]
  const ver = [v.recipes && `菜谱 ${v.recipes}`, v.neighbors && `友邻 ${v.neighbors}`, v.flowers && `花卉 ${v.flowers}`, v.starsea && `星屿 ${v.starsea}`]
    .filter(Boolean)
    .join(" · ")
  lines.push(`xinggu 快照：${fmtCst(s.codex?.updatedAt)}（${ageText(s.codex?.hours)}）`)
  if (ver) lines.push(`  版本：${ver}`)
  if (s.stats) {
    lines.push(
      `  图鉴：物品 ${s.stats.catalog} · 生物 ${s.stats.creatures} · 菜谱 ${s.stats.recipes} · 友邻 ${s.stats.neighbors} · 花卉 ${s.stats.flowers}`
    )
  }
  if (s.mp) {
    lines.push(`MaaPetit：${fmtCst(s.maapetit?.updatedAt)}（${ageText(s.maapetit?.hours)}）`)
    lines.push(`  数据：作物 ${s.mp.crops} · 料理 ${s.mp.recipes} · 星屿 ${s.mp.islets} · 邻友 ${s.mp.neighbors}`)
  } else {
    lines.push("MaaPetit：未导入（首次安装会在后台同步）")
  }
  lines.push(`兑换码快照：xinggu ${s.codes?.xinggu ?? 0} 条 · holyfox ${s.codes?.holyfox ?? 0} 条`)
  const stale = (s.codex?.hours ?? 0) > 36 || (s.maapetit?.hours ?? 0) > 36
  lines.push("")
  lines.push(stale ? "提示：数据已超过 36 小时未更新，可发 p同步数据（管理员）。" : "数据较新。")
  return lines.join("\n")
}
