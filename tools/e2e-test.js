#!/usr/bin/env node
/**
 * E2E 冒烟 + 关键路径测试
 * 依赖：npm install --save-dev miniprogram-automator
 *
 * 用法：
 *   1. 关掉开发者工具
 *   2. node tools/e2e-test.js
 *
 * 环境变量：
 *   CLI_PATH     - 开发者工具 cli 路径（默认自动检测）
 *   PROJECT_PATH - 项目路径
 *   HEADLESS=1   - 无头模式
 *   AUTO_PORT    - 自动化端口（默认 9420）
 */
const path = require('path')
const fs = require('fs')
const { execSync } = require('child_process')

// monkey-patch: 新版本 DevTools 不返回 SDKVersion，跳过版本检查
const licia = require('licia/cmpVersion')
const orig = licia
const mod = require.cache[require.resolve('licia/cmpVersion')]
mod.exports = function(v1, v2) {
  if (v1 === undefined || v2 === undefined) return 0
  return orig(v1, v2)
}

const automator = require('miniprogram-automator')

const PROJECT_PATH = process.env.PROJECT_PATH || path.resolve(__dirname, '..')
const AUTO_PORT = process.env.AUTO_PORT || '9420'
const HEADLESS = process.env.HEADLESS === '1'
const SNAPSHOT_DIR = path.resolve(__dirname, '..', 'snapshots')

function findCli() {
  if (process.env.CLI_PATH) return process.env.CLI_PATH
  for (const c of [
    'D:/Program Files (x86)/Tencent/微信web开发者工具/cli.bat',
    'C:/Program Files (x86)/Tencent/微信web开发者工具/cli.bat',
    'C:/Program Files/Tencent/微信web开发者工具/cli.bat',
  ]) { if (fs.existsSync(c)) return c }
  return 'D:/Program Files (x86)/Tencent/微信web开发者工具/cli.bat'
}
const CLI_PATH = findCli()

const results = { passed: 0, failed: 0, errors: [] }
function pass(name) { results.passed++; console.log(`  ✅ ${name}`) }
function fail(name, msg) {
  results.failed++
  results.errors.push({ name, msg })
  console.log(`  ❌ ${name}: ${msg}`)
}
const sleep = ms => new Promise(r => setTimeout(r, ms))

async function ensureAutoServer() {
  // 检查端口是否已监听
  try {
    const out = execSync(`netstat -ano | findstr ":${AUTO_PORT}"`, { timeout: 3000, encoding: 'utf8' })
    if (out.includes('LISTENING')) { console.log('  ⚡ 自动化服务器已在运行'); return }
  } catch (_) {}

  console.log('  🔧 启动自动化服务器...')
  try {
    execSync(`"${CLI_PATH}" auto --project "${PROJECT_PATH}" --auto-port ${AUTO_PORT}`, { timeout: 30000 })
    console.log('  ✅ 启动成功')
    await sleep(3000)
  } catch (e) {
    console.log('  ⚠️  auto 输出:', e.stdout?.toString()?.slice(0, 200) || '(无)')
    await sleep(5000)
  }
}

async function main() {
  fs.mkdirSync(SNAPSHOT_DIR, { recursive: true })
  console.log('🚀 启动自动化测试\n')
  await ensureAutoServer()

  console.log('\n🔗 连接...')
  let mp
  try {
    mp = await automator.connect({ wsEndpoint: `ws://127.0.0.1:${AUTO_PORT}` })
    console.log('  ✅ 连接成功\n')
  } catch (e) {
    console.error('  ❌ 连接失败:', e.message)
    console.log('\n📌 手动排查:')
    console.log('  1. 确认开发者工具已打开')
    console.log('  2. 设置 → 安全设置 → 开启服务端口')
    console.log(`  3. 手动运行: "${CLI_PATH}" auto --project "${PROJECT_PATH}" --auto-port ${AUTO_PORT}`)
    process.exit(1)
  }

  try {
    await runAllTests(mp)
  } finally {
    console.log('\n📊 测试汇总')
    console.log(`  通过: ${results.passed}  失败: ${results.failed}`)
    if (results.errors.length) {
      console.log('\n❌ 失败详情:')
      results.errors.forEach(e => console.log(`  - ${e.name}: ${e.message || e.msg}`))
    }
    await mp.close()
    process.exit(results.failed > 0 ? 1 : 0)
  }
}

