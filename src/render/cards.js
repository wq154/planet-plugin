import { shell, esc } from "./theme.js"

/** 空结果卡 */
export function emptyCard({ title = "没有找到", message = "", suggestions = [] } = {}) {
  const sug = suggestions.length
    ? `<div class="chips" style="justify-content:center;margin-top:26px">${suggestions
        .map((s) => `<span class="chip green">${esc(s)}</span>`)
        .join("")}</div>`
    : ""

  const body = `
  <div class="main">
    <div class="kcard" style="text-align:center;padding:70px 50px">
      <div style="font-size:72px;line-height:1;margin-bottom:20px">🌾</div>
      <h1 class="page-title" style="font-size:54px">${esc(title)}</h1>
      <p class="page-sub" style="margin-bottom:0">${esc(message || "换个关键词试试，或发 p帮助 查看可用指令。")}</p>
      ${sug}
    </div>
  </div>`

  return shell({ title: "星布谷地", small: "没有找到", body, width: 1180 })
}
