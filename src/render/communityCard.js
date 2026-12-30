import { shell, esc } from "./theme.js"
import { STORE_CSS, storeHeader, storeSection, storeGrid } from "./storeLayout.js"
import { crops } from "../codex/store.js"
import { siteUrl } from "../site/api.js"

/** 星谷社区卡片：菜价 / 商店 / 排行 / 活动 */

const CSS = `
.hero{border-radius:var(--r-xl);background:linear-gradient(145deg,var(--panel-1) 0%,var(--panel-2) 100%);
  padding:26px 24px 22px;box-shadow:inset 0 0 0 3px rgba(255,255,255,.12);position:relative;overflow:hidden;
  margin-bottom:24px}
.hero:before{content:"";position:absolute;inset:18px;border-radius:calc(var(--r-xl) - 20px);
  background:rgba(255,249,211,.19);pointer-events:none}
.hero:after{content:"";position:absolute;right:-24px;top:-28px;width:320px;height:280px;
  background:radial-gradient(ellipse at center,rgba(255,255,255,.26),transparent 68%);
  transform:rotate(-18deg);pointer-events:none}
.hero .inner{border-radius:var(--r-lg);background:linear-gradient(100deg,#e7dfad 0%,#e9e1b2 70%,#d9d69c 100%);
  position:relative;overflow:hidden;padding:24px 28px}
.hero .inner:after{content:"";position:absolute;right:-14px;top:-16px;width:280px;height:250px;
  background:radial-gradient(ellipse at center,rgba(255,255,255,.23),transparent 68%);transform:rotate(-18deg)}
.hero .t{font-size:46px;font-weight:900;color:#4f4438;position:relative;z-index:1;line-height:1.25}
.hero .s{font-size:24px;font-weight:700;color:#6b5d4b;margin-top:10px;position:relative;z-index:1;line-height:1.6}

.grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
.pcell{background:var(--cream);border-radius:var(--r-md);padding:20px 22px;box-shadow:0 3px 10px rgba(112,94,53,.05)}
.pcell .nm{font-size:32px;font-weight:900;color:#4f4438;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pcell .vl{font-size:44px;font-weight:900;color:#c6a12f;line-height:1.15;margin-top:6px}
.pcell .vl small{font-size:22px;color:#8b8069;font-weight:700;margin-left:4px}
.pcell .sub{font-size:20px;font-weight:700;color:#9a9077;margin-top:6px}

.row{display:flex;gap:20px;align-items:center;background:var(--cream);border-radius:var(--r-md);
  padding:18px 22px;margin-bottom:14px;box-shadow:0 3px 10px rgba(112,94,53,.05)}
.row .code{flex:0 0 220px;font-size:28px;font-weight:900;color:#3f5a2c;background:#eef2da;
  border-radius:18px;padding:10px 16px;letter-spacing:1px;text-align:center;white-space:nowrap;overflow:hidden}
.row .bd{flex:1;min-width:0}
.row .nm{font-size:30px;font-weight:900;color:#4f4438;line-height:1.35}
.row .sub{font-size:22px;font-weight:700;color:#8b8069;margin-top:4px;line-height:1.5}
.row .side{flex:none;font-size:24px;font-weight:900;color:#c6a12f;text-align:right;white-space:nowrap}

.rankline{display:flex;gap:18px;align-items:baseline;padding:16px 0;
  border-bottom:2px dotted rgba(185,174,134,.32);font-size:26px}
.rankline:last-child{border-bottom:none}
.rankline .no{flex:0 0 56px;font-size:28px;font-weight:900;color:#c6a12f}
.rankline .nm{flex:1;font-weight:800;color:#4f4438}
.rankline .vl{flex:none;font-weight:900;color:#3f5a2c}
.rankline .who{flex:0 0 160px;text-align:right;font-size:21px;color:#9a9077;font-weight:700}
`

