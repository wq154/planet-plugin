import { shell, esc, paragraphs } from "./theme.js"
import { buildFlowerTree } from "../codex/flowerTree.js"
import { catalogItems, crops, flowers, creatures } from "../codex/store.js"

/** 图鉴卡片。支持物品 / 生物 / 菜谱 / 友邻 / 花卉 / 作物。 */

const TYPE_META = {
  catalog: { label: "物品图鉴", icon: "📦" },
  creature: { label: "生物图鉴", icon: "🐟" },
  recipe: { label: "料理图鉴", icon: "🍲" },
  neighbor: { label: "友邻档案", icon: "🌱" },
  flower: { label: "花卉图鉴", icon: "🌸" },
  crop: { label: "作物图鉴", icon: "🌾" }
}

const QUALITY_STYLES = {
  C: { label: "白色", color: "#d8d2c0", fg: "#4f4438" },
  common: { label: "白色", color: "#d8d2c0", fg: "#4f4438" },
  normal: { label: "白色", color: "#d8d2c0", fg: "#4f4438" },
  white: { label: "白色", color: "#d8d2c0", fg: "#4f4438" },
  白色: { label: "白色", color: "#d8d2c0", fg: "#4f4438" },
  普通: { label: "白色", color: "#d8d2c0", fg: "#4f4438" },
  B: { label: "蓝色", color: "#4f86c6", fg: "#fff" },
  blue: { label: "蓝色", color: "#4f86c6", fg: "#fff" },
  蓝色: { label: "蓝色", color: "#4f86c6", fg: "#fff" },
  A: { label: "紫色", color: "#8a6fc7", fg: "#fff" },
  purple: { label: "紫色", color: "#8a6fc7", fg: "#fff" },
  紫色: { label: "紫色", color: "#8a6fc7", fg: "#fff" },
  S: { label: "金色", color: "#d9a441", fg: "#fff" },
  gold: { label: "金色", color: "#d9a441", fg: "#fff" },
  金色: { label: "金色", color: "#d9a441", fg: "#fff" },
  幻彩: { label: "幻彩", color: "#c76fb0", fg: "#fff" },
  绿色: { label: "绿色", color: "#5a9e5a", fg: "#fff" },
  灰色: { label: "灰色", color: "#9a9a9a", fg: "#fff" }
}

function qualityInfo(q) {
  return QUALITY_STYLES[String(q || "").trim()] || null
}

let itemIconIndex = null
function itemIcon(name) {
  if (!itemIconIndex) {
    itemIconIndex = new Map()
    const put = (n, icon) => {
      const k = String(n || "").trim()
      if (k && icon && !itemIconIndex.has(k)) itemIconIndex.set(k, icon)
    }
    for (const it of catalogItems()) {
      put(it.name, it.icon)
      for (const a of it.aliases || []) put(a, it.icon)
    }
    for (const c of crops()) {
      put(c.name, c.icon)
      for (const v of c.varieties || []) put(v.name, v.icon)
    }
    for (const f of flowers()) put(f.name, f.icon)
    for (const c of creatures()) put(c.name, c.icon)
  }
  return itemIconIndex.get(String(name || "").trim()) || ""
}

/** 字段值里能用图标索引的物品名都补图标 */
function renderValueWithIcons(value) {
  return String(value || "")
    .split("\n")
    .map((line) =>
      line
        .split("、")
        .map((part) => {
          const name = part.trim()
          const icon = safeImage(itemIcon(name))
          return icon
            ? `<span class="ficon"><img src="${icon}" alt=""><span>${esc(name)}</span></span>`
            : esc(part)
        })
        .join("、")
    )
    .join("<br>")
}

const QUALITY_COLOR = {
  幻彩: "#c76fb0", 金色: "#d9a441", 紫色: "#8a6fc7",
  蓝色: "#4f86c6", 绿色: "#5a9e5a", 灰色: "#9a9a9a", 白色: "#d8d2c0"
}

