// 云函数入口文件 - 同桌提醒功能
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command

/**
 * 同桌提醒云函数
 * 功能：检查同桌是否未打卡，并发送提醒
 * 触发方式：定时触发器（每天22:00）
 */
exports.main = async (event, context) => {
  try {
    // 获取今天的日期
    const today = getTodayDate()

    // 1. 获取所有活跃的同桌关系
    const deskmatesRes = await db.collection('deskmates')
      .where({
        status: 'active'
      })
      .get()

    const deskmates = deskmatesRes.data

    if (deskmates.length === 0) {
      return {
        success: true,
        message: '没有同桌关系'
      }
    }

    // 2. 遍历每对同桌关系
    const results = []

    for (const relation of deskmates) {
      const [openidA, openidB] = relation.openids

      // 检查A是否未打卡，提醒B去提醒A
      const resultA = await checkAndRemind(openidA, openidB, today)
      if (resultA.sent) {
        results.push(resultA)
      }

      // 检查B是否未打卡，提醒A去提醒B
      const resultB = await checkAndRemind(openidB, openidA, today)
      if (resultB.sent) {
        results.push(resultB)
      }
    }

    return {
      success: true,
      message: `发送了 ${results.length} 条提醒`,
      results
    }
  } catch (err) {
    console.error('[deskmate-remind] error:', err)
    return {
      success: false,
      errMsg: err.message || '提醒失败'
    }
  }
}

/**
 * 检查用户是否未打卡，如果是则提醒同桌
 */
async function checkAndRemind(notCheckedOpenid, toRemindOpenid, today) {
  try {
    // 1. 检查该用户今天是否打卡
    const checkinsRes = await db.collection('check_ins')
      .where({
        _openid: notCheckedOpenid,
        date: today
      })
      .get()

    // 如果已打卡，不需要提醒
    if (checkinsRes.data.length > 0) {
      return {
        sent: false,
        reason: '已打卡'
      }
    }

    // 2. 检查被提醒用户是否开启了同桌提醒
    const settingsRes = await db.collection('user_settings')
      .where({
        _openid: toRemindOpenid
      })
      .get()

    // 默认开启提醒
    const settings = settingsRes.data[0]
    if (settings && settings.deskmateReminder === false) {
      return {
        sent: false,
        reason: '已关闭提醒'
      }
    }

    // 3. 发送订阅消息提醒
    try {
      await cloud.openapi.subscribeMessage.send({
        touser: toRemindOpenid,
        page: 'pages/deskmate/deskmate',
        lang: 'zh_CN',
        data: {
          thing1: {
            value: '同桌提醒'
          },
          thing2: {
            value: '你的同桌今天还没打卡，去提醒一下ta吧！'
          },
          date3: {
            value: formatDateTime(new Date())
          }
        },
        templateId: 'YOUR_REMIND_TEMPLATE_ID', // 需要在微信公众平台配置模板ID
        miniprogramState: 'developer'
      })

      return {
        sent: true,
        notCheckedOpenid,
        toRemindOpenid
      }
    } catch (msgErr) {
      console.log('[subscribeMessage] send failed:', msgErr)
      return {
        sent: false,
        reason: '消息发送失败',
        error: msgErr.message
      }
    }
  } catch (err) {
    console.error('[checkAndRemind] error:', err)
    return {
      sent: false,
      reason: '检查失败',
      error: err.message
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
 * 格式化日期时间
 */
function formatDateTime(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  return `${year}-${month}-${day} ${hour}:${minute}`
}