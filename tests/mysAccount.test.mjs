import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { rolesByCookie } from "../src/mys/account.js"
import { bizOfRegion, deviceIdOf, fetchPlanetAll } from "../src/mys/hygApi.js"
import { APP_VERSION } from "../src/mys/constants.js"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

/** 临时替换 fetch */
async function withFetch(impl, fn) {
  const old = globalThis.fetch
  globalThis.fetch = impl
  try {
    return await fn()
  } finally {
    globalThis.fetch = old
  }
}
const json = (obj) => ({ ok: true, status: 200, text: async () => JSON.stringify(obj), json: async () => obj })

test("rolesByCookie keeps nickname", async () => {
  const roles = await withFetch(
    async () =>
      json({
        retcode: 0,
        data: { list: [{ game_biz: "hyg_cn", region: "prod_gf_cn", game_uid: "123456", nickname: "小星", level: 5 }] }
      }),
    () => rolesByCookie("ltuid=10001; ltoken=x")
  )
  assert.equal(roles[0].nickname, "小星")
  assert.equal(roles[0].uid, "123456")
})

test("bizOfRegion maps region to game_biz", () => {
  assert.equal(bizOfRegion("prod_gf_cn"), "hyg_cn")
  assert.equal(bizOfRegion("prod_qd_cn"), "hyg_cn")
  assert.equal(bizOfRegion("prod_gf_us"), "hyg_global")
  assert.equal(bizOfRegion("prod_gf_jp"), "hyg_global")
  assert.equal(bizOfRegion(undefined), "hyg_cn")
})

test("deviceIdOf is stable per account and differs across accounts", () => {
  const a = deviceIdOf("ltuid=10001; ltoken=aaa")
  assert.match(a, /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/)
  assert.equal(a, deviceIdOf("ltuid=10001; ltoken=bbb"))
  assert.notEqual(a, deviceIdOf("ltuid=10002; ltoken=aaa"))
  assert.notEqual(a, "cb1987c5-e39a-ede3-8138-fe3f50cbb8c3")
})

test("fetchPlanetAll reports loginExpired when cookie is invalid", async () => {
  const r = await withFetch(
    async () => json({ retcode: -100, message: "请先登录" }),
    () => fetchPlanetAll("ltuid=10001; ltoken=bad", "123456", "prod_gf_cn", "10001")
  )
  assert.equal(r.index, null)
  assert.equal(r.roleInfo, null)
  assert.equal(r.card, null)
  assert.equal(r.loginExpired, true)
})

test("fetchPlanetAll is not marked loginExpired on non-login failures", async () => {
  const r = await withFetch(
    async () => json({ retcode: -500, message: "busy" }),
    () => fetchPlanetAll("ltuid=10001; ltoken=x", "123456", "prod_gf_cn", "10001")
  )
  assert.equal(r.loginExpired, false)
  assert.ok(r.errors.length > 0)
})

test("bind.json is only read/written in src/mys/context.js", () => {
  for (const f of ["apps/mys.js", "apps/community.js", "src/mys/hygApi.js", "src/mys/marketApi.js"]) {
    const src = fs.readFileSync(path.join(ROOT, f), "utf8")
    assert.doesNotMatch(src, /bind\.json/, `${f} should not touch bind.json`)
  }
  assert.match(fs.readFileSync(path.join(ROOT, "src/mys/context.js"), "utf8"), /bind\.json/)
})

test("APP_VERSION is defined once and not hard-coded elsewhere", () => {
  assert.match(APP_VERSION, /^\d+\.\d+\.\d+$/)
  for (const f of ["src/mys/hygApi.js", "src/mys/marketApi.js"]) {
    const src = fs.readFileSync(path.join(ROOT, f), "utf8")
    assert.doesNotMatch(src, /miHoYoBBS\/\d/, `${f} should use constants.js`)
    assert.doesNotMatch(src, /"2\.\d+\.\d+"/, `${f} should use constants.js`)
  }
})

test("exchangeCdkey no longer hard-codes hyg_cn", () => {
  const src = fs.readFileSync(path.join(ROOT, "src/mys/hygApi.js"), "utf8")
  assert.doesNotMatch(src, /GAME_BIZ_CN/)
  assert.match(src, /bizOfRegion\(region\)/)
})
