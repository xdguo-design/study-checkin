// utils/db.js - 云数据库封装
// ⚠️ 注意：不能直接在模块顶层调用 wx.cloud.database()，因为 app.js
// 在 onLaunch 里才异步执行 wx.cloud.init()，这里 lazy 化。
let _db = null
function getDB() {
  if (!_db) _db = wx.cloud.database()
  return _db
}

// openid 内存缓存（避免每次都打云函数）
let _openidCache = null
let _openidPending = null

// app.js 异步初始化完成的 Promise（外部可 await）
let _initPromise = null

// 判定"集合不存在"类错误（-502005 / DATABASE_COLLECTION_NOT_EXIST）
function isCollectionNotExist(e) {
  if (!e) return false
  const code = String(e.errCode || e.code || '')
  const msg = (e.errMsg || e.message || String(e)).toLowerCase()
  return (
    code === '-502005' ||
    msg.includes('collection not exists') ||
    msg.includes('db or table not exist') ||
    msg.includes('database_collection_not_exist')
  )
}

/**
 * 数据库工具类
 */
class DB {
  constructor() {
    // 不在构造时实例化 wx.cloud.database()，延迟到首次调用
    // 已尝试创建过的集合（内存缓存，避免重复 createCollection）
    this._createdCols = {}
  }

  get db() {
    return getDB()
  }

  /**
   * 等待云开发初始化完成（app.js 异步 init 的兜底）
   * 调用任何数据库方法前都应该 await 此方法
   */
  async _ensureInit() {
    if (!_initPromise) {
      _initPromise = new Promise((resolve, reject) => {
        // 如果 app 已注入初始化 promise，复用它
        const app = getApp && getApp()
        if (app && app.globalData && app.globalData.cloudReady) {
          return resolve()
        }
        // 否则降级为：只要 getOpenid 成功即视为就绪
        this.getOpenid().then(resolve).catch(err => {
          // 失败后重置 _initPromise，下次调用可重试
          _initPromise = null
          reject(err)
        })
      })
    }
    return _initPromise
  }

  /**
   * 获取当前用户的 openid
   * 带内存缓存：同一进程内只调用一次云函数
   */
  getOpenid() {
    if (_openidCache) return Promise.resolve(_openidCache)
    if (_openidPending) return _openidPending

    _openidPending = new Promise((resolve, reject) => {
      wx.cloud.callFunction({
        name: 'getOpenid',
        success: res => {
          if (res && res.result && res.result.openid) {
            _openidCache = res.result.openid
            resolve(_openidCache)
          } else {
            _openidPending = null
            reject(new Error('getOpenid 返回为空'))
          }
        },
        fail: err => {
          _openidPending = null
          reject(err)
        }
      })
    })
    return _openidPending
  }

  /**
   * 集合不存在时自动补建并重试一次（自愈，避免 DATABASE_COLLECTION_NOT_EXIST）
   * @param {string} collection 集合名称
   * @param {string} actionName 操作名（用于日志）
   * @param {Function} fn 实际操作
   */
  async _runWithSelfHeal(collection, actionName, fn) {
    await this._ensureInit()
    try {
      return await fn()
    } catch (err) {
      if (isCollectionNotExist(err)) {
        await this._createCollection(collection)
        // 集合刚建好，重试一次（若仍失败则抛给调用方）
        try {
          return await fn()
        } catch (e2) {
          console.error(`[DB] ${actionName} error:`, e2)
          throw e2
        }
      }
      console.error(`[DB] ${actionName} error:`, err)
      throw err
    }
  }

  // 前端 SDK 直接建集合（基础库 >= 2.10.0 支持）；已存在/无权限时忽略
  async _createCollection(name) {
    if (this._createdCols[name]) return
    const db = getDB()
    if (typeof db.createCollection !== 'function') return
    try {
      await db.createCollection(name)
      console.log('[DB] 集合自愈创建: ' + name)
    } catch (e) {
      // 已存在或当前环境不支持：忽略
    }
    this._createdCols[name] = true
  }

  /**
   * 查询数据
   * @param {string} collection 集合名称
   * @param {object} options 查询条件
   */
  async query(collection, options = {}) {
    return this._runWithSelfHeal(collection, 'query', async () => {
      const { where = {}, limit = 20, skip = 0, orderBy = {} } = options
      let query = this.db.collection(collection)

      if (Object.keys(where).length > 0) {
        query = query.where(where)
      }

      if (Object.keys(orderBy).length > 0) {
        for (const field in orderBy) {
          query = query.orderBy(field, orderBy[field])
        }
      }

      const res = await query.skip(skip).limit(limit).get()
      return res.data
    })
  }

  /**
   * 添加数据
   * @param {string} collection 集合名称
   * @param {object} data 数据
   */
  async add(collection, data) {
    return this._runWithSelfHeal(collection, 'add', async () => {
      const res = await this.db.collection(collection).add({ data })
      return res._id
    })
  }

  /**
   * 更新数据
   * @param {string} collection 集合名称
   * @param {string} id 文档 ID
   * @param {object} data 更新数据
   */
  async update(collection, id, data) {
    return this._runWithSelfHeal(collection, 'update', async () => {
      await this.db.collection(collection).doc(id).update({ data })
      return true
    })
  }

  /**
   * 删除数据
   * @param {string} collection 集合名称
   * @param {string} id 文档 ID
   */
  async remove(collection, id) {
    return this._runWithSelfHeal(collection, 'remove', async () => {
      await this.db.collection(collection).doc(id).remove()
      return true
    })
  }

  /**
   * 获取单个文档
   * @param {string} collection 集合名称
   * @param {string} id 文档 ID
   */
  async get(collection, id) {
    return this._runWithSelfHeal(collection, 'get', async () => {
      const res = await this.db.collection(collection).doc(id).get()
      return res.data
    })
  }

  /**
   * 统计数量
   * @param {string} collection 集合名称
   * @param {object} where 查询条件
   */
  async count(collection, where = {}) {
    return this._runWithSelfHeal(collection, 'count', async () => {
      let query = this.db.collection(collection)
      if (Object.keys(where).length > 0) {
        query = query.where(where)
      }
      const res = await query.count()
      return res.total
    })
  }

  /**
   * 获取服务器时间
   */
  serverDate() {
    return getDB().serverDate()
  }
}

const dbInstance = new DB()

// 导出 isCollectionNotExist，供页面判断"集合缺失"错误并降级
dbInstance.isCollectionNotExist = isCollectionNotExist

// 导出 db.command 以便在查询中使用（同样 lazy）
Object.defineProperty(dbInstance, 'command', {
  get() { return getDB().command }
})

module.exports = dbInstance
