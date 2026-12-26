import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { buildRawUrl, fetchMaaFile } from "../scripts/sync-maapetit.mjs"
import { createTtlCache } from "../src/site/api.js"
import {
  cacheKeyFor,
  ensureCachedImage,
  pruneImageCache,
  localizeHtmlImages
} from "../src/render/imageCache.js"

test("buildRawUrl formats direct, prefix proxy, and template proxy URLs", () => {
  const p = "resource/data/cuisine_recipes.json"
  assert.equal(
    buildRawUrl(p, ""),
    "https://raw.githubusercontent.com/architect9331/MaaPetit/main/resource/data/cuisine_recipes.json"
  )
  assert.equal(
    buildRawUrl(p, "https://ghproxy.net/"),
    "https://ghproxy.net/https://raw.githubusercontent.com/architect9331/MaaPetit/main/resource/data/cuisine_recipes.json"
  )
  assert.equal(
    buildRawUrl(p, "https://mirror.example/fetch?u={url}"),
    "https://mirror.example/fetch?u=https://raw.githubusercontent.com/architect9331/MaaPetit/main/resource/data/cuisine_recipes.json"
  )
})

test("fetchMaaFile prefers raw.githubusercontent.com with If-None-Match 304", async () => {
  const calls = []
  const mockFetch = async (url, init) => {
    calls.push({ url, headers: init?.headers || {} })
    return {
      status: 304,
      ok: false,
      headers: new Headers({ etag: '"v2-etag"' }),
      text: async () => ""
    }
  }

  const res = await fetchMaaFile("resource/data/cuisine_recipes.json", {
    etag: '"v1-etag"',
    fetchImpl: mockFetch,
    retries: 0
  })

  assert.equal(calls.length, 1)
  assert.match(calls[0].url, /^https:\/\/raw\.githubusercontent\.com\//)
  assert.equal(calls[0].headers["If-None-Match"], '"v1-etag"')
  assert.equal(res.notModified, true)
  assert.equal(res.etag, '"v2-etag"')
})

test("fetchMaaFile falls back to GitHub API base64 when raw fails", async () => {
  const calls = []
  const payload = JSON.stringify({ hello: "petit" })
  const mockFetch = async (url) => {
    calls.push(url)
    if (url.includes("raw.githubusercontent.com")) {
      throw new Error("raw timeout")
    }
    return {
      status: 200,
      ok: true,
      headers: new Headers({ etag: '"api-etag"' }),
      text: async () => JSON.stringify({ content: Buffer.from(payload, "utf8").toString("base64") })
    }
  }

  const res = await fetchMaaFile("resource/data/cuisine_recipes.json", {
    fetchImpl: mockFetch,
    retries: 0
  })

  assert.equal(calls.length, 2)
  assert.match(calls[0], /raw\.githubusercontent\.com/)
  assert.match(calls[1], /api\.github\.com\/repos\/architect9331\/MaaPetit\/contents/)
  assert.equal(res.notModified, false)
  assert.equal(res.text, payload)
  assert.equal(res.etag, '"api-etag"')
})

test("createTtlCache supports TTL hit, inflight dedup, stale-on-error, and expiry", async () => {
  let clock = 1000
  const cache = createTtlCache({ maxEntries: 2, staleMaxMs: 5000, now: () => clock })

  // 1. 并发去重（同时发起 3 个同 key 请求，只调用 loader 1 次）
  let loads = 0
  const loader = async () => {
    loads++
    await new Promise((r) => setTimeout(r, 15))
    return { v: loads }
  }
  const [a, b, c] = await Promise.all([
    cache.getOrFetch("k1", 1000, loader),
    cache.getOrFetch("k1", 1000, loader),
    cache.getOrFetch("k1", 1000, loader)
  ])
  assert.equal(loads, 1)
  assert.deepEqual(a, { v: 1 })
  assert.deepEqual(b, { v: 1 })
  assert.deepEqual(c, { v: 1 })

  // 2. TTL 内命中缓存
  clock += 500
  const hit = await cache.getOrFetch("k1", 1000, loader)
  assert.equal(loads, 1)
  assert.deepEqual(hit, { v: 1 })

  // 3. TTL 过期后上游报错 -> 在 staleMaxMs 内回退旧数据
  clock += 1000 // total elapsed = 1500 (> 1000 ttl, <= 5000 staleMaxMs)
  const stale = await cache.getOrFetch("k1", 1000, async () => {
    throw new Error("502 Bad Gateway")
  })
  assert.deepEqual(stale, { v: 1 })

  // 4. 超过 staleMaxMs 后报错 -> 正常抛出异常
  clock += 6000
  await assert.rejects(
    () =>
      cache.getOrFetch("k1", 1000, async () => {
        throw new Error("site down")
      }),
    /site down/
  )

  // 5. maxEntries 容量上限淘汰
  await cache.getOrFetch("k2", 1000, async () => 2)
  await cache.getOrFetch("k3", 1000, async () => 3)
  assert.equal(cache.size(), 2)
})

test("imageCache caches valid images locally, rejects non-images, and prunes cleanly", async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "planet-img-cache-"))
  try {
    assert.match(cacheKeyFor("https://img5.i7f.cn/a/b/fish.png?v=1"), /^[a-f0-9]{32}\.png$/)
    assert.match(cacheKeyFor("https://img5.i7f.cn/icon/noext"), /^[a-f0-9]{32}\.img$/)

    const fakePng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4])
    let fetchCount = 0
    const mockFetch = async (url) => {
      fetchCount++
      if (url.includes("html-err")) {
        return {
          ok: true,
          status: 200,
          headers: new Headers({ "content-type": "text/html; charset=utf-8" }),
          arrayBuffer: async () => Buffer.from("<html>blocked</html>")
        }
      }
      if (url.includes("broken")) {
        return { ok: false, status: 404, headers: new Headers(), arrayBuffer: async () => new ArrayBuffer(0) }
      }
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "image/png" }),
        arrayBuffer: async () => fakePng
      }
    }

    // 首次拉取落盘
    const url1 = "https://img5.i7f.cn/dish/salad.png"
    const r1 = await ensureCachedImage(url1, { cacheDir: tmpDir, fetchImpl: mockFetch })
    assert.equal(r1.ok, true)
    assert.equal(r1.cached, false)
    assert.equal(fetchCount, 1)

    // 二次命中本地缓存（零网络请求）
    const r2 = await ensureCachedImage(url1, { cacheDir: tmpDir, fetchImpl: mockFetch })
    assert.equal(r2.ok, true)
    assert.equal(r2.cached, true)
    assert.equal(r2.path, r1.path)
    assert.equal(fetchCount, 1)

    // 拒绝非图片 Content-Type 和 404
    const badCt = await ensureCachedImage("https://img5.i7f.cn/html-err.png", { cacheDir: tmpDir, fetchImpl: mockFetch })
    assert.equal(badCt.ok, false)
    const bad404 = await ensureCachedImage("https://img5.i7f.cn/broken.png", { cacheDir: tmpDir, fetchImpl: mockFetch })
    assert.equal(bad404.ok, false)

    // localizeHtmlImages 替换成功的 http(s) 图片为 file://，保留失败链和已有 file://
    const html = `<div class="a"><img src="${url1}" alt=""><img src="https://img5.i7f.cn/broken.png"><img src="https://img5.i7f.cn/a.png?x=1&amp;y=2"><img src="file:///already.png"></div>`
    const out = await localizeHtmlImages(html, { cacheDir: tmpDir, fetchImpl: mockFetch, skipPrune: true })
    assert.match(out, /src="file:\/\/[^"]+\.png"/)
    assert.ok(out.includes('src="https://img5.i7f.cn/broken.png"'))
    assert.ok(out.includes('src="file:///already.png"'))
    const fileMatch = out.match(/src="(file:\/\/[^"]+)"/)
    assert.ok(fileMatch)
    const stat = await fs.stat(fileURLToPath(fileMatch[1]))
    assert.equal(stat.size, fakePng.length)

    // pruneImageCache 按上限淘汰最旧文件
    await ensureCachedImage("https://img5.i7f.cn/extra-1.png", { cacheDir: tmpDir, fetchImpl: mockFetch })
    await ensureCachedImage("https://img5.i7f.cn/extra-2.png", { cacheDir: tmpDir, fetchImpl: mockFetch })
    const pruned = await pruneImageCache(tmpDir, { maxFiles: 2, maxBytes: 1024 * 1024 })
    assert.ok(pruned.removed >= 2)
    assert.equal(pruned.kept, 2)
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true })
  }
})
