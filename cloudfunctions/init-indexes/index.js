// 云函数：批量创建数据库索引
// 部署后,在云开发控制台调用一次即可完成所有索引创建
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const db = cloud.database()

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
    collection: 'checkins',
    indexes: [
      { name: 'idx_openid_date', keys: [{ name: '_openid', direction: '1' }, { name: 'date', direction: '1' }] },
      { name: 'idx_plan_id', keys: [{ name: 'plan_id', direction: '1' }] },
      { name: 'idx_plan_id_date', keys: [{ name: 'plan_id', direction: '1' }, { name: 'date', direction: '-1' }] }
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
    collection: 'pomodoros',
    indexes: [
      { name: 'idx_openid_created', keys: [{ name: '_openid', direction: '1' }, { name: 'created_at', direction: '-1' }] },
      { name: 'idx_openid_date', keys: [{ name: '_openid', direction: '1' }, { name: 'date', direction: '1' }] }
    ]
  },
  {
    collection: 'user_profiles',
    indexes: [
      { name: 'idx_openid', keys: [{ name: '_openid', direction: '1' }] }
    ]
  }
]

exports.main = async () => {
  const results = []
  for (const config of indexConfigs) {
    for (const idx of config.indexes) {
      try {
        await db.collection(config.collection).createIndex(idx.name, idx.keys)
        results.push(`✅ ${config.collection}.${idx.name}`)
      } catch (e) {
        // 已存在会报错,跳过
        const msg = e && e.message ? e.message : String(e)
        if (msg.includes('already') || msg.includes('已存在')) {
          results.push(`⏭️ ${config.collection}.${idx.name} (已存在)`)
        } else {
          results.push(`❌ ${config.collection}.${idx.name}: ${msg}`)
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