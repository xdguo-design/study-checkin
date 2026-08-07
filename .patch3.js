const fs = require('fs');
const FILE = 'prototype-checkin.html';
let src = fs.readFileSync(FILE, 'utf8');
const fails = [];

function rep(re, newStr, label) {
  if (!re.test(src)) { fails.push(label); return; }
  src = src.replace(re, newStr);
  console.log('OK  ' + label);
}

// 1. code 场景 → 本地图片（与 library 一致）
rep(
  /(code: )`<svg[\s\S]*?<\/svg>`(,)/,
  '$1`<img src="icons/code.jpg" alt="代码">`$2',
  'code -> icons/code.jpg');

// 2. trail 场景 → 蓝绿冷调森林
rep(
  /(trail: )`<svg[\s\S]*?<\/svg>`(,)/,
  '$1`<svg viewBox="0 0 750 500" preserveAspectRatio="xMidYMid slice">\n      <defs><linearGradient id="sTrail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E0F1F2"/><stop offset="1" stop-color="#BCDDDA"/></linearGradient></defs>\n      <rect width="750" height="500" fill="url(#sTrail)"/>\n      <circle cx="120" cy="104" r="52" fill="#EAF7F5" opacity=".9"/>\n      <path d="M0 380 L70 240 L140 380 Z" fill="#9CD4CE"/>\n      <path d="M90 390 L165 250 L240 390 Z" fill="#8CC8C2"/>\n      <path d="M540 390 L620 235 L700 390 Z" fill="#8CC8C2"/>\n      <path d="M630 385 L705 250 L780 385 Z" fill="#9CD4CE"/>\n      <path d="M180 410 L260 270 L340 410 Z" fill="#6FB8B0"/>\n      <path d="M430 410 L515 260 L600 410 Z" fill="#6FB8B0"/>\n      <path d="M375 510 C360 440 330 408 330 358 C330 322 360 302 360 272" fill="none" stroke="#E8EDF4" stroke-width="62" stroke-linecap="round"/>\n      <rect x="88" y="330" width="26" height="170" rx="12" fill="#7A93A8"/>\n      <path d="M18 342 L101 232 L184 342 Z" fill="#5BAEA6"/>\n      <rect x="622" y="350" width="24" height="150" rx="12" fill="#7A93A8"/>\n      <path d="M562 362 L634 252 L706 362 Z" fill="#5BAEA6"/>\n    </svg>`$2',
  'trail -> blue-teal forest');

// 3. reading 场景 → 蓝调书本
rep(
  /(reading: )`<svg[\s\S]*?<\/svg>`(,?)/,
  '$1`<svg viewBox="0 0 750 500" preserveAspectRatio="xMidYMid slice">\n      <defs><linearGradient id="sRead" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#EEF3FB"/><stop offset="1" stop-color="#DCE6F5"/></linearGradient></defs>\n      <rect width="750" height="500" fill="url(#sRead)"/>\n      <path d="M375 330 C330 290 260 280 205 295 L175 420 C240 400 320 410 375 440 Z" fill="#FFFFFF"/>\n      <path d="M375 330 C420 290 490 280 545 295 L575 420 C510 400 430 410 375 440 Z" fill="#F7FAFE"/>\n      <path d="M356 316 C362 342 362 382 360 436 M394 316 C388 342 388 382 390 436" stroke="#B9CBE2" stroke-width="4" fill="none"/>\n      <line x1="225" y1="332" x2="330" y2="317" stroke="#C6D4EA" stroke-width="8" stroke-linecap="round"/>\n      <line x1="235" y1="357" x2="345" y2="340" stroke="#D4E0F1" stroke-width="8" stroke-linecap="round"/>\n      <line x1="420" y1="340" x2="525" y2="332" stroke="#C6D4EA" stroke-width="8" stroke-linecap="round"/>\n      <line x1="405" y1="365" x2="515" y2="357" stroke="#D4E0F1" stroke-width="8" stroke-linecap="round"/>\n      <rect x="590" y="140" width="18" height="130" rx="9" fill="#4A90E2"/>\n      <path d="M118 148 l6 10 -6 10 -6 -10 z" fill="#7FB8F0"/>\n      <path d="M600 300 l5 9 -5 9 -5 -9 z" fill="#A9C6EC"/>\n      <circle cx="150" cy="282" r="8" fill="#2E6FC4"/>\n    </svg>`$2',
  'reading -> blue book');

if (fails.length) {
  console.log('FAILED: ' + fails.join(' | '));
  process.exit(1);
}
fs.writeFileSync(FILE, src);
console.log('ALL PATCHES APPLIED');
