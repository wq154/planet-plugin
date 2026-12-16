import { PlanetApp, rule } from "../src/app/base.js"
import { codexDetail, codexList, codexText } from "../src/render/codexCard.js"
import { codeCard, codeText } from "../src/render/codeCard.js"
import { extraFields, mpRecipeList, mpRecipeToEntry, findMpRecipe } from "../src/maapetit/store.js"
import {
  findAny, searchIn, listBy, creatures, recipes, neighbors, flowers, crops,
  catalogItems, islandRegions, codexStats, allCodes, codeInstructions
} from "../src/codex/store.js"

/**
 * 图鉴类指令
 *   p图鉴|物品|生物|服装|作物 <名>      跨图鉴详情
 *   p花卉 <名>                          花卉详情
 *   p菜谱 <名>                          菜谱详情，支持食材反查
 *   p友邻|好感 <名>                     友邻档案
 *   p星屿列表 | p星屿 <名> | p星屿特产 <名>
 *   p<类别>列表 [页码]                  类别整表
 *   p兑换码 [码]
 */
export class Codex extends PlanetApp {
  constructor() {
    super({
      name: "星布谷地图鉴",
      dsc: "星布谷地图鉴：物品/生物/花卉/菜谱/友邻/星屿",
      rule: [
        { reg: rule("星屿特产\\s+(.+)$"), fnc: "islandSpecialty" },
        { reg: rule("星屿列表$"), fnc: "islandList" },
        { reg: rule("星屿\\s+(\\S+)$"), fnc: "islandDetail" },
        { reg: rule("(海洋生物|海岸生物|陆地生物|生物|花卉|友邻|菜谱|家具|服饰|发型|作物|物品)列表(?:\\s*(\\d+))?$"), fnc: "listCodex" },
        { reg: rule("花卉\\s+(\\S+)$"), fnc: "flower" },
        { reg: rule("菜谱\\s+(.+)$"), fnc: "recipe" },
        { reg: rule("(?:友邻|好感)\\s+(\\S+)$"), fnc: "neighbor" },
        { reg: rule("(?:友邻|好感)$"), fnc: "neighborHint" },
        { reg: rule("菜谱$"), fnc: "recipeHint" },
        { reg: rule("(?:兑换码|code|cdk)(?:\\s+(\\S+))?$"), fnc: "codes" },
        { reg: rule("作物\\s+(\\S+)$"), fnc: "crop" },
        { reg: rule("(?:图鉴|物品|生物|服装|作物)\\s+(.+)$"), fnc: "detail" }
      ]
    })
  }

  /** p图鉴 <名> —— 跨图鉴查找 */
  async detail(e) {
    if (!this.enabled) return false
    const q = (this.match(e, rule("(?:图鉴|物品|生物|服装|作物)\\s+(.+)$"))?.[1] || "").trim()
    if (!q) return e.reply("用法：p图鉴 <名称>，例如 p图鉴 草鱼", false, { at: false })

    const hit = findAny(q)
    if (!hit) {
      return this.sendEmpty(e, `没有找到「${q}」`, "换个名字试试，或者发 p家具列表 / p生物列表 浏览全部。")
    }
    return this.sendCard(e, codexDetail(hit.type, hit.entry, extraFields(hit.type, hit.entry)), {
      tag: `codex-${hit.type}`,
      text: codexText(hit.type, hit.entry)
    })
  }

  async crop(e) {
    const q = (this.match(e, rule("作物\\s+(\\S+)$"))?.[1] || "").trim()
    const hit = crops().find((c) => c.name === q) || crops().find((c) => c.name.includes(q))
    if (!hit) return this.sendEmpty(e, `没有找到作物「${q}」`, "试试 p作物列表 看全部作物。")
    return this.sendCard(e, codexDetail("crop", hit, extraFields("crop", hit)), {
      tag: "codex-crop",
      text: codexText("crop", hit)
    })
  }

  async flower(e) {
    const q = (this.match(e, rule("花卉\\s+(\\S+)$"))?.[1] || "").trim()
    const hit = flowers().find((f) => f.name === q) || flowers().find((f) => f.name.includes(q))
    if (!hit) return this.sendEmpty(e, `没有找到花卉「${q}」`, "试试 p花卉列表 看全部花种。")
    return this.sendCard(e, codexDetail("flower", hit, extraFields("flower", hit)), { tag: "codex-flower", text: codexText("flower", hit) })
  }

