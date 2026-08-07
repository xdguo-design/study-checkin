#!/usr/bin/env node
/**
 * 页面级自动化测试（无运行时依赖，纯 Node 可跑）
 *
 * 覆盖：
 *  1. 静态审计（WXML-JS binding）
 *  2. 单元测试（Jest 61 用例）
 *  3. 全部页面编译检查（CLI 打开 + 构建）
 *  4. 页面/组件注册完整性
 *  5. 云函数部署一致性
 *  6. 文件名规范
 */
const { execSync } = require('child_process')
const path = require('path')
const fs = require('fs')

const PROJECT = path.resolve(__dirname, '..')
const MINIROOT = path.join(PROJECT, 'miniprogram')
const RESULTS = { passed: 0, failed: 0, steps: [] }

function step(name, ok, detail) {
  RESULTS.steps.push({ name, ok, detail })
  if (ok) { RESULTS.passed++; console.log(`  ✅ ${name}`) }
  else { RESULTS.failed++; console.log(`  ❌ ${name}: ${detail || ''}`) }
}

function run(cmd, opts = {}) {
  try {
    // 合并 stderr 到 stdout（jest 会把 Tests: 摘要输出到 stderr）
    const out = execSync(cmd + ' 2>&1', { cwd: PROJECT, timeout: 60000, stdio: 'pipe', encoding: 'utf8', ...opts })
    return { ok: true, out }
  } catch (e) {
    return { ok: false, out: (e.stdout || '') + (e.stderr || ''), err: e.message?.slice(0, 200) }
  }
}

// ====== 1. 静态审计 ======
function checkAudit() {
  console.log('\n📄 1. 静态审计\n')
  const r = run('node tools/audit.js')
  step('页面 binding 审计', r.ok, r.err)
  if (r.out) {
    const lines = r.out.split('\n').filter(l => l.includes('断链') || l.includes('合计') || l.includes('🎉'))
    lines.forEach(l => console.log('  ' + l.trim()))
  }
}

// ====== 2. 单元测试 ======
function checkUnitTests() {
  console.log('\n📝 2. 单元测试\n')
  const r = run('npx jest --no-coverage', { timeout: 120000 })
  if (r.out) {
    const summary = r.out.split('\n').filter(l => /^Tests:/.test(l.trim()) || /^Test Suites:/.test(l.trim()))
    const passed = summary.some(l => /^Tests:/.test(l.trim()) && l.includes('passed') && !l.includes('failed'))
    step('单元测试', r.ok && passed, summary.join(' | ') || r.err)
    summary.forEach(l => console.log('  ' + l.trim()))
  } else {
    step('单元测试', r.ok, r.err)
  }
}

