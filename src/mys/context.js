import fs from "node:fs"
import path from "node:path"
import { pluginRoot } from "../config/config.js"
import { cookiesForUser, rolesByCookie, HYG_BIZ, ltuidOf } from "./account.js"

const BIND_FILE = path.join(pluginRoot, "data", "bind.json")

/** p绑定ck 的记录 */
export function boundRecord(qq) {
  try {
    const db = JSON.parse(fs.readFileSync(BIND_FILE, "utf8"))
    return db[String(qq)] || null
  } catch {
    return null
  }
}

/**
 * 解析当前 QQ 可用的星布谷地账号
 *   1. p绑定ck 的记录
 *   2. 本机 Yunzai 已绑定账号里第一个星布谷地角色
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

  for (const c of cookiesForUser(String(qq))) {
    try {
      const roles = await rolesByCookie(c.ck)
      const hyg = roles.filter((r) => HYG_BIZ.has(r.biz))
      if (hyg.length) {
        return { ck: c.ck, ltuid: c.ltuid || ltuidOf(c.ck), uid: hyg[0].uid, region: hyg[0].region, nickname: hyg[0].nickname || "" }
      }
    } catch {
      /* 换下一个 */
    }
  }
  return null
}
