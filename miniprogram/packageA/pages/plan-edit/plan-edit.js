// packageA/pages/plan-edit/plan-edit.js
const db = require('../../../utils/db.js')
const { getTheme, CATEGORY_ICONS, CATEGORY_NAMES, loadAppearance, getMorandiTheme, themeVars, getBg } = require('../../../utils/theme.js')
const dateUtil = require('../../../utils/date.js')

let recorderManager = null
try { recorderManager = wx.getRecorderManager() } catch (e) {}

Page({
  data: {
    // 外观
    statusBarHeight: 44,
    accentVars: '',
    bgUrl: '',
    isEdit: false, // 是否编辑模式
    planId: '', // 编辑时的计划ID

    // 表单数据
    form: {
      name: '',
      category: 'study',
      color: 'orange',
      icon: '📖',
      frequency: { type: 'daily', days: [] },
      time_slot: { preset: 'morning', start: '06:00', end: '12:00' },
      period: { start: '', end: '' },
      tasks: [],
      reward: { enabled: false, type: 'hat', icon: '🧶', name: '毛线帽子', amount: 2 },
      external: null,
      status: 'active'
    },

    // 分类选项
    categories: [
      { label: '📖 学习', value: 'study' },
      { label: '🏃 运动', value: 'sport' },
      { label: '📚 阅读', value: 'read' },
      { label: '✨ 习惯', value: 'habit' }
    ],

    // 主题色选项
    colorOptions: [
      { key: 'orange', label: '🟠 橙色' },
      { key: 'yellow', label: '🟡 黄色' },
      { key: 'blue', label: '🔵 蓝色' },
      { key: 'green', label: '🟢 绿色' },
      { key: 'purple', label: '🟣 紫色' },
      { key: 'red', label: '🔴 红色' }
    ],

    rewardOptions: [
      { type: 'hat', icon: '🧶', name: '毛线帽子' },
      { type: 'bear', icon: '🧸', name: '小熊' },
      { type: 'point', icon: '⭐', name: '积分' },
      { type: 'custom', icon: '🎁', name: '自定义' }
    ],

    // 频率类型选项
    frequencyTypes: [
      { label: '每天', value: 'daily' },
      { label: '每周', value: 'weekly' },
      { label: '自定义', value: 'custom' }
    ],

    // 周几选项
    weekDays: [
      { label: '日', value: 0 },
      { label: '一', value: 1 },
      { label: '二', value: 2 },
      { label: '三', value: 3 },
      { label: '四', value: 4 },
      { label: '五', value: 5 },
      { label: '六', value: 6 }
    ],

    // 每日时段预设
    timePresets: [
      { label: '上午', value: 'morning', start: '06:00', end: '12:00' },
      { label: '下午', value: 'afternoon', start: '13:00', end: '18:00' },
      { label: '晚上', value: 'evening', start: '18:00', end: '23:00' },
      { label: '自定义', value: 'custom', start: '', end: '' }
    ],

    // 预设外部小程序列表
    externalApps: [
      { appId: 'wx59c7875e4c04e587', name: '百词斩', icon: '📚' },
      { appId: 'wx5a5a53e1d45c2318', name: '扇贝单词', icon: '📖' },
      { appId: 'wx4b7c0c3c4b5a4b5a', name: 'Keep', icon: '🏃' },
      { appId: 'wx5b5c3d4e5f6a7b8c', name: '网易云课堂', icon: '💻' }
    ],

    showExternalPicker: false, // 是否显示外部小程序选择器

    // 语音输入状态
    voiceRecording: false,
    voiceProcessing: false,
    voiceTarget: '', // 'name' | 'task'

    // 时长摘要
    durationText: '共 6 小时 / 天',

    // 任务临时输入
    newTask: {
      title: '',
      numeric: false,
      unit: '',
      target: ''
    }
  },

  onLoad: function (options) {
    const { statusBarHeight } = wx.getSystemInfoSync()
    this.setData({ statusBarHeight: statusBarHeight || 44 })
    this.applyAppearance()
    // 初始化日期
    const today = dateUtil.getToday()
    const nextMonth = dateUtil.addDays(today, 30)
    this.setData({
      'form.period.start': today,
      'form.period.end': nextMonth,
      durationText: this._calcDuration(
        this.data.form.time_slot.start,
        this.data.form.time_slot.end
      )
    })

    // 初始化录音回调
    this.initVoiceRecorder()

    // 如果有 id 参数，说明是编辑模式
    if (options.id) {
      this.setData({
        isEdit: true,
        planId: options.id
      })
      this.loadPlan(options.id)
    }
  },

  // 加载计划详情（编辑模式）
  loadPlan: async function (id) {
    try {
      wx.showLoading({ title: '加载中...' })
      const plan = await db.get('plans', id)

      // 设置表单数据
      const time_slot = plan.time_slot || { preset: 'morning', start: '06:00', end: '12:00' }
      this.setData({
        form: {
          name: plan.name,
          category: plan.category,
          color: plan.color,
          icon: plan.icon || CATEGORY_ICONS[plan.category],
          frequency: plan.frequency || { type: 'daily', days: [] },
          time_slot,
          period: plan.period,
          tasks: plan.tasks || [],
          reward: plan.reward || { enabled: false, type: 'hat', icon: '🧶', name: '毛线帽子', amount: 2 },
          external: plan.external || null,
          status: plan.status || 'active'
        },
        durationText: this._calcDuration(time_slot.start, time_slot.end)
      })

      wx.hideLoading()
    } catch (err) {
      wx.hideLoading()
      console.error('加载计划失败:', err)
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
    }
  },

  // 输入计划名称
  onNameInput: function (e) {
    this.setData({
      'form.name': e.detail.value
    })
  },

  // ====== 语音输入 ======
  onVoiceStart: function (e) {
    if (this.data.voiceProcessing || !recorderManager) return
    const target = e.currentTarget.dataset.target || 'name'
    this.setData({ voiceRecording: true, voiceTarget: target })
    recorderManager.start({
      format: 'mp3', duration: 60000, sampleRate: 16000,
      numberOfChannels: 1, encodeBitRate: 48000,
    })
  },

  onVoiceEnd: function () {
    if (!this.data.voiceRecording) return
    this.setData({ voiceRecording: false })
    recorderManager.stop()
  },

  onVoiceCancel: function () {
    if (this.data.voiceRecording) {
      this.setData({ voiceRecording: false })
      recorderManager.stop()
    }
  },

  async voiceToText(tempFilePath) {
    this.setData({ voiceProcessing: true })
    try {
      const timestamp = Date.now()
      const cloudPath = `voice/${timestamp}.mp3`
      const uploadRes = await wx.cloud.uploadFile({ cloudPath, filePath: tempFilePath })
      if (!uploadRes.fileID) throw new Error('上传失败')
      const funcRes = await wx.cloud.callFunction({
        name: 'speech-to-text', data: { fileID: uploadRes.fileID, format: 'mp3' }
      })
      if (funcRes.result && funcRes.result.success) {
        const text = (funcRes.result.text || '').trim()
        if (!text) { wx.showToast({ title: '未识别到文字', icon: 'none' }); return }
        const targetMap = {
          'task': 'newTask.title',
          'task-unit': 'newTask.unit',
          'task-target': 'newTask.target',
          'reward-name': 'form.reward.name',
          'reward-amount': 'form.reward.amount',
          'name': 'form.name'
        }
        const key = targetMap[this.data.voiceTarget] || 'form.name'
        const val = key.endsWith('.amount') || key.endsWith('.target') ? parseInt(text, 10) || 0 : text.slice(0, 20)
        this.setData({ [key]: val })
        wx.showToast({ title: '已填入', icon: 'success' })
      } else {
        wx.showToast({ title: funcRes.result?.error || '识别失败', icon: 'none' })
      }
    } catch (err) {
      console.error('[voiceToText] error:', err)
      wx.showToast({ title: err.errMsg || '识别失败', icon: 'none' })
    } finally {
      this.setData({ voiceProcessing: false })
    }
  },

  // 初始化录音回调
  initVoiceRecorder: function () {
    if (!recorderManager) return
    const that = this
    recorderManager.onStop((res) => {
      const { tempFilePath, duration } = res
      if (duration < 600) { wx.showToast({ title: '录音太短', icon: 'none' }); return }
      that.voiceToText(tempFilePath)
    })
  },

  // 选择分类
  // 应用外观（主题色 + 背景）
  applyAppearance: function () {
    const app = getApp()
    const a = (app.globalData && app.globalData.appearance) || loadAppearance()
    this.setData({
      accentVars: themeVars(a.theme),
      bgUrl: getBg(a.bg)
    })
  },

  onCategoryChange: function (e) {
    const category = e.currentTarget.dataset.value
    const icon = CATEGORY_ICONS[category]
    this.setData({
      'form.category': category,
      'form.icon': icon
    })
  },

  // 选择主题色
  onColorChange: function (e) {
    const color = e.currentTarget.dataset.key
    this.setData({ 'form.color': color })
  },

  // 选择奖励类型
  onRewardTypeChange: function (e) {
    const option = this.data.rewardOptions.find(item => item.type === e.currentTarget.dataset.type)
    if (!option) return
    this.setData({
      'form.reward.type': option.type,
      'form.reward.icon': option.icon,
      'form.reward.name': option.type === 'custom' ? '' : option.name
    })
  },

  onRewardToggle: function (e) {
    this.setData({ 'form.reward.enabled': e.detail.value })
  },

  onRewardNameInput: function (e) {
    this.setData({ 'form.reward.name': e.detail.value })
  },

  onRewardAmountInput: function (e) {
    this.setData({ 'form.reward.amount': parseInt(e.detail.value, 10) || 0 })
  },

  // 选择频率类型
  onFrequencyTypeChange: function (e) {
    const type = e.currentTarget.dataset.value
    const update = {
      'form.frequency.type': type,
      'form.frequency.days': type === 'daily' ? [] : this.data.form.frequency.days
    }
    // 切回每天时重置时段为默认，避免脏数据
    if (type === 'daily') {
      update['form.time_slot'] = { preset: 'morning', start: '06:00', end: '12:00' }
    }
    this.setData(update)
  },

  // 选择时段预设
  onTimePresetChange: function (e) {
    const preset = e.currentTarget.dataset.value
    const matched = this.data.timePresets.find(p => p.value === preset)
    if (!matched) return

    let start = this.data.form.time_slot.start
    let end = this.data.form.time_slot.end

    // 非自定义时，写入预置的 start/end
    if (preset !== 'custom') {
      start = matched.start
      end = matched.end
    } else {
      // 进入自定义时，若当前 start/end 为空则给个兜底
      if (!start) start = '08:00'
      if (!end) end = '10:00'
    }

    this.setData({
      'form.time_slot.preset': preset,
      'form.time_slot.start': start,
      'form.time_slot.end': end,
      durationText: this._calcDuration(start, end)
    })
  },

  // 选择开始时间
  onStartTimeChange: function (e) {
    const start = e.detail.value
    const end = this.data.form.time_slot.end
    this.setData({
      'form.time_slot.start': start,
      durationText: this._calcDuration(start, end)
    })
  },

  // 选择结束时间
  onEndTimeChange: function (e) {
    const start = this.data.form.time_slot.start
    const end = e.detail.value
    this.setData({
      'form.time_slot.end': end,
      durationText: this._calcDuration(start, end)
    })
  },

  // 计算时长摘要（基于当前 form.time_slot）
  computeDuration: function () {
    return this._calcDuration(
      this.data.form.time_slot.start,
      this.data.form.time_slot.end
    )
  },

  // 内部：计算时长文案
  _calcDuration: function (start, end) {
    if (!start || !end) return ''
    // 不用数组解构，避免开发者工具 es6→es5 编译时依赖 @swc/runtime 外部 helper
    const shm = start.split(':').map(Number)
    const ehm = end.split(':').map(Number)
    const sh = shm[0]
    const sm = shm[1]
    const eh = ehm[0]
    const em = ehm[1]
    const minutes = (eh * 60 + em) - (sh * 60 + sm)
    if (minutes <= 0) return ''
    const hours = Math.floor(minutes / 60)
    const rest = minutes % 60
    if (hours === 0) return `共 ${rest} 分钟 / 天`
    if (rest === 0) return `共 ${hours} 小时 / 天`
    return `共 ${hours} 小时 ${rest} 分钟 / 天`
  },

  // 选择周几
  onWeekDayChange: function (e) {
    const day = e.currentTarget.dataset.value
    let days = this.data.form.frequency.days.slice()

    if (days.includes(day)) {
      days = days.filter(d => d !== day)
    } else {
      days.push(day)
    }

    this.setData({
      'form.frequency.days': days.sort()
    })
  },

  // 选择开始日期
  onStartDateChange: function (e) {
    this.setData({
      'form.period.start': e.detail.value
    })
  },

  // 选择结束日期
  onEndDateChange: function (e) {
    this.setData({
      'form.period.end': e.detail.value
    })
  },

  // 输入任务标题
  onTaskTitleInput: function (e) {
    this.setData({
      'newTask.title': e.detail.value
    })
  },

  // 切换任务数值类型
  onTaskNumericChange: function (e) {
    this.setData({
      'newTask.numeric': e.detail.value
    })
  },

  // 输入任务单位
  onTaskUnitInput: function (e) {
    this.setData({
      'newTask.unit': e.detail.value
    })
  },

  // 输入任务目标值
  onTaskTargetInput: function (e) {
    this.setData({
      'newTask.target': e.detail.value
    })
  },

  // 添加任务
  addTask: function () {
    const { title, numeric, unit, target } = this.data.newTask

    if (!title || title.trim() === '') {
      wx.showToast({
        title: '请输入任务名称',
        icon: 'none'
      })
      return
    }

    const task = {
      id: 't_' + Date.now(),
      title: title.trim(),
      // 与今日页/详情页约定一致：name+type 为通用字段，title/numeric 兼容本页表单渲染
      name: title.trim(),
      type: numeric ? 'number' : 'boolean',
      numeric: numeric,
      unit: numeric ? unit : '',
      target: numeric ? parseInt(target) || 0 : 0
    }

    const tasks = this.data.form.tasks.slice()
    tasks.push(task)

    this.setData({
      'form.tasks': tasks,
      newTask: {
        title: '',
        numeric: false,
        unit: '',
        target: ''
      }
    })
  },

  // 删除任务
  deleteTask: function (e) {
    const index = e.currentTarget.dataset.index
    const tasks = this.data.form.tasks.slice()
    tasks.splice(index, 1)
    this.setData({
      'form.tasks': tasks
    })
  },

  // 显示外部小程序选择器
  showExternalPicker: function () {
    this.setData({
      showExternalPicker: true
    })
  },

  // 隐藏外部小程序选择器
  hideExternalPicker: function () {
    this.setData({
      showExternalPicker: false
    })
  },

  // 拦截弹层内部点击（避免触发遮罩关闭）
  stopPropagation: function () { /* 仅用于 catchtap，阻止冒泡到底层遮罩 */ },

  // 选择外部小程序
  selectExternalApp: function (e) {
    const app = e.currentTarget.dataset.app
    this.setData({
      'form.external': {
        appId: app.appId,
        name: app.name,
        icon: app.icon
      },
      showExternalPicker: false
    })
  },

  // 清除外部小程序
  clearExternal: function () {
    this.setData({
      'form.external': null
    })
  },

  // 表单验证
  validateForm: function () {
    const { name, category, color, frequency, period, tasks } = this.data.form

    if (!name || name.trim() === '') {
      wx.showToast({
        title: '请输入计划名称',
        icon: 'none'
      })
      return false
    }

    if (name.length > 20) {
      wx.showToast({
        title: '计划名称最多20字',
        icon: 'none'
      })
      return false
    }

    if (!category) {
      wx.showToast({
        title: '请选择分类',
        icon: 'none'
      })
      return false
    }

    if (!color) {
      wx.showToast({
        title: '请选择主题色',
        icon: 'none'
      })
      return false
    }

    if (!period.start || !period.end) {
      wx.showToast({
        title: '请选择目标周期',
        icon: 'none'
      })
      return false
    }

    if (new Date(period.end) < new Date(period.start)) {
      wx.showToast({
        title: '结束日期不能早于开始日期',
        icon: 'none'
      })
      return false
    }

    if (frequency.type === 'weekly' && frequency.days.length === 0) {
      wx.showToast({
        title: '请选择打卡日期',
        icon: 'none'
      })
      return false
    }

    // 每日计划的自定义时段校验
    if (frequency.type === 'daily') {
      const ts = this.data.form.time_slot
      if (ts && ts.preset === 'custom') {
        if (!ts.start || !ts.end) {
          wx.showToast({ title: '请选择开始和结束时间', icon: 'none' })
          return false
        }
        if (ts.start === ts.end) {
          wx.showToast({ title: '结束时间需晚于开始时间', icon: 'none' })
          return false
        }
      }
    }

    if (tasks.length === 0) {
      wx.showToast({
        title: '请至少添加一个任务',
        icon: 'none'
      })
      return false
    }

    const reward = this.data.form.reward
    if (reward && reward.enabled && (!reward.name || reward.name.trim() === '' || reward.amount <= 0)) {
      wx.showToast({ title: '请填写有效的奖励名称和数量', icon: 'none' })
      return false
    }

    return true
  },

  // 保存计划
  savePlan: async function () {
    if (!this.validateForm()) {
      return
    }

    try {
      wx.showLoading({ title: '保存中...' })

      const { form, isEdit, planId } = this.data
      const now = new Date()

      const planData = {
        ...form,
        updated_at: now
      }

      if (isEdit) {
        // 编辑模式
        await db.update('plans', planId, planData)
      } else {
        // 新建模式
        planData.created_at = now
        await db.add('plans', planData)
      }

      wx.hideLoading()
      wx.showToast({
        title: '保存成功',
        icon: 'success'
      })

      // 延迟返回，让用户看到成功提示
      setTimeout(() => {
        wx.navigateBack()
      }, 1500)

    } catch (err) {
      wx.hideLoading()
      console.error('保存计划失败:', err)
      wx.showToast({
        title: '保存失败，请重试',
        icon: 'none'
      })
    }
  },

  // 归档计划
  archivePlan: async function () {
    wx.showModal({
      title: '确认归档',
      content: '归档后将不再显示在计划列表中，是否继续？',
      success: async (res) => {
        if (res.confirm) {
          try {
            wx.showLoading({ title: '归档中...' })
            await db.update('plans', this.data.planId, {
              status: 'archived',
              updated_at: new Date()
            })

            wx.hideLoading()
            wx.showToast({
              title: '已归档',
              icon: 'success'
            })

            setTimeout(() => {
              wx.navigateBack()
            }, 1500)

          } catch (err) {
            wx.hideLoading()
            console.error('归档失败:', err)
            wx.showToast({
              title: '归档失败',
              icon: 'none'
            })
          }
        }
      }
    })
  },

  // 返回上一页
  goBack() {
    wx.navigateBack()
  }
})