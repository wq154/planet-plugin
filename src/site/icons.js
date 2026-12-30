import { catalogItems, crops } from "../codex/store.js"

/** 用本地图鉴给商品补图标，没有图的按分类给个 emoji */
let iconIndex = null

/** 图鉴数据热更新后调用，下次补图标时重建索引 */
export function resetIconIndex() {
  iconIndex = null
}

export function fillIcons(groups) {
  if (!iconIndex) {
    iconIndex = new Map()
    const put = (name, icon) => {
      const k = String(name || "").trim()
      if (k && icon && !iconIndex.has(k)) iconIndex.set(k, icon)
    }
    for (const c of catalogItems()) put(c.name, c.icon)
    for (const c of crops()) {
      for (const v of c.varieties || []) put(v.name, v.icon)
      put(c.kind, c.varieties?.[0]?.icon)
    }
  }
  for (const g of groups) {
    for (const i of g.items) {
      const name = String(i.name || "").trim()
      i.icon = iconIndex.get(name) || i.icon || ""
      if (!i.icon) i.emoji = emojiOf(name)
    }
  }
}

/** 没有图时按名字猜个分类图标 */
export function emojiOf(name) {
  if (/种子|苗/.test(name)) return "🌱"
  if (/鱼|虾|蟹|贝/.test(name)) return "🐟"
  if (/花|草|树|叶/.test(name)) return "🌸"
  if (/衣|裤|裙|鞋|帽|发|眼|耳|项/.test(name)) return "👕"
  if (/桌|椅|柜|床|架|台|灯|毯|墙|门|窗|栏|柜/.test(name)) return "🪑"
  if (/食|菜|果|茶|汤|饭|饼|糕/.test(name)) return "🍲"
  return "📦"
}
