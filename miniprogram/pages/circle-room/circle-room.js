// pages/circle-room/circle-room.js
const db = require('../../utils/db')
const theme = require('../../utils/theme')
const { voiceBehavior } = require('../../utils/voice')

Page({
  behaviors: [voiceBehavior],
  data: {
    circleId: '',
    circle: null,
    hasJoined: false,
    members: [],
    messages: [],
    messageText: '',
    countdown: '',
    loading: true,
    openid: '',
    messageWatcher: null,
    userInfo: null,
    voiceRecording: false,
    voiceProcessing: false
  },

  onLoad: function (options) {
    const { id, joined } = options
    this.setData({
      circleId: id,
      hasJoined: joined === 'true'
    })
    this.getOpenidAndLoad()
  },

  onUnload: function () {
    // 停止消息监听
    if (this.data.messageWatcher) {
      this.data.messageWatcher.close()
    }

    // 停止倒计时
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer)
    }
  },

  /**
   * 获取openid并加载数据
   */
  async getOpenidAndLoad() {
    try {
      const openid = await db.getOpenid()
      const userInfo = wx.getStorageSync('userInfo') || {}
      this.setData({ openid, userInfo })
      await this.loadCircle()
      await this.loadMembers()
      if (this.data.hasJoined) {
        this.watchMessages()
        this.startCountdown()
      }
    } catch (err) {
      console.error('[getOpenidAndLoad] error:', err)
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      })
    }
  },

  /**
   * 加载圈子信息
   */
  async loadCircle() {
    try {
      const circle = await db.get('circles', this.data.circleId)
      const color = theme.getCategoryColor(circle.cover_color || 'purple')

      this.setData({
        circle: {
          ...circle,
          color,
          statusText: circle.status === 'recruiting' ? '招募中' :
                      circle.status === 'ongoing' ? '进行中' : '已结束'
        },
        loading: false
      })
    } catch (err) {
      console.error('[loadCircle] error:', err)
      throw err
    }
  },

  /**
   * 加载成员信息
   */
  async loadMembers() {
    try {
      // 查询成员关系
      const members = await db.query('circle_members', {
        where: {
          circle_id: this.data.circleId,
          left_at: db.command.eq(null)
        },
        limit: 10
      })

      // 查询成员的今日打卡情况
      const today = this.getTodayDate()
      const memberInfos = await Promise.all(
        members.map(async (member) => {
          // 查询今日打卡
          const checkins = await db.query('check_ins', {
            where: {
              _openid: member._openid,
              date: today
            },
            limit: 10
          })

          // 计算完成度
          let totalTasks = 0
          let doneTasks = 0

          checkins.forEach(checkin => {
            totalTasks += checkin.done_tasks.length
            doneTasks += checkin.done_tasks.length
          })

          const completionRate = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0

          return {
            ...member,
            completionRate,
            checkins: checkins.length,
            isOwner: member.role === 'owner',
            // 展示用字段（对齐原型 room-board）
            emoji: '👤',
            displayName: member.role === 'owner' ? '创建者' : '成员',
            isMe: member._openid === this.data.openid,
            doneTasks: doneTasks,
            totalTasks: totalTasks
          }
        })
      )

      // 排序：我排第一，其余按完成度降序
      memberInfos.sort((a, b) => {
        if (a.isMe) return -1
        if (b.isMe) return 1
        return b.completionRate - a.completionRate
      })

      // 已结束状态：标记 MVP（完成度最高）
      if (this.data.circle && this.data.circle.status === 'ended' && memberInfos.length > 0) {
        memberInfos[0].isMvp = true
      }

      this.setData({ members: memberInfos })
    } catch (err) {
      console.error('[loadMembers] error:', err)
    }
  },

  /**
   * 监听消息（实时）
   */
  watchMessages() {
    const db = wx.cloud.database()
    const _ = db.command

    const watcher = db.collection('circle_messages')
      .where({
        circle_id: this.data.circleId
      })
      .orderBy('created_at', 'desc')
      .limit(100)
      .watch({
        onChange: (snapshot) => {
          const messages = snapshot.docs.map(msg => this.formatMessage(msg))
          this.setData({
            messages: messages.reverse()
          })
        },
        onError: (err) => {
          console.error('[watchMessages] error:', err)
        }
      })

    this.setData({ messageWatcher: watcher })
  },

  /**
   * 格式化消息
   */
  formatMessage(msg) {
    const time = new Date(msg.created_at)
    const hours = String(time.getHours()).padStart(2, '0')
    const minutes = String(time.getMinutes()).padStart(2, '0')
    const timeStr = `${hours}:${minutes}`

    return {
      ...msg,
      timeStr,
      isMine: msg._openid === this.data.openid,
      displayContent: msg.type === 'checkin'
        ? `✅ 完成打卡 (${msg.content})`
        : msg.content
    }
  },

  /**
   * 开始倒计时
   */
  startCountdown() {
    this.updateCountdown()
    this.countdownTimer = setInterval(() => {
      this.updateCountdown()
    }, 1000)
  },

  /**
   * 更新倒计时
   */
  updateCountdown() {
    const { circle } = this.data
    if (!circle) return

    const now = new Date()
    const endAt = new Date(circle.end_at)
    const diff = endAt - now

    if (diff <= 0) {
      this.setData({ countdown: '已结束' })
      clearInterval(this.countdownTimer)
      return
    }

    const hours = Math.floor(diff / (1000 * 60 * 60))
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
    const seconds = Math.floor((diff % (1000 * 60)) / 1000)

    const countdown = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
    this.setData({ countdown })
  },

  /**
   * 获取今天的日期 YYYY-MM-DD
   */
  getTodayDate() {
    const now = new Date()
    const year = now.getFullYear()
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const day = String(now.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  },

  /**
   * 输入消息
   */
  onMessageInput(e) {
    this.setData({ messageText: e.detail.value })
  },

  /**
   * 发送消息
   */
  async sendMessage() {
    const { messageText, circle } = this.data

    if (!messageText || messageText.trim().length === 0) {
      wx.showToast({
        title: '请输入消息',
        icon: 'none'
      })
      return
    }

    if (circle.status !== 'ongoing') {
      wx.showToast({
        title: '圈子已结束',
        icon: 'none'
      })
      return
    }

    try {
      // 调用云函数发送消息
      await wx.cloud.callFunction({
        name: 'circle-send-message',
        data: {
          circle_id: this.data.circleId,
          type: 'text',
          content: messageText.trim()
        }
      })

      this.setData({ messageText: '' })
    } catch (err) {
      console.error('[sendMessage] error:', err)
      wx.showToast({
        title: '发送失败',
        icon: 'none'
      })
    }
  },

  /**
   * 加入圈子
   */
  async joinCircle() {
    try {
      const result = await wx.cloud.callFunction({
        name: 'circle-join',
        data: {
          circle_id: this.data.circleId
        }
      })

      if (result.result.success) {
        wx.showToast({
          title: '加入成功',
          icon: 'success'
        })

        this.setData({ hasJoined: true })
        await this.loadCircle()
        await this.loadMembers()
        this.watchMessages()
        this.startCountdown()
      } else {
        wx.showToast({
          title: result.result.errMsg || '加入失败',
          icon: 'none'
        })
      }
    } catch (err) {
      console.error('[joinCircle] error:', err)
      wx.showToast({
        title: '加入失败',
        icon: 'none'
      })
    }
  },

  /**
   * 离开圈子
   */
  async leaveCircle() {
    wx.showModal({
      title: '确认离开',
      content: '离开后将无法再进入此圈子',
      success: async (res) => {
        if (res.confirm) {
          try {
            // 更新成员关系
            const members = await db.query('circle_members', {
              where: {
                circle_id: this.data.circleId,
                _openid: this.data.openid,
                left_at: db.command.eq(null)
              },
              limit: 1
            })

            if (members.length > 0) {
              await db.update('circle_members', members[0]._id, {
                left_at: db.db.serverDate()
              })

              // 更新圈子人数
              await db.db.collection('circles').doc(this.data.circleId).update({
                data: {
                  member_count: db.command.inc(-1)
                }
              })

              wx.showToast({
                title: '已离开',
                icon: 'success'
              })

              setTimeout(() => {
                wx.navigateBack()
              }, 1500)
            }
          } catch (err) {
            console.error('[leaveCircle] error:', err)
            wx.showToast({
              title: '操作失败',
              icon: 'none'
            })
          }
        }
      }
    })
  },

  /**
   * 快捷打卡
   */
  quickCheckin() {
    wx.navigateTo({
      url: '/pages/index/index'
    })
  },

  /**
   * 返回上一页
   */
  goBack() {
    wx.navigateBack()
  },

  /**
   * 为成员加油/点赞
   */
  encourage(e) {
    const name = e.currentTarget.dataset.name || '成员'
    wx.showToast({ title: `已鼓励 ${name} 👍`, icon: 'none' })
  },

  /**
   * 返回上一页（返回按钮）
   */
  onBackTap() {
    wx.navigateBack()
  },

  /**
   * 分享圈子
   */
  onShareAppMessage() {
    const { circle } = this.data
    return {
      title: `邀请你加入「${circle.name}」`,
      path: `/pages/circle-room/circle-room?id=${this.data.circleId}&joined=false`
    }
  }
})