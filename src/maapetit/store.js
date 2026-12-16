import fs from "node:fs"
import path from "node:path"
import { pluginRoot } from "../config/config.js"

/**
 * MaaPetit 手册数据（data/maapetit/）
 * 由 scripts/sync-maapetit.mjs 从 GitHub 拉取，只读使用。
 */
const DIR = path.join(pluginRoot, "data", "maapetit")
const cache = new Map()

function load(name) {
  if (cache.has(name)) return cache.get(name)
  let data = null
  try {
    data = JSON.parse(fs.readFileSync(path.join(DIR, `${name}.json`), "utf8"))
  } catch {
    data = null
  }
  cache.set(name, data)
  return data
}

export function reloadMaapetit() {
  cache.clear()
  index = null
}

export function mpReady() {
  return Boolean(load("creatures") && load("neighbors"))
}

const norm = (s) =>
  String(s || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\u00a0]+/g, "")

let index = null
function getIndex() {
  if (index) return index
  const creatures = load("creatures")?.creatures || []
  const neighbors = load("neighbors") || []
  const flowers = load("flowerDetails")?.variants || {}
  const crops = load("cropDetails")?.crops || {}
  const recipes = load("cookingDetails")?.recipes || {}
  const recipeList = load("cuisine_recipes") || []
  const starsea = load("starsea") || {}

  const creatureMap = new Map()
  for (const c of creatures) {
    for (const k of [c.names?.["zh-CN"], c.names?.["zh-TW"], c.names?.en]) {
      const n = norm(k)
      if (n && !creatureMap.has(n)) creatureMap.set(n, c)
    }
  }

  const neighborMap = new Map()
  for (const n of neighbors) {
    for (const k of [n.names?.["zh-CN"], n.names?.["zh-TW"], n.names?.en, n.nickname, ...(n.playerNicknames || [])]) {
      const key = norm(k)
      if (key && !neighborMap.has(key)) neighborMap.set(key, n)
    }
  }

  const flowerMap = new Map()
  for (const [name, v] of Object.entries(flowers)) {
    const k = norm(name)
    if (k && !flowerMap.has(k)) flowerMap.set(k, { name, ...v })
  }

  const cropMap = new Map()
  for (const [id, v] of Object.entries(crops)) {
    const name = String(v.seedName || "").replace(/种子$/, "")
    const entry = { id, name, ...v }
    for (const k of [name, v.twName, v.enName, v.ingredientId]) {
      const key = norm(k)
      if (key && !cropMap.has(key)) cropMap.set(key, entry)
    }
  }

  const recipeMap = new Map()
  for (const r of recipeList) {
    const k = norm(r.name || r.id)
    if (k && !recipeMap.has(k)) recipeMap.set(k, r)
  }

  const islandMap = new Map()
  const islandById = new Map()
  for (const it of starsea.islets || []) {
    if (it.id) islandById.set(it.id, it)
    for (const k of [it.names?.["zh-CN"], it.names?.["zh-TW"], it.names?.en]) {
      const key = norm(k)
      if (key && !islandMap.has(key)) islandMap.set(key, it)
    }
  }
  const regionById = new Map()
  for (const r of starsea.regions || []) if (r.id) regionById.set(r.id, r)

  index = { creatures: creatureMap, neighbors: neighborMap, flowers: flowerMap, crops: cropMap, recipes: recipes, recipeList: recipeMap, islands: islandMap, islandById, regionById, neighborList: neighbors }
  return index
}

function lookup(map, name) {
  const q = norm(name)
  if (!q) return null
  if (map.has(q)) return map.get(q)
  for (const [k, v] of map) {
    if (k.includes(q) || q.includes(k)) return v
  }
  return null
}

