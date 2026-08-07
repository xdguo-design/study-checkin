# 完全还原 prototype.html — 实施计划

**目标**：把 14 个页面全部对齐 `prototype.html`（18 屏高保真原型）。保留现有组件（progress-ring / task-row / heat-map），重写它们的 wxss + 页面结构来贴近原型。云函数和 DB 逻辑不动。

全局策略：把原型里多处复用的 `.detail-nav` / `.back-btn` / `.detail-title` / `.stat-trio` / `.stat-card` / `.trend-card` / `.trend-title` / `.timeline-*` / `.status-*` / `.calendar-*` / `.cal-*` / `.pomodoro-page` / `.btn-pomo-*` / `.note-*` 等类统一抽到 `app.wxss`（含 `.status-future` 和 `.timer-circle` 的 conic-gradient），消除各页重复定义。

---

## P0 — 差距最大的页面（必改）

### 1. 今日首页 `pages/index/index.*`
- **wxml**：plan-card 改为原型结构 —— `plan-header`(左：彩色圆角图标方块 + 计划名 + 外部App徽章`external-badge` + plan-meta「连续N天·完成X%」；右：`plan-progress`芯片 `done/total`) → task-rows → 单个全宽 `plan-action` 按钮「一键完成打卡 / ✓ 今日已完成」。删除现有双按钮 `plan-actions`。
- **task-row 组件**：重写 wxss 对齐原型 `.task-row`(圆形 checkbox 22px + 标题 + `task-value` `value/target 单位` 灰底胶囊)。
- **index.js**：`getPlanStatus` 增补 `external`(百词斩等)字段透传到模板；all-done 时按钮文案/色切换。
- **index.wxss**：plan-card 改 `border-left:4px` + plan-icon 方块 + external-badge 胶囊样式。

### 2. 计划详情 `pages/plan-detail/*`
- **wxml**：顶部补 `detail-nav`(返回圆钮‹ + 居中 `detail-title`)。
- **月历**：`generateCalendar` 增补 `lvl1`/`lvl2`(打卡强度)、`future`(未来日淡化)、`makeup`(补卡红点)；wxml 加 class；wxss 加对应规则 + cal-day 的 today 描边。
- **时间轴/笔记**：日期格式 `2026-07-26` → `7/26`；timeline 增 `status-future`(🔮 待打卡) 状态。
- **统计视图**：标题「趋势图」→「单词量趋势」、「完成率」→「任务完成率」；移除多余的 stats-row。
- **wxss**：加 `.detail-nav/.back-btn/.detail-title`、`.calendar-card/.cal-*`、`.lvl1/.lvl2/.future/.makeup`、`.status-future`、`.note-item/.ndate/.ntext`。

### 3. 圈子内部 `pages/circle-room/*`（改动最大）
- **wxml**：进行中状态改为原型 `room-countdown-bar`(🔴进行中 + 倒计时) → 「今日看板」`room-board`(每行：br-ava emoji + br-name + br-bar 进度条 + br-num `3/5` + br-encourage 👍/✅) → 「聊天区」`room-chat`(chat-msg，他人名紫色、我橙色) → `room-input-bar`(输入框 + 紫色发送钮) → `room-quick-checkin`「⚡快速打卡」。
- **已结束状态**：新增「圈子总结」整段渲染 —— `summary-hero`(🎉 + 本次共学习 + sh-num + sh-sub) → 「出席名单」`summary-members`(sm-row：头像+名+`5/5 全勤` + ⭐MVP) → 「高光时刻」`summary-highlight`(引用语 + 署名) → 「查看归档聊天」按钮。
- **未加入状态**：对齐 `circle-cover` 渐变封面 + `circle-info-card`(🕐时间/👥人数/✏️简介) + 成员头像横排 + 「加入圈子」按钮。
- **wxss**：全套 room-board / board-row / room-chat / chat-msg / room-input-bar / summary-* 样式。