const DETAIL_CSS = `
.hero{border-radius:var(--r-xl);background:linear-gradient(145deg,var(--panel-1) 0%,var(--panel-2) 100%);
  padding:26px 24px 22px;box-shadow:inset 0 0 0 3px rgba(255,255,255,.12);position:relative;overflow:hidden;
  margin-bottom:24px}
.hero:before{content:"";position:absolute;inset:18px;border-radius:calc(var(--r-xl) - 20px);
  background:rgba(255,249,211,.19);pointer-events:none}
.hero:after{content:"";position:absolute;right:-24px;top:-28px;width:340px;height:300px;
  background:radial-gradient(ellipse at center,rgba(255,255,255,.26),transparent 68%);
  transform:rotate(-18deg);pointer-events:none}
.hero .inner{border-radius:var(--r-lg);background:linear-gradient(100deg,#e7dfad 0%,#e9e1b2 70%,#d9d69c 100%);
  position:relative;overflow:hidden;padding:26px 30px;display:flex;gap:30px;align-items:center}
.hero .inner:after{content:"";position:absolute;right:-14px;top:-16px;width:300px;height:270px;
  background:radial-gradient(ellipse at center,rgba(255,255,255,.23),transparent 68%);transform:rotate(-18deg)}
.hero .art{width:200px;height:200px;flex:none;border-radius:44px;background:#f5d7b0;overflow:hidden;
  display:grid;place-items:center;box-shadow:0 0 0 6px rgba(255,245,217,.9);position:relative;z-index:1}
.hero .art img{width:100%;height:100%;object-fit:contain}
.hero .art .ph{font-size:80px;line-height:1}
.hero .txt{flex:1;min-width:0;position:relative;z-index:1}
.hero h1{margin:10px 0 0;font-size:58px;font-weight:900;line-height:1.2;color:#4f4438;
  display:flex;align-items:baseline;gap:16px;flex-wrap:wrap}
.hero h1 .q{font-size:24px;font-weight:800;padding:6px 18px;border-radius:20px}
.kicker{display:inline-block;background:rgba(255,250,224,.62);border-radius:22px;padding:8px 20px;
  font-size:24px;font-weight:800;color:#6b5d4b}
.ing{display:flex;flex-wrap:wrap;gap:14px;margin-top:6px}
.ing .it{border-radius:22px;padding:14px 22px;font-size:26px;font-weight:800;color:#fff;
  box-shadow:inset 0 0 0 2px rgba(255,255,255,.25),0 2px 6px rgba(79,68,56,.12);display:inline-flex;align-items:center}
.kv .v .q{font-size:22px;font-weight:800;padding:4px 14px;border-radius:16px;line-height:1.2}
.kv .v .ficon{display:inline-flex;align-items:center;gap:8px;margin:0 2px;vertical-align:middle}
.kv .v .ficon img{width:56px;height:56px;border-radius:14px;object-fit:contain;background:#f1edda;padding:3px}
.ing .it .chip-ic{width:64px;height:64px;border-radius:16px;background:rgba(255,255,255,.35);display:inline-flex;align-items:center;justify-content:center;overflow:hidden;flex:none;padding:4px;margin-right:12px}
.ing .it .chip-ic img{width:100%;height:100%;object-fit:contain}
.cb-list{display:flex;flex-direction:column;gap:12px;margin-top:6px}
.cb-row{display:flex;flex-wrap:wrap;align-items:center;gap:12px;background:var(--cream);border-radius:var(--r-md);
  padding:14px 20px;box-shadow:0 3px 10px rgba(112,94,53,.05)}
.cb-p{font-size:26px;font-weight:800;color:#4f4438;background:#f3ecd8;border-radius:18px;padding:8px 18px}
.cb-op{font-size:26px;font-weight:900;color:#8b8069}
.cb-res{font-size:26px;font-weight:800;border-radius:18px;padding:8px 18px;
  box-shadow:inset 0 0 0 2px rgba(255,255,255,.25),0 2px 6px rgba(79,68,56,.12)}
.cb-more{margin-top:10px;font-size:22px;font-weight:700;color:#6b5d4b;padding-left:6px}

.ft-wrap{margin-top:8px;overflow:hidden}
.ft-canvas{position:relative;margin:0 auto}
.ft-lines{position:absolute;left:0;top:0;pointer-events:none;overflow:visible}
.ft-node{position:absolute;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:8px;padding:12px 18px 10px;border-radius:36px;height:204px;
  background:var(--cream);border:2px solid rgba(185,174,134,.38);box-shadow:0 2px 6px rgba(112,94,53,.06);
  box-sizing:border-box;font-size:40px;font-weight:800;color:var(--ink);white-space:nowrap}
.ft-node.is-focus{border-color:#d6ad35;background:#fff5cf;box-shadow:0 0 0 3px rgba(214,173,53,.16),0 2px 6px rgba(112,94,53,.08)}
.ft-node.is-stub{border-style:dashed;opacity:.82}
.ft-ic{width:124px;height:124px;border-radius:50%;background:#f1edda;display:flex;align-items:center;justify-content:center;overflow:hidden;flex:none;padding:6px;font-size:48px;border:4px solid rgba(255,255,255,.55);box-sizing:border-box}
.ft-ic img{width:100%;height:100%;object-fit:contain}
.ft-nm{overflow:hidden;text-overflow:ellipsis;line-height:1.1;text-align:center;max-width:100%}
.ft-legend{display:flex;flex-wrap:wrap;gap:16px;margin:2px 0 12px;font-size:26px;font-weight:700;color:#8b8069}
.ft-legend .lg{display:inline-flex;align-items:center;gap:8px}
.ft-legend .ln{display:inline-block;width:30px;height:6px;border-radius:6px}

.flower-row{display:flex;gap:12px;align-items:flex-start;justify-content:space-between;padding:2px 4px 4px}
.fc-item{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center}
.fc-ic{width:90px;height:90px;border-radius:50%;background:#f1edda;display:flex;align-items:center;justify-content:center;overflow:hidden;flex:none;padding:5px;font-size:40px;border:4px solid rgba(255,255,255,.55);box-sizing:border-box}
.fc-ic img{width:100%;height:100%;object-fit:contain}
.fc-nm{font-size:24px;font-weight:800;color:var(--ink);line-height:1.2;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* 菜谱详情：只压缩上下间距，字号保持不变 */
.codex-main .hero{padding:18px 20px 14px;margin-bottom:16px}
.codex-main .hero .inner{padding:18px 22px;gap:22px}
.codex-main .hero h1{margin-top:6px}
.codex-main .kicker{padding:6px 16px}
.codex-main .kvs{padding:4px 24px;margin-bottom:16px}
.codex-main .kv{padding:12px 0;gap:20px}
.codex-main .panel{padding:18px 20px 16px;margin-bottom:16px}
.codex-main .sec-title{height:88px;margin-bottom:14px}
.codex-main .ing{gap:10px;margin-top:4px}
.codex-main .ing .it{padding:10px 18px}
.codex-main .prose{line-height:1.75}
.codex-main .prose p{margin-bottom:12px}

`

