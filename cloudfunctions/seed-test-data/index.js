// cloudfunctions/seed-test-data/index.js
// 一键生成演示数据（对齐原型 travel-hotel-prototype-check.html）
// 幂等：计划按名称去重、统计/奖励/资料仅在缺失时创建、圈子按名称去重
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  if (!openid) {
    return { success: false, message: '无法获取用户 openid', results: [] }
  }

  // 自愈：缺失集合自动创建（已存在会报错，忽略）
  const NEEDED_COLLECTIONS = [
    'plans', 'check_ins', 'stats', 'deskmates', 'deskmate_likes',
    'circles', 'circle_members', 'circle_messages', 'reports',
    'rewards', 'reward_grants', 'user_profiles', 'user_settings', 'pomodoros'
  ]
  if (typeof db.createCollection === 'function') {
    for (const name of NEEDED_COLLECTIONS) {
      try {
        await db.createCollection(name)
        console.log(`[seed] 集合 ${name} 已创建`)
      } catch (e) {
        // 已存在：忽略
      }
    }
  }

  const today = new Date()
  const todayStr = formatDate(today)
  const results = []
  const createdPlans = []

  // ---------- 1. 计划（5 个，覆盖正常/将到期/已过期/今日已打卡） ----------
  const testPlans = [
    {
      name: '考研英语',
      category: 'study',
      color: 'orange',
      icon: '📖',
      img: 'plan-lang',
      status: 'active',
      frequency: { type: 'daily', days: [] },
      period: { start: formatDate(addDays(today, -30)), end: formatDate(addDays(today, 96)) },
      tasks: [
        { id: 't0', title: '背单词', name: '背单词', numeric: true, type: 'number', unit: '个', target: 50 },
        { id: 't1', title: '听力 1 组', name: '听力 1 组', numeric: false, type: 'boolean', unit: '', target: 1 },
        { id: 't2', title: '口语跟读', name: '口语跟读', numeric: false, type: 'boolean', unit: '', target: 1 }
      ],
      reward: { enabled: true, type: 'hat', icon: '🧶', name: '毛线帽子', amount: 2 },
      streak: 28, completion: 71,
      external: null, created_at: new Date(), updated_at: new Date()
    },
    {
      name: '健身 30 天',
      category: 'sport',
      color: 'green',
      icon: '🏃',
      img: 'plan-gym',
      status: 'active',
      frequency: { type: 'daily', days: [] },
      period: { start: formatDate(addDays(today, -28)), end: formatDate(addDays(today, 2)) },
      tasks: [
        { id: 't0', title: '跑步 3 公里', name: '跑步 3 公里', numeric: false, type: 'boolean', unit: '', target: 1 },
        { id: 't1', title: '拉伸 10 分钟', name: '拉伸 10 分钟', numeric: false, type: 'boolean', unit: '', target: 1 }
      ],
      reward: { enabled: true, type: 'bear', icon: '🧸', name: '小熊', amount: 1 },
      streak: 5, completion: 70,
      external: null, created_at: new Date(), updated_at: new Date()
    },
    {
      name: '每日读书',
      category: 'read',
      color: 'blue',
      icon: '📚',
      img: 'plan-reading',
      status: 'active',
      frequency: { type: 'daily', days: [] },
      period: { start: formatDate(addDays(today, -25)), end: formatDate(addDays(today, 5)) },
      tasks: [
        { id: 't0', title: '阅读 30 分钟', name: '阅读 30 分钟', numeric: false, type: 'boolean', unit: '', target: 1 }
      ],
      reward: { enabled: false, type: 'hat', icon: '🧶', name: '毛线帽子', amount: 1 },
      streak: 3, completion: 50,
      external: null, created_at: new Date(), updated_at: new Date()
    },
    {
      name: '早睡打卡',
      category: 'habit',
      color: 'red',
      icon: '✨',
      img: 'plan-sleep',
      status: 'active',
      frequency: { type: 'daily', days: [] },
      period: { start: formatDate(addDays(today, -1)), end: formatDate(addDays(today, 89)) },
      tasks: [
        { id: 't0', title: '23:30 前睡觉', name: '23:30 前睡觉', numeric: false, type: 'boolean', unit: '', target: 1 }
      ],
      reward: { enabled: false, type: 'point', icon: '⭐', name: '积分', amount: 5 },
      streak: 12, completion: 13,
      external: null, created_at: new Date(), updated_at: new Date()
    },
    {
      name: '实习日报',
      category: 'study',
      color: 'purple',
      icon: '✏️',
      img: 'plan-work',
      status: 'active',
      frequency: { type: 'daily', days: [] },
      period: { start: formatDate(addDays(today, -30)), end: formatDate(addDays(today, -3)) },
      tasks: [
        { id: 't0', title: '写日报', name: '写日报', numeric: false, type: 'boolean', unit: '', target: 1 }
      ],
      reward: { enabled: false, type: 'hat', icon: '🧶', name: '毛线帽子', amount: 1 },
      streak: 0, completion: 87,
      external: null, created_at: new Date(), updated_at: new Date()
    }
  ]

  for (const plan of testPlans) {
    try {
      const existRes = await db.collection('plans').where({ _openid: openid, name: plan.name }).get()
      if (existRes.data.length > 0) {
        const docId = existRes.data[0]._id
        await db.collection('plans').doc(docId).update({ data: plan })
        createdPlans.push({ ...plan, _id: docId })
        results.push({ name: plan.name, status: 'updated' })
      } else {
        const addRes = await db.collection('plans').add({ data: plan })
        createdPlans.push({ ...plan, _id: addRes._id })
        results.push({ name: plan.name, status: 'created' })
      }
    } catch (err) {
      results.push({ name: plan.name, status: 'error', error: err.message })
    }
  }

  // ---------- 2. 打卡记录 ----------
  // 今日：考研英语完成 2/3、早睡已完成（对齐原型 3/8 进度环）
  const seedToday = async (planName, doneIdx, values) => {
    const p = createdPlans.find(x => x.name === planName)
    if (!p) return
    try {
      const doneTasks = doneIdx.map(i => `${p._id}_task_${i}`)
      const exist = await db.collection('check_ins').where({ _openid: openid, plan_id: p._id, date: todayStr }).get()
      if (exist.data.length === 0) {
        await db.collection('check_ins').add({
          data: {
            _openid: openid, plan_id: p._id, date: todayStr,
            done_tasks: doneTasks, values: values || {}, mood: '😊', note: '', is_makeup: false,
            created_at: db.serverDate(), updated_at: db.serverDate()
          }
        })
      }
    } catch (e) { /* 忽略 */ }
  }
  await seedToday('考研英语', [0, 1], { [`${createdPlans[0]._id}_task_0`]: 50 })
  await seedToday('早睡打卡', [0], {})

  // 近 30 天历史（考研英语每日完成，用于日历/时间轴/热力图/连续天数）
  const firstPlan = createdPlans[0]
  if (firstPlan) {
    for (let i = 30; i >= 1; i--) {
      const date = formatDate(addDays(today, -i))
      try {
        const exist = await db.collection('check_ins').where({ _openid: openid, plan_id: firstPlan._id, date }).get()
        if (exist.data.length === 0) {
          const doneIdx = i % 4 === 1 ? [0] : [0, 1, 2]
          const doneTasks = doneIdx.map(x => `${firstPlan._id}_task_${x}`)
          const values = doneIdx.includes(0) ? { [`${firstPlan._id}_task_0`]: 40 + (i % 20) } : {}
          await db.collection('check_ins').add({
            data: {
              _openid: openid, plan_id: firstPlan._id, date,
              done_tasks: doneTasks, values, mood: i % 3 === 0 ? '😌' : '😊',
              note: i % 7 === 0 ? '真题阅读错 2 个，比昨天进步了' : '',
              is_makeup: false, created_at: db.serverDate(), updated_at: db.serverDate()
            }
          })
        }
      } catch (e) { /* 忽略 */ }
    }
    results.push({ name: '打卡记录', status: 'created' })
  }

  // ---------- 3. 统计（缺失时创建，含热力图 + 成就解锁） ----------
  try {
    const statsRes = await db.collection('stats').where({ _openid: openid }).get()
    if (statsRes.data.length === 0) {
      const heatmap = {}
      for (let i = 30; i >= 0; i--) {
        const date = formatDate(addDays(today, -i))
        heatmap[date] = i % 5 === 0 ? 2 : 1
      }
      heatmap[todayStr] = 3
      await db.collection('stats').add({
        data: {
          _openid: openid,
          total_days: 30,
          current_streak: 7,
          longest_streak: 12,
          last_checkin_date: todayStr,
          year_heatmap: heatmap,
          achievements: { avatar_replace: true, custom_avatar: true, radar_chart: true },
          created_at: db.serverDate(), updated_at: db.serverDate()
        }
      })
      results.push({ name: '统计', status: 'created' })
    }
  } catch (e) {
    results.push({ name: '统计', status: 'error', error: e.message })
  }

  // ---------- 4. 奖励汇总（缺失时创建） ----------
  try {
    const rewardRes = await db.collection('rewards').where({ _openid: openid }).get()
    if (rewardRes.data.length === 0) {
      await db.collection('rewards').add({
        data: {
          _openid: openid,
          totals: { hat: 3, bear: 2, point: 25, custom: 0 },
          records: [
            { icon: '🧶', name: '毛线帽子', amount: 1, plan: '考研英语', date: todayStr, created_at: Date.now() }
          ],
          created_at: db.serverDate(), updated_at: db.serverDate()
        }
      })
      results.push({ name: '奖励', status: 'created' })
    }
  } catch (e) {
    results.push({ name: '奖励', status: 'error', error: e.message })
  }

  // ---------- 5. 用户资料（缺失时创建） ----------
  try {
    const profileRes = await db.collection('user_profiles').where({ _openid: openid }).get()
    if (profileRes.data.length === 0) {
      await db.collection('user_profiles').add({
        data: {
          _openid: openid,
          avatar: '',
          nickname: '同途打卡',
          created_at: db.serverDate(), updated_at: db.serverDate()
        }
      })
      results.push({ name: '用户资料', status: 'created' })
    }
  } catch (e) {
    results.push({ name: '用户资料', status: 'error', error: e.message })
  }

  // ---------- 6. 圈子（全局，按名称去重）+ 我加入 2 个 ----------
  const circleDefs = [
    {
      name: '晚间英语自习室', category: 'study', topic: '考研英语', status: 'ongoing',
      start_at: new Date(today.getTime() - 2 * 3600 * 1000).toISOString(),
      end_at: new Date(today.getTime() + 3 * 3600 * 1000).toISOString(),
      member_count: 3, max_members: 4,
      latitude: 39.996, longitude: 116.477, address: '望京 SOHO 图书馆',
      cover_color: 'blue', intro: '晚间一起刷真题，互相监督', created_at: db.serverDate()
    },
    {
      name: '晨跑打卡群', category: 'sport', topic: '晨跑', status: 'recruiting',
      start_at: new Date(setHM(addDays(today, 1), 6, 30)).toISOString(),
      end_at: new Date(setHM(addDays(today, 1), 7, 0)).toISOString(),
      member_count: 2, max_members: 5,
      latitude: 39.933, longitude: 116.477, address: '朝阳公园南门',
      cover_color: 'green', intro: '明天早上朝阳公园约跑', created_at: db.serverDate()
    },
    {
      name: '周末爬山小队', category: 'sport', topic: '爬山', status: 'recruiting',
      start_at: new Date(setHM(nextSaturday(today), 7, 0)).toISOString(),
      end_at: new Date(setHM(nextSaturday(today), 12, 0)).toISOString(),
      member_count: 4, max_members: 8,
      latitude: 39.991, longitude: 116.19, address: '香山公园东门',
      cover_color: 'yellow', intro: '周末香山，欢迎新手', created_at: db.serverDate()
    },
    {
      name: '读书分享会', category: 'read', topic: '读书', status: 'ended',
      start_at: new Date(setHM(addDays(today, -1), 19, 0)).toISOString(),
      end_at: new Date(setHM(addDays(today, -1), 21, 0)).toISOString(),
      member_count: 6, max_members: 6,
      latitude: 39.921, longitude: 116.41, address: '三联韬奋书店',
      cover_color: 'purple', intro: '共读《小王子》，交流心得', created_at: db.serverDate()
    }
  ]

  for (const c of circleDefs) {
    try {
      const exist = await db.collection('circles').where({ name: c.name }).get()
      if (exist.data.length > 0) {
        results.push({ name: c.name, status: 'exists' })
      } else {
        const addRes = await db.collection('circles').add({ data: c })
        // 我加入该圈子
        await db.collection('circle_members').add({
          data: { _openid: openid, circle_id: addRes._id, left_at: null, joined_at: db.serverDate() }
        })
        results.push({ name: c.name, status: 'created' })
      }
    } catch (e) {
      results.push({ name: c.name, status: 'error', error: e.message })
    }
  }

  return {
    success: true,
    message: '演示数据已就绪，重新进入小程序即可看到完整效果',
    results
  }
}

/* ---------- 工具 ---------- */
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

function setHM(date, h, m) {
  const d = new Date(date)
  d.setHours(h, m, 0, 0)
  return d
}

function nextSaturday(date) {
  const d = new Date(date)
  const day = d.getDay()
  const diff = (6 - day + 7) % 7 || 7
  d.setDate(d.getDate() + diff)
  return d
}
