import fs from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { pluginRoot } from "../config/config.js"
import { pluginFooter } from "./footer.js"

/**
 * 全站视觉系统（基于《星布谷地》实机 UI 设计语言）。
 *
 * 核心气质：温润手账纸品 × 浓咖炭黑 (#352e2a) / 蜂蜜黄 (#f4c85d) 双视觉锚点。
 * - 三层暖米纸：#faf8ea (前景卡) / #ecead4 (标准纸面) / #e2e1ca (内嵌凹槽)
 * - 轻量悬浮顶栏：左侧深炭黑胶囊双 Tab，右侧状态胶囊
 * - 低饱和莫兰迪品质色 + 分场景顶部氛围柔光
 * - 字号针对移动端 QQ 聊天图直看优化（1180px 画布缩放到手机屏仍清晰不吃力）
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
  /* ── 1. 纸面与中性容器色（实测 Hex） ── */
  --pp-paper-pure:#faf8ea;
  --pp-paper-cream:#fffad9;
  --pp-paper-base:#ecead4;
  --pp-paper-warm:#eeecd4;
  --pp-paper-recess:#e2e1ca;
  --pp-paper-tint:#dedcc4;
  --pp-group-tan:#e7dec0;
  --pp-divider-dot:#d9d6c6;
  --pp-ring-muted:#c8c2ae;

  /* ── 2. 双视觉锚点：浓咖炭黑 + 蜂蜜黄 ── */
  --pp-charcoal:#352e2a;
  --pp-charcoal-soft:#4f4940;
  --pp-slate-dark:#455c5c;
  --pp-gold:#f4c85d;
  --pp-gold-bright:#f5d468;
  --pp-gold-amber:#db9a1c;
  --pp-gold-soft:#e0c16d;
  --pp-tick-yellow:#feef5f;

  /* ── 3. 文字层级 ── */
  --pp-ink-1:#5a4732;
  --pp-ink-2:#7e5c35;
  --pp-ink-3:#8f8370;
  --pp-ink-4:#b7ab8f;
  --pp-ink-on-dark:#faf8ea;
  --pp-ink-accent:#be6000;
  --pp-ink-coin:#cb9e33;
  --pp-ink-progress:#bb7842;

  /* ── 4. 低饱和莫兰迪品质色 ── */
  --pp-rarity-gold:#d3a63c;
  --pp-rarity-gold-bg:#f7ecc8;
  --pp-rarity-purple:#9f84a6;
  --pp-rarity-purple-bg:#e8dfeb;
  --pp-rarity-blue:#83b4ba;
  --pp-rarity-blue-bg:#ddeced;
  --pp-rarity-green:#5cad91;
  --pp-rarity-green-bg:#d8e6de;
  --pp-rarity-common:#908d80;
  --pp-rarity-common-bg:#e5e2d3;

  /* ── 5. 状态语义 ── */
  --pp-badge-coral:#fa8249;
  --pp-status-done:#5cad91;

  /* ── 6. 圆角与柔阴影 ── */
  --pp-r-pill:999px;
  --pp-r-xl:32px;
  --pp-r-lg:26px;
  --pp-r-md:20px;
  --pp-r-sm:14px;
  --pp-shadow-card:0 4px 16px rgba(53,46,42,.06);
  --pp-shadow-soft:0 2px 8px rgba(53,46,42,.04);
  --pp-shadow-pill:0 4px 12px rgba(53,46,42,.12);

  /* ── 兼容旧变量别名 ── */
  --bg:var(--pp-paper-warm);
  --bar:var(--pp-charcoal);
  --bar-text:var(--pp-ink-on-dark);
  --ink:var(--pp-ink-1);
  --ink-2:var(--pp-ink-2);
  --ink-3:var(--pp-ink-3);
  --cream:var(--pp-paper-pure);
  --cream-2:var(--pp-paper-base);
  --panel-1:#c8d28b;
  --panel-2:#aebc6e;
  --panel-ink:#3f4a2c;
  --gold:var(--pp-gold);
  --dotted:var(--pp-divider-dot);
  --line:rgba(185,174,134,.28);
  --r-xl:var(--pp-r-xl);
  --r-lg:var(--pp-r-lg);
  --r-md:var(--pp-r-md);
  --r-sm:var(--pp-r-sm);
}

