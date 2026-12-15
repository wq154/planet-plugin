# planet-plugin · 星布谷地助手

《星布谷地》（Petit Planet）的 Yunzai 插件，提供图鉴查询与米游社个人数据查询。

适用于 **TRSS-Yunzai** 与 **Yunzai-Bot**，纯 JavaScript，无第三方依赖。

---

## 功能

### 图鉴查询

| 指令 | 说明 |
| --- | --- |
| `p图鉴 <名称>` | 跨图鉴查找，物品 / 生物 / 花卉 / 菜谱 / 作物 / 友邻 |
| `p物品 <名称>` | 物品详情：品质、套装、获取方式 |
| `p生物 <名称>` | 生物详情：栖息地、季节、时间、天气 |
| `p服装 <名称>` | 服饰与发型 |
| `p作物 <名称>` | 作物：生长时间、产量 |
| `p花卉 <名称>` | 花卉详情与杂交来源 |
| `p菜谱 <名称>` | 菜谱详情；查不到菜名时按食材反查 |
| `p友邻 <名称>` | 友邻档案：生日、职业、故事 |
| `p好感 <名称>` | 同 `p友邻` |

### 图鉴整表

`p海洋生物列表`　`p海岸生物列表`　`p陆地生物列表`　`p生物列表`　`p物品列表`　`p家具列表`　`p服饰列表`　`p发型列表`　`p花卉列表`　`p菜谱列表`　`p友邻列表`　`p作物列表`

均支持追加页码，例如 `p家具列表 2`。

### 星屿

| 指令 | 说明 |
| --- | --- |
| `p星屿列表` | 三个区域的全部星屿 |
| `p星屿 <名称>` | 单岛产出与所在区域 |
| `p星屿特产 <名称>` | 反查哪座岛产出该特产 |

### 星谷社区

| 指令 | 说明 |
| --- | --- |
| `p菜价 [作物]` | 今日菜价。优先读官方市集（实时），取不到时回退社区数据 |
| `p菜价榜 [前N名]` | 星谷社区各作物报价最高的星空码。NapCat 发合并转发（可复制），官方 QQBot 发 markdown 表格 |
| `p我的商店` | 自己账号的官方市集：访问码 / 菜价 / 种子 / 商品 |
| `p商店 识别` | 引用一张商店截图，本地 OCR 识别商品名并匹配图鉴图标 |
| `p寄售 [物品]` | 看别人挂的寄售 |
| `p求购 [物品]` | 看别人挂的求购 |
| `p上传数据 [开/关]` | 识别到的新商品是否自动上传到公开站 |
| `p商店 [页码] [关键词]` | 格连商店在售商品。优先读官方市集（实时），取不到时回退社区数据 |
| `p排行 [物种]` | 巨物体型排行 |
| `p社区活动` | 社群组织的活动与奖励 |

数据来自星谷社区站点，由玩家手动提交，仅供参考。

### 发布与星空码

发布类指令会自动使用官方市集的**访问码**作为星空码，无需手动绑定；官方接口取不到时才需要手动填。星空码即官方市集的**访问码**。插件会通过官方市集接口自动获取；取不到时可以手动绑定（游戏内「星球 → 分享」里的一串 8 位字母数字）。

| 指令 | 说明 |
| --- | --- |
| `p绑定星空码 <码>` | 绑定星空码 |
| `p我的星空码` | 查看星空码。官方市集可直接读取访问码，会自动绑定 |
| `p解绑星空码` | 解除绑定 |
| `p菜价 发布 辣椒 18` | 提交菜价，可一次多条 |
| `p商店 发布 <商品名>` | 提交商店商品 |
| `p寄售 发布 <物品> [价格] [数量]` | 提交寄售 |
| `p求购 发布 <物品> [数量]` | 提交求购 |
| `p组队 发布 <标题> <玩法> <人数> <时间>` | 发布组队 |
| `p邀请码 <码>` | 分享邀请码 |

提交后进入站点待审队列，审核通过才会公开。

### 米游社

| 指令 | 说明 |
| --- | --- |
| `p绑定ck <Cookie>` | 绑定米游社 Cookie，自动同步星布谷地角色 |
| `p解绑ck` | 解绑 |
| `p名片` | 星球名片：入住天数、露卡树等级、房屋评分、友邻、万象收藏 |
| `p资料 [uid]` | 同 `p名片`，可指定他人 UID |
| `p战绩 [uid]` | 同 `p资料` |
| `p签到` | 星布谷地每日签到 |
| `p签到奖励` | 本月签到奖励日历 |

