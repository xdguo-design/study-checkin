// pages/circle-create/circle-create.js
const db = require('../../utils/db')
const theme = require('../../utils/theme')
const { voiceBehavior } = require('../../utils/voice')

Page({
  behaviors: [voiceBehavior],
  data: {
    // 外观
    statusBarHeight: 44,
    accentVars: '',
    bgUrl: '',
    name: '',
    categories: [
      { label: '📖 学习', value: 'study' },
      { label: '🏃 运动', value: 'sport' },
      { label: '🥾 户外', value: 'outdoor' },
      { label: '📚 阅读', value: 'read' },
      { label: '💻 技能', value: 'skill' },
      { label: '✨ 习惯', value: 'habit' }
    ],
    activeCategory: 'study',
    topic: '',
    startDate: '',
    startTime: '',
    endDate: '',
    endTime: '',
    memberOptions: [2, 3, 4, 5, 6],
    maxMembers: 4,
    colors: [
      { key: 'orange', emoji: '🟠' },
      { key: 'yellow', emoji: '🟡' },
      { key: 'blue', emoji: '🔵' },
      { key: 'green', emoji: '🟢' },
      { key: 'purple', emoji: '🟣' },
      { key: 'red', emoji: '🔴' }
    ],
    activeColor: 'purple',
    intro: '',
    durationText: '',
    submitting: false,
    voiceRecording: false,
    voiceProcessing: false,
    // 位置
    location: null,       // { latitude, longitude }
    address: '',          // 地址描述
    needLocation: true    // 是否需要附近定位（默认开）
  },

  onLoad: function () {
    const { statusBarHeight } = wx.getSystemInfoSync()
    this.setData({ statusBarHeight: statusBarHeight || 44 })
    this.applyAppearance()
    this.initDateTime()
  },

  // 应用外观（主题色 + 背景）
  applyAppearance: function () {
    const app = getApp()
    const a = (app.globalData && app.globalData.appearance) || theme.loadAppearance()
    this.setData({
      accentVars: theme.themeVars(a.theme),
      bgUrl: theme.getBg(a.bg)
    })
  },

  /**
   * 选择位置（调用微信 chooseLocation）
   */
  chooseLocation() {
    wx.chooseLocation({
      success: (res) => {
        this.setData({
          location: { latitude: res.latitude, longitude: res.longitude },
          address: res.address || res.name || ''
        })
      },
      fail: (err) => {
        console.warn('[chooseLocation] failed:', err)
        if (err.errMsg && err.errMsg.indexOf('cancel') === -1) {
          wx.showToast({ title: '获取位置失败，请检查授权', icon: 'none' })
        }
      }
    })
  },

  /**
   * 切换是否需要位置
   */
  toggleNeedLocation() {
    this.setData({ needLocation: !this.data.needLocation })
  },

  /**
   * 清除位置
   */
  clearLocation() {
    this.setData({ location: null, address: '' })
  },

  /**
   * 初始化日期时间
   */
  initDateTime() {
    const now = new Date()
    // 默认开始时间：当前时间+1小时
    const startTime = new Date(now.getTime() + 60 * 60 * 1000)
    startTime.setMinutes(0, 0, 0) // 整点

    // 默认结束时间：开始时间+2小时
    const endTime = new Date(startTime.getTime() + 2 * 60 * 60 * 1000)

    this.setData({
      startDate: this.formatDate(startTime),
      startTime: this.formatTime(startTime),
      endDate: this.formatDate(endTime),
      endTime: this.formatTime(endTime)
    })

    this.updateDuration()
  },

  /**
   * 输入名称
   */
  onNameInput(e) {
    this.setData({ name: e.detail.value })
  },

  /**
   * 选择分类
   */
  onCategoryChange(e) {
    this.setData({ activeCategory: e.currentTarget.dataset.value })
  },

  /**
   * 输入主题
   */
  onTopicInput(e) {
    this.setData({ topic: e.detail.value })
  },

  /**
   * 选择开始日期
   */
  onStartDateChange(e) {
    this.setData({ startDate: e.detail.value })
    this.updateDuration()
  },

  /**
   * 选择开始时间
   */
  onStartTimeChange(e) {
    this.setData({ startTime: e.detail.value })
    this.updateDuration()
  },

  /**
   * 选择结束日期
   */
  onEndDateChange(e) {
    this.setData({ endDate: e.detail.value })
    this.updateDuration()
  },

  /**
   * 选择结束时间
   */
  onEndTimeChange(e) {
    this.setData({ endTime: e.detail.value })
    this.updateDuration()
  },

  /**
   * 选择人数
   */
  onMemberChange(e) {
    this.setData({ maxMembers: parseInt(e.currentTarget.dataset.value) })
  },

  /**
   * 选择颜色
   */
  onColorChange(e) {
    this.setData({ activeColor: e.currentTarget.dataset.key })
  },

  /**
   * 输入简介
   */
  onIntroInput(e) {
    this.setData({ intro: e.detail.value })
  },

  // 重写填充逻辑：三个字段名直接匹配 data 字段
  fillVoiceText(field, text) {
    if (!field || !text) return
    const current = this.data[field] || ''
    const merged = current ? current + '，' + text : text
    this.setData({ [field]: merged.slice(0, 100) })
  },

  /**
   * 更新时长显示
   */
  updateDuration() {
    const { startDate, startTime, endDate, endTime } = this.data

    if (!startDate || !startTime || !endDate || !endTime) {
      return
    }

    const start = new Date(`${startDate}T${startTime}`)
    const end = new Date(`${endDate}T${endTime}`)
    const durationMs = end - start

    if (durationMs <= 0) {
      this.setData({ durationText: '时间无效' })
      return
    }

    const hours = Math.floor(durationMs / (1000 * 60 * 60))
    const minutes = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60))

    let text = ''
    if (hours > 0) {
      text = `${hours}小时`
      if (minutes > 0) {
        text += `${minutes}分钟`
      }
    } else {
      text = `${minutes}分钟`
    }

    this.setData({ durationText: `共 ${text}` })
  },

  /**
   * 格式化日期 YYYY-MM-DD
   */
  formatDate(date) {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  },

  /**
   * 格式化时间 HH:mm
   */
  formatTime(date) {
    const hours = String(date.getHours()).padStart(2, '0')
    const minutes = String(date.getMinutes()).padStart(2, '0')
    return `${hours}:${minutes}`
  },

  /**
   * 验证表单
   */
  validateForm() {
    const { name, topic, startDate, startTime, endDate, endTime, intro } = this.data

    if (!name || name.trim().length === 0) {
      wx.showToast({ title: '请输入圈子名称', icon: 'none' })
      return false
    }

    if (name.length > 20) {
      wx.showToast({ title: '名称不能超过20字', icon: 'none' })
      return false
    }

    if (!topic || topic.trim().length === 0) {
      wx.showToast({ title: '请输入主题标签', icon: 'none' })
      return false
    }

    if (!startDate || !startTime || !endDate || !endTime) {
      wx.showToast({ title: '请选择时间窗', icon: 'none' })
      return false
    }

    const start = new Date(`${startDate}T${startTime}`)
    const end = new Date(`${endDate}T${endTime}`)
    const now = new Date()

    // 检查开始时间是否足够（至少10分钟）
    const minStartTime = new Date(now.getTime() + 10 * 60 * 1000)
    if (start < minStartTime) {
      wx.showToast({ title: '开始时间至少10分钟后', icon: 'none' })
      return false
    }

    // 检查时长范围
    const durationMs = end - start
    const durationMinutes = durationMs / (1000 * 60)

    if (durationMinutes < 15) {
      wx.showToast({ title: '时长至少15分钟', icon: 'none' })
      return false
    }

    if (durationMinutes > 8 * 60) {
      wx.showToast({ title: '时长不能超过8小时', icon: 'none' })
      return false
    }

    if (intro && intro.length > 100) {
      wx.showToast({ title: '简介不能超过100字', icon: 'none' })
      return false
    }

    return true
  },

  /**
   * 提交创建
   */
  async onSubmit() {
    if (!this.validateForm()) {
      return
    }

    if (this.data.submitting) {
      return
    }

    this.setData({ submitting: true })

    try {
      const {
        name,
        activeCategory,
        topic,
        startDate,
        startTime,
        endDate,
        endTime,
        maxMembers,
        activeColor,
        intro,
        location,
        address,
        needLocation
      } = this.data

      // 构建圈子数据
      const circleData = {
        name: name.trim(),
        category: activeCategory,
        topic: topic.trim(),
        start_at: new Date(`${startDate}T${startTime}`),
        end_at: new Date(`${endDate}T${endTime}`),
        max_members: maxMembers,
        cover_color: activeColor,
        intro: intro.trim(),
        status: 'recruiting',
        member_count: 0,
        // 位置信息：仅在用户开启并选择后写入
        latitude: needLocation && location ? location.latitude : null,
        longitude: needLocation && location ? location.longitude : null,
        address: needLocation && location ? address : '',
        created_at: db.db.serverDate(),
        updated_at: db.db.serverDate()
      }

      // 写入数据库
      const circleId = await db.add('circles', circleData)

      wx.showToast({
        title: '创建成功',
        icon: 'success'
      })

      // 返回上一页
      setTimeout(() => {
        wx.navigateBack()
      }, 1500)
    } catch (err) {
      console.error('[onSubmit] error:', err)
      wx.showToast({
        title: '创建失败',
        icon: 'none'
      })
    } finally {
      this.setData({ submitting: false })
    }
  },

  // 返回上一页
  goBack() {
    wx.navigateBack()
  }
})