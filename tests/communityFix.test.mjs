import test from "node:test"
import assert from "node:assert/strict"
import { cstDate, gameDay, isExpired } from "../src/site/time.js"
import { parseShopArgs, parseTeamArgs, filterGroupsByKeyword } from "../src/site/query.js"
import { pickImageUrl, getQuotedImageUrl } from "../src/ocr/image.js"

const utc = (s) => Date.parse(s)

test("cstDate uses UTC+8 calendar day", () => {
  // UTC 12-20 17:00 == 北京 12-21 01:00
  assert.equal(cstDate(utc("2026-12-20T17:00:00Z")), "2026-12-21")
  assert.equal(cstDate(utc("2026-12-20T15:59:59Z")), "2026-12-20")
})

test("gameDay flips at 06:00 Beijing time", () => {
  // 北京 05:59 / 06:00 == UTC 21:59 / 22:00（前一天）
  assert.equal(gameDay(utc("2026-12-20T21:59:00Z")), "2026-12-20")
  assert.equal(gameDay(utc("2026-12-20T22:00:00Z")), "2026-12-21")
  assert.equal(gameDay(utc("2026-12-21T05:59:00Z")), "2026-12-21")
})

test("isExpired compares against Beijing date; expiry day is still valid", () => {
  const now = utc("2026-12-20T17:00:00Z") // 北京 12-21 01:00
  assert.equal(isExpired("2026-12-20", now), true)
  assert.equal(isExpired("2026-12-21", now), false)
  assert.equal(isExpired("", now), false)
})

test("parseShopArgs supports page/keyword in both orders", () => {
  assert.deepEqual(parseShopArgs(""), { page: 1, kw: "" })
  assert.deepEqual(parseShopArgs("2"), { page: 2, kw: "" })
  assert.deepEqual(parseShopArgs("2 白皮鞋"), { page: 2, kw: "白皮鞋" })
  assert.deepEqual(parseShopArgs("白皮鞋 2"), { page: 2, kw: "白皮鞋" })
  assert.deepEqual(parseShopArgs("白皮鞋"), { page: 1, kw: "白皮鞋" })
})

test("parseTeamArgs handles start time with a space", () => {
  assert.deepEqual(parseTeamArgs("浇水互助 浇水互助 4 12-20 20:00"), {
    title: "浇水互助",
    game: "浇水互助",
    maxPlayers: 4,
    startAt: "12-20 20:00"
  })
  assert.deepEqual(parseTeamArgs("一起 挖矿 挖矿 3 2026-12-20 20：00"), {
    title: "一起 挖矿",
    game: "挖矿",
    maxPlayers: 3,
    startAt: "2026-12-20 20:00"
  })
  assert.equal(parseTeamArgs("标题 玩法 4 今晚8点")?.startAt, "今晚8点")
  assert.equal(parseTeamArgs("标题 玩法 4"), null)
  assert.equal(parseTeamArgs("标题 玩法 四 12-20 20:00"), null)
})

test("filterGroupsByKeyword filters local shop groups", () => {
  const groups = [
    { code: "AAAA1111", author: "小明", items: [{ name: "白皮鞋" }, { name: "木桌" }] },
    { code: "BBBB2222", author: "小红", items: [{ name: "木椅" }] }
  ]
  assert.equal(filterGroupsByKeyword(groups, ""), groups)
  const r = filterGroupsByKeyword(groups, "鞋")
  assert.equal(r.length, 1)
  assert.deepEqual(r[0].items.map((i) => i.name), ["白皮鞋"])
  assert.equal(filterGroupsByKeyword(groups, "BBBB2222")[0].items.length, 1)
  assert.equal(filterGroupsByKeyword(groups, "不存在").length, 0)
})

test("pickImageUrl handles arrays, objects and CQ strings", () => {
  const seg = [{ type: "text", text: "x" }, { type: "image", url: "http://a/1.png" }]
  assert.equal(pickImageUrl(seg), "http://a/1.png")
  assert.equal(pickImageUrl({ message: seg }), "http://a/1.png")
  assert.equal(pickImageUrl({ message: [{ type: "image", file: "http://a/2.png" }] }), "http://a/2.png")
  assert.equal(pickImageUrl("[CQ:image,file=abc.image,url=http://a/3.png]"), "http://a/3.png")
  assert.equal(pickImageUrl("[CQ:image,file=abc.image,url=https://x/y?appid=1&amp;fileid=2]"), "https://x/y?appid=1&fileid=2")
  assert.equal(pickImageUrl("[CQ:image,file=abc.image]"), "abc.image")
  assert.equal(pickImageUrl({ source: 1 }), "")
  assert.equal(pickImageUrl(null), "")
})

test("getQuotedImageUrl falls back to getReply when e.source is an object without image", async () => {
  const e = {
    source: { seq: 1, time: 2 },
    getReply: async () => ({ message: [{ type: "image", url: "http://a/4.png" }] })
  }
  assert.equal(await getQuotedImageUrl(e), "http://a/4.png")
  assert.equal(await getQuotedImageUrl({ source: [{ type: "image", url: "http://a/5.png" }] }), "http://a/5.png")
  assert.equal(await getQuotedImageUrl({ getReply: async () => { throw new Error("x") } }), "")
})
