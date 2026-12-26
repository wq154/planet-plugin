import { PlanetApp, rule } from "../src/app/base.js"
import { linkListCard, linkListText } from "../src/render/linkCard.js"
import { searchWiki, getWikiChannels, getWikiGuides, getBbsNews } from "../src/wiki/api.js"

/**
 * 官方资讯类指令（全部只读、短缓存）：
 *   p档案馆 <关键词>   米游社繁星档案馆搜索
 *   p档案馆            分类与用法
 *   p公告              官方版区最新公告
 *   p热帖              社区热帖
 *   p攻略 [关键词]     种星指南文章
 */
export class Wiki extends PlanetApp {
  constructor() {
    super({
      name: "星布谷地官方资讯",
      dsc: "星布谷地官方档案馆、公告、热帖与攻略查询",
      rule: [
        { reg: rule("档案馆(?:\\s+(.+))?$"), fnc: "archive" },
        { reg: rule("公告$"), fnc: "officialNews" },
        { reg: rule("热帖$"), fnc: "hotNews" },
        { reg: rule("攻略(?:\\s+(.+))?$"), fnc: "guides" }
      ]
    })
  }

  async replyList(e, { title, subtitle, items, tag, textTitle, footnote }) {
    return this.sendCard(
      e,
      linkListCard({ title, subtitle, items, footnote, tag }),
      {
        tag: `wiki-${tag}`,
        text: linkListText({ title: textTitle || title, items, footnote })
      }
    )
  }

  async archiveHint(e) {
    let channels = []
    try {
      channels = await getWikiChannels()
    } catch {
      channels = []
    }
    const lines = [
      "【米游社繁星档案馆】",
      "搜官方图鉴、攻略、灵感和放映室：",
      "· p档案馆 <关键词>，例如 p档案馆 云果",
      "· p公告 —— 官方版区最新公告",
      "· p热帖 —— 社区热帖",
      "· p攻略 [关键词] —— 种星指南"
    ]
    if (channels.length) {
      lines.push("", "栏目：" + channels.map((c) => c.name).filter(Boolean).join(" / "))
      const game = channels.find((c) => c.name === "游戏图鉴")
      if (game?.children?.length) {
        lines.push("游戏图鉴：" + game.children.map((c) => c.name).filter(Boolean).join(" / "))
      }
    }
    return e.reply(lines.join("\n"), false, { at: false })
  }

  async archive(e) {
    if (!this.enabled) return false
    const q = (this.match(e, rule("档案馆(?:\\s+(.+))?$"))?.[1] || "").trim()
    if (!q) return this.archiveHint(e)
    let list
    try {
      list = await searchWiki(q, { pageSize: 8 })
    } catch (err) {
      return e.reply(`档案馆暂时取不到数据：${err.message}`, false, { at: false })
    }
    if (!list.length) {
      return e.reply(`档案馆里没有找到「${q}」。换个关键词试试，比如 p档案馆 云果。`, false, { at: false })
    }
    const items = list.map((it) => ({
      badge: it.badge,
      title: it.title,
      subtitle: it.summary || "点击原文查看完整内容",
      meta: "来源：米游社 · 繁星档案馆",
      cover: it.icon,
      url: it.url
    }))
    return this.replyList(e, {
      title: "繁星档案馆",
      subtitle: `搜索「${q}」 · 找到 ${items.length} 条`,
      items,
      tag: "archive",
      textTitle: `繁星档案馆 · ${q}`,
      footnote: "内容来自米游社官方公开图鉴，具体以游戏内为准"
    })
  }

  async officialNews(e) {
    if (!this.enabled) return false
    let list
    try {
      list = await getBbsNews({ kind: "official", limit: 6 })
    } catch (err) {
      return e.reply(`官方公告暂时取不到：${err.message}`, false, { at: false })
    }
    if (!list.length) return e.reply("暂时没有官方公告。", false, { at: false })
    return this.replyList(e, {
      title: "官方公告",
      subtitle: `米游社星布谷地官方版区 · 最新 ${list.length} 条`,
      items: list.map((n) => ({
        badge: n.badge,
        title: n.title,
        subtitle: n.summary || "点击原文查看完整内容",
        meta: n.meta,
        cover: n.cover,
        url: n.url
      })),
      tag: "news",
      textTitle: "官方公告",
      footnote: "内容来自米游社公开版区，播放/点赞数据以原文为准"
    })
  }

  async hotNews(e) {
    if (!this.enabled) return false
    let list
    try {
      list = await getBbsNews({ kind: "hot", limit: 6 })
    } catch (err) {
      return e.reply(`社区热帖暂时取不到：${err.message}`, false, { at: false })
    }
    if (!list.length) return e.reply("暂时没有热帖。", false, { at: false })
    return this.replyList(e, {
      title: "社区热帖",
      subtitle: `米游社星空街市 · 最新 ${list.length} 条`,
      items: list.map((n) => ({
        badge: n.badge,
        title: n.title,
        subtitle: n.summary || "点击原文查看完整内容",
        meta: n.meta,
        cover: n.cover,
        url: n.url
      })),
      tag: "hot",
      textTitle: "社区热帖",
      footnote: "内容来自米游社公开版区，仅供参考"
    })
  }

  async guides(e) {
    if (!this.enabled) return false
    const q = (this.match(e, rule("攻略(?:\\s+(.+))?$"))?.[1] || "").trim()
    let list
    try {
      list = await getWikiGuides({ keyword: q, limit: 12 })
    } catch (err) {
      return e.reply(`攻略暂时取不到：${err.message}`, false, { at: false })
    }
    if (!list.length) {
      return e.reply(q ? `没有找到「${q}」相关的攻略。` : "暂时没有攻略。", false, { at: false })
    }
    return this.replyList(e, {
      title: "种星指南",
      subtitle: q ? `关键词「${q}」 · ${list.length} 篇` : `米游社繁星档案馆 · ${list.length} 篇`,
      items: list.map((it) => ({
        badge: it.badge,
        title: it.title,
        subtitle: it.summary || "点击原文查看完整内容",
        meta: [it.author, it.publishedAt ? String(it.publishedAt).slice(0, 10) : ""].filter(Boolean).join(" · "),
        cover: it.icon,
        url: it.url
      })),
      tag: "guides",
      textTitle: "种星指南",
      footnote: "内容来自米游社繁星档案馆"
    })
  }
}
