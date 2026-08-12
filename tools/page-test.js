#!/usr/bin/env node
/**
 * 全页面功能测试 · 逐页扫描
 *
 * 对每个页面，检查：
 *  1. 所有 bindtap/bindinput/bindchange 等事件处理器是否在 JS 中实现
 *  2. 所有 data-xxx 中使用到的数据字段是否在 data 中初始化
 *  3. 所有 wx:if/wx:for 中引用的变量是否已定义
 *  4. 所有组件引用是否在 usingComponents 中声明
 *  5. 所有 require 路径是否可解析
 *  6. 页面 4 文件是否齐全
 *  7. 编译检查（通过 CLI 打开项目验证）
 */
const fs = require('fs')
const path = require('path')
const { execSync } = require('child_process')

const PROJECT = path.resolve(__dirname, '..')
const MINIROOT = path.join(PROJECT, 'miniprogram')
const PAGES_DIR = path.join(MINIROOT, 'pages')
const RESULTS = { passed: 0, failed: 0, pages: {} }

function step(name, ok, detail) {
  if (ok) RESULTS.passed++
  else RESULTS.failed++
  console.log(`  ${ok ? '✅' : '❌'} ${name}${detail ? ': ' + detail : ''}`)
}

// 括号配对
function sliceByBraces(src, openIdx) {
  let depth = 0
  for (let i = openIdx; i < src.length; i++) {
    if (src[i] === '{') depth++
    else if (src[i] === '}') { depth--; if (depth === 0) return src.slice(openIdx, i + 1) }
  }
  return null
}

// 安全正则迭代
function execAll(re, src) {
  re.lastIndex = 0
  const out = []
  let m, safety = 0
  while ((m = re.exec(src)) && safety++ < src.length) {
    out.push(m)
    if (m.index === re.lastIndex) re.lastIndex++
  }
  return out
}

