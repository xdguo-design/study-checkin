// 给计划卡片顶部图加「点击换图」能力
// 每个 scene 关联一个图集（3 张），点卡片图弹出选图面板，选择写入 localStorage 记忆
//
// 改 4 处：
//   ① CSS：pc-img 换图按钮角标 + 图集面板缩略图样式
//   ② HTML：新增 sheet-bg 图集面板（复用现有 sheet 结构）
//   ③ JS：SCENES 改成图集；新增 currentSceneImg/applySceneImg/openScenePicker/renderScenePicker
//   ④ 渲染处：pc-img 改为「图 + 右上角换图按钮」，点击图仍跳详情，点按钮换图
const fs = require('fs');
const path = require('path');

const target = path.join(__dirname, '..', 'prototype-checkin.html');
let out = fs.readFileSync(target, 'utf8');

// ---------- ① CSS ----------
const cssAnchor = `  .plan-card .pc-img {
    height: 100px;
    border-radius: 12px;
    overflow: hidden;
    position: relative;
    margin-bottom: 10px;
  }`;

const cssNew = `  .plan-card .pc-img {
    height: 100px;
    border-radius: 12px;
    overflow: hidden;
    position: relative;
    margin-bottom: 10px;
  }
  /* 卡片图右上角「换图」按钮 */
  .pc-img .swap-btn {
    position: absolute;
    top: 8px;
    right: 8px;
    z-index: 2;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: rgba(17, 17, 17, .55);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    cursor: pointer;
    opacity: 0;
    transition: opacity .2s ease, transform .15s ease;
  }
  .plan-card .pc-img:hover .swap-btn,
  .pc-img .swap-btn.always { opacity: 1; }
  .pc-img .swap-btn:active { transform: scale(.9); }
  /* 图集面板（sheet 内）缩略图网格 */
  .gal-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
    margin-top: 12px;
  }
  .gal-thumb {
    aspect-ratio: 3 / 2;
    border-radius: 10px;
    overflow: hidden;
    border: 2px solid transparent;
    cursor: pointer;
    position: relative;
    transition: transform .12s ease, border-color .15s ease;
  }
  .gal-thumb:active { transform: scale(.94); }
  .gal-thumb.is-active { border-color: var(--ink); box-shadow: 0 0 0 2px var(--yellow); }
  .gal-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .gal-thumb.is-active::after {
    content: '✓';
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    font-size: 20px;
    font-weight: 700;
    text-shadow: 0 1px 3px rgba(0, 0, 0, .5);
  }`;

{
  const c = out.split(cssAnchor).length - 1;
  console.log('[1] css anchor matches:', c);
  if (c !== 1) throw new Error('css anchor not unique/found: ' + c);
  out = out.replace(cssAnchor, cssNew);
}

// ---------- ② HTML：新增图集 sheet（插在 sheet-add 之前）----------
const sheetAddAnchor = `    <div class="sheet-mask" id="sheet-add" onclick="if(event.target===this)closeSheet('sheet-add')">`;

const sheetBg = `    <!-- ============================================================
         Sheet：卡片背景图选择（点击卡片图唤起）
         ============================================================ -->
    <div class="sheet-mask" id="sheet-bg" onclick="if(event.target===this)closeSheet('sheet-bg')">
      <div class="sheet">
        <div class="sheet-grip"></div>
        <div class="sheet-pad">
          <div style="display:flex;align-items:center;justify-content:space-between;margin:6px 4px 4px">
            <div style="font-size:15px;font-weight:600;color:var(--ink)">选择卡片图</div>
            <div style="font-size:12px;color:var(--ink-2)" id="galTitle">—</div>
          </div>
          <div class="gal-grid" id="galGrid"></div>
          <button class="btn-ghost" style="width:100%;height:44px;margin-top:16px;font-size:14px" onclick="closeSheet('sheet-bg')">完成</button>
        </div>
      </div>
    </div>

`;
{
  const c = out.split(sheetAddAnchor).length - 1;
  console.log('[2] sheet-add anchor matches:', c);
  if (c !== 1) throw new Error('sheet-add anchor not unique/found: ' + c);
  out = out.replace(sheetAddAnchor, sheetBg + sheetAddAnchor);
}

