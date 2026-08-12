/* 从原型 bean-prototype.html 的 potatoSvg 抽取土豆形象，渲染成静态 PNG
   产物：miniprogram/images/potato/{idle,knit,happy,sad}.png
   用法：node tools/gen-potato-png.js
*/
const path = require('path')
const fs = require('fs')
const { chromium } = require('playwright')

// —— 与 bean-prototype.html potatoSvg() 完全一致的 SVG 片段 ——
function bodySvg() {
  return ''
    + '<g class="sprout"><path d="M60 20 q-8 -14 1 -19 q10 -3 6 13 q-1 5 -7 6z" fill="#7FAE6E" stroke="#5C8A4F" stroke-width="1.6" stroke-linejoin="round"/><path d="M60 24 v-9" stroke="#7FAE6E" stroke-width="2.6" stroke-linecap="round"/></g>'
    + '<defs><radialGradient id="potGrad" cx="38%" cy="30%" r="78%"><stop offset="0%" stop-color="#E6BD90"/><stop offset="100%" stop-color="#B9854F"/></radialGradient></defs>'
    + '<path d="M60 26 C77 23 92 30 98 44 C106 62 96 84 78 92 C60 100 40 96 30 82 C19 66 24 44 36 34 C46 26 52 27 60 26 Z" fill="url(#potGrad)" stroke="#8F5E32" stroke-width="2.4" stroke-linejoin="round"/>'
    + '<ellipse cx="42" cy="58" rx="4.4" ry="3" fill="#9C6F45" opacity=".45" transform="rotate(-12 42 58)"/>'
    + '<ellipse cx="83" cy="50" rx="4" ry="2.7" fill="#9C6F45" opacity=".42" transform="rotate(10 83 50)"/>'
    + '<ellipse cx="72" cy="85" rx="4.4" ry="2.9" fill="#9C6F45" opacity=".35" transform="rotate(-6 72 85)"/>'
    + '<ellipse cx="28" cy="46" rx="3.4" ry="2.3" fill="#9C6F45" opacity=".3" transform="rotate(14 28 46)"/>'
    + '<g class="hp-foot-l"><ellipse cx="46" cy="99" rx="12" ry="8" fill="#B07B45" stroke="#8F5E32" stroke-width="2.2"/></g>'
    + '<g class="hp-foot-r"><ellipse cx="74" cy="99" rx="12" ry="8" fill="#B07B45" stroke="#8F5E32" stroke-width="2.2"/></g>'
    + '<circle cx="49" cy="57" r="6.2" fill="#2F241B"/>'
    + '<circle cx="71" cy="57" r="6.2" fill="#2F241B"/>'
    + '<circle cx="51.5" cy="54.2" r="2.4" fill="#fff"/>'
    + '<circle cx="73.5" cy="54.2" r="2.4" fill="#fff"/>'
    + '<circle cx="52.6" cy="56.4" r="1" fill="#fff" opacity=".7"/>'
    + '<circle cx="74.6" cy="56.4" r="1" fill="#fff" opacity=".7"/>'
    + '<path class="mouth-happy" d="M51 67 q9 7 18 0" fill="none" stroke="#6B4E2E" stroke-width="2.8" stroke-linecap="round"/>'
    + '<path class="mouth-sad" d="M53 70 q7 -6 14 0" fill="none" stroke="#6B4E2E" stroke-width="2.8" stroke-linecap="round"/>'
    + '<ellipse cx="39" cy="65" rx="5.2" ry="3.4" fill="#EDAAA0" opacity=".6"/>'
    + '<ellipse cx="81" cy="65" rx="5.2" ry="3.4" fill="#EDAAA0" opacity=".6"/>'
    + '<path class="brow-sad" d="M41 46 q6 3 11 -2" fill="none" stroke="#6B4E2E" stroke-width="2.4" stroke-linecap="round"/>'
    + '<path class="brow-sad" d="M68 44 q5 -5 11 2" fill="none" stroke="#6B4E2E" stroke-width="2.4" stroke-linecap="round"/>'
    + '<ellipse class="eye-tear" cx="79" cy="67" rx="2.2" ry="3.8" fill="#9BD1DE"/>'
    + '<g class="hp-arm-l"><ellipse cx="31" cy="77" rx="10" ry="13" fill="#C7935F" stroke="#8F5E32" stroke-width="2.2"/></g>'
    + '<g class="hp-arm-r"><ellipse cx="89" cy="77" rx="10" ry="13" fill="#C7935F" stroke="#8F5E32" stroke-width="2.2"/></g>'
    + '<g class="hp-knit">'
    +   '<line x1="34" y1="64" x2="58" y2="90" stroke="#C9A25E" stroke-width="3.2" stroke-linecap="round"/>'
    +   '<line x1="86" y1="64" x2="62" y2="90" stroke="#C9A25E" stroke-width="3.2" stroke-linecap="round"/>'
    +   '<path d="M53 86 q-3 8 3 12 q7 5 13 0 q5 -5 2 -12 z" fill="#E7A77A"/>'
    + '</g>'
    + '<g class="hp-sock">'
    +   '<g class="sock-l"><path d="M43 32 q-10 2 -10 10 q0 9 10 9 q9 0 9 -8 l1 -8 q-3 -4 -10 -3z" fill="#E7A77A"/></g>'
    +   '<g class="sock-r"><path d="M77 32 q10 2 10 10 q0 9 -10 9 q-9 0 -9 -8 l-1 -8 q3 -4 10 -3z" fill="#9BD1BE"/></g>'
    + '</g>'
    + '<g class="hp-yarn"><circle cx="99" cy="88" r="9.5" fill="#E7A77A"/><path d="M92 82 q7 -5 14 2 M93 91 q7 4 12 -3" fill="none" stroke="#D98D5F" stroke-width="1.6"/><path d="M99 79 q9 2 7 12" fill="none" stroke="#F0C49F" stroke-width="1.4"/></g>'
}

