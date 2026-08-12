// 测量房间场景里每件家具的实际坐标，检查重叠/越界
const { chromium } = require('playwright-core');
const path = require('path');

const CHROME_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const FILE = 'file:///' + path.resolve('bean-prototype.html').replace(/\\/g, '/');

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME_PATH });
  const page = await browser.newPage({ viewport: { width: 900, height: 950 } });
  await page.goto(FILE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await page.evaluate(() => { if (typeof switchTab === 'function') switchTab('hut'); });
  await page.waitForTimeout(600);

  const info = await page.evaluate(() => {
    const scene = document.querySelector('.room-scene').getBoundingClientRect();
    const wall = document.querySelector('.rs-wall').getBoundingClientRect();
    const floor = document.querySelector('.rs-floor').getBoundingClientRect();
    const pet = document.querySelector('.rs-pet').getBoundingClientRect();
    const items = {};
    document.querySelectorAll('.rs-wall span, .rs-floor span').forEach(el => {
      const r = el.getBoundingClientRect();
      items[el.className] = { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    });
    return { scene: { x: scene.x, y: scene.y, w: scene.width, h: scene.height }, wall, floor, pet, items };
  });

  console.log('scene:', JSON.stringify(info.scene));
  console.log('wall  :', JSON.stringify({ x: info.wall.x, y: info.wall.y, w: info.wall.width, h: info.wall.height }));
  console.log('floor :', JSON.stringify({ x: info.floor.x, y: info.floor.y, w: info.floor.width, h: info.floor.height }));
  console.log('pet   :', JSON.stringify({ x: info.pet.x, y: info.pet.y, w: info.pet.width, h: info.pet.height }));
  console.log('items :', JSON.stringify(info.items, null, 1));
  await browser.close();
})();
