// 云函数入口文件 - 加入圈子
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command

/**
 * 加入圈子云函数
 * 功能：检查状态、检查容量、原子自增成员数、写入成员关系
 *
 * 参数：
 * - circle_id: 圈子ID
 */
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  const { circle_id } = event

  // 参数校验
  if (!circle_id) {
    return {
      success: false,
      errMsg: '缺少圈子ID'
    }
  }

  try {
    // 0. 封禁检查：被多次举报的用户临时禁言，禁止加入圈子
    const bannedCheck = await checkBanned(openid)
    if (bannedCheck.banned) {
      return {
        success: false,
        errMsg: bannedCheck.errMsg
      }
    }

    // 1. 查询圈子信息
    const circleRes = await db.collection('circles').doc(circle_id).get()
    const circle = circleRes.data

    if (!circle) {
      return {
        success: false,
        errMsg: '圈子不存在'
      }
    }

    // 2. 检查状态（只有招募中才能加入）
    if (circle.status !== 'recruiting') {
      return {
        success: false,
        errMsg: '圈子已开始，无法加入'
      }
    }

    // 3. 检查是否已加入
    const memberRes = await db.collection('circle_members')
      .where({
        circle_id,
        _openid: openid,
        left_at: _.eq(null)
      })
      .get()

    if (memberRes.data.length > 0) {
      return {
        success: false,
        errMsg: '已加入此圈子'
      }
    }

    // 4. 检查容量（事务）
    const transaction = await db.startTransaction()

    try {
      // 重新查询圈子（锁定）
      const circleLockRes = await transaction.collection('circles').doc(circle_id).get()
      const circleLock = circleLockRes.data

      // 检查容量
      if (circleLock.member_count >= circleLock.max_members) {
        await transaction.rollback()
        return {
          success: false,
          errMsg: '圈子已满员'
        }
      }

      // 5. 原子自增成员数
      await transaction.collection('circles').doc(circle_id).update({
        data: {
          member_count: _.inc(1),
          updated_at: db.serverDate()
        }
      })

      // 6. 写入成员关系
      await transaction.collection('circle_members').add({
        data: {
          circle_id,
          _openid: openid,
          role: 'member',
          joined_at: db.serverDate(),
          left_at: null
        }
      })

      // 提交事务
      await transaction.commit()

      return {
        success: true,
        message: '加入成功',
        data: {
          member_count: circleLock.member_count + 1
        }
      }
    } catch (err) {
      await transaction.rollback()
      throw err
    }
  } catch (err) {
    console.error('[circle-join] error:', err)
    return {
      success: false,
      errMsg: err.message || '加入失败',
      error: err
    }
  }
}

/**
 * 封禁检查
 * 用户被举报达阈值后 user_profiles.banned 会写入 banned_at（封禁到期时间）。
 * 到期时间未过则拒绝加入；已过期则视为解封。
 *
 * @param {string} openid 用户 openid
 * @returns {Promise<{banned: boolean, errMsg?: string}>}
 */
async function checkBanned(openid) {
  try {
    const profileRes = await db.collection('user_profiles')
      .where({ _openid: openid })
      .get()

    const profile = profileRes.data[0]
    if (!profile || !profile.banned || !profile.banned.banned_at) {
      return { banned: false }
    }

    const banUntil = new Date(profile.banned.banned_at).getTime()
    if (Date.now() < banUntil) {
      const remainHours = Math.ceil((banUntil - Date.now()) / (60 * 60 * 1000))
      return {
        banned: true,
        errMsg: `你因多次违规已被禁言，约 ${remainHours} 小时后解除`
      }
    }
    return { banned: false }
  } catch (err) {
    // 查询失败时放行，记日志便于排查
    console.error('[circle-join] checkBanned error:', err)
    return { banned: false }
  }
}