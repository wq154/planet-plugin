import { PlanetApp, rule } from "../src/app/base.js"
import { dailyStore, splitTaskTokens } from "../src/daily/store.js"
import { dailyCard, dailyText } from "../src/render/dailyCard.js"
import { resolveHygAccount } from "../src/mys/context.js"
import { fetchHygIndex, fetchSignInfo } from "../src/mys/hygApi.js"

const SYNC_COOLDOWN_MS = 5 * 60 * 1000
const lastAutoCheck = new Map()

/**
 * 每日日常清单（北京时间 06:00 自动重置）
 *   p日常                    查看今日日常清单（绑 CK 时自动同步签到状态与首次友邻）
 *   p日常 完成/打卡/勾选 <项…> 批量标记完成（支持简称与「全部友邻」）
 *   p日常 取消/撤销 <项…>     取消已完成标记
 *   p日常 忽略/恢复 <项…>     跨天长期忽略或恢复
 *   p日常 添加/删除 <名称>    自定义日常项
 *   p日常 同步友邻            从米游社同步最新入住友邻与签到状态
 */
export class Daily extends PlanetApp {
  constructor() {
    super({
      name: "星布谷地日常清单",
      dsc: "每日日常打卡清单，北京时间 06:00 重置",
      rule: [
        { reg: rule("日常\\s*(?:帮助|help)$"), fnc: "showHelp" },
        { reg: rule("日常\\s*同步(?:友邻)?$"), fnc: "syncMys" },
        { reg: rule("日常\\s*(?:完成|打卡|勾选|做完)\\s+(.+)$"), fnc: "markDone" },
        { reg: rule("日常\\s*(?:取消|撤销|未完成)\\s+(.+)$"), fnc: "markUndone" },
        { reg: rule("日常\\s*忽略\\s+(.+)$"), fnc: "ignoreTask" },
        { reg: rule("日常\\s*(?:恢复|取消忽略)\\s+(.+)$"), fnc: "restoreTask" },
        { reg: rule("日常\\s*(?:添加|新增)\\s+(.+)$"), fnc: "addCustom" },
        { reg: rule("日常\\s*(?:删除|移除)\\s+(.+)$"), fnc: "removeCustom" },
        { reg: rule("(?:日常|日常清单|每日清单)$"), fnc: "showDaily" }
      ]
    })
  }

  uid(e) {
    return String(e?.user_id || e?.sender?.user_id || "")
  }

  /** 尝试通过米游社 CK 同步签到状态与入住友邻（静默容错，不阻断主流程） */
  async trySyncAccount(qq, { forceNeighbors = false, forceSign = false } = {}) {
    const acc = await resolveHygAccount(qq).catch(() => null)
    if (!acc) return { bound: false, nickname: "", synced: [] }

    const prevView = dailyStore.getView(qq)
    const signTask = prevView.groups.flatMap((g) => g.items).find((t) => t.id === "mys_sign")
    const needSign = forceSign || (signTask && !signTask.done)
    const needNeighbors = forceNeighbors || !prevView.hasSyncedNeighbors

    const now = Date.now()
    const prevCheck = lastAutoCheck.get(qq) || 0
    if (!forceNeighbors && !forceSign && now - prevCheck < SYNC_COOLDOWN_MS) {
      return { bound: true, nickname: acc.nickname || "", synced: [] }
    }
    if (needSign || needNeighbors) {
      lastAutoCheck.set(qq, now)
    }

    const payload = {}
    const tasks = []

    if (needSign) {
      tasks.push(
        fetchSignInfo(acc.ck, acc.uid, acc.region)
          .then((info) => {
            if (info?.isSign) payload.signDone = true
          })
          .catch(() => {})
      )
    }
    if (needNeighbors) {
      tasks.push(
        fetchHygIndex(acc.ck, acc.uid, acc.region)
          .then((idx) => {
            if (idx?.npcList?.length) payload.neighbors = idx.npcList
          })
          .catch(() => {})
      )
    }

    if (tasks.length) {
      await Promise.all(tasks)
      const res = dailyStore.applyAutoSync(qq, payload)
      return {
        bound: true,
        nickname: acc.nickname || "",
        synced: res.syncedDone,
        neighborCount: res.neighborCount
      }
    }
    return { bound: true, nickname: acc.nickname || "", synced: [] }
  }

  async replyCard(e, qq, { playerName = "", mysBound = false } = {}) {
    const view = dailyStore.getView(qq)
    return this.sendCard(e, dailyCard(view, { playerName, mysBound }), {
      tag: "daily",
      text: dailyText(view, { playerName })
    })
  }

  async showDaily(e) {
    if (!this.enabled) return false
    const qq = this.uid(e)
    const sync = await this.trySyncAccount(qq)
    return this.replyCard(e, qq, {
      playerName: sync.nickname || e?.sender?.card || e?.sender?.nickname || "",
      mysBound: sync.bound
    })
  }