### 兑换码

| 指令 | 说明 |
| --- | --- |
| `p兑换码` | 全部可用兑换码，标注来源与到期时间 |
| `p兑换码 <码>` | 查询单个兑换码 |
| `p兑换 <码>` | 兑换单个 |
| `p一键兑换` | 逐个兑换所有未使用过的码 |

### 其他

| 指令 | 说明 |
| --- | --- |
| `p帮助` | 指令帮助（出图） |
| `p同步数据` | 手动触发图鉴数据同步（管理员） |

### 指令前缀

以下前缀任选，效果相同：

```
p   P   planet   Planet   #星布   #星布谷地   #星谷   #杏鲍菇
```

例如 `p帮助`、`planet帮助`、`#星布帮助` 等价。

---

## 安装

进入 Yunzai 根目录：

```bash
git clone https://github.com/<你的用户名>/planet-plugin.git ./plugins/planet-plugin
```

重启 Yunzai 即可。插件无 npm 依赖，不需要 `pnpm install`。

首次启动会自动生成 `config/config.yaml`。

---

## 配置

编辑 `plugins/planet-plugin/config/config.yaml`：

```yaml
enabled: true          # 是否启用
priority: 720          # 插件优先级

render:
  enabled: true        # 关闭后只回纯文本
  timeout: 20000       # 截图超时（毫秒）
  fallbackText: true   # 渲染失败回退文本
  scale: 2             # 清晰度倍率
  cache: false         # 结果缓存

sync:
  enabled: true             # 图鉴数据自动同步
  cron: "0 10 4 * * ?"      # 每天 04:10

mys:
  cookie: ""        # 直接填米游社 Cookie
  cookieFile: ""    # 或指向 cookie 文件
  cookieDir: ""     # 或指向 cookie 目录
```

`mys` 三项留空时，插件会自动读取本机 Yunzai 已绑定的米游社账号。

如果本机装有 genshin 插件，且它已支持星布谷地（`gameKey = pet`），插件会优先使用你在 genshin 里选中的那个角色。该能力是可选依赖，genshin 未支持时自动跳过，不影响其他绑定方式。

账号解析顺序：

1. 本插件 `p绑定ck` 的记录
2. genshin 插件里已选的星布谷地角色
3. 本机 Yunzai 已绑定账号中第一个星布谷地角色

---

## 接口说明

### 一、米游社官方接口

所有请求需要携带 Cookie。部分接口还需要 `DS` 签名。

#### DS 签名

```
salt = xV8v4Qu54lUKrEYFZkJhB8cuOh9Asafs
DS   = md5(`salt=${salt}&t=${timestamp}&r=${random}&b=${body}&q=${query}`)
DS2  = md5(`salt=${salt}&t=${timestamp}&r=${random}&b=${body}&q=${query}`)  // 新版走 DS2
```

#### 1. 查询账号下绑定的游戏角色

```
GET https://api-takumi.mihoyo.com/binding/api/getUserGameRolesByCookie?game_biz=hyg_cn
```

- 只需 Cookie，**不需要 DS**
- 返回 `data.list[]`，星布谷地角色满足 `game_biz = hyg_cn`、`region = prod_gf_cn`（露卡之心）

#### 2. 游戏名片卡

```
GET https://api-takumi-record.mihoyo.com/game_record/card/wapi/getGameRecordCard?uid=<ltuid>
```

- 路径是 `card/wapi`，写成 `card/api` 会返回 `-10001`
- 返回 `data.list[]`，取 `game_id = 10` 的那张
- `data[]` 是 `{ name, value }` 数组，含：入住天数 / 入住友邻数 / 万象收藏完成度 / 房屋评分

#### 3. 角色基础信息

```
GET https://api-takumi.mihoyo.com/event/game_record_hyg/api/hyg/role/basicInfo?uid=<uid>&region=<region>
```

返回头像、昵称、星系（1 = 禾夏，2 = 塔法）、主星球名、露卡树等级、累计登录天数、在线状态。

> 参数名必须是 `uid` 和 `region`。写成 `role_id` / `server` 会返回 `-400005 参数错误`。

