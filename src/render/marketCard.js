import { shell, esc } from "./theme.js"
import { pluginFooter } from "./footer.js"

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
export function marketPriceCard(home) {
  const { player, crops = [], countdown = {}, visitCode = "" } = home
  const rows = crops
    .slice()
    .sort((a, b) => b.price - a.price)
    .map(
      (c) => `<div class="trow">
      <div class="ic">${safeImg(c.icon) ? `<img src="${safeImg(c.icon)}" alt="">` : "🌾"}</div>
      <div class="nm">${esc(c.name)}</div>
      <div class="vl">${c.price}<small>碎钱</small></div>
    </div>`
    )
    .join("")

  const sub = [
    "官方市集实时数据",
    fmtRemain(countdown.crop),
    visitCode ? `访问码 ${visitCode}` : ""
  ]
    .filter(Boolean)
    .join(" · ")

  const body = `
  <div class="main">
    ${hero(player?.avatar_url, "今日菜价", sub)}
    <div class="tbl">${rows || `<div class="trow"><div class="nm">今天还没上架作物</div></div>`}</div>
    <div class="footnote">数据来自游戏内好星友市集，与游戏实时一致</div>
  </div>`

  return shell({ title: "星布谷地", small: "菜价", body, width: 1180, extraCss: CSS })
}

/** 官方商店（表格） */
export function marketShopCard(home) {
  const { player, goods = [], countdown = {}, visitCode = "" } = home
  const rows = goods
    .map(
      (g) => `<div class="trow">
      <div class="ic">${safeImg(g.icon) ? `<img src="${safeImg(g.icon)}" alt="">` : "📦"}</div>
      <div class="nm">${esc(g.name)}</div>
      ${g.count != null ? `<div class="tag">×${esc(String(g.count))}</div>` : ""}
      <div class="vl">${g.price}<small>碎钱</small></div>
    </div>`
    )
    .join("")

  const sub = [
    "官方市集实时数据",
    fmtRemain(countdown.goods),
    visitCode ? `访问码 ${visitCode}` : ""
  ]
    .filter(Boolean)
    .join(" · ")

  const body = `
  <div class="main">
    ${hero(player?.avatar_url, "格连商店", sub)}
    <div class="tbl">${rows || `<div class="trow"><div class="nm">商店暂时没有商品</div></div>`}</div>
    <div class="footnote">数据来自游戏内好星友市集，与游戏实时一致</div>
  </div>`

  return shell({ title: "星布谷地", small: "商店", body, width: 1180, extraCss: CSS })
}

