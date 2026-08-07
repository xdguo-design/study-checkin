---
name: miniprogram-style-lime-glass
description: 小程序"玻璃拟态 + 柠檬黄 + 浅蓝渐变"风格生成器。浅蓝渐变底 + 半透明白玻璃卡片（backdrop-filter 模糊）+ 柠檬黄 #E9FF36 高亮关键词/选中态/主按钮 + 黑色文字 + 黑色悬浮底部导航（选中项柠檬黄）。触发词：玻璃拟态、玻璃卡片、毛玻璃、磨砂玻璃、柠檬黄、荧光黄高亮、浅蓝渐变、青蓝渐变、旅行预订、酒店预订、Smart Travel、Glassmorphism、lime glass、glass UI。当用户提到"按照 travel-hotel-prototype.html 的风格"、"做一个玻璃质感的小程序页面"、或者想要旅行/酒店/民宿/航班类小程序页面且提到玻璃卡片或柠檬黄按钮时，也应触发本技能。与 travel-lime-editorial（雾灰编辑式、白底实卡、无渐变）区分：本技能以"玻璃通透 + 浅蓝渐变"为核心 DNA。
---

# 小程序玻璃拟态 + 柠檬黄风格

从 travel-hotel-prototype.html 提炼的移动端设计系统：**浅蓝渐变画布 + 半透明白玻璃卡片 + 柠檬黄交互焦点 + 大图旅行叙事**。气质是"清爽、通透、度假感"，比纯编辑式更年轻，比传统 OTA 更轻盈。

## 0. 先识别

当用户要求做这类页面时，先判断属于哪种页面并用一句话说明：

1. **入口 / 发现首页**：状态栏 → 大标题（关键词柠檬黄高亮，如 "Smart Travel **Hotel** Booking"）→ Flights / Hotels / Experiences 胶囊分类 → 玻璃搜索条 → 酒店推荐玻璃卡（图片 + 星级徽章 + 收藏钮 + 价格 + Book Now）→ Flash Deals 横滑卡 + 珊瑚红倒计时 → 底部黑色悬浮导航。
2. **目的地 / 酒店详情页**：顶部全宽大图 Hero（叠放返回 / 收藏玻璃圆钮）→ 白色或玻璃上拉面板（设施胶囊、描述、价格）→ 底部柠檬黄 Reserve 主按钮。
3. **搜索 / 列表页**：筛选胶囊行（选中态柠檬黄）→ 玻璃列表卡纵向堆叠（左图右文 + 价格 + Book 按钮）。

共同 DNA：**浅蓝渐变底、玻璃通透感、柠檬黄只做强调、黑色高对比主行动、大图叙事**。

## 1. 风格特征

- **气质**：清爽、通透、度假、年轻；信息密度中等，比编辑式更活泼，比促销式更克制。
- **构图**：单列移动端布局，从上到下呼吸排列；图片卡片是视觉主角，文字只保留决策信息。
- **画布**：`linear-gradient(135deg, #D6E4F0, #EFF5FB)` 浅蓝渐变；可选叠一张背景大图（`opacity ≤ .5`，`aspectFill` 裁切）增强氛围。
- **表面**：`rgba(255,255,255,.3)` 半透明白 + `backdrop-filter: blur(16px)` 玻璃卡片，1px 白描边 + 轻阴影。
- **形状**：卡片 32rpx 大圆角；按钮 / 标签 / 徽章一律 pill（999px）；避免直角。
- **强调**：柠檬黄 `#E9FF36` 只用于——标题中的单个关键词、选中态（tab / 导航）、主行动按钮（Book / Reserve）。珊瑚红 `#FF6B6B` 仅用于闪购倒计时。
- **文字**：`-apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif`；主标题黑 `#111`、辅助灰 `#666`；大标题 48rpx / 600、正文 26rpx、价格 36rpx / 600-700。
- **图片**：海滩、泳池、悬崖别墅、海岛等高饱和旅行摄影，圆角裁切（`.img-round` + `border-radius: 32rpx; overflow: hidden`），主体清晰。

## 2. 设计令牌

```css
:root {
  --glass-canvas: linear-gradient(135deg, #D6E4F0, #EFF5FB); /* 浅蓝渐变画布 */
  --glass-card: rgba(255, 255, 255, 0.3);   /* 玻璃卡片底（强调态可到 .5） */
  --glass-border: rgba(255, 255, 255, 0.35);
  --glass-blur: 16px;                       /* backdrop-filter 模糊 */
  --lime: #E9FF36;                          /* 柠檬黄高亮 */
  --ink: #111111;                           /* 主文字 */
  --ink-2: #666666;                         /* 辅助文字 */
  --coral: #FF6B6B;                         /* 闪购倒计时唯一警示色 */
  --radius-card: 32rpx;                     /* 卡片圆角 */
  --radius-pill: 999px;                     /* 按钮/标签/徽章 */
  --shadow-glass: 0 8rpx 24rpx rgba(0, 0, 0, 0.08);
  --shadow-nav: 0 12rpx 24rpx rgba(0, 0, 0, 0.22); /* 底部导航 */
  --font: -apple-system, BlinkMacSystemFont, "Helvetica Neue", "PingFang SC", sans-serif;
}
```