#### 4. 星球名片（友邻与收藏）

```
GET https://api-takumi.mihoyo.com/event/game_record_hyg/api/hyg/index?uid=<uid>&region=<region>
```

返回：

- `npc_list[]` — 友邻名称、好感等级、官方头像
- `codex` — 六类收藏（动物 / 植物 / 食物 / 家具 / 服饰 / 材料）、总进度、收藏值

#### 5. 签到

```
GET  https://api-takumi.mihoyo.com/event/luna/info?lang=zh-cn&region=<region>&act_id=e202611241658231&uid=<uid>
GET  https://api-takumi.mihoyo.com/event/luna/home?lang=zh-cn&act_id=e202611241658231
POST https://api-takumi.mihoyo.com/event/luna/sign
     body: { lang, act_id, region, uid }
```

请求头需要额外带 `x-rpc-signgame: hyg`，否则会判定为无效活动。

#### 6. 兑换码

```
POST https://hyg-sdk.mihoyo.com/common/apicdkey/api/webExchangeCdkeyRisk
     body: { cdkey, game_biz: "hyg_cn", region: "prod_gf_cn", uid, lang: "zh-cn" }
```

- **不需要 DS 签名**
- 请求头：`x-rpc-app_id: bll8iq97cem8`、`x-rpc-client_type: 5`、`x-rpc-game_biz: hyg_cn`
- 风控接口异常时回退到 `.../webExchangeCdkey`

返回码含义：

| retcode | 含义 |
| --- | --- |
| `0` | 兑换成功 |
| `-2017` / `-2018` | 兑换码已被使用 |
| `-2001` | 兑换码已过期 |
| `-2003` / `-2004` | 无效兑换码 |
| `-1071` / `-100` | Cookie 失效 |

同一账号连续兑换会触发冷却，`p一键兑换` 因此每个码之间间隔 6 秒。

---

### 二、好星友市集接口（官方）

菜价、商店与访问码都来自游戏官方接口，与游戏内实时一致。

#### 鉴权：用 Cookie 换 e_hyg_token

```
POST https://api-takumi.mihoyo.com/common/badge/v1/login/account?game_biz=hyg_cn&lang=zh-cn
body:   { game_biz: "hyg_cn", lang: "zh-cn", region: "prod_gf_cn", uid: "<uid>" }
header: Cookie（不能夹带旧的 e_hyg_token）
        x-rpc-app_version / x-rpc-client_type: 2 / x-rpc-app_id
```

响应头 `Set-Cookie` 里下发 `e_hyg_token`，后续市集请求只带它。

#### 市集数据

```
GET https://api-takumi.mihoyo.com/event/hyg_wet_market/shop/home?game_biz=hyg_cn&lang=zh-cn
GET https://api-takumi.mihoyo.com/event/hyg_wet_market/market/list?game_biz=hyg_cn&lang=zh-cn&type=Crop|Seed&filter_item_id=<id>
GET https://api-takumi.mihoyo.com/event/hyg_wet_market/market/filter_options?game_biz=hyg_cn&lang=zh-cn&dict_type=crop|seed
GET https://api-takumi.mihoyo.com/event/hyg_wet_market/goods/list?game_biz=hyg_cn&lang=zh-cn
```

`shop/home` 返回：

| 字段 | 内容 |
| --- | --- |
| `player` | 昵称、UID、头像 |
| `crops` | 自己的菜价（`name` / `price`） |
| `seeds` | 种子 |
| `goods` | 商店商品（`name` / `price` / `count`） |
| `visit_code` | **访问码，即星空码** |
| `crop_countdown` 等 | 刷新倒计时 |

几个实测要点：

- 市集请求**不能带 DS**，也不能带 `x-rpc-device_id` / `x-rpc-device_fp`，带上会判 `-100`
- badge 请求里夹带旧 `e_hyg_token` 时，服务端会把旧 token 原样回显，新 token 发不出来
- badge 登录太频繁会让新 token 立刻失效，插件对 token 做了 25 分钟缓存

### 三、图鉴数据接口

图鉴数据来自公开的社区图鉴站，接口返回 JSON 且带 `version` 字段，版本未变时同步脚本会跳过写入。