  async recipe(e) {
    const q = (this.match(e, rule("菜谱\\s+(.+)$"))?.[1] || "").trim()
    const all = allRecipeEntries()
    // 先按菜名，再按食材反查
    const byName = all.find((r) => r.name === q) || all.find((r) => r.name.includes(q))
    if (byName) {
      return this.sendCard(e, codexDetail("recipe", byName, extraFields("recipe", byName)), { tag: "codex-recipe", text: codexText("recipe", byName) })
    }
    const byIng = all.filter((r) =>
      (r.ingredients || []).some((i) => (i.names || []).some((n) => String(n).includes(q)))
    )
    if (!byIng.length) {
      return this.sendEmpty(e, `没有找到「${q}」相关的菜谱`, "菜名或食材名都可以查，例如 p菜谱 番茄。")
    }
    return this.sendCard(
      e,
      codexList({ title: `用到「${q}」的菜谱`, subtitle: `共 ${byIng.length} 道`, items: byIng, type: "recipe" }),
      { tag: "codex-recipe-list", text: `用到「${q}」的菜谱共 ${byIng.length} 道：\n` + byIng.slice(0, 12).map((x) => `· ${x.name}`).join("\n") }
    )
  }

  async recipeHint(e) {
    const all = allRecipeEntries()
    return this.sendCard(
      e,
      codexList({ title: "菜谱列表", subtitle: `共 ${all.length} 道`, items: all, type: "recipe", pageSize: 20 }),
      { tag: "codex-recipes", text: `菜谱共 ${all.length} 道，发 p菜谱 <菜名> 查详情。` }
    )
  }

  async neighbor(e) {
    const q = (this.match(e, rule("(?:友邻|好感)\\s+(\\S+)$"))?.[1] || "").trim()
    const hit = neighbors().find((n) => n.name === q) || neighbors().find((n) => n.name.includes(q))
    if (!hit) return this.sendEmpty(e, `没有找到友邻「${q}」`, "试试 p友邻列表 看全部友邻。")
    return this.sendCard(e, codexDetail("neighbor", hit, extraFields("neighbor", hit)), { tag: "codex-neighbor", text: codexText("neighbor", hit) })
  }

  async neighborHint(e) {
    const all = neighbors()
    return this.sendCard(
      e,
      codexList({ title: "友邻列表", subtitle: `共 ${all.length} 位`, items: all, type: "neighbor" }),
      { tag: "codex-neighbors", text: `友邻共 ${all.length} 位，发 p友邻 <名字> 查档案。` }
    )
  }

  /** 各类整表 */
  async listCodex(e) {
    const m = this.match(e, rule("(海洋生物|海岸生物|陆地生物|生物|花卉|友邻|菜谱|家具|服饰|发型|作物|物品)列表(?:\\s*(\\d+))?$"))
    const kind = m?.[1] || ""
    const page = Number(m?.[2] || 1)

    const map = {
      海洋生物: { type: "creature", filter: "水生", title: "海洋生物列表" },
      海岸生物: { type: "creature", filter: "海岸", title: "海岸生物列表" },
      陆地生物: { type: "creature", filter: "陆地", title: "陆地生物列表" },
      花卉: { type: "flower", title: "花卉列表" },
      友邻: { type: "neighbor", title: "友邻列表" },
      菜谱: { type: "recipe", title: "菜谱列表" },
      家具: { type: "catalog", filter: "家具", title: "家具列表" },
      服饰: { type: "catalog", filter: "服饰", title: "服饰列表" },
      发型: { type: "catalog", filter: "发型", title: "发型列表" },
      作物: { type: "crop", title: "作物列表" },
      生物: { type: "creature", title: "生物列表" },
      物品: { type: "catalog", title: "物品列表" }
    }
    const cfg = map[kind]
    if (!cfg) return false

    let items = listBy(cfg.type, cfg.filter)
    if (!items.length) return this.sendEmpty(e, `${cfg.title}暂无数据`, "数据还没导入完整。")

    return this.sendCard(
      e,
      codexList({ title: cfg.title, subtitle: `共 ${items.length} 条`, items, type: cfg.type, page }),
      { tag: `list-${cfg.type}`, text: `${cfg.title}共 ${items.length} 条。` }
    )
  }


