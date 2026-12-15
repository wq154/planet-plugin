import fs from "node:fs"
import path from "node:path"
import { PlanetApp, rule } from "../src/app/base.js"
import { helpCardHtml } from "../src/render/helpCard.js"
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

const SECTIONS = [
  {
    title: "图鉴查询",
    items: [
      { cmd: "p图鉴 <名>", desc: "跨图鉴查找：物品 / 生物 / 花卉 / 菜谱 / 作物" },
      { cmd: "p生物 <名>", desc: "生物详情：栖息地、季节、天气" },
      { cmd: "p物品 <名>", desc: "物品详情：品质、获取方式" },
      { cmd: "p花卉 <名>", desc: "花卉详情与杂交路线" },
      { cmd: "p菜谱 <名>", desc: "菜谱详情；也可用食材反查" },
      { cmd: "p友邻 <名>", desc: "友邻档案：生日、职业、故事" },
      { cmd: "p好感 <名>", desc: "同 p友邻" }
    ]
  },
  {
    title: "图鉴整表",
    items: [
      { cmd: "p海洋生物列表", desc: "海洋生物整表" },
      { cmd: "p海岸生物列表", desc: "海岸生物整表" },
      { cmd: "p陆地生物列表", desc: "陆地生物整表" },
      { cmd: "p家具列表", desc: "家具整表（可分页）" },
      { cmd: "p服饰列表", desc: "服饰整表（可分页）" },
      { cmd: "p花卉列表", desc: "花卉整表" },
      { cmd: "p菜谱列表", desc: "菜谱整表" },
      { cmd: "p友邻列表", desc: "友邻整表" }
    ]
  },
  {
    title: "星屿",
    items: [
      { cmd: "p星屿列表", desc: "三个区域的星屿一览" },
      { cmd: "p星屿 <名>", desc: "单岛产出与所在区域" },
      { cmd: "p星屿特产 <名>", desc: "反查哪座岛产这个" }
    ]
  },
  {
    title: "星谷社区",
    items: [
      { cmd: "p菜价 [作物]", desc: "今日菜价，读官方市集实时数据" },
      { cmd: "p菜价榜 [前N名]", desc: "各作物报价最高的星空码，可复制" },
      { cmd: "p商店 [页码] [关键词]", desc: "全服商店，按星空码分组，已去重，可分页" },
      { cmd: "p我的商店", desc: "看自己账号的官方市集：访问码 / 菜价 / 种子 / 商品" },
      { cmd: "p商店 识别", desc: "引用一张商店截图，识别商品名并绑定到你的星空码" },
      { cmd: "p上传数据 [开|关]", desc: "识别到的新商品是否自动上传到公开站" },
      { cmd: "p排行 [物种]", desc: "巨物体型排行" },
      { cmd: "p社区活动", desc: "社群组织的活动与奖励" }
    ]
  },
  {
    title: "发布与绑定",
    items: [
      { cmd: "p我的星空码", desc: "星空码即官方市集访问码，可自动获取" },
      { cmd: "p绑定星空码 <码>", desc: "手动绑定星空码（自动获取失败时用）" },
      { cmd: "p我的星空码", desc: "查看已绑定的星空码" },
      { cmd: "p菜价 发布 <作物> <价>", desc: "提交今日菜价，可一次多条" },
      { cmd: "p商店 发布 <商品>", desc: "提交格连商店商品" },
      { cmd: "p寄售 发布 <物品> [价] [数]", desc: "提交寄售信息" },
      { cmd: "p求购 发布 <物品> [数]", desc: "提交求购信息" },
      { cmd: "p组队 发布 <标题> <玩法> <人数> <时间>", desc: "发布联机组队" },
      { cmd: "p邀请码 <码>", desc: "分享邀请码" }
    ]
  },
  {
    title: "米游社",
    items: [
      { cmd: "p绑定ck <Cookie>", desc: "绑定米游社 Cookie（建议私聊）" },
      { cmd: "p名片", desc: "星球名片：入住天数 / 露卡树 / 万象收藏" },
      { cmd: "p资料", desc: "同 p名片；可加 uid" },
      { cmd: "p签到", desc: "星布谷地每日签到" },
      { cmd: "p签到奖励", desc: "本月签到奖励日历" },
      { cmd: "p兑换码", desc: "全部可用兑换码（实时接口 + 本地快照）" },
      { cmd: "p兑换 <码>", desc: "兑换单个兑换码" },
      { cmd: "p一键兑换", desc: "把所有没换过的码逐个兑换（约 6 秒一个）" },
      { cmd: "p解绑ck", desc: "解绑 Cookie" }
    ]
  },
  {
    title: "说明",
    items: [
      { cmd: "前缀", desc: "p / planet / #星布 / #星布谷地 / #星谷 任选" },
      { cmd: "数据来源", desc: "图鉴来自社区整理，米游社数据来自官方接口" },
      { cmd: "版本", desc: `v${VERSION}` }
    ]
  }
]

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
      statsRow = `图鉴：物品 ${s.catalog} · 生物 ${s.creatures} · 菜谱 ${s.recipes} · 友邻 ${s.neighbors} · 花卉 ${s.flowers}`
      if (mp) statsRow += `\nMaaPetit 手册：作物 ${mp.crops} · 花卉 ${mp.flowers} · 料理 ${mp.recipes} · 星屿 ${mp.islets}`
    } catch {
      statsRow = "图鉴数据还没导入"
    }

    return this.sendCard(e, helpCardHtml({ sections: SECTIONS, version: VERSION, statsRow, title: "星布谷地" }), {
      tag: "help",
      text: [
        "【星布谷地】前缀：p / planet / #星布 / #星布谷地 / #星谷",
        "",
        ...SECTIONS.map((s) => `${s.title}\n` + s.items.map((i) => `  ${i.cmd} —— ${i.desc}`).join("\n")),
        "",
        statsRow
      ].join("\n")
    })
  }
}
