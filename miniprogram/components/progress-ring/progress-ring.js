Component({
  properties: {
    percent: {
      type: Number,
      value: 0
    },
    size: {
      type: Number,
      value: 200
    },
    strokeWidth: {
      type: Number,
      value: 12
    },
    color: {
      type: String,
      value: '#8CA48F'
    },
    // 进度环终点色（浅 → 深渐变）
    colorTo: {
      type: String,
      value: '#5E7A66'
    },
    backgroundColor: {
      type: String,
      value: 'rgba(255,255,255,.5)'
    },
    animate: {
      type: Boolean,
      value: true
    },
    duration: {
      type: Number,
      value: 800
    }
  },

  data: {
    progressDeg: 0,
    innerSize: 200
  },

  observers: {
    'percent': function(newVal) {
      this.updateProgress(newVal);
    }
  },

  lifetimes: {
    attached() {
      // 计算内圆尺寸 = 外圆 - 2倍线宽
      const innerSize = this.properties.size - this.properties.strokeWidth * 2;
      this.setData({ innerSize: Math.max(0, innerSize) });
      // 初始化进度
      this.updateProgress(this.properties.percent || 0);
    }
  },

  methods: {
    updateProgress(targetPercent) {
      const { animate, duration } = this.properties;
      const percent = targetPercent || 0;

      if (!animate) {
        this.setProgress(percent);
        return;
      }

      const startDeg = this.data.progressDeg;
      const targetDeg = Math.round((percent / 100) * 360);
      const startTime = Date.now();

      if (this._timer) clearInterval(this._timer);

      this._timer = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const ease = 1 - Math.pow(1 - progress, 3);
        const currentDeg = startDeg + (targetDeg - startDeg) * ease;

        this.setProgress(currentDeg);

        if (progress >= 1) {
          clearInterval(this._timer);
          this._timer = null;
        }
      }, 16);
    },

    setProgress(deg) {
      this.setData({ progressDeg: Math.round(deg) });
    }
  },

  detached() {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
  }
});