| 接口 | 内容 |
| --- | --- |
| `GET https://xinggu.i7f.cn/api/recipes` | 菜谱、厨具、食材、风味 |
| `GET https://xinggu.i7f.cn/api/neighbors` | 友邻档案、喜好、能力 |
| `GET https://xinggu.i7f.cn/api/flowers` | 花卉与杂交配方 |
| `GET https://xinggu.i7f.cn/api/starsea` | 星屿地图、岛屿产出、物种 |
| `GET https://xinggu.i7f.cn/api/redeem-codes` | 兑换码 |
| `GET https://petiti-planet.holyfox.net/api/codes` | 兑换码（含到期时间） |

同步脚本会把结果转成插件内部格式，写入 `data/codex/`。

图标不落盘，直接引用图鉴站返回的图片直链，因此数据目录只有文本，约 9 MB。

兑换码同时读取两个数据源，按码去重合并，卡片上标注每条来自哪个源：

| 数据源 | 内容 |
| --- | --- |
| xinggu | 官方活动码为主，含国际服专属码 |
| holyfox | 渠道专属头像码为主，带到期时间 |

`p一键兑换` 会跳过已过期的码，以及国服账号无法使用的国际服专属码。

---

### 四、星谷社区接口

站点：`https://xbgd.sanha2333.cn/api`，全部为只读 GET，不需要鉴权。

| 接口 | 内容 |
| --- | --- |
| `/tickets?type=vegetable_price&limit=100` | 玩家提交的菜价 |
| `/shop/shop/items?limit=100` | 格连商店在售商品 |
| `/shop/consignment/items` | 寄售 |
| `/shop/wanted/items` | 求购 |
| `/rankings/top?limit=5` | 巨物排行，按分类分组 |
| `/activities?limit=50` | 社区活动 |
| `/habitats` | 小栖地需求 |
| `/invites` | 邀请码 |
| `/team-up?limit=60` | 联机组队 |
| `/planet-share?limit=60` | 星球分享 |

插件只使用其中只读的查询接口，不会向站点提交任何数据。

## 本地商店库

`p商店 识别` 的结果会按**发送者星空码**存到本地 `data/shops.json`。

- 同一星空码多次识别只累加新物品，同名去重
- `p商店` 会把本地识别过的星空码**置顶**，排在社区数据前面
- 商店每天刷新，**每天 6:00 自动清理**前一天的数据

## 自动上传

`p上传数据 开` 后，识别到的新商品会在后台逐条上传到公开站（`/shop/shop/items`）。

注意：公开站会校验商品名必须在其商品库内，不在库里的会被拒绝并计入失败数。

## 截图识别

官方没有格连商店接口，只能靠截图识别。

依赖本地离线 OCR（不联网）：

```bash
pip install rapidocr_onnxruntime
```

用法：引用一张商店截图，发 `p商店 识别`。

识别流程：

1. 下载被引用的图片
2. 调 `scripts/ocr.py` 做本地 OCR
3. 把每段文字对齐到图鉴词表（2186 条物品 + 作物品种）
   - 完全匹配 → 前缀补全（OCR 常截断）→ 包含匹配 → 编辑距离 ≤2
4. 出图或出文本

实测：一张含 88 件商品的截图，识别 92 个条目、9 个星空码，耗时约 6 秒。截断的名字能正确补全，例如「沐芒洗手」→「沐芒洗手台」、「石园基础」→「石园基础墙」。

配置在 `config.yaml`：

```yaml
ocr:
  python: ""        # 留空用 PATH 里的 python
  timeout: 90000
```

## MaaPetit 手册数据