  async syncMys(e) {
    if (!this.enabled) return false
    const qq = this.uid(e)
    const acc = await resolveHygAccount(qq).catch(() => null)
    if (!acc) {
      return e.reply("还没绑定米游社账号，先发 p绑定ck <Cookie> 即可自动同步入住友邻与签到状态。", false, { at: false })
    }
    const sync = await this.trySyncAccount(qq, { forceNeighbors: true, forceSign: true })
    return this.replyCard(e, qq, {
      playerName: sync.nickname || e?.sender?.card || e?.sender?.nickname || "",
      mysBound: true
    })
  }

  formatBatchResult(actionLabel, res) {
    const lines = []
    if (res.updated.length) {
      lines.push(`已${actionLabel}：${res.updated.join("、")}`)
    }
    if (res.unchanged.length) {
      lines.push(`无需变动：${res.unchanged.join("、")}`)
    }
    if (res.ambiguous.length) {
      for (const a of res.ambiguous) {
        lines.push(`「${a.token}」匹配到多项：${a.candidates.join(" / ")}，请写更具体一点`)
      }
    }
    if (res.missed.length) {
      lines.push(`未找到：${res.missed.join("、")}`)
    }
    lines.push(`今日进度：${res.view.doneCount}/${res.view.totalCount}${res.view.allDone ? " ✦ 今日全清！" : ""}`)
    return lines.join("\n")
  }

  async markDone(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("日常\\s*(?:完成|打卡|勾选|做完)\\s+(.+)$"))
    const tokens = splitTaskTokens(m?.[1])
    if (!tokens.length) return e.reply("用法：p日常 完成 <日常项…>（支持一次多项，如 p日常 完成 种田 砍树）", false, { at: false })
    const res = dailyStore.setTasksDone(this.uid(e), tokens, true)
    return e.reply(this.formatBatchResult("打卡", res), false, { at: false })
  }

  async markUndone(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("日常\\s*(?:取消|撤销|未完成)\\s+(.+)$"))
    const tokens = splitTaskTokens(m?.[1])
    if (!tokens.length) return e.reply("用法：p日常 取消 <日常项…>", false, { at: false })
    const res = dailyStore.setTasksDone(this.uid(e), tokens, false)
    return e.reply(this.formatBatchResult("取消打卡", res), false, { at: false })
  }

  async ignoreTask(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("日常\\s*忽略\\s+(.+)$"))
    const tokens = splitTaskTokens(m?.[1])
    if (!tokens.length) return e.reply("用法：p日常 忽略 <日常项…>（长期隐藏，跨天不重置）", false, { at: false })
    const res = dailyStore.setTasksIgnored(this.uid(e), tokens, true)
    return e.reply(this.formatBatchResult("长期忽略", res), false, { at: false })
  }

  async restoreTask(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("日常\\s*(?:恢复|取消忽略)\\s+(.+)$"))
    const tokens = splitTaskTokens(m?.[1])
    if (!tokens.length) return e.reply("用法：p日常 恢复 <日常项…>", false, { at: false })
    const res = dailyStore.setTasksIgnored(this.uid(e), tokens, false)
    return e.reply(this.formatBatchResult("恢复", res), false, { at: false })
  }

  async addCustom(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("日常\\s*(?:添加|新增)\\s+(.+)$"))
    const name = (m?.[1] || "").trim()
    const res = dailyStore.addCustomTask(this.uid(e), name)
    if (!res.ok) return e.reply(res.reason, false, { at: false })
    return e.reply(`已添加自定义日常「${res.task.name}」（今日进度 ${res.view.doneCount}/${res.view.totalCount}）`, false, { at: false })
  }

  async removeCustom(e) {
    if (!this.enabled) return false
    const m = this.match(e, rule("日常\\s*(?:删除|移除)\\s+(.+)$"))
    const name = (m?.[1] || "").trim()
    const res = dailyStore.removeCustomTask(this.uid(e), name)
    if (!res.ok) return e.reply(res.reason, false, { at: false })
    return e.reply(`已删除自定义日常「${res.removed.name}」`, false, { at: false })
  }

  async showHelp(e) {
    if (!this.enabled) return false
    return e.reply(
      [
        "【每日日常清单】每日北京时间 06:00 自动重置",
        "· p日常 —— 查看今日打卡清单卡片",
        "· p日常 完成 <项…> —— 批量打卡（支持简称与「全部友邻」）",
        "· p日常 取消 <项…> —— 撤销已完成标记",
        "· p日常 忽略 <项…> —— 长期忽略（跨天保持生效）",
        "· p日常 恢复 <项…> —— 恢复已忽略的项",
        "· p日常 添加 / 删除 <名称> —— 自定义日常项",
        "· p日常 同步友邻 —— 从米游社同步入住友邻与签到状态"
      ].join("\n"),
      false,
      { at: false }
    )
  }
}
