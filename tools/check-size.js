#!/usr/bin/env node
/**
 * 包体/资源大小检查脚本
 *
 * 约束（可在文件顶部调整）：
 *  1. 主包 < 1.5MB（1,572,864 字节）
 *  2. 主包内图片/音频资源**总和** < 200KB（204,800 字节），且单个文件也 < 200KB
 *     —— 微信审核"图片和音频资源大小应不超过200K"按**代码包内总和**口径判定，
 *        见 miniprogram/utils/theme.js 的提审注释；脚本同时保留单文件上限兜底
 *  3. 主包余量 < 20% 时输出 ⚠️ 告警（非阻断，仅提示，exit code 仍为 0）
 *
 * 说明：
 *  - 主包 = miniprogram/ 下除分包根目录（packageA 等）以外的全部文件
 *  - 分包根目录从 app.json 的 subpackages/subPackages 读取
 *  - 主包按"源码口径"统计（保守上界，DevTools 编译后 JS 会压缩、实际更小）；
 *    若 snapshots/preview.json 存在，会额外展示 DevTools 实际编译口径作对照
 *  - 超限时 exit code 非 0，可直接接入 CI / npm script
 *
 * 用法：node tools/check-size.js
 */
const fs = require('fs')
const path = require('path')

const MINIROOT = path.resolve(__dirname, '..', 'miniprogram')
const MAIN_PACKAGE_LIMIT = 1.5 * 1024 * 1024 // 1,572,864 字节
const ASSET_LIMIT = 200 * 1024              // 204,800 字节（单文件与主包总和共用）
const ASSET_TOTAL_LIMIT = 200 * 1024        // 主包内图片/音频总和上限（微信审核口径）
const WARN_MARGIN = 0.20                     // 余量低于 20% 时告警
const ASSET_EXTS = new Set([
  '.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg',
  '.mp3', '.wav', '.aac', '.m4a', '.ogg'
])

function listFiles(dir) {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...listFiles(full))
    else out.push(full)
  }
  return out
}

function fmt(bytes) {
  if (bytes >= 1024 * 1024) return (bytes / 1024 / 1024).toFixed(2) + ' MB'
  return (bytes / 1024).toFixed(1) + ' KB'
}

