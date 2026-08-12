// 5 个 tab 图标的 SVG path（与原型 travel-hotel-prototype-check.html 完全一致）
// 颜色通过 hex 写进 data URI；默认 #A4A6AB，选中态用莫兰迪 accent，FAB 用白
const ICON_PATHS = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1.5 1.5 0 0 1-1.5 1.5H15v-6h-6v6H4.5A1.5 1.5 0 0 1 3 20z"/>',
  plans: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  circle: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>'
}

// 生成 data URI：home 实心填充，其余描边
function iconUri(name, hex) {
  const path = ICON_PATHS[name] || ''
  if (name === 'home') {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${hex}">${path}</svg>`
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${hex}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
}

const DEFAULT_COLOR = '#A4A6AB'

Component({
  data: {
    selected: 0,
    accent: '#8CA48F',
    accentInk: '#ffffff',
    showAddPopup: false,
    // 4 个 tab 图标，默认色 + 选中色
    iconHome: iconUri('home', DEFAULT_COLOR),
    iconHomeActive: iconUri('home', '#8CA48F'),
    iconPlans: iconUri('plans', DEFAULT_COLOR),
    iconPlansActive: iconUri('plans', '#8CA48F'),
    iconCircle: iconUri('circle', DEFAULT_COLOR),
    iconCircleActive: iconUri('circle', '#8CA48F'),
    iconProfile: iconUri('profile', DEFAULT_COLOR),
    iconProfileActive: iconUri('profile', '#8CA48F'),
    iconPlus: iconUri('plus', '#ffffff')
  },
  pageLifetimes: {
    show() {
      this.syncAppearance()
    }
  },
  lifetimes: {
    attached() {
      this.syncAppearance()
    }
  },
  methods: {
    // 同步当前外观（莫兰迪主题色）+ 当前 tab
    syncAppearance() {
      const { loadAppearance, getMorandiTheme } = require('../utils/theme')
      const a = loadAppearance()
      const t = getMorandiTheme(a.theme)
      const pages = getCurrentPages()
      const cur = pages[pages.length - 1]
      let selected = this.data.selected
      if (cur) {
        const route = '/' + (cur.route || '')
        const map = {
          '/pages/index/index': 0,
          '/pages/plans/plans': 1,
          '/pages/circle-square/circle-square': 3,
          '/pages/profile/profile': 4
        }
        if (map[route] !== undefined) selected = map[route]
      }
      this.setData({
        accent: t.accent,
        accentInk: t.ink,
        selected,
        // 选中态图标颜色跟随主题色
        iconHomeActive: iconUri('home', t.accent),
        iconPlansActive: iconUri('plans', t.accent),
        iconCircleActive: iconUri('circle', t.accent),
        iconProfileActive: iconUri('profile', t.accent),
        iconPlus: iconUri('plus', t.ink)
      })
    },

    switchTab(e) {
      // dataset 里的 index 是字符串，WXML 里用 === 0 严格比较，必须先转成数字
      const index = Number(e.currentTarget.dataset.index)
      const pages = [
        '/pages/index/index',
        '/pages/plans/plans',
        '/pages/tab-add/tab-add', // 占位页（中间按钮）
        '/pages/circle-square/circle-square',
        '/pages/profile/profile'
      ]
      // 中间按钮(下标2)是占位,不切换
      if (index === 2) {
        this.onAddTap()
        return
      }
      if (pages[index]) {
        wx.switchTab({ url: pages[index] })
        this.setData({ selected: index })
      }
    },

    onAddTap() {
      // 优先让当前页自己处理加号（如需自定义）
      const pages = getCurrentPages()
      const currentPage = pages[pages.length - 1]
      if (currentPage && typeof currentPage.onAddTap === 'function') {
        currentPage.onAddTap()
        return
      }
      // 默认：弹出加号弹选
      this.setData({ showAddPopup: true })
    },

    closeAddPopup() {
      this.setData({ showAddPopup: false })
    },

    onAddNewPlan() {
      this.setData({ showAddPopup: false })
      wx.navigateTo({ url: '/packageA/pages/plan-edit/plan-edit' })
    },

    onAddPomodoro() {
      this.setData({ showAddPopup: false })
      wx.navigateTo({ url: '/packageA/pages/pomodoro/pomodoro' })
    },

    onAddReward() {
      this.setData({ showAddPopup: false })
      wx.navigateTo({ url: '/packageA/pages/plan-edit/plan-edit' })
    },

    // 「创建圈子」入口暂置为不可用（审核收束期，点击给出明确提示）
    onAddCircle() {
      this.setData({ showAddPopup: false })
      wx.showToast({ title: '圈子功能开发中，敬请期待', icon: 'none' })
    }
  }
})