const LIST_CSS = `
.it{display:flex;gap:20px;align-items:center;background:var(--cream);border-radius:var(--r-md);
  padding:16px 20px;box-shadow:0 3px 10px rgba(112,94,53,.05)}
.it .ic{width:88px;height:88px;flex:none;border-radius:22px;background:#f1edda;display:grid;
  place-items:center;overflow:hidden;font-size:40px}
.it .ic img{width:100%;height:100%;object-fit:contain}
.it .bd{flex:1;min-width:0}
.it .nm{font-size:30px;font-weight:900;color:#4f4438;line-height:1.3;white-space:nowrap;
  overflow:hidden;text-overflow:ellipsis}
.it .sub .q{font-size:18px;font-weight:800;padding:2px 10px;border-radius:12px;line-height:1.2}
.it .sub{font-size:22px;font-weight:700;color:#8b8069;line-height:1.45;margin-top:4px;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:10px}

.codex-main .page-title{margin-bottom:6px}
.codex-main .page-sub{margin-bottom:16px}
.codex-main .grid2{gap:12px}
.codex-main .it{padding:12px 16px;gap:16px}
.codex-main .it .ic{width:76px;height:76px;border-radius:20px}
.codex-main .it .sub{margin-top:2px}
.codex-main .footnote{margin:16px 0 6px}
`

function safeImage(url) {
  if (!url) return ""
  const s = String(url).trim()
  return /^(https?:\/\/|\/|file:\/\/)/i.test(s) ? esc(s) : ""
}

function cropPrimaryVariety(entry) {
  return entry?.varieties?.find((v) => v.variant === "普通") || entry?.varieties?.[0] || null
}

