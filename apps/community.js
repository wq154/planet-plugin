import fs from "node:fs"
import path from "node:path"
import { PlanetApp, rule, PREFIX } from "../src/app/base.js"
import { pluginRoot } from "../src/config/config.js"
import { priceCard, shopCard, rankCard, activityCard, communityText, priceRankCard, priceRankText, priceRankMarkdown, shopMarkdown, shopText, shopGalleryCard } from "../src/render/communityCard.js"
import { marketPriceCard, marketShopCard, marketText, myMarketCard, myMarketText } from "../src/render/marketCard.js"
import { vegetablePrices, shopItems, rankings, activities, wantedItems, consignmentItems } from "../src/site/api.js"
import {
  publishPrice,
  publishShopItem,
  publishConsignment,
  publishWanted,
  publishTeam,
  publishInvite
} from "../src/site/publish.js"
import { getStarCode, setStarCode, removeStarCode, isValidStarCode } from "../src/site/starcode.js"
import { upsertShop, localGroups, pruneShops, listShops } from "../src/site/shops.js"
import { loadSettings, saveSettings } from "../src/site/settings.js"
import { getHygToken, fetchMarketHome, fetchGoodsList } from "../src/mys/marketApi.js"
import { resolveHygAccount } from "../src/mys/context.js"
import { catalogItems, crops } from "../src/codex/store.js"
import { recognizeShop } from "../src/ocr/ocr.js"
import os from "node:os"

const BIND_FILE = path.join(pluginRoot, "data", "bind.json")

/**
 * 星谷社区指令
 * 查询：p菜价 / p商店 / p排行 / p社区活动
 * 绑定：p绑定星空码 <码> / p我的星空码 / p解绑星空码
 * 发布：p菜价 发布 / p商店 发布 / p寄售 发布 / p求购 发布 / p组队 发布 / p邀请码 <码>
 */
export class Community extends PlanetApp {
  constructor() {
    super({
      name: "星布谷地社区",
      dsc: "菜价、商店、排行、活动查询与发布",
      rule: [
        { reg: rule("(?:绑定|设置)星空码\\s*([A-Za-z0-9]{6,12})$"), fnc: "bindStarCode" },
        { reg: rule("我的星空码$"), fnc: "myStarCode" },
        { reg: rule("解绑星空码$"), fnc: "unbindStarCode" },

        { reg: rule("(?:今日)?菜价\\s*发布\\s+(.+)$"), fnc: "publishPrice" },
        { reg: rule("商店\\s*发布\\s+(.+)$"), fnc: "publishShop" },
        { reg: rule("寄售\\s*发布\\s+(.+)$"), fnc: "publishConsign" },
        { reg: rule("求购\\s*发布\\s+(.+)$"), fnc: "publishWant" },
        { reg: rule("组队\\s*发布\\s+(.+)$"), fnc: "publishTeam" },
        { reg: rule("邀请码\\s+([A-Za-z0-9]{4,20})$"), fnc: "publishInvite" },

        { reg: rule("(?:今日)?菜价(?:榜|排行)(?:\\s+(\\d+))?$"), fnc: "priceRank" },
        { reg: rule("(?:今日)?菜价(?:\\s+(.+))?$"), fnc: "price" },
        { reg: rule("商店\\s*识别$"), fnc: "recognizeShopShot" },
        { reg: rule("上传数据(?:\\s*(开|关|开启|关闭|on|off))?$"), fnc: "toggleUpload" },
        { reg: rule("(?:寄售|求购)(?:\\s+(\\S+))?$"), fnc: "tradeList" },
        { reg: rule("(?:我的|自己)(?:的)?商店$"), fnc: "myShop" },
        { reg: rule("商店(?:\\s+(.+))?$"), fnc: "shop" },
        { reg: rule("排行(?:\\s+(\\S+))?$"), fnc: "ranking" },
        { reg: rule("社区活动(?:\\s+(.+))?$"), fnc: "activity" }
      ]
    })
  }

  qq(e) {
    return String(e.user_id || e.sender?.user_id || "")
  }

  /** 本机 p绑定ck 记录里的角色信息 */
  boundAccount(e) {
    try {
      const db = JSON.parse(fs.readFileSync(BIND_FILE, "utf8"))
      return db[this.qq(e)] || null
    } catch {
      return null
    }
  }

  /** 发布所需的身份：星空码 + UID + 昵称 */
  /**
   * 发布所需的身份：星空码 + UID + 昵称
   * 星空码优先用官方市集的访问码（就是账号自己的码），取不到才用手动绑定的。
   */
  async identity(e) {
    const acc = await resolveHygAccount(this.qq(e))
    let starCode = getStarCode(this.qq(e))?.starCode || ""

    if (!starCode && acc) {
      const home = await this.marketHome(e)
      if (home?.visitCode) {
        starCode = home.visitCode
        setStarCode(this.qq(e), starCode, acc.nickname || home.player?.nickname || "", acc.uid || home.player?.uid || "")
      }
    }

    if (!starCode) return null
    return {
      starCode,
      uid: acc?.uid || getStarCode(this.qq(e))?.uid || "",
      gameName: acc?.nickname || getStarCode(this.qq(e))?.gameName || ""
    }
  }

