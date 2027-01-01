import test from "node:test"
import assert from "node:assert/strict"
import {
  findByType,
  flowerCrossbreeds,
  listBy,
  allRecipes,
  findRecipeByName
} from "../src/codex/store.js"
import { extraFields, mpReady } from "../src/starvale/store.js"
import { codexDetail, codexList, codexText } from "../src/render/codexCard.js"
import { renderProfileCardHtml } from "../src/render/profileCard.js"
import { pluginFooter } from "../src/render/footer.js"

test("flower detail renders family, colors, area, and crossbreed routes", () => {
  const hit = findByType("flower", "奶桃冰凌花")
  assert.ok(hit)
  const extra = { ...extraFields("flower", hit.entry), crossbreeds: flowerCrossbreeds(hit.entry.name) }
  const html = codexDetail("flower", hit.entry, extra)
  assert.match(html, /花系<\/span><span class="v">冰凌花<\/span>/)
  assert.match(html, /颜色<\/span><span class="v">粉色<\/span>/)
  assert.match(html, /区域<\/span><span class="v">星海花种·沐雪季·禾夏H84区<\/span>/)
  assert.match(html, /杂交培育/)
  assert.match(html, /白冰凌花/)
  assert.match(html, /红冰凌花/)

  const parent = findByType("flower", "白冰凌花")
  assert.ok(parent)
  const parentExtra = { ...extraFields("flower", parent.entry), crossbreeds: flowerCrossbreeds(parent.entry.name) }
  const parentHtml = codexDetail("flower", parent.entry, parentExtra)
  assert.match(parentHtml, /可杂交出/)
  assert.match(parentHtml, /奶桃冰凌花/)
})

