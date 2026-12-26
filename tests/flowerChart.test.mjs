import test from "node:test"
import assert from "node:assert/strict"
import { flowerChart } from "../src/codex/store.js"

test("flowerChart returns all families and keeps recipes", () => {
  const all = flowerChart()
  assert.ok(all.length >= 10)
  const total = all.reduce((n, g) => n + g.recipes.length, 0)
  assert.equal(total, 48)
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
