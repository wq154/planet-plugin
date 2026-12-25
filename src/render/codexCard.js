import { shell, esc, paragraphs } from "./theme.js"

/** 图鉴卡片。支持物品 / 生物 / 菜谱 / 友邻 / 花卉 / 作物。 */

const TYPE_META = {
  catalog: { label: "物品图鉴", icon: "📦", scene: "codex" },
  creature: { label: "生物图鉴", icon: "🐟", scene: "codex" },
  recipe: { label: "料理图鉴", icon: "🍲", scene: "codex" },
  neighbor: { label: "友邻档案", icon: "🌱", scene: "forest" },
  flower: { label: "花卉图鉴", icon: "🌸", scene: "forest" },
  crop: { label: "作物图鉴", icon: "🌾", scene: "forest" }
}

/** 实测低饱和莫兰迪品质色体系（参考实机 #08/#18/#23/#34/#42） */
const QUALITY_STYLES = {
  C: { label: "白色", color: "#d1cfc2", slot: "#e5e2d3", fg: "#5a4732" },
  common: { label: "白色", color: "#d1cfc2", slot: "#e5e2d3", fg: "#5a4732" },
  normal: { label: "白色", color: "#d1cfc2", slot: "#e5e2d3", fg: "#5a4732" },
  white: { label: "白色", color: "#d1cfc2", slot: "#e5e2d3", fg: "#5a4732" },
  白色: { label: "白色", color: "#d1cfc2", slot: "#e5e2d3", fg: "#5a4732" },
  普通: { label: "白色", color: "#d1cfc2", slot: "#e5e2d3", fg: "#5a4732" },
  B: { label: "蓝色", color: "#83b4ba", slot: "#c9dee0", fg: "#faf8ea" },
  blue: { label: "蓝色", color: "#83b4ba", slot: "#c9dee0", fg: "#faf8ea" },
  蓝色: { label: "蓝色", color: "#83b4ba", slot: "#c9dee0", fg: "#faf8ea" },
  A: { label: "紫色", color: "#9f84a6", slot: "#d5c6da", fg: "#faf8ea" },
  purple: { label: "紫色", color: "#9f84a6", slot: "#d5c6da", fg: "#faf8ea" },
  紫色: { label: "紫色", color: "#9f84a6", slot: "#d5c6da", fg: "#faf8ea" },
  S: { label: "金色", color: "#d3a63c", slot: "#f4e5b5", fg: "#faf8ea" },
  gold: { label: "金色", color: "#d3a63c", slot: "#f4e5b5", fg: "#faf8ea" },
  金色: { label: "金色", color: "#d3a63c", slot: "#f4e5b5", fg: "#faf8ea" },
  幻彩: { label: "幻彩", color: "#b986a8", slot: "#e8d2e1", fg: "#faf8ea" },
  绿色: { label: "绿色", color: "#5cad91", slot: "#cde0d5", fg: "#faf8ea" },
  灰色: { label: "灰色", color: "#908d80", slot: "#d8d5c9", fg: "#faf8ea" }
}

function qualityInfo(q) {
  return QUALITY_STYLES[String(q || "").trim()] || null
}

const DETAIL_CSS = `
.codex-hero .art-frame{
  flex:none;
  padding:10px;
  border-radius:36px;
  background:var(--pp-paper-cream);
  box-shadow:0 6px 18px rgba(53,46,42,.09), inset 0 0 0 2px rgba(244,200,93,.42);
}
.codex-hero .art{
  width:208px;
  height:208px;
  border-radius:26px;
  background:var(--slot-bg, #e5e2d3);
  background-image:radial-gradient(circle at 50% 45%, rgba(255,255,255,.56) 0%, transparent 68%);
  overflow:hidden;
  display:grid;
  place-items:center;
  padding:8px;
}
.codex-hero .art img{width:100%;height:100%;object-fit:contain}
.codex-hero .art .ph{font-size:88px;line-height:1}
.codex-hero .txt{flex:1;min-width:0}
.codex-hero .meta-row{
  display:flex;
  align-items:center;
  gap:12px;
  flex-wrap:wrap;
}
.kicker{
  display:inline-flex;
  align-items:center;
  gap:8px;
  background:var(--pp-paper-base);
  border-radius:var(--pp-r-pill);
  padding:8px 18px;
  font-size:24px;
  font-weight:700;
  color:var(--pp-ink-2);
}
.codex-hero .qbadge{
  display:inline-flex;
  align-items:center;
  gap:8px;
  padding:8px 18px;
  border-radius:var(--pp-r-pill);
  font-size:23px;
  font-weight:700;
}
.codex-hero .qbadge .dot{
  width:11px;
  height:11px;
  border-radius:50%;
  background:currentColor;
  opacity:.85;
}
.codex-hero h1{
  margin:16px 0 0;
  font-size:48px;
  font-weight:800;
  line-height:1.2;
  color:var(--pp-ink-1);
  display:flex;
  align-items:center;
  gap:14px;
  flex-wrap:wrap;
}
.ing{display:flex;flex-wrap:wrap;gap:14px;margin-top:4px}
.ing .it{
  border-radius:var(--pp-r-pill);
  padding:12px 26px;
  font-size:28px;
  font-weight:700;
  color:var(--pp-ink-on-dark);
  box-shadow:inset 0 0 0 2px rgba(255,255,255,.26), 0 2px 6px rgba(53,46,42,.08);
  display:inline-flex;
  align-items:center;
  gap:10px;
}
.ing .it .qpip{
  width:10px;
  height:10px;
  border-radius:50%;
  background:currentColor;
  opacity:.78;
}
.cb-list{display:flex;flex-direction:column;gap:12px;margin-top:4px}
.cb-row{
  display:flex;
  flex-wrap:wrap;
  align-items:center;
  gap:12px;
  background:var(--pp-paper-base);
  border-radius:18px;
  padding:14px 20px;
}
.cb-p{
  font-size:26px;
  font-weight:700;
  color:var(--pp-ink-1);
  background:var(--pp-paper-pure);
  border-radius:var(--pp-r-pill);
  padding:7px 18px;
}
.cb-op{font-size:26px;font-weight:800;color:var(--pp-ink-3)}
.cb-res{
  font-size:26px;
  font-weight:700;
  border-radius:var(--pp-r-pill);
  padding:7px 18px;
  box-shadow:inset 0 0 0 2px rgba(255,255,255,.25);
}
.cb-more{margin-top:12px;font-size:22px;font-weight:600;color:var(--pp-ink-3);padding-left:6px}
`

