// 云函数入口文件 - 举报圈子消息
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command

// 举报达阈值自动封禁（临时禁言）
const BAN_THRESHOLD = 3
const BAN_HOURS = 24

/**
 * 举报圈子消息云函数
 * 功能：校验举报合法性、写入举报记录、累计被举报数、达阈值自动封禁
 *
 * 参数：
 * - message_id: 被举报的消息ID
 * - circle_id: 圈子ID
 * - reason: 举报理由（可选）
 *
 * 集合：
 * - reports: { _openid(举报人), reported_openid, message_id, circle_id, reason, status, created_at }
 * - user_profiles: 增加 banned 字段 { banned_at, reason, report_count }
 */
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  const { message_id, circle_id, reason } = event

  // 参数校验
  if (!message_id) {
    return {
      success: false,
      errMsg: '缺少消息ID'
    }
  }

  if (!circle_id) {
    return {
      success: false,
      errMsg: '缺少圈子ID'
    }
  }

  try {
    // 1. 查询消息是否存在
    const msgRes = await db.collection('circle_messages').doc(message_id).get()
    const msg = msgRes.data

    if (!msg || msg.circle_id !== circle_id) {
      return {
        success: false,
        errMsg: '消息不存在'
      }
    }

    // 2. 不能举报自己的消息
    if (msg._openid === openid) {
      return {
        success: false,
        errMsg: '不能举报自己的消息'
      }
    }

    // 3. 防止重复举报：同一用户对同一消息只能举报一次
    const dupRes = await db.collection('reports')
      .where({
        message_id,
        _openid: openid
      })
      .get()

    if (dupRes.data.length > 0) {
      return {
        success: false,
        errMsg: '你已举报过这条消息'
      }
    }

    // 4. 写入举报记录
    const reportData = {
      _openid: openid, // 举报人
      reported_openid: msg._openid, // 被举报人
      message_id,
      circle_id,
      reason: reason || '',
      content_snippet: String(msg.content || '').slice(0, 50),
      status: 'pending', // pending 待处理 / processed 已处理 / dismissed 已驳回
      created_at: db.serverDate()
    }

    const addRes = await db.collection('reports').add({
      data: reportData
    })

    // 5. 累计被举报数，达阈值自动封禁（临时禁言）
    let banned = false
    let bannedAt = null
    const reportCount = await db.collection('reports')
      .where({ reported_openid: msg._openid, status: 'pending' })
      .count()

    if (reportCount.total >= BAN_THRESHOLD) {
      // 幂等：已封禁则不重复设置
      const profileRes = await db.collection('user_profiles')
        .where({ _openid: msg._openid })
        .get()

      const existingBan = profileRes.data[0] && profileRes.data[0].banned
      if (!existingBan || !existingBan.banned_at || Date.now() > new Date(existingBan.banned_at).getTime()) {
        bannedAt = new Date(Date.now() + BAN_HOURS * 60 * 60 * 1000)
        if (profileRes.data.length > 0) {
          await db.collection('user_profiles').doc(profileRes.data[0]._id).update({
            data: {
              banned: {
                banned_at: bannedAt,
                reason: '多次被举报违规内容',
                report_count: reportCount.total
              },
              updated_at: db.serverDate()
            }
          })
        } else {
          await db.collection('user_profiles').add({
            data: {
              _openid: msg._openid,
              banned: {
                banned_at: bannedAt,
                reason: '多次被举报违规内容',
                report_count: reportCount.total
              },
              created_at: db.serverDate(),
              updated_at: db.serverDate()
            }
          })
        }
        banned = true
      }
    }

    return {
      success: true,
      message: '举报成功，我们会尽快处理',
      data: {
        _id: addRes._id,
        report_count: reportCount.total,
        banned
      }
    }
  } catch (err) {
    console.error('[circle-report-message] error:', err)
    return {
      success: false,
      errMsg: err.message || '举报失败',
      error: err
    }
  }
}
