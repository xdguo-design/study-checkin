/**
 * Theme 主题工具类单元测试
 */

const {
  THEMES,
  CATEGORY_ICONS,
  CATEGORY_NAMES,
  MOOD_EMOJIS,
  getTheme,
  getCategoryIcon,
  getCategoryName,
  getMoodEmoji
} = require('../miniprogram/utils/theme.js');

describe('Theme - 主题工具类测试', () => {
  
  describe('主题颜色配置', () => {
    test('应该包含6种主题色', () => {
      const themeKeys = Object.keys(THEMES);
      expect(themeKeys).toHaveLength(6);
      expect(themeKeys).toContain('orange');
      expect(themeKeys).toContain('blue');
      expect(themeKeys).toContain('green');
      expect(themeKeys).toContain('yellow');
      expect(themeKeys).toContain('purple');
      expect(themeKeys).toContain('red');
    });

    test('每个主题应该包含main和light颜色', () => {
      Object.values(THEMES).forEach(theme => {
        expect(theme).toHaveProperty('main');
        expect(theme).toHaveProperty('light');
        expect(theme).toHaveProperty('name');
        expect(theme.main).toMatch(/^#[0-9A-Fa-f]{6}$/);
        expect(theme.light).toMatch(/^#[0-9A-Fa-f]{6}$/);
      });
    });
  });

  describe('getTheme() - 获取主题颜色', () => {
    test('应该正确返回指定主题', () => {
      const theme = getTheme('orange');
      expect(theme).toEqual(THEMES.orange);
    });

    test('不存在的主题应该返回默认主题（orange）', () => {
      const theme = getTheme('nonexistent');
      expect(theme).toEqual(THEMES.orange);
    });

    test('null或undefined应该返回默认主题', () => {
      expect(getTheme(null)).toEqual(THEMES.orange);
      expect(getTheme(undefined)).toEqual(THEMES.orange);
      expect(getTheme('')).toEqual(THEMES.orange);
    });
  });

  describe('分类图标映射', () => {
    test('应该包含5种分类图标', () => {
      const categories = Object.keys(CATEGORY_ICONS);
      expect(categories).toHaveLength(5);
      expect(categories).toContain('study');
      expect(categories).toContain('sport');
      expect(categories).toContain('read');
      expect(categories).toContain('habit');
      expect(categories).toContain('skill');
    });

    test('每个分类应该有对应的emoji', () => {
      Object.values(CATEGORY_ICONS).forEach(icon => {
        expect(typeof icon).toBe('string');
        expect(icon.length).toBeGreaterThan(0);
      });
    });
  });

  describe('getCategoryIcon() - 获取分类图标', () => {
    test('应该正确返回指定分类图标', () => {
      expect(getCategoryIcon('study')).toBe('📖');
      expect(getCategoryIcon('sport')).toBe('🏃');
      expect(getCategoryIcon('read')).toBe('📚');
    });

    test('不存在的分类应该返回默认图标', () => {
      expect(getCategoryIcon('nonexistent')).toBe('📝');
      expect(getCategoryIcon(null)).toBe('📝');
      expect(getCategoryIcon(undefined)).toBe('📝');
    });
  });

  describe('分类名称映射', () => {
    test('应该包含5种分类名称', () => {
      const categories = Object.keys(CATEGORY_NAMES);
      expect(categories).toHaveLength(5);
    });

    test('每个分类应该有对应的中文名称', () => {
      Object.values(CATEGORY_NAMES).forEach(name => {
        expect(typeof name).toBe('string');
        expect(name.length).toBeGreaterThan(0);
      });
    });
  });

  describe('getCategoryName() - 获取分类名称', () => {
    test('应该正确返回指定分类名称', () => {
      expect(getCategoryName('study')).toBe('学习');
      expect(getCategoryName('sport')).toBe('运动');
      expect(getCategoryName('read')).toBe('阅读');
    });

    test('不存在的分类应该返回"其他"', () => {
      expect(getCategoryName('nonexistent')).toBe('其他');
      expect(getCategoryName(null)).toBe('其他');
      expect(getCategoryName(undefined)).toBe('其他');
    });
  });

  describe('心情emoji映射', () => {
    test('应该包含5种心情emoji', () => {
      const moods = Object.keys(MOOD_EMOJIS);
      expect(moods).toHaveLength(5);
      expect(moods).toContain('happy');
      expect(moods).toContain('calm');
      expect(moods).toContain('neutral');
      expect(moods).toContain('tired');
      expect(moods).toContain('bad');
    });

    test('每个心情应该有对应的emoji', () => {
      Object.values(MOOD_EMOJIS).forEach(emoji => {
        expect(typeof emoji).toBe('string');
        expect(emoji.length).toBeGreaterThan(0);
      });
    });
  });

  describe('getMoodEmoji() - 获取心情emoji', () => {
    test('应该正确返回指定心情emoji', () => {
      expect(getMoodEmoji('happy')).toBe('😊');
      expect(getMoodEmoji('calm')).toBe('😌');
      expect(getMoodEmoji('neutral')).toBe('😐');
    });

    test('不存在的心情应该返回默认emoji', () => {
      expect(getMoodEmoji('nonexistent')).toBe('😊');
      expect(getMoodEmoji(null)).toBe('😊');
      expect(getMoodEmoji(undefined)).toBe('😊');
    });
  });

  describe('颜色格式验证', () => {
    test('所有主题颜色应该是有效的十六进制格式', () => {
      const hexPattern = /^#[0-9A-Fa-f]{6}$/;
      
      Object.entries(THEMES).forEach(([key, theme]) => {
        expect(hexPattern.test(theme.main)).toBe(true);
        expect(hexPattern.test(theme.light)).toBe(true);
      });
    });

    test('light颜色应该比main颜色更浅', () => {
      // 这是一个简单的颜色亮度对比
      Object.entries(THEMES).forEach(([key, theme]) => {
        const mainBrightness = getBrightness(theme.main);
        const lightBrightness = getBrightness(theme.light);
        expect(lightBrightness).toBeGreaterThan(mainBrightness);
      });
    });
  });
});

/**
 * 辅助函数：计算颜色亮度
 */
function getBrightness(hexColor) {
  const r = parseInt(hexColor.slice(1, 3), 16);
  const g = parseInt(hexColor.slice(3, 5), 16);
  const b = parseInt(hexColor.slice(5, 7), 16);
  return (r * 299 + g * 587 + b * 114) / 1000;
}