function hero(title, sub) {
  return `<div class="hero deco"><div class="inner deco">
    <div class="t">${esc(title)}</div>
    <div class="s">${esc(sub)}</div>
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

  const iconMap = (() => {
    const m = new Map()
    for (const c of crops()) {
      const icon = c.varieties?.find((v) => v.variant === "普通")?.icon || c.varieties?.[0]?.icon || c.icon || ""
      if (c.name) m.set(c.name, icon)
      if (c.kind) m.set(c.kind, icon)
      for (const v of c.varieties || []) if (v.name) m.set(v.name, v.icon || "")
    }
    return m
  })()

  const rows = [...map.values()]
    .sort((a, b) => b.val - a.val)
    .map((r) => ({ name: r.name, price: r.val, icon: iconMap.get(r.name) || "" }))

  const body = `
  <div class="main">
    <div class="st-block">
      ${storeHeader({ title: "菜市收购价", subtitle: `共 ${rows.length} 种作物 · 数据来自玩家提交，仅供参考`, code: "碎钱", codeLabel: "" })}
      ${rows.length ? storeGrid(rows, { unit: "碎钱" }) : `<div class="kcard"><div class="n">暂时没有菜价数据</div></div>`}
    </div>
    <div class="footnote">菜价由玩家手动提交，实际价格以游戏内为准</div>
  </div>`

  return shell({ title: "星布谷地", small: "菜价", body, width: 1180, extraCss: CSS + STORE_CSS })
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
      return `<div class="row">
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

  return shell({ title: "星布谷地", small: "商店", body, width: 1180, extraCss: CSS })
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
          return `<div class="rankline">
          <span class="no">${i + 1}</span>
          <span class="nm">${esc(it.related_name || it.title || "?")}</span>
          <span class="vl">${esc(String(it.related_value ?? "—"))}${esc(unit)}</span>
          <span class="who">${esc(it.author_name || "")}</span>
        </div>`
        })
        .join("")
      return `<div class="panel deco"><div class="sec-title">${esc(g.category || "排行")}</div>${lines}</div>`
    })
    .filter(Boolean)
    .join("")

  const body = `
  <div class="main">
    ${hero("巨物排行", "按物种体型排名，数据来自玩家提交")}
    ${blocks || `<div class="kcard"><div class="n">暂时没有排行数据</div></div>`}
  </div>`

  return shell({ title: "星布谷地", small: "排行", body, width: 1180, extraCss: CSS })
}

