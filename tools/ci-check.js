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

// ====== 3. 页面注册完整性（主包 + 分包） ======
function checkPageRegistration() {
  console.log('\n📋 3. 页面注册完整性\n')
  const appJson = JSON.parse(fs.readFileSync(path.join(MINIROOT, 'app.json'), 'utf8'))
  const registered = [] // { full, dir }
  for (const p of (appJson.pages || [])) {
    if (p === '_placeholder') continue
    registered.push({ full: p, dir: path.join(MINIROOT, p.split('/').slice(0, 2).join('/')) })
  }
  for (const sub of (appJson.subpackages || appJson.subPackages || [])) {
    const root = (sub.root || '').replace(/\/+$/, '')
    for (const p of (sub.pages || [])) {
      if (p === '_placeholder') continue
      registered.push({ full: `${root}/${p}`, dir: path.join(MINIROOT, root, p.split('/').slice(0, 2).join('/')) })
    }
  }

  // 校验每个注册页面的 4 个文件
  let missing = 0
  for (const r of registered) {
    const base = path.join(MINIROOT, r.full)
    for (const ext of ['.js', '.wxml', '.wxss', '.json']) {
      if (!fs.existsSync(base + ext)) { missing++; step(`页面 ${r.full} 缺失 ${r.full}${ext}`, false, '') }
    }
  }
  step(`已注册 ${registered.length} 个页面，文件完整`, missing === 0, missing ? `${missing} 个缺失` : '')

  // 反向校验：实际页面目录 vs 已注册（主包 pages + 各分包 root/pages）
  const registeredDirs = new Set(registered.map(r => r.dir))
  const actualDirs = []
  const mainPagesDir = path.join(MINIROOT, 'pages')
  if (fs.existsSync(mainPagesDir)) {
    for (const d of fs.readdirSync(mainPagesDir)) {
      if (d.startsWith('_')) continue
      if (fs.statSync(path.join(mainPagesDir, d)).isDirectory()) actualDirs.push(path.join(mainPagesDir, d))
    }
  }
  for (const sub of (appJson.subpackages || appJson.subPackages || [])) {
    const root = (sub.root || '').replace(/\/+$/, '')
    const subPagesDir = path.join(MINIROOT, root, 'pages')
    if (fs.existsSync(subPagesDir)) {
      for (const d of fs.readdirSync(subPagesDir)) {
        if (d.startsWith('_')) continue
        if (fs.statSync(path.join(subPagesDir, d)).isDirectory()) actualDirs.push(path.join(subPagesDir, d))
      }
    }
  }
  let unregistered = 0
  actualDirs.forEach(d => {
    if (!registeredDirs.has(d)) { unregistered++; step(`目录 ${path.relative(MINIROOT, d)} 未在 app.json 注册`, false, '') }
  })
  step(`实际页面目录 ${actualDirs.length} 个 / 已注册 ${registered.length} 个`, unregistered === 0, unregistered ? `${unregistered} 个未注册` : '')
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

// ====== 7. 文件名规范（主包 + 分包） ======
function checkNaming() {
  console.log('\n📁 7. 文件名规范\n')
  const issues = []
  const appJson = JSON.parse(fs.readFileSync(path.join(MINIROOT, 'app.json'), 'utf8'))
  const pageDirs = [path.join(MINIROOT, 'pages')]
  for (const sub of (appJson.subpackages || appJson.subPackages || [])) {
    const root = (sub.root || '').replace(/\/+$/, '')
    pageDirs.push(path.join(MINIROOT, root, 'pages'))
  }
  for (const pagesDir of pageDirs) {
    if (!fs.existsSync(pagesDir)) continue
    for (const dir of fs.readdirSync(pagesDir)) {
      if (dir.startsWith('_') || dir === 'node_modules') continue
      const full = path.join(pagesDir, dir)
      if (!fs.statSync(full).isDirectory()) continue
      for (const ext of ['.js', '.wxml', '.wxss', '.json']) {
        const expected = path.join(full, dir + ext)
        if (!fs.existsSync(expected)) issues.push(`${path.relative(MINIROOT, full)}/${dir}${ext} 缺失`)
      }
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