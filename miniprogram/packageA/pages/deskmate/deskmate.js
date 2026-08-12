// packageA/pages/deskmate/deskmate.js
const db = require('../../../utils/db')
const { loadAppearance, themeVars, getBg } = require('../../../utils/theme')

Page({
  data: {
    // 外观
    statusBarHeight: 44,
    accentVars: '',
    bgUrl: '',
    // 同桌状态：none(无同桌), inviting(邀请中), pending(待接受), active(已建立)
    deskmateStatus: 'none',
    // 同桌信息
    deskmate: null,
    // 我的统计
    myStats: {
      currentStreak: 0,
      todayCompleted: 0,
      todayTotal: 0
    },
    // 同桌统计
    deskmateStats: {
      currentStreak: 0,
      todayCompleted: 0,
      todayTotal: 0
    },
    // 7天打卡对比
    weekComparison: {
      myWeek: [],
      deskmateWeek: []
    },
    // 点赞状态
    likeStatus: {
      canLike: false,      // 今天是否可以点赞
      hasLiked: false,     // 今天是否已点赞
      receivedLike: false  // 今天是否收到同桌点赞
    },
    // 加载状态
    loading: true,
    // 邀请码
    inviteCode: '',
    // 是否从邀请链接进入
    isFromInvite: false,
    inviterOpenid: '',
    // openid
    openid: ''
  },

  onLoad: function (options) {
    const { statusBarHeight } = wx.getSystemInfoSync()
    this.setData({ statusBarHeight: statusBarHeight || 44 })
    this.applyAppearance()
    // 检查是否从邀请链接进入
    if (options.inviter) {
      this.setData({
        isFromInvite: true,
        inviterOpenid: options.inviter
      })
    }
    this.getOpenidAndLoad()
  },

  onShow: function () {
    this.applyAppearance()
    if (this.data.openid) {
      this.loadDeskmateData()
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

  // 返回
  goBack: function () {
    wx.navigateBack({ delta: 1 })
  },

  /**
   * 获取openid并加载数据
   */
  async getOpenidAndLoad() {
    try {
      const openid = await db.getOpenid()
      this.setData({ openid })
      await this.loadDeskmateData()
    } catch (err) {
      console.error('[getOpenidAndLoad] error:', err)
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
    }
  },

  /**
   * 加载同桌数据
   */
  async loadDeskmateData() {
    this.setData({ loading: true })

    try {
      const { openid, isFromInvite, inviterOpenid } = this.data

      // 如果从邀请链接进入
      if (isFromInvite && inviterOpenid) {
        await this.handleInviteAccept(inviterOpenid)
        return
      }

      // 查询同桌关系
      const deskmatesRes = await db.query('deskmates', {
        where: {
          openids: db.command.all(openid),
          status: db.command.in(['pending', 'active'])
        },
        limit: 1
      })

      if (deskmatesRes.length === 0) {
        // 无同桌
        this.setData({
          deskmateStatus: 'none',
          loading: false
        })
        return
      }

      const deskmateRelation = deskmatesRes[0]
      const deskmateOpenid = deskmateRelation.openids.find(id => id !== openid)

      // 获取同桌的用户信息
      const deskmateInfo = await this.getUserInfo(deskmateOpenid)

      // 获取我的统计
      const myStats = await this.getUserStats(openid)

      // 获取同桌统计
      const deskmateStats = await this.getUserStats(deskmateOpenid)

      // 获取7天对比数据
      const weekComparison = await this.getWeekComparison(openid, deskmateOpenid)

      // 获取点赞状态
      const likeStatus = await this.getLikeStatus(openid, deskmateOpenid)

      this.setData({
        deskmateStatus: deskmateRelation.status,
        deskmate: {
          ...deskmateInfo,
          openid: deskmateOpenid
        },
        deskmateRelation,
        myStats,
        deskmateStats,
        weekComparison,
        likeStatus,
        loading: false
      })
    } catch (err) {
      console.error('[loadDeskmateData] error:', err)
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
      this.setData({ loading: false })
    }
  },

  /**
   * 处理接受邀请
   */
  async handleInviteAccept(inviterOpenid) {
    try {
      const { openid } = this.data

      // 检查自己是否已有同桌
      const existingRes = await db.query('deskmates', {
        where: {
          openids: db.command.all(openid),
          status: db.command.in(['pending', 'active'])
        },
        limit: 1
      })

      if (existingRes.length > 0) {
        wx.showModal({
          title: '提示',
          content: '你已经有同桌了，无法接受此邀请',
          showCancel: false,
          success: () => {
            wx.navigateBack()
          }
        })
        return
      }

      // 检查邀请者是否仍有有效邀请
      const inviteRes = await db.query('deskmates', {
        where: {
          inviter: inviterOpenid,
          status: 'pending'
        },
        limit: 1
      })

      if (inviteRes.length === 0) {
        wx.showModal({
          title: '提示',
          content: '该邀请已失效或已被接受',
          showCancel: false,
          success: () => {
            wx.navigateBack()
          }
        })
        return
      }

      // 显示确认对话框
      wx.showModal({
        title: '接受邀请',
        content: '确定要成为对方的同桌吗？',
        success: async (res) => {
          if (res.confirm) {
            await this.acceptInvite(inviteRes[0])
          } else {
            wx.navigateBack()
          }
        }
      })
    } catch (err) {
      console.error('[handleInviteAccept] error:', err)
      wx.showToast({
        title: '接受邀请失败',
        icon: 'none'
      })
    }
  },

  /**
   * 接受邀请
   */
  async acceptInvite(inviteRecord) {
    try {
      wx.showLoading({ title: '处理中...' })

      // 调用云函数接受邀请
      const res = await wx.cloud.callFunction({
        name: 'invite-deskmate',
        data: {
          action: 'accept',
          inviteId: inviteRecord._id
        }
      })

      wx.hideLoading()

      if (res.result.success) {
        wx.showToast({
          title: '已成为同桌',
          icon: 'success'
        })
        // 重新加载数据
        this.setData({
          isFromInvite: false,
          inviterOpenid: ''
        })
        await this.loadDeskmateData()
      } else {
        wx.showToast({
          title: res.result.errMsg || '接受失败',
          icon: 'none'
        })
      }
    } catch (err) {
      wx.hideLoading()
      console.error('[acceptInvite] error:', err)
      wx.showToast({
        title: '接受邀请失败',
        icon: 'none'
      })
    }
  },

  /**
   * 获取用户信息
   */
  async getUserInfo(openid) {
    try {
      // 尝试从 user_settings 获取用户昵称等信息
      const userSettingsRes = await db.query('user_settings', {
        where: { _openid: openid },
        limit: 1
      })

      if (userSettingsRes.length > 0) {
        return {
          nickname: userSettingsRes[0].nickname || '同途打卡',
          avatar: userSettingsRes[0].avatar || '🦊'
        }
      }

      return {
        nickname: '同途打卡',
        avatar: '🦊'
      }
    } catch (err) {
      console.error('[getUserInfo] error:', err)
      return {
        nickname: '同途打卡',
        avatar: '🦊'
      }
    }
  },

  /**
   * 获取用户统计
   */
  async getUserStats(openid) {
    try {
      // 获取连续天数
      const statsRes = await db.query('stats', {
        where: { _openid: openid },
        limit: 1
      })

      const currentStreak = statsRes.length > 0 ? (statsRes[0].current_streak || 0) : 0

      // 获取今日打卡情况
      const today = this.getTodayDate()
      const checkinsRes = await db.query('check_ins', {
        where: {
          _openid: openid,
          date: today
        },
        limit: 100
      })

      // 获取所有进行中的计划
      const plansRes = await db.query('plans', {
        where: {
          _openid: openid,
          status: 'active'
        },
        limit: 100
      })

      // 计算今日完成情况
      let todayCompleted = 0
      let todayTotal = 0

      plansRes.forEach(plan => {
        const taskCount = (plan.tasks || []).length
        todayTotal += taskCount

        const todayCheckin = checkinsRes.find(c => c.plan_id === plan._id)
        if (todayCheckin) {
          todayCompleted += (todayCheckin.done_tasks || []).length
        }
      })

      return {
        currentStreak,
        todayCompleted,
        todayTotal
      }
    } catch (err) {
      console.error('[getUserStats] error:', err)
      return {
        currentStreak: 0,
        todayCompleted: 0,
        todayTotal: 0
      }
    }
  },

  /**
   * 获取7天对比数据
   */
  async getWeekComparison(myOpenid, deskmateOpenid) {
    try {
      const days = []
      const today = new Date()

      for (let i = 6; i >= 0; i--) {
        const date = new Date(today)
        date.setDate(date.getDate() - i)
        days.push(this.formatDate(date))
      }

      // 获取我的打卡记录
      const myCheckins = await this.getCheckinsByDates(myOpenid, days)
      const myWeek = days.map(date => myCheckins[date] ? 1 : 0)

      // 获取同桌打卡记录
      const deskmateCheckins = await this.getCheckinsByDates(deskmateOpenid, days)
      const deskmateWeek = days.map(date => deskmateCheckins[date] ? 1 : 0)

      return {
        myWeek,
        deskmateWeek,
        days
      }
    } catch (err) {
      console.error('[getWeekComparison] error:', err)
      return {
        myWeek: [0, 0, 0, 0, 0, 0, 0],
        deskmateWeek: [0, 0, 0, 0, 0, 0, 0],
        days: []
      }
    }
  },

  /**
   * 获取指定日期的打卡记录
   */
  async getCheckinsByDates(openid, dates) {
    try {
      const checkinsRes = await db.query('check_ins', {
        where: {
          _openid: openid,
          date: db.command.in(dates)
        },
        limit: 100
      })

      const result = {}
      checkinsRes.forEach(c => {
        result[c.date] = true
      })
      return result
    } catch (err) {
      console.error('[getCheckinsByDates] error:', err)
      return {}
    }
  },

  /**
   * 获取点赞状态
   */
  async getLikeStatus(myOpenid, deskmateOpenid) {
    try {
      const today = this.getTodayDate()

      // 检查我是否已点赞同桌
      const myLikeRes = await db.query('deskmate_likes', {
        where: {
          from_openid: myOpenid,
          to_openid: deskmateOpenid,
          date: today
        },
        limit: 1
      })

      // 检查同桌是否已点赞我
      const receivedLikeRes = await db.query('deskmate_likes', {
        where: {
          from_openid: deskmateOpenid,
          to_openid: myOpenid,
          date: today
        },
        limit: 1
      })

      return {
        canLike: myLikeRes.length === 0,
        hasLiked: myLikeRes.length > 0,
        receivedLike: receivedLikeRes.length > 0
      }
    } catch (err) {
      console.error('[getLikeStatus] error:', err)
      return {
        canLike: true,
        hasLiked: false,
        receivedLike: false
      }
    }
  },

  /**
   * 生成邀请
   */
  async generateInvite() {
    try {
      wx.showLoading({ title: '生成中...' })

      const res = await wx.cloud.callFunction({
        name: 'invite-deskmate',
        data: {
          action: 'create'
        }
      })

      wx.hideLoading()

      if (res.result.success) {
        this.setData({
          deskmateStatus: 'inviting',
          inviteCode: res.result.inviteCode
        })

        // 直接分享
        this.shareInvite()
      } else {
        wx.showToast({
          title: res.result.errMsg || '生成失败',
          icon: 'none'
        })
      }
    } catch (err) {
      wx.hideLoading()
      console.error('[generateInvite] error:', err)
      wx.showToast({
        title: '生成邀请失败',
        icon: 'none'
      })
    }
  },

  /**
   * 分享邀请
   */
  shareInvite() {
    // 触发分享
    // 用户需要点击右上角分享按钮
    wx.showModal({
      title: '邀请同桌',
      content: '请点击右上角"..."按钮，将邀请发送给微信好友',
      showCancel: false
    })
  },

  /**
   * 点赞同桌
   */
  async likeDeskmate() {
    try {
      if (!this.data.likeStatus.canLike) {
        wx.showToast({
          title: '今天已经点赞过了',
          icon: 'none'
        })
        return
      }

      wx.showLoading({ title: '点赞中...' })

      const res = await wx.cloud.callFunction({
        name: 'deskmate-like',
        data: {
          toOpenid: this.data.deskmate.openid
        }
      })

      wx.hideLoading()

      if (res.result.success) {
        wx.showToast({
          title: '点赞成功 👍',
          icon: 'success'
        })

        // 更新状态
        this.setData({
          likeStatus: {
            ...this.data.likeStatus,
            canLike: false,
            hasLiked: true
          }
        })
      } else {
        wx.showToast({
          title: res.result.errMsg || '点赞失败',
          icon: 'none'
        })
      }
    } catch (err) {
      wx.hideLoading()
      console.error('[likeDeskmate] error:', err)
      wx.showToast({
        title: '点赞失败',
        icon: 'none'
      })
    }
  },

  /**
   * 解除同桌关系（带二次确认弹窗）
   */
  async breakRelation() {
    // 第一次确认
    wx.showModal({
      title: '解除同桌',
      content: `确定要解除与「${this.data.deskmate.nickname}」的同桌关系吗？\n\n解除后：\n• 双方的7天对比记录将被清空\n• 需要重新邀请才能再次建立同桌关系`,
      confirmText: '继续',
      cancelText: '取消',
      confirmColor: '#F85149',
      success: (firstRes) => {
        if (!firstRes.confirm) return

        // 第二次确认（强化提示）
        wx.showModal({
          title: '⚠️ 最后确认',
          content: '此操作不可撤销，请确认是否继续？',
          confirmText: '确认解除',
          cancelText: '我再想想',
          confirmColor: '#F85149',
          success: async (secondRes) => {
            if (!secondRes.confirm) return

            try {
              wx.showLoading({ title: '处理中...' })

              const result = await wx.cloud.callFunction({
                name: 'invite-deskmate',
                data: {
                  action: 'break',
                  relationId: this.data.deskmateRelation._id
                }
              })

              wx.hideLoading()

              if (result.result.success) {
                wx.showToast({
                  title: '已解除同桌关系',
                  icon: 'success'
                })

                // 重置状态
                this.setData({
                  deskmateStatus: 'none',
                  deskmate: null,
                  deskmateRelation: null,
                  likeStatus: {
                    canLike: false,
                    hasLiked: false,
                    receivedLike: false
                  },
                  loading: false
                })
              } else {
                wx.showToast({
                  title: result.result.errMsg || '解除失败',
                  icon: 'none'
                })
              }
            } catch (err) {
              wx.hideLoading()
              console.error('[breakRelation] error:', err)
              wx.showToast({
                title: '解除失败',
                icon: 'none'
              })
            }
          }
        })
      }
    })
  },

  /**
   * 获取今天日期 YYYY-MM-DD
   */
  getTodayDate() {
    const now = new Date()
    const year = now.getFullYear()
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const day = String(now.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  },

  /**
   * 格式化日期 YYYY-MM-DD
   */
  formatDate(date) {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  },

  /**
   * 分享功能
   */
  onShareAppMessage: function () {
    const { deskmateStatus, inviteCode, openid } = this.data

    if (deskmateStatus === 'inviting' || deskmateStatus === 'none') {
      return {
        title: '成为我的学习同桌，一起进步吧！',
        path: `/packageA/pages/deskmate/deskmate?inviter=${openid}`,
        imageUrl: '' // 可以设置分享图片
      }
    }

    // 已有同桌时的分享
    return {
      title: '学习打卡小程序，找个同桌一起坚持吧！',
      path: '/pages/index/index'
    }
  }
})