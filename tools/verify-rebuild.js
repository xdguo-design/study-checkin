// 全量验证重建后的 prototype-checkin.html
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'prototype-checkin.html'), 'utf8');

let pass = 0, fail = 0;
function check(label, cond) {
  console.log(' ', cond ? '✓' : '✗', label);
  cond ? pass++ : fail++;
}

console.log('=== [1] JS 语法 ===');
const s = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
try { new Function(s[s.length-1]); check('inline script 语法', true); }
catch (e) { check('inline script 语法: ' + e.message, false); }

console.log('=== [2] 图集换图 ===');
check('SCENE_IMGS 数据', /var SCENE_IMGS = \{/.test(html));
check('sceneImg() 函数', /function sceneImg\(/.test(html));
check('openScenePicker() 函数', /function openScenePicker\(/.test(html));
check('applySceneImg() 函数', /function applySceneImg\(/.test(html));
check('#galOverlay 面板', /id="galOverlay"/.test(html));
check('#galGrid 容器', /id="galGrid"/.test(html));
check('首页卡片含 pi-cover 大图', /class="pi-cover"/.test(html));
check('换图按钮 swap-btn', /class="swap-btn"/.test(html));

console.log('=== [3] 莫兰迪主题 ===');
check('THEMES 6 色', /var THEMES = \{[\s\S]*?oat:/.test(html));
['blue','purple','orange','green','rose','oat'].forEach(k => {
  check('主题 ' + k, new RegExp(k + ':\\s*\\{ name:').test(html));
});
check('applyTheme() 函数', /function applyTheme\(/.test(html));
check('#themeRow 色点容器', /id="themeRow"/.test(html));
check('色点 6 个 data-theme', (html.match(/data-theme="[a-z]+"/g) || []).length >= 6);

console.log('=== [4] 背景切换 ===');
check('BACKGROUNDS 数据', /var BACKGROUNDS = \[/.test(html));
check('renderBgSwitcher() 函数', /function renderBgSwitcher\(/.test(html));
check('#bgWrap 背景层', /id="bgWrap"/.test(html));
check('#bgSwitcher 缩略图容器', /id="bgSwitcher"/.test(html));
check('缩略图无引号冲突(无 url(")', !/style="background-image:url\("/.test(html));

console.log('=== [5] 狐狸头像 ===');
check('头像已是 SVG(无 🦊 emoji)', !html.includes('🦊'));
check('含 fox path', /M12 8\.5c-3\.6/.test(html));

console.log('=== [6] 图片资源 ===');
const needImgs = ['icons/library.jpg','icons/library2.jpg','icons/library3.jpg',
  'icons/sport.jpg','icons/sport2.jpg','icons/sport3.jpg',
  'icons/reading.jpg','icons/reading2.jpg','icons/reading3.jpg',
  'icons/bg-photo.jpg','icons/bg-mountain.jpg','icons/bg-ocean.jpg','icons/bg-forest.jpg'];
needImgs.forEach(f => check(f + (fs.existsSync(path.join(__dirname,'..',f)) ? ' 存在' : ' 缺失'), fs.existsSync(path.join(__dirname,'..',f)) && html.includes(f)));

console.log('=== [7] 基座完整性（未被破坏） ===');
['page-home','page-plans','page-circle','page-growth','page-profile','page-deskmate','page-pomo'].forEach(p => check(p, html.includes('id="' + p + '"')));
['function switchTab','function openCheckin','function renderCircles','function renderHeat','function renderMoods'].forEach(f => check(f, html.includes(f)));
check('tab-bar 存在', /class="tab-bar"/.test(html));

console.log('\n结果: ' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
