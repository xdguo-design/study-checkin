// 云函数入口文件 - 补卡功能
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command

// 补卡配置
const MAKEUP_CONFIG = {
  MAX_DAYS_AGO: 7, // 最多补过去 7 天
  MAX_MONTHLY_COUNT: 3 // 每月最多 3 次
}

/**
 * 补卡云函数
 * 功能：补卡（限制：过去7天内，每月3次）
 *
 * 参数：
 * - plan_id: 计划ID
 * - date: 补卡日期（YYYY-MM-DD）
 * - done_tasks: 已完成任务数组
 * - values: 数值记录对象（可选）
 * - mood: 心情（可选）
 * - note: 笔记（可选）
 */
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  const { plan_id, date, done_tasks, values, mood, note } = event

  // 参数校验
  if (!plan_id) {
    return {
      success: false,
      errMsg: '缺少计划ID'
    }
  }

  if (!date) {
    return {
      success: false,
      errMsg: '缺少补卡日期'
    }
  }

  if (!done_tasks || !Array.isArray(done_tasks) || done_tasks.length === 0) {
    return {
      success: false,
      errMsg: '至少需要完成一个任务'
    }
  }

  // 日期格式校验
  if (!isValidDate(date)) {
    return {
      success: false,
      errMsg: '日期格式错误'
    }
  }

  const today = getTodayDate()

  try {
    // 1. 检查计划是否存在
    const planRes = await db.collection('plans').doc(plan_id).get()
    const plan = planRes.data

    if (!plan) {
      return {
        success: false,
        errMsg: '计划不存在'
      }
    }

    // 2. 检查是否可以补卡
    const validateResult = await validateMakeup(openid, date, today)
    if (!validateResult.valid) {
      return {
        success: false,
        errMsg: validateResult.errMsg
      }
    }

    // 3. 检查该日期是否已打卡
    const existRes = await db.collection('check_ins')
      .where({
        _openid: openid,
        plan_id,
        date: date
      })
      .get()

    if (existRes.data.length > 0) {
      // 已有打卡记录，直接更新
      const updateData = {
        done_tasks: done_tasks || [],
        values: values || {},
        mood: mood || null,
        note: note || '',
        is_makeup: existRes.data[0].is_makeup, // 保持原状态
        updated_at: db.serverDate()
      }

      await db.collection('check_ins').doc(existRes.data[0]._id).update({
        data: updateData
      })

      return {
        success: true,
        message: '更新打卡记录成功',
        isMakeup: false
      }
    }

    // 4. 创建补卡记录
    const checkinData = {
      _openid: openid,
      plan_id,
      date: date,
      done_tasks: done_tasks || [],
      values: values || {},
      mood: mood || null,
      note: note || '',
      is_makeup: true,
      created_at: db.serverDate(),
      updated_at: db.serverDate()
    }

    await db.collection('check_ins').add({
      data: checkinData
    })

    // 5. 记录补卡次数（存储在用户设置中，这里简化为 stats 集合的一个字段）
    await updateMakeupCount(openid)

    // 6. 更新用户统计
    const statsUpdate = await updateUserStats(openid)

    return {
      success: true,
      message: '补卡成功',
      isMakeup: true,
      stats: statsUpdate
    }
  } catch (err) {
    console.error('[makeup] error:', err)
    return {
      success: false,
      errMsg: err.message || '补卡失败',
      error: err
    }
  }
}

/**
 * 验证是否可以补卡
 */
async function validateMakeup(openid, date, today) {
  // 1. 检查日期是否在允许范围内（过去 7 天）
  const daysDiff = daysBetween(date, today)
  // daysBetween 取绝对值，需额外拒绝今天及未来日期（避免 abs 造成的绕过）
  if (date >= today) {
    return {
      valid: false,
      errMsg: '不能补卡今天或未来的日期'
    }
  }
  if (daysDiff <= 0) {
    return {
      valid: false,
      errMsg: '不能补卡今天或未来的日期'
    }
  }

  if (daysDiff > MAKEUP_CONFIG.MAX_DAYS_AGO) {
    return {
      valid: false,
      errMsg: `只能补过去 ${MAKEUP_CONFIG.MAX_DAYS_AGO} 天内的卡`
    }
  }

  // 2. 检查本月补卡次数
  const makeupCount = await getMonthlyMakeupCount(openid)
  if (makeupCount >= MAKEUP_CONFIG.MAX_MONTHLY_COUNT) {
    return {
      valid: false,
      errMsg: `本月补卡次数已达上限（${MAKEUP_CONFIG.MAX_MONTHLY_COUNT}次）`
    }
  }

  return { valid: true }
}

