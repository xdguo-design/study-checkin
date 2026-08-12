// packageA/pages/pomodoro-rest/pomodoro-rest.js
Page({
  data: {
    // 外观
    statusBarHeight: 44,
    accentVars: '',
    bgUrl: '',
    // 计时器状态
    displayTime: '05:00',
    remainingTime: 300, // 5分钟 * 60

    // 完成的番茄钟数量
    completedCycles: 1,

    // 休息时长(分钟)
    restDuration: 5,

    // 进度角度
    progressAngle: 0,

    // 计时器ID
    timerId: null
  },

  onLoad: function (options) {
    const { statusBarHeight } = wx.getSystemInfoSync()
    this.setData({ statusBarHeight: statusBarHeight || 44 })
    this.applyAppearance()
    // 从参数获取已完成数量
    const cycle = options.cycle || 1

    // 加载设置
    this.loadSettings()

    this.setData({
      completedCycles: parseInt(cycle)
    })

    // 开始休息计时
    this.startRestTimer()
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

  onUnload: function () {
    // 页面卸载时清理计时器
    if (this.data.timerId) {
      clearInterval(this.data.timerId)
    }
  },

  /**
   * 加载设置
   */
  loadSettings: function () {
    const settings = wx.getStorageSync('pomodoro_settings')
    if (settings) {
      const restDuration = settings.restDuration || 5
      this.setData({
        restDuration: restDuration,
        remainingTime: restDuration * 60,
        displayTime: this.formatTime(restDuration * 60)
      })
    }
  },

  /**
   * 开始休息计时
   */
  startRestTimer: function () {
    const timerId = setInterval(() => {
      let { remainingTime } = this.data

      if (remainingTime > 0) {
        remainingTime--
        this.setData({
          remainingTime: remainingTime,
          displayTime: this.formatTime(remainingTime)
        })
        this.calculateProgress()
      } else {
        // 休息结束
        this.onRestComplete()
      }
    }, 1000)

    this.setData({
      timerId: timerId
    })
  },

  /**
   * 格式化时间
   */
  formatTime: function (seconds) {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  },

  /**
   * 计算进度角度
   */
  calculateProgress: function () {
    const { remainingTime, restDuration } = this.data
    const totalTime = restDuration * 60
    const elapsed = totalTime - remainingTime
    const progress = elapsed / totalTime
    const progressAngle = progress * 360

    this.setData({
      progressAngle: progressAngle
    })
  },

  /**
   * 休息完成
   */
  onRestComplete: function () {
    // 清理计时器
    if (this.data.timerId) {
      clearInterval(this.data.timerId)
      this.setData({
        timerId: null
      })
    }

    // 提示用户
    wx.showToast({
      title: '休息结束!',
      icon: 'success',
      duration: 2000
    })

    // 返回番茄钟页面开始下一个
    setTimeout(() => {
      wx.navigateBack()
    }, 2000)
  },

  /**
   * 跳过休息
   */
  skipRest: function () {
    // 清理计时器
    if (this.data.timerId) {
      clearInterval(this.data.timerId)
    }

    // 返回番茄钟页面
    wx.navigateBack()
  },

  /**
   * 结束本次
   */
  endSession: function () {
    // 清理计时器
    if (this.data.timerId) {
      clearInterval(this.data.timerId)
    }

    // 返回首页
    wx.switchTab({
      url: '/pages/index/index'
    })
  },

  /**
   * 返回上一页
   */
  goBack: function () {
    // 清理计时器
    if (this.data.timerId) {
      clearInterval(this.data.timerId)
    }

    wx.navigateBack()
  }
})