  /** 官方商品柜全服挂单，转成社区数据结构；取不到返回空数组 */
  async officialGoods(e) {
    try {
      const acc = await resolveHygAccount(this.qq(e))
      if (!acc) return []
      const token = await getHygToken(acc.ck, acc.uid, acc.region)
      if (!token) return []
      const list = await fetchGoodsList(token)
      return list.map((g) => ({
        item_name: g.name,
        item_count: g.count ?? 1,
        star_code: g.visitCode,
        author_name: g.nickname,
        author_uid: g.uid,
        catalog_category: g.category,
        _official: true
      }))
    } catch {
      return []
    }
  }

  /** 拉官方市集首页数据，拿不到返回 null */
  async marketHome(e) {
    const acc = await resolveHygAccount(this.qq(e))
    if (!acc) return null
    const token = await getHygToken(acc.ck, acc.uid, acc.region)
    if (!token) return null
    try {
      const home = await fetchMarketHome(token)
      return { ...home, account: acc }
    } catch {
      return null
    }
  }

  /** 没有星空码时的统一提示 */
  async needStarCode(e) {
    return e.reply(
      [
        "发布需要先绑定星空码。",
        "",
        "星空码在游戏内「星球 → 分享」里，是一串 8 位字母数字。",
        "米游社接口不返回星空码，只能手动填。",
        "",
        "绑定：p绑定星空码 <你的星空码>"
      ].join("\n"),
      false,
      { at: false }
    )
  }

  // ── 星空码 ───────────────────────────────────────

