// packageA/pages/pomodoro-settings/pomodoro-settings.js
Page({
  data: {
    // 外观
    statusBarHeight: 44,
    accentVars: '',
    bgUrl: '',
    // 专注时长选项
    focusOptions: [
      { value: 15, label: '15 分钟' },
      { value: 25, label: '25 分钟(推荐)' },
      { value: 45, label: '45 分钟' },
      { value: 30, label: '自定义: 30 分钟' }
    ],

    // 休息时长选项
    restOptions: [
      { value: 3, label: '3 分钟' },
      { value: 5, label: '5 分钟(推荐)' },
      { value: 10, label: '10 分钟' }
    ],

    // 长休息时长选项
    longRestOptions: [
      { value: 10, label: '10 分钟' },
      { value: 15, label: '15 分钟' },
      { value: 30, label: '30 分钟' }
    ],

    // 已选择的值
    selectedFocus: 25,
    selectedRest: 5,
    selectedLongRest: 15,

    // 今日统计（对齐原型 vs-stats）
    todayStats: { count: 0, minutes: 0, streakDays: 0 }
  },

  onLoad: function (options) {
    const { statusBarHeight } = wx.getSystemInfoSync()
    this.setData({ statusBarHeight: statusBarHeight || 44 })
    this.applyAppearance()
    // 加载已保存的设置
    this.loadSettings()
    // 加载今日统计
    this.loadTodayStats()
  },

  /**
   * 加载今日番茄钟统计（完成个数 / 总分钟 / 连续天数）
   */
  loadTodayStats: function () {
    const records = wx.getStorageSync('pomodoro_records') || {}
    const today = this.getTodayDate()

    // 今日完成数与分钟
    let count = 0
    let minutes = 0
    const todayList = records[today] || []
    todayList.forEach(r => {
      if (r.status === 'completed') {
        count++
        minutes += r.duration || 0
      }
    })

    // 连续天数：从今天往前，统计有完成记录的天数
    let streakDays = 0
    let d = new Date()
    for (let i = 0; i < 365; i++) {
      const key = this.formatDateKey(d)
      const list = records[key] || []
      if (list.some(r => r.status === 'completed')) {
        streakDays++
        d.setDate(d.getDate() - 1)
      } else {
        break
      }
    }

    this.setData({ todayStats: { count, minutes, streakDays } })
  },

  /**
   * 格式化日期 YYYY-MM-DD
   */
  formatDateKey: function (date) {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  },

  /**
   * 获取今日日期 YYYY-MM-DD
   */
  getTodayDate: function () {
    return this.formatDateKey(new Date())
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
   * 加载设置
   */
  loadSettings: function () {
    const settings = wx.getStorageSync('pomodoro_settings')
    if (settings) {
      this.setData({
        selectedFocus: settings.focusDuration || 25,
        selectedRest: settings.restDuration || 5,
        selectedLongRest: settings.longRestDuration || 15
      })
    }
  },

  /**
   * 选择专注时长
   */
  selectFocus: function (e) {
    const value = e.currentTarget.dataset.value
    this.setData({
      selectedFocus: value
    })
  },

  /**
   * 选择休息时长
   */
  selectRest: function (e) {
    const value = e.currentTarget.dataset.value
    this.setData({
      selectedRest: value
    })
  },

  /**
   * 选择长休息时长
   */
  selectLongRest: function (e) {
    const value = e.currentTarget.dataset.value
    this.setData({
      selectedLongRest: value
    })
  },

  /**
   * 保存设置
   */
  saveSettings: function () {
    const { selectedFocus, selectedRest, selectedLongRest } = this.data

    // 保存到本地存储
    wx.setStorageSync('pomodoro_settings', {
      focusDuration: selectedFocus,
      restDuration: selectedRest,
      longRestDuration: selectedLongRest,
      cyclesBeforeLongRest: 4,
      updatedAt: new Date().toISOString()
    })

    // 提示用户
    wx.showToast({
      title: '设置已保存',
      icon: 'success',
      duration: 1500
    })

    // 返回上一页
    setTimeout(() => {
      wx.navigateBack()
    }, 1500)
  },

  /**
   * 返回上一页
   */
  goBack: function () {
    wx.navigateBack()
  }
})