// 云函数入口文件 - 统计刷新定时任务
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command

/**
 * 统计刷新云函数（定时任务）
 * 功能：
 * - 每日0点执行
 * - 更新连续天数（如果昨天未打卡，清零）
 * - 重置今日进度缓存
 * - 清理过期数据（可选）
 */
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()

  console.log('[stats-refresh] 开始执行，时间：', new Date().toISOString())

  try {
    // 1. 获取所有用户统计
    const statsRes = await db.collection('stats')
      .limit(1000)
      .get()

    const stats = statsRes.data
    const today = getTodayDate()
    const yesterday = addDays(today, -1)

    console.log(`[stats-refresh] 找到 ${stats.length} 个用户统计记录`)

    // 2. 批量更新统计
    const updateResults = []
    for (const stat of stats) {
      try {
        const result = await updateUserStats(stat, today, yesterday)
        updateResults.push({
          openid: stat._openid,
          success: result.success,
          message: result.message
        })
      } catch (err) {
        console.error(`[stats-refresh] 更新用户 ${stat._openid} 失败:`, err)
        updateResults.push({
          openid: stat._openid,
          success: false,
          error: err.message
        })
      }
    }

    // 3. 统计结果
    const successCount = updateResults.filter(r => r.success).length
    const failCount = updateResults.length - successCount

    console.log(`[stats-refresh] 执行完成，成功 ${successCount}，失败 ${failCount}`)

    return {
      success: true,
      message: '统计刷新完成',
      data: {
        total: stats.length,
        success: successCount,
        failed: failCount,
        results: updateResults
      }
    }
  } catch (err) {
    console.error('[stats-refresh] 执行失败:', err)
    return {
      success: false,
      errMsg: err.message || '统计刷新失败',
      error: err
    }
  }
}

/**
 * 更新用户统计
 */
async function updateUserStats(stat, today, yesterday) {
  try {
    // 1. 检查昨天是否打卡
    const lastCheckinDate = stat.last_checkin_date

    // 如果最近打卡日期是昨天之前，说明断签了
    if (lastCheckinDate && lastCheckinDate < yesterday) {
      console.log(`[stats-refresh] 用户 ${stat._openid} 断签，清零连续天数`)

      // 更新连续天数为0
      await db.collection('stats').doc(stat._id).update({
        data: {
          current_streak: 0,
          updated_at: db.serverDate()
        }
      })

      return {
        success: true,
        message: '断签，连续天数已清零'
      }
    }

    // 2. 如果昨天打卡了，检查连续天数是否正确
    if (lastCheckinDate === yesterday) {
      // 重新计算连续天数
      const streakInfo = await calculateStreak(stat._openid, today)

      await db.collection('stats').doc(stat._id).update({
        data: {
          current_streak: streakInfo.currentStreak,
          longest_streak: streakInfo.longestStreak,
          updated_at: db.serverDate()
        }
      })

      return {
        success: true,
        message: `连续天数更新为 ${streakInfo.currentStreak}`
      }
    }

    // 3. 今天刚打卡，无需更新
    return {
      success: true,
      message: '无需更新'
    }
  } catch (err) {
    console.error(`[updateUserStats] error:`, err)
    throw err
  }
}

/**
 * 计算连续天数
 */
async function calculateStreak(openid, today) {
  try {
    // 获取所有打卡日期（去重），排除未来预打卡（type:'pre' / 晚于今天的日期），避免虚增连续
    const checkinsRes = await db.collection('check_ins')
      .where({
        _openid: openid
      })
      .field({
        date: true,
        type: true
      })
      .orderBy('date', 'desc')
      .limit(1000)
      .get()

    // 只统计今天及以前、非预打卡的记录
    const valid = (checkinsRes.data || []).filter(c => c.date && c.type !== 'pre' && c.date <= today)

    // 去重日期
    const dateSet = new Set(valid.map(c => c.date))
    const dates = Array.from(dateSet).sort().reverse()

    if (dates.length === 0) {
      return { currentStreak: 0, longestStreak: 0 }
    }

    // 计算当前连续天数
    let currentStreak = 0
    let cursor = today

    // 如果今天没打卡，从昨天开始算
    if (!dateSet.has(cursor)) {
      const yesterday = addDays(cursor, -1)
      cursor = yesterday
    }

    while (dateSet.has(cursor)) {
      currentStreak++
      cursor = addDays(cursor, -1)
    }

    // 计算最长连续天数
    let longestStreak = 0
    let tempStreak = 0
    let prevDate = null

    for (const date of dates.reverse()) {
      if (!prevDate) {
        tempStreak = 1
      } else {
        const diff = daysBetween(prevDate, date)
        if (diff === 1) {
          tempStreak++
        } else {
          tempStreak = 1
        }
      }
      longestStreak = Math.max(longestStreak, tempStreak)
      prevDate = date
    }

    return { currentStreak, longestStreak }
  } catch (err) {
    console.error('[calculateStreak] error:', err)
    return { currentStreak: 0, longestStreak: 0 }
  }
}

/**
 * 工具函数
 */
function getTodayDate() {
  const now = new Date()
  const beijingTime = new Date(now.getTime() + 8 * 60 * 60 * 1000)
  const year = beijingTime.getUTCFullYear()
  const month = String(beijingTime.getUTCMonth() + 1).padStart(2, '0')
  const day = String(beijingTime.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function addDays(dateStr, days) {
  const date = new Date(dateStr)
  date.setDate(date.getDate() + days)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function daysBetween(date1, date2) {
  const d1 = new Date(date1)
  const d2 = new Date(date2)
  const diffTime = Math.abs(d2 - d1)
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  return diffDays
}