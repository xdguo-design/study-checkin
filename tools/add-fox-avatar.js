// ① ICONS 库新增 fox 狐狸线性图标
// ② 「我的」页头像 🦊 → fox SVG（颜色跟随 --brand 主题色）
const fs = require('fs');
const path = require('path');

const target = path.join(__dirname, '..', 'prototype-checkin.html');
let out = fs.readFileSync(target, 'utf8');

// ---------- ① ICONS 加 fox（在 user 行后）----------
const userLine = `    user:     '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',`;

const foxIcon = `    user:     '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    fox:      '<path d="M12 8.5c-3.6 0-6.5 2.6-6.5 5.8S8.4 19.8 12 19.8s6.5-2.6 6.5-5.7S15.6 8.5 12 8.5z"/><path d="M6.3 9.2 4 5.4v3.6"/><path d="M17.7 9.2 20 5.4v3.6"/><path d="M10 13.5c.6-.6 1.4-.6 2 0 .6-.6 1.4-.6 2 0"/><path d="M11 16h2"/>'`;

{
  const c = out.split(userLine).length - 1;
  console.log('[1] user line matches:', c);
  if (c !== 1) throw new Error('user line not unique/found: ' + c);
  out = out.replace(userLine, foxIcon);
}

// ---------- ② 头像 🦊 → SVG ----------
const oldAva = `          <div class="ph-ava">🦊</div>`;

const newAva = `          <div class="ph-ava" style="color:var(--brand)">${'<svg class="icon-svg" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'
  + '<path d="M12 8.5c-3.6 0-6.5 2.6-6.5 5.8S8.4 19.8 12 19.8s6.5-2.6 6.5-5.7S15.6 8.5 12 8.5z"/>'
  + '<path d="M6.3 9.2 4 5.4v3.6"/><path d="M17.7 9.2 20 5.4v3.6"/>'
  + '<path d="M10 13.5c.6-.6 1.4-.6 2 0 .6-.6 1.4-.6 2 0"/><path d="M11 16h2"/>'
  + '</svg>'}</div>`;

{
  const c = out.split(oldAva).length - 1;
  console.log('[2] avatar matches:', c);
  if (c !== 1) throw new Error('avatar not unique/found: ' + c);
  out = out.replace(oldAva, newAva);
}

fs.writeFileSync(target, out, 'utf8');
console.log('done, new size:', out.length);
