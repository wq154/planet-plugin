import fs from "node:fs"
import path from "node:path"
import { pluginRoot } from "../config/config.js"
import { gameDay } from "../site/time.js"

const DEFAULT_FILE = path.join(pluginRoot, "data", "daily.json")
const KEEP_DAYS = 7
const CST_OFFSET = 8 * 3600 * 1000
const RESET_HOUR_MS = 6 * 3600 * 1000
const DAY_MS = 24 * 3600 * 1000

/** 分组元信息 */
export const DAILY_GROUPS = [
  { id: "farming", title: "星球种植与采集", icon: "🌱" },
  { id: "explore", title: "探索与收集", icon: "🐟" },
  { id: "market", title: "街市与商店", icon: "🛒" },
  { id: "mys", title: "米游社福利", icon: "🌐" },
  { id: "neighbors", title: "友邻好感", icon: "💛" },
  { id: "custom", title: "自定义日常", icon: "✨" }
]

/** 内置默认日常模板 */
export const DEFAULT_TASKS = [
  { id: "farm", name: "种田", group: "farming", aliases: ["浇水", "种地", "农田", "收菜"] },
  { id: "flower", name: "养花", group: "farming", aliases: ["浇花", "种花", "杂交", "花卉"] },
  { id: "compost", name: "堆肥", group: "farming", aliases: ["肥料", "堆肥箱"] },
  { id: "chop", name: "砍树", group: "farming", aliases: ["伐木", "木头"] },
  { id: "mine", name: "挖矿", group: "farming", aliases: ["采矿", "敲矿", "矿石"] },
  { id: "mound", name: "土堆", group: "farming", aliases: ["挖土堆", "刨土"] },
  { id: "snow", name: "雪堆", group: "farming", aliases: ["铲雪堆", "铲雪"] },

  { id: "gold_fish_fresh", name: "淡水金鱼影", group: "explore", aliases: ["淡水金鱼", "淡水鱼", "淡水金色鱼影"] },
  { id: "gold_fish_sea", name: "海水金鱼影", group: "explore", aliases: ["海水金鱼", "海水鱼", "海水金色鱼影"] },
  { id: "starsea", name: "星海探索", group: "explore", aliases: ["星海", "探索", "出海"] },
  { id: "museum_quiz", name: "万象馆答题", group: "explore", aliases: ["答题", "万象馆", "问答"] },

  { id: "daily_social", name: "每日交游", group: "market", aliases: ["交游", "星空街市", "街市交游"] },
  { id: "jelly", name: "街市果冻", group: "market", aliases: ["果冻", "街乐果冻"] },
  { id: "luomi_tv", name: "电视购", group: "market", aliases: ["洛米电视购", "洛米"] },
  { id: "wheel", name: "免费魔术券", group: "market", aliases: ["礼帽魔术券", "魔术券", "转盘", "转盘卡", "免费转盘卡", "大转盘"] },
  { id: "aqibao", name: "赛季阿奇宝", group: "market", aliases: ["阿奇宝", "赛季"] },
  { id: "glenn_shop", name: "格连商店", group: "market", aliases: ["商店", "逛商店", "格连"] },

  { id: "mys_sign", name: "米游社签到", group: "mys", aliases: ["签到", "社区签到"], autoSyncKey: "mys_sign" }
]

const FALLBACK_NEIGHBOR_TASK = {
  id: "neighbor_affinity",
  name: "友邻好感",
  group: "neighbors",
  aliases: ["友邻", "好感", "送礼"]
}

/** 距离下一个北京时间 06:00 的剩余毫秒数 */
export function msUntilNextReset(now = Date.now()) {
  const shifted = Number(now) + CST_OFFSET - RESET_HOUR_MS
  const elapsed = ((shifted % DAY_MS) + DAY_MS) % DAY_MS
  return DAY_MS - elapsed
}

/** 格式化刷新倒计时 */
export function formatResetCountdown(now = Date.now()) {
  const ms = msUntilNextReset(now)
  const totalMin = Math.max(1, Math.ceil(ms / 60000))
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  if (h > 0 && m > 0) return `${h} 小时 ${m} 分`
  if (h > 0) return `${h} 小时`
  return `${m} 分钟`
}

