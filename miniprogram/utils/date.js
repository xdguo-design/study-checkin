// utils/date.js - 日期和连续天数算法

/**
 * 日期工具类
 */
class DateUtil {
  constructor() {
    this.timezone = 'Asia/Shanghai'
  }

  /**
   * 获取今天的日期字符串 YYYY-MM-DD
   */
  getToday() {
    const now = new Date()
    return this.formatDate(now)
  }

  /**
   * 格式化日期为 YYYY-MM-DD
   * @param {Date} date 日期对象
   */
  formatDate(date) {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }

  /**
   * 日期加减天数
   * @param {string} dateStr 日期字符串 YYYY-MM-DD
   * @param {number} days 天数（正数为加，负数为减）
   */
  addDays(dateStr, days) {
    const date = new Date(dateStr)
    date.setDate(date.getDate() + days)
    return this.formatDate(date)
  }

  /**
   * 计算连续打卡天数
   * @param {Array<string>} dates 打卡日期列表（升序 YYYY-MM-DD）
   * @param {string} today 今天的日期
   */
  calcStreak(dates, today) {
    if (!dates || dates.length === 0) return 0

    const set = new Set(dates)
    let streak = 0
    let cursor = today

    // 如果今天未打卡，从昨天起算
    if (!set.has(cursor)) {
      cursor = this.addDays(cursor, -1)
    }

    // 从当前日期往前数连续打卡天数
    while (set.has(cursor)) {
      streak++
      cursor = this.addDays(cursor, -1)
    }

    return streak
  }

  /**
   * 计算两个日期之间的天数差
   * @param {string} dateStr - 日期字符串 YYYY-MM-DD
   * @returns {number} 天数差（负数表示已过期）
   */
  daysBetween(dateStr) {
    const target = new Date(dateStr)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    target.setHours(0, 0, 0, 0)
    const diff = target.getTime() - today.getTime()
    return Math.floor(diff / (1000 * 60 * 60 * 24))
  }

  /**
   * 判断两个日期是否连续
   * @param {string} date1 日期1
   * @param {string} date2 日期2
   */
  isContinuous(date1, date2) {
    const d1 = new Date(date1)
    const d2 = new Date(date2)
    const diffDays = Math.abs((d1 - d2) / (1000 * 60 * 60 * 24))
    return diffDays === 1
  }

  /**
   * 获取月份的天数
   * @param {number} year 年份
   * @param {number} month 月份（1-12）
   */
  getDaysInMonth(year, month) {
    return new Date(year, month, 0).getDate()
  }

  /**
   * 获取月份的第一天是星期几（0-6，0为周日）
   * @param {number} year 年份
   * @param {number} month 月份（1-12）
   */
  getFirstDayOfMonth(year, month) {
    return new Date(year, month - 1, 1).getDay()
  }

  /**
   * 判断两个日期是否同一天
   * @param {Date|string} date1 日期1
   * @param {Date|string} date2 日期2
   */
  isSameDay(date1, date2) {
    const d1 = new Date(date1)
    const d2 = new Date(date2)
    return d1.getFullYear() === d2.getFullYear() &&
           d1.getMonth() === d2.getMonth() &&
           d1.getDate() === d2.getDate()
  }

  /**
   * 判断日期是星期几（0-6，0为周日）
   * @param {Date|string} dateStr 日期
   */
  getWeekday(dateStr) {
    const date = new Date(dateStr)
    return date.getDay()
  }

  /**
   * 计算两个日期之间的总天数（包含两端）
   * @param {Date|string} startDate 起始日期
   * @param {Date|string} endDate 结束日期
   */
  daysBetween(startDate, endDate) {
    const start = new Date(startDate)
    const end = new Date(endDate)
    const diff = end.getTime() - start.getTime()
    return Math.floor(diff / (1000 * 60 * 60 * 24)) + 1
  }

  /**
   * 获取问候语（按时间段细分，贴合学习打卡场景）
   * 可传 doneCount/totalCount 显示进度相关问候
   */
  getGreeting(doneCount, totalCount) {
    const hour = new Date().getHours()
    const done = typeof doneCount === 'number' ? doneCount : -1
    const total = typeof totalCount === 'number' ? totalCount : 0

    // 已全部完成 —— 优先返回成就问候
    if (done >= 0 && total > 0 && done >= total) {
      return '🎉 太棒了，今日任务全部完成！'
    }

    // 按时段问候
    if (hour < 6) return '🛌 夜深了，早点休息吧'
    if (hour < 9) return '☀️ 早上好，新的一天加油！'
    if (hour < 12) return '🌤 上午好，专注当下'
    if (hour < 14) return '🌞 中午好，记得吃饭休息'
    if (hour < 18) return '🌤 下午好，继续坚持'
    if (hour < 22) {
      if (done >= 0 && done === 0) return '🌙 晚上好，今天辛苦啦，放松一下吧'
      if (done >= 0 && total > 0 && done < total) return '🌙 晚上好，还有一点点，做完早点休息哦'
      return '🌙 晚上好，注意休息呀'
    }
    return '🛌 太晚啦，快去睡觉吧'
  }
}

const dateUtil = new DateUtil()
module.exports = dateUtil