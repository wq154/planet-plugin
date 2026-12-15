import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { spawn } from "node:child_process"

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

// 首次安装时没有 data/maapetit（该目录不入库），后台从 GitHub 拉一次手册数据。
// 基础图鉴在仓库里，拉取失败也不影响插件使用。
try {
  const mpFile = path.join(__dirname, "data", "maapetit", "creatures.json")
  if (!fs.existsSync(mpFile)) {
    const syncScript = path.join(__dirname, "scripts", "sync-maapetit.mjs")
    const child = spawn(process.execPath, [syncScript], {
      cwd: __dirname,
      windowsHide: true,
      stdio: "ignore"
    })
    child.on("error", (err) => {
      globalThis.logger?.warn?.(`[星布谷地] MaaPetit 手册数据首次同步启动失败：${err.message}`)
    })
    child.on("close", async (code) => {
      if (code !== 0) {
        globalThis.logger?.warn?.(`[星布谷地] MaaPetit 手册数据首次同步失败 code=${code}`)
        return
      }
      try {
        const { reloadMaapetit } = await import("./src/maapetit/store.js")
        reloadMaapetit()
        globalThis.logger?.mark?.("[星布谷地] MaaPetit 手册数据首次同步完成")
      } catch (err) {
        globalThis.logger?.warn?.(`[星布谷地] MaaPetit 数据重载失败：${err.message}`)
      }
    })
  }
} catch (err) {
  globalThis.logger?.warn?.(`[星布谷地] MaaPetit 首次同步检查失败：${err.message}`)
}

export { apps }
