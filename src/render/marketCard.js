import { shell, esc, suiqianIcon } from "./theme.js"
import { pluginFooter } from "./footer.js"

/**
 * 官方市集卡片
 */

const CSS = `
.mk-hero .ava{
  width:96px;
  height:96px;
  flex:none;
  border-radius:50%;
  overflow:hidden;
  background:var(--pp-rarity-gold-bg);
  box-shadow:0 0 0 4px var(--pp-gold);
}
.mk-hero .ava img{width:100%;height:100%;object-fit:cover}
.mk-hero .txt{flex:1;min-width:0}
.mk-hero .code-pill{
  flex:none;
  display:inline-flex;
  flex-direction:column;
  align-items:flex-end;
  padding:14px 22px;
  border-radius:20px;
  background:var(--pp-charcoal);
  color:var(--pp-ink-on-dark);
}
.mk-hero .code-lbl{font-size:18px;font-weight:600;color:var(--pp-gold)}
.mk-hero .code-val{
  margin-top:4px;
  font-size:26px;
  font-weight:800;
  letter-spacing:1px;
  font-variant-numeric:tabular-nums;
}

/* 双层奶油商店卡网格 */
.shop-grid{
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:16px;
}
.shop-item{
  position:relative;
  min-width:0;
  display:flex;
  align-items:center;
  gap:14px;
  padding:14px 16px;
  border-radius:22px;
  background:var(--pp-paper-pure);
  box-shadow:var(--pp-shadow-card), inset 0 0 0 2px rgba(255,250,217,.9);
}
.shop-item.is-top{
  background:linear-gradient(135deg, #fffdf0 0%, #fff6d2 100%);
  box-shadow:0 6px 20px rgba(211,166,60,.16), 0 0 0 3px var(--pp-gold);
}
.shop-item .top-tag{
  position:absolute;
  top:-13px;
  right:18px;
  padding:4px 14px;
  border-radius:var(--pp-r-pill);
  background:var(--pp-gold);
  color:var(--pp-ink-1);
  font-size:19px;
  font-weight:800;
  box-shadow:0 2px 6px rgba(53,46,42,.1);
}
.shop-item .ic-frame{
  flex:none;
  padding:5px;
  border-radius:18px;
  background:var(--pp-paper-cream);
  box-shadow:inset 0 0 0 1px rgba(185,174,134,.22);
}
.shop-item .ic{
  width:74px;
  height:74px;
  border-radius:13px;
  background:var(--pp-paper-base);
  display:grid;
  place-items:center;
  overflow:hidden;
  padding:4px;
  font-size:34px;
}
.shop-item.is-top .ic{
  background:var(--pp-rarity-gold-bg);
}
.shop-item .ic img{width:100%;height:100%;object-fit:contain}
.shop-item .bd{flex:1;min-width:0}
.shop-item .nm{
  font-size:27px;
  font-weight:700;
  color:var(--pp-ink-1);
  line-height:1.28;
  display:-webkit-box;
  -webkit-line-clamp:2;
  -webkit-box-orient:vertical;
  overflow:hidden;
}
.shop-item .meta{
  margin-top:5px;
  display:flex;
  align-items:center;
  gap:8px;
}
.shop-item .cnt-tag{
  display:inline-block;
  font-size:20px;
  font-weight:700;
  color:var(--pp-ink-2);
  background:var(--pp-paper-base);
  border-radius:var(--pp-r-pill);
  padding:3px 12px;
  font-variant-numeric:tabular-nums;
}
.price-bar{
  flex:none;
  display:inline-flex;
  align-items:center;
  gap:8px;
  padding:9px 18px;
  border-radius:var(--pp-r-pill);
  background:var(--pp-charcoal);
  color:var(--pp-ink-on-dark);
  font-size:27px;
  font-weight:800;
  font-variant-numeric:tabular-nums;
  white-space:nowrap;
}
.price-bar small{
  font-size:18px;
  font-weight:600;
  color:rgba(250,248,234,.75);
  margin-left:1px;
}
.shop-item.is-top .price-bar{
  box-shadow:0 3px 10px rgba(53,46,42,.18);
}

.mk-section{
  margin-top:22px;
}
`

const fmtRemain = (sec) => {
  const n = Number(sec)
  if (!Number.isFinite(n) || n < 0) return ""
  const h = Math.floor(n / 3600)
  const m = Math.floor((n % 3600) / 60)
  return h > 0 ? `${h} 小时 ${m} 分后刷新` : `${m} 分钟后刷新`
}

