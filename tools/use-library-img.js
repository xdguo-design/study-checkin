// 把 SCENES.library 从内联 SVG 换成指向本地 icons/library.jpg 的 <img>
const fs = require('fs');
const path = require('path');

const target = path.join(__dirname, '..', 'prototype-checkin.html');
let out = fs.readFileSync(target, 'utf8');

// 精确匹配从 `    library: ` 到下一个 key `    code: ` 之前的整段
const re = /(    library: `)[\s\S]*?(`,\n    code: `)/;
const m = out.match(re);
if (!m) throw new Error('SCENES.library block not found');
console.log('matched library block length:', m[0].length);

out = out.replace(re, function (_, p1, p2) {
  return p1 + '<img src="icons/library.jpg" alt="图书馆书架">' + p2;
});

fs.writeFileSync(target, out, 'utf8');
console.log('done, new size:', out.length);
