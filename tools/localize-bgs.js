// ① 背景图改为本地图片（icons/bg-*.jpg，离线可用）
// ② 修复缩略图双引号 bug：图片缩略图直接用本地路径，url() 不带引号
const fs = require('fs');
const path = require('path');

const target = path.join(__dirname, '..', 'prototype-checkin.html');
let out = fs.readFileSync(target, 'utf8');

// ---------- ① BACKGROUNDS：远程 picsum 改本地 ----------
const oldBg = `  var BACKGROUNDS = [
    { id: 'photo',    name: '摄影', img: 'https://picsum.photos/seed/smart-travel-bg/750/1600' },
    { id: 'sky',      name: '晴空', css: 'linear-gradient(160deg, #D6E4F0 0%, #EFF5FB 55%, #FBE7C6 100%)' },
    { id: 'mint',     name: '薄荷', css: 'linear-gradient(160deg, #D8F3E6 0%, #C7EEDC 55%, #EAF7EF 100%)' },
    { id: 'peach',    name: '蜜桃', css: 'linear-gradient(160deg, #FCE4DD 0%, #FCD7C7 55%, #FFE8DC 100%)' },
    { id: 'mountain', name: '山峦', img: 'https://picsum.photos/seed/tongtu-mountain/750/1600' },
    { id: 'ocean',    name: '海洋', img: 'https://picsum.photos/seed/tongtu-ocean/750/1600' },
    { id: 'forest',   name: '森林', img: 'https://picsum.photos/seed/tongtu-forest/750/1600' }
  ];`;

const newBg = `  var BACKGROUNDS = [
    { id: 'photo',    name: '摄影', img: 'icons/bg-photo.jpg' },
    { id: 'sky',      name: '晴空', css: 'linear-gradient(160deg, #D6E4F0 0%, #EFF5FB 55%, #FBE7C6 100%)' },
    { id: 'mint',     name: '薄荷', css: 'linear-gradient(160deg, #D8F3E6 0%, #C7EEDC 55%, #EAF7EF 100%)' },
    { id: 'peach',    name: '蜜桃', css: 'linear-gradient(160deg, #FCE4DD 0%, #FCD7C7 55%, #FFE8DC 100%)' },
    { id: 'mountain', name: '山峦', img: 'icons/bg-mountain.jpg' },
    { id: 'ocean',    name: '海洋', img: 'icons/bg-ocean.jpg' },
    { id: 'forest',   name: '森林', img: 'icons/bg-forest.jpg' }
  ];`;

{
  const c = out.split(oldBg).length - 1;
  console.log('[1] BACKGROUNDS matches:', c);
  if (c !== 1) throw new Error('BACKGROUNDS not unique/found: ' + c);
  out = out.replace(oldBg, newBg);
}

// ---------- ② 缩略图生成：本地路径不带引号，避免 HTML 属性双引号冲突 ----------
const oldThumb = `      var thumb = b.img ? ('url("' + b.img.replace('750/1600', '120/120') + '")') : b.css;`;
const newThumb = `      // 本地图片直接用 url(路径)，不带引号（避免与 style="..." 双引号冲突）
      var thumb = b.img ? ('url(' + b.img + ')') : b.css;`;

{
  const c = out.split(oldThumb).length - 1;
  console.log('[2] thumb matches:', c);
  if (c !== 1) throw new Error('thumb not unique/found: ' + c);
  out = out.replace(oldThumb, newThumb);
}

fs.writeFileSync(target, out, 'utf8');
console.log('done, new size:', out.length);
