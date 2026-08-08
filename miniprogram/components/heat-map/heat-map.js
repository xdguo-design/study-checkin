// components/heat-map/heat-map.js
Component({
  /**
   * 组件的属性列表
   */
  properties: {
    // 年份
    year: {
      type: Number,
      value: new Date().getFullYear()
    },
    // 热力图数据 { '2026-01-01': 1, '2026-01-02': 2, ... }
    // 数值表示当天打卡的计划数量
    heatData: {
      type: Object,
      value: {},
      observer: 'onHeatDataChange'
    },
    // 主题色（默认莫兰迪鼠尾草绿）
    themeColor: {
      type: String,
      value: '#8CA48F'
    }
  },

  /**
   * 组件的初始数据
   */
  data: {
    // 月份标签
    monthLabels: ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'],
    // 星期标签
    weekLabels: ['日', '一', '二', '三', '四', '五', '六'],
    // 热力图数据（按周分组）
    heatMapData: [],
    // 选中的日期
    selectedDate: '',
    // 选中的日期详情
    selectedDetail: null
  },

  /**
   * 组件生命周期
   */
  lifetimes: {
    attached() {
      this.generateHeatMap();
    }
  },

  /**
   * 组件的方法列表
   */
  methods: {
    /**
     * 热力图数据变化回调
     */
    onHeatDataChange() {
      this.generateHeatMap();
    },

    /**
     * 生成热力图数据
     */
    generateHeatMap() {
      const { year, heatData, themeColor } = this.data;
      const heatMapData = [];

      // 计算该年的第一天和最后一天
      const startDate = new Date(year, 0, 1);
      const endDate = new Date(year, 11, 31);

      // 找到第一周的周一（可能包含上一年的日期）
      let currentDate = new Date(startDate);
      const dayOfWeek = currentDate.getDay();

      // 如果第一天不是周日，则从上周日开始（为了对齐）
      if (dayOfWeek !== 0) {
        currentDate.setDate(currentDate.getDate() - dayOfWeek);
      }

      // 按周生成数据
      while (currentDate <= endDate || currentDate.getDay() !== 0) {
        const weekData = [];

        // 生成一周的数据（周日到周六）
        for (let i = 0; i < 7; i++) {
          const dateStr = this.formatDate(currentDate);
          const count = heatData[dateStr] || 0;

          weekData.push({
            date: dateStr,
            count: count,
            month: currentDate.getMonth(),
            day: currentDate.getDate(),
            isCurrentYear: currentDate.getFullYear() === year,
            isToday: this.isToday(currentDate),
            color: this.getHeatColor(count) // 预计算颜色
          });

          currentDate.setDate(currentDate.getDate() + 1);
        }

        heatMapData.push(weekData);

        // 如果已经超过最后一天且是周日，停止
        if (currentDate > endDate && currentDate.getDay() === 0) {
          break;
        }
      }

      this.setData({ heatMapData });
    },

    /**
     * 格式化日期为 YYYY-MM-DD
     */
    formatDate(date) {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    },

    /**
     * 判断是否是今天
     */
    isToday(date) {
      const today = new Date();
      return date.getFullYear() === today.getFullYear() &&
             date.getMonth() === today.getMonth() &&
             date.getDate() === today.getDate();
    },

    /**
     * 获取热力等级（0-4）
     */
    getHeatLevel(count) {
      if (count === 0) return 0;
      if (count === 1) return 1;
      if (count === 2) return 2;
      if (count === 3) return 3;
      return 4;
    },

    /**
     * 点击热力格子
     */
    onCellTap(e) {
      const { date, count, isCurrentYear } = e.currentTarget.dataset;

      if (!isCurrentYear) return;

      this.setData({
        selectedDate: date,
        selectedDetail: {
          date: date,
          count: count
        }
      });

      this.triggerEvent('dateTap', {
        date: date,
        count: count
      });
    },

    /**
     * 关闭详情弹窗
     */
    closeDetail() {
      this.setData({
        selectedDate: '',
        selectedDetail: null
      });
    },

    /**
     * 根据打卡次数获取热力颜色
     */
    getHeatColor(count) {
      const { themeColor } = this.data;
      const level = this.getHeatLevel(count);

      // 根据等级返回不同透明度的颜色
      // 使用 hex 颜色加透明度
      switch (level) {
        case 0:
          return '#f0f0f0'; // 灰色，无打卡
        case 1:
          return `${themeColor}20`; // 12.5% 透明度
        case 2:
          return `${themeColor}40`; // 25% 透明度
        case 3:
          return `${themeColor}70`; // 44% 透明度
        case 4:
          return themeColor; // 完全颜色
        default:
          return '#f0f0f0';
      }
    }
  }
});