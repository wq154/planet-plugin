import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

test("mys.js redeemOne rule does not conflict with pcdk and uses valid genshin path", () => {
  const mysSrc = fs.readFileSync(path.join(ROOT, "apps", "mys.js"), "utf8")
  const ctxSrc = fs.readFileSync(path.join(ROOT, "src", "mys", "context.js"), "utf8")
  // genshin 插件与本插件同级：从 src/mys/context.js 出发需要上三层
  assert.match(ctxSrc, /import\("\.\.\/\.\.\/\.\.\/genshin\/model\/mys\/NoteUser\.js"\)/)
  assert.doesNotMatch(mysSrc, /genshin\/model/)

  const ruleMatch = mysSrc.match(/rule\("([^"]+)"\),\s*fnc:\s*"redeemOne"/)
  assert.ok(ruleMatch, "redeemOne rule should exist")
  const body = ruleMatch[1].replace(/\\\\/g, "\\")
  const prefix = String.raw`^(?:p(?![A-Za-z])|P(?![A-Za-z])|planet(?![A-Za-z])|Planet(?![A-Za-z])|#星布谷地|#星布|#星谷|#杏鲍菇)`
  const re = new RegExp(`${prefix}\\s*${body}`)

  assert.equal(re.test("p兑换 ABC123"), true)
  assert.equal(re.test("p cdk-u ABC123"), true)
  assert.equal(re.test("#星布cdk-u ABC123"), true)
  assert.equal(re.test("p cdk"), false)
  assert.equal(re.test("p cdk ABC123"), false)
  assert.equal(re.test("#星布cdk ABC123"), false)

  const unbindBlock = mysSrc.match(/async unbindCookie\(e\)\s*\{[\s\S]*?\}/)
  assert.ok(unbindBlock && unbindBlock[0].includes("if (!this.enabled) return false"))
})

test("sync scripts report non-zero exit code when all fetches fail", () => {
  const syncDataSrc = fs.readFileSync(path.join(ROOT, "scripts", "sync-data.mjs"), "utf8")
  assert.match(syncDataSrc, /if \(!DRY && okCount > 0\)/)
  assert.match(syncDataSrc, /if \(okCount === 0 && failCount > 0\)\s*\{\s*process\.exitCode = 1/)

  const mpSrc = fs.readFileSync(path.join(ROOT, "scripts", "sync-maapetit.mjs"), "utf8")
  assert.match(mpSrc, /if \(!DRY && ok > 0\)/)
  assert.match(mpSrc, /if \(ok === 0 && failed > 0\)/)
  assert.match(mpSrc, /process\.exitCode = 1/)
})

test("apps/sync.js guards runSync against concurrent execution", () => {
  const syncSrc = fs.readFileSync(path.join(ROOT, "apps", "sync.js"), "utf8")
  assert.match(syncSrc, /let syncInflight = null/)
  assert.match(syncSrc, /if \(syncInflight\) return syncInflight/)
  assert.match(syncSrc, /if \(syncInflight\) return e\.reply\(/)
})
