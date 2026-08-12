#!/usr/bin/env node
/**
 * 图片资源上传脚本（cdn-assets/{covers,potato}/ → 云开发静态网站托管 / CDN）
 *
 * 背景：封面 17 张 + 土豆 4 张已迁出主包（源文件在 cdn-assets/，不入小程序包），
 * 审核要求"代码包内图片资源 ≤200K"，因此提审前需把这些图片放到 CDN，
 * 并把真实地址填入：
 *   - 封面   → miniprogram/utils/theme.js 的 COVER_CDN_BASE
 *   - 土豆   → miniprogram/components/potato-pet/potato-pet.js 的 POTATO_CDN_BASE
 *
 * 两种用法：
 *  1) 自动上传（需云开发密钥）:
 *     TCB_ENV_ID=cloud1-xxx TCB_SECRET_ID=xxx TCB_SECRET_KEY=xxx node tools/deploy-covers.js --upload
 *     依赖 @cloudbase/manager-node（npm i -D @cloudbase/manager-node）
 *     上传后自动打印应填入的 COVER_CDN_BASE / POTATO_CDN_BASE 行
 *  2) 手动上传（控制台拖拽，无需密钥）:
 *     node tools/deploy-covers.js
 *     打印步骤 + 资源清单，按提示在云开发控制台「静态网站托管」上传 cdn-assets 下各文件夹
 *
 * 也支持云存储 fileID 方案：控制台「存储」上传后，把 CDN_BASE 改成
 * 'cloud://环境ID.存储桶ID/covers/' 即可（cloud:// 前缀 image 可直接加载）。
 */
const fs = require('fs')
const path = require('path')

const ASSETS_ROOT = path.resolve(__dirname, '..', 'cdn-assets')

// 资源组定义：目录名 → { 目标常量, 所在文件 }
const GROUPS = [
  {
    dir: 'covers',
    constName: 'COVER_CDN_BASE',
    targetFile: path.resolve(__dirname, '..', 'miniprogram', 'utils', 'theme.js'),
    desc: '计划封面'
  },
  {
    dir: 'potato',
    constName: 'POTATO_CDN_BASE',
    targetFile: path.resolve(__dirname, '..', 'miniprogram', 'components', 'potato-pet', 'potato-pet.js'),
    desc: '土豆宠物'
  }
]

function listAssets(dir) {
  const full = path.join(ASSETS_ROOT, dir)
  if (!fs.existsSync(full)) {
    console.error(`❌ 找不到 ${full}，请先确认资源已迁移到此目录`)
    process.exit(1)
  }
  return fs.readdirSync(full).filter(f => /\.(jpg|jpeg|png|webp)$/i.test(f)).sort()
}

function printManualGuide() {
  console.log('📋 手动上传指南（控制台操作，无需密钥）\n')
  console.log('1. 打开微信开发者工具 → 云开发控制台 → 静态网站托管（若未开通则先开通）')
  console.log('2. 在托管根目录上传文件夹，选中本目录:')
  console.log('   ' + ASSETS_ROOT)
  console.log('   （确保上传后路径为 /covers/c1.jpg、/potato/idle.png 这样的结构）')
  console.log('3. 打开「设置」页拿到托管默认域名（形如 xxxx.tcb.qcloud.la）')
  console.log('')
  for (const g of GROUPS) {
    const assets = listAssets(g.dir)
    console.log(`▶ ${g.desc}（${g.constName}，${assets.length} 个文件）`)
    console.log('   把下面这行粘贴到 ' + g.targetFile + '：')
    console.log('')
    console.log(`   const ${g.constName} = 'https://<你的托管域名>/${g.dir}/'`)
    console.log('')
    assets.forEach(f => console.log('   - ' + f))
    console.log('')
  }
  console.log('5. 也可用云存储 fileID 方案：控制台「存储」上传各文件夹后，')
  console.log('   CDN_BASE 填 \'cloud://<环境ID>.<存储桶ID>/<目录名>/\'')
}

async function uploadToHosting() {
  let manager
  try {
    manager = require('@cloudbase/manager-node')
  } catch (e) {
    console.error('❌ 缺少依赖 @cloudbase/manager-node，请先执行: npm i -D @cloudbase/manager-node')
    process.exit(1)
  }
  const envId = process.env.TCB_ENV_ID
  const secretId = process.env.TCB_SECRET_ID
  const secretKey = process.env.TCB_SECRET_KEY
  if (!envId || !secretId || !secretKey) {
    console.error('❌ 需要环境变量: TCB_ENV_ID / TCB_SECRET_ID / TCB_SECRET_KEY')
    process.exit(1)
  }

  const { CloudBase } = manager
  const app = CloudBase.init({ env: envId, secretId, secretKey })
  for (const g of GROUPS) {
    const assets = listAssets(g.dir)
    console.log(`⬆️  上传 ${assets.length} 张${g.desc}到静态托管 /${g.dir}/ ...`)
    for (const f of assets) {
      const localPath = path.join(ASSETS_ROOT, g.dir, f)
      const remotePath = `/${g.dir}/${f}`
      try {
        await app.hosting.uploadFile({ cloudPath: remotePath, localPath })
        console.log('   ✔ ' + f)
      } catch (err) {
        console.error('   ❌ ' + f + ': ' + err.message)
      }
    }
    console.log(`\n✅ ${g.desc}上传完成。把下面这行填进 ${g.targetFile}：`)
    console.log(`   const ${g.constName} = 'https://<你的托管域名>/${g.dir}/'`)
    console.log('')
  }
}

function main() {
  if (process.argv.includes('--upload')) {
    uploadToHosting().catch(e => { console.error(e); process.exit(1) })
  } else {
    printManualGuide()
  }
}

main()