### 换算约定

- 小程序侧直接使用 rpx（750rpx = 屏宽）。
- 输出 **HTML 原型**时按 `1rpx = 0.5px` 换算（375px 画布）：48rpx→24px、26rpx→13px、36rpx→20px、32rpx→16px、40rpx→20px。
- 玻璃模糊（backdrop-filter）是**增强效果**：真机生效，但低端环境降级为半透明白底，绝不依赖它传达信息。

## 3. 核心组件

```css
/* 核心玻璃拟态卡片 全局通用 */
.glass-card {
  background: rgba(255, 255, 255, 0.3);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.35);
  border-radius: 32rpx;
  box-shadow: 0 8rpx 24rpx rgba(0, 0, 0, 0.08);
}

/* 主高亮按钮 柠檬黄（pill） */
.btn-yellow {
  background: #E9FF36;
  border-radius: 999px;
  color: #111111;
  font-weight: 600;
  border: none;
}
.btn-yellow:active { transform: scale(.97); }

/* 圆角图片统一规范 */
.img-round { border-radius: 32rpx; overflow: hidden; }
.img-round > image { width: 100%; height: 100%; object-fit: cover; }

/* 文字样式 */
.text-title { font-size: 48rpx; font-weight: 600; color: #111; }
.text-desc  { font-size: 26rpx; color: #666; line-height: 1.6; }
.text-price { font-size: 36rpx; font-weight: 600; color: #111; }
.highlight  { background: #E9FF36; padding: 0 6px; border-radius: 6px; } /* 只包一个关键词 */
```

### 组件组合规则

- **分类胶囊**：Flights ✈️ / Hotels 🏨 / Experiences 🎉，玻璃白底（`rgba(255,255,255,.35)`），选中态换成柠檬黄实底 + 黑色粗字。
- **搜索条**：玻璃 pill，放大镜 SVG 图标 + 占位文案（"Where to next? Bali, Kyoto…"）。
- **酒店推荐卡**：玻璃外卡 → 12px 内边距 → `.img-round` 图片（约 320rpx 高）→ 左上白色星级徽章 `⭐ 4.8`、右上玻璃圆形收藏钮 → 名称 / 📍地点 → 左价格 + 右 Book Now 柠檬黄 pill。
- **闪购卡**：横滑一行 232px 宽小卡；图片左上珊瑚红折扣标签（`30% OFF`）；价格区现价粗体 + 原价划线删除。
- **倒计时**：珊瑚红 `#FF6B6B` 小 pill，`🔥 Ends in 03:12:45`，数字用 tabular-nums 防跳动。
- **底部导航**：黑色悬浮 pill 容器（固定于底部 + 16px 边距，适配 safe-area），选中项柠檬黄实底 + 黑字；图标用线性 SVG。
- **状态栏（HTML 原型）**：44px 高，半透明白 + blur，左时间 "9:41"、右信号 / WiFi / 电池 SVG。

## 4. 页面生成配方

### A. 发现首页（推荐，覆盖场景最全）

```
浅蓝渐变画布（可叠背景大图 opacity ≤ .5）；
状态栏 → 2 行大标题（"Smart Travel" + 关键词"Hotel"柠檬黄高亮）→ 一行描述；
Flights / Hotels / Experiences 胶囊分类（Hotels 默认选中，柠檬黄）；
玻璃搜索条；
"Recommended for you" 区块：2–3 张酒店推荐玻璃卡（星级徽章 + 收藏 + 价格 + Book Now）；
"Flash Deals" 区块：珊瑚红倒计时 + 3 张横滑闪购卡；
底部黑色悬浮导航（Home 柠檬黄激活）。
```

### B. 目的地 / 酒店详情页

```
顶部全宽大图 Hero（约屏高 40%）；
左上返回 / 右上收藏：半透明玻璃圆形按钮；
图底叠放地点与标题；
下方白色或玻璃大圆角面板上拉覆盖：设施胶囊（WiFi/Food/Room…）、描述、缩略图、Total Cost；
底部柠檬黄 Reserve Your Spot 主按钮（或黑色按钮 + 柠檬黄圆形图标）。
```

### C. 搜索 / 列表页

```
顶部玻璃搜索条 + 筛选胶囊行（价格 / 星级 / 设施，选中态柠檬黄）；
玻璃列表卡纵向堆叠：左图（约 200rpx 方）右文（名称 / 地点 / 价格）+ 右侧 Book 按钮；
底部保留黑色悬浮导航。
```

### HTML 原型规范（可双击打开、自包含）

