// app.js
App({
  onLaunch: function () {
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
    Promise.resolve().then(() => {
      wx.cloud.init({
        env: envId,
        traceUser: true,
      })
      this.globalData.cloudReady = true

      // 预热 openid（缓存到 utils/db.js 中，后续查询直接命中）
      return this.getOpenid()
    }).then(openid => {
      this.globalData.openid = openid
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
    cloudReady: false
  }
})