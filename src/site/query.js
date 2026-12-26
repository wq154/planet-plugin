/**
 * 社区指令的参数解析与过滤（纯函数，便于单测）
 */

/**
 * p商店 的参数：支持「<页码>」「<页码> <关键词>」「<关键词> <页码>」「<关键词>」
 * @returns {{page:number, kw:string}}
 */
export function parseShopArgs(arg) {
  const s = String(arg || "").trim()
  if (!s) return { page: 1, kw: "" }
  let m = /^(\d+)(?:\s+(.+))?$/.exec(s)
  if (m) return { page: Number(m[1]), kw: (m[2] || "").trim() }
  m = /^(.+?)\s+(\d+)$/.exec(s)
  if (m) return { page: Number(m[2]), kw: m[1].trim() }
  return { page: 1, kw: s }
}

const DATE_RE = /^(?:\d{4}[-/])?\d{1,2}[-/]\d{1,2}$/
const TIME_RE = /^\d{1,2}[:：]\d{2}$/

/**
 * p组队 发布 的参数：<标题…> <玩法> <人数> <开始时间>
 * 开始时间可以带空格，如「12-20 20:00」。
 * @returns {{title:string, game:string, maxPlayers:number, startAt:string}|null}
 */
export function parseTeamArgs(raw) {
  const parts = String(raw || "").trim().split(/\s+/).filter(Boolean)
  let startAt = ""
  if (parts.length >= 2 && TIME_RE.test(parts[parts.length - 1]) && DATE_RE.test(parts[parts.length - 2])) {
    startAt = `${parts[parts.length - 2]} ${parts[parts.length - 1]}`
    parts.length -= 2
  } else if (parts.length) {
    startAt = parts.pop()
  }
  startAt = startAt.replace("：", ":")
  if (parts.length < 3) return null
  const maxPlayers = Number(parts.pop())
  const game = parts.pop()
  const title = parts.join(" ")
  if (!title || !game || !startAt || !Number.isFinite(maxPlayers)) return null
  return { title, game, maxPlayers, startAt }
}

/** 按关键词过滤商店分组：命中星空码、作者或任一商品名，只保留命中的商品（星空码/作者命中则保留全部） */
export function filterGroupsByKeyword(groups, kw) {
  const k = String(kw || "").trim()
  if (!k) return groups
  const out = []
  for (const g of groups) {
    if (String(g.code || "").includes(k) || String(g.author || "").includes(k)) {
      out.push(g)
      continue
    }
    const items = (g.items || []).filter((i) => String(i.name || "").includes(k))
    if (items.length) out.push({ ...g, items })
  }
  return out
}

const textHit = (kw, ...parts) => {
  const k = String(kw || "").trim().toLowerCase()
  if (!k) return true
  return parts.filter(Boolean).some((p) => String(p).toLowerCase().includes(k))
}

/** 组队/交友帖：按标题、玩法、作者、星空码过滤 */
export function filterTeamPosts(items = [], kw = "") {
  return (items || []).filter((it) => textHit(kw, it.title, it.game, it.authorName, it.starCode, it.description))
}

/** 邀请码活动类型的人类可读名称 */
export function inviteActivityName(activity) {
  return (
    {
      team_up: "组队邀请",
      star_gift: "星海赠礼",
      invite: "邀请码",
      friend: "好友邀请"
    }[activity] || activity || "邀请码"
  )
}

/** 邀请码：按码、活动类型、标题、作者过滤 */
export function filterInviteItems(items = [], kw = "") {
  return (items || []).filter((it) =>
    textHit(kw, it.code, it.activity, inviteActivityName(it.activity), it.title, it.authorName, it.source)
  )
}

/** 星球分享/谷地工坊：按标题、描述、作者过滤 */
export function filterPlanetShares(items = [], kw = "") {
  return (items || []).filter((it) => textHit(kw, it.title, it.description, it.uploaderName, it.author))
}

/** 小栖地：按地块名、友邻、备注、所需家具名过滤 */
export function filterHabitatPlots(plots = [], kw = "") {
  const k = String(kw || "").trim().toLowerCase()
  if (!k) return plots || []
  return (plots || []).filter((plot) => {
    if (textHit(k, plot.name, plot.neighbor, plot.note, plot.id)) return true
    return (plot.items || []).some((it) => textHit(k, it.name, it.source, it.note))
  })
}
