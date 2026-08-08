// utils/theme.js - 多色主题映射（玻璃拟态 + 莫兰迪）
// 旧 THEMES/getTheme 保留供计划分类色与单元测试使用；
// 新增 MORANDI_THEMES（7 款莫兰迪强调色）/ BGS（背景图）/ AVATARS（头像）为全局外观定制服务。

/**
 * 主题颜色配置（分类/封面色，历史兼容）
 */
const THEMES = {
  orange: {
    main: '#FF8A3D',
    light: '#FFF0E5',
    name: '橙色'
  },
  blue: {
    main: '#3DA9FC',
    light: '#E8F4FF',
    name: '蓝色'
  },
  green: {
    main: '#3FB950',
    light: '#E8F7EC',
    name: '绿色'
  },
  yellow: {
    main: '#F5C518',
    light: '#FFF8DD',
    name: '黄色'
  },
  purple: {
    main: '#A855F7',
    light: '#F5E8FF',
    name: '紫色'
  },
  red: {
    main: '#F85149',
    light: '#FFE8E6',
    name: '红色'
  }
}

/**
 * 莫兰迪主题色（原型 travel-hotel-prototype-check.html）
 * 在「我的 → 主题色」中切换，全局生效（--accent / --accent-ink / --accent-soft）
 */
const MORANDI_THEMES = [
  { id: 'sage',  name: '鼠尾草绿', accent: '#8CA48F', ink: '#ffffff', soft: 'rgba(140,164,143,.24)' },
  { id: 'mist',  name: '雾霾蓝',   accent: '#7E93AC', ink: '#ffffff', soft: 'rgba(126,147,172,.24)' },
  { id: 'rose',  name: '藕荷粉',   accent: '#B58E8B', ink: '#ffffff', soft: 'rgba(181,142,139,.24)' },
  { id: 'oat',   name: '燕麦米',   accent: '#B3A183', ink: '#ffffff', soft: 'rgba(179,161,131,.26)' },
  { id: 'lilac', name: '灰紫',     accent: '#9B8DB4', ink: '#ffffff', soft: 'rgba(155,141,180,.24)' },
  { id: 'clay',  name: '灰陶土',   accent: '#B0826B', ink: '#ffffff', soft: 'rgba(176,130,107,.24)' },
  { id: 'slate', name: '石板灰',   accent: '#8E9BA5', ink: '#ffffff', soft: 'rgba(142,155,165,.24)' }
]

const DEFAULT_THEME = 'sage'

/**
 * 分类色（原型 CAT_COLOR）
 */
const CAT_COLOR = {
  学习: '#C88B3A',
  运动: '#5FA87E',
  阅读: '#7E93AC',
  习惯: '#B58E8B'
}

/**
 * 分类色（按分类 key：study/sport/read/habit/skill）
 */
const CAT_COLOR_BY_KEY = {
  study: '#C88B3A',
  sport: '#5FA87E',
  read: '#7E93AC',
  habit: '#B58E8B',
  skill: '#9B8DB4'
}

/**
 * 获取分类色十六进制（计划卡强调色，原型 CAT_COLOR）
 */
function getCategoryHex(catKey) {
  return CAT_COLOR_BY_KEY[catKey] || CAT_COLOR_BY_KEY.study
}

/**
 * hex → rgba 淡色（.16，用于图标底/进度条浅色）
 */
function hexSoft(hex) {
  if (!hex) return 'rgba(255,255,255,.4)'
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return `rgba(${r},${g},${b},.16)`
}

/**
 * 背景图（原型 BGS，picsum 占位，加载失败由页面降级）
 */
const BGS = [
  { id: 'img1', name: '山间晨雾', url: 'https://picsum.photos/seed/check-bg-mountain/750/1600' },
  { id: 'img2', name: '海岸线',   url: 'https://picsum.photos/seed/check-bg-coast/750/1600' },
  { id: 'img3', name: '书桌晨光', url: 'https://picsum.photos/seed/check-bg-desk/750/1600' },
  { id: 'img4', name: '星空夜色', url: 'https://picsum.photos/seed/check-bg-night/750/1600' },
  { id: 'img5', name: '湖光倒影', url: 'https://picsum.photos/seed/check-bg-lake/750/1600' },
  { id: 'img6', name: '林间小径', url: 'https://picsum.photos/seed/check-bg-forest/750/1600' }
]

