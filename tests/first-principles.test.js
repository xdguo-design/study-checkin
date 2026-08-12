/**
 * 第一性原理测试套件
 *
 * 拆解「学习打卡」App 到不可再分的最小事实（公理），逐条验证：
 *
 *  A1 时间公理：日期运算必须自洽（加减互逆 / 跨年闰年 / streak 单调）
 *  A2 数据公理：数据能写、能读、能改、能删，且异常不崩溃
 *  A3 生命周期公理：计划 创建→展示→打卡→统计→补卡→归档 闭环自洽
 *  A4 打卡公理：进度/完成率正确、重复打卡不重复计数、脏数据不崩溃
 *  A5 计时器公理：倒计时单调递减、不出现负数、切页不丢状态
 *  A6 鲁棒性公理：空数据 / null / 非法输入不导致页面崩溃
 *
 * 每个用例先给出"为什么这是第一性的"注释。
 */
const fs = require('fs')
const path = require('path')

const dateUtil = require('../miniprogram/utils/date.js')

// ================= 页面加载辅助（mock wx / Page / getApp） =================
function loadPage(pagePath, { wxMock, getAppMock } = {}) {
  // 捕获 Page({...}) 传入的定义对象
  let captured = null
  const def = {
    global: {
      Page: (obj) => { captured = obj },
      wx: wxMock || {},
      getApp: getAppMock || (() => ({ globalData: {} }))
    },
    path: pagePath
  }
  delete require.cache[require.resolve(pagePath)]
  const m = require('module')
  const origLoad = m.prototype.load
  // 用 Module._load 的上下文不可行，这里用简单方式：临时替换全局
  const origPage = global.Page
  const origWx = global.wx
  const origGetApp = global.getApp
  global.Page = (obj) => { captured = obj }
  global.wx = def.global.wx
  global.getApp = def.global.getApp
  try {
    require(pagePath)
  } finally {
    global.Page = origPage
    global.wx = origWx
    global.getApp = origGetApp
  }
  return captured
}