// ====== 3. 页面注册完整性 ======
function checkPageRegistration() {
  console.log('\n📋 3. 页面注册完整性\n')
  const appJson = JSON.parse(fs.readFileSync(path.join(MINIROOT, 'app.json'), 'utf8'))
  const registeredPages = new Set(appJson.pages.map(p => p.replace(/^pages\//, '').replace(/\/[^/]+$/, '')).filter(p => p !== '_placeholder'))
  const actualPages = fs.readdirSync(path.join(MINIROOT, 'pages')).filter(d => !d.startsWith('_'))
  actualPages.forEach(p => {
    if (!registeredPages.has(p)) {
      step(`页面 ${p} 未在 app.json 注册`, false, '')
    }
  })
  step(`已注册 ${registeredPages.size} 个页面 / 实际 ${actualPages.length} 个`, registeredPages.size === actualPages.length,
    `差异: ${[...registeredPages].filter(x => !actualPages.includes(x)).join(', ')}`)

  // 检查每个页面必需的 4 个文件
  let missing = 0
  for (const p of actualPages) {
    for (const ext of ['.js', '.wxml', '.wxss', '.json']) {
      const f = path.join(MINIROOT, 'pages', p, p + ext)
      if (!fs.existsSync(f)) { missing++; step(`页面 ${p} 缺失 ${p + ext}`, false, '') }
    }
  }
  if (missing === 0) step('所有页面文件完整', true, '')
}

// ====== 4. 组件注册完整性 ======
function checkComponents() {
  console.log('\n🧩 4. 组件注册完整性\n')
  const compDir = path.join(MINIROOT, 'components')
  if (!fs.existsSync(compDir)) { step('组件目录不存在', false, ''); return }
  const comps = fs.readdirSync(compDir).filter(d => !d.startsWith('.'))
  let missing = 0
  for (const c of comps) {
    for (const ext of ['.js', '.wxml', '.wxss', '.json']) {
      if (!fs.existsSync(path.join(compDir, c, c + ext))) {
        missing++; step(`组件 ${c} 缺失 ${c + ext}`, false, '')
      }
    }
  }
  step(`${comps.length} 个组件，文件完整`, missing === 0, missing ? `${missing} 个缺失` : '')
}

// ====== 5. 云函数存在性 ======
function checkCloudFunctions() {
  console.log('\n☁️ 5. 云函数检查\n')
  const cfDir = path.join(PROJECT, 'cloudfunctions')
  const funcs = fs.readdirSync(cfDir).filter(d => !d.startsWith('.') && fs.statSync(path.join(cfDir, d)).isDirectory())
  let ok = 0
  for (const f of funcs) {
    const js = path.join(cfDir, f, 'index.js')
    if (fs.existsSync(js)) ok++
    else step(`云函数 ${f} 缺失 index.js`, false, '')
  }
  step(`${funcs.length} 个云函数，${ok} 个有入口文件`, ok === funcs.length, `${funcs.length - ok} 个缺失`)
}

// ====== 6. 编译检查（CLI 打开 + 预览） ======
function checkCompilation() {
  console.log('\n🔨 6. 编译检查\n')
  
  const cli = findCli()
  if (!cli) { step('CLI 未找到', false, ''); return }

  // 打开项目（触发编译）
  const open = run(`"${cli}" open --project "${PROJECT}"`, { timeout: 60000 })
  step('CLI 打开项目', open.ok, open.err?.slice(0, 100))
  if (open.out) {
    const lines = open.out.split('\n').filter(l => l.includes('✔') || l.includes('✖'))
    lines.forEach(l => console.log('  ' + l.trim()))
  }

  // 构建 npm
  const npm = run(`"${cli}" build-npm --project "${PROJECT}"`, { timeout: 60000 })
  step('npm 构建', npm.ok, npm.err?.slice(0, 100))

  // 生成预览（验证编译）
  const preview = run(`"${cli}" preview --project "${PROJECT}" --info-output "${PROJECT}/snapshots/preview.json"`, { timeout: 60000 })
  step('预览生成', preview.ok, preview.err?.slice(0, 100))
}

// ====== 7. 文件名规范 ======
function checkNaming() {
  console.log('\n📁 7. 文件名规范\n')
  const issues = []
  const pagesDir = path.join(MINIROOT, 'pages')
  for (const dir of fs.readdirSync(pagesDir)) {
    if (dir.startsWith('_') || dir === 'node_modules') continue
    const full = path.join(pagesDir, dir)
    if (!fs.statSync(full).isDirectory()) continue
    for (const ext of ['.js', '.wxml', '.wxss', '.json']) {
      const expected = path.join(full, dir + ext)
      if (!fs.existsSync(expected)) issues.push(`${dir}/${dir}${ext} 缺失`)
    }
  }
  step('文件名规范', issues.length === 0, issues.slice(0, 5).join(', ') + (issues.length > 5 ? `... 共${issues.length}` : ''))
}

function findCli() {
  for (const c of [
    'D:/Program Files (x86)/Tencent/微信web开发者工具/cli.bat',
    'C:/Program Files (x86)/Tencent/微信web开发者工具/cli.bat',
    'C:/Program Files/Tencent/微信web开发者工具/cli.bat',
  ]) { if (fs.existsSync(c)) return c }
  return null
}

function main() {
  console.log('🔍 页面级自动化测试\n' + '━'.repeat(50))

  checkAudit()
  checkUnitTests()
  checkPageRegistration()
  checkComponents()
  checkCloudFunctions()
  checkCompilation()
  checkNaming()

  const total = RESULTS.steps.length
  console.log('\n' + '━'.repeat(50))
  console.log(`📊 汇总: 通过 ${RESULTS.passed} / 失败 ${RESULTS.failed} / 总计 ${total}`)

  if (RESULTS.failed > 0) {
    console.log('\n❌ 失败项:')
    RESULTS.steps.filter(s => !s.ok).forEach(s => console.log(`  - ${s.name}: ${s.detail || ''}`))
  }
  process.exit(RESULTS.failed > 0 ? 1 : 0)
}

main()