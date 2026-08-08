# lottie-miniprogram（内置版）

Lottie 动画库的小程序适配版（官方 wechat-miniprogram/lottie-miniprogram v1.0.12）。

- 本文件为 webpack 打包产物 `miniprogram_dist/index.js` 的拷贝，自包含、无外部依赖
- 直接 `require('../../libs/lottie-miniprogram/index.js')` 使用
- 依赖基础库 ≥ 2.8.0（本项目 libVersion 2.32.3，满足）
- 用法：`lottie.setup(canvas)` 后 `lottie.loadAnimation({ loop, autoplay, animationData, rendererSettings: { context } })`
- 仅支持 `animationData`（本地数据）或 `path`（网络地址，走 wx.request）

> 注意：本库在模块加载时会做 `XMLHttpRequest = polyfill` 全局赋值并读取 `wx.getSystemInfoSync()`，
> 属于正常初始化逻辑，无需干预。
