// 一次性给 prototype-checkin.html 加「多背景切换」能力
// 替换两处：①. .bg-wrap CSS 块  ②HTML 背景块
// 运行：node tools/patch-bg-switcher.js
const fs = require('fs');
const path = require('path');

const target = path.join(__dirname, '..', 'prototype-checkin.html');
const src = fs.readFileSync(target, 'utf8');
let out = src;

// ---- 1) CSS 块 ----
const oldCss = `  /* 背景大图（对应 WXML 的 .bg-wrap / .bg-img） */
  .bg-wrap {
    position: absolute;
    inset: 0;
    z-index: 0;
  }
  .bg-wrap img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: .45;
  }`;

const newCss = `  /* 背景层（对应 WXML 的 .bg-wrap / .bg-img，JS 注入渐变/图片，可切换） */
  .bg-wrap {
    position: absolute;
    inset: 0;
    z-index: 0;
    background-size: cover;
    background-position: center;
    opacity: .45;
    transition: opacity .4s ease;
  }

  /* ---------- 背景切换器（右上角悬浮，轻量玻璃面板） ---------- */
  .bg-switcher {
    position: absolute;
    top: 52px;
    right: 14px;
    z-index: 15;
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 6px;
    background: rgba(255, 255, 255, .22);
    border: 1px solid rgba(255, 255, 255, .4);
    border-radius: 999px;
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    box-shadow: 0 4px 12px rgba(0, 0, 0, .08);
  }
  .bg-dot {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    border: 1.5px solid rgba(255, 255, 255, .7);
    cursor: pointer;
    background-size: cover;
    background-position: center;
    transition: transform .15s ease, border-color .15s ease, box-shadow .15s ease;
  }
  .bg-dot:active { transform: scale(.9); }
  .bg-dot.is-active {
    border-color: var(--yellow);
    box-shadow: 0 0 0 2px rgba(242, 246, 166, .8);
  }`;

countCss = out.split(oldCss).length - 1;
console.log('css block matches:', countCss);
if (countCss !== 1) throw new Error('CSS block not unique/found: ' + countCss);
out = out.replace(oldCss, newCss);

// ---- 2) HTML 块 ----
const oldHtml = `    <!-- 背景大图 -->
    <div class="bg-wrap">
      <img src="https://picsum.photos/seed/smart-travel-bg/750/1600" alt="" onerror="imgFallback(this)">
    </div>`;

const newHtml = `    <!-- 背景（JS 注入，可点击切换） -->
    <div class="bg-wrap" id="bgWrap"></div>
    <!-- 背景切换器：备选背景，点击即换 -->
    <div class="bg-switcher" id="bgSwitcher"></div>`;

countHtml = out.split(oldHtml).length - 1;
console.log('html block matches:', countHtml);
if (countHtml !== 1) throw new Error('HTML block not unique/found: ' + countHtml);
out = out.replace(oldHtml, newHtml);

fs.writeFileSync(target, out, 'utf8');
console.log('done, new size:', out.length);
