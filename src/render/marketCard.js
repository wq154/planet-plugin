import { shell, esc } from "./theme.js"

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
      <div class="vl">${c.price}<small>星币</small></div>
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
      <div class="vl">${g.price}<small>星币</small></div>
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

  const block = (title, list, unit, tip) => {
    const rows = list
      .map(
        (i) => `<div class="trow">
      <div class="ic">${safeImg(i.icon) ? `<img src="${safeImg(i.icon)}" alt="">` : "🌾"}</div>
      <div class="nm">${esc(i.name)}${i.count > 1 ? `<span class="tag">×${i.count}</span>` : ""}</div>
      <div class="vl">${i.price}<small>${unit}</small></div>
    </div>`
      )
      .join("")
    return `<div class="sec-title" style="margin-top:22px">${esc(title)}</div>
    <div class="tbl">${rows || `<div class="trow"><div class="nm">${esc(tip)}</div></div>`}</div>`
  }

  const body = `
  <div class="main">
    ${hero(player?.avatar_url, player?.nickname || "我的市集", `访问码 ${visitCode || "—"}　UID ${player?.uid || "—"}`)}
    ${block("菜价", crops, "星币", "今天还没上架作物")}
    ${block("种子", seeds, "星币", "种子铺今天没货")}
    ${block("商品", goods, "星币", "商品柜今天没货")}
    <div class="footnote">菜价刷新倒计时 ${esc(remain(countdown.crop) || "—")}　商品 ${esc(remain(countdown.goods) || "—")}</div>
  </div>`

  return shell({ title: "星布谷地", small: "我的商店", body, width: 1180, extraCss: CSS })
}

/** 我的市集纯文本 */
export function myMarketText(home) {
  const { player, crops = [], seeds = [], goods = [], countdown = {}, visitCode = "" } = home
  const lines = [`【我的市集】${player?.nickname || ""}　UID ${player?.uid || "—"}`, `访问码：${visitCode || "—"}`, ""]
  const put = (title, list, tip) => {
    lines.push(`${title}（${list.length}）`)
    if (!list.length) lines.push(`  ${tip}`)
    for (const i of list) lines.push(`  ${i.name}　${i.price} 星币${i.count > 1 ? ` ×${i.count}` : ""}`)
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
  for (const it of list) lines.push(`${it.name}　${it.price} 星币${it.count != null ? `　×${it.count}` : ""}`)
  if (list.length === 0) lines.push(kind === "shop" ? "商店暂时没有商品" : "今天还没上架作物")
  return lines.filter(Boolean).join("\n")
}
