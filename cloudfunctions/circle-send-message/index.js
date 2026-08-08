// 云函数入口文件 - 发送圈子消息
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command

/**
 * 发送圈子消息云函数
 * 功能：检查圈子状态、内容安全检测、写入消息
 *
 * 参数：
 * - circle_id: 圈子ID
 * - type: 消息类型（text/checkin）
 * - content: 消息内容
 *
 * 合规：文本消息写入前调用微信内容安全接口（security.msgSecCheck）拦截违规内容。
 * 需要在 config.json 的 permissions.openapi 中声明 security.msgSecCheck。
 */
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  const { circle_id, type, content } = event

  // 参数校验
  if (!circle_id) {
    return {
      success: false,
      errMsg: '缺少圈子ID'
    }
  }

  if (!type || !['text', 'checkin'].includes(type)) {
    return {
      success: false,
      errMsg: '消息类型无效'
    }
  }

  if (!content || content.trim().length === 0) {
    return {
      success: false,
      errMsg: '消息内容不能为空'
    }
  }

  try {
    // 0. 封禁检查：被多次举报的用户临时禁言，禁止发消息
    const bannedCheck = await checkBanned(openid)
    if (bannedCheck.banned) {
      return {
        success: false,
        errMsg: bannedCheck.errMsg
      }
    }

    // 1. 查询圈子状态
    const circleRes = await db.collection('circles').doc(circle_id).get()
    const circle = circleRes.data

    if (!circle) {
      return {
        success: false,
        errMsg: '圈子不存在'
      }
    }

    // 2. 检查状态（只有进行中才能发消息）
    if (circle.status !== 'ongoing') {
      return {
        success: false,
        errMsg: '圈子已结束，无法发送消息'
      }
    }

    // 3. 检查是否是成员
    const memberRes = await db.collection('circle_members')
      .where({
        circle_id,
        _openid: openid,
        left_at: _.eq(null)
      })
      .get()

    if (memberRes.data.length === 0) {
      return {
        success: false,
        errMsg: '未加入此圈子'
      }
    }

    // 4. 内容安全检测（合规要求，text 消息必须过审）
    if (type === 'text') {
      const secCheck = await checkTextSecurity(content, openid)
      if (!secCheck.pass) {
        return {
          success: false,
          errMsg: secCheck.errMsg || '消息包含违规内容，无法发送'
        }
      }
    }

    // 5. 写入消息
    const messageData = {
      circle_id,
      _openid: openid,
      type,
      content: content.trim(),
      created_at: db.serverDate()
    }

    const result = await db.collection('circle_messages').add({
      data: messageData
    })

    return {
      success: true,
      message: '消息发送成功',
      data: {
        _id: result._id
      }
    }
  } catch (err) {
    console.error('[circle-send-message] error:', err)
    return {
      success: false,
      errMsg: err.message || '发送失败',
      error: err
    }
  }
}

/**
 * 文本内容安全检测（微信 security.msgSecCheck，v2）
 * 拦截违规 / 含敏感信息的消息。检测失败时按"放行但记日志"处理（避免正常消息被误伤），
 * 明确命中违规（87014）才拦截。
 *
 * @param {string} content 原始消息内容
 * @param {string} openid  发送者 openid（v2 接口必传）
 * @returns {Promise<{pass: boolean, errMsg?: string}>}
 */
async function checkTextSecurity(content, openid) {
  // msgSecCheck 限制：content 经 utf8 编码后不超过 2500 字节。超长则截断到安全长度。
  const MAX_BYTES = 2000
  let safeContent = content
  const bytes = Buffer.byteLength(content, 'utf8')
  if (bytes > MAX_BYTES) {
    safeContent = content.slice(0, Math.floor(MAX_BYTES / 3))
    // 再按字节精确截断一次，防止截到半个汉字
    while (Buffer.byteLength(safeContent, 'utf8') > MAX_BYTES) {
      safeContent = safeContent.slice(0, -1)
    }
  }

  try {
    const result = await cloud.openapi.security.msgSecCheck({
      content: safeContent,
      version: 2,
      scene: 2, // 2 = 评论场景（圈子聊天）
      openid
    })

    // errCode 87014 = 命中违规。v2 返回 result.suggest（pass / review / risky）。
    if (result.errCode === 87014) {
      return { pass: false, errMsg: '消息包含违规内容，无法发送' }
    }
    const suggest = result.result && result.result.suggest
    if (suggest === 'risky') {
      return { pass: false, errMsg: '消息包含敏感内容，无法发送' }
    }
    return { pass: true }
  } catch (err) {
    // 接口异常（频率限制 / 网络等）时放行，但要记日志便于追踪
    console.error('[circle-send-message] msgSecCheck error:', err)
    return { pass: true }
  }
}

/**
 * 封禁检查
 * 用户被举报达阈值后 user_profiles.banned 会写入 banned_at（封禁到期时间）。
 * 到期时间未过则拒绝发言；已过期则视为解封。
 *
 * @param {string} openid 用户 openid
 * @returns {Promise<{banned: boolean, errMsg?: string}>}
 */
async function checkBanned(openid) {
  try {
    const profileRes = await db.collection('user_profiles')
      .where({ _openid: openid })
      .get()

    const profile = profileRes.data[0]
    if (!profile || !profile.banned || !profile.banned.banned_at) {
      return { banned: false }
    }

    const banUntil = new Date(profile.banned.banned_at).getTime()
    if (Date.now() < banUntil) {
      const remainHours = Math.ceil((banUntil - Date.now()) / (60 * 60 * 1000))
      return {
        banned: true,
        errMsg: `你因多次违规已被禁言，约 ${remainHours} 小时后解除`
      }
    }
    return { banned: false }
  } catch (err) {
    // 查询失败时放行（不阻塞正常发言），记日志便于排查
    console.error('[circle-send-message] checkBanned error:', err)
    return { banned: false }
  }
}