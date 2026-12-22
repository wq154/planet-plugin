/**
 * 从消息里取图片地址（纯函数 + 取引用消息的封装）
 * 不同适配器里 e.source / e.getReply() 的形态不一样：
 * 可能是消息段数组、带 message 字段的对象，或 CQ 码字符串，这里都兼容。
 */

const CQ_URL = /\[CQ:image,[^\]]*?\burl=([^,\]]+)/
const CQ_FILE = /\[CQ:image,[^\]]*?\bfile=([^,\]]+)/

function segUrl(s) {
  return s?.url || s?.data?.url || s?.file || s?.data?.file || ""
}

/** 从任意形态的消息体里找第一张图片的地址，找不到返回 "" */
export function pickImageUrl(msg, depth = 0) {
  if (!msg || depth > 3) return ""
  if (typeof msg === "string") {
    const url = CQ_URL.exec(msg)?.[1]
    if (url) return url.replace(/&amp;/g, "&")
    return CQ_FILE.exec(msg)?.[1] || ""
  }
  if (Array.isArray(msg)) {
    for (const s of msg) {
      if (s?.type === "image") {
        const u = segUrl(s)
        if (u) return u
      }
    }
    return ""
  }
  if (typeof msg === "object") {
    return pickImageUrl(msg.message ?? msg.content ?? msg.raw_message, depth + 1)
  }
  return ""
}

/** 取被引用消息里的图片：先看 e.source，没有图再用 e.getReply() */
export async function getQuotedImageUrl(e) {
  const fromSource = pickImageUrl(e?.source)
  if (fromSource) return fromSource
  if (typeof e?.getReply === "function") {
    try {
      return pickImageUrl(await e.getReply())
    } catch {
      /* 忽略，按没取到处理 */
    }
  }
  return ""
}
