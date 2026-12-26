import fs from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { pluginRoot } from "../config/config.js"
import { pluginFooter } from "./footer.js"

/**
 * 全站视觉系统。所有卡片共用同一套色板与组件。
 *
 * 面板层次由四层叠加构成：
 *   1. 渐变底      linear-gradient(145deg, #c8d28b, #aebc6e)
 *   2. 内嵌白环    inset 0 0 0 3px rgba(255,255,255,.12)
 *   3. 半透明内层  ::before inset:18px + rgba(255,249,211,.19)
 *   4. 径向高光    ::after 椭圆 radial-gradient + rotate(-18deg)
 *
 * 字号以星球名片（522 宽）为基准，按画布宽度等比换算。
 */
const FONT_CSS_FILE = path.join(pluginRoot, "resources", "fonts", "cute.css")
const FONT_DIR = path.join(pluginRoot, "resources", "fonts", "cute")

let fontCss = ""
let fontMtime = 0

/** 可选可爱字体，默认不注入 */
export function cuteFontCss() {
  try {
    const st = fs.statSync(FONT_CSS_FILE)
    if (!fontCss || st.mtimeMs !== fontMtime) {
      fontCss = fs.readFileSync(FONT_CSS_FILE, "utf8")
      fontMtime = st.mtimeMs
    }
  } catch {
    fontCss = ""
  }
  return fontCss
}

export function hasCuteFont() {
  try {
    return fs.readdirSync(FONT_DIR).some((f) => f.endsWith(".woff2"))
  } catch {
    return false
  }
}

