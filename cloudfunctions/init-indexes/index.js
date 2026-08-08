// 云函数：批量初始化云数据库（创建集合 + 创建索引）
// 部署后,在云开发控制台调用一次即可完成所有集合与索引创建
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const db = cloud.database()

// 应用使用到的全部集合（前端 + 云函数）
// 缺少任一集合会导致查询报 DATABASE_COLLECTION_NOT_EXIST（如 rewards）
const collections = [
  'plans',            // 计划定义
  'check_ins',        // 打卡记录
  'stats',            // 用户统计
  'deskmates',        // 同桌关系
  'deskmate_likes',   // 同桌点赞
  'circles',          // 圈子定义
  'circle_members',   // 圈子成员
  'circle_messages',  // 圈子聊天
  'reports',          // 消息举报（合规）
  'rewards',          // 奖励汇总（用户余额）
  'reward_grants',    // 奖励发放记录
  'user_profiles',    // 用户资料（头像昵称）
  'user_settings',    // 用户设置
  'pomodoros'         // 番茄钟记录
]

const indexConfigs = [
  {
    collection: 'plans',
    indexes: [
      { name: 'idx_openid', keys: [{ name: '_openid', direction: '1' }] },
      { name: 'idx_openid_status', keys: [{ name: '_openid', direction: '1' }, { name: 'status', direction: '1' }] },
      { name: 'idx_status', keys: [{ name: 'status', direction: '1' }] },
      { name: 'idx_created_at', keys: [{ name: 'created_at', direction: '-1' }] }
    ]
  },
  {
    collection: 'check_ins',
    indexes: [
      { name: 'idx_openid_date', keys: [{ name: '_openid', direction: '1' }, { name: 'date', direction: '1' }] },
      { name: 'idx_plan_id', keys: [{ name: 'plan_id', direction: '1' }] },
      { name: 'idx_plan_id_date', keys: [{ name: 'plan_id', direction: '1' }, { name: 'date', direction: '-1' }] }
    ]
  },
  {
    collection: 'stats',
    indexes: [
      { name: 'idx_openid', keys: [{ name: '_openid', direction: '1' }] }
    ]
  },
  {
    collection: 'deskmates',
    indexes: [
      { name: 'idx_openids', keys: [{ name: 'openids', direction: '1' }] },
      { name: 'idx_openids_status', keys: [{ name: 'openids', direction: '1' }, { name: 'status', direction: '1' }] },
      { name: 'idx_inviter_status', keys: [{ name: 'inviter', direction: '1' }, { name: 'status', direction: '1' }] }
    ]
  },
  {
    collection: 'deskmate_likes',
    indexes: [
      { name: 'idx_openid', keys: [{ name: '_openid', direction: '1' }] }
    ]
  },
  {
    collection: 'circles',
    indexes: [
      { name: 'idx_openid_left_at', keys: [{ name: '_openid', direction: '1' }, { name: 'left_at', direction: '1' }] },
      { name: 'idx_name', keys: [{ name: 'name', direction: '1' }] }
    ]
  },
  {
    collection: 'circle_members',
    indexes: [
      { name: 'idx_circle_left', keys: [{ name: 'circle_id', direction: '1' }, { name: 'left_at', direction: '1' }] },
      { name: 'idx_circle_openid_left', keys: [{ name: 'circle_id', direction: '1' }, { name: '_openid', direction: '1' }, { name: 'left_at', direction: '1' }] }
    ]
  },
  {
    collection: 'circle_messages',
    indexes: [
      { name: 'idx_circle_created', keys: [{ name: 'circle_id', direction: '1' }, { name: 'created_at', direction: '-1' }] }
    ]
  },
  {
    collection: 'reports',
    indexes: [
      { name: 'idx_reported_status', keys: [{ name: 'reported_openid', direction: '1' }, { name: 'status', direction: '1' }] },
      { name: 'idx_message_reporter', keys: [{ name: 'message_id', direction: '1' }, { name: '_openid', direction: '1' }] }
    ]
  },
  {
    collection: 'rewards',
    indexes: [
      { name: 'idx_openid', keys: [{ name: '_openid', direction: '1' }] }
    ]
  },
  {
    collection: 'reward_grants',
    indexes: [
      { name: 'idx_openid', keys: [{ name: '_openid', direction: '1' }] }
    ]
  },
  {
    collection: 'user_profiles',
    indexes: [
      { name: 'idx_openid', keys: [{ name: '_openid', direction: '1' }] }
    ]
  },
  {
    collection: 'user_settings',
    indexes: [
      { name: 'idx_openid', keys: [{ name: '_openid', direction: '1' }] }
    ]
  },
  {
    collection: 'pomodoros',
    indexes: [
      { name: 'idx_openid_created', keys: [{ name: '_openid', direction: '1' }, { name: 'created_at', direction: '-1' }] },
      { name: 'idx_openid_date', keys: [{ name: '_openid', direction: '1' }, { name: 'date', direction: '1' }] }
    ]
  }
]

// 判断是否"已存在"类错误（创建集合/索引时集合已存在会被跳过）
function isExistsError(e) {
  if (!e) return false
  const msg = e.message || e.errMsg || String(e)
  return /already|exist|已存在/i.test(msg)
}

function errMsg(e) {
  if (!e) return 'unknown'
  return e.message || e.errMsg || String(e)
}

exports.main = async () => {
  const results = []

  // 第一步：创建集合（已存在会报错,跳过）
  if (typeof db.createCollection !== 'function') {
    results.push('⚠️ 当前 wx-server-sdk 不支持 createCollection,请在控制台手动创建集合')
  } else {
    for (const name of collections) {
      try {
        await db.createCollection(name)
        results.push(`✅ 集合 ${name} 创建成功`)
      } catch (e) {
        if (isExistsError(e)) {
          results.push(`⏭️ 集合 ${name} (已存在)`)
        } else {
          results.push(`❌ 集合 ${name}: ${errMsg(e)}`)
        }
      }
    }
  }

  // 第二步：创建索引
  for (const config of indexConfigs) {
    for (const idx of config.indexes) {
      try {
        await db.collection(config.collection).createIndex(idx.name, idx.keys)
        results.push(`✅ ${config.collection}.${idx.name}`)
      } catch (e) {
        if (isExistsError(e)) {
          results.push(`⏭️ ${config.collection}.${idx.name} (已存在)`)
        } else {
          results.push(`❌ ${config.collection}.${idx.name}: ${errMsg(e)}`)
        }
      }
    }
  }

  return {
    success: true,
    total: results.length,
    results
  }
}
