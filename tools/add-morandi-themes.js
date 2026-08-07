// 在主题系统里追加「莫兰迪」配色（4 个低饱和度灰调主题）
// 改 2 处：
//   ① THEMES 对象：green 行后追加 haze/sage/rose/oat 四个主题
//   ② HTML 色点行：green 色点后追加 4 个莫兰迪色点
const fs = require('fs');
const path = require('path');

const target = path.join(__dirname, '..', 'prototype-checkin.html');
let out = fs.readFileSync(target, 'utf8');

// ---------- ① THEMES 追加（在 green 行后）----------
const greenLine = `    green:  { name: '薄荷绿', brand: '#2FBF9A', 'brand-g1': '#7FE0C4', 'brand-g2': '#2FBF9A', 'brand-g3': '#1E8A6E', 'brand-soft-1': 'rgba(47,191,154,.3)',  'brand-soft-2': 'rgba(47,191,154,.35)', 'brand-soft-3': 'rgba(47,191,154,.65)' }`;

const morandiThemes = `    green:  { name: '薄荷绿', brand: '#2FBF9A', 'brand-g1': '#7FE0C4', 'brand-g2': '#2FBF9A', 'brand-g3': '#1E8A6E', 'brand-soft-1': 'rgba(47,191,154,.3)',  'brand-soft-2': 'rgba(47,191,154,.35)', 'brand-soft-3': 'rgba(47,191,154,.65)' },
    /* —— 莫兰迪配色（低饱和灰调）—— */
    haze:   { name: '雾霾蓝', brand: '#7B99A7', 'brand-g1': '#A3B4BD', 'brand-g2': '#7B99A7', 'brand-g3': '#507486', 'brand-soft-1': 'rgba(123,153,167,.3)', 'brand-soft-2': 'rgba(123,153,167,.35)', 'brand-soft-3': 'rgba(123,153,167,.65)' },
    sage:   { name: '豆沙绿', brand: '#96A989', 'brand-g1': '#B6C0AF', 'brand-g2': '#96A989', 'brand-g3': '#6F8B5B', 'brand-soft-1': 'rgba(150,169,137,.3)', 'brand-soft-2': 'rgba(150,169,137,.35)', 'brand-soft-3': 'rgba(150,169,137,.65)' },
    rose:   { name: '灰玫粉', brand: '#C5A7A0', 'brand-g1': '#DACCC8', 'brand-g2': '#C5A7A0', 'brand-g3': '#AE786B', 'brand-soft-1': 'rgba(197,167,160,.3)', 'brand-soft-2': 'rgba(197,167,160,.35)', 'brand-soft-3': 'rgba(197,167,160,.65)' },
    oat:    { name: '燕麦灰', brand: '#BDB4A8', 'brand-g1': '#D6D2CD', 'brand-g2': '#BDB4A8', 'brand-g3': '#A28E76', 'brand-soft-1': 'rgba(189,180,168,.3)', 'brand-soft-2': 'rgba(189,180,168,.35)', 'brand-soft-3': 'rgba(189,180,168,.65)' }`;

{
  const c = out.split(greenLine).length - 1;
  console.log('[1] green line matches:', c);
  if (c !== 1) throw new Error('green line not unique/found: ' + c);
  out = out.replace(greenLine, morandiThemes);
}

// ---------- ② HTML 色点追加（在 green 色点后、</div> 前）----------
const greenDot = `              <div class="color-dot" data-theme="green"  style="background:#2FBF9A" title="薄荷绿" onclick="event.stopPropagation();applyTheme('green')"></div>`;

const morandiDots = `              <div class="color-dot" data-theme="green"  style="background:#2FBF9A" title="薄荷绿" onclick="event.stopPropagation();applyTheme('green')"></div>
              <!-- 莫兰迪配色 -->
              <div class="color-dot" data-theme="haze"   style="background:#7B99A7" title="雾霾蓝" onclick="event.stopPropagation();applyTheme('haze')"></div>
              <div class="color-dot" data-theme="sage"   style="background:#96A989" title="豆沙绿" onclick="event.stopPropagation();applyTheme('sage')"></div>
              <div class="color-dot" data-theme="rose"   style="background:#C5A7A0" title="灰玫粉" onclick="event.stopPropagation();applyTheme('rose')"></div>
              <div class="color-dot" data-theme="oat"    style="background:#BDB4A8" title="燕麦灰" onclick="event.stopPropagation();applyTheme('oat')"></div>`;

{
  const c = out.split(greenDot).length - 1;
  console.log('[2] green dot matches:', c);
  if (c !== 1) throw new Error('green dot not unique/found: ' + c);
  out = out.replace(greenDot, morandiDots);
}

fs.writeFileSync(target, out, 'utf8');
console.log('done, new size:', out.length);
