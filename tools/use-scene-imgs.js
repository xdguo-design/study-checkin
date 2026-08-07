// 把 SCENES 里 code / trail / reading 三个 key 从内联 SVG 换成本地 <img>
// 匹配整个值："    key: `" + 内容 + "`"，替换为 "    key: `<img ...>`"
// 注意 SVG 内容里不含反引号，所以非贪婪到下一个 "`" 即可正确闭合
const fs = require('fs');
const path = require('path');

const target = path.join(__dirname, '..', 'prototype-checkin.html');
let out = fs.readFileSync(target, 'utf8');

const tasks = [
  { key: 'code',    img: 'icons/code.jpg',    alt: '编程代码' },
  { key: 'trail',   img: 'icons/sport.jpg',   alt: '跑步运动' },
  { key: 'reading', img: 'icons/reading.jpg', alt: '阅读' }
];

tasks.forEach(t => {
  // 整体匹配："    key: `"  + 任意内容(非贪婪)  +  "`"
  // 因为每个值里只有末尾一个反引号，非贪婪到第一个 "`" 正好是值的闭合
  const start = '    ' + t.key + ': `';
  const startEsc = start.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(startEsc + '([\\s\\S]*?)`');
  const m = out.match(re);
  if (!m) throw new Error(t.key + ' block not found');
  const removed = m[1].length;
  // 替换为完整的 "    key: `<img ...>`"（闭合反引号显式写回）
  out = out.replace(re, start + '<img src="' + t.img + '" alt="' + t.alt + '">`');
  console.log(t.key + ': removed ' + removed + ' chars -> <img>');
});

fs.writeFileSync(target, out, 'utf8');
console.log('done, new size:', out.length);