function collectDetailFields(type, entry, extra = {}) {
  const fields = []
  const seenFields = new Set()
  const push = (k, v) => {
    if (v === undefined || v === null || String(v).trim() === "" || String(v) === "null") return
    const key = String(k)
    if (seenFields.has(key)) return
    seenFields.add(key)
    fields.push([key, String(v)])
  }

  if (type === "creature") {
    push("分类", entry.subcategory); push("类型", entry.creatureType); push("品质", entry.quality)
    push("地区", entry.region); push("栖息地", entry.habitat); push("季节", entry.season)
    push("时间", entry.time); push("天气", entry.weather); push("学名", entry.scientific); push("获取", entry.acquire)
  } else if (type === "recipe") {
    push("分类", entry.category); push("厨具", entry.cooker)
    push("恢复力气", entry.stamina ?? entry.strength); push("风味", entry.cuisine)
    push("标签", (entry.tags || []).join("、")); push("增益", entry.buff)
  } else if (type === "neighbor") {
    push("出身", entry.origin); push("生日", entry.birthday); push("职业", entry.job); push("称号", entry.intro_title)
  } else if (type === "flower") {
    push("花系", entry.family || entry.category)
    push("颜色", Array.isArray(entry.colors) ? entry.colors.join("、") : entry.color)
    push("区域", entry.area); push("季节", entry.season); push("获取", entry.acquire)
  } else if (type === "crop") {
    const normalVar = cropPrimaryVariety(entry)
    const vc = entry.variantCount || entry.varieties?.length
    push("品种数", vc ? `${vc} 种` : "")
    if (entry.kind && entry.kind !== entry.name) push("分类", entry.kind)
    push("季节", entry.season)
    push("生长", entry.growTime || normalVar?.giteeDetail?.time)
    push("产量", entry.yield)
    push("获取", entry.acquire || (Array.isArray(normalVar?.giteeDetail?.seeds_way) ? normalVar.giteeDetail.seeds_way.join("、") : ""))
  } else {
    push("分类", entry.category); push("子类", entry.subcategory); push("品质", entry.quality)
  }
  for (const [k, v] of Object.entries(extra.fields || {})) push(k, v)
  for (const f of entry.details?.facts || []) push(f.label, f.value)
  return fields
}


/** 品质字段统一用底色徽章 */
function renderFieldValue(key, value) {
  if (/品质/.test(String(key || ""))) {
    const q = qualityInfo(value)
    if (q) return `<span class="q" style="background:${q.color};color:${q.fg}">${esc(q.label)}</span>`
  }
  return renderValueWithIcons(value)
}

const TREE_LINE_COLOR = {
  C: "#9a9077", common: "#9a9077", normal: "#9a9077", white: "#9a9077", 白色: "#9a9077", 普通: "#9a9077",
  B: "#4f86c6", blue: "#4f86c6", 蓝色: "#4f86c6",
  A: "#8a6fc7", purple: "#8a6fc7", 紫色: "#8a6fc7",
  S: "#d9a441", gold: "#d9a441", 金色: "#d9a441",
  幻彩: "#c76fb0"
}
const TREE_LEGEND = { C: "白色", B: "蓝色", A: "紫色", S: "金色" }
const TREE_GRADE_ORDER = {
  C: 0, common: 0, normal: 0, white: 0, 白色: 0, 普通: 0,
  B: 1, blue: 1, 蓝色: 1,
  A: 2, purple: 2, 紫色: 2,
  S: 3, gold: 3, 金色: 3,
  幻彩: 4
}
function treeGradeRank(grade) {
  const g = String(grade || "").trim()
  return Object.hasOwn(TREE_GRADE_ORDER, g) ? TREE_GRADE_ORDER[g] : 9
}

function treeTextWidth(text, fontSize = 17) {
  let w = 0
  for (const ch of String(text || "")) w += ch.charCodeAt(0) > 0xff ? fontSize : fontSize * 0.58
  return w
}

function treeLineColor(grade) {
  return TREE_LINE_COLOR[String(grade || "").trim()] || "#9a9077"
}

