import { shell, esc, suiqianIcon } from "./theme.js"
import { siteUrl } from "../site/api.js"

/** 星谷社区卡片：菜价 / 商店 / 排行 / 活动（基于新设计语言统一换装） */

const CSS = `
.grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
.pcell{
  background:var(--pp-paper-pure);
  border-radius:var(--pp-r-md);
  padding:20px 22px;
  box-shadow:var(--pp-shadow-card), inset 0 0 0 2px rgba(255,250,217,.88);
}
.pcell .nm{
  font-size:30px;
  font-weight:700;
  color:var(--pp-ink-1);
  white-space:nowrap;
  overflow:hidden;
  text-overflow:ellipsis;
}
.pcell .vl{
  display:inline-flex;
  align-items:center;
  gap:6px;
  margin-top:12px;
  padding:8px 18px;
  border-radius:var(--pp-r-pill);
  background:var(--pp-charcoal);
  color:var(--pp-ink-on-dark);
  font-size:30px;
  font-weight:800;
  font-variant-numeric:tabular-nums;
  line-height:1.15;
}
.pcell .vl .coin{color:var(--pp-gold);font-size:21px}
.pcell .vl small{font-size:18px;color:rgba(250,248,234,.75);font-weight:600;margin-left:2px}
.pcell .sub{font-size:20px;font-weight:600;color:var(--pp-ink-3);margin-top:10px;font-variant-numeric:tabular-nums}

.crow-item{
  display:flex;
  gap:20px;
  align-items:center;
  background:var(--pp-paper-pure);
  border-radius:var(--pp-r-md);
  padding:18px 22px;
  margin-bottom:14px;
  box-shadow:var(--pp-shadow-card), inset 0 0 0 2px rgba(255,250,217,.85);
}
.crow-item .code{
  flex:0 0 240px;
  font-size:27px;
  font-weight:800;
  color:var(--pp-gold);
  background:var(--pp-charcoal);
  border-radius:16px;
  padding:10px 16px;
  letter-spacing:1.2px;
  text-align:center;
  white-space:nowrap;
  overflow:hidden;
  font-variant-numeric:tabular-nums;
}
.crow-item .bd{flex:1;min-width:0}
.crow-item .nm{font-size:29px;font-weight:700;color:var(--pp-ink-1);line-height:1.35}
.crow-item .sub{font-size:23px;font-weight:500;color:var(--pp-ink-3);margin-top:6px;line-height:1.5}

.rankline{
  display:flex;
  gap:18px;
  align-items:center;
  padding:16px 0;
  border-bottom:2px dotted var(--pp-divider-dot);
  font-size:28px;
}
.rankline:last-child{border-bottom:none}
.rankline .no{
  width:44px;
  height:44px;
  flex:none;
  border-radius:50%;
  background:var(--pp-paper-base);
  color:var(--pp-ink-2);
  display:grid;
  place-items:center;
  font-size:24px;
  font-weight:800;
  font-variant-numeric:tabular-nums;
}
.rankline.top1 .no{background:var(--pp-gold);color:var(--pp-ink-1)}
.rankline.top2 .no{background:var(--pp-charcoal);color:var(--pp-gold)}
.rankline .nm{flex:1;font-weight:700;color:var(--pp-ink-1)}
.rankline .vl{
  flex:none;
  font-weight:800;
  color:var(--pp-ink-1);
  background:var(--pp-paper-base);
  padding:6px 16px;
  border-radius:var(--pp-r-pill);
  font-variant-numeric:tabular-nums;
}
.rankline .who{flex:0 0 180px;text-align:right;font-size:22px;color:var(--pp-ink-3);font-weight:600}
`

function hero(title, sub) {
  return `<div class="hero"><div class="inner">
    <div>
      <div class="t">${esc(title)}</div>
      <div class="s">${esc(sub)}</div>
    </div>
  </div></div>`
}

const fmtTime = (iso) => {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/)
  return m ? `${m[2]}-${m[3]} ${m[4]}:${m[5]}` : ""
}

