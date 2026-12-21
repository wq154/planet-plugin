// 安装/更新到 Yunzai：把插件目录同步到 <Yunzai>/plugins/planet-plugin
// 用法：
//   node scripts/install.mjs --target "/path/to/Yunzai/plugins/planet-plugin"
//   node scripts/install.mjs --target "..." --dry
// 行为：目标存在时先整体改名备份为 <target>.bak-<时间戳>，再复制（不覆盖旧备份）。
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const args = process.argv.slice(2)
const getArg = (name) => {
  const i = args.indexOf(`--${name}`)
  if (i < 0) return ""
  const v = args[i + 1]
  return v && !v.startsWith("--") ? v : ""
}
const TARGET = getArg("target")
const DRY = args.includes("--dry")

if (!TARGET) {
  console.error("用法：node scripts/install.mjs --target \"/path/to/Yunzai/plugins/planet-plugin\" [--dry]")
  process.exit(1)
}

const target = path.resolve(TARGET)
if (path.basename(target) !== "planet-plugin") {
  console.error(`目标目录名必须是 planet-plugin，当前是：${path.basename(target)}`)
  process.exit(1)
}
if (target === ROOT) {
  console.error("目标就是当前目录，无需安装。")
  process.exit(1)
}

const EXCLUDE_DIRS = new Set(["node_modules", "temp", ".git", "out"])
// 按路径前缀排除（目录或文件都适用）：原始页缓存、本地配置、反馈日志
const EXCLUDE_PREFIX = [
  "scripts/.cache",
  "test/out",
  "config/config.yaml",
  "data/feedback.jsonl",
  "data/shops.json",
  "data/settings.json",
  "data/starcode.json",
  "data/bind.json",
  "data/cdk-used.json"
]

function copyDir(src, dst, rel = "") {
  fs.mkdirSync(dst, { recursive: true })
  for (const item of fs.readdirSync(src, { withFileTypes: true })) {
    const relPath = rel ? `${rel}/${item.name}` : item.name
    if (EXCLUDE_PREFIX.some((p) => relPath === p || relPath.startsWith(`${p}/`))) continue
    if (item.isDirectory()) {
      if (EXCLUDE_DIRS.has(item.name)) continue
      copyDir(path.join(src, item.name), path.join(dst, item.name), relPath)
    } else if (item.isFile()) {
      fs.copyFileSync(path.join(src, item.name), path.join(dst, item.name))
    }
  }
}

const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14)
// 备份必须放在 plugins/ 之外：Yunzai 会把 plugins 下每个含 index.js 的目录都当插件加载，
// 留在 plugins 里会导致同一套命令被注册多次（重复回复）。
const backupsRoot = path.join(path.dirname(path.dirname(target)), "plugin-backups")
const backup = path.join(backupsRoot, `${path.basename(target)}.bak-${stamp}`)

console.log(`源：${ROOT}`)
console.log(`目标：${target}`)

// 运行时数据不参与覆盖：先暂存旧目录里的这些文件，复制完再放回去
const KEEP_FILES = [
  "data/shops.json",
  "data/settings.json",
  "data/starcode.json",
  "data/bind.json",
  "data/cdk-used.json",
  "data/feedback.jsonl",
  "config/config.yaml"
]
const preserved = new Map()
for (const rel of KEEP_FILES) {
  const p = path.join(target, rel)
  if (fs.existsSync(p)) preserved.set(rel, fs.readFileSync(p))
}

if (fs.existsSync(target)) {
  console.log(`已存在，先备份到：${backup}`)
  if (!DRY) {
    fs.mkdirSync(backupsRoot, { recursive: true })
    fs.renameSync(target, backup)
  }
}
if (DRY) {
  console.log("--dry：只打印计划，不动文件。")
  process.exit(0)
}
copyDir(ROOT, target)

// 放回运行时数据
let restored = 0
for (const [rel, buf] of preserved) {
  const p = path.join(target, rel)
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, buf)
  restored++
}
if (restored) console.log(`已保留运行时数据 ${restored} 个文件`)

const need = ["index.js", "package.json", "config/default.yaml", "src/codex/store.js", "apps/help.js", "apps/codex.js", "apps/mys.js"]
const missing = need.filter((f) => !fs.existsSync(path.join(target, f)))
const codexDir = path.join(target, "data", "codex")
const dataFiles = fs.existsSync(codexDir) ? fs.readdirSync(codexDir).filter((f) => f.endsWith(".json")) : []
console.log(`已复制；关键文件 ${need.length - missing.length}/${need.length}，数据文件 ${dataFiles.length} 个`)
if (missing.length) {
  console.error("缺少：" + missing.join(", "))
  process.exit(1)
}
console.log("完成。重启 Yunzai 后发 #星布帮助 验证；改 CSS/数据不用重启。")
