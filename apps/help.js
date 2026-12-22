import fs from "node:fs"
import path from "node:path"
import { PlanetApp, rule } from "../src/app/base.js"
import { helpCardHtml } from "../src/render/helpCard.js"
import { HELP_SECTIONS } from "../src/helpSections.js"
import { codexStats } from "../src/codex/store.js"
import { mpStats } from "../src/maapetit/store.js"
import { pluginRoot } from "../src/config/config.js"

const VERSION = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(pluginRoot, "package.json"), "utf8")).version || "0.0.0"
  } catch {
    return "0.0.0"
  }
})()

export class Help extends PlanetApp {
  constructor() {
    super({
      name: "星布谷地帮助",
      dsc: "星布谷地插件帮助",
      rule: [{ reg: rule("(帮助|help|菜单)(?:\\s+(.+))?$"), fnc: "help" }]
    })
  }

  async help(e) {
    if (!this.enabled) return false
    let statsRow = ""
    try {
      const s = codexStats()
      const mp = mpStats()
      statsRow = `图鉴 ${s.catalog} · 生物 ${s.creatures} · 菜谱 ${s.recipes} · 友邻 ${s.neighbors} · 花卉 ${s.flowers}`
      if (mp) statsRow += `　|　MaaPetit 作物 ${mp.crops} · 料理 ${mp.recipes} · 星屿 ${mp.islets}`
    } catch {
      statsRow = "图鉴数据还没导入"
    }

    return this.sendCard(e, helpCardHtml({ sections: HELP_SECTIONS, version: VERSION, statsRow, title: "星布谷地" }), {
      tag: "help",
      text: [
        "【星布谷地】前缀：p / planet / #星布 / #星布谷地 / #星谷",
        "",
        ...HELP_SECTIONS.map((s) => `${s.title}\n` + s.items.map((i) => `  ${i.cmd} —— ${i.desc}`).join("\n")),
        "",
        statsRow
      ].join("\n")
    })
  }
}