/** 菜价：按作物聚合，取最新价 */
export function priceCard(items = []) {
  const map = new Map()
  for (const it of items) {
    // crops_data 形如 "辣椒:18"，也可能有多个
    const pairs = String(it.crops_data || "").split(/[;；,，]/)
    let recorded = false
    for (const p of pairs) {
      const m = p.match(/^\s*([^:：]+)[:：]\s*(\d+(?:\.\d+)?)\s*$/)
      if (!m) continue
      recorded = true
      const name = m[1].trim()
      const val = Number(m[2])
      const prev = map.get(name)
      const at = it.published_at || it.created_at || ""
      if (!prev || at > prev.at) map.set(name, { name, val, at })
    }
    if (!recorded && it.related_name && it.related_value != null) {
      const name = String(it.related_name).trim()
      const val = Number(it.related_value)
      const at = it.published_at || it.created_at || ""
      const prev = map.get(name)
      if (!prev || at > prev.at) map.set(name, { name, val, at })
    }
  }

  const rows = [...map.values()].sort((a, b) => b.val - a.val)
  const cells = rows
    .map(
      (r) => `<div class="pcell">
      <div class="nm">${esc(r.name)}</div>
      <div class="vl">${suiqianIcon("30px")}<span>${r.val}</span><small>碎钱</small></div>
      <div class="sub">${esc(fmtTime(r.at)) || "—"}</div>
    </div>`
    )
    .join("")

  const body = `
  <div class="main">
    ${hero("今日菜价", `共 ${rows.length} 种作物 · 数据来自玩家提交，仅供参考`)}
    <div class="grid3">${cells || `<div class="kcard"><div class="n">暂时没有菜价数据</div></div>`}</div>
    <div class="footnote">菜价由玩家手动提交，实际价格以游戏内为准</div>
  </div>`

  return shell({
    title: "星布谷地",
    small: "菜价",
    side: `共 ${rows.length} 种`,
    scene: "market",
    body,
    width: 1180,
    extraCss: CSS
  })
}

/** 商店：按星空码分组 */
export function shopCard(items = []) {
  const groups = new Map()
  for (const it of items) {
    const key = String(it.star_code || "未知").trim()
    if (!groups.has(key)) groups.set(key, { code: key, author: it.author_name || "", items: [] })
    groups.get(key).items.push(it)
  }

  const rows = [...groups.values()]
    .map((g) => {
      const names = g.items
        .map((i) => {
          const n = i.item_name || "?"
          const c = i.item_count && i.item_count > 1 ? ` ×${i.item_count}` : ""
          return esc(n) + c
        })
        .join("、")
      const kinds = [...new Set(g.items.map((i) => i.catalog_category).filter(Boolean))].join("/")
      return `<div class="crow-item">
      <div class="code">${esc(g.code)}</div>
      <div class="bd">
        <div class="nm">${names}</div>
        <div class="sub">${esc(g.author || "匿名")}${kinds ? ` · ${esc(kinds)}` : ""}　共 ${g.items.length} 件</div>
      </div>
    </div>`
    })
    .join("")

  const body = `
  <div class="main">
    ${hero("格连商店", `共 ${items.length} 件商品 · ${groups.size} 个星空码`)}
    ${rows || `<div class="kcard"><div class="n">暂时没有商品</div></div>`}
    <div class="footnote">商品由玩家发布，交易请在游戏内完成</div>
  </div>`

  return shell({
    title: "星布谷地",
    small: "商店",
    side: `${groups.size} 个星空码`,
    scene: "market",
    body,
    width: 1180,
    extraCss: CSS
  })
}

/** 巨物排行 */
export function rankCard(groups = []) {
  const blocks = groups
    .map((g) => {
      const list = g.size?.items || g.count?.items || []
      if (!list.length) return ""
      const lines = list
        .slice(0, 5)
        .map((it, i) => {
          const unit = it.unit || ""
          const cls = i === 0 ? " top1" : i === 1 ? " top2" : ""
          return `<div class="rankline${cls}">
          <span class="no">${i + 1}</span>
          <span class="nm">${esc(it.related_name || it.title || "?")}</span>
          <span class="vl">${esc(String(it.related_value ?? "—"))}${esc(unit)}</span>
          <span class="who">${esc(it.author_name || "")}</span>
        </div>`
        })
        .join("")
      return `<div class="panel"><div class="sec-title">${esc(g.category || "排行")}</div>${lines}</div>`
    })
    .filter(Boolean)
    .join("")

  const body = `
  <div class="main">
    ${hero("巨物排行", "按物种体型排名，数据来自玩家提交")}
    ${blocks || `<div class="kcard"><div class="n">暂时没有排行数据</div></div>`}
  </div>`

  return shell({
    title: "星布谷地",
    small: "排行",
    scene: "forest",
    body,
    width: 1180,
    extraCss: CSS
  })
}