/** 我自己的市集：星球名片同款 522px 手账版式 */
const PROFILE_SHOP_CSS = `
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#f0edd9;color:#594b3d;font-family:"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif}
body{width:640px}
.profile-page{width:640px;background:#f0edd9;overflow:hidden;position:relative;padding-bottom:8px}
.topbar{height:88px;background:#4b433e;display:flex;align-items:center;justify-content:center;position:relative}
.topbar:after{content:"";position:absolute;left:0;right:0;bottom:-7px;height:12px;background:#4b433e;border-radius:0 0 50% 50%}
.brand{font-size:27px;font-weight:1000;letter-spacing:-2px;color:#fff9e8;text-shadow:1px 2px 0 #d5cdb5;position:relative;z-index:1}
.brand:before{content:"✦";position:absolute;font-size:17px;left:5px;top:-13px;color:#d9e18a}
.main{padding:20px 32px 0}
.profile-panel{border-radius:38px;background:linear-gradient(145deg,#c8d28b 0%,#aebc6e 100%);padding:14px 11px 11px;box-shadow:inset 0 0 0 2px rgba(255,255,255,.12);position:relative}
.profile-panel:before{content:"";position:absolute;inset:12px;border-radius:34px;background:rgba(255,249,211,.19);pointer-events:none}
.identity{height:112px;border-radius:26px;background:linear-gradient(100deg,#e7dfad 0%,#e9e1b2 70%,#d9d69c 100%);position:relative;display:flex;align-items:center;padding:11px 12px;overflow:hidden}
.identity:after{content:"";position:absolute;right:-12px;top:-13px;width:175px;height:160px;background:radial-gradient(ellipse at center,rgba(255,255,255,.23),transparent 68%);transform:rotate(-18deg)}
.avatar{width:68px;height:68px;border-radius:50%;border:4px solid #fff5d9;background:#f5d7b0;display:flex;align-items:center;justify-content:center;overflow:hidden;flex:none;z-index:1}
.avatar img{width:100%;height:100%;object-fit:cover}
.avatar-fallback{font-size:34px;line-height:1}
.identity-copy{margin-left:11px;z-index:2;min-width:0;position:relative}
.player-name{font-size:20px;font-weight:900;color:#4f4438;line-height:1.3;white-space:nowrap}
.player-name .badge{font-size:13px;display:inline-flex;align-items:center;justify-content:center;width:21px;height:21px;border-radius:50%;background:#b3b77d;color:#fff;margin-left:5px;vertical-align:2px}
.uid{display:inline-block;margin-top:4px;background:rgba(255,250,224,.58);border-radius:15px;padding:3px 10px;color:#9a927b;font-size:12px;letter-spacing:.5px}
.planet-row{height:46px;margin-top:10px;border-radius:26px;background:rgba(247,243,211,.53);display:flex;align-items:center;padding:0 14px;gap:10px;position:relative}
.planet-tag{background:#f5f0d5;border-radius:18px;padding:4px 10px;font-size:12px;font-weight:800;white-space:nowrap}
.planet-name{font-size:17px;font-weight:900}
.stats-row{height:76px;margin-top:10px;border-radius:25px;background:rgba(247,243,211,.58);display:grid;grid-template-columns:repeat(4,1fr);align-items:center;text-align:center;position:relative}
.stat{position:relative}
.stat:not(:last-child):after{content:"";position:absolute;right:0;top:24px;height:44px;border-right:2px dotted rgba(255,255,255,.55)}
.stat-label{font-size:12px;font-weight:800;color:#776c56}
.stat-value{font-size:22px;font-weight:1000;color:#594638;margin-top:1px}
.stat-value small{font-size:12px;margin-left:3px}
.section{margin-top:20px}
.section-title{height:44px;border-radius:23px;background:#fff9e8;display:flex;align-items:center;padding:0 15px;font-size:20px;font-weight:1000;color:#594838;box-shadow:0 2px 6px rgba(112,94,53,.04)}
.section-title:before{content:"✦";font-size:14px;color:#e9d18b;margin-right:8px}
.shop-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:10px}
.category-card{border-radius:20px;background:#fff9e8;padding:9px 11px;position:relative;box-shadow:0 2px 6px rgba(112,94,53,.035);min-width:0}
.category-card.is-top{box-shadow:0 0 0 2px #e9d18b,0 2px 6px rgba(112,94,53,.08)}
.category-top{display:flex;align-items:center;gap:10px}
.category-icon{width:44px;height:44px;border-radius:50%;background:#f1edda;display:flex;align-items:center;justify-content:center;font-size:24px;flex:none;overflow:hidden;padding:4px}
.category-icon img{width:100%;height:100%;object-fit:contain}
.category-copy{min-width:0;flex:1}
.category-name{font-size:16px;font-weight:1000;color:#5a4a3b;line-height:1.25;white-space:normal;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.category-price{font-size:16px;font-weight:1000;color:#c6a12f;margin-top:2px;line-height:1.2}
.category-price small{font-size:10px;margin-left:2px;color:#a2977e;font-weight:700}
.category-qty{display:inline-block;margin-top:2px;font-size:10px;font-weight:800;color:#9a927b;background:#f1edda;border-radius:10px;padding:1px 7px}
.category-top-tag{position:absolute;right:8px;top:-7px;background:#d6ad35;color:#fff9e8;font-size:9px;font-weight:900;border-radius:9px;padding:1px 6px}
.empty-note{padding:14px 8px;color:#a2977e;font-size:14px;font-weight:700}
.data-note{text-align:center;color:#9a9077;font-size:11px;font-weight:700;margin:16px 0 6px}
.pp-profile-footer{margin:4px 8px 8px;padding-top:6px;border-top:1px dotted rgba(185,174,134,.45);text-align:center;font-size:11px;font-weight:600;color:#aba087;letter-spacing:.2px}
@media (max-width:640px){body,.profile-page{width:640px}}
`

