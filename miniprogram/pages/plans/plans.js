// pages/plans/plans.js
const db = require('../../utils/db.js')
const { getTheme, getCategoryHex, hexSoft, CATEGORY_ICONS, CATEGORY_NAMES, loadAppearance, getMorandiTheme, themeVars, getBg, getCover, resolveCovers, DEFAULT_COVER_SEED } = require('../../utils/theme.js')
const dateUtil = require('../../utils/date.js')

Page({
  data: {
    // 外观
    statusBarHeight: 44,
    accentVars: '',
    bgUrl: '',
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
    const { statusBarHeight } = wx.getSystemInfoSync()
    this.setData({ statusBarHeight: statusBarHeight || 44 })
    this.applyAppearance()
    this.loadPlans()
  },

  onShow: function () {
    this.applyAppearance()
    this.loadPlans()
    // 同步自定义 tabBar 选中态（官方推荐：组件自身 pageLifetimes.show 在切换时不可靠）
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1 })
    }
  },

  // 应用外观（主题色 + 背景）
  applyAppearance: function () {
    const app = getApp()
    const a = (app.globalData && app.globalData.appearance) || loadAppearance()
    this.setData({
      accentVars: themeVars(a.theme),
      bgUrl: getBg(a.bg)
    })
  },

  // 封面加载失败 → 渐变占位
  onCoverError: function (e) {
    const idx = e.currentTarget.dataset.index
    this.setData({ [`filteredPlans[${idx}].coverFailed`]: true })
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
        plan.statusInfo = this.getPlanStatus(plan, todayCheckin, getCategoryHex(plan.category))
      }

      // 获取分类色（莫兰迪 CAT_COLOR）
      plans.forEach(plan => {
        const catHex = getCategoryHex(plan.category)
        plan.theme = { main: catHex, light: hexSoft(catHex) }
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
  getPlanStatus: function (plan, todayCheckin, catHex) {
    const normal = catHex || '#8CA48F'
    const ok = { color: '#5FA87E', bg: 'rgba(95,168,126,.18)' }

    // 已暂停的计划保持正常分类色，不应用警告
    if (plan.status === 'paused') {
      return {
        level: 'normal', colorBar: normal, badge: '', badgeClass: 'normal', icon: '', pulse: false,
        badgeColor: normal, badgeBg: hexSoft(normal), daysToEnd: null
      }
    }

    // 无结束日期的计划 - 不计算到期警告
    if (!plan.period || !plan.period.end) {
      return todayCheckin
        ? { level: 'normal', colorBar: normal, badge: '今日已打卡', badgeClass: 'normal', icon: '✅', pulse: false, badgeColor: ok.color, badgeBg: ok.bg, daysToEnd: null }
        : { level: 'normal', colorBar: normal, badge: '今日未打卡', badgeClass: 'normal', icon: '', pulse: false, badgeColor: normal, badgeBg: hexSoft(normal), daysToEnd: null }
    }

    const daysToEnd = dateUtil.daysFromToday(plan.period.end)
    const today = new Date(dateUtil.getToday())

    // 已过期
    if (daysToEnd < 0) {
      return {
        level: 'overdue', colorBar: '#F85149', badge: '已过期', badgeClass: 'overdue', icon: '❌', pulse: true,
        badgeColor: '#F85149', badgeBg: 'rgba(248,81,73,.14)', daysToEnd: daysToEnd
      }
    }

    // 今天已打卡 - 显示分类色
    if (todayCheckin) {
      return {
        level: 'normal', colorBar: normal, badge: '今日已打卡', badgeClass: 'normal', icon: '✅', pulse: false,
        badgeColor: ok.color, badgeBg: ok.bg, daysToEnd: daysToEnd
      }
    }

    // 检查今天是否为计划日
    const isPlanDay = this.shouldCheckIn(plan, today)

    // 严重：距结束 ≤ 3 天
    if (daysToEnd <= 3) {
      return {
        level: isPlanDay ? 'expiring' : 'normal', colorBar: '#FF6B35',
        badge: isPlanDay ? `还剩 ${daysToEnd} 天` : '今日未打卡', badgeClass: 'expiring', icon: '🚨', pulse: isPlanDay,
        badgeColor: isPlanDay ? '#FF6B35' : normal, badgeBg: isPlanDay ? 'rgba(255,107,53,.16)' : hexSoft(normal),
        daysToEnd: daysToEnd
      }
    }

    // 提醒：距结束 3-7 天
    if (daysToEnd <= 7) {
      return {
        level: isPlanDay ? 'warning' : 'normal', colorBar: '#D9A62E',
        badge: '今日未打卡', badgeClass: 'warning', icon: '⚠️', pulse: false,
        badgeColor: isPlanDay ? '#D9A62E' : normal, badgeBg: isPlanDay ? 'rgba(217,166,46,.18)' : hexSoft(normal),
        daysToEnd: daysToEnd
      }
    }

    // 正常：距结束 > 7 天
    return {
      level: 'normal', colorBar: normal, badge: '今日未打卡', badgeClass: 'normal', icon: '', pulse: false,
      badgeColor: normal, badgeBg: hexSoft(normal), daysToEnd: daysToEnd
    }
  },

  // 计算统计数据
  calculateStats: function (plan, checkIns, today) {
    // 计算连续天数
    const dates = checkIns.map(c => c.date).sort()
    const streak = dateUtil.calcStreak(dates, today)

    // 计算累计天数（只统计今天及以前的打卡，预打卡/未来记录不计入）
    const total = checkIns.filter(c => c.date && c.date <= today).length

    // 计算完成率（按计划日口径：与 plan-detail 一致，预打卡、非计划日打卡不虚增）
    let completionRate = 0
    if (plan.period && plan.period.start && plan.period.end) {
      const startDate = new Date(plan.period.start)
      const endDate = new Date(plan.period.end)
      const todayDate = new Date(today)
      const checkinSet = new Set(
        checkIns.filter(c => c.date && c.date <= today).map(c => c.date)
      )

      // 计算周期内到今天为止的应打卡天数
      let totalDays = 0
      let completed = 0
      let current = new Date(startDate)

      while (current <= endDate && current <= todayDate) {
        // 根据频率判断该天是否需要打卡
        if (this.shouldCheckIn(plan, current)) {
          totalDays++
          if (checkinSet.has(dateUtil.formatDate(current))) completed++
        }
        current.setDate(current.getDate() + 1)
      }

      if (totalDays > 0) {
        completionRate = Math.round((completed / totalDays) * 100)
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
        return (plan.frequency.days || []).includes(dayOfWeek)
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
        badge,
        coverUrl: '', // 先空，setData 后由 resolveCovers 转 https 填充
        coverFailed: false
      }
    })

    this.setData({
      filteredPlans,
      hasPlans: filteredPlans.length > 0
    })

    // cloud:// 在渲染层不被自动转换，需 getTempFileURL 转成 https 后再渲染封面
    const _coverSeeds = filteredPlans.map(p => p.cover || p.img || DEFAULT_COVER_SEED)
    resolveCovers(_coverSeeds).then(map => {
      filteredPlans.forEach((p, i) => { p.coverUrl = map[_coverSeeds[i]] || getCover(_coverSeeds[i]) })
      this.setData({ filteredPlans })
    })
  },

  // 跳转到计划详情
  goToDetail: function (e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({
      url: `/packageA/pages/plan-detail/plan-detail?id=${id}`
    })
  },

  // 跳转到创建计划
  goToCreate: function () {
    wx.navigateTo({
      url: '/packageA/pages/plan-edit/plan-edit'
    })
  }
})