/** 社区活动 */
export function activityCard(items = []) {
  const rows = items
    .map(
      (it) => `<div class="crow-item">
      <div class="bd">
        <div class="nm">${esc(it.title || "未命名活动")}</div>
        <div class="sub">${esc(it.start_time || "")}${it.end_time ? ` ~ ${esc(it.end_time)}` : ""}${it.organizer ? ` · 主办 ${esc(it.organizer)}` : ""}</div>
        ${it.reward ? `<div class="sub">奖励：${esc(String(it.reward).replace(/\n/g, " / "))}</div>` : ""}
      </div>
    </div>`
    )
    .join("")

  const body = `
  <div class="main">
    ${hero("社区活动", `共 ${items.length} 个活动 · 来自星谷社区`)}
    ${rows || `<div class="kcard"><div class="n">暂时没有活动</div></div>`}
    <div class="footnote">活动由玩家或社群组织，与官方无关</div>
  </div>`

  return shell({
    title: "星布谷地",
    small: "活动",
    side: `共 ${items.length} 项`,
    scene: "order",
    body,
    width: 1180,
    extraCss: CSS
  })
}

/** 纯文本兜底 */
export function communityText(kind, data) {
  if (kind === "price") {
    const lines = ["【今日菜价】"]
    for (const it of data) lines.push(`${it.name}　${it.val} 碎钱`)
    return lines.join("\n")
  }
  if (kind === "shop") {
    return ["【格连商店】", ...data.map((i) => `${i.star_code || "?"}　${i.item_name || "?"}${i.item_count > 1 ? ` ×${i.item_count}` : ""}`)].join("\n")
  }
  if (kind === "rank") {
    const lines = ["【巨物排行】"]
    for (const g of data) {
      lines.push(`\n${g.category || "排行"}`)
      for (const it of (g.size?.items || []).slice(0, 5)) {
        lines.push(`  ${it.related_name}　${it.related_value}${it.unit || ""}`)
      }
    }
    return lines.join("\n")
  }
  if (kind === "activity") {
    return ["【社区活动】", ...data.map((i) => `${i.title}　${i.start_time || ""}~${i.end_time || ""}`)].join("\n")
  }
  return ""
}

export { siteUrl }

/** 各作物最高价前 N 的星空码（表格，星空码可长按复制） */
export function priceRankCard(groups = [], topN = 5) {
  const blocks = groups
    .map((g) => {
      const rows = g.rows
        .slice(0, topN)
        .map(
          (r, i) => `<div class="crow${i === 0 ? " is-first" : ""}">
        <span class="no">${i + 1}</span>
        <span class="code">${esc(r.starCode)}</span>
        <span class="pr">${suiqianIcon("28px")}<span>${r.price}</span><small>碎钱</small></span>
      </div>`
        )
        .join("")
      const tie = g.maxCount > 1 ? ` · ${g.maxCount} 人并列，取最新` : ""
      return `<div class="pcard">
      <div class="phead">
        <span>${esc(g.crop)}</span>
        <span class="pmeta">最高 ${g.maxPrice} 碎钱${esc(tie)}</span>
      </div>
      ${rows}
    </div>`
    })
    .filter(Boolean)
    .join("")

  const body = `
  <div class="main">
    ${hero("菜价榜", `各作物报价最高的星空码 · 共 ${groups.length} 种作物`)}
    ${blocks || `<div class="kcard"><div class="n">暂时没有菜价数据</div></div>`}
    <div class="footnote">数据来自星谷社区玩家提交，价格以游戏内为准</div>
  </div>`

  return shell({
    title: "星布谷地",
    small: "菜价榜",
    side: `共 ${groups.length} 种`,
    scene: "market",
    body,
    width: 1180,
    extraCss: CSS + RANK_CSS
  })
}

