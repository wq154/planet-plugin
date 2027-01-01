import fs from "node:fs"
import path from "node:path"
import { pluginRoot } from "../config/config.js"
import { mpReady, mpRecipeList, mpRecipeToEntry } from "../starvale/store.js"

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
const LOCAL_CODES_FILE = path.join(pluginRoot, "data", "codes-local.json")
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

/** 查询容错：允许花名里一两个字的顺序/错字误差 */
function editDistance(a, b) {
  const m = a.length
  const n = b.length
  if (!m) return n
  if (!n) return m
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

function familyMatcher(query) {
  const q = norm(query)
  const familyFlowers = new Map()
  for (const f of flowers()) {
    const family = String(f.family || "").trim()
    if (!family) continue
    if (!familyFlowers.has(family)) familyFlowers.set(family, [])
    if (f.name) familyFlowers.get(family).push(f.name)
  }
  const qNoFlower = q.endsWith("花") ? q.slice(0, -1) : q
  return (family) => {
    if (!q) return true
    const names = [family, ...(familyFlowers.get(family) || [])]
    const keys = qNoFlower && qNoFlower !== q ? [q, qNoFlower] : [q]
    for (const key of keys) {
      if (names.some((name) => norm(name).includes(key))) return true
    }
    if (q.length >= 4) {
      for (const name of names) {
        const n = norm(name)
        if (n && editDistance(q, n) <= 2) return true
      }
    }
    return false
  }
}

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
let recipeIndexMpReady = false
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
  return (load("recipes")?.items || []).filter((r) => r && typeof r.name === "string" && r.name.trim())
}
/** 图鉴菜谱 + StarVale 补充菜谱（按归一化名去重） */
export function allRecipes() {
  const ours = recipes()
  const names = new Set(ours.map((r) => norm(r.name)).filter(Boolean))
  const extra = mpRecipeList()
    .filter((r) => {
      const k = norm(r?.name)
      if (!k || names.has(k)) return false
      names.add(k)
      return true
    })
    .map((r) => mpRecipeToEntry(r))
    .filter(Boolean)
  return [...ours, ...extra]
}
export function neighbors() {
  return load("neighbors")?.items || []
}

/** 按菜名查菜谱：先精确/包含，再容忍少量错字 */
export function findRecipeByName(query) {
  const q = norm(query)
  if (!q) return null
  const all = allRecipes()
  const exact = all.find((r) => norm(r.name) === q)
  if (exact) return { entry: exact, how: "exact" }
  const partial = all.find((r) => norm(r.name).includes(q))
  if (partial) return { entry: partial, how: "partial" }
  if (q.length >= 4) {
    let best = null
    let bestD = 99
    for (const r of all) {
      const n = norm(r.name)
      const d = editDistance(q, n)
      if (d < bestD) {
        bestD = d
        best = r
      }
    }
    if (best && bestD <= 2) return { entry: best, how: "fuzzy" }
  }
  return null
}
export function flowers() {
  return load("flowers")?.flowers || []
}
export function crossbreed() {
  return load("flowers")?.crossbreed || []
}
/** 查某朵花的杂交路线：{ from: 由此配方产出, into: 作为亲本参与 } */
export function flowerCrossbreeds(name) {
  const q = norm(name)
  if (!q) return { from: [], into: [] }
  const from = []
  const into = []
  for (const c of crossbreed()) {
    if (norm(c.result) === q) from.push(c)
    if (norm(c.parent1) === q || norm(c.parent2) === q) into.push(c)
  }
  return { from, into }
}
/**
 * 花卉杂交全图数据：按花系分组。
 * @param {string} familyQuery 花系关键词，为空返回全部花系
 */
export function flowerChart(familyQuery = "") {
  const matchFamily = familyMatcher(familyQuery)
  const map = new Map()
  for (const c of crossbreed()) {
    const family = String(c.family || "其他").trim() || "其他"
    if (!matchFamily(family)) continue
    if (!map.has(family)) map.set(family, { family, flowers: new Set(), recipes: [] })
    map.get(family).recipes.push({ ...c })
  }
  const meta = new Map()
  for (const f of flowers()) {
    if (f.name) meta.set(f.name, { icon: f.icon || "", grade: f.grade || "" })
  }
  for (const f of flowers()) {
    const family = String(f.family || "").trim()
    if (!family || !map.has(family)) continue
    if (f.name) map.get(family).flowers.add(f.name)
  }
  return [...map.values()]
    .map((g) => ({
      family: g.family,
      flowers: [...g.flowers].sort((a, b) => a.localeCompare(b, "zh-CN")),
      meta: Object.fromEntries([...g.flowers].map((name) => [name, meta.get(name) || { icon: "", grade: "" }])),
      recipes: g.recipes.sort((a, b) => {
        const grade = String(a.grade || "").localeCompare(String(b.grade || ""))
        return grade || String(a.result || "").localeCompare(String(b.result || ""), "zh-CN")
      })
    }))
    .sort((a, b) => a.family.localeCompare(b.family, "zh-CN"))
}

