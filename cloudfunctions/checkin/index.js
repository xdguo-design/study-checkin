// 云函数入口文件 - 打卡功能
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command

/**
 * 打卡云函数
 * 功能：写入打卡记录、更新统计、推送订阅消息
 *
 * 参数：
 * - plan_id: 计划ID
 * - done_tasks: 已完成任务数组
 * - values: 数值记录对象（可选）
 * - mood: 心情（可选）
 * - note: 笔记（可选）
 */
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  const { plan_id, done_tasks, values, mood, note } = event

  // 参数校验
  if (!plan_id) {
    return {
      success: false,
      errMsg: '缺少计划ID'
    }
  }

  if (!done_tasks || !Array.isArray(done_tasks) || done_tasks.length === 0) {
    return {
      success: false,
      errMsg: '至少需要完成一个任务'
    }
  }

  // 获取今天的日期（北京时间）
  const today = getTodayDate()

  try {
    // 0. 自愈：奖励/打卡相关集合缺失时自动创建（避免 DATABASE_COLLECTION_NOT_EXIST）
    if (typeof db.createCollection === 'function') {
      for (const name of ['stats', 'check_ins', 'rewards', 'reward_grants']) {
        try {
          await db.createCollection(name)
        } catch (e) {
          // 已存在：忽略
        }
      }
    }

    // 1. 检查计划是否存在
    const planRes = await db.collection('plans').doc(plan_id).get()
    const plan = planRes.data

    if (!plan) {
      return {
        success: false,
        errMsg: '计划不存在'
      }
    }

    // 2. 写入或更新打卡记录
    const checkinData = {
      _openid: openid,
      plan_id,
      date: today,
      done_tasks: done_tasks || [],
      values: values || {},
      mood: mood || null,
      note: note || '',
      is_makeup: false,
      updated_at: db.serverDate()
    }

    // 检查是否已存在打卡记录
    const existRes = await db.collection('check_ins')
      .where({
        _openid: openid,
        plan_id,
        date: today
      })
      .get()

    let isNewCheckin = false

    if (existRes.data.length === 0) {
      // 新打卡，添加记录
      checkinData.created_at = db.serverDate()
      await db.collection('check_ins').add({
        data: checkinData
      })
      isNewCheckin = true
    } else {
      // 已存在，更新记录
      await db.collection('check_ins').doc(existRes.data[0]._id).update({
        data: checkinData
      })
    }

    // 3. 更新用户统计（仅新打卡时更新累计天数）
    const statsUpdate = await updateUserStats(openid, plan_id, today, isNewCheckin)

    // 4. 发放奖励（仅新打卡时）
    let rewardGranted = null
    if (isNewCheckin && plan && plan.reward && plan.reward.enabled) {
      rewardGranted = await grantReward(openid, plan, today)
    }

    // 5. 检查成就解锁（仅新打卡时）
    let newAchievements = null
    if (isNewCheckin) {
      newAchievements = await checkAchievements(openid, statsUpdate.current_streak)
    }

    // 6. 推送同桌订阅消息（如果需要）
    // await notifyDeskMate(openid)

    return {
      success: true,
      message: '打卡成功',
      data: {
        isNew: isNewCheckin,
        stats: statsUpdate,
        reward: rewardGranted,
        achievements: newAchievements
      }
    }
  } catch (err) {
    console.error('[checkin] error:', err)
    return {
      success: false,
      errMsg: err.message || '打卡失败',
      error: err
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
 * 更新用户统计
 * @param {string} openid 用户openid
 * @param {string} plan_id 计划ID
 * @param {string} today 今日日期
 * @param {boolean} isNewCheckin 是否是新打卡
 */
async function updateUserStats(openid, plan_id, today, isNewCheckin) {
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
        last_checkin_date: today,
        year_heatmap: {
          [today]: 1
        },
        achievements: {},
        created_at: db.serverDate(),
        updated_at: db.serverDate()
      }

      await db.collection('stats').add({
        data: newStats
      })

      return newStats
    }

    // 2. 更新统计信息
    const updateData = {
      updated_at: db.serverDate()
    }

    // 更新最后打卡日期
    updateData.last_checkin_date = today

    // 如果是新打卡，更新累计天数
    if (isNewCheckin) {
      updateData.total_days = _.inc(1)
    }

    // 更新年度热力图
    const heatmapUpdate = {}
    heatmapUpdate[`year_heatmap.${today}`] = _.inc(1)
    updateData.year_heatmap = heatmapUpdate

    // 3. 计算连续天数
    const streakInfo = await calculateStreak(openid, today)
    updateData.current_streak = streakInfo.currentStreak
    updateData.longest_streak = streakInfo.longestStreak

    // 4. 更新数据库
    await db.collection('stats').doc(stats._id).update({
      data: updateData
    })

    return {
      total_days: stats.total_days + (isNewCheckin ? 1 : 0),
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
 * @param {string} openid 用户openid
 * @param {string} today 今日日期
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
 * 日期加法
 */
function addDays(dateStr, days) {
  const date = new Date(dateStr)
  date.setDate(date.getDate() + days)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * 计算两天之间的天数差
 */
function daysBetween(date1, date2) {
  const d1 = new Date(date1)
  const d2 = new Date(date2)
  const diffTime = Math.abs(d2 - d1)
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  return diffDays
}

/**
 * 发放奖励
 * @param {string} openid 用户openid
 * @param {object} plan 计划对象（包含 reward）
 * @param {string} date 日期 YYYY-MM-DD
 */
async function grantReward(openid, plan, date) {
  try {
    const reward = plan.reward || {}
    if (!reward.enabled) return null

    const grantId = `${openid}_${plan._id}_${date}`
    const existing = await db.collection('reward_grants').where({ grant_id: grantId }).limit(1).get()
    if (existing.data && existing.data.length > 0) {
      return null
    }

    const amount = Number(reward.amount) || 0
    if (amount <= 0) return null

    const grant = {
      _openid: openid,
      grant_id: grantId,
      plan_id: plan._id,
      plan_name: plan.name || '',
      type: reward.type || 'custom',
      icon: reward.icon || '🎁',
      name: reward.name || '奖励',
      amount: amount,
      date: date,
      created_at: db.serverDate()
    }
    await db.collection('reward_grants').add({ data: grant })

    const summaryRes = await db.collection('rewards').where({ _openid: openid }).limit(1).get()
    if (summaryRes.data && summaryRes.data.length > 0) {
      const doc = summaryRes.data[0]
      const totals = doc.totals || {}
      const current = Number(totals[reward.type]) || 0
      totals[reward.type] = current + amount
      const records = doc.records || []
      records.unshift({ icon: grant.icon, name: grant.name, amount: amount, plan: grant.plan_name, date: date, created_at: Date.now() })
      await db.collection('rewards').doc(doc._id).update({
        data: {
          totals: totals,
          records: records.slice(0, 50),
          updated_at: db.serverDate()
        }
      })
    } else {
      const totals = { hat: 0, bear: 0, point: 0, custom: 0 }
      totals[reward.type] = amount
      await db.collection('rewards').add({
        data: {
          _openid: openid,
          totals: totals,
          records: [{
            icon: grant.icon,
            name: grant.name,
            amount: amount,
            plan: grant.plan_name,
            date: date,
            created_at: Date.now()
          }],
          created_at: db.serverDate(),
          updated_at: db.serverDate()
        }
      })
    }

    return { type: grant.type, icon: grant.icon, name: grant.name, amount: amount }
  } catch (err) {
    console.error('[grantReward] error:', err)
    return null
  }
}

/**
 * 检查成就解锁
 * 7天 → 头像替换 | 14天 → 自定义头像 | 30天 → 成长数据雷达图
 */
async function checkAchievements(openid, currentStreak) {
  try {
    const statsRes = await db.collection('stats').where({ _openid: openid }).limit(1).get()
    if (!statsRes.data || statsRes.data.length === 0) return null

    const stats = statsRes.data[0]
    const achievements = stats.achievements || {}
    const newOnes = []

    const milestones = [
      { days: 7, key: 'avatar_replace', name: '头像替换', icon: '📱' },
      { days: 14, key: 'custom_avatar', name: '自定义头像', icon: '🎨' },
      { days: 30, key: 'radar_chart', name: '成长数据', icon: '📊' }
    ]

    for (const m of milestones) {
      if (currentStreak >= m.days && !achievements[m.key]) {
        achievements[m.key] = true
        newOnes.push({ key: m.key, name: m.name, icon: m.icon, days: m.days })
      }
    }

    if (newOnes.length > 0) {
      await db.collection('stats').doc(stats._id).update({
        data: { achievements: achievements, updated_at: db.serverDate() }
      })
    }

    return newOnes.length > 0 ? newOnes : null
  } catch (err) {
    console.error('[checkAchievements] error:', err)
    return null
  }
}

/**
 * 推送同桌订阅消息
 * TODO: 实现同桌提醒逻辑
 */
// async function notifyDeskMate(openid) {
//   // 1. 查询同桌关系
//   // 2. 发送订阅消息
// }