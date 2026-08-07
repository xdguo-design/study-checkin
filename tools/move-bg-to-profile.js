// 把「背景切换器」从右上角悬浮移到「我的」Tab 设置页
// 改 3 处：
//   ① CSS：.bg-switcher 从悬浮玻璃面板 → 设置项内联的横向缩略图行
//   ② HTML：把悬浮 #bgSwitcher 容器删掉，在「主题（亮/暗）」设置行后插入一个「背景图」设置行
//   ③ JS：renderBgSwitcher 渲染目标改为新的内联容器，渲染逻辑不变
const fs = require('fs');
const path = require('path');

const target = path.join(__dirname, '..', 'prototype-checkin.html');
let out = fs.readFileSync(target, 'utf8');

// ---------- ① CSS：替换 .bg-switcher / .bg-dot 整块 ----------
const oldCss = `  /* ---------- 背景切换器（右上角悬浮，轻量玻璃面板） ---------- */
  .bg-switcher {
    position: absolute;
    top: 52px;
    right: 14px;
    z-index: 15;
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 6px;
    background: rgba(255, 255, 255, .22);
    border: 1px solid rgba(255, 255, 255, .4);
    border-radius: 999px;
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    box-shadow: 0 4px 12px rgba(0, 0, 0, .08);
  }
  .bg-dot {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    border: 1.5px solid rgba(255, 255, 255, .7);
    cursor: pointer;
    background-size: cover;
    background-position: center;
    transition: transform .15s ease, border-color .15s ease, box-shadow .15s ease;
  }
  .bg-dot:active { transform: scale(.9); }
  .bg-dot.is-active {
    border-color: var(--yellow);
    box-shadow: 0 0 0 2px rgba(242, 246, 166, .8);
  }`;

const newCss = `  /* ---------- 背景选择行（设置页内联横向缩略图） ---------- */
  .bg-thumbs {
    display: flex;
    gap: 8px;
    overflow-x: auto;
    scrollbar-width: none;
    padding: 4px 0 2px;
  }
  .bg-thumbs::-webkit-scrollbar { display: none; }
  .bg-thumb {
    flex: 0 0 auto;
    width: 52px;
    height: 52px;
    border-radius: 12px;
    border: 1.5px solid rgba(17, 17, 17, .12);
    cursor: pointer;
    background-size: cover;
    background-position: center;
    position: relative;
    transition: transform .15s ease, border-color .15s ease, box-shadow .15s ease;
  }
  .bg-thumb:active { transform: scale(.92); }
  .bg-thumb.is-active {
    border-color: var(--ink);
    box-shadow: 0 0 0 2px var(--yellow);
  }
  .bg-thumb.is-active::after {
    content: '✓';
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    font-size: 18px;
    font-weight: 700;
    text-shadow: 0 1px 3px rgba(0, 0, 0, .4);
  }
  /* 设置行：竖向排列（图标+标题在上，缩略图在下） */
  .set-row.col { flex-direction: column; align-items: stretch; gap: 8px; }
  .set-row.col > .set-head { display: flex; align-items: center; gap: 12px; }
  .set-row.col .set-label { flex: 1; }`;

{
  const c = out.split(oldCss).length - 1;
  console.log('[1] css matches:', c);
  if (c !== 1) throw new Error('css block not unique/found: ' + c);
  out = out.replace(oldCss, newCss);
}

// ---------- ② HTML：删悬浮容器 + 在「主题」行后插入「背景图」设置行 ----------
// 2a 删掉悬浮切换器容器
const oldFloat = `    <!-- 背景切换器：备选背景，点击即换 -->
    <div class="bg-switcher" id="bgSwitcher"></div>`;
{
  const c = out.split(oldFloat).length - 1;
  console.log('[2a] float html matches:', c);
  if (c !== 1) throw new Error('float html not unique/found: ' + c);
  out = out.replace(oldFloat, '\n'); // 留一行空，保持排版
}

