/* ============================================================
   node_modules 位置管理
   ------------------------------------------------------------
   背景：node_modules（playwright/jest 等开发测试依赖）会被微信开发者工具
        的「代码质量」扫描误扫，导致"图片和音频资源 >200K"一直未通过。
        日常开发时把 node_modules 移到项目外的固定位置，跑测试时再移回。

   用法：
     node tools/deps-location.js move-out   # 移到项目外（默认位置，清理小程序工程）
     node tools/deps-location.js restore    # 移回项目内（跑测试前）
     node tools/deps-location.js status     # 查看当前位置
   ============================================================ */

const fs = require('fs');
const path = require('path');

// 项目外固定存放位置（与 study-checkin 同级）
const EXTERNAL_DIR = path.join(path.parse(process.cwd()).root, 'study-checkin-deps');
const PROJECT_DIR = path.join(process.cwd(), 'node_modules');

function moveOut() {
  if (!fs.existsSync(PROJECT_DIR)) {
    console.log('项目内无 node_modules，无需移动');
    return;
  }
  if (fs.existsSync(EXTERNAL_DIR)) {
    console.log('目标位置已存在，请先确认：', EXTERNAL_DIR);
    return;
  }
  fs.renameSync(PROJECT_DIR, EXTERNAL_DIR);
  console.log('✅ node_modules 已移到:', EXTERNAL_DIR);
}

function restore() {
  if (fs.existsSync(PROJECT_DIR)) {
    console.log('node_modules 已在项目内，无需恢复');
    return;
  }
  if (!fs.existsSync(EXTERNAL_DIR)) {
    console.log('未找到', EXTERNAL_DIR, '，请先 npm install');
    return;
  }
  fs.renameSync(EXTERNAL_DIR, PROJECT_DIR);
  console.log('✅ node_modules 已移回项目目录');
}

function status() {
  const inProject = fs.existsSync(PROJECT_DIR);
  const external = fs.existsSync(EXTERNAL_DIR);
  console.log('项目内 node_modules:', inProject ? '存在' : '不存在');
  console.log('外部', EXTERNAL_DIR, ':', external ? '存在' : '不存在');
  if (!inProject && !external) {
    console.log('→ 两处都没有，请先 npm install');
  } else if (inProject) {
    console.log('→ 当前可用于跑测试；微信工具代码质量扫描前建议 npm run deps:move-out');
  } else {
    console.log('→ 已移出，微信工具代码质量扫描不受影响；跑测试前 npm run deps:restore');
  }
}

const cmd = process.argv[2];
if (cmd === 'move-out') moveOut();
else if (cmd === 'restore') restore();
else status();
