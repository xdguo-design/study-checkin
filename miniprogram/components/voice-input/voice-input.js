// components/voice-input/voice-input.js
const recorderManager = wx.getRecorderManager()

Component({
  properties: {
    // 输入框的最大长度
    maxLength: {
      type: Number,
      value: 100
    }
  },

  data: {
    recording: false,
    processing: false,
    duration: 0
  },

  lifetimes: {
    detached() {
      this.stopRecord()
    }
  },

  methods: {
    /**
     * 开始录音（长按触发）
     */
    onTouchStart() {
      if (this.data.processing) return
      this.startRecord()
    },

    /**
     * 结束录音
     */
    onTouchEnd() {
      if (this.data.recording) {
        this.stopRecord()
      }
    },

    /**
     * 启动录音
     */
    startRecord() {
      const that = this
      that.setData({ recording: true, duration: 0 })

      // 启动计时器
      that._durationTimer = setInterval(() => {
        that.setData({ duration: that.data.duration + 1 })
      }, 1000)

      recorderManager.start({
        format: 'mp3',
        duration: 60000,  // 最长 60 秒
        sampleRate: 16000,
        numberOfChannels: 1,
        encodeBitRate: 48000,
      })
    },

    /**
     * 停止录音
     */
    stopRecord() {
      clearInterval(this._durationTimer)
      this._durationTimer = null
      recorderManager.stop()
    },

    /**
     * 处理录音结果
     */
    onRecordStop() {
      const that = this
      recorderManager.onStop((res) => {
        const { tempFilePath, duration } = res
        // 录音太短（< 600ms）可能没录到，丢弃
        if (duration < 600) {
          that.setData({ recording: false })
          wx.showToast({ title: '录音太短', icon: 'none' })
          return
        }

        that.setData({ recording: false, processing: true })
        that.uploadAndRecognize(tempFilePath)
      })
    },

    /**
     * 上传到云存储并调用语音识别
     */
    async uploadAndRecognize(tempFilePath) {
      const that = this
      try {
        // 上传到云存储
        const timestamp = Date.now()
        const cloudPath = `voice/${timestamp}.mp3`

        const uploadRes = await wx.cloud.uploadFile({
          cloudPath,
          filePath: tempFilePath,
        })

        if (!uploadRes.fileID) {
          throw new Error('上传失败')
        }

        // 调用云函数识别
        const funcRes = await wx.cloud.callFunction({
          name: 'speech-to-text',
          data: {
            fileID: uploadRes.fileID,
            format: 'mp3'
          }
        })

        if (funcRes.result && funcRes.result.success) {
          const text = (funcRes.result.text || '').trim()
          if (text) {
            that.triggerEvent('result', { text, duration: that.data.duration })
          } else {
            wx.showToast({ title: '未识别到文字', icon: 'none' })
          }
        } else {
          wx.showToast({
            title: funcRes.result?.error || '识别失败',
            icon: 'none',
            duration: 3000
          })
        }
      } catch (err) {
        console.error('[voice-input] error:', err)
        wx.showToast({
          title: err.errMsg || err.message || '识别失败',
          icon: 'none',
          duration: 3000
        })
      } finally {
        that.setData({ processing: false, duration: 0 })
      }
    },

    /**
     * 取消录音（触摸移出区域时调用）
     */
    onTouchCancel() {
      if (this.data.recording) {
        this.setData({ recording: false })
        clearInterval(this._durationTimer)
        this._durationTimer = null
        recorderManager.stop()
        wx.showToast({ title: '已取消', icon: 'none' })
      }
    }
  }
})