const TIME = { day: "白天", night: "夜晚", all: "全天", any: "全天" }
const WEATHER = { all: "任意天气", any: "任意天气", rain: "雨天", snow: "雪天", sunny: "晴天", cloudy: "阴天" }
const SEASON = { spring: "春", summer: "夏", autumn: "秋", fall: "秋", winter: "冬" }
const HABITAT = {
  sea: "海域", river: "河域", lowlake: "低地湖泊", highlake: "高地湖泊",
  waterfall: "瀑布", intertidal: "潮间带", tree: "树上", grass: "草地",
  air: "空中", bush: "灌木丛", flower: "花丛", crop: "作物",
  rock: "矿区", cliff: "悬崖", shore: "海岸"
}
const QUALITY = { common: "白色", blue: "蓝色", purple: "紫色", gold: "金色", white: "白色", normal: "白色", uncommon: "优良", rare: "稀有", epic: "史诗", legend: "传说" }

const join = (arr) => (Array.isArray(arr) ? arr.filter(Boolean).join("、") : "")

function neighborName(id) {
  const idx = getIndex()
  const n = idx.neighborList.find((x) => x.id === id)
  return n?.names?.["zh-CN"] || id
}

function islandName(id) {
  const it = getIndex().islandById?.get(id)
  return it?.names?.["zh-CN"] || id
}