- **手机外框**：`.phone` 375×812、圆角 52px、深色机身 10px padding；`.screen` 内部浅蓝渐变、圆角 42px、`overflow: hidden`。
- **背景大图**：`absolute inset 0`，`object-fit: cover`，`opacity: .45`，放在内容层下方。
- **内容滚动**：`.content` `overflow-y: auto`，上留 64px（状态栏）、下留 110px（导航）。
- **图片占位**：`https://picsum.photos/seed/<关键词>/宽/高` + `onerror` 降级为渐变 SVG data URI（离线可用），示例见 scripts 注释或直接参考 travel-hotel-prototype.html。
- **交互（轻量原生 JS）**：分类 / 导航切换 active、收藏 toggle（变柠檬黄）、Book 按钮弹 toast、闪购倒计时 `setInterval`。

## 5. 交互与响应式要求

- 按钮按下 `transform: scale(.97~.98)`，不要夸张弹跳。
- 触控目标 ≥ 44px；横滑分类允许滚动不换行。
- 底部导航固定 + `safe-area-inset-bottom`，不遮挡最后一张卡片。
- 玻璃卡片透明度控制在 `rgba(255,255,255,.25~.5)`，保证浅色底上文字对比度（#111 / #666 均可读）。
- 背景大图必须压淡（`opacity ≤ .5`）或加渐变遮罩，避免文字压高噪声照片。
- 低端设备减少模糊层数；优先保证图片加载和文字可读。

## 6. Do / Don't

**Do**

- 玻璃通透感 + 浅蓝渐变是底色，柠檬黄只做"下一步"（关键词、选中、预订）。
- 用一张高饱和目的地照片作为每个核心卡片的视觉入口。
- 保持画布、卡片、图片、按钮四层层级差（渐变底 < 玻璃卡 < 图片 < 柠檬黄行动）。
- 短标题、短描述、清晰价格，让用户快速比较。
- 黑色悬浮导航 + 柠檬黄选中项，与柠檬黄主按钮形成呼应。

**Don't**

- 不要把柠檬黄铺满页面，也不要同时用多个高饱和主色（红/蓝/紫并列）。
- 不要在深色 / 高饱和背景上放玻璃卡——玻璃需要浅色底才有通透感，深底会发灰发闷。
- 不要使用厚重阴影、直角、复杂表格或大段正文。
- 不要在一张卡片里堆叠超过一个主行动按钮。
- 不要让图片主体被裁掉或使用低清、过度滤镜的图。

## 7. 标准输出流程

1. **识别**：一句话指出"这是玻璃拟态 + 柠檬黄 + 浅蓝渐变风格（miniprogram-style-lime-glass）"，并判断是首页 / 详情页 / 列表页。
2. **建模**：列出页面区块、用户主任务、图片占位内容（目的地关键词）。
3. **定调**：使用本技能令牌；如用户给出自有配色，以其为准并说明差异。
4. **落地**：默认输出**自包含 HTML 原型**（手机框 + 状态栏 + 交互 JS），或按用户要求输出 WXML/WXSS。
5. **校验**：375px 宽度、触控尺寸、文字对比度、底部安全区、柠檬黄只做强调。
6. **变体**：如用户需要，提供海岛度假 / 山地探索 / 城市周末内容变体，不改视觉 DNA。

## 8. 可直接复用的提示模板

```text
请设计一个【旅行/酒店/民宿/航班】移动端【首页/详情页/列表页】，采用"玻璃拟态 + 柠檬黄 + 浅蓝渐变"风格：
- 画布：linear-gradient(135deg, #D6E4F0, #EFF5FB)，可叠背景大图 opacity ≤ .5；
- 卡片：rgba(255,255,255,.3) + backdrop-filter blur(16px) 玻璃卡，32rpx 圆角、1px 白描边、轻阴影；
- 强调：#E9FF36 柠檬黄，只用于标题关键词高亮、选中态、主行动按钮（Book / Reserve）；
- 文字：-apple-system 字体栈，黑色主标题 #111、灰色辅助 #666；
- 组件：胶囊分类、玻璃搜索条、星级徽章、玻璃圆收藏钮、珊瑚红 #FF6B6B 倒计时、黑色悬浮底部导航（选中项柠檬黄）；
- 输出自包含 HTML 原型（375×812 手机框 + 状态栏 + 轻量 JS 交互），图片用 picsum seed 占位并可离线降级；
- 不要铺满柠檬黄、不要深色底玻璃卡、一卡只放一个主按钮。
```

## 9. 测试提示词

1. "帮我做一个玻璃拟态 + 柠檬黄风格的小程序旅行首页，要有酒店推荐和闪购，输出 HTML 原型"
2. "按照 travel-hotel-prototype.html 的风格做一个海岛民宿详情页的 HTML 原型"
3. "用这套玻璃 + 柠檬黄 + 浅蓝渐变风格做一个小程序机票搜索列表页（WXML/WXSS）"
