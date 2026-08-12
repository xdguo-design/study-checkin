// 测量 ring-card 与 potato 位置，便于把土豆坐到环上
const { chromium } = require('playwright-core');
const path = require('path');

const CHROME_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const FILE = 'file:///' + path.resolve('bean-prototype.html').replace(/\\/g, '/');

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME_PATH });
  const page = await browser.newPage({ viewport: { width: 900, height: 950 } });
  await page.goto(FILE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  const info = await page.evaluate(() => {
    const screen = document.querySelector('.screen').getBoundingClientRect();
    const ring = document.querySelector('.ring')?.getBoundingClientRect();
    const card = document.querySelector('.ring-card')?.getBoundingClientRect();
    const potato = document.querySelector('.potato-float')?.getBoundingClientRect();
    return { screen, ring, card, potato };
  });
  console.log('screen:', JSON.stringify(info.screen));
  console.log('ring-card:', JSON.stringify(info.card));
  console.log('ring:', JSON.stringify(info.ring));
  console.log('potato:', JSON.stringify(info.potato));
  await browser.close();
})();
