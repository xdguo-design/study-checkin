// 用 mock DOM 真实执行重建后的原型 JS，验证初始化流程无运行时错误
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'prototype-checkin.html'), 'utf8');
const s = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const code = s[s.length - 1];

// ---- 完整 DOM mock ----
const cssVars = {};
const fakeEl = () => {
  const listeners = {};
  return {
    style: { setProperty: (k, v) => { cssVars[k] = v; }, backgroundImage: '', cssText: '' },
    innerHTML: '', textContent: '',
    classList: { add(){}, remove(){}, toggle(){}, contains(){ return false; } },
    dataset: {}, hidden: false,
    querySelectorAll: () => [], querySelector: () => null,
    addEventListener: (ev, fn) => { listeners[ev] = fn; },
    appendChild(){}, setAttribute(){}, remove(){},
    getContext: () => ({ fillRect(){}, clearRect(){}, beginPath(){}, arc(){}, fill(){}, stroke(){}, moveTo(){}, lineTo(){}, closePath(){}, set fillStyle(v){}, set strokeStyle(v){}, measureText: () => ({width:0}) }),
  };
};
const doc = {
  documentElement: fakeEl(),
  querySelectorAll: () => [], querySelector: () => null,
  getElementById: () => fakeEl(),
  createElement: () => fakeEl(),
  body: fakeEl(),
};
const store = {};
const localStorage = { getItem: k => store[k] || null, setItem: (k,v) => { store[k]=v; }, removeItem: k => { delete store[k]; } };

let captured = {};
try {
  const fn = new Function('document','localStorage','window','setTimeout','clearTimeout','setInterval','clearInterval',
    code + '\n;return { THEMES, BACKGROUNDS, applyTheme, initTheme, sceneImg, openScenePicker, applySceneImg, renderBgSwitcher, SCENE_IMGS };');
  captured = fn(doc, localStorage, {}, ()=>{}, ()=>{}, ()=>{}, ()=>{});
  console.log('[1] 初始化执行完成，无运行时错误');
} catch (e) {
  console.error('[1] 运行时错误:', e.message);
  process.exit(1);
}

// 验证
console.log('[2] THEMES 主题数:', Object.keys(captured.THEMES).length);
console.log('[3] BACKGROUNDS 数:', captured.BACKGROUNDS.length);
console.log('[4] SCENE_IMGS:', Object.keys(captured.SCENE_IMGS).join(','));
const imgs = Object.values(captured.SCENE_IMGS).flatMap(s => s.imgs);
console.log('[5] 图集图片总数:', imgs.length, '(期望 9)');

// 应用一个莫兰迪主题，检查 --brand 被覆盖
captured.applyTheme('rose', true);
console.log('[6] 应用 rose 后 --brand =', cssVars['--brand'] || '(未捕获)');
console.log('[7] 应用 rose 后 --brand-soft =', cssVars['--brand-soft'] || '(未捕获)');

// localStorage 记忆
captured.applyTheme('oat', true);
console.log('[8] tt_theme 已记忆:', store['tt_theme']);

// 图集：默认图 + 换图逻辑
const pid = 1;
console.log('[9] scene 1 默认图:', captured.sceneImg(pid));
captured.applySceneImg(pid, 'icons/library3.jpg');
console.log('[10] 换图后 scene 1 记忆:', store['tt_scene_' + pid]);