const DEFAULT_BG = 'img1'

/**
 * 计划封面（原型 COVERS，本地 bean-covers 图片）
 * seed → 本地路径；无匹配时由页面回退渐变/picsum
 */
const COVERS = [
  { seed: 'plan-english', name: '外教交流', img: '/images/bean-covers/c20.jpg' },
  { seed: 'plan-forest',  name: '森林小路', img: '/images/bean-covers/c28.jpg' },
  { seed: 'plan-hiking',  name: '爬山',     img: '/images/bean-covers/c29.jpg' },
  { seed: 'plan-gym',     name: '健身房',   img: '/images/bean-covers/c12.jpg' },
  { seed: 'plan-library', name: '图书馆',   img: '/images/bean-covers/c43.jpg' },
  { seed: 'plan-reading', name: '阅读时光', img: '/images/bean-covers/c42.jpg' },
  { seed: 'plan-sleep',   name: '夜色安睡', img: '/images/bean-covers/c2.jpg' },
  { seed: 'plan-desk',    name: '书桌学习', img: '/images/bean-covers/c8.jpg' },
  { seed: 'plan-sunset',  name: '黄昏散步', img: '/images/bean-covers/c16.jpg' },
  { seed: 'plan-swim',    name: '游泳',     img: '/images/bean-covers/c37.jpg' },
  { seed: 'plan-code',    name: '编程练习', img: '/images/bean-covers/c5.jpg' },
  { seed: 'plan-meditate', name: '冥想',    img: '/images/bean-covers/c11.jpg' },
  { seed: 'plan-draw',    name: '画画',     img: '/images/bean-covers/c45.jpg' },
  { seed: 'plan-music',   name: '练琴',     img: '/images/bean-covers/c36.jpg' },
  { seed: 'plan-bake',    name: '烘焙',     img: '/images/bean-covers/c30.jpg' },
  { seed: 'plan-lang',    name: '背单词',   img: '/images/bean-covers/c1.jpg' },
  { seed: 'plan-work',    name: '实习日报', img: '/images/bean-covers/c3.jpg' }
]

const DEFAULT_COVER_SEED = 'plan-desk' // 兜底封面（c8.jpg）

/**
 * 根据 seed 获取封面本地路径，无匹配返回 ''（由页面回退渐变/picsum）
 */
function getCover(seed) {
  if (!seed) return ''
  const c = COVERS.filter(x => x.seed === seed)[0]
  return c ? c.img : ''
}

/**
 * 头像库（原型 AVATARS，单色线性 SVG path）
 */
