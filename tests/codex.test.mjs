/*
 * @Author: 渔火Arcadia  https://github.com/yhArcadia
 * @Date: 2026-12-21 22:12:13
 * @LastEditors: 渔火Arcadia
 * @LastEditTime: 2026-12-21 22:17:59
 * @FilePath: /planet-plugin/tests/codex.test.mjs
 * @Description: 
 * 
 * Copyright (c) 2026 by 渔火Arcadia 1761869682@qq.com, All Rights Reserved. 
 */
import test from "node:test"
import assert from "node:assert/strict"
import {
  findAny,
  findByType,
  findIsland,
  findIslandsBySpecialty,
  listBy,
  crops,
  recipes,
  allRecipes,
  catalogItems
} from "../src/codex/store.js"
import { mpReady } from "../src/maapetit/store.js"

test("findAny prefers specialized creature entry over catalog entry", () => {
  const hit = findAny("草鱼")
  assert.ok(hit)
  assert.equal(hit.type, "creature")
  assert.equal(hit.entry.name, "草鱼")
  assert.ok(hit.entry.habitat)
  assert.ok(hit.entry.season)
})

test("findByType isolates creature and catalog lookups", () => {
  const creatureHit = findByType("creature", "草鱼")
  assert.equal(creatureHit?.type, "creature")

  const catalogHit = findByType("catalog", "草鱼")
  assert.equal(catalogHit?.type, "catalog")
  assert.equal(catalogHit?.entry.name, "草鱼")

  const excluded = findByType("catalog", "草鱼", { categories: ["服饰", "发型"] })
  assert.equal(excluded, null)

  const outfit = catalogItems().find((c) => c.category === "服饰")
  assert.ok(outfit)
  const outfitHit = findByType("catalog", outfit.name, { categories: ["服饰", "发型"] })
  assert.equal(outfitHit?.type, "catalog")
  assert.equal(outfitHit?.entry.name, outfit.name)

  const hair = catalogItems().find((c) => c.category === "发型")
  assert.ok(hair)
  const hairHit = findByType("catalog", hair.name, { categories: ["发型"] })
  assert.equal(hairHit?.type, "catalog")
  assert.equal(hairHit?.entry.name, hair.name)
})

test("findAny finds MaaPetit-only recipe when MaaPetit data is present", (t) => {
  if (!mpReady()) return t.skip("MaaPetit data not present")
  const hit = findAny("天然沙拉")
  assert.ok(hit)
  assert.equal(hit.type, "recipe")
  assert.equal(hit.entry.name, "天然沙拉")
})

test("listBy('crop') returns all crops with icons populated", () => {
  const all = crops()
  const list = listBy("crop")
  assert.ok(all.length > 0)
  assert.equal(list.length, all.length)
  assert.equal(list.length, 17)
  assert.match(all[0].icon, /^https?:\/\//)
})

test("listBy('recipe') matches allRecipes(), filters nameless entries, and includes MaaPetit recipes", () => {
  const base = recipes()
  const merged = allRecipes()
  const list = listBy("recipe")
  assert.ok(base.length > 0)
  assert.equal(list.length, merged.length)
  assert.ok(merged.every((r) => typeof r.name === "string" && r.name.trim()))
  assert.ok(merged.length >= base.length)
  if (mpReady()) {
    assert.ok(merged.length > base.length)
  }
})

test("findIsland prefers exact match over later substring match", () => {
  const hit = findIsland("禾夏H83区")
  assert.ok(hit)
  assert.equal(hit.island.name, "禾夏H83区")
})

test("findIsland returns full island metadata including trees and flowers", () => {
  const hit = findIsland("灰矿之屿")
  assert.ok(hit)
  assert.equal(hit.island.name, "灰矿之屿")
  assert.match(hit.island.trees || "", /李树/)
  assert.match(hit.island.flowers || "", /风铃草/)
})

test("findIslandsBySpecialty searches specialty, trees, and flowers", () => {
  const byTree = findIslandsBySpecialty("李树")
  assert.ok(byTree.some((i) => i.name === "灰矿之屿"))

  const bySpecialty = findIslandsBySpecialty("流金石")
  assert.ok(bySpecialty.some((i) => i.name === "灰矿之屿"))
})