/** 社区活动 */
export function activityCard(items = []) {
  const rows = items
    .map(
      (it) => `<div class="row">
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

  return shell({ title: "星布谷地", small: "活动", body, width: 1180, extraCss: CSS })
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
          (r, i) => `<div class="crow">
        <span class="no">${i + 1}</span>
        <span class="code">${esc(r.starCode)}</span>
        <span class="pr">${r.price}<small>碎钱</small></span>
      </div>`
        )
        .join("")
      const tie = g.maxCount > 1 ? `　${g.maxCount} 人并列，取最新` : ""
      return `<div class="pcard">
      <div class="phead">${esc(g.crop)}<span class="pmeta">最高 ${g.maxPrice} 碎钱${esc(tie)}</span></div>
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

  return shell({ title: "星布谷地", small: "菜价榜", body, width: 1180, extraCss: CSS + RANK_CSS })
}

const RANK_CSS = `
.pcard{background:var(--cream);border-radius:var(--r-md);padding:12px 22px 4px;
  box-shadow:0 3px 10px rgba(112,94,53,.05);margin-bottom:10px}
.phead{display:flex;align-items:baseline;gap:14px;font-size:28px;font-weight:900;color:#4f4438;
  padding-bottom:6px;border-bottom:3px dotted rgba(185,174,134,.35)}
.pmeta{font-size:18px;font-weight:700;color:#9a9077}
.crow{display:flex;gap:16px;align-items:center;padding:4px 0;
  border-bottom:2px dotted rgba(185,174,134,.2)}
.crow:last-child{border-bottom:none}
.crow .no{flex:0 0 38px;font-size:21px;font-weight:900;color:#c6a12f}
.crow .code{flex:0 0 296px;font-size:27px;font-weight:900;color:#3f5a2c;background:#eef2da;
  border-radius:14px;padding:4px 16px;letter-spacing:2px;text-align:center;white-space:nowrap}
.crow .pr{flex:1;font-size:28px;font-weight:900;color:#4f4438;text-align:right;white-space:nowrap}
.crow .pr small{font-size:17px;color:#8b8069;font-weight:700;margin-left:4px}
.topbar{height:112px}
.brand{font-size:36px}
.hero{margin-bottom:14px;padding:16px 20px 12px}
.hero .inner{padding:14px 22px}
.hero .t{font-size:34px}
.hero .s{font-size:20px;margin-top:4px}
.main{padding:28px 34px 0}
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

/** 商店图片卡：顶部星空码表格，下面是带图标的商品 */
export function shopGalleryCard(groups = [], { total = 0, pageTotal = 0, pageHint = "" } = {}) {
  const blocks = groups
    .map((g) => {
      const byCat = new Map()
      for (const it of g.items || []) {
        const cat = String(it.category || it.catalog_category || "商品").trim() || "商品"
        if (!byCat.has(cat)) byCat.set(cat, [])
        byCat.get(cat).push(it)
      }
      const sections = [...byCat.entries()]
        .map(([title, items]) => storeSection({ title, items, meta: `${items.length} 件`, showPrice: true }))
        .join("")
      return `<div class="st-block">
        ${storeHeader({
          title: "格连商店",
          subtitle: `${g.author || "匿名"} · ${(g.items || []).length} 件在售`,
          code: g.code || ""
        })}
        ${sections || `<div class="kcard"><div class="n">暂无商品</div></div>`}
      </div>`
    })
    .join("")

  const body = `
  <div class="main">
    ${blocks || `<div class="kcard"><div class="n">暂无商品</div></div>`}
    <div class="footnote">${esc(pageHint || "数据来自星谷社区玩家提交，交易请在游戏内完成")}</div>
  </div>`

  return shell({ title: "星布谷地", small: "商店", body, width: 1180, extraCss: CSS + GALLERY_CSS + STORE_CSS })
}

const GALLERY_CSS = `
.srow{display:flex;gap:20px;align-items:flex-start;background:var(--cream);border-radius:var(--r-md);
  padding:16px 20px;margin-bottom:14px;box-shadow:0 3px 10px rgba(112,94,53,.05)}
.srow .left{flex:0 0 210px;min-width:0;padding-top:4px}
.srow .code{font-size:25px;font-weight:900;color:#3f5a2c;background:#eef2da;border-radius:14px;
  padding:7px 12px;letter-spacing:2px;text-align:center;white-space:nowrap}
.srow .who{font-size:22px;font-weight:800;color:#6b5d4b;margin-top:9px;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.srow .cnt{font-size:20px;font-weight:700;color:#9a9077;margin-top:3px}
.prods{flex:1;display:grid;grid-template-columns:repeat(10,1fr);gap:8px}
.item{text-align:center}
.item .ic{width:100%;aspect-ratio:1;border-radius:16px;background:#f1edda;display:grid;
  place-items:center;overflow:hidden;font-size:34px;box-shadow:inset 0 0 0 2px rgba(185,174,134,.25)}
.item .ic img{width:100%;height:100%;object-fit:contain}
.item .nm{font-size:15px;font-weight:800;color:#4f4438;line-height:1.24;margin-top:4px;
  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.item .ct{display:inline-block;margin-left:3px;font-size:17px;color:#9a9077}
.more{margin-top:8px;font-size:18px;font-weight:700;color:#b9ae86}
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
