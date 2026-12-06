import { shell, esc } from "./theme.js"

/** 帮助卡 */
const HELP_CSS = `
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
.hero .v{display:inline-block;font-size:22px;font-weight:800;background:rgba(255,250,224,.62);
  border-radius:20px;padding:6px 16px;margin-left:14px;vertical-align:middle}
.hero .s{font-size:24px;font-weight:700;color:#6b5d4b;margin-top:12px;position:relative;z-index:1;line-height:1.65}
.cmd-row{display:flex;gap:20px;align-items:baseline;padding:14px 0;border-bottom:2px dotted rgba(185,174,134,.32)}
.cmd-row:last-child{border-bottom:none}
.cmd{flex:0 0 330px;font-size:26px;font-weight:900;color:#3f5a2c;background:#eef2da;border-radius:20px;
  padding:10px 18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.desc{flex:1;font-size:25px;font-weight:700;color:#7a6a4a;line-height:1.6}
.note{text-align:center;color:#9a9077;font-size:20px;font-weight:700;margin:26px 0 8px}
`

export function helpCardHtml({ sections = [], version = "0.0.0", statsRow = "", title = "星布谷地" } = {}) {
  const secHtml = sections
    .map(
      (s) => `<div class="panel deco">
      <div class="sec-title">${esc(s.title)}</div>
      ${s.items.map((it) => `<div class="cmd-row"><div class="cmd">${esc(it.cmd)}</div><div class="desc">${esc(it.desc)}</div></div>`).join("")}
    </div>`
    )
    .join("")

  const body = `
  <div class="main">
    <div class="hero deco">
      <div class="inner deco">
        <div class="t">${esc(title)}<span class="v">v${esc(version)}</span></div>
        <div class="s">${esc(statsRow || "本地图鉴索引 · 米游社实时数据")}</div>
      </div>
    </div>
    ${secHtml}
    <div class="note">前缀：p / planet / #星布 / #星布谷地 / #星谷　·　数据来自社区整理与米游社接口</div>
  </div>`

  return shell({ title: "星布谷地", small: "帮助", body, width: 1180, extraCss: HELP_CSS })
}
