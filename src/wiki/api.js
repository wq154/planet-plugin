import { createTtlCache } from "../site/api.js"

/**
 * 米游社官方公开接口（繁星档案馆 + 社区版区）。
 * 这些接口没有官方开放文档承诺，均按公开页面实际使用方式调用并做短缓存。
 */
const WIKI_API = "https://act-api-takumi.mihoyo.com/common/blackboard/hyg_wiki"
const WIKI_STATIC = "https://act-api-takumi-static.mihoyo.com/hoyowiki/hyg/wapi/entry_page"
const BBS_API = "https://bbs-api.miyoushe.com"
const WIKI_REFERER = "https://baike.mihoyo.com/planet/wiki/"
const BBS_REFERER = "https://www.miyoushe.com/"
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"

const GUIDE_CHANNEL_IDS = [44, 45, 46, 47] // 新手攻略 / 生活指南 / 进阶攻略 / 活动攻略

const cache = createTtlCache({ maxEntries: 96, staleMaxMs: 6 * 3600 * 1000 })
const WIKI_TTL = 10 * 60 * 1000
const NEWS_TTL = 5 * 60 * 1000
const CHANNEL_TTL = 30 * 60 * 1000

export function plainText(input) {
  return String(input ?? "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\r/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

function toIso(v) {
  const n = Number(v)
  if (Number.isFinite(n) && n > 0) {
    const ms = n > 1e12 ? n : n * 1000
    return new Date(ms).toISOString()
  }
  const s = String(v || "").trim()
  if (!s) return ""
  const d = Date.parse(s)
  return Number.isFinite(d) ? new Date(d).toISOString() : s
}

function withParams(url, params = {}) {
  const u = new URL(url)
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue
    u.searchParams.set(k, String(v))
  }
  return u.href
}

async function requestJson(url, { timeout = 12000, retries = 1, headers = {} } = {}) {
  let lastErr
  for (let i = 0; i <= retries; i++) {
    const ac = new AbortController()
    const timer = setTimeout(() => ac.abort(), timeout)
    try {
      const r = await fetch(url, {
        headers: {
          "User-Agent": UA,
          Accept: "application/json, text/plain, */*",
          ...headers
        },
        signal: ac.signal
      })
      const text = await r.text()
      let j
      try {
        j = JSON.parse(text)
      } catch {
        throw new Error(`接口返回非 JSON（HTTP ${r.status}）：${text.slice(0, 60)}`)
      }
      if (Number(j?.retcode ?? 0) !== 0) {
        throw new Error(j?.message || `retcode ${j?.retcode}`)
      }
      return j
    } catch (e) {
      lastErr = e
    } finally {
      clearTimeout(timer)
    }
    if (i < retries) await new Promise((r) => setTimeout(r, 600 * (i + 1)))
  }
  throw lastErr
}

export function wikiDetailUrl(id) {
  return `https://baike.mihoyo.com/planet/wiki/content/${encodeURIComponent(String(id))}/detail`
}

export function normalizeWikiSearchItem(item, fallbackChannel = "") {
  const channels = Array.isArray(item?.channels) ? item.channels : []
  const first = channels[0] || {}
  const channel = [first.parent?.name, first.name].filter(Boolean).join(" / ") || fallbackChannel
  return {
    id: item?.id ?? item?.content_id,
    title: plainText(item?.title) || "未命名词条",
    summary: plainText(item?.summary || item?.desc || ""),
    channel,
    badge: channel || "繁星档案馆",
    icon: item?.icon || "",
    url: item?.bbs_url || wikiDetailUrl(item?.id ?? item?.content_id)
  }
}

export function normalizeWikiChannelItem(entry, channelName = "") {
  return {
    id: entry?.content_id ?? entry?.id,
    title: plainText(entry?.title) || "未命名词条",
    summary: plainText(entry?.summary || ""),
    channel: channelName,
    badge: channelName || "繁星档案馆",
    icon: entry?.icon || "",
    url: entry?.bbs_url || wikiDetailUrl(entry?.content_id ?? entry?.id),
    author: entry?.article_user_name || "",
    publishedAt: toIso(entry?.article_time)
  }
}

export function normalizeBbsPost(item, kind = "official") {
  const post = item?.post || item || {}
  const isOfficial =
    Boolean(post?.post_status?.is_official) || Number(item?.user?.certification?.type || 0) === 1
  const badge = kind === "hot" ? "社区热帖" : isOfficial ? "官方公告" : "官方版区"
  return {
    id: post?.post_id,
    title: plainText(post?.subject) || "未命名帖子",
    summary: plainText(item?.text_summary || post?.content || post?.describe || "").slice(0, 180),
    badge,
    cover: post?.cover || (Array.isArray(post?.images) ? post.images[0] : "") || item?.cover || "",
    meta: [item?.user?.nickname || "", toIso(post?.created_at) ? fmtTime(toIso(post?.created_at)) : ""]
      .filter(Boolean)
      .join(" · "),
    url: `https://www.miyoushe.com/planet/article/${post?.post_id || ""}`,
    liked: Number(item?.stat?.like_num || 0),
    views: Number(item?.stat?.view_num || 0)
  }
}

function fmtTime(iso) {
  const d = new Date(iso)
  if (!Number.isFinite(d.getTime())) return ""
  const cst = new Date(d.getTime() + 8 * 3600 * 1000)
  return cst.toISOString().replace("T", " ").slice(5, 16)
}

export async function searchWiki(keyword, { pageSize = 8 } = {}) {
  const kw = String(keyword || "").trim()
  if (!kw) return []
  return cache.getOrFetch(`wiki:search:${kw}:${pageSize}`, WIKI_TTL, async () => {
    const url = withParams(`${WIKI_API}/v1/search/content`, {
      app_sn: "hyg_wiki",
      lang: "zh-cn",
      keyword: kw,
      page_num: 1,
      page_size: pageSize,
      is_highlight: "true"
    })
    const j = await requestJson(url, { headers: { Referer: WIKI_REFERER } })
    const list = Array.isArray(j?.data?.list) ? j.data.list : []
    return list.map((it) => normalizeWikiSearchItem(it))
  })
}

export async function getWikiChannels() {
  return cache.getOrFetch("wiki:channels", CHANNEL_TTL, async () => {
    const url = withParams(`${WIKI_API}/v1/getChannelTree`, {
      app_sn: "hyg_wiki",
      lang: "zh-cn"
    })
    const j = await requestJson(url, { headers: { Referer: WIKI_REFERER } })
    const top = Array.isArray(j?.data?.children) ? j.data.children : []
    return top
      .filter((c) => !["快捷导航", "贡献榜", "推荐位"].includes(c?.name))
      .map((c) => ({
        id: c.channel_id,
        name: c.name || "",
        children: (c.children || []).map((x) => ({ id: x.channel_id, name: x.name || "" }))
      }))
  })
}

export async function getChannelEntries(channelId, { limit = 20, keyword = "" } = {}) {
  const id = Number(channelId)
  if (!Number.isFinite(id) || id <= 0) return []
  return cache.getOrFetch(`wiki:channel:${id}:${limit}:${keyword}`, WIKI_TTL, async () => {
    const url = withParams(`${WIKI_API}/v1/home/content/list`, {
      app_sn: "hyg_wiki",
      lang: "zh-cn",
      channel_id: id,
      page_num: 1,
      page_size: Math.max(20, Math.min(200, limit * 2))
    })
    const j = await requestJson(url, { headers: { Referer: WIKI_REFERER } })
    const root = Array.isArray(j?.data?.list) ? j.data.list[0] : null
    const entries = Array.isArray(root?.list) ? root.list : Array.isArray(j?.data?.list) ? j.data.list : []
    const channelName = root?.name || ""
    let out = entries.map((e) => normalizeWikiChannelItem(e, channelName))
    const q = String(keyword || "").trim().toLowerCase()
    if (q) {
      out = out.filter(
        (e) => `${e.title}${e.summary}${e.channel}`.toLowerCase().includes(q)
      )
    }
    return out.slice(0, limit)
  })
}

export async function getWikiGuides({ keyword = "", limit = 12 } = {}) {
  const q = String(keyword || "").trim()
  const key = `wiki:guides:${limit}:${q}`
  return cache.getOrFetch(key, WIKI_TTL, async () => {
    const settled = await Promise.allSettled(
      GUIDE_CHANNEL_IDS.map((id) => getChannelEntries(id, { limit: 40 }))
    )
    let out = settled.flatMap((r) => (r.status === "fulfilled" ? r.value : []))
    if (q) {
      const ql = q.toLowerCase()
      out = out.filter(
        (e) => `${e.title}${e.summary}${e.channel}`.toLowerCase().includes(ql)
      )
    }
    // 没有筛选时按频道顺序；有筛选时也只保留匹配项
    return out.slice(0, limit)
  })
}

export async function getBbsNews({ kind = "official", limit = 6 } = {}) {
  const isHot = kind === "hot"
  const forumId = isHot ? 950 : 949
  return cache.getOrFetch(`bbs:news:${kind}:${limit}`, NEWS_TTL, async () => {
    const url = withParams(`${BBS_API}/post/wapi/getForumPostList`, {
      forum_id: forumId,
      gids: 10,
      is_good: false,
      is_hot: isHot,
      page_size: Math.min(20, Math.max(limit, 6)),
      sort_type: 1
    })
    const j = await requestJson(url, {
      headers: {
        Referer: BBS_REFERER,
        Origin: BBS_REFERER.replace(/\/$/, ""),
        "x-rpc-client_type": "4"
      }
    })
    const list = Array.isArray(j?.data?.list) ? j.data.list : []
    return list.map((it) => normalizeBbsPost(it, kind)).slice(0, limit)
  })
}

export async function getWikiEntry(contentId) {
  const id = String(contentId || "").trim()
  if (!id) return null
  return cache.getOrFetch(`wiki:entry:${id}`, CHANNEL_TTL, async () => {
    const url = withParams(WIKI_STATIC, {
      entry_page_id: id,
      lang: "zh-cn",
      app_sn: "hyg_wiki"
    })
    const j = await requestJson(url, {
      headers: {
        Referer: WIKI_REFERER,
        "x-rpc-wiki_app": "hyg"
      }
    })
    return j?.data?.page || null
  })
}

export function clearWikiCache() {
  cache.clear()
}