const LIST_CSS = `
.it{
  display:flex;
  gap:18px;
  align-items:center;
  background:var(--pp-paper-pure);
  border-radius:24px;
  padding:14px 18px;
  box-shadow:var(--pp-shadow-card), inset 0 0 0 2px rgba(255,250,217,.85);
}
.it .ic-frame{
  flex:none;
  padding:6px;
  border-radius:20px;
  background:var(--pp-paper-cream);
  box-shadow:inset 0 0 0 1px rgba(185,174,134,.22);
}
.it .ic{
  width:88px;
  height:88px;
  border-radius:15px;
  background:var(--slot-bg, var(--pp-paper-base));
  background-image:radial-gradient(circle at 50% 45%, rgba(255,255,255,.48) 0%, transparent 68%);
  display:grid;
  place-items:center;
  overflow:hidden;
  padding:4px;
  font-size:40px;
}
.it .ic img{width:100%;height:100%;object-fit:contain}
.it .bd{flex:1;min-width:0}
.it .nm{
  font-size:31px;
  font-weight:700;
  color:var(--pp-ink-1);
  line-height:1.3;
  white-space:nowrap;
  overflow:hidden;
  text-overflow:ellipsis;
}
.it .sub{
  font-size:24px;
  font-weight:600;
  color:var(--pp-ink-3);
  line-height:1.4;
  margin-top:6px;
  white-space:nowrap;
  overflow:hidden;
  text-overflow:ellipsis;
  display:flex;
  align-items:center;
  gap:9px;
}
.it .qdot{
  width:16px;
  height:16px;
  flex:none;
  border-radius:50%;
  display:inline-block;
  box-shadow:inset 0 0 0 2px rgba(255,255,255,.45);
}
.list-pager{
  display:inline-flex;
  align-items:center;
  gap:12px;
  padding:10px 22px;
  border-radius:var(--pp-r-pill);
  background:var(--pp-paper-base);
  color:var(--pp-ink-2);
  font-size:23px;
  font-weight:700;
}
.list-pager .cmd{
  padding:4px 16px;
  border-radius:var(--pp-r-pill);
  background:var(--pp-charcoal);
  color:var(--pp-gold);
  font-size:22px;
  font-weight:700;
}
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

function renderCrossbreedRows(list) {
  return list
    .map((c) => {
      const q = qualityInfo(c.grade)
      const bg = q?.color || "#908d80"
      const fg = q?.fg || "#faf8ea"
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
    .map(([k, v]) => `<div class="kv"><span class="k">${esc(k)}</span><span class="v">${esc(v).replace(/\n/g, "<br>")}</span></div>`)
    .join("")

  const ingHtml = type === "recipe" && Array.isArray(entry.ingredients)
    ? `<div class="panel"><div class="sec-title">所需食材</div><div class="ing">${entry.ingredients
        .map((i) => {
          const q = qualityInfo(i.quality)
          const bg = q?.color || "#908d80"
          const fg = q?.fg || "#faf8ea"
          const shadow = fg === "#faf8ea" ? "text-shadow:0 1px 1px rgba(53,46,42,.14)" : "text-shadow:none"
          return `<span class="it" style="background:${bg};color:${fg};${shadow}"><span class="qpip"></span>${esc((i.names || []).join(" / ") || "—")}</span>`
        }).join("")}</div></div>`
    : ""
  const cropHtml = type === "crop" && Array.isArray(entry.varieties)
    ? `<div class="panel"><div class="sec-title">作物品种</div><div class="ing">${entry.varieties
        .map((v) => {
          const q = qualityInfo(v.quality)
          const style = q ? `background:${q.color};color:${q.fg}` : "background:#908d80;color:#faf8ea"
          return `<span class="it" style="${style}"><span class="qpip"></span>${esc(v.name || v.variant || "—")}</span>`
        }).join("")}</div></div>`
    : ""

  const cbFrom = type === "flower" ? (extra.crossbreeds?.from || []) : []
  const cbInto = type === "flower" ? (extra.crossbreeds?.into || []) : []
  const cbFromHtml = cbFrom.length
    ? `<div class="panel"><div class="sec-title">杂交培育</div><div class="cb-list">${renderCrossbreedRows(cbFrom)}</div></div>`
    : ""
  const cbIntoHtml = cbInto.length
    ? `<div class="panel"><div class="sec-title">可杂交出</div><div class="cb-list">${renderCrossbreedRows(cbInto.slice(0, 8))}</div>${cbInto.length > 8 ? `<div class="cb-more">等共 ${cbInto.length} 条路线</div>` : ""}</div>`
    : ""

  const desc = entry.description || normalVar?.description || ""
  const descHtml = desc
    ? `<div class="panel"><div class="sec-title">图鉴描述</div><div class="prose">${paragraphs(desc)}</div></div>`
    : ""
  const introHtml = entry.intro_text
    ? `<div class="panel"><div class="sec-title">友邻故事</div><div class="prose">${paragraphs(entry.intro_text)}</div></div>`
    : ""

  const heroRawQ = type === "recipe" ? entry.quality : (entry.quality || (type === "flower" ? entry.grade : null))
  const heroQ = qualityInfo(heroRawQ)
  const slotBg = heroQ?.slot || "#e5e2d3"

  const body = `
  <div class="main">
    <div class="hero codex-hero">
      <div class="inner">
        <div class="art-frame" style="--slot-bg:${slotBg}">
          <div class="art">${icon ? `<img src="${icon}" alt="">` : `<span class="ph">${meta.icon}</span>`}</div>
        </div>
        <div class="txt">
          <div class="meta-row">
            <span class="kicker">${meta.icon} ${esc(kicker)}</span>
            ${heroQ ? `<span class="qbadge" style="background:${heroQ.color};color:${heroQ.fg}"><span class="dot"></span>${esc(heroQ.label)}品质</span>` : ""}
          </div>
          <h1>${esc(entry.name)}</h1>
        </div>
      </div>
    </div>
    ${kvHtml ? `<div class="kvs">${kvHtml}</div>` : ""}
    ${ingHtml}
    ${cropHtml}
    ${cbFromHtml}
    ${cbIntoHtml}
    ${descHtml}
    ${introHtml}
  </div>`

  return shell({
    title: "星布谷地",
    small: meta.label,
    side: heroQ ? `${heroQ.label}品质` : "",
    scene: meta.scene,
    body,
    width: 1180,
    extraCss: DETAIL_CSS
  })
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
    const slotBg = q?.slot || "#e5e2d3"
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
      sub = [it.category || it.subcategory || it.creatureType, it.quality].filter(Boolean).join(" · ")
    }
    const dot = q ? `<span class="qdot" style="background:${q.color}"></span>` : ""
    const subHtml = dot || sub ? `<div class="sub">${dot}${esc(sub)}</div>` : ""
    return `<div class="it">
      <div class="ic-frame" style="--slot-bg:${slotBg}"><div class="ic">${icon ? `<img src="${icon}" alt="">` : meta.icon}</div></div>
      <div class="bd"><div class="nm">${esc(it.name)}</div>${subHtml}</div>
    </div>`
  }).join("")

  const cmd = pageCmd === undefined ? `p${title}` : pageCmd
  let footerHtml = `共 ${items.length} 条`
  if (totalPages > 1 && cmd) {
    footerHtml = curPage < totalPages
      ? `<span class="list-pager"><span>共 ${items.length} 条</span><span>·</span><span class="cmd">发「${esc(cmd)} ${curPage + 1}」翻页</span></span>`
      : `<span class="list-pager"><span>共 ${items.length} 条</span><span>·</span><span class="cmd">已是最后一页 · 发「${esc(cmd)} 1」回首页</span></span>`
  }

  const sideText = totalPages > 1 ? `第 ${curPage}/${totalPages} 页` : `共 ${items.length} 条`

  const body = `
  <div class="main">
    <div class="page-head">
      <div>
        <h1 class="page-title">${esc(title)}</h1>
        <p class="page-sub">${esc(subtitle || `共 ${items.length} 条`)}${totalPages > 1 ? ` · 第 ${curPage}/${totalPages} 页` : ""}</p>
      </div>
    </div>
    <div class="grid2">${rows || `<div class="kcard"><div class="n">没有数据</div></div>`}</div>
    <div class="footnote">${footerHtml}</div>
  </div>`

  return shell({
    title: "星布谷地",
    small: meta.label,
    side: sideText,
    scene: meta.scene,
    body,
    width: 1180,
    extraCss: LIST_CSS
  })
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
