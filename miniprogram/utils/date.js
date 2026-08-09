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
   * 计算某日期距今天的天数差
   * @param {string} dateStr - 日期字符串 YYYY-MM-DD
   * @returns {number} 天数差（负数表示已过期，0 为今天）
   */
  daysFromToday(dateStr) {
    const target = new Date(dateStr)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    target.setHours(0, 0, 0, 0)
    const diff = target.getTime() - today.getTime()
    return Math.floor(diff / (1000 * 60 * 60 * 24))
  }

  /**
   * 获取问候语（俏皮风，按进度/时段随机轮换，贴合学习打卡场景）
   * 可传 doneCount/totalCount 显示进度相关问候；不传则按时段问候
   */
  getGreeting(doneCount, totalCount) {
    const hour = new Date().getHours()
    const done = typeof doneCount === 'number' ? doneCount : -1
    const total = typeof totalCount === 'number' ? totalCount : 0
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]

    const playfulDone = [
      '哇！今日任务全灭，土豆为你撒花 🎉',
      '任务清空！你是今天的小超人 🦸',
      '全！部！完！成！土豆给你比个心 ❤️'
    ]
    const playfulIn = [
      '就差一点点啦，土豆在给你打气！',
      '稳住！做完这几个就能愉快摸鱼啦',
      '冲鸭！任务敲完就能去玩了～',
      '小土豆全程围观中，快把任务干掉！',
      '加油鸭，做完这波奖励自己一下！'
    ]

    // 有进度信息时，按进度给俏皮问候（与原型一致）
    if (done >= 0 && total > 0) {
      if (done >= total) return pick(playfulDone)
      if (done === 0) return '今天还没打卡呢，土豆在等你迈出第一步 👀'
      return pick(playfulIn)
    }

    // 无进度信息，按时段问候
    if (hour < 6) return '深夜了，土豆都睡了，你也快睡吧 🛌'
    if (hour < 9) return '早起的鸟儿有虫吃，你有一只土豆 ☀️'
    if (hour < 12) return '上午好呀！先干掉一两个任务热热身'
    if (hour < 14) return '中午啦！吃饱喝足下午继续冲'
    if (hour < 18) return '下午好，别让土豆等太久哦～'
    if (hour < 22) return '晚上好鸭！还有精力就再打一卡'
    return '太晚啦！土豆批准你去睡觉 🛌'
  }
}

const dateUtil = new DateUtil()
module.exports = dateUtil