// ---------- ③ JS：SCENES 改图集 + 新增函数 ----------
const scenesOld = `  var SCENES = {
    library: \`<img src="icons/library.jpg" alt="图书馆书架">\`,
    code: \`<img src="icons/code.jpg" alt="编程代码">\`,
    trail: \`<img src="icons/sport.jpg" alt="跑步运动">\`,
    reading: \`<img src="icons/reading.jpg" alt="阅读">\`
  };`;

const scenesNew = `  // 每个 scene 关联一个图集（3 张），首张为默认；选择写入 localStorage（key: tt_scene_<scene>）
  var SCENES = {
    library: { name: '考研英语', imgs: ['icons/library.jpg', 'icons/library2.jpg', 'icons/library3.jpg'] },
    code:    { name: '前端进阶', imgs: ['icons/code.jpg', 'icons/code2.jpg', 'icons/code3.jpg'] },
    trail:   { name: '健身',     imgs: ['icons/sport.jpg', 'icons/sport2.jpg', 'icons/sport3.jpg'] },
    reading: { name: '阅读',     imgs: ['icons/reading.jpg', 'icons/reading2.jpg', 'icons/reading3.jpg'] }
  };

  // 取某 scene 当前选中的图路径（带 localStorage 记忆）
  function currentSceneImg(scene) {
    var s = SCENES[scene];
    if (!s) return '';
    try {
      var saved = localStorage.getItem('tt_scene_' + scene);
      if (saved && s.imgs.indexOf(saved) >= 0) return saved;
    } catch (e) {}
    return s.imgs[0];
  }

  // 应用某 scene 的某张图：更新 DOM + 记忆 + 关闭面板 + 重新渲染该卡片
  function applySceneImg(scene, img) {
    try { localStorage.setItem('tt_scene_' + scene, img); } catch (e) {}
    closeSheet('sheet-bg');
    renderPlans();
    toast('已更换卡片图');
  }

  // 打开图集选择面板
  function openScenePicker(scene) {
    var s = SCENES[scene];
    if (!s) return;
    var titleEl = document.getElementById('galTitle');
    if (titleEl) titleEl.textContent = s.name;
    var cur = currentSceneImg(scene);
    var grid = document.getElementById('galGrid');
    grid.innerHTML = s.imgs.map(function (img) {
      var active = img === cur ? ' is-active' : '';
      return '<div class="gal-thumb' + active + '" data-img="' + img + '" onclick="applySceneImg(\\'' + scene + '\\',\\'' + img + '\\')">'
        + '<img src="' + img + '" alt=""></div>';
    }).join('');
    openSheet('sheet-bg');
  }`;
{
  const c = out.split(scenesOld).length - 1;
  console.log('[3a] SCENES old matches:', c);
  if (c !== 1) throw new Error('SCENES old block not unique/found: ' + c);
  out = out.replace(scenesOld, scenesNew);
}

// ---------- ④ 渲染处：pc-img 加换图按钮 ----------
const renderOld = `        + '<div class="pc-img" onclick="openPlanDetail(\\'' + p.id + '\\')">' + SCENES[p.scene] + '</div>'`;

const renderNew = `        + '<div class="pc-img" onclick="openPlanDetail(\\'' + p.id + '\\')">'
        +   '<img src="' + currentSceneImg(p.scene) + '" alt="">'
        +   '<div class="swap-btn always" onclick="event.stopPropagation();openScenePicker(\\'' + p.scene + '\\')" title="换一张图">'
        +     '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 4v6h-6"/><path d="M1 20v-6h6"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10"/><path d="M20.49 15a9 9 0 0 1-14.85 3.36L1 14"/></svg>'
        +   '</div>'
        + '</div>'`;
{
  const c = out.split(renderOld).length - 1;
  console.log('[4] render anchor matches:', c);
  if (c !== 1) throw new Error('render anchor not unique/found: ' + c);
  out = out.replace(renderOld, renderNew);
}

fs.writeFileSync(target, out, 'utf8');
console.log('done, new size:', out.length);
