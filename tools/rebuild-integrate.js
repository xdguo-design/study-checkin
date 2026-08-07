// 在 newstyle 基座上整合今天做的 4 大特性：
//  ① 计划卡片顶部大图 + 点击换图（图集面板 + localStorage）
//  ② 莫兰迪主题（6 色 THEMES + 色点 + localStorage）
//  ③ 背景切换（本地图 + 渐变，我的页缩略图）
//  ④ 狐狸 SVG 头像（替换 🦊 emoji）
// 全部通过精确锚点替换，锚点不唯一即中止。
const fs = require('fs');
const path = require('path');

const target = path.join(__dirname, '..', 'prototype-checkin.html');
let out = fs.readFileSync(target, 'utf8');
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function rep(oldS, newS, label) {
  const c = out.split(oldS).length - 1;
  console.log('[' + label + '] matches:', c);
  if (c !== 1) throw new Error(label + ' anchor not unique/found: ' + c);
  out = out.replace(oldS, newS);
}

// ============================================================
// ① CSS：卡片大图 + 换图按钮 + 图集面板 + 背景缩略图
// ============================================================
rep(
`/* 通用组件 */`,
`/* 计划卡片顶部大图 + 换图按钮 */
.plan-item { position:relative; overflow:hidden; }
.pi-cover { width:100%; height:90px; border-radius:12px; overflow:hidden; position:relative; margin-bottom:10px; cursor:pointer; }
.pi-cover img { width:100%; height:100%; object-fit:cover; display:block; }
.pi-cover .swap-btn {
  position:absolute; top:6px; right:6px; width:26px; height:26px; border-radius:50%;
  background:rgba(0,0,0,.55); color:#fff; display:flex; align-items:center; justify-content:center;
  cursor:pointer; z-index:2;
}
.pi-cover .swap-btn:active { transform:scale(.9); }

/* 图集选择面板（打卡 sheet 同款 overlay） */
.gal-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:10px; margin-top:14px; }
.gal-thumb { aspect-ratio:3/2; border-radius:10px; overflow:hidden; border:2px solid transparent; cursor:pointer; position:relative; }
.gal-thumb img { width:100%; height:100%; object-fit:cover; display:block; }
.gal-thumb.is-active { border-color:var(--brand); box-shadow:0 0 0 2px var(--brand-soft); }
.gal-thumb.is-active::after { content:'✓'; position:absolute; inset:0; display:flex; align-items:center; justify-content:center; color:#fff; font-size:20px; font-weight:700; text-shadow:0 1px 3px rgba(0,0,0,.5); }

/* 背景切换缩略图（我的页） */
.bg-thumbs { display:flex; gap:8px; overflow-x:auto; scrollbar-width:none; padding:4px 0 2px; }
.bg-thumbs::-webkit-scrollbar { display:none; }
.bg-thumb { flex:0 0 auto; width:52px; height:52px; border-radius:12px; border:1.5px solid var(--border); cursor:pointer; background-size:cover; background-position:center; position:relative; }
.bg-thumb.is-active { border-color:var(--brand); box-shadow:0 0 0 2px var(--brand-soft); }
.bg-thumb.is-active::after { content:'✓'; position:absolute; inset:0; display:flex; align-items:center; justify-content:center; color:#fff; font-size:18px; font-weight:700; text-shadow:0 1px 3px rgba(0,0,0,.5); }

/* 通用组件 */`,
'css-plan-cover');

// ============================================================
// ② HTML：头像 🦊 → 狐狸 SVG（颜色跟 --brand）
// ============================================================
rep(
`<div style="width:60px;height:60px;border-radius:50%;background:var(--brand-soft);display:flex;align-items:center;justify-content:center;font-size:30px">🦊</div>`,
`<div style="width:60px;height:60px;border-radius:50%;background:var(--brand-soft);display:flex;align-items:center;justify-content:center;color:var(--brand)"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8.5c-3.6 0-6.5 2.6-6.5 5.8S8.4 19.8 12 19.8s6.5-2.6 6.5-5.7S15.6 8.5 12 8.5z"/><path d="M6.3 9.2 4 5.4v3.6"/><path d="M17.7 9.2 20 5.4v3.6"/><path d="M10 13.5c.6-.6 1.4-.6 2 0 .6-.6 1.4-.6 2 0"/><path d="M11 16h2"/></svg></div>`,
'html-fox-avatar');

// ============================================================
// ③ HTML：我的页 主题色 + 背景图 设置项（插在"🎨 主题"行前）
// ============================================================
rep(
`<div class="setting-item" onclick="toggleTheme()"><span>🎨 主题</span><span class="si-val" id="themeLabel">浅色 ›</span></div>`,
`<div class="setting-item" style="flex-wrap:wrap;gap:8px">
  <div style="display:flex;align-items:center;justify-content:space-between;width:100%">
    <span>🎨 主题色</span><span class="si-val" id="themeCurName">雾霾蓝 ›</span>
  </div>
  <div class="color-row" id="themeRow" style="display:flex;gap:10px;flex-wrap:wrap">
    <div class="color-dot" data-theme="blue" style="background:#7B99A7" title="雾霾蓝" onclick="event.stopPropagation();applyTheme('blue')"></div>
    <div class="color-dot" data-theme="purple" style="background:#9B8EC0" title="藕荷紫" onclick="event.stopPropagation();applyTheme('purple')"></div>
    <div class="color-dot" data-theme="orange" style="background:#C9A87C" title="奶茶橙" onclick="event.stopPropagation();applyTheme('orange')"></div>
    <div class="color-dot" data-theme="green" style="background:#96A989" title="豆沙绿" onclick="event.stopPropagation();applyTheme('green')"></div>
    <div class="color-dot" data-theme="rose" style="background:#C5A7A0" title="灰玫粉" onclick="event.stopPropagation();applyTheme('rose')"></div>
    <div class="color-dot" data-theme="oat" style="background:#BDB4A8" title="燕麦灰" onclick="event.stopPropagation();applyTheme('oat')"></div>
  </div>
</div>
<div class="setting-item" style="flex-wrap:wrap;gap:8px">
  <div style="display:flex;align-items:center;justify-content:space-between;width:100%">
    <span>🖼️ 背景图</span><span class="si-val" id="bgCurName">晴空 ›</span>
  </div>
  <div class="bg-thumbs" id="bgSwitcher"></div>
</div>
<div class="setting-item" onclick="toggleTheme()"><span>🎨 主题</span><span class="si-val" id="themeLabel">浅色 ›</span></div>`,
'html-settings');

// ============================================================
// ④ CSS：color-dot 圆点
// ============================================================
rep(
`/* 主题切换器（"我的"页顶部） */`,
`/* 主题色圆点 */
.color-dot { width:30px; height:30px; border-radius:50%; cursor:pointer; border:2px solid transparent; }
.color-dot.is-active { border-color:var(--text-h1); box-shadow:0 0 0 2px var(--bg-card) inset, 0 0 0 3px var(--brand-soft); }

/* 主题切换器（"我的"页顶部） */`,
'css-color-dot');

fs.writeFileSync(target, out, 'utf8');
console.log('DONE part-1 (css + html), new size:', out.length);