const RANK_CSS = `
.pcard{
  background:var(--pp-paper-pure);
  border-radius:var(--pp-r-lg);
  padding:16px 24px 10px;
  box-shadow:var(--pp-shadow-card);
  margin-bottom:14px;
}
.phead{
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:14px;
  font-size:30px;
  font-weight:700;
  color:var(--pp-ink-1);
  padding:10px 18px;
  border-radius:16px;
  background:var(--pp-group-tan);
  margin-bottom:8px;
}
.pmeta{font-size:21px;font-weight:600;color:var(--pp-ink-2);font-variant-numeric:tabular-nums}
.crow{
  display:flex;
  gap:16px;
  align-items:center;
  padding:10px 4px;
  border-bottom:2px dotted var(--pp-divider-dot);
}
.crow:last-child{border-bottom:none}
.crow .no{
  width:38px;
  height:38px;
  flex:none;
  border-radius:50%;
  background:var(--pp-paper-base);
  color:var(--pp-ink-2);
  display:grid;
  place-items:center;
  font-size:22px;
  font-weight:800;
  font-variant-numeric:tabular-nums;
}
.crow.is-first .no{background:var(--pp-gold);color:var(--pp-ink-1)}
.crow .code{
  flex:0 0 320px;
  font-size:27px;
  font-weight:800;
  color:var(--pp-gold);
  background:var(--pp-charcoal);
  border-radius:14px;
  padding:6px 16px;
  letter-spacing:2px;
  text-align:center;
  white-space:nowrap;
  font-variant-numeric:tabular-nums;
}
.crow .pr{
  flex:1;
  display:inline-flex;
  align-items:center;
  justify-content:flex-end;
  gap:6px;
  font-size:30px;
  font-weight:800;
  color:var(--pp-ink-1);
  white-space:nowrap;
  font-variant-numeric:tabular-nums;
}
.crow .pr .coin{color:var(--pp-ink-coin);font-size:22px}
.crow .pr small{font-size:20px;color:var(--pp-ink-3);font-weight:600;margin-left:2px}
`

/** 商店 markdown，给官方 QQBot 用：星空码单独一格，商品列在下面 */
export function shopMarkdown(groups = [], maxCode = 8, maxItem = 8) {
  const BT = "```"
  let md = "格连商店\n"
  md += `# 在售商品 · ${groups.reduce((n, g) => n + g.items.length, 0)} 件\n\n`
  for (const g of groups.slice(0, maxCode)) {
    const who = g.author ? `　${g.author}` : ""
    md += `**${g.code}**${who}　${g.items.length} 件\n\n`
    md += `${BT}${g.code}\n${BT}\n\n`
    const shown = g.items.slice(0, maxItem).map((i) => `${i.name}${i.count > 1 ? ` ×${i.count}` : ""}`)
    if (g.items.length > maxItem) shown.push(`…还有 ${g.items.length - maxItem} 件`)
    md += `${shown.join("\n")}\n\n`
  }
  if (groups.length > maxCode) md += `…还有 ${groups.length - maxCode} 个星空码\n\n`
  md += "数据来自星谷社区玩家提交，交易请在游戏内完成"
  return md
}

/** 商店图片卡：左侧星空码，右侧带图标的商品网格 */
export function shopGalleryCard(groups = [], { total = 0, pageTotal = 0, pageHint = "" } = {}) {
  const rows = groups
    .map((g) => {
      const items = g.items
        .map(
          (i) => `<div class="item">
        <div class="ic">${i.icon ? `<img src="${esc(i.icon)}" alt="">` : esc(i.emoji || "📦")}</div>
        <div class="nm">${esc(i.name)}${i.count > 1 ? `<span class="ct">×${i.count}</span>` : ""}</div>
      </div>`
        )
        .join("")
      return `<div class="srow">
      <div class="left">
        <div class="code">${esc(g.code)}</div>
        <div class="who">${esc(g.author || "匿名")}</div>
        <div class="cnt">${g.items.length} 件在售</div>
      </div>
      <div class="prods">${items}</div>
    </div>`
    })
    .join("")

  const body = `
  <div class="main">
    ${hero("格连商店", `${total} 件在售 · ${groups.length} 个星空码${pageTotal && pageTotal !== total ? ` · 本页 ${pageTotal} 件` : ""}`)}
    ${rows || `<div class="kcard"><div class="n">暂无商品</div></div>`}
    <div class="footnote">${esc(pageHint || "数据来自星谷社区玩家提交，交易请在游戏内完成")}</div>
  </div>`

  return shell({
    title: "星布谷地",
    small: "商店",
    side: `${total} 件在售`,
    scene: "market",
    body,
    width: 1180,
    extraCss: CSS + GALLERY_CSS
  })
}

