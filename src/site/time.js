/**
 * 东八区（UTC+8）日期工具
 * 游戏与站点都按北京时间运转，不能直接用 toISOString()（那是 UTC 日期，北京时间 0～8 点会差一天）。
 */
const CST_OFFSET = 8 * 3600 * 1000
const GAME_DAY_OFFSET = 6 * 3600 * 1000

/** 东八区日历日期 YYYY-MM-DD */
export function cstDate(now = Date.now()) {
  return new Date(Number(now) + CST_OFFSET).toISOString().slice(0, 10)
}

/** 游戏日：北京时间每天 06:00 刷新，所以 06:00 前仍算前一天 */
export function gameDay(now = Date.now()) {
  return new Date(Number(now) + CST_OFFSET - GAME_DAY_OFFSET).toISOString().slice(0, 10)
}

/** 兑换码是否已过期：expires 为空表示长期有效，当天仍可用 */
export function isExpired(expires, now = Date.now()) {
  const d = String(expires || "").trim().slice(0, 10)
  return Boolean(d) && d < cstDate(now)
}
