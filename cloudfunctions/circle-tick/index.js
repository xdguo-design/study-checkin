// 云函数入口文件 - 圈子定时任务
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command

/**
 * 圈子定时任务云函数
 * 触发：定时器每1分钟
 * 功能：检查状态流转
 * - recruiting → ongoing（start_at ≤ now）
 * - ongoing → ended（end_at ≤ now）
 */
exports.main = async (event, context) => {
  const now = new Date()
  const results = {
    recruiting_to_ongoing: 0,
    ongoing_to_ended: 0,
    errors: []
  }

  try {
    // 1. 处理 recruiting → ongoing
    const recruitingCircles = await db.collection('circles')
      .where({
        status: 'recruiting',
        start_at: _.lte(now)
      })
      .get()

    for (const circle of recruitingCircles.data) {
      try {
        // 更新状态
        await db.collection('circles').doc(circle._id).update({
          data: {
            status: 'ongoing',
            updated_at: db.serverDate()
          }
        })

        // TODO: 推送订阅消息给所有成员"圈子已开始"
        // await sendStartNotification(circle._id)

        results.recruiting_to_ongoing++
      } catch (err) {
        console.error(`[circle-tick] update recruiting circle ${circle._id} error:`, err)
        results.errors.push({
          circle_id: circle._id,
          action: 'recruiting_to_ongoing',
          error: err.message
        })
      }
    }

    // 2. 处理 ongoing → ended
    const ongoingCircles = await db.collection('circles')
      .where({
        status: 'ongoing',
        end_at: _.lte(now)
      })
      .get()

    for (const circle of ongoingCircles.data) {
      try {
        // 生成总结
        const summary = await generateSummary(circle._id)

        // 更新状态和总结
        await db.collection('circles').doc(circle._id).update({
          data: {
            status: 'ended',
            summary,
            updated_at: db.serverDate()
          }
        })

        // TODO: 推送订阅消息给所有成员"圈子已结束"
        // await sendEndNotification(circle._id, summary)

        results.ongoing_to_ended++
      } catch (err) {
        console.error(`[circle-tick] update ongoing circle ${circle._id} error:`, err)
        results.errors.push({
          circle_id: circle._id,
          action: 'ongoing_to_ended',
          error: err.message
        })
      }
    }

    return {
      success: true,
      message: '定时任务执行完成',
      data: results
    }
  } catch (err) {
    console.error('[circle-tick] error:', err)
    return {
      success: false,
      errMsg: err.message || '定时任务执行失败',
      error: err,
      data: results
    }
  }
}

/**
 * 生成圈子总结
 * @param {string} circleId 圈子ID
 */
async function generateSummary(circleId) {
  try {
    // 1. 查询成员
    const membersRes = await db.collection('circle_members')
      .where({
        circle_id: circleId,
        left_at: _.eq(null)
      })
      .get()

    // 2. 查询消息数量
    const messagesRes = await db.collection('circle_messages')
      .where({
        circle_id: circleId
      })
      .count()

    // 3. 构建总结
    const summary = {
      member_count: membersRes.data.length,
      message_count: messagesRes.total,
      generated_at: db.serverDate()
    }

    return summary
  } catch (err) {
    console.error('[generateSummary] error:', err)
    return {
      member_count: 0,
      message_count: 0,
      generated_at: db.serverDate()
    }
  }
}