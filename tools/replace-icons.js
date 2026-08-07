/**
 * Replace emoji icons with inline SVG icons from koboyo.com
 * Run: node tools/replace-icons.js
 */
const fs = require('fs');
const path = require('path');

// Mapping: only emojis used as UI icons, not text content
const EMOJI_MAP = {
  '🏠': 'house',
  '⚙️': 'settings',
  '🍅': 'tomato',
  '😴': 'moon',
  '📶': 'wifi',
  '🔋': 'battery',
  '📋': 'list',
  '📈': 'chart',
  '🌸': 'flower',
  '🧸': 'bear',
  '⭐': 'star',
  '📖': 'book-open',
  '💻': 'laptop',
  '🏃': 'activity',
  '✅': 'check',
  '🔥': 'fire',
  '👫': 'group',
  '🌐': 'globe',
  '➕': 'plus',
  '👤': 'user',
  '🎁': 'gift',
  '🕐': 'clock',
  '🔔': 'bell',
  '🎨': 'brush',
  '❓': 'question-mark',
  '🎤': 'mic',
  '📤': 'share',
  '💔': 'heart',
  '🌱': 'sprout',
  '📊': 'dashboard',
  '🎯': 'target',
  '🌿': 'plant',
  '📍': 'target',
  '🌙': 'moon',
  '🌟': 'star',
  '🌈': 'flower',
  '🍀': 'plant',
  '🌻': 'flower',
  '🌺': 'flower',
  '📚': 'book-open',
  '📱': 'laptop',
  '🎵': 'bell',
  '🎶': 'bell',
  '🤝': 'group',
  '🏆': 'target',
  '🥇': 'target',
  '💪': 'activity',
  '🎉': 'star',
  '✨': 'star',
  '✏️': 'brush',
  '🗑️': 'settings',
  '🔒': 'house',
  '🔓': 'house',
};

// Read SVG files
const iconsDir = path.join(__dirname, '..', 'icons');
const svgCache = {};

function loadSVG(name) {
  if (svgCache[name]) return svgCache[name];
  try {
    const content = fs.readFileSync(path.join(iconsDir, `${name}.svg`), 'utf-8');
    svgCache[name] = content;
    return content;
  } catch (e) {
    console.warn(`  ⚠️  Icon not found: ${name}`);
    return null;
  }
}

// Read HTML
const htmlPath = path.join(__dirname, '..', 'prototype-young.html');
let html = fs.readFileSync(htmlPath, 'utf-8');

// Sort emoji by length (longest first) for correct multi-char matching
const sortedEmojis = Object.keys(EMOJI_MAP).sort((a, b) => b.length - a.length);

let totalReplacements = 0;
const iconUsage = {};

for (const emoji of sortedEmojis) {
  const iconName = EMOJI_MAP[emoji];
  const svgContent = loadSVG(iconName);
  if (!svgContent) continue;
  
  // Inline SVG: replace full tag with class-based version
  const inlineSvg = svgContent
    .replace('<svg xmlns="http://www.w3.org/2000/svg" fill="currentColor"', 
             '<svg class="icon-svg" fill="currentColor"')
    .replace('</svg>', '</svg>');
  
  let count = 0;
  const newHtml = html.replaceAll(emoji, () => {
    count++;
    totalReplacements++;
    iconUsage[iconName] = (iconUsage[iconName] || 0) + 1;
    return inlineSvg;
  });
  
  if (count > 0) {
    console.log(`  ${emoji} -> ${iconName}.svg (${count}处)`);
    html = newHtml;
  }
}

// Add CSS for icon-svg
const iconCSS = `
/* SVG 图标样式 */
.icon-svg {
  display:inline-block; width:1em; height:1em;
  vertical-align:-0.125em; fill:currentColor;
  pointer-events:none;
}
`;

// Insert CSS before the closing </style> tag
html = html.replace('</style>', iconCSS + '</style>');

// Write result
fs.writeFileSync(htmlPath, html, 'utf-8');

console.log(`\n✅ 完成！共替换 ${totalReplacements} 个图标`);
console.log('使用统计:');
for (const [name, count] of Object.entries(iconUsage).sort((a, b) => b[1] - a[1])) {
  console.log(`  ${name}.svg: ${count}次`);
}