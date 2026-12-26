import { spawn } from "node:child_process"
import path from "node:path"
import { PlanetApp, rule } from "../src/app/base.js"
import { pluginRoot, getCfg } from "../src/config/config.js"
import { reload } from "../src/codex/store.js"
import { reloadMaapetit } from "../src/maapetit/store.js"
import { resetIconIndex } from "../src/site/icons.js"
import { resetOcrDict } from "../src/ocr/ocr.js"
import { pruneShops } from "../src/site/shops.js"
import { getDataStatus, formatDataStatus } from "../src/status.js"

const SCRIPT = path.join(pluginRoot, "scripts", "sync-data.mjs")
let syncInflight = null

/**
 * 图鉴数据自动同步
 *   - 定时任务按 config.yaml 的 sync.cron 执行
 *   - p同步数据 手动触发（管理员）
 */
export class Sync extends PlanetApp {
  constructor() {
    const conf = getCfg()?.sync || {}
    super({
      name: "星布谷地数据同步",
      dsc: "从图鉴站同步菜谱 / 友邻 / 花卉 / 星屿 / 兑换码",
      rule: [
        { reg: rule("(?:同步|更新)数据$"), fnc: "sync" },
        { reg: rule("(?:数据|同步)状态$"), fnc: "status" }
      ],
      task: [
        // 每天 6 点清掉前一天的本地商店识别数据（商店每日刷新）
        {
          name: "[planet-plugin]本地商店数据清理",
          cron: "0 0 6 * * ?",
          fnc: () => {
            const n = pruneShops()
            if (n) globalThis.logger?.mark?.(`[星布谷地] 已清理 ${n} 条过期商店数据`)
          }
        },
        ...(conf.enabled === false
          ? []
          : [
              {
                name: "[planet-plugin]图鉴数据自动同步",
                cron: conf.cron || "0 10 4 * * ?",
                fnc: () => this.runSync(false)
              }
            ])
      ]
    })
  }

  runSync(verbose = true) {
    if (syncInflight) return syncInflight
    syncInflight = new Promise((resolve) => {
      const child = spawn(process.execPath, [SCRIPT], {
        cwd: pluginRoot,
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"]
      })
      let out = ""
      let err = ""
      child.stdout?.on("data", (b) => (out += b.toString()))
      child.stderr?.on("data", (b) => (err += b.toString()))
      const timer = setTimeout(() => {
        try {
          child.kill()
        } catch {
          /* 超时忽略 */
        }
      }, 180000)
      child.on("close", (code) => {
        clearTimeout(timer)
        syncInflight = null
        reload()
        reloadMaapetit()
        resetIconIndex()
        resetOcrDict()
        if (verbose) globalThis.logger?.mark?.(`[星布谷地] 数据同步完成 code=${code}`)
        resolve({ code, out: out.trim(), err: err.trim() })
      })
      child.on("error", (e) => {
        clearTimeout(timer)
        syncInflight = null
        resolve({ code: -1, out, err: e.message })
      })
    })
    return syncInflight
  }

  async status(e) {
    if (!this.enabled) return false
    return e.reply(formatDataStatus(getDataStatus()), false, { at: false })
  }

  async sync(e) {
    if (!this.enabled) return false
    if (e && !e.isMaster) return e.reply("只有管理员能触发数据同步。", false, { at: false })
    if (syncInflight) return e.reply("数据同步正在进行中，请稍候。", false, { at: false })

    await e.reply("正在同步图鉴数据…", false, { at: false })
    const r = await this.runSync(false)
    const tail = r.out.split("\n").filter(Boolean).slice(-6).join("\n")
    if (r.code !== 0) {
      return e.reply(`同步失败 code=${r.code}\n${(r.err || r.out).slice(-300)}`, false, { at: false })
    }
    return e.reply(["同步完成", tail].filter(Boolean).join("\n"), false, { at: false })
  }
}
