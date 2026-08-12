#!/usr/bin/env node
/* 全新启动小程序：抓启动期控制台错误 + 各页截图，验证实际渲染状态 */
const path = require('path')
const fs = require('fs')

const PROJECT_PATH = path.resolve(__dirname, '..')
const CLI_CANDIDATES = [
  process.env.CLI_PATH,
  'D:/Program Files (x86)/Tencent/微信web开发者工具/cli.bat',
  'C:/Program Files (x86)/Tencent/微信web开发者工具/cli.bat',
  'C:/Program Files/Tencent/微信web开发者工具/cli.bat'
].filter(Boolean)
const CLI_PATH = CLI_CANDIDATES.find(c => fs.existsSync(c)) || 'D:/Program Files (x86)/Tencent/微信web开发者工具/cli.bat'

const OUT_DIR = path.resolve(__dirname, '..', 'review-screenshots')
const sleep = ms => new Promise(r => setTimeout(r, ms))

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const automator = require('miniprogram-automator')

  console.log('🚀 全新启动小程序...')
  let mp
  try {
    mp = await automator.launch({
      projectPath: PROJECT_PATH,
      cliPath: CLI_PATH,
      port: 9421
    }, 60000)
    console.log('✅ 启动成功')
  } catch (e) {
    console.error('❌ 启动失败:', e.message)
    process.exit(1)
  }

  const logs = []
  const attach = (page) => {
    if (page && page.on) {
      page.on('console', (msg) => {
        const type = (msg && msg.type) || 'log'
        let text = ''
        try { text = JSON.stringify(msg.args || msg) } catch (e) { text = String(msg) }
        if (type === 'error' || type === 'warn') logs.push({ type, text: String(text).slice(0, 500), page: (page.path || '') })
      })
    }
  }

  const targets = [
    ['/pages/index/index', '01-index'],
    ['/pages/plans/plans', '02-plans'],
    ['/pages/circle-square/circle-square', '03-circle'],
    ['/pages/profile/profile', '04-profile'],
    ['/packageA/pages/pomodoro-stats/pomodoro-stats', '05-pomo-stats'],
    ['/packageA/pages/plan-detail/plan-detail', '06-plan-detail'],
    ['/packageA/pages/growth-data/growth-data', '07-growth']
  ]

  for (const [p, name] of targets) {
    try {
      const page = await mp.reLaunch(p)
      attach(page)
      await sleep(2500)
      const shot = await page.screenshot({ path: path.join(OUT_DIR, name + '.png') })
      console.log('📸', name, shot ? 'ok' : 'no shot')
    } catch (err) {
      logs.push({ type: 'error', text: '页面打开失败: ' + err.message, page: p })
      console.log('❌', name, err.message)
    }
  }

  console.log('\n' + '='.repeat(60))
  console.log('📊 控制台日志汇总')
  console.log('='.repeat(60))
  const errors = logs.filter(l => l.type === 'error')
  const warns = logs.filter(l => l.type === 'warn')
  console.log(`error 数: ${errors.length}   warn 数: ${warns.length}`)
  const dedupe = (arr) => {
    const seen = new Set(); const out = []
    for (const l of arr) {
      const key = l.text.slice(0, 140)
      if (!seen.has(key)) { seen.add(key); out.push(l) }
    }
    return out
  }
  console.log('\n🔴 去重 error:')
  dedupe(errors).forEach(l => console.log(`  [${l.page}] ${l.text}`))
  console.log('\n🟡 去重 warn:')
  dedupe(warns).forEach(l => console.log(`  [${l.page}] ${l.text}`))

  try { await mp.close() } catch (_) {}
  process.exit(0)
}

main().catch(e => { console.error('脚本异常:', e); process.exit(1) })
