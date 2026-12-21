// 下载 Google Fonts 的可爱中文字体（站酷快乐体 ZCOOL KuaiLe），存成完整本地字库
// 产物：resources/fonts/cute/*.woff2 + resources/fonts/cute.css
import fs from "node:fs/promises"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const DIR = path.join(ROOT, "resources", "fonts", "cute")
const CSS_FILE = path.join(ROOT, "resources", "fonts", "cute.css")
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
const FAMILY = "ZCOOL+KuaiLe"

await fs.mkdir(DIR, { recursive: true })

const cssUrl = `https://fonts.googleapis.com/css2?family=${FAMILY}&display=swap`
const cssRes = await fetch(cssUrl, { headers: { "User-Agent": UA } })
if (!cssRes.ok) {
  console.error("取 CSS 失败", cssRes.status)
  process.exit(1)
}
let css = await cssRes.text()

const urls = [...new Set([...css.matchAll(/url\((https:[^)]+)\)/g)].map((m) => m[1]))]
console.log(`字体分片 ${urls.length} 个`)

let ok = 0
let bytes = 0
const localMap = new Map()

for (let i = 0; i < urls.length; i++) {
  const url = urls[i]
  const name = url.split("/").pop().replace(/[^\w.-]/g, "_")
  const file = path.join(DIR, name)
  try {
    try {
      await fs.stat(file)
    } catch {
      const r = await fetch(url, { headers: { "User-Agent": UA } })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const buf = Buffer.from(await r.arrayBuffer())
      await fs.writeFile(file, buf)
      ok++
      bytes += buf.length
    }
    // 内联进 HTML 时相对路径会指向临时目录，必须用绝对 file:// 地址
    localMap.set(url, pathToFileURL(file).href)
  } catch (e) {
    console.log("失败", name, e.message)
  }
  if ((i + 1) % 20 === 0) process.stdout.write(`\r${i + 1}/${urls.length}`)
}

// 把远程 URL 换成本地相对路径
for (const [url, rel] of localMap) css = css.split(url).join(rel)

await fs.writeFile(CSS_FILE, css, "utf8")
console.log(`\n下载 ${ok} 个，共 ${(bytes / 1024 / 1024).toFixed(2)}MB`)
console.log("CSS ->", path.relative(ROOT, CSS_FILE), (css.length / 1024).toFixed(0) + "KB")
