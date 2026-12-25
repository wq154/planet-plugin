import fs from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import { pluginRoot } from "../config/config.js"
import { APP_VERSION, UA_MOBILE } from "./constants.js"
import { ltuidOf } from "./account.js"

/**
 * 星布谷地米游社接口（2026-12-05 实测可用）
 *
 * 1) 游戏名片卡：GET api-takumi-record.mihoyo.com/game_record/card/wapi/getGameRecordCard?uid=<ltuid>
 *    → data.list 里 game_id=10 的那张，附带 data[{name,value}]：入住天数 / 入住友邻数 / 万象收藏完成度 / 房屋评分
 *    注意路径是 card/wapi，不是 card/api（用 api 会回 -10001）
 *
 * 2) 角色基础信息：GET api-takumi.mihoyo.com/event/game_record_hyg/api/hyg/role/basicInfo?uid=&region=
 *    → 头像 / 昵称 / 星系 / 主星球名 / 露卡树等级 / 累计登录天数 / 在线状态
 *
 * 3) 星球名片：GET api-takumi.mihoyo.com/event/game_record_hyg/api/hyg/index?uid=&region=
 *    → npc_list（友邻+好感等级+头像）/ codex（六类收藏+总进度+收藏值）
 *
 * 参数名必须是 uid / region（用 role_id / server 会 -400005）。
 */
const OLD_URL = "https://api-takumi.mihoyo.com"
const SIGN_ACT_ID = "e202611241658231"
const SALT = "xV8v4Qu54lUKrEYFZkJhB8cuOh9Asafs"
const UA = UA_MOBILE
const RECORD_HOST = "https://api-takumi-record.mihoyo.com"
const HYG_BASE = "https://api-takumi.mihoyo.com/event/game_record_hyg/api/hyg"
const HYG_GAME_ID = 10
const NPC_DIR = path.join(pluginRoot, "resources", "img", "official", "npc")
const AVATAR_DIR = path.join(pluginRoot, "resources", "img", "official", "player")

const md5 = (s) => crypto.createHash("md5").update(String(s)).digest("hex")

export const REGION_NAMES = {
  prod_gf_cn: "露卡之心",
  prod_qd_cn: "露卡之心 · B服",
  prod_gf_us: "美服",
  prod_gf_eu: "欧服",
  prod_gf_jp: "亚服",
  prod_gf_sg: "港澳台服"
}

export const GALAXY_NAMES = { 1: "禾夏", 2: "塔法" }

export function regionName(region) {
  return REGION_NAMES[region] || region || "未知区服"
}

function createDS(query = "") {
  const t = Math.round(Date.now() / 1000)
  const r = Math.floor(Math.random() * 900000 + 100000)
  return `${t},${r},${md5(`salt=${SALT}&t=${t}&r=${r}&q=${query}`)}`
}

/**
 * 按账号生成稳定的设备 ID（同一账号每次相同，不同账号互不相同），
 * 避免所有用户共用一个写死的 device_id。
 */
