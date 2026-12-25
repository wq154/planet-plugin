import { shell, esc, suiqianIcon } from "./theme.js"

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

/** 我自己的市集：访问码 + 菜价 / 种子 / 商品 */
export function myMarketCard(home) {
  const { player, crops = [], seeds = [], goods = [], countdown = {}, visitCode = "" } = home
  const remain = (s) => {
    const n = Number(s)
    if (!Number.isFinite(n) || n < 0) return ""
    const h = Math.floor(n / 3600)
    const m = Math.floor((n % 3600) / 60)
    return h > 0 ? `${h} 小时 ${m} 分` : `${m} 分钟`
  }

  const block = (title, list, unit, tip, opts = {}) => `
    <div class="panel mk-section">
      <div class="sec-title">${esc(title)}</div>
      ${list.length ? `<div class="shop-grid">${renderShopItems(list, { unit, ...opts })}</div>` : `<div class="n" style="color:var(--pp-ink-3);font-size:24px;padding:8px 4px">${esc(tip)}</div>`}
    </div>`

  const body = `
  <div class="main">
    ${hero(player?.avatar_url, player?.nickname || "我的市集", `UID ${player?.uid || "—"} · 官方市集实时同步`, visitCode)}
    ${block("菜价", crops.slice().sort((a, b) => b.price - a.price), "碎钱", "今天还没上架作物", { highlightTop: true, fallbackIcon: "🌾" })}
    ${block("种子", seeds, "碎钱", "种子铺今天没货", { fallbackIcon: "🌱" })}
    ${block("商品", goods, "碎钱", "商品柜今天没货", { fallbackIcon: "📦" })}
    <div class="footnote">菜价刷新倒计时 ${esc(remain(countdown.crop) || "—")}　·　商品刷新 ${esc(remain(countdown.goods) || "—")}</div>
  </div>`

  return shell({
    title: "星布谷地",
    small: "我的商店",
    side: remain(countdown.crop) ? `${remain(countdown.crop)}后刷新` : "",
    scene: "market",
    body,
    width: 1180,
    extraCss: CSS
  })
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