/**
 * 获取本月补卡次数
 */
async function getMonthlyMakeupCount(openid) {
  try {
    const statsRes = await db.collection('stats').where({
      _openid: openid
    }).get()

    if (statsRes.data.length === 0) {
      return 0
    }

    const stats = statsRes.data[0]

    // 检查是否需要重置（跨月）
    const now = new Date()
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`

    if (stats.makeup_month !== currentMonth) {
      // 跨月，重置计数
      await db.collection('stats').doc(stats._id).update({
        data: {
          makeup_month: currentMonth,
          makeup_count: 0
        }
      })
      return 0
    }

    return stats.makeup_count || 0
  } catch (err) {
    console.error('[getMonthlyMakeupCount] error:', err)
    return 0
  }
}

/**
 * 更新补卡次数
 */
async function updateMakeupCount(openid) {
  try {
    const statsRes = await db.collection('stats').where({
      _openid: openid
    }).get()

    if (statsRes.data.length === 0) {
      // 创建统计记录
      const now = new Date()
      const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`

      await db.collection('stats').add({
        data: {
          _openid: openid,
          total_days: 0,
          current_streak: 0,
          longest_streak: 0,
          makeup_month: currentMonth,
          makeup_count: 1,
          year_heatmap: {},
          created_at: db.serverDate(),
          updated_at: db.serverDate()
        }
      })
    } else {
      // 增加补卡次数
      await db.collection('stats').doc(statsRes.data[0]._id).update({
        data: {
          makeup_count: _.inc(1),
          updated_at: db.serverDate()
        }
      })
    }
  } catch (err) {
    console.error('[updateMakeupCount] error:', err)
  }
}

/**
 * 更新用户统计（与 checkin 类似，但需要重新计算连续天数）
 */
async function updateUserStats(openid) {
  try {
    // 1. 获取或创建用户统计记录
    let statsRes = await db.collection('stats').where({
      _openid: openid
    }).get()

    let stats = statsRes.data[0]

    if (!stats) {
      // 首次打卡，创建统计记录
      const newStats = {
        _openid: openid,
        total_days: 1,
        current_streak: 1,
        longest_streak: 1,
        last_checkin_date: getTodayDate(),
        year_heatmap: {},
        created_at: db.serverDate(),
        updated_at: db.serverDate()
      }

      await db.collection('stats').add({
        data: newStats
      })

      return newStats
    }

    // 2. 计算总打卡天数（去重，排除未来预打卡，与其余统计口径一致）
    const todayStr = getTodayDate()
    const checkinsRes = await db.collection('check_ins')
      .where({
        _openid: openid
      })
      .field({
        date: true,
        type: true
      })
      .get()

    const validDates = (checkinsRes.data || []).filter(c => c.date && c.type !== 'pre' && c.date <= todayStr)
    const dateSet = new Set(validDates.map(c => c.date))
    const totalDays = dateSet.size

    // 3. 更新年度热力图
    const yearHeatmap = {}
    validDates.forEach(c => {
      if (yearHeatmap[c.date]) {
        yearHeatmap[c.date]++
      } else {
        yearHeatmap[c.date] = 1
      }
    })

    // 4. 计算连续天数
    const today = getTodayDate()
    const streakInfo = await calculateStreak(openid, today)

    // 5. 更新数据库
    const updateData = {
      total_days: totalDays,
      current_streak: streakInfo.currentStreak,
      longest_streak: streakInfo.longestStreak,
      last_checkin_date: today,
      year_heatmap: yearHeatmap,
      updated_at: db.serverDate()
    }

    await db.collection('stats').doc(stats._id).update({
      data: updateData
    })

    return {
      total_days: totalDays,
      current_streak: streakInfo.currentStreak,
      longest_streak: streakInfo.longestStreak
    }
  } catch (err) {
    console.error('[updateUserStats] error:', err)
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

function isValidDate(dateStr) {
  const regex = /^\d{4}-\d{2}-\d{2}$/
  if (!regex.test(dateStr)) return false
  const date = new Date(dateStr)
  return date instanceof Date && !isNaN(date)
}

function daysBetween(date1, date2) {
  const d1 = new Date(date1)
  const d2 = new Date(date2)
  const diffTime = Math.abs(d2 - d1)
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  return diffDays
}

function addDays(dateStr, days) {
  const date = new Date(dateStr)
  date.setDate(date.getDate() + days)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}