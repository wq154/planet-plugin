import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import {
  collectPrices,
  groupPricesByCrop,
  groupShopByCode,
  dedupeShopGroups,
  paginateGroups
} from "../src/site/transform.js"
import { HELP_SECTIONS } from "../src/helpSections.js"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

test("collectPrices aggregates crops_data and related_name taking max price", () => {
  const rows = collectPrices([
    { crops_data: "土豆:18, 草莓:12" },
    { crops_data: "土豆：24；辣椒:20" },
    { related_name: "草莓", related_value: 15 },
    { related_name: "玉米", related_value: 10 }
  ])
  assert.deepEqual(rows, [
    { name: "土豆", val: 24 },
    { name: "辣椒", val: 20 },
    { name: "草莓", val: 15 },
    { name: "玉米", val: 10 }
  ])
})

test("groupPricesByCrop dedupes per star_code and ranks by maxPrice then latest time", () => {
  const groups = groupPricesByCrop([
    { star_code: "aaa111", crops_data: "土豆:20", published_at: "2026-12-25T10:00:00Z", author_name: "甲" },
    { star_code: "AAA111", crops_data: "土豆:24", published_at: "2026-12-25T11:00:00Z", author_name: "甲" },
    { star_code: "bbb222", crops_data: "土豆:24", published_at: "2026-12-25T12:00:00Z", author_name: "乙" },
    { star_code: "ccc333", related_name: "草莓", related_value: 30, created_at: "2026-12-25T09:00:00Z" }
  ])
  assert.equal(groups.length, 2)
  assert.equal(groups[0].crop, "草莓")
  assert.equal(groups[0].maxPrice, 30)

  const potato = groups[1]
  assert.equal(potato.crop, "土豆")
  assert.equal(potato.maxPrice, 24)
  assert.equal(potato.maxCount, 2)
  assert.equal(potato.rows.length, 2)
  // 同价时较晚提交排前面
  assert.equal(potato.rows[0].starCode, "BBB222")
  assert.equal(potato.rows[1].starCode, "AAA111")
})

test("groupShopByCode groups by uppercase star_code and sorts by item count desc", () => {
  const groups = groupShopByCode([
    { star_code: "ab12", author_name: "", item_name: "台灯", item_count: 1 },
    { star_code: "AB12", author_name: "渔火", item_name: "地板", item_count: 2 },
    { star_code: "cd34", author_name: "无情", item_name: "墙纸" },
    { star_code: "", item_name: "忽略项" }
  ])
  assert.equal(groups.length, 2)
  assert.equal(groups[0].code, "AB12")
  assert.equal(groups[0].author, "渔火")
  assert.equal(groups[0].items.length, 2)
  assert.equal(groups[1].code, "CD34")
  assert.equal(groups[1].items[0].count, 1)
})

test("dedupeShopGroups keeps first occurrence globally and drops emptied groups", () => {
  const deduped = dedupeShopGroups([
    { code: "A", items: [{ name: "台灯" }, { name: "沙发" }] },
    { code: "B", items: [{ name: "台灯" }] },
    { code: "C", items: [{ name: "沙发" }, { name: "花盆" }] }
  ])
  assert.deepEqual(
    deduped.map((g) => ({ code: g.code, items: g.items.map((i) => i.name) })),
    [
      { code: "A", items: ["台灯", "沙发"] },
      { code: "C", items: ["花盆"] }
    ]
  )
})

test("paginateGroups splits by item count without breaking up a group", () => {
  const groups = [
    { code: "A", items: [1, 2, 3] },
    { code: "B", items: [1, 2] },
    { code: "C", items: [1, 2, 3, 4] }
  ]
  const pages = paginateGroups(groups, 5)
  assert.equal(pages.length, 2)
  assert.deepEqual(pages[0].map((g) => g.code), ["A", "B"])
  assert.deepEqual(pages[1].map((g) => g.code), ["C"])
})