*{box-sizing:border-box;padding:0;margin:0}
html,body{
  background:var(--pp-paper-warm);
  color:var(--pp-ink-1);
  font-family:"PingFang SC","Hiragino Sans GB","Noto Sans CJK SC","Microsoft YaHei",sans-serif;
  -webkit-font-smoothing:antialiased;
}
body{letter-spacing:.2px}
.num{font-variant-numeric:tabular-nums;letter-spacing:.3px}
.coin-ic{display:inline-flex;align-items:center;justify-content:center;width:1em;height:1em;flex:none;vertical-align:-.12em}
.coin-ic svg{width:100%;height:100%;display:block}

/* ── 页面画布与多场景顶部柔光（前景卡统一保持奶油纸面） ── */
.page{
  position:relative;
  background-color:var(--pp-paper-warm);
  background-image:
    radial-gradient(circle at 12% 4%, rgba(255,250,217,.65) 0%, transparent 40%),
    radial-gradient(circle at 88% 8%, rgba(244,200,93,.14) 0%, transparent 36%),
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cpath d='M60 18 L64 28 L75 29 L67 36 L69 47 L60 41 L51 47 L53 36 L45 29 L56 28 Z' fill='%23b5aa8a' fill-opacity='.065'/%3E%3Ccircle cx='18' cy='86' r='3' fill='%23b5aa8a' fill-opacity='.08'/%3E%3C/svg%3E");
  overflow:hidden;
  padding-bottom:26px;
}
.page.scene-codex{
  background-image:
    linear-gradient(180deg, rgba(172,199,231,.32) 0%, rgba(211,238,255,.16) 150px, rgba(238,236,212,0) 320px),
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cpath d='M60 18 L64 28 L75 29 L67 36 L69 47 L60 41 L51 47 L53 36 L45 29 L56 28 Z' fill='%2383b4ba' fill-opacity='.075'/%3E%3Ccircle cx='18' cy='86' r='3' fill='%2383b4ba' fill-opacity='.09'/%3E%3C/svg%3E");
}
.page.scene-market{
  background-image:
    linear-gradient(180deg, rgba(245,200,106,.42) 0%, rgba(253,240,185,.28) 170px, rgba(238,236,212,0) 340px),
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cpath d='M60 18 L64 28 L75 29 L67 36 L69 47 L60 41 L51 47 L53 36 L45 29 L56 28 Z' fill='%23cb9e33' fill-opacity='.075'/%3E%3Ccircle cx='18' cy='86' r='3' fill='%23cb9e33' fill-opacity='.09'/%3E%3C/svg%3E");
}
.page.scene-order{
  background-image:
    linear-gradient(180deg, rgba(178,213,199,.42) 0%, rgba(178,213,199,.16) 170px, rgba(238,236,212,0) 340px),
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cpath d='M60 18 L64 28 L75 29 L67 36 L69 47 L60 41 L51 47 L53 36 L45 29 L56 28 Z' fill='%235cad91' fill-opacity='.075'/%3E%3Ccircle cx='18' cy='86' r='3' fill='%235cad91' fill-opacity='.09'/%3E%3C/svg%3E");
}
.page.scene-forest{
  background-image:
    linear-gradient(180deg, rgba(161,199,159,.34) 0%, rgba(207,213,105,.16) 150px, rgba(238,236,212,0) 320px),
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cpath d='M60 18 L64 28 L75 29 L67 36 L69 47 L60 41 L51 47 L53 36 L45 29 L56 28 Z' fill='%237e8f50' fill-opacity='.075'/%3E%3Ccircle cx='18' cy='86' r='3' fill='%237e8f50' fill-opacity='.09'/%3E%3C/svg%3E");
}
.page.scene-daily{
  background-image:
    linear-gradient(180deg, rgba(132,178,175,.38) 0%, rgba(178,207,214,.18) 170px, rgba(238,236,212,0) 340px),
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cpath d='M60 18 L64 28 L75 29 L67 36 L69 47 L60 41 L51 47 L53 36 L45 29 L56 28 Z' fill='%23455c5c' fill-opacity='.075'/%3E%3Ccircle cx='18' cy='86' r='3' fill='%23455c5c' fill-opacity='.09'/%3E%3C/svg%3E");
}

