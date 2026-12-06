import plugin from "../../../../lib/plugins/plugin.js"
import { getCfg } from "../config/config.js"
import { shoot, cacheGet, cacheSet } from "../render/shoot.js"
import { emptyCard } from "../render/cards.js"

/** 指令前缀：p / planet / #星布 / #星布谷地 / #星谷 / #杏鲍菇 */
export const PREFIX = String.raw`^(?:p(?![A-Za-z])|P(?![A-Za-z])|planet(?![A-Za-z])|Planet(?![A-Za-z])|#星布谷地|#星布|#星谷|#杏鲍菇)`

/** 拼接规则：前缀 + 命令体 */
export const rule = (body) => `${PREFIX}\\s*${body}`

/**
 * 星布谷地插件基类：配置、前缀解析、出图与文本回退
 */
export class PlanetApp extends plugin {
  constructor(opts = {}) {
    const plain = opts && typeof opts === "object" && (opts.name || opts.rule || opts.dsc) ? opts : {}
    super({
      event: "message",
      priority: getCfg().priority ?? 720,
      ...plain
    })
  }

  get conf() {
    return getCfg()
  }

  get enabled() {
    return this.conf?.enabled !== false
  }

  /** 用户原话（accept 快照优先，避免被别的插件改写） */
  rawMsg(e) {
    return String(e?.planet_msg || e?.original_msg || e?.msg || "").trim()
  }

  accept(e) {
    if (e && !e.planet_msg) e.planet_msg = e.original_msg || e.msg
    return false
  }

  /** 去掉前缀后的指令正文 */
  parse(e) {
    return this.rawMsg(e).replace(new RegExp(PREFIX), "").trim()
  }

  match(e, re) {
    return this.rawMsg(e).match(re)
  }

  /**
   * 出图；渲染失败按配置回退文本
   * @param {object} e 事件
   * @param {string} html 完整 HTML
   * @param {{tag?:string, text?:string, quote?:boolean}} opts
   */
  async sendCard(e, html, opts = {}) {
    const cfg = this.conf?.render || {}
    const tag = opts.tag || "card"
    if (cfg.enabled !== false) {
      try {
        let buf = null
        if (cfg.cache) {
          const key = `${tag}:${html.length}:${hash(html)}`
          buf = cacheGet(key)
          if (!buf) {
            const r = await shoot(html, { tag, timeout: cfg.timeout, scale: cfg.scale })
            if (r.ok) {
              buf = r.buffer
              cacheSet(key, buf)
            }
          }
        } else {
          const r = await shoot(html, { tag, timeout: cfg.timeout, scale: cfg.scale })
          if (r.ok) buf = r.buffer
        }
        if (buf && globalThis.segment?.image) {
          return await e.reply(globalThis.segment.image(buf), Boolean(opts.quote))
        }
      } catch (err) {
        globalThis.logger?.error?.(`[星布谷地] 卡片发送失败：${err?.message || err}`)
      }
      if (cfg.fallbackText === false) return false
    }
    if (opts.text) return e.reply(opts.text, Boolean(opts.quote))
    return false
  }

  /** 空结果卡 */
  async sendEmpty(e, title, message, suggestions = [], text = "") {
    return this.sendCard(e, emptyCard({ title, message, suggestions }), {
      tag: "empty",
      text: text || `${title}${suggestions.length ? `\n你可能想找：${suggestions.join(" / ")}` : ""}`
    })
  }
}

function hash(str) {
  let h = 5381
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}
