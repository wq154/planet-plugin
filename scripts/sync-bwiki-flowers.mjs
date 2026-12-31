import fs from "node:fs/promises"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const OUT = path.join(ROOT, "data", "codex", "flowers-extra.json")
const API = "https://wiki.biligame.com/xbgd/api.php?action=parse&page=%E6%9D%82%E4%BA%A4&prop=text&format=json"

const GRADE = { 白色: "C", 蓝色: "B", 紫色: "A", 金色: "S", 普通: "C" }

function text(html) {
  return String(html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#32;/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim()
}

function parseRows(html) {
  const recipes = []
  const re = /<tr\b[^>]*data-name="([^"]+)"[^>]*>([\s\S]*?)<\/tr>/g
  let m
  while ((m = re.exec(html))) {
    const result = m[1]
    const body = m[2]
    const tag = m[0].slice(0, m[0].indexOf(">") + 1)
    const cells = [...body.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map((x) => text(x[1]))
    if (cells.length < 4) continue
    const family = (tag.match(/data-param1="([^"]*)"/)?.[1] || cells[1] || "").trim()
    const kind = (tag.match(/data-param3="([^"]*)"/)?.[1] || "").trim()
    const grade = GRADE[cells[2].trim()] || ""
    const tds = [...body.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map((x) => x[1])
    const parentCell = tds[3] || ""
    const parents = []
    for (const t of parentCell.matchAll(/title="([^"]+)"/g)) {
      if (!parents.includes(t[1])) parents.push(t[1])
    }
    if (!family || !parents.length) continue
    const parent1 = parents[0]
    const parent2 = kind === "自交" ? parents[0] : parents[1] || parents[0]
    recipes.push({ id: 1000 + recipes.length, family, parent1, parent2, result, grade })
  }
  return recipes
}

export async function syncBwikiFlowers({ dry = false } = {}) {
  const ac = new AbortController()
  const timer = setTimeout(() => ac.abort(), 30000)
  let json
  try {
    const res = await fetch(API, {
      headers: { "User-Agent": "planet-plugin/1.0 (data sync; BWiki)", Accept: "application/json" },
      signal: ac.signal
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    json = await res.json()
  } finally {
    clearTimeout(timer)
  }
  const html = json?.parse?.text?.["*"] || ""
  const recipes = parseRows(html)
  if (recipes.length < 40) throw new Error(`BWiki 杂交表解析异常：只有 ${recipes.length} 条`)
  const payload = {
    source: "https://wiki.biligame.com/xbgd/%E6%9D%82%E4%BA%A4",
    fetchedAt: new Date().toISOString(),
    note: "BWiki 杂交表解析结果；同步时与 xinggu 配方合并去重",
    recipes
  }
  if (!dry) await fs.writeFile(OUT, JSON.stringify(payload, null, 1) + "\n", "utf8")
  return recipes.length
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const dry = process.argv.includes("--dry")
  const n = await syncBwikiFlowers({ dry })
  console.log(`${dry ? "[dry] " : ""}BWiki 花卉配方：${n} 条`)
}
