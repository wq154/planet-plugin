import { esc } from "./theme.js"
import { pluginFooter } from "./footer.js"

/** 星球名片。522 宽，游戏内个人名片版式。 */

const pct = (owned, total) => {
  const n = Number(total) > 0 ? (Number(owned) / Number(total)) * 100 : 0
  return Math.max(0, Math.min(100, n))
}
const count = (v) => (Number.isFinite(Number(v)) ? Number(v).toLocaleString("zh-CN") : esc(v ?? "—"))

const safeImage = (url) => {
  if (!url) return ""
  const s = String(url).trim()
  if (/^(https?:\/\/|\/|\.\/|\.\.\/|file:\/\/)/i.test(s)) return esc(s)
  return ""
}

const DEFAULTS = {
  title: "星布谷地",
  playerName: "种星人",
  uid: "—",
  planetTag: "未知星系",
  planetName: "待命名星球",
  daysSettled: "—",
  treeLevel: "—",
  houseRating: "—",
  friendCount: "—",
  online: false,
  avatar: "",
  avatarEmoji: "🧑🏻",
  heroEmoji: "🌼",
  neighbors: [],
  neighborTitle: "入住友邻",
  collectTitle: "万象收藏",
  collectPending: false,
  collectNote: "*继续探索星海，解锁更多万象收藏吧~",
  collection: { owned: 0, total: 0, score: 0 },
  categories: []
}

const CSS = `
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#f0edd9;color:#594b3d;font-family:"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif}
body{width:522px}
.profile-page{width:522px;background:#f0edd9;overflow:hidden;position:relative;padding-bottom:8px}
.topbar{height:103px;background:#4b433e;display:flex;align-items:center;justify-content:center;position:relative}
.topbar:after{content:"";position:absolute;left:0;right:0;bottom:-7px;height:12px;background:#4b433e;border-radius:0 0 50% 50%}
.brand{font-size:29px;font-weight:1000;letter-spacing:-2px;color:#fff9e8;text-shadow:1px 2px 0 #d5cdb5;position:relative;z-index:1}
.brand:before{content:"✦";position:absolute;font-size:17px;left:5px;top:-13px;color:#d9e18a}
.main{padding:28px 28px 0}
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
.player-name .online{font-size:12px;background:#dcecc9;color:#4a6b32;border-radius:12px;padding:2px 8px;margin-left:6px;vertical-align:2px}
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
.neighbor-list{display:flex;gap:25px;padding:22px 8px 0;min-height:108px;flex-wrap:wrap}
.neighbor{width:90px;text-align:center}
.neighbor-pic{height:65px;display:flex;align-items:center;justify-content:center;font-size:49px}
.neighbor-pic img{width:65px;height:65px;object-fit:contain}
.neighbor-name{font-size:16px;font-weight:800;color:#83775f;margin-top:3px}
.neighbor-favor{font-size:12px;font-weight:700;color:#a2977e;margin-top:2px}
.neighbor-empty{padding:26px 8px;color:#a2977e;font-size:15px;font-weight:700}
.collect-section{margin-top:20px}
.collect-summary{display:grid;grid-template-columns:174px 1fr;gap:14px;margin-top:16px;align-items:center}
.donut-wrap{width:154px;height:154px;border-radius:50%;background:#fff9e8;display:flex;align-items:center;justify-content:center;position:relative;margin-left:7px}
.donut{width:126px;height:126px;border-radius:50%;background:conic-gradient(#d6ad35 var(--progress),#eee8c8 0);display:flex;align-items:center;justify-content:center;position:relative}
.donut:before{content:"";position:absolute;inset:12px;border-radius:50%;background:#fff9e8}
.donut-center{z-index:1;text-align:center}
.donut-number{font-size:24px;font-weight:1000;color:#584a3b}
.donut-label{font-size:12px;color:#8b8069;font-weight:700}
.collect-lines{display:flex;flex-direction:column;gap:9px}
.collect-line{height:43px;border-radius:24px;background:#fff9e8;display:flex;align-items:center;padding:0 15px;font-size:17px;font-weight:900;white-space:nowrap}
.collect-line strong{color:#c6a12f;margin-left:8px}
.collect-note{font-size:11px;color:#958b72;line-height:1.5;padding:1px 7px}
.collect-pending{background:#fff9e8;border-radius:24px;padding:22px 18px;font-size:15px;font-weight:700;color:#958b72;line-height:1.7;text-align:center}
.dotted-divider{border-top:2px dotted rgba(185,174,134,.23);margin:35px 8px 20px}
.category-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.category-card{border-radius:25px;background:#fff9e8;padding:13px 14px;position:relative;box-shadow:0 2px 6px rgba(112,94,53,.035)}
.category-top{display:flex;align-items:center;gap:12px}
.category-icon{width:54px;height:54px;border-radius:50%;background:#f1edda;display:flex;align-items:center;justify-content:center;font-size:29px;flex:none}
.category-name{font-size:20px;font-weight:1000;color:#5a4a3b}
.category-count{font-size:17px;font-weight:1000;margin-top:2px;color:#5a4a3b}
.category-count .owned{color:var(--accent)}
.progress-track{height:6px;background:#eee9d8;border-radius:9px;margin-top:9px;overflow:hidden}
.progress-fill{height:100%;width:var(--progress);background:var(--accent);border-radius:9px;min-width:3px}
.data-note{text-align:center;color:#9a9077;font-size:12px;font-weight:700;margin:22px 0 8px}
.pp-profile-footer{margin:6px 8px 10px;padding-top:8px;border-top:1px dotted rgba(185,174,134,.45);text-align:center;font-size:11px;font-weight:600;color:#aba087;letter-spacing:.2px}
@media (max-width:522px){body,.profile-page{width:522px}}
`