### 4. 加号弹层 `custom-tab-bar/index.*`
- **wxml/wxss**：把系统 ActionSheet 换成原型 `add-popup`(带 handle 的白色弹层 + 三项 add-item：📅新建计划 / 🌐创建圈子 / 🍅开始番茄钟，各带图标方块+标题+描述) + 半透明遮罩。三项分别 navigateTo plan-edit / circle-create / pomodoro。

### 5. 番茄钟休息页 `pages/pomodoro-rest/*`（修 bug）
- **wxml:14**：`timer-circle green` 加 `style="--progress: {{progressAngle}}deg;"`（现缺绑定，环永远空）。其余已对齐。

---

## P1 — 微调对齐（必改但改动小）

### 6. 计划列表 `pages/plans/*`
- 已用 v2 卡片结构，基本对齐。微调：badge 文案/颜色对齐原型(badge-long 紫/badge-warning 黄/badge-expiring 橙/badge-overdue 红/badge-done 绿)；确认 color-bar 脉冲动画 warning/expiring/overdue 三档。

### 7. 圈子广场 `pages/circle-square/*`
- **wxml**：卡片头部加 `cc-badge`(recruiting/ongoing/ended 绝对定位右上)；成员展示改 `cc-mini-ava` 重叠头像 + `3/6`；底部「查看 ›/已加入 ›」彩色链接；状态 tab(cst-tab)激活色改紫色。
- **wxss**：cst-tab.active 用 `--c-purple`；cc-mini-ava `margin-left:-12rpx` 重叠；cc-badge 三色。

### 8. 圈子创建 `pages/circle-create/*`
- 基本对齐(已有表单分段、时间窗、人数、封面色)。微调：顶部补 detail-nav 返回栏；时间窗对齐原型「📅 7/28 19:00」样式；提交钮紫色。

### 9. 我的 `pages/profile/*`
- 基本对齐(橙色渐变头部 + 3 统计卡 + 热力图 + 设置列表)。微调：设置项加 `🎨 主题`(亮色) 一项；检查热力图 15 列网格层级色。

### 10. 番茄钟主页/设置/统计 `pages/pomodoro*`
- 三页基本对齐原型(detail-nav + 圆环 + 统计)。微调：统一 back-btn 尺寸(现各页 64rpx/32px 不一致)；pomodoro-stats 柱状图标签对齐。

### 11. app.wxss 抽公共类
- 新增全局：`.detail-nav/.back-btn/.detail-title`、`.stat-trio/.stat-card`、`.calendar-card/.cal-*`、`.timeline-*/.status-*`(含 future)、`.trend-card/.trend-title`、`.note-*`、`.pomodoro-page/.btn-pomo-*`、`.timer-circle` 的 conic-gradient 版(供 rest 页)。删除各页重复定义。

### 12. 清理
- 删除孤儿组件 `components/calendar-month/*`(plan-detail 已自带月历，未被任何页引用)。

---

## 不在范围
- 云函数、DB schema、`utils/*` 逻辑不动（除 date.js 重复定义 daysBetween 的隐患按需修）。
- 不新增页面、不改 app.json 路由。
- 同桌(deskmate)页原型已弱化，本轮不动。

## 验收
- 微信开发者工具逐页打开，对照原型截图核对结构、配色、间距、按钮文案、状态切换。
- 重点回归：今日任务勾选→进度环刷新；计划列表颜色筛选；圈子加入→进入房间→结束总结；番茄钟开始/暂停/休息进度环。

预计改动文件：index(.wxml/.wxss/.js)、task-row(.wxss)、plan-detail(.wxml/.wxss/.js)、circle-room(.wxml/.wxss)、circle-square(.wxml/.wxss)、circle-create(.wxml/.wxss)、profile(.wxml)、custom-tab-bar(.wxml/.wxss/.js)、pomodoro-rest(.wxml)、pomodoro*(.wxss 微调)、app.wxss，及删除 components/calendar-month。