/** 拆分用户输入的多个日常项（空格 / 中英文逗号 / 顿号） */
export function splitTaskTokens(raw) {
  return String(raw || "")
    .split(/[\s,，、;；]+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

function emptyUser() {
  return {
    ignored: [],
    custom: [],
    neighbors: [],
    done: {},
    lastSyncAt: ""
  }
}

function normalizeUser(raw) {
  const u = raw && typeof raw === "object" ? raw : {}
  return {
    ignored: Array.isArray(u.ignored) ? [...new Set(u.ignored.map(String))] : [],
    custom: Array.isArray(u.custom)
      ? u.custom.filter((c) => c && c.id && c.name).map((c) => ({ id: String(c.id), name: String(c.name) }))
      : [],
    neighbors: Array.isArray(u.neighbors)
      ? u.neighbors
          .filter((n) => n && n.name)
          .map((n) => ({
            id: String(n.id || n.name),
            name: String(n.name),
            favorLevel: Number(n.favorLevel || 0)
          }))
      : [],
    done: u.done && typeof u.done === "object" ? u.done : {},
    lastSyncAt: String(u.lastSyncAt || "")
  }
}

/** 按用户状态展开全部可用日常项（含默认 + 友邻 + 自定义） */
export function buildUserTasks(user) {
  const tasks = DEFAULT_TASKS.map((t) => ({ ...t, kind: "default" }))

  if (user.neighbors.length) {
    for (const n of user.neighbors) {
      tasks.push({
        id: `npc:${n.name}`,
        name: n.name,
        group: "neighbors",
        kind: "neighbor",
        favorLevel: n.favorLevel,
        aliases: [`友邻${n.name}`, `${n.name}好感`]
      })
    }
  } else {
    tasks.push({ ...FALLBACK_NEIGHBOR_TASK, kind: "default" })
  }

  for (const c of user.custom) {
    tasks.push({
      id: c.id,
      name: c.name,
      group: "custom",
      kind: "custom",
      aliases: []
    })
  }
  return tasks
}

/** 仅保留最近 KEEP_DAYS 个游戏日的打卡记录 */
function pruneDoneHistory(done, currentDay) {
  const keys = Object.keys(done || {}).filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k))
  const curMs = Date.parse(`${currentDay}T00:00:00Z`)
  const out = {}
  for (const k of keys) {
    const ms = Date.parse(`${k}T00:00:00Z`)
    if (!Number.isFinite(ms) || !Number.isFinite(curMs)) continue
    const diffDays = Math.floor((curMs - ms) / DAY_MS)
    if (diffDays >= 0 && diffDays < KEEP_DAYS) {
      out[k] = done[k]
    }
  }
  return out
}

const normKey = (s) => String(s || "").trim().toLowerCase()

/**
 * 按用户输入词条匹配日常项。
 * 优先级：精确 ID/名称 -> 精确别名 -> 唯一子串命中。
 * 特例：「全部友邻」可一次性命中所有未忽略的友邻好感项。
 */
export function resolveTaskToken(tasks, token, { ignoredSet = new Set(), includeIgnored = false } = {}) {
  const q = normKey(token)
  if (!q) return { status: "miss", token }

  const pool = includeIgnored ? tasks : tasks.filter((t) => !ignoredSet.has(t.id))

  if (q === "全部友邻" || q === "所有友邻") {
    const nbs = pool.filter((t) => t.group === "neighbors")
    return nbs.length ? { status: "hit", tasks: nbs } : { status: "miss", token }
  }

  // 1. 精确 ID 或名称
  const exact = pool.filter((t) => normKey(t.id) === q || normKey(t.name) === q)
  if (exact.length === 1) return { status: "hit", tasks: exact }

  // 2. 精确别名
  const aliasHits = pool.filter((t) => (t.aliases || []).some((a) => normKey(a) === q))
  if (aliasHits.length === 1) return { status: "hit", tasks: aliasHits }
  if (aliasHits.length > 1) return { status: "ambiguous", token, candidates: aliasHits }

  // 3. 名称/别名包含匹配
  const fuzzy = pool.filter(
    (t) => normKey(t.name).includes(q) || (t.aliases || []).some((a) => normKey(a).includes(q))
  )
  if (fuzzy.length === 1) return { status: "hit", tasks: fuzzy }
  if (fuzzy.length > 1) return { status: "ambiguous", token, candidates: fuzzy }

  return { status: "miss", token }
}