/** 查询花系本身，即使该花系没有杂交配方 */
export function flowerFamily(familyQuery = "") {
  const matchFamily = familyMatcher(familyQuery)
  const families = [...new Set([
    ...flowers().map((f) => String(f.family || "").trim()),
    ...crossbreed().map((c) => String(c.family || "").trim())
  ])].filter(Boolean)
  const family = families.find(matchFamily)
  if (!family) return null
  return {
    family,
    flowers: flowers().filter((f) => String(f.family || "").trim() === family),
    recipes: crossbreed().filter((c) => String(c.family || "").trim() === family)
  }
}
export function crops() {
  return (load("crops")?.crops || []).map((c) => ({
    ...c,
    name: c.name || c.kind,
    icon: c.icon || c.varieties?.find((v) => v.variant === "普通")?.icon || c.varieties?.[0]?.icon || ""
  }))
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

function getIndex(type) {
  if (type === "creature") return (creatureIndex ||= indexOf(creatures()))
  if (type === "recipe") {
    const ready = mpReady()
    if (!recipeIndex || recipeIndexMpReady !== ready) {
      recipeIndex = indexOf(allRecipes())
      recipeIndexMpReady = ready
    }
    return recipeIndex
  }
  if (type === "flower") return (flowerIndex ||= indexOf(flowers()))
  if (type === "crop") return (cropIndex ||= indexOf(crops()))
  if (type === "neighbor") return (neighborIndex ||= indexOf(neighbors()))
  return (catalogIndex ||= indexOf(catalogItems()))
}

function matchInGroups(groups, q) {
  // 1) 精确匹配
  for (const [type, map] of groups) {
    const hit = map.get(q)
    if (hit) return { type, entry: hit }
  }
  // 2) 目标名包含查询词
  for (const [type, map] of groups) {
    for (const [k, v] of map) {
      if (k.includes(q)) return { type, entry: v, fuzzy: true }
    }
  }
  // 3) 查询词包含目标名
  for (const [type, map] of groups) {
    for (const [k, v] of map) {
      if (q.includes(k)) return { type, entry: v, fuzzy: true }
    }
  }
  // 4) 少量错字：长词允许 2 个字误差，3~4 字允许 1 个
  if (q.length >= 3) {
    const max = q.length >= 5 ? 2 : 1
    let best = null
    let bestD = max + 1
    for (const [type, map] of groups) {
      for (const [k, v] of map) {
        if (!k || Math.abs(k.length - q.length) > max) continue
        const d = editDistance(q, k)
        if (d < bestD) {
          bestD = d
          best = { type, entry: v, fuzzy: true }
        }
      }
    }
    if (best) return best
  }
  return null
}

/** 按指定类型查找；catalog 支持 categories 过滤 */
export function findByType(type, query, { categories } = {}) {
  const q = norm(query)
  if (!q) return null
  const map =
    type === "catalog" && Array.isArray(categories) && categories.length
      ? indexOf(catalogItems().filter((c) => categories.includes(c.category)))
      : getIndex(type)
  let hit = matchInGroups([[type, map]], q)
  // 花名常被写成「百合花」「大花马齿苋花」，去掉末尾“花”再找花系里的具体花
  if (!hit && type === "flower" && q.endsWith("花") && q.length > 1) {
    hit = matchInGroups([[type, map]], q.slice(0, -1))
  }
  return hit
}

/** 按名称在多个图鉴里找（专门图鉴优先于通用 catalog） */
export function findAny(query) {
  const q = norm(query)
  if (!q) return null

  const groups = [
    ["creature", getIndex("creature")],
    ["recipe", getIndex("recipe")],
    ["flower", getIndex("flower")],
    ["crop", getIndex("crop")],
    ["neighbor", getIndex("neighbor")],
    ["catalog", getIndex("catalog")]
  ]
  let hit = matchInGroups(groups, q)
  if (!hit && q.endsWith("花") && q.length > 1) {
    hit = matchInGroups([["flower", getIndex("flower")]], q.slice(0, -1))
  }
  return hit
}

/** 某类图鉴里模糊搜索多个结果 */
export function searchIn(type, query, limit = 10) {
  const q = norm(query)
  const list =
    type === "catalog" ? catalogItems()
    : type === "creature" ? creatures()
    : type === "recipe" ? allRecipes()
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
  if (type === "recipe") return allRecipes()
  if (type === "neighbor") return neighbors()
  if (type === "flower") return flowers()
  if (type === "crop") return crops()
  return []
}

/** 按名称查找星屿（精确匹配优先，其次包含匹配） */
export function findIsland(query) {
  const q = norm(query)
  if (!q) return null
  const regions = islandRegions()
  for (const r of regions) {
    for (const i of r.islands || []) {
      if (norm(i.name) === q) return { region: r, island: i }
    }
  }
  for (const r of regions) {
    for (const i of r.islands || []) {
      if (norm(i.name).includes(q)) return { region: r, island: i, fuzzy: true }
    }
  }
  for (const r of regions) {
    for (const i of r.islands || []) {
      const k = norm(i.name)
      if (k && q.includes(k)) return { region: r, island: i, fuzzy: true }
    }
  }
  return null
}

/** 按特产/产出/树木/花卉反查星屿 */
export function findIslandsBySpecialty(query) {
  const q = norm(query)
  if (!q) return []
  const hits = []
  for (const r of islandRegions()) {
    for (const i of r.islands || []) {
      const blob = [i.specialty, i.produce, i.trees, i.flowers].filter(Boolean).join(" ")
      if (norm(blob).includes(q)) {
        hits.push({
          region: r.name || r.id,
          name: i.name,
          specialty: i.specialty || "",
          trees: i.trees || "",
          flowers: i.flowers || ""
        })
      }
    }
  }
  return hits
}

export function reload() {
  cache.clear()
  catalogIndex = creatureIndex = recipeIndex = neighborIndex = flowerIndex = cropIndex = null
  recipeIndexMpReady = false
}

/**
 * 本地兑换码覆盖：成功兑换的新码收录，提示过期的码移除。
 * 不改同步下来的 codes.json / codes-holyfox.json，避免更新时被覆盖。
 */
export function readLocalCodes(file = LOCAL_CODES_FILE) {
  try {
    const j = JSON.parse(fs.readFileSync(file, "utf8"))
    return {
      added: j && typeof j.added === "object" && j.added ? j.added : {},
      removed: Array.isArray(j?.removed) ? j.removed.map((c) => String(c).toUpperCase()) : []
    }
  } catch {
    return { added: {}, removed: [] }
  }
}

function saveLocalCodes(state, file = LOCAL_CODES_FILE) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, JSON.stringify(state, null, 2), "utf8")
  } catch (err) {
    globalThis.logger?.error?.(`[星布谷地] 本地兑换码保存失败：${err.message}`)
  }
}

