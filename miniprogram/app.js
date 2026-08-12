// app.js
App({
  onLaunch: function () {
    // 0. 读回外观配置（主题色 / 背景 / 头像），修复主题从不持久化生效的问题
    const appearance = require('./utils/theme').loadAppearance()
    this.globalData.appearance = appearance

    // 1. 先做轻量级检查（不阻塞首屏渲染）
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力')
      return
    }

    // 2. 保存环境 ID 到全局，立即返回
    // ⚠️ 注意：请将下面替换为您的云开发环境 ID
    // 格式：'env-xxxxxxxx' 或完整的 UUID
    // 您可以在云开发控制台查看环境 ID
    const envId = 'cloud1-d9gzbknip62b2a474' // 您的云开发环境 ID
    this.globalData.envId = envId

    // 3. 异步初始化云开发 + 预热 openid（不 await，让首页先渲染）
    this._initCloudAsync(envId)
  },

  // 异步初始化云开发（不阻塞 onLaunch）
  _initCloudAsync: function(envId) {
    // 使用 Promise 但不 await，让首页先渲染
    // ⚠️ wx.cloud.init 必须同步执行：cloud:// 协议的图片在页面渲染时即开始解析，
    //    若 init 被异步延后（如包在 Promise.then 里），SCL（云服务层）尚未就绪会导致
    //    console 报 "invalid init scl: init before tap"，且 cloud:// 图片全部加载失败（空白）。
    //    init 本身极快不会阻塞首屏；openid 预热与 seed 演示数据仍保持异步不阻塞。
    wx.cloud.init({
      env: envId,
      traceUser: true,
    })
    this.globalData.cloudReady = true

    // 预热 openid（缓存到 utils/db.js 中，后续查询直接命中）+ 首次 seed，均不阻塞 onLaunch
    this.getOpenid().then(openid => {
      this.globalData.openid = openid
      // 首次启动自动生成演示数据（幂等，仅一次）
      this._maybeSeedDemoData()
    }).catch(err => {
      this.globalData.cloudReady = false
      console.error('[云函数] [getOpenid] 获取失败: ', err)
      if (err && err.errMsg && err.errMsg.includes('Env Not Exists')) {
        wx.showModal({
          title: '云开发环境配置错误',
          content: '请检查 app.js 中的 envId 是否配置正确',
          showCancel: false
        })
      }
    })
  },

  // 首次启动自动建集合 + seed 演示数据（对齐原型），成功后才标记，失败下次启动重试
  _maybeSeedDemoData: function() {
    try {
      const FLAG = 'checkin_seeded_v2'
      if (wx.getStorageSync(FLAG)) return

      // 1) 先尝试调用 init-indexes 云函数补建缺失集合（幂等）
      wx.cloud.callFunction({ name: 'init-indexes' })
        .catch(() => {}) // 未部署则忽略，seed 云函数内部也会自愈建集合
        .then(() => {
          // 2) 再调用 seed-test-data 生成演示数据
          return wx.cloud.callFunction({ name: 'seed-test-data' })
        })
        .then(res => {
          if (res && res.result && res.result.success) {
            wx.setStorageSync(FLAG, true)
            console.log('[seed] 演示数据已生成')
          }
        })
        .catch(err => {
          console.warn('[seed] 演示数据生成跳过（可稍后重试）:', err && err.errMsg)
        })
    } catch (e) {
      // 本地存储异常不影响启动
    }
  },

  // 获取用户 openid（走 utils/db.js 的内存缓存）
  getOpenid: function() {
    // 延迟 require，避免循环依赖（utils/db.js 内已缓存）
    return require('./utils/db').getOpenid().then(openid => {
      this.globalData.openid = openid
      console.log('[云函数] [getOpenid] openid: ', openid)
      return openid
    })
  },

  globalData: {
    userInfo: null,
    openid: null,
    envId: '',
    cloudReady: false,
    appearance: null // { theme, bg, avatar, nickname }，由 onLaunch 读取
  }
})