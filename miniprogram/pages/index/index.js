// pages/index/index.js
const db = require('../../utils/db')
const dateUtil = require('../../utils/date')
const { getTheme, getCategoryHex, hexSoft, loadAppearance, getMorandiTheme, themeVars, getBg, accentGradient, getCover, resolveCovers, CATEGORY_NAMES, DEFAULT_COVER_SEED } = require('../../utils/theme')

Page({
  data: {
    // 页面基础数据
    dateText: '',
    greeting: '',
    loading: true,

    // 外观（玻璃拟态 + 莫兰迪）
    statusBarHeight: 44,
    accentVars: '',
    accentLight: '#D9E2DF',
    accentDeep: '#5E7A66',
    bgUrl: '',

    // 天气（Open-Meteo 免费接口，失败降级 mock）
    weather: { city: '当前位置', desc: '晴', temp: '--', hum: '--', icon: 'sun', mock: false, loading: false },
    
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
      { key: '😊', label: '开心', color: '#D9A05B', bg: 'rgba(217,160,91,.22)' },
      { key: '😌', label: '平静', color: '#7FA87E', bg: 'rgba(127,168,126,.22)' },
      { key: '😐', label: '一般', color: '#9AA2AB', bg: 'rgba(154,162,171,.22)' },
      { key: '😫', label: '疲惫', color: '#C08A9B', bg: 'rgba(192,138,155,.22)' },
      { key: '😢', label: '低落', color: '#8E87A8', bg: 'rgba(142,135,168,.22)' }
    ],
    noteText: '', // 复盘笔记
    submitting: false,
    
    // 同桌状态
    hasDeskmate: false,
    deskmateInfo: null,
    circleText: '和好友互相督促打卡',

    // 奖励反馈
    rewardToast: { show: false, iconKey: 'hat', name: '', amount: 0 },
    rewardTotals: null,

    // 番茄钟数据
    pomoTodayCount: 0,
    pomoStreak: 0,

    // 开发调试工具（默认隐藏，需在控制台或代码里手动打开）
    showDevTools: false
  },

  onLoad: function () {
    const { statusBarHeight } = wx.getSystemInfoSync()
    this.setData({ statusBarHeight: statusBarHeight || 44 })
    this.initPage()
    this.applyAppearance()
  },

  onShow: function () {
    // 每次显示页面时刷新数据
    this.applyAppearance()
    this.fetchWeather()
    this.loadPomoToday()
    this.loadTodayPlans()
    this.loadUserStats()
    this.loadRewards()
    // 同步自定义 tabBar 选中态（官方推荐：组件自身 pageLifetimes.show 在切换时不可靠）
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 0 })
    }
  },

  /**
   * 今日番茄钟数（本地 pomodoro_records）
   */
  loadPomoToday: function () {
    try {
      const today = dateUtil.getToday()
      const records = wx.getStorageSync('pomodoro_records') || {}
      const list = records[today] || []
      this.setData({ pomoTodayCount: list.length })
    } catch (e) {
      this.setData({ pomoTodayCount: 0 })
    }
  },

  /**
   * 应用外观：主题色（内联 CSS 变量）+ 背景图
   */
  applyAppearance: function () {
    const app = getApp()
    const a = (app.globalData && app.globalData.appearance) || loadAppearance()
    const t = getMorandiTheme(a.theme)
    const grad = accentGradient(t.id)
    this.setData({
      accentVars: themeVars(t.id),
      accentLight: grad.light,
      accentDeep: grad.deep,
      bgUrl: getBg(a.bg),
      'weather.mock': false
    })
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

  /* ---------- 天气（Open-Meteo 免费接口，无需 key） ---------- */
  WEATHER_CODES: {
    0: ['晴', 'sun'], 1: ['大致晴朗', 'sun'], 2: ['局部多云', 'cloud-sun'], 3: ['阴', 'cloud'],
    45: ['雾', 'fog'], 48: ['雾凇', 'fog'],
    51: ['毛毛雨', 'drizzle'], 53: ['毛毛雨', 'drizzle'], 55: ['毛毛雨', 'rain'],
    61: ['小雨', 'rain'], 63: ['中雨', 'rain'], 65: ['大雨', 'rain'],
    66: ['冻雨', 'rain'], 67: ['冻雨', 'rain'],
    71: ['小雪', 'snow'], 73: ['中雪', 'snow'], 75: ['大雪', 'snow'], 77: ['雪粒', 'snow'],
    80: ['阵雨', 'rain'], 81: ['阵雨', 'rain'], 82: ['强阵雨', 'rain'],
    85: ['阵雪', 'snow'], 86: ['阵雪', 'snow'],
    95: ['雷阵雨', 'thunder'], 96: ['雷暴冰雹', 'thunder'], 99: ['雷暴冰雹', 'thunder']
  },

  mockWeather: function() {
    this.setData({
      weather: { city: '当前位置', desc: '晴', temp: 28, hum: 45, icon: 'sun', mock: true, loading: false }
    })
  },

  fetchWeather: function() {
    if (this.data.weather.loading) return
    this.setData({ 'weather.loading': true, 'weather.mock': false })
    // 获取用户定位（授权被拒/定位失败时回退北京默认坐标）
    const getPosition = () => new Promise((resolve) => {
      wx.getLocation({
        type: 'wgs84',
        success: (loc) => resolve({ latitude: loc.latitude, longitude: loc.longitude }),
        fail: () => resolve({})
      })
    })
    getPosition().then((pos) => {
      // 通过云函数代理请求 open-meteo：wx.request 受 request 合法域名白名单限制，
      // 而境外域名无法备案加入白名单，云函数服务端请求不受此限制。
      wx.cloud.callFunction({
        name: 'weather',
        data: { latitude: pos.latitude, longitude: pos.longitude },
        success: (res) => {
          const c = res.result && res.result.current
          if (c) {
            const wc = this.WEATHER_CODES[c.weather_code] || ['晴', 'sun']
            this.setData({
              weather: {
                city: (res.result && res.result.city) || '当前位置', desc: wc[0], temp: Math.round(c.temperature_2m),
                hum: Math.round(c.relative_humidity_2m), icon: wc[1], mock: false, loading: false
              }
            })
          } else {
            this.mockWeather()
          }
        },
        fail: () => {
          this.mockWeather()
        }
      })
    })
  },

  /**
   * 计划封面加载失败 → 显示分类色渐变占位
   */
  onCoverError: function(e) {
    const idx = e.currentTarget.dataset.index
    this.setData({ [`plans[${idx}].coverFailed`]: true })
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
          // 任务 id 约定：新数据用落库时的 task.id（t_xxx / t0），老数据无 id 时回退派生 id
          const derivedId = `${plan._id}_task_${index}`
          const taskId = task.id || derivedId
          // 兼容老数据：type/numeric、name/title 两套字段都识别
          const taskType = task.type || (task.numeric ? 'number' : 'boolean')
          // 兼容历史打卡记录（曾用派生 id 写入 done_tasks）
          const isCompleted = doneTasks.includes(taskId) || doneTasks.includes(derivedId)

          // 数值型任务
          let currentValue = 0
          if (taskType === 'number') {
            currentValue = values[taskId] != null ? values[taskId] : (values[derivedId] || 0)
          }

          totalTasks++
          if (isCompleted || (taskType === 'number' && currentValue >= task.target)) {
            completedTasks++
          }

          return {
            id: taskId,
            // 兜底避免 task-row 收到 null 触发 "expected String but get null" 警告
            name: task.name == null ? (task.title == null ? '' : task.title) : task.name,
            type: taskType,
            completed: isCompleted,
            currentValue: currentValue,
            targetValue: task.target || 1,
            unit: task.unit == null ? '' : task.unit
          }
        })

        // 计算颜色警告状态
        const catHex = getCategoryHex(plan.category)
        const statusInfo = this.getPlanStatus(plan, todayCheckin, catHex)

        // 分类色（莫兰迪 CAT_COLOR，用于图标方块底色、border-left、进度条）
        const themeLight = hexSoft(catHex)
        const themeMain = catHex

        const doneCount = taskList.filter(t => t.completed || (t.type === 'number' && t.currentValue >= t.targetValue)).length
        const totalCount = taskList.length

        plansWithTasks.push({
          id: plan._id,
          name: plan.name,
          icon: plan.icon || '📖',
          color: plan.color || '#8CA48F',
          themeLight: themeLight,
          themeMain: themeMain,
          category: plan.category,
          catName: CATEGORY_NAMES[plan.category] || '其他',
          // 分类图标 key（对齐原型 ICONS：study=book/sport=run/read=book2/habit=sparkle/skill/other=edit）
          catKey: ['study','sport','read','habit','skill'].indexOf(plan.category) >= 0 ? plan.category : 'other',
          streak: plan.streak || 0,
          completion: plan.completion || 0,
          external: plan.external || null, // 外部学习 App 入口（如百词斩）
          coverUrl: '', // 先空，setData 后由 resolveCovers 转 https 填充
          coverFailed: false,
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

      // cloud:// 在渲染层不被自动转换，需 getTempFileURL 转成 https 后再渲染封面
      const _coverSeeds = plansWithTasks.map(p => p.cover || p.img || DEFAULT_COVER_SEED)
      resolveCovers(_coverSeeds).then(map => {
        plansWithTasks.forEach((p, i) => { p.coverUrl = map[_coverSeeds[i]] || getCover(_coverSeeds[i]) })
        this.setData({ plans: plansWithTasks })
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
        this.setData({ rewardTotals: Object.assign({ hat: 0, bear: 0, point: 0 }, res[0].totals || {}) })
      } else {
        this.setData({ rewardTotals: { hat: 0, bear: 0, point: 0 } })
      }
    } catch (err) {
      if (!db.isCollectionNotExist(err)) console.error('[loadRewards] error:', err)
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
   * 勾选任务（弹层内，整行点击切换）
   */
  onCheckinTaskChange: function(e) {
    const taskId = e.currentTarget.dataset.taskId
    const tasks = this.data.checkinTasks
    const task = tasks.find(t => t.id === taskId)
    if (task) {
      task.completed = !task.completed
      this.setData({ checkinTasks: tasks })
    }
  },

  /**
   * 数值任务步进（−/＋ 按钮）
   */
  onCheckinStep: function(e) {
    const taskId = e.currentTarget.dataset.taskId
    const delta = Number(e.currentTarget.dataset.delta) || 0
    const tasks = this.data.checkinTasks
    const task = tasks.find(t => t.id === taskId)
    if (task && task.type === 'number') {
      const target = Number(task.targetValue) || 1
      const cur = Number(task.currentValue) || 0
      task.currentValue = Math.max(0, Math.min(cur + delta, target * 2))
      // 数值达到目标 → 自动视为完成
      task.completed = task.currentValue >= target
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
      // 数值达到目标 → 自动视为完成
      task.completed = task.currentValue >= task.targetValue
      this.setData({ checkinTasks: tasks })
    }
  },

  /**
   * 数值输入失焦（去掉多余小数，与原型一致）
   */
  onCheckinNumberBlur: function(e) {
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
    
    // 获取已完成的任务ID（勾选完成 或 数值达到目标）
    const doneTasks = checkinTasks.filter(t => t.completed || (t.type === 'number' && t.currentValue >= t.targetValue)).map(t => t.id)
    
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
    const m = { hat: 'flower', bear: 'bear', point: 'star', custom: 'gift' }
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
      confirmColor: '#8CA48F',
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
      url: `/packageA/pages/plan-detail/plan-detail?id=${planId}`
    })
  },

  /**
   * 跳转到计划列表（「查看全部」）
   */
  goToPlans: function() {
    wx.switchTab({
      url: '/pages/plans/plans'
    })
  },

  /**
   * 跳转到自习页面（原圈子广场）
   */
  goToCircle: function() {
    wx.switchTab({
      url: '/pages/circle-square/circle-square'
    })
  },

  /**
   * 跳转到同桌互督
   */
  goToDeskmate: function() {
    wx.navigateTo({
      url: '/packageA/pages/deskmate/deskmate'
    })
  },

  /**
   * 跳转到番茄钟页面
   */
  goToPomodoro: function() {
    wx.navigateTo({
      url: '/packageA/pages/pomodoro/pomodoro'
    })
  },

  /**
   * 跳转到土豆小屋（点屏幕悬浮土豆进入）
   */
  goToPotatoHouse: function() {
    wx.navigateTo({
      url: '/packageA/pages/potato-house/potato-house'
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
  getPlanStatus: function (plan, todayCheckin, catHex) {
    const normal = catHex || '#8CA48F'
    const ok = { color: '#5FA87E', bg: 'rgba(95,168,126,.18)' }

    if (!plan.period || !plan.period.end) {
      return todayCheckin
        ? { level: 'normal', colorBar: normal, badge: '今日已打卡', badgeClass: 'normal', icon: '✅', pulse: false, badgeColor: ok.color, badgeBg: ok.bg, daysToEnd: null }
        : { level: 'normal', colorBar: normal, badge: '今日未打卡', badgeClass: 'normal', icon: '', pulse: false, badgeColor: normal, badgeBg: hexSoft(normal), daysToEnd: null }
    }

    const daysToEnd = dateUtil.daysFromToday(plan.period.end)

    if (daysToEnd < 0) {
      return {
        level: 'overdue', colorBar: '#F85149', badge: '已过期', badgeClass: 'overdue', icon: '❌', pulse: true,
        badgeColor: '#F85149', badgeBg: 'rgba(248,81,73,.14)', daysToEnd: daysToEnd
      }
    }

    if (todayCheckin) {
      return {
        level: 'normal', colorBar: normal, badge: '今日已打卡', badgeClass: 'normal', icon: '✅', pulse: false,
        badgeColor: ok.color, badgeBg: ok.bg, daysToEnd: daysToEnd
      }
    }

    const today = new Date(dateUtil.getToday())
    const isPlanDay = this.shouldCheckIn(plan, today)

    if (daysToEnd <= 3) {
      return {
        level: isPlanDay ? 'expiring' : 'normal', colorBar: '#FF6B35',
        badge: isPlanDay ? `还剩 ${daysToEnd} 天` : '今日未打卡', badgeClass: 'expiring', icon: '🚨', pulse: isPlanDay,
        badgeColor: isPlanDay ? '#FF6B35' : normal, badgeBg: isPlanDay ? 'rgba(255,107,53,.16)' : hexSoft(normal),
        daysToEnd: daysToEnd
      }
    }

    if (daysToEnd <= 7) {
      return {
        level: isPlanDay ? 'warning' : 'normal', colorBar: '#D9A62E',
        badge: '今日未打卡', badgeClass: 'warning', icon: '⚠️', pulse: false,
        badgeColor: isPlanDay ? '#D9A62E' : normal, badgeBg: isPlanDay ? 'rgba(217,166,46,.18)' : hexSoft(normal),
        daysToEnd: daysToEnd
      }
    }

    return {
      level: 'normal', colorBar: normal, badge: '今日未打卡', badgeClass: 'normal', icon: '', pulse: false,
      badgeColor: normal, badgeBg: hexSoft(normal), daysToEnd: daysToEnd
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
        return (plan.frequency.days || []).includes(dayOfWeek)
      case 'custom':
        return true
      default:
        return true
    }
  },

  /**
   * 下拉刷新
   */
  onPullDownRefresh: async function() {
    await Promise.all([this.loadTodayPlans(), this.loadUserStats()])
    wx.stopPullDownRefresh()
  }
})