  async bindStarCode(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("(?:绑定|设置)星空码\\s*([A-Za-z0-9]{6,12})$"))
    const code = (m?.[1] || "").trim().toUpperCase()
    if (!isValidStarCode(code)) {
      return e.reply("星空码格式不对，应该是 8 位字母数字，例如 p绑定星空码 VVD7MADJ", false, { at: false })
    }
    const acc = this.boundAccount(e)
    const rec = setStarCode(this.qq(e), code, acc?.nickname || "", acc?.uid || "")
    return e.reply(
      [
        "星空码绑定成功",
        `星空码：${rec.starCode}`,
        acc?.nickname ? `角色：${acc.nickname}` : "",
        acc?.uid ? `UID：${acc.uid}` : "",
        "",
        "现在可以发布：p菜价 发布 辣椒 18",
        "撤销绑定：p解绑星空码"
      ]
        .filter(Boolean)
        .join("\n"),
      false,
      { at: false }
    )
  }

  async myStarCode(e) {
    if (!this.enabled) return false

    // 官方市集能直接给出访问码（星空码），优先用它
    const home = await this.marketHome(e)
    if (home?.visitCode) {
      const cur = getStarCode(this.qq(e))
      if (cur?.starCode !== home.visitCode) {
        setStarCode(this.qq(e), home.visitCode, home.player?.nickname || "", home.player?.uid || "")
      }
      return e.reply(
        [
          `星空码：${home.visitCode}`,
          home.player?.nickname ? `角色：${home.player.nickname}` : "",
          home.player?.uid ? `UID：${home.player.uid}` : "",
          "",
          "已从官方市集自动获取并绑定。"
        ].filter(Boolean).join("\n"),
        false,
        { at: false }
      )
    }

    const star = getStarCode(this.qq(e))
    if (!star) {
      return e.reply("还没绑定星空码。发 p绑定星空码 <码> 绑定。", false, { at: false })
    }
    const acc = this.boundAccount(e)
    return e.reply(
      [
        `星空码：${star.starCode}`,
        acc?.nickname ? `角色：${acc.nickname}` : "",
        acc?.uid ? `UID：${acc.uid}` : "",
        `绑定时间：${String(star.boundAt || "").slice(0, 16).replace("T", " ")}`
      ]
        .filter(Boolean)
        .join("\n"),
      false,
      { at: false }
    )
  }

  async unbindStarCode(e) {
    if (!this.enabled) return false
    return e.reply(removeStarCode(this.qq(e)) ? "已解绑星空码。" : "你还没绑定星空码。", false, { at: false })
  }

  // ── 查询 ─────────────────────────────────────────

  /** p菜价榜 [前N名] —— 星光小站各作物最高价前 N 的星空码 */
  async priceRank(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("(?:今日)?菜价(?:榜|排行)(?:\\s+(\\d+))?$"))
    const topN = Math.min(10, Math.max(1, Number(m?.[1] || 5)))

    let items
    try {
      items = await vegetablePrices()
    } catch (err) {
      return e.reply(`取菜价失败：${err.message}`, false, { at: false })
    }
    if (!items.length) return e.reply("暂时没有菜价数据。", false, { at: false })

    const groups = groupPricesByCrop(items)
    if (!groups.length) return e.reply("暂时没有菜价数据。", false, { at: false })

    // 官方 QQBot 走 markdown（每码一个代码块），其余适配器走合并转发（每码一个节点）
    if (isQBot(e)) {
      return e.reply(priceRankMarkdown(groups, topN), false)
    }

    const nodes = []
    for (const g of groups) {
      const tie = g.maxCount > 1 ? `（${g.maxCount} 人并列，取最新）` : ""
      // 价格作标题，下面只放星空码
      nodes.push(`${g.crop}　${g.maxPrice} 星币${tie}`)
      g.rows.slice(0, topN).forEach((r) => nodes.push(r.starCode))
    }
    nodes.push("数据来自星谷社区玩家提交，价格以游戏内为准")

    try {
      const { default: common } = await import("../../../lib/common/common.js")
      const forward = await common.makeForwardMsg(e, nodes, "菜价榜")
      return await e.reply(forward, false)
    } catch (err) {
      globalThis.logger?.error?.(`[星布谷地] 菜价榜转发失败，改发文本：${err?.message || err}`)
      return e.reply(priceRankText(groups, topN), false, { at: false })
    }
  }

  async price(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("(?:今日)?菜价(?:\\s+(.+))?$"))
    const kw = (m?.[1] || "").trim()

    // 优先读官方市集；官方为空时回退社区数据
    const home = await this.marketHome(e)
    if (home && home.crops.length) {
      const crops = kw ? home.crops.filter((c) => c.name.includes(kw)) : home.crops
      if (kw && !crops.length) {
        return e.reply(`你的市集里没有「${kw}」。发 p菜价 看全部。`, false, { at: false })
      }
      const data = { ...home, crops }
      return this.sendCard(e, marketPriceCard(data), { tag: "market-price", text: marketText(data, "price") })
    }

    let items
    try {
      items = await vegetablePrices()
    } catch (err) {
      return e.reply(`取菜价失败：${err.message}`, false, { at: false })
    }
    if (!items.length) return e.reply("暂时没有菜价数据。", false, { at: false })

    const data = kw ? items.filter((i) => `${i.crops_data || ""}${i.related_name || ""}${i.title || ""}`.includes(kw)) : items
    if (!data.length) return e.reply(`没有找到「${kw}」的菜价记录。发 p菜价 看全部。`, false, { at: false })

    return this.sendCard(e, priceCard(data), { tag: "price", text: communityText("price", collectPrices(data)) })
  }

  /** p我的商店 —— 只看自己账号的官方市集 */
  async myShop(e) {
    if (!this.enabled) return false
    const acc = await resolveHygAccount(this.qq(e))
    if (!acc) {
      return e.reply("还没绑定米游社账号。发 p绑定ck <Cookie> 先绑定，才能看自己的市集。", false, { at: false })
    }
    const home = await this.marketHome(e)
    if (!home) {
      return e.reply("取不到市集数据。可能是 Cookie 失效或米游社接口异常，稍后再试。", false, { at: false })
    }

    const e2 = { ...e, bot: e.bot }
    if (isQBot(e2)) {
      const cfg = this.conf?.render || {}
      if (cfg.enabled !== false) {
        try {
          const { shoot } = await import("../src/render/shoot.js")
          const r = await shoot(myMarketCard(home), { tag: "my-market", timeout: cfg.timeout, scale: cfg.scale })
          if (r.ok && globalThis.segment?.image) {
            return await e.reply(globalThis.segment.image(r.buffer), false)
          }
        } catch (err) {
          globalThis.logger?.error?.(`[星布谷地] 我的商店出图失败：${err?.message || err}`)
        }
      }
    }
    return e.reply(myMarketText(home), false, { at: false })
  }

  /** p寄售 / p求购 [物品] —— 看别人挂的寄售或求购 */
  async tradeList(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("(?:寄售|求购)(?:\\s+(\\S+))?$"))
    const kind = this.rawMsg(e).replace(new RegExp(PREFIX), "").trim().startsWith("求购") ? "wanted" : "consignment"
    const kw = (m?.[1] || "").trim()
    const label = kind === "wanted" ? "求购" : "寄售"

    let items
    try {
      items = kind === "wanted" ? await wantedItems() : await consignmentItems()
    } catch (err) {
      return e.reply(`取${label}失败：${err.message}`, false, { at: false })
    }
    if (!items.length) return e.reply(`暂时没有${label}信息。`, false, { at: false })

    const data = kw
      ? items.filter((i) => `${i.item_name || ""}${i.star_code || ""}${i.author_name || ""}`.includes(kw))
      : items
    if (!data.length) return e.reply(`没有找到「${kw}」相关的${label}。发 p${label} 看全部。`, false, { at: false })

    // 按星空码分组
    const map = new Map()
    for (const it of data) {
      const code = String(it.star_code || "").trim().toUpperCase() || "未知"
      if (!map.has(code)) map.set(code, { code, author: it.author_name || "", items: [] })
      const g = map.get(code)
      if (!g.author && it.author_name) g.author = it.author_name
      const price = Number(it.price)
      g.items.push({
        name: it.item_name || "?",
        count: Number(it.item_count) || 1,
        price: Number.isFinite(price) && price > 0 ? price : null
      })
    }
    const groups = [...map.values()].sort((a, b) => b.items.length - a.items.length).slice(0, 10)

    if (isQBot(e)) {
      const lines = [`${label} · ${data.length} 条 · ${groups.length} 个星空码`, ""]
      for (const g of groups) {
        lines.push(`${g.code}${g.author ? `　${g.author}` : ""}`)
        for (const i of g.items) {
          lines.push(`  ${i.name}${i.count > 1 ? ` ×${i.count}` : ""}${i.price ? `　${i.price} 星币` : ""}`)
        }
        lines.push("")
      }
      return e.reply(lines.join("\n"), false, { at: false })
    }

    const nodes = []
    for (const g of groups) {
      nodes.push(`${g.code}${g.author ? `　${g.author}` : ""}　${g.items.length} 件`)
      for (const i of g.items) {
        nodes.push(`${i.name}${i.count > 1 ? ` ×${i.count}` : ""}${i.price ? `　${i.price} 星币` : ""}`)
      }
    }
    nodes.push(`数据来自星谷社区玩家提交，交易请在游戏内完成`)

    try {
      const { default: common } = await import("../../../lib/common/common.js")
      return await e.reply(await common.makeForwardMsg(e, nodes, label), false)
    } catch (err) {
      globalThis.logger?.error?.(`[星布谷地] ${label}转发失败：${err?.message || err}`)
      return e.reply(`${label}共 ${data.length} 条`, false, { at: false })
    }
  }

  /** p商店 识别 —— 识别一张格连商店截图，按发送者星空码存到本地 */
  async recognizeShopShot(e) {
    if (!this.enabled) return false

    // 取被引用的图片
    let source = e.source
    if (!source && typeof e.getReply === "function") {
      try {
        source = (await e.getReply())?.message
      } catch {
        /* 忽略 */
      }
    }
    const seg = (Array.isArray(source) ? source : []).find((s) => s?.type === "image")
    const url = seg?.url || seg?.file
    if (!url) {
      return e.reply("发一张商店截图并引用它，再发 p商店 识别。", false, { at: false })
    }

    // 识别结果要挂到发送者的星空码上
    const idt = await this.identity(e)
    if (!idt) return this.needStarCode(e)

    await e.reply("正在识别截图…", false, { at: false })

    const tmp = path.join(os.tmpdir(), `planet-shop-${Date.now()}.png`)
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(30000) })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      fs.writeFileSync(tmp, Buffer.from(await r.arrayBuffer()))
    } catch (err) {
      return e.reply(`下载截图失败：${err.message}`, false, { at: false })
    }

    let res
    try {
      res = await recognizeShop(tmp)
    } finally {
      try {
        fs.unlinkSync(tmp)
      } catch {
        /* 忽略 */
      }
    }

    if (!res.ok) return e.reply(`识别失败：${res.error}`, false, { at: false })
    if (!res.items.length) {
      return e.reply(`没认出货品名（识别到 ${res.total} 段文字）。截图尽量清晰、别缩放太狠。`, false, { at: false })
    }

    // 写入本地库（同名去重，多次识别会累加）
    const saved = upsertShop(idt.starCode, {
      qq: this.qq(e),
      nickname: idt.gameName,
      items: res.items,
      codes: res.codes
    })

    // 开了自动上传的话，把这次新增的商品传到公开站（后台跑，不挡回复）
    if (saved.added > 0 && loadSettings().upload) {
      const fresh = res.items.slice(0, saved.added)
      this.uploadInBackground(idt, fresh, e)
    }

    const note = [
      `星空码 ${idt.starCode}`,
      `识别 ${res.items.length} 件，新增 ${saved.added} 件`,
      `该星空码本地共 ${saved.total} 件`,
      res.codes.length ? `截图内星空码 ${res.codes.join(" ")}` : "",
      `耗时 ${res.elapsed}s`
    ]
      .filter(Boolean)
      .join(" · ")

    const groups = [
      {
        code: idt.starCode,
        author: idt.gameName,
        items: res.items.map((i) => ({ name: i.name, count: 1, icon: i.icon, emoji: "📦" }))
      }
    ]

    if (isQBot(e)) {
      const cfg = this.conf?.render || {}
      if (cfg.enabled !== false) {
        try {
          const { shoot } = await import("../src/render/shoot.js")
          const card = shopGalleryCard(groups, { total: res.items.length, pageHint: note })
          const r = await shoot(card, { tag: "shop-ocr", timeout: cfg.timeout, scale: cfg.scale })
          if (r.ok && globalThis.segment?.image) {
            return await e.reply(globalThis.segment.image(r.buffer), false)
          }
        } catch (err) {
          globalThis.logger?.error?.(`[星布谷地] 识别出图失败：${err?.message || err}`)
        }
      }
    }

    const lines = [note, "", ...res.items.map((i) => `· ${i.name}`)]
    return e.reply(lines.join("\n"), false, { at: false })
  }

  /** 后台把新增商品上传到公开站（p上传数据 开启时） */
  uploadInBackground(idt, items, e) {
    const MAX = 40
    const DELAY = 700
    ;(async () => {
      let ok = 0
      let fail = 0
      for (const it of items.slice(0, MAX)) {
        try {
          await publishShopItem(idt, it.name)
          ok++
        } catch {
          fail++
        }
        await new Promise((r) => setTimeout(r, DELAY))
      }
      const msg = `[星布谷地] 自动上传完成：成功 ${ok}${fail ? ` 失败 ${fail}` : ""}${items.length > MAX ? `（本次只传前 ${MAX} 件）` : ""}`
      globalThis.logger?.mark?.(msg)
      if (e?.reply) {
        e.reply(msg.replace("[星布谷地] ", "")).catch(() => {})
      }
    })().catch((err) => globalThis.logger?.error?.(`[星布谷地] 自动上传异常：${err?.message || err}`))
  }

  /** p上传数据 [开|关] —— 本地识别数据是否自动上传到公开站 */
  async toggleUpload(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("上传数据(?:\\s*(开|关|开启|关闭|on|off))?$"))
    const arg = String(m?.[1] || "").toLowerCase()
    const db = loadSettings()

    if (!arg) {
      return e.reply(
        [
          `本地数据上传：${db.upload ? "已开启" : "已关闭"}`,
          "",
          "开启后，识别到的新商店数据会尝试上传到公开站点（含种子 / 上架 / 格连商店）。",
          "用法：p上传数据 开 / p上传数据 关",
          "",
          "说明：公开站点没有格连商店的写入接口，目前只有菜价 / 寄售 / 求购 / 组队 / 邀请码能上传。"
        ].join("\n"),
        false,
        { at: false }
      )
    }

    const on = ["开", "开启", "on"].includes(arg)
    db.upload = on
    saveSettings(db)
    return e.reply(`本地数据上传已${on ? "开启" : "关闭"}。`, false, { at: false })
  }

  async shop(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("商店(?:\\s+(.+))?$"))
    const arg = (m?.[1] || "").trim()
    // 支持「p商店 2」和「p商店 2 关键词」
    const pm = /^(\d+)(?:\s+(.+))?$/.exec(arg)
    const pageNo = pm ? Number(pm[1]) : 1
    const kw = (pm ? pm[2] || "" : arg).trim()

    // 优先读官方市集；官方为空时回退社区数据
    const home = await this.marketHome(e)
    if (home && home.goods.length) {
      const goods = kw ? home.goods.filter((g) => g.name.includes(kw)) : home.goods
      if (kw && !goods.length) {
        return e.reply(`你的商店里没有「${kw}」。发 p商店 看全部。`, false, { at: false })
      }
      const data = { ...home, goods }
      return this.sendCard(e, marketShopCard(data), { tag: "market-shop", text: marketText(data, "shop") })
    }

    let items
    try {
      // 先试官方商品柜全服挂单，有数据就用官方的
      const officialGoods = await this.officialGoods(e)
      items = officialGoods.length ? officialGoods : await shopItems()
    } catch (err) {
      return e.reply(`取商店失败：${err.message}`, false, { at: false })
    }
    if (!items.length) return e.reply("暂时没有商品。", false, { at: false })

    // 剔除种子类，只留家具 / 服饰这类能在图鉴里找到图的
    const isSeed = (i) => /种子|苗$/.test(String(i.item_name || "")) || /种子/.test(String(i.catalog_category || ""))
    const usable = items.filter((i) => !isSeed(i))
    const data = kw
      ? usable.filter((i) => `${i.item_name || ""}${i.star_code || ""}${i.catalog_category || ""}${i.author_name || ""}`.includes(kw))
      : usable
    if (!data.length) return e.reply(`没有找到「${kw}」相关的商品。发 p商店 看全部。`, false, { at: false })

    // 按星空码分组，补图标，再做全局同名去重
    const all = groupShopByCode(data)
    fillIcons(all)
    const remote = dedupeShopGroups(all)

    // 本地识别过的星空码置顶，可信度更高
    const local = localGroups()
    const localCodes = new Set(local.map((g) => g.code))
    const groups = [...local, ...remote.filter((g) => !localCodes.has(g.code))]

    if (!groups.length) return e.reply("商品去重后为空。", false, { at: false })

    // 分页：按件数切，不拆散同一个星空码
    const PAGE_SIZE = 100
    const pages = paginateGroups(groups, PAGE_SIZE)
    const page = Math.min(Math.max(1, pageNo), pages.length)
    const pageGroups = pages[page - 1]
    const pageTotal = pageGroups.reduce((n, g) => n + g.items.length, 0)
    const total = groups.reduce((n, g) => n + g.items.length, 0)
    const pageHint = pages.length > 1 ? `第 ${page}/${pages.length} 页　翻页：p商店 <页码>` : ""
    const cmdPrefix = `p商店${kw ? ` ${kw}` : ""}`

    // 官方 QQBot 出图，其余发合并转发文本
    if (isQBot(e)) {
      const card = shopGalleryCard(pageGroups, {
        total,
        pageTotal,
        pageHint: pages.length > 1 ? `第 ${page}/${pages.length} 页 · 翻页：${cmdPrefix} <页码>` : ""
      })
      const cfg = this.conf?.render || {}
      if (cfg.enabled !== false) {
        try {
          const { shoot } = await import("../src/render/shoot.js")
          const r = await shoot(card, { tag: "shop-gallery", timeout: cfg.timeout, scale: cfg.scale })
          if (r.ok && globalThis.segment?.image) {
            return await e.reply(globalThis.segment.image(r.buffer), false)
          }
        } catch (err) {
          globalThis.logger?.error?.(`[星布谷地] 商店出图失败：${err?.message || err}`)
        }
      }
      return e.reply(shopText(pageGroups, pageHint), false, { at: false })
    }

    const nodes = []
    for (const g of pageGroups) {
      nodes.push(`${g.code}${g.author ? `　${g.author}` : ""}　${g.items.length} 件`)
      for (const i of g.items) nodes.push(`${i.name}${i.count > 1 ? ` ×${i.count}` : ""}`)
    }
    nodes.push(pageHint || "数据来自星谷社区玩家提交，交易请在游戏内完成")

    try {
      const { default: common } = await import("../../../lib/common/common.js")
      return await e.reply(await common.makeForwardMsg(e, nodes, "格连商店"), false)
    } catch (err) {
      globalThis.logger?.error?.(`[星布谷地] 商店转发失败，改发文本：${err?.message || err}`)
      return e.reply(shopText(pageGroups, pageHint), false, { at: false })
    }
  }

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

    const data = kw ? groups.filter((g) => JSON.stringify(g).includes(kw)) : groups
    if (!data.length) return e.reply(`没有找到「${kw}」的排行。发 p排行 看全部。`, false, { at: false })

    return this.sendCard(e, rankCard(data), { tag: "rank", text: communityText("rank", data) })
  }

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

  // ── 发布 ─────────────────────────────────────────

  /** p菜价 发布 辣椒 18 水稻 11 */
  async publishPrice(e) {
    if (!this.enabled) return false
    const idt = await this.identity(e)
    if (!idt) return this.needStarCode(e)

    const m = this.match(e, rule("(?:今日)?菜价\\s*发布\\s+(.+)$"))
    const raw = (m?.[1] || "").trim()
    const tokens = raw.split(/[\s,，、]+/).filter(Boolean)

    const pairs = []
    for (let i = 0; i < tokens.length; i += 2) {
      const crop = tokens[i]
      const price = Number(tokens[i + 1])
      if (!crop || !Number.isFinite(price) || price < 0) continue
      pairs.push({ crop, price })
    }
    if (!pairs.length) {
      return e.reply("用法：p菜价 发布 <作物> <价格> [作物 价格 …]\n例如：p菜价 发布 辣椒 18 水稻 11", false, { at: false })
    }

    const results = await publishPrice(idt, pairs)
    const ok = results.filter((r) => r.ok)
    return e.reply(
      [
        `菜价提交完成：成功 ${ok.length} / ${results.length}`,
        ...results.map((r) => `${r.ok ? "✓" : "✗"} ${r.crop} ${r.price}${r.ok ? "" : `　${r.err}`}`),
        "",
        "提交后需要站点审核才会公开。"
      ].join("\n"),
      false,
      { at: false }
    )
  }

  /** p商店 发布 学院白皮鞋 */
  async publishShop(e) {
    if (!this.enabled) return false
    const idt = await this.identity(e)
    if (!idt) return this.needStarCode(e)

    const m = this.match(e, rule("商店\\s*发布\\s+(.+)$"))
    const itemName = (m?.[1] || "").trim()
    if (!itemName) return e.reply("用法：p商店 发布 <商品名>", false, { at: false })

    try {
      await publishShopItem(idt, itemName)
      return e.reply(`已提交商店商品：${itemName}\n星空码 ${idt.starCode}　审核后公开。`, false, { at: false })
    } catch (err) {
      return e.reply(`提交失败：${err.message}`, false, { at: false })
    }
  }

  /** p寄售 发布 陨星 120 2 */
  async publishConsign(e) {
    if (!this.enabled) return false
    const idt = await this.identity(e)
    if (!idt) return this.needStarCode(e)

    const m = this.match(e, rule("寄售\\s*发布\\s+(.+)$"))
    const parts = (m?.[1] || "").trim().split(/\s+/).filter(Boolean)
    const itemName = parts[0]
    if (!itemName) return e.reply("用法：p寄售 发布 <物品> [价格] [数量]", false, { at: false })

    const price = parts[1] !== undefined ? Number(parts[1]) : undefined
    const count = parts[2] !== undefined ? Number(parts[2]) : undefined

    try {
      await publishConsignment(idt, itemName, price, count)
      return e.reply(
        `已提交寄售：${itemName}${Number.isFinite(price) ? `　${price} 星币` : ""}${Number.isFinite(count) ? ` ×${count}` : ""}\n星空码 ${idt.starCode}　审核后公开。`,
        false,
        { at: false }
      )
    } catch (err) {
      return e.reply(`提交失败：${err.message}`, false, { at: false })
    }
  }

  /** p求购 发布 陨星 2 */
  async publishWant(e) {
    if (!this.enabled) return false
    const idt = await this.identity(e)
    if (!idt) return this.needStarCode(e)

    const m = this.match(e, rule("求购\\s*发布\\s+(.+)$"))
    const parts = (m?.[1] || "").trim().split(/\s+/).filter(Boolean)
    const itemName = parts[0]
    if (!itemName) return e.reply("用法：p求购 发布 <物品> [数量]", false, { at: false })
    const count = parts[1] !== undefined ? Number(parts[1]) : undefined

    try {
      await publishWanted(idt, itemName, count)
      return e.reply(
        `已提交求购：${itemName}${Number.isFinite(count) ? ` ×${count}` : ""}\n星空码 ${idt.starCode}　审核后公开。`,
        false,
        { at: false }
      )
    } catch (err) {
      return e.reply(`提交失败：${err.message}`, false, { at: false })
    }
  }

  /** p组队 发布 <标题> <玩法> <人数> <时间> */
  async publishTeam(e) {
    if (!this.enabled) return false
    const idt = await this.identity(e)
    if (!idt) return this.needStarCode(e)

    const m = this.match(e, rule("组队\\s*发布\\s+(.+)$"))
    const raw = (m?.[1] || "").trim()
    const parts = raw.split(/\s+/).filter(Boolean)
    if (parts.length < 4) {
      return e.reply("用法：p组队 发布 <标题> <玩法> <人数> <开始时间>\n例如：p组队 发布 浇水互助 浇水互助 4 12-20 20:00", false, { at: false })
    }
    const startAt = parts.pop()
    const maxPlayers = Number(parts.pop())
    const game = parts.pop()
    const title = parts.join(" ")
    if (!title || !game || !Number.isFinite(maxPlayers)) {
      return e.reply("参数不完整。用法：p组队 发布 <标题> <玩法> <人数> <开始时间>", false, { at: false })
    }

    try {
      await publishTeam(idt, { title, game, maxPlayers, startAt })
      return e.reply(`已提交组队：${title}\n玩法 ${game}　${maxPlayers} 人　${startAt}\n星空码 ${idt.starCode}`, false, { at: false })
    } catch (err) {
      return e.reply(`提交失败：${err.message}`, false, { at: false })
    }
  }

  /** p邀请码 <码> */
  async publishInvite(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("邀请码\\s+([A-Za-z0-9]{4,20})$"))
    const code = (m?.[1] || "").trim()
    if (!code) return e.reply("用法：p邀请码 <邀请码>", false, { at: false })

    const idt = await this.identity(e)
    try {
      await publishInvite(code, idt)
      return e.reply(`已分享邀请码：${code}`, false, { at: false })
    } catch (err) {
      return e.reply(`提交失败：${err.message}`, false, { at: false })
    }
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


