import fs from "node:fs"
import path from "node:path"
import { pluginRoot } from "../config/config.js"

/**
 * 图鉴数据索引。本地只存文本，图标全部走云端直链。
 *   catalog.json      物品（家具 / 服饰 / 发型等）
 *   creatures.json    生物
 *   recipes.json      菜谱
 *   neighbors.json    友邻
 *   flowers.json      花卉与杂交
 *   crops.json        作物
 *   island-maps.json  星屿地图
 *   ref_starsea.json  星海参考
 */
const DIR = path.join(pluginRoot, "data", "codex")
const cache = new Map()

function load(name) {
  if (cache.has(name)) return cache.get(name)
  let data = null
  try {
    data = JSON.parse(fs.readFileSync(path.join(DIR, `${name}.json`), "utf8"))
  } catch (err) {
    globalThis.logger?.error?.(`[星布谷地] 图鉴数据 ${name}.json 读取失败：${err.message}`)
    data = null
  }
  cache.set(name, data)
  return data
}

const norm = (s) =>
  String(s || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\u00a0]+/g, "")
    .replace(/[「」『』【】《》"'`·・、,，.。:：;；!！?？~～\-—_/\\|()（）[\]{}]/g, "")

/** 精确名 → 条目（懒构建） */
function indexOf(list, key = "name") {
  const map = new Map()
  for (const it of list || []) {
    const k = norm(it[key])
    if (k && !map.has(k)) map.set(k, it)
    for (const a of it.aliases || []) {
      const ka = norm(a)
      if (ka && !map.has(ka)) map.set(ka, it)
    }
  }
  return map
}

let catalogIndex = null
let creatureIndex = null
let recipeIndex = null
let neighborIndex = null
let flowerIndex = null
let cropIndex = null

export function catalogItems() {
  return load("catalog")?.items || []
}
export function creatures() {
  return load("creatures")?.items || []
}
export function recipes() {
  return load("recipes")?.items || []
}
export function neighbors() {
  return load("neighbors")?.items || []
}
export function flowers() {
  return load("flowers")?.flowers || []
}
export function crossbreed() {
  return load("flowers")?.crossbreed || []
}
export function crops() {
  return (load("crops")?.crops || []).map((c) => ({ ...c, name: c.name || c.kind }))
}
export function islandRegions() {
  return load("island-maps")?.regions || []
}
export function starsea() {
  return load("ref_starsea") || {}
}

/** 图鉴总量统计 */
export function codexStats() {
  const cat = load("catalog")
  return {
    catalog: cat?.count || catalogItems().length,
    creatures: load("creatures")?.count || creatures().length,
    recipes: load("recipes")?.count || recipes().length,
    neighbors: load("neighbors")?.count || neighbors().length,
    flowers: load("flowers")?.flowerCount || flowers().length,
    crops: load("crops")?.varietyCount || crops().length,
    categories: (cat?.categories || []).map((c) => ({ name: c.name, count: c.count }))
  }
}

/** 按名称在多个图鉴里找（图鉴/物品/生物/服装 指令用） */
export function findAny(query) {
  const q = norm(query)
  if (!q) return null

  if (!catalogIndex) catalogIndex = indexOf(catalogItems())
  if (!creatureIndex) creatureIndex = indexOf(creatures())
  if (!recipeIndex) recipeIndex = indexOf(recipes())
  if (!neighborIndex) neighborIndex = indexOf(neighbors())
  if (!flowerIndex) flowerIndex = indexOf(flowers())
  if (!cropIndex) cropIndex = indexOf(crops())

  const groups = [
    ["catalog", catalogIndex],
    ["creature", creatureIndex],
    ["recipe", recipeIndex],
    ["neighbor", neighborIndex],
    ["flower", flowerIndex],
    ["crop", cropIndex]
  ]
  for (const [type, map] of groups) {
    const hit = map.get(q)
    if (hit) return { type, entry: hit }
  }
  // 模糊：包含匹配
  for (const [type, map] of groups) {
    for (const [k, v] of map) {
      if (k.includes(q) || q.includes(k)) return { type, entry: v, fuzzy: true }
    }
  }
  return null
}

/** 某类图鉴里模糊搜索多个结果 */
export function searchIn(type, query, limit = 10) {
  const q = norm(query)
  const list =
    type === "catalog" ? catalogItems()
    : type === "creature" ? creatures()
    : type === "recipe" ? recipes()
    : type === "neighbor" ? neighbors()
    : type === "flower" ? flowers()
    : crops()
  if (!q) return list.slice(0, limit)
  const out = []
  for (const it of list) {
    const k = norm(it.name)
    if (k === q) return [it]
    if (k.includes(q)) out.push(it)
    if (out.length >= limit) break
  }
  return out
}

/** 列表指令：按分类过滤 */
export function listBy(type, filter = "") {
  const f = String(filter || "")
  if (type === "creature") {
    const all = creatures()
    if (!f) return all
    return all.filter((c) => String(c.subcategory || "").includes(f) || String(c.creatureType || "").includes(f))
  }
  if (type === "catalog") {
    const all = catalogItems()
    if (!f) return all
    return all.filter((c) => String(c.category || "").includes(f))
  }
  if (type === "recipe") return recipes()
  if (type === "neighbor") return neighbors()
  if (type === "flower") return flowers()
  return []
}

export function reload() {
  cache.clear()
  catalogIndex = creatureIndex = recipeIndex = neighborIndex = flowerIndex = cropIndex = null
}

/**
 * 兑换码：合并两个实时数据源，按 code 去重
 *   1. xinggu 实时接口
 *   2. holyfox 兑换码库
 */
export function allCodes() {
  const map = new Map()
  const add = (list, source, pick) => {
    for (const raw of list || []) {
      const c = pick(raw)
      const k = String(c?.code || "").toUpperCase()
      if (!k || map.has(k)) continue
      map.set(k, { ...c, code: c.code, source })
    }
  }

  add(load("codes")?.items, "实时接口", (c) => ({
    code: c.code,
    reward: c.reward || "",
    scope: c.scope || "",
    expires: String(c.expires || "").slice(0, 10),
    note: c.note || ""
  }))

  add(load("codes-holyfox")?.items, "holyfox", (c) => ({
    code: c.code,
    reward: c.reward || "",
    scope: c.scope || "",
    expires: String(c.expires || "").slice(0, 10),
    note: c.note || ""
  }))


  return [...map.values()]
}

/** 兑换说明 */
export function codeInstructions() {
  return load("codes")?.instructions || ""
}