/** 把花系杂交图排成带图标的节点 + SVG 折线 */
export function renderFlowerTree(tree, meta = {}, { focus = "" } = {}) {
  const nodes = tree?.nodes || []
  const edges = tree?.edges || []
  if (!nodes.length) return ""
  const NODE_H = 204
  const ICON_CENTER = 74
  const COL_GAP = 50
  const ROW = 240
  const PAD_X = 18
  const PAD_Y = 18
  const sizes = new Map()
  for (const n of nodes) {
    const w = Math.max(160, treeTextWidth(n.color, 40) + 36)
    sizes.set(n.key, { w, h: NODE_H })
  }
  const colCount = Math.max(...nodes.map((n) => n.col)) + 1
  const colWidth = Array.from({ length: colCount }, (_, c) =>
    Math.max(0, ...nodes.filter((n) => n.col === c).map((n) => sizes.get(n.key).w))
  )
  const colLeft = []
  let x = PAD_X
  for (let c = 0; c < colCount; c++) {
    colLeft.push(x)
    x += colWidth[c] + COL_GAP
  }
  const width = Math.max(0, x - COL_GAP + PAD_X)
  const placed = nodes.map((n) => {
    const s = sizes.get(n.key)
    const cx = colLeft[n.col] + colWidth[n.col] / 2
    const cy = PAD_Y + ICON_CENTER + n.row * ROW
    return { node: n, w: s.w, h: s.h, cx, cy, left: cx - s.w / 2, right: cx + s.w / 2 }
  })
  const byKey = new Map(placed.map((p) => [p.node.key, p]))
  const maxBottom = Math.max(...placed.map((p) => p.cy - ICON_CENTER + NODE_H))
  const height = Math.ceil(maxBottom + PAD_Y)
  const byRecipe = new Map()
  for (const e of edges) {
    const key = e.recipe?.id ?? `${e.recipe?.parent1}|${e.recipe?.parent2}|${e.recipe?.result}`
    if (!byRecipe.has(key)) byRecipe.set(key, [])
    byRecipe.get(key).push(e)
  }
  const segments = []
  for (const group of byRecipe.values()) {
    const to = byKey.get(group[0].to.key)
    const froms = group.map((e) => byKey.get(e.from.key)).filter(Boolean)
    const rail = Math.min(to.left - 8, Math.max(...froms.map((f) => f.right + 14)))
    for (const e of group) {
      const from = byKey.get(e.from.key)
      segments.push({
        d: `M ${from.right} ${from.cy} H ${rail} V ${to.cy}`,
        color: treeLineColor(meta[e.from.color]?.grade)
      })
    }
    segments.push({
      d: `M ${rail} ${to.cy} H ${to.left}`,
      color: treeLineColor(group[0].recipe?.grade || meta[group[0].recipe?.result]?.grade)
    })
  }
  const defs = segments.map((seg) => `<path d="${seg.d}" stroke="${seg.color}" stroke-width="4" fill="none" stroke-linecap="butt" stroke-linejoin="round"/>`).join("")
  const chips = placed
    .map(({ node: n, left, cy }) => {
      const info = meta[n.color] || {}
      const icon = safeImage(info.icon)
      const qColor = TREE_LINE_COLOR[String(info.grade || "").trim()] || "#9a9077"
      const cls = ["ft-node", n.kind === "stub" ? "is-stub" : "", focus && normName(n.color) === normName(focus) ? "is-focus" : ""]
        .filter(Boolean)
        .join(" ")
      return `<div class="${cls}" style="left:${left.toFixed(1)}px;top:${(cy - ICON_CENTER).toFixed(1)}px">
        <span class="ft-ic" style="background:${qColor}">${icon ? `<img src="${icon}" alt="">` : "🌸"}</span>
        <span class="ft-nm">${esc(n.color)}</span>
      </div>`
    })
    .join("")
  return `<div class="ft-wrap">
    <div class="ft-legend">${Object.entries(TREE_LEGEND)
      .map(([g, label]) => `<span class="lg"><i class="ln" style="background:${TREE_LINE_COLOR[g]}"></i>${label}</span>`)
      .join("")}</div>
    <div class="ft-canvas" style="width:${Math.ceil(width)}px;height:${height}px">
      <svg class="ft-lines" width="${Math.ceil(width)}" height="${height}" viewBox="0 0 ${Math.ceil(width)} ${height}">${defs}</svg>
      ${chips}
    </div>
  </div>`
}

function normName(s) {
  return String(s || "").trim().toLowerCase()
}

function renderCrossbreedRows(list) {
  return list
    .map((c) => {
      const q = qualityInfo(c.grade)
      const bg = q?.color || "#9a9a9a"
      const fg = q?.fg || "#fff"
      return `<div class="cb-row">
        <span class="cb-p">${esc(c.parent1 || "—")}</span>
        <span class="cb-op">+</span>
        <span class="cb-p">${esc(c.parent2 || "—")}</span>
        <span class="cb-op">→</span>
        <span class="cb-res" style="background:${bg};color:${fg}">${esc(c.result || "—")}</span>
      </div>`
    })
    .join("")
}