test("crop detail renders icon, variant count, growth time, and acquire source", () => {
  const hit = findByType("crop", "卷心菜")
  assert.ok(hit)
  const html = codexDetail("crop", hit.entry, extraFields("crop", hit.entry))
  assert.match(html, /<div class="art"><img src="https?:\/\//)
  assert.match(html, /品种数<\/span><span class="v">5 种<\/span>/)
  assert.match(html, /生长<\/span><span class="v">2天（3次收获）<\/span>/)
  assert.match(html, /获取<\/span><span class="v">格连商店购买对应种子<\/span>/)
  assert.match(html, /梦幻果王卷心菜/)
})

test("codexList uses type-aware subtitles without placeholder dashes", () => {
  const cropHtml = codexList({ title: "作物列表", items: listBy("crop"), type: "crop" })
  assert.match(cropHtml, /5 个品种/)
  assert.doesNotMatch(cropHtml, /<div class="sub">—<\/div>/)

  const flowerHtml = codexList({ title: "花卉列表", items: listBy("flower"), type: "flower" })
  assert.match(flowerHtml, /冰凌花/)
  assert.doesNotMatch(flowerHtml, /<div class="sub">—<\/div>/)

  const neighborHtml = codexList({ title: "友邻列表", items: listBy("neighbor"), type: "neighbor" })
  assert.match(neighborHtml, /种植家/)
  assert.doesNotMatch(neighborHtml, /<div class="sub">—<\/div>/)
})

test("codexList clamps out-of-range pages and respects pageCmd=false", () => {
  const items = allRecipes()
  const totalPages = Math.ceil(items.length / 24)

  const lowHtml = codexList({ title: "菜谱列表", items, type: "recipe", page: 0 })
  assert.match(lowHtml, new RegExp(`第 1/${totalPages} 页`))
  assert.equal((lowHtml.match(/class="it"/g) || []).length, 24)
  assert.match(lowHtml, /发「p菜谱列表 2」翻页/)

  const highHtml = codexList({ title: "菜谱列表", items, type: "recipe", page: 999 })
  assert.match(highHtml, new RegExp(`第 ${totalPages}/${totalPages} 页`))
  assert.ok((highHtml.match(/class="it"/g) || []).length > 0)
  assert.match(highHtml, /已是最后一页 · 发「p菜谱列表 1」回首页/)

  const reverseHtml = codexList({ title: "用到「小麦」的菜谱", items: items.slice(0, 30), type: "recipe", pageCmd: false })
  assert.doesNotMatch(reverseHtml, /翻页/)
  assert.doesNotMatch(reverseHtml, /p用到/)
})

test("recipe detail uses readable dark foreground on white-quality ingredients", (t) => {
  if (!mpReady()) return t.skip("StarVale data not present")
  const hit = findByType("recipe", "天然沙拉")
  assert.ok(hit)
  const html = codexDetail("recipe", hit.entry, extraFields("recipe", hit.entry))
  assert.match(html, /background:#d8d2c0;color:#4f4438;text-shadow:none/)
})

test("codexText uses Chinese labels, StarVale extra fields, and crossbreed routes", () => {
  const fish = findByType("creature", "草鱼")
  assert.ok(fish)
  const fishExtra = extraFields("creature", fish.entry)
  const fishText = codexText("creature", fish.entry, fishExtra)
  assert.match(fishText, /分类：/)
  assert.match(fishText, /栖息地：/)
  assert.match(fishText, /季节：/)
  assert.match(fishText, /天气：/)
  assert.doesNotMatch(fishText, /subcategory：|habitat：/)
  if (mpReady()) {
    assert.match(fishText, /售价：/)
  }

  const flower = findByType("flower", "奶桃冰凌花")
  assert.ok(flower)
  const flowerText = codexText("flower", flower.entry, {
    ...extraFields("flower", flower.entry),
    crossbreeds: flowerCrossbreeds(flower.entry.name)
  })
  assert.match(flowerText, /花系：冰凌花/)
  assert.match(flowerText, /杂交培育：/)
  assert.match(flowerText, /白冰凌花 \+ 红冰凌花 → 奶桃冰凌花/)
})

test("recipe search handles nameless entries safely for both name and ingredient lookup", () => {
  const all = allRecipes()
  const wheat = all.find((r) => r.name === "小麦") || all.find((r) => String(r.name || "").includes("小麦"))
  assert.ok(wheat)
  assert.equal(wheat.name, "乡蔬小麦面")

  const q = "水果类"
  const byName = all.find((r) => r.name === q) || all.find((r) => String(r.name || "").includes(q))
  assert.equal(byName, undefined)
  const byIng = all.filter((r) =>
    (r.ingredients || []).some((i) => (i.names || []).some((n) => String(n).includes(q)))
  )
  assert.ok(byIng.length > 24)
  const html = codexList({
    title: `用到「${q}」的菜谱`,
    subtitle: `共 ${byIng.length} 道`,
    items: byIng,
    type: "recipe",
    pageSize: Math.max(24, byIng.length),
    pageCmd: false
  })
  assert.equal((html.match(/class="it"/g) || []).length, byIng.length)
  assert.doesNotMatch(html, /翻页/)
})

test("all rendered cards include unified plugin footer", () => {
  const footer = pluginFooter()
  assert.match(footer, /^Created By .+ & planet-plugin v\d+\.\d+\.\d+/)
  const escapedFooter = footer.replace(/&/g, "&amp;")
  const listHtml = codexList({ title: "作物列表", items: listBy("crop"), type: "crop" })
  assert.ok(listHtml.includes(escapedFooter))
  const profileHtml = renderProfileCardHtml({ playerName: "测试玩家", uid: "12345" })
  assert.ok(profileHtml.includes(escapedFooter))
})


test("recipe detail uses text quality badge and compact spacing", () => {
  const hit = findByType("recipe", "炒鲜蔬")
  assert.ok(hit)
  const html = codexDetail("recipe", hit.entry, extraFields("recipe", hit.entry))
  assert.match(html, /class="main codex-main recipe-main"/)
  assert.match(html, /<span class="q" style="background:#4f86c6;color:#fff">蓝色<\/span>/)
  assert.match(html, /\.codex-main \.kv\{padding:12px 0/)
})


test("codex list uses quality background badges instead of dots", () => {
  const html = codexList({ title: "菜谱列表", items: listBy("recipe"), type: "recipe" })
  assert.doesNotMatch(html, /qdot/)
  assert.match(html, /class="q" style="background:/)
})

test("neighbor detail indexes gift item icons", () => {
  const hit = findByType("neighbor", "蛮蛮")
  assert.ok(hit)
  const html = codexDetail("neighbor", hit.entry, extraFields("neighbor", hit.entry))
  assert.match(html, /class="ficon"/)
  assert.match(html, /桃林侠风木人桩/)
})


test("detail quality fields use quality background badge", () => {
  const item = listBy("catalog")[0]
  const html = codexDetail("catalog", item, extraFields("catalog", item))
  assert.match(html, /class="kv"[\s\S]*?class="q"/)
})


test("findRecipeByName tolerates common typos", () => {
  const hit = findRecipeByName("无限卷芯暖汤锅")
  assert.ok(hit)
  assert.equal(hit.entry.name, "无限卷心暖汤锅")
})


test("all codex types tolerate one-character typos", () => {
  assert.equal(findByType("creature", "三色锦锂")?.entry?.name, "三色锦鲤")
  assert.equal(findByType("creature", "草渔")?.entry?.name, "草鱼")
  assert.equal(findByType("crop", "卷心采")?.entry?.name, "卷心菜")
  assert.equal(findByType("flower", "白矮千牛")?.entry?.name, "白矮牵牛")
  assert.equal(findByType("catalog", "寻梦星团长法")?.entry?.name, "寻梦星团长发")
  assert.equal(findByType("recipe", "无限卷芯暖汤锅")?.entry?.name, "无限卷心暖汤锅")
})
