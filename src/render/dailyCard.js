import { shell, esc } from "./theme.js"

/**
 * 每日日常清单卡片（基于 DESIGN_SYSTEM.md §4.6：
 *   - #20 种植课题勾选圆点：未完成 #c8c2ae 空心环 / 已完成 #352e2a 实心圆 + #feef5f 亮黄 ✓
 *   - #26 备忘录分组头与左侧 6px 圆角竖色条
 *   - #49 星迹成就完成印章 + 星迹青灰顶部氛围）
 */
const DAILY_CSS = `
.daily-hero{
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:28px;
}
.daily-hero .left{
  flex:1;
  min-width:0;
}
.daily-hero .title-row{
  display:flex;
  align-items:center;
  gap:14px;
  flex-wrap:wrap;
}
.daily-hero .day-pill{
  display:inline-flex;
  align-items:center;
  padding:6px 16px;
  border-radius:var(--pp-r-pill);
  background:var(--pp-paper-base);
  color:var(--pp-ink-2);
  font-size:21px;
  font-weight:700;
  font-variant-numeric:tabular-nums;
}
.daily-hero .sync-row{
  margin-top:10px;
}
.daily-hero .sync-pill{
  display:inline-flex;
  align-items:center;
  gap:6px;
  padding:6px 16px;
  border-radius:var(--pp-r-pill);
  background:var(--pp-rarity-green-bg);
  color:#356956;
  font-size:19px;
  font-weight:700;
}
.daily-hero .sync-pill.is-idle{
  background:var(--pp-paper-recess);
  color:var(--pp-ink-3);
}
.daily-hero .prog-meta{
  display:flex;
  align-items:baseline;
  gap:12px;
  margin-top:16px;
  font-size:25px;
  font-weight:700;
  color:var(--pp-ink-2);
  font-variant-numeric:tabular-nums;
}
.daily-hero .prog-meta strong{
  font-size:34px;
  font-weight:800;
  color:var(--pp-ink-progress);
}
.daily-hero .prog-meta.is-done strong{
  color:var(--pp-status-done);
}
.daily-hero .prog-track{
  height:14px;
  border-radius:var(--pp-r-pill);
  background:var(--pp-paper-recess);
  margin-top:10px;
  overflow:hidden;
}
.daily-hero .prog-fill{
  height:100%;
  border-radius:var(--pp-r-pill);
  background:linear-gradient(90deg, var(--pp-gold) 0%, var(--pp-gold-amber) 100%);
  min-width:0;
}
.daily-hero .prog-fill.is-done{
  background:linear-gradient(90deg, #74c4a8 0%, var(--pp-status-done) 100%);
}
.daily-hero .right{
  flex:none;
}
.daily-badge{
  display:flex;
  flex-direction:column;
  align-items:center;
  justify-content:center;
  min-width:210px;
  padding:16px 24px;
  border-radius:24px;
  background:var(--pp-charcoal);
  color:var(--pp-ink-on-dark);
  text-align:center;
}
.daily-badge .pct{
  font-size:42px;
  font-weight:800;
  color:var(--pp-gold);
  line-height:1.1;
  font-variant-numeric:tabular-nums;
}
.daily-badge .sub{
  margin-top:6px;
  font-size:19px;
  font-weight:600;
  color:rgba(250,248,234,.82);
}

/* #49 完成日期印章 */
.pp-stamp{
  display:flex;
  flex-direction:column;
  align-items:center;
  justify-content:center;
  width:190px;
  height:126px;
  border-radius:28px;
  border:3px dashed #c8be8c;
  background:linear-gradient(180deg, #fffad3 0%, #f5e6a4 100%);
  box-shadow:inset 0 0 0 4px rgba(255,250,217,.7), 0 4px 14px rgba(53,46,42,.08);
  color:#7e5c35;
  transform:rotate(-8deg);
}
.pp-stamp .st-top{
  font-size:24px;
  font-weight:800;
  letter-spacing:1px;
}
.pp-stamp .st-date{
  margin-top:6px;
  font-size:18px;
  font-weight:700;
  color:#9a7b43;
  font-variant-numeric:tabular-nums;
}

/* 双栏分组手账 */
.daily-grid{
  column-count:2;
  column-gap:18px;
}
.dsec{
  break-inside:avoid;
  display:inline-block;
  width:100%;
  margin-bottom:18px;
  background:var(--pp-paper-pure);
  border-radius:var(--pp-r-lg);
  padding:20px 22px 16px;
  box-shadow:var(--pp-shadow-card);
  overflow:hidden;
}
.dsec-head{
  display:flex;
  align-items:center;
  gap:12px;
  padding:11px 18px;
  border-radius:16px;
  background:var(--pp-group-tan);
  margin-bottom:14px;
}
.dsec-head .ic{
  width:38px;
  height:38px;
  border-radius:50%;
  background:var(--pp-paper-pure);
  display:grid;
  place-items:center;
  font-size:22px;
  flex:none;
}
.dsec-head .tt{
  font-size:28px;
  font-weight:700;
  color:var(--pp-ink-1);
}
.dsec-head .cnt{
  margin-left:auto;
  padding:4px 14px;
  border-radius:var(--pp-r-pill);
  background:var(--pp-paper-pure);
  color:var(--pp-ink-progress);
  font-size:21px;
  font-weight:800;
  font-variant-numeric:tabular-nums;
}
.dsec-head .cnt.is-done{
  background:var(--pp-status-done);
  color:var(--pp-ink-on-dark);
}

/* #20 + #26 手账勾选行 */
.dlist{
  display:flex;
  flex-direction:column;
  gap:10px;
}
.drow{
  position:relative;
  display:flex;
  align-items:center;
  gap:14px;
  padding:13px 16px 13px 22px;
  border-radius:16px;
  background:var(--pp-paper-base);
}
.drow::before{
  content:"";
  position:absolute;
  left:7px;
  top:10px;
  bottom:10px;
  width:6px;
  border-radius:99px;
  background:var(--pp-gold);
}
.drow.is-done{
  background:rgba(236,234,212,.58);
}
.drow.is-done::before{
  background:var(--pp-status-done);
}
.dcheck{
  width:32px;
  height:32px;
  flex:none;
  border-radius:50%;
  border:4px solid var(--pp-ring-muted);
  display:grid;
  place-items:center;
  font-size:19px;
  font-weight:900;
  line-height:1;
}
.drow.is-done .dcheck{
  background:var(--pp-charcoal);
  border-color:var(--pp-charcoal);
  color:var(--pp-tick-yellow);
}
.dname{
  flex:1;
  min-width:0;
  font-size:27px;
  font-weight:700;
  color:var(--pp-ink-1);
  white-space:nowrap;
  overflow:hidden;
  text-overflow:ellipsis;
}
.drow.is-done .dname{
  color:var(--pp-ink-3);
}
.dtag{
  flex:none;
  padding:4px 12px;
  border-radius:var(--pp-r-pill);
  background:var(--pp-rarity-green-bg);
  color:#356956;
  font-size:18px;
  font-weight:700;
}
.dtag.lv{
  background:var(--pp-paper-pure);
  color:var(--pp-ink-2);
  font-variant-numeric:tabular-nums;
}
.dhint{
  margin-top:12px;
  font-size:20px;
  font-weight:600;
  color:var(--pp-ink-3);
  padding-left:4px;
}

/* 友邻好感全宽网格（同步多位友邻时紧凑排布） */
.nb-grid{
  display:grid;
  grid-template-columns:repeat(3, 1fr);
  gap:12px;
}
.nb-grid .drow{
  padding:12px 14px 12px 20px;
}
.nb-grid .dname{
  font-size:25px;
}

/* 长期忽略收纳条 */
.ignored-bar{
  display:flex;
  align-items:center;
  flex-wrap:wrap;
  gap:10px;
  padding:14px 20px;
  border-radius:var(--pp-r-md);
  background:var(--pp-paper-recess);
  margin-bottom:16px;
  font-size:21px;
  font-weight:600;
  color:var(--pp-ink-3);
}
.ignored-bar .lbl{
  font-weight:700;
  color:var(--pp-ink-2);
}
.ignored-bar .ig-chip{
  padding:4px 13px;
  border-radius:var(--pp-r-pill);
  background:var(--pp-paper-pure);
  color:var(--pp-ink-3);
  font-size:19px;
}
.ignored-bar .ig-tip{
  margin-left:auto;
  font-size:18px;
  color:var(--pp-ink-3);
}

.cmd-bar{
  text-align:center;
  color:var(--pp-ink-3);
  font-size:21px;
  font-weight:600;
  margin:10px 0 4px;
  line-height:1.6;
}
.cmd-bar code{
  display:inline-block;
  padding:2px 10px;
  margin:0 3px;
  border-radius:10px;
  background:var(--pp-paper-base);
  color:var(--pp-charcoal);
  font-family:inherit;
  font-weight:700;
}
`