// 2b 在「主题（亮/暗）」行之后插入新的「背景图」设置行
const themeRow = `          <div class="set-row" onclick="toast('主题切换（P2 敬请期待）')">
            <div class="set-ico"><svg class="icon-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19"/></svg></div>
            <div class="set-label">主题（亮 / 暗）</div>
            <div class="set-val">亮色 ›</div>
          </div>`;

const bgRow = `          <div class="set-row col" style="align-items:stretch;">
            <div class="set-head">
              <div class="set-ico"><svg class="icon-svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/></svg></div>
              <div class="set-label">背景图</div>
              <div class="set-val" id="bgCurName">晴空 ›</div>
            </div>
            <div class="bg-thumbs" id="bgSwitcher"></div>
          </div>`;
{
  const c = out.split(themeRow).length - 1;
  console.log('[2b] theme row matches:', c);
  if (c !== 1) throw new Error('theme row not unique/found: ' + c);
  out = out.replace(themeRow, themeRow + '\n' + bgRow);
}

// ---------- ③ JS：renderBgSwitcher 渲染目标改为横向缩略图 ----------
const oldRender = `  function renderBgSwitcher() {
    var box = document.getElementById('bgSwitcher');
    if (!box) return;
    var cur = currentBgId();
    box.innerHTML = BACKGROUNDS.map(function (b) {
      var thumb = b.img ? ('url("' + b.img.replace('750/1600', '60/60') + '")') : b.css;
      var active = b.id === cur ? ' is-active' : '';
      return '<div class="bg-dot' + active + '" data-bg="' + b.id + '" '
        + 'style="background-image:' + thumb + ';" title="' + b.name + '"></div>';
    }).join('');
    box.querySelectorAll('.bg-dot').forEach(function (dot) {
      dot.addEventListener('click', function () {
        var id = dot.dataset.bg;
        try { localStorage.setItem('tt_bg', id); } catch (e) {}
        applyBg(BACKGROUNDS.filter(function (b) { return b.id === id; })[0]);
        box.querySelectorAll('.bg-dot').forEach(function (d) { d.classList.remove('is-active'); });
        dot.classList.add('is-active');
      });
    });
  }`;

const newRender = `  function renderBgSwitcher() {
    var box = document.getElementById('bgSwitcher');
    if (!box) return;
    var cur = currentBgId();
    // 同步右侧当前背景名
    var curBg = BACKGROUNDS.filter(function (b) { return b.id === cur; })[0];
    var nameEl = document.getElementById('bgCurName');
    if (nameEl && curBg) nameEl.textContent = curBg.name + ' ›';
    box.innerHTML = BACKGROUNDS.map(function (b) {
      var thumb = b.img ? ('url("' + b.img.replace('750/1600', '120/120') + '")') : b.css;
      var active = b.id === cur ? ' is-active' : '';
      return '<div class="bg-thumb' + active + '" data-bg="' + b.id + '" '
        + 'style="background-image:' + thumb + ';" title="' + b.name + '"></div>';
    }).join('');
    box.querySelectorAll('.bg-thumb').forEach(function (dot) {
      dot.addEventListener('click', function () {
        var id = dot.dataset.bg;
        try { localStorage.setItem('tt_bg', id); } catch (e) {}
        applyBg(BACKGROUNDS.filter(function (b) { return b.id === id; })[0]);
        box.querySelectorAll('.bg-thumb').forEach(function (d) { d.classList.remove('is-active'); });
        dot.classList.add('is-active');
        if (nameEl) nameEl.textContent = BACKGROUNDS.filter(function (b) { return b.id === id; })[0].name + ' ›';
      });
    });
  }`;
{
  const c = out.split(oldRender).length - 1;
  console.log('[3] render fn matches:', c);
  if (c !== 1) throw new Error('render fn not unique/found: ' + c);
  out = out.replace(oldRender, newRender);
}

fs.writeFileSync(target, out, 'utf8');
console.log('done, new size:', out.length);
