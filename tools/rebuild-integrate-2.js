// JS 整合：图集换图 / 莫兰迪主题 / 背景切换（数据 + 函数 + init 挂钩）
const fs = require('fs');
const path = require('path');
const target = path.join(__dirname, '..', 'prototype-checkin.html');
let out = fs.readFileSync(target, 'utf8');

function rep(oldS, newS, label) {
  const c = out.split(oldS).length - 1;
  console.log('[' + label + '] matches:', c);
  if (c !== 1) throw new Error(label + ' anchor not unique/found: ' + c);
  out = out.replace(oldS, newS);
}

// ============================================================
// ① 首页计划卡片：加顶部大图（当前选中图）+ 换图按钮
// ============================================================
rep(
`    return \`<div class="plan-item" onclick="openCheckin(\${p.id})">
      <div class="pi-icon-wrap" style="background:\${p.bg}">\${p.icon}</div>
      <div class="pi-body"><div class="pi-name">\${p.name}</div><div class="pi-tasks">\${p.tasks.join(' · ')}</div>
      \${p.reward ? \`<div class="pi-reward">\${p.reward.emoji} 完成得 \${p.reward.amount} \${p.reward.name}</div>\` : ''}
      </div>
      <div style="width:36px;height:36px;border-radius:50%;background:\${allDone?'var(--c-green)':'var(--bg-soft)'};color:\${allDone?'#fff':'var(--text-h1)'};display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:600">\${allDone?'✓':doneCnt+'/'+total}</div>
    </div>\`;`,
`    return \`<div class="plan-item" onclick="openCheckin(\${p.id})">
      <div class="pi-cover" onclick="event.stopPropagation();openScenePicker(\${p.id})">
        <img src="\${sceneImg(p.id)}" alt="">
        <div class="swap-btn" title="换一张图"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 4v6h-6"/><path d="M1 20v-6h6"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10"/><path d="M20.49 15a9 9 0 0 1-14.85 3.36L1 14"/></svg></div>
      </div>
      <div class="pi-icon-wrap" style="background:\${p.bg}">\${p.icon}</div>
      <div class="pi-body"><div class="pi-name">\${p.name}</div><div class="pi-tasks">\${p.tasks.join(' · ')}</div>
      \${p.reward ? \`<div class="pi-reward">\${p.reward.emoji} 完成得 \${p.reward.amount} \${p.reward.name}</div>\` : ''}
      </div>
      <div style="width:36px;height:36px;border-radius:50%;background:\${allDone?'var(--c-green)':'var(--bg-soft)'};color:\${allDone?'#fff':'var(--text-h1)'};display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:600">\${allDone?'✓':doneCnt+'/'+total}</div>
    </div>\`;`,
'js-plan-cover');

// ============================================================
// ② init 里挂钩：初始化背景 + 主题
// ============================================================
rep(
`  renderPlans();
  renderMoods();
  renderHeat();
  renderCircles();
}`,
`  renderPlans();
  renderMoods();
  renderHeat();
  renderCircles();
  initTheme();
  renderBgSwitcher();
}`,
'js-init-hook');

