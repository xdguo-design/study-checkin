let recorderManager = null
try { recorderManager = wx.getRecorderManager() } catch (e) {}

Component({
  properties: {
    show: { type: Boolean, value: false },
    planName: { type: String, value: '' },
    planId: { type: String, value: '' },
    tasks: { type: Array, value: [] },
    submitting: { type: Boolean, value: false }
  },

  data: {
    selectedMood: '',
    moodOptions: [
      { key: '😊', label: '开心', color: '#FF9800', bg: '#FFF3E0' },
      { key: '😌', label: '平静', color: '#4CAF50', bg: '#E8F5E9' },
      { key: '😐', label: '一般', color: '#9E9E9E', bg: '#F0F0F0' },
      { key: '😫', label: '疲惫', color: '#FF4081', bg: '#FCE4EC' },
      { key: '😢', label: '低落', color: '#6C63FF', bg: '#EFEDFF' }
    ],
    noteText: '',
    localTasks: [],
    voiceRecording: false,
    voiceProcessing: false
  },

  lifetimes: {
    attached() {
      this.updateLocalTasks()
      this.initVoice()
    }
  },

  observers: {
    'tasks': function(tasks) {
      this.updateLocalTasks()
    }
  },

  methods: {
    updateLocalTasks() {
      const tasks = this.properties.tasks || []
      this.setData({ localTasks: JSON.parse(JSON.stringify(tasks)) })
    },

    onClose() { this.triggerEvent('close') },
    stopPropagation() {},

    onTaskChange(e) {
      const taskId = e.currentTarget.dataset.taskId
      const checked = e.detail.value.length > 0
      const tasks = this.data.localTasks
      const task = tasks.find(t => t.id === taskId)
      if (task) {
        task.completed = checked
        this.setData({ localTasks: tasks })
      }
    },

    onNumberInput(e) {
      const taskId = e.currentTarget.dataset.taskId
      const value = parseFloat(e.detail.value) || 0
      const tasks = this.data.localTasks
      const task = tasks.find(t => t.id === taskId)
      if (task && task.type === 'number') {
        task.currentValue = Math.max(0, Math.min(value, task.targetValue * 2))
        this.setData({ localTasks: tasks })
      }
    },

    onMoodSelect(e) {
      this.setData({ selectedMood: e.currentTarget.dataset.mood })
    },

    onNoteInput(e) {
      const note = e.detail.value
      if (note.length <= 500) {
        this.setData({ noteText: note })
      }
    },

    onVoiceStart() {
      if (this.data.voiceProcessing || this.data.submitting || !recorderManager) return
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

    initVoice() {
      if (!recorderManager) return
      recorderManager.onStop((res) => {
        const { tempFilePath, duration } = res
        if (duration < 600) { wx.showToast({ title: '录音太短', icon: 'none' }); return }
        this.voiceToText(tempFilePath)
      })
    },

    async voiceToText(tempFilePath) {
      this.setData({ voiceProcessing: true })
      try {
        const cloudPath = `voice/${Date.now()}.mp3`
        const uploadRes = await wx.cloud.uploadFile({ cloudPath, filePath: tempFilePath })
        if (!uploadRes.fileID) throw new Error('上传失败')
        const funcRes = await wx.cloud.callFunction({
          name: 'speech-to-text', data: { fileID: uploadRes.fileID, format: 'mp3' }
        })
        if (funcRes.result && funcRes.result.success) {
          const text = (funcRes.result.text || '').trim()
          if (!text) { wx.showToast({ title: '未识别到文字', icon: 'none' }); return }
          const merged = (this.data.noteText ? this.data.noteText + '，' : '') + text
          const safe = merged.slice(0, 500)
          this.setData({ noteText: safe })
          wx.showToast({ title: '已填入笔记', icon: 'success' })
        } else {
          wx.showToast({ title: funcRes.result?.error || '识别失败', icon: 'none' })
        }
      } catch (err) {
        console.error('[voiceToText]', err)
        wx.showToast({ title: err.errMsg || '识别失败', icon: 'none' })
      } finally {
        this.setData({ voiceProcessing: false })
      }
    },

    onConfirm() {
      const { localTasks, selectedMood, noteText } = this.data
      const { planId } = this.properties
      const doneTasks = localTasks.filter(t => t.completed).map(t => t.id)
      if (doneTasks.length === 0) {
        wx.showToast({ title: '请至少完成一个任务', icon: 'none' })
        return
      }
      const values = {}
      localTasks.forEach(task => {
        if (task.type === 'number' && task.currentValue > 0) {
          values[task.id] = task.currentValue
        }
      })
      this.triggerEvent('confirm', {
        planId, doneTasks, values, mood: selectedMood, note: noteText
      })
    }
  }
})