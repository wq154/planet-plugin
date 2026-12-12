import { PlanetApp, rule } from "../src/app/base.js"
import { priceCard, shopCard, rankCard, activityCard, communityText } from "../src/render/communityCard.js"
import { vegetablePrices, shopItems, rankings, activities } from "../src/site/api.js"

/**
 * 星谷社区指令（只读）
 *   p菜价 [作物]      今日菜价
 *   p商店 [关键词]    格连商店
 *   p排行 [物种]      巨物排行
 *   p社区活动         活动列表
 */
export class Community extends PlanetApp {
  constructor() {
    super({
      name: "星布谷地社区",
      dsc: "菜价、商店、巨物排行与社区活动",
      rule: [
        { reg: rule("(?:今日)?菜价(?:\\s+(.+))?$"), fnc: "price" },
        { reg: rule("商店(?:\\s+(.+))?$"), fnc: "shop" },
        { reg: rule("排行(?:\\s+(\\S+))?$"), fnc: "ranking" },
        { reg: rule("社区活动(?:\\s+(.+))?$"), fnc: "activity" }
      ]
    })
  }

  /** p菜价 [作物] */
  async price(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("(?:今日)?菜价(?:\\s+(.+))?$"))
    const kw = (m?.[1] || "").trim()

    let items
    try {
      items = await vegetablePrices()
    } catch (err) {
      return e.reply(`取菜价失败：${err.message}`, false, { at: false })
    }
    if (!items.length) return e.reply("暂时没有菜价数据。", false, { at: false })

    const data = kw ? items.filter((i) => `${i.crops_data || ""}${i.related_name || ""}${i.title || ""}`.includes(kw)) : items
    if (!data.length) {
      return e.reply(`没有找到「${kw}」的菜价记录。发 p菜价 看全部。`, false, { at: false })
    }

    const card = priceCard(data)
    return this.sendCard(e, card, {
      tag: "price",
      text: communityText("price", collectPrices(data))
    })
  }

  /** p商店 [关键词] */
  async shop(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("商店(?:\\s+(.+))?$"))
    const kw = (m?.[1] || "").trim()

    let items
    try {
      items = await shopItems()
    } catch (err) {
      return e.reply(`取商店失败：${err.message}`, false, { at: false })
    }
    if (!items.length) return e.reply("暂时没有商品。", false, { at: false })

    const data = kw
      ? items.filter((i) => `${i.item_name || ""}${i.star_code || ""}${i.catalog_category || ""}${i.author_name || ""}`.includes(kw))
      : items
    if (!data.length) return e.reply(`没有找到「${kw}」相关的商品。发 p商店 看全部。`, false, { at: false })

    return this.sendCard(e, shopCard(data), { tag: "shop", text: communityText("shop", data) })
  }

  /** p排行 [物种] */
  async ranking(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("排行(?:\\s+(\\S+))?$"))
    const kw = (m?.[1] || "").trim()

    let groups
    try {
      groups = await rankings(5)
    } catch (err) {
      return e.reply(`取排行失败：${err.message}`, false, { at: false })
    }
    if (!groups.length) return e.reply("暂时没有排行数据。", false, { at: false })

    const data = kw
      ? groups.filter((g) => JSON.stringify(g).includes(kw))
      : groups
    if (!data.length) return e.reply(`没有找到「${kw}」的排行。发 p排行 看全部。`, false, { at: false })

    return this.sendCard(e, rankCard(data), { tag: "rank", text: communityText("rank", data) })
  }

  /** p社区活动 */
  async activity(e) {
    if (!this.enabled) return false
    let items
    try {
      items = await activities()
    } catch (err) {
      return e.reply(`取活动失败：${err.message}`, false, { at: false })
    }
    if (!items.length) return e.reply("暂时没有社区活动。", false, { at: false })

    return this.sendCard(e, activityCard(items), { tag: "activity", text: communityText("activity", items) })
  }
}

/** 菜价聚合（文本兜底用） */
function collectPrices(items) {
  const map = new Map()
  for (const it of items) {
    const pairs = String(it.crops_data || "").split(/[;；,，]/)
    let recorded = false
    for (const p of pairs) {
      const m = p.match(/^\s*([^:：]+)[:：]\s*(\d+(?:\.\d+)?)\s*$/)
      if (!m) continue
      recorded = true
      const name = m[1].trim()
      const val = Number(m[2])
      const prev = map.get(name)
      if (!prev || val > prev.val) map.set(name, { name, val })
    }
    if (!recorded && it.related_name && it.related_value != null) {
      const name = String(it.related_name).trim()
      const val = Number(it.related_value)
      if (!map.has(name)) map.set(name, { name, val })
    }
  }
  return [...map.values()].sort((a, b) => b.val - a.val)
}