/** 判断是否官方 QQBot 适配器 */
function isQBot(e) {
  const adapter = e?.bot?.adapter || e?.adapter || e?.group?.bot?.adapter
  const name = String(adapter?.name || "")
  const id = String(adapter?.id || "")
  return name === "QQBot" || id === "QQBot"
}

/** 按作物分组，组内按价格降序、星空码去重取最高 */
function groupPricesByCrop(items) {
  const byCrop = new Map()
  for (const it of items) {
    const code = String(it.star_code || "").trim().toUpperCase()
    if (!code) continue
    const at = it.published_at || it.created_at || ""

    // 一条记录可能带多个「作物:价格」
    const pairs = []
    for (const seg of String(it.crops_data || "").split(/[;；,，]/)) {
      const m = seg.match(/^\s*([^:：]+)[:：]\s*(\d+(?:\.\d+)?)\s*$/)
      if (m) pairs.push({ crop: m[1].trim(), price: Number(m[2]) })
    }
    if (!pairs.length && it.related_name && it.related_value != null) {
      pairs.push({ crop: String(it.related_name).trim(), price: Number(it.related_value) })
    }

    for (const p of pairs) {
      if (!p.crop || !Number.isFinite(p.price)) continue
      if (!byCrop.has(p.crop)) byCrop.set(p.crop, new Map())
      const m = byCrop.get(p.crop)
      const prev = m.get(code)
      if (!prev || p.price > prev.price || (p.price === prev.price && at > prev.at)) {
        m.set(code, { starCode: code, price: p.price, author: it.author_name || "", at })
      }
    }
  }

  return [...byCrop.entries()]
    .map(([crop, map]) => {
      // 同价时按提交时间倒序，最新的排前面
      const rows = [...map.values()].sort(
        (a, b) => b.price - a.price || String(b.at).localeCompare(String(a.at))
      )
      const maxPrice = rows[0]?.price ?? 0
      const maxCount = rows.filter((r) => r.price === maxPrice).length
      return { crop, rows, maxPrice, maxCount, total: rows.length }
    })
    .sort((a, b) => b.maxPrice - a.maxPrice || b.maxCount - a.maxCount)
}

