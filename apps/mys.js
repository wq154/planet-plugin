import fs from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { PlanetApp, rule } from "../src/app/base.js"
import { pluginRoot } from "../src/config/config.js"
import { renderProfileCardHtml } from "../src/render/profileCard.js"
import { fetchPlanetAll, cacheNpcIcon, cacheAvatar, regionName, exchangeCdkey } from "../src/mys/hygApi.js"
import { allCodes } from "../src/codex/store.js"
import { rolesByCookie, HYG_BIZ, ltuidOf, localCookies, cookiesForUser } from "../src/mys/account.js"

const BIND_FILE = path.join(pluginRoot, "data", "bind.json")

/** 万象收藏分类图标/配色 */
const CAT_ICON = { 1: "🐾", 2: "🌱", 3: "🍲", 4: "🪑", 5: "👕", 6: "🧳" }
const CAT_COLOR = { 1: "#4FAE8B", 2: "#79A83F", 3: "#C98E2C", 4: "#B27433", 5: "#B87E5C", 6: "#6D83A3" }

function loadBind() {
  try {
    return JSON.parse(fs.readFileSync(BIND_FILE, "utf8"))
  } catch {
    return {}
  }
}
function saveBind(db) {
  fs.mkdirSync(path.dirname(BIND_FILE), { recursive: true })
  fs.writeFileSync(BIND_FILE, JSON.stringify(db, null, 2), "utf8")
}

/**
 * 读 genshin 插件里已选的星布谷地角色 UID
 * genshin 的 mys 体系用 gameKey = "pet" 表示星布谷地。
 * 本地 genshin 若还没支持 pet，gameKey("pet") 不等于 "pet"，直接返回 null。
 */
async function genshinPetUid(qq) {
  try {
    const { default: NoteUser } = await import("../../genshin/model/mys/NoteUser.js")
    const user = await NoteUser?.create?.(qq)
    if (!user || typeof user.gameKey !== "function") return ""
    if (user.gameKey("pet") !== "pet") return ""
    const uid = String(user.getGameDs?.("pet")?.uid ?? user.getUid?.("pet") ?? "").trim()
    return /^\d+$/.test(uid) && !/^0+$/.test(uid) ? uid : ""
  } catch {
    return ""
  }
}
/** 从 cookie 里取 ltuid */
function ltuidOfCookie(ck) {
  return ltuidOf(ck) || ""
}

/**
 * 米游社指令
 *   p绑定ck <Cookie> | p解绑ck
 *   p资料|战绩|名片 [uid]
 *   p签到 | p签到奖励
 *   p兑换 <码> | p一键兑换
 */
export class Mys extends PlanetApp {
  constructor() {
    super({
      name: "星布谷地米游社",
      dsc: "绑定米游社 Cookie，查询星球名片与每日签到",
      rule: [
        { reg: rule("(?:绑定\\s*(?:ck|cookie)|ck\\s*绑定)\\s+([\\s\\S]+)$"), fnc: "bindCookie" },
        { reg: rule("(?:解绑|删除)\\s*(?:ck|cookie)$"), fnc: "unbindCookie" },
        { reg: rule("(?:米游社资料|资料|战绩|名片)(?:\\s+(\\d{6,12}))?$"), fnc: "profile" },
        { reg: rule("(?:一键兑换|全部兑换|兑换全部|兑换码一键(?:使用|兑换)|一键使用兑换码)$"), fnc: "redeemAll" },
        { reg: rule("(?:兑换码使用|使用兑换码|兑换|cdk-u)(?:\\s+(\\S+))?$"), fnc: "redeemOne" },
        { reg: rule("(?:米游社)?签到奖励$"), fnc: "signCalendar" },
        { reg: rule("(?:米游社)?签到$"), fnc: "dailySign" }
      ]
    })
  }

  key(e) {
    return String(e.user_id || e.sender?.user_id || "")
  }

  /** p绑定ck <Cookie> */
  async bindCookie(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("(?:绑定\\s*(?:ck|cookie)|ck\\s*绑定)\\s+([\\s\\S]+)$"))
    const ck = (m?.[1] || "").trim()
    if (!ck) return e.reply("用法：p绑定ck <米游社 Cookie>（私聊发更安全）", false, { at: false })
    if (!/ltuid=|ltoken=|cookie_token=/.test(ck)) {
      return e.reply("这不像米游社 Cookie 哦，需要包含 ltuid / ltoken / cookie_token。", false, { at: false })
    }

