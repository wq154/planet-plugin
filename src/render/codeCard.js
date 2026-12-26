import { shell, esc } from "./theme.js"

/** 兑换码卡。实时接口为主、本地快照补集，逐条标注来源。 */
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
  position:relative;overflow:hidden;padding:24px 28px}
.hero .inner:after{content:"";position:absolute;right:-14px;top:-16px;width:280px;height:250px;
  background:radial-gradient(ellipse at center,rgba(255,255,255,.23),transparent 68%);transform:rotate(-18deg)}
.hero .t{font-size:46px;font-weight:900;color:#4f4438;position:relative;z-index:1;line-height:1.25}
.hero .s{font-size:24px;font-weight:700;color:#6b5d4b;margin-top:10px;position:relative;z-index:1;line-height:1.6}
.code-row{display:flex;gap:20px;align-items:center;background:var(--cream);border-radius:var(--r-md);
  padding:18px 24px;margin-bottom:14px;box-shadow:0 3px 10px rgba(112,94,53,.05)}
.code-row .cd{flex:0 0 340px;font-size:32px;font-weight:900;color:#3f5a2c;background:#eef2da;border-radius:20px;
  padding:12px 20px;letter-spacing:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.code-row .rw{flex:1;font-size:26px;font-weight:800;color:#5a4a3b;line-height:1.45}
.code-row .exp{display:inline-block;margin-left:12px;font-size:20px;font-weight:700;color:#a2937a;background:#f3ecd8;border-radius:14px;padding:3px 12px;vertical-align:middle}
.code-row .src{flex:none;font-size:20px;font-weight:800;color:#8b8069;background:var(--cream-2);
  border-radius:16px;padding:6px 14px}
.note{text-align:center;color:#9a9077;font-size:20px;font-weight:700;margin:26px 0 8px;line-height:1.7}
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
        <div class="t">兑换码</div>
        <div class="s">${esc(sub)}</div>
      </div>
    </div>
    ${rows || `<div class="kcard"><div class="n">暂时没有可用的兑换码</div></div>`}
    ${instText ? `<div class="tip">${esc(instText).replace(/\n/g, "<br>")}</div>` : ""}
    <div class="note">兑换码随时可能失效，请以游戏内实际兑换结果为准</div>
  </div>`

  return shell({ title: "星布谷地", small: "兑换码", body, width: 1180, extraCss: CSS })
}

export function codeText({ codes = [] } = {}) {
  return [
    "【兑换码】",
    ...codes.map(
      (c) =>
        `${c.code}　${c.reward || ""}　(${c.source})${c.expires ? `　${c.expires} 到期` : ""}`
    )
  ].join("\n")
}