export const THEME_CSS = `
:root{
  --bg:#f0edd9;
  --bar:#4b433e;
  --bar-text:#fff9e8;
  --ink:#4f4438;
  --ink-2:#6b5d4b;
  --ink-3:#8f8370;
  --cream:#fff9e8;
  --cream-2:#f7f3d4;
  --panel-1:#c8d28b;
  --panel-2:#aebc6e;
  --panel-ink:#3f4a2c;
  --gold:#d6ad35;
  --dotted:rgba(255,255,255,.55);
  --line:rgba(185,174,134,.28);
  --r-xl:64px;
  --r-lg:44px;
  --r-md:32px;
  --r-sm:24px;
}
/* PR #5 之后新增的卡片（如 p日常）使用的变量别名，映射回名片旧色板 */
:root{
  --pp-paper-pure:#fff9e8;
  --pp-paper-cream:#f7f3d4;
  --pp-paper-base:#f0edd9;
  --pp-paper-warm:#f0edd9;
  --pp-paper-recess:#e9e4cf;
  --pp-paper-tint:#e2dcc4;
  --pp-group-tan:#e9e1b2;
  --pp-divider-dot:rgba(185,174,134,.35);
  --pp-ring-muted:#c8c2ae;
  --pp-charcoal:#4b433e;
  --pp-charcoal-soft:#5a4f45;
  --pp-slate-dark:#455c5c;
  --pp-gold:#d6ad35;
  --pp-gold-bright:#e9d18b;
  --pp-gold-amber:#c6a12f;
  --pp-gold-soft:#e9d18b;
  --pp-tick-yellow:#f5e6a3;
  --pp-ink-1:#4f4438;
  --pp-ink-2:#6b5d4b;
  --pp-ink-3:#8f8370;
  --pp-ink-4:#b7ab8f;
  --pp-ink-on-dark:#fff9e8;
  --pp-ink-accent:#be6000;
  --pp-ink-coin:#c6a12f;
  --pp-ink-progress:#bb7842;
  --pp-rarity-gold:#d6ad35;
  --pp-rarity-gold-bg:#f8ecc6;
  --pp-rarity-purple:#8a6fc7;
  --pp-rarity-purple-bg:#e8dfeb;
  --pp-rarity-blue:#4f86c6;
  --pp-rarity-blue-bg:#ddeced;
  --pp-rarity-green:#5a9e5a;
  --pp-rarity-green-bg:#e6f0d0;
  --pp-rarity-common:#9a9a9a;
  --pp-rarity-common-bg:#eee9d8;
  --pp-badge-coral:#fa8249;
  --pp-status-done:#5cad91;
  --pp-r-pill:999px;
  --pp-r-xl:64px;
  --pp-r-lg:44px;
  --pp-r-md:32px;
  --pp-r-sm:24px;
  --pp-shadow-card:0 3px 10px rgba(112,94,53,.05);
  --pp-shadow-soft:0 2px 8px rgba(112,94,53,.04);
  --pp-shadow-pill:0 4px 12px rgba(53,46,42,.12);
}
*{box-sizing:border-box;padding:0;margin:0}
html,body{background:var(--bg);color:var(--ink);
  font-family:"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif;
  -webkit-font-smoothing:antialiased}
body{letter-spacing:.2px}

/* ── 顶栏（与名片一致：深棕 + 下沿半圆） ───────────────── */
.topbar{height:150px;background:var(--bar);display:flex;align-items:center;justify-content:center;position:relative}
.topbar:after{content:"";position:absolute;left:0;right:0;bottom:-10px;height:18px;background:var(--bar);
  border-radius:0 0 50% 50%}
.brand{position:relative;color:var(--bar-text);font-size:52px;font-weight:900;letter-spacing:-1px;
  text-shadow:2px 3px 0 rgba(213,205,181,.5)}
.brand:before{content:"✦";position:absolute;left:-30px;top:-20px;font-size:24px;color:#d9e18a;text-shadow:none}
.brand small{font-size:30px;margin-left:12px;color:#d9e18a;letter-spacing:0}

/* ── 页面 ───────────────────────────────────────────── */
.page{position:relative;background:var(--bg);overflow:hidden;padding-bottom:28px}
.main{position:relative;padding:42px 40px 0;z-index:1}

/* ── ① 渐变面板（含四层叠加） ───────────────────────── */
.panel{border-radius:var(--r-xl);background:linear-gradient(145deg,var(--panel-1) 0%,var(--panel-2) 100%);
  padding:26px 24px 22px;box-shadow:inset 0 0 0 3px rgba(255,255,255,.12);position:relative;overflow:hidden;
  margin-bottom:24px}
.panel:before{content:"";position:absolute;inset:18px;border-radius:calc(var(--r-xl) - 20px);
  background:rgba(255,249,211,.19);pointer-events:none}
.panel:after{content:"";position:absolute;right:-24px;top:-28px;width:340px;height:300px;
  background:radial-gradient(ellipse at center,rgba(255,255,255,.26),transparent 68%);
  transform:rotate(-18deg);pointer-events:none}
.panel > *{position:relative;z-index:1}

/* 面板内的奶油小卡（对应名片的 .identity） */
.panel-card{border-radius:var(--r-lg);background:linear-gradient(100deg,#e7dfad 0%,#e9e1b2 70%,#d9d69c 100%);
  position:relative;overflow:hidden;padding:22px 26px}

/* ── ② 胶囊标题（对应名片 .section-title） ───────────── */
.sec-title{height:112px;border-radius:var(--r-lg);background:var(--cream);display:flex;align-items:center;
  padding:0 34px;font-size:50px;font-weight:900;color:#594838;box-shadow:0 3px 10px rgba(112,94,53,.06);
  margin-bottom:22px}
.sec-title:before{content:"✦";font-size:32px;color:#e9d18b;margin-right:18px}

/* ── ③ 点线分隔（对应名片 .dotted-divider） ───────────── */
.dotted{border-top:3px dotted rgba(185,174,134,.35);margin:28px 10px}

/* ── ④ 统计行（半透明 + 点线竖分隔） ─────────────────── */
.stat-row{height:150px;border-radius:var(--r-lg);background:rgba(247,243,211,.58);display:grid;
  align-items:center;text-align:center;position:relative;margin-top:22px}
.stat{position:relative}
.stat:not(:last-child):after{content:"";position:absolute;right:0;top:38px;height:74px;
  border-right:3px dotted var(--dotted)}
.stat-lbl{font-size:30px;font-weight:800;color:#776c56}
.stat-val{font-size:58px;font-weight:900;color:#594638;margin-top:4px;line-height:1.1}
.stat-val small{font-size:30px;margin-left:4px;font-weight:800}

/* ── ⑤ 奶油卡纸（对应名片 .category-card） ───────────── */
.kcard{border-radius:var(--r-md);background:var(--cream);padding:22px 24px;position:relative;
  box-shadow:0 3px 10px rgba(112,94,53,.05)}
.kcard .t{font-size:40px;font-weight:900;color:#5a4a3b;line-height:1.35}
.kcard .s{font-size:32px;font-weight:800;color:#5a4a3b;margin-top:4px}
.kcard .n{font-size:28px;color:#8b8069;margin-top:6px;line-height:1.5}

/* ── ⑥ 进度条 ─────────────────────────────────────── */
.track{height:10px;background:#eee9d8;border-radius:14px;margin-top:14px;overflow:hidden}
.fill{height:100%;width:var(--p,0%);background:var(--accent,var(--gold));border-radius:14px;min-width:5px}

/* ── ⑦ 键值行（点线下划） ─────────────────────────── */
.kvs{background:var(--cream);border-radius:var(--r-lg);padding:12px 30px;
  box-shadow:0 3px 10px rgba(112,94,53,.05)}
.kv{display:flex;gap:26px;align-items:baseline;padding:24px 0;border-bottom:2px dotted rgba(185,174,134,.32);
  font-size:36px;line-height:1.6}
.kv:last-child{border-bottom:none}
.kv .k{flex:0 0 250px;color:#8b8069;font-size:30px;font-weight:800}
.kv .v{flex:1;color:#4f4438;font-weight:700;word-break:break-word}

/* ── ⑧ 标签胶囊 ───────────────────────────────────── */
.chips{display:flex;flex-wrap:wrap;gap:12px;margin-top:16px}
.chip{font-size:28px;font-weight:800;padding:9px 20px;border-radius:24px;background:var(--cream-2);
  color:#7a6a4a;box-shadow:inset 0 0 0 2px rgba(185,174,134,.35)}
.chip.green{background:#e6f0d0;color:#3f5a2c;box-shadow:none}
.chip.gold{background:#f8ecc6;color:#7a5f24;box-shadow:none}
.chip.pink{background:#f8dde3;color:#8a4b58;box-shadow:none}

/* ── ⑨ 正文 ───────────────────────────────────────── */
.prose{font-size:36px;line-height:1.95;color:#6b5d4b;font-weight:600}
.prose p{margin:0 0 16px}
.prose p:last-child{margin-bottom:0}

/* ── ⑩ 提示条（对应名片 .collect-note 的调子） ────────── */
.tip{margin-top:22px;padding:26px 30px;border-radius:var(--r-md);background:#fbf3d4;
  font-size:30px;line-height:1.75;color:#6d5a2a;font-weight:700;position:relative;padding-left:58px}
.tip:before{content:"✦";position:absolute;left:24px;top:20px;font-size:22px;color:#c9a94a}

/* ── 列表行（对应名片 .neighbor） ───────────────────── */
.row{display:flex;gap:22px;align-items:center;background:var(--cream);border-radius:var(--r-md);
  padding:18px 22px;margin-bottom:14px;box-shadow:0 3px 10px rgba(112,94,53,.05)}
.row .ic{width:120px;height:120px;flex:none;border-radius:24px;background:#f1edda;display:grid;
  place-items:center;overflow:hidden;font-size:44px}
.row .ic img{width:100%;height:100%;object-fit:contain}
.row .bd{flex:1;min-width:0}
.row .nm{font-size:44px;font-weight:900;color:#4f4438;line-height:1.3;white-space:nowrap;
  overflow:hidden;text-overflow:ellipsis}
.row .sub{font-size:30px;font-weight:700;color:#8b8069;line-height:1.5;margin-top:4px;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

/* ── 网格 ─────────────────────────────────────────── */
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px}

/* ── 页标题 / 脚注 ────────────────────────────────── */
.page-title{font-size:70px;font-weight:900;color:#4f4438;line-height:1.25;margin-bottom:8px}
.page-sub{font-size:32px;font-weight:700;color:#8b8069;line-height:1.6;margin-bottom:26px}
.footnote{text-align:center;color:#9a9077;font-size:26px;font-weight:700;margin:26px 0 8px}
.pp-footer{
  display:flex;
  align-items:center;
  justify-content:center;
  gap:14px;
  margin:18px 36px 0;
  padding-top:14px;
  border-top:2px dotted var(--line);
  color:#aba087;
  font-size:21px;
  font-weight:600;
  letter-spacing:.3px;
  font-variant-numeric:tabular-nums;
}
.pp-footer .spark{font-size:15px;color:#d9c58a}
`

/** 通用外壳 */
export function shell({ title = "星布谷地", small = "", side = "", body = "", width = 1180, extraCss = "" }) {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=${width}, initial-scale=1">
<style>${THEME_CSS}${extraCss}
body{width:${width}px}
</style></head><body>
<div id="container" class="page">
  <header class="topbar">
    <div class="brand">${esc(title)}${small ? `<small>${esc(small)}</small>` : ""}</div>
  </header>
  ${body}
  <footer class="pp-footer"><span class="spark">✦</span><span>${esc(pluginFooter())}</span><span class="spark">✦</span></footer>
</div></body></html>`
}

export function esc(input) {
  return String(input ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

export function paragraphs(text) {
  const t = String(text || "").trim()
  if (!t) return ""
  return t
    .split(/\n{2,}/)
    .map((p) => `<p>${esc(p.trim()).replace(/\n/g, "<br>")}</p>`)
    .join("")
}

export function fileUrl(p) {
  return pathToFileURL(p).href
}