function renderTaskRow(t) {
  const badges = []
  if (t.favorLevel > 0) badges.push(`<span class="dtag lv">Lv.${t.favorLevel}</span>`)
  if (t.done && t.source === "mys") badges.push(`<span class="dtag">米游社</span>`)
  return `<div class="drow${t.done ? " is-done" : ""}">
    <span class="dcheck">${t.done ? "✓" : ""}</span>
    <span class="dname">${esc(t.name)}</span>
    ${badges.join("")}
  </div>`
}

function renderGroupCard(g, { fullWidth = false, hint = "" } = {}) {
  const groupDone = g.totalCount > 0 && g.doneCount === g.totalCount
  return `<div class="dsec${fullWidth ? " dsec-full" : ""}">
    <div class="dsec-head">
      <span class="ic">${esc(g.icon)}</span>
      <span class="tt">${esc(g.title)}</span>
      <span class="cnt${groupDone ? " is-done" : ""}">${g.doneCount}/${g.totalCount}</span>
    </div>
    <div class="${fullWidth ? "nb-grid" : "dlist"}">${g.items.map(renderTaskRow).join("")}</div>
    ${hint ? `<div class="dhint">${esc(hint)}</div>` : ""}
  </div>`
}

/** 渲染每日日常清单 HTML */
export function dailyCard(view, { playerName = "", mysBound = false } = {}) {
  const pct = view.totalCount > 0 ? Math.round((view.doneCount / view.totalCount) * 100) : 0
  const remain = Math.max(0, view.totalCount - view.doneCount)

  const neighborGroup = view.groups.find((g) => g.id === "neighbors")
  const splitNeighbors = Boolean(neighborGroup && view.hasSyncedNeighbors && neighborGroup.items.length >= 3)
  const mainGroups = splitNeighbors ? view.groups.filter((g) => g.id !== "neighbors") : view.groups

  const mainHtml = mainGroups
    .map((g) =>
      renderGroupCard(g, {
        hint: g.id === "neighbors" && !view.hasSyncedNeighbors ? "绑 CK 后发「p日常 同步友邻」可展开每位入住友邻" : ""
      })
    )
    .join("")

  const nbHtml = splitNeighbors ? renderGroupCard(neighborGroup, { fullWidth: true }) : ""

  const ignoredHtml = view.ignoredTasks.length
    ? `<div class="ignored-bar">
        <span class="lbl">已长期忽略（${view.ignoredTasks.length}）</span>
        ${view.ignoredTasks.map((t) => `<span class="ig-chip">${esc(t.name)}</span>`).join("")}
        <span class="ig-tip">发「p日常 恢复 &lt;项&gt;」恢复</span>
      </div>`
    : ""

  const rightBadge = view.allDone
    ? `<div class="pp-stamp">
        <div class="st-top">✦ 今日全清 ✦</div>
        <div class="st-date">${esc(view.day.replace(/-/g, "/"))}</div>
      </div>`
    : `<div class="daily-badge">
        <div class="pct">${pct}%</div>
        <div class="sub">剩余 ${remain} 项待办</div>
      </div>`

  const title = playerName ? `${playerName}的日常清单` : "今日日常清单"

  const body = `
  <div class="main">
    <div class="hero">
      <div class="daily-hero">
        <div class="left">
          <div class="title-row">
            <div class="t">${esc(title)}</div>
            <span class="day-pill">${esc(view.day)}</span>
          </div>
          <div class="sync-row">
            <span class="sync-pill${mysBound ? "" : " is-idle"}">${mysBound ? "✦ 部分项目自动标记完成" : "未绑定ck · 绑定后部分项目可自动标记完成"}</span>
          </div>
          <div class="prog-meta${view.allDone ? " is-done" : ""}">
            <span>今日进度</span>
            <strong>${view.doneCount} / ${view.totalCount}</strong>
            <span>（每日 06:00 刷新）</span>
          </div>
          <div class="prog-track">
            <div class="prog-fill${view.allDone ? " is-done" : ""}" style="width:${pct}%"></div>
          </div>
        </div>
        <div class="right">${rightBadge}</div>
      </div>
    </div>
    ${mainHtml ? `<div class="daily-grid">${mainHtml}</div>` : `<div class="kcard"><div class="n">当前所有日常项都已忽略，发「p日常 恢复 &lt;项&gt;」重新启用。</div></div>`}
    ${nbHtml}
    ${ignoredHtml}
    <div class="cmd-bar">
      打卡 <code>p日常 完成 种田 砍树</code> · 忽略 <code>p日常 忽略 养花</code> · 同步 <code>p日常 同步友邻</code> · 自定义 <code>p日常 添加 名称</code>
    </div>
  </div>`

  return shell({
    title: "星布谷地",
    small: "日常手账",
    side: `距刷新 ${view.countdown}`,
    scene: "daily",
    body,
    width: 1180,
    extraCss: DAILY_CSS
  })
}

/** 纯文本兜底 */
export function dailyText(view, { playerName = "" } = {}) {
  const head = `【${playerName ? `${playerName}的` : "今日"}日常清单】${view.day}　进度 ${view.doneCount}/${view.totalCount}（距 06:00 刷新 ${view.countdown}）`
  const lines = [head, ""]
  for (const g of view.groups) {
    lines.push(`${g.icon} ${g.title}（${g.doneCount}/${g.totalCount}）`)
    for (const t of g.items) {
      const mark = t.done ? "✓" : "○"
      const extra = [t.favorLevel > 0 ? `Lv.${t.favorLevel}` : "", t.done && t.source === "mys" ? "米游社" : ""]
        .filter(Boolean)
        .join("·")
      lines.push(`  ${mark} ${t.name}${extra ? `（${extra}）` : ""}`)
    }
    lines.push("")
  }
  if (view.ignoredTasks.length) {
    lines.push(`已长期忽略：${view.ignoredTasks.map((t) => t.name).join("、")}`)
  }
  lines.push("用法：p日常 完成 <项…> | p日常 取消 <项…> | p日常 忽略/恢复 <项> | p日常 同步友邻")
  return lines.join("\n")
}
