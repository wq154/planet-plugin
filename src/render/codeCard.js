import { shell, esc } from "./theme.js"

/** 兑换码卡。实时接口为主、本地快照补集，逐条标注来源。 */
const CSS = `
.code-row{
  display:flex;
  gap:20px;
  align-items:center;
  background:var(--pp-paper-pure);
  border-radius:var(--pp-r-md);
  padding:18px 24px;
  margin-bottom:14px;
  box-shadow:var(--pp-shadow-card), inset 0 0 0 2px rgba(255,250,217,.85);
}
.code-row .cd{
  flex:0 0 340px;
  font-size:30px;
  font-weight:800;
  color:var(--pp-gold);
  background:var(--pp-charcoal);
  border-radius:18px;
  padding:12px 20px;
  letter-spacing:1.2px;
  text-align:center;
  white-space:nowrap;
  overflow:hidden;
  text-overflow:ellipsis;
  font-variant-numeric:tabular-nums;
}
.code-row .rw{
  flex:1;
  font-size:28px;
  font-weight:700;
  color:var(--pp-ink-1);
  line-height:1.45;
}
.code-row .exp{
  display:inline-block;
  margin-left:12px;
  font-size:21px;
  font-weight:700;
  color:var(--pp-ink-2);
  background:var(--pp-paper-cream);
  border:2px solid rgba(244,200,93,.48);
  border-radius:var(--pp-r-pill);
  padding:3px 14px;
  vertical-align:middle;
  font-variant-numeric:tabular-nums;
}
.code-row .src{
  flex:none;
  font-size:21px;
  font-weight:700;
  color:var(--pp-ink-2);
  background:var(--pp-paper-base);
  border-radius:var(--pp-r-pill);
  padding:7px 16px;
}
.note{
  text-align:center;
  color:var(--pp-ink-3);
  font-size:22px;
  font-weight:600;
  margin:22px 0 4px;
  line-height:1.6;
}
`

export function codeCard({ codes = [], instructions = "" } = {}) {
  const bySource = new Map()
  for (const c of codes) {
    const src = c.source || "其他"
    bySource.set(src, (bySource.get(src) || 0) + 1)
  }
  const breakdown = [...bySource.entries()].map(([k, v]) => `${k} ${v}`).join(" · ")
  const sub = breakdown ? `共 ${codes.length} 个（${breakdown}）` : `共 ${codes.length} 个`
  const instText = Array.isArray(instructions)
    ? instructions.filter(Boolean).join("\n").trim()
    : String(instructions || "").trim()
  const rows = codes
    .map(
      (c) => `<div class="code-row">
      <div class="cd">${esc(c.code)}</div>
      <div class="rw">${esc(c.reward || "—")}${c.expires ? `<span class="exp">${esc(c.expires)} 到期</span>` : ""}</div>
      <div class="src">${esc(c.source)}</div>
    </div>`
    )
    .join("")

  const body = `
  <div class="main">
    <div class="hero">
      <div class="inner">
        <div>
          <div class="t">可用兑换码</div>
          <div class="s">${esc(sub)}</div>
        </div>
      </div>
    </div>
    ${rows || `<div class="kcard"><div class="n">暂时没有可用的兑换码</div></div>`}
    ${instText ? `<div class="tip">${esc(instText).replace(/\n/g, "<br>")}</div>` : ""}
    <div class="note">兑换码随时可能失效，请以游戏内实际兑换结果为准</div>
  </div>`

  return shell({
    title: "星布谷地",
    small: "兑换码",
    side: `共 ${codes.length} 个`,
    scene: "order",
    body,
    width: 1180,
    extraCss: CSS
  })
}

export function codeText({ codes = [] } = {}) {
  return ["【兑换码】", ...codes.map((c) => `${c.code}　${c.reward || ""}　(${c.source})`)].join("\n")
}