/** 商店按星空码分组 */
function groupShopByCode(items) {
  const map = new Map()
  for (const it of items) {
    const code = String(it.star_code || "").trim().toUpperCase()
    if (!code) continue
    if (!map.has(code)) map.set(code, { code, author: it.author_name || "", items: [] })
    const g = map.get(code)
    if (!g.author && it.author_name) g.author = it.author_name
    g.items.push({ name: it.item_name || "?", count: Number(it.item_count) || 1 })
  }
  return [...map.values()].sort((a, b) => b.items.length - a.items.length)
}
/** 用本地图鉴给商品补图标，没有图的按分类给个 emoji */
let iconIndex = null
function fillIcons(groups) {
  if (!iconIndex) {
    iconIndex = new Map()
    const put = (name, icon) => {
      const k = String(name || "").trim()
      if (k && icon && !iconIndex.has(k)) iconIndex.set(k, icon)
    }
    for (const c of catalogItems()) put(c.name, c.icon)
    for (const c of crops()) {
      for (const v of c.varieties || []) put(v.name, v.icon)
      put(c.kind, c.varieties?.[0]?.icon)
    }
  }
  for (const g of groups) {
    for (const i of g.items) {
      const name = String(i.name || "").trim()
      i.icon = iconIndex.get(name) || ""
      if (!i.icon) i.emoji = emojiOf(name)
    }
  }
}

