# CF NEXT Harness · 维护与复验

版本 0.1.0，首个开源版本，源自内部候选 0.1.0(变化见 [CHANGELOG](../CHANGELOG.md))。重新导入照片会打开选区核对页，关闭该页可继续已保存的题。确认新选区后，原题印字需重新核对。展开「查看原图」，只填图中能看清的印字与单位，再点「确认原图印字」。像素仅留在当前标签页。询问明确边名时，大小写和端点书写顺序等价。最低需要 Node.js 22。解压后可以离线启动，随包有课包和 OCR 资源，启动过程中无需安装 npm 依赖、账号或密钥。

## 运行和验证

1. 在 ZIP 所在目录用旁边的 SHA-256 文件核对，随后在新的空目录解压。macOS 在解压目录运行 ./START.command，或运行下方 Node 命令。使用之前一直用的地址和浏览器容器可续用历史。
2. 在浏览器打开命令输出的地址。英文首开后可选 Español、简体中文、繁體中文、日本語、한국어。先体验数学例题，或在物理输入自制的小题。可在「离线与安装」看各项就绪状态。
3. 对照中文产品设计走一遍从输入、核对、提示、改条件到独立练习的链路。点回首页再「继续上次」，确认读数。拍题时分别核对题号、选区、OCR 或手输文字、图形条件。改裁框后只能为同一道题找回手输稿，图形要对新选区重新核对。按 [OCR 说明](ocr-intake.md) 验证。照片需要回看时可在当次会话展开，冷重开可看到已核文本，像素可再导入核对。
4. 源码 ZIP 可执行 npm test 和本地 OCR 资源校验。运行 ZIP 用于直接使用。不要让本机浏览器回归脚本唤起日常使用的 Chrome，请使用独立的浏览器配置或隔离环境。

几何复验用两张相同的合成直角三角形，直角边是 9 和 40 cm。一张斜边留白，另一张同位置印有 41 cm。分别实跑 OCR 和确认。从确认页回到学习后，两张先问「原图在斜边旁印了什么数值？」都应提示核对。只在有印字的原图单独确认 41 cm，再冷重开。留白图仍需查图，另一张引用已确认的印字。两张问「请计算斜边长度」都应显示由两条直角边推得 √1681 = 41 cm。新选区确认后重新核对印字。

接着通过「重新导入照片」选一张题面相同、数字仅印在邻边区域的图。选区核对页须先显示。先关闭核对页，检查原课仍能回读原先的确认。再重导并确认选区，检查新来源的斜边印字需另行核对，计算结果仍有推导。对已确认照片，试问小写邻边旁的印字，即使问题提到靠近斜边也应先核对邻边。小写斜边名仍可查已确认的斜边印字。

在 ZIP 和校验文件所在目录核对，并解压到新目录。

```sh
shasum -a 256 -c cf-next-harness-0.1.0-runtime.zip.sha256 &&
  unpack_dir=$(mktemp -d ./cf-next-unpack.XXXXXX) &&
  unzip -q cf-next-harness-0.1.0-runtime.zip -d "$unpack_dir" &&
  cd "$unpack_dir/cf-next-harness-0.1.0"
```

在刚解压的应用目录启动。

```sh
node --version
./START.command
```

也可在同目录单独用 `node tools/serve.mjs --port 8874` 启动。遇到端口占用时，先读启动器给出的版本与入口提示。

日常地址为 http://127.0.0.1:8874/。需要独立测试时在明确空闲端口使用 ./START.command --qa 空闲端口。改端口、协议、域名或浏览器存储容器会打开独立学习历史。升级和回滚要在同一入口替换完整包，再等应用壳缓存就绪。

## 目录和配置

