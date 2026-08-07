// pages/plan-detail/plan-detail.js
const db = require('../../utils/db.js')
const { getTheme, CATEGORY_ICONS, CATEGORY_NAMES } = require('../../utils/theme.js')
const dateUtil = require('../../utils/date.js')
const { voiceBehavior } = require('../../utils/voice')

Page({
  behaviors: [voiceBehavior],

  data: {
    planId: '',
    plan: null,

    // Tab状态
    currentTab: 0,

    // 统计数据
    stats: {
      streak: 0,
      total: 0,
      totalDays: 0,
      completed: 0,
      completionRate: 0
    },

    // 月历数据
    currentYear: 0,
    currentMonth: 0,
    calendarDays: [],

    // 打卡记录
    checkIns: [],

    // 历史笔记
    notes: [],

    // 时间轴
    timeline: [],
    loadingTimeline: false,

    // 趋势图数据
    trendData: [],

    // 补卡相关
    showMakeupModal: false,
    selectedDate: '',
    makeupNote: '',
    voiceRecording: false,
    voiceProcessing: false
  },

  onLoad: function (options) {
    if (options.id) {
      this.setData({ planId: options.id })
      this.loadPlanDetail(options.id)
    }
  },

  onShow: function () {
    if (this.data.planId) {
      this.loadPlanDetail(this.data.planId)
    }
  },

  // 加载计划详情
  loadPlanDetail: async function (id) {
    try {
      wx.showLoading({ title: '加载中...' })

      // 加载计划信息
      const plan = await db.get('plans', id)

      // 更新导航栏标题
      wx.setNavigationBarTitle({
        title: plan.name
      })

      // 加载打卡记录
      const checkIns = await db.query('check_ins', {
        where: { plan_id: id },
        orderBy: { date: 'desc' },
        limit: 100
      })

      // 提取打卡日期（Set 不进 data，存为实例属性避免被序列化）
      this.checkInDates = new Set(checkIns.map(c => c.date))

      // 提取历史笔记
      const notes = checkIns
        .filter(c => c.note && c.note.trim() !== '')
        .map(c => {
          const d = new Date(c.date)
          return {
            date: c.date,
            dateShort: (d.getMonth() + 1) + '/' + d.getDate(),
            note: c.note,
            mood: c.mood
          }
        })

      // 计算统计数据（注意：必须在 setData 之前调用，并传入 checkInDates）
      const stats = this.calculateStats(plan, checkIns, this.checkInDates, dateUtil.getToday())

      // 设置月历数据
      const now = new Date()
      const currentYear = now.getFullYear()
      const currentMonth = now.getMonth() + 1

      this.setData({
        plan,
        checkIns,
        notes,
        stats,
        currentYear,
        currentMonth
      })

      // 生成月历
      this.generateCalendar(currentYear, currentMonth)

      // 生成趋势图数据
      this.generateTrendData()

      wx.hideLoading()

    } catch (err) {
      wx.hideLoading()
      console.error('加载计划详情失败:', err)
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
    }
  },

  // 计算统计数据
  calculateStats: function (plan, checkIns, checkInDates, today) {
    // 计算连续天数
    const dates = checkIns.map(c => c.date).sort()
    const streak = dateUtil.calcStreak(dates, today)

    // 计算累计天数
    const total = checkIns.length

    // 计算总天数和已完成（用于时间轴和统计）
    let totalDays = 0
    let completed = 0

    if (plan.period && plan.period.start && plan.period.end) {
      const startDate = new Date(plan.period.start)
      const endDate = new Date(plan.period.end)
      const todayDate = new Date(today)

      // 计算周期内的天数
      let current = startDate
      while (current <= endDate) {
        // 根据频率判断该天是否需要打卡
        if (this.shouldCheckIn(plan, current)) {
          totalDays++
          const dateStr = dateUtil.formatDate(current)
          if (checkInDates.has(dateStr)) {
            completed++
          }
        }
        current.setDate(current.getDate() + 1)
      }
    }

    // 计算完成率
    let completionRate = 0
    if (totalDays > 0) {
      completionRate = Math.round((completed / totalDays) * 100)
    }

    return { streak, total, totalDays, completed, completionRate }
  },

  // 判断某天是否需要打卡
  shouldCheckIn: function (plan, date) {
    if (!plan.frequency) return true

    const dayOfWeek = date.getDay()

    switch (plan.frequency.type) {
      case 'daily':
        return true
      case 'weekly':
        return plan.frequency.days.includes(dayOfWeek)
      case 'custom':
        return true // 自定义逻辑需要根据实际需求实现
      default:
        return true
    }
  },

  // 生成月历
  generateCalendar: function (year, month) {
    const daysInMonth = dateUtil.getDaysInMonth(year, month)
    const firstDay = dateUtil.getFirstDayOfMonth(year, month)
    const today = dateUtil.getToday()
    const todayTime = new Date(today).getTime()

    const calendarDays = []

    // 填充前面的空白
    for (let i = 0; i < firstDay; i++) {
      calendarDays.push({ day: '', date: '', empty: true, isToday: false, checked: false })
    }

    // 填充日期
    for (let day = 1; day <= daysInMonth; day++) {
      const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      const isToday = date === today
      const checked = this.checkInDates ? this.checkInDates.has(date) : false
      const future = new Date(date).getTime() > todayTime

      // 打卡强度分层：前10天 lvl1（浅），11-20 lvl2（中），其余满色
      let level = 0
      if (checked) {
        if (day <= 10) level = 1
        else if (day <= 20) level = 2
        else level = 0
      }

      calendarDays.push({
        day,
        date,
        empty: false,
        isToday,
        checked,
        level,
        future,
        makeup: false // 补卡红点：实际补卡数据可在此扩展
      })
    }

    this.setData({ calendarDays })
  },

  // 切换标签
  switchTab: function (e) {
    const tab = e.currentTarget.dataset.tab
    this.setData({ currentTab: tab })
    
    // 如果切换到时间轴且未加载，则加载
    if (tab === 1 && this.data.timeline.length === 0) {
      this.loadTimeline()
    }
    
    // 生成趋势图数据
    if (tab === 0 || tab === 3) {
      this.generateTrendData()
    }
  },

  // Swiper切换事件
  onSwiperChange: function (e) {
    const current = e.detail.current
    this.setData({ currentTab: current })
    
    // 如果切换到时间轴且未加载，则加载
    if (current === 1 && this.data.timeline.length === 0) {
      this.loadTimeline()
    }
    
    // 生成趋势图数据
    if (current === 0 || current === 3) {
      this.generateTrendData()
    }
  },

  // 生成趋势图数据
  generateTrendData: function () {
    // 模拟30天的趋势数据
    const trendData = []
    for (let i = 0; i < 30; i++) {
      const value = Math.floor(Math.random() * 100)
      trendData.push({
        value: value,
        height: Math.max(value, 5) // 最小高度5%
      })
    }
    this.setData({ trendData })
  },

  // 加载时间轴
  loadTimeline: async function () {
    try {
      this.setData({ loadingTimeline: true })

      const { plan, checkIns } = this.data
      if (!plan || !plan.period || !plan.period.end) {
        this.setData({ loadingTimeline: false })
        return
      }

      // 1. 构建打卡日期集合
      const checkinDates = new Set(checkIns.map(c => c.date))

      // 2. 生成时间轴
      const today = dateUtil.getToday()
      const todayTime = new Date(today).getTime()
      const startTime = new Date(plan.period.start).getTime()
      const endDate = new Date(plan.period.end)
      const startDate = new Date(Math.max(todayTime, startTime))

      const timeline = []
      const currentDate = new Date(startDate)

      while (currentDate <= endDate) {
        const dateStr = dateUtil.formatDate(currentDate)
        const isToday = dateUtil.isSameDay(currentDate, today)
        const isPast = currentDate.getTime() < todayTime
        const weekday = currentDate.getDay()

        // 判断是否计划日
        let shouldCheckin = false
        if (!plan.frequency || plan.frequency.type === 'daily') {
          shouldCheckin = true
        } else if (plan.frequency.type === 'weekly') {
          shouldCheckin = plan.frequency.days && plan.frequency.days.includes(weekday)
        }

        const hasChecked = checkinDates.has(dateStr)

        let status = 'skip'
        let statusText = '非计划日'
        if (shouldCheckin) {
          if (hasChecked) {
            status = 'completed'
            statusText = '✓ 已完成'
          } else if (isPast) {
            status = 'missed'
            statusText = '⚠️ 漏打卡'
          } else if (isToday) {
            const taskCount = plan.tasks ? plan.tasks.length : 0
            status = 'pending'
            statusText = '待打卡 ' + taskCount
          } else {
            // 未来计划日
            const taskCount = plan.tasks ? plan.tasks.length : 0
            status = 'future'
            statusText = '🔮 待打卡 ' + taskCount
          }
        }

        timeline.push({
          date: dateStr,
          dateShort: (currentDate.getMonth() + 1) + '/' + currentDate.getDate(),
          weekday,
          isToday,
          isPast,
          shouldCheckin,
          hasChecked,
          status,
          statusText
        })

        currentDate.setDate(currentDate.getDate() + 1)
      }

      // 限制显示最近 30 天（避免列表过长）
      const limitedTimeline = timeline.slice(0, 30)

      this.setData({
        timeline: limitedTimeline,
        loadingTimeline: false
      })
    } catch (err) {
      console.error('[loadTimeline] error:', err)
      this.setData({ loadingTimeline: false })
    }
  },

  // 上个月
  prevMonth: function () {
    let { currentYear, currentMonth } = this.data

    if (currentMonth === 1) {
      currentYear--
      currentMonth = 12
    } else {
      currentMonth--
    }

    this.setData({ currentYear, currentMonth })
    this.generateCalendar(currentYear, currentMonth)
  },

  // 下个月
  nextMonth: function () {
    let { currentYear, currentMonth } = this.data

    if (currentMonth === 12) {
      currentYear++
      currentMonth = 1
    } else {
      currentMonth++
    }

    this.setData({ currentYear, currentMonth })
    this.generateCalendar(currentYear, currentMonth)
  },

  // 点击日期
  onDateTap: function (e) {
    const { date, checked } = e.currentTarget.dataset

    if (!date) return

    const today = dateUtil.getToday()

    // 如果已打卡，查看笔记
    if (checked) {
      const checkIn = this.data.checkIns.find(c => c.date === date)
      if (checkIn && checkIn.note) {
        wx.showModal({
          title: `${date} 打卡笔记`,
          content: checkIn.note,
          showCancel: false
        })
      } else {
        wx.showToast({
          title: '该日已打卡',
          icon: 'success'
        })
      }
      return
    }

    // 如果未打卡且在过去7天内，允许补卡
    const diffDays = Math.floor((new Date(today) - new Date(date)) / (1000 * 60 * 60 * 24))
    if (diffDays > 0 && diffDays <= 7) {
      this.setData({
        showMakeupModal: true,
        selectedDate: date,
        makeupNote: ''
      })
    } else if (diffDays > 7) {
      wx.showToast({
        title: '超过补卡时限',
        icon: 'none'
      })
    }
  },

  // 输入补卡笔记
  onMakeupNoteInput: function (e) {
    this.setData({
      makeupNote: e.detail.value
    })
  },

  // 语音填充补卡笔记（追加模式）
  fillVoiceText(field, text) {
    if (field === 'makeupNote') {
      const cur = this.data.makeupNote || ''
      this.setData({ makeupNote: (cur ? cur + '，' : '') + text.slice(0, 500) })
    }
  },

  // 取消补卡
  cancelMakeup: function () {
    this.setData({
      showMakeupModal: false,
      selectedDate: '',
      makeupNote: ''
    })
  },

  // 确认补卡
  confirmMakeup: async function () {
    const { planId, selectedDate, makeupNote, plan } = this.data

    try {
      wx.showLoading({ title: '补卡中...' })

      // 创建补卡记录
      const checkInData = {
        plan_id: planId,
        date: selectedDate,
        done_tasks: plan.tasks.map(t => t.id), // 标记所有任务完成
        note: makeupNote,
        is_makeup: true,
        created_at: new Date()
      }

      await db.add('check_ins', checkInData)

      wx.hideLoading()
      wx.showToast({
        title: '补卡成功',
        icon: 'success'
      })

      // 重新加载数据
      this.loadPlanDetail(planId)

      // 关闭弹窗
      this.setData({
        showMakeupModal: false,
        selectedDate: '',
        makeupNote: ''
      })

    } catch (err) {
      wx.hideLoading()
      console.error('补卡失败:', err)
      wx.showToast({
        title: '补卡失败，请重试',
        icon: 'none'
      })
    }
  },

  // 编辑计划
  editPlan: function () {
    wx.navigateTo({
      url: `/pages/plan-edit/plan-edit?id=${this.data.planId}`
    })
  },

  // 返回上一页
  goBack: function () {
    wx.navigateBack()
  },

  // 快速打卡
  quickCheckIn: async function () {
    const { planId, plan } = this.data
    const today = dateUtil.getToday()

    // 检查今天是否已打卡
    if (this.checkInDates && this.checkInDates.has(today)) {
      wx.showToast({
        title: '今日已打卡',
        icon: 'none'
      })
      return
    }

    try {
      wx.showLoading({ title: '打卡中...' })

      // 创建打卡记录
      const checkInData = {
        plan_id: planId,
        date: today,
        done_tasks: plan.tasks.map(t => t.id),
        note: '',
        is_makeup: false,
        created_at: new Date()
      }

      await db.add('check_ins', checkInData)

      wx.hideLoading()
      wx.showToast({
        title: '打卡成功',
        icon: 'success'
      })

      // 震动反馈
      wx.vibrateShort()

      // 重新加载数据
      setTimeout(() => {
        this.loadPlanDetail(planId)
      }, 500)

    } catch (err) {
      wx.hideLoading()
      console.error('打卡失败:', err)
      wx.showToast({
        title: '打卡失败，请重试',
        icon: 'none'
      })
    }
  },

  // 跳转外部小程序
  goToExternal: function () {
    const { external } = this.data.plan

    if (!external || !external.appId) {
      wx.showToast({
        title: '未配置外部小程序',
        icon: 'none'
      })
      return
    }

    wx.navigateToMiniProgram({
      appId: external.appId,
      path: '',
      success: (res) => {
        console.log('跳转成功')
      },
      fail: (err) => {
        console.error('跳转失败:', err)
        wx.showToast({
          title: '跳转失败',
          icon: 'none'
        })
      }
    })
  }
})