// ============================================================
// ③ 在 `function init()` 之前插入：图集/主题/背景全部数据与函数
// ============================================================
rep(
`function init() {`,
`// ============================================================
// 卡片图集（每类 3 张，点击换图，选择写入 localStorage）
// ============================================================
var SCENE_IMGS = {
  1: { name: '英语打卡', imgs: ['icons/library.jpg', 'icons/library2.jpg', 'icons/library3.jpg'] },
  2: { name: '晨跑 3 公里', imgs: ['icons/sport.jpg', 'icons/sport2.jpg', 'icons/sport3.jpg'] },
  3: { name: '课外阅读', imgs: ['icons/reading.jpg', 'icons/reading2.jpg', 'icons/reading3.jpg'] }
};
function sceneImg(pid) {
  var s = SCENE_IMGS[pid]; if (!s) return '';
  try { var v = localStorage.getItem('tt_scene_' + pid); if (v && s.imgs.indexOf(v) >= 0) return v; } catch (e) {}
  return s.imgs[0];
}
function openScenePicker(pid) {
  var s = SCENE_IMGS[pid]; if (!s) return;
  var cur = sceneImg(pid);
  var galTitle = document.getElementById('galTitle');
  if (galTitle) galTitle.textContent = s.name;
  var grid = document.getElementById('galGrid');
  if (!grid) return;
  grid.innerHTML = s.imgs.map(function (img) {
    var active = img === cur ? ' is-active' : '';
    return '<div class="gal-thumb' + active + '" data-img="' + img + '" onclick="applySceneImg(' + pid + ',\\'' + img + '\\')"><img src="' + img + '" alt=""></div>';
  }).join('');
  var ov = document.getElementById('galOverlay');
  if (ov) ov.classList.add('show');
}
function applySceneImg(pid, img) {
  try { localStorage.setItem('tt_scene_' + pid, img); } catch (e) {}
  closeGal();
  renderPlans();
  showTip('已更换卡片图');
}
function closeGal() { var ov = document.getElementById('galOverlay'); if (ov) ov.classList.remove('show'); }

// ============================================================
// 莫兰迪主题（6 色，写入 localStorage tt_theme）
// ============================================================
var THEMES = {
  blue:   { name: '雾霾蓝', brand: '#7B99A7', 'brand-g1': '#A3B4BD', 'brand-g2': '#7B99A7', 'brand-g3': '#507486', 'brand-soft-1': 'rgba(123,153,167,.3)',  'brand-soft-2': 'rgba(123,153,167,.35)', 'brand-soft-3': 'rgba(123,153,167,.65)' },
  purple: { name: '藕荷紫', brand: '#9B8EC0', 'brand-g1': '#BCB3D4', 'brand-g2': '#9B8EC0', 'brand-g3': '#6E6892', 'brand-soft-1': 'rgba(155,142,192,.3)', 'brand-soft-2': 'rgba(155,142,192,.35)', 'brand-soft-3': 'rgba(155,142,192,.65)' },
  orange: { name: '奶茶橙', brand: '#C9A87C', 'brand-g1': '#DCC7A4', 'brand-g2': '#C9A87C', 'brand-g3': '#9C7E55', 'brand-soft-1': 'rgba(201,168,124,.3)', 'brand-soft-2': 'rgba(201,168,124,.35)', 'brand-soft-3': 'rgba(201,168,124,.65)' },
  green:  { name: '豆沙绿', brand: '#96A989', 'brand-g1': '#B6C0AF', 'brand-g2': '#96A989', 'brand-g3': '#6F8B5B', 'brand-soft-1': 'rgba(150,169,137,.3)',  'brand-soft-2': 'rgba(150,169,137,.35)', 'brand-soft-3': 'rgba(150,169,137,.65)' },
  rose:   { name: '灰玫粉', brand: '#C5A7A0', 'brand-g1': '#DACCC8', 'brand-g2': '#C5A7A0', 'brand-g3': '#AE786B', 'brand-soft-1': 'rgba(197,167,160,.3)', 'brand-soft-2': 'rgba(197,167,160,.35)', 'brand-soft-3': 'rgba(197,167,160,.65)' },
  oat:    { name: '燕麦灰', brand: '#BDB4A8', 'brand-g1': '#D6D2CD', 'brand-g2': '#BDB4A8', 'brand-g3': '#A28E76', 'brand-soft-1': 'rgba(189,180,168,.3)', 'brand-soft-2': 'rgba(189,180,168,.35)', 'brand-soft-3': 'rgba(189,180,168,.65)' }
};
var BRAND_KEYS = ['brand', 'brand-g1', 'brand-g2', 'brand-g3', 'brand-soft-1', 'brand-soft-2', 'brand-soft-3'];
function applyTheme(key, silent) {
  var t = THEMES[key] || THEMES.blue;
  var r = document.documentElement.style;
  BRAND_KEYS.forEach(function (k) { r.setProperty('--' + k, t[k]); });
  r.setProperty('--brand-soft', t['brand-soft-1']);
  document.querySelectorAll('#themeRow .color-dot').forEach(function (d) {
    d.classList.toggle('is-active', d.dataset.theme === key);
  });
  var nameEl = document.getElementById('themeCurName');
  if (nameEl) nameEl.textContent = t.name + ' ›';
  try { localStorage.setItem('tt_theme', key); } catch (e) {}
  if (!silent) showTip('主题色：' + t.name);
}
function initTheme() {
  var key = 'blue';
  try { var s = localStorage.getItem('tt_theme'); if (s && THEMES[s]) key = s; } catch (e) {}
  applyTheme(key, true);
}

// ============================================================
// 背景切换（本地图 + 渐变，选择写入 localStorage tt_bg）
// ============================================================
var BACKGROUNDS = [
  { id: 'photo',    name: '摄影', img: 'icons/bg-photo.jpg' },
  { id: 'sky',      name: '晴空', css: 'linear-gradient(160deg, #D6E4F0 0%, #EFF5FB 55%, #FBE7C6 100%)' },
  { id: 'mint',     name: '薄荷', css: 'linear-gradient(160deg, #D8F3E6 0%, #C7EEDC 55%, #EAF7EF 100%)' },
  { id: 'peach',    name: '蜜桃', css: 'linear-gradient(160deg, #FCE4DD 0%, #FCD7C7 55%, #FFE8DC 100%)' },
  { id: 'mountain', name: '山峦', img: 'icons/bg-mountain.jpg' },
  { id: 'ocean',    name: '海洋', img: 'icons/bg-ocean.jpg' },
  { id: 'forest',   name: '森林', img: 'icons/bg-forest.jpg' }
];
function currentBgId() {
  try { var s = localStorage.getItem('tt_bg'); if (s && BACKGROUNDS.some(function (b) { return b.id === s; })) return s; } catch (e) {}
  return BACKGROUNDS[0].id;
}
function applyBg(bg) {
  var wrap = document.getElementById('bgWrap');
  if (wrap) wrap.style.backgroundImage = bg.img ? ('url("' + bg.img + '")') : bg.css;
  var nameEl = document.getElementById('bgCurName');
  if (nameEl) nameEl.textContent = bg.name + ' ›';
}
function renderBgSwitcher() {
  var box = document.getElementById('bgSwitcher');
  if (!box) return;
  var cur = currentBgId();
  var curBg = BACKGROUNDS.filter(function (b) { return b.id === cur; })[0];
  var nameEl = document.getElementById('bgCurName');
  if (nameEl && curBg) nameEl.textContent = curBg.name + ' ›';
  box.innerHTML = BACKGROUNDS.map(function (b) {
    var thumb = b.img ? ('url(' + b.img + ')') : b.css;
    var active = b.id === cur ? ' is-active' : '';
    return '<div class="bg-thumb' + active + '" data-bg="' + b.id + '" style="background-image:' + thumb + ';" title="' + b.name + '"></div>';
  }).join('');
  box.querySelectorAll('.bg-thumb').forEach(function (dot) {
    dot.addEventListener('click', function () {
      var id = dot.dataset.bg;
      try { localStorage.setItem('tt_bg', id); } catch (e) {}
      applyBg(BACKGROUNDS.filter(function (b) { return b.id === id; })[0]);
      box.querySelectorAll('.bg-thumb').forEach(function (d) { d.classList.remove('is-active'); });
      dot.classList.add('is-active');
    });
  });
}

function init() {`,
'js-data-functions');

fs.writeFileSync(target, out, 'utf8');
console.log('DONE part-2 (js data+functions), new size:', out.length);
