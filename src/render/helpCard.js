import { shell, esc } from "./theme.js"

/** 帮助卡：分类 + 两列紧凑排版 */
const HELP_CSS = `
.hero{border-radius:var(--r-xl);background:linear-gradient(145deg,var(--panel-1) 0%,var(--panel-2) 100%);
  padding:18px 20px 16px;box-shadow:inset 0 0 0 3px rgba(255,255,255,.12);position:relative;overflow:hidden;
  margin-bottom:18px}
.hero:before{content:"";position:absolute;inset:14px;border-radius:calc(var(--r-xl) - 16px);
  background:rgba(255,249,211,.19);pointer-events:none}
.hero:after{content:"";position:absolute;right:-24px;top:-28px;width:300px;height:240px;
  background:radial-gradient(ellipse at center,rgba(255,255,255,.26),transparent 68%);
  transform:rotate(-18deg);pointer-events:none}
.hero .inner{border-radius:var(--r-lg);background:linear-gradient(100deg,#e7dfad 0%,#e9e1b2 70%,#d9d69c 100%);
  position:relative;overflow:hidden;padding:16px 22px}
.hero .inner:after{content:"";position:absolute;right:-14px;top:-16px;width:260px;height:220px;
  background:radial-gradient(ellipse at center,rgba(255,255,255,.23),transparent 68%);transform:rotate(-18deg)}
.hero .t{font-size:46px;font-weight:900;color:#4f4438;position:relative;z-index:1;line-height:1.2}
.hero .v{display:inline-block;font-size:21px;font-weight:800;background:rgba(255,250,224,.62);
  border-radius:18px;padding:4px 12px;margin-left:10px;vertical-align:middle}
.hero .s{font-size:22px;font-weight:700;color:#6b5d4b;margin-top:8px;position:relative;z-index:1;line-height:1.55}
.help-grid{column-count:2;column-gap:18px}
.hsec{break-inside:avoid;display:inline-block;width:100%;margin-bottom:20px;background:var(--cream);border-radius:var(--r-md);padding:20px 24px 10px;
  box-shadow:0 3px 10px rgba(112,94,53,.06);overflow:hidden}
.hsec-title{display:flex;align-items:center;gap:12px;font-size:32px;font-weight:900;color:#594838;
  padding:2px 0 10px;border-bottom:3px dotted rgba(185,174,134,.32);margin-bottom:2px}
.hsec-title .ic{font-size:30px;line-height:1}
.hitem{padding:14px 0;border-bottom:2px dotted rgba(185,174,134,.22)}
.hitem:last-child{border-bottom:none}
.hcmd{display:inline-block;max-width:100%;font-size:26px;font-weight:900;color:#3f5a2c;background:#eef2da;
  border-radius:16px;padding:8px 15px;line-height:1.35;white-space:normal;word-break:break-word}
.hdesc{font-size:22px;font-weight:700;color:#7a6a4a;line-height:1.5;margin-top:6px}
.note{text-align:center;color:#9a9077;font-size:21px;font-weight:700;margin:20px 0 6px;line-height:1.5}
`

export function helpCardHtml({ sections = [], version = "0.0.0", statsRow = "", title = "星布谷地" } = {}) {
  const secHtml = sections
    .map(
      (s) => `<div class="hsec">
      <div class="hsec-title">${s.icon ? `<span class="ic">${esc(s.icon)}</span>` : ""}${esc(s.title)}</div>
      ${s.items
        .map((it) => `<div class="hitem"><div class="hcmd">${esc(it.cmd)}</div><div class="hdesc">${esc(it.desc)}</div></div>`)
        .join("")}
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
    <div class="help-grid">${secHtml}</div>
    <div class="note">前缀：p / planet / #星布 / #星布谷地 / #星谷　·　数据来自社区整理与米游社接口</div>
  </div>`

  return shell({ title: "星布谷地", small: "帮助", body, width: 1180, extraCss: HELP_CSS })
}
