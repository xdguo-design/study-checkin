---
name: miniprogram-style-travel-lime-editorial
description: >
  旅行类移动端 UI 风格识别与生成器。提炼“浅灰雾面背景 + 目的地大图 + 荧光黄绿高亮 + 黑色胶囊 CTA + 白色圆角卡片”的高端旅行预订视觉，适合旅游 App、酒店预订、度假民宿、目的地探索和行程规划页面。
  触发词：旅行 App、旅游小程序、酒店预订、民宿、目的地、度假、航班、旅行 UI、旅游首页、酒店详情、荧光绿、lime UI、travel booking、destination app。
  即使用户没有明确说出风格名称，只要想制作类似图片中的旅行类界面，或要求识别/复刻该类 UI，也应使用本技能。
---

# 旅行荧光绿编辑式 UI

从参考图中的三个旅行界面提炼出的移动端设计系统：以目的地摄影制造情绪，以极简编辑式排版承载信息，以荧光黄绿色作为行动和关键词的视觉锚点。它不是纯粹的玻璃拟态，也不是传统旅游电商，而是“高端度假杂志 + 轻量预订工具”的混合风格。

## 0. 先识别图中三个页面

当用户给出类似参考图的截图时，先做如下判断并用一两句话说明：

1. **旅行入口 / 酒店预订页**：浅灰背景、大标题“Smart Travel / Hotel Booking”式层级，中央是目的地大图卡片，底部有黑色“Get Started”主按钮。重点是品牌第一印象和开始行动。
2. **发现首页 / 推荐页**：顶部问候与搜索，标题中用荧光色块高亮关键词；下方用 Hotels / Flight / Rental Car 等胶囊分类，推荐卡和 Flash Deals 纵向排列，底部为黑色浮动导航。
3. **目的地详情页**：顶部使用全宽海滩或度假酒店图片，叠放返回和收藏圆钮；下半部为白色上拉面板，包含设施、描述、缩略图、价格与 Reserve CTA。

三者的共同 DNA 是：**手机画布、极简黑字、大图叙事、白色浮层、超大圆角、荧光黄绿交互焦点、黑色高对比主行动**。

## 1. 风格特征

- **气质**：高级、年轻、轻松、国际化、度假感；信息密度中等，不像传统 OTA 那样拥挤。
- **构图**：单列移动端布局，内容从上到下呼吸排列；图片卡片是视觉主角，文字只保留决策所需信息。
- **表面**：雾灰画布 `#EFF0F3` 上放白色或半透明白色卡片，使用细边框和很轻的阴影区分层级。
- **形状**：卡片 28–36px 大圆角；按钮、标签、筛选器和头像使用 pill/圆形；避免直角和厚重描边。
- **强调方式**：不用大面积彩色背景，使用荧光黄绿标记标题中的单个词、选中态和关键 CTA。
- **文字**：现代几何无衬线，字重轻到中等；大标题紧凑、行高约 1.05；正文短句化。
- **图片**：海滩、棕榈、山谷、泳池、特色建筑等高饱和旅行摄影，裁切边缘柔和但主体清晰。

## 2. 设计令牌

```css
:root {
  --travel-canvas: #EFF0F3;          /* 雾面浅灰背景 */
  --travel-surface: #FFFFFF;         /* 卡片/底部面板 */
  --travel-surface-soft: #F7F7F8;
  --travel-ink: #090A0B;             /* 主文字、黑色 CTA */
  --travel-ink-2: #62656A;            /* 辅助文字 */
  --travel-ink-3: #9A9DA2;            /* 占位、次要信息 */
  --travel-line: rgba(9, 10, 11, .10);
  --travel-lime: #D9FF36;             /* 荧光黄绿 */
  --travel-lime-dark: #B9DF18;
  --travel-blue: #69C8F0;             /* 航班/水域辅助色 */
  --travel-pink: #F5D9E6;             /* 可选体验分类色 */
  --travel-purple: #E5D9FA;
  --travel-orange: #F3D5B8;
  --travel-radius-card: 32px;
  --travel-radius-inner: 22px;
  --travel-radius-pill: 999px;
  --travel-shadow: 0 8px 28px rgba(18, 23, 31, .08);
  --travel-shadow-float: 0 12px 24px rgba(18, 23, 31, .16);
  --travel-font: "SF Pro Display", "SF Pro Text", "Inter", "Helvetica Neue", Arial, sans-serif;
  --travel-space-1: 4px;
  --travel-space-2: 8px;
  --travel-space-3: 12px;
  --travel-space-4: 16px;
  --travel-space-5: 24px;
  --travel-space-6: 32px;
}
```