/** 详情卡 */
export function codexDetail(type, entry, extra = {}) {
  const meta = TYPE_META[type] || TYPE_META.catalog
  const normalVar = type === "crop" ? cropPrimaryVariety(entry) : null
  const icon = safeImage(entry.icon || entry.image || entry.avatar || normalVar?.icon)
  const kicker = [meta.label, entry.category || entry.subcategory || entry.creatureType || entry.job || entry.family]
    .filter(Boolean).join(" · ")

  const fields = collectDetailFields(type, entry, extra)

  const kvHtml = fields
    .map(([k, v]) => `<div class="kv"><span class="k">${esc(k)}</span><span class="v">${renderFieldValue(k, v)}</span></div>`)
    .join("")

  const ingHtml = type === "recipe" && Array.isArray(entry.ingredients)
    ? `<div class="panel deco"><div class="sec-title">所需食材</div><div class="ing">${entry.ingredients
        .map((i) => {
          const q = qualityInfo(i.quality)
          const bg = q?.color || "#9a9a9a"
          const fg = q?.fg || "#fff"
          const shadow = fg === "#fff" ? "text-shadow:0 1px 1px rgba(0,0,0,.12)" : "text-shadow:none"
          const names = i.names || []
          const icon = safeImage(names.map((n) => itemIcon(n)).find(Boolean))
          return `<span class="it" style="background:${bg};color:${fg};${shadow}">${icon ? `<span class="chip-ic"><img src="${icon}" alt=""></span>` : ""}${esc(names.join(" / ") || "—")}</span>`
        }).join("")}</div></div>`
    : ""
  const cropHtml = type === "crop" && Array.isArray(entry.varieties)
    ? `<div class="panel deco"><div class="sec-title">作物品种</div><div class="ing">${entry.varieties
        .map((v) => {
          const q = qualityInfo(v.quality)
          const style = q ? `background:${q.color};color:${q.fg}` : "background:#9a9a9a;color:#fff"
          const icon = safeImage(v.icon || itemIcon(v.name))
          return `<span class="it" style="${style}">${icon ? `<span class="chip-ic"><img src="${icon}" alt=""></span>` : ""}${esc(v.name || v.variant || "—")}</span>`
        }).join("")}</div></div>`
    : ""

  const flowerTree = type === "flower" && extra.tree ? extra.tree : null
  const flowerTreeHtml = flowerTree
    ? `<div class="panel deco"><div class="sec-title">杂交图</div>${renderFlowerTree(flowerTree, extra.meta || {}, { focus: entry.name })}</div>`
    : ""
  const sortedFamilyFlowers = type === "flower" && Array.isArray(extra.familyFlowers)
    ? [...extra.familyFlowers].sort((a, b) => {
        const ra = treeGradeRank(extra.meta?.[a]?.grade)
        const rb = treeGradeRank(extra.meta?.[b]?.grade)
        return ra - rb || String(a).localeCompare(String(b), "zh-CN")
      })
    : []
  const flowerColorsHtml = type === "flower" && sortedFamilyFlowers.length
    ? `<div class="panel deco"><div class="sec-title">${esc(extra.family || "花色")} ×${sortedFamilyFlowers.length}</div><div class="flower-row">${sortedFamilyFlowers
        .map((name) => {
          const info = extra.meta?.[name] || {}
          const qColor = TREE_LINE_COLOR[String(info.grade || "").trim()] || "#9a9077"
          const icon = safeImage(info.icon)
          return `<div class="fc-item"><div class="fc-ic" style="background:${qColor}">${icon ? `<img src="${icon}" alt="">` : "🌸"}</div><div class="fc-nm">${esc(name)}</div></div>`
        }).join("")}</div></div>`
    : ""
  const cbFrom = type === "flower" && !flowerTree ? (extra.crossbreeds?.from || []) : []
  const cbInto = type === "flower" && !flowerTree ? (extra.crossbreeds?.into || []) : []
  const cbFromHtml = cbFrom.length
    ? `<div class="panel deco"><div class="sec-title">杂交培育</div><div class="cb-list">${renderCrossbreedRows(cbFrom)}</div></div>`
    : ""
  const cbIntoHtml = cbInto.length
    ? `<div class="panel deco"><div class="sec-title">可杂交出</div><div class="cb-list">${renderCrossbreedRows(cbInto.slice(0, 8))}</div>${cbInto.length > 8 ? `<div class="cb-more">等共 ${cbInto.length} 条路线</div>` : ""}</div>`
    : ""

  const desc = entry.description || normalVar?.description || ""
  const descHtml = desc
    ? `<div class="panel deco"><div class="sec-title">图鉴描述</div><div class="prose">${paragraphs(desc)}</div></div>`
    : ""
  const introHtml = entry.intro_text
    ? `<div class="panel deco"><div class="sec-title">友邻故事</div><div class="prose">${paragraphs(entry.intro_text)}</div></div>`
    : ""

  const heroRawQ = type === "recipe" ? entry.quality : (entry.quality || (type === "flower" ? entry.grade : null))
  const heroQ = qualityInfo(heroRawQ)

  const body = `
  <div class="main codex-main${type === "recipe" ? " recipe-main" : ""}">
    <div class="hero deco">
      <div class="inner deco">
        <div class="art">${icon ? `<img src="${icon}" alt="">` : `<span class="ph">${meta.icon}</span>`}</div>
        <div class="txt">
          <span class="kicker">${meta.icon} ${esc(kicker)}</span>
          <h1>${esc(entry.name)}${heroQ ? `<span class="q" style="background:${heroQ.color};color:${heroQ.fg}">${esc(heroQ.label)}</span>` : ""}</h1>
        </div>
      </div>
    </div>
    ${flowerColorsHtml}
    ${kvHtml ? `<div class="kvs">${kvHtml}</div>` : ""}
    ${ingHtml}
    ${cropHtml}
    ${flowerTreeHtml}
    ${cbFromHtml}
    ${cbIntoHtml}
    ${descHtml}
    ${introHtml}
  </div>`

  return shell({ title: "星布谷地", small: meta.label, body, width: type === "flower" ? 1600 : 1280, extraCss: DETAIL_CSS })
}