export function rememberLocalCode(code, extra = {}, file = LOCAL_CODES_FILE) {
  const key = String(code || "").trim().toUpperCase()
  if (!key) return null
  const state = readLocalCodes(file)
  state.removed = state.removed.filter((c) => c !== key)
  const prev = state.added[key] || {}
  const rec = {
    ...prev,
    code: key,
    reward: extra.reward || prev.reward || "",
    scope: extra.scope || prev.scope || "",
    expires: extra.expires !== undefined ? extra.expires : (prev.expires || ""),
    note: extra.note || prev.note || "本地兑换成功收录",
    source: extra.source || prev.source || "本地收录",
    addedAt: prev.addedAt || new Date().toISOString()
  }
  state.added[key] = rec
  saveLocalCodes(state, file)
  return rec
}

export function forgetLocalCode(code, file = LOCAL_CODES_FILE) {
  const key = String(code || "").trim().toUpperCase()
  if (!key) return
  const state = readLocalCodes(file)
  delete state.added[key]
  if (!state.removed.includes(key)) state.removed.push(key)
  saveLocalCodes(state, file)
}

/**
 * 兑换码：合并两个实时数据源，按 code 去重
 *   1. xinggu 实时接口
 *   2. holyfox 兑换码库
 */
export function allCodes(localFile = LOCAL_CODES_FILE) {
  const local = readLocalCodes(localFile)
  const removed = new Set(local.removed || [])
  const map = new Map()
  const add = (list, source, pick) => {
    for (const raw of list || []) {
      const c = pick(raw)
      const k = String(c?.code || "").toUpperCase()
      if (!k || removed.has(k) || map.has(k)) continue
      map.set(k, { ...c, code: c.code, source })
    }
  }

  add(load("codes")?.items, "xinggu 快照", (c) => ({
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

  for (const [k, c] of Object.entries(local.added || {})) {
    const key = String(c.code || k).toUpperCase()
    if (!key || removed.has(key)) continue
    map.set(key, { ...c, code: c.code || key, source: c.source || "本地收录" })
  }

  return [...map.values()]
}

/** 兑换说明 */
export function codeInstructions() {
  return load("codes")?.instructions || ""
}