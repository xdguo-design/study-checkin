// packageA/pages/circle-room/circle-room.js
// 个人自习时段详情（v1.4：移除聊天/成员/邀请/点赞/举报）
// 数据仍存于 circles 集合，但页面只读本人创建的一条记录。
const db = require('../../../utils/db')
const theme = require('../../../utils/theme')

Page({
  data: {
    // 外观
    statusBarHeight: 44,
    accentVars: '',
    bgUrl: '',
    circleId: '',
    circle: null,
    loading: true,
    countdown: '',
    countdownTimer: null,
    openid: '',

    // 个人总结
    summary: {
      totalMinutes: 0,
      completionRate: 0
    },

    // 快捷打卡（沿用首页同款弹层结构）
    showCheckinSheet: false,
    checkinPlanId: '',
    checkinPlanName: '',
    checkinTasks: [],
    selectedMood: '',
    noteText: '',
    submitting: false,
    myPlans: [],
    moodOptions: [
      { key: '😊', label: '开心', color: '#D9A05B', bg: 'rgba(217,160,91,.22)' },
      { key: '😌', label: '平静', color: '#7FA87E', bg: 'rgba(127,168,126,.22)' },
      { key: '😐', label: '一般', color: '#9AA2AB', bg: 'rgba(154,162,171,.22)' },
      { key: '😫', label: '疲惫', color: '#C08A9B', bg: 'rgba(192,138,155,.22)' },
      { key: '😢', label: '低落', color: '#8E87A8', bg: 'rgba(142,135,168,.22)' }
    ]
  },

  onLoad: function (options) {
    const { statusBarHeight } = wx.getSystemInfoSync()
    this.setData({ statusBarHeight: statusBarHeight || 44 })
    this.applyAppearance()
    this.setData({ circleId: options.id || '' })
    this.getOpenidAndLoad()
  },

  applyAppearance: function () {
    const app = getApp()
    const a = (app.globalData && app.globalData.appearance) || theme.loadAppearance()
    this.setData({
      accentVars: theme.themeVars(a.theme),
      bgUrl: theme.getBg(a.bg)
    })
  },

  onUnload: function () {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer)
    }
  },

  async getOpenidAndLoad() {
    try {
      const openid = await db.getOpenid()
      this.setData({ openid })
      await this.loadSession()
    } catch (err) {
      console.error('[getOpenidAndLoad] error:', err)
      wx.showToast({ title: '加载失败', icon: 'none' })
    }
  },

  async loadSession() {
    try {
      const circle = await db.get('circles', this.data.circleId)
      // 🔑 兜底：必须是自己创建的
      if (circle && circle._openid && circle._openid !== this.data.openid) {
        wx.showToast({ title: '无权访问', icon: 'none' })
        setTimeout(() => wx.navigateBack(), 1500)
        return
      }
      const color = theme.getCategoryColor(circle.cover_color || 'purple')
      this.setData({
        circle: {
          ...circle,
          color,
          statusText: circle.status === 'recruiting' ? '即将开始' :
                      circle.status === 'ongoing' ? '进行中' : '已结束'
        },
        loading: false
      })
      if (circle.status === 'ongoing') this.startCountdown()
      if (circle.status === 'ended') await this.loadSummary()
    } catch (err) {
      console.error('[loadSession] error:', err)
      this.setData({ loading: false })
      wx.showToast({ title: '加载失败', icon: 'none' })
    }
  },

  /**
   * 已结束：从本人 check_ins 聚合个人总结（不读他人）
   */
  async loadSummary() {
    try {
      const circle = this.data.circle
      if (!circle) return
      const startAt = new Date(circle.start_at)
      const endAt = new Date(circle.end_at)
      // 按日期字符串比较时间窗，避免 new Date(dateStr) 取当天 00:00 与带时刻的 startAt/endAt 比较时
      // 把当天合法打卡误过滤（例：start_at=20:00，checkin.date=当天 → 00:00 < 20:00 被判出界）
      const startDate = this.formatDate(startAt)
      const endDate = this.formatDate(endAt)

      const checkins = await db.query('check_ins', {
        where: {
          _openid: this.data.openid,
          date: db.command.gte(startDate)
        },
        limit: 200
      })

      // 取日期窗口内的打卡（字符串比较，窗口内每天打卡都算）
      const inRange = checkins.filter(c => c.date >= startDate && c.date <= endDate)
      const doneCount = inRange.reduce((s, c) => s + (c.done_tasks || []).length, 0)
      // 估算：自习时段按 25 分钟/任务
      const minutes = doneCount * 25
      const totalMinutes = Math.round((endAt - startAt) / 60000)
      const completionRate = totalMinutes > 0
        ? Math.min(100, Math.round((minutes / totalMinutes) * 100))
        : 0

      this.setData({
        summary: { totalMinutes, completionRate }
      })
    } catch (err) {
      console.error('[loadSummary] error:', err)
    }
  },

  startCountdown() {
    this.tickCountdown()
    this.countdownTimer = setInterval(() => this.tickCountdown(), 1000)
  },

  tickCountdown() {
    const { circle } = this.data
    if (!circle) return
    const endAt = new Date(circle.end_at)
    const diff = endAt - new Date()
    if (diff <= 0) {
      this.setData({ countdown: '00:00:00' })
      if (this.countdownTimer) clearInterval(this.countdownTimer)
      return
    }
    const h = Math.floor(diff / 3600000)
    const m = Math.floor((diff % 3600000) / 60000)
    const s = Math.floor((diff % 60000) / 1000)
    this.setData({
      countdown: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    })
  },

  formatDate(date) {
    const y = date.getFullYear()
    const mo = String(date.getMonth() + 1).padStart(2, '0')
    const da = String(date.getDate()).padStart(2, '0')
    return `${y}-${mo}-${da}`
  },

  /* ---------- 快捷打卡（个人） ---------- */
  async openQuickCheckin() {
    try {
      wx.showLoading({ title: '加载计划...' })
      const plans = await db.query('plans', {
        where: { _openid: this.data.openid, status: 'active' },
        orderBy: { created_at: 'desc' },
        limit: 20
      })
      wx.hideLoading()
      if (!plans || plans.length === 0) {
        wx.showToast({ title: '还没有进行中的计划', icon: 'none' })
        return
      }
      this.setData({ myPlans: plans })
      this.openCheckinSheet(plans[0])
    } catch (err) {
      wx.hideLoading()
      console.error('[openQuickCheckin] error:', err)
      wx.showToast({ title: '加载失败', icon: 'none' })
    }
  },

  openCheckinSheet(plan) {
    const tasks = (plan.tasks || []).map(t => ({
      id: t.id || t.title,
      name: t.name || t.title || '',
      type: t.type || 'boolean',
      completed: false,
      currentValue: 0,
      targetValue: t.target || 1,
      unit: t.unit || ''
    }))
    this.setData({
      showCheckinSheet: true,
      checkinPlanId: plan._id,
      checkinPlanName: plan.name,
      checkinTasks: tasks,
      selectedMood: '',
      noteText: ''
    })
  },

  closeCheckinSheet() {
    this.setData({ showCheckinSheet: false, checkinTasks: [] })
  },

  stopPropagation() {},

  onCheckinTaskChange(e) {
    const taskId = e.currentTarget.dataset.taskId
    const tasks = this.data.checkinTasks
    const task = tasks.find(t => t.id === taskId)
    if (task) {
      task.completed = !task.completed
      this.setData({ checkinTasks: tasks })
    }
  },

  onCheckinStep(e) {
    const taskId = e.currentTarget.dataset.taskId
    const delta = Number(e.currentTarget.dataset.delta) || 0
    const tasks = this.data.checkinTasks
    const task = tasks.find(t => t.id === taskId)
    if (task && task.type === 'number') {
      const target = Number(task.targetValue) || 1
      const cur = Number(task.currentValue) || 0
      task.currentValue = Math.max(0, Math.min(cur + delta, target * 2))
      task.completed = task.currentValue >= target
      this.setData({ checkinTasks: tasks })
    }
  },

  onCheckinNumberInput(e) {
    const taskId = e.currentTarget.dataset.taskId
    const value = parseFloat(e.detail.value) || 0
    const tasks = this.data.checkinTasks
    const task = tasks.find(t => t.id === taskId)
    if (task && task.type === 'number') {
      task.currentValue = Math.max(0, Math.min(value, task.targetValue * 2))
      task.completed = task.currentValue >= task.targetValue
      this.setData({ checkinTasks: tasks })
    }
  },

  onCheckinNumberBlur(e) {
    const taskId = e.currentTarget.dataset.taskId
    const tasks = this.data.checkinTasks
    const task = tasks.find(t => t.id === taskId)
    if (task && task.type === 'number') {
      task.currentValue = Math.round(Number(task.currentValue) || 0)
      task.completed = task.currentValue >= task.targetValue
      this.setData({ checkinTasks: tasks })
    }
  },

  onMoodSelect(e) {
    this.setData({ selectedMood: e.currentTarget.dataset.mood })
  },

  onNoteInput(e) {
    const note = e.detail.value
    if (note.length <= 500) this.setData({ noteText: note })
  },

  async confirmCheckin() {
    if (this.data.submitting) return
    const { checkinPlanId, checkinTasks, selectedMood, noteText } = this.data
    const doneTasks = checkinTasks
      .filter(t => t.completed || (t.type === 'number' && t.currentValue >= t.targetValue))
      .map(t => t.id)
    if (doneTasks.length === 0) {
      wx.showToast({ title: '请至少完成一个任务', icon: 'none' })
      return
    }
    const values = {}
    checkinTasks.forEach(task => {
      if (task.type === 'number' && task.currentValue > 0) values[task.id] = task.currentValue
    })
    this.setData({ submitting: true })
    wx.showLoading({ title: '提交中...' })
    try {
      const res = await wx.cloud.callFunction({
        name: 'checkin',
        data: {
          plan_id: checkinPlanId,
          done_tasks: doneTasks,
          values,
          mood: selectedMood,
          note: noteText
        }
      })
      wx.hideLoading()
      if (res.result && res.result.success) {
        this.setData({ submitting: false, showCheckinSheet: false, checkinTasks: [] })
        wx.showToast({ title: '打卡成功！', icon: 'success' })
        // 进行中：刷新 summary 不需要；结束态刷新即可
        if (this.data.circle && this.data.circle.status === 'ended') {
          this.loadSummary()
        }
      } else {
        this.setData({ submitting: false })
        wx.showToast({ title: (res.result && res.result.errMsg) || '打卡失败', icon: 'none' })
      }
    } catch (err) {
      wx.hideLoading()
      this.setData({ submitting: false })
      console.error('[confirmCheckin] error:', err)
      wx.showToast({ title: '打卡失败', icon: 'none' })
    }
  },

  /** 提前结束自习：仅个人行为，写入 end_at 不会影响他人 */
  async endSessionNow() {
    wx.showModal({
      title: '结束自习',
      content: '确定要提前结束本次自习吗？结束后将生成个人总结。',
      confirmText: '结束',
      cancelText: '再想想',
      success: async (res) => {
        if (!res.confirm) return
        try {
          wx.showLoading({ title: '处理中...' })
          await db.update('circles', this.data.circleId, {
            end_at: new Date(),
            status: 'ended'
          })
          wx.hideLoading()
          this.setData({
            'circle.status': 'ended',
            'circle.statusText': '已结束',
            'circle.end_at': new Date()
          })
          if (this.countdownTimer) clearInterval(this.countdownTimer)
          await this.loadSummary()
        } catch (err) {
          wx.hideLoading()
          console.error('[endSessionNow] error:', err)
          wx.showToast({ title: '操作失败', icon: 'none' })
        }
      }
    })
  },

  goBack() { wx.navigateBack() }
})
