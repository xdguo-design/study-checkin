const { chromium } = require('playwright-core');
const path = require('path');
const fs = require('fs');

const CHROME_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = 'http://127.0.0.1:8765';
const OUT = path.resolve('review-screenshots');
fs.mkdirSync(OUT, { recursive: true });

// jobs: 每个截图的目标页面 + 滚动到某个区域
// scrollTarget: { y: pixel } 或 { text: 某文本, scrollIntoView }
const jobs = [
  {
    file: '/prototype-v2.html',
    name: '01-plan-detail.png',
    desc: '计划详情-时间轴视图',
    scrollToText: '时间轴',
  },
  {
    file: '/prototype-v2.html',
    name: '02-plan-list.png',
    desc: '计划列表-颜色警告徽章',
    scrollToText: '快到期',
    altText: '警告',
  },
  {
    file: '/prototype-v3.html',
    name: '03-home-remind.png',
    desc: '首页-每日时间段提醒气泡',
    scrollToText: '提醒',
  },
  {
    file: '/prototype-v3.html',
    name: '04-edit-timestep.png',
    desc: '编辑计划-时间段设置',
    scrollToText: '添加时间段',
  },
  {
    file: '/prototype-final.html',
    name: '05-pomodoro.png',
    desc: '番茄钟主页面',
    scrollToText: '番茄钟',
  },
  {
    file: '/prototype-final.html',
    name: '06-overview.png',
    desc: '全功能总览',
    scrollToText: '同途打卡',
  },
];

(async () => {
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  for (const job of jobs) {
    console.log('Job: ' + job.name + ' (' + job.desc + ')');
    const page = await browser.newPage();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(BASE + job.file);
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(1500);

    // 先尝试滚动到文本
    let scrolled = false;
    for (const text of [job.scrollToText, job.altText].filter(Boolean)) {
      scrolled = await page.evaluate((t) => {
        const all = document.querySelectorAll('*');
        for (const el of all) {
          if (el.nodeType === 3 && el.textContent && el.textContent.trim() === t) {
            el.parentElement.scrollIntoView({ behavior: 'instant', block: 'center' });
            return true;
          }
          if (el.tagName && el.innerText && el.innerText.trim() === t) {
            el.scrollIntoView({ behavior: 'instant', block: 'center' });
            return true;
          }
        }
        return false;
      }, text);
      if (scrolled) break;
    }
    await page.waitForTimeout(300);

    const outPath = path.join(OUT, job.name);
    await page.screenshot({ path: outPath });
    const size = fs.statSync(outPath).size;
    console.log('  -> ' + outPath + '  (' + size + ' bytes)');
    await page.close();
  }

  console.log('\nDone. Files:');
  fs.readdirSync(OUT).sort().forEach(f => console.log('  ' + f));
  await browser.close();
})().catch(e => { console.error('ERROR', e); process.exit(1); });