// 各模式的静态样式（把原型 CSS 里的 mode 规则烘焙成静态帧）
const MODE_CSS = {
  idle: '',
  knit: '.hp-knit, .hp-yarn { opacity: 1; }',
  happy: [
    '.hp-sock { opacity: 1; }',
    '.hp-arm-l { transform: translate(12px, -45px); }',
    '.hp-arm-r { transform: translate(-12px, -45px); }',
    '.sock-l { transform: translate(-2px, -6px) rotate(-10deg); }',
    '.sock-r { transform: translate(2px, -6px) rotate(10deg); }'
  ].join(' '),
  sad: [
    '.mouth-happy { display: none; }',
    '.mouth-sad { display: block; }',
    '.brow-sad { display: block; }',
    '.eye-tear { opacity: 1; }'
  ].join(' ')
}

const BASE_CSS = [
  '.potato { transform-box: fill-box; transform-origin: 50% 100%; }',
  '.hp-knit, .hp-sock, .hp-yarn { opacity: 0; }',
  '.mouth-sad { display: none; }',
  '.brow-sad { display: none; }',
  '.eye-tear { opacity: 0; }'
].join(' ')

const SCALE = 4   // 120x112 -> 480x448，高清

async function main() {
  const browser = await chromium.launch()
  const page = await browser.newPage()
  const outDir = path.join(__dirname, '..', 'miniprogram', 'images', 'potato')
  fs.mkdirSync(outDir, { recursive: true })

  for (const mode of Object.keys(MODE_CSS)) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${120 * SCALE}" height="${112 * SCALE}" viewBox="0 0 120 112"><style>${BASE_CSS} ${MODE_CSS[mode]}</style><g class="potato mode-${mode}">${bodySvg()}</g></svg>`
    await page.setContent(svg)
    await page.locator('svg').screenshot({
      path: path.join(outDir, `${mode}.png`),
      omitBackground: true
    })
    console.log('done:', mode)
  }
  await browser.close()
}

main().catch((e) => { console.error(e); process.exit(1) })
