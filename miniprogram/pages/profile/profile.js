// pages/profile/profile.js
const db = require('../../utils/db.js')
const { voiceBehavior } = require('../../utils/voice')
const {
  loadAppearance,
  saveAppearance,
  themeVars,
  getBg,
  getMorandiTheme,
  MORANDI_THEMES,
  BGS,
  AVATARS,
  avatarDataUri
} = require('../../utils/theme.js')

Page({
  behaviors: [voiceBehavior],
  /**
   * 页面的初始数据
   */
  data: {
    // 外观（玻璃拟态 + 莫兰迪）
    statusBarHeight: 44,
    accentVars: '',
    bgUrl: '',
    themes: MORANDI_THEMES,
    bgs: BGS,
    avatars: AVATARS.map(a => ({ id: a.id, name: a.name, uri: avatarDataUri(a.id) })),
    selectedTheme: 'sage',
    selectedBg: 'img1',
    selectedAvatar: 'fox',
    avatarUri: '',
    avatarSheetOpen: false,
    // 关于我们
    aboutOpen: false,
    mpName: '',        // 公众号名称（待配置）
    mpId: '',          // 公众号微信号（待配置）
    appVersion: 'v1.4', // 当前版本
    // 版本更新日志（最新在前）
    changelog: [
      {
        version: 'v1.4',
        title: '自律工具升级',
        items: [
          '将"圈子广场"重塑为"我的自习"：仅展示本人创建的私人学习时段',
          '下线公共浏览、加入、邀请、聊天、鼓励、举报等多人互动功能',
          '保留：个人倒计时、个人打卡、个人总结',
          '小程序类目调整为工具/效率类'
        ]
      },
      {
        version: 'v1.3',
        title: '积分与奖励体系',
        items: [
          '新增毛线帽子 / 小熊 / 积分奖励，全站统一发放',
          '连续打卡每满 7 天可获得小熊纪念',
          '积分可兑换补卡券、头像框等装饰（即将上线）'
        ]
      },
      {
        version: 'v1.2',
        title: '成就系统',
        items: [
          '连续打卡 7 天解锁头像替换',
          '连续打卡 14 天解锁自定义头像',
          '连续打卡 30 天解锁成长雷达图'
        ]
      },
      {
        version: 'v1.1',
        title: '学习时段（已下线）',
        items: [
          '原"学习圈子"模块已在 v1.4 改造为纯个人的"我的自习"',
          '不再支持多人房间、邀请、聊天、鼓励点赞等功能'
        ]
      },
      {
        version: 'v1.0',
        title: '首个版本',
        items: [
          '创建学习计划，每日打卡',
          '1v1 同桌互相督促',
          '番茄钟专注计时',
          '成长数据与年度热力图'
        ]
      }
    ],

    // 用户信息
    userInfo: {
      avatar: '',
      nickname: ''
    },
    // 全局统计
    stats: {
      planCount: 0,        // 进行中计划数
      avgCompletion: 0,    // 平均完成率
      totalDays: 0,        // 累计天数
      currentStreak: 0,    // 连续天数
      longestStreak: 0     // 最长连续
    },
    // 热力图数据
    heatMapData: {},
    // 设置
    settings: {
      reminderTime: '21:00',      // 每日提醒时间
      makeupLimit: 3,             // 每月补卡次数
      deskmateReminder: true      // 同桌提醒开关
    },
    // 加载状态
    loading: true,
    // 当前年份
    currentYear: new Date().getFullYear(),

// 头像选择
    showAvatarPicker: false,
    activeCategory: 'man',
    avatarCategories: [
      // 通用人物
      { name: 'man', label: '男生', icon: '👨', list: ['👨', '👦', '🧒', '👶', '🧓', '👴', '🧔', '👱', '👨‍🦰', '👨‍🦱', '👨‍🦳', '👨‍🦲', '🤴', '👸', '👳', '👲', '🧑', '🧑‍🎓', '🧑‍🏫', '🧑‍💻', '🧑‍🎤', '🧑‍🎨', '🧑‍🚀', '🧑‍⚕️', '🧑‍🔧', '🧑‍🍳', '🧑‍🌾', '🧑‍🎮', '🧑‍🎯', '🧑‍🎪', '🧑‍🔬', '🧑‍💼', '🧑‍📷', '🧑‍🎤', '🧑‍🎨', '🧑‍🚀'] },
      // 女生
      { name: 'woman', label: '女生', icon: '👩', list: ['👩', '👧', '🧒', '👶', '🧓', '👵', '👱‍♀️', '👩‍🦰', '👩‍🦱', '👩‍🦳', '👩‍🦲', '🧕', '👰', '🤰', '🤱', '🧑‍🎓', '🧑‍🏫', '🧑‍💻', '🧑‍🎤', '🧑‍🎨', '🧑‍🚀', '🧑‍⚕️', '🧑‍🔧', '🧑‍🍳', '🧑‍🌾', '🧑‍🎮', '🧑‍🎯', '🧑‍🎪', '🧑‍🔬', '🧑‍💼', '🧑‍📷', '💁', '💁‍♀️', '💆', '💆‍♀️', '🧖', '🧖‍♀️', '💃', '🕺', '👯', '👯‍♀️'] },
      // 职业角色
      { name: 'role', label: '职业', icon: '🧑‍💼', list: ['👮', '👮‍♀️', '👷', '👷‍♀️', '💂', '💂‍♀️', '🕵️', '🕵️‍♀️', '👩‍⚕️', '👨‍⚕️', '👩‍🌾', '👨‍🌾', '👩‍🍳', '👨‍🍳', '👩‍🎓', '👨‍🎓', '👩‍🏫', '👨‍🏫', '👩‍🏭', '👨‍🏭', '👩‍💻', '👨‍💻', '👩‍💼', '👨‍💼', '👩‍🔧', '👨‍🔧', '👩‍🔬', '👨‍🔬', '👩‍🎤', '👨‍🎤', '👩‍🎨', '👨‍🎨', '👩‍✈️', '👨‍✈️', '👩‍🚀', '👨‍🚀', '👩‍⚖️', '👨‍⚖️', '🧙', '🧙‍♀️', '🧚', '🧚‍♀️', '🧛', '🧛‍♀️', '🦸', '🦸‍♀️', '🦹', '🦹‍♀️'] },
      // 表情动作
      { name: 'face', label: '表情', icon: '😊', list: ['😊', '😄', '😎', '🤩', '😍', '🥰', '😌', '🤗', '🤔', '😏', '😇', '🤓', '🧐', '🤨', '😋', '😛', '😜', '🤪', '😝', '🤑', '🤠', '🥳', '🥸', '🤡', '😈', '👿', '👹', '👺', '💪', '👍', '👏', '🙌', '🤝', '🫶', '🤲', '🙏', '👋', '✌️', '🤞', '🤟', '✊', '👊', '🤛', '🤜', '👀', '👁️', '🧠', '🫀', '🦷', '👄', '💋'] }
    ],
    activeAvatarList: ['👨', '👦', '🧒', '👶', '🧓', '👴', '🧔', '👱', '👨‍🦰', '👨‍🦱', '👨‍🦳', '👨‍🦲', '🤴', '👸', '👳', '👲', '🧑', '🧑‍🎓', '🧑‍🏫', '🧑‍💻', '🧑‍🎤', '🧑‍🎨', '🧑‍🚀', '🧑‍⚕️', '🧑‍🔧', '🧑‍🍳', '🧑‍🌾', '🧑‍🎮', '🧑‍🎯', '🧑‍🎪', '🧑‍🔬', '🧑‍💼', '🧑‍📷', '🧑‍🎤', '🧑‍🎨', '🧑‍🚀'],

    // 头像选择模式: 'list' | 'custom'
    avatarMode: 'list',

    // 捏合头像选项
    customOptions: {
      gender:   ['👨', '👩', '🧑', '👦', '👧', '🧓'],
      hair:     ['🦰', '🦱', '🦳', '🦲', '🚫', '🎩'],
      face:     ['😊', '😎', '🤓', '😏', '🤩', '😂'],
      accessory:['🚫', '👓', '🕶️', '🎓', '👑', '🎧']
    },
    customAvatar: {
      gender: '👨',
      hair: '🦰',
      face: '😊',
      accessory: '🚫',
      label: '我'
    },

    // 昵称编辑
    showNicknameModal: false,
    nicknameInput: '',

    // 奖励汇总
    rewardTotals: { hat: 0, bear: 0, point: 0, custom: 0 },
    voiceRecording: false,
    voiceProcessing: false,
    themeMode: 'light',
    achievements: {}
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad: function (options) {
    const { statusBarHeight } = wx.getSystemInfoSync()
    this.setData({ statusBarHeight: statusBarHeight || 44 })
    this.applyAppearance()
    this.loadUserData()
  },

  /**
   * 生命周期函数--监听页面显示
   */
  onShow: function () {
    this.applyAppearance()
    this.loadUserData()
    // 同步自定义 tabBar 选中态（官方推荐：组件自身 pageLifetimes.show 在切换时不可靠）
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 4 })
    }
  },

  /**
   * 应用外观：主题色（内联 CSS 变量）+ 背景 + 头像
   */
  applyAppearance: function () {
    const app = getApp()
    const a = (app.globalData && app.globalData.appearance) || loadAppearance()
    const accent = getMorandiTheme(a.theme).accent
    this.setData({
      accentVars: themeVars(a.theme),
      bgUrl: getBg(a.bg),
      selectedTheme: a.theme,
      selectedBg: a.bg,
      selectedAvatar: a.avatar,
      avatarUri: avatarDataUri(a.avatar, accent),
      avatars: AVATARS.map(x => ({ id: x.id, name: x.name, uri: avatarDataUri(x.id, accent) }))
    })
  },

  /* ---------- 主题色 / 背景 / 头像（原型"我的"页外观定制） ---------- */
  onThemeSelect: function (e) {
    const id = e.currentTarget.dataset.id
    saveAppearance({ theme: id })
    const app = getApp()
    if (app.globalData) app.globalData.appearance = loadAppearance()
    this.applyAppearance()
    wx.showToast({ title: '已切换主题色', icon: 'none' })
  },

  onBgSelect: function (e) {
    const id = e.currentTarget.dataset.id
    saveAppearance({ bg: id })
    const app = getApp()
    if (app.globalData) app.globalData.appearance = loadAppearance()
    this.applyAppearance()
    wx.showToast({ title: '已切换背景', icon: 'none' })
  },

  openAvatarSheet: function () {
    this.setData({ avatarSheetOpen: true })
  },

  closeAvatarSheet: function () {
    this.setData({ avatarSheetOpen: false })
  },

  onPickAvatar: async function (e) {
    const id = e.currentTarget.dataset.id
    saveAppearance({ avatar: id })
    const app = getApp()
    if (app.globalData) app.globalData.appearance = loadAppearance()
    this.applyAppearance()
    this.setData({ avatarSheetOpen: false })
    wx.showToast({ title: '已更换头像', icon: 'none' })
  },

  /**
   * 加载用户数据
   */
  async loadUserData() {
    try {
      this.setData({ loading: true })

      // 获取用户信息
      const app = getApp()
      const openid = app.globalData.openid

      if (!openid) {
        // 如果 openid 还没获取到，等待
        await this.waitForOpenid()
      }

      // 并行加载数据（不用数组解构，避免开发者工具 es6→es5 编译时依赖 @swc/runtime 外部 helper）
      const results = await Promise.all([
        this.loadUserStats(),
        this.loadPlanStats(),
        this.loadUserSettings(),
        this.loadUserProfile(),
        this.loadRewards()
      ])
      const userStats = results[0]
      const planStats = results[1]
      const userSettings = results[2]
      const userProfile = results[3]
      const rewardData = results[4]

      this.setData({
        loading: false,
        ...userStats,
        ...planStats,
        settings: userSettings,
        userInfo: {
          ...this.data.userInfo,
          ...userProfile
        },
        rewardTotals: rewardData
      })
    } catch (err) {
      console.error('[loadUserData] error:', err)
      this.setData({ loading: false })
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
    }
  },

  /**
   * 等待 openid
   */
  waitForOpenid() {
    return new Promise((resolve) => {
      const app = getApp()
      const checkOpenid = () => {
        if (app.globalData.openid) {
          resolve()
        } else {
          setTimeout(checkOpenid, 100)
        }
      }
      checkOpenid()
    })
  },

  /**
   * 加载用户统计数据
   */
  async loadUserStats() {
    try {
      const app = getApp()
      const openid = app.globalData.openid

      if (!openid) {
        return { stats: this.data.stats, heatMapData: {} }
      }

      // 从 stats 集合获取用户统计
      const statsRes = await db.query('stats', {
        where: {
          _openid: openid
        },
        limit: 1
      })

      if (statsRes.length > 0) {
        const statData = statsRes[0]

// 获取热力图数据
        const heatMapData = statData.year_heatmap || {}
        // 获取成就数据
        const achievements = statData.achievements || {}

        return {
          stats: {
            planCount: this.data.stats.planCount,
            avgCompletion: this.data.stats.avgCompletion,
            totalDays: statData.total_days || 0,
            currentStreak: statData.current_streak || 0,
            longestStreak: statData.longest_streak || 0,
            level: Math.min(12, Math.floor((statData.total_days || 0) / 7) + 1)
          },
          achievements: achievements,
          heatMapData: heatMapData,
          userInfo: {
            avatar: '', // 从微信获取
            nickname: '' // 从微信获取
          }
        }
      } else {
        return { stats: this.data.stats, heatMapData: {} }
      }
    } catch (err) {
      console.error('[loadUserStats] error:', err)
      return { stats: this.data.stats, heatMapData: {} }
    }
  },

  /**
   * 加载计划统计数据
   */
  async loadPlanStats() {
    try {
      const app = getApp()
      const openid = app.globalData.openid

      if (!openid) {
        return { stats: this.data.stats }
      }

      // 获取所有进行中的计划
      const plansRes = await db.query('plans', {
        where: {
          _openid: openid,
          status: 'active'
        },
        limit: 100
      })

      const activePlans = plansRes

      // 计算平均完成率
      let avgCompletion = 0
      if (activePlans.length > 0) {
        // 需要从每个计划的打卡记录计算完成率
        // 简化处理：这里使用计划列表中的完成率（如果有）
        // 实际应该从 check_ins 集合计算
        const completionRates = activePlans.map(plan => {
          // 如果计划有 completion_rate 字段，使用它
          // 否则计算（已完成天数 / 总天数）
          return plan.completion_rate || 0
        })

        avgCompletion = Math.round(
          completionRates.reduce((sum, rate) => sum + rate, 0) / completionRates.length
        )
      }

      return {
        stats: {
          ...this.data.stats,
          planCount: activePlans.length,
          avgCompletion: avgCompletion
        }
      }
    } catch (err) {
      console.error('[loadPlanStats] error:', err)
      return { stats: this.data.stats }
    }
  },

  /**
   * 加载用户设置
   */
  async loadUserSettings() {
    try {
      const app = getApp()
      const openid = app.globalData.openid

      if (!openid) {
        return this.data.settings
      }

      // 从 user_settings 集合获取用户设置（如果不存在，使用默认值）
      const settingsRes = await db.query('user_settings', {
        where: {
          _openid: openid
        },
        limit: 1
      })

      if (settingsRes.length > 0) {
        return settingsRes[0]
      } else {
        // 返回默认设置
        return this.data.settings
      }
    } catch (err) {
      console.error('[loadUserSettings] error:', err)
      return this.data.settings
    }
  },

  /**
   * 加载奖励汇总
   */
  async loadRewards() {
    try {
      const app = getApp()
      const openid = app.globalData.openid
      if (!openid) return this.data.rewardTotals
      const res = await db.query('rewards', { where: { _openid: openid }, limit: 1 })
      if (res && res.length > 0) {
        return Object.assign({}, this.data.rewardTotals, res[0].totals || {})
      }
    } catch (err) {
      if (!db.isCollectionNotExist(err)) console.error('[loadRewards] error:', err)
    }
    return this.data.rewardTotals
  },

  /**
   * 加载用户资料（头像、昵称）
   */
  async loadUserProfile() {
    try {
      const app = getApp()
      const openid = app.globalData.openid
      if (!openid) return {}

      const profileRes = await db.query('user_profiles', {
        where: { _openid: openid },
        limit: 1
      })

      if (profileRes.length > 0) {
        const p = profileRes[0]
        return { avatar: p.avatar || '', nickname: p.nickname || '' }
      }
      return {}
    } catch (err) {
      console.error('[loadUserProfile] error:', err)
      return {}
    }
  },

  /**
   * 点击头像
   */
  onAvatarTap: function () {
    const achievements = this.data.achievements || {}
    if (!achievements.avatar_replace) {
      wx.showToast({ title: '继续打卡 7 天解锁头像替换', icon: 'none' })
      return
    }
    this.setData({ showAvatarPicker: true })
  },

  /**
   * 隐藏头像选择器
   */
  hideAvatarPicker: function () {
    this.setData({ showAvatarPicker: false })
  },

  /**
   * 选择分类
   */
  onCategorySelect: function (e) {
    const name = e.currentTarget.dataset.name
    const cat = this.data.avatarCategories.find(c => c.name === name)
    if (!cat) return
    this.setData({
      activeCategory: name,
      activeAvatarList: cat.list
    })
  },

  /**
   * 切换头像选择模式（列表 / 捏合）
   */
  onAvatarModeChange: function (e) {
    const mode = e.currentTarget.dataset.mode
    if (mode === 'custom') {
      const achievements = this.data.achievements || {}
      if (!achievements.custom_avatar) {
        wx.showToast({ title: '继续打卡 14 天解锁自定义头像', icon: 'none' })
        return
      }
    }
    this.setData({ avatarMode: mode })
  },

  /**
   * 捏合模式：选某一部位
   */
  onCustomPartSelect: function (e) {
    const { part, value } = e.currentTarget.dataset
    this.setData({
      [`customAvatar.${part}`]: value
    })
  },

  /**
   * 捏合模式：随机
   */
  onCustomRandomize: function () {
    const opts = this.data.customOptions
    const pick = arr => arr[Math.floor(Math.random() * arr.length)]
    this.setData({
      customAvatar: {
        gender: pick(opts.gender),
        hair: pick(opts.hair),
        face: pick(opts.face),
        accessory: pick(opts.accessory),
        label: '随机组合'
      }
    })
  },

  /**
   * 捏合模式：保存
   */
  onCustomSave: async function () {
    const { customAvatar } = this.data
    // 用 | 拼成单一字符串作为存储值
    const avatarStr = `${customAvatar.gender}|${customAvatar.hair}|${customAvatar.face}|${customAvatar.accessory}`
    this.setData({
      'userInfo.avatar': avatarStr,
      showAvatarPicker: false
    })
    await this.saveUserProfile({
      avatar: avatarStr,
      customAvatar: customAvatar
    })
  },

  /**
   * 选择头像
   */
  onAvatarSelect: async function (e) {
    const avatar = e.currentTarget.dataset.avatar
    const { userInfo } = this.data

    this.setData({
      userInfo: { ...userInfo, avatar },
      showAvatarPicker: false
    })

    // 保存到云端
    await this.saveUserProfile({ avatar })
  },

  /**
   * 跳转成长数据
   */
  goToGrowthData() {
    const achievements = this.data.achievements || {}
    if (!achievements.radar_chart) {
      wx.showToast({ title: '继续打卡 30 天解锁成长数据', icon: 'none' })
      return
    }
    wx.navigateTo({ url: '/packageA/pages/growth-data/growth-data' })
  },

  /**
   * 点击昵称
   */
  onNicknameTap: function () {
    this.setData({
      showNicknameModal: true,
      nicknameInput: this.data.userInfo.nickname || ''
    })
  },

  /**
   * 隐藏昵称编辑
   */
  hideNicknameModal: function () {
    this.setData({ showNicknameModal: false })
  },

  /**
   * 输入昵称
   */
  onNicknameInput: function (e) {
    this.setData({ nicknameInput: e.detail.value })
  },

  /**
   * 确认昵称
   */
  confirmNickname: async function () {
    const nickname = this.data.nicknameInput.trim()
    if (!nickname) {
      wx.showToast({ title: '昵称不能为空', icon: 'none' })
      return
    }

    const { userInfo } = this.data
    this.setData({
      userInfo: { ...userInfo, nickname },
      showNicknameModal: false
    })

    await this.saveUserProfile({ nickname })
  },

  /**
   * 保存用户资料到云端
   */
  async saveUserProfile(fields) {
    try {
      const app = getApp()
      const openid = app.globalData.openid
      if (!openid) return

      // 查询或创建 user_profiles 记录
      const profileRes = await db.query('user_profiles', {
        where: { _openid: openid },
        limit: 1
      })

      if (profileRes.length > 0) {
        await db.update('user_profiles', profileRes[0]._id, {
          ...fields,
          updated_at: new Date()
        })
      } else {
        await db.add('user_profiles', {
          ...this.data.userInfo,
          ...fields,
          _openid: openid,
          created_at: new Date(),
          updated_at: new Date()
        })
      }

      wx.showToast({ title: '保存成功', icon: 'success' })
    } catch (err) {
      console.error('[saveUserProfile] error:', err)
      wx.showToast({ title: '保存失败', icon: 'none' })
    }
  },

  /**
   * 阻止事件冒泡
   */
  stopPropagation: function () {},

  /**
   * 设置每日提醒时间
   */
  async setReminderTime() {
    try {
      const { reminderTime } = this.data.settings

      // 使用时间选择器
      const res = await new Promise((resolve, reject) => {
        wx.showActionSheet({
          itemList: ['21:00', '20:00', '22:00', '关闭提醒'],
          success: (res) => {
            resolve(res.tapIndex)
          },
          fail: (err) => {
            reject(err)
          }
        })
      })

      let newTime = ''
      switch (res) {
        case 0:
          newTime = '21:00'
          break
        case 1:
          newTime = '20:00'
          break
        case 2:
          newTime = '22:00'
          break
        case 3:
          newTime = '关闭'
          break
      }

      // 更新设置
      await this.updateSettings({ reminderTime: newTime })

      wx.showToast({
        title: '设置成功',
        icon: 'success'
      })
    } catch (err) {
      if (err.errMsg !== 'showActionSheet:fail cancel') {
        console.error('[setReminderTime] error:', err)
      }
    }
  },

  /**
   * 设置每月补卡次数
   */
  async setMakeupLimit() {
    try {
      const { makeupLimit } = this.data.settings

      const res = await new Promise((resolve, reject) => {
        wx.showActionSheet({
          itemList: ['3 次', '2 次', '4 次', '5 次'],
          success: (res) => {
            resolve(res.tapIndex)
          },
          fail: (err) => {
            reject(err)
          }
        })
      })

      let newLimit = 3
      switch (res) {
        case 0:
          newLimit = 3
          break
        case 1:
          newLimit = 2
          break
        case 2:
          newLimit = 4
          break
        case 3:
          newLimit = 5
          break
      }

      await this.updateSettings({ makeupLimit: newLimit })

      wx.showToast({
        title: '设置成功',
        icon: 'success'
      })
    } catch (err) {
      if (err.errMsg !== 'showActionSheet:fail cancel') {
        console.error('[setMakeupLimit] error:', err)
      }
    }
  },

  /**
   * 切换同桌提醒开关
   */
  async toggleDeskmateReminder(e) {
    const value = e.detail.value

    await this.updateSettings({ deskmateReminder: value })
  },

  /**
   * 更新设置
   */
  async updateSettings(newSettings) {
    try {
      const app = getApp()
      const openid = app.globalData.openid

      if (!openid) {
        throw new Error('用户未登录')
      }

      // 查询是否已有设置记录
      const settingsRes = await db.query('user_settings', {
        where: {
          _openid: openid
        },
        limit: 1
      })

      if (settingsRes.length > 0) {
        // 更新
        await db.update('user_settings', settingsRes[0]._id, {
          ...newSettings,
          updated_at: db.serverDate()
        })
      } else {
        // 创建
        await db.add('user_settings', {
          ...this.data.settings,
          ...newSettings,
          created_at: db.serverDate(),
          updated_at: db.serverDate()
        })
      }

      // 更新本地数据
      this.setData({
        settings: {
          ...this.data.settings,
          ...newSettings
        }
      })
    } catch (err) {
      console.error('[updateSettings] error:', err)
      throw err
    }
  },

  /**
   * 导出数据（P1 功能）
   */
  exportData() {
    wx.showModal({
      title: '提示',
      content: '数据导出功能开发中，敬请期待',
      showCancel: false
    })
  },

  /**
   * 使用帮助
   */
  showHelp() {
    wx.showToast({ title: '点击底部 + 新建计划或开始番茄钟，卡片可直接打卡', icon: 'none' })
  },

  /**
   * 关于我们
   */
  showAbout() {
    this.setData({ aboutOpen: true })
  },

  /**
   * 关闭关于我们弹层
   */
  closeAbout() {
    this.setData({ aboutOpen: false })
  },

  /**
   * 热力图日期点击
   */
  onHeatMapDateTap(e) {
    const { date, count } = e.detail

    // 可以显示该日期的详细打卡信息
    if (count > 0) {
      wx.showToast({
        title: `${date} 打卡 ${count} 个计划`,
        icon: 'none'
      })
    }
  }
})