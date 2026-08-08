# 同途打卡 · 功能介绍页（公众号发布包）

本文档说明如何把「同途打卡」功能介绍页发布到公众号。

## 产物清单

| 产物 | 路径 | 用途 |
|---|---|---|
| 功能介绍网页 | `intro.html` | 长图风格介绍页（移动优先，可直接用浏览器打开） |
| 原型截图 ×13 | `shots/01-home.png` … `13-summary.png` | 从原型真实截取的 13 个页面 |
| 整页长图 | `shots/intro-full-1080.png` | 1080px 宽整页长图（公众号标准宽度，可整张插入） |
| 分段图 ×16 | `shots/intro-segments/*.png` | 按 Hero / 数据条 / 每个功能 / 视觉 / CTA 分段，适合逐段插文 |

## 方式 A：公众号文章插长图（推荐，10 分钟）

公众号正文不支持自定义 HTML，最省事的方式是**图片 + 配文**：

1. 打开 `intro.html`（浏览器直接双击，或 `python -m http.server` 后访问）。
2. 方式一：直接在「公众号后台 → 新建图文」里，把 `shots/intro-segments/` 下的 16 张分段图按顺序拖入正文，每段图上方配一句简介（参考 `intro.html` 里对应区块的文字）。
3. 方式二：用 `shots/intro-full-1080.png` 整张插入，注意微信对单张图片会压缩，长图会被压糊，**分段更清晰**。

## 方式 B：网页版 + 小程序码

1. 把 `intro.html` 和 `shots/` 目录一起部署到任意静态托管（GitHub Pages / 腾讯云 COS / 小程序云托管均可）。
2. 把链接放进公众号菜单或「阅读原文」。
3. 替换 CTA 区二维码：把公众号二维码存为 `qrcode.jpg` 放同目录，页面会自动显示；不放则显示占位。

## 发布前需要做的两件事

1. **替换二维码**：`intro.html` 底部的关注引导区引用了 `qrcode.jpg`，把公众号二维码放到 `intro.html` 同目录即生效。
2. **核对文案**：如果小程序名、功能、主题色数量等有变化，改 `intro.html` 里的对应文字即可，图片是原型截图，可重新运行截图脚本更新。

## 重新截图（原型改动后）

原型改动后，运行：

```bash
cd .pw-tmp
node shoot.mjs    # 重新截 13 个原型页面到 ../shots/
node export2.mjs  # 重新导出 1080 长图 + 16 分段图
```

> `.pw-tmp` 是本次任务的临时工作目录（Playwright 安装在这里），已包含全部脚本。

## 截图脚本说明

- `shoot.mjs`：用 headless Chromium 打开原型，调 `switchTab` / `enterRoom` / `openSummary` / `openDetail` 逐页切换，截 `.screen` 元素（375×812 手机屏）。
- `preview.mjs` / `check-intro.mjs`：介绍页视觉验证（图片加载、无横向溢出）。
- `export.mjs` / `export2.mjs`：导出公众号 1080 长图与分段图。
- 截图前需先启动本地静态服务：`python -m http.server 8777`（在项目根目录）。
