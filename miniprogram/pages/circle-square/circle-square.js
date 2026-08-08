// pages/circle-square/circle-square.js
const db = require('../../utils/db')
const theme = require('../../utils/theme')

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
      { label: '🥾 户外', value: 'outdoor' },
      { label: '📚 阅读', value: 'read' },
      { label: '💻 技能', value: 'skill' },
      { label: '✨ 习惯', value: 'habit' }
    ],
    statuses: [
      { label: '全部', value: 'all' },
      { label: '招募中', value: 'recruiting' },
      { label: '进行中', value: 'ongoing' },
      { label: '已结束', value: 'ended' },
      { label: '我的圈子', value: 'mine' }
    ],
    activeCategory: 'all',
    activeStatus: 'all',
    hasCircles: false,
    circles: [],
    loading: true,
    openid: '',
    // 位置相关
    myLocation: null,        // { latitude, longitude }
    myAddress: '',            // 反解析地址
    locationReady: false,
    sortByDistance: false,    // 是否按距离排序
    locationDenied: false
  },

  onLoad: function () {
    const { statusBarHeight } = wx.getSystemInfoSync()
    this.setData({ statusBarHeight: statusBarHeight || 44 })
    this.applyAppearance()
    this.getOpenidAndLoad()
    this.getLocation()
  },

  onShow: function () {
    this.applyAppearance()
    if (this.data.openid) {
      this.loadCircles()
    }
  },

  // 应用外观（主题色 + 背景）
  applyAppearance: function () {
    const app = getApp()
    const a = (app.globalData && app.globalData.appearance) || theme.loadAppearance()
    this.setData({
      accentVars: theme.themeVars(a.theme),
      bgUrl: theme.getBg(a.bg)
    })
  },

  onPullDownRefresh: function () {
    this.loadCircles().then(() => {
      wx.stopPullDownRefresh()
    })
  },

  /**
   * 获取openid并加载数据
   */
  async getOpenidAndLoad() {
    try {
      const openid = await db.getOpenid()
      this.setData({ openid })
      await this.loadCircles()
    } catch (err) {
      console.error('[getOpenidAndLoad] error:', err)
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
    }
  },

  /**
   * 切换分类
   */
  changeCategory: function(e) {
    const value = e.currentTarget.dataset.value
    this.setData({ activeCategory: value })
    this.loadCircles()
  },

  /**
   * 切换状态
   */
  changeStatus: function(e) {
    const value = e.currentTarget.dataset.value
    this.setData({ activeStatus: value })
    this.loadCircles()
  },

  /**
   * 获取当前位置
   */
  getLocation() {
    wx.getLocation({
      type: 'gcj02',
      success: (res) => {
        const myLocation = { latitude: res.latitude, longitude: res.longitude }
        this.setData({ myLocation, locationReady: true, locationDenied: false })
        // 反解析地址（可选，失败不阻塞）
        this.reverseGeocode(myLocation)
        // 拿到位置后重新计算距离并排序
        this.recalcDistance()
      },
      fail: (err) => {
        console.warn('[getLocation] denied or failed:', err)
        this.setData({ locationDenied: true })
        wx.showToast({ title: '未授权位置，无法显示距离', icon: 'none' })
      }
    })
  },

  /**
   * 重新授权获取位置
   */
  retryLocation() {
    wx.openSetting({
      success: (res) => {
        if (res.authSetting && res.authSetting['scope.userLocation']) {
          this.getLocation()
        }
      }
    })
  },

  /**
   * 切换"附近优先"排序
   */
  toggleNearby() {
    this.setData({ sortByDistance: !this.data.sortByDistance })
    this.recalcDistance()
  },

  /**
   * 反解析地址（使用微信官方地理接口，简化处理）
   */
  reverseGeocode(loc) {
    // 这里可接入腾讯地图/高德逆地理 API；为避免引入额外 key，先用坐标粗略展示
    this.setData({ myAddress: `${loc.latitude.toFixed(2)}, ${loc.longitude.toFixed(2)}` })
  },

  /**
   * 用 Haversine 公式计算两点距离（公里）
   */
  calcDistance(lat1, lng1, lat2, lng2) {
    if (lat1 == null || lat2 == null) return null
    const R = 6371
    const toRad = (d) => d * Math.PI / 180
    const dLat = toRad(lat2 - lat1)
    const dLng = toRad(lng2 - lng1)
    const a = Math.sin(dLat / 2) ** 2 +
              Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  },

  /**
   * 把距离格式化成展示文案
   */
  formatDistance(km) {
    if (km == null) return ''
    if (km < 1) return `${Math.round(km * 1000)}m`
    return `${km.toFixed(1)}km`
  },

  /**
   * 重新计算列表中每个圈子的距离，并按需排序
   */
  recalcDistance() {
    const { myLocation, sortByDistance, circles } = this.data
    if (!myLocation || circles.length === 0) return
    const list = circles.map(c => {
      const km = this.calcDistance(myLocation.latitude, myLocation.longitude, c.latitude, c.longitude)
      return { ...c, distance: km, distanceText: this.formatDistance(km) }
    })
    if (sortByDistance) {
      // 无坐标的排到最后
      list.sort((a, b) => {
        if (a.distance == null) return 1
        if (b.distance == null) return -1
        return a.distance - b.distance
      })
    }
    this.setData({ circles: list })
  },

  /**
   * 加载圈子列表
   */
  async loadCircles() {
    this.setData({ loading: true })

    try {
      const { activeCategory, activeStatus, openid } = this.data
      const now = new Date()
      const nowISO = now.toISOString()

      // 构建查询条件
      let where = {}

      // 分类筛选
      if (activeCategory !== 'all') {
        where.category = activeCategory
      }

      // 状态筛选
      if (activeStatus === 'mine') {
        // 我的圈子：查询我加入的圈子
        const membersRes = await db.query('circle_members', {
          where: {
            _openid: openid,
            left_at: db.command.eq(null)
          },
          limit: 100
        })

        if (membersRes.length === 0) {
          this.setData({
            hasCircles: false,
            circles: [],
            loading: false
          })
          return
        }

        const circleIds = membersRes.map(m => m.circle_id)
        where._id = db.command.in(circleIds)
      } else if (activeStatus !== 'all') {
        // 招募中或进行中
        where.status = activeStatus

        if (activeStatus === 'recruiting') {
          where.start_at = db.command.gt(nowISO)
        } else if (activeStatus === 'ongoing') {
          where.start_at = db.command.lte(nowISO)
          where.end_at = db.command.gt(nowISO)
        }
      }

      // 查询圈子
      const circles = await db.query('circles', {
        where,
        orderBy: { created_at: 'desc' },
        limit: 50
      })

      // 格式化圈子数据
      const formattedCircles = circles.map(circle => this.formatCircle(circle))

      this.setData({
        hasCircles: formattedCircles.length > 0,
        circles: formattedCircles,
        loading: false
      })
      // 若位置已就绪，计算距离
      if (this.data.locationReady) this.recalcDistance()
    } catch (err) {
      console.error('[loadCircles] error:', err)
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
      this.setData({
        loading: false,
        hasCircles: false,
        circles: []
      })
    }
  },

  /**
   * 格式化圈子数据
   */
  formatCircle(circle) {
    const now = new Date()
    const startAt = new Date(circle.start_at)
    const endAt = new Date(circle.end_at)

    // 计算时长
    const durationMs = endAt - startAt
    const durationHours = Math.floor(durationMs / (1000 * 60 * 60))
    const durationMinutes = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60))

    let durationText = ''
    if (durationHours > 0) {
      durationText = `${durationHours}小时`
      if (durationMinutes > 0) {
        durationText += `${durationMinutes}分钟`
      }
    } else {
      durationText = `${durationMinutes}分钟`
    }

    // 格式化时间窗
    let timeWindowText = ''
    const isToday = this.isSameDay(startAt, now)
    const isTomorrow = this.isTomorrow(startAt, now)

    const timeStr = this.formatTime(startAt)
    const endStr = this.formatTime(endAt)

    if (circle.status === 'ongoing') {
      // 进行中：显示剩余时间
      const remainingMs = endAt - now
      const remainingHours = Math.floor(remainingMs / (1000 * 60 * 60))
      const remainingMinutes = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60))

      if (remainingHours > 0) {
        timeWindowText = `还剩${remainingHours}小时${remainingMinutes}分钟`
      } else {
        timeWindowText = `还剩${remainingMinutes}分钟`
      }
    } else if (circle.status === 'recruiting') {
      // 招募中：显示开始时间
      if (isToday) {
        timeWindowText = `今天 ${timeStr}-${endStr}`
      } else if (isTomorrow) {
        timeWindowText = `明天 ${timeStr}-${endStr}`
      } else {
        timeWindowText = `${this.formatDate(startAt)} ${timeStr}-${endStr}`
      }
      timeWindowText += ` · ${durationText}`
    } else {
      // 已结束
      timeWindowText = `已结束 · ${durationText}`
    }

    // 获取颜色（莫兰迪色板，替代旧 6 色亮色）
    const COVER_PALETTE = {
      orange: '#C88B3A',
      yellow: '#B3A183',
      blue: '#7E93AC',
      green: '#5FA87E',
      purple: '#9B8DB4',
      red: '#B0826B'
    }
    const color = COVER_PALETTE[circle.cover_color] || '#8CA48F'

    // 生成展示用重叠头像（按人数，最多5个）
    const avatarPool = ['🧑', '👩', '👨', '👤', '🧑‍🎓']
    const count = Math.min(circle.member_count || 0, 5)
    const avatars = []
    for (let i = 0; i < count; i++) {
      avatars.push(avatarPool[i % avatarPool.length])
    }

    return {
      ...circle,
      latitude: circle.latitude || null,
      longitude: circle.longitude || null,
      address: circle.address || '',
      distanceText: '',
      timeWindowText,
      durationText,
      color,
      avatars,
      joined: false, // 实际加入状态可在加载成员关系时补充
      isFull: circle.member_count >= circle.max_members,
      statusText: circle.status === 'recruiting' ? '招募中' :
                  circle.status === 'ongoing' ? '进行中' : '已结束'
    }
  },

  /**
   * 格式化时间 HH:MM
   */
  formatTime(date) {
    const hours = String(date.getHours()).padStart(2, '0')
    const minutes = String(date.getMinutes()).padStart(2, '0')
    return `${hours}:${minutes}`
  },

  /**
   * 格式化日期 MM-DD
   */
  formatDate(date) {
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${month}-${day}`
  },

  /**
   * 判断是否同一天
   */
  isSameDay(date1, date2) {
    return date1.getFullYear() === date2.getFullYear() &&
           date1.getMonth() === date2.getMonth() &&
           date1.getDate() === date2.getDate()
  },

  /**
   * 判断是否明天
   */
  isTomorrow(date, now) {
    const tomorrow = new Date(now)
    tomorrow.setDate(tomorrow.getDate() + 1)
    return this.isSameDay(date, tomorrow)
  },

  /**
   * 点击圈子卡片
   */
  async onCircleTap(e) {
    const { id } = e.currentTarget.dataset

    try {
      // 检查是否已加入
      const membersRes = await db.query('circle_members', {
        where: {
          circle_id: id,
          _openid: this.data.openid,
          left_at: db.command.eq(null)
        },
        limit: 1
      })

      const hasJoined = membersRes.length > 0

      // 跳转到对应页面
      wx.navigateTo({
        url: `/pages/circle-room/circle-room?id=${id}&joined=${hasJoined}`
      })
    } catch (err) {
      console.error('[onCircleTap] error:', err)
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
    }
  },

  /**
   * 创建圈子
   */
  onCreateCircle() {
    wx.navigateTo({
      url: '/pages/circle-create/circle-create'
    })
  }
})