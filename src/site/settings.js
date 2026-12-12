import fs from "node:fs"
import path from "node:path"
import { pluginRoot } from "../config/config.js"

/** 插件运行时开关（与 config.yaml 分开，指令能直接改） */
const FILE = path.join(pluginRoot, "data", "settings.json")

const DEFAULTS = {
  // 识别到的本地数据是否自动上传到公开站
  upload: false
}

export function loadSettings() {
  try {
    return { ...DEFAULTS, ...(JSON.parse(fs.readFileSync(FILE, "utf8")) || {}) }
  } catch {
    return { ...DEFAULTS }
  }
}

export function saveSettings(db) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true })
  fs.writeFileSync(FILE, JSON.stringify({ ...DEFAULTS, ...db }, null, 1), "utf8")
}
