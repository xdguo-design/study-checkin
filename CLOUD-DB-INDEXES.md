# 云数据库索引配置指南

> 用于消除 "数据库查询缺乏高效的索引支持" 警告

## 📋 需要创建的索引清单

### 集合: `plans`（计划表）
| 索引字段 | 方向 | 用途 |
|----------|------|------|
| `_openid` | asc | 我的计划查询 |
| `_openid` + `status` | asc + asc | 首页查询用户活跃计划 |
| `status` | asc | 计划列表按状态筛选 |
| `created_at` | desc | 列表按时间排序 |

### 集合: `checkins`（打卡记录表）
| 索引字段 | 方向 | 用途 |
|----------|------|------|
| `_openid` + `date` | asc + asc | 首页/同桌查询今日打卡 |
| `plan_id` | asc | 计划详情查询打卡 |
| `plan_id` + `date` | asc + desc | 计划详情时间倒序 |
| `_openid` + `date` (in) | asc + asc | 同桌近期打卡统计 |

### 集合: `deskmates`（同桌关系表）
| 索引字段 | 方向 | 用途 |
|----------|------|------|
| `openids` | asc | 查询当前用户的同桌关系 |
| `openids` + `status` | asc + asc | 同桌列表 |
| `inviter` + `status` | asc + asc | 收到的邀请 |
| `_openid` + `date` | asc + asc | 同桌今日打卡 |

### 集合: `circles`（圈子表）
| 索引字段 | 方向 | 用途 |
|----------|------|------|
| `_openid` + `left_at` | asc + asc | 我加入的圈子 |
| `name` | asc | 圈子搜索 |

### 集合: `circle_members`（圈成员表）
| 索引字段 | 方向 | 用途 |
|----------|------|------|
| `circle_id` + `left_at` | asc + asc | 圈子成员列表 |
| `circle_id` + `_openid` + `left_at` | asc + asc + asc | 判断用户是否在圈子中 |

### 集合: `circle_messages`（圈子消息表）
| 索引字段 | 方向 | 用途 |
|----------|------|------|
| `circle_id` + `created_at` | asc + desc | 圈子聊天消息列表 |

### 集合: `pomodoros`（番茄钟记录表）
| 索引字段 | 方向 | 用途 |
|----------|------|------|
| `_openid` + `created_at` | asc + desc | 番茄钟统计 |
| `_openid` + `date` | asc + asc | 今日番茄钟数 |

### 集合: `likes` / `reminders`（点赞/提醒表）
| 索引字段 | 方向 | 用途 |
|----------|------|------|
| `from_openid` + `to_openid` + `date` | asc + asc + asc | 今日是否点赞/提醒 |

---

## 🚀 在云开发控制台创建索引

### 方法一：手动创建
1. 打开微信开发者工具
2. 点击顶部 **「云开发」** 按钮
3. 进入 **「数据库」** 标签
4. 选择目标集合 → **「索引管理」** → **「添加索引」**
5. 按上表填入字段名和排序方向

### 方法二：使用云函数批量创建
在 `cloudfunctions` 中创建 `init-indexes` 云函数：

```javascript
// cloudfunctions/init-indexes/index.js
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const db = cloud.database()

const indexConfigs = [
  // plans 集合
  { collection: 'plans', indexes: [
    { name: 'idx_openid', keys: [{ name: '_openid', direction: '1' }] },
    { name: 'idx_openid_status', keys: [{ name: '_openid', direction: '1' }, { name: 'status', direction: '1' }] },
    { name: 'idx_status', keys: [{ name: 'status', direction: '1' }] },
    { name: 'idx_created_at', keys: [{ name: 'created_at', direction: '-1' }] }
  ]},
  // checkins 集合
  { collection: 'checkins', indexes: [
    { name: 'idx_openid_date', keys: [{ name: '_openid', direction: '1' }, { name: 'date', direction: '1' }] },
    { name: 'idx_plan_id', keys: [{ name: 'plan_id', direction: '1' }] },
    { name: 'idx_plan_id_date', keys: [{ name: 'plan_id', direction: '1' }, { name: 'date', direction: '-1' }] }
  ]},
  // deskmates 集合
  { collection: 'deskmates', indexes: [
    { name: 'idx_openids', keys: [{ name: 'openids', direction: '1' }] },
    { name: 'idx_openids_status', keys: [{ name: 'openids', direction: '1' }, { name: 'status', direction: '1' }] },
    { name: 'idx_inviter_status', keys: [{ name: 'inviter', direction: '1' }, { name: 'status', direction: '1' }] }
  ]},
  // circles 集合
  { collection: 'circles', indexes: [
    { name: 'idx_openid_left_at', keys: [{ name: '_openid', direction: '1' }, { name: 'left_at', direction: '1' }] },
    { name: 'idx_name', keys: [{ name: 'name', direction: '1' }] }
  ]},
  // circle_members 集合
  { collection: 'circle_members', indexes: [
    { name: 'idx_circle_left', keys: [{ name: 'circle_id', direction: '1' }, { name: 'left_at', direction: '1' }] },
    { name: 'idx_circle_openid_left', keys: [{ name: 'circle_id', direction: '1' }, { name: '_openid', direction: '1' }, { name: 'left_at', direction: '1' }] }
  ]},
  // circle_messages 集合
  { collection: 'circle_messages', indexes: [
    { name: 'idx_circle_created', keys: [{ name: 'circle_id', direction: '1' }, { name: 'created_at', direction: '-1' }] }
  ]},
  // pomodoros 集合
  { collection: 'pomodoros', indexes: [
    { name: 'idx_openid_created', keys: [{ name: '_openid', direction: '1' }, { name: 'created_at', direction: '-1' }] },
    { name: 'idx_openid_date', keys: [{ name: '_openid', direction: '1' }, { name: 'date', direction: '1' }] }
  ]}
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
        results.push(`⚠️ ${config.collection}.${idx.name}: ${e.message}`)
      }
    }
  }
  return results
}
```

### 方法三：在开发者工具中一键创建
1. 打开 **「云开发控制台」**
2. 进入 **「数据库」** → **「高级」** 
3. 执行索引批量创建（参考官方文档）

---

## ⚠️ 关于警告

- **不影响功能**：这个警告只影响性能，不影响功能运行
- **生产环境必须**：上线前必须创建，否则数据量大时查询会变慢
- **开发阶段**：可暂时忽略，等数据量增大再创建

---

## 📝 当前项目查询模式分析

主要查询模式（按使用频率排序）：

| 频率 | 查询模式 | 集合 |
|------|----------|------|
| 🔴 高 | `_openid` + `status: 'active'` | plans |
| 🔴 高 | `_openid` + `date: today` | checkins |
| 🔴 高 | `circle_id` + `left_at: null` | circle_members |
| 🟡 中 | `plan_id` | checkins |
| 🟡 中 | `status` (in) | plans |
| 🟢 低 | `inviter` + `status` | deskmates |

> 💡 **建议**:先为高频率查询创建复合索引,再根据需要添加其他索引。