/** 给图鉴条目补充 MaaPetit 的字段 */
export function extraFields(type, entry) {
  if (!mpReady() || !entry) return {}
  const idx = getIndex()
  const fields = {}

  if (type === "creature") {
    const c = lookup(idx.creatures, entry.name)
    if (c) {
      if (c.rank != null) fields["星级"] = "★".repeat(Math.max(0, Number(c.rank) || 0)) || String(c.rank)
      if (c.price != null) fields["售价"] = `${c.price} 碎钱`
      if (Array.isArray(c.size) && c.size.length === 2) fields["尺寸"] = `${c.size[0]} - ${c.size[1]} 厘米`
      if (c.habitat) fields["出没地"] = HABITAT[c.habitat] || c.habitat
      if (c.time) fields["时段"] = TIME[c.time] || c.time
      if (c.weather) fields["天气"] = WEATHER[c.weather] || c.weather
      if (Array.isArray(c.seasons) && c.seasons.length) fields["季节"] = c.seasons.map((s) => SEASON[s] || s).join("、")
      if (Array.isArray(c.sources) && c.sources.length) fields["获取来源"] = join(c.sources)
      if (c.set) fields["图鉴组"] = `#${c.set}`
    }
  }

  if (type === "neighbor") {
    const n = lookup(idx.neighbors, entry.name)
    if (n) {
      if (n.nickname) fields["昵称"] = n.nickname
      if (n.gender) fields["性别"] = n.gender === "female" ? "女" : n.gender === "male" ? "男" : n.gender
      if (n.schedule) fields["作息"] = [n.schedule.out ? `外出 ${n.schedule.out}` : "", n.schedule.home ? `在家 ${n.schedule.home}` : ""].filter(Boolean).join("　")
      if (n.recipe?.names?.["zh-CN"]) fields["专属菜谱"] = n.recipe.names["zh-CN"]
      if (Array.isArray(n.hobbies) && n.hobbies.length) fields["爱好"] = join(n.hobbies)
      if (Array.isArray(n.abilities) && n.abilities.length) {
        fields["能力"] = n.abilities.map((a) => `Lv.${a.level} ${a.name}`).join("、")
      }
      if (Array.isArray(n.playerNicknames) && n.playerNicknames.length) fields["别称"] = join(n.playerNicknames)
      if (n.bestieOutfit?.names?.["zh-CN"]) fields["挚友服"] = n.bestieOutfit.names["zh-CN"]
      if (Array.isArray(n.encounterIsletIds) && n.encounterIsletIds.length) fields["偶遇星屿"] = n.encounterIsletIds.map(islandName).join("、")
      if (Array.isArray(n.bond) && n.bond.length) fields["羁绊等级"] = `Lv.${Math.max(...n.bond.map((b) => Number(b.level) || 0))}`
      const gifts = n.gifts || {}
      const love = (gifts.love || []).map((g) => g.name).filter(Boolean)
      const like = (gifts.like || []).map((g) => g.name).filter(Boolean)
      if (love.length) fields["最喜欢"] = join(love)
      if (like.length) fields["喜欢"] = join(like)
      const dislike = (gifts.dislike || []).map((g) => g.name).filter(Boolean)
      if (dislike.length) fields["不喜欢"] = join(dislike)
    }
  }

  if (type === "flower") {
    const f = lookup(idx.flowers, entry.name)
    if (f) {
      if (f.price != null) fields["售价"] = `${f.price} 碎钱`
      if (f.quality) fields["品质"] = QUALITY[f.quality] || f.quality
      if (f.seed?.shops?.length) fields["种子商店"] = f.seed.shops.map((s) => `${s.name}${s.prices?.length ? ` ${s.prices.join("/")}` : ""}${s.currency || ""}`).join("、")
      if (f.seed?.sources?.length) fields["种子来源"] = join(f.seed.sources)
      const diy = f.uses?.diy || []
      if (diy.length) fields["DIY"] = join(diy)
      const gifts = f.uses?.gifts || {}
      const love = (gifts.love || []).map(neighborName)
      const like = (gifts.like || []).map(neighborName)
      if (love.length) fields["最喜欢"] = join(love)
      if (like.length) fields["喜欢"] = join(like)
      if (f.acquisition?.length) fields["获取"] = f.acquisition.map((a) => a?.name || a).filter(Boolean).join("、")
    }
  }

  if (type === "crop") {
    const c = lookup(idx.crops, entry.name || entry.kind)
    if (c) {
      if (c.seedName) fields["种子"] = c.seedName
      if (c.maxFruits != null) fields["最多果实"] = `${c.maxFruits} 个`
      if (c.seasonRaw) fields["种植月份"] = String(c.seasonRaw).split(",").map((m) => `${m}月`).join("、")
      if (c.seedShop?.length) fields["种子商店"] = c.seedShop.map((s) => `${s.name}${s.prices?.length ? ` ${s.prices.join("/")}` : ""}${s.currency || ""}`).join("、")
      if (c.enName) fields["英文名"] = c.enName
      if (c.fruits && typeof c.fruits === "object") {
        const stage = { stunted: "瘦小", normal: "普通", odd: "奇异", bountiful: "丰硕", dreamcrown: "梦幻" }
        fields["果实阶段"] = Object.keys(c.fruits).map((k) => stage[k] || k).join(" / ")
      }
    }
  }

  if (type === "recipe") {
    const r = idx.recipes[entry.name] || idx.recipes[entry.name?.trim()]
    if (r) {
      if (r.level != null) fields["解锁等级"] = `Lv.${r.level}`
      if (r.learnXp != null) fields["学习经验"] = String(r.learnXp)
      if (r.cookXp != null) fields["烹饪经验"] = String(r.cookXp)
      if (r.favor != null) fields["熟练度"] = String(r.favor)
      if (Array.isArray(r.slotItems)) fields["食材槽"] = `${r.slotItems.length} 个`
      if (Array.isArray(r.notes) && r.notes.length) fields["备注"] = join(r.notes)
      const unlockKind = { level: "等级解锁", freeCooking: "自由烹饪", neighborOrQuest: "友邻或任务" }
      if (r.unlockKind) fields["解锁方式"] = unlockKind[r.unlockKind] || r.unlockKind
      if (r.unlockSource) fields["解锁来源"] = String(r.unlockSource)
      if (Array.isArray(r.giftReactions) && r.giftReactions.length) {
        fields["赠礼反应"] = r.giftReactions.slice(0, 4).map((g) => {
          const rules = (g.rules || []).map((rule) => {
            const tag = rule.names?.["zh-CN"] || rule.names?.en || rule.matchType || ""
            return `${rule.response || ""}${tag ? `（${tag}）` : ""}`
          }).join("、")
          return `${neighborName(g.neighborId)}：${rules}`
        }).join("；")
      }
    }
    const base = lookup(idx.recipeList, entry.name)
    if (base) {
      if (base.buffChance != null) {
        const n = Number(base.buffChance)
        fields["Buff 概率"] = n >= 100 ? "必出" : n > 1 ? `${n}%` : n === 1 ? "必出" : `${Math.round(n * 100)}%`
      }
      if (base.buffLabel) fields["Buff"] = base.buffLabel
    }
  }

  if (type === "island") {
    const it = lookup(idx.islands, entry.name)
    if (it) {
      const islandType = {
        riverFish: "河鱼", shore: "海岸", fish: "鱼类", insect: "昆虫", specialty: "特产",
        seaFish: "海鱼", ore: "矿物", play: "游乐", encounter: "偶遇", crop: "作物"
      }
      if (it.type) fields["类型"] = islandType[it.type] || it.type
      if (it.region) fields["区域"] = idx.regionById?.get(it.region)?.names?.["zh-CN"] || it.region
      if (it.galaxy) fields["星系"] = { hexia: "禾夏", taffeh: "塔法" }[it.galaxy] || it.galaxy
      if (it.plus != null) fields["Plus"] = it.plus ? "是" : "否"
      const creatures = it.creatures || {}
      const count = ["fish", "shore", "insects"].reduce((n, k) => n + (creatures[k]?.length || 0), 0)
      if (count) fields["生物"] = `${count} 种`
      if (it.specialties?.length) fields["特产"] = `${it.specialties.length} 种`
      if (Array.isArray(it.levels) && it.levels.length) fields["等级"] = it.levels.join(" / ")
      if (it.neighbors?.length) fields["同行星友"] = it.neighbors.map(neighborName).join("、")
    }
  }

  return { fields }
}

