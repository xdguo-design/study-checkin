Component({
  /**
   * 组件的属性列表
   */
  properties: {
    // 任务ID
    taskId: {
      type: String,
      value: ''
    },
    // 任务名称
    name: {
      type: String,
      value: ''
    },
    // 任务类型：boolean-布尔型，number-数值型
    type: {
      type: String,
      value: 'boolean'
    },
    // 是否完成
    completed: {
      type: Boolean,
      value: false
    },
    // 当前值（数值型任务）
    currentValue: {
      type: Number,
      value: 0
    },
    // 目标值（数值型任务）
    targetValue: {
      type: Number,
      value: 1
    },
    // 单位（数值型任务）
    unit: {
      type: String,
      value: ''
    },
    // 是否禁用
    disabled: {
      type: Boolean,
      value: false
    },
    // 是否显示图标
    showIcon: {
      type: Boolean,
      value: true
    }
  },

  /**
   * 组件的初始数据
   */
  data: {
    // 输入框聚焦状态
    focused: false,
    // 本地输入值
    inputValue: ''
  },

  /**
   * 组件生命周期
   */
  lifetimes: {
    attached() {
      // 兜底：父组件可能传入 null/undefined，避免 "expected String but get null" 警告
      const { name, unit, currentValue } = this.properties;
      this.setData({
        name: name == null ? '' : name,
        unit: unit == null ? '' : unit,
        inputValue: (currentValue == null ? 0 : currentValue).toString()
      });
    }
  },

  observers: {
    // 数据流变化时也做一次兜底
    'name, unit'(name, unit) {
      if (name == null || unit == null) {
        this.setData({
          name: name == null ? '' : name,
          unit: unit == null ? '' : unit
        });
      }
    }
  },

  /**
   * 组件的方法列表
   */
  methods: {
    /**
     * 点击任务行 —— 切换完成状态，触发 change 事件
     */
    onTap() {
      if (this.properties.disabled) return;

      const { taskId, completed, currentValue, targetValue, type } = this.properties;

      // 数值型任务：如果达到目标值，不允许切换
      if (type === 'number' && currentValue >= targetValue) {
        return;
      }

      // 切换完成状态（与原型一致：点击整行勾选）
      this.triggerEvent('change', {
        taskId,
        completed: !completed
      });
    },

    /**
     * 复选框变化
     */
    onCheckboxChange(e) {
      if (this.properties.disabled) return;

      const { taskId } = this.properties;
      const checked = e.detail.value.length > 0;

      this.triggerEvent('change', {
        taskId,
        completed: checked
      });
    },

    /**
     * 数值输入
     */
    onNumberInput(e) {
      const value = e.detail.value;
      this.setData({
        inputValue: value
      });
    },

    /**
     * 数值输入完成
     */
    onNumberConfirm(e) {
      const { taskId, targetValue } = this.properties;
      let value = parseFloat(e.detail.value) || 0;

      // 限制在合理范围内
      value = Math.max(0, Math.min(value, targetValue * 2));

      this.setData({
        inputValue: value.toString()
      });

      this.triggerEvent('change', {
        taskId,
        currentValue: value,
        completed: value >= targetValue
      });
    },

    /**
     * 输入框聚焦
     */
    onInputFocus() {
      this.setData({ focused: true });
    },

    /**
     * 输入框失焦
     */
    onInputBlur() {
      this.setData({ focused: false });
    },

    /**
     * 快速增加数值
     */
    onIncrement() {
      if (this.properties.disabled) return;

      const { taskId, currentValue, targetValue } = this.properties;
      const newValue = Math.min(currentValue + 1, targetValue * 2);

      this.setData({
        inputValue: newValue.toString()
      });

      this.triggerEvent('change', {
        taskId,
        currentValue: newValue,
        completed: newValue >= targetValue
      });
    },

    /**
     * 快速减少数值
     */
    onDecrement() {
      if (this.properties.disabled) return;

      const { taskId, currentValue } = this.properties;
      const newValue = Math.max(currentValue - 1, 0);

      this.setData({
        inputValue: newValue.toString()
      });

      this.triggerEvent('change', {
        taskId,
        currentValue: newValue,
        completed: false
      });
    }
  }
});