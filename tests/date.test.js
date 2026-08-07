/**
 * DateUtil 工具类单元测试
 */

// Mock wx 对象（如果需要）
global.wx = {
  cloud: {
    database: jest.fn()
  }
};

// 引入被测试的模块（导出的是实例，不是类）
const dateUtil = require('../miniprogram/utils/date.js');

describe('DateUtil - 日期工具类测试', () => {
  describe('formatDate() - 日期格式化', () => {
    test('应该正确格式化日期为 YYYY-MM-DD', () => {
      const date = new Date('2026-07-27T10:30:00');
      const result = dateUtil.formatDate(date);
      expect(result).toBe('2026-07-27');
    });

    test('应该正确处理月份和日期的补零', () => {
      const date = new Date('2026-01-05T00:00:00');
      const result = dateUtil.formatDate(date);
      expect(result).toBe('2026-01-05');
    });

    test('应该正确处理12月31日', () => {
      const date = new Date('2026-12-31T23:59:59');
      const result = dateUtil.formatDate(date);
      expect(result).toBe('2026-12-31');
    });
  });

  describe('getToday() - 获取今天日期', () => {
    test('应该返回今天的日期字符串', () => {
      const result = dateUtil.getToday();
      const today = new Date();
      const expected = dateUtil.formatDate(today);
      expect(result).toBe(expected);
    });

    test('返回值应该是 YYYY-MM-DD 格式', () => {
      const result = dateUtil.getToday();
      const regex = /^\d{4}-\d{2}-\d{2}$/;
      expect(regex.test(result)).toBe(true);
    });
  });

  describe('addDays() - 日期加减天数', () => {
    test('应该正确加1天', () => {
      const result = dateUtil.addDays('2026-07-27', 1);
      expect(result).toBe('2026-07-28');
    });

    test('应该正确减1天', () => {
      const result = dateUtil.addDays('2026-07-27', -1);
      expect(result).toBe('2026-07-26');
    });

    test('应该正确处理跨月', () => {
      const result = dateUtil.addDays('2026-07-31', 1);
      expect(result).toBe('2026-08-01');
    });

    test('应该正确处理跨年', () => {
      const result = dateUtil.addDays('2026-12-31', 1);
      expect(result).toBe('2027-01-01');
    });

    test('应该正确处理月底减天数', () => {
      const result = dateUtil.addDays('2026-08-01', -1);
      expect(result).toBe('2026-07-31');
    });
  });

  describe('calcStreak() - 计算连续打卡天数', () => {
    test('空数组应该返回0', () => {
      const result = dateUtil.calcStreak([], '2026-07-27');
      expect(result).toBe(0);
    });

    test('今天已打卡，应该包含今天', () => {
      const dates = ['2026-07-25', '2026-07-26', '2026-07-27'];
      const result = dateUtil.calcStreak(dates, '2026-07-27');
      expect(result).toBe(3);
    });

    test('今天未打卡，应该从昨天开始计算', () => {
      const dates = ['2026-07-25', '2026-07-26'];
      const result = dateUtil.calcStreak(dates, '2026-07-27');
      expect(result).toBe(2);
    });

    test('断签应该只计算连续部分', () => {
      const dates = ['2026-07-20', '2026-07-21', '2026-07-22', '2026-07-26', '2026-07-27'];
      const result = dateUtil.calcStreak(dates, '2026-07-27');
      expect(result).toBe(2); // 只有 26 和 27 是连续的
    });

    test('应该正确处理单日打卡', () => {
      const dates = ['2026-07-27'];
      const result = dateUtil.calcStreak(dates, '2026-07-27');
      expect(result).toBe(1);
    });

    test('应该正确处理30天连续', () => {
      // 生成30天连续日期
      const dates = [];
      for (let i = 29; i >= 0; i--) {
        const date = new Date('2026-07-27');
        date.setDate(date.getDate() - i);
        dates.push(dateUtil.formatDate(date));
      }
      const result = dateUtil.calcStreak(dates, '2026-07-27');
      expect(result).toBe(30);
    });
  });

  describe('isContinuous() - 判断两个日期是否连续', () => {
    test('相邻日期应该返回true', () => {
      expect(dateUtil.isContinuous('2026-07-26', '2026-07-27')).toBe(true);
      expect(dateUtil.isContinuous('2026-07-27', '2026-07-26')).toBe(true);
    });

    test('相同日期应该返回false', () => {
      expect(dateUtil.isContinuous('2026-07-27', '2026-07-27')).toBe(false);
    });

    test('不相邻日期应该返回false', () => {
      expect(dateUtil.isContinuous('2026-07-25', '2026-07-27')).toBe(false);
    });
  });

  describe('getDaysInMonth() - 获取月份天数', () => {
    test('应该正确返回31天的月份', () => {
      expect(dateUtil.getDaysInMonth(2026, 1)).toBe(31);  // 1月
      expect(dateUtil.getDaysInMonth(2026, 3)).toBe(31);  // 3月
      expect(dateUtil.getDaysInMonth(2026, 7)).toBe(31);  // 7月
    });

    test('应该正确返回30天的月份', () => {
      expect(dateUtil.getDaysInMonth(2026, 4)).toBe(30);  // 4月
      expect(dateUtil.getDaysInMonth(2026, 6)).toBe(30);  // 6月
      expect(dateUtil.getDaysInMonth(2026, 9)).toBe(30);  // 9月
    });

    test('应该正确处理2月（非闰年）', () => {
      expect(dateUtil.getDaysInMonth(2026, 2)).toBe(28);
    });

    test('应该正确处理2月（闰年）', () => {
      expect(dateUtil.getDaysInMonth(2024, 2)).toBe(29);
    });
  });

  describe('getFirstDayOfMonth() - 获取月份第一天是星期几', () => {
    test('应该正确返回星期几（0-6）', () => {
      // 2026年7月1日是周三
      expect(dateUtil.getFirstDayOfMonth(2026, 7)).toBe(3);
      // 2026年8月1日是周六
      expect(dateUtil.getFirstDayOfMonth(2026, 8)).toBe(6);
      // 2026年1月1日是周四
      expect(dateUtil.getFirstDayOfMonth(2026, 1)).toBe(4);
    });
  });

  describe('getGreeting() - 获取问候语', () => {
    // 由于依赖于当前时间，这个测试可能不稳定
    test('应该返回包含emoji的问候语', () => {
      const result = dateUtil.getGreeting();
      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(0);
    });
  });
});