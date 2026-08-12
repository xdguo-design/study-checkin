// packageA/pages/pomodoro-stats/pomodoro-stats.js
Page({
  data: {
    // 外观
    statusBarHeight: 44,
    accentVars: '',
    bgUrl: '',
    // 统计数据
    todayCount: 0,
    totalMinutes: 0,
    streakDays: 0,

    // 7天数据
    weeklyData: [],

    // 今日记录
    todayRecords: []
  },

  onLoad: function (options) {
    const { statusBarHeight } = wx.getSystemInfoSync()
    this.setData({ statusBarHeight: statusBarHeight || 44 })
    this.applyAppearance()
    this.loadStats()
  },

  onShow: function () {
    this.applyAppearance()
    this.loadStats()
  },

  // 应用外观（主题色 + 背景）
  applyAppearance: function () {
    const { loadAppearance, themeVars, getBg } = require('../../../utils/theme.js')
    const app = getApp()
    const a = (app.globalData && app.globalData.appearance) || loadAppearance()
    this.setData({
      accentVars: themeVars(a.theme),
      bgUrl: getBg(a.bg)
    })
  },

  /**
   * 加载统计数据
   */
  loadStats: function () {
    // 从本地存储加载记录
    let records = wx.getStorageSync('pomodoro_records') || {}
    const today = this.getTodayDate()

    // 无任何记录时，生成一次演示数据（对齐原型：今日 2 个 + 近 7 天分布）
    const seeded = wx.getStorageSync('pomo_seeded_demo')
    const hasAny = Object.keys(records).length > 0
    if (!hasAny && !seeded) {
      wx.setStorageSync('pomo_seeded_demo', true)
      records = this.buildDemoRecords()
      wx.setStorageSync('pomodoro_records', records)
    }

    // 今日统计（个数含中断记录，对齐原型）
    const todayRecords = records[today] || []
    const todayCount = todayRecords.length

    // 计算总分钟数
    let totalMinutes = 0
    Object.values(records).forEach(dayRecords => {
      dayRecords.forEach(record => {
        if (record.status === 'completed') {
          totalMinutes += record.duration || 25
        }
      })
    })

    // 计算连续天数
    const streakDays = this.calculateStreak(records)

    // 构建7天数据
    const weeklyData = this.getWeeklyData(records)

    // 格式化今日记录
    const formattedRecords = todayRecords.map(record => {
      const startTime = new Date(record.startTime)
      const endTime = new Date(startTime.getTime() + (record.duration || 25) * 60 * 1000)

      return {
        cycle: record.cycle,
        timeRange: `${this.formatTime(startTime)}-${this.formatTime(endTime)}`,
        status: record.status
      }
    })

    this.setData({
      todayCount: todayCount,
      totalMinutes: totalMinutes,
      streakDays: streakDays,
      weeklyData: weeklyData,
      todayRecords: formattedRecords
    })
  },

  /**
   * 生成演示番茄钟记录（近 7 天 + 今日 2 个，含 1 个中断）
   */
  buildDemoRecords: function () {
    const records = {}
    const counts = [3, 1, 4, 2, 5, 3, 0] // 周一~周日
    for (let i = 6; i >= 1; i--) {
      const date = new Date()
      date.setDate(date.getDate() - i)
      const dateStr = this.formatDate(date)
      const dayCount = counts[date.getDay() === 0 ? 6 : date.getDay() - 1]
      const list = []
      for (let c = 1; c <= dayCount; c++) {
        const start = new Date(date)
        start.setHours(18 + c, (c * 17) % 60, 0, 0)
        list.push({
          cycle: c,
          startTime: start.toISOString(),
          duration: 25,
          task: null,
          status: c % 3 === 0 ? 'interrupted' : 'completed'
        })
      }
      records[dateStr] = list
    }
    // 今日：2 个完成 + 1 个中断（原型：第1个完成、第2个中断）
    const today = new Date()
    const todayStr = this.formatDate(today)
    const t1 = new Date(today)
    t1.setHours(18, 30, 0, 0)
    const t2 = new Date(today)
    t2.setHours(19, 5, 0, 0)
    records[todayStr] = [
      { cycle: 1, startTime: t1.toISOString(), duration: 25, task: { name: '背单词' }, status: 'completed' },
      { cycle: 2, startTime: t2.toISOString(), duration: 25, task: null, status: 'interrupted' }
    ]
    return records
  },

  /**
   * 计算连续天数
   */
  calculateStreak: function (records) {
    let streak = 0
    let currentDate = new Date()

    // 从今天开始往前检查
    while (true) {
      const dateStr = this.formatDate(currentDate)
      const dayRecords = records[dateStr]

      if (dayRecords && dayRecords.length > 0) {
        streak++
        // 往前推一天
        currentDate = new Date(currentDate.getTime() - 24 * 60 * 60 * 1000)
      } else {
        break
      }
    }

    return streak
  },

  /**
   * 获取7天数据
   */
  getWeeklyData: function (records) {
    const data = []
    const weekDays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']

    for (let i = 6; i >= 0; i--) {
      const date = new Date()
      date.setDate(date.getDate() - i)
      const dateStr = this.formatDate(date)
      const dayRecords = records[dateStr] || []
      const count = dayRecords.filter(r => r.status === 'completed').length

      // 计算高度(最大高度120px,最大数量假设为10)
      const height = Math.min(120, Math.max(3, (count / 10) * 120))

      data.push({
        date: dateStr,
        label: weekDays[date.getDay() === 0 ? 6 : date.getDay() - 1],
        count: count,
        height: height
      })
    }

    return data
  },

  /**
   * 格式化时间
   */
  formatTime: function (date) {
    const hours = date.getHours().toString().padStart(2, '0')
    const minutes = date.getMinutes().toString().padStart(2, '0')
    return `${hours}:${minutes}`
  },

  /**
   * 格式化日期
   */
  formatDate: function (date) {
    const year = date.getFullYear()
    const month = (date.getMonth() + 1).toString().padStart(2, '0')
    const day = date.getDate().toString().padStart(2, '0')
    return `${year}-${month}-${day}`
  },

  /**
   * 获取今日日期
   */
  getTodayDate: function () {
    const now = new Date()
    return this.formatDate(now)
  },

  /**
   * 开始番茄钟
   */
  startPomodoro: function () {
    wx.navigateTo({
      url: '/packageA/pages/pomodoro/pomodoro'
    })
  },

  /**
   * 返回上一页
   */
  goBack: function () {
    wx.navigateBack()
  }
})