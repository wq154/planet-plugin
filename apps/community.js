import fs from "node:fs"
import path from "node:path"
import { PlanetApp, rule, PREFIX } from "../src/app/base.js"
import { priceCard, shopCard, rankCard, activityCard, communityText, priceRankCard, priceRankText, priceRankMarkdown, shopMarkdown, shopText, shopGalleryCard } from "../src/render/communityCard.js"
import { marketPriceCard, marketShopCard, marketText, myMarketCard, myMarketText } from "../src/render/marketCard.js"
import { linkListCard, linkListText } from "../src/render/linkCard.js"
import {
  vegetablePrices, shopItems, rankings, activities, wantedItems, consignmentItems,
  teamUp, invites, planetShare, habitats, siteUrl
} from "../src/site/api.js"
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
import { parseShopArgs, parseTeamArgs, filterGroupsByKeyword, filterTeamPosts, filterInviteItems, filterPlanetShares, filterHabitatPlots, inviteActivityName } from "../src/site/query.js"
import { collectPrices, groupPricesByCrop, groupShopByCode, dedupeShopGroups, paginateGroups } from "../src/site/transform.js"
import { fillIcons } from "../src/site/icons.js"
import { getQuotedImageUrl } from "../src/ocr/image.js"
import { loadSettings, saveSettings } from "../src/site/settings.js"
import { getHygToken, fetchMarketHome, fetchGoodsList, clearTokenCache, publishMarket, publishGoods } from "../src/mys/marketApi.js"
import { resolveHygAccount, boundRecord } from "../src/mys/context.js"
import { recognizeShop } from "../src/ocr/ocr.js"
import os from "node:os"
import { pluginRoot } from "../src/config/config.js"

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
        { reg: rule("(?:求购\\s*)?发布\\s+(.+)$"), fnc: "publishWant" },
        { reg: rule("组队\\s*发布\\s+(.+)$"), fnc: "publishTeam" },
        { reg: rule("邀请码\\s+([A-Za-z0-9]{4,20})$"), fnc: "publishInvite" },

        { reg: rule("组队(?!\\s*发布)(?:\\s+(.+))?$"), fnc: "teamList" },
        { reg: rule("邀请码(?:\\s*列表(?:\\s+(.+))?)?$"), fnc: "inviteList" },
        { reg: rule("(?:谷地工坊|星球分享)(?:\\s+(.+))?$"), fnc: "planetShareList" },
        { reg: rule("(?:小栖地|栖地)(?:\\s+(.+))?$"), fnc: "habitatList" },

        { reg: rule("(?:今日)?菜价(?:榜|排行)(?:\\s+(\\d+))?$"), fnc: "priceRank" },
        { reg: rule("(?:今日)?菜价(?:\\s+(.+))?$"), fnc: "price" },
        { reg: rule("商店\\s*识别$"), fnc: "recognizeShopShot" },
        { reg: rule("上传数据(?:\\s*(开|关|开启|关闭|on|off|上传|上传全部|立即上传))?$"), fnc: "toggleUpload" },
        { reg: rule("(?:寄售|求购)(?:\\s+(\\S+))?$"), fnc: "tradeList" },
        { reg: rule("(?:我的|自己)(?:的)?商店$"), fnc: "myShop" },
        { reg: rule("商店(?:\\s+(.+))?$"), fnc: "shop" },
        { reg: rule("排行(?:\\s+(\\S+))?$"), fnc: "ranking" },
        { reg: rule("社区活动(?:\\s+(.+))?$"), fnc: "activity" }
      ],
      task: [
        {
          name: "[planet-plugin]市集货架自动上传",
          cron: "0 * * * * ?",
          fnc: () => this.checkUploadChanges()
        }
      ]
    })
    this._uploadChecking = false
    this._uploadCooldown = new Map()
  }

  qq(e) {
    return String(e.user_id || e.sender?.user_id || "")
  }

  /** 本机 p绑定ck 记录里的角色信息 */
  boundAccount(e) {
    return boundRecord(this.qq(e))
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
      nodes.push(`${g.crop}　${g.maxPrice} 碎钱${tie}`)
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

    // 上传开启时，把当前用户登记为货架变动监控对象
    if (loadSettings().upload) {
      const code = home.visitCode || getStarCode(this.qq(e))?.starCode || ""
      if (code) {
        this.registerUploadUser(this.qq(e), {
          starCode: code,
          uid: home.player?.uid || acc.uid,
          gameName: home.player?.nickname || acc.nickname
        })
      }
    }

    // 所有适配器统一出卡片图（原来只在官方 QQBot 渲染，NapCat 只回纯文本）
    return this.sendCard(e, myMarketCard(home), { tag: "my-market", text: myMarketText(home) })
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
          lines.push(`  ${i.name}${i.count > 1 ? ` ×${i.count}` : ""}${i.price ? `　${i.price} 碎钱` : ""}`)
        }
        lines.push("")
      }
      return e.reply(lines.join("\n"), false, { at: false })
    }

    const nodes = []
    for (const g of groups) {
      nodes.push(`${g.code}${g.author ? `　${g.author}` : ""}　${g.items.length} 件`)
      for (const i of g.items) {
        nodes.push(`${i.name}${i.count > 1 ? ` ×${i.count}` : ""}${i.price ? `　${i.price} 碎钱` : ""}`)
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

    // 取被引用的图片（兼容 e.source 为数组 / 对象 / getReply 三种形态）
    const url = await getQuotedImageUrl(e)
    if (!url) {
      return e.reply("发一张商店截图并引用它，再发 p商店 识别。", false, { at: false })
    }

    // 识别结果要挂到发送者的星空码上
    const idt = await this.identity(e)
    if (!idt) return this.needStarCode(e)

    await e.reply("正在识别截图…", false, { at: false })

    const tmp = path.join(os.tmpdir(), `planet-shop-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.png`)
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
      this.uploadInBackground(idt, saved.addedItems, e)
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

    if (loadSettings().upload) this.registerUploadUser(this.qq(e), idt)

    const card = shopGalleryCard(groups, { total: res.items.length, pageHint: note })
    const lines = [note, "", ...res.items.map((i) => `· ${i.name}`)]
    return this.sendCard(e, card, { tag: "shop-ocr", text: lines.join("\n") })
  }

  /** 读取所有已绑定星空码的用户，作为自动上传监控的兜底名单 */
  readStarCodeBindings() {
    try {
      const db = JSON.parse(fs.readFileSync(path.join(pluginRoot, "data", "starcode.json"), "utf8")) || {}
      return Object.entries(db).map(([qq, rec]) => ({
        qq: String(qq),
        starCode: rec?.starCode || "",
        uid: rec?.uid || "",
        gameName: rec?.gameName || ""
      })).filter((x) => x.qq && x.starCode)
    } catch {
      return []
    }
  }

  /** 记录需要监控货架变动的用户（上传开启时） */
  registerUploadUser(qq, idt) {
    if (!qq || !idt?.starCode) return
    const db = loadSettings()
    if (!db.upload) return
    db.uploadUsers = {
      ...(db.uploadUsers || {}),
      [String(qq)]: {
        starCode: String(idt.starCode).toUpperCase(),
        uid: String(idt.uid || ""),
        gameName: String(idt.gameName || ""),
        updatedAt: new Date().toISOString()
      }
    }
    saveSettings(db)
  }

  /**
   * 检查上传账号：默认只传有变化的内容；立即上传时强制发布当前整板。
   * @param {boolean} force 忽略上传总开关
   * @param {string|null} onlyQq 只检查指定 QQ
   * @param {boolean} forcePublish 忽略已发布签名，强制重发
   */
  async checkUploadChanges(force = false, onlyQq = null, forcePublish = false) {
    if (this._uploadChecking) return null
    const db = loadSettings()
    if (!db.upload && !force) return []
    this._uploadChecking = true
    const results = []
    try {
      let users = { ...(db.uploadUsers || {}) }
      if (onlyQq) {
        const qq = String(onlyQq)
        if (!users[qq]) {
          const rec = this.readStarCodeBindings().find((x) => x.qq === qq)
          if (rec) users[qq] = { starCode: rec.starCode, uid: rec.uid, gameName: rec.gameName }
        }
        users = users[qq] ? { [qq]: users[qq] } : {}
      } else if (!Object.keys(users).length) {
        for (const rec of this.readStarCodeBindings()) {
          users[rec.qq] = { starCode: rec.starCode, uid: rec.uid, gameName: rec.gameName }
        }
        if (Object.keys(users).length) {
          db.uploadUsers = users
          saveSettings(db)
        }
      }

      for (const [qq, info] of Object.entries(users)) {
        if (!forcePublish && (this._uploadCooldown?.get(qq) || 0) > Date.now()) continue
        const result = { qq, ok: 0, fail: 0, already: 0, errors: [], auth: false }
        try {
          const acc = await resolveHygAccount(qq)
          if (!acc) {
            result.errors.push("未绑定可用账号")
            results.push(result)
            continue
          }
          let token = await getHygToken(acc.ck, acc.uid, acc.region)
          if (!token) {
            result.errors.push("登录态获取失败")
            results.push(result)
            continue
          }
          let home
          try {
            home = await fetchMarketHome(token)
          } catch (err) {
            // token 偶发失效：清缓存后重领一次，避免整个分钟白跑
            if (!/请先登录|登录后/.test(String(err?.message || ""))) throw err
            clearTokenCache()
            token = await getHygToken(acc.ck, acc.uid, acc.region)
            if (!token) throw err
            home = await fetchMarketHome(token)
          }
          const goods = (home.goods || []).filter((g) => g?.name)
          const crops = home.crops || []
          const seeds = home.seeds || []
          if (!goods.length && !crops.length && !seeds.length) {
            results.push(result)
            continue
          }

          const starCode = String(info?.starCode || home.visitCode || "").toUpperCase()
          if (!starCode) {
            result.errors.push("缺少星空码")
            results.push(result)
            continue
          }
          const state = db.uploadState?.[starCode] || {}
          let stateDirty = false
          const idt = {
            starCode,
            uid: info?.uid || acc.uid || home.player?.uid || "",
            gameName: info?.gameName || acc.nickname || home.player?.nickname || ""
          }

          // 米游社官方好星友市集：整板上架（菜价 / 种子 / 格连商店）
          const withVisit = Boolean(home.visitAvailable && home.visitCode)
          const publishOfficial = async (key, signature, run, label) => {
            if (!forcePublish && state[key] === signature) return
            try {
              await run()
              state[key] = signature
              stateDirty = true
              result.ok++
              globalThis.logger?.mark?.(`[星布谷地] 米游社${label}已发布：${starCode}`)
            } catch (err) {
              const reason = err?.message || String(err)
              if (/本时段已发布过/.test(reason)) {
                state[key] = signature
                stateDirty = true
                result.ok++
                result.already++
                globalThis.logger?.mark?.(`[星布谷地] 米游社${label}本时段已发布过：${starCode}`)
                return
              }
              result.fail++
              result.errors.push(`${label}：${reason}`)
              globalThis.logger?.warn?.(`[星布谷地] 米游社${label}发布失败：${starCode}：${reason}`)
              if (/请登录|登录游戏|登录态|未登录/.test(reason)) result.auth = true
            }
          }
          await publishOfficial(
            "officialCrops",
            JSON.stringify(crops.map((c) => [c.name, c.price])),
            () => publishMarket(token, { type: "Crop", withVisitCode: withVisit }),
            "菜价"
          )
          await publishOfficial(
            "officialSeeds",
            JSON.stringify(seeds.map((c) => [c.name, c.price])),
            () => publishMarket(token, { type: "Seed", withVisitCode: withVisit }),
            "种子"
          )
          await publishOfficial(
            "officialGoods",
            JSON.stringify(goods.map((g) => [g.name, g.price, g.count])),
            () => publishGoods(token, { withVisitCode: withVisit }),
            "格连商店"
          )

          // 第三方公开站：保留逐项上传，供社区查询和公开站收录
          const done = new Set(Array.isArray(state.items) ? state.items : [])
          const fresh = goods.filter((g) => !done.has(g.name))
          let uploaded = 0
          for (const it of fresh.slice(0, 40)) {
            try {
              await publishShopItem(idt, it.name)
              done.add(it.name)
              uploaded++
            } catch (err) {
              globalThis.logger?.warn?.(`[星布谷地] 货架自动上传失败：${it.name}：${err?.message || err}`)
            }
            await new Promise((r) => setTimeout(r, 700))
          }
          if (uploaded) {
            state.items = [...done]
            stateDirty = true
            globalThis.logger?.mark?.(`[星布谷地] 货架自动上传：${starCode} 新增 ${uploaded} 件`)
          }
          if (stateDirty) {
            db.uploadState = {
              ...(db.uploadState || {}),
              [starCode]: { ...state, starCode, updatedAt: new Date().toISOString() }
            }
            saveSettings(db)
          }
        } catch (err) {
          result.fail++
          result.errors.push(String(err?.message || err))
          globalThis.logger?.warn?.(`[星布谷地] 货架变动检查失败：${qq}：${err?.message || err}`)
        }
        if (result.auth && !forcePublish) {
          this._uploadCooldown.set(qq, Date.now() + 10 * 60 * 1000)
          globalThis.logger?.warn?.(`[星布谷地] ${info?.gameName || qq} 米游社登录态失效，10 分钟后再试`)
        } else if (!result.fail) {
          this._uploadCooldown?.delete(qq)
        }
        results.push(result)
      }
    } finally {
      this._uploadChecking = false
    }
    return results
  }

  /** 后台把新增商品上传到公开站（p上传数据 开启时） */
  uploadInBackground(idt, items, e) {
    const MAX = 40
    const DELAY = 700
    ;(async () => {
      let ok = 0
      let fail = 0
      const errors = []
      const uploaded = []
      for (const it of items.slice(0, MAX)) {
        try {
          await publishShopItem(idt, it.name)
          ok++
          uploaded.push(it.name)
        } catch (err) {
          fail++
          const reason = err?.message || String(err)
          errors.push(`${it.name}：${reason}`)
          globalThis.logger?.warn?.(`[星布谷地] 商品上传失败：${it.name}：${reason}`)
        }
        await new Promise((r) => setTimeout(r, DELAY))
      }
      if (uploaded.length && idt?.starCode) {
        const db = loadSettings()
        const code = String(idt.starCode).toUpperCase()
        const prev = db.uploadState?.[code]?.items || []
        db.uploadState = {
          ...(db.uploadState || {}),
          [code]: { starCode: code, items: [...new Set([...prev, ...uploaded])], updatedAt: new Date().toISOString() }
        }
        saveSettings(db)
      }
      const msg = `[星布谷地] 自动上传完成：成功 ${ok}${fail ? ` 失败 ${fail}` : ""}${items.length > MAX ? `（本次只传前 ${MAX} 件）` : ""}${errors.length ? `；${errors.slice(0, 3).join("；")}` : ""}`
      globalThis.logger?.mark?.(msg)
      if (e?.reply) {
        e.reply(msg.replace("[星布谷地] ", "")).catch(() => {})
      }
    })().catch((err) => globalThis.logger?.error?.(`[星布谷地] 自动上传异常：${err?.message || err}`))
  }

  /** p上传数据 [开|关] —— 本地识别数据是否自动上传到公开站 */
  async toggleUpload(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("上传数据(?:\\s*(开|关|开启|关闭|on|off|上传|上传全部|立即上传))?$"))
    const arg = String(m?.[1] || "").toLowerCase()
    const db = loadSettings()

    // p上传数据 立即上传：立刻检查官方货架，把新增商品传上去
    if (arg === "立即上传") {
      const idt = await this.identity(e)
      if (!idt) return this.needStarCode(e)
      const qq = this.qq(e)
      this.registerUploadUser(qq, idt)
      const results = await this.checkUploadChanges(true, qq, true)
      if (!results) return e.reply("正在检查中，请稍后再试。", false, { at: false })
      const r = results.find((x) => x.qq === qq)
      if (!r) return e.reply("没有找到可上传的账号。", false, { at: false })
      if (!r.ok && !r.fail) {
        return e.reply("已检查：当前没有需要上传的菜价、种子或格连商店内容。", false, { at: false })
      }
      const lines = [
        `立即上传完成：成功 ${r.ok} 项${r.already ? `（其中 ${r.already} 项本时段已发布过）` : ""}${r.fail ? `，失败 ${r.fail} 项` : ""}。`
      ]
      if (r.errors.length) lines.push(...r.errors.slice(0, 3))
      return e.reply(lines.join("\n"), false, { at: false })
    }

    // p上传数据 上传 / 上传全部：立即把本地识别到的自己的商品传到公开站
    if (["上传", "上传全部"].includes(arg)) {
      const idt = await this.identity(e)
      if (!idt) return this.needStarCode(e)
      const mine = localGroups().find((g) => String(g.code).toUpperCase() === String(idt.starCode).toUpperCase())
      const items = mine?.items || []
      if (!items.length) {
        return e.reply("本地还没有识别到你的商店商品。先发 p商店 识别 扫描一张商店截图。", false, { at: false })
      }
      await e.reply(`开始上传本地商品：${items.length} 件…`, false, { at: false })
      this.uploadInBackground(idt, items, e)
      return
    }

    if (!arg) {
      return e.reply(
        [
          `本地数据上传：${db.upload ? "已开启" : "已关闭"}`,
          "",
          "开启后会自动检查货架：米游社好星友市集 + 公开站同步（审核后公开，单次最多 40 件）。",
          "用法：p上传数据 开 / p上传数据 关 / p上传数据 上传",
          "",
          "需要已绑定星空码；菜价 / 寄售 / 求购 / 组队 / 邀请码仍需手动发布。"
        ].join("\n"),
        false,
        { at: false }
      )
    }

    const on = ["开", "开启", "on"].includes(arg)
    db.upload = on
    saveSettings(db)
    if (on) {
      const idt = await this.identity(e)
      if (idt) this.registerUploadUser(this.qq(e), idt)
      this.checkUploadChanges().catch((err) => globalThis.logger?.warn?.(`[星布谷地] 首次货架检查失败：${err?.message || err}`))
    }
    return e.reply(`本地数据上传已${on ? "开启" : "关闭"}${on ? "，正在检查货架变化" : ""}。`, false, { at: false })
  }

  async shop(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("商店(?:\\s+(.+))?$"))
    const arg = (m?.[1] || "").trim()
    // 支持「p商店 2」「p商店 2 关键词」「p商店 关键词 2」
    const { page: pageNo, kw } = parseShopArgs(arg)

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
    const local = filterGroupsByKeyword(localGroups(), kw)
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
    const pageHint = pages.length > 1 ? `第 ${page}/${pages.length} 页　翻页：p商店 <页码>${kw ? ` ${kw}` : ""}` : ""

    const card = shopGalleryCard(pageGroups, {
      total,
      pageTotal,
      pageHint
    })
    return this.sendCard(e, card, { tag: "shop-gallery", text: shopText(pageGroups, pageHint) })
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

  // ── 只读社区互动 ─────────────────────────────────

  /** p组队 [关键词] */
  async teamList(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("组队(?!\\s*发布)(?:\\s+(.+))?$"))
    const kw = (m?.[1] || "").trim()
    let list
    try {
      list = await teamUp(120)
    } catch (err) {
      return e.reply(`取组队失败：${err.message}`, false, { at: false })
    }
    const data = filterTeamPosts(list || [], kw).slice(0, 8)
    if (!data.length) {
      return e.reply(kw ? `没有找到「${kw}」相关的组队。` : "暂时没有组队信息。", false, { at: false })
    }
    const items = data.map((it) => {
      const state = it.status !== "active" ? "已结束" : it.isFull ? "已满" : it.started ? "已开始" : "招募中"
      const count = `${it.memberCount ?? it.members?.length ?? 0}/${it.maxPlayers ?? "?"}`
      return {
        badge: state,
        title: it.title || "未命名组队",
        subtitle: [it.game ? `玩法：${it.game}` : "", `人数：${count}`].filter(Boolean).join(" · "),
        meta: [
          it.authorName ? `发起人：${it.authorName}` : "",
          it.startAt ? `开始：${fmtCst(it.startAt)}` : "",
          it.starCode ? `星空码：${it.starCode}` : ""
        ]
          .filter(Boolean)
          .join(" · ")
      }
    })
    const title = kw ? `组队 · ${kw}` : "联机组队"
    return this.sendCard(
      e,
      linkListCard({
        title,
        subtitle: `星光小站 · 显示 ${items.length} 条${list?.length ? ` / 共 ${list.length} 条` : ""}`,
        items,
        footnote: "组队信息由玩家发布，参与前请自行确认时间与人数"
      }),
      { tag: "team-list", text: linkListText({ title, items, footnote: "组队信息由玩家发布，参与前请自行确认时间与人数" }) }
    )
  }

  /** p邀请码 / p邀请码 列表 [关键词] */
  async inviteList(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("邀请码(?:\\s*列表(?:\\s+(.+))?)?$"))
    const kw = (m?.[1] || "").trim()
    let list
    try {
      list = await invites()
    } catch (err) {
      return e.reply(`取邀请码失败：${err.message}`, false, { at: false })
    }
    const data = filterInviteItems(list || [], kw).slice(0, 8)
    if (!data.length) {
      return e.reply(kw ? `没有找到「${kw}」相关的邀请码。` : "暂时没有邀请码。", false, { at: false })
    }
    const items = data.map((it) => ({
      badge: inviteActivityName(it.activity),
      title: it.title || it.code || "邀请码",
      subtitle: [
        it.code && it.title ? `码：${it.code}` : "",
        it.authorName ? `发布者：${it.authorName}` : "",
        it.source ? `来源：${it.source}` : ""
      ]
        .filter(Boolean)
        .join(" · "),
      meta: it.createdAt ? fmtCst(it.createdAt) : "",
      cover: it.imageThumbUrl || it.imageUrl ? siteUrl(it.imageThumbUrl || it.imageUrl) : "",
      url: it.url || it.sourcePostUrl || ""
    }))
    const title = kw ? `邀请码 · ${kw}` : "邀请码"
    return this.sendCard(
      e,
      linkListCard({
        title,
        subtitle: `星光小站 · 显示 ${items.length} 条${list?.length ? ` / 共 ${list.length} 条` : ""}`,
        items,
        footnote: "邀请码由玩家分享，使用前请确认链接与活动规则"
      }),
      { tag: "invite-list", text: linkListText({ title, items, footnote: "邀请码由玩家分享，使用前请确认链接与活动规则" }) }
    )
  }

  /** p谷地工坊 / p星球分享 [关键词] */
  async planetShareList(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("(?:谷地工坊|星球分享)(?:\\s+(.+))?$"))
    const kw = (m?.[1] || "").trim()
    let list
    try {
      list = await planetShare(80)
    } catch (err) {
      return e.reply(`取谷地工坊失败：${err.message}`, false, { at: false })
    }
    const data = filterPlanetShares(list || [], kw).slice(0, 8)
    if (!data.length) {
      return e.reply(kw ? `没有找到「${kw}」相关的星球分享。` : "暂时没有星球分享。", false, { at: false })
    }
    const items = data.map((it) => ({
      badge: "谷地工坊",
      title: it.title || "星球分享",
      subtitle: it.description || "",
      meta: [
        it.uploaderName ? `分享者：${it.uploaderName}` : "",
        it.createdAt ? fmtCst(it.createdAt) : "",
        it.viewCount != null ? `${it.viewCount} 浏览` : ""
      ]
        .filter(Boolean)
        .join(" · "),
      cover: siteUrl(it.thumbUrl || it.originalUrl),
      url: `https://xbgd.sanha2333.cn/planet-share/${encodeURIComponent(String(it.id || ""))}`
    }))
    const title = kw ? `谷地工坊 · ${kw}` : "谷地工坊"
    return this.sendCard(
      e,
      linkListCard({
        title,
        subtitle: `星球分享 · 显示 ${items.length} 条${list?.length ? ` / 共 ${list.length} 条` : ""}`,
        items,
        footnote: "分享内容由玩家提交，蓝图与纪念照片仅供参观参考"
      }),
      { tag: "planet-share", text: linkListText({ title, items, footnote: "分享内容由玩家提交，蓝图与纪念照片仅供参观参考" }) }
    )
  }

  /** p栖地 / p小栖地 [关键词] */
  async habitatList(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("(?:小栖地|栖地)(?:\\s+(.+))?$"))
    const kw = (m?.[1] || "").trim()
    let data
    try {
      data = await habitats()
    } catch (err) {
      return e.reply(`取小栖地失败：${err.message}`, false, { at: false })
    }
    const plots = filterHabitatPlots(data?.plots || [], kw).slice(0, 8)
    if (!plots.length) {
      return e.reply(kw ? `没有找到「${kw}」相关的小栖地需求。` : "暂时没有小栖地数据。", false, { at: false })
    }
    const items = plots.map((plot) => ({
      badge: `★${plot.star ?? "?"}${plot.neighbor ? ` · ${plot.neighbor}` : ""}`,
      title: plot.name || "未命名小栖地",
      subtitle: (plot.items || [])
        .map((it) => `${it.name || "?"}${Number(it.quantity) > 1 ? `×${it.quantity}` : ""}`)
        .join("、"),
      meta: [plot.note, `${(plot.items || []).length} 件需求`].filter(Boolean).join(" · ")
    }))
    const title = kw ? `小栖地 · ${kw}` : "小栖地需求"
    return this.sendCard(
      e,
      linkListCard({
        title,
        subtitle: `显示 ${items.length} 个地块 / 共 ${data?.plots?.length || 0} 个`,
        items,
        footnote: data?.notice || "清单来自社区整理，以游戏内实际需求为准"
      }),
      { tag: "habitat-list", text: linkListText({ title, items, footnote: data?.notice || "清单来自社区整理，以游戏内实际需求为准" }) }
    )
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
        `已提交寄售：${itemName}${Number.isFinite(price) ? `　${price} 碎钱` : ""}${Number.isFinite(count) ? ` ×${count}` : ""}\n星空码 ${idt.starCode}　审核后公开。`,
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

    const m = this.match(e, rule("(?:求购\\s*)?发布\\s+(.+)$"))
    const parts = (m?.[1] || "").trim().split(/\s+/).filter(Boolean)
    let itemName = parts.join(" ")
    let count
    if (parts.length > 1 && /^\d+$/.test(parts[parts.length - 1])) {
      count = Number(parts.pop())
      itemName = parts.join(" ")
    }
    if (!itemName) return e.reply("用法：p求购 发布 <物品> [数量] / p发布 <内容>", false, { at: false })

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
    const team = parseTeamArgs(raw)
    if (!team) {
      return e.reply("用法：p组队 发布 <标题> <玩法> <人数> <开始时间>\n例如：p组队 发布 浇水互助 浇水互助 4 12-20 20:00", false, { at: false })
    }
    const { title, game, maxPlayers, startAt } = team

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

/** 判断是否官方 QQBot 适配器 */
function isQBot(e) {
  const adapter = e?.bot?.adapter || e?.adapter || e?.group?.bot?.adapter
  const name = String(adapter?.name || "")
  const id = String(adapter?.id || "")
  return name === "QQBot" || id === "QQBot"
}

function fmtCst(iso) {
  const ms = Date.parse(String(iso || ""))
  if (!Number.isFinite(ms)) return ""
  return new Date(ms + 8 * 3600 * 1000).toISOString().replace("T", " ").slice(5, 16)
}