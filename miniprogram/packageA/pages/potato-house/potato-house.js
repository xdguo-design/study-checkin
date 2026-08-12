// packageA/pages/potato-house/potato-house.js
// 土豆小屋：家具商店 + 房间场景。货币复用 rewards.totals.hat（毛线帽子），跨设备存云数据库。
const db = require('../../../utils/db.js')
const { loadAppearance, themeVars, getBg } = require('../../../utils/theme.js')

// 家具清单（从 bean-prototype.html:2453-2463 移植）
// 注：原型 rug 用远程 iconify 图，小程序无法直连，统一回退 emoji
const FURNITURE = [
  { id: 'rug',       name: '彩虹地毯',  icon: '🧶', price: 30 },
  { id: 'clock',     name: '圆点挂钟',  icon: '🕰️', price: 20 },
  { id: 'plant',     name: '小绿植',    icon: '🪴', price: 25 },
  { id: 'teddy',     name: '土豆熊',    icon: '🧸', price: 35 },
  { id: 'lamp',      name: '暖黄落地灯', icon: '💡', price: 40 },
  { id: 'shelf',     name: '编织收纳架', icon: '🗄️', price: 45 },
  { id: 'wallpaper', name: '奶油壁纸',  icon: '🧱', price: 50 },
  { id: 'sofa',      name: '懒人沙发',  icon: '🛋️', price: 60 },
  { id: 'window',    name: '飘窗',      icon: '🪟', price: 70 }
]
const TOTAL_FURNITURE = FURNITURE.length
// 新用户默认拥有地毯（对齐原型 state.hut.furniture 初值）
const DEFAULT_FURNITURE = ['rug']

Page({
  data: {
    // 外观
    statusBarHeight: 44,
    accentVars: '',
    bgUrl: '',
    // 货币余额（毛线帽子）
    hat: 0,
    // 已购家具 id 数组
    furniture: DEFAULT_FURNITURE.slice(),
    // 给 wxml 用的家具清单（带 owned/canBuy 标记）
    shopList: [],
    // 房间渲染用的开关
    has: {},
    // 完成度
    progressPct: 0,
    progressTxt: '1/' + TOTAL_FURNITURE,
    showEmpty: false
  },

  onLoad() {
    const { statusBarHeight } = wx.getSystemInfoSync()
    this.setData({ statusBarHeight: statusBarHeight || 44 })
    this.applyAppearance()
  },

  onShow() {
    // 每次进入刷新外观 + 余额 + 装扮（购买后/番茄钟获得帽子后数据可能变化）
    this.applyAppearance()
    this.loadAll()
  },

  applyAppearance() {
    const app = getApp()
    const a = (app.globalData && app.globalData.appearance) || loadAppearance()
    this.setData({
      accentVars: themeVars(a.theme),
      bgUrl: getBg(a.bg)
    })
  },

  // 拉取余额 + 装扮，刷新整套视图
  async loadAll() {
    try {
      const openid = await db.getOpenid()
      // 并行查 rewards（余额）和 hut_decoration（已购）
      const [rewards, decoration] = await Promise.all([
        db.query('rewards', { where: { _openid: openid }, limit: 1 }).catch(e => {
          if (!db.isCollectionNotExist(e)) console.error('[house] load rewards:', e)
          return []
        }),
        db.query('hut_decoration', { where: { _openid: openid }, limit: 1 }).catch(e => {
          if (!db.isCollectionNotExist(e)) console.error('[house] load decoration:', e)
          return []
        })
      ])
      const totals = (rewards && rewards[0] && rewards[0].totals) || {}
      const hat = totals.hat || 0
      const furniture = (decoration && decoration[0] && decoration[0].furniture) || DEFAULT_FURNITURE.slice()
      this._rewardsId = (rewards && rewards[0] && rewards[0]._id) || ''
      this._decorationId = (decoration && decoration[0] && decoration[0]._id) || ''
      this.applyState(hat, furniture)
    } catch (err) {
      console.error('[house] loadAll error:', err)
    }
  },

  // 根据 hat + furniture 计算所有派生视图状态并 setData
  applyState(hat, furniture) {
    const has = {}
    furniture.forEach(id => { has[id] = true })
    const shopList = FURNITURE.map(item => Object.assign({}, item, {
      owned: has[item.id] === true,
      canBuy: !has[item.id] && hat >= item.price
    }))
    const count = furniture.length
    this.setData({
      hat,
      furniture,
      has,
      shopList,
      progressPct: Math.round(count / TOTAL_FURNITURE * 100),
      progressTxt: count + '/' + TOTAL_FURNITURE,
      showEmpty: count <= 1
    })
  },

  // 购买家具
  async buyFurniture(e) {
    const id = e.currentTarget.dataset.id
    const item = FURNITURE.filter(x => x.id === id)[0]
    if (!item) return
    const { hat, furniture } = this.data
    if (furniture.indexOf(id) > -1) {
      wx.showToast({ title: '这件家具已经在屋里啦', icon: 'none' })
      return
    }
    if (hat < item.price) {
      wx.showToast({ title: '毛线帽子不够，去番茄钟攒一点 🧶', icon: 'none' })
      return
    }

    wx.showLoading({ title: '搬进小屋…', mask: true })
    try {
      const openid = await db.getOpenid()
      // 1. 扣款：rewards.totals.hat 原子 -price（参照 pomodoro.js:281 inc(1) 的反向用法）
      if (this._rewardsId) {
        await db.update('rewards', this._rewardsId, {
          'totals.hat': db.command.inc(-item.price)
        })
      } else {
        // 无 rewards 记录时新建（扣成负不合理，但此处 hat>=price 已校验，理论上不会走到）
        await db.add('rewards', {
          _openid: openid,
          totals: { hat: 0, bear: 0, point: 0, custom: 0 }
        })
        const list = await db.query('rewards', { where: { _openid: openid }, limit: 1 })
        this._rewardsId = (list[0] && list[0]._id) || ''
        await db.update('rewards', this._rewardsId, {
          'totals.hat': db.command.inc(-item.price)
        })
      }

      // 2. 写装扮：upsert hut_decoration（参照 profile.js:800-844 的 upsert 模式）
      const newFurniture = furniture.concat([id])
      if (this._decorationId) {
        await db.update('hut_decoration', this._decorationId, {
          furniture: newFurniture,
          updated_at: db.serverDate()
        })
      } else {
        const added = await db.add('hut_decoration', {
          _openid: openid,
          furniture: newFurniture,
          created_at: db.serverDate(),
          updated_at: db.serverDate()
        })
        this._decorationId = added && added._id ? added._id : ''
      }

      // 3. 刷新视图
      this.applyState(hat - item.price, newFurniture)
      wx.hideLoading()
      wx.showToast({ title: item.icon + ' ' + item.name + ' 已搬进小屋！', icon: 'none' })
    } catch (err) {
      wx.hideLoading()
      console.error('[house] buyFurniture error:', err)
      // 失败时重拉一次，保证视图与云端一致
      this.loadAll()
      wx.showToast({ title: '购买失败，请重试', icon: 'none' })
    }
  },

  goBack() {
    wx.navigateBack({ delta: 1 })
  }
})