/** 列表卡 */
export function codexList({ title, subtitle = "", items = [], type = "catalog", page = 1, pageSize = 24, pageCmd = undefined }) {
  const meta = TYPE_META[type] || TYPE_META.catalog
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize))
  const curPage = Math.min(Math.max(1, Math.floor(Number(page) || 1)), totalPages)
  const start = (curPage - 1) * pageSize
  const slice = items.slice(start, start + pageSize)

  const rows = slice.map((it) => {
    const fallbackIcon = type === "crop" ? cropPrimaryVariety(it)?.icon : ""
    const icon = safeImage(it.icon || it.image || it.avatar || fallbackIcon)
    const qRaw = type === "flower" ? (it.quality || it.grade) : it.quality
    const q = qualityInfo(qRaw)
    let sub = ""
    if (type === "crop") {
      const vc = it.variantCount || it.varieties?.length
      sub = vc ? `${vc} 个品种` : ""
    } else if (type === "flower") {
      sub = [it.family, Array.isArray(it.colors) ? it.colors.join("、") : it.color].filter(Boolean).join(" · ")
    } else if (type === "neighbor") {
      sub = [it.job, it.origin].filter(Boolean).join(" · ")
    } else if (type === "recipe") {
      sub = [it.category].filter(Boolean).join(" · ")
    } else {
      sub = [it.category || it.subcategory || it.creatureType].filter(Boolean).join(" · ")
    }
    const qBadge = q ? `<span class="q" style="background:${q.color};color:${q.fg}">${esc(q.label)}</span>` : ""
    const subHtml = qBadge || sub ? `<div class="sub">${qBadge}${esc(sub)}</div>` : ""
    return `<div class="it">
      <div class="ic">${icon ? `<img src="${icon}" alt="">` : meta.icon}</div>
      <div class="bd"><div class="nm">${esc(it.name)}</div>${subHtml}</div>
    </div>`
  }).join("")

  const cmd = pageCmd === undefined ? `p${title}` : pageCmd
  let pageTip = ""
  if (totalPages > 1 && cmd) {
    pageTip = curPage < totalPages
      ? ` · 发「${cmd} ${curPage + 1}」翻页`
      : ` · 已是最后一页 · 发「${cmd} 1」回首页`
  }

  const body = `
  <div class="main codex-main">
    <h1 class="page-title">${esc(title)}</h1>
    <p class="page-sub">${esc(subtitle || `共 ${items.length} 条`)}${totalPages > 1 ? ` · 第 ${curPage}/${totalPages} 页` : ""}</p>
    <div class="grid2">${rows || `<div class="kcard"><div class="n">没有数据</div></div>`}</div>
    <div class="footnote">共 ${items.length} 条${pageTip}</div>
  </div>`

  return shell({ title: "星布谷地", small: meta.label, body, width: 1280, extraCss: LIST_CSS })
}

