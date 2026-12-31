import test from "node:test"
import assert from "node:assert/strict"
import { flowerChart, flowerFamily, findByType, flowerCrossbreeds } from "../src/codex/store.js"
import { buildFlowerTree } from "../src/codex/flowerTree.js"
import { flowerChartCard, codexDetail } from "../src/render/codexCard.js"

test("flowerChart returns all families and keeps recipes", () => {
  const all = flowerChart()
  assert.ok(all.length >= 10)
  const total = all.reduce((n, g) => n + g.recipes.length, 0)
  assert.equal(total, 51)
  assert.ok(all.every((g) => g.family && g.recipes.length))
})

test("flowerChart filters by family and includes color names", () => {
  const list = flowerChart("冰凌花")
  assert.equal(list.length, 1)
  assert.equal(list[0].family, "冰凌花")
  assert.equal(list[0].recipes.length, 4)
  assert.ok(list[0].flowers.includes("白冰凌花"))
  assert.ok(list[0].recipes.some((r) => r.parent1 === "白冰凌花" && r.result === "奶桃冰凌花"))
})

test("flowerChart returns empty for unknown family", () => {
  assert.deepEqual(flowerChart("完全不存在的花系"), [])
})


test("flowerChart groups include flower icons and grades", () => {
  const list = flowerChart("冰凌花")
  const meta = list[0].meta
  assert.ok(meta["白冰凌花"])
  assert.match(meta["白冰凌花"].icon, /^https?:\/\//)
  assert.equal(meta["白冰凌花"].grade, "C")
})

test("buildFlowerTree keeps parents left of children and connects every recipe", () => {
  const family = flowerChart("冰凌花")[0]
  const tree = buildFlowerTree(family.recipes)
  assert.ok(tree.nodes.length >= family.recipes.length)
  assert.equal(tree.edges.length, family.recipes.length * 2)
  assert.ok(tree.edges.every((e) => e.from.col < e.to.col))
  assert.ok(tree.nodes.some((n) => n.color === "白冰凌花"))
  assert.ok(tree.nodes.some((n) => n.color === "奶桃冰凌花"))
})

test("flowerChartCard renders a tree with flower icons", () => {
  const html = flowerChartCard(flowerChart("冰凌花"))
  assert.match(html, /class="ft-node/)
  assert.match(html, /class="ft-ic" style="background:[^"]+"><img src="https?:\/\//)
  assert.match(html, /<svg class="ft-lines"/)
  assert.match(html, /class="ft-legend"/)
})


test("flowerChart accepts flower names, 花 suffix and common typos", () => {
  const a = flowerFamily("矮牵牛花")
  assert.equal(a.family, "矮牵牛")
  assert.ok(a.flowers.some((f) => f.name === "白矮牵牛"))
  assert.equal(a.recipes.length, 3)

  const c = flowerChart("矮牵牛")
  assert.equal(c.length, 1)
  assert.equal(c[0].recipes.length, 3)

  const b = flowerChart("大马花齿苋")
  assert.equal(b.length, 1)
  assert.equal(b[0].family, "大花马齿苋")
  assert.ok(b[0].flowers.includes("白大花马齿苋"))
})


test("flower detail accepts 花 suffix for family names", () => {
  assert.equal(findByType("flower", "矮牵牛花")?.entry?.name, "白矮牵牛")
  assert.equal(findByType("flower", "百合花")?.entry?.name, "黄百合")
  assert.equal(findByType("flower", "大花马齿苋花")?.entry?.name, "白大花马齿苋")
})


test("flower detail shows all family colors in one row", () => {
  const hit = findByType("flower", "白大花马齿苋")
  const group = flowerChart("大花马齿苋")[0]
  const html = codexDetail("flower", hit.entry, {
    crossbreeds: flowerCrossbreeds(hit.entry.name),
    meta: group.meta,
    family: group.family,
    familyFlowers: group.flowers
  })
  assert.equal((html.match(/class="fc-item"/g) || []).length, 8)
  assert.match(html, /大花马齿苋 ×8/)
  assert.match(html, /class="fc-ic" style="background:/)
  const names = [...html.matchAll(/class="fc-nm">([^<]+)</g)].map((m) => m[1])
  assert.equal(group.meta[names[0]].grade, "C")
  assert.equal(group.meta[names[names.length - 1]].grade, "S")
})
