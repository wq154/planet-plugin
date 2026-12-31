import { PlanetApp, rule } from "../src/app/base.js"
import { codexDetail, codexList, codexText, flowerChartCard, flowerChartText } from "../src/render/codexCard.js"
import { codeCard, codeText } from "../src/render/codeCard.js"
import { extraFields } from "../src/starvale/store.js"
import { buildFlowerTree } from "../src/codex/flowerTree.js"
import { isExpired } from "../src/site/time.js"
import {
  findAny, findByType, findIsland, findIslandsBySpecialty,
  flowerCrossbreeds, flowerChart as buildFlowerChart, flowerFamily, listBy, allRecipes, neighbors, islandRegions, allCodes, codeInstructions
} from "../src/codex/store.js"

function extraFor(type, entry) {
  const extra = extraFields(type, entry)
  if (type === "flower" && entry?.name) {
    const family = String(entry.family || "").trim()
    const group = family ? buildFlowerChart(family).find((g) => g.family === family) : null
    const familyInfo = group || (family ? flowerFamily(family) : null)
    const familyFlowers = group?.flowers || (familyInfo?.flowers || []).map((f) => f.name).filter(Boolean)
    const meta = group?.meta || Object.fromEntries((familyInfo?.flowers || []).map((f) => [f.name, { icon: f.icon || "", grade: f.grade || "" }]))
    return {
      ...extra,
      crossbreeds: flowerCrossbreeds(entry.name),
      tree: group ? buildFlowerTree(group.recipes) : null,
      meta,
      family,
      familyFlowers,
      focus: entry.name
    }
  }
  return extra
}

/** 花卉详情：先按花名，再按花系（兼容错字/末尾“花”） */
function findFlowerEntry(q) {
  const hit = findByType("flower", q)
  if (hit) return hit
  const family = flowerFamily(q)
  if (family?.flowers?.length) return { entry: family.flowers[0] }
  return null
}