function hero(avatar, title, sub, visitCode = "") {
  return `<div class="hero mk-hero"><div class="inner">
    ${avatar ? `<div class="ava"><img src="${esc(avatar)}" alt=""></div>` : ""}
    <div class="txt">
      <div class="t">${esc(title)}</div>
      <div class="s">${esc(sub)}</div>
    </div>
    ${visitCode ? `<div class="code-pill"><span class="code-lbl">星空访问码</span><span class="code-val">${esc(visitCode)}</span></div>` : ""}
  </div></div>`
}

const safeImg = (u) => (/^(https?:\/\/|file:\/\/)/i.test(String(u || "")) ? esc(u) : "")

function renderShopItems(list, { highlightTop = false, unit = "碎钱", fallbackIcon = "🌾" } = {}) {
  return list
    .map((item, idx) => {
      const isTop = highlightTop && idx === 0 && list.length > 1
      return `<div class="shop-item${isTop ? " is-top" : ""}">
        ${isTop ? `<span class="top-tag">✦ 今日最高</span>` : ""}
        <div class="ic-frame"><div class="ic">${safeImg(item.icon) ? `<img src="${safeImg(item.icon)}" alt="">` : fallbackIcon}</div></div>
        <div class="bd">
          <div class="nm">${esc(item.name)}</div>
          ${item.count != null && item.count > 0 ? `<div class="meta"><span class="cnt-tag">×${esc(String(item.count))}</span></div>` : ""}
        </div>
        <div class="price-bar">${suiqianIcon("28px")}<span>${esc(String(item.price))}</span></div>
      </div>`
    })
    .join("")
}

/** 官方菜价 */
export function marketPriceCard(home) {
  const { player, crops = [], countdown = {}, visitCode = "" } = home
  const sorted = crops.slice().sort((a, b) => b.price - a.price)
  const remainText = fmtRemain(countdown.crop)
  const sub = ["官方好星友市集实时菜价", player?.nickname ? `星球：${player.nickname}` : ""]
    .filter(Boolean)
    .join(" · ")

  const body = `
  <div class="main">
    ${hero(player?.avatar_url, "今日菜价", sub, visitCode)}
    ${sorted.length ? `<div class="shop-grid">${renderShopItems(sorted, { highlightTop: true, fallbackIcon: "🌾" })}</div>` : `<div class="kcard"><div class="n">今天还没上架作物</div></div>`}
    <div class="footnote">数据来自游戏内好星友市集，与游戏实时一致</div>
  </div>`

  return shell({
    title: "星布谷地",
    small: "菜价",
    side: remainText || (visitCode ? `访问码 ${visitCode}` : ""),
    scene: "market",
    body,
    width: 1180,
    extraCss: CSS
  })
}

/** 官方商店 */
export function marketShopCard(home) {
  const { player, goods = [], countdown = {}, visitCode = "" } = home
  const remainText = fmtRemain(countdown.goods)
  const sub = ["官方好星友市集实时库存", player?.nickname ? `星球：${player.nickname}` : ""]
    .filter(Boolean)
    .join(" · ")

  const body = `
  <div class="main">
    ${hero(player?.avatar_url, "格连商店", sub, visitCode)}
    ${goods.length ? `<div class="shop-grid">${renderShopItems(goods, { fallbackIcon: "📦" })}</div>` : `<div class="kcard"><div class="n">商店暂时没有商品</div></div>`}
    <div class="footnote">数据来自游戏内好星友市集，与游戏实时一致</div>
  </div>`

  return shell({
    title: "星布谷地",
    small: "商店",
    side: remainText || (visitCode ? `访问码 ${visitCode}` : ""),
    scene: "market",
    body,
    width: 1180,
    extraCss: CSS
  })
}

