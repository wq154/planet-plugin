/** 帮助卡分类内容：只保留常用指令，冷门指令不占版面 */
export const HELP_SECTIONS = [
  {
    title: "图鉴查询",
    icon: "📚",
    items: [
      { cmd: "p图鉴 <名>", desc: "跨图鉴查找" },
      { cmd: "p生物 <名>", desc: "栖息地 / 季节 / 天气" },
      { cmd: "p物品 / p服饰 <名>", desc: "品质 / 穿搭 / 获取方式" },
      { cmd: "p花卉 <名>", desc: "杂交路线" },
      { cmd: "p作物 <名>", desc: "品种 / 生长 / 种子获取" },
      { cmd: "p菜谱 <名>", desc: "详情 / 食材反查" },
      { cmd: "p友邻 <名>", desc: "档案 / 礼物 / 故事" }
    ]
  },
  {
    title: "图鉴整表",
    icon: "📋",
    items: [
      { cmd: "p生物列表", desc: "海洋 / 海岸 / 陆地" },
      { cmd: "p家具列表", desc: "家具整表" },
      { cmd: "p服饰列表", desc: "服饰 / 发型" },
      { cmd: "p花卉列表", desc: "花卉整表" },
      { cmd: "p菜谱列表", desc: "菜谱整表" },
      { cmd: "p友邻列表", desc: "友邻整表" },
      { cmd: "p作物列表", desc: "作物整表" }
    ]
  },
  {
    title: "星屿",
    icon: "🏝",
    items: [
      { cmd: "p星屿列表", desc: "区域 / 岛屿一览" },
      { cmd: "p星屿 <名>", desc: "产出 / 区域" },
      { cmd: "p星屿特产 <名>", desc: "反查产出星屿" }
    ]
  },
  {
    title: "社区商店",
    icon: "🛒",
    items: [
      { cmd: "p菜价 [作物]", desc: "官方市集今日菜价" },
      { cmd: "p菜价榜 [前N名]", desc: "最高报价排行" },
      { cmd: "p商店 [页码] [关键词]", desc: "全服商店 / 去重分页" },
      { cmd: "p我的商店", desc: "自己的市集数据" },
      { cmd: "p商店 识别", desc: "引用截图识别商品" },
      { cmd: "p寄售 / p求购 [物品]", desc: "查看全服寄售 / 求购" },
      { cmd: "p排行", desc: "巨物体型排行；p社区活动 看活动" }
    ]
  },
  {
    title: "发布与绑定",
    icon: "📝",
    items: [
      { cmd: "p我的星空码", desc: "查看 / 获取访问码" },
      { cmd: "p绑定 / p解绑星空码", desc: "手动绑定或解绑访问码" },
      { cmd: "p菜价 发布 ...", desc: "提交菜价，可一次多条" },
      { cmd: "p商店 发布 ...", desc: "提交商店商品" },
      { cmd: "p寄售 / p求购 发布", desc: "寄售 / 求购信息" },
      { cmd: "p组队 发布 ...", desc: "联机组队" }
    ]
  },
  {
    title: "米游社",
    icon: "🌐",
    items: [
      { cmd: "p绑定ck <Cookie>", desc: "绑定米游社账号" },
      { cmd: "p名片 / p资料", desc: "星球名片 / 资料" },
      { cmd: "p签到 / p签到奖励", desc: "每日签到 / 日历" },
      { cmd: "p日常 [完成/忽略]", desc: "每日打卡清单（早 6 点重置）" },
      { cmd: "p兑换码", desc: "可用兑换码" },
      { cmd: "p兑换 <码> / p一键兑换", desc: "兑换单个 / 全部" },
      { cmd: "p解绑ck", desc: "解绑账号" }
    ]
  }
]
