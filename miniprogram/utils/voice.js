// utils/voice.js - 统一的语音输入降级处理
// 提供 Behavior 供页面/组件复用：按住说话 -> 转文字 -> 填入指定字段
// 依赖云函数 speech-to-text；若录音不可用则静默降级，不影响主流程。

let recorderManager = null
try { recorderManager = wx.getRecorderManager() } catch (e) {}

/**
 * 把麦克风录音转成文字，返回 Promise<string>（识别失败/太短返回 ''）
 */
function voiceToText(tempFilePath) {
  return new Promise((resolve) => {
    if (!tempFilePath) { resolve(''); return }
    wx.cloud.uploadFile({
      cloudPath: `voice/${Date.now()}.mp3`,
      filePath: tempFilePath,
      success: (uploadRes) => {
        if (!uploadRes.fileID) { resolve(''); return }
        wx.cloud.callFunction({
          name: 'speech-to-text',
          data: { fileID: uploadRes.fileID, format: 'mp3' },
          success: (funcRes) => {
            const text = (funcRes.result && funcRes.result.success) ? ((funcRes.result.text || '').trim()) : ''
            resolve(text)
          },
          fail: () => resolve('')
        })
      },
      fail: () => resolve('')
    })
  })
}

/**
 * Behavior：在页面/组件里引入即可获得 onVoiceStart/onVoiceEnd/onVoiceCancel 方法。
 * 调用方需在 data 里声明 voiceRecording / voiceProcessing，并在 WXML 用 data-field 指定目标字段名。
 * 录音结束会把识别文本通过 this.fillVoiceText(field, text) 写回，默认实现用 setData 覆盖该字段；
 * 若目标字段是 textarea/累计式，可重写 fillVoiceText 做追加逻辑。
 */
const voiceBehavior = Behavior({
  data: {
    voiceRecording: false,
    voiceProcessing: false
  },
  methods: {
    _ensureRecorder() {
      if (this._voiceRecorderBound || !recorderManager) return
      this._voiceRecorderBound = true
      const self = this
      recorderManager.onStop((res) => {
        const { tempFilePath, duration } = res
        if (duration < 600) {
          wx.showToast({ title: '录音太短', icon: 'none' })
          return
        }
        self._doVoiceToText(tempFilePath)
      })
    },

    onVoiceStart(e) {
      this._ensureRecorder()
      if (this.data.voiceProcessing || !recorderManager) return
      this._voiceField = (e && e.currentTarget && e.currentTarget.dataset) ? e.currentTarget.dataset.field : ''
      this.setData({ voiceRecording: true })
      recorderManager.start({
        format: 'mp3', duration: 60000, sampleRate: 16000,
        numberOfChannels: 1, encodeBitRate: 48000
      })
    },

    onVoiceEnd() {
      if (!this.data.voiceRecording) return
      this.setData({ voiceRecording: false })
      recorderManager.stop()
    },

    onVoiceCancel() {
      if (this.data.voiceRecording) {
        this.setData({ voiceRecording: false })
        recorderManager.stop()
      }
    },

    async _doVoiceToText(tempFilePath) {
      this.setData({ voiceProcessing: true })
      try {
        const text = await voiceToText(tempFilePath)
        if (!text) {
          wx.showToast({ title: '未识别到文字', icon: 'none' })
        } else {
          this.fillVoiceText(this._voiceField || '', text)
          wx.showToast({ title: '已填入', icon: 'success' })
        }
      } catch (err) {
        wx.showToast({ title: '识别失败', icon: 'none' })
      } finally {
        this.setData({ voiceProcessing: false })
      }
    },

    // 默认覆盖式写入；页面可重写为追加逻辑
    fillVoiceText(field, text) {
      if (!field) return
      this.setData({ [field]: text })
    }
  }
})

module.exports = {
  voiceToText,
  voiceBehavior,
  isVoiceAvailable: () => !!recorderManager
}
