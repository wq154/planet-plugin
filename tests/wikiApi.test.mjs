import test from "node:test"
import assert from "node:assert/strict"
import { plainText, normalizeWikiSearchItem, normalizeBbsPost } from "../src/wiki/api.js"
import { getDataStatus, formatDataStatus } from "../src/status.js"
import { linkListCard, linkListText } from "../src/render/linkCard.js"

test("plainText strips wiki highlight tags and decodes basic entities", () => {
  assert.equal(plainText("<em>云</em><em>果</em>"), "云果")
  assert.equal(plainText("A &amp; B<br>下一行"), "A & B\n下一行")
})

test("normalizeWikiSearchItem maps channel, summary, icon and link", () => {
  const item = normalizeWikiSearchItem({
    id: 1,
    title: "<em>云</em>果",
    summary: "星布谷地友邻,<em>云</em>果",
    icon: "https://img/1.png",
    channels: [{ name: "友邻", parent: { name: "游戏图鉴" } }]
  })
  assert.equal(item.title, "云果")
  assert.equal(item.badge, "游戏图鉴 / 友邻")
  assert.equal(item.icon, "https://img/1.png")
  assert.match(item.url, /planet\/wiki\/content\/1\/detail/)
})

test("normalizeBbsPost maps official/hot posts and keeps summary", () => {
  const item = {
    post: {
      post_id: "80333646",
      subject: "表情包第三弹",
      content: "<p>今天也要开心</p>",
      cover: "https://img/cover.png",
      created_at: 1797472813,
      post_status: { is_official: true }
    },
    user: { nickname: "星谷米游姬", certification: { type: 1 } },
    stat: { like_num: 12, view_num: 34 }
  }
  const official = normalizeBbsPost(item, "official")
  assert.equal(official.badge, "官方公告")
  assert.equal(official.summary, "今天也要开心")
  assert.equal(official.cover, "https://img/cover.png")
  assert.match(official.url, /article\/80333646$/)
  assert.equal(official.meta.startsWith("星谷米游姬"), true)

  const hot = normalizeBbsPost(item, "hot")
  assert.equal(hot.badge, "社区热帖")
})

test("data status text includes sources, versions and counts", () => {
  const status = getDataStatus(Date.now())
  const text = formatDataStatus(status)
  assert.match(text, /xinggu 快照/)
  assert.match(text, /兑换码快照/)
  assert.match(text, /图鉴/)
})

test("linkListCard escapes titles and renders links", () => {
  const html = linkListCard({
    title: "测试",
    subtitle: "副标题",
    items: [{ title: "<script>alert(1)</script>", subtitle: "内容", url: "https://example.com/x" }]
  })
  assert.doesNotMatch(html, /<script>alert/)
  assert.match(html, /https:\/\/example\.com\/x/)
  assert.match(linkListText({ title: "测试", items: [{ title: "A", url: "u" }] }), /【测试】/)
})