/** 创建可注入文件路径的日常清单 Store（便于测试与生产复用） */
export function createDailyStore(filePath = DEFAULT_FILE) {
  function loadAll() {
    try {
      const raw = JSON.parse(fs.readFileSync(filePath, "utf8"))
      return raw && typeof raw === "object" ? raw : {}
    } catch {
      return {}
    }
  }

  function saveAll(db) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true })
    const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2), "utf8")
    fs.renameSync(tmp, filePath)
  }

  function getUser(db, userId) {
    return normalizeUser(db[String(userId)])
  }

  function writeUser(db, userId, user, day) {
    user.done = pruneDoneHistory(user.done, day)
    db[String(userId)] = user
    saveAll(db)
  }

  /** 构建今日日常视图（供卡片渲染与纯文本回退复用） */
  function getView(userId, now = Date.now()) {
    const db = loadAll()
    const user = getUser(db, userId)
    const day = gameDay(now)
    const todayDone = user.done[day] && typeof user.done[day] === "object" ? user.done[day] : {}
    const ignoredSet = new Set(user.ignored)
    const allTasks = buildUserTasks(user)

    const activeTasks = []
    const ignoredTasks = []

    for (const t of allTasks) {
      if (ignoredSet.has(t.id)) {
        ignoredTasks.push({ ...t, ignored: true })
        continue
      }
      const rec = todayDone[t.id] || null
      activeTasks.push({
        ...t,
        done: Boolean(rec),
        source: rec?.source || "",
        doneAt: rec?.at || ""
      })
    }

    const groups = DAILY_GROUPS.map((g) => {
      const items = activeTasks.filter((t) => t.group === g.id)
      const doneCount = items.filter((t) => t.done).length
      return { ...g, items, doneCount, totalCount: items.length }
    }).filter((g) => g.items.length > 0)

    const doneCount = activeTasks.filter((t) => t.done).length
    const totalCount = activeTasks.length

    return {
      userId: String(userId),
      day,
      countdown: formatResetCountdown(now),
      doneCount,
      totalCount,
      allDone: totalCount > 0 && doneCount === totalCount,
      hasSyncedNeighbors: user.neighbors.length > 0,
      lastSyncAt: user.lastSyncAt,
      groups,
      ignoredTasks
    }
  }

  /** 批量标记完成 / 取消完成 */
  function setTasksDone(userId, tokens, doneFlag = true, { now = Date.now(), source = "manual" } = {}) {
    const db = loadAll()
    const user = getUser(db, userId)
    const day = gameDay(now)
    const allTasks = buildUserTasks(user)
    const ignoredSet = new Set(user.ignored)

    const updated = []
    const unchanged = []
    const missed = []
    const ambiguous = []
    const dayMap = { ...(user.done[day] || {}) }
    const seen = new Set()

    for (const tok of tokens) {
      const res = resolveTaskToken(allTasks, tok, { ignoredSet, includeIgnored: false })
      if (res.status === "miss") {
        missed.push(tok)
        continue
      }
      if (res.status === "ambiguous") {
        ambiguous.push({ token: tok, candidates: res.candidates.map((c) => c.name) })
        continue
      }
      for (const task of res.tasks) {
        if (seen.has(task.id)) continue
        seen.add(task.id)
        const wasDone = Boolean(dayMap[task.id])
        if (doneFlag) {
          if (wasDone) {
            unchanged.push(task.name)
          } else {
            dayMap[task.id] = { at: new Date(now).toISOString(), source }
            updated.push(task.name)
          }
        } else {
          if (!wasDone) {
            unchanged.push(task.name)
          } else {
            delete dayMap[task.id]
            updated.push(task.name)
          }
        }
      }
    }

    if (updated.length) {
      user.done = { ...user.done, [day]: dayMap }
      writeUser(db, userId, user, day)
    }

    return {
      updated,
      unchanged,
      missed,
      ambiguous,
      view: getView(userId, now)
    }
  }

  /** 长期忽略 / 恢复日常项（跨天持久生效） */
  function setTasksIgnored(userId, tokens, ignoreFlag = true, { now = Date.now() } = {}) {
    const db = loadAll()
    const user = getUser(db, userId)
    const day = gameDay(now)
    const allTasks = buildUserTasks(user)
    const ignoredSet = new Set(user.ignored)

    const updated = []
    const unchanged = []
    const missed = []
    const ambiguous = []

    for (const tok of tokens) {
      const res = resolveTaskToken(allTasks, tok, { ignoredSet, includeIgnored: true })
      if (res.status === "miss") {
        missed.push(tok)
        continue
      }
      if (res.status === "ambiguous") {
        ambiguous.push({ token: tok, candidates: res.candidates.map((c) => c.name) })
        continue
      }
      for (const task of res.tasks) {
        const isIgnored = ignoredSet.has(task.id)
        if (ignoreFlag) {
          if (isIgnored) {
            unchanged.push(task.name)
          } else {
            ignoredSet.add(task.id)
            updated.push(task.name)
          }
        } else {
          if (!isIgnored) {
            unchanged.push(task.name)
          } else {
            ignoredSet.delete(task.id)
            updated.push(task.name)
          }
        }
      }
    }

    if (updated.length) {
      user.ignored = [...ignoredSet]
      writeUser(db, userId, user, day)
    }

    return {
      updated,
      unchanged,
      missed,
      ambiguous,
      view: getView(userId, now)
    }
  }

  /** 添加自定义日常项 */
  function addCustomTask(userId, rawName, { now = Date.now() } = {}) {
    const name = String(rawName || "").trim().slice(0, 24)
    if (!name) return { ok: false, reason: "名称不能为空" }
    const db = loadAll()
    const user = getUser(db, userId)
    const day = gameDay(now)
    const all = buildUserTasks(user)
    if (all.some((t) => normKey(t.name) === normKey(name))) {
      return { ok: false, reason: `日常项「${name}」已存在` }
    }
    if (user.custom.length >= 20) {
      return { ok: false, reason: "自定义日常项最多添加 20 个" }
    }
    const id = `custom:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
    user.custom = [...user.custom, { id, name }]
    writeUser(db, userId, user, day)
    return { ok: true, task: { id, name }, view: getView(userId, now) }
  }

  /** 删除自定义日常项 */
  function removeCustomTask(userId, rawName, { now = Date.now() } = {}) {
    const q = normKey(rawName)
    if (!q) return { ok: false, reason: "请指定要删除的自定义日常名" }
    const db = loadAll()
    const user = getUser(db, userId)
    const day = gameDay(now)
    const idx = user.custom.findIndex((c) => normKey(c.name) === q)
    if (idx === -1) {
      return { ok: false, reason: `未找到自定义日常「${rawName}」（内置项请用 p日常 忽略 ${rawName}）` }
    }
    const [removed] = user.custom.splice(idx, 1)
    user.ignored = user.ignored.filter((id) => id !== removed.id)
    if (user.done[day]) delete user.done[day][removed.id]
    writeUser(db, userId, user, day)
    return { ok: true, removed, view: getView(userId, now) }
  }

  /**
   * 同步外部状态钩子（米游社签到状态、入住友邻列表、及未来实时便笺扩展项）
   */
  function applyAutoSync(userId, { signDone = null, neighbors = null, extraDoneIds = [] } = {}, { now = Date.now() } = {}) {
    const db = loadAll()
    const user = getUser(db, userId)
    const day = gameDay(now)
    const dayMap = { ...(user.done[day] || {}) }
    let changed = false
    const syncedDone = []

    if (Array.isArray(neighbors) && neighbors.length) {
      const normalized = neighbors
        .filter((n) => n && n.name)
        .map((n) => ({
          id: String(n.id || n.name),
          name: String(n.name).trim(),
          favorLevel: Number(n.favorLevel || 0)
        }))
      if (normalized.length) {
        user.neighbors = normalized
        changed = true
      }
    }

    const idsToMark = []
    if (signDone === true) idsToMark.push("mys_sign")
    for (const id of extraDoneIds || []) {
      if (id) idsToMark.push(String(id))
    }

    for (const id of idsToMark) {
      if (!dayMap[id]) {
        dayMap[id] = { at: new Date(now).toISOString(), source: "mys" }
        syncedDone.push(id)
        changed = true
      }
    }

    if (changed) {
      user.done = { ...user.done, [day]: dayMap }
      user.lastSyncAt = new Date(now).toISOString()
      writeUser(db, userId, user, day)
    }

    return {
      changed,
      syncedDone,
      neighborCount: user.neighbors.length,
      view: getView(userId, now)
    }
  }

  return {
    getView,
    setTasksDone,
    setTasksIgnored,
    addCustomTask,
    removeCustomTask,
    applyAutoSync
  }
}

export const dailyStore = createDailyStore()
