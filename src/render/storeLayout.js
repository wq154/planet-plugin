import { esc } from "./theme.js"

/** 商店 / 菜价通用排版：店铺头部 + 分类分组 + 四列商品卡 */
export const STORE_CSS = `
.st-block{background:var(--cream);border-radius:var(--r-lg);padding:22px 26px 18px;margin-bottom:22px;
  box-shadow:0 3px 10px rgba(112,94,53,.05)}
.st-head{display:flex;align-items:flex-start;justify-content:space-between;gap:20px;
  padding-bottom:14px;border-bottom:3px dotted rgba(185,174,134,.35);margin-bottom:16px}
.st-title{font-size:44px;font-weight:900;color:#4f4438;line-height:1.15}
.st-sub{font-size:20px;font-weight:700;color:#8b8069;margin-top:6px;line-height:1.45}
.st-code{flex:none;min-width:160px;text-align:right;background:#eef2da;border-radius:18px;padding:8px 16px}
.st-code .lbl{font-size:17px;font-weight:700;color:#8b8069}
.st-code .val{font-size:26px;font-weight:900;color:#3f5a2c;letter-spacing:1.5px;margin-top:2px;white-space:nowrap}
.st-section{margin-top:16px}
.st-section-head{display:flex;align-items:baseline;gap:10px;font-size:28px;font-weight:900;color:#4f4438;margin-bottom:10px}
.st-section-head .cnt{font-size:18px;font-weight:700;color:#9a9077}
.st-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
.st-item{background:#f7f3d4;border-radius:20px;padding:12px 10px;text-align:center;min-width:0;
  box-shadow:inset 0 0 0 2px rgba(255,255,255,.55)}
.st-ic{width:78px;height:78px;margin:0 auto 8px;border-radius:18px;background:#f1edda;display:grid;
  place-items:center;overflow:hidden;padding:5px;font-size:36px}
.st-ic img{width:100%;height:100%;object-fit:contain}
.st-nm{font-size:20px;font-weight:800;color:#4f4438;line-height:1.3;overflow:hidden;
  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;word-break:break-word}
.st-pr{font-size:20px;font-weight:900;color:#c6a12f;margin-top:5px;line-height:1.2}
.st-pr small{font-size:13px;font-weight:700;color:#8b8069;margin-left:2px}
.st-ct{font-size:15px;font-weight:700;color:#8b8069;margin-left:3px}
.pp-store-footer{text-align:center;color:#aba087;font-size:18px;font-weight:600;margin:2px 0 6px}
`

const safeImage = (url) => {
  const s = String(url || "").trim()
  return /^(https?:\/\/|\/|file:\/\/)/i.test(s) ? esc(s) : ""
}

export function storeHeader({ title = "格连商店", subtitle = "", code = "", codeLabel = "星空码" } = {}) {
  return `<div class="st-head">
    <div>
      <div class="st-title">${esc(title)}</div>
      ${subtitle ? `<div class="st-sub">${esc(subtitle)}</div>` : ""}
    </div>
    ${code ? `<div class="st-code">${codeLabel ? `<div class="lbl">${esc(codeLabel)}</div>` : ""}<div class="val">${esc(code)}</div></div>` : ""}
  </div>`
}

export function storeItemCard(item, { showPrice = true, unit = "碎钱", fallbackIcon = "📦" } = {}) {
  const icon = safeImage(item?.icon || item?.image || item?.avatar)
  const name = item?.name || item?.item_name || "?"
  const price = item?.price ?? item?.catalog_price ?? item?.val
  const count = Number(item?.count ?? item?.item_count ?? 0)
  return `<div class="st-item">
    <div class="st-ic">${icon ? `<img src="${icon}" alt="">` : esc(item?.emoji || fallbackIcon)}</div>
    <div class="st-nm">${esc(name)}${count > 1 ? `<span class="st-ct">×${esc(String(count))}</span>` : ""}</div>
    ${showPrice && price !== null && price !== undefined && price !== "" && Number.isFinite(Number(price))
      ? `<div class="st-pr">${esc(String(price))}<small>${esc(unit)}</small></div>`
      : ""}
  </div>`
}

export function storeGrid(items = [], opts = {}) {
  return `<div class="st-grid">${items.map((it) => storeItemCard(it, opts)).join("")}</div>`
}

export function storeSection({ title = "", items = [], meta = `${items.length} 件`, ...opts } = {}) {
  return `<div class="st-section">
    ${title ? `<div class="st-section-head">${esc(title)}${meta ? `<span class="cnt">${esc(meta)}</span>` : ""}</div>` : ""}
    ${storeGrid(items, opts)}
  </div>`
}
