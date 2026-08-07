// 云函数：语音转文字
// 调用微信云开发 AI 能力（speechToText）
const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

/**
 * 主入口
 * @param {object} event
 * @param {string} event.fileID - 云存储中的音频文件 ID
 * @param {string} [event.format='mp3'] - 音频格式 mp3/wav/aac
 */
exports.main = async (event, context) => {
  const { fileID, format = 'mp3' } = event

  if (!fileID) {
    return { success: false, error: '缺少 fileID 参数' }
  }

  try {
    // 方式 1：通过云开发 AI 能力（需要在云开发控制台开通「一句话语音识别」）
    // 注意：不同微信云开发版本 API 路径可能不同，下方代码按当前主流写法
    const result = await cloud.openapi.service.speech.recognize({
      fileID,
      format,
      // 一些云开发版本需要的额外参数
      // engine_type: '16k_zh',
      // voice_id: 'default',
    })

    return {
      success: true,
      text: result.text || result.data?.text || '',
    }
  } catch (err) {
    // 如果 AI 能力未开通或调用失败，返回友好错误
    console.error('[speech-to-text] error:', err)
    return {
      success: false,
      error: err.errMsg || err.message || '语音识别失败',
      hint: '请确认云开发控制台已开通「一句话语音识别」能力',
    }
  }
}
