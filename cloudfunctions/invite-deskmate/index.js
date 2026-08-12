// 云函数入口文件 - 同桌邀请功能
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command

/**
 * 同桌邀请云函数
 * 支持的操作：
 * - create: 创建邀请
 * - accept: 接受邀请
 * - break: 解除同桌关系
 */
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  const { action, inviteId, relationId } = event

  switch (action) {
    case 'create':
      return await createInvite(openid)
    case 'accept':
      return await acceptInvite(openid, inviteId)
    case 'break':
      return await breakRelation(openid, relationId)
    default:
      return {
        success: false,
        errMsg: '未知操作'
      }
  }
}

/**
 * 创建邀请
 */
async function createInvite(openid) {
  try {
    // 1. 检查是否已有同桌
    const existingRes = await db.collection('deskmates')
      .where({
        openids: _.all([openid]),
        status: _.in(['pending', 'active'])
      })
      .get()

    if (existingRes.data.length > 0) {
      return {
        success: false,
        errMsg: '你已经有同桌了'
      }
    }

    // 2. 清理旧的pending邀请
    const oldInvitesRes = await db.collection('deskmates')
      .where({
        inviter: openid,
        status: 'pending'
      })
      .get()

    // 删除旧邀请
    for (const invite of oldInvitesRes.data) {
      await db.collection('deskmates').doc(invite._id).remove()
    }

    // 3. 创建新邀请
    const result = await db.collection('deskmates').add({
      data: {
        openids: [openid],
        inviter: openid,
        status: 'pending',
        created_at: db.serverDate(),
        updated_at: db.serverDate()
      }
    })

    return {
      success: true,
      inviteCode: result._id,
      message: '邀请已创建'
    }
  } catch (err) {
    console.error('[createInvite] error:', err)
    return {
      success: false,
      errMsg: err.message || '创建邀请失败'
    }
  }
}

/**
 * 接受邀请
 */
async function acceptInvite(openid, inviteId) {
  try {
    if (!inviteId) {
      return {
        success: false,
        errMsg: '缺少邀请ID'
      }
    }

    // 1. 检查自己是否已有同桌
    const myExistingRes = await db.collection('deskmates')
      .where({
        openids: _.all([openid]),
        status: _.in(['pending', 'active'])
      })
      .get()

    if (myExistingRes.data.length > 0) {
      return {
        success: false,
        errMsg: '你已经有同桌了'
      }
    }

    // 2. 获取邀请记录
    const inviteRes = await db.collection('deskmates').doc(inviteId).get()

    if (!inviteRes.data) {
      return {
        success: false,
        errMsg: '邀请不存在'
      }
    }

    const invite = inviteRes.data

    // 3. 检查邀请状态
    if (invite.status !== 'pending') {
      return {
        success: false,
        errMsg: '邀请已失效'
      }
    }

    // 4. 检查是否邀请自己
    if (invite.inviter === openid) {
      return {
        success: false,
        errMsg: '不能接受自己的邀请'
      }
    }

    // 5. 检查邀请者是否仍有同桌
    const inviterExistingRes = await db.collection('deskmates')
      .where({
        openids: _.all([invite.inviter]),
        status: 'active'
      })
      .get()

    if (inviterExistingRes.data.length > 0) {
      return {
        success: false,
        errMsg: '邀请者已有同桌'
      }
    }

    // 6. 原子化建立同桌关系：只有 status 仍为 pending 时才能转 active
    // 避免并发竞态（A、B 同时通过前面检查 → 双 accept → 后到的 update 覆盖 openids，先到者被踢出）
    const updateRes = await db.collection('deskmates')
      .where({ _id: inviteId, _openid: invite.inviter, status: 'pending' })
      .update({
        data: {
          openids: [invite.inviter, openid],
          status: 'active',
          updated_at: db.serverDate()
        }
      })

    // 没有命中（stats 0），说明该邀请已被并发接受或状态变更
    if (!updateRes.stats || updateRes.stats.updated === 0) {
      return {
        success: false,
        errMsg: '邀请已被他人接受或已失效'
      }
    }

    return {
      success: true,
      message: '已成为同桌'
    }
  } catch (err) {
    console.error('[acceptInvite] error:', err)
    return {
      success: false,
      errMsg: err.message || '接受邀请失败'
    }
  }
}

/**
 * 解除同桌关系
 */
async function breakRelation(openid, relationId) {
  try {
    if (!relationId) {
      return {
        success: false,
        errMsg: '缺少关系ID'
      }
    }

    // 1. 获取关系记录
    const relationRes = await db.collection('deskmates').doc(relationId).get()

    if (!relationRes.data) {
      return {
        success: false,
        errMsg: '关系不存在'
      }
    }

    const relation = relationRes.data

    // 2. 验证用户是关系中的一方
    if (!relation.openids.includes(openid)) {
      return {
        success: false,
        errMsg: '无权操作'
      }
    }

    // 3. 更新状态为 broken
    await db.collection('deskmates').doc(relationId).update({
      data: {
        status: 'broken',
        updated_at: db.serverDate()
      }
    })

    return {
      success: true,
      message: '已解除同桌关系'
    }
  } catch (err) {
    console.error('[breakRelation] error:', err)
    return {
      success: false,
      errMsg: err.message || '解除关系失败'
    }
  }
}