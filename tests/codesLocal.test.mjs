import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { allCodes, rememberLocalCode, forgetLocalCode, readLocalCodes } from "../src/codex/store.js"

function withTempFile(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "planet-codes-"))
  const file = path.join(dir, "codes-local.json")
  try {
    return fn(file)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

test("rememberLocalCode adds a newly redeemed code to allCodes", () => {
  withTempFile((file) => {
    assert.ok(!allCodes(file).some((c) => c.code === "NEWCODE123"))
    rememberLocalCode("NEWCODE123", { reward: "测试奖励", note: "本地兑换成功收录" }, file)
    const hit = allCodes(file).find((c) => c.code === "NEWCODE123")
    assert.ok(hit)
    assert.equal(hit.reward, "测试奖励")
    assert.equal(hit.source, "本地收录")
    assert.equal(readLocalCodes(file).added.NEWCODE123.note, "本地兑换成功收录")
  })
})

test("forgetLocalCode removes an expired code from the merged list", () => {
  withTempFile((file) => {
    assert.ok(allCodes(file).some((c) => c.code === "XBGDGOGO"))
    forgetLocalCode("XBGDGOGO", file)
    assert.ok(!allCodes(file).some((c) => c.code === "XBGDGOGO"))
    assert.ok(readLocalCodes(file).removed.includes("XBGDGOGO"))
  })
})

test("a previously removed code can be re-added after a successful redeem", () => {
  withTempFile((file) => {
    forgetLocalCode("XBGDGOGO", file)
    assert.ok(!allCodes(file).some((c) => c.code === "XBGDGOGO"))
    rememberLocalCode("XBGDGOGO", { reward: "重新收录", source: "xinggu 快照" }, file)
    const hit = allCodes(file).find((c) => c.code === "XBGDGOGO")
    assert.ok(hit)
    assert.equal(hit.reward, "重新收录")
    assert.ok(!readLocalCodes(file).removed.includes("XBGDGOGO"))
  })
})
