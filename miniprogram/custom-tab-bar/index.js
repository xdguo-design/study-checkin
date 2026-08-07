Component({
  data: {
    selected: 0,
    color: '#B5AEA8',
    selectedColor: '#FF8A3D',
    showAddPopup: false
  },
  methods: {
    switchTab(e) {
      const index = e.currentTarget.dataset.index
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
      wx.navigateTo({ url: '/pages/plan-edit/plan-edit' })
    },

    onAddNewCircle() {
      this.setData({ showAddPopup: false })
      wx.navigateTo({ url: '/pages/circle-create/circle-create' })
    },

    onAddPomodoro() {
      this.setData({ showAddPopup: false })
      wx.navigateTo({ url: '/pages/pomodoro/pomodoro' })
    },

    onAddReward() {
      this.setData({ showAddPopup: false })
      wx.navigateTo({ url: '/pages/plan-edit/plan-edit' })
    }
  }
})