/** 纯文本详情（兜底） */
export function codexText(type, entry, extra = {}) {
  const meta = TYPE_META[type] || TYPE_META.catalog
  const rawQ = type === "flower" ? (entry.quality || entry.grade) : entry.quality
  const qInfo = qualityInfo(rawQ)
  const titleQ = qInfo ? (type === "recipe" ? `${qInfo.label}品质` : qInfo.label) : rawQ
  const lines = [`【${meta.label}】${entry.name}${titleQ ? ` · ${titleQ}` : ""}`]

  for (const [k, v] of collectDetailFields(type, entry, extra)) {
    lines.push(`${k}：${v.replace(/\n/g, " / ")}`)
  }
  if (type === "recipe" && Array.isArray(entry.ingredients) && entry.ingredients.length) {
    lines.push("", "所需食材：")
    for (const i of entry.ingredients) {
      const q = qualityInfo(i.quality)
      lines.push(`· ${(i.names || []).join(" / ") || "—"}${q ? `（${q.label}品质）` : "（不限品质）"}`)
    }
  }
  if (type === "crop" && Array.isArray(entry.varieties) && entry.varieties.length) {
    lines.push("", `作物品种：${entry.varieties.map((v) => v.name || v.variant || "—").join("、")}`)
  }
  if (type === "flower") {
    const cbFrom = extra.crossbreeds?.from || []
    const cbInto = extra.crossbreeds?.into || []
    if (cbFrom.length) {
      lines.push("", "杂交培育：")
      for (const c of cbFrom) lines.push(`· ${c.parent1} + ${c.parent2} → ${c.result}`)
    }
    if (cbInto.length) {
      lines.push("", "可杂交出：")
      for (const c of cbInto.slice(0, 8)) lines.push(`· ${c.parent1} + ${c.parent2} → ${c.result}`)
      if (cbInto.length > 8) lines.push(`（等共 ${cbInto.length} 条路线）`)
    }
  }
  const desc = entry.description || (type === "crop" ? cropPrimaryVariety(entry)?.description : "") || ""
  if (desc) lines.push("", desc)
  if (entry.intro_text) lines.push("", entry.intro_text)
  return lines.join("\n")
}

const CHART_CSS = `
.chart-grid{display:flex;flex-wrap:wrap;gap:18px;align-items:flex-start}
.chart-family{flex:1 1 560px;min-width:0;background:var(--cream);border-radius:var(--r-md);
  padding:18px 22px 14px;box-shadow:0 3px 10px rgba(112,94,53,.05)}
.chart-family.is-wide{flex-basis:100%}
.chart-family-title{display:flex;align-items:baseline;gap:12px;font-size:36px;font-weight:900;color:#4f4438;
  padding-bottom:8px;border-bottom:3px dotted rgba(185,174,134,.35)}
.chart-family-title .cnt{font-size:19px;font-weight:700;color:#9a9077}
.chart-flowers{font-size:24px;font-weight:700;color:#8b8069;line-height:1.5;margin:8px 0 4px}
.chart-family .cb-row{padding:8px 0;margin:0;box-shadow:none;border-bottom:2px dotted rgba(185,174,134,.22)}
.chart-family .cb-row:last-child{border-bottom:none}
.chart-family .cb-p,.chart-family .cb-res{font-size:28px;padding:5px 12px}
.chart-family .cb-op{font-size:28px}
`

/** 花卉杂交全图 */
export function flowerChartCard(groups = [], { title = "花卉杂交图", subtitle = "" } = {}) {
  const total = groups.reduce((n, g) => n + (g.recipes?.length || 0), 0)
  const blocks = groups
    .map((g) => {
      const tree = buildFlowerTree(g.recipes || [])
      const treeHtml = renderFlowerTree(tree, g.meta || {})
      const widthMatch = /class="ft-canvas" style="width:(\d+)px/.exec(treeHtml)
      const wide = widthMatch ? Number(widthMatch[1]) > 640 : false
      return `<div class="chart-family${wide ? " is-wide" : ""}">
        <div class="chart-family-title">${esc(g.family)}<span class="cnt">${g.recipes?.length || 0} 条路线</span></div>
        ${treeHtml || `<div class="cb-list">${renderCrossbreedRows(g.recipes || [])}</div>`}
      </div>`
    })
    .join("")
  const body = `
  <div class="main">
    <h1 class="page-title">${esc(title)}</h1>
    <p class="page-sub">${esc(subtitle || `共 ${groups.length} 个花系 · ${total} 条杂交路线`)}</p>
    <div class="chart-grid">${blocks || `<div class="kcard"><div class="n">暂时没有杂交配方</div></div>`}</div>
    <div class="footnote">亲本在左、子代在右；将同花系花株相邻种植并每天浇水，概率出新色花株</div>
  </div>`
  return shell({ title: "星布谷地", small: "花卉杂交", body, width: 1600, extraCss: DETAIL_CSS + CHART_CSS })
}

/** 花卉杂交全图纯文本 */
export function flowerChartText(groups = []) {
  const lines = ["【花卉杂交图】"]
  for (const g of groups) {
    lines.push("", `${g.family}（${g.recipes?.length || 0} 条路线）`)
    if (g.flowers?.length) lines.push(`花色：${g.flowers.join("、")}`)
    for (const c of g.recipes || []) lines.push(`· ${c.parent1} + ${c.parent2} → ${c.result}`)
  }
  if (!groups.length) lines.push("暂时没有杂交配方")
  return lines.join("\n")
}
