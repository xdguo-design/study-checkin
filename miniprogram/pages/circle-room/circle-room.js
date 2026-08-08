// pages/circle-room/circle-room.js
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
    circleId: '',
    circle: null,
    hasJoined: false,
    members: [],
    messages: [],
    messageText: '',
    countdown: '',
    loading: true,
    openid: '',
    messageWatcher: null,
    userInfo: null,
    voiceRecording: false,
    voiceProcessing: false,

    // 圈子内快捷打卡弹层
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
    ],

    // 圈子总结统计
    summaryStats: { durationText: '学习时光', attendance: '0/0', completionRate: 0 },

    // 归档聊天弹层
    showArchive: false,
    archiveMessages: [],

    // 看板点赞
    encouraging: false
  },

  onLoad: function (options) {
    const { statusBarHeight } = wx.getSystemInfoSync()
    this.setData({ statusBarHeight: statusBarHeight || 44 })
    this.applyAppearance()
    const { id, joined } = options
    this.setData({
      circleId: id,
      hasJoined: joined === 'true'
    })
    this.getOpenidAndLoad()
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

  onUnload: function () {
    // 停止消息监听
    if (this.data.messageWatcher) {
      this.data.messageWatcher.close()
    }

    // 停止倒计时
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer)
    }
  },

  /**
   * 获取openid并加载数据
   */
  async getOpenidAndLoad() {
    try {
      const openid = await db.getOpenid()
      const userInfo = wx.getStorageSync('userInfo') || {}
      this.setData({ openid, userInfo })
      await this.loadCircle()
      await this.loadMembers()
      if (this.data.hasJoined) {
        this.watchMessages()
        this.startCountdown()
      }
    } catch (err) {
      console.error('[getOpenidAndLoad] error:', err)
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
    }
  },

  /**
   * 加载圈子信息
   */
  async loadCircle() {
    try {
      const circle = await db.get('circles', this.data.circleId)
      const color = theme.getCategoryColor(circle.cover_color || 'purple')

      this.setData({
        circle: {
          ...circle,
          color,
          statusText: circle.status === 'recruiting' ? '招募中' :
                      circle.status === 'ongoing' ? '进行中' : '已结束'
        },
        loading: false
      })
    } catch (err) {
      console.error('[loadCircle] error:', err)
      throw err
    }
  },

  /**
   * 加载成员信息
   */
  async loadMembers() {
    try {
      // 查询成员关系
      const members = await db.query('circle_members', {
        where: {
          circle_id: this.data.circleId,
          left_at: db.command.eq(null)
        },
        limit: 10
      })

      // 查询成员的今日打卡情况
      const today = this.getTodayDate()
      const memberInfos = await Promise.all(
        members.map(async (member) => {
          // 查询今日打卡
          const checkins = await db.query('check_ins', {
            where: {
              _openid: member._openid,
              date: today
            },
            limit: 10
          })

          // 计算完成度
          let totalTasks = 0
          let doneTasks = 0

          checkins.forEach(checkin => {
            totalTasks += checkin.done_tasks.length
            doneTasks += checkin.done_tasks.length
          })

          const completionRate = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0

          return {
            ...member,
            completionRate,
            checkins: checkins.length,
            isOwner: member.role === 'owner',
            // 展示用字段（对齐原型 room-board）
            emoji: '👤',
            displayName: member.role === 'owner' ? '创建者' : '成员',
            isMe: member._openid === this.data.openid,
            doneTasks: doneTasks,
            totalTasks: totalTasks,
            likeCount: member.likes || 0
          }
        })
      )

      // 排序：我排第一，其余按完成度降序
      memberInfos.sort((a, b) => {
        if (a.isMe) return -1
        if (b.isMe) return 1
        return b.completionRate - a.completionRate
      })

      // 已结束状态：标记 MVP（完成度最高）
      if (this.data.circle && this.data.circle.status === 'ended' && memberInfos.length > 0) {
        memberInfos[0].isMvp = true
      }

      // 圈子总结统计（对齐原型 page-summary 统计三连）
      const circle = this.data.circle
      const totalDone = memberInfos.reduce((s, m) => s + (m.doneTasks || 0), 0)
      const totalTasks = memberInfos.reduce((s, m) => s + (m.totalTasks || 0), 0)
      const avgRate = memberInfos.length > 0
        ? Math.round(memberInfos.reduce((s, m) => s + (m.completionRate || 0), 0) / memberInfos.length)
        : 0
      const minutes = totalDone * 25 // 每个任务按 25 分钟估算
      const durationText = minutes >= 60 ? `${Math.floor(minutes / 60)} 小时 ${minutes % 60} 分` : `${minutes} 分钟`

      this.setData({
        members: memberInfos,
        summaryStats: {
          durationText,
          attendance: circle ? `${memberInfos.length}/${circle.max_members || 0}` : '0/0',
          completionRate: avgRate
        }
      })
    } catch (err) {
      console.error('[loadMembers] error:', err)
    }
  },

  /**
   * 监听消息（实时）
   */
  watchMessages() {
    const db = wx.cloud.database()
    const _ = db.command

    const watcher = db.collection('circle_messages')
      .where({
        circle_id: this.data.circleId
      })
      .orderBy('created_at', 'desc')
      .limit(100)
      .watch({
        onChange: (snapshot) => {
          const messages = snapshot.docs.map(msg => this.formatMessage(msg))
          this.setData({
            messages: messages.reverse()
          })
        },
        onError: (err) => {
          console.error('[watchMessages] error:', err)
        }
      })

    this.setData({ messageWatcher: watcher })
  },

  /**
   * 格式化消息
   */
  formatMessage(msg) {
    const time = new Date(msg.created_at)
    const hours = String(time.getHours()).padStart(2, '0')
    const minutes = String(time.getMinutes()).padStart(2, '0')
    const timeStr = `${hours}:${minutes}`

    return {
      ...msg,
      timeStr,
      isMine: msg._openid === this.data.openid,
      // 打卡类消息：居中系统气泡（对齐原型 sys 消息）
      isSys: msg.type === 'checkin',
      displayContent: msg.type === 'checkin'
        ? `✅ ${msg.content || '完成了一次快捷打卡'}`
        : msg.content
    }
  },

  /**
   * 长按消息：弹举报菜单
   */
  onMessageLongPress(e) {
    const { id, mine } = e.currentTarget.dataset

    // 自己的消息不能举报
    if (mine) {
      wx.showToast({
        title: '不能举报自己的消息',
        icon: 'none'
      })
      return
    }

    wx.showActionSheet({
      itemList: ['举报这条消息'],
      success: (res) => {
        if (res.tapIndex === 0) {
          this.reportMessage(id)
        }
      }
    })
  },

  /**
   * 举报消息
   */
  async reportMessage(messageId) {
    try {
      wx.showLoading({ title: '提交中...' })
      const res = await wx.cloud.callFunction({
        name: 'circle-report-message',
        data: {
          message_id: messageId,
          circle_id: this.data.circleId,
          reason: '用户举报'
        }
      })
      wx.hideLoading()

      if (!res.result || !res.result.success) {
        wx.showToast({
          title: (res.result && res.result.errMsg) || '举报失败',
          icon: 'none'
        })
        return
      }

      wx.showToast({
        title: res.result.banned ? '举报成功，已处理' : '举报成功，我们会尽快处理',
        icon: 'none'
      })
    } catch (err) {
      wx.hideLoading()
      console.error('[reportMessage] error:', err)
      wx.showToast({
        title: '举报失败',
        icon: 'none'
      })
    }
  },

  /**
   * 开始倒计时
   */
  startCountdown() {
    this.updateCountdown()
    this.countdownTimer = setInterval(() => {
      this.updateCountdown()
    }, 1000)
  },

  /**
   * 更新倒计时
   */
  updateCountdown() {
    const { circle } = this.data
    if (!circle) return

    const now = new Date()
    const endAt = new Date(circle.end_at)
    const diff = endAt - now

    if (diff <= 0) {
      this.setData({ countdown: '已结束' })
      clearInterval(this.countdownTimer)
      return
    }

    const hours = Math.floor(diff / (1000 * 60 * 60))
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
    const seconds = Math.floor((diff % (1000 * 60)) / 1000)

    const countdown = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
    this.setData({ countdown })
  },

  /**
   * 获取今天的日期 YYYY-MM-DD
   */
  getTodayDate() {
    const now = new Date()
    const year = now.getFullYear()
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const day = String(now.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  },

  /**
   * 输入消息
   */
  onMessageInput(e) {
    this.setData({ messageText: e.detail.value })
  },

  /**
   * 发送消息
   */
  async sendMessage() {
    const { messageText, circle } = this.data

    if (!messageText || messageText.trim().length === 0) {
      wx.showToast({
        title: '请输入消息',
        icon: 'none'
      })
      return
    }

    if (circle.status !== 'ongoing') {
      wx.showToast({
        title: '圈子已结束',
        icon: 'none'
      })
      return
    }

    try {
      // 调用云函数发送消息
      const res = await wx.cloud.callFunction({
        name: 'circle-send-message',
        data: {
          circle_id: this.data.circleId,
          type: 'text',
          content: messageText.trim()
        }
      })

      // 云函数返回 success:false（如内容违规被拦截）时，提示并保留输入内容
      if (!res.result || !res.result.success) {
        wx.showToast({
          title: (res.result && res.result.errMsg) || '发送失败',
          icon: 'none'
        })
        return
      }

      this.setData({ messageText: '' })
    } catch (err) {
      console.error('[sendMessage] error:', err)
      wx.showToast({
        title: '发送失败',
        icon: 'none'
      })
    }
  },

  /**
   * 加入圈子
   */
  async joinCircle() {
    try {
      const result = await wx.cloud.callFunction({
        name: 'circle-join',
        data: {
          circle_id: this.data.circleId
        }
      })

      if (result.result.success) {
        wx.showToast({
          title: '加入成功',
          icon: 'success'
        })

        this.setData({ hasJoined: true })
        await this.loadCircle()
        await this.loadMembers()
        this.watchMessages()
        this.startCountdown()
      } else {
        wx.showToast({
          title: result.result.errMsg || '加入失败',
          icon: 'none'
        })
      }
    } catch (err) {
      console.error('[joinCircle] error:', err)
      wx.showToast({
        title: '加入失败',
        icon: 'none'
      })
    }
  },

  /**
   * 离开圈子
   */
  async leaveCircle() {
    wx.showModal({
      title: '确认离开',
      content: '离开后将无法再进入此圈子',
      success: async (res) => {
        if (res.confirm) {
          try {
            // 更新成员关系
            const members = await db.query('circle_members', {
              where: {
                circle_id: this.data.circleId,
                _openid: this.data.openid,
                left_at: db.command.eq(null)
              },
              limit: 1
            })

            if (members.length > 0) {
              await db.update('circle_members', members[0]._id, {
                left_at: db.db.serverDate()
              })

              // 更新圈子人数
              await db.db.collection('circles').doc(this.data.circleId).update({
                data: {
                  member_count: db.command.inc(-1)
                }
              })

              wx.showToast({
                title: '已离开',
                icon: 'success'
              })

              setTimeout(() => {
                wx.navigateBack()
              }, 1500)
            }
          } catch (err) {
            console.error('[leaveCircle] error:', err)
            wx.showToast({
              title: '操作失败',
              icon: 'none'
            })
          }
        }
      }
    })
  },

  /**
   * 快捷打卡：拉取我的进行中计划 → 打开打卡弹层（圈子内完成）
   */
  async quickCheckin() {
    try {
      wx.showLoading({ title: '加载计划...' })
      const plans = await db.query('plans', {
        where: { status: 'active' },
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
      console.error('[quickCheckin] error:', err)
      wx.showToast({ title: '加载失败', icon: 'none' })
    }
  },

  /**
   * 打开打卡弹层
   */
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

  /**
   * 关闭打卡弹层
   */
  closeCheckinSheet() {
    this.setData({ showCheckinSheet: false, checkinTasks: [] })
  },

  /**
   * 阻止事件冒泡
   */
  stopPropagation() {},

  /**
   * 勾选任务
   */
  onCheckinTaskChange(e) {
    const taskId = e.currentTarget.dataset.taskId
    const tasks = this.data.checkinTasks
    const task = tasks.find(t => t.id === taskId)
    if (task) {
      task.completed = !task.completed
      this.setData({ checkinTasks: tasks })
    }
  },

  /**
   * 数值任务步进
   */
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

  /**
   * 数值输入
   */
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

  /**
   * 数值输入失焦
   */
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

  /**
   * 选择心情
   */
  onMoodSelect(e) {
    this.setData({ selectedMood: e.currentTarget.dataset.mood })
  },

  /**
   * 输入笔记
   */
  onNoteInput(e) {
    const note = e.detail.value
    if (note.length <= 500) this.setData({ noteText: note })
  },

  /**
   * 确认打卡：调 checkin 云函数 + 向圈子聊天推系统消息
   */
  async confirmCheckin() {
    if (this.data.submitting) return
    const { checkinPlanId, checkinTasks, selectedMood, noteText, circle, circleId } = this.data

    const doneTasks = checkinTasks.filter(t => t.completed || (t.type === 'number' && t.currentValue >= t.targetValue)).map(t => t.id)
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
          values: values,
          mood: selectedMood,
          note: noteText
        }
      })

      wx.hideLoading()

      if (!res.result || !res.result.success) {
        this.setData({ submitting: false })
        wx.showToast({ title: (res.result && res.result.errMsg) || '打卡失败', icon: 'none' })
        return
      }

      // 向圈子聊天推一条 checkin 类型系统消息
      if (circle && circle.status === 'ongoing') {
        try {
          await wx.cloud.callFunction({
            name: 'circle-send-message',
            data: {
              circle_id: circleId,
              type: 'checkin',
              content: `${checkinPlanName} 快捷打卡`
            }
          })
        } catch (err) {
          console.error('[pushCheckinMsg] error:', err)
        }
      }

      this.setData({ submitting: false, showCheckinSheet: false, checkinTasks: [] })
      wx.showToast({ title: '打卡成功！', icon: 'success' })

      // 奖励提示
      if (res.result.data && res.result.data.reward) {
        const r = res.result.data.reward
        wx.showToast({ title: `获得 ${r.amount} ${r.name}`, icon: 'none' })
      }

      // 刷新看板
      this.loadMembers()
    } catch (err) {
      wx.hideLoading()
      this.setData({ submitting: false })
      console.error('[confirmCheckin] error:', err)
      wx.showToast({ title: '打卡失败', icon: 'none' })
    }
  },

  /**
   * 返回上一页
   */
  goBack() {
    wx.navigateBack()
  },

  /**
   * 为成员点赞（每日可点，计数累加）
   */
  async encourage(e) {
    const memberId = e.currentTarget.dataset.id
    const name = e.currentTarget.dataset.name || '成员'
    if (!memberId) return

    if (this.data.encouraging) return
    this.setData({ encouraging: true })

    try {
      await db.update('circle_members', memberId, {
        likes: db.command.inc(1)
      })
      wx.showToast({ title: `已鼓励 ${name} ❤️`, icon: 'none' })
      this.loadMembers()
    } catch (err) {
      console.error('[encourage] error:', err)
      wx.showToast({ title: '操作失败', icon: 'none' })
    } finally {
      this.setData({ encouraging: false })
    }
  },

  /**
   * 打开归档聊天（已结束圈子）
   */
  openArchive() {
    this.setData({ showArchive: true, archiveMessages: this.data.messages })
  },

  /**
   * 关闭归档聊天
   */
  closeArchive() {
    this.setData({ showArchive: false })
  },

  /**
   * 导出归档（原型为开发中提示）
   */
  exportArchive() {
    wx.showToast({ title: '导出功能开发中（P1）', icon: 'none' })
  },

  /**
   * 返回上一页（返回按钮）
   */
  onBackTap() {
    wx.navigateBack()
  },

  /**
   * 分享圈子
   */
  onShareAppMessage() {
    const { circle } = this.data
    return {
      title: `邀请你加入「${circle.name}」`,
      path: `/pages/circle-room/circle-room?id=${this.data.circleId}&joined=false`
    }
  }
})