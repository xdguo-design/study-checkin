// packageA/pages/plan-detail/plan-detail.js
const db = require('../../../utils/db.js')
const { getTheme, getCategoryHex, hexSoft, CATEGORY_ICONS, CATEGORY_NAMES, loadAppearance, getMorandiTheme, themeVars, getBg, getCover, resolveCovers, COVERS, DEFAULT_COVER_SEED } = require('../../../utils/theme.js')
const dateUtil = require('../../../utils/date.js')
const { voiceBehavior } = require('../../../utils/voice')

Page({
  behaviors: [voiceBehavior],

  data: {
    planId: '',
    plan: null,

    // 外观
    statusBarHeight: 44,
    accentVars: '',
    bgUrl: '',
    coverUrl: '',
    coverFailed: false,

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
    voiceProcessing: false,

    // 更换封面
    showCoverPicker: false,
    coverList: []
  },

  onLoad: function (options) {
    const { statusBarHeight } = wx.getSystemInfoSync()
    this.setData({ statusBarHeight: statusBarHeight || 44 })
    this.applyAppearance()
    if (options.id) {
      this.setData({ planId: options.id })
      this.loadPlanDetail(options.id)
    }
  },

  onShow: function () {
    this.applyAppearance()
    if (this.data.planId) {
      this.loadPlanDetail(this.data.planId)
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
  onCoverError: function () {
    this.setData({ coverFailed: true })
  },

  // 阻止事件冒泡
  stopPropagation: function () {},

  // 加载计划详情
  loadPlanDetail: async function (id) {
    try {
      wx.showLoading({ title: '加载中...' })

      // 加载计划信息
      const plan = await db.get('plans', id)

      // 分类色（封面渐变占位用，莫兰迪 CAT_COLOR）
      const catHex = getCategoryHex(plan.category)
      plan.themeLight = hexSoft(catHex)
      plan.themeMain = catHex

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
      this.checkInDates = new Set(checkIns.filter(c => c.type !== 'pre').map(c => c.date))
      // 预打卡日期（type:'pre' 的未来记录）
      this.preCheckInDates = new Set(checkIns.filter(c => c.type === 'pre').map(c => c.date))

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

      const _coverSeed = plan.cover || plan.img || DEFAULT_COVER_SEED
      this.setData({
        plan,
        checkIns,
        notes,
        stats,
        currentYear,
        currentMonth,
        coverUrl: '',
        coverFailed: false
      })

      // cloud:// 在渲染层不被自动转换，需 getTempFileURL 转成 https 后再渲染封面
      resolveCovers([_coverSeed]).then(map => {
        this.setData({ coverUrl: map[_coverSeed] || getCover(_coverSeed) })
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

    // 计算累计天数（只统计今天及以前、非预打卡的记录，与列表页/统计口径一致）
    const total = checkIns.filter(c => c.date && c.date <= today && c.type !== 'pre').length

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
        return (plan.frequency.days || []).includes(dayOfWeek)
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
    const plan = this.data.plan

    const calendarDays = []

    // 填充前面的空白
    for (let i = 0; i < firstDay; i++) {
      calendarDays.push({ day: '', date: '', empty: true, isToday: false, checked: false, missed: false, pre: false })
    }

    // 填充日期
    for (let day = 1; day <= daysInMonth; day++) {
      const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      const isToday = date === today
      const checked = this.checkInDates ? this.checkInDates.has(date) : false
      const pre = this.preCheckInDates ? this.preCheckInDates.has(date) : false
      const dateTime = new Date(date).getTime()
      const future = dateTime > todayTime
      const isPast = dateTime < todayTime

      // 打卡强度分层：前10天 lvl1（浅），11-20 lvl2（中），其余满色
      let level = 0
      if (checked) {
        if (day <= 10) level = 1
        else if (day <= 20) level = 2
        else level = 0
      }

      // 漏打卡：过去日期、计划周期内、计划日、未打卡
      let missed = false
      if (isPast && !checked && !isToday && plan && plan.period) {
        const inPeriod = !plan.period.start || (date >= plan.period.start && (!plan.period.end || date <= plan.period.end))
        if (inPeriod && this.shouldCheckIn(plan, new Date(date))) {
          missed = true
        }
      }

      calendarDays.push({
        day,
        date,
        empty: false,
        isToday,
        checked,
        level,
        future,
        pre,
        missed,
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

  // 生成趋势图数据（近 30 天真实完成度：计划日已打卡=100，计划日未打卡=0，非计划日留空）
  generateTrendData: function () {
    const { plan, checkIns } = this.data
    const trendData = []
    const checkinSet = new Set((checkIns || []).map(c => c.date))
    const today = new Date(dateUtil.getToday())

    for (let i = 29; i >= 0; i--) {
      const d = new Date(today)
      d.setDate(d.getDate() - i)
      const dateStr = dateUtil.formatDate(d)
      const planDay = plan ? this.shouldCheckIn(plan, d) : true
      let value = -1 // 非计划日
      if (planDay) value = checkinSet.has(dateStr) ? 100 : 0
      trendData.push({
        value,
        skip: value < 0,
        height: value >= 0 ? Math.max(value, 5) : 0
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
    } else if (diffDays < 0) {
      // 未来日期 → 预打卡
      this.confirmPreCheckin(date)
    }
  },

  // 预打卡：为未来日期提前写入记录（type:'pre'），不计入连续/完成率统计
  confirmPreCheckin: function (date) {
    const { planId, plan } = this.data
    wx.showModal({
      title: '预打卡',
      content: `提前为 ${date} 完成打卡？该日期将标记为「预打卡」`,
      confirmText: '预打卡',
      success: async (res) => {
        if (!res.confirm) return
        try {
          // 不走 checkin 云函数（其固定写“今天”），这里直写 check_ins
          await db.add('check_ins', {
            plan_id: planId,
            date,
            done_tasks: plan && plan.tasks ? plan.tasks.map(t => t.id).filter(Boolean) : [],
            note: '',
            is_makeup: false,
            type: 'pre',
            created_at: new Date()
          })
          wx.showToast({ title: '已预打卡', icon: 'success' })
          this.loadPlanDetail(planId)
        } catch (err) {
          console.error('[preCheckin] error:', err)
          wx.showToast({ title: '预打卡失败', icon: 'none' })
        }
      }
    })
  },

  // 时间轴行点击：待打卡→快速打卡、未来→预打卡、漏打卡→补卡
  onTimelineTap: function (e) {
    const { date, status } = e.currentTarget.dataset
    if (!date) return
    const today = dateUtil.getToday()
    if (status === 'pending') {
      this.quickCheckIn()
    } else if (status === 'future') {
      this.confirmPreCheckin(date)
    } else if (status === 'missed') {
      const diffDays = Math.floor((new Date(today) - new Date(date)) / (1000 * 60 * 60 * 24))
      if (diffDays > 0 && diffDays <= 7) {
        this.setData({ showMakeupModal: true, selectedDate: date, makeupNote: '' })
      } else {
        wx.showToast({ title: '超过补卡时限', icon: 'none' })
      }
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

  // 确认补卡（走 makeup 云函数：7 天内限制 + 每月次数 + 统计更新）
  confirmMakeup: async function () {
    const { planId, selectedDate, makeupNote, plan } = this.data

    try {
      wx.showLoading({ title: '补卡中...' })

      const res = await wx.cloud.callFunction({
        name: 'makeup',
        data: {
          plan_id: planId,
          date: selectedDate,
          done_tasks: (plan.tasks || []).map(t => t.id).filter(Boolean), // 标记所有任务完成
          values: {},
          mood: null,
          note: makeupNote
        }
      })

      wx.hideLoading()

      if (res.result && res.result.success) {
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
      } else {
        wx.showToast({
          title: (res.result && res.result.errMsg) || '补卡失败',
          icon: 'none'
        })
      }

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
      url: `/packageA/pages/plan-edit/plan-edit?id=${this.data.planId}`
    })
  },

  // 打开更换封面弹层（17 张 bean-covers + 随机换一张）
  openCoverPicker: function () {
    const cur = this.data.plan
    const curSeed = cur && (cur.cover || cur.img)
    const _list = COVERS.map(c => Object.assign({}, c, { selected: c.seed === curSeed, img: '' }))
    this.setData({
      showCoverPicker: true,
      coverList: _list
    })

    // cloud:// 在渲染层不被自动转换，需 getTempFileURL 转成 https 后再渲染缩略图
    resolveCovers(COVERS.map(c => c.seed)).then(map => {
      this.setData({
        coverList: _list.map(c => Object.assign({}, c, { img: map[c.seed] || getCover(c.seed) }))
      })
    })
  },

  // 关闭更换封面弹层
  closeCoverPicker: function () {
    this.setData({ showCoverPicker: false })
  },

  // 选择封面
  pickCover: function (e) {
    const seed = e.currentTarget.dataset.seed
    this.saveCover(seed)
  },

  // 随机换一张
  randomCover: function () {
    const cur = this.data.plan
    const curSeed = cur && (cur.cover || cur.img)
    const pool = COVERS.filter(c => c.seed !== curSeed)
    const seed = pool[Math.floor(Math.random() * pool.length)].seed
    this.saveCover(seed)
  },

  // 保存封面并刷新
  saveCover: async function (seed) {
    const { planId } = this.data
    try {
      await db.update('plans', planId, { cover: seed })
      this.setData({ showCoverPicker: false })
      wx.showToast({ title: '封面已更新', icon: 'success' })
      this.loadPlanDetail(planId)
    } catch (err) {
      console.error('[saveCover] error:', err)
      wx.showToast({ title: '更新失败', icon: 'none' })
    }
  },

  // 返回上一页
  goBack: function () {
    wx.navigateBack()
  },

  // 快速打卡（走 checkin 云函数：同日幂等 + 统计/奖励/成就）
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

      const res = await wx.cloud.callFunction({
        name: 'checkin',
        data: {
          plan_id: planId,
          done_tasks: (plan.tasks || []).map(t => t.id).filter(Boolean), // 标记所有任务完成
          values: {},
          mood: '😊',
          note: ''
        }
      })

      wx.hideLoading()

      if (res.result && res.result.success) {
        wx.showToast({
          title: '打卡成功',
          icon: 'success'
        })

        // 奖励 / 成就提示（与首页打卡一致）
        const d = res.result.data
        if (d && d.reward) {
          setTimeout(() => {
            wx.showToast({ title: `🎁 获得 ${d.reward.name} ×${d.reward.amount}`, icon: 'none', duration: 2200 })
          }, 800)
        } else if (d && Array.isArray(d.achievements) && d.achievements.length > 0) {
          const text = d.achievements.map(a => `${a.icon} ${a.name}`).join(' ')
          setTimeout(() => {
            wx.showToast({ title: `🎉 解锁成就：${text}`, icon: 'none', duration: 3000 })
          }, 800)
        }

        // 震动反馈
        wx.vibrateShort()

        // 重新加载数据
        setTimeout(() => {
          this.loadPlanDetail(planId)
        }, 500)
      } else {
        wx.showToast({
          title: (res.result && res.result.errMsg) || '打卡失败',
          icon: 'none'
        })
      }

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