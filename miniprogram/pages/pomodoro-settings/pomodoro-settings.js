// pages/pomodoro-settings/pomodoro-settings.js
Page({
  data: {
    // 专注时长选项
    focusOptions: [
      { value: 15, label: '15 分钟' },
      { value: 25, label: '25 分钟(推荐)' },
      { value: 45, label: '45 分钟' },
      { value: 30, label: '自定义: 30 分钟' }
    ],

    // 休息时长选项
    restOptions: [
      { value: 5, label: '5 分钟(推荐)' },
      { value: 10, label: '10 分钟' }
    ],

    // 长休息时长选项
    longRestOptions: [
      { value: 15, label: '15 分钟' },
      { value: 30, label: '30 分钟' }
    ],

    // 已选择的值
    selectedFocus: 25,
    selectedRest: 5,
    selectedLongRest: 15
  },

  onLoad: function (options) {
    // 加载已保存的设置
    this.loadSettings()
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