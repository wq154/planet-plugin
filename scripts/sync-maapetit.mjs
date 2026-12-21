// 同步 MaaPetit 的手册数据（生物 / 作物 / 花卉 / 友邻 / 星海 / 料理）
// 数据来自 GitHub 仓库 architect9331/MaaPetit（AGPL-3.0），只读拉取到本地缓存。
// 用法：
//   node scripts/sync-maapetit.mjs           只同步有变化的
//   node scripts/sync-maapetit.mjs --force   强制重写
//   node scripts/sync-maapetit.mjs --dry     只看会改什么
import crypto from "node:crypto"
import fs from "node:fs/promises"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const OUT = path.join(ROOT, "data", "maapetit")
const STATE = path.join(OUT, "sync-state.json")
const REPO = "architect9331/MaaPetit"
const BRANCH = "main"
const UA = "planet-plugin/2.2 (data sync; low rate)"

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

async function fetchText(url, retries = 2) {
  for (let i = 0; i <= retries; i++) {
    const ac = new AbortController()
    const timer = setTimeout(() => ac.abort(), 25000)
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "*/*" }, signal: ac.signal })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      return await r.text()
    } catch (err) {
      if (i === retries) throw err
      await new Promise((res) => setTimeout(res, 1200 * (i + 1)))
    } finally {
      clearTimeout(timer)
    }
  }
}

async function fetchFile(filePath) {
  // 优先 GitHub API（返回 base64），raw 作为兜底
  try {
    const api = `https://api.github.com/repos/${REPO}/contents/${filePath}?ref=${BRANCH}`
    const j = JSON.parse(await fetchText(api))
    if (j?.content) return Buffer.from(j.content, "base64").toString("utf8")
    throw new Error("接口未返回 content")
  } catch (err) {
    const raw = `https://raw.githubusercontent.com/${REPO}/${BRANCH}/${filePath}`
    return await fetchText(raw)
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
  await fs.mkdir(OUT, { recursive: true })

  let changed = 0
  let ok = 0
  let failed = 0
  const summary = []

  for (const job of FILES) {
    try {
      const text = await fetchFile(job.path)
      const hash = sha256(text)
      const prev = state.files?.[job.file]
      if (!FORCE && prev?.sha256 === hash) {
        ok++
        log(`= ${job.label} 未变化，跳过`)
        summary.push(`${job.label} 未变`)
        continue
      }
      if (DRY) {
        log(`[dry] 会写入 ${job.file}（${text.length} 字节）`)
      } else {
        await fs.writeFile(path.join(OUT, job.file), text, "utf8")
      }
      state.files = { ...(state.files || {}), [job.file]: { sha256: hash, bytes: text.length } }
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
