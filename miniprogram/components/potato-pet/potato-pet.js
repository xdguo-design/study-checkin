// 悬浮猫咪土豆组件
// 用 Lottie 播放猫咪动画（形象是猫，名字叫"土豆"；数据在 potato-data.js），整个屏幕慢速爬行，点击触发提示
const lottie = require('../../libs/lottie-miniprogram/index.js')
const DATA = require('./potato-data.js')

Component({
  properties: {
    // 动画状态：idle 爬行 / knit 织袜子 / happy 开心 / sad 难过
    mode: { type: String, value: 'idle' }
  },
  data: {},
  observers: {
    mode(mode) {
      this.switchMode(mode)
    }
  },
  lifetimes: {
    attached() {
      this.initLottie()
    },
    detached() {
      this.destroyPlayer()
    }
  },
  methods: {
    initLottie() {
      this.createSelectorQuery()
        .select('#potatoCanvas')
        .fields({ node: true, size: true })
        .exec((res) => {
          if (!res || !res[0] || !res[0].node) return
          const canvas = res[0].node
          const dpr = wx.getSystemInfoSync().pixelRatio || 2
          canvas.width = res[0].width * dpr
          canvas.height = res[0].height * dpr
          this._ctx = canvas.getContext('2d')
          this._canvas = canvas
          try {
            lottie.setup(canvas)
          } catch (e) {
            console.warn('[potato-pet] lottie.setup fail:', e)
          }
          this.switchMode(this.data.mode)
        })
    },
    destroyPlayer() {
      if (this._player) {
        try {
          this._player.destroy()
        } catch (e) {}
        this._player = null
      }
    },
    switchMode(mode) {
      if (!this._canvas || !this._ctx) return
      const data = (DATA && DATA[mode]) || null
      this.destroyPlayer()
      if (!data) return // 该状态没配动画数据，就不画（土豆隐身休息）
      try {
        this._player = lottie.loadAnimation({
          loop: true,
          autoplay: true,
          animationData: data,
          rendererSettings: { context: this._ctx, clearCanvas: true }
        })
      } catch (e) {
        console.warn('[potato-pet] loadAnimation fail:', e)
      }
    },
    onTap() {
      wx.showToast({ title: '喵～ 我是土豆 🐱', icon: 'none' })
      this.triggerEvent('tappet', { mode: this.data.mode })
    }
  }
})
