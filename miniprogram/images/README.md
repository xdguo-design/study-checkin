# TabBar 图标说明

由于图标文件是二进制图片，无法直接通过文本创建。请按以下步骤添加 TabBar 图标：

## 需要的图标文件

项目配置中引用了以下图标文件（位于 `miniprogram/images/` 目录）：

1. **首页图标**
   - `tab-home.png` - 未选中状态
   - `tab-home-active.png` - 选中状态

2. **计划图标**
   - `tab-plan.png` - 未选中状态
   - `tab-plan-active.png` - 选中状态

3. **圈子图标**
   - `tab-circle.png` - 未选中状态
   - `tab-circle-active.png` - 选中状态

4. **我的图标**
   - `tab-profile.png` - 未选中状态
   - `tab-profile-active.png` - 选中状态

## 图标规格

- **尺寸**：81px × 81px（推荐）
- **格式**：PNG（支持透明背景）
- **颜色**：
  - 未选中：#B5AEA8（灰色）
  - 选中：#FF8A3D（橙色）

## 临时解决方案

### 方案1：使用 emoji（快速）

修改 `miniprogram/app.json`，将 `iconPath` 和 `selectedIconPath` 字段删除：

```json
{
  "tabBar": {
    "list": [
      {
        "pagePath": "pages/index/index",
        "text": "今日"
        // 删除 iconPath 和 selectedIconPath
      }
    ]
  }
}
```

### 方案2：使用图标字体（推荐）

1. 在 iconfont.cn 创建图标项目
2. 下载图标文件
3. 放置到 `miniprogram/images/` 目录

### 方案3：使用占位图标

创建简单的纯色 PNG 文件作为临时图标：

```bash
# 在 miniprogram/images/ 目录下创建占位图标
# 可以使用任何图片编辑工具创建 81x81 的纯色 PNG
```

## 推荐图标样式

### 今日（首页）
- 未选中：灰色房子图标
- 选中：橙色房子图标

### 计划
- 未选中：灰色日历图标
- 选中：橙色日历图标

### 圈子
- 未选中：灰色地球图标
- 选中：橙色地球图标

### 我的
- 未选中：灰色人像图标
- 选中：橙色人像图标

## 在线工具推荐

1. **iconfont**：https://www.iconfont.cn/
2. **Icons8**：https://icons8.com/
3. **Flaticon**：https://www.flaticon.com/

搜索关键词：
- "home"（首页）
- "calendar"（计划）
- "globe"（圈子）
- "user"（我的）

---

**临时建议**：在开发阶段，可以先删除 app.json 中的 iconPath 字段，小程序会使用默认样式（只有文字）。等准备上线时再添加图标。