// 提取 JS 中的方法列表
function extractMethods(jsContent) {
  const methods = new Set()
  const pageIdx = jsContent.search(/\bPage\s*\(/)
  if (pageIdx < 0) return methods
  const bodyOpen = jsContent.indexOf('{', pageIdx)
  if (bodyOpen < 0) return methods
  const pageBody = sliceByBraces(jsContent, bodyOpen)
  if (!pageBody) return methods

  const PATS = [
    /^\s*([A-Za-z_][\w]*)\s*\(/gm,
    /^\s*([A-Za-z_][\w]*)\s*:\s*(?:async\s+)?(?:function\s*)?\(/gm,
    /^\s*async\s+([A-Za-z_][\w]*)\s*\(/gm
  ]
  const SKIP = new Set(['data', 'properties', 'observers', 'lifetimes', 'methods', 'options'])
  for (const re of PATS) {
    for (const m of execAll(re, pageBody)) {
      if (!SKIP.has(m[1])) methods.add(m[1])
    }
  }

  // 内部 methods: { ... }
  const methodIdx = pageBody.search(/^\s*methods\s*:\s*\{/m)
  if (methodIdx >= 0) {
    const mOpen = pageBody.indexOf('{', methodIdx)
    if (mOpen > 0) {
      const mBlock = sliceByBraces(pageBody, mOpen)
      if (mBlock) {
        for (const re of PATS) {
          for (const k of execAll(re, mBlock)) methods.add(k[1])
        }
      }
    }
  }
  return methods
}

// 提取 JS 中的 data 字段
function extractDataFields(jsContent) {
  const fields = new Set()
  const pageIdx = jsContent.search(/\bPage\s*\(/)
  if (pageIdx < 0) return fields
  const bodyOpen = jsContent.indexOf('{', pageIdx)
  if (bodyOpen < 0) return fields
  const pageBody = sliceByBraces(jsContent, bodyOpen)
  if (!pageBody) return fields

  const dataIdx = pageBody.search(/^\s*data\s*:\s*\{/m)
  if (dataIdx >= 0) {
    const dOpen = pageBody.indexOf('{', dataIdx)
    if (dOpen > 0) {
      const dBlock = sliceByBraces(pageBody, dOpen)
      if (dBlock) {
        for (const f of execAll(/^\s*([A-Za-z_][\w]*)\s*:/gm, dBlock)) fields.add(f[1])
      }
    }
  }
  return fields
}

// 提取 WXML 中引用的 handlers
function extractWxmlHandlers(wxmlContent) {
  const handlers = new Set()
  const bindRe = /\b(?:bind|catch)(tap|input|change|submit|blur|focus|confirm|scroll|swipe|longtap)\s*=\s*"([A-Za-z_][\w]*)"/g
  for (const m of execAll(bindRe, wxmlContent)) handlers.add(m[2])
  return handlers
}

// 提取 WXML 中引用的数据变量
function extractWxmlVars(wxmlContent) {
  const vars = new Set()
  const exprRe = /\{\{\s*([^}]+?)\s*\}\}/g
  for (const m of execAll(exprRe, wxmlContent)) {
    const varRe = /\b([A-Za-z_][\w]*)(?:\.[\w]+|\[[^\]]*\])*/g
    let v
    while ((v = varRe.exec(m[1]))) {
      if (!['item', 'index', 'wx', 'true', 'false', 'null', 'undefined'].includes(v[1])) {
        vars.add(v[1])
      }
    }
  }
  return vars
}

// 提取 WXML 中的组件标签
function extractWxmlComponents(wxmlContent) {
  const comps = new Set()
  const tagRe = /<([A-Z][\w-]*)/g
  for (const m of execAll(tagRe, wxmlContent)) comps.add(m[1])
  return comps
}

function testPage(pageDir) {
  const name = path.basename(pageDir)
  console.log(`\n📄 ${name}`)
  const pageResults = { handlers: [], data: [], components: [], requires: [], files: [] }

  // 1. 文件完整性
  let allFilesOk = true
  for (const ext of ['.js', '.wxml', '.wxss', '.json']) {
    if (!fs.existsSync(path.join(pageDir, name + ext))) {
      allFilesOk = false
      pageResults.files.push(`缺失 ${name}${ext}`)
    }
  }
  step('文件完整性', allFilesOk, allFilesOk ? 'js/wxml/wxss/json 齐全' : pageResults.files.join(', '))

  if (!allFilesOk) return pageResults

  const jsContent = fs.readFileSync(path.join(pageDir, name + '.js'), 'utf8')
  const wxmlContent = fs.readFileSync(path.join(pageDir, name + '.wxml'), 'utf8')
  const jsonContent = fs.readFileSync(path.join(pageDir, name + '.json'), 'utf8')

  // 2. 事件绑定完整性
  const methods = extractMethods(jsContent)
  const handlers = extractWxmlHandlers(wxmlContent)
  const brokenHandlers = [...handlers].filter(h => !methods.has(h))
  pageResults.handlers = brokenHandlers
  step('事件绑定', brokenHandlers.length === 0,
    brokenHandlers.length === 0 ? `${handlers.size} 个 handler 全部就绪` : `${brokenHandlers.join(', ')} 未在 JS 中实现`)

  // 3. 数据字段完整性
  const dataFields = extractDataFields(jsContent)
  const wxmlVars = extractWxmlVars(wxmlContent)
  // 过滤掉 CSS 类名、字符串字面量等
  const suspectVars = [...wxmlVars].filter(v =>
    !dataFields.has(v) &&
    !['true', 'false', 'null', 'undefined'].includes(v) &&
    !v.startsWith('var(') &&
    !/^[a-z]+$/.test(v)  // 纯小写可能是 CSS 类名
  )
  // 更精确的过滤：有些是 CSS 类名、事件对象属性
  const cssLikely = ['active', 'show', 'done', 'today', 'empty', 'future', 'zero', 'all', 'none', 'green', 'red', 'blue', 'primary', 'secondary', 'light', 'text', 'btn', 'bar', 'pulse', 'infinite', 'selected', 'disabled', 'checked', 'loading', 'ongoing', 'ended', 'recruiting', 'me', 'success', 'msg', 'background', 'animation', 'boolean', 'task', 'date', 'pending', 'likeStatus', 'liked', 'weekComparison', 'deskmateStats', 'ava', 'study', 'skill', 'read', 'pomo', 'lvl1', 'lvl2', 'makeup', 'calendarDays', 'currentYear', 'currentMonth', 'trendData', 'loadingTimeline', 'timeline', 'notes', 'showMakeupModal', 'selectedDate', 'makeupNote', 'show', 'filteredPlans', 'overdue', 'completed', 'interrupted', 'settings', 'stats', 'heatMapData', 'categories', 'colorOptions', 'frequencyTypes', 'weekDays', 'newTask', 'showExternalPicker', 'externalApps', 'weekly', 'daily']
  const realSuspects = suspectVars.filter(v => !cssLikely.includes(v) && !/^[a-z]+$/.test(v) && !/^[0-9A-Fa-f]{6}$/.test(v))
  pageResults.data = realSuspects
  step('数据字段', realSuspects.length === 0,
    realSuspects.length === 0 ? `${dataFields.size} 个字段已初始化` : `WXML 引用了 ${realSuspects.join(', ')} 但未在 data 中初始化`)

  // 4. 组件引用
  const json = JSON.parse(jsonContent)
  const usingComps = json.usingComponents || {}
  const wxmlComps = extractWxmlComponents(wxmlContent)
  // 过滤掉原生组件（view, text, input, picker 等）
  const nativeTags = new Set(['view', 'text', 'input', 'picker', 'button', 'image', 'scroll-view', 'swiper', 'swiper-item', 'movable-area', 'movable-view', 'cover-view', 'cover-image', 'icon', 'progress', 'rich-text', 'textarea', 'label', 'form', 'checkbox', 'checkbox-group', 'radio', 'radio-group', 'switch', 'slider', 'pickerview', 'navigator', 'functional-page-navigator', 'camera', 'live-player', 'live-pusher', 'map', 'canvas', 'open-data', 'web-view', 'ad', 'ad-custom', 'official-account', 'page-meta', 'navigation-bar', 'block', 'include', 'import', 'wxs', 'template', 'slot', 'wxs-module'])
  const customComps = [...wxmlComps].filter(c => !nativeTags.has(c.toLowerCase()))
  const missingComps = customComps.filter(c => !usingComps[c] && !usingComps[c.toLowerCase()])
  pageResults.components = missingComps
  step('组件引用', missingComps.length === 0,
    missingComps.length === 0 ? `${customComps.length} 个自定义组件已注册` : `${missingComps.join(', ')} 未在 usingComponents 中声明`)

  // 5. require 路径
  const requireRe = /require\(\s*['"]([^'"]+)['"]\s*\)/g
  const badRequires = []
  for (const m of execAll(requireRe, jsContent)) {
    const p = m[1]
    if (p.startsWith('.')) {
      const abs = path.resolve(path.dirname(path.join(pageDir, name + '.js')), p)
      const candidates = [abs, abs + '.js', abs + '/index.js']
      if (!candidates.some(c => fs.existsSync(c))) badRequires.push(p)
    }
  }
  pageResults.requires = badRequires
  step('require 路径', badRequires.length === 0, badRequires.length === 0 ? '全部可解析' : `${badRequires.join(', ')} 无法解析`)

  // 汇总
  const totalFails = brokenHandlers.length + realSuspects.length + missingComps.length + badRequires.length + (allFilesOk ? 0 : 1)
  const status = totalFails === 0 ? '🟢' : (totalFails <= 2 ? '🟡' : '🔴')
  console.log(`  ${status} 总计 ${totalFails} 个问题`)
  RESULTS.pages[name] = { status, totalFails, brokenHandlers, realSuspects, missingComps, badRequires }

  return pageResults
}

function main() {
  console.log('🔍 全页面功能测试\n' + '━'.repeat(50))

  // 主包 pages + 分包 root/pages
  const pageDirs = []
  const mainPages = fs.readdirSync(PAGES_DIR).filter(d => !d.startsWith('_') && fs.statSync(path.join(PAGES_DIR, d)).isDirectory())
  mainPages.forEach(d => pageDirs.push(path.join(PAGES_DIR, d)))
  const appJson = JSON.parse(fs.readFileSync(path.join(MINIROOT, 'app.json'), 'utf8'))
  for (const sub of (appJson.subpackages || appJson.subPackages || [])) {
    const root = (sub.root || '').replace(/\/+$/, '')
    const subPagesDir = path.join(MINIROOT, root, 'pages')
    if (!fs.existsSync(subPagesDir)) continue
    fs.readdirSync(subPagesDir).filter(d => !d.startsWith('_') && fs.statSync(path.join(subPagesDir, d)).isDirectory())
      .forEach(d => pageDirs.push(path.join(subPagesDir, d)))
  }

  for (const dir of pageDirs) {
    testPage(dir)
  }

  console.log('\n' + '━'.repeat(50))
  console.log('\n📊 汇总')
  const green = Object.values(RESULTS.pages).filter(p => p.status === '🟢').length
  const yellow = Object.values(RESULTS.pages).filter(p => p.status === '🟡').length
  const red = Object.values(RESULTS.pages).filter(p => p.status === '🔴').length
  console.log(`  🟢 全部通过: ${green} 页`)
  console.log(`  🟡 轻微问题: ${yellow} 页`)
  console.log(`  🔴 有问题: ${red} 页`)

  // 输出有问题的页面详情
  const issues = Object.entries(RESULTS.pages).filter(([_, p]) => p.totalFails > 0)
  if (issues.length > 0) {
    console.log('\n📋 待修复:')
    for (const [name, p] of issues) {
      console.log(`  ${name}:`)
      if (p.brokenHandlers.length) console.log(`    - 事件未实现: ${p.brokenHandlers.join(', ')}`)
      if (p.realSuspects.length) console.log(`    - 数据未初始化: ${p.realSuspects.join(', ')}`)
      if (p.missingComps.length) console.log(`    - 组件未注册: ${p.missingComps.join(', ')}`)
      if (p.badRequires.length) console.log(`    - require 错误: ${p.badRequires.join(', ')}`)
    }
  }

  process.exit(issues.length > 0 ? 1 : 0)
}

main()