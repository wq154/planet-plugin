import { shell, esc } from "./theme.js"
import { STORE_CSS, storeHeader, storeSection, storeGrid } from "./storeLayout.js"
import { catalogItems } from "../codex/store.js"

/**
 * 官方市集卡片
 * 表格样式，与兑换码卡一致：左侧名称，右侧数值。
 */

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
  position:relative;overflow:hidden;padding:24px 28px;display:flex;gap:24px;align-items:center}
.hero .inner:after{content:"";position:absolute;right:-14px;top:-16px;width:280px;height:250px;
  background:radial-gradient(ellipse at center,rgba(255,255,255,.23),transparent 68%);transform:rotate(-18deg)}
.hero .ava{width:110px;height:110px;flex:none;border-radius:50%;overflow:hidden;background:#f5d7b0;
  box-shadow:0 0 0 5px rgba(255,245,217,.9);position:relative;z-index:1}
.hero .ava img{width:100%;height:100%;object-fit:cover}
.hero .txt{flex:1;min-width:0;position:relative;z-index:1}
.hero .t{font-size:46px;font-weight:900;color:#4f4438;line-height:1.25}
.hero .s{font-size:24px;font-weight:700;color:#6b5d4b;margin-top:8px;line-height:1.6}

.tbl{background:var(--cream);border-radius:var(--r-lg);padding:10px 30px;
  box-shadow:0 3px 10px rgba(112,94,53,.05)}
.trow{display:flex;gap:24px;align-items:center;padding:20px 0;
  border-bottom:2px dotted rgba(185,174,134,.32)}
.trow:last-child{border-bottom:none}
.trow .ic{width:64px;height:64px;flex:none;border-radius:16px;background:#f1edda;display:grid;
  place-items:center;overflow:hidden;font-size:30px}
.trow .ic img{width:100%;height:100%;object-fit:contain}
.trow .nm{flex:1;font-size:32px;font-weight:900;color:#4f4438;white-space:nowrap;
  overflow:hidden;text-overflow:ellipsis}
.trow .vl{flex:none;font-size:36px;font-weight:900;color:#c6a12f;text-align:right;white-space:nowrap}
.trow .vl small{font-size:22px;color:#8b8069;font-weight:700;margin-left:4px}
.trow .tag{flex:none;font-size:22px;font-weight:800;color:#8b8069;background:var(--cream-2);
  border-radius:16px;padding:6px 14px}
`

const fmtRemain = (sec) => {
  const n = Number(sec)
  if (!Number.isFinite(n) || n < 0) return ""
  const h = Math.floor(n / 3600)
  const m = Math.floor((n % 3600) / 60)
  return h > 0 ? `${h} 小时 ${m} 分后刷新` : `${m} 分钟后刷新`
}

function hero(avatar, title, sub) {
  return `<div class="hero deco"><div class="inner deco">
    ${avatar ? `<div class="ava"><img src="${esc(avatar)}" alt=""></div>` : ""}
    <div class="txt">
      <div class="t">${esc(title)}</div>
      <div class="s">${esc(sub)}</div>
    </div>
  </div></div>`
}

const safeImg = (u) => (/^(https?:\/\/|file:\/\/)/i.test(String(u || "")) ? esc(u) : "")

/** 官方菜价（表格） */
function catalogCategories() {
  const map = new Map()
  for (const c of catalogItems()) {
    if (c?.name) map.set(c.name, c.category || "商品")
  }
  return map
}

function groupByCategory(items, catMap) {
  const groups = new Map()
  for (const it of items || []) {
    const cat = String(it.category || catMap.get(it.name) || "商品").trim() || "商品"
    if (!groups.has(cat)) groups.set(cat, [])
    groups.get(cat).push(it)
  }
  return groups
}

export function marketPriceCard(home) {
  const { player, crops = [], visitCode = "" } = home
  const sorted = crops.slice().sort((a, b) => Number(b.price || 0) - Number(a.price || 0))
  const sub = ["官方好星友市集实时菜价", player?.nickname ? `星球：${player.nickname}` : "", visitCode ? `访问码 ${visitCode}` : ""]
    .filter(Boolean)
    .join(" · ")
  const body = `
  <div class="main">
    <div class="st-block">
      ${storeHeader({ title: "菜市收购价", subtitle: sub, code: "碎钱", codeLabel: "" })}
      ${sorted.length ? storeGrid(sorted, { unit: "碎钱", fallbackIcon: "🌾" }) : `<div class="kcard"><div class="n">今天还没上架作物</div></div>`}
    </div>
    <div class="footnote">数据来自游戏内好星友市集，与游戏实时一致</div>
  </div>`
  return shell({ title: "星布谷地", small: "菜价", body, width: 1180, extraCss: STORE_CSS })
}

export function marketShopCard(home) {
  const { player, goods = [], visitCode = "" } = home
  const catMap = catalogCategories()
  const groups = groupByCategory(goods, catMap)
  const sections = [...groups.entries()]
    .map(([title, items]) => storeSection({ title, items, meta: `${items.length} 件`, fallbackIcon: "📦" }))
    .join("")
  const sub = ["官方好星友市集实时库存", player?.nickname ? `星球：${player.nickname}` : ""].filter(Boolean).join(" · ")
  const body = `
  <div class="main">
    <div class="st-block">
      ${storeHeader({ title: "格连商店", subtitle: sub, code: visitCode })}
      ${sections || `<div class="kcard"><div class="n">商店暂时没有商品</div></div>`}
    </div>
    <div class="footnote">数据来自游戏内好星友市集，与游戏实时一致</div>
  </div>`
  return shell({ title: "星布谷地", small: "商店", body, width: 1180, extraCss: STORE_CSS })
}

export function myMarketCard(home) {
  const { player, crops = [], seeds = [], goods = [], countdown = {}, visitCode = "" } = home || {}
  const playerName = player?.nickname || "我的市集"
  const uid = player?.uid || "—"
  const remain = (s) => {
    const n = Number(s)
    if (!Number.isFinite(n) || n < 0) return "—"
    const h = Math.floor(n / 3600)
    const m = Math.floor((n % 3600) / 60)
    return h > 0 ? `${h} 小时 ${m} 分` : `${m} 分钟`
  }
  const catMap = catalogCategories()
  const goodsGroups = groupByCategory(goods, catMap)
  const goodsSections = [...goodsGroups.entries()]
    .map(([title, items]) => storeSection({ title, items, meta: `${items.length} 件`, fallbackIcon: "📦" }))
    .join("")
  const sub = [`星球：${playerName}`, `UID ${uid}`, `上架 ${goods.length} 件`, `商品刷新 ${remain(countdown.goods)}`].join(" · ")
  const body = `
  <div class="main">
    <div class="st-block">
      ${storeHeader({ title: "格连商店", subtitle: sub, code: visitCode })}
      ${goods.length
        ? `<div class="st-section-head">上架货物<span class="cnt">${goods.length} 件</span></div>${goodsSections || storeSection({ title: "上架货物", items: goods, meta: `${goods.length} 件`, fallbackIcon: "📦" })}`
        : `<div class="kcard"><div class="n">商品柜今天没货</div></div>`}
      ${crops.length
        ? storeSection({ title: "菜市收购价", items: crops.slice().sort((a, b) => Number(b.price || 0) - Number(a.price || 0)), meta: "碎钱", fallbackIcon: "🌾" })
        : `<div class="st-section"><div class="st-section-head">菜市收购价<span class="cnt">碎钱</span></div><div class="kcard"><div class="n">今天还没上架作物</div></div></div>`}
      ${seeds.length
        ? storeSection({ title: "种子铺", items: seeds, meta: `${seeds.length} 种`, fallbackIcon: "🌱" })
        : ""}
    </div>
    <div class="footnote">菜价刷新 ${remain(countdown.crop)} · 种子 ${remain(countdown.seed)} · 商品 ${remain(countdown.goods)}</div>
  </div>`
  return shell({ title: "星布谷地", small: "我的商店", body, width: 1180, extraCss: STORE_CSS })
}

/** 我的市集纯文本 */
export function myMarketText(home) {
  const { player, crops = [], seeds = [], goods = [], countdown = {}, visitCode = "" } = home
  const lines = [`【我的市集】${player?.nickname || ""}　UID ${player?.uid || "—"}`, `访问码：${visitCode || "—"}`, ""]
  const put = (title, list, tip) => {
    lines.push(`${title}（${list.length}）`)
    if (!list.length) lines.push(`  ${tip}`)
    for (const i of list) lines.push(`  ${i.name}　${i.price} 碎钱${i.count > 1 ? ` ×${i.count}` : ""}`)
    lines.push("")
  }
  put("菜价", crops, "今天还没上架作物")
  put("种子", seeds, "种子铺今天没货")
  put("商品", goods, "商品柜今天没货")
  const m = (s) => {
    const n = Number(s)
    if (!Number.isFinite(n) || n < 0) return "—"
    return n > 3600 ? `${Math.floor(n / 3600)} 小时 ${Math.floor((n % 3600) / 60)} 分` : `${Math.floor(n / 60)} 分钟`
  }
  lines.push(`菜价刷新 ${m(countdown.crop)}　商品刷新 ${m(countdown.goods)}`)
  return lines.join("\n")
}

/** 纯文本兜底 */
export function marketText(home, kind = "price") {
  const list = kind === "shop" ? home.goods || [] : home.crops || []
  const head = kind === "shop" ? "【格连商店】" : "【今日菜价】"
  const lines = [head, home.visitCode ? `访问码：${home.visitCode}` : ""]
  for (const it of list) lines.push(`${it.name}　${it.price} 碎钱${it.count != null ? `　×${it.count}` : ""}`)
  if (list.length === 0) lines.push(kind === "shop" ? "商店暂时没有商品" : "今天还没上架作物")
  return lines.filter(Boolean).join("\n")
}
