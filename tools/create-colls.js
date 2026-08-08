// 通过云函数 init-indexes（已部署的话）建集合；否则用 db.createCollection 直接建
const path = require('path')
const fs = require('fs')
const { execSync } = require('child_process')
const PROJECT_PATH = path.resolve(__dirname, '..')
const AUTO_PORT = '9420'
const CLI_CANDIDATES = [
  'D:/Program Files (x86)/Tencent/微信web开发者工具/cli.bat',
  'C:/Program Files (x86)/Tencent/微信web开发者工具/cli.bat',
  'C:/Program Files/Tencent/微信web开发者工具/cli.bat'
].filter(Boolean)
const CLI_PATH = CLI_CANDIDATES.find(c => fs.existsSync(c)) || CLI_CANDIDATES[0]
const sleep = ms => new Promise(r => setTimeout(r, ms))

async function main() {
  try {
    const out = execSync(`netstat -ano | findstr ":${AUTO_PORT}"`, { timeout: 3000, encoding: 'utf8' })
    if (!out.includes('LISTENING')) {
      console.log('启动自动化服务器...')
      try { execSync(`"${CLI_PATH}" auto --project "${PROJECT_PATH}" --auto-port ${AUTO_PORT}`, { timeout: 30000 }) } catch (e) {}
      await sleep(5000)
    }
  } catch (e) { await sleep(2000) }

  const automator = require('miniprogram-automator')
  const mp = await automator.connect({ wsEndpoint: `ws://127.0.0.1:${AUTO_PORT}` })
  console.log('✅ 连接成功')

  // 直接调用 init-indexes（如果已部署），它内部会 createCollection 全部集合
  console.log('\n尝试调用 init-indexes...')
  let r1 = await mp.evaluate(() => {
    return wx.cloud.callFunction({ name: 'init-indexes' })
      .then(r => ({ ok: true, result: r.result }))
      .catch(e => ({ ok: false, err: (e && (e.errMsg || e.message)) || String(e) }))
  }).catch(e => ({ evalError: e.message }))
  console.log('init-indexes:', JSON.stringify(r1).slice(0, 800))

  // 若 init-indexes 没部署，用 db.createCollection 直接建缺失的 3 个
  if (!r1.ok) {
    console.log('\ninit-indexes 不可用，改用前端 SDK createCollection 直接建...')
    const r2 = await mp.evaluate(() => {
      const db = wx.cloud.database()
      const names = ['rewards', 'reward_grants', 'user_profiles']
      return Promise.all(names.map(n =>
        db.createCollection(n)
          .then(() => n + ': created')
          .catch(e => n + ': ' + ((e && (e.errMsg || e.message)) || 'err'))
      ))
    }).catch(e => ({ evalError: e.message }))
    console.log('createCollection 结果:', JSON.stringify(r2).slice(0, 600))
  }

  // 重新探测确认
  console.log('\n探测集合...')
  const probe = await mp.evaluate(() => {
    const db = wx.cloud.database()
    const names = ['rewards', 'user_profiles', 'reward_grants']
    return Promise.all(names.map(n => db.collection(n).limit(1).get()
      .then(r => n + ': OK').catch(e => n + ': FAIL ' + ((e && (e.errMsg || e.message)) || ''))))
  }).catch(e => ({ evalError: e.message }))
  console.log(JSON.stringify(probe, null, 2))

  try { await mp.close() } catch (_) {}
  process.exit(0)
}
main().catch(e => { console.error('异常:', e); process.exit(1) })
