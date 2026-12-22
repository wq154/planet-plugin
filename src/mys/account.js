import fs from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"
import YAML from "yaml"

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36"
const BIND_URL = "https://api-takumi.mihoyo.com/binding/api/getUserGameRolesByCookie"

/** 星布谷地的 game_biz（2026-12-05 用本地账号实测确认） */
export const HYG_BIZ = new Set(["hyg_cn", "hyg_global"])
export const HYG_NAME = "星布谷地"

/** 从 cookie 字符串里取 ltuid */
export function ltuidOf(ck) {
  const m = String(ck || "").match(/(?:ltuid|account_id|stuid)=(\d{4,12})/)
  return m ? m[1] : ""
}

/**
 * 用 cookie 查这个米游社账号绑定的全部游戏角色
 * @returns {Promise<Array<{gameName:string, biz:string, region:string, regionName:string, uid:string, level:number}>>}
 */
export async function rolesByCookie(ck, { timeout = 15000 } = {}) {
  const ac = new AbortController()
  const timer = setTimeout(() => ac.abort(), timeout)
  try {
    const r = await fetch(BIND_URL, { method: "GET", headers: { Cookie: ck, "User-Agent": UA }, signal: ac.signal })
    const j = await r.json()
    if (j?.retcode !== 0) {
      const err = new Error(j?.message || `retcode ${j?.retcode}`)
      err.retcode = j?.retcode
      throw err
    }
    return (j.data?.list || []).map((g) => ({
      gameName: g.game_name || "",
      nickname: g.nickname || "",
      biz: g.game_biz || "",
      region: g.region || "",
      regionName: g.region_name || "",
      uid: String(g.game_uid || ""),
      level: g.level ?? null
    }))
  } finally {
    clearTimeout(timer)
  }
}

/** 读一个 cookie 文件（支持纯 cookie 字符串、单行文本、YAML 映射） */
export function cookieFromFile(file) {
  const text = fs.readFileSync(file, "utf8")
  if (/ltoken=|stoken=|cookie_token=/.test(text) && !text.includes(":")) return text.trim()
  try {
    const doc = YAML.parse(text)
    const out = []
    const walk = (v) => {
      if (!v) return
      if (typeof v === "string" && /ltoken=|stoken=/.test(v)) out.push(v.trim())
      else if (Array.isArray(v)) v.forEach(walk)
      else if (typeof v === "object") {
        if (v.ltoken || v.stoken) {
          const ltuid = v.ltuid || v.stuid || v.uid
          if (ltuid) {
            out.push(
              [`ltuid=${ltuid}`, `account_id=${ltuid}`, v.ltoken ? `ltoken=${v.ltoken}` : "", v.stoken ? `stoken=${v.stoken}` : "", v.cookie_token ? `cookie_token=${v.cookie_token}` : "", v.mid ? `mid=${v.mid}` : ""]
                .filter(Boolean)
                .join("; ")
            )
          }
        }
        Object.values(v).forEach(walk)
      }
    }
    walk(doc)
    if (out.length) return out[0]
  } catch {
    /* 不是 YAML 就按纯文本处理 */
  }
  return text.trim()
}

/**
 * 收集本机可用的米游社 cookie
 * 顺序：Yunzai 数据库（MysUsers.ck，最完整，含 cookie_token）→ 配置 → 兼容 xiaoyao 的 yaml 目录
 * 不打印任何 cookie 内容。
 */
export function localCookies(cfg, { max = 12 } = {}) {
  const list = []
  const push = (ck, source) => {
    const key = ltuidOf(ck)
    if (!key || list.some((x) => x.ltuid === key)) return
    list.push({ ck, ltuid: key, source })
  }

  // 1) Yunzai 数据库
  const dbFile = path.join(process.cwd(), "data", "db", "data.db")
  try {
    if (fs.existsSync(dbFile)) {
      const { DatabaseSync } = require_node_sqlite()
      const db = new DatabaseSync(dbFile, { readOnly: true })
      const rows = db.prepare("select ltuid, ck from MysUsers where ck is not null and length(ck) > 20").all()
      db.close()
      for (const r of rows) if (list.length < max) push(String(r.ck), `db:${r.ltuid}`)
    }
  } catch {
    /* 没有 node:sqlite 或库读不了就跳过 */
  }

  // 2) 配置
  const mys = cfg?.mys || {}
  if (list.length < max && mys.cookie) push(mys.cookie, "config")
  if (list.length < max && mys.cookieFile && fs.existsSync(mys.cookieFile)) push(cookieFromFile(mys.cookieFile), path.basename(mys.cookieFile))

  // 3) yaml 目录（兜底）
  const dirs = [mys.cookieDir, path.join(process.cwd(), "plugins", "xiaoyao-cvs-plugin", "data", "yaml")].filter(Boolean)
  for (const dir of dirs) {
    if (list.length >= max) break
    let files = []
    try {
      files = fs.readdirSync(dir).filter((f) => f.endsWith(".yaml"))
    } catch {
      continue
    }
    for (const f of files) {
      if (list.length >= max) break
      try {
        const ck = cookieFromFile(path.join(dir, f))
        if (ck) push(ck, `xiaoyao:${f}`)
      } catch {
        /* 忽略坏文件 */
      }
    }
  }
  return list.slice(0, max)
}

/** 延迟加载 node:sqlite（Node 22+），不可用时抛错由调用方兜底 */
function require_node_sqlite() {
  // 用同步 require 语义：ESM 里通过 createRequire
  if (!require_node_sqlite.cached) {
    require_node_sqlite.cached = createRequire(import.meta.url)("node:sqlite")
  }
  return require_node_sqlite.cached
}

/**
 * 取「这个 QQ 自己绑定的」米游社 cookie
 * 通过 Yunzai 的 Users.ltuids → MysUsers.ck 建立 QQ 与 cookie 的对应，
 * 避免自动探测时抓到别人账号的数据。
 * @param {string|number} qq QQ 号
 * @returns {Array<{ck:string, ltuid:string}>}
 */
export function cookiesForUser(qq) {
  const id = String(qq || "")
  if (!id) return []
  const dbFile = path.join(process.cwd(), "data", "db", "data.db")
  if (!fs.existsSync(dbFile)) return []
  let db
  try {
    const { DatabaseSync } = require_node_sqlite()
    db = new DatabaseSync(dbFile, { readOnly: true })
    const u = db.prepare("select ltuids from Users where id = ?").get(id)
    if (!u?.ltuids) return []
    const ltuids = String(u.ltuids)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
    const out = []
    for (const lt of ltuids) {
      const row = db.prepare("select ck from MysUsers where ltuid = ?").get(Number(lt) || lt)
      if (row?.ck) out.push({ ck: String(row.ck), ltuid: lt })
    }
    return out
  } catch {
    return []
  } finally {
    try {
      db?.close()
    } catch {
      /* ignore */
    }
  }
}

/** 在本地 cookie 里找第一个绑定了星布谷地的账号 */
export async function findPlanetAccount(cfg, { onProbe } = {}) {
  const candidates = localCookies(cfg)
  const errors = []
  for (const c of candidates) {
    try {
      onProbe?.(c)
      const roles = await rolesByCookie(c.ck)
      const hit = roles.find((r) => HYG_BIZ.has(r.biz))
      if (hit) return { ok: true, ltuid: c.ltuid, source: c.source, role: hit, roles }
    } catch (err) {
      errors.push(`${c.ltuid}: ${err.message}`)
    }
  }
  return { ok: false, errors, tried: candidates.length }
}