export function renderProfileCardHtml(input = {}) {
  const d = {
    ...DEFAULTS,
    ...input,
    collection: { ...DEFAULTS.collection, ...(input.collection || {}) },
    categories: Array.isArray(input.categories) ? input.categories : [],
    neighbors: Array.isArray(input.neighbors) ? input.neighbors : []
  }

  const avatarSrc = safeImage(d.avatar)
  const covered = pct(d.collection.owned, d.collection.total)

  const nbHtml = d.neighbors.length
    ? d.neighbors
        .slice(0, 6)
        .map((n) => {
          const src = safeImage(n.image)
          return `<div class="neighbor">
        <div class="neighbor-pic">${src ? `<img src="${src}" alt="">` : esc(n.emoji || "🐾")}</div>
        <div class="neighbor-name">${esc(n.name || "神秘友邻")}</div>
        ${n.favorText ? `<div class="neighbor-favor">${esc(n.favorText)}</div>` : ""}
      </div>`
        })
        .join("")
    : `<div class="neighbor-empty">还没有友邻入住，去星海漫游认识新的伙伴吧~</div>`

  const catHtml = d.categories.length
    ? `<div class="dotted-divider"></div><div class="category-grid">${d.categories
        .map((c) => {
          const progress = pct(c.owned, c.total)
          const color = /^#[0-9a-f]{6}$/i.test(c.color || "") ? c.color : "#9eaa76"
          return `<div class="category-card" style="--accent:${color};--progress:${progress}%">
          <div class="category-top">
            <div class="category-icon">${esc(c.icon || "✦")}</div>
            <div>
              <div class="category-name">${esc(c.name || "未分类")}</div>
              <div class="category-count"><span class="owned">${count(c.owned)}</span> / ${count(c.total)}</div>
            </div>
          </div>
          <div class="progress-track"><div class="progress-fill"></div></div>
        </div>`
        })
        .join("")}</div>`
    : ""

  const collectHtml = d.collectPending
    ? `<div class="collect-pending">${esc(d.collectNote)}</div>`
    : `<div class="collect-summary">
        <div class="donut-wrap"><div class="donut" style="--progress:${covered}%">
          <div class="donut-center"><div class="donut-number">${covered.toFixed(1)}%</div><div class="donut-label">收集度</div></div>
        </div></div>
        <div class="collect-lines">
          <div class="collect-line">已收集 <strong>${count(d.collection.owned)}</strong> / ${count(d.collection.total)}</div>
          <div class="collect-line">万象收藏值 <strong>${count(d.collection.score)}</strong></div>
          <div class="collect-note">${esc(d.collectNote)}</div>
        </div>
      </div>`

  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=522, initial-scale=1">
<style>${CSS}</style></head><body>
<div id="container">
<div class="profile-page">
  <header class="topbar"><div class="brand">${esc(d.title)}</div></header>
  <main class="main">
    <section class="profile-panel">
      <div class="identity deco">
        <div class="avatar">${avatarSrc ? `<img src="${avatarSrc}" alt="">` : `<div class="avatar-fallback">${esc(d.avatarEmoji)}</div>`}</div>
        <div class="identity-copy">
          <div class="player-name">${esc(d.playerName)} <span class="badge">✦</span>${d.online ? '<span class="online">在线</span>' : ""}</div>
          <div class="uid">UID ${esc(d.uid)}</div>
        </div>
      </div>
      <div class="planet-row"><span class="planet-tag">✿ ${esc(d.planetTag)}</span><span class="planet-name">${esc(d.planetName)}</span></div>
      <div class="stats-row">
        <div class="stat"><div class="stat-label">已入住</div><div class="stat-value">${esc(d.daysSettled)}<small>${d.daysSettled === "—" ? "" : "天"}</small></div></div>
        <div class="stat"><div class="stat-label">露卡树</div><div class="stat-value">${esc(d.treeLevel)}<small>${d.treeLevel === "—" ? "" : "级"}</small></div></div>
        <div class="stat"><div class="stat-label">房屋评分</div><div class="stat-value">${esc(d.houseRating)}</div></div>
        <div class="stat"><div class="stat-label">相识友邻</div><div class="stat-value">${esc(d.friendCount)}<small>${d.friendCount === "—" ? "" : "位"}</small></div></div>
      </div>
    </section>

    <section class="section">
      <div class="section-title">${esc(d.neighborTitle)}</div>
      <div class="neighbor-list">${nbHtml}</div>
    </section>

    <section class="section collect-section">
      <div class="section-title">${esc(d.collectTitle)}</div>
      ${collectHtml}
      ${catHtml}
    </section>

    <div class="data-note">图鉴数据可能存在更新延迟，请以游戏内实际显示为准哦~</div>
    <div class="pp-profile-footer">✦ ${esc(pluginFooter())} ✦</div>
  </main>
</div>
</div></body></html>`
}
