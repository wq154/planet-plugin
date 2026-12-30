/**
 * 米游社星布谷地「好星友市集」官方接口
 *
 * 菜价、商店、访问码（星空码）都能直接从游戏官方接口取，不需要玩家上传。
 *
 * 鉴权链路：
 *   1. POST /common/badge/v1/login/account  用米游社 Cookie 换取 e_hyg_token
 *   2. 之后所有市集请求只带 e_hyg_token
 *
 * 几个实测踩过的点：
 *   - badge 请求里不能夹带旧的 e_hyg_token，否则服务端把旧 token 原样回显
 *   - 市集请求不带 DS、不带 x-rpc-device_id / device_fp，带上会判 -100
 *   - badge 登录太频繁会让新 token 立刻失效，必须缓存并限流
 */
import { APP_VERSION, UA_MOBILE } from "./constants.js"

const BADGE_URL = "https://api-takumi.mihoyo.com/common/badge/v1/login/account"
const MARKET_BASE = "https://api-takumi.mihoyo.com/event/hyg_wet_market"
const GAME_BIZ = "hyg_cn"


/** e_hyg_token 缓存：ltuid:region:uid -> { token, at } */
const tokenCache = new Map()
/** 领取失败冷却，避免 Cookie 失效时每条指令都去打 badge */
const failCache = new Map()
/** 同账号并发只领一次 */
const inflight = new Map()

const TTL_OK = 25 * 60 * 1000
const TTL_FAIL = 60 * 1000

/** 去掉 Cookie 里的 e_hyg_token */
export function stripHygToken(ck) {
  return String(ck || "")
    .replace(/(^|;\s*)e_hyg_token=[^;]*/gi, "$1")
    .replace(/;\s*;/g, ";")
    .replace(/^;\s*|\s*;$/g, "")
    .trim()
}

/** 从 Cookie 里取 ltuid */
function ltuidOf(ck) {
  const m = String(ck || "").match(/(?:^|;\s*)(?:ltuid|account_id|stuid)=(\d+)/)
  return m ? m[1] : ""
}

/** 从响应头里取 e_hyg_token，兼容多种 fetch 实现的 Set-Cookie */
function pickToken(headers) {
  if (!headers) return ""
  const lists = []
  if (typeof headers.getSetCookie === "function") lists.push(headers.getSetCookie() || [])
  const raw = typeof headers.get === "function" ? headers.get("set-cookie") : ""
  if (raw) lists.push(String(raw).split(/,(?=\s*[^;,]+=)/))
  for (const list of lists) {
    for (const item of list || []) {
      const m = String(item || "").match(/(?:^|;\s*)e_hyg_token=([^;,\s]+)/)
      if (m) {
        try {
          return m[1].includes("%") ? decodeURIComponent(m[1]) : m[1]
        } catch {
          return m[1]
        }
      }
    }
  }
  return ""
}

/**
 * 用米游社 Cookie 换 e_hyg_token
 * @returns {Promise<string>} token，失败返回空串
 */
export async function getHygToken(cookie, uid, region = "prod_gf_cn") {
  const key = `${ltuidOf(cookie) || uid}:${region}:${uid}`

  const hit = tokenCache.get(key)
  if (hit && Date.now() - hit.at < TTL_OK) return hit.token

  const failed = failCache.get(key)
  if (failed && Date.now() - failed < TTL_FAIL) return ""

  if (inflight.has(key)) return await inflight.get(key).catch(() => "")

  const task = (async () => {
    const ac = new AbortController()
    const timer = setTimeout(() => ac.abort(), 15000)
    try {
      const r = await fetch(`${BADGE_URL}?game_biz=${GAME_BIZ}&lang=zh-cn`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: stripHygToken(cookie),
          "x-rpc-app_version": APP_VERSION,
          "x-rpc-client_type": "2",
          "x-rpc-app_id": "bll8iq97cem8",
          "User-Agent": UA_MOBILE,
          Referer: "https://act.mihoyo.com/"
        },
        body: JSON.stringify({ game_biz: GAME_BIZ, lang: "zh-cn", region, uid: String(uid) }),
        signal: ac.signal
      })
      const token = pickToken(r.headers)
      if (!token) {
        failCache.set(key, Date.now())
        return ""
      }
      tokenCache.set(key, { token, at: Date.now() })
      failCache.delete(key)
      return token
    } catch {
      failCache.set(key, Date.now())
      return ""
    } finally {
      clearTimeout(timer)
      inflight.delete(key)
    }
  })()

  inflight.set(key, task)
  return await task
}

/** 市集请求：只带 e_hyg_token，不带 DS / 设备标识 */
async function marketGet(token, path, { timeout = 15000 } = {}) {
  const ac = new AbortController()
  const timer = setTimeout(() => ac.abort(), timeout)
  try {
    const r = await fetch(`${MARKET_BASE}${path}`, {
      headers: {
        Cookie: `e_hyg_token=${token}`,
        "User-Agent": UA_MOBILE,
        "x-rpc-app_version": APP_VERSION,
        "x-rpc-client_type": "2",
        "x-rpc-app_id": "bll8iq97cem8",
        Referer: "https://act.mihoyo.com/",
        Accept: "application/json"
      },
      signal: ac.signal
    })
    const j = await r.json().catch(() => null)
    if (!j || j.retcode !== 0) {
      const err = new Error(j?.message || `retcode ${j?.retcode ?? "?"}`)
      err.retcode = j?.retcode
      throw err
    }
    return j.data
  } finally {
    clearTimeout(timer)
  }
}


