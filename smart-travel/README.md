# Smart Travel · 旅行荧光绿编辑式 UI 小程序

基于 `miniprogram-style-travel-lime-editorial` 风格实现的微信小程序示例。
共三个页面，对应原型三屏：**入口页 → 发现首页 → 目的地详情**。

## 打开方式

1. 打开微信开发者工具
2. 「导入项目」→ 选择本目录 `smart-travel`
3. AppID 已预填（wx7b33a481c7c45510）；也可以切换为「测试号」或你自己的 AppID
4. 编译后即可在模拟器中预览，真机预览点右上角预览按钮

## 页面结构

| 页面 | 内容 | 交互 |
| --- | --- | --- |
| `pages/index` | 入口页：品牌 + 大标题（荧光黄高亮）+ 目的地大图卡 + 黑色 Get Started | Get Started → 发现页 |
| `pages/discover` | 发现首页：问候/搜索/分类胶囊/推荐卡/闪购 + 底部黑色浮动导航 | 点卡片 → 详情页；底部导航切换 |
| `pages/detail` | 详情页：全宽 Hero + 白色上拉面板（评分/设施/描述/图集/价格）+ 荧光绿 Reserve | Reserve → toast |

## 说明

- 所有配图均为**本地 SVG 渐变插画**（`miniprogram/images/`），无外网依赖，离线可跑；想换成真实照片时直接替换同名文件为 JPG/PNG 即可
- 设计令牌（颜色 / 圆角 / 阴影 / 荧光绿 `#D9FF36`）集中在 `app.wxss` 的 `page` 自定义属性里，改一处全局生效
- 荧光黄只用于：标题关键词高亮、激活态、主行动按钮（Reserve）
