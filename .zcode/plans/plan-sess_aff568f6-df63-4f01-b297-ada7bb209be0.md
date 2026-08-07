## 目标

为「创建/编辑计划」页面的 **每天** 频率增加「每日时段」选择：
- 快捷预设：**上午 06:00–12:00 / 下午 13:00–18:00 / 晚上 18:00–23:00**
- **自定义**：手动选择开始/结束时间

**每周**已有的「周几」多选保持原样不动。

## 数据模型

在 `form` 顶层增加 `time_slot` 字段，结构：

```js
time_slot: {
  preset: 'morning' | 'afternoon' | 'evening' | 'custom',
  start: '06:00',
  end:   '12:00'
}
```

> 仅当 `frequency.type === 'daily'` 时该字段有意义；其他频率类型在前端忽略不存。云函数 `plan-crud` 不在写入路径（小程序通过 `utils/db.js` 直接落库，可保存任意字段），无需改云函数。

## 修改清单

### 1. `miniprogram/pages/plan-edit/plan-edit.wxml`
在「目标周期」之前插入「每日时段」区块，仅当 `frequency.type === 'daily'` 显示：
- 四个快捷 chip：上午 / 下午 / 晚上 / 自定义，命中态沿用 `.active` 样式
- 当 `preset === 'custom'` 时展开两个 `mode="time"` 的 `picker`（开始 / 结束）
- 在两个时间下方显示一段「📊 共 X 小时 Y 分钟 / 天」摘要，便于直观

### 2. `miniprogram/pages/plan-edit/plan-edit.js`
- `data` 中增加 `timePresets` 静态数组（label + value + 默认 start/end）
- `form.time_slot` 初始值 `{ preset: 'morning', start: '06:00', end: '12:00' }`
- `loadPlan` 编辑回填：若计划有 `time_slot` 直接用，否则保持默认
- 新增事件处理：
  - `onTimePresetChange`：切换预设，写入对应 start/end；切到 custom 时保留当前时间
  - `onStartTimeChange` / `onEndTimeChange`：仅自定义模式下生效
  - `computeDuration` 计算工具：根据 start/end 算出 "X 小时 Y 分钟"
- `onFrequencyTypeChange`：切换非 daily 时把 time_slot 重置到默认值，避免脏数据
- `validateForm`：若 `daily` 且 `preset === 'custom'`，校验 `start < end`，否则提示「结束时间需晚于开始时间」

### 3. `miniprogram/pages/plan-edit/plan-edit.wxss`
沿用现有色板（`#FF8A3D` 主色，`#FFF8F1` 浅底）：
- `.time-presets`：flex 横排 chip 间距 16rpx
- `.time-pickers`：flex 横排两个 picker，居中对齐分隔符「至」
- `.time-summary`：浅灰文字，显示时长
- 复用已有 `.chip` / `.frequency-type` 样式体系，新增极少量补充类

## UX 流程

1. 用户选择「频率 = 每天」→ 「每日时段」区块自动出现，默认选中「上午 06:00–12:00」
2. 用户可一键切到「下午 13:00–18:00」或「晚上 18:00–23:00」
3. 选「自定义」→ 展开时间选择器，可调到任意时间
4. 切换为「每周」或「自定义」→ 区块自动隐藏，time_slot 不写入

## 不在本次范围内

- 「每日时段」在首页/计划详情页的展示（可在后续迭代加入，本次仅做录入）
- 云函数 `plan-crud` 的字段白名单扩展（当前路径不经过云函数）
- 提醒推送（计划时间到达推送提醒后续单独做）

## 验证

- 新建一个每日计划：切到「下午」→ 保存 → 重新进入编辑页应回填正确时段
- 新建自定义时段：调成 09:30–11:00 → 保存 → 数据库应有 `time_slot: { preset:'custom', start:'09:30', end:'11:00' }`
- 切换为「每周」→ 编辑回填页面不应报错，time_slot 字段为默认值但 UI 不显示
- 自定义时段把开始=结束，保存应被校验拦截