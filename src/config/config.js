import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import YAML from "yaml"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
/** 插件根目录（plugins/planet-plugin） */
export const pluginRoot = path.resolve(__dirname, "..", "..")

const CONFIG_DIR = path.join(pluginRoot, "config")
const USER_FILE = path.join(CONFIG_DIR, "config.yaml")
const DEFAULT_FILE = path.join(CONFIG_DIR, "default.yaml")

const log = (level, msg) => globalThis.logger?.[level]?.(`[星布谷地] ${msg}`)

/** 简单深合并：对象递归，数组/标量直接覆盖 */
function merge(base, extra) {
  if (!extra || typeof extra !== "object" || Array.isArray(extra)) return extra === undefined ? base : extra
  if (!base || typeof base !== "object" || Array.isArray(base)) return { ...extra }
  const out = { ...base }
  for (const [k, v] of Object.entries(extra)) {
    out[k] = v && typeof v === "object" && !Array.isArray(v) ? merge(base[k] ?? {}, v) : v
  }
  return out
}

function readYaml(file) {
  try {
    return YAML.parse(fs.readFileSync(file, "utf8")) || {}
  } catch (err) {
    log("error", `配置读取失败 ${path.basename(file)}：${err.message}`)
    return {}
  }
}

/** 读取默认配置 + 用户配置（用户覆盖默认） */
export function loadConfig() {
  const defaults = readYaml(DEFAULT_FILE)
  if (!fs.existsSync(USER_FILE)) {
    try {
      fs.writeFileSync(USER_FILE, fs.readFileSync(DEFAULT_FILE, "utf8"), "utf8")
      log("mark", "已生成 config/config.yaml")
    } catch (err) {
      log("error", `无法生成 config/config.yaml：${err.message}`)
    }
  }
  const user = fs.existsSync(USER_FILE) ? readYaml(USER_FILE) : {}
  return merge(defaults, user)
}

export let cfg = loadConfig()

/** 始终拿到最新配置对象（避免解构后拿到旧值） */
export const getCfg = () => cfg

/** 重新读取配置（供管理命令使用，不重启也能换配置） */
export function reloadConfig() {
  cfg = loadConfig()
  return cfg
}
