// pages/index/index.js
const db = require('../../utils/db')
const dateUtil = require('../../utils/date')
const { getTheme } = require('../../utils/theme')

Page({
  data: {
    // 页面基础数据
    dateText: '',
    greeting: '',
    loading: true,
    
    // 进度数据
    doneCount: 0,
    totalCount: 0,
    progressPercent: 0,
    remainText: '今天还有 0 个任务',
    
    // 连续打卡天数
    streak: 0,
    
    // 计划和任务数据
    hasPlans: false,
    plans: [], // 按计划分组的任务列表
    planCount: 0,
    
    // 打卡弹层
    showCheckinSheet: false,
    checkinPlanId: '',
    checkinPlanName: '',
    checkinTasks: [], // 当前打卡的任务列表
    selectedMood: '', // 心情
    moodOptions: [
      { key: '😊', label: '开心', color: '#FF9800', bg: '#FFF3E0' },
      { key: '😌', label: '平静', color: '#4CAF50', bg: '#E8F5E9' },
      { key: '😐', label: '一般', color: '#9E9E9E', bg: '#F0F0F0' },
      { key: '😫', label: '疲惫', color: '#FF4081', bg: '#FCE4EC' },
      { key: '😢', label: '低落', color: '#6C63FF', bg: '#EFEDFF' }
    ],
    noteText: '', // 复盘笔记
    submitting: false,
    
    // 同桌状态
    hasDeskmate: false,
    deskmateInfo: null,
    circleText: '3 个圈子正在招募',

    // 奖励反馈
    rewardToast: { show: false, iconKey: 'flower', name: '', amount: 0 },
    rewardTotals: null,

    // 番茄钟数据
    pomoTodayCount: 0,
    pomoStreak: 0,

    // 开发调试工具（默认隐藏，需在控制台或代码里手动打开）
    showDevTools: false
  },

  onLoad: function () {
    this.initPage()
  },

  onShow: function () {
    // 每次显示页面时刷新数据
    this.loadTodayPlans()
    this.loadUserStats()
    this.loadRewards()
  },

  /**
   * 初始化页面基础数据
   */
  initPage: function() {
    const now = new Date()
    const month = now.getMonth() + 1
    const day = now.getDate()
    const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
    const weekday = weekdays[now.getDay()]

    this.setData({
      dateText: `${month}月${day}日 ${weekday}`,
      greeting: dateUtil.getGreeting(this.data.doneCount, this.data.totalCount)
    })
  },

  /**
   * 加载今日计划和任务
   */
  loadTodayPlans: async function() {
    try {
      wx.showLoading({ title: '加载中...' })
      
      const openid = await db.getOpenid()
      const today = dateUtil.getToday()
      
      // 1. 加载所有进行中的计划
      const plans = await db.query('plans', {
        where: {
          _openid: openid,
          status: 'active'
        },
        orderBy: {
          created_at: 'desc'
        },
        limit: 20
      })

      if (!plans || plans.length === 0) {
        this.setData({
          hasPlans: false,
          loading: false,
          doneCount: 0,
          totalCount: 0,
          progressPercent: 0,
          remainText: '今天还没有计划',
          greeting: dateUtil.getGreeting(0, 0)
        })
        wx.hideLoading()
        return
      }

      // 2. 加载今日打卡记录
      const todayCheckIns = await db.query('check_ins', {
        where: {
          _openid: openid,
          date: today
        },
        limit: 100
      })

      // 构建打卡记录映射表 (plan_id -> checkin_data)
      const checkinMap = {}
      todayCheckIns.forEach(checkin => {
        checkinMap[checkin.plan_id] = checkin
      })

      // 3. 构建今日任务列表（按计划分组）
      let totalTasks = 0
      let completedTasks = 0
      const plansWithTasks = []

      plans.forEach(plan => {
        const tasks = plan.tasks || []
        if (tasks.length === 0) return

        const checkinData = checkinMap[plan._id]
        const doneTasks = checkinData ? (checkinData.done_tasks || []) : []
        const values = checkinData ? (checkinData.values || {}) : {}
        const todayCheckin = !!checkinData

        // 构建任务列表
        const taskList = tasks.map((task, index) => {
          const taskId = `${plan._id}_task_${index}`
          const isCompleted = doneTasks.includes(taskId)

          // 数值型任务
          let currentValue = 0
          if (task.type === 'number') {
            currentValue = values[taskId] || 0
          }

          totalTasks++
          if (isCompleted || (task.type === 'number' && currentValue >= task.target)) {
            completedTasks++
          }

          return {
            id: taskId,
            // 兜底避免 task-row 收到 null 触发 "expected String but get null" 警告
            name: task.name == null ? '' : task.name,
            type: task.type || 'boolean',
            completed: isCompleted,
            currentValue: currentValue,
            targetValue: task.target || 1,
            unit: task.unit == null ? '' : task.unit
          }
        })

        // 计算颜色警告状态
        const statusInfo = this.getPlanStatus(plan, todayCheckin)

        // 主题色（用于图标方块底色、border-left）
        const _theme = getTheme(plan.color)
        const themeLight = _theme.light
        const themeMain = _theme.main

        const doneCount = taskList.filter(t => t.completed || (t.type === 'number' && t.currentValue >= t.targetValue)).length
        const totalCount = taskList.length

        plansWithTasks.push({
          id: plan._id,
          name: plan.name,
          icon: plan.icon || '📖',
          color: plan.color || '#FF8A3D',
          themeLight: themeLight,
          themeMain: themeMain,
          category: plan.category,
          streak: plan.streak || 0,
          completion: plan.completion || 0,
          external: plan.external || null, // 外部学习 App 入口（如百词斩）
          tasks: taskList,
          doneCount: doneCount,
          totalCount: totalCount,
          allDone: totalCount > 0 && doneCount >= totalCount,
          checkinData: checkinData,
          statusInfo: statusInfo
        })
      })

      // 4. 更新页面数据
      const progressPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0
      const remainCount = totalTasks - completedTasks

      this.setData({
        hasPlans: true,
        loading: false,
        plans: plansWithTasks,
        planCount: plansWithTasks.length,
        doneCount: completedTasks,
        totalCount: totalTasks,
        progressPercent: progressPercent,
        remainText: remainCount > 0 ? `今天还有 ${remainCount} 个任务` : '太棒了，今日任务已全部完成！',
        greeting: dateUtil.getGreeting(completedTasks, totalTasks)
      })

      wx.hideLoading()
    } catch (err) {
      console.error('[loadTodayPlans] error:', err)
      wx.hideLoading()
      wx.showToast({
        title: '加载失败，请重试',
        icon: 'none'
      })
      this.setData({ loading: false })
    }
  },

  /**
   * 加载用户统计数据
   */
  loadUserStats: async function() {
    try {
      const openid = await db.getOpenid()
      const today = dateUtil.getToday()
      
      // 查询用户统计
      const stats = await db.query('stats', {
        where: { _openid: openid },
        limit: 1
      })

      if (stats && stats.length > 0) {
        this.setData({
          streak: stats[0].current_streak || 0
        })
      }
    } catch (err) {
      console.error('[loadUserStats] error:', err)
    }
  },

  /**
   * 加载奖励汇总
   */
  loadRewards: async function() {
    try {
      const openid = await db.getOpenid()
      const res = await db.query('rewards', { where: { _openid: openid }, limit: 1 })
      if (res && res.length > 0) {
        this.setData({ rewardTotals: Object.assign({ flower: 0, bear: 0, point: 0 }, res[0].totals || {}) })
      } else {
        this.setData({ rewardTotals: { flower: 0, bear: 0, point: 0 } })
      }
    } catch (err) {
      console.error('[loadRewards] error:', err)
    }
  },

  /**
   * 演示用：调用云函数批量创建 4 个测试计划
   * 展示"颜色警告"和"长期计划"两种新功能。
   * 仅在 showDevTools 为 true 时按钮可见，默认隐藏。
   */
  seedTestData: async function() {
    wx.showLoading({ title: '创建中...' })
    try {
      const res = await wx.cloud.callFunction({
        name: 'seed-test-data'
      })
      wx.hideLoading()

      if (res && res.result && res.result.success) {
        const list = (res.result.results || [])
          .map(r => `${r.name}: ${r.status}`)
          .join('\n')
        wx.showModal({
          title: '创建成功',
          content: `已处理 4 个测试计划，请下拉刷新查看效果。\n\n${list}`,
          showCancel: false,
          confirmText: '好的',
          success: () => {
            if (typeof this.onPullDownRefresh === 'function') {
              this.onPullDownRefresh()
            } else {
              this.loadTodayPlans()
            }
          }
        })
      } else {
        wx.showToast({
          title: '创建失败',
          icon: 'none'
        })
      }
    } catch (err) {
      wx.hideLoading()
      console.error('[seedTestData] error:', err)
      wx.showToast({
        title: '创建失败: ' + (err && err.message ? err.message : '未知错误'),
        icon: 'none'
      })
    }
  },

  /**
   * 任务状态改变
   */
  onTaskChange: function(e) {
    const { taskId, completed, currentValue } = e.detail
    console.log('[onTaskChange]', taskId, completed, currentValue)

    // 找到对应的计划和任务
    const plans = this.data.plans
    for (let i = 0; i < plans.length; i++) {
      const plan = plans[i]
      const taskIndex = plan.tasks.findIndex(t => t.id === taskId)
      if (taskIndex !== -1) {
        const task = plan.tasks[taskIndex]

        // 更新任务状态
        if (task.type === 'boolean') {
          task.completed = completed
        } else if (currentValue !== undefined && currentValue !== null) {
          // 数值型：来自弹层录入
          task.currentValue = currentValue
          task.completed = currentValue >= task.targetValue
        } else {
          // 数值型：来自行点击（仅切换勾选态，不动数值）
          task.completed = completed
        }

        // 更新计划的完成数与 all-done 标记
        plan.doneCount = plan.tasks.filter(t => t.completed).length
        plan.allDone = plan.totalCount > 0 && plan.doneCount >= plan.totalCount

        // 更新全局进度
        const totalTasks = plans.reduce((sum, p) => sum + p.totalCount, 0)
        const completedTasks = plans.reduce((sum, p) => sum + p.doneCount, 0)
        const progressPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0

        this.setData({
          plans: plans,
          doneCount: completedTasks,
          totalCount: totalTasks,
          progressPercent: progressPercent
        })

        // 更新打卡弹层中的任务（如果已打开）
        if (this.data.showCheckinSheet && this.data.checkinPlanId === plan.id) {
          this.setData({
            checkinTasks: JSON.parse(JSON.stringify(plan.tasks))
          })
        }

        break
      }
    }
  },

  /**
   * 打开打卡弹层
   */
  openCheckinSheet: function(e) {
    const planId = e.currentTarget.dataset.planId
    const plan = this.data.plans.find(p => p.id === planId)
    
    if (!plan) return

    this.setData({
      showCheckinSheet: true,
      checkinPlanId: planId,
      checkinPlanName: plan.name,
      checkinTasks: JSON.parse(JSON.stringify(plan.tasks)),
      selectedMood: '',
      noteText: ''
    })
  },

  /**
   * 关闭打卡弹层
   */
  closeCheckinSheet: function() {
    this.setData({
      showCheckinSheet: false,
      checkinPlanId: '',
      checkinTasks: []
    })
  },

  /**
   * 阻止事件冒泡
   */
  stopPropagation: function() {},

  /**
   * 勾选任务（弹层内）
   */
  onCheckinTaskChange: function(e) {
    const taskId = e.currentTarget.dataset.taskId
    const checked = e.detail.value.length > 0
    
    const tasks = this.data.checkinTasks
    const task = tasks.find(t => t.id === taskId)
    if (task) {
      task.completed = checked
      this.setData({ checkinTasks: tasks })
    }
  },

  /**
   * 数值输入（弹层内）
   */
  onCheckinNumberInput: function(e) {
    const taskId = e.currentTarget.dataset.taskId
    const value = parseFloat(e.detail.value) || 0
    
    const tasks = this.data.checkinTasks
    const task = tasks.find(t => t.id === taskId)
    if (task && task.type === 'number') {
      task.currentValue = Math.max(0, Math.min(value, task.targetValue * 2))
      this.setData({ checkinTasks: tasks })
    }
  },

  /**
   * 选择心情
   */
  onMoodSelect: function(e) {
    const mood = e.currentTarget.dataset.mood
    this.setData({ selectedMood: mood })
  },

  /**
   * 输入笔记
   */
  onNoteInput: function(e) {
    const note = e.detail.value
    if (note.length <= 500) {
      this.setData({ noteText: note })
    }
  },

  /**
   * 确认打卡
   */
  confirmCheckin: async function() {
    if (this.data.submitting) return

    const { checkinPlanId, checkinTasks, selectedMood, noteText } = this.data
    
    // 获取已完成的任务ID
    const doneTasks = checkinTasks.filter(t => t.completed).map(t => t.id)
    
    if (doneTasks.length === 0) {
      wx.showToast({
        title: '请至少完成一个任务',
        icon: 'none'
      })
      return
    }

    // 构建数值记录对象
    const values = {}
    checkinTasks.forEach(task => {
      if (task.type === 'number' && task.currentValue > 0) {
        values[task.id] = task.currentValue
      }
    })

    this.setData({ submitting: true })
    wx.showLoading({ title: '提交中...' })

    try {
      // 调用云函数打卡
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

      if (res.result.success) {
        wx.showToast({ title: '打卡成功！', icon: 'success' })
        if (res.result.data && res.result.data.reward) {
          const r = res.result.data.reward
          this.setData({ rewardToast: { show: true, iconKey: this._rewardIconKey(r.type), name: r.name, amount: r.amount } })
          setTimeout(() => { this.setData({ 'rewardToast.show': false }) }, 2200)
        }
        // 成就解锁提示
        if (res.result.data && res.result.data.achievements) {
          const achs = res.result.data.achievements
          if (Array.isArray(achs) && achs.length > 0) {
            this._showAchievementToast(achs)
          }
        }
        this.closeCheckinSheet()
        setTimeout(() => {
          this.loadTodayPlans()
          this.loadUserStats()
        }, 500)
      } else {
        wx.showToast({ title: res.result.errMsg || '打卡失败', icon: 'none' })
      }
    } catch (err) {
      console.error('[confirmCheckin] error:', err)
      wx.hideLoading()
      wx.showToast({
        title: '打卡失败，请重试',
        icon: 'none'
      })
    } finally {
      this.setData({ submitting: false })
    }
  },

  // 奖励类型 -> 线性图标 key
  _rewardIconKey(type) {
    const m = { flower: 'flower', bear: 'bear', point: 'star', custom: 'gift' }
    return m[type] || 'gift'
  },

  /**
   * 展示成就解锁 toast
   */
  _showAchievementToast(achs) {
    if (!achs || !achs.length) return
    const text = achs.map(a => `${a.icon} ${a.name}`).join(' ')
    wx.showToast({ title: `🎉 解锁成就：${text}`, icon: 'none', duration: 3000 })
  },

  /**
   * 一键打卡所有任务（带二次确认）
   */
  quickCheckin: async function(e) {
    const planId = e.currentTarget.dataset.planId
    const plan = this.data.plans.find(p => p.id === planId)

    if (!plan) return

    // 计算未完成的任务数
    const unfinishedCount = plan.tasks.filter(t =>
      !t.completed && !(t.type === 'number' && t.currentValue >= t.targetValue)
    ).length

    // 二次确认
    wx.showModal({
      title: '一键打卡',
      content: `将为「${plan.name}」一键打卡${plan.tasks.length}个任务${
        unfinishedCount > 0 ? `（其中${unfinishedCount}个未完成）` : ''
      }，确认吗？`,
      confirmText: '确认打卡',
      cancelText: '再想想',
      confirmColor: '#FF8A3D',
      success: async (modalRes) => {
        if (!modalRes.confirm) return

        // 用户确认，开始执行打卡
        // 构建所有任务完成的数据
        const doneTasks = plan.tasks.map(t => t.id)
        const values = {}
        plan.tasks.forEach(task => {
          if (task.type === 'number') {
            values[task.id] = task.targetValue
          }
        })

        wx.showLoading({ title: '提交中...' })

        try {
          const res = await wx.cloud.callFunction({
            name: 'checkin',
            data: {
              plan_id: planId,
              done_tasks: doneTasks,
              values: values,
              mood: '😊',
              note: ''
            }
          })

          wx.hideLoading()

          if (res.result.success) {
            wx.showToast({ title: '打卡成功！', icon: 'success' })
            if (res.result.data && res.result.data.reward) {
              const r = res.result.data.reward
              this.setData({ rewardToast: { show: true, iconKey: this._rewardIconKey(r.type), name: r.name, amount: r.amount } })
              setTimeout(() => { this.setData({ 'rewardToast.show': false }) }, 2200)
            }
            if (res.result.data && res.result.data.achievements) {
              const achs = res.result.data.achievements
              if (Array.isArray(achs) && achs.length > 0) {
                this._showAchievementToast(achs)
              }
            }
            setTimeout(() => {
              this.loadTodayPlans()
              this.loadUserStats()
            }, 500)
          } else {
            wx.showToast({ title: res.result.errMsg || '打卡失败', icon: 'none' })
          }
        } catch (err) {
          console.error('[quickCheckin] error:', err)
          wx.hideLoading()
          wx.showToast({
            title: '打卡失败，请重试',
            icon: 'none'
          })
        }
      }
    })
  },

  /**
   * 跳转到计划详情
   */
  goToPlanDetail: function(e) {
    const planId = e.currentTarget.dataset.planId
    wx.navigateTo({
      url: `/pages/plan-detail/plan-detail?id=${planId}`
    })
  },

  /**
   * 跳转到圈子页面
   */
  goToCircle: function() {
    wx.switchTab({
      url: '/pages/circle-square/circle-square'
    })
  },

  /**
   * 跳转到番茄钟页面
   */
  goToPomodoro: function() {
    wx.navigateTo({
      url: '/pages/pomodoro/pomodoro'
    })
  },

  /**
   * 跳转到外部学习 App（百词斩等）
   */
  goToExternal: function(e) {
    const name = e.currentTarget.dataset.name || '外部应用'
    const icon = e.currentTarget.dataset.icon || '🔗'
    wx.showToast({ title: `${icon} 跳转到 ${name}`, icon: 'none' })
  },

  /**
   * 获取计划状态（用于颜色警告）
   */
  getPlanStatus: function (plan, todayCheckin) {
    const theme = getTheme(plan.color)

    if (!plan.period || !plan.period.end) {
      if (todayCheckin) {
        return {
          level: 'normal',
          colorBar: theme.main,
          badge: '今日已打卡',
          badgeClass: 'normal',
          icon: '✅',
          pulse: false,
          daysToEnd: null
        }
      }
      return {
        level: 'normal',
        colorBar: theme.main,
        badge: '',
        badgeClass: 'normal',
        icon: '',
        pulse: false,
        daysToEnd: null
      }
    }

    const daysToEnd = dateUtil.daysBetween(plan.period.end)

    if (daysToEnd < 0) {
      return {
        level: 'overdue',
        colorBar: '#F85149',
        badge: '已过期',
        badgeClass: 'overdue',
        icon: '❌',
        pulse: true,
        daysToEnd: daysToEnd
      }
    }

    if (todayCheckin) {
      return {
        level: 'normal',
        colorBar: theme.main,
        badge: '今日已打卡',
        badgeClass: 'normal',
        icon: '✅',
        pulse: false,
        daysToEnd: daysToEnd
      }
    }

    const today = new Date(dateUtil.getToday())
    const isPlanDay = this.shouldCheckIn(plan, today)

    if (daysToEnd <= 3) {
      return {
        level: isPlanDay ? 'expiring' : 'normal',
        colorBar: '#FF6B35',
        badge: isPlanDay ? `还剩 ${daysToEnd} 天` : '',
        badgeClass: 'expiring',
        icon: '🚨',
        pulse: isPlanDay,
        daysToEnd: daysToEnd
      }
    }

    if (daysToEnd <= 7) {
      return {
        level: isPlanDay ? 'warning' : 'normal',
        colorBar: '#F5C518',
        badge: isPlanDay ? '今日未打卡' : '',
        badgeClass: 'warning',
        icon: '⚠️',
        pulse: false,
        daysToEnd: daysToEnd
      }
    }

    return {
      level: 'normal',
      colorBar: theme.main,
      badge: '',
      badgeClass: 'normal',
      icon: '',
      pulse: false,
      daysToEnd: daysToEnd
    }
  },

  /**
   * 判断某天是否需要打卡
   */
  shouldCheckIn: function (plan, date) {
    if (!plan.frequency) return true

    const dayOfWeek = date.getDay()

    switch (plan.frequency.type) {
      case 'daily':
        return true
      case 'weekly':
        return plan.frequency.days.includes(dayOfWeek)
      case 'custom':
        return true
      default:
        return true
    }
  },

  /**
   * 下拉刷新
   */
  onPullDownRefresh: function() {
    this.loadTodayPlans()
    this.loadUserStats()
    wx.stopPullDownRefresh()
  }
})