/* ── 轻量悬浮顶栏（参考游戏 #30 炭黑双 Tab + 状态胶囊） ── */
.topbar{
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:16px;
  padding:28px 36px 8px;
  position:relative;
  z-index:2;
}
.pp-seg-tabs{
  display:inline-flex;
  align-items:center;
  gap:4px;
  padding:6px;
  background:var(--pp-charcoal);
  border-radius:var(--pp-r-pill);
  box-shadow:var(--pp-shadow-pill);
}
.pp-seg-brand{
  display:inline-flex;
  align-items:center;
  gap:8px;
  padding:10px 24px;
  border-radius:var(--pp-r-pill);
  background:var(--pp-gold);
  color:var(--pp-ink-1);
  font-size:28px;
  font-weight:800;
  line-height:1.15;
}
.pp-seg-brand .spark{font-size:20px;color:var(--pp-ink-2)}
.pp-seg-mod{
  padding:10px 24px 10px 18px;
  color:var(--pp-ink-on-dark);
  font-size:26px;
  font-weight:700;
  line-height:1.15;
}
.pp-top-side{
  display:inline-flex;
  align-items:center;
  gap:10px;
  padding:12px 24px;
  border-radius:var(--pp-r-pill);
  background:var(--pp-charcoal);
  color:var(--pp-ink-on-dark);
  font-size:24px;
  font-weight:700;
  font-variant-numeric:tabular-nums;
  box-shadow:var(--pp-shadow-pill);
}
.pp-top-side .dot{
  width:11px;
  height:11px;
  border-radius:50%;
  background:var(--pp-gold);
  box-shadow:0 0 0 3px rgba(244,200,93,.22);
  flex:none;
}

.main{position:relative;padding:20px 36px 0;z-index:1}

/* ── 统一手账 Hero 头卡（底部留足呼吸感，与柔波互不粘连） ── */
.hero{
  position:relative;
  border-radius:var(--pp-r-xl);
  background:var(--pp-paper-pure);
  padding:28px 32px 40px;
  margin-bottom:22px;
  box-shadow:var(--pp-shadow-card), inset 0 0 0 2px rgba(255,250,217,.9);
  overflow:hidden;
}
.hero::after{
  content:"";
  position:absolute;
  left:-8%;
  right:-8%;
  bottom:-36px;
  height:48px;
  border-radius:50% 50% 0 0;
  background:rgba(226,225,202,.46);
  pointer-events:none;
}
.hero > *{position:relative;z-index:1}
.hero .inner{
  display:flex;
  gap:28px;
  align-items:center;
}
.hero .t{
  font-size:44px;
  font-weight:800;
  color:var(--pp-ink-1);
  line-height:1.25;
}
.hero .s{
  font-size:26px;
  font-weight:600;
  color:var(--pp-ink-2);
  margin-top:10px;
  line-height:1.55;
}

/* ── ① 手账奶油面板 ── */
.panel{
  border-radius:var(--pp-r-lg);
  background:var(--pp-paper-pure);
  padding:24px 28px;
  box-shadow:var(--pp-shadow-card);
  position:relative;
  overflow:hidden;
  margin-bottom:22px;
}
.panel-card{
  border-radius:var(--pp-r-md);
  background:var(--pp-paper-base);
  padding:18px 22px;
}

/* ── ② 区块标题（参考 #26 分组条 + 蜂蜜黄圆角竖条） ── */
.sec-title{
  display:flex;
  align-items:center;
  gap:14px;
  padding:13px 22px;
  border-radius:var(--pp-r-md);
  background:var(--pp-group-tan);
  font-size:32px;
  font-weight:700;
  color:var(--pp-ink-1);
  margin-bottom:20px;
}
.sec-title::before{
  content:"";
  width:8px;
  height:28px;
  border-radius:var(--pp-r-pill);
  background:var(--pp-gold-amber);
  flex:none;
}