插件会从 [MaaPetit](https://github.com/architect9331/MaaPetit) 仓库同步六类手册数据（生物 / 作物 / 花卉 / 友邻 / 星海 / 料理），作为现有图鉴的补充字段：

- 生物：星级、售价、尺寸、出没地、时段、天气、图鉴组
- 友邻：昵称、作息、专属菜谱、爱好、能力、礼物偏好
- 花卉：售价、品质、种子来源、DIY、赠礼偏好
- 作物：种子、最多果实、种植月份、种子商店
- 料理：解锁等级、学习/烹饪经验、熟练度、食材槽、Buff 概率

数据保存在 `data/maapetit/`（不入库），由 `p同步数据` 或：

```bash
node scripts/sync-maapetit.mjs
```

拉取。首次安装若缺少 `data/maapetit`，插件启动后会自动在后台同步一次；数据来自 MaaPetit（AGPL-3.0），仅本地只读使用。

## 数据同步

### 自动

`config.yaml` 里 `sync.enabled: true` 时，每天按 `sync.cron` 自动执行一次。

### 手动

```bash
node scripts/sync-data.mjs           # 只同步有变化的
node scripts/sync-data.mjs --force   # 强制重写
node scripts/sync-data.mjs --dry     # 预览会改什么
```

或在群里发 `p同步数据`（管理员）。

同步状态记录在 `data/codex/sync-state.json`，包含各域版本号与更新时间。

---

## 视觉风格

所有卡片共用同一套设计系统，定义在 `src/render/theme.js`。

色板：

| 用途 | 颜色 |
| --- | --- |
| 页面底色 | `#f0edd9` |
| 顶栏 | `#4b433e` |
| 面板渐变 | `#c8d28b` → `#aebc6e` |
| 卡纸 | `#fff9e8` |
| 强调金 | `#d6ad35` |

面板的层次由四层叠加构成：

1. 渐变底 `linear-gradient(145deg, #c8d28b, #aebc6e)`
2. 内嵌白环 `inset 0 0 0 3px rgba(255,255,255,.12)`
3. 半透明内层 `::before inset:18px` + `rgba(255,249,211,.19)`
4. 径向高光 `::after` 椭圆 `radial-gradient` + `rotate(-18deg)`

字号以星球名片（522 宽）为基准，按画布宽度等比换算：

| 元素 | 名片 | 1180 宽卡片 |
| --- | --- | --- |
| 区块标题 | 22px | 50px |
| 正文 | 17px | 36px |
| 列表名 | 20px | 44px |
| 页标题 | 22px | 70px |

星球名片固定 522 宽，按游戏内个人名片版式排版，不使用通用外壳。

---

## 目录结构

```
planet-plugin/
├── index.js                 插件入口，动态加载 apps/
├── apps/
│   ├── codex.js             图鉴、星屿、兑换码查询
│   ├── community.js         菜价、商店、排行、活动
│   ├── help.js              帮助
│   ├── mys.js               米游社：绑定、名片、签到、兑换
│   └── sync.js              数据同步与定时任务
├── src/
│   ├── app/base.js          插件基类：前缀解析、出图、文本回退
│   ├── codex/store.js       图鉴数据索引
│   ├── config/config.js     配置读取
│   ├── mys/account.js       米游社账号与 Cookie 管理
│   ├── mys/hygApi.js        米游社接口封装
│   ├── site/api.js          星谷社区接口
│   └── render/
│       ├── theme.js         设计系统与通用外壳
│       ├── shoot.js         调用宿主渲染器截图
│       ├── profileCard.js   星球名片
│       ├── codexCard.js     图鉴详情与列表
│       ├── codeCard.js      兑换码
│       ├── communityCard.js 菜价 / 商店 / 排行 / 活动
│       ├── helpCard.js      帮助
│       └── cards.js         空结果
├── data/codex/              图鉴数据
├── resources/img/official/  头像与图标运行时缓存
├── scripts/
│   ├── sync-data.mjs        数据同步
│   ├── install.mjs          安装到指定目录
│   └── fetch-cute-font.mjs  可选字体下载
└── config/default.yaml      默认配置
```

---

## 常见问题

**渲染失败，只收到文字**

插件通过宿主渲染器出图。若宿主的 puppeteer 不可用，会自动回退纯文本。检查 Yunzai 启动日志里是否有渲染器报错。

**`p名片` 提示未绑定**

先发 `p绑定ck <Cookie>`。Cookie 需要包含 `ltoken` 与 `ltuid`，建议私聊发送。

**名片显示的是别人的数据**

`p绑定ck` 按 QQ 号隔离存储，存在 `data/bind.json`。若曾用其他方式绑定过，发 `p解绑ck` 后重新绑定。

**图鉴数据不全**

发 `p同步数据` 或执行 `node scripts/sync-data.mjs --force`。

---

## 声明

- 本项目为玩家自制的非官方工具，与米哈游无关。
- 图鉴数据来自公开社区图鉴站，为玩家共建内容，数值以游戏内实际显示为准。
- 插件只读取你自己账号的数据，不做登录、不绕过风控、不修改游戏内容。
- 请勿用于商业用途。

## 许可

MIT
