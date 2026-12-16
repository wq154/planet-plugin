import { shell, esc, paragraphs } from "./theme.js"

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
.hero h1 .qdot{width:34px;height:34px;border-radius:50%;display:inline-block;box-shadow:inset 0 0 0 3px rgba(255,255,255,.42),0 2px 6px rgba(79,68,56,.18);vertical-align:middle}
.hero h1 .q{font-size:24px;font-weight:800;padding:6px 18px;border-radius:20px}
.kicker{display:inline-block;background:rgba(255,250,224,.62);border-radius:22px;padding:8px 20px;
  font-size:24px;font-weight:800;color:#6b5d4b}
.ing{display:flex;flex-wrap:wrap;gap:14px;margin-top:6px}
.ing .it{border-radius:22px;padding:14px 22px;font-size:26px;font-weight:800;color:#fff;
  box-shadow:inset 0 0 0 2px rgba(255,255,255,.25),0 2px 6px rgba(79,68,56,.12);display:inline-flex;align-items:center;text-shadow:0 1px 1px rgba(0,0,0,.12)}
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
.it .sub{font-size:22px;font-weight:700;color:#8b8069;line-height:1.45;margin-top:4px;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:10px}
.it .qdot{width:20px;height:20px;flex:none;border-radius:50%;display:inline-block}
`

function safeImage(url) {
  if (!url) return ""
  const s = String(url).trim()
  return /^(https?:\/\/|\/|file:\/\/)/i.test(s) ? esc(s) : ""
}

/** 详情卡 */
export function codexDetail(type, entry, extra = {}) {
  const meta = TYPE_META[type] || TYPE_META.catalog
  const icon = safeImage(entry.icon || entry.image || entry.avatar)
  const kicker = [meta.label, entry.category || entry.subcategory || entry.creatureType || entry.job]
    .filter(Boolean).join(" · ")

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
    push("分类", entry.category); push("颜色", entry.color); push("季节", entry.season); push("获取", entry.acquire)
  } else if (type === "crop") {
    push("分类", entry.kind); push("季节", entry.season); push("生长", entry.growTime)
    push("产量", entry.yield); push("获取", entry.acquire)
  } else {
    push("分类", entry.category); push("子类", entry.subcategory); push("品质", entry.quality)
  }
  for (const [k, v] of Object.entries(extra.fields || {})) push(k, v)
  for (const f of entry.details?.facts || []) push(f.label, f.value)

  const kvHtml = fields
    .map(([k, v]) => `<div class="kv"><span class="k">${esc(k)}</span><span class="v">${esc(v).replace(/\n/g, "<br>")}</span></div>`)
    .join("")

  const ingHtml = type === "recipe" && Array.isArray(entry.ingredients)
    ? `<div class="panel deco"><div class="sec-title">所需食材</div><div class="ing">${entry.ingredients
        .map((i) => {
          const q = qualityInfo(i.quality)
          const color = q?.color || "#9a9a9a"
          return `<span class="it" style="background:${color}">${esc((i.names || []).join(" / ") || "—")}</span>`
        }).join("")}</div></div>`
    : ""
  const cropHtml = type === "crop" && Array.isArray(entry.varieties)
    ? `<div class="panel deco"><div class="sec-title">作物品种</div><div class="ing">${entry.varieties
        .map((v) => {
          const q = qualityInfo(v.quality)
          const style = q ? `background:${q.color};color:${q.fg}` : "background:#9a9a9a;color:#fff"
          return `<span class="it" style="${style}">${esc(v.name || v.variant || "—")}</span>`
        }).join("")}</div></div>`
    : ""

  const descHtml = entry.description
    ? `<div class="panel deco"><div class="sec-title">图鉴描述</div><div class="prose">${paragraphs(entry.description)}</div></div>`
    : ""
  const introHtml = entry.intro_text
    ? `<div class="panel deco"><div class="sec-title">友邻故事</div><div class="prose">${paragraphs(entry.intro_text)}</div></div>`
    : ""

  const heroRawQ = type === "recipe" ? entry.quality : (entry.quality || (type === "flower" ? entry.grade : null))
  const heroQ = qualityInfo(heroRawQ)

  const body = `
  <div class="main">
    <div class="hero deco">
      <div class="inner deco">
        <div class="art">${icon ? `<img src="${icon}" alt="">` : `<span class="ph">${meta.icon}</span>`}</div>
        <div class="txt">
          <span class="kicker">${meta.icon} ${esc(kicker)}</span>
          <h1>${esc(entry.name)}${heroQ ? (type === "recipe" ? `<span class="qdot" style="background:${heroQ.color}"></span>` : `<span class="q" style="background:${heroQ.color};color:${heroQ.fg}">${esc(heroQ.label)}</span>`) : ""}</h1>
        </div>
      </div>
    </div>
    ${kvHtml ? `<div class="kvs">${kvHtml}</div>` : ""}
    ${ingHtml}
    ${cropHtml}
    ${descHtml}
    ${introHtml}
  </div>`

  return shell({ title: "星布谷地", small: meta.label, body, width: 1180, extraCss: DETAIL_CSS })
}

/** 列表卡 */
export function codexList({ title, subtitle = "", items = [], type = "catalog", page = 1, pageSize = 24 }) {
  const meta = TYPE_META[type] || TYPE_META.catalog
  const start = (page - 1) * pageSize
  const slice = items.slice(start, start + pageSize)
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize))

  const rows = slice.map((it) => {
    const icon = safeImage(it.icon || it.image || it.avatar)
    const colorType = type === "recipe" || type === "flower"
    const qRaw = type === "flower" ? (it.quality || it.grade) : it.quality
    const q = qualityInfo(qRaw)
    const sub = [it.category || it.subcategory || it.creatureType, colorType ? "" : it.quality].filter(Boolean).join(" · ")
    const dot = q ? `<span class="qdot" style="background:${q.color}"></span>` : ""
    return `<div class="it">
      <div class="ic">${icon ? `<img src="${icon}" alt="">` : meta.icon}</div>
      <div class="bd"><div class="nm">${esc(it.name)}</div><div class="sub">${dot}${esc(sub || "—")}</div></div>
    </div>`
  }).join("")

  const body = `
  <div class="main">
    <h1 class="page-title">${esc(title)}</h1>
    <p class="page-sub">${esc(subtitle || `共 ${items.length} 条`)}${totalPages > 1 ? ` · 第 ${page}/${totalPages} 页` : ""}</p>
    <div class="grid2">${rows || `<div class="kcard"><div class="n">没有数据</div></div>`}</div>
    <div class="footnote">共 ${items.length} 条${totalPages > 1 ? ` · 发「p${title} ${page + 1 > totalPages ? totalPages : page + 1}」翻页` : ""}</div>
  </div>`

  return shell({ title: "星布谷地", small: meta.label, body, width: 1180, extraCss: LIST_CSS })
}

/** 纯文本详情（兜底） */
export function codexText(type, entry) {
  const meta = TYPE_META[type] || TYPE_META.catalog
  const rawQ = type === "flower" ? (entry.quality || entry.grade) : entry.quality
  const qInfo = qualityInfo(rawQ)
  const titleQ = qInfo ? (type === "recipe" ? `${qInfo.label}品质` : qInfo.label) : rawQ
  const lines = [`【${meta.label}】${entry.name}${titleQ ? ` · ${titleQ}` : ""}`]
  if (type === "recipe" && Array.isArray(entry.ingredients) && entry.ingredients.length) {
    lines.push("", "所需食材：")
    for (const i of entry.ingredients) {
      const q = qualityInfo(i.quality)
      lines.push(`· ${(i.names || []).join(" / ") || "—"}${q ? `（${q.label}品质）` : "（不限品质）"}`)
    }
  }
  if (entry.description) lines.push("", entry.description)
  for (const f of entry.details?.facts || []) lines.push(`${f.label}：${f.value}`)
  if (type === "creature") {
    for (const k of ["subcategory", "region", "habitat", "season", "time", "weather"]) {
      if (entry[k]) lines.push(`${k}：${entry[k]}`)
    }
  }
  return lines.join("\n")
}