/** MaaPetit 的料理列表（165 道） */
export function mpRecipeList() {
  return load("cuisine_recipes") || []
}

const CATEGORY = {
  simple: "简单菜",
  signature: "招牌菜",
  banquet: "宴客菜",
  free: "自由烹饪",
  secret: "秘制菜",
  miracle: "奇迹盛宴",
  mysterious: "神秘料理"
}
const APPLIANCE = { pot: "煮锅", juicer: "榨汁机", oven: "烤炉", any: "任意厨具" }
const MP_QUALITY = { normal: "白色", purple: "紫色", gold: "金色" }

/** 把 MaaPetit 的料理条目转成插件现有 recipe 结构 */
export function mpRecipeToEntry(r) {
  if (!r) return null
  const detail = load("cookingDetails")?.recipes?.[r.name]
  return {
    name: r.name,
    category: CATEGORY[r.category] || r.category || "",
    cooker: APPLIANCE[r.appliance] || r.appliance || "",
    stamina: r.stamina ?? null,
    quality: MP_QUALITY[r.quality] || r.quality || "",
    cuisine: "",
    buff: r.buffLabel || "",
    tags: r.tags || [],
    ingredients: (r.ingredients || []).map((i) => ({
      names: [i.label || (i.accepts || []).join("/")],
      quality: i.quality || null,
      note: i.isCategory ? null : null
    })),
    description: detail?.description?.["zh-CN"] || r.note || "",
    image: "",
    details: null
  }
}

/** 按名字找 MaaPetit 料理（返回转换后的 entry） */
export function findMpRecipe(name) {
  const list = mpRecipeList()
  const q = norm(name)
  const hit = list.find((r) => norm(r.name) === q) || list.find((r) => norm(r.name).includes(q))
  return hit ? mpRecipeToEntry(hit) : null
}

/** 统计信息，供帮助/状态展示 */
export function mpStats() {
  if (!mpReady()) return null
  const idx = getIndex()
  const creatures = load("creatures")?.creatures || []
  const flowers = load("flowerDetails")?.variants || {}
  const crops = load("cropDetails")?.crops || {}
  const recipes = load("cuisine_recipes") || []
  const islets = load("starsea")?.islets || []
  return {
    creatures: creatures.length,
    flowers: Object.keys(flowers).length,
    crops: Object.keys(crops).length,
    recipes: recipes.length,
    neighbors: idx.neighborList.length,
    islets: islets.length
  }
}
