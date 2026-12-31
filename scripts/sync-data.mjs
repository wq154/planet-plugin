// 图鉴数据自动同步：从 xinggu.i7f.cn 公开接口拉取（菜谱/友邻/花卉/星海/兑换码）
// 用法：
//   node scripts/sync-data.mjs            只同步有变化的
//   node scripts/sync-data.mjs --force    强制重写
//   node scripts/sync-data.mjs --dry      只看会改什么
// 说明：这些接口都带 version 字段，版本没变就跳过，避免无意义写盘。
import fs from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { cstDate } from "../src/site/time.js"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const CODEX = path.join(ROOT, "data", "codex")
const STATE = path.join(CODEX, "sync-state.json")
const UA = "planet-plugin/0.9 (data sync; low rate)"
const BASE = "https://xinggu.i7f.cn/api"
const HOLYFOX_CODES_URL = "https://petiti-planet.holyfox.net/api/codes"

const args = process.argv.slice(2)
const FORCE = args.includes("--force")
const DRY = args.includes("--dry")

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a)

// BWiki 杂交表：补 xinggu 远端缺失的配方，写 flowers-extra.json，再由 mapFlowers 合并
try {
  const { syncBwikiFlowers } = await import("./sync-bwiki-flowers.mjs")
  const n = await syncBwikiFlowers({ dry: DRY })
  log(`${DRY ? "[dry] " : "✓"} BWiki 花卉配方 ${n} 条`)
} catch (err) {
  log(`⚠ BWiki 花卉同步失败，继续使用本地补充配方：${err.message}`)
}

async function getJSON(p, retries = 2) {
  for (let i = 0; i <= retries; i++) {
    const ac = new AbortController()
    const timer = setTimeout(() => ac.abort(), 25000)
    try {
      const r = await fetch(`${BASE}${p}`, { headers: { "User-Agent": UA }, signal: ac.signal })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const j = await r.json()
      if (j?.code !== 0) throw new Error(`接口返回 code=${j?.code}`)
      return j.data
    } catch (e) {
      if (i === retries) throw e
      await new Promise((r) => setTimeout(r, 1200 * (i + 1)))
    } finally {
      clearTimeout(timer)
    }
  }
}

async function readState() {
  try {
    return JSON.parse(await fs.readFile(STATE, "utf8"))
  } catch {
    return { versions: {}, updatedAt: "" }
  }
}

async function writeJSON(file, data) {
  if (DRY) {
    log(`[dry] 会写入 ${path.relative(ROOT, file)}（${JSON.stringify(data).length} 字节）`)
    return
  }
  await fs.mkdir(path.dirname(file), { recursive: true })
  await fs.writeFile(file, JSON.stringify(data, null, 1), "utf8")
}

/** 菜谱：xinggu 字段已经很接近，做一次映射 */
function mapRecipes(d) {
  const items = (d.recipes || []).map((r) => ({
    name: r.name,
    category: r.type ? `${r.type}菜` : "",
    cooker: r.kitchen || "",
    stamina: r.strength ?? null,
    quality: r.quality || "",
    level: r.level ?? null,
    cuisine: r.cuisine || "",
    buff: r.buff?.name ? `${r.buff.name}${r.buff.tier ? `（${r.buff.tier}）` : ""}` : null,
    neighbor: r.neighbor || null,
    miracle: Boolean(r.miracle),
    tags: r.tags || [],
    ingredients: (r.ingredients || []).map((i) => ({ names: i.names || [], quality: i.quality || null, note: i.note || null })),
    description: r.description || "",
    image: r.image || "",
    details: r.supplement?.details || null
  }))
  return { version: d.version ?? null, count: items.length, items }
}

