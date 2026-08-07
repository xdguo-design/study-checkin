// 云函数入口文件 - 发送圈子消息
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command

/**
 * 发送圈子消息云函数
 * 功能：检查圈子状态、写入消息
 *
 * 参数：
 * - circle_id: 圈子ID
 * - type: 消息类型（text/checkin）
 * - content: 消息内容
 */
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  const { circle_id, type, content } = event

  // 参数校验
  if (!circle_id) {
    return {
      success: false,
      errMsg: '缺少圈子ID'
    }
  }

  if (!type || !['text', 'checkin'].includes(type)) {
    return {
      success: false,
      errMsg: '消息类型无效'
    }
  }

  if (!content || content.trim().length === 0) {
    return {
      success: false,
      errMsg: '消息内容不能为空'
    }
  }

  try {
    // 1. 查询圈子状态
    const circleRes = await db.collection('circles').doc(circle_id).get()
    const circle = circleRes.data

    if (!circle) {
      return {
        success: false,
        errMsg: '圈子不存在'
      }
    }

    // 2. 检查状态（只有进行中才能发消息）
    if (circle.status !== 'ongoing') {
      return {
        success: false,
        errMsg: '圈子已结束，无法发送消息'
      }
    }

    // 3. 检查是否是成员
    const memberRes = await db.collection('circle_members')
      .where({
        circle_id,
        _openid: openid,
        left_at: _.eq(null)
      })
      .get()

    if (memberRes.data.length === 0) {
      return {
        success: false,
        errMsg: '未加入此圈子'
      }
    }

    // 4. 写入消息
    const messageData = {
      circle_id,
      _openid: openid,
      type,
      content: content.trim(),
      created_at: db.serverDate()
    }

    const result = await db.collection('circle_messages').add({
      data: messageData
    })

    return {
      success: true,
      message: '消息发送成功',
      data: {
        _id: result._id
      }
    }
  } catch (err) {
    console.error('[circle-send-message] error:', err)
    return {
      success: false,
      errMsg: err.message || '发送失败',
      error: err
    }
  }
}