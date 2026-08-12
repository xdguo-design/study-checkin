#!/usr/bin/env node
/**
 * 静态审计：扫描 miniprogram/pages 下所有页面，输出"功能完整度报告"
 *
 * 检查项：
 *  1. WXML 引用的方法（bindxxx="yyy"）在 JS methods 里是否声明
 *  2. JS 残留的 TODO/FIXME
 *  3. JS require 的相对路径是否能解析
 */
const fs = require('fs')
const path = require('path')

const PAGES_DIR = path.resolve(__dirname, '..', 'miniprogram', 'pages')
const MINIROOT = path.resolve(__dirname, '..', 'miniprogram')
const SKIP_DIRS = new Set(['_placeholder'])

/* -------- 工具：按括号配对切出 Page / Component / methods 块 -------- */
function sliceByBraces(src, openIdx) {
  let depth = 0
  for (let i = openIdx; i < src.length; i++) {
    if (src[i] === '{') depth++
    else if (src[i] === '}') {
      depth--
      if (depth === 0) return src.slice(openIdx, i + 1)
    }
  }
  return null
}

/* 安全迭代正则：避免空匹配导致死循环 */
function execAll(re, src) {
  re.lastIndex = 0
  const out = []
  let m
  let safety = 0
  while ((m = re.exec(src))) {
    out.push(m)
    if (m.index === re.lastIndex) re.lastIndex++
    if (++safety > src.length) break
  }
  return out
}

/* -------- 提取 WXML 里引用的 handler -------- */
function extractWxmlRefs(content) {
  const bindHandlers = new Set()
  const dataExposed = new Set()

  const bindRe = /\b(?:bind|catch)(tap|input|change|submit|blur|focus|confirm|scroll|swipe|longtap)\s*=\s*"([A-Za-z_][\w]*)"/g
  for (const m of execAll(bindRe, content)) bindHandlers.add(m[2])

  const dataAttrRe = /\bdata-[a-zA-Z][\w-]*\s*=\s*"\{\{\s*([A-Za-z_][\w]*)[^}]*?\}\}"/g
  for (const m of execAll(dataAttrRe, content)) dataExposed.add(m[1])

  return { bindHandlers, dataExposed }
}

