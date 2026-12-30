/**
 * 星谷社区纯数据整理函数（价格聚合 / 星空码分组 / 去重 / 分页）
 */

/** 菜价聚合（文本兜底用）：按作物取最高价并降序排列 */
export function collectPrices(items = []) {
  const map = new Map()
  for (const it of items) {
    const pairs = String(it.crops_data || "").split(/[;；,，]/)
    let recorded = false
    for (const p of pairs) {
      const m = p.match(/^\s*([^:：]+)[:：]\s*(\d+(?:\.\d+)?)\s*$/)
      if (!m) continue
      recorded = true
      const name = m[1].trim()
      const val = Number(m[2])
      const prev = map.get(name)
      if (!prev || val > prev.val) map.set(name, { name, val })
    }
    if (!recorded && it.related_name && it.related_value != null) {
      const name = String(it.related_name).trim()
      const val = Number(it.related_value)
      const prev = map.get(name)
      if (!prev || val > prev.val) map.set(name, { name, val })
    }
  }
  return [...map.values()].sort((a, b) => b.val - a.val)
}

/** 按作物分组，组内按价格降序、同星空码去重取最高（同价取最新） */
export function groupPricesByCrop(items = []) {
  const byCrop = new Map()
  for (const it of items) {
    const code = String(it.star_code || "").trim().toUpperCase()
    if (!code) continue
    const at = it.published_at || it.created_at || ""

    // 一条记录可能带多个「作物:价格」
    const pairs = []
    for (const seg of String(it.crops_data || "").split(/[;；,，]/)) {
      const m = seg.match(/^\s*([^:：]+)[:：]\s*(\d+(?:\.\d+)?)\s*$/)
      if (m) pairs.push({ crop: m[1].trim(), price: Number(m[2]) })
    }
    if (!pairs.length && it.related_name && it.related_value != null) {
      pairs.push({ crop: String(it.related_name).trim(), price: Number(it.related_value) })
    }

    for (const p of pairs) {
      if (!p.crop || !Number.isFinite(p.price)) continue
      if (!byCrop.has(p.crop)) byCrop.set(p.crop, new Map())
      const m = byCrop.get(p.crop)
      const prev = m.get(code)
      if (!prev || p.price > prev.price || (p.price === prev.price && at > prev.at)) {
        m.set(code, { starCode: code, price: p.price, author: it.author_name || "", at })
      }
    }
  }

  return [...byCrop.entries()]
    .map(([crop, map]) => {
      // 同价时按提交时间倒序，最新的排前面
      const rows = [...map.values()].sort(
        (a, b) => b.price - a.price || String(b.at).localeCompare(String(a.at))
      )
      const maxPrice = rows[0]?.price ?? 0
      const maxCount = rows.filter((r) => r.price === maxPrice).length
      return { crop, rows, maxPrice, maxCount, total: rows.length }
    })
    .sort((a, b) => b.maxPrice - a.maxPrice || b.maxCount - a.maxCount)
}

/** 商店按星空码分组，按商品件数降序排列 */
export function groupShopByCode(items = []) {
  const map = new Map()
  for (const it of items) {
    const code = String(it.star_code || "").trim().toUpperCase()
    if (!code) continue
    if (!map.has(code)) map.set(code, { code, author: it.author_name || "", items: [] })
    const g = map.get(code)
    if (!g.author && it.author_name) g.author = it.author_name
    const price = it.price ?? it.catalog_price
    g.items.push({
      name: it.item_name || "?",
      count: Number(it.item_count) || 1,
      category: it.catalog_category || it.category || "商品",
      price: price !== null && price !== undefined && Number.isFinite(Number(price)) ? Number(price) : null,
      icon: it.catalog_icon_url || it.icon || ""
    })
  }
  return [...map.values()].sort((a, b) => b.items.length - a.items.length)
}

/**
 * 商店去重：同名商品全局只保留第一次出现。
 * 商品被全部去掉的星空码不显示。
 */
export function dedupeShopGroups(groups = []) {
  const seen = new Set()
  const out = []
  for (const g of groups) {
    const kept = []
    for (const it of g.items || []) {
      const name = String(it.name || "").trim()
      if (!name || seen.has(name)) continue
      seen.add(name)
      kept.push(it)
    }
    if (kept.length) out.push({ ...g, items: kept })
  }
  return out
}

/** 按件数分页，不拆散同一个星空码 */
export function paginateGroups(groups = [], pageSize = 100) {
  const limit = Math.max(1, Number(pageSize) || 1)
  const pages = [[]]
  let count = 0
  for (const g of groups) {
    const len = g.items?.length || 0
    if (count > 0 && count + len > limit) {
      pages.push([])
      count = 0
    }
    pages[pages.length - 1].push(g)
    count += len
  }
  return pages.filter((p) => p.length)
}