const GALLERY_CSS = `
.srow{
  display:flex;
  gap:20px;
  align-items:flex-start;
  background:var(--pp-paper-pure);
  border-radius:var(--pp-r-lg);
  padding:18px 22px;
  margin-bottom:14px;
  box-shadow:var(--pp-shadow-card), inset 0 0 0 2px rgba(255,250,217,.85);
}
.srow .left{flex:0 0 220px;min-width:0;padding-top:2px}
.srow .code{
  font-size:25px;
  font-weight:800;
  color:var(--pp-gold);
  background:var(--pp-charcoal);
  border-radius:14px;
  padding:9px 12px;
  letter-spacing:1.8px;
  text-align:center;
  white-space:nowrap;
  font-variant-numeric:tabular-nums;
}
.srow .who{
  font-size:23px;
  font-weight:700;
  color:var(--pp-ink-1);
  margin-top:10px;
  white-space:nowrap;
  overflow:hidden;
  text-overflow:ellipsis;
}
.srow .cnt{
  display:inline-block;
  margin-top:6px;
  padding:3px 12px;
  border-radius:var(--pp-r-pill);
  background:var(--pp-paper-base);
  font-size:19px;
  font-weight:600;
  color:var(--pp-ink-2);
}
.prods{flex:1;display:grid;grid-template-columns:repeat(8,1fr);gap:10px}
.item{text-align:center}
.item .ic{
  width:100%;
  aspect-ratio:1;
  border-radius:16px;
  background:var(--pp-paper-base);
  display:grid;
  place-items:center;
  overflow:hidden;
  padding:5px;
  font-size:36px;
  box-shadow:inset 0 0 0 2px rgba(255,250,217,.9), 0 1px 4px rgba(53,46,42,.06);
}
.item .ic img{width:100%;height:100%;object-fit:contain}
.item .nm{
  font-size:18px;
  font-weight:700;
  color:var(--pp-ink-1);
  line-height:1.28;
  margin-top:5px;
  display:-webkit-box;
  -webkit-line-clamp:2;
  -webkit-box-orient:vertical;
  overflow:hidden;
}
.item .ct{display:inline-block;margin-left:3px;font-size:17px;color:var(--pp-ink-3)}
`

/** 商店纯文本，星空码独占一行 */
export function shopText(groups = []) {
  const lines = ["【格连商店】"]
  for (const g of groups) {
    lines.push("", `${g.code}${g.author ? `　${g.author}` : ""}　${g.items.length} 件`)
    for (const i of g.items) lines.push(`  ${i.name}${i.count > 1 ? ` ×${i.count}` : ""}`)
  }
  lines.push("", "数据来自星谷社区玩家提交，交易请在游戏内完成")
  return lines.join("\n")
}

/** 菜价榜纯文本，星空码独占一行 */
export function priceRankText(groups = [], topN = 5) {
  const lines = ["【菜价榜】各作物报价最高的星空码", ""]
  for (const g of groups) {
    const tie = g.maxCount > 1 ? `（${g.maxCount} 人并列，取最新）` : ""
    lines.push(`${g.crop}　最高 ${g.maxPrice} 碎钱${tie}`)
    g.rows.slice(0, topN).forEach((r, i) => {
      lines.push(`${i + 1}. ${r.starCode}`)
      lines.push(`   ${r.price} 碎钱`)
    })
    lines.push("")
  }
  lines.push("数据来自星谷社区玩家提交，价格以游戏内为准")
  return lines.join("\n")
}

/** 菜价榜 markdown，给官方 QQBot 用：价格作标题，每个星空码单独一格 */
export function priceRankMarkdown(groups = [], topN = 5) {
  const BT = "```"
  let md = "菜价榜\n"
  md += "# 各作物报价最高的星空码\n\n"
  for (const g of groups) {
    const tie = g.maxCount > 1 ? `（${g.maxCount} 人并列，取最新）` : ""
    md += `**${g.crop}**　${g.maxPrice} 碎钱${tie}\n\n`
    for (const [i, r] of g.rows.slice(0, topN).entries()) {
      md += `${BT}${g.crop}${i + 1}\n${r.starCode}\n${BT}\n\n`
    }
  }
  md += "数据来自星谷社区玩家提交，价格以游戏内为准"
  return md
}
