// packageA/pages/circle-create/circle-create.js
// 新建个人自习时段（v1.4：移除人数/位置/语音/分类标签/颜色 —— 这是私人时段，不是公共圈子）
const db = require('../../../utils/db')
const theme = require('../../../utils/theme')

Page({
  data: {
    statusBarHeight: 44,
    accentVars: '',
    bgUrl: '',
    name: '',
    startDate: '',
    startTime: '',
    endDate: '',
    endTime: '',
    intro: '',
    durationText: '',
    submitting: false
  },

  onLoad: function () {
    const { statusBarHeight } = wx.getSystemInfoSync()
    this.setData({ statusBarHeight: statusBarHeight || 44 })
    this.applyAppearance()
    this.initDateTime()
  },

  applyAppearance: function () {
    const app = getApp()
    const a = (app.globalData && app.globalData.appearance) || theme.loadAppearance()
    this.setData({
      accentVars: theme.themeVars(a.theme),
      bgUrl: theme.getBg(a.bg)
    })
  },

  initDateTime() {
    const now = new Date()
    const startTime = new Date(now.getTime() + 60 * 60 * 1000)
    startTime.setMinutes(0, 0, 0)
    const endTime = new Date(startTime.getTime() + 2 * 60 * 60 * 1000)
    this.setData({
      startDate: this.formatDate(startTime),
      startTime: this.formatTime(startTime),
      endDate: this.formatDate(endTime),
      endTime: this.formatTime(endTime)
    })
    this.updateDuration()
  },

  onNameInput(e) { this.setData({ name: e.detail.value }) },
  onIntroInput(e) { this.setData({ intro: e.detail.value }) },

  onStartDateChange(e) { this.setData({ startDate: e.detail.value }); this.updateDuration() },
  onStartTimeChange(e) { this.setData({ startTime: e.detail.value }); this.updateDuration() },
  onEndDateChange(e) { this.setData({ endDate: e.detail.value }); this.updateDuration() },
  onEndTimeChange(e) { this.setData({ endTime: e.detail.value }); this.updateDuration() },

  updateDuration() {
    const { startDate, startTime, endDate, endTime } = this.data
    if (!startDate || !startTime || !endDate || !endTime) return
    const start = new Date(`${startDate}T${startTime}`)
    const end = new Date(`${endDate}T${endTime}`)
    const durationMs = end - start
    if (durationMs <= 0) { this.setData({ durationText: '时间无效' }); return }
    const hours = Math.floor(durationMs / 3600000)
    const minutes = Math.floor((durationMs % 3600000) / 60000)
    const text = hours > 0
      ? (minutes > 0 ? `${hours}小时${minutes}分钟` : `${hours}小时`)
      : `${minutes}分钟`
    this.setData({ durationText: `共 ${text}` })
  },

  formatDate(date) {
    const y = date.getFullYear()
    const mo = String(date.getMonth() + 1).padStart(2, '0')
    const da = String(date.getDate()).padStart(2, '0')
    return `${y}-${mo}-${da}`
  },
  formatTime(date) {
    const h = String(date.getHours()).padStart(2, '0')
    const m = String(date.getMinutes()).padStart(2, '0')
    return `${h}:${m}`
  },

  validateForm() {
    const { name, startDate, startTime, endDate, endTime, intro } = this.data
    if (!name || name.trim().length === 0) { wx.showToast({ title: '请输入时段名称', icon: 'none' }); return false }
    if (name.length > 20) { wx.showToast({ title: '名称不能超过20字', icon: 'none' }); return false }
    if (!startDate || !startTime || !endDate || !endTime) {
      wx.showToast({ title: '请选择时间窗', icon: 'none' }); return false
    }
    const start = new Date(`${startDate}T${startTime}`)
    const now = new Date()
    const minStart = new Date(now.getTime() + 10 * 60 * 1000)
    if (start < minStart) { wx.showToast({ title: '开始时间至少10分钟后', icon: 'none' }); return false }
    const end = new Date(`${endDate}T${endTime}`)
    const durationMin = (end - start) / 60000
    if (durationMin < 15) { wx.showToast({ title: '时长至少15分钟', icon: 'none' }); return false }
    if (durationMin > 8 * 60) { wx.showToast({ title: '时长不能超过8小时', icon: 'none' }); return false }
    if (intro && intro.length > 100) { wx.showToast({ title: '备注不能超过100字', icon: 'none' }); return false }
    return true
  },

  async onSubmit() {
    // 创建功能正在开发：拦截写入，仅提示（与 tab-bar「创建圈子」入口文案一致）。
    wx.showToast({ title: '圈子功能开发中，敬请期待', icon: 'none' })
    return
    // 以下为功能恢复后的写入逻辑（暂保留，已修正 serverDate 取值与并发安全）：
    if (!this.validateForm()) return
    if (this.data.submitting) return
    this.setData({ submitting: true })
    try {
      const { name, startDate, startTime, endDate, endTime, intro } = this.data
      const sessionData = {
        name: name.trim(),
        // 仍写进 circles 集合（保持兼容），但只供本人访问
        category: 'study',
        topic: '个人自习',
        start_at: new Date(`${startDate}T${startTime}`),
        end_at: new Date(`${endDate}T${endTime}`),
        max_members: 1,
        cover_color: 'blue',
        intro: (intro || '').trim(),
        status: 'recruiting',
        member_count: 0,
        latitude: null,
        longitude: null,
        address: '',
        created_at: db.serverDate(),
        updated_at: db.serverDate()
      }
      await db.add('circles', sessionData)
      wx.showToast({ title: '创建成功', icon: 'success' })
      setTimeout(() => wx.navigateBack(), 1200)
    } catch (err) {
      console.error('[onSubmit] error:', err)
      wx.showToast({ title: '创建失败', icon: 'none' })
    } finally {
      this.setData({ submitting: false })
    }
  },

  goBack() { wx.navigateBack() }
})