/** 我自己的市集：星球名片同款 522px 手账版式 */
const PROFILE_SHOP_CSS = `
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#f0edd9;color:#594b3d;font-family:"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif}
body{width:640px}
.profile-page{width:640px;background:#f0edd9;overflow:hidden;position:relative;padding-bottom:8px}
.topbar{height:103px;background:#4b433e;display:flex;align-items:center;justify-content:center;position:relative}
.topbar:after{content:"";position:absolute;left:0;right:0;bottom:-7px;height:12px;background:#4b433e;border-radius:0 0 50% 50%}
.brand{font-size:29px;font-weight:1000;letter-spacing:-2px;color:#fff9e8;text-shadow:1px 2px 0 #d5cdb5;position:relative;z-index:1}
.brand:before{content:"✦";position:absolute;font-size:17px;left:5px;top:-13px;color:#d9e18a}
.main{padding:28px 32px 0}
.profile-panel{border-radius:43px;background:linear-gradient(145deg,#c8d28b 0%,#aebc6e 100%);padding:18px 13px 13px;box-shadow:inset 0 0 0 2px rgba(255,255,255,.12);position:relative}
.profile-panel:before{content:"";position:absolute;inset:12px;border-radius:34px;background:rgba(255,249,211,.19);pointer-events:none}
.identity{height:132px;border-radius:29px;background:linear-gradient(100deg,#e7dfad 0%,#e9e1b2 70%,#d9d69c 100%);position:relative;display:flex;align-items:center;padding:14px 14px;overflow:hidden}
.identity:after{content:"";position:absolute;right:-12px;top:-13px;width:175px;height:160px;background:radial-gradient(ellipse at center,rgba(255,255,255,.23),transparent 68%);transform:rotate(-18deg)}
.avatar{width:82px;height:82px;border-radius:50%;border:5px solid #fff5d9;background:#f5d7b0;display:flex;align-items:center;justify-content:center;overflow:hidden;flex:none;z-index:1}
.avatar img{width:100%;height:100%;object-fit:cover}
.avatar-fallback{font-size:42px;line-height:1}
.identity-copy{margin-left:13px;z-index:2;min-width:0;position:relative}
.player-name{font-size:22px;font-weight:900;color:#4f4438;line-height:1.3;white-space:nowrap}
.player-name .badge{font-size:13px;display:inline-flex;align-items:center;justify-content:center;width:21px;height:21px;border-radius:50%;background:#b3b77d;color:#fff;margin-left:5px;vertical-align:2px}
.uid{display:inline-block;margin-top:6px;background:rgba(255,250,224,.58);border-radius:15px;padding:3px 10px;color:#9a927b;font-size:13px;letter-spacing:.5px}
.planet-row{height:56px;margin-top:14px;border-radius:30px;background:rgba(247,243,211,.53);display:flex;align-items:center;padding:0 18px;gap:14px;position:relative}
.planet-tag{background:#f5f0d5;border-radius:20px;padding:6px 12px;font-size:13px;font-weight:800;white-space:nowrap}
.planet-name{font-size:18px;font-weight:900}
.stats-row{height:92px;margin-top:14px;border-radius:29px;background:rgba(247,243,211,.58);display:grid;grid-template-columns:repeat(4,1fr);align-items:center;text-align:center;position:relative}
.stat{position:relative}
.stat:not(:last-child):after{content:"";position:absolute;right:0;top:24px;height:44px;border-right:2px dotted rgba(255,255,255,.55)}
.stat-label{font-size:13px;font-weight:800;color:#776c56}
.stat-value{font-size:25px;font-weight:1000;color:#594638;margin-top:2px}
.stat-value small{font-size:14px;margin-left:3px}
.section{margin-top:31px}
.section-title{height:51px;border-radius:27px;background:#fff9e8;display:flex;align-items:center;padding:0 17px;font-size:22px;font-weight:1000;color:#594838;box-shadow:0 2px 6px rgba(112,94,53,.04)}
.section-title:before{content:"✦";font-size:16px;color:#e9d18b;margin-right:10px}
.shop-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:16px}
.category-card{border-radius:25px;background:#fff9e8;padding:13px 14px;position:relative;box-shadow:0 2px 6px rgba(112,94,53,.035);min-width:0}
.category-card.is-top{box-shadow:0 0 0 2px #e9d18b,0 2px 6px rgba(112,94,53,.08)}
.category-top{display:flex;align-items:center;gap:12px}
.category-icon{width:54px;height:54px;border-radius:50%;background:#f1edda;display:flex;align-items:center;justify-content:center;font-size:29px;flex:none;overflow:hidden;padding:5px}
.category-icon img{width:100%;height:100%;object-fit:contain}
.category-copy{min-width:0;flex:1}
.category-name{font-size:18px;font-weight:1000;color:#5a4a3b;line-height:1.25;white-space:normal;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.category-price{font-size:18px;font-weight:1000;color:#c6a12f;margin-top:4px;line-height:1.2}
.category-price small{font-size:11px;margin-left:2px;color:#a2977e;font-weight:700}
.category-qty{display:inline-block;margin-top:4px;font-size:11px;font-weight:800;color:#9a927b;background:#f1edda;border-radius:10px;padding:1px 7px}
.category-top-tag{position:absolute;right:9px;top:-8px;background:#d6ad35;color:#fff9e8;font-size:10px;font-weight:900;border-radius:10px;padding:2px 7px}
.empty-note{padding:20px 8px;color:#a2977e;font-size:15px;font-weight:700}
.data-note{text-align:center;color:#9a9077;font-size:12px;font-weight:700;margin:22px 0 8px}
.pp-profile-footer{margin:6px 8px 10px;padding-top:8px;border-top:1px dotted rgba(185,174,134,.45);text-align:center;font-size:11px;font-weight:600;color:#aba087;letter-spacing:.2px}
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