/* ── ③ 带端点圆点的点虚线（参考 #15/#26） ── */
.dotted{
  position:relative;
  height:2px;
  border-top:2px dotted var(--pp-divider-dot);
  margin:22px 6px;
}
.dotted::before,.dotted::after{
  content:"";
  position:absolute;
  top:-4px;
  width:6px;
  height:6px;
  border-radius:50%;
  background:var(--pp-divider-dot);
}
.dotted::before{left:-4px}
.dotted::after{right:-4px}

/* ── ④ 统计行 ── */
.stat-row{
  border-radius:var(--pp-r-lg);
  background:var(--pp-paper-base);
  padding:20px 0;
  display:grid;
  align-items:center;
  text-align:center;
  position:relative;
  margin-top:20px;
}
.stat{position:relative}
.stat:not(:last-child):after{
  content:"";
  position:absolute;
  right:0;
  top:14px;
  bottom:14px;
  border-right:2px dotted var(--pp-divider-dot);
}
.stat-lbl{font-size:24px;font-weight:600;color:var(--pp-ink-3)}
.stat-val{font-size:42px;font-weight:800;color:var(--pp-ink-1);margin-top:6px;line-height:1.15;font-variant-numeric:tabular-nums}
.stat-val small{font-size:24px;margin-left:4px;font-weight:700}

/* ── ⑤ 奶油卡纸 ── */
.kcard{
  border-radius:var(--pp-r-md);
  background:var(--pp-paper-pure);
  padding:22px 26px;
  position:relative;
  box-shadow:var(--pp-shadow-card);
}
.kcard .t{font-size:32px;font-weight:800;color:var(--pp-ink-1);line-height:1.35}
.kcard .s{font-size:26px;font-weight:700;color:var(--pp-ink-2);margin-top:6px}
.kcard .n{font-size:24px;color:var(--pp-ink-3);margin-top:8px;line-height:1.55}

/* ── ⑥ 进度条 ── */
.track{height:12px;background:var(--pp-paper-recess);border-radius:var(--pp-r-pill);margin-top:14px;overflow:hidden}
.fill{height:100%;width:var(--p,0%);background:var(--accent,var(--pp-gold));border-radius:var(--pp-r-pill);min-width:6px}

/* ── ⑦ 键值行（手机直看舒适字号） ── */
.kvs{
  background:var(--pp-paper-pure);
  border-radius:var(--pp-r-lg);
  padding:10px 30px;
  margin-bottom:22px;
  box-shadow:var(--pp-shadow-card);
}
.kv{
  display:flex;
  gap:24px;
  align-items:baseline;
  padding:18px 0;
  border-bottom:2px dotted var(--pp-divider-dot);
  font-size:31px;
  line-height:1.55;
}
.kv:last-child{border-bottom:none}
.kv .k{flex:0 0 212px;color:var(--pp-ink-3);font-size:27px;font-weight:600}
.kv .v{flex:1;color:var(--pp-ink-1);font-weight:600;word-break:break-word;font-variant-numeric:tabular-nums}

