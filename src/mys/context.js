import fs from "node:fs"
import path from "node:path"
import { pluginRoot } from "../config/config.js"
import { cookiesForUser, localCookies, rolesByCookie, HYG_BIZ, ltuidOf } from "./account.js"

/**
 * 账号上下文：bind.json 读写 + 「当前 QQ 用哪个米游社账号」的统一解析。
 * apps/ 下不再各自读写 bind.json。
 */
const BIND_FILE = path.join(pluginRoot, "data", "bind.json")

export function loadBind() {
  try {
    return JSON.parse(fs.readFileSync(BIND_FILE, "utf8")) || {}
  } catch {
    return {}
  }
}

export function saveBind(db) {
  fs.mkdirSync(path.dirname(BIND_FILE), { recursive: true })
  fs.writeFileSync(BIND_FILE, JSON.stringify(db, null, 2), "utf8")
}

/** p绑定ck 的记录 */
export function boundRecord(qq) {
  return loadBind()[String(qq)] || null
}

/** 保存一条绑定记录（p绑定ck） */
export function setBoundRecord(qq, { ck, role }) {
  const db = loadBind()
  db[String(qq)] = {
    ck,
    ltuid: ltuidOf(ck),
    uid: role.uid,
    region: role.region,
    regionName: role.regionName,
    nickname: role.nickname || "",
    boundAt: new Date().toISOString()
  }
  saveBind(db)
  return db[String(qq)]
}

/** 解绑，返回是否真的删掉了记录 */
export function removeBoundRecord(qq) {
  const db = loadBind()
  const k = String(qq)
  if (!db[k]) return false
  delete db[k]
  saveBind(db)
  return true
}

/**
 * 读 genshin 插件里已选的星布谷地角色 UID
 * genshin 的 mys 体系用 gameKey = "pet" 表示星布谷地。
 * 本地 genshin 若还没支持 pet，gameKey("pet") 不等于 "pet"，直接返回 ""。
 */
export async function genshinPetUid(qq) {
  try {
    // 本文件位于 plugins/planet-plugin/src/mys/，genshin 与本插件同级
    const { default: NoteUser } = await import("../../../genshin/model/mys/NoteUser.js")
    const user = await NoteUser?.create?.(qq)
    if (!user || typeof user.gameKey !== "function") return ""
    if (user.gameKey("pet") !== "pet") return ""
    const uid = String(user.getGameDs?.("pet")?.uid ?? user.getUid?.("pet") ?? "").trim()
    return /^\d+$/.test(uid) && !/^0+$/.test(uid) ? uid : ""
  } catch {
    return ""
  }
}

/**
 * 解析当前 QQ 可用的星布谷地账号
 *   1. p绑定ck 的记录
 *   2. 本机 Yunzai 已绑定账号里的星布谷地角色（genshin 插件已选的优先，否则取第一个）
 * @returns {Promise<{ck,ltuid,uid,region,nickname}|null>}
 */
export async function resolveHygAccount(qq) {
  const rec = boundRecord(qq)
  if (rec?.ck) {
    return {
      ck: rec.ck,
      ltuid: rec.ltuid || ltuidOf(rec.ck),
      uid: rec.uid,
      region: rec.region || "prod_gf_cn",
      nickname: rec.nickname || ""
    }
  }

  const own = cookiesForUser(String(qq))
  if (!own.length) return null

  const preferred = await genshinPetUid(String(qq))
  let fallback = null
  for (const c of own) {
    try {
      const roles = await rolesByCookie(c.ck)
      const hyg = roles.filter((r) => HYG_BIZ.has(r.biz))
      if (!hyg.length) continue
      const hit = preferred ? hyg.find((r) => r.uid === preferred) : null
      const pick = hit || hyg[0]
      const acc = { ck: c.ck, ltuid: c.ltuid || ltuidOf(c.ck), uid: pick.uid, region: pick.region, nickname: pick.nickname || "" }
      if (hit) return acc
      if (!fallback) fallback = acc
    } catch {
      /* 换下一个 */
    }
  }
  return fallback
}

/**
 * 在本机全部 cookie 里按 UID 找别人的星布谷地账号。
 * 会逐个用他人 Cookie 发请求，只应在配置 query.others 开启时使用。
 */
export async function findAccountByUid(cfg, uid, { max = 40 } = {}) {
  for (const c of localCookies(cfg, { max })) {
    try {
      const roles = await rolesByCookie(c.ck)
      const hit = roles.filter((r) => HYG_BIZ.has(r.biz)).find((r) => r.uid === uid)
      if (hit) return { ck: c.ck, ltuid: c.ltuid, uid: hit.uid, region: hit.region, nickname: hit.nickname || "" }
    } catch {
      /* 继续 */
    }
  }
  return null
}
