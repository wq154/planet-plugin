import { shell, esc } from "./theme.js"

/** 帮助卡：分类 + 两列紧凑排版 */
const HELP_CSS = `
.help-hero{
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:22px;
}
.help-hero .left{
  flex:1;
  min-width:0;
}
.help-hero .title-row{
  display:flex;
  align-items:center;
  gap:14px;
  flex-wrap:wrap;
}
.help-hero .ver{
  display:inline-flex;
  align-items:center;
  padding:5px 16px;
  border-radius:var(--pp-r-pill);
  background:var(--pp-gold);
  color:var(--pp-ink-1);
  font-size:22px;
  font-weight:800;
  font-variant-numeric:tabular-nums;
}
.help-hero .stats{
  display:inline-flex;
  align-items:center;
  flex-wrap:wrap;
  gap:6px;
  margin-top:14px;
  padding:9px 18px;
  border-radius:var(--pp-r-pill);
  background:var(--pp-paper-base);
  color:var(--pp-ink-2);
  font-size:20px;
  font-weight:600;
  font-variant-numeric:tabular-nums;
  line-height:1.35;
}
.help-hero .prefix-box{
  flex:none;
  padding:12px 18px;
  border-radius:var(--pp-r-md);
  background:var(--pp-charcoal);
  color:var(--pp-ink-on-dark);
  text-align:right;
}
.help-hero .prefix-lbl{
  font-size:17px;
  font-weight:600;
  color:var(--pp-gold);
  letter-spacing:.5px;
}
.help-hero .prefix-val{
  margin-top:4px;
  font-size:20px;
  font-weight:700;
  color:var(--pp-ink-on-dark);
  white-space:nowrap;
}
.help-grid{
  column-count:2;
  column-gap:18px;
}
.hsec{
  break-inside:avoid;
  display:inline-block;
  width:100%;
  margin-bottom:18px;
  background:var(--pp-paper-pure);
  border-radius:var(--pp-r-lg);
  padding:20px 24px 12px;
  box-shadow:var(--pp-shadow-card);
  overflow:hidden;
}
.hsec-title{
  display:flex;
  align-items:center;
  gap:12px;
  padding:11px 18px;
  border-radius:16px;
  background:var(--pp-group-tan);
  font-size:30px;
  font-weight:700;
  color:var(--pp-ink-1);
  margin-bottom:8px;
}
.hsec-title .ic{
  width:40px;
  height:40px;
  border-radius:50%;
  background:var(--pp-paper-pure);
  display:grid;
  place-items:center;
  font-size:23px;
  flex:none;
}
.hsec-title .cnt{
  margin-left:auto;
  font-size:22px;
  font-weight:700;
  color:var(--pp-ink-3);
  font-variant-numeric:tabular-nums;
}
.hitem{
  padding:14px 4px;
  border-bottom:2px dotted var(--pp-divider-dot);
}
.hitem:last-child{border-bottom:none}
.hcmd{
  display:inline-flex;
  align-items:center;
  gap:10px;
  max-width:100%;
  font-size:28px;
  font-weight:700;
  color:var(--pp-charcoal);
  background:var(--pp-paper-base);
  border-radius:14px;
  padding:8px 16px;
  line-height:1.35;
  white-space:normal;
  word-break:break-word;
}
.hcmd::before{
  content:"";
  width:6px;
  height:20px;
  border-radius:99px;
  background:var(--pp-gold-amber);
  flex:none;
}
.hdesc{
  font-size:24px;
  font-weight:500;
  color:var(--pp-ink-2);
  line-height:1.48;
  margin-top:7px;
  padding-left:4px;
}
.note{
  text-align:center;
  color:var(--pp-ink-3);
  font-size:22px;
  font-weight:600;
  margin:14px 0 4px;
  line-height:1.5;
}
`

export function helpCardHtml({ sections = [], version = "0.0.0", statsRow = "", title = "星布谷地" } = {}) {
  const secHtml = sections
    .map(
      (s) => `<div class="hsec">
      <div class="hsec-title">
        ${s.icon ? `<span class="ic">${esc(s.icon)}</span>` : ""}
        <span>${esc(s.title)}</span>
        <span class="cnt">${s.items.length}</span>
      </div>
      ${s.items
        .map((it) => `<div class="hitem"><div class="hcmd">${esc(it.cmd)}</div><div class="hdesc">${esc(it.desc)}</div></div>`)
        .join("")}
    </div>`
    )
    .join("")

  const body = `
  <div class="main">
    <div class="hero">
      <div class="help-hero">
        <div class="left">
          <div class="title-row">
            <div class="t">${esc(title)} · 生活指南</div>
            <span class="ver">v${esc(version)}</span>
          </div>
          <div class="stats">${esc(statsRow || "本地图鉴索引 · 米游社实时数据")}</div>
        </div>
        <div class="prefix-box">
          <div class="prefix-lbl">指令前缀</div>
          <div class="prefix-val">p / planet / #星布 / #星谷</div>
        </div>
      </div>
    </div>
    <div class="help-grid">${secHtml}</div>
    <div class="note">数据来自社区整理与米游社实时接口 · 发对应列表指令可翻页浏览全集</div>
  </div>`

  return shell({
    title: "星布谷地",
    small: "帮助",
    side: `v${version}`,
    scene: "forest",
    body,
    width: 1180,
    extraCss: HELP_CSS
  })
}