| 目录 | 主要责任 |
| --- | --- |
| START.command、tools/serve.mjs、tools/shell.mjs、tools/export-static.mjs | 回环启动、内容校验和离线应用壳，也可单独生成仅静态站点。 |
| web/index.html、web/app.mjs、web/study-workspace.css、web/styles.css | 应用交互、手机样式、六科进入、卷面编辑、反馈与续学。 |
| web/core | 学习会话、题面来源、原图与当前状态、追问路由和核验范围。 |
| web/skills、web/i18n | 固定学科与本机计算、课包、文字与读屏翻译。 |
| web/ocr、web/assets/ocr | 拍题输入、题号候选、图形证据和离线 OCR。 |
| web/scene | 校验场景数据、图板、分步演示和文字等价信息。 |
| web/durable-storage.mjs、web/pwa.mjs、web/sw.js | IndexedDB 和恢复、浏览器安装状态、离线和更新。 |
| web/engine、server | 模型设置、模拟连接、重排契约、可选的受控服务端集成。 |
| docs、tests、tools | 产品与维护说明、源码版的合成回归、打包与资源核对。 |

## 接口和启用方式

浏览器学习使用本机课包。下表用于验收入口或接手适配。接口语义按 Node 运行模式区分，默认启用本机能力。静态导出只有版本标记和静态资源。

| 方法和路径 | 语义与启用模式 | 对应实现 |
| --- | --- | --- |
| GET /.well-known/cf-next-harness | 所有模式均提供 app、version、revision、mode，用来确认监听地址对应的版本。 | tools/serve.mjs、tools/shell.mjs |
| GET /api/tutor | 所有模式均返回兼容契约状态。默认返回 unavailable，显式 --contract 返回 isMock。 | server/tutor-handler.mjs、web/engine/protocol.mjs |
| POST /api/tutor | 仅 --contract 接受同源版本信封并返回固定教学卡序号。默认及其它模式返回 503。 | server/tutor-handler.mjs、web/core/provider.mjs |
| GET /api/tutor/focus | 返回重排能力、提供方及预算。默认返回未配置且无提供方，已配置的线上提供方和测试注入的本机替身分别报告各自能力。 | server/tutor-handler.mjs、server/online-focus.mjs、web/engine/online-protocol.mjs |
| POST /api/tutor/focus | 前端预览并显式同意后，按固定协议在已核的教学卡中选择重点。默认关闭。--online 开启 CF_NEXT_PROVIDERS_CONFIG 中配置的提供方；自动回归用注入的本机替身。 | server/online-focus.mjs、web/online-ui.mjs、web/engine/online-provider.mjs |
| POST /api/tutor/model-session | 同源模拟支持 connect、focus、disconnect。connect 返回模拟目录、项目推荐及临时会话，focus 选择预审卡。任一常规启动都可用示例键，使用固定模拟目录和响应，不产生真实供应商请求。所选模拟会话只在内存存续。 | server/model-session.mjs、web/model-setup.mjs、web/engine/model-session-protocol.mjs |
| POST /api/tutor/synthetic | 专用于显式开启的回环运维试验。固定合成题 ID、顺序和调用次数，不接浏览器题图/会话；--synthetic 要求 CF_NEXT_SYNTHETIC_LIVE=1、配置文件和 CF_NEXT_SYNTHETIC_PROVIDER，密钥由进程环境注入。工作台日常学习不需要此路由。 | server/tutor-handler.mjs、server/line-fixtures.mjs、server/synthetic-line.mjs、server/provider-config.mjs |

## 部署、诊断与回滚

[部署与恢复](deployment.zh-CN.md) 给出两条可执行路径。默认用本机 Node；仅静态方式先运行导出工具生成完整的 HTTPS 站点目录。它保留本机学习，不提供同源模型模拟。两个方式均须保持学习者使用的协议、域名、端口及浏览器容器。回滚沿用同一来源，切回上一个完整包，保留本地记录。

默认模型未连接。测试预设只将示例值交给同源本机模拟，不转发给提供方。真实服务的凭据只通过进程环境注入。照片、确认题面、历史和年龄信息留在本机。 [模型设置与边界](model-onboarding.md)

## 验收边界

本机证据采用桌面 Chromium 的 320/390 CSS 视口、本机合成题和确定性 OCR。正式 Android/iPhone 的安装、相机/相册、输入法、安全区、后台回收及系统减动效，需要按设备手册实机确认。真实模型服务未在此轮验收。自然英文文字几何、任意 CEFR A1 动词、B1 短文和 JLPT N5/N4 输入均可能超出本机课包。界面保留来源和澄清入口。当前候选的版本和包 SHA 以发布说明为准。
