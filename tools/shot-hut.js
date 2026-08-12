// 截图土豆小屋家具商店
const { chromium } = require('playwright-core');
const path = require('path');

const CHROME_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const FILE = 'file:///' + path.resolve('bean-prototype.html').replace(/\\/g, '/');
// 输出到项目外，避免大图留在项目目录被微信代码质量扫描命中
const OUT = path.resolve('..', 'study-checkin-assets', 'screenshots', 'bean-prototype-hut.png');

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME_PATH });
  const page = await browser.newPage({ viewport: { width: 900, height: 950 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
  await page.goto(FILE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  // 切到小屋 tab
  await page.evaluate(() => { if (typeof switchTab === 'function') switchTab('hut'); });
  await page.waitForTimeout(800);
  await page.screenshot({ path: OUT });
  // 抓取第一格地毯的渲染结果
  const rug = await page.evaluate(() => {
    const grid = document.getElementById('hutShopGrid');
    const first = grid && grid.querySelector('.shop-item');
    return first ? first.outerHTML.slice(0, 400) : 'NOT FOUND';
  });
  console.log('errors:', errors.length ? errors : '(none)');
  console.log('rug cell:', rug);
  await browser.close();
  console.log('saved:', OUT);
})();