### 字体与排版

- 优先使用 `SF Pro Display`、`Inter`、`Helvetica Neue` 等几何无衬线；小程序中用 `-apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif` 兜底。
- 页面主标题：28–38px，字重 400–500，字间距 `-0.04em`，行高 1.05–1.12。
- 卡片标题：18–22px，字重 500；正文：13–15px，颜色 `--travel-ink-2`，行高 1.45。
- 价格数字可以 20–26px、字重 600；单位使用 12–13px 辅助灰。
- 荧光高亮只包裹一个关键词，采用 `background: var(--travel-lime)`，不要给整行文字上色。

## 3. 核心组件

```css
.travel-page {
  min-height: 100vh;
  padding: 20px 16px 32px;
  background: var(--travel-canvas);
  color: var(--travel-ink);
  font-family: var(--travel-font);
  -webkit-font-smoothing: antialiased;
}

.travel-card {
  overflow: hidden;
  background: var(--travel-surface);
  border: 1px solid rgba(255,255,255,.72);
  border-radius: var(--travel-radius-card);
  box-shadow: var(--travel-shadow);
}

.travel-photo {
  display: block;
  width: 100%;
  height: 180px;
  object-fit: cover;
  border-radius: var(--travel-radius-inner);
}

.travel-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 40px;
  padding: 0 15px;
  border: 1px solid var(--travel-line);
  border-radius: var(--travel-radius-pill);
  background: rgba(255,255,255,.88);
  color: var(--travel-ink);
  font-size: 13px;
  white-space: nowrap;
}

.travel-pill.is-active {
  border-color: var(--travel-ink);
  background: var(--travel-ink);
  color: #fff;
}

.travel-highlight {
  padding: 0 5px 2px;
  border-radius: 4px;
  background: var(--travel-lime);
  box-decoration-break: clone;
  -webkit-box-decoration-break: clone;
}

.travel-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border: 1px solid rgba(9,10,11,.12);
  border-radius: 50%;
  background: rgba(255,255,255,.74);
  backdrop-filter: blur(12px);
}

.travel-primary {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 56px;
  padding: 0 24px;
  border: 0;
  border-radius: var(--travel-radius-pill);
  background: var(--travel-ink);
  color: #fff;
  font-size: 15px;
  font-weight: 600;
}

.travel-primary .travel-primary-accent {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  margin-right: 12px;
  border-radius: 50%;
  background: var(--travel-lime);
  color: var(--travel-ink);
}

.travel-bottom-nav {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 5px;
  border-radius: var(--travel-radius-pill);
  background: var(--travel-ink);
  box-shadow: var(--travel-shadow-float);
}

.travel-bottom-nav-item {
  flex: 1;
  min-height: 44px;
  border-radius: var(--travel-radius-pill);
  color: #A4A6AB;
  background: transparent;
}

.travel-bottom-nav-item.is-active {
  background: var(--travel-lime);
  color: var(--travel-ink);
}
```

### 组件组合规则

- **推荐酒店卡**：白色外卡 → 16–22px 内边距 → 4.8 星级徽章 → 16:9 或 3:2 图片 → 地点/国家 → 右对齐价格 → 圆形收藏按钮。
- **详情页 Hero**：图片占屏幕上半部，图片上放半透明返回/收藏按钮；白色详情面板以 30px 左右圆角从图片底部上拉覆盖。
- **设施列表**：使用 3–5 个圆形或胶囊图标项（WiFi、Food、Room 等），图标和文字居中，不要做复杂表格。
- **分类筛选**：Hotels / Flight / Rental Car 等水平滚动 pill；激活项使用黑底白字，或白底加细黑边，避免同时使用多种激活样式。
- **评分/头像**：评分用浅色小胶囊，头像用 28–32px 圆形叠放，最多展示 3 个并用 `+2k` 计数。
- **底部导航**：黑色悬浮 pill 容器，选中项为荧光黄绿；固定在安全区上方并留出 16px 边距。
- **闪购倒计时**：使用紧凑的珊瑚红小胶囊作为唯一的警示色，数字分段排列。

## 4. 页面生成配方

### A. 旅行入口页

```text
浅灰雾面背景；顶部保留足够留白；用 2–3 行轻量大标题表达“Smart Travel / Hotel Booking”；在标题中只高亮 Hotel 或目的地关键词；下方放一张带白色外框的目的地摄影卡；底部使用黑色全宽胶囊按钮，左侧是荧光绿圆形图标、右侧是箭头。
```

### B. 发现首页