function mapNeighbors(d) {
  const items = (d.neighbors || []).map((n) => ({
    id: n.id,
    name: n.name,
    origin: n.origin || "",
    birthday: n.birthday || "",
    job: n.job || "",
    intro_title: n.intro_title || "",
    intro_text: n.intro_text || "",
    avatar: n.avatar || "",
    portrait: n.portrait || "",
    likes: n.likes || [],
    dislikes: n.dislikes || [],
    goodwill: n.goodwill || [],
    abilities: n.abilities || [],
    recipes: n.recipes || [],
    maps: n.maps || [],
    details: n.supplement?.details || null
  }))
  return { version: d.version ?? null, count: items.length, items }
}

function mapFlowers(d) {
  const flowers = (d.flowers || []).map((f) => ({
    id: f.id,
    name: f.name,
    family: f.family || "",
    colors: f.colors || [],
    grade: f.grade || "",
    area: f.area || "",
    icon: f.icon || "",
    details: f.supplement?.details || null
  }))
  // 远端暂缺的配方放在 flowers-extra.json，同步时合并并去重
  let extra = []
  try {
    const file = path.join(CODEX, "flowers-extra.json")
    if (fs.existsSync(file)) extra = JSON.parse(fs.readFileSync(file, "utf8"))?.recipes || []
  } catch {
    extra = []
  }
  const seen = new Set()
  const crossbreed = [...(d.recipes || []), ...extra]
    .map((c) => ({
      id: c.id,
      family: c.family || "",
      parent1: c.parent1 || "",
      parent2: c.parent2 || "",
      result: c.result || "",
      grade: c.grade || ""
    }))
    .filter((c) => {
      const key = `${c.family}|${c.parent1}|${c.parent2}|${c.result}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  return { version: d.version ?? null, flowerCount: flowers.length, crossbreedCount: crossbreed.length, flowers, crossbreed }
}

function mapStarsea(d) {
  const regions = (d.maps || []).map((m) => ({
    id: m.code,
    name: m.name,
    note: m.note || null,
    image: m.image || "",
    thumb: m.thumb || "",
    islands: (m.points || m.islets || m.islands || []).map((i) => ({
      id: i.id,
      name: i.name,
      type: i.type || "",
      note: i.note || "",
      specialty: Array.isArray(i.specialty) ? i.specialty.join("、") : i.specialty || "",
      creatures: (i.creatures || []).map((x) => (typeof x === "string" ? x : x?.name)).filter(Boolean).join("、"),
      trees: (i.trees || []).map((x) => (typeof x === "string" ? x : x?.name)).filter(Boolean).join("、"),
      flowers: (i.flowers || []).map((x) => (typeof x === "string" ? x : x?.name)).filter(Boolean).join("、")
    })),
    encounters: (m.encounters || []).map((e) => ({ name: e.name, id: e.id, avatar: e.avatar || "" }))
  }))
  return { version: d.version ?? null, regions, maps: regions, species: d.species || [], notes: d.notes || {}, point_types: d.point_types || [] }
}

/** Holyfox 兑换码库 */
async function fetchHolyfoxCodes(retries = 2) {
  let j
  for (let i = 0; i <= retries; i++) {
    const ac = new AbortController()
    const timer = setTimeout(() => ac.abort(), 20000)
    try {
      const r = await fetch(HOLYFOX_CODES_URL, { headers: { "User-Agent": UA }, signal: ac.signal })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      j = await r.json()
      break
    } catch (e) {
      if (i === retries) throw e
      await new Promise((res) => setTimeout(res, 1200 * (i + 1)))
    } finally {
      clearTimeout(timer)
    }
  }
  const rows = Array.isArray(j?.codes) ? j.codes : []
  const today = cstDate()
  return rows
    .map((raw) => {
      const code = String(raw?.code || "").trim()
      if (!code) return null
      const expires = String(raw?.expires_at || "").trim()
      const expired = raw?.status === "expired" || (expires && expires.slice(0, 10) < today)
      if (expired) return null
      return {
        code,
        reward: String(raw?.reward || raw?.all_rewards || "").trim(),
        scope: raw?.server ? String(raw.server).trim() : "",
        note: raw?.note ? String(raw.note).trim() : "",
        expires: expires.slice(0, 10)
      }
    })
    .filter(Boolean)
}
const JOBS = [
  { key: "recipes", path: "/recipes", file: "recipes.json", map: mapRecipes, label: "菜谱" },
  { key: "neighbors", path: "/neighbors", file: "neighbors.json", map: mapNeighbors, label: "友邻" },
  { key: "flowers", path: "/flowers", file: "flowers.json", map: mapFlowers, label: "花卉" },
  { key: "starsea", path: "/starsea", file: "island-maps.json", map: mapStarsea, label: "星屿" }
]

const state = await readState()
const summary = []
let changed = 0
let okCount = 0
let failCount = 0

for (const job of JOBS) {
  try {
    const data = await getJSON(job.path)
    const mapped = job.map(data)
    const prev = state.versions?.[job.key]
    const same = prev != null && prev === mapped.version && !FORCE
    if (same) {
      okCount++
      log(`= ${job.label} 版本未变（v${mapped.version}），跳过`)
      summary.push(`${job.label} 未变`)
      continue
    }
    await writeJSON(path.join(CODEX, job.file), mapped)
    state.versions = { ...(state.versions || {}), [job.key]: mapped.version }
    changed++
    okCount++
    const count = mapped.count ?? mapped.flowerCount ?? (mapped.maps || []).length
    log(`✓ ${job.label} 已更新 v${prev ?? "?"} → v${mapped.version}（${count} 条）`)
    summary.push(`${job.label} 更新到 v${mapped.version}`)
  } catch (err) {
    failCount++
    log(`✗ ${job.label} 同步失败：${err.message}`)
    summary.push(`${job.label} 失败：${err.message}`)
  }
  await new Promise((r) => setTimeout(r, 400))
}

// 兑换码：两个数据源分别落盘，运行时合并去重
try {
  const codes = await getJSON("/redeem-codes")
  const list = (codes.items || []).map((c) => ({
    code: c.code,
    reward: c.reward || c.all_rewards || "",
    scope: c.scope || c.region || "",
    expires: String(c.expiresAt || c.expires_at || c.expiry || "").slice(0, 10),
    note: c.note || ""
  }))
  const instructionsText = Array.isArray(codes.instructions)
    ? codes.instructions.filter(Boolean).join("\n")
    : String(codes.instructions || "")
  // xinggu 的 instructions 里有时是字面量 \n，转成真实换行，避免卡片显示成 "\n"
  const instructions = instructionsText.replace(/\\n/g, "\n")
  await writeJSON(path.join(CODEX, "codes.json"), { count: list.length, items: list, instructions })
  okCount++
  summary.push(`兑换码 xinggu ${list.length} 条`)
} catch (err) {
  failCount++
  summary.push(`兑换码 xinggu 失败：${err.message}`)
}

try {
  const list = await fetchHolyfoxCodes()
  await writeJSON(path.join(CODEX, "codes-holyfox.json"), { count: list.length, items: list })
  okCount++
  summary.push(`兑换码 holyfox ${list.length} 条`)
} catch (err) {
  failCount++
  summary.push(`兑换码 holyfox 失败：${err.message}`)
}

// 同步 StarVale 手册数据（生物 / 作物 / 花卉 / 友邻 / 星海 / 料理）
try {
  const { syncStarvale } = await import("./sync-starvale.mjs")
  const n = await syncStarvale()
  okCount++
  summary.push(`StarVale ${n} 个文件更新`)
} catch (err) {
  failCount++
  summary.push(`StarVale 同步失败：${err.message}`)
}

if (!DRY && okCount > 0) {
  state.updatedAt = new Date().toISOString()
  state.changed = changed
  await fs.writeFile(STATE, JSON.stringify(state, null, 1), "utf8")
}

log(`完成：${changed} 项有更新`)
console.log(summary.join(" | "))
if (okCount === 0 && failCount > 0) {
  process.exitCode = 1
}
