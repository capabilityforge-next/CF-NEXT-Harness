# 手机浏览器与断网边界

当前集成验证机是 Apple Silicon 测试机（32 GiB），浏览器是桌面 Chromium。窄屏截图和窗口测试只证明桌面浏览器相应尺寸。当前没有设备级 Safari／Android Chrome 验收结果。

| 能力 | 官方可核边界 | CF NEXT 决策 |
| --- | --- | --- |
| iPhone Safari | WebKit 在 Safari 26 发布 WebGPU。WASM 也由 WebKit 支持。硬件、系统版本、GPU adapter 结果和内存退出需要逐机验收。 [WebKit Safari 26](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/) | 本地 OCR 用 WASM 并在本文档所列测试机 Chromium 实测。移动端小模型和 WebGPU 暂未纳入交付。 |
| Android Chrome | Chrome 121 先在 Android 12+、Qualcomm／ARM GPU 设备开放 WebGPU。浏览器版本和实际设备状态仍影响 adapter 返回。 [Chrome WebGPU](https://developer.chrome.com/docs/web-platform/webgpu/overview) | 无 WebGPU 时不阻断六科、图表和可编辑题面。模型与 GPU 能力独立。 |
| 系统模型 | Apple Foundation Models 提供 Swift API。Android AICore 及 ML Kit Gemini Nano Prompt 是原生 SDK。Chrome 网页的 Prompt API 官方页面仍列明 Android／iOS 不适用。 [Apple](https://developer.apple.com/foundation-models-framework/) · [Android](https://developer.android.com/ai/gemini-nano) · [Chrome Prompt API](https://developer.chrome.com/docs/ai/prompt-api) | 无系统模型入口或原生桥接依赖。不能把手机系统自带 AI 当作网页模型。 |
| 缓存与回收 | WebKit 为浏览器／独立主屏幕应用报告上限，常见为单源不超过总磁盘 60%，浏览器总配额不超过 80%。Chrome 等有类似但不同规则。低空间、长时间未访问和工作进程退出都可能打断。 [WebKit 存储政策](https://webkit.org/blog/14403/updates-to-storage-policy/) · [Chrome 存储](https://web.dev/articles/storage-for-the-web) · [生命周期](https://developer.chrome.com/docs/web-platform/page-lifecycle-api) | 应用壳版本化缓存，OCR 资产使用时缓存，本地学习状态随操作保存。清除浏览器数据、配额不足、不同端口或域名会影响续学。用户可主动删除本机记录。 |
| 服务侧模型 | 部署方配置的 Chat Completions 服务通过服务器连接。 | 默认学习路径独立于网络模型。管理员配置后，学习者可按次确认发送公开教材卡片标签，由选定模型重排已核讲解。原生桥接有独立验收条件。 [提供者契约](provider-contract.md) |

## 后续移动实际设备证据

至少选一个 iPhone Safari 与一个 Android Chrome，使用内网可信 HTTPS 或独立测试包入口。测首访、添加主屏幕、相机实际拍摄、方向与裁切、OCR 缓存和存储拒绝、断网二开、切后台回收、恢复、键盘及减动效。若重启小模型研究，再用单独的公开可核权重测资源实际字节、启动及首答、逐档上下文、OOM、温升和回收。此阶段未完成浏览器内学生小模型推理测试，上一阶段的候选只用于研究，不是当前首发门槛。