function main() {
  // 读取分包根目录
  const appJson = JSON.parse(fs.readFileSync(path.join(MINIROOT, 'app.json'), 'utf8'))
  const subRoots = (appJson.subpackages || appJson.subPackages || []).map(s => (s.root || '').replace(/\/+$/, ''))
  const isSubRoot = p => subRoots.some(r => p === path.join(MINIROOT, r) || p.startsWith(path.join(MINIROOT, r) + path.sep))

  let mainBytes = 0
  let mainAssetTotal = 0
  const overAssets = []
  const topDirs = {}

  for (const f of listFiles(MINIROOT)) {
    if (isSubRoot(f)) continue // 分包不计入主包
    const size = fs.statSync(f).size
    mainBytes += size

    // 分类明细（按相对路径第一段统计）
    const rel = path.relative(MINIROOT, f)
    const top = rel.split(path.sep)[0] || '(root)'
    topDirs[top] = (topDirs[top] || 0) + size

    // 图片/音频：主包内**总和** ≤200K（微信审核口径）+ 单文件 ≤200K 兜底
    const ext = path.extname(f).toLowerCase()
    if (ASSET_EXTS.has(ext)) {
      mainAssetTotal += size
      if (size > ASSET_LIMIT) {
        overAssets.push({ rel, size })
      }
    }
  }

  const limit = fmt(MAIN_PACKAGE_LIMIT)
  console.log('📦 主包大小检查（主包 < ' + limit + '）')
  console.log('━'.repeat(50))
  console.log('  主包大小: ' + fmt(mainBytes) + '  (' + mainBytes + ' 字节)')
  console.log('  上限:     ' + limit + '  (' + MAIN_PACKAGE_LIMIT + ' 字节)')
  console.log('  分包根:   ' + (subRoots.length ? subRoots.join(', ') : '（无分包）'))
  console.log('')
  console.log('  主包分类明细（Top 10）:')
  Object.entries(topDirs)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .forEach(([k, v]) => console.log('    ' + k.padEnd(14) + fmt(v)))

  const mainOk = mainBytes < MAIN_PACKAGE_LIMIT
  const marginPct = (1 - mainBytes / MAIN_PACKAGE_LIMIT) * 100
  console.log('')
  console.log('  余量: ' + marginPct.toFixed(1) + '%')
  console.log(mainOk ? '  ✅ 主包大小达标' : '  ❌ 主包超限!')

  // DevTools 实际编译口径（可选，存在 preview.json 时展示对照）
  try {
    const previewPath = path.resolve(__dirname, '..', 'snapshots', 'preview.json')
    if (fs.existsSync(previewPath)) {
      const preview = JSON.parse(fs.readFileSync(previewPath, 'utf8'))
      const compiledMain = preview.size && preview.size.packages && preview.size.packages.find(p => p.name === 'main')
      if (compiledMain && compiledMain.size > 0) {
        const compiledMargin = (1 - compiledMain.size / MAIN_PACKAGE_LIMIT) * 100
        console.log('  📊 DevTools 编译口径: ' + fmt(compiledMain.size) + '（余量 ' + compiledMargin.toFixed(1) + '%）' +
          (compiledMain.size >= MAIN_PACKAGE_LIMIT ? ' ❌ 超限' : ' ✅'))
      }
    }
  } catch (_) {}

  // 余量告警：低于 20% 时提示（非阻断）
  if (mainOk && marginPct < WARN_MARGIN * 100) {
    console.log('')
    console.log('  ⚠️  主包余量不足 20%（当前 ' + marginPct.toFixed(1) + '%），注意控制体积增长')
    console.log('     主要占空间: images（原始图片） + components/potato-pet/potato-data.js + libs/lottie-miniprogram')
    console.log('     建议: 封面图转 WebP/压缩、裁剪 potato-data、素材改云端拉取')
  }

  console.log('')
  console.log('🎵 图片/音频检查（主包内总和 ≤ 200KB，微信审核口径）')
  console.log('━'.repeat(50))
  console.log('  主包图片/音频总和: ' + fmt(mainAssetTotal) + '  (' + mainAssetTotal + ' 字节)')
  console.log('  上限:             ' + fmt(ASSET_TOTAL_LIMIT) + '  (' + ASSET_TOTAL_LIMIT + ' 字节)')
  const assetTotalOk = mainAssetTotal <= ASSET_TOTAL_LIMIT
  console.log(assetTotalOk ? '  ✅ 总和达标' : '  ❌ 总和超限（需把部分图片迁出代码包改用 CDN/云存储 URL 引用）')
  if (overAssets.length > 0) {
    console.log('  （单个文件 >200K 兜底检查，以下文件也超限:）')
    for (const a of overAssets) {
      console.log('  ❌ ' + a.rel + '  (' + fmt(a.size) + ')')
    }
  } else {
    console.log('  ✅ 无单个文件超过 200KB')
  }

  console.log('')
  console.log(assetTotalOk && overAssets.length === 0 ? '✅ 包内达标' : '❌ 包内存在超限项')

  // 项目级扫描（miniprogramRoot 之外）——DevTools 代码质量扫描范围是整个项目目录，
  // 根目录的大图 / node_modules 里的资源都会触发"图片和音频资源 >200K"拒绝
  console.log('')
  console.log('🔍 项目级扫描（DevTools 代码质量扫描整个项目目录，含 miniprogramRoot 之外）')
  console.log('━'.repeat(50))
  const PROJECT_ROOT = path.resolve(MINIROOT, '..')
  const PKG_CONFIG = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'project.config.json'), 'utf8'))
  const ignorePatterns = (PKG_CONFIG.packOptions && PKG_CONFIG.packOptions.ignore || []).map(i => i.value)
  const isIgnored = rel => ignorePatterns.some(pat => rel === pat || rel.startsWith(pat + '/') || rel.startsWith(pat + '\\'))

  let projectViolations = []
  for (const f of listFiles(PROJECT_ROOT)) {
    const rel = path.relative(PROJECT_ROOT, f).split(path.sep).join('/')
    // 跳过 .git 和 miniprogramRoot（已在包内检查）
    if (rel.startsWith('.git/') || rel === 'miniprogram' || rel.startsWith('miniprogram/')) continue
    if (isIgnored(rel)) continue
    const ext = path.extname(f).toLowerCase()
    if (!ASSET_EXTS.has(ext)) continue
    const size = fs.statSync(f).size
    if (size > ASSET_LIMIT) {
      projectViolations.push({ rel, size })
    }
  }

  // node_modules 单独提示
  const nodeModulesPath = path.join(PROJECT_ROOT, 'node_modules')
  if (fs.existsSync(nodeModulesPath)) {
    const nmAssets = []
    for (const f of listFiles(nodeModulesPath)) {
      const ext = path.extname(f).toLowerCase()
      if (ASSET_EXTS.has(ext) && fs.statSync(f).size > ASSET_LIMIT) {
        nmAssets.push(path.relative(nodeModulesPath, f).split(path.sep).join('/'))
      }
    }
    if (nmAssets.length > 0) {
      console.log('  ❌ node_modules 在项目内且含 ' + nmAssets.length + ' 个 >200K 图片/音频（会被误扫）')
      console.log('     → 运行 npm run deps:move-out（即 node tools/deps-location.js move-out）把 node_modules 移出项目')
      // 不逐条列（太多），给出前 3 个样例
      nmAssets.slice(0, 3).forEach(f => console.log('     样例: node_modules/' + f))
    }
  }

  if (projectViolations.length === 0) {
    console.log('  ✅ 项目根目录无超限图片/音频（miniprogramRoot 之外）')
  } else {
    console.log('  ❌ 项目根目录存在超限图片/音频（不在 miniprogramRoot 内，但会被代码质量扫描命中）:')
    for (const v of projectViolations) {
      console.log('     ' + v.rel + '  (' + fmt(v.size) + ')')
    }
    console.log('  → 处理方式：①移出项目目录 ②删除 ③在 project.config.json 的 packOptions.ignore 添加（type:file/folder）')
  }

  const projectOk = projectViolations.length === 0 && !fs.existsSync(nodeModulesPath)
  console.log('')
  console.log(projectOk ? '✅ 项目级达标' : '❌ 项目级存在风险（这才是审核"仍被拒"的真实原因）')
  process.exit((mainOk && assetTotalOk && overAssets.length === 0 && projectOk) ? 0 : 1)
}

main()
