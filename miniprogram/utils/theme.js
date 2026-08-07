// utils/theme.js - 多色主题映射

/**
 * 主题颜色配置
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
 * 分类图标映射
 */
const CATEGORY_ICONS = {
  study: '📖',
  sport: '🏃',
  read: '📚',
  habit: '✨',
  skill: '💻'
}

/**
 * 分类名称映射
 */
const CATEGORY_NAMES = {
  study: '学习',
  sport: '运动',
  read: '阅读',
  habit: '习惯',
  skill: '技能'
}

/**
 * 心情 emoji 映射
 */
const MOOD_EMOJIS = {
  happy: '😊',
  calm: '😌',
  neutral: '😐',
  tired: '😫',
  bad: '😢'
}

/**
 * 获取主题颜色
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

module.exports = {
  THEMES,
  CATEGORY_ICONS,
  CATEGORY_NAMES,
  MOOD_EMOJIS,
  getTheme,
  getCategoryColor,
  getCategoryIcon,
  getCategoryName,
  getMoodEmoji
}