import fs from "node:fs"
import path from "node:path"
import { pluginRoot } from "../config/config.js"
import { gameDay } from "./time.js"

/**
 * 本地商店库
 * 官方没有格连商店接口，靠截图识别。识别结果按星空码存下来，
 * 同一星空码多次识别只累加新物品（同名去重）。
 * 商店每天刷新，所以每天 6 点清掉前一天的数据。
 */
const FILE = path.join(pluginRoot, "data", "shops.json")

// 游戏日按北京时间 06:00 切换（不能用 UTC 日期，会在北京时间 08:00 才换天）
const today = () => gameDay()

export function loadShops() {
  try {
    const db = JSON.parse(fs.readFileSync(FILE, "utf8"))
    return db && typeof db === "object" ? db : {}
  } catch {
    return {}
  }
}

export function saveShops(db) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true })
  fs.writeFileSync(FILE, JSON.stringify(db, null, 1), "utf8")
}

const norm = (s) =>
  String(s || "")
    .replace(/[\s\u00a0·・]/g, "")
    .toLowerCase()

/**
 * 写入一次识别结果
 * @returns {{added:number, addedItems:Array<{name:string,icon:string}>, total:number, replaced:boolean}}
 */
export function upsertShop(starCode, { qq = "", nickname = "", items = [], codes = [] } = {}) {
  const code = String(starCode || "").trim().toUpperCase()
  if (!code) return { added: 0, addedItems: [], total: 0, replaced: false }

  const db = loadShops()
  const day = today()
  const prev = db[code]
  // 跨天了就重来
  const fresh = !prev || prev.date !== day

  const base = fresh ? [] : prev.items || []
  const seen = new Set(base.map((i) => norm(i.name)))
  const merged = [...base]
  const addedItems = []

  for (const it of items) {
    const name = String(it?.name || "").trim()
    if (!name) continue
    const k = norm(name)
    if (seen.has(k)) continue
    seen.add(k)
    const rec = { name, icon: it.icon || "" }
    merged.push(rec)
    addedItems.push(rec)
  }

  db[code] = {
    starCode: code,
    qq: String(qq || prev?.qq || ""),
    nickname: nickname || prev?.nickname || "",
    date: day,
    updatedAt: new Date().toISOString(),
    items: merged,
    codes: [...new Set([...(fresh ? [] : prev?.codes || []), ...codes])].slice(0, 20)
  }
  saveShops(db)
  return { added: addedItems.length, addedItems, total: merged.length, replaced: fresh }
}

/** 取所有本地识别记录 */
export function listShops() {
  const db = loadShops()
  return Object.values(db)
    .filter((s) => s && Array.isArray(s.items) && s.items.length)
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
}

/**
 * 清理：删掉不是今天的记录
 * @returns {number} 删掉的条数
 */
export function pruneShops() {
  const db = loadShops()
  const day = today()
  let removed = 0
  for (const [code, s] of Object.entries(db)) {
    if (!s || s.date !== day) {
      delete db[code]
      removed++
    }
  }
  if (removed) saveShops(db)
  return removed
}

/** 某个星空码的记录 */
export function getShop(starCode) {
  const db = loadShops()
  return db[String(starCode || "").trim().toUpperCase()] || null
}

/** 把本地记录转成商店分组结构 */
export function localGroups() {
  return listShops().map((s) => ({
    code: s.starCode,
    author: s.nickname || "",
    items: s.items.map((i) => ({ name: i.name, count: 1, icon: i.icon, emoji: "📦" })),
    local: true,
    updatedAt: s.updatedAt
  }))
}