    await e.reply("正在验证 Cookie 并同步星布谷地角色…", false, { at: false })
    let roles
    try {
      roles = await rolesByCookie(ck)
    } catch (err) {
      return e.reply(`Cookie 无效：${err.message}`, false, { at: false })
    }
    const hyg = roles.filter((r) => HYG_BIZ.has(r.biz))
    if (!hyg.length) {
      return e.reply("这个账号没有绑定星布谷地角色，换一个号试试。", false, { at: false })
    }

    const db = loadBind()
    db[this.key(e)] = {
      ck,
      ltuid: ltuidOfCookie(ck),
      uid: hyg[0].uid,
      region: hyg[0].region,
      regionName: hyg[0].regionName,
      nickname: hyg[0].nickname || "",
      boundAt: new Date().toISOString()
    }
    saveBind(db)
    return e.reply(
      [
        "Cookie 绑定成功！",
        `星布谷地角色：${hyg[0].nickname || "—"}　UID ${hyg[0].uid}　${regionName(hyg[0].region)}`,
        "",
        "现在可以发：p资料 / p名片 / p签到"
      ].join("\n"),
      false,
      { at: false }
    )
  }

  async unbindCookie(e) {
    if (!this.enabled) return false
    const db = loadBind()
    const k = this.key(e)
    if (!db[k]) return e.reply("你还没绑定 Cookie。", false, { at: false })
    delete db[k]
    saveBind(db)
    return e.reply("已解绑 Cookie。", false, { at: false })
  }

  /**
   * 取当前用户的 cookie
   *   1. 本插件 p绑定ck 的记录
   *   2. genshin 插件里已选的星布谷地角色（gameKey = pet）优先匹配
   *   3. 本机 Yunzai 已绑定账号里第一个星布谷地角色
   */
  async resolveCookie(e) {
    const rec = loadBind()[this.key(e)]
    if (rec?.ck) return { ck: rec.ck, ltuid: rec.ltuid, uid: rec.uid, region: rec.region }

    const own = cookiesForUser(this.key(e))
    if (!own.length) return null

    const preferred = await genshinPetUid(this.key(e))
    let fallback = null

    for (const c of own) {
      try {
        const roles = await rolesByCookie(c.ck)
        const hyg = roles.filter((r) => HYG_BIZ.has(r.biz))
        if (!hyg.length) continue
        const hit = preferred ? hyg.find((r) => r.uid === preferred) : null
        if (hit) return { ck: c.ck, ltuid: c.ltuid, uid: hit.uid, region: hit.region }
        if (!fallback) fallback = { ck: c.ck, ltuid: c.ltuid, uid: hyg[0].uid, region: hyg[0].region }
      } catch {
        /* 换下一个 */
      }
    }

    return fallback
  }

  /** p资料 / p名片 */
  async profile(e) {
    if (!this.enabled) return false
    const uidArg = (this.match(e, rule("(?:米游社资料|资料|战绩|名片)(?:\\s+(\\d{6,12}))?$"))?.[1] || "").trim()

    let ctx = await this.resolveCookie(e)
    if (uidArg && (!ctx || ctx.uid !== uidArg)) {
      // 指定 uid：在全部本机 cookie 里找
      for (const c of localCookies(this.conf, { max: 40 })) {
        try {
          const roles = await rolesByCookie(c.ck)
          const hit = roles.filter((r) => HYG_BIZ.has(r.biz)).find((r) => r.uid === uidArg)
          if (hit) {
            ctx = { ck: c.ck, ltuid: c.ltuid, uid: hit.uid, region: hit.region }
            break
          }
        } catch {
          /* 继续 */
        }
      }
    }
    if (!ctx) {
      return e.reply(
        [
          "还没绑定米游社 Cookie。",
          "发 p绑定ck <Cookie> 绑定后就能查星球名片和签到。",
          "（也可以先在本机绑定过 Cookie 的号里自动找）"
        ].join("\n"),
        false,
        { at: false }
      )
    }

    const { index, roleInfo, card } = await fetchPlanetAll(ctx.ck, ctx.uid, ctx.region || "prod_gf_cn", ctx.ltuid)

    // 友邻
    let nbList = []
    if (index?.npcList?.length) {
      for (const n of index.npcList) {
        const p = await cacheNpcIcon(n.icon, n.id)
        nbList.push({
          name: n.name,
          image: p ? (p.startsWith("http") || p.startsWith("file:") ? p : pathToFileURL(p).href) : "",
          emoji: "🐾",
          favorText: n.favorLevel ? `牵绊 Lv.${n.favorLevel}` : "已入住"
        })
      }
    }
    // 头像
    let avatar = ""
    if (roleInfo?.avatar) {
      const p = await cacheAvatar(roleInfo.avatar, ctx.uid)
      avatar = p ? (p.startsWith("http") || p.startsWith("file:") ? p : pathToFileURL(p).href) : ""
    }

    const codex = index?.codex
    const categories = (codex?.categories || []).map((c) => ({
      name: c.name,
      icon: CAT_ICON[c.type] || "✦",
      color: CAT_COLOR[c.type] || "#9eaa76",
      owned: c.owned,
      total: c.total
    }))

    const st = card?.stats || {}
    const num = (v) => {
      const n = Number(String(v ?? "").replace(/[,%\s]/g, ""))
      return Number.isFinite(n) ? n : null
    }
    const days = num(st["入住天数"]) ?? roleInfo?.loginDays ?? 0
    const houseScore = st["房屋评分"] != null && String(st["房屋评分"]).trim() !== "" ? String(st["房屋评分"]) : "—"
    const friendCount = num(st["入住友邻数"]) ?? nbList.length

    const data = {
      title: "星布谷地",
      playerName: roleInfo?.nickname || card?.nickname || e.sender?.card || "种星人",
      avatar,
      uid: ctx.uid,
      planetTag: `${roleInfo?.galaxyName || "未知"}星系`,
      planetName: roleInfo?.landName ? `${roleInfo.landName}星` : "待命名星球",
      daysSettled: String(days),
      treeLevel: String(roleInfo?.treeLevel ?? "—"),
      houseRating: houseScore,
      friendCount: String(friendCount),
      avatarEmoji: "🌱",
      online: Boolean(roleInfo?.isOnline),
      neighbors: nbList,
      neighborTitle: "入住友邻",
      collectTitle: "万象收藏",
      collectPending: !codex,
      collectNote: codex ? "*继续探索星海，解锁更多万象收藏吧~" : "米游社暂未返回万象收藏数据",
      collection: { owned: codex?.owned || 0, total: codex?.total || 0, score: codex?.score || 0 },
      categories
    }

    const text = [
      `【星布谷地名片】${data.playerName}${data.online ? "（在线）" : ""}`,
      `UID：${ctx.uid}　${data.planetTag}　${data.planetName}`,
      `已入住 ${data.daysSettled} 天　露卡树 ${data.treeLevel} 级　房屋评分 ${data.houseRating}`,
      codex ? `万象收藏 ${codex.owned}/${codex.total}（${codex.percent.toFixed(1)}%）收藏值 ${codex.score}` : ""
    ].filter(Boolean).join("\n")

    return this.sendCard(e, renderProfileCardHtml(data), { tag: "profile-card", text })
  }


  /** 已兑换记录（按 uid 存，避免重复请求） */
  usedFile() {
    return path.join(pluginRoot, "data", "cdk-used.json")
  }
  loadUsed(uid) {
    try {
      const db = JSON.parse(fs.readFileSync(this.usedFile(), "utf8"))
      return new Set(db[uid] || [])
    } catch {
      return new Set()
    }
  }
  saveUsed(uid, set) {
    try {
      let db = {}
      try {
        db = JSON.parse(fs.readFileSync(this.usedFile(), "utf8"))
      } catch {
        /* 新建 */
      }
      db[uid] = [...set]
      fs.mkdirSync(path.dirname(this.usedFile()), { recursive: true })
      fs.writeFileSync(this.usedFile(), JSON.stringify(db, null, 1), "utf8")
    } catch {
      /* 写不进去不影响兑换 */
    }
  }

  /** p兑换 <码> */
  async redeemOne(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("(?:兑换码使用|使用兑换码|兑换|cdk-u)(?:\\s+(\\S+))?$"))
    const cdkey = (m?.[1] || "").trim()
    if (!cdkey) {
      return e.reply(["用法：p兑换 <兑换码>", "一键兑换全部可用码：p一键兑换"].join("\n"), false, { at: false })
    }
    const ctx = await this.resolveCookie(e)
    if (!ctx) return e.reply("还没绑定 Cookie，发 p绑定ck <Cookie> 先绑定。", false, { at: false })

    const r = await exchangeCdkey(ctx.ck, ctx.uid, ctx.region || "prod_gf_cn", cdkey)
    const used = this.loadUsed(ctx.uid)
    if (r.ok || r.kind === "already") {
      used.add(cdkey.toUpperCase())
      this.saveUsed(ctx.uid, used)
    }
    return e.reply(
      [`【兑换${r.label}】`, `UID ${ctx.uid}`, `兑换码：${cdkey}`, `结果：${r.detail}`].join("\n"),
      false,
      { at: false }
    )
  }

  /** p一键兑换 */
  async redeemAll(e) {
    if (!this.enabled) return false
    const ctx = await this.resolveCookie(e)
    if (!ctx) return e.reply("还没绑定 Cookie，发 p绑定ck <Cookie> 先绑定。", false, { at: false })

    const isCn = (ctx.region || "prod_gf_cn") === "prod_gf_cn"
    const today = new Date().toISOString().slice(0, 10)
    const all = allCodes().filter((c) => c.code)

    const usable = all.filter((c) => {
      // 已过期
      if (c.expires && c.expires < today) return false
      // 国服账号跳过国际服专属码
      const blob = `${c.scope || ""}${c.note || ""}${c.reward || ""}`
      if (isCn && /国际服|global|PTPL1204/i.test(blob) && !/国服/.test(blob)) return false
      return true
    })
    const codes = usable.map((c) => c.code)
    const skippedRegion = all.length - usable.length
    if (!codes.length) return e.reply("当前没有可用的兑换码，发 p同步数据 拉一次最新数据。", false, { at: false })

    const used = this.loadUsed(ctx.uid)
    const todo = codes.filter((c) => !used.has(c.toUpperCase()))
    if (!todo.length) return e.reply(`这 ${codes.length} 个兑换码都兑换过了。`, false, { at: false })

    await e.reply(`开始一键兑换：共 ${todo.length} 个（已跳过 ${codes.length - todo.length} 个换过的${skippedRegion ? `、${skippedRegion} 个国际服码` : ""}）…`, false, { at: false })

    const results = []
    for (const code of todo) {
      const r = await exchangeCdkey(ctx.ck, ctx.uid, ctx.region || "prod_gf_cn", code)
      results.push({ code, ...r })
      if (r.ok || r.kind === "already") {
        used.add(code.toUpperCase())
        this.saveUsed(ctx.uid, used)
      }
      // 接口有频率限制，逐个之间停一下
      if (todo.indexOf(code) < todo.length - 1) await new Promise((res) => setTimeout(res, 6000))
    }

    const ok = results.filter((r) => r.ok)
    const lines = [
      `【一键兑换完成】UID ${ctx.uid}`,
      `成功 ${ok.length} / 共 ${results.length}`,
      "",
      ...results.map((r) => `${r.ok ? "✓" : "·"} ${r.code}　${r.label}${r.ok ? "" : `：${r.detail}`}`)
    ]
    return e.reply(lines.join("\n"), false, { at: false })
  }
  /** p签到 */
  async dailySign(e) {
    if (!this.enabled) return false
    const ctx = await this.resolveCookie(e)
    if (!ctx) return e.reply("还没绑定 Cookie，发 p绑定ck <Cookie> 先绑定。", false, { at: false })

    const { signHyg } = await import("../src/mys/hygApi.js")
    try {
      const r = await signHyg(ctx.ck, ctx.uid, ctx.region || "prod_gf_cn")
      return e.reply(
        [
          r.already ? "今天已经签过啦～" : "签到成功！",
          `UID ${ctx.uid}　第 ${r.day} 天`,
          r.reward ? `今日奖励：${r.reward}` : ""
        ].filter(Boolean).join("\n"),
        false,
        { at: false }
      )
    } catch (err) {
      return e.reply(`签到失败：${err.message}`, false, { at: false })
    }
  }

  /** p签到奖励 */
  async signCalendar(e) {
    if (!this.enabled) return false
    const ctx = await this.resolveCookie(e)
    if (!ctx) return e.reply("还没绑定 Cookie，发 p绑定ck <Cookie> 先绑定。", false, { at: false })

    const { signHome } = await import("../src/mys/hygApi.js")
    try {
      const awards = await signHome(ctx.ck)
      if (!awards.length) return e.reply("取不到本月签到奖励。", false, { at: false })
      const lines = ["【本月签到奖励】"]
      awards.forEach((a, i) => lines.push(`第 ${i + 1} 天：${a.name} ×${a.cnt}`))
      return e.reply(lines.join("\n"), false, { at: false })
    } catch (err) {
      return e.reply(`取奖励失败：${err.message}`, false, { at: false })
    }
  }
}
