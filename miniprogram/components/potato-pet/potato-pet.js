// 悬浮猫咪土豆组件（静态图片版）
// 用静态 PNG 代替 Lottie canvas 渲染：消除 `this._getData is not a function` 渲染层报错，更省性能
//
// 图片策略：
//   土豆 4 张 PNG 源文件在项目根 cdn-assets/potato/（不入小程序包），
//   已上传到云存储 cdn-assets/potato/ 目录，这里用 cloud:// fileID 引用。
//   ⚠️ cloud:// 协议在「自定义组件」的 <image> 里，渲染层（尤其模拟器 / 首屏立即渲染时）
//      可能来不及被自动转成 https，导致被当成相对路径拼到组件目录而加载失败，报：
//        "渲染层网络层错误 Failed to load image .../components/potato-pet/cloud://..."
//   解决：组件 attached 时用 wx.cloud.getTempFileURL 把 cloud:// 主动转成可直链 https 临时 URL，
//        再赋给 <image src>，绕开渲染层的自动转换时序问题。
const POTATO_CDN_BASE = 'cloud://cloud1-d9gzbknip62b2a474.636c-cloud1-d9gzbknip62b2a474-1459444394/cdn-assets/potato/'
const POTATO_LOCAL_BASE = '/images/potato/'
const USE_CLOUD = !!POTATO_CDN_BASE

// cloud:// fileID（4 张土豆 PNG）；未启用云存储时回退本地路径
const POTATO_FILE_IDS = USE_CLOUD ? {
  idle: POTATO_CDN_BASE + 'idle.png',
  knit: POTATO_CDN_BASE + 'knit.png',
  happy: POTATO_CDN_BASE + 'happy.png',
  sad: POTATO_CDN_BASE + 'sad.png'
} : {
  idle: POTATO_LOCAL_BASE + 'idle.png',
  knit: POTATO_LOCAL_BASE + 'knit.png',
  happy: POTATO_LOCAL_BASE + 'happy.png',
  sad: POTATO_LOCAL_BASE + 'sad.png'
}

Component({
  properties: {
    // 土豆状态：idle 爬行 / knit 织袜子 / happy 开心 / sad 难过
    mode: { type: String, value: 'idle' },
    // inline：挂在父卡片内（绝对定位，对齐原型"今日任务卡片左上角"）；默认 false = 屏幕固定悬浮
    inline: { type: Boolean, value: false }
  },
  data: {
    // 初始留空，attached 完成 getTempFileURL 转换后再填充，避免短暂渲染无效的 cloud://
    imgSrc: ''
  },
  lifetimes: {
    attached() {
      this._resolveImages()
    }
  },
  observers: {
    mode(mode) {
      this._setImg(mode)
    }
  },
  methods: {
    // 把 cloud:// fileID 批量转成可直链 https 临时 URL；失败或本地模式则回退原始路径
    _resolveImages() {
      // 本地模式或云能力不可用：直接用原始路径
      if (!USE_CLOUD || !wx.cloud || typeof wx.cloud.getTempFileURL !== 'function') {
        this._imgCache = POTATO_FILE_IDS
        this._setImg(this.data.mode)
        return
      }
      const keys = Object.keys(POTATO_FILE_IDS)
      wx.cloud.getTempFileURL({
        fileList: keys.map(k => POTATO_FILE_IDS[k]),
        success: res => {
          this._imgCache = {}
          keys.forEach((k, i) => {
            const item = res.fileList && res.fileList[i]
            // tempFileURL 为空时回退原始 cloud://（真机通常能正常解析）
            this._imgCache[k] = (item && item.tempFileURL) || POTATO_FILE_IDS[k]
          })
          this._setImg(this.data.mode)
        },
        fail: err => {
          console.error('[potato-pet] getTempFileURL 失败，回退 cloud:// 直链:', err)
          this._imgCache = POTATO_FILE_IDS
          this._setImg(this.data.mode)
        }
      })
    },
    _setImg(mode) {
      const cache = this._imgCache || POTATO_FILE_IDS
      const src = cache[mode] || cache.idle || ''
      if (src) this.setData({ imgSrc: src })
    },
    onTap() {
      wx.showToast({ title: '喵～ 我是土豆 🐱', icon: 'none' })
      this.triggerEvent('tappet', { mode: this.data.mode })
    }
  }
})