/* ── ⑧ 标签胶囊 ── */
.chips{display:flex;flex-wrap:wrap;gap:12px;margin-top:14px}
.chip{
  font-size:24px;
  font-weight:700;
  padding:8px 18px;
  border-radius:var(--pp-r-pill);
  background:var(--pp-paper-base);
  color:var(--pp-ink-2);
}
.chip.dark{background:var(--pp-charcoal);color:var(--pp-ink-on-dark)}
.chip.gold{background:var(--pp-gold);color:var(--pp-ink-1)}
.chip.green{background:var(--pp-rarity-green-bg);color:#356956}
.chip.pink{background:#f2dfe4;color:#8a4b58}

/* ── ⑨ 正文 ── */
.prose{font-size:30px;line-height:1.8;color:var(--pp-ink-2);font-weight:500}
.prose p{margin:0 0 14px}
.prose p:last-child{margin-bottom:0}

/* ── ⑩ 提示条 ── */
.tip{
  margin-top:20px;
  padding:20px 26px 20px 56px;
  border-radius:var(--pp-r-md);
  background:var(--pp-paper-cream);
  border:2px solid rgba(244,200,93,.45);
  font-size:25px;
  line-height:1.7;
  color:var(--pp-ink-2);
  font-weight:600;
  position:relative;
}
.tip:before{content:"✦";position:absolute;left:22px;top:18px;font-size:24px;color:var(--pp-gold-amber)}

/* ── 列表行 ── */
.row{
  display:flex;
  gap:20px;
  align-items:center;
  background:var(--pp-paper-pure);
  border-radius:var(--pp-r-md);
  padding:18px 22px;
  margin-bottom:14px;
  box-shadow:var(--pp-shadow-card);
}
.row .ic{
  width:92px;
  height:92px;
  flex:none;
  border-radius:18px;
  background:var(--pp-paper-base);
  display:grid;
  place-items:center;
  overflow:hidden;
  font-size:40px;
}
.row .ic img{width:100%;height:100%;object-fit:contain}
.row .bd{flex:1;min-width:0}
.row .nm{font-size:30px;font-weight:700;color:var(--pp-ink-1);line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.row .sub{font-size:24px;font-weight:500;color:var(--pp-ink-3);line-height:1.45;margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

/* ── 网格 ── */
.grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}

/* ── 页标题 / 脚注 / 统一署名 ── */
.page-head{
  display:flex;
  align-items:flex-end;
  justify-content:space-between;
  gap:16px;
  margin-bottom:22px;
  padding:4px 4px 0;
}
.page-title{font-size:48px;font-weight:800;color:var(--pp-ink-1);line-height:1.2}
.page-sub{font-size:26px;font-weight:600;color:var(--pp-ink-3);line-height:1.5;margin-top:8px;font-variant-numeric:tabular-nums}
.footnote{
  text-align:center;
  color:var(--pp-ink-3);
  font-size:23px;
  font-weight:600;
  margin:24px 0 6px;
  font-variant-numeric:tabular-nums;
}
.pp-footer{
  display:flex;
  align-items:center;
  justify-content:center;
  gap:14px;
  margin:18px 36px 0;
  padding-top:14px;
  border-top:2px dotted var(--pp-divider-dot);
  color:var(--pp-ink-4);
  font-size:21px;
  font-weight:600;
  letter-spacing:.3px;
  font-variant-numeric:tabular-nums;
}
.pp-footer .spark{
  font-size:15px;
  color:var(--pp-gold-soft);
}
`

/** 通用外壳 */
export function shell({
  title = "星布谷地",
  small = "",
  side = "",
  body = "",
  width = 1180,
  extraCss = "",
  scene = "paper",
  footer = true
}) {
  const safeScene = ["paper", "codex", "market", "order", "forest", "daily"].includes(scene) ? scene : "paper"
  const footerText = footer === false ? "" : (typeof footer === "string" ? footer : pluginFooter())
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=${width}, initial-scale=1">
<style>${THEME_CSS}${extraCss}
body{width:${width}px}
</style></head><body>
<div id="container" class="page scene-${safeScene}">
  <header class="topbar">
    <div class="pp-seg-tabs">
      <span class="pp-seg-brand"><span class="spark">✦</span>${esc(title)}</span>
      ${small ? `<span class="pp-seg-mod">${esc(small)}</span>` : ""}
    </div>
    ${side ? `<div class="pp-top-side"><span class="dot"></span><span>${esc(side)}</span></div>` : ""}
  </header>
  ${body}
  ${footerText ? `<footer class="pp-footer"><span class="spark">✦</span><span>${esc(footerText)}</span><span class="spark">✦</span></footer>` : ""}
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

/** 游戏内「碎钱」货币图标（对照实机 #22 / #42 描摹：金底棕边 + 内环 + 幼枝纹） */
export function suiqianIcon(size = "1em") {
  return `<span class="coin-ic" style="width:${size};height:${size}" aria-label="碎钱"><svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><circle cx="20" cy="20" r="18" fill="#f2c445" stroke="#5b3e14" stroke-width="2.6"/><path d="M9 15 A13 13 0 0 1 25 8" fill="none" stroke="#fff2b2" stroke-width="2.2" stroke-linecap="round" opacity=".72"/><circle cx="20" cy="20" r="12.2" fill="none" stroke="#be881b" stroke-width="2.4"/><path d="M13.2 29.2 L22.6 15.2 M18.2 21.8 L16.2 16.5 M17.2 23.6 L23.2 23.2" fill="none" stroke="#be881b" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`
}