/** 市集写入请求：官方上架接口 */
async function marketPost(token, path, body = {}) {
  const ac = new AbortController()
  const timer = setTimeout(() => ac.abort(), 15000)
  try {
    const r = await fetch(`${MARKET_BASE}${path}`, {
      method: "POST",
      headers: {
        Cookie: `e_hyg_token=${token}`,
        "User-Agent": UA_MOBILE,
        "x-rpc-app_version": APP_VERSION,
        "x-rpc-client_type": "2",
        "x-rpc-app_id": "bll8iq97cem8",
        Referer: "https://act.mihoyo.com/",
        Origin: "https://act.mihoyo.com",
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify(body),
      signal: ac.signal
    })
    const j = await r.json().catch(() => null)
    if (!j || j.retcode !== 0) {
      const err = new Error(j?.message || `retcode ${j?.retcode ?? "?"}`)
      err.retcode = j?.retcode
      throw err
    }
    return j.data || {}
  } finally {
    clearTimeout(timer)
  }
}

/** 官方好星友市集：发布当前整板菜价（type=Crop）或种子（type=Seed） */
export async function publishMarket(token, { type = "Crop", withVisitCode } = {}) {
  const payload = { type }
  if (withVisitCode !== undefined && withVisitCode !== null) payload.with_visit_code = Boolean(withVisitCode)
  return marketPost(token, `/market/publish?game_biz=${GAME_BIZ}&lang=zh-cn`, payload)
}

/** 官方好星友市集：发布当前整板格连商店商品 */
export async function publishGoods(token, { withVisitCode } = {}) {
  const payload = {}
  if (withVisitCode !== undefined && withVisitCode !== null) payload.with_visit_code = Boolean(withVisitCode)
  return marketPost(token, `/goods/publish?game_biz=${GAME_BIZ}&lang=zh-cn`, payload)
}

/**
 * 市集首页：玩家信息 + 菜价 + 种子 + 商品 + 访问码
 * @returns {Promise<{player, crops, seeds, goods, visitCode, countdown}>}
 */
export async function fetchMarketHome(token) {
  const d = await marketGet(token, `/shop/home?game_biz=${GAME_BIZ}&lang=zh-cn`)
  const remain = (c) => Number(c?.remain_seconds ?? -1)
  return {
    player: d.player || null,
    crops: (d.crops || []).map((c) => ({ itemId: c.item_id, name: c.name, price: Number(c.price ?? 0), icon: c.icon_url || "" })),
    seeds: (d.seeds || []).map((c) => ({ itemId: c.item_id, name: c.name, price: Number(c.price ?? 0), icon: c.icon_url || "" })),
    goods: (d.goods || []).map((c) => ({
      itemId: c.item_id,
      name: c.name,
      price: Number(c.price ?? 0),
      count: c.count ?? null,
      icon: c.icon_url || ""
    })),
    visitCode: d.visit_code?.code || "",
    visitAvailable: Boolean(d.visit_code?.available),
    countdown: {
      crop: remain(d.crop_countdown),
      seed: remain(d.seed_countdown),
      goods: remain(d.goods_countdown)
    }
  }
}

/** 全服挂单列表，type = Crop | Seed */
export async function fetchMarketList(token, { type = "Crop", filterItemId = 0 } = {}) {
  const d = await marketGet(
    token,
    `/market/list?game_biz=${GAME_BIZ}&lang=zh-cn&type=${encodeURIComponent(type)}&filter_item_id=${encodeURIComponent(filterItemId)}`
  )
  return d
}

/**
 * 全服商品柜列表（家具 / 服饰这类）
 * 接口有效，但目前国服返回 0 条，功能应该是还没开放。
 */
export async function fetchGoodsList(token, query = "") {
  const d = await marketGet(token, `/goods/list?game_biz=${GAME_BIZ}&lang=zh-cn${query ? `&${query}` : ""}`)
  return (d?.entries || []).map((e) => ({
    uid: e.publisher?.uid || "",
    nickname: e.publisher?.nickname || "",
    avatar: e.publisher?.avatar_url || "",
    itemId: e.item?.item_id,
    name: e.item?.name || "",
    icon: e.item?.icon_url || "",
    price: Number(e.item?.price ?? 0),
    category: e.item?.category_name || "",
    count: e.item?.count ?? null,
    visitCode: e.visit_code || ""
  }))
}

/** 筛选选项，dictType = crop | seed */
export async function fetchFilterOptions(token, { dictType = "crop", offset = 0, limit = 50 } = {}) {
  return await marketGet(
    token,
    `/market/filter_options?game_biz=${GAME_BIZ}&lang=zh-cn&dict_type=${dictType}&offset=${offset}&limit=${limit}`
  )
}

export function clearTokenCache() {
  tokenCache.clear()
  failCache.clear()
}

