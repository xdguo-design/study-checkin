// 截图 bean-prototype.html 最新版（土豆固定版）
const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');

const CHROME_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const FILE = 'file:///' + path.resolve('bean-prototype.html').replace(/\\/g, '/');
// 输出到项目外，避免大图留在项目目录被微信代码质量扫描命中
const OUT = path.resolve('..', 'study-checkin-assets', 'screenshots', 'bean-prototype-latest.png');

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME_PATH });
  const page = await browser.newPage({ viewport: { width: 900, height: 950 } });
  await page.goto(FILE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  // 等 greeting 渲染完成
  await page.waitForSelector('.page.active', { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(800);
  await page.screenshot({ path: OUT });
  // 验证土豆定位
  const pos = await page.evaluate(() => {
    const el = document.querySelector('.potato-float');
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return { left: r.left, top: r.top, width: r.width, height: r.height, position: cs.position, animation: cs.animationName };
  });
  console.log('potato-float:', JSON.stringify(pos));
  await browser.close();
  console.log('saved:', OUT);
})();
