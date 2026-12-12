/**
 * 星谷社区发布接口
 * 所有提交都会带上星空码、UID 与昵称，由站点审核后公开。
 */
const BASE = "https://xbgd.sanha2333.cn/api"
const UA = "planet-plugin/1.3 (yunzai)"

async function post(path, body, { timeout = 15000 } = {}) {
  const ac = new AbortController()
  const timer = setTimeout(() => ac.abort(), timeout)
  try {
    const r = await fetch(`${BASE}${path}`, {
      method: "POST",
      headers: { "User-Agent": UA, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      signal: ac.signal
    })
    const text = await r.text()
    let j = null
    try {
      j = JSON.parse(text)
    } catch {
      /* 非 JSON 响应 */
    }
    if (!r.ok || j?.success === false) {
      throw new Error(j?.message || `HTTP ${r.status}`)
    }
    return j?.data ?? j
  } finally {
    clearTimeout(timer)
  }
}

/** 身份信息：星空码 + UID + 昵称 */
const identity = (idt) => ({
  starCode: idt.starCode,
  authorUid: idt.uid || "",
  authorName: idt.gameName || ""
})

/** 发布菜价，按作物逐条提交 */
export async function publishPrice(idt, pairs) {
  const results = []
  for (const { crop, price } of pairs) {
    try {
      await post("/tickets", {
        type: "vegetable_price",
        title: `${crop} 今日菜价 ${price}`,
        content: `${crop}：${price}`,
        authorName: idt.gameName || "",
        authorUid: idt.uid || "",
        starCode: idt.starCode,
        additionalData: { cropName: crop, price }
      })
      results.push({ crop, price, ok: true })
    } catch (err) {
      results.push({ crop, price, ok: false, err: err.message })
    }
  }
  return results
}

/** 发布商店商品 */
export async function publishShopItem(idt, itemName) {
  return await post("/shop/shop/items", { ...identity(idt), itemName })
}

/** 发布寄售 */
export async function publishConsignment(idt, itemName, price, count) {
  return await post("/shop/consignment/items", {
    ...identity(idt),
    itemName,
    price: Number.isFinite(price) ? price : undefined,
    count: Number.isFinite(count) ? count : undefined
  })
}

/** 发布求购 */
export async function publishWanted(idt, itemName, count) {
  return await post("/shop/wanted/items", {
    ...identity(idt),
    itemName,
    count: Number.isFinite(count) ? count : undefined
  })
}

/** 发布组队 */
export async function publishTeam(idt, { title, game, maxPlayers, startAt }) {
  return await post("/team-up", {
    title,
    game,
    uid: idt.uid || "",
    starCode: idt.starCode,
    nickname: idt.gameName || "",
    maxPlayers,
    startAt
  })
}

/** 分享邀请码 */
export async function publishInvite(code, idt) {
  return await post("/invites", {
    code,
    activity: "star_gift",
    author_name: idt?.gameName || ""
  })
}
