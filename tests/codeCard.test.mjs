import test from "node:test"
import assert from "node:assert/strict"
import { codeCard } from "../src/render/codeCard.js"

test("codeCard renders accurate per-source breakdown without mislabeling holyfox", () => {
  const html = codeCard({
    codes: [
      { code: "AAA", reward: "奖励1", source: "实时接口" },
      { code: "BBB", reward: "奖励2", source: "holyfox" },
      { code: "CCC", reward: "奖励3", source: "holyfox" }
    ],
    instructions: ""
  })
  assert.match(html, /共 3 个（实时接口 1 · holyfox 2）/)
  assert.doesNotMatch(html, /本地快照/)
})

test("codeCard omits empty tip box for empty array or blank instructions", () => {
  const withEmptyArr = codeCard({ codes: [], instructions: [] })
  assert.doesNotMatch(withEmptyArr, /class="tip"/)

  const withEmptyStr = codeCard({ codes: [], instructions: "   " })
  assert.doesNotMatch(withEmptyStr, /class="tip"/)

  const withStr = codeCard({ codes: [], instructions: "第一步\n第二步" })
  assert.match(withStr, /<div class="tip">第一步<br>第二步<\/div>/)

  const withArr = codeCard({ codes: [], instructions: ["第一步", "", "第二步"] })
  assert.match(withArr, /<div class="tip">第一步<br>第二步<\/div>/)
})
