import test from "node:test"
import assert from "node:assert/strict"
import { shopGalleryCard, priceCard } from "../src/render/communityCard.js"
import { marketPriceCard, marketShopCard, myMarketCard } from "../src/render/marketCard.js"

test("shop gallery renders category sections with four-column item cards and prices", () => {
  const html = shopGalleryCard([
    {
      code: "GNZD8JHK",
      author: "禾夏星球",
      items: [
        { name: "黑色贝雷帽", count: 1, category: "服饰", price: 230, icon: "" },
        { name: "棕色保暖手套", count: 1, category: "服饰", price: 180, icon: "" },
        { name: "得闲扁舟", count: 1, category: "家具", price: 620, icon: "" }
      ]
    }
  ])
  assert.match(html, /class="st-block"/)
  assert.match(html, /class="st-grid"/)
  assert.match(html, /服饰/)
  assert.match(html, /家具/)
  assert.match(html, /230/)
  assert.match(html, /GNZD8JHK/)
})

test("price card uses the market price layout with four-column grid", () => {
  const html = priceCard([
    { related_name: "小麦", related_value: 8 },
    { related_name: "番茄", related_value: 27 }
  ])
  assert.match(html, /菜市收购价/)
  assert.match(html, /class="st-grid"/)
  assert.match(html, /小麦/)
  assert.match(html, /27/)
})

test("my shop uses store header and category sections", () => {
  const html = myMarketCard({
    player: { nickname: "测试玩家", uid: "12345" },
    crops: [{ name: "卷心菜", price: 128, icon: "" }],
    seeds: [{ name: "卷心菜种子", price: 24, count: 3, icon: "" }],
    goods: [{ name: "红橡木软垫单人椅", price: 1280, count: 2, icon: "" }],
    countdown: { crop: 3600, seed: 7200, goods: 7200 },
    visitCode: "GNZD8JHK"
  })
  assert.match(html, /格连商店/)
  assert.match(html, /星空码/)
  assert.match(html, /GNZD8JHK/)
  assert.match(html, /菜市收购价/)
  assert.match(html, /种子铺/)
  assert.match(html, /class="st-grid"/)
})

test("official market cards also use the store layout", () => {
  const home = {
    player: { nickname: "测试星球" },
    crops: [{ name: "卷心菜", price: 128, icon: "" }],
    goods: [{ name: "木桌", price: 300, count: 2, icon: "" }],
    visitCode: "ABC12345"
  }
  assert.match(marketPriceCard(home), /菜市收购价/)
  assert.match(marketPriceCard(home), /class="st-grid"/)
  assert.match(marketShopCard(home), /格连商店/)
  assert.match(marketShopCard(home), /ABC12345/)
})


test("my shop shows goods heading once and only one footer", () => {
  const html = myMarketCard({
    player: { nickname: "测试玩家", uid: "12345" },
    crops: [],
    seeds: [],
    goods: [{ name: "红橡木软垫单人椅", price: 1280, count: 2, icon: "" }],
    countdown: { crop: 3600, seed: 7200, goods: 7200 },
    visitCode: "GNZD8JHK"
  })
  assert.match(html, /上架货物/)
  assert.match(html, /上架 1 件/)
  assert.equal((html.match(/Created By/g) || []).length, 1)
})
