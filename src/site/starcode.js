import fs from "node:fs"
import path from "node:path"
import { pluginRoot } from "../config/config.js"

/**
 * 星空码绑定
 * 星空码是游戏内的分享码，米游社接口不返回，只能由玩家手动填写。
 * 发布类指令需要它。
 */
const FILE = path.join(pluginRoot, "data", "starcode.json")

function readAll() {
  try {
    return JSON.parse(fs.readFileSync(FILE, "utf8")) || {}
  } catch {
    return {}
  }
}

function writeAll(db) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true })
  fs.writeFileSync(FILE, JSON.stringify(db, null, 1), "utf8")
}

/** 星空码格式：8 位大写字母数字 */
export function isValidStarCode(code) {
  return /^[A-Z0-9]{6,12}$/.test(String(code || "").trim().toUpperCase())
}

export function getStarCode(qq) {
  const rec = readAll()[String(qq)]
  return rec?.starCode ? rec : null
}

export function setStarCode(qq, starCode, gameName = "", uid = "") {
  const db = readAll()
  db[String(qq)] = {
    starCode: String(starCode).trim().toUpperCase(),
    gameName: String(gameName || "").trim(),
    uid: String(uid || "").trim(),
    boundAt: new Date().toISOString()
  }
  writeAll(db)
  return db[String(qq)]
}

export function removeStarCode(qq) {
  const db = readAll()
  const had = Boolean(db[String(qq)])
  delete db[String(qq)]
  writeAll(db)
  return had
}