function profileShopRefresh(sec) {
  const n = Number(sec)
  if (!Number.isFinite(n) || n < 0) return { value: "—", unit: "" }
  const h = Math.floor(n / 3600)
  const m = Math.floor((n % 3600) / 60)
  return h > 0 ? { value: String(h), unit: "小时" } : { value: String(m), unit: "分" }
}

export function myMarketCard(home) {
  const { player, crops = [], seeds = [], goods = [], countdown = {}, visitCode = "" } = home || {}
  const avatarSrc = safeImg(player?.avatar_url)
  const playerName = player?.nickname || "我的市集"
  const uid = player?.uid || "—"
  const refresh = profileShopRefresh(countdown.crop ?? countdown.goods)

  const itemCard = (item, idx, list, { highlightTop = false, fallbackIcon = "📦" } = {}) => {
    const isTop = highlightTop && idx === 0 && list.length > 1
    const price = item.price != null ? item.price : "—"
    const icon = safeImg(item.icon)
    const count = Number(item.count)
    return `<div class="category-card${isTop ? " is-top" : ""}">
      ${isTop ? `<span class="category-top-tag">今日最高</span>` : ""}
      <div class="category-top">
        <div class="category-icon">${icon ? `<img src="${icon}" alt="">` : fallbackIcon}</div>
        <div class="category-copy">
          <div class="category-name">${esc(item.name || "—")}</div>
          <div class="category-price">${esc(String(price))}<small>碎钱</small></div>
          ${count > 1 ? `<div class="category-qty">×${esc(String(count))}</div>` : ""}
        </div>
      </div>
    </div>`
  }

  const section = (title, list, tip, opts = {}) => `<section class="section">
    <div class="section-title">${esc(title)}</div>
    ${list.length
      ? `<div class="shop-grid">${list.map((item, idx) => itemCard(item, idx, list, opts)).join("")}</div>`
      : `<div class="empty-note">${esc(tip)}</div>`}
  </section>`

  const stat = (label, value, unit = "") => `<div class="stat"><div class="stat-label">${esc(label)}</div><div class="stat-value">${esc(String(value))}${unit ? `<small>${esc(unit)}</small>` : ""}</div></div>`

  const body = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=640, initial-scale=1">
<style>${PROFILE_SHOP_CSS}</style></head><body>
<div class="profile-page">
  <header class="topbar"><div class="brand">星布谷地</div></header>
  <main class="main">
    <section class="profile-panel">
      <div class="identity">
        <div class="avatar">${avatarSrc ? `<img src="${avatarSrc}" alt="">` : `<div class="avatar-fallback">🧑🏻</div>`}</div>
        <div class="identity-copy">
          <div class="player-name">${esc(playerName)} <span class="badge">✦</span></div>
          <div class="uid">UID ${esc(String(uid))}</div>
        </div>
      </div>
      <div class="planet-row"><span class="planet-tag">✿ 我的商店</span><span class="planet-name">访问码 ${esc(String(visitCode || "—"))}</span></div>
      <div class="stats-row">
        ${stat("菜价", crops.length, "条")}
        ${stat("种子", seeds.length, "种")}
        ${stat("商品", goods.length, "件")}
        ${stat("刷新", refresh.value, refresh.unit)}
      </div>
    </section>
    ${section("今日菜价", crops.slice().sort((a, b) => Number(b.price || 0) - Number(a.price || 0)), "今天还没上架作物", { highlightTop: true, fallbackIcon: "🌾" })}
    ${section("种子铺", seeds, "种子铺今天没货", { fallbackIcon: "🌱" })}
    ${section("商品柜", goods, "商品柜今天没货", { fallbackIcon: "📦" })}
    <div class="data-note">市集数据来自游戏内实时同步，请以游戏内为准哦~</div>
    <div class="pp-profile-footer">✦ ${esc(pluginFooter())} ✦</div>
  </main>
</div></body></html>`
  return body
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
