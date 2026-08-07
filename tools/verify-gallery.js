// 验证图集系统：SCENES 结构、函数齐全、12 张图引用、渲染处正确
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'prototype-checkin.html'), 'utf8');

// 1. JS 语法
const s = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
try { new Function(s[s.length-1]); console.log('[1] JS 语法 OK'); }
catch (e) { console.error('语法错:', e.message); process.exit(1); }

// 2. 提取 SCENES 对象验证
const startIdx = html.indexOf('var SCENES = {');
const bodyStart = html.indexOf('{', startIdx);
let depth = 0, end = -1;
for (let i = bodyStart; i < html.length; i++) {
  if (html[i] === '{') depth++;
  else if (html[i] === '}') { depth--; if (depth === 0) { end = i; break; } }
}
let SCENES;
try { SCENES = eval('(' + html.slice(bodyStart, end + 1) + ')'); }
catch (e) { console.error('SCENES eval 失败:', e.message); process.exit(1); }

console.log('[2] SCENES scenes:', Object.keys(SCENES).join(', '));
let totalImgs = 0;
Object.keys(SCENES).forEach(k => {
  const ok = SCENES[k] && Array.isArray(SCENES[k].imgs) && SCENES[k].imgs.length >= 3 && SCENES[k].name;
  totalImgs += SCENES[k].imgs.length;
  console.log('   ', k.padEnd(8), ok ? '✓ ' + SCENES[k].name + ' / ' + SCENES[k].imgs.length + '张' : '✗ 结构不对');
});
console.log('[3] 图集总图数:', totalImgs, '(期望12)');

// 3. 12 张图文件都存在于 icons/
const missing = [];
Object.values(SCENES).forEach(s => s.imgs.forEach(img => {
  const p = path.join(__dirname, '..', img);
  if (!fs.existsSync(p)) missing.push(img);
}));
console.log('[4] 缺失图片文件:', missing.length ? missing.join(', ') : '无 ✓');

// 4. 关键函数与渲染处
const checks = {
  'currentSceneImg 函数': /function currentSceneImg\(/.test(html),
  'applySceneImg 函数': /function applySceneImg\(/.test(html),
  'openScenePicker 函数': /function openScenePicker\(/.test(html),
  'sheet-bg 面板': /id="sheet-bg"/.test(html),
  'galGrid 容器': /id="galGrid"/.test(html),
  '渲染处 currentSceneImg(p.scene)': /currentSceneImg\(p\.scene\)/.test(html),
  '渲染处 openScenePicker': /openScenePicker\(\\' \+ p\.scene/.test(html),
  'swap-btn 换图按钮': /class="swap-btn/.test(html),
};
console.log('[5] 功能完整性:');
Object.entries(checks).forEach(([k, v]) => console.log('   ', v ? '✓' : '✗', k));
