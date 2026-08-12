#!/usr/bin/env node
/* 抓取小程序运行控制台错误（error/warn），定位"后台好多错误" */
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
    console.log('✅ 启动成功')
    await sleep(4000)
  } catch (e) {
    console.log('⚠️ auto 输出:', (e.stdout || '').toString().slice(0, 300) || '(无)')
    await sleep(5000)
  }
}

async function main() {
  await ensureAutoServer()
  const automator = require('miniprogram-automator')
  console.log('🔗 连接...')
  let mp
  try {
    mp = await automator.connect({ wsEndpoint: `ws://127.0.0.1:${AUTO_PORT}` })
    console.log('✅ 连接成功')
  } catch (e) {
    console.error('❌ 连接失败:', e.message)
    console.log('提示: 微信开发者工具 → 设置 → 安全设置 → 开启服务端口')
    process.exit(1)
  }

  const logs = [] // { type, text, page }
  const pages = [
    '/pages/index/index',
    '/pages/plans/plans',
    '/packageA/pages/plan-edit/plan-edit',
    '/packageA/pages/plan-detail/plan-detail',
    '/pages/circle-square/circle-square',
    '/packageA/pages/circle-create/circle-create',
    '/packageA/pages/circle-room/circle-room',
    '/packageA/pages/deskmate/deskmate',
    '/pages/profile/profile',
    '/packageA/pages/pomodoro/pomodoro',
    '/packageA/pages/pomodoro-settings/pomodoro-settings',
    '/packageA/pages/pomodoro-stats/pomodoro-stats',
    '/packageA/pages/growth-data/growth-data'
  ]

  // 全局监听 console（通过当前 page 实例）
  let curPage = null
  const attach = (page) => {
    if (curPage) { try { curPage.removeAllListeners && curPage.removeAllListeners('console') } catch (_) {} }
    curPage = page
    if (page && page.on) {
      page.on('console', (msg) => {
        const type = (msg && msg.type) || 'log'
        let text = ''
        try { text = JSON.stringify(msg.args || msg) } catch (e) { text = String(msg) }
        if (type === 'error' || type === 'warn') {
          logs.push({ type, text: String(text).slice(0, 400), page: page.path })
        }
      })
    }
  }

  for (const p of pages) {
    try {
      const page = await mp.reLaunch(p)
      attach(page)
      await sleep(1800)
      // 滚动一次触发懒加载
      try { await page.callMethod ? null : null } catch (_) {}
      console.log('  visited', p)
    } catch (err) {
      logs.push({ type: 'error', text: '页面打开失败: ' + err.message, page: p })
    }
  }

  // 停留首页再抓一轮
  await mp.reLaunch('/pages/index/index')
  await sleep(2500)

  console.log('\n' + '='.repeat(60))
  console.log('📊 控制台日志汇总')
  console.log('='.repeat(60))
  const errors = logs.filter(l => l.type === 'error')
  const warns = logs.filter(l => l.type === 'warn')
  console.log(`error 数: ${errors.length}   warn 数: ${warns.length}`)

  const dedupe = (arr) => {
    const seen = new Set(); const out = []
    for (const l of arr) {
      const key = l.text.slice(0, 120)
      if (!seen.has(key)) { seen.add(key); out.push(l) }
    }
    return out
  }

  console.log('\n🔴 去重后的 error:')
  dedupe(errors).forEach(l => console.log(`  [${l.page}] ${l.text}`))
  console.log('\n🟡 去重后的 warn:')
  dedupe(warns).forEach(l => console.log(`  [${l.page}] ${l.text}`))

  try { await mp.close() } catch (_) {}
  process.exit(0)
}

main().catch(e => { console.error('脚本异常:', e); process.exit(1) })
