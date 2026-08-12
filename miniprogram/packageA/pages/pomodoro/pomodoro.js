// packageA/pages/pomodoro/pomodoro.js
const db = require('../../../utils/db.js')
const { loadAppearance, themeVars, getBg } = require('../../../utils/theme.js')
Page({
  data: {
    // 外观
    statusBarHeight: 44,
    accentVars: '',
    bgUrl: '',
    // 计时器状态
    isRunning: false,
    isResting: false,
    petMode: 'idle',
    displayTime: '25:00',
    statusText: '准备专注 · 第 1 个',
    currentCycle: 1,

    // 时间配置(分钟)
    focusDuration: 25,
    restDuration: 5,
    longRestDuration: 15,
    cyclesBeforeLongRest: 4,

    // 当前剩余时间(秒)
    remainingTime: 1500, // 25分钟 * 60

    // 关联任务
    linkedTask: null,

    // 弹窗
    showEndModal: false,

    // 进度角度
    progressAngle: 0,

    // 计时器ID
    timerId: null,

    // 任务选择器
    showTaskPicker: false,
    pendingPlans: [],
    pickerSelectedPlan: null,
    pickerSelectedTask: null
  },

  onLoad: function (options) {
    const { statusBarHeight } = wx.getSystemInfoSync()
    this.setData({ statusBarHeight: statusBarHeight || 44 })
    this.applyAppearance()
    // 从本地存储加载设置
    this.loadSettings()

    // 计算初始进度
    this.calculateProgress()
  },

  onShow: function () {
    // 页面显示时刷新外观
    this.applyAppearance()
    // ⚠️ 不在 onShow 里调 loadSettings：那会把进行中的 remainingTime 重置回满格，
    // 导致切页（去设置/任务页再回来）时专注进度被清零。设置改动在设置页保存后
    // 会写本地存储，下次「重新开始一轮」时自然会读到。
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

  onUnload: function () {
    // 页面卸载时清理计时器
    if (this.data.timerId) {
      clearInterval(this.data.timerId)
    }
  },

  onHide: function () {
    // 页面隐藏（navigateTo 到休息/设置页）时不卸载，专注时长保留在 remainingTime；
    // 这里只做挂起标记，真正的清理在 onUnload。避免「后台每秒 setData」浪费。
  },

  /**
   * 加载设置
   */
  loadSettings: function () {
    const settings = wx.getStorageSync('pomodoro_settings')
    if (settings) {
      const { focusDuration, restDuration, longRestDuration, cyclesBeforeLongRest } = settings

      this.setData({
        focusDuration: focusDuration || 25,
        restDuration: restDuration || 5,
        longRestDuration: longRestDuration || 15,
        cyclesBeforeLongRest: cyclesBeforeLongRest || 4,
        remainingTime: (focusDuration || 25) * 60,
        displayTime: this.formatTime((focusDuration || 25) * 60),
        progressAngle: 0
      }, () => {
        this.calculateProgress()
      })
    } else {
      this.calculateProgress()
    }
  },

  /**
   * 格式化时间
   */
  formatTime: function (seconds) {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  },

  /**
   * 计算进度角度
   */
  calculateProgress: function () {
    const { remainingTime, focusDuration, isResting, restDuration } = this.data
    const totalTime = isResting ? restDuration * 60 : focusDuration * 60
    const elapsed = totalTime - remainingTime
    const progress = elapsed / totalTime
    const progressAngle = progress * 360

    this.setData({
      progressAngle: progressAngle
    })
  },

  /**
   * 切换计时器
   */
  toggleTimer: function () {
    const { isRunning } = this.data

    if (isRunning) {
      // 暂停
      if (this.data.timerId) {
        clearInterval(this.data.timerId)
        this.setData({
          timerId: null,
          isRunning: false,
          petMode: 'idle'
        })
      }
    } else {
      // 开始
      const isResting = this.data.isResting
      this.setData({
        petMode: isResting ? 'idle' : 'knit',
        statusText: isResting ? '休息中' : `专注中 · 第 ${this.data.currentCycle} 个`
      })
      const timerId = setInterval(() => {
        let { remainingTime } = this.data

        if (remainingTime > 0) {
          remainingTime--
          this.setData({
            remainingTime: remainingTime,
            displayTime: this.formatTime(remainingTime)
          })
          this.calculateProgress()
        } else {
          // 计时结束
          this.onTimerComplete()
        }
      }, 1000)

      this.setData({
        isRunning: true,
        timerId: timerId
      })
    }
  },

  /**
   * 计时完成
   */
  onTimerComplete: function () {
    const { isResting, currentCycle } = this.data

    // 清理计时器
    if (this.data.timerId) {
      clearInterval(this.data.timerId)
      this.setData({
        timerId: null,
        isRunning: false
      })
    }

    if (!isResting) {
      // 专注完成
      wx.showToast({
        title: '番茄钟完成!',
        icon: 'success',
        duration: 2000
      })
      this.setData({ petMode: 'happy' })

      // 保存记录
      this.savePomodoroRecord()

      // 跳转到休息页
      setTimeout(() => {
        this.setData({ petMode: 'idle' })
        wx.navigateTo({
          url: `/packageA/pages/pomodoro-rest/pomodoro-rest?cycle=${currentCycle}`
        })
      }, 2000)
    } else {
      // 休息完成
      wx.showToast({
        title: '休息结束!',
        icon: 'success'
      })

      // 开始下一个番茄钟
      this.startNewPomodoro()
    }
  },

  /**
   * 保存番茄钟记录 + 发放毛线帽子奖励（+1，幂等）
   */
  savePomodoroRecord: async function () {
    const { currentCycle, linkedTask } = this.data

    // 获取今日记录
    const today = this.getTodayDate()
    let records = wx.getStorageSync('pomodoro_records') || {}

    if (!records[today]) {
      records[today] = []
    }

    // 添加记录
    records[today].push({
      cycle: currentCycle,
      startTime: new Date().toISOString(),
      duration: this.data.focusDuration,
      task: linkedTask,
      status: 'completed',
      rewardGranted: false
    })

    // 保存到本地
    wx.setStorageSync('pomodoro_records', records)

    // 完成一次专注 → 发放 1 顶毛线帽子（对齐原型 +1）
    this.grantHatReward()
  },

  /**
   * 发放毛线帽子奖励（云数据库 rewards 集合，grant_id 幂等去重）
   */
  async grantHatReward() {
    try {
      const today = this.getTodayDate()
      const grantId = `pomo-${today}-${this.data.currentCycle}`
      const openid = await db.getOpenid()
      // 所有查询都强制 _openid 过滤，避免多用户拿到彼此的奖励记录
      const exists = await db.query('reward_grants', { where: { _openid: openid, grant_id: grantId }, limit: 1 })
      if (exists && exists.length > 0) return

      await db.add('reward_grants', {
        _openid: openid,
        grant_id: grantId,
        type: 'hat',
        amount: 1,
        source: 'pomodoro',
        created_at: db.db.serverDate()
      })

      const list = await db.query('rewards', { where: { _openid: openid }, limit: 1 })
      if (list && list.length > 0) {
        await db.update('rewards', list[0]._id, {
          'totals.hat': db.command.inc(1)
        })
      } else {
        await db.add('rewards', {
          _openid: openid,
          totals: { hat: 1, bear: 0, point: 0, custom: 0 }
        })
      }

      wx.showToast({ title: '获得 1 顶毛线帽子 🧶', icon: 'none' })
    } catch (err) {
      console.error('[grantHatReward] error:', err)
    }
  },

  /**
   * 开始新的番茄钟
   */
  startNewPomodoro: function () {
    const { currentCycle, cyclesBeforeLongRest, focusDuration } = this.data
    const nextCycle = currentCycle + 1

    this.setData({
      isResting: false,
      currentCycle: nextCycle,
      remainingTime: focusDuration * 60,
      displayTime: this.formatTime(focusDuration * 60),
      statusText: `准备专注 · 第 ${nextCycle} 个`,
      progressAngle: 0
    })
  },

  /**
   * 结束番茄钟
   */
  endPomodoro: function () {
    // 显示确认弹窗
    this.setData({
      showEndModal: true
    })
  },

  /**
   * 确认结束
   */
  confirmEnd: function () {
    // 清理计时器
    if (this.data.timerId) {
      clearInterval(this.data.timerId)
    }

    // 土豆（猫）难过一下，再返回上一页
    this.setData({
      showEndModal: false,
      petMode: 'sad'
    })
    setTimeout(() => {
      wx.navigateBack()
    }, 900)
  },

  /**
   * 隐藏确认弹窗
   */
  hideEndModal: function () {
    this.setData({
      showEndModal: false
    })
  },

  /**
   * 阻止事件冒泡
   */
  stopPropagation: function () {},

  /**
   * 选择任务
   */
  selectTask: async function () {
    wx.showLoading({ title: '加载计划...' })
    try {
      const openid = await db.getOpenid()
      let plans
      try {
        plans = await db.query('plans', {
          where: { _openid: openid, status: 'active' },
          orderBy: { created_at: 'desc' },
          limit: 50
        })
      } catch (queryErr) {
        // 可能是集合不存在或索引问题，降级：不排序直接查
        console.warn('[selectTask] query with orderBy failed, retrying without orderBy:', queryErr)
        plans = await db.query('plans', {
          where: { _openid: openid, status: 'active' },
          limit: 50
        })
      }
      wx.hideLoading()

      if (!plans || plans.length === 0) {
        wx.showToast({ title: '暂无可用计划', icon: 'none' })
        return
      }

      this.setData({
        pendingPlans: plans,
        showTaskPicker: true,
        pickerSelectedPlan: plans[0],
        pickerSelectedTask: null
      })
    } catch (err) {
      wx.hideLoading()
      console.error('[selectTask] error:', err)
      wx.showToast({ title: '加载失败: ' + (err.errMsg || err.message || '未知错误'), icon: 'none' })
    }
  },

  /**
   * 选择计划（任务选择器内）
   */
  onPickerPlanSelect: function (e) {
    const index = e.currentTarget.dataset.index
    const plan = this.data.pendingPlans[index]
    this.setData({
      pickerSelectedPlan: plan,
      pickerSelectedTask: null
    })
  },

  /**
   * 选择任务（任务选择器内）
   */
  onPickerTaskSelect: function (e) {
    const index = e.currentTarget.dataset.index
    const tasks = this.data.pickerSelectedPlan.tasks || []
    const task = tasks[index]
    this.setData({ pickerSelectedTask: task })
  },

  /**
   * 确认任务选择
   */
  confirmTaskSelection: function () {
    const { pickerSelectedPlan, pickerSelectedTask } = this.data
    if (!pickerSelectedTask) {
      wx.showToast({ title: '请选择一个任务', icon: 'none' })
      return
    }
    this.setData({
      linkedTask: {
        planId: pickerSelectedPlan._id || pickerSelectedPlan.id,
        planName: pickerSelectedPlan.name,
        taskId: pickerSelectedTask.id,
        // 兼容新老任务 schema：优先 name，回退 title
        name: pickerSelectedTask.name != null ? pickerSelectedTask.name : (pickerSelectedTask.title || '')
      },
      showTaskPicker: false,
      pickerSelectedPlan: null,
      pickerSelectedTask: null
    })
  },

  /**
   * 隐藏任务选择器
   */
  hideTaskPicker: function () {
    this.setData({
      showTaskPicker: false,
      pickerSelectedPlan: null,
      pickerSelectedTask: null
    })
  },

  /**
   * 返回上一页
   */
  goBack: function () {
    if (this.data.isRunning) {
      // 如果正在计时,提示用户
      wx.showModal({
        title: '提示',
        content: '番茄钟正在进行中,确定要退出吗?',
        confirmText: '确定',
        cancelText: '取消',
        success: (res) => {
          if (res.confirm) {
            if (this.data.timerId) {
              clearInterval(this.data.timerId)
            }
            wx.navigateBack()
          }
        }
      })
    } else {
      wx.navigateBack()
    }
  },

  /**
   * 跳转到设置页
   */
  goToSettings: function () {
    wx.navigateTo({
      url: '/packageA/pages/pomodoro-settings/pomodoro-settings'
    })
  },

  /**
   * 跳转到统计页
   */
  goToStats: function () {
    wx.navigateTo({
      url: '/packageA/pages/pomodoro-stats/pomodoro-stats'
    })
  },

  /**
   * 跳转到休息页
   */
  goToRest: function () {
    const { currentCycle } = this.data
    wx.navigateTo({
      url: `/packageA/pages/pomodoro-rest/pomodoro-rest?cycle=${currentCycle}`
    })
  },

  /**
   * 获取今日日期
   */
  getTodayDate: function () {
    const now = new Date()
    const year = now.getFullYear()
    const month = (now.getMonth() + 1).toString().padStart(2, '0')
    const day = now.getDate().toString().padStart(2, '0')
    return `${year}-${month}-${day}`
  }
})