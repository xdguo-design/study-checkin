// pages/plans/plans.js
const db = require('../../utils/db.js')
const { getTheme, CATEGORY_ICONS, CATEGORY_NAMES } = require('../../utils/theme.js')
const dateUtil = require('../../utils/date.js')

Page({
  data: {
    categories: [
      { label: '全部', value: 'all' },
      { label: '📖 学习', value: 'study' },
      { label: '🏃 运动', value: 'sport' },
      { label: '📚 阅读', value: 'read' },
      { label: '✨ 习惯', value: 'habit' }
    ],
    activeCategory: 'all',
    statusFilters: [
      { label: '🟢 全部状态', value: 'all' },
      { label: '🟢 正常', value: 'normal' },
      { label: '🟡 提醒', value: 'warning' },
      { label: '🟠 严重', value: 'expiring' },
      { label: '🔴 过期', value: 'overdue' }
    ],
    activeStatus: 'all',
    hasPlans: false,
    plans: [],
    loading: true,

    // 统计数据缓存
    planStats: {}
  },

  onLoad: function () {
    this.loadPlans()
  },

  onShow: function () {
    this.loadPlans()
  },

  // 下拉刷新
  onPullDownRefresh: function () {
    this.loadPlans().then(() => {
      wx.stopPullDownRefresh()
    })
  },

  // 切换分类
  changeCategory: function (e) {
    const value = e.currentTarget.dataset.value
    this.setData({ activeCategory: value })
    this.filterPlans()
  },

  // 切换状态筛选
  changeStatus: function (e) {
    const value = e.currentTarget.dataset.value
    this.setData({ activeStatus: value })
    this.filterPlans()
  },

  // 加载计划列表
  loadPlans: async function () {
    try {
      this.setData({ loading: true })

      // 从数据库加载计划（只加载 active 和 paused 状态的）
      const plans = await db.query('plans', {
        where: {
          status: db.command.in(['active', 'paused'])
        },
        orderBy: { created_at: 'desc' },
        limit: 100
      })

      // 为每个计划加载统计信息
      const planIds = plans.map(p => p._id)
      const planStats = {}
      const todayStr = dateUtil.getToday()

      for (const plan of plans) {
        // 加载打卡记录
        const checkIns = await db.query('check_ins', {
          where: { plan_id: plan._id },
          orderBy: { date: 'desc' },
          limit: 100
        })

        // 计算统计数据
        const stats = this.calculateStats(plan, checkIns, todayStr)
        planStats[plan._id] = stats

        // 判断今天是否已打卡
        const todayCheckin = checkIns.some(c => c.date === todayStr)

        // 计算计划状态（颜色警告）
        plan.statusInfo = this.getPlanStatus(plan, todayCheckin)
      }

      // 获取主题色
      plans.forEach(plan => {
        plan.theme = getTheme(plan.color)
        plan.icon = plan.icon || CATEGORY_ICONS[plan.category]
        plan.categoryName = CATEGORY_NAMES[plan.category]
      })

      this.setData({
        plans,
        planStats,
        hasPlans: plans.length > 0,
        loading: false
      })

      // 应用筛选
      this.filterPlans()

    } catch (err) {
      console.error('加载计划列表失败:', err)
      this.setData({
        loading: false,
        hasPlans: false,
        plans: []
      })
      wx.showToast({
        title: '加载失败，请重试',
        icon: 'none'
      })
    }
  },

  // 获取计划状态（用于颜色警告）
  getPlanStatus: function (plan, todayCheckin) {
    const theme = getTheme(plan.color)

    // 已暂停的计划保持正常主题色，不应用警告
    if (plan.status === 'paused') {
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

    // 无结束日期的计划 - 不计算到期警告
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
    const today = new Date(dateUtil.getToday())

    // 已过期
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

    // 今天已打卡 - 显示主题色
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

    // 检查今天是否为计划日
    const isPlanDay = this.shouldCheckIn(plan, today)

    // 严重：距结束 ≤ 3 天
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

    // 提醒：距结束 3-7 天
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

    // 正常：距结束 > 7 天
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

  // 计算统计数据
  calculateStats: function (plan, checkIns, today) {
    // 计算连续天数
    const dates = checkIns.map(c => c.date).sort()
    const streak = dateUtil.calcStreak(dates, today)

    // 计算累计天数
    const total = checkIns.length

    // 计算完成率
    let completionRate = 0
    if (plan.period && plan.period.start && plan.period.end) {
      const startDate = new Date(plan.period.start)
      const endDate = new Date(plan.period.end)
      const todayDate = new Date(today)

      // 计算周期内的天数
      let totalDays = 0
      let current = new Date(startDate)

      while (current <= endDate && current <= todayDate) {
        // 根据频率判断该天是否需要打卡
        if (this.shouldCheckIn(plan, current)) {
          totalDays++
        }
        current.setDate(current.getDate() + 1)
      }

      if (totalDays > 0) {
        completionRate = Math.round((total / totalDays) * 100)
      }
    }

    return { streak, total, completionRate }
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
        return true
      default:
        return true
    }
  },

  // 筛选计划
  filterPlans: function () {
    const { plans, activeCategory, activeStatus, planStats } = this.data

    let filteredPlans = plans

    // 分类筛选
    if (activeCategory !== 'all') {
      filteredPlans = filteredPlans.filter(p => p.category === activeCategory)
    }

    // 状态筛选
    if (activeStatus !== 'all') {
      filteredPlans = filteredPlans.filter(p => {
        // 如果计划有statusInfo，使用其level字段进行筛选
        if (p.statusInfo && p.statusInfo.level) {
          return p.statusInfo.level === activeStatus
        }
        // 如果没有statusInfo或level，默认为'normal'
        return activeStatus === 'normal'
      })
    }

    const today = dateUtil.getToday()

    // 为每个计划添加统计信息
    filteredPlans = filteredPlans.map(plan => {
      let totalDays = 0
      let daysToEnd = 0
      let isLongTerm = false
      let badge = '📆 短期'
      if (plan.period && plan.period.start && plan.period.end) {
        totalDays = dateUtil.daysBetween(plan.period.start, plan.period.end)
        daysToEnd = dateUtil.daysBetween(today, plan.period.end)
        if (daysToEnd < 0) daysToEnd = 0
        isLongTerm = totalDays >= 30
        badge = isLongTerm ? '📆 长期' : '📆 短期'
      }
      return {
        ...plan,
        stats: planStats[plan._id] || { streak: 0, total: 0, completionRate: 0 },
        totalDays,
        daysToEnd,
        isLongTerm,
        badge
      }
    })

    this.setData({
      filteredPlans,
      hasPlans: filteredPlans.length > 0
    })
  },

  // 跳转到计划详情
  goToDetail: function (e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({
      url: `/pages/plan-detail/plan-detail?id=${id}`
    })
  },

  // 跳转到创建计划
  goToCreate: function () {
    wx.navigateTo({
      url: '/pages/plan-edit/plan-edit'
    })
  }
})