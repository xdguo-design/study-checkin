// 云函数入口文件 - 计划增删改查
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command

/**
 * 计划管理云函数
 * 支持操作：create, update, delete, archive, query
 *
 * 参数：
 * - action: 操作类型（create|update|delete|archive|query）
 * - data: 操作数据
 */

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  const { action, data } = event

  switch (action) {
    case 'create':
      return await createPlan(openid, data)
    case 'update':
      return await updatePlan(openid, data)
    case 'delete':
      return await deletePlan(openid, data)
    case 'archive':
      return await archivePlan(openid, data)
    case 'query':
      return await queryPlans(openid, data)
    case 'get':
      return await getPlan(openid, data)
    default:
      return {
        success: false,
        errMsg: '未知操作类型'
      }
  }
}

/**
 * 创建计划
 */
async function createPlan(openid, data) {
  try {
    // 参数校验
    const validation = validatePlanData(data)
    if (!validation.valid) {
      return {
        success: false,
        errMsg: validation.errMsg
      }
    }

    const { name, category, color, icon, frequency, period, tasks, reward, external } = data

    // 构建计划数据
    const planData = {
      _openid: openid,
      name,
      category: category || 'study',
      color: color || 'orange',
      icon: icon || '📖',
      frequency: frequency || { type: 'daily' },
      period: period || { start: getTodayDate(), end: '2099-12-31' },
      tasks: tasks || [],
      reward: normalizeReward(reward),
      external: external || null,
      status: 'active',
      created_at: db.serverDate(),
      updated_at: db.serverDate()
    }

    // 插入数据库
    const result = await db.collection('plans').add({
      data: planData
    })

    return {
      success: true,
      message: '创建计划成功',
      plan_id: result._id
    }
  } catch (err) {
    console.error('[createPlan] error:', err)
    return {
      success: false,
      errMsg: err.message || '创建计划失败',
      error: err
    }
  }
}

/**
 * 更新计划
 */
async function updatePlan(openid, data) {
  try {
    if (!data || !data.plan_id) {
      return {
        success: false,
        errMsg: '缺少计划ID'
      }
    }

    const { plan_id, ...updateData } = data

    // 检查计划是否存在且属于当前用户
    const planRes = await db.collection('plans').doc(plan_id).get()
    if (!planRes.data || planRes.data._openid !== openid) {
      return {
        success: false,
        errMsg: '计划不存在或无权限'
      }
    }

    // 验证更新数据
    const validation = validatePlanData(updateData, true)
    if (!validation.valid) {
      return {
        success: false,
        errMsg: validation.errMsg
      }
    }

    // 构建更新数据
    const updateFields = {
      updated_at: db.serverDate()
    }

    // 只更新提供的字段
    const allowedFields = ['name', 'category', 'color', 'icon', 'frequency', 'period', 'tasks', 'reward', 'external', 'status']
    allowedFields.forEach(field => {
      if (updateData[field] !== undefined) {
        updateFields[field] = field === 'reward' ? normalizeReward(updateData[field]) : updateData[field]
      }
    })

    // 执行更新
    await db.collection('plans').doc(plan_id).update({
      data: updateFields
    })

    return {
      success: true,
      message: '更新计划成功'
    }
  } catch (err) {
    console.error('[updatePlan] error:', err)
    return {
      success: false,
      errMsg: err.message || '更新计划失败',
      error: err
    }
  }
}

/**
 * 删除计划
 */
async function deletePlan(openid, data) {
  try {
    if (!data || !data.plan_id) {
      return {
        success: false,
        errMsg: '缺少计划ID'
      }
    }

    const { plan_id } = data

    // 检查计划是否存在且属于当前用户
    const planRes = await db.collection('plans').doc(plan_id).get()
    if (!planRes.data || planRes.data._openid !== openid) {
      return {
        success: false,
        errMsg: '计划不存在或无权限'
      }
    }

    // 删除计划
    await db.collection('plans').doc(plan_id).remove()

    // 可选：删除相关的打卡记录（根据需求决定）
    // await db.collection('check_ins').where({
    //   _openid: openid,
    //   plan_id
    // }).remove()

    return {
      success: true,
      message: '删除计划成功'
    }
  } catch (err) {
    console.error('[deletePlan] error:', err)
    return {
      success: false,
      errMsg: err.message || '删除计划失败',
      error: err
    }
  }
}

/**
 * 归档计划
 */
async function archivePlan(openid, data) {
  try {
    if (!data || !data.plan_id) {
      return {
        success: false,
        errMsg: '缺少计划ID'
      }
    }

    const { plan_id } = data

    // 检查计划是否存在且属于当前用户
    const planRes = await db.collection('plans').doc(plan_id).get()
    if (!planRes.data || planRes.data._openid !== openid) {
      return {
        success: false,
        errMsg: '计划不存在或无权限'
      }
    }

    // 更新状态为 archived
    await db.collection('plans').doc(plan_id).update({
      data: {
        status: 'archived',
        updated_at: db.serverDate()
      }
    })

    return {
      success: true,
      message: '归档计划成功'
    }
  } catch (err) {
    console.error('[archivePlan] error:', err)
    return {
      success: false,
      errMsg: err.message || '归档计划失败',
      error: err
    }
  }
}

/**
 * 查询用户的所有计划
 */