/** 没有图时按名字猜个分类图标 */
function emojiOf(name) {
  if (/种子|苗/.test(name)) return "🌱"
  if (/鱼|虾|蟹|贝/.test(name)) return "🐟"
  if (/花|草|树|叶/.test(name)) return "🌸"
  if (/衣|裤|裙|鞋|帽|发|眼|耳|项/.test(name)) return "👕"
  if (/桌|椅|柜|床|架|台|灯|毯|墙|门|窗|栏|柜/.test(name)) return "🪑"
  if (/食|菜|果|茶|汤|饭|饼|糕/.test(name)) return "🍲"
  return "📦"
}
/**
 * 商店去重：同名商品全局只保留第一次出现。
 * 商品被全部去掉的星空码不显示。
 */
function dedupeShopGroups(groups) {
  const seen = new Set()
  const out = []
  for (const g of groups) {
    const kept = []
    for (const it of g.items) {
      const name = String(it.name || "").trim()
      if (!name || seen.has(name)) continue
      seen.add(name)
      kept.push(it)
    }
    if (kept.length) out.push({ ...g, items: kept })
  }
  return out
}

/** 按件数分页，不拆散同一个星空码 */
function paginateGroups(groups, pageSize) {
  const pages = [[]]
  let count = 0
  for (const g of groups) {
    if (count > 0 && count + g.items.length > pageSize) {
      pages.push([])
      count = 0
    }
    pages[pages.length - 1].push(g)
    count += g.items.length
  }
  return pages.filter((p) => p.length)
}