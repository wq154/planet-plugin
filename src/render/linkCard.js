import { shell, esc } from "./theme.js"

/**
 * 通用图文列表卡。
 * item: { title, subtitle, meta, badge, cover, icon, url }
 * 用于官方档案馆、公告/热帖、组队、邀请码、谷地工坊、小栖地等只读信息。
 */
const CSS = `
.hero{border-radius:var(--r-xl);background:linear-gradient(145deg,var(--panel-1) 0%,var(--panel-2) 100%);
  padding:22px 22px 18px;box-shadow:inset 0 0 0 3px rgba(255,255,255,.12);position:relative;overflow:hidden;
  margin-bottom:20px}
.hero:before{content:"";position:absolute;inset:16px;border-radius:calc(var(--r-xl) - 18px);
  background:rgba(255,249,211,.19);pointer-events:none}
.hero:after{content:"";position:absolute;right:-24px;top:-28px;width:300px;height:250px;
  background:radial-gradient(ellipse at center,rgba(255,255,255,.26),transparent 68%);
  transform:rotate(-18deg);pointer-events:none}
.hero .inner{border-radius:var(--r-lg);background:linear-gradient(100deg,#e7dfad 0%,#e9e1b2 70%,#d9d69c 100%);
  position:relative;overflow:hidden;padding:18px 24px}
.hero .inner:after{content:"";position:absolute;right:-14px;top:-16px;width:260px;height:220px;
  background:radial-gradient(ellipse at center,rgba(255,255,255,.23),transparent 68%);transform:rotate(-18deg)}
.hero .t{font-size:40px;font-weight:900;color:#4f4438;position:relative;z-index:1;line-height:1.25}
.hero .s{font-size:22px;font-weight:700;color:#6b5d4b;margin-top:7px;position:relative;z-index:1;line-height:1.55}
.lrow{display:flex;gap:18px;align-items:flex-start;background:var(--cream);border-radius:var(--r-md);
  padding:18px 20px;margin-bottom:14px;box-shadow:0 3px 10px rgba(112,94,53,.05)}
.lcover{width:142px;height:108px;flex:none;border-radius:20px;background:#f1edda;display:grid;
  place-items:center;overflow:hidden;font-size:46px;box-shadow:inset 0 0 0 2px rgba(185,174,134,.25)}
.lcover img{width:100%;height:100%;object-fit:cover}
.lcover.icon img{object-fit:contain}
.lbd{flex:1;min-width:0}
.lhead{display:flex;gap:12px;align-items:center;min-width:0}
.lbadge{flex:none;font-size:18px;font-weight:900;color:#6b5d4b;background:#f1edda;border-radius:14px;
  padding:4px 12px;white-space:nowrap}
.ltitle{flex:1;min-width:0;font-size:30px;font-weight:900;color:#4f4438;line-height:1.35;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lsub{font-size:22px;font-weight:700;color:#7a6a4a;line-height:1.55;margin-top:6px;
  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;
  word-break:break-word}
.lmeta{font-size:18px;font-weight:700;color:#9a9077;margin-top:5px;line-height:1.45}
.lurl{font-size:16px;font-weight:700;color:#8b8069;margin-top:4px;line-height:1.4;
  word-break:break-all;background:#f7f3d4;border-radius:12px;padding:4px 10px;display:inline-block;max-width:100%}
.empty{background:var(--cream);border-radius:var(--r-md);padding:26px;font-size:28px;color:#8b8069;
  text-align:center;line-height:1.6}
`

const safeImg = (u) => (/^(https?:\/\/|file:\/\/)/i.test(String(u || "")) ? esc(u) : "")

export function linkListCard({
  title = "信息",
  subtitle = "",
  items = [],
  footnote = "",
  tag = "列表",
  width = 1180
} = {}) {
  const rows = (items || [])
    .map((it) => {
      const cover = safeImg(it.cover || it.icon)
      const badge = it.badge ? `<span class="lbadge">${esc(it.badge)}</span>` : ""
      return `<div class="lrow">
        ${cover ? `<div class="lcover${it.cover ? "" : " icon"}"><img src="${cover}" alt=""></div>` : `<div class="lcover">✦</div>`}
        <div class="lbd">
          <div class="lhead">${badge}<div class="ltitle">${esc(it.title || "未命名")}</div></div>
          ${it.subtitle ? `<div class="lsub">${esc(it.subtitle)}</div>` : ""}
          ${it.meta ? `<div class="lmeta">${esc(it.meta)}</div>` : ""}
          ${it.url ? `<div class="lurl">${esc(it.url)}</div>` : ""}
        </div>
      </div>`
    })
    .join("")

  const body = `
  <div class="main">
    <div class="hero">
      <div class="inner">
        <div class="t">${esc(title)}</div>
        <div class="s">${esc(subtitle)}</div>
      </div>
    </div>
    ${rows || `<div class="empty">暂时没有数据</div>`}
    ${footnote ? `<div class="footnote">${esc(footnote)}</div>` : ""}
  </div>`

  return shell({ title: "星布谷地", small: tag, body, width, extraCss: CSS })
}

export function linkListText({ title = "信息", items = [], footnote = "" } = {}) {
  const lines = [`【${title}】`]
  for (const it of items || []) {
    const badge = it.badge ? `[${it.badge}] ` : ""
    lines.push(`${badge}${it.title || "未命名"}`)
    if (it.subtitle) lines.push(`  ${String(it.subtitle).replace(/\n/g, " / ")}`)
    if (it.meta) lines.push(`  ${it.meta}`)
    if (it.url) lines.push(`  ${it.url}`)
  }
  if (!items?.length) lines.push("暂时没有数据")
  if (footnote) lines.push("", footnote)
  return lines.join("\n")
}