const AVATARS = [
  { id: 'fox', name: '小狐狸', path: '<path d="M12 3 8 7.5 3.5 9l2.4 10A1.5 1.5 0 0 0 7.3 20h9.4a1.5 1.5 0 0 0 1.4-1l2.4-10L16 7.5z"/><path d="M12 3l-1.6 3M12 3l1.6 3"/><path d="M9.3 12.8h.01M14.7 12.8h.01"/><path d="M12 15v1.5M10.5 17a1.5 1.5 0 0 0 3 0"/>' },
  { id: 'cat', name: '小猫', path: '<path d="M7.5 3.5l1.8 5M16.5 3.5l-1.8 5"/><path d="M5 12a7 7 0 0 1 14 0v5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M8.8 12.5h.01M15.2 12.5h.01"/><path d="M12 14l1 1.2-1 1.2-1-1.2z"/><path d="M4 14.5h2.5M4 17h2M17.5 14.5H20M17.5 17H20"/>' },
  { id: 'rabbit', name: '小兔', path: '<path d="M9 3.5c.5 3 1.2 4.8 2.5 6M15 3.5c-.5 3-1.2 4.8-2.5 6"/><path d="M7 11a5 5 0 0 1 10 0v3.5a5 5 0 0 1-10 0z"/><path d="M9.5 12.5h.01M14.5 12.5h.01"/><path d="M11.3 14.5h1.4l-.7 1.2z"/>' },
  { id: 'bear', name: '小熊', path: '<circle cx="7" cy="7.5" r="2.5"/><circle cx="17" cy="7.5" r="2.5"/><path d="M4.5 12a7.5 7.5 0 0 1 15 0v4a2.5 2.5 0 0 1-2.5 2.5h-10A2.5 2.5 0 0 1 4.5 16z"/><path d="M9 12.5h.01M15 12.5h.01"/><path d="M12 14.5c.8 0 1.3.5 1.3 1s-.6 1-1.3 1-1.3-.5-1.3-1 .5-1 1.3-1z"/>' },
  { id: 'owl', name: '猫头鹰', path: '<path d="M5 11a7 7 0 0 1 14 0v5a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z"/><circle cx="9.5" cy="11" r="1.6"/><circle cx="14.5" cy="11" r="1.6"/><path d="M12 12l-1.2 1.6h2.4z"/><path d="M5 6.5 3 4M19 6.5 21 4"/>' },
  { id: 'penguin', name: '企鹅', path: '<ellipse cx="12" cy="14" rx="4.5" ry="6"/><circle cx="12" cy="8" r="3.5"/><path d="M10.5 8h.01M13.5 8h.01"/><path d="M12 9.5l-1 1.5h2z"/><path d="M7.5 12c-1.5 0-2 2.5-.5 4M16.5 12c1.5 0 2 2.5.5 4"/><path d="M9.5 19.5h5"/>' },
  { id: 'cap', name: '学士帽', path: '<path d="M2.5 9.5 12 4.5l9.5 5-9.5 5z"/><path d="M6.5 11.5v4.5c0 1.8 2.5 3 5.5 3s5.5-1.2 5.5-3v-4.5"/><path d="M21.5 9.5v4"/><path d="M21.5 13.5c-.8 0-1.3.6-1.3 1.3"/>' },
  { id: 'rocket', name: '火箭', path: '<path d="M12 2.5c1.8 1.8 2.3 4.5 2.3 6.3l1.2 4.2H8.5l1.2-4.2C9.7 7 10.2 4.3 12 2.5z"/><circle cx="12" cy="7.5" r="1.4"/><path d="M8.5 13l-2 4.5 3.5-1.5M15.5 13l2 4.5-3.5-1.5"/><path d="M12 17.5v3M10.8 20.5h2.4"/>' },
  { id: 'planet', name: '星球', path: '<circle cx="12" cy="12" r="7"/><ellipse cx="12" cy="12" rx="10.5" ry="4" transform="rotate(-20 12 12)"/>' },
  { id: 'flower', name: '太阳花', path: '<circle cx="12" cy="12" r="2.5"/><path d="M12 2.5v3.5M12 18v3.5M2.5 12H6M18 12h3.5M5.3 5.3l2.5 2.5M16.2 16.2l2.5 2.5M18.7 5.3l-2.5 2.5M7.8 16.2l-2.5 2.5"/>' },
  { id: 'coffee', name: '咖啡', path: '<path d="M4.5 8.5h11V15a4.5 4.5 0 0 1-4.5 4.5H9A4.5 4.5 0 0 1 4.5 15z"/><path d="M15.5 10H17a2.5 2.5 0 0 1 0 5h-1.5"/><path d="M8 2.5c.8 1 .8 2 0 3M11.5 2.5c.8 1 .8 2 0 3"/>' },
  { id: 'music', name: '音符', path: '<path d="M9.5 17.5V6l10-2v11.5"/><circle cx="6.5" cy="17.5" r="3"/><circle cx="16.5" cy="15.5" r="3"/>' },
  { id: 'star', name: '星星', path: '<path d="M12 3l2.5 5.4 5.9.7-4.4 4 1.2 5.8L12 16.2 6.8 18.9 8 13.1l-4.4-4 5.9-.7z"/>' },
  { id: 'heart', name: '爱心', path: '<path d="M12 19.5S4.5 15.2 4.5 9.8A3.8 3.8 0 0 1 12 7.3a3.8 3.8 0 0 1 7.5 2.5c0 5.4-7.5 9.7-7.5 9.7z"/>' }
]

const DEFAULT_AVATAR = 'fox'

/* 外观持久化 key */
const APPEARANCE_KEY = 'checkin_appearance'

/**
 * 获取莫兰迪主题
 * @param {string} id sage/mist/rose/oat/lilac/clay/slate
 */
function getMorandiTheme(id) {
  return MORANDI_THEMES.filter(t => t.id === id)[0] || MORANDI_THEMES[0]
}

/**
 * 生成主题内联 CSS 变量串（写入页面根节点 style）
 */
function themeVars(id) {
  const t = getMorandiTheme(id)
  return `--accent:${t.accent};--accent-ink:${t.ink};--accent-soft:${t.soft};`
}