```text
顶部为头像、问候语、搜索和筛选图标；主标题采用“Find The [Perfect] Place”结构，荧光绿只标记一个词；接着是横向滚动的 Hotels / Flight / Rental Car 分类；推荐卡和 Flash Deals 纵向堆叠；页面底部悬浮黑色胶囊导航，Home 以荧光绿激活。
```

### C. 目的地详情页

```text
顶部使用高质量海滩/酒店图片作为 Hero；左上返回、右上收藏，均为半透明圆形按钮；图片底部叠放地点和大标题；下面覆盖白色大圆角面板，包含 Facilities、Description、缩略图、Total Cost 和 Reserve Your Spot；预订按钮使用荧光黄绿，文字保持黑色。
```

## 5. 交互与响应式要求

- 按钮按下时轻微缩放 `transform: scale(.98)`，不要使用夸张弹跳。
- 卡片图片使用 `object-fit: cover`；避免把文字直接压在高噪声照片上，必要时增加轻微渐变遮罩。
- 圆形按钮必须有可识别的图标和 `aria-label`；收藏、搜索、筛选等图标保持线性风格。
- 触控目标至少 44×44px；横向分类在小屏幕上允许滚动，不强行换行。
- 底部固定导航适配 `safe-area-inset-bottom`，避免遮挡最后一张卡片。
- 微信小程序中可把 `backdrop-filter` 作为增强效果，不要依赖它传达信息；使用不透明白底作为降级方案。
- 低端设备减少大面积模糊和多层阴影；优先保证图片加载和文字可读性。

## 6. Do / Don't

**Do**

- 用一张可信的目的地照片作为每个核心卡片的视觉入口。
- 保持画布、卡片、图片和按钮之间明显的层级差。
- 用荧光绿表达选中、开始、预订、关键词高亮等“下一步”。
- 使用短标题、短描述和清晰价格，让用户快速比较。
- 保持黑色 CTA 与荧光绿激活态的对比关系。

**Don't**

- 不要把荧光绿铺满整个页面或同时使用多个高饱和主色。
- 不要使用渐变背景、厚重投影、直角表格或过多装饰性插画。
- 不要让所有文字都使用超粗黑体；该风格依靠轻字重和留白获得高级感。
- 不要在一张卡片中堆叠超过一个主行动按钮。
- 不要使用低清、过度滤镜或主体被裁掉的旅行图片。

## 7. 标准输出流程

收到页面需求后按以下顺序工作：

1. **识别**：先用一句话指出“这是旅行荧光绿编辑式 UI”，并说明它属于入口、发现或详情页。
2. **建模**：列出页面区块、用户主要任务和图片占位内容。
3. **定调**：输出颜色、字体、字号、圆角、间距和阴影 tokens；除非用户要求，默认使用本技能令牌。
4. **落地**：根据目标技术栈生成自包含 HTML/CSS、WXML/WXSS 或 React 组件，优先复用上面的类名和结构。
5. **校验**：检查移动端宽度、触控尺寸、文字对比度、底部安全区以及荧光色是否只承担强调作用。
6. **变体**：如用户需要，提供海岛度假、山地探索、城市周末三种内容变体，但不要改变核心视觉 DNA。

## 8. 可直接复用的提示模板

```text
请设计一个【旅行/酒店/民宿】移动端【首页/发现页/详情页】，采用“旅行荧光绿编辑式 UI”：
- 背景：#EFF0F3 浅灰雾面画布；卡片：白色、28–36px 大圆角、轻阴影；
- 强调：#D9FF36 荧光黄绿，只用于标题关键词、选中态和主行动；
- 文字：SF Pro Display / Inter 风格的几何无衬线，黑色主标题、灰色辅助文案；
- 图片：高质量【海滩/泳池/山谷/建筑】旅行摄影，圆角裁切，主体清晰；
- 组件：胶囊分类、圆形搜索/收藏按钮、评分徽章、价格信息、黑色浮动底部导航；
- 页面要突出【用户任务】，文案短而有呼吸感，不要出现拥挤表格、厚重阴影或大面积渐变；
- 输出【HTML/CSS/WXML/WXSS/React】代码，包含移动端响应式和触控状态。
```

## 9. 测试提示词

用下面的真实请求检验技能是否正确触发并保持风格：

1. “帮我做一个类似图片中间那张的旅游小程序首页，能切换酒店、航班和租车。”
2. “请生成一个海岛民宿详情页，顶部是海滩大图，下面有设施、描述、价格和预订按钮。”
3. “把这个旅行 UI 的感觉迁移到露营预订页面，但保留荧光绿高亮、黑色按钮和大圆角卡片。”