/* -------- 提取 Page(...) 配置：data 字段、methods 子块 -------- */
function extractPageConfig(content) {
  const cfg = { dataFields: new Set(), methods: new Set(), todos: [] }

  const todoRe = /\b(TODO|FIXME|XXX|HACK)\b[:：]?\s*([^\n]+)/g
  for (const m of execAll(todoRe, content)) cfg.todos.push(m[0].trim())

  const pageIdx = content.search(/\bPage\s*\(/)
  if (pageIdx < 0) return cfg
  const bodyOpen = content.indexOf('{', pageIdx)
  if (bodyOpen < 0) return cfg
  const pageBody = sliceByBraces(content, bodyOpen)
  if (!pageBody) return cfg

  // data: { ... }
  const dataIdx = pageBody.search(/^\s*data\s*:\s*\{/m)
  if (dataIdx >= 0) {
    const dOpen = pageBody.indexOf('{', dataIdx)
    if (dOpen > 0) {
      const dBlock = sliceByBraces(pageBody, dOpen)
      if (dBlock) {
        const fieldRe = /^\s*([A-Za-z_][\w]*)\s*:/gm
        for (const f of execAll(fieldRe, dBlock)) cfg.dataFields.add(f[1])
      }
    }
  }

  // 顶层 Page 配置中匹配所有方法 —— 三种写法
  //   foo() { ... }
  //   foo: function (e) { ... }
  //   async foo(e) { ... }
  // 最后一个独立：捕获 key 字段
  const METHOD_PATS = [
    /^\s*([A-Za-z_][\w]*)\s*\(/gm,
    /^\s*([A-Za-z_][\w]*)\s*:\s*(?:async\s+)?(?:function\s*)?\(/gm,
    /^\s*async\s+([A-Za-z_][\w]*)\s*\(/gm
  ]
  const SKIP_KEYS = new Set(['data', 'properties', 'observers', 'lifetimes', 'methods', 'options'])
  for (const re of METHOD_PATS) {
    for (const m of execAll(re, pageBody)) {
      if (!SKIP_KEYS.has(m[1])) cfg.methods.add(m[1])
    }
  }

  // 内部 methods: { ... }
  const methodIdx = pageBody.search(/^\s*methods\s*:\s*\{/m)
  if (methodIdx >= 0) {
    const mOpen = pageBody.indexOf('{', methodIdx)
    if (mOpen > 0) {
      const mBlock = sliceByBraces(pageBody, mOpen)
      if (mBlock) {
        for (const re of METHOD_PATS) {
          for (const k of execAll(re, mBlock)) cfg.methods.add(k[1])
        }
      }
    }
  }

  // Component() 的 lifetimes
  const ltIdx = pageBody.search(/\blifetimes\s*:\s*\{/)
  if (ltIdx >= 0) {
    const ltOpen = pageBody.indexOf('{', ltIdx)
    if (ltOpen > 0) {
      const ltBlock = sliceByBraces(pageBody, ltOpen)
      if (ltBlock) {
        for (const re of METHOD_PATS) {
          for (const lk of execAll(re, ltBlock)) cfg.methods.add(lk[1] + ':lifetime')
        }
      }
    }
  }

  return cfg
}

/* -------- JS require 路径是否能解析 -------- */
function checkRequires(filePath, content) {
  const fails = []
  const requireRe = /require\(\s*['"]([^'"]+)['"]\s*\)/g
  for (const m of execAll(requireRe, content)) {
    const p = m[1]
    if (p.startsWith('.')) {
      const absNoExt = path.resolve(path.dirname(filePath), p)
      const candidates = [absNoExt, absNoExt + '.js', absNoExt + '/index.js']
      if (!candidates.some(c => fs.existsSync(c))) fails.push(p)
    }
  }
  return fails
}

function discoverPages(dir) {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || SKIP_DIRS.has(entry.name)) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      const jsFile = path.join(full, entry.name + '.js')
      const wxmlFile = path.join(full, entry.name + '.wxml')
      if (fs.existsSync(jsFile) && fs.existsSync(wxmlFile)) {
        out.push({ folder: entry.name, js: jsFile, wxml: wxmlFile })
      }
    }
  }
  return out
}

function main() {
  // 主包 pages + 分包 root/pages
  const pages = discoverPages(PAGES_DIR)
  const appJson = JSON.parse(fs.readFileSync(path.join(MINIROOT, 'app.json'), 'utf8'))
  for (const sub of (appJson.subpackages || appJson.subPackages || [])) {
    const root = (sub.root || '').replace(/\/+$/, '')
    const subPagesDir = path.join(MINIROOT, root, 'pages')
    if (fs.existsSync(subPagesDir)) pages.push(...discoverPages(subPagesDir))
  }
  console.log(`扫描到 ${pages.length} 个页面\n`)

  const KEEP = new Set([
    'onLoad', 'onShow', 'onReady', 'onHide', 'onUnload',
    'onPullDownRefresh', 'onReachBottom', 'onShareAppMessage',
    'onPageScroll', 'onResize', 'onTabItemTap'
  ])

  const summary = []
  let totalBroken = 0, totalDead = 0, totalTodos = 0, totalRequireFails = 0

  for (const p of pages) {
    const jsContent = fs.readFileSync(p.js, 'utf8')
    const wxmlContent = fs.readFileSync(p.wxml, 'utf8')

    const cfg = extractPageConfig(jsContent)
    const refs = extractWxmlRefs(wxmlContent)

    const brokenHandlers = [...refs.bindHandlers].filter(h => !cfg.methods.has(h))
    const deadMethods = [...cfg.methods].filter(m =>
      !refs.bindHandlers.has(m) &&
      !KEEP.has(m.replace(/:lifetime$/, ''))
    )

    const requireFails = checkRequires(p.js, jsContent)

    totalBroken += brokenHandlers.length
    totalDead += deadMethods.length
    totalTodos += cfg.todos.length
    totalRequireFails += requireFails.length

    summary.push({
      page: p.folder,
      data: cfg.dataFields.size,
      methods: cfg.methods.size,
      bindHandlers: refs.bindHandlers.size,
      brokenHandlers,
      deadMethods,
      todos: cfg.todos,
      requireFails,
    })
  }

  console.log('━'.repeat(92))
  console.log(
    `${'页面'.padEnd(22)} ${'data'.padStart(5)} ${'methods'.padStart(8)} ${'handler'.padStart(8)} ${'断链'.padStart(4)} ${'死代码'.padStart(5)} ${'TODO'.padStart(4)} ${'req失败'.padStart(6)} 状态`
  )
  console.log('━'.repeat(92))
  for (const s of summary) {
    const fail = s.requireFails.length > 0
    const status = fail ? '❌' : (s.brokenHandlers.length > 0 ? '🔴' : (s.todos.length > 0 ? '🟡' : '🟢'))
    console.log(
      `${s.page.padEnd(22)} ${String(s.data).padStart(5)} ${String(s.methods).padStart(8)} ${String(s.bindHandlers).padStart(8)} ` +
      `${String(s.brokenHandlers.length).padStart(4)} ${String(s.deadMethods.length).padStart(5)} ${String(s.todos.length).padStart(4)} ${String(s.requireFails.length).padStart(6)} ${status}`
    )
  }
  console.log('━'.repeat(92))
  console.log(`合计  断链=${totalBroken}  死代码=${totalDead}  TODO=${totalTodos}  require失败=${totalRequireFails}\n`)

  const withIssues = summary.filter(s =>
    s.brokenHandlers.length || s.requireFails.length || s.todos.length
  )
  if (withIssues.length === 0) {
    console.log('🎉 没有发现明显问题')
    return
  }

  console.log('🔎 详细问题：\n')
  for (const s of withIssues) {
    console.log(`📄 ${s.page}`)
    if (s.brokenHandlers.length) {
      console.log(`   🔴 WXML 调用了 JS 没声明的方法（按钮点了没反应）:`)
      s.brokenHandlers.forEach(h => console.log(`      - ${h}`))
    }
    if (s.requireFails.length) {
      console.log(`   ❌ require 的文件不存在:`)
      s.requireFails.forEach(p => console.log(`      - ${p}`))
    }
    if (s.todos.length) {
      console.log(`   📝 TODO/FIXME:`)
      s.todos.forEach(t => console.log(`      - ${t}`))
    }
    console.log('')
  }
}

main()