/**
 * 图鉴类指令
 *   p图鉴 <名>                          跨图鉴详情（专门图鉴优先）
 *   p物品 <名>                          物品图鉴详情
 *   p生物 <名>                          生物图鉴详情
 *   p服装|服饰|发型 <名>                服饰/发型详情
 *   p作物 <名>                          作物详情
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
        { reg: rule("星屿\\s+(.+)$"), fnc: "islandDetail" },
        { reg: rule("(海洋生物|海岸生物|陆地生物|生物|花卉|友邻|菜谱|家具|服饰|发型|作物|物品)列表(?:\\s*(\\d+))?$"), fnc: "listCodex" },
        { reg: rule("花卉\\s*杂交(?:图)?(?:\\s+(.+))?$"), fnc: "flowerChart" },
        { reg: rule("花卉\\s+(.+)$"), fnc: "flower" },
        { reg: rule("菜谱\\s+(.+)$"), fnc: "recipe" },
        { reg: rule("(?:友邻|好感)\\s+(.+)$"), fnc: "neighbor" },
        { reg: rule("(?:友邻|好感)$"), fnc: "neighborHint" },
        { reg: rule("菜谱$"), fnc: "recipeHint" },
        { reg: rule("(?:兑换码|code|cdk)(?:\\s+(\\S+))?$"), fnc: "codes" },
        { reg: rule("作物\\s+(.+)$"), fnc: "crop" },
        { reg: rule("生物\\s+(.+)$"), fnc: "creature" },
        { reg: rule("(?:服装|服饰|发型)\\s+(.+)$"), fnc: "outfit" },
        { reg: rule("物品\\s+(.+)$"), fnc: "item" },
        { reg: rule("图鉴\\s+(.+)$"), fnc: "detail" }
      ]
    })
  }

  /** p图鉴 <名> —— 跨图鉴查找 */
  async detail(e) {
    if (!this.enabled) return false
    const q = (this.match(e, rule("图鉴\\s+(.+)$"))?.[1] || "").trim()
    if (!q) return e.reply("用法：p图鉴 <名称>，例如 p图鉴 草鱼", false, { at: false })

    let hit = findAny(q)
    if (!hit) {
      const flower = findFlowerEntry(q)
      if (flower) hit = { type: "flower", entry: flower.entry }
    }
    if (!hit) {
      return this.sendEmpty(e, `没有找到「${q}」`, "换个名字试试，或者发 p家具列表 / p生物列表 浏览全部。")
    }
    const extra = extraFor(hit.type, hit.entry)
    return this.sendCard(e, codexDetail(hit.type, hit.entry, extra), {
      tag: `codex-${hit.type}`,
      text: codexText(hit.type, hit.entry, extra)
    })
  }

  /** p物品 <名> —— 物品图鉴查找 */
  async item(e) {
    if (!this.enabled) return false
    const q = (this.match(e, rule("物品\\s+(.+)$"))?.[1] || "").trim()
    const hit = findByType("catalog", q)
    if (!hit) return this.sendEmpty(e, `没有找到物品「${q}」`, "试试 p物品列表 / p家具列表 浏览全部。")
    const extra = extraFor("catalog", hit.entry)
    return this.sendCard(e, codexDetail("catalog", hit.entry, extra), {
      tag: "codex-catalog",
      text: codexText("catalog", hit.entry, extra)
    })
  }

  /** p生物 <名> —— 生物图鉴查找 */
  async creature(e) {
    if (!this.enabled) return false
    const q = (this.match(e, rule("生物\\s+(.+)$"))?.[1] || "").trim()
    const hit = findByType("creature", q)
    if (!hit) return this.sendEmpty(e, `没有找到生物「${q}」`, "试试 p生物列表 / p海洋生物列表 看全部生物。")
    const extra = extraFor("creature", hit.entry)
    return this.sendCard(e, codexDetail("creature", hit.entry, extra), {
      tag: "codex-creature",
      text: codexText("creature", hit.entry, extra)
    })
  }

  /** p服装|服饰|发型 <名> —— 服饰与发型查找 */
  async outfit(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("(服装|服饰|发型)\\s+(.+)$"))
    const kind = m?.[1] || "服装"
    const q = (m?.[2] || "").trim()
    const categories = kind === "发型" ? ["发型"] : kind === "服饰" ? ["服饰"] : ["服饰", "发型"]
    const hit = findByType("catalog", q, { categories })
    if (!hit) return this.sendEmpty(e, `没有找到${kind}「${q}」`, "试试 p服饰列表 / p发型列表 看全部。")
    const extra = extraFor("catalog", hit.entry)
    return this.sendCard(e, codexDetail("catalog", hit.entry, extra), {
      tag: "codex-catalog",
      text: codexText("catalog", hit.entry, extra)
    })
  }

  async crop(e) {
    if (!this.enabled) return false
    const q = (this.match(e, rule("作物\\s+(.+)$"))?.[1] || "").trim()
    const hit = findByType("crop", q)
    if (!hit) return this.sendEmpty(e, `没有找到作物「${q}」`, "试试 p作物列表 看全部作物。")
    const extra = extraFor("crop", hit.entry)
    return this.sendCard(e, codexDetail("crop", hit.entry, extra), {
      tag: "codex-crop",
      text: codexText("crop", hit.entry, extra)
    })
  }

  async flower(e) {
    if (!this.enabled) return false
    const q = (this.match(e, rule("花卉\\s+(.+)$"))?.[1] || "").trim()
    const hit = findFlowerEntry(q)
    if (!hit) return this.sendEmpty(e, `没有找到花卉「${q}」`, "试试 p花卉列表 看全部花种。")
    const extra = extraFor("flower", hit.entry)
    return this.sendCard(e, codexDetail("flower", hit.entry, extra), {
      tag: "codex-flower",
      text: codexText("flower", hit.entry, extra)
    })
  }

  /** p花卉杂交图 [花系] —— 全部杂交路线 */
  async flowerChart(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("花卉\\s*杂交(?:图)?(?:\\s+(.+))?$"))
    const q = (m?.[1] || "").trim()
    const groups = buildFlowerChart(q)
    if (!groups.length) {
      const family = q ? flowerFamily(q) : null
      if (family && !family.recipes.length) {
        const names = family.flowers.map((f) => f.name).filter(Boolean)
        return e.reply(
          `「${family.family}」目前没有杂交配方。${names.length ? `\n可用花种：${names.join("、")}` : ""}`,
          false,
          { at: false }
        )
      }
      return this.sendEmpty(
        e,
        q ? `没有找到「${q}」的杂交配方` : "暂时没有杂交配方",
        "试试 p花卉杂交图 看全部花系，或 p花卉列表 看全部花种。"
      )
    }
    return this.sendCard(
      e,
      flowerChartCard(groups, { subtitle: q ? `花系：${q} · ${groups.length} 个花系` : "" }),
      {
        tag: "flower-chart",
        text: flowerChartText(groups)
      }
    )
  }

  async recipe(e) {
    if (!this.enabled) return false
    const q = (this.match(e, rule("菜谱\\s+(.+)$"))?.[1] || "").trim()
    const all = allRecipes()
    // 先按菜名，再按食材反查
    const byName = all.find((r) => r.name === q) || all.find((r) => String(r.name || "").includes(q))
    if (byName) {
      const extra = extraFor("recipe", byName)
      return this.sendCard(e, codexDetail("recipe", byName, extra), {
        tag: "codex-recipe",
        text: codexText("recipe", byName, extra)
      })
    }
    const byIng = all.filter((r) =>
      (r.ingredients || []).some((i) => (i.names || []).some((n) => String(n).includes(q)))
    )
    if (!byIng.length) {
      return this.sendEmpty(e, `没有找到「${q}」相关的菜谱`, "菜名或食材名都可以查，例如 p菜谱 番茄。")
    }
    return this.sendCard(
      e,
      codexList({ title: `用到「${q}」的菜谱`, subtitle: `共 ${byIng.length} 道`, items: byIng, type: "recipe", pageSize: Math.max(24, byIng.length), pageCmd: false }),
      {
        tag: "codex-recipe-list",
        text: `用到「${q}」的菜谱共 ${byIng.length} 道：\n` + byIng.slice(0, 12).map((x) => `· ${x.name}`).join("\n")
      }
    )
  }

  async recipeHint(e) {
    if (!this.enabled) return false
    const all = allRecipes()
    return this.sendCard(
      e,
      codexList({ title: "菜谱列表", subtitle: `共 ${all.length} 道`, items: all, type: "recipe" }),
      { tag: "codex-recipes", text: `菜谱共 ${all.length} 道，发 p菜谱 <菜名> 查详情。` }
    )
  }

  async neighbor(e) {
    if (!this.enabled) return false
    const q = (this.match(e, rule("(?:友邻|好感)\\s+(.+)$"))?.[1] || "").trim()
    const hit = findByType("neighbor", q)
    if (!hit) return this.sendEmpty(e, `没有找到友邻「${q}」`, "试试 p友邻列表 看全部友邻。")
    const extra = extraFor("neighbor", hit.entry)
    return this.sendCard(e, codexDetail("neighbor", hit.entry, extra), {
      tag: "codex-neighbor",
      text: codexText("neighbor", hit.entry, extra)
    })
  }

  async neighborHint(e) {
    if (!this.enabled) return false
    const all = neighbors()
    return this.sendCard(
      e,
      codexList({ title: "友邻列表", subtitle: `共 ${all.length} 位`, items: all, type: "neighbor" }),
      { tag: "codex-neighbors", text: `友邻共 ${all.length} 位，发 p友邻 <名字> 查档案。` }
    )
  }

  /** 各类整表 */
  async listCodex(e) {
    if (!this.enabled) return false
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

    const items = listBy(cfg.type, cfg.filter)
    if (!items.length) return this.sendEmpty(e, `${cfg.title}暂无数据`, "数据还没导入完整。")

    return this.sendCard(
      e,
      codexList({ title: cfg.title, subtitle: `共 ${items.length} 条`, items, type: cfg.type, page }),
      { tag: `list-${cfg.type}`, text: `${cfg.title}共 ${items.length} 条。` }
    )
  }

  /** p兑换码 [码] —— xinggu + holyfox 快照合并，列表只显示未过期 */
  async codes(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("(?:兑换码|code|cdk)(?:\\s+(\\S+))?$"))
    const q = (m?.[1] || "").trim().toUpperCase()
    const all = allCodes()
    if (!all.length) return this.sendEmpty(e, "暂时没有兑换码", "稍后再试，或发 p同步数据 拉一次最新数据。")

    if (q) {
      const hit = all.find((c) => c.code.toUpperCase() === q) || all.find((c) => c.code.toUpperCase().includes(q))
      if (!hit) return this.sendEmpty(e, `没有找到兑换码「${q}」`, `要兑换新码请发 p兑换 ${q}；发 p兑换码 看全部。`)
      const expired = isExpired(hit.expires)
      return e.reply(
        [
          `兑换码：${hit.code}`,
          `奖励：${hit.reward || "—"}`,
          `来源：${hit.source}`,
          hit.expires ? `到期：${hit.expires}` : "",
          `状态：${expired ? "已过期" : "可用"}`
        ]
          .filter(Boolean)
          .join("\n"),
        false,
        { at: false }
      )
    }

    const usable = all.filter((c) => !isExpired(c.expires))
    if (!usable.length) {
      return this.sendEmpty(e, "当前没有未过期兑换码", "发 p同步数据 更新兑换码快照。")
    }
    const data = { codes: usable, instructions: codeInstructions() }
    return this.sendCard(e, codeCard(data), { tag: "codes", text: codeText(data) })
  }

  /** 星屿列表 / 详情 / 特产反查 */
  async islandList(e) {
    if (!this.enabled) return false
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
    if (!this.enabled) return false
    const q = (this.match(e, rule("星屿\\s+(.+)$"))?.[1] || "").trim()
    const hit = findIsland(q)
    if (!hit) return this.sendEmpty(e, `没有找到星屿「${q}」`, "发 p星屿列表 看全部星屿。")
    const lines = [
      `【${hit.island.name}】`,
      `区域：${hit.region.name || hit.region.id}`,
      hit.island.specialty ? `特产：${hit.island.specialty}` : "",
      hit.island.produce ? `产出：${hit.island.produce}` : "",
      hit.island.trees ? `树木：${hit.island.trees}` : "",
      hit.island.flowers ? `花卉：${hit.island.flowers}` : "",
      hit.island.creatures ? `生物：${hit.island.creatures}` : "",
      hit.island.note ? `备注：${hit.island.note}` : ""
    ].filter(Boolean)
    const extra = extraFields("island", { name: hit.island.name }).fields || {}
    for (const [k, v] of Object.entries(extra)) {
      if (["区域", "生物", "特产"].includes(k)) continue
      lines.push(`${k}：${v}`)
    }
    return e.reply(lines.join("\n"), false, { at: false })
  }

  async islandSpecialty(e) {
    if (!this.enabled) return false
    const q = (this.match(e, rule("星屿特产\\s+(.+)$"))?.[1] || "").trim()
    const hits = findIslandsBySpecialty(q)
    if (!hits.length) return this.sendEmpty(e, `没有找到特产「${q}」`, "试试别的名字，或发 p星屿列表。")
    return e.reply(
      [`【特产「${q}」产出星屿】`, ...hits.map((h) => `· ${h.name}（${h.region}）`)].join("\n"),
      false,
      { at: false }
    )
  }
}
