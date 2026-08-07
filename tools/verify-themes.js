// 只抽取 THEMES = {...} 对象体做 eval，验证 8 个主题键齐全
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'prototype-checkin.html'), 'utf8');

const startIdx = html.indexOf('var THEMES = {');
if (startIdx < 0) { console.error('未找到 THEMES'); process.exit(1); }
const bodyStart = html.indexOf('{', startIdx);

// 花括号配平找到对象结束
let depth = 0, end = -1;
for (let i = bodyStart; i < html.length; i++) {
  if (html[i] === '{') depth++;
  else if (html[i] === '}') { depth--; if (depth === 0) { end = i; break; } }
}
if (end < 0) { console.error('未找到 THEMES 结束'); process.exit(1); }
const objBody = html.slice(bodyStart, end + 1); // 含外层 { }

let THEMES;
try {
  THEMES = eval('(' + objBody + ')');
} catch (e) {
  console.error('eval 失败:', e.message);
  process.exit(1);
}

console.log('THEMES 主题数:', Object.keys(THEMES).length);
const expect = ['blue', 'purple', 'orange', 'green', 'haze', 'sage', 'rose', 'oat'];
expect.forEach(k => {
  const t = THEMES[k];
  const full = t && ['brand', 'brand-g1', 'brand-g2', 'brand-g3', 'brand-soft-1', 'brand-soft-2', 'brand-soft-3'].every(kk => kk in t);
  console.log(' ', (k + ':').padEnd(9), full ? '✓ ' + t.name + ' / ' + t.brand : '✗ 缺失或键不全');
});
