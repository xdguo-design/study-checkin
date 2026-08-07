// 云函数入口文件 - 同桌点赞功能
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command

/**
 * 同桌点赞云函数
 * 功能：给同桌点赞，每天只能点赞一次
 */
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  const { toOpenid } = event

  // 参数校验
  if (!toOpenid) {
    return {
      success: false,
      errMsg: '缺少目标用户ID'
    }
  }

  // 不能给自己点赞
  if (toOpenid === openid) {
    return {
      success: false,
      errMsg: '不能给自己点赞'
    }
  }

  try {
    // 1. 检查是否是同桌关系
    const deskmateRes = await db.collection('deskmates')
      .where({
        openids: _.all([openid, toOpenid]),
        status: 'active'
      })
      .get()

    if (deskmateRes.data.length === 0) {
      return {
        success: false,
        errMsg: '不是同桌关系'
      }
    }

    // 2. 获取今天的日期
    const today = getTodayDate()

    // 3. 检查今天是否已经点赞
    const existingLikeRes = await db.collection('deskmate_likes')
      .where({
        from_openid: openid,
        to_openid: toOpenid,
        date: today
      })
      .get()

    if (existingLikeRes.data.length > 0) {
      return {
        success: false,
        errMsg: '今天已经点赞过了'
      }
    }

    // 4. 记录点赞
    await db.collection('deskmate_likes').add({
      data: {
        from_openid: openid,
        to_openid: toOpenid,
        date: today,
        created_at: db.serverDate()
      }
    })

    // 5. 发送订阅消息通知（可选）
    try {
      await cloud.openapi.subscribeMessage.send({
        touser: toOpenid,
        page: 'pages/deskmate/deskmate',
        lang: 'zh_CN',
        data: {
          thing1: {
            value: '同桌点赞'
          },
          thing2: {
            value: '你的同桌给你点赞了，继续保持！'
          },
          date3: {
            value: formatDate(new Date())
          }
        },
        templateId: 'YOUR_TEMPLATE_ID', // 需要在微信公众平台配置模板ID
        miniprogramState: 'developer'
      })
    } catch (msgErr) {
      // 订阅消息发送失败不影响主要流程
      console.log('[subscribeMessage] send failed:', msgErr)
    }

    return {
      success: true,
      message: '点赞成功'
    }
  } catch (err) {
    console.error('[deskmate-like] error:', err)
    return {
      success: false,
      errMsg: err.message || '点赞失败'
    }
  }
}

/**
 * 获取今天的日期 YYYY-MM-DD（北京时间）
 */
function getTodayDate() {
  const now = new Date()
  // 北京时间 UTC+8
  const beijingTime = new Date(now.getTime() + 8 * 60 * 60 * 1000)
  const year = beijingTime.getUTCFullYear()
  const month = String(beijingTime.getUTCMonth() + 1).padStart(2, '0')
  const day = String(beijingTime.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * 格式化日期
 */
function formatDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  return `${year}-${month}-${day} ${hour}:${minute}`
}