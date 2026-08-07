// HTML 容器：背景层 #bgWrap + 图集面板 #galOverlay（挂在 .device 内）
const fs = require('fs');
const path = require('path');
const target = path.join(__dirname, '..', 'prototype-checkin.html');
let out = fs.readFileSync(target, 'utf8');

function rep(oldS, newS, label) {
  const c = out.split(oldS).length - 1;
  console.log('[' + label + '] matches:', c);
  if (c !== 1) throw new Error(label + ' anchor not unique/found: ' + c);
  out = out.replace(oldS, newS);
}

// ① 背景层：插在 .device 开头（状态栏之前），z-index 最低
rep(
`<div class="device" id="device">
  <div class="status-bar">`,
`<div class="device" id="device">
  <!-- 背景层（JS 注入，可切换） -->
  <div id="bgWrap" style="position:absolute;inset:0;z-index:0;background-size:cover;background-position:center;opacity:.45;pointer-events:none"></div>
  <div class="status-bar">`,
'html-bgwrap');

// ② 图集面板：插在"打卡弹层"overlay 之前
rep(
`  <!-- ════════ 打卡弹层 ════════ -->
  <div class="overlay" id="checkinOverlay" onclick="closeCheckin()">`,
`  <!-- ════════ 卡片图选择弹层 ════════ -->
  <div class="overlay" id="galOverlay" onclick="if(event.target===this)closeGal()">
    <div class="sheet" onclick="event.stopPropagation()">
      <div class="sheet-head"><div class="sheet-title" id="galTitle">选择卡片图</div><div class="sheet-close" onclick="closeGal()">✕</div></div>
      <div class="gal-grid" id="galGrid"></div>
      <button class="save-btn" onclick="closeGal()">完成</button>
    </div>
  </div>

  <!-- ════════ 打卡弹层 ════════ -->
  <div class="overlay" id="checkinOverlay" onclick="closeCheckin()">`,
'html-galoverlay');

// ③ 背景层要位于内容之下：把 .page 的 z-index 提到 1（背景 z-index 0）
rep(
`.page { display:none; flex:1; flex-direction:column; min-height:0; }`,
`.page { display:none; flex:1; flex-direction:column; min-height:0; position:relative; z-index:1; }`,
'css-page-zindex');

fs.writeFileSync(target, out, 'utf8');
console.log('DONE part-3 (html containers), new size:', out.length);
