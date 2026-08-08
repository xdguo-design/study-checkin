#!/usr/bin/env node
/* 定位 DB 错误：逐集合探测 + 触发 seed + 读首页数据（去掉会卡住的截图） */
const path = require('path')
const fs = require('fs')
const { execSync } = require('child_process')

const PROJECT_PATH = path.resolve(__dirname, '..')
const AUTO_PORT = '9420'
const CLI_CANDIDATES = [
  process.env.CLI_PATH,
  'D:/Program Files (x86)/Tencent/微信web开发者工具/cli.bat',
  'C:/Program Files (x86)/Tencent/微信web开发者工具/cli.bat',
  'C:/Program Files/Tencent/微信web开发者工具/cli.bat'
].filter(Boolean)
const CLI_PATH = CLI_CANDIDATES.find(c => fs.existsSync(c)) || 'D:/Program Files (x86)/Tencent/微信web开发者工具/cli.bat'
const sleep = ms => new Promise(r => setTimeout(r, ms))

async function ensureAutoServer() {
  try {
    const out = execSync(`netstat -ano | findstr ":${AUTO_PORT}"`, { timeout: 3000, encoding: 'utf8' })
    if (out.includes('LISTENING')) { console.log('⚡ 自动化服务器已在运行'); return }
  } catch (_) {}
  console.log('🔧 启动自动化服务器...')
  try {
    execSync(`"${CLI_PATH}" auto --project "${PROJECT_PATH}" --auto-port ${AUTO_PORT}`, { timeout: 30000 })
    await sleep(5000)
  } catch (e) { await sleep(5000) }
}

async function main() {
  await ensureAutoServer()
  const automator = require('miniprogram-automator')
  let mp
  try {
    mp = await automator.connect({ wsEndpoint: `ws://127.0.0.1:${AUTO_PORT}` })
    console.log('✅ 连接成功')
  } catch (e) {
    console.error('❌ 连接失败:', e.message)
    process.exit(1)
  }

  // 逐集合探测（各取 1 条）
  console.log('\n🔍 云数据库集合探测...')
  const probe = await mp.evaluate(() => {
    const db = wx.cloud.database()
    const names = ['plans', 'check_ins', 'stats', 'rewards', 'user_profiles', 'circles', 'circle_members', 'reward_grants', 'user_settings', 'deskmates']
    const tasks = names.map(n => db.collection(n).limit(1).get()
      .then(r => n + ': OK(' + r.data.length + ')')
      .catch(e => n + ': FAIL ' + ((e && (e.errMsg || e.message)) || 'unknown')))
    return Promise.all(tasks)
  }).catch(e => ({ evalError: e.message }))
  if (probe && probe.evalError) console.log('  eval 失败:', probe.evalError)
  else (probe || []).forEach(l => console.log('  ' + l))

  // 触发 seed
  console.log('\n🌱 触发 seed-test-data...')
  const seedRes = await mp.evaluate(() => {
    return wx.cloud.callFunction({ name: 'seed-test-data' })
      .then(r => ({ ok: true, result: r.result }))
      .catch(e => ({ ok: false, err: (e && (e.errMsg || e.message)) || String(e) }))
  }).catch(e => ({ evalError: e.message }))
  console.log('seed 结果:', JSON.stringify(seedRes).slice(0, 2000))

  // 重新加载首页，读数据
  console.log('\n🏠 重新加载首页...')
  await mp.reLaunch('/pages/index/index')
  await sleep(2500)
  const page = await mp.currentPage()
  const d = await page.data()
  console.log('hasPlans =', d.hasPlans, '| plans =', (d.plans || []).length,
    '| done/total =', d.doneCount + '/' + d.totalCount,
    '| streak =', d.streak,
    '| rewardTotals =', JSON.stringify(d.rewardTotals),
    '| weather =', JSON.stringify(d.weather))

  // 再探测一次（seed 后集合应全部存在）
  console.log('\n🔍 seed 后集合探测...')
  const probe2 = await mp.evaluate(() => {
    const db = wx.cloud.database()
    const names = ['plans', 'check_ins', 'stats', 'rewards', 'user_profiles', 'circles', 'circle_members']
    const tasks = names.map(n => db.collection(n).limit(1).get()
      .then(r => n + ': OK(' + r.data.length + ')')
      .catch(e => n + ': FAIL ' + ((e && (e.errMsg || e.message)) || 'unknown')))
    return Promise.all(tasks)
  }).catch(e => ({ evalError: e.message }))
  if (probe2 && probe2.evalError) console.log('  eval 失败:', probe2.evalError)
  else (probe2 || []).forEach(l => console.log('  ' + l))

  // 计划详情数据
  await mp.reLaunch('/pages/plans/plans')
  await sleep(2200)
  const pp = await mp.currentPage()
  const pd = await pp.data()
  console.log('\n📄 plans 页: filteredPlans =', (pd.filteredPlans || []).length, '| hasPlans =', pd.hasPlans)
  if ((pd.filteredPlans || []).length) {
    console.log('  首个计划:', JSON.stringify({ name: pd.filteredPlans[0].name, tasks: pd.filteredPlans[0].tasks, statusInfo: pd.filteredPlans[0].statusInfo }))
  }

  try { await mp.close() } catch (_) {}
  process.exit(0)
}

main().catch(e => { console.error('脚本异常:', e); process.exit(1) })
