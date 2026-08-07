// cloudfunctions/seed-test-data/index.js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  if (!openid) {
    return {
      success: false,
      message: '无法获取用户 openid',
      results: []
    }
  }

  const today = new Date()
  const todayStr = formatDate(today)

  // 1. 创建 4 个不同状态的测试计划
  const testPlans = [
    {
      name: '考研英语',
      category: 'study',
      color: 'orange',
      icon: '📖',
      status: 'active',
      frequency: { type: 'daily', days: [] },
      period: {
        start: formatDate(addDays(today, -30)),  // 30天前开始
        end: formatDate(addDays(today, 96))      // 96天后结束（总计126天）
      },
      tasks: [
        { id: 't1', title: '背单词', numeric: false, unit: '', target: 1 },
        { id: 't2', title: '阅读理解', numeric: false, unit: '', target: 1 }
      ]
    },
    {
      name: '健身 30 天',
      category: 'sport',
      color: 'green',
      icon: '🏃',
      status: 'active',
      frequency: { type: 'daily', days: [] },
      period: {
        start: formatDate(addDays(today, -28)),  // 28天前开始
        end: formatDate(addDays(today, 2))      // 2天后结束（总计30天）
      },
      tasks: [
        { id: 't1', title: '跑步 30 分钟', numeric: false, unit: '', target: 1 },
        { id: 't2', title: '拉伸', numeric: false, unit: '', target: 1 }
      ]
    },
    {
      name: '读书 30 天',
      category: 'read',
      color: 'blue',
      icon: '📚',
      status: 'active',
      frequency: { type: 'daily', days: [] },
      period: {
        start: formatDate(addDays(today, -25)),  // 25天前开始
        end: formatDate(addDays(today, 5))      // 5天后结束（总计30天）
      },
      tasks: [
        { id: 't1', title: '阅读 1 小时', numeric: false, unit: '', target: 1 }
      ]
    },
    {
      name: '20天习惯养成',
      category: 'habit',
      color: 'red',
      icon: '🎯',
      status: 'active',
      frequency: { type: 'daily', days: [] },
      period: {
        start: formatDate(addDays(today, -23)),  // 23天前开始
        end: formatDate(addDays(today, -3))      // 3天前已过期（总计20天）
      },
      tasks: [
        { id: 't1', title: '冥想 10 分钟', numeric: false, unit: '', target: 1 }
      ]
    }
  ]

  // 2. 写入数据库
  const results = []
  const createdPlans = []
  for (const plan of testPlans) {
    try {
      // 检查是否已存在
      const existRes = await db.collection('plans').where({
        _openid: openid,
        name: plan.name
      }).get()

      if (existRes.data.length > 0) {
        // 已存在，更新
        const docId = existRes.data[0]._id
        await db.collection('plans').doc(docId).update({
          data: plan
        })
        createdPlans.push({ ...plan, _id: docId })
        results.push({ name: plan.name, status: 'updated' })
      } else {
        // 不存在，创建
        const addRes = await db.collection('plans').add({
          data: plan
        })
        createdPlans.push({ ...plan, _id: addRes._id })
        results.push({ name: plan.name, status: 'created' })
      }
    } catch (err) {
      results.push({ name: plan.name, status: 'error', error: err.message })
    }
  }

  // 3. 创建最近 5 天的部分打卡记录（模拟用户已打卡）
  if (createdPlans.length > 0) {
    const firstPlan = createdPlans[0]
    for (let i = 5; i >= 1; i--) {
      const date = formatDate(addDays(today, -i))
      try {
        // 简单防重：先查一下当日是否已有打卡
        const existCheckin = await db.collection('check_ins').where({
          _openid: openid,
          plan_id: firstPlan._id,
          date: date
        }).get()

        if (existCheckin.data.length === 0) {
          await db.collection('check_ins').add({
            data: {
              plan_id: firstPlan._id,
              date: date,
              done_tasks: ['t1', 't2'],
              values: {},
              mood: '😊',
              note: '测试打卡'
            }
          })
        }
      } catch (err) {
        // 忽略错误，继续下一条
      }
    }
  }

  return {
    success: true,
    message: '测试数据创建完成',
    results
  }
}

function formatDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function addDays(date, days) {
  const result = new Date(date)
  result.setDate(result.getDate() + days)
  return result
}