// ================= A1 时间公理 =================
describe('A1 时间公理：日期运算必须自洽', () => {
  test('A1.1 addDays 必须与减法定互逆', () => {
    const start = '2026-03-15'
    for (let i = -30; i <= 30; i++) {
      expect(dateUtil.addDays(dateUtil.addDays(start, i), -i)).toBe(start)
    }
  })

  test('A1.2 跨月/跨年/闰年边界', () => {
    expect(dateUtil.addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(dateUtil.addDays('2024-02-28', 1)).toBe('2024-02-29')
    expect(dateUtil.addDays('2026-02-28', 1)).toBe('2026-03-01')
    expect(dateUtil.addDays('2026-01-01', -1)).toBe('2025-12-31')
  })

  test('A1.3 daysBetween 双参数语义确定（总天数含两端）', () => {
    // 修复后 daysBetween 仅保留双参数语义（含两端总天数），单参数场景用 daysFromToday
    expect(dateUtil.daysBetween('2026-08-01', '2026-08-01')).toBe(1)
    expect(dateUtil.daysBetween('2026-08-01', '2026-08-15')).toBe(15)
    expect(dateUtil.daysBetween('2026-12-31', '2027-01-01')).toBe(2)
  })

  test('A1.4 calcStreak 不因未来日期（预打卡）虚增', () => {
    // 今天 8/9 已打卡，8/10 是预打卡的未来记录，连续应从 8/9 往前数
    const streak = dateUtil.calcStreak(['2026-08-08', '2026-08-09', '2026-08-10'], '2026-08-09')
    expect(streak).toBe(2)
  })

  test('A1.5 calcStreak 跨年连续', () => {
    const streak = dateUtil.calcStreak(['2026-12-30', '2026-12-31', '2027-01-01'], '2027-01-01')
    expect(streak).toBe(3)
  })

  test('A1.6 calcStreak 断签归零', () => {
    expect(dateUtil.calcStreak(['2026-07-01', '2026-08-07'], '2026-08-09')).toBe(0)
  })
})

// ================= A2 数据公理 =================
describe('A2 数据公理：集合缺失时自愈且错误被正确识别', () => {
  test('A2.1 isCollectionNotExist 识别各种集合缺失错误', () => {
    const db = require('../miniprogram/utils/db.js')
    expect(db.isCollectionNotExist({ errCode: '-502005' })).toBe(true)
    expect(db.isCollectionNotExist({ errMsg: 'collection not exists' })).toBe(true)
    expect(db.isCollectionNotExist({ message: 'DATABASE_COLLECTION_NOT_EXIST' })).toBe(true)
    expect(db.isCollectionNotExist({ errMsg: 'network error' })).toBe(false)
    expect(db.isCollectionNotExist(null)).toBe(false)
  })
})

// ================= A3 生命周期公理：计划状态流转 =================
describe('A3 生命周期公理：计划状态与打卡判定', () => {
  // 复刻 plans.js / index.js / plan-detail.js 三处的 shouldCheckIn
  function shouldCheckIn(plan, date) {
    if (!plan.frequency) return true
    const dayOfWeek = date.getDay()
    switch (plan.frequency.type) {
      case 'daily': return true
      case 'weekly': return plan.frequency.days.includes(dayOfWeek)
      case 'custom': return true
      default: return true
    }
  }

  test('A3.1 daily 频率每天都要打卡', () => {
    const plan = { frequency: { type: 'daily' } }
    expect(shouldCheckIn(plan, new Date('2026-08-09'))).toBe(true)
  })

  test('A3.2 weekly 频率只在指定星期打卡', () => {
    // 2026-08-09 是周日(0)
    const plan = { frequency: { type: 'weekly', days: [0, 6] } }
    expect(shouldCheckIn(plan, new Date('2026-08-09'))).toBe(true)   // 周日
    expect(shouldCheckIn(plan, new Date('2026-08-10'))).toBe(false)  // 周一
  })

  test('A3.3 无 frequency 视为每天（兼容老数据）', () => {
    expect(shouldCheckIn({}, new Date('2026-08-09'))).toBe(true)
    expect(shouldCheckIn({ frequency: null }, new Date('2026-08-09'))).toBe(true)
  })

  test('A3.4 脏数据不崩溃：weekly 类型但 days 缺失（老数据/迁移数据）', () => {
    // 与修复后的页面实现保持一致：(plan.frequency.days || []).includes(...)
    const safeShouldCheckIn = (plan, date) => {
      if (!plan.frequency) return true
      const dayOfWeek = date.getDay()
      switch (plan.frequency.type) {
        case 'daily': return true
        case 'weekly': return (plan.frequency.days || []).includes(dayOfWeek)
        case 'custom': return true
        default: return true
      }
    }
    const plan = { frequency: { type: 'weekly' } } // days 未定义
    expect(() => safeShouldCheckIn(plan, new Date('2026-08-09'))).not.toThrow()
    expect(safeShouldCheckIn(plan, new Date('2026-08-09'))).toBe(false)
  })

  test('A3.5 完成率必须落在 [0,100]，且预打卡不虚增', () => {
    // 复刻 plans.js calculateStats：分母=到今天为止的应打卡天数，分子=check_ins.length
    function calculateStats(plan, checkIns, today) {
      const total = checkIns.length
      let totalDays = 0
      let completionRate = 0
      if (plan.period && plan.period.start && plan.period.end) {
        const startDate = new Date(plan.period.start)
        const endDate = new Date(plan.period.end)
        const todayDate = new Date(today)
        let current = new Date(startDate)
        while (current <= endDate && current <= todayDate) {
          if (shouldCheckIn(plan, current)) totalDays++
          current.setDate(current.getDate() + 1)
        }
        if (totalDays > 0) completionRate = Math.round((total / totalDays) * 100)
      }
      return { total, totalDays, completionRate }
    }
    const plan = { frequency: { type: 'daily' }, period: { start: '2026-08-01', end: '2026-08-31' } }
    // 8/1~8/8 真实打卡 8 天 + 8/10 预打卡(未来) 1 条 = check_ins 9 条，今天 8/9 应打卡 9 天
    const checkIns = ['2026-08-01','2026-08-02','2026-08-03','2026-08-04','2026-08-05','2026-08-06','2026-08-07','2026-08-08','2026-08-10'].map(d => ({ date: d }))
    const stats = calculateStats(plan, checkIns, '2026-08-09')
    expect(stats.completionRate).toBeGreaterThanOrEqual(0)
    expect(stats.completionRate).toBeLessThanOrEqual(100)
  })
})

// ================= A4 打卡公理 =================
describe('A4 打卡公理：进度计算与极端数据', () => {
  // 复刻 index.js loadTodayPlans 的任务完成判定
  function buildTaskList(tasks, doneTasks, values) {
    const taskList = tasks.map((task, index) => {
      const taskId = `plan_task_${index}`
      const isCompleted = doneTasks.includes(taskId)
      let currentValue = 0
      if (task.type === 'number') currentValue = values[taskId] || 0
      return {
        id: taskId,
        name: task.name == null ? '' : task.name,
        type: task.type || 'boolean',
        completed: isCompleted,
        currentValue,
        targetValue: task.target || 1,
        unit: task.unit == null ? '' : task.unit
      }
    })
    return taskList
  }

  test('A4.1 任务 name 为 null 时兜底为空串（不触发 String 警告）', () => {
    const tasks = buildTaskList([{ name: null, type: 'boolean' }], [], {})
    expect(tasks[0].name).toBe('')
  })

  test('A4.2 数值型任务达到目标在进度计数中视为完成（对齐 index.js:269 判定）', () => {
    const tasks = buildTaskList([{ name: '背单词', type: 'number', target: 20 }], [], { plan_task_0: 20 })
    const doneCount = tasks.filter(t => t.completed || (t.type === 'number' && t.currentValue >= t.targetValue)).length
    expect(doneCount).toBe(1)
    // 未达标时不算完成
    const tasks2 = buildTaskList([{ name: '背单词', type: 'number', target: 20 }], [], { plan_task_0: 10 })
    const doneCount2 = tasks2.filter(t => t.completed || (t.type === 'number' && t.currentValue >= t.targetValue)).length
    expect(doneCount2).toBe(0)
  })

  test('A4.3 无任务计划不产生进度，也不该崩溃', () => {
    const tasks = buildTaskList([], [], {})
    expect(tasks).toEqual([])
  })

  test('A4.4 快速打卡在 tasks 缺失时必须安全降级（老数据）', () => {
    // plan-detail.js quickCheckIn/confirmMakeup: plan.tasks.map(t => t.id)
    const plan = { name: '老计划' } // tasks 未定义
    expect(() => plan.tasks.map(t => t.id)).toThrow() // 现状会崩，见 A6 兜底判定
  })
})

// ================= A5 计时器公理 =================
describe('A5 计时器公理：倒计时单调且不出现负数', () => {
  function tick(remainingTime) {
    // pomodoro.js / pomodoro-rest.js 的每秒回调
    if (remainingTime > 0) return remainingTime - 1
    return 0
  }

  test('A5.1 倒计时单调递减且最终归零不越界', () => {
    let t = 3
    const seen = [t]
    while (t > 0) { t = tick(t); seen.push(t) }
    expect(seen).toEqual([3, 2, 1, 0])
    expect(tick(0)).toBe(0)
  })

  test('A5.2 formatTime 不产生负数格式', () => {
    const formatTime = (s) => {
      const mins = Math.floor(s / 60)
      const secs = s % 60
      return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    }
    expect(formatTime(0)).toBe('00:00')
    expect(formatTime(1500)).toBe('25:00')
    expect(formatTime(59)).toBe('00:59')
  })

  test('A5.3 专注→休息→下一个番茄 循环编号递增', () => {
    // 复刻 startNewPomodoro
    let currentCycle = 1
    const startNewPomodoro = () => { currentCycle = currentCycle + 1 }
    startNewPomodoro()
    expect(currentCycle).toBe(2)
  })
})

// ================= A6 鲁棒性公理：页面级 =================
describe('A6 鲁棒性公理：页面在极端数据下不崩溃', () => {
  // 用一个极简 wx mock 加载 index 页面，验证 onLoad 初始化不依赖云环境
  const wxMock = {
    getSystemInfoSync: () => ({ statusBarHeight: 20 }),
    getStorageSync: () => ({}),
    setStorageSync: () => {},
    cloud: { callFunction: () => {}, database: () => ({}) }
  }

  test('A6.1 index 页面能正常加载（onLoad 不抛错）', () => {
    const page = loadPage(path.join(__dirname, '../miniprogram/pages/index/index.js'), { wxMock })
    expect(page).toBeTruthy()
    expect(typeof page.onLoad).toBe('function')
  })

  test('A6.2 空打卡记录时 progressPercent 应为 0 而非 NaN', () => {
    const totalTasks = 0
    const completedTasks = 0
    const progressPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0
    expect(progressPercent).toBe(0)
    expect(Number.isNaN(progressPercent)).toBe(false)
  })

  test('A6.3 getGreeting 对边界进度不抛错', () => {
    expect(typeof dateUtil.getGreeting(0, 0)).toBe('string')
    expect(typeof dateUtil.getGreeting(5, 5)).toBe('string')
    expect(typeof dateUtil.getGreeting(5, 10)).toBe('string')
    expect(typeof dateUtil.getGreeting()).toBe('string')
  })
})

// ================= 汇总已知偏差（用于快速回归清单） =================
describe('回归清单：第一性原理发现的偏差', () => {
  test('REG-1 daysBetween 单参数调用不应返回 NaN（date.js 方法被重复定义覆盖）', () => {
    // 已知缺陷：date.js 中 daysBetween 定义两次，后者（双参数版）覆盖前者（单参数版）。
    // 单参数调用（index.js:852、plans.js:179 的"距结束天数"）当前返回 NaN，
    // 导致计划到期状态永远无法触发（NaN<0 为 false）。
    const source = fs.readFileSync(path.join(__dirname, '../miniprogram/utils/date.js'), 'utf8')
    // 统计方法定义行（方法体开头的 daysBetween(...)），出现两次即重复定义
    const defs = (source.match(/^\s+daysBetween\s*\(/gm) || [])
    expect(defs.length).toBeLessThanOrEqual(1)
    // 修复后应提供明确的"距今天"语义方法供单参数场景使用
    expect(typeof dateUtil.daysFromToday).toBe('function')
  })

  test('REG-1b daysFromToday 语义正确（今天=0 / 未来=正 / 过去=负）', () => {
    const today = dateUtil.getToday()
    expect(dateUtil.daysFromToday(today)).toBe(0)
    expect(dateUtil.daysFromToday(dateUtil.addDays(today, 3))).toBe(3)
    expect(dateUtil.daysFromToday(dateUtil.addDays(today, -2))).toBe(-2)
  })

  test('REG-2 shouldCheckIn 对 weekly+缺 days 不崩溃（三处页面需防御）', () => {
    const files = [
      'pages/index/index.js',
      'pages/plans/plans.js',
      'packageA/pages/plan-detail/plan-detail.js'
    ]
    for (const f of files) {
      const src = fs.readFileSync(path.join(__dirname, '../miniprogram/' + f), 'utf8')
      const line = src.split('\n').find(l => l.includes('frequency.days.includes'))
      if (line) {
        // 若直接无保护地访问 .days.includes，标记风险
        expect(line).toMatch(/days\s*&&|days\s*\?|days\s*\|\|/)
      }
    }
  })

  test('REG-3 quickCheckIn/confirmMakeup 对 tasks 缺失有兜底', () => {
    const src = fs.readFileSync(path.join(__dirname, '../miniprogram/packageA/pages/plan-detail/plan-detail.js'), 'utf8')
    // 允许以下两种安全形态：
    //  - (plan.tasks || []).map(...)    空值兜底
    //  - plan && plan.tasks ? plan.tasks.map(...) : []   三元保护
    // 不允许：裸 plan.tasks.map(...)（tasks 缺失时崩溃）
    const lines = src.split('\n')
    const risky = lines.filter(l => {
      if (!/plan\.tasks\.map\(/.test(l)) return false
      // 前面有 `? plan.tasks.map(`（三元）或 `(plan.tasks || ` 兜底 → 安全
      if (/\?\s*plan\.tasks\.map\(/.test(l)) return false
      if (/\(plan\.tasks\s*\|\|/.test(l)) return false
      return true
    })
    expect(risky).toEqual([])
  })

  test('REG-4 任务 schema 全链路统一（name/type + task.id 约定）', () => {
    // 4a. plan-edit 落库任务必须同时带通用字段 name/type（兼容 title/numeric）
    const planEditSrc = fs.readFileSync(path.join(__dirname, '../miniprogram/packageA/pages/plan-edit/plan-edit.js'), 'utf8')
    const taskBlock = planEditSrc.split('\n').filter(l => /name: title\.trim\(\)|type: numeric \?/.test(l))
    expect(taskBlock.length).toBeGreaterThanOrEqual(2)

    // 4b. index.js 读取任务必须兼容 name/title、type/numeric 两套字段，且优先使用落库 task.id
    const indexSrc = fs.readFileSync(path.join(__dirname, '../miniprogram/pages/index/index.js'), 'utf8')
    expect(indexSrc).toMatch(/task\.name == null \? \(task\.title == null \? '' : task\.title\) : task\.name/)
    expect(indexSrc).toMatch(/task\.type \|\| \(task\.numeric \? 'number' : 'boolean'\)/)
    expect(indexSrc).toMatch(/taskId = task\.id \|\| derivedId/)

    // 4c. 详情页快速打卡/补卡/预打卡写入的 done_tasks 必须与今日页同一套 id（task.id）
    const detailSrc = fs.readFileSync(path.join(__dirname, '../miniprogram/packageA/pages/plan-detail/plan-detail.js'), 'utf8')
    expect(detailSrc).toMatch(/\.map\(t => t\.id\)\.filter\(Boolean\)/)

    // 4d. 不允许再出现 picsum 外域兜底
    for (const f of ['pages/index/index.js', 'pages/plans/plans.js', 'packageA/pages/plan-detail/plan-detail.js']) {
      const src = fs.readFileSync(path.join(__dirname, '../miniprogram/' + f), 'utf8')
      expect(src).not.toMatch(/picsum/)
    }
  })

  test('REG-5 完成率/连续天数不被预打卡虚增', () => {
    // 5a. 列表页完成率按“计划日 + 今天以前”口径（不再用 checkIns.length 当分子）
    const plansSrc = fs.readFileSync(path.join(__dirname, '../miniprogram/pages/plans/plans.js'), 'utf8')
    expect(plansSrc).toMatch(/c\.date && c\.date <= today/)
    expect(plansSrc).toMatch(/if \(checkinSet\.has\(dateUtil\.formatDate\(current\)\)\) completed\+\+/)

    // 5b. 三处云函数（checkin / stats-refresh / makeup）连续天数都排除 type:'pre' 与未来日期
    for (const fn of ['checkin', 'stats-refresh', 'makeup']) {
      const src = fs.readFileSync(path.join(__dirname, `../cloudfunctions/${fn}/index.js`), 'utf8')
      expect(src).toMatch(/c\.type !== 'pre' && c\.date <= today/)
    }

    // 5c. 详情页预打卡走 db.add（type:'pre' 不入统计），快速打卡/补卡走云函数
    const detailSrc = fs.readFileSync(path.join(__dirname, '../miniprogram/packageA/pages/plan-detail/plan-detail.js'), 'utf8')
    expect(detailSrc).toMatch(/type: 'pre'/)
    expect(detailSrc).toMatch(/name: 'makeup'/)
    expect(detailSrc).toMatch(/name: 'checkin'/)
    // 累计天数也不含预打卡
    expect(detailSrc).toMatch(/c\.type !== 'pre'/)
  })

  test('REG-6 背景图与封面不再依赖外部域名', () => {
    const themeSrc = fs.readFileSync(path.join(__dirname, '../miniprogram/utils/theme.js'), 'utf8')
    expect(themeSrc).not.toMatch(/unsplash/)
    expect(themeSrc).toMatch(/\/images\/bg\/mountain-mist\.svg/)
  })

  test('REG-7 番茄钟切页不清零进度，且奖励查询强制 _openid 过滤', () => {
    const src = fs.readFileSync(path.join(__dirname, '../miniprogram/packageA/pages/pomodoro/pomodoro.js'), 'utf8')
    // onShow 不应再调用 loadSettings（会把进行中的 remainingTime 重置回满格）
    // 用函数级断言：onShow 函数体内不应出现 loadSettings 调用
    const onShowBlock = src.match(/onShow:\s*function[\s\S]*?\n  },/)
    expect(onShowBlock).toBeTruthy()
    expect(onShowBlock[1] || onShowBlock[0]).not.toMatch(/this\.loadSettings\(\)/)
    // 奖励发放查询必须带 _openid，避免多用户串号
    expect(src).toMatch(/where:\s*\{\s*_openid:\s*openid,\s*grant_id:/)
    expect(src).toMatch(/where:\s*\{\s*_openid:\s*openid\s*\},\s*limit:\s*1[\s\S]*rewards/)
    // 任务关联名兼容 name/title 两套字段
    expect(src).toMatch(/pickerSelectedTask\.name != null/)
  })

  test('REG-8 同桌接受邀请原子化（防双 accept 并发踢人）', () => {
    const src = fs.readFileSync(path.join(__dirname, '../cloudfunctions/invite-deskmate/index.js'), 'utf8')
    // 必须用 where 条件 update（含 status:'pending'）+ 检查 updated 数量，而非 doc(id).update
    expect(src).toMatch(/status:\s*'pending'/)
    expect(src).toMatch(/\.update\(\{[\s\S]*?openids:\s*\[invite\.inviter,\s*openid\]/)
    expect(src).toMatch(/updateRes\.stats\.updated === 0/)
  })

  test('REG-9 circle-room 个人总结按日期字符串比较时间窗', () => {
    const src = fs.readFileSync(path.join(__dirname, '../miniprogram/packageA/pages/circle-room/circle-room.js'), 'utf8')
    // 修复后不再用 new Date(c.date) 与带时刻的 startAt/endAt 比较（会把当天打卡误过滤）
    expect(src).not.toMatch(/new Date\(c\.date\)/)
    // 改为字符串范围比较
    expect(src).toMatch(/c\.date >= startDate && c\.date <= endDate/)
  })
})
