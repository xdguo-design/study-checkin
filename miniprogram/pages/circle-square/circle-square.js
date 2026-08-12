// pages/circle-square/circle-square.js
// 个人自习时段列表（不再展示他人/公共内容）
// 重构背景：移除"圈子广场"形态，避免被微信审核判为社交-笔记类目。
const db = require('../../utils/db')
const theme = require('../../utils/theme')

Page({
  data: {
    // 外观
    statusBarHeight: 44,
    accentVars: '',
    bgUrl: '',
    // 状态筛选（仅按时间状态，不展示他人）
    statuses: [
      { label: '全部', value: 'all' },
      { label: '即将开始', value: 'recruiting' },
      { label: '进行中', value: 'ongoing' },
      { label: '已结束', value: 'ended' }
    ],
    activeStatus: 'all',
    hasSessions: false,
    sessions: [],
    loading: true,
    openid: ''
  },

  onLoad: function () {
    const { statusBarHeight } = wx.getSystemInfoSync()
    this.setData({ statusBarHeight: statusBarHeight || 44 })
    this.applyAppearance()
    this.getOpenidAndLoad()
  },

  onShow: function () {
    this.applyAppearance()
    if (this.data.openid) {
      this.loadSessions()
    }
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 3 })
    }
  },

  applyAppearance: function () {
    const app = getApp()
    const a = (app.globalData && app.globalData.appearance) || theme.loadAppearance()
    this.setData({
      accentVars: theme.themeVars(a.theme),
      bgUrl: theme.getBg(a.bg)
    })
  },

  onPullDownRefresh: function () {
    this.loadSessions().then(() => {
      wx.stopPullDownRefresh()
    })
  },

  async getOpenidAndLoad() {
    try {
      const openid = await db.getOpenid()
      this.setData({ openid })
      await this.loadSessions()
    } catch (err) {
      console.error('[getOpenidAndLoad] error:', err)
      wx.showToast({ title: '加载失败', icon: 'none' })
    }
  },

  changeStatus: function (e) {
    this.setData({ activeStatus: e.currentTarget.dataset.value })
    this.loadSessions()
  },

  onSessionTap(e) {
    const { id } = e.currentTarget.dataset
    wx.navigateTo({ url: `/packageA/pages/circle-room/circle-room?id=${id}` })
  },

  async loadSessions() {
    this.setData({ loading: true })
    try {
      const { activeStatus, openid } = this.data
      // 🔑 强制 owner 过滤：只查自己的，不再列他人内容
      const where = { _openid: openid }
      if (activeStatus !== 'all') {
        where.status = activeStatus
      }

      const sessions = await db.query('circles', {
        where,
        orderBy: { created_at: 'desc' },
        limit: 50
      })

      const formatted = sessions.map(s => this.formatSession(s))
      this.setData({
        hasSessions: formatted.length > 0,
        sessions: formatted,
        loading: false
      })
    } catch (err) {
      console.error('[loadSessions] error:', err)
      wx.showToast({ title: '加载失败', icon: 'none' })
      this.setData({
        loading: false,
        hasSessions: false,
        sessions: []
      })
    }
  },

  formatSession(s) {
    const startAt = new Date(s.start_at)
    const endAt = new Date(s.end_at)
    const now = new Date()

    const durationMs = endAt - startAt
    const dh = Math.floor(durationMs / 3600000)
    const dm = Math.floor((durationMs % 3600000) / 60000)
    const durationText = dh > 0
      ? (dm > 0 ? `${dh}小时${dm}分钟` : `${dh}小时`)
      : `${dm}分钟`

    let timeWindowText = ''
    if (s.status === 'ongoing') {
      const remaining = endAt - now
      if (remaining > 0) {
        const rh = Math.floor(remaining / 3600000)
        const rm = Math.floor((remaining % 3600000) / 60000)
        timeWindowText = `进行中 · 还剩 ${rh}小时${rm}分钟`.replace('小时0分钟', '小时')
      } else {
        timeWindowText = '即将结束'
      }
    } else if (s.status === 'recruiting') {
      const date = this.formatDate(startAt)
      timeWindowText = `${date} ${this.formatTime(startAt)} - ${this.formatTime(endAt)} · ${durationText}`
    } else {
      timeWindowText = `已结束 · ${durationText}`
    }

    return {
      ...s,
      timeWindowText,
      durationText,
      statusText: s.status === 'recruiting' ? '即将开始' :
                  s.status === 'ongoing' ? '进行中' : '已结束'
    }
  },

  formatTime(date) {
    const h = String(date.getHours()).padStart(2, '0')
    const m = String(date.getMinutes()).padStart(2, '0')
    return `${h}:${m}`
  },

  formatDate(date) {
    const mo = String(date.getMonth() + 1).padStart(2, '0')
    const da = String(date.getDate()).padStart(2, '0')
    return `${mo}-${da}`
  }
})