export function deviceIdOf(cookie) {
  const h = md5(`planet-plugin:${ltuidOf(cookie) || cookie}`)
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`
}

function buildHeaders(cookie, query = "") {
  return {
    Cookie: cookie,
    "User-Agent": UA,
    Referer: "https://act.mihoyo.com/",
    Origin: "https://act.mihoyo.com",
    Accept: "application/json, text/plain, */*",
    "x-rpc-language": "zh-cn",
    "x-rpc-app_version": APP_VERSION,
    "x-rpc-client_type": "5",
    "x-rpc-device_id": deviceIdOf(cookie),
    "x-rpc-device_model": "XQ-BC52",
    "x-rpc-device_name": "Sony XQ-BC52",
    "x-rpc-sys_version": "13",
    "x-rpc-platform": "5",
    DS: createDS(query)
  }
}

async function getJSON(url, cookie, { timeout = 15000, retry = 1, method = "GET", body = "" } = {}) {
  const query = new URL(url).search.replace(/^\?/, "")
  let lastErr
  for (let attempt = 0; attempt <= retry; attempt++) {
    const ac = new AbortController()
    const timer = setTimeout(() => ac.abort(), timeout)
    try {
      const r = await fetch(url, { method, body: body || undefined, headers: buildHeaders(cookie, query), signal: ac.signal })
      const txt = await r.text()
      let j
      try {
        j = JSON.parse(txt)
      } catch {
        throw new Error(`接口返回非 JSON（${txt.slice(0, 80)}）`)
      }
      return j
    } catch (e) {
      lastErr = e
    } finally {
      clearTimeout(timer)
    }
    if (attempt < retry) await new Promise((r) => setTimeout(r, 500))
  }
  throw lastErr
}

function checkRetcode(j) {
  const rc = Number(j?.retcode)
  if (rc === 0) return j
  const err = new Error(j?.message || `retcode ${rc}`)
  err.retcode = rc
  err.login = rc === -100 || rc === 10001 || rc === 10103
  throw err
}

/** 1) 游戏名片卡：返回星布谷地那一张（没有则 null） */
export async function fetchPlanetCard(cookie, ltuid) {
  const j = await getJSON(`${RECORD_HOST}/game_record/card/wapi/getGameRecordCard?uid=${ltuid}`, cookie)
  checkRetcode(j)
  const list = j?.data?.list || []
  const item = list.find((g) => Number(g.game_id) === HYG_GAME_ID)
  if (!item || !item.has_role || !item.game_role_id) return null

  // data 是 [{name, value}] 形式，转成对象方便取
  const stats = {}
  for (const d of item.data || []) if (d?.name) stats[d.name] = d.value

  return {
    uid: String(item.game_role_id),
    nickname: item.nickname || "",
    level: Number(item.level || 0),
    region: item.region || "prod_gf_cn",
    regionName: item.region_name || regionName(item.region),
    stats
  }
}

/** 2) 角色基础信息 */
export async function fetchRoleInfo(cookie, uid, region = "prod_gf_cn") {
  const j = await getJSON(`${HYG_BASE}/role/basicInfo?uid=${uid}&region=${region}`, cookie)
  checkRetcode(j)
  const d = j?.data || {}
  const galaxyType = Number(d.galaxy_type || 0)
  return {
    avatar: d.avatar || "",
    nickname: d.nickname || "",
    level: Number(d.level || 0),
    region: d.region || region,
    galaxyType,
    galaxyName: d.galaxy_name || GALAXY_NAMES[galaxyType] || "",
    landName: d.main_land_name || "",
    treeLevel: Number(d.planet_tree_level || 0),
    loginDays: Number(d.cumulative_login_days || 0),
    isOnline: Boolean(d.is_online),
    registerTime: Number(d.register_time || 0),
    lastLoginTime: Number(d.last_login_time || 0)
  }
}

/** 3) 星球名片（友邻 + 万象收藏） */
export async function fetchHygIndex(cookie, uid, region = "prod_gf_cn") {
  const j = await getJSON(`${HYG_BASE}/index?uid=${uid}&region=${region}`, cookie)
  checkRetcode(j)
  const data = j?.data || {}
  const codex = data.codex || {}
  const total = codex.total_progress || {}
  return {
    npcList: (data.npc_list || []).map((n) => ({
      id: n.id,
      name: n.name_mi18n || "",
      icon: n.icon || "",
      favorLevel: Number(n.favor_level || 0)
    })),
    codex: {
      score: Number(codex.codex_score || 0),
      owned: Number(total.cur || 0),
      total: Number(total.total || 0),
      percent: Number(total.percent || 0),
      categories: (Array.isArray(codex.list) ? codex.list : []).map((c) => ({
        type: Number(c.codex_type || c.id || 0),
        name: c.name || "",
        owned: Number(c.cur || 0),
        total: Number(c.total || 0)
      }))
    }
  }
}

/** 一次性拉齐三份数据 */
export async function fetchPlanetAll(cookie, uid, region = "prod_gf_cn", ltuid = "") {
  const errors = []
  const soft = (p) =>
    p.catch((err) => {
      errors.push(err)
      return null
    })
  const [index, roleInfo] = await Promise.all([soft(fetchHygIndex(cookie, uid, region)), soft(fetchRoleInfo(cookie, uid, region))])
  let card = null
  if (ltuid) {
    card = await soft(fetchPlanetCard(cookie, ltuid))
  }
  return {
    index,
    roleInfo,
    card,
    errors,
    /** 是否因 Cookie 失效导致取数失败 */
    loginExpired: errors.some((e) => e?.login)
  }
}

/** 远程图缓存到本地（失败则原样返回远程 URL） */
async function cacheImage(url, dir, name, ttlDays = 30) {
  if (!url) return ""
  const safe = String(name).replace(/[^\w.-]/g, "_")
  const file = path.join(dir, `${safe}.png`)
  try {
    const st = fs.statSync(file)
    if (st.size > 0 && Date.now() - st.mtimeMs < ttlDays * 24 * 3600 * 1000) return file
  } catch {
    /* 未缓存 */
  }
  try {
    const r = await fetch(url, { headers: { "User-Agent": UA } })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    const buf = Buffer.from(await r.arrayBuffer())
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(file, buf)
    return file
  } catch {
    return url
  }
}

export function cacheNpcIcon(url, id) {
  return cacheImage(url, NPC_DIR, `npc-${id}`)
}

export function cacheAvatar(url, uid) {
  return cacheImage(url, AVATAR_DIR, `player-${uid}`, 3)
}

/** 只读查询今日签到状态（不触发签到动作） */
export async function fetchSignInfo(cookie, uid, region = "prod_gf_cn") {
  const info = await getJSON(`${OLD_URL}/event/luna/info?lang=zh-cn&region=${region}&act_id=${SIGN_ACT_ID}&uid=${uid}`, cookie)
  checkRetcode(info)
  const d = info?.data || {}
  return {
    isSign: Boolean(d.is_sign),
    totalSignDay: Number(d.total_sign_day || 0),
    today: d.today || ""
  }
}

/** 签到：先查状态，未签则签 */
export async function signHyg(cookie, uid, region = "prod_gf_cn") {
  const d = await fetchSignInfo(cookie, uid, region)
  if (d.isSign) return { already: true, day: d.totalSignDay, reward: "" }

  const body = JSON.stringify({ lang: "zh-cn", act_id: SIGN_ACT_ID, region, uid })
  const j = await getJSON(`${OLD_URL}/event/luna/sign`, cookie, { method: "POST", body })
  checkRetcode(j)

  const after = await fetchSignInfo(cookie, uid, region).catch(() => null)
  const day = after?.totalSignDay || d.totalSignDay + 1
  const awards = await signHome(cookie).catch(() => [])
  const reward = awards[day - 1] ? `${awards[day - 1].name} ×${awards[day - 1].cnt}` : ""
  return { already: false, day, reward }
}

/** 本月签到奖励列表 */
export async function signHome(cookie) {
  const j = await getJSON(`${OLD_URL}/event/luna/home?lang=zh-cn&act_id=${SIGN_ACT_ID}`, cookie)
  checkRetcode(j)
  return (j?.data?.awards || []).map((a) => ({ name: a.name || "", cnt: a.cnt || 1 }))
}
/** CDK 兑换（不需要 DS 签名） */
const CDK_HOST = "https://hyg-sdk.mihoyo.com/common/apicdkey/api"

/** 按区服取 game_biz：国服（官服 / B 服）为 hyg_cn，其余为国际服 hyg_global */
export function bizOfRegion(region) {
  return /_cn$/.test(String(region || "prod_gf_cn")) ? "hyg_cn" : "hyg_global"
}

function cdkHeaders(biz) {
  return {
    Accept: "application/json",
    "Content-Type": "application/json",
    "x-rpc-app_id": "bll8iq97cem8",
    "x-rpc-client_type": "5",
    "x-rpc-game_biz": biz,
    "User-Agent": UA,
    Referer: "https://act.mihoyo.com/"
  }
}

/** 兑换码错误分类 */
export function classifyCdkError(retcode, message = "") {
  const code = Number(retcode)
  const msg = String(message || "")
  if (code === -2017 || code === -2018) return { kind: "already", label: "已使用", detail: msg || "兑换码已被使用" }
  if (code === -2001) return { kind: "expired", label: "已过期", detail: msg || "兑换码已过期" }
  if (code === -2003 || code === -2004) return { kind: "invalid", label: "无效码", detail: msg || "无效的兑换码" }
  if (code === -1071 || code === -100 || /(登录|login|cookie)/i.test(msg)) {
    return { kind: "auth", label: "登录失效", detail: "米游社 Cookie 已失效，请重新 p绑定ck" }
  }
  if (code === 0) return { kind: "ok", label: "成功", detail: msg || "兑换成功，奖励已发到游戏内邮箱" }
  return { kind: "other", label: "兑换失败", detail: msg || `retcode ${code}` }
}

/**
 * 兑换一个 CDK
 * @returns {Promise<{ok:boolean, kind:string, label:string, detail:string, retcode:number}>}
 */
export async function exchangeCdkey(cookie, uid, region, cdkey) {
  const biz = bizOfRegion(region)
  const body = JSON.stringify({
    cdkey: String(cdkey || "").trim(),
    game_biz: biz,
    region: region || "prod_gf_cn",
    uid: String(uid),
    lang: "zh-cn"
  })
  const ac = new AbortController()
  const timer = setTimeout(() => ac.abort(), 20000)
  try {
    let r = await fetch(`${CDK_HOST}/webExchangeCdkeyRisk`, {
      method: "POST",
      headers: { ...cdkHeaders(biz), Cookie: cookie },
      body,
      signal: ac.signal
    })
    let j = await r.json().catch(() => null)
    // 风控接口异常时退回普通接口
    if (!j || (j.retcode !== 0 && j.retcode !== -2017 && j.retcode !== -2018 && j.retcode !== -2001 && j.retcode !== -2003 && j.retcode !== -2004)) {
      const r2 = await fetch(`${CDK_HOST}/webExchangeCdkey`, {
        method: "POST",
        headers: { ...cdkHeaders(biz), Cookie: cookie },
        body,
        signal: ac.signal
      })
      const j2 = await r2.json().catch(() => null)
      if (j2) j = j2
    }
    const info = classifyCdkError(j?.retcode, j?.message || j?.data?.msg)
    return { ok: info.kind === "ok", retcode: Number(j?.retcode), ...info, raw: j }
  } catch (e) {
    return { ok: false, kind: "error", label: "请求失败", detail: e.message, retcode: -1 }
  } finally {
    clearTimeout(timer)
  }
}