async function runAllTests(mp) {
  // ======== 1. 页面冒烟 ========
  console.log('━'.repeat(50))
  console.log('📄 1. 页面冒烟测试\n')
  const pages = [
    { path: '/pages/index/index', name: '首页' },
    { path: '/pages/plans/plans', name: '计划列表' },
    { path: '/packageA/pages/plan-edit/plan-edit', name: '新建计划' },
    { path: '/packageA/pages/plan-detail/plan-detail', name: '计划详情' },
    { path: '/pages/circle-square/circle-square', name: '圈子广场' },
    { path: '/packageA/pages/circle-create/circle-create', name: '创建圈子' },
    { path: '/packageA/pages/circle-room/circle-room', name: '圈子房间' },
    { path: '/packageA/pages/deskmate/deskmate', name: '同桌' },
    { path: '/pages/profile/profile', name: '我的' },
    { path: '/packageA/pages/pomodoro/pomodoro', name: '番茄钟' },
    { path: '/packageA/pages/pomodoro-settings/pomodoro-settings', name: '番茄钟设置' },
    { path: '/packageA/pages/pomodoro-stats/pomodoro-stats', name: '番茄钟统计' },
  ]

  for (const p of pages) {
    try {
      const page = await mp.reLaunch(p.path)
      await sleep(1500)
      if (page) pass(`${p.name} (${p.path}) 加载成功`)
      else fail(`${p.name} (${p.path})`, '页面未正确渲染')
    } catch (err) {
      fail(`${p.name} (${p.path})`, err.message)
    }
  }

  // ======== 2. 计划编辑关键路径 ========
  console.log('\n' + '━'.repeat(50))
  console.log('✏️  2. 计划编辑关键路径\n')

  try {
    const page = await mp.reLaunch('/packageA/pages/plan-edit/plan-edit')
    await sleep(1500)
    await page.screenshot({ path: path.join(SNAPSHOT_DIR, '01-plan-edit-init.png') })
    pass('plan-edit 初始截图')

    // 输入计划名称
    const nameInput = await page.$('.input-field')
    if (nameInput) { await nameInput.input('晨间学习计划'); await sleep(300); pass('输入计划名称') }
    else fail('输入计划名称', '找不到 input-field')

    // 选择分类
    const chips = await page.$$('.chip')
    if (chips && chips.length > 1) { await chips[1].tap(); await sleep(300); pass('选择分类') }
    else fail('选择分类', '找不到 chip')

    // 切换频率
    const freqTypes = await page.$$('.frequency-type')
    if (freqTypes && freqTypes.length > 1) {
      await freqTypes[1].tap(); await sleep(500); pass('切换频率为每周')
      const weekDays = await page.$$('.week-day')
      if (weekDays && weekDays.length > 1) { await weekDays[1].tap(); await sleep(300); pass('选择周几') }
    }

    // 切回每天 + 时段选择
    if (freqTypes && freqTypes.length > 0) {
      await freqTypes[0].tap(); await sleep(500); pass('切换回每天')
      const presets = await page.$$('.time-preset-chip')
      if (presets && presets.length > 1) { await presets[1].tap(); await sleep(300); pass('选择时段预设') }
    }

    // 添加任务
    const taskInput = await page.$('.task-input')
    if (taskInput) {
      await taskInput.input('背单词 50 个'); await sleep(300)
      const addBtn = await page.$('.add-task-btn')
      if (addBtn) { await addBtn.tap(); await sleep(500); pass('添加任务') }
    }

    // 截图
    await page.screenshot({ path: path.join(SNAPSHOT_DIR, '02-plan-edit-filled.png') })
    pass('填充后截图')

    // 保存
    const saveBtn = await page.$('.save-btn')
    if (saveBtn) { await saveBtn.tap(); await sleep(2000); pass('保存计划') }
    else fail('保存计划', '找不到 save-btn')

    await page.screenshot({ path: path.join(SNAPSHOT_DIR, '03-plan-edit-saved.png') })
    pass('保存后截图')
  } catch (err) {
    fail('计划编辑关键路径', err.message)
  }

  // ======== 3. 番茄钟 ========
  console.log('\n' + '━'.repeat(50))
  console.log('🍅 3. 番茄钟操作\n')
  try {
    const page = await mp.reLaunch('/packageA/pages/pomodoro/pomodoro')
    await sleep(1500)
    await page.screenshot({ path: path.join(SNAPSHOT_DIR, '04-pomodoro-init.png') })
    pass('番茄钟截图')

    const taskChip = await page.$('.link-task-chip')
    if (taskChip) { await taskChip.tap(); await sleep(1500); pass('打开任务选择器') }

    const startBtn = await page.$('.btn-pomo-primary')
    if (startBtn) { await startBtn.tap(); await sleep(1000); pass('开始番茄钟') }

    await page.screenshot({ path: path.join(SNAPSHOT_DIR, '05-pomodoro-running.png') })
    pass('计时截图')

    const endBtn = await page.$('.btn-pomo-danger')
    if (endBtn) { await endBtn.tap(); await sleep(500); pass('结束弹窗') }

    await page.screenshot({ path: path.join(SNAPSHOT_DIR, '06-pomodoro-end-modal.png') })
    pass('结束弹窗截图')
  } catch (err) {
    fail('番茄钟操作', err.message)
  }

  // ======== 4. 个人页面 ========
  console.log('\n' + '━'.repeat(50))
  console.log('👤 4. 个人页面\n')
  try {
    const page = await mp.reLaunch('/pages/profile/profile')
    await sleep(1500)
    await page.screenshot({ path: path.join(SNAPSHOT_DIR, '07-profile.png') })
    pass('个人页面截图')
  } catch (err) {
    fail('个人页面', err.message)
  }
}

main().catch(err => {
  console.error('Fatal:', err.message)
  process.exit(1)
})