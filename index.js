import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * TRSS-Yunzai 插件入口：index.js 存在时只加载它，因此这里把 apps/ 下的
 * 每个 app 类动态导入并汇总导出 { apps }，加载器会按文件名注册。
 */
const appsPath = path.join(__dirname, "apps")
const apps = {}

let files = []
try {
  files = fs.readdirSync(appsPath).filter((f) => f.endsWith(".js") && !f.startsWith("_"))
} catch (err) {
  globalThis.logger?.error?.(`[星布谷地] 读取 apps 目录失败：${err.message}`)
}

for (const file of files) {
  const name = file.replace(/\.js$/, "")
  const className = name.charAt(0).toUpperCase() + name.slice(1)
  try {
    const mod = await import(`./apps/${file}`)
    if (!mod[className]) {
      globalThis.logger?.warn?.(`[星布谷地] ${file} 未导出类 ${className}`)
      continue
    }
    apps[name] = mod[className]
  } catch (err) {
    globalThis.logger?.error?.(`[星布谷地] app 载入失败 ${file}：${err?.message || err}`)
  }
}

globalThis.logger?.mark?.(`[星布谷地] 插件已载入，共 ${Object.keys(apps).length} 个 app：${Object.keys(apps).join(", ")}`)

export { apps }