test("myShop and recognizeShopShot use sendCard across all adapters", () => {
  const src = fs.readFileSync(path.join(ROOT, "apps/community.js"), "utf8")
  const myShopBlock = src.slice(src.indexOf("async myShop("), src.indexOf("async tradeList("))
  assert.match(myShopBlock, /this\.sendCard\(e,\s*myMarketCard\(home\)/)
  assert.doesNotMatch(myShopBlock, /isQBot/)

  const ocrBlock = src.slice(src.indexOf("async recognizeShopShot("), src.indexOf("\n  uploadInBackground("))
  assert.match(ocrBlock, /this\.sendCard\(e,\s*card,\s*\{\s*tag:\s*"shop-ocr"/)
  assert.doesNotMatch(ocrBlock, /isQBot/)
})

test("HELP_SECTIONS covers core commands without duplicate entries", () => {
  const cmds = HELP_SECTIONS.flatMap((s) => s.items.map((i) => i.cmd))
  const texts = HELP_SECTIONS.flatMap((s) => s.items.map((i) => `${i.cmd} ${i.desc}`))
  assert.equal(new Set(cmds).size, cmds.length)
  assert.ok(cmds.some((c) => c.includes("p作物")))
  assert.ok(cmds.some((c) => c.includes("p服饰")))
  assert.ok(cmds.some((c) => c.includes("p寄售 / p求购 [物品]")))
  assert.ok(texts.some((t) => t.includes("p我的星空码") && t.includes("解绑")))
  assert.ok(!cmds.some((c) => c.includes("p图鉴")))
  assert.ok(!cmds.some((c) => c.includes("p数据状态")))
})


test("shop uses all-server goods and myShop uses the requester's own market", () => {
  const src = fs.readFileSync(path.join(ROOT, "apps/community.js"), "utf8")
  const shopBlock = src.slice(src.indexOf("async shop("), src.indexOf("async ranking("))
  const myShopBlock = src.slice(src.indexOf("async myShop("), src.indexOf("async tradeList("))
  assert.doesNotMatch(shopBlock, /marketHome\(/)
  assert.match(shopBlock, /officialGoods\(e\)/)
  assert.match(myShopBlock, /marketHome\(e\)/)
  assert.match(myShopBlock, /myMarketCard\(home\)/)
})


test("upload data supports uploading existing local items and reports failures", () => {
  const src = fs.readFileSync(path.join(ROOT, "apps/community.js"), "utf8")
  const block = src.slice(src.indexOf("async toggleUpload("), src.indexOf("async shop("))
  assert.match(block, /"上传", "上传全部"/)
  assert.match(block, /arg === "立即上传"/)
  assert.match(block, /localGroups\(\)\.find/)
  assert.match(block, /this\.uploadInBackground\(idt, items, e\)/)
  assert.match(src, /errors\.push\(`\$\{it\.name\}：\$\{reason\}`\)/)
})


test("official shelf changes are checked every minute and auto-uploaded", () => {
  const src = fs.readFileSync(path.join(ROOT, "apps/community.js"), "utf8")
  assert.match(src, /cron: "0 \* \* \* \* \?"/)
  assert.match(src, /async checkUploadChanges\(force = false, onlyQq = null, forcePublish = false\)/)
  assert.match(src, /fetchMarketHome\(token\)/)
  assert.match(src, /publishShopItem\(idt, it\.name\)/)
  assert.match(src, /checkUploadChanges\(true, qq, true\)/)
  assert.match(src, /uploadState/)
})


test("auto upload publishes current boards to official market", () => {
  const src = fs.readFileSync(path.join(ROOT, "apps/community.js"), "utf8")
  const api = fs.readFileSync(path.join(ROOT, "src/mys/marketApi.js"), "utf8")
  assert.match(src, /publishMarket\(token, \{ type: "Crop"/)
  assert.match(src, /publishMarket\(token, \{ type: "Seed"/)
  assert.match(src, /publishGoods\(token, \{ withVisitCode/)
  assert.match(api, /export async function publishMarket/)
  assert.match(api, /export async function publishGoods/)
})


test("p发布 is a wanted publish alias with automatic star code", () => {
  const src = fs.readFileSync(path.join(ROOT, "apps/community.js"), "utf8")
  assert.match(src, /\(\?:求购/)
  assert.match(src, /fnc: "publishWant"/)
  assert.match(src, /publishWanted\(idt, itemName, count\)/)
})