/**
 * 读取外观配置（主题/背景/头像/昵称），不存在时返回默认
 */
function loadAppearance() {
  const saved = wx.getStorageSync(APPEARANCE_KEY) || {}
  return {
    theme: saved.theme || DEFAULT_THEME,
    bg: saved.bg || DEFAULT_BG,
    avatar: saved.avatar || DEFAULT_AVATAR,
    nickname: saved.nickname || ''
  }
}

/**
 * 保存外观配置
 */
function saveAppearance(patch) {
  const cur = loadAppearance()
  const next = Object.assign({}, cur, patch)
  wx.setStorageSync(APPEARANCE_KEY, next)
  return next
}

/**
 * 头像 SVG 字符串（供 WXML image src 使用，data URI）
 */
function avatarDataUri(id) {
  const a = AVATARS.filter(x => x.id === id)[0] || AVATARS[0]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${a.path}</svg>`
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
}

/**
 * 背景图 URL
 */
function getBg(id) {
  const b = BGS.filter(x => x.id === id)[0]
  return b ? b.url : ''
}

/* ---------- 颜色工具（进度环渐变等） ---------- */
function hexToRgb(hex) {
  hex = String(hex).replace('#', '')
  return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)]
}

/**
 * 混色：hexA 与 hexB 按 t 混合
 */
function mixColor(hexA, hexB, t) {
  const a = hexToRgb(hexA)
  const b = hexToRgb(hexB)
  const c = [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t))
  return 'rgb(' + c.join(',') + ')'
}

/**
 * 进度环渐变：浅 → 深，随主题色变化（原型 updateRingGradients）
 */
function accentGradient(id) {
  const t = getMorandiTheme(id)
  return {
    light: mixColor(t.accent, '#ffffff', .62),
    deep: mixColor(t.accent, '#000000', .28)
  }
}

/**
 * 分类图标映射（历史兼容）
 */
const CATEGORY_ICONS = {
  study: '📖',
  sport: '🏃',
  read: '📚',
  habit: '✨',
  skill: '💻'
}

/**
 * 分类名称映射（历史兼容）
 */
const CATEGORY_NAMES = {
  study: '学习',
  sport: '运动',
  read: '阅读',
  habit: '习惯',
  skill: '技能'
}

/**
 * 心情 emoji 映射（历史兼容）
 */
const MOOD_EMOJIS = {
  happy: '😊',
  calm: '😌',
  neutral: '😐',
  tired: '😫',
  bad: '😢'
}

/**
 * 获取分类图标
 * @param {string} category 分类键名
 */
function getCategoryIcon(category) {
  return CATEGORY_ICONS[category] || '📝'
}

/**
 * 获取分类名称
 * @param {string} category 分类键名
 */
function getCategoryName(category) {
  return CATEGORY_NAMES[category] || '其他'
}

/**
 * 获取心情 emoji
 * @param {string} mood 心情键名
 */
function getMoodEmoji(mood) {
  return MOOD_EMOJIS[mood] || '😊'
}

/**
 * 获取主题颜色（历史兼容）
 * @param {string} colorKey 颜色键名
 */
function getTheme(colorKey) {
  return THEMES[colorKey] || THEMES.orange
}

/**
 * 获取分类/封面对应的主色十六进制值
 * @param {string} colorKey 颜色键名（orange/blue/green/yellow/purple/red）
 */
function getCategoryColor(colorKey) {
  const t = THEMES[colorKey]
  return t ? t.main : THEMES.orange.main
}

module.exports = {
  THEMES,
  CATEGORY_ICONS,
  CATEGORY_NAMES,
  MOOD_EMOJIS,
  MORANDI_THEMES,
  CAT_COLOR,
  CAT_COLOR_BY_KEY,
  BGS,
  COVERS,
  DEFAULT_COVER_SEED,
  AVATARS,
  DEFAULT_THEME,
  DEFAULT_BG,
  DEFAULT_AVATAR,
  APPEARANCE_KEY,
  getTheme,
  getCategoryColor,
  getCategoryHex,
  hexSoft,
  getCategoryIcon,
  getCategoryName,
  getMoodEmoji,
  getMorandiTheme,
  themeVars,
  loadAppearance,
  saveAppearance,
  avatarDataUri,
  getBg,
  getCover,
  mixColor,
  accentGradient
}