async function queryPlans(openid, data) {
  try {
    const { status, category, limit = 100 } = data || {}

    // 构建查询条件
    const where = {
      _openid: openid
    }

    if (status) {
      where.status = status
    } else {
      // 默认查询活跃和暂停的计划
      where.status = _.in(['active', 'paused'])
    }

    if (category) {
      where.category = category
    }

    // 查询计划
    const result = await db.collection('plans')
      .where(where)
      .orderBy('created_at', 'desc')
      .limit(limit)
      .get()

    return {
      success: true,
      data: result.data,
      count: result.data.length
    }
  } catch (err) {
    console.error('[queryPlans] error:', err)
    return {
      success: false,
      errMsg: err.message || '查询计划失败',
      error: err
    }
  }
}

/**
 * 获取单个计划详情
 */
async function getPlan(openid, data) {
  try {
    if (!data || !data.plan_id) {
      return {
        success: false,
        errMsg: '缺少计划ID'
      }
    }

    const { plan_id } = data

    // 查询计划
    const planRes = await db.collection('plans').doc(plan_id).get()

    if (!planRes.data || planRes.data._openid !== openid) {
      return {
        success: false,
        errMsg: '计划不存在或无权限'
      }
    }

    return {
      success: true,
      data: planRes.data
    }
  } catch (err) {
    console.error('[getPlan] error:', err)
    return {
      success: false,
      errMsg: err.message || '获取计划失败',
      error: err
    }
  }
}

/**
 * 验证计划数据
 */
function validatePlanData(data, isUpdate = false) {
  if (!data) {
    return { valid: false, errMsg: '缺少数据' }
  }

  // 创建时必填字段
  if (!isUpdate) {
    if (!data.name || data.name.trim().length === 0) {
      return { valid: false, errMsg: '计划名称不能为空' }
    }

    if (data.name.length > 20) {
      return { valid: false, errMsg: '计划名称不能超过20字' }
    }

    if (!data.tasks || !Array.isArray(data.tasks) || data.tasks.length === 0) {
      return { valid: false, errMsg: '至少需要一个任务' }
    }
  }

  // 验证名称长度
  if (data.name && data.name.length > 20) {
    return { valid: false, errMsg: '计划名称不能超过20字' }
  }

  // 验证分类
  const validCategories = ['study', 'sport', 'read', 'habit']
  if (data.category && !validCategories.includes(data.category)) {
    return { valid: false, errMsg: '无效的计划分类' }
  }

  // 验证颜色
  const validColors = ['orange', 'blue', 'green', 'purple', 'red', 'yellow']
  if (data.color && !validColors.includes(data.color)) {
    return { valid: false, errMsg: '无效的主题色' }
  }

  // 验证任务列表
  if (data.tasks && Array.isArray(data.tasks)) {
    if (data.tasks.length === 0) {
      return { valid: false, errMsg: '至少需要一个任务' }
    }

    for (const task of data.tasks) {
      if (!task.title || task.title.trim().length === 0) {
        return { valid: false, errMsg: '任务名称不能为空' }
      }

      if (task.title.length > 50) {
        return { valid: false, errMsg: '任务名称不能超过50字' }
      }

      // 验证数值型任务
      if (task.numeric) {
        if (task.target && (typeof task.target !== 'number' || task.target <= 0)) {
          return { valid: false, errMsg: '任务目标值必须为正数' }
        }
      }
    }
  }

  // 验证周期
  if (data.period) {
    if (!data.period.start || !isValidDate(data.period.start)) {
      return { valid: false, errMsg: '开始日期格式错误' }
    }

    if (!data.period.end || !isValidDate(data.period.end)) {
      return { valid: false, errMsg: '结束日期格式错误' }
    }

    if (new Date(data.period.end) < new Date(data.period.start)) {
      return { valid: false, errMsg: '结束日期不能早于开始日期' }
    }
  }

  // 验证外部入口
  if (data.external) {
    if (!data.external.appId || !data.external.appId.startsWith('wx')) {
      return { valid: false, errMsg: '外部小程序 appId 格式错误' }
    }
  }

  // 验证奖励
  const rewardValidation = validateReward(data.reward)
  if (!rewardValidation.valid) {
    return rewardValidation
  }

  return { valid: true }
}

function validateReward(reward) {
  if (reward === undefined || reward === null) return { valid: true }
  if (typeof reward !== 'object') return { valid: false, errMsg: '奖励格式错误' }
  if (reward.enabled !== true) return { valid: true }
  const validTypes = ['flower', 'bear', 'point', 'custom']
  if (!validTypes.includes(reward.type)) return { valid: false, errMsg: '无效的奖励类型' }
  if (!reward.name || String(reward.name).trim() === '') return { valid: false, errMsg: '奖励名称不能为空' }
  if (typeof reward.amount !== 'number' || reward.amount <= 0) return { valid: false, errMsg: '奖励数量必须为正数' }
  return { valid: true }
}

function normalizeReward(reward) {
  if (!reward || typeof reward !== 'object') {
    return { enabled: false, type: 'flower', icon: '🌸', name: '红花', amount: 1 }
  }
  return {
    enabled: reward.enabled === true,
    type: reward.type || 'flower',
    icon: reward.icon || '🌸',
    name: reward.name || '',
    amount: typeof reward.amount === 'number' ? reward.amount : 0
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