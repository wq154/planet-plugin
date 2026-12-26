import test from "node:test"
import assert from "node:assert/strict"
import { filterTeamPosts, filterInviteItems, filterPlanetShares, filterHabitatPlots } from "../src/site/query.js"

test("filterTeamPosts matches title/game/author/starCode", () => {
  const list = [
    { title: "浇水互助", game: "浇水互助", authorName: "阿懵", starCode: "AG8RU2K9" },
    { title: "飞行棋", game: "飞行棋", authorName: "路人", starCode: "ZZZZ9999" }
  ]
  assert.equal(filterTeamPosts(list, "浇水").length, 1)
  assert.equal(filterTeamPosts(list, "AG8R").length, 1)
  assert.equal(filterTeamPosts(list, "不存在").length, 0)
  assert.equal(filterTeamPosts(list, "").length, 2)
})

test("filterInviteItems matches code/activity/title/author", () => {
  const list = [
    { code: "M132D", activity: "team_up", title: "", authorName: "夏目" },
    { code: "ABCDE", activity: "star_gift", title: "星海好礼", authorName: "木格" }
  ]
  assert.equal(filterInviteItems(list, "m132").length, 1)
  assert.equal(filterInviteItems(list, "星海").length, 1)
  assert.equal(filterInviteItems(list, "组队").length, 1)
  assert.equal(filterInviteItems(list, "夏目").length, 1)
  assert.equal(filterInviteItems(list, "不存在").length, 0)
})

test("filterPlanetShares matches title/description/uploader", () => {
  const list = [
    { title: "玄黍", description: "大型杂交花田", uploaderName: "种星人" },
    { title: "雪景迷宫", description: "欢迎来挑战", uploaderName: "FNYF" }
  ]
  assert.equal(filterPlanetShares(list, "花田").length, 1)
  assert.equal(filterPlanetShares(list, "迷宫").length, 1)
  assert.equal(filterPlanetShares(list, "不存在").length, 0)
})

test("filterHabitatPlots matches plot, neighbor, note and required furniture", () => {
  const plots = [
    { name: "座椅休闲地", neighbor: "", note: "", items: [{ name: "银杏叶长椅" }] },
    { name: "田野悠闲地", neighbor: "云果", note: "第三天解锁", items: [{ name: "收获蔬菜篮" }] }
  ]
  assert.equal(filterHabitatPlots(plots, "长椅").length, 1)
  assert.equal(filterHabitatPlots(plots, "云果").length, 1)
  assert.equal(filterHabitatPlots(plots, "第三天").length, 1)
  assert.equal(filterHabitatPlots(plots, "不存在").length, 0)
  assert.equal(filterHabitatPlots(plots, "").length, 2)
})
