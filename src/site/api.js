/**
 * 星谷社区站点接口
 * 菜价、商店、排行、活动等玩家共建数据。
 * 全部为只读请求，不提交任何用户数据。
 */
const BASE = "https://xbgd.sanha2333.cn/api"
const UA = "planet-plugin/1.2 (yunzai; read-only)"

async function getJSON(path, { timeout = 15000, retries = 1 } = {}) {
  for (let i = 0; i <= retries; i++) {
    const ac = new AbortController()
    const timer = setTimeout(() => ac.abort(), timeout)
    try {
      const r = await fetch(`${BASE}${path}`, {
        headers: { "User-Agent": UA, Accept: "application/json" },
        signal: ac.signal
      })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const j = await r.json()
      return j?.data ?? j
    } catch (err) {
      if (i === retries) throw err
      await new Promise((res) => setTimeout(res, 800))
    } finally {
      clearTimeout(timer)
    }
  }
}

const listOf = (data) => (Array.isArray(data) ? data : data?.items || data?.tickets || [])

/** 今日菜价，自动翻页拉全量 */
export async function vegetablePrices(limit = 100, maxPages = 5) {
  const out = []
  for (let page = 1; page <= maxPages; page++) {
    const d = await getJSON(`/tickets?type=vegetable_price&limit=${limit}&page=${page}`)
    const items = listOf(d)
    out.push(...items)
    const totalPages = Number(d?.pagination?.totalPages || 1)
    if (!items.length || page >= totalPages) break
    await new Promise((r) => setTimeout(r, 250))
  }
  return out
}

/** 商店商品 */
export async function shopItems(limit = 100) {
  const d = await getJSON(`/shop/shop/items?limit=${limit}`)
  return listOf(d)
}

/** 寄售 */
export async function consignmentItems(limit = 100) {
  const d = await getJSON(`/shop/consignment/items?limit=${limit}`)
  return listOf(d)
}

/** 求购 */
export async function wantedItems(limit = 100) {
  const d = await getJSON(`/shop/wanted/items?limit=${limit}`)
  return listOf(d)
}

/** 巨物排行 */
export async function rankings(limit = 5) {
  const d = await getJSON(`/rankings/top?limit=${limit}`)
  return d?.groups || []
}

/** 社区活动 */
export async function activities(limit = 50) {
  const d = await getJSON(`/activities?limit=${limit}`)
  return listOf(d)
}

/** 小栖地需求 */
export async function habitats() {
  return await getJSON("/habitats")
}

/** 邀请码 */
export async function invites() {
  const d = await getJSON("/invites")
  return listOf(d)
}

/** 联机组队 */
export async function teamUp(limit = 60) {
  const d = await getJSON(`/team-up?limit=${limit}`)
  return listOf(d)
}

/** 星球分享 / 谷地工坊 */
export async function planetShare(limit = 60) {
  const d = await getJSON(`/planet-share?limit=${limit}`)
  return listOf(d)
}

/** 站点相对路径补全为绝对地址 */
export function siteUrl(p) {
  if (!p) return ""
  if (/^https?:\/\//i.test(p)) return p
  return BASE.replace(/\/api$/, "") + p
}