  /** p兑换码 [码] —— 实时接口 + 本地快照合并 */
  async codes(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("(?:兑换码|code|cdk)(?:\\s+(\\S+))?$"))
    const q = (m?.[1] || "").trim().toUpperCase()
    const all = allCodes()
    if (!all.length) return this.sendEmpty(e, "暂时没有兑换码", "稍后再试，或发 p同步数据 拉一次最新数据。")

    if (q) {
      const hit = all.find((c) => c.code.toUpperCase() === q) || all.find((c) => c.code.toUpperCase().includes(q))
      if (!hit) return this.sendEmpty(e, `没有找到兑换码「${q}」`, "发 p兑换码 看全部。")
      return e.reply([`兑换码：${hit.code}`, `奖励：${hit.reward || "—"}`, `来源：${hit.source}`].join("\n"), false, { at: false })
    }

    const data = { codes: all, instructions: codeInstructions() }
    return this.sendCard(e, codeCard(data), { tag: "codes", text: codeText(data) })
  }
  /** 星屿列表 / 详情 / 特产反查 */
  async islandList(e) {
    const regions = islandRegions()
    if (!regions.length) return this.sendEmpty(e, "星屿数据为空", "数据还没导入。")
    const lines = ["【星屿列表】"]
    for (const r of regions) {
      lines.push(`\n${r.name || r.id}（${(r.islands || []).length} 座）`)
      for (const i of r.islands || []) lines.push(`· ${i.name}`)
    }
    return e.reply(lines.join("\n"), false, { at: false })
  }

  async islandDetail(e) {
    const q = (this.match(e, rule("星屿\\s+(\\S+)$"))?.[1] || "").trim()
    const regions = islandRegions()
    let hit = null
    for (const r of regions) {
      for (const i of r.islands || []) {
        if (i.name === q || i.name.includes(q)) hit = { region: r, island: i }
      }
    }
    if (!hit) return this.sendEmpty(e, `没有找到星屿「${q}」`, "发 p星屿列表 看全部星屿。")
    const lines = [
      `【${hit.island.name}】`,
      `区域：${hit.region.name || hit.region.id}`,
      hit.island.specialty ? `特产：${hit.island.specialty}` : "",
      hit.island.produce ? `产出：${hit.island.produce}` : "",
      hit.island.creatures ? `生物：${hit.island.creatures}` : ""
    ].filter(Boolean)
    const extra = extraFields("island", { name: hit.island.name }).fields || {}
    for (const [k, v] of Object.entries(extra)) {
      if (["区域", "生物", "特产"].includes(k)) continue
      lines.push(`${k}：${v}`)
    }
    return e.reply(lines.join("\n"), false, { at: false })
  }

  async islandSpecialty(e) {
    const q = (this.match(e, rule("星屿特产\\s+(.+)$"))?.[1] || "").trim()
    const regions = islandRegions()
    const hits = []
    for (const r of regions) {
      for (const i of r.islands || []) {
        const blob = `${i.specialty || ""} ${i.produce || ""}`
        if (blob.includes(q)) hits.push({ region: r.name || r.id, name: i.name, specialty: i.specialty })
      }
    }
    if (!hits.length) return this.sendEmpty(e, `没有找到特产「${q}」`, "试试别的名字，或发 p星屿列表。")
    return e.reply(
      [`【特产「${q}」产出星屿】`, ...hits.map((h) => `· ${h.name}（${h.region}）`)].join("\n"),
      false,
      { at: false }
    )
  }
}

/** 现有图鉴的菜谱 + MaaPetit 补充的菜谱（去重） */
function allRecipeEntries() {
  const ours = recipes()
  const names = new Set(ours.map((r) => r.name))
  const extra = mpRecipeList()
    .filter((r) => r?.name && !names.has(r.name))
    .map((r) => mpRecipeToEntry(r))
    .filter(Boolean)
  return [...ours, ...extra]
}
