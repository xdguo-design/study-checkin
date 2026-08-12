Page({
  data: {
    activeTab: 'overview',
    placeholderTitle: '',
    // 外观
    statusBarHeight: 44,
    accentVars: '',
    bgUrl: ''
  },

  onLoad() {
    const { statusBarHeight } = wx.getSystemInfoSync()
    this.setData({ statusBarHeight: statusBarHeight || 44 })
    this.applyAppearance()
  },

  // 应用外观（主题色 + 背景）
  applyAppearance() {
    const { loadAppearance, themeVars, getBg } = require('../../../utils/theme.js')
    const app = getApp()
    const a = (app.globalData && app.globalData.appearance) || loadAppearance()
    this.setData({
      accentVars: themeVars(a.theme),
      bgUrl: getBg(a.bg)
    })
  },

  // 返回
  goBack() {
    wx.navigateBack({ delta: 1 })
  },

  onReady() {
    // 页面准备好后绘制图表
  },

  switchTab(e) {
    const tab = e.currentTarget.dataset.tab
    const titles = { plan: '训练计划', skill: '技能图谱', ai: 'AI 报告' }
    this.setData({ activeTab: tab, placeholderTitle: titles[tab] || '' })
    // 未开放子 Tab：toast 示意（对齐原型）
    if (titles[tab]) {
      wx.showToast({ title: `${titles[tab]}视图建设中`, icon: 'none' })
    }
    // 延迟绘制，确保 canvas 渲染完成
    if (tab === 'overview' || tab === 'radar') {
      setTimeout(() => this.drawRadar(), 200)
    }
    if (tab === 'overview' || tab === 'plan') {
      setTimeout(() => this.drawTrend(), 200)
    }
  },

  drawRadar() {
    const query = this.createSelectorQuery()
    query.select('#radarCanvas').fields({ node: true, size: true }).exec((res) => {
      if (!res || !res[0]) return
      const canvas = res[0].node
      const ctx = canvas.getContext('2d')
      const dpr = wx.getSystemInfoSync().pixelRatio
      canvas.width = res[0].width * dpr
      canvas.height = res[0].height * dpr
      ctx.scale(dpr, dpr)
      const w = res[0].width, h = res[0].height
      const cx = w / 2, cy = h / 2, r = 80

      // 背景色
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, w, h)

      // 画六边形网格
      const levels = [1, 0.75, 0.5]
      levels.forEach((lv) => {
        ctx.beginPath()
        for (let i = 0; i < 6; i++) {
          const angle = Math.PI / 2 + i * Math.PI / 3
          const x = cx + r * lv * Math.cos(angle)
          const y = cy - r * lv * Math.sin(angle)
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.closePath()
        ctx.strokeStyle = '#ECEEF2'
        ctx.lineWidth = 1
        ctx.stroke()
      })

      // 画轴线
      for (let i = 0; i < 6; i++) {
        const angle = Math.PI / 2 + i * Math.PI / 3
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.lineTo(cx + r * Math.cos(angle), cy - r * Math.sin(angle))
        ctx.strokeStyle = '#ECEEF2'
        ctx.stroke()
      }

      // 数据
      const data = [88, 85, 84, 90, 81, 82]
      const labels = ['专注', '坚持', '完成率', '效率', '自律', '互动']

      // 数据多边形
      ctx.beginPath()
      data.forEach((v, i) => {
        const angle = Math.PI / 2 + i * Math.PI / 3
        const val = v / 100 * r
        const x = cx + val * Math.cos(angle)
        const y = cy - val * Math.sin(angle)
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      })
      ctx.closePath()
      ctx.fillStyle = 'rgba(108,99,255,0.25)'
      ctx.fill()
      ctx.strokeStyle = '#8CA48F'
      ctx.lineWidth = 2
      ctx.stroke()

      // 数据点、标签
      data.forEach((v, i) => {
        const angle = Math.PI / 2 + i * Math.PI / 3
        const val = v / 100 * r
        const x = cx + val * Math.cos(angle)
        const y = cy - val * Math.sin(angle)
        const lx = cx + (r + 20) * Math.cos(angle)
        const ly = cy - (r + 20) * Math.sin(angle)

        ctx.beginPath()
        ctx.arc(x, y, 3, 0, Math.PI * 2)
        ctx.fillStyle = '#8CA48F'
        ctx.fill()

        ctx.fillStyle = '#666'
        ctx.font = '11px sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText(labels[i], lx, ly + 4)

        ctx.fillStyle = '#1A1A1A'
        ctx.font = 'bold 14px sans-serif'
        ctx.fillText(String(v), lx, ly - 6)
      })

      // 中心评分
      ctx.fillStyle = '#8CA48F'
      ctx.font = 'bold 28px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('86', cx, cy + 2)
      ctx.fillStyle = '#999'
      ctx.font = '11px sans-serif'
      ctx.fillText('综合评分', cx, cy + 20)
    })
  },

  drawTrend() {
    const query = this.createSelectorQuery()
    query.select('#trendCanvas').fields({ node: true, size: true }).exec((res) => {
      if (!res || !res[0]) return
      const canvas = res[0].node
      const ctx = canvas.getContext('2d')
      const dpr = wx.getSystemInfoSync().pixelRatio
      canvas.width = res[0].width * dpr
      canvas.height = res[0].height * dpr
      ctx.scale(dpr, dpr)
      const w = res[0].width, h = res[0].height

      // 背景
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, w, h)

      // 刻度线
      const data = [33, 55, 45, 70, 60, 85, 75, 90, 95]
      const dates = ['7/20', '7/23', '7/26', '7/29', '7/31']
      const padL = 35, padR = 10, padTop = 15, padBot = 25
      const chartW = w - padL - padR, chartH = h - padTop - padBot

      ctx.strokeStyle = '#ECEEF2'
      ctx.lineWidth = 1
      ctx.setLineDash([3, 3])
      for (let y of [0, 0.5, 1]) {
        ctx.beginPath()
        ctx.moveTo(padL, padTop + chartH * y)
        ctx.lineTo(w - padR, padTop + chartH * y)
        ctx.stroke()
      }
      ctx.setLineDash([])

      ctx.fillStyle = '#999'
      ctx.font = '9px sans-serif'
      ctx.textAlign = 'right'
      ctx.fillText('100', padL - 5, padTop + 4)
      ctx.fillText('50', padL - 5, padTop + chartH * 0.5 + 4)
      ctx.fillText('0', padL - 5, h - padBot - 2)

      // 折线
      const stepX = chartW / (data.length - 1)
      const points = data.map((v, i) => ({
        x: padL + i * stepX,
        y: padTop + chartH * (1 - v / 100)
      }))

      // 渐变填充
      const grad = ctx.createLinearGradient(0, padTop, 0, h - padBot)
      grad.addColorStop(0, 'rgba(108,99,255,0.35)')
      grad.addColorStop(1, 'rgba(108,99,255,0)')
      ctx.beginPath()
      ctx.moveTo(points[0].x, points[0].y)
      points.forEach(p => ctx.lineTo(p.x, p.y))
      ctx.lineTo(points[points.length - 1].x, h - padBot)
      ctx.lineTo(points[0].x, h - padBot)
      ctx.closePath()
      ctx.fillStyle = grad
      ctx.fill()

      // 线
      ctx.beginPath()
      points.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x, p.y)
        else ctx.lineTo(p.x, p.y)
      })
      ctx.strokeStyle = '#8CA48F'
      ctx.lineWidth = 2
      ctx.lineJoin = 'round'
      ctx.stroke()

      // 数据点
      points.forEach(p => {
        ctx.beginPath()
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2)
        ctx.fillStyle = '#8CA48F'
        ctx.fill()
      })

      // 日期标签
      ctx.fillStyle = '#999'
      ctx.font = '9px sans-serif'
      ctx.textAlign = 'center'
      dates.forEach((d, i) => {
        const idx = Math.floor(i * (data.length - 1) / (dates.length - 1))
        ctx.fillText(d, padL + idx * stepX, h - 4)
      })
    })
  },

  viewReport() {
    wx.showToast({ title: 'AI 详细报告即将上线', icon: 'none' })
  }
})