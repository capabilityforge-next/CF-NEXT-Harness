<div align="center">

[English](README.md) · 简体中文

<img src="web/icon.svg" width="96" height="96" alt="CF NEXT Harness 图标">

<h1>CF NEXT Harness</h1>

<p><strong>离线优先的学习工作台，也是一套用 AI 制作新课题的 harness。</strong></p>

<p>先看提示，跟着步骤想明白，再自己做一道。</p>

![版本 0.1.0](https://img.shields.io/badge/version-0.1.0-243f86?style=flat) ![Node.js 22 或更新](https://img.shields.io/badge/Node.js-22%2B-339933?style=flat&logo=nodedotjs&logoColor=white) ![无 npm 依赖](https://img.shields.io/badge/npm%20dependencies-0-1d6b55?style=flat) ![离线优先](https://img.shields.io/badge/offline-first-b7791f?style=flat) [![Apache-2.0 许可](https://img.shields.io/badge/License-Apache--2.0-57534E?style=flat)](LICENSE)

[边做边学](#边做边学) · [覆盖学科](#覆盖学科) · [快速开始](#快速开始) · [制作自己的课题](#制作自己的课题) · [目录结构](#目录结构) · [路线图](#路线图)

</div>

## 边做边学

**从自己的题开始，打字或拍照都行。结果先在本机核对，再给你看。**

- 💡 **先给提示：** 自己想一步，再展开讲解。
- ✅ **本机核对：** 条件不全时先问清楚，不猜。
- 📈 **图跟着追问变：** 改斜率、改系数，同一张图原地更新。
- 🔁 **独立练习：** 换一道新题，作答后给反馈。
- 🔒 **数据留在本机：** 不要账号和密钥，照片和记录只在浏览器里。

<table>
<tr>
<td width="33%" valign="top">
<img src="docs/readme/math.zh-CN.png" width="100%" alt="y = 2x + 1 的函数图，标出 x = 4 处的点"><br>
<b>数学 → 一次函数</b><br>
在同一张图上读<strong>斜率、截距和函数值</strong>。
</td>
<td width="33%" valign="top">
<img src="docs/readme/chemistry.zh-CN.png" width="100%" alt="2 H2 + O2 → 2 H2O 反应前后的原子数"><br>
<b>化学 → 配平</b><br>
调整系数，看两边的<strong>原子数</strong>。
</td>
<td width="33%" valign="top">
<img src="docs/readme/physics.zh-CN.png" width="100%" alt="54 克、20 毫升的密度讲解"><br>
<b>物理 → 密度</b><br>
用 harness 做出的课包：<strong>ρ = m / V</strong>，附出处。
</td>
</tr>
</table>

## 覆盖学科

<table>
<tr>
<td width="33%" valign="top">📐 <strong>数学</strong><br>一次关系、正比例、交点、勾股定理</td>
<td width="33%" valign="top">🚀 <strong>物理</strong><br>匀速与分段运动、由质量和体积求密度</td>
<td width="33%" valign="top">⚗️ <strong>化学</strong><br>原子计数与守恒、配平</td>
</tr>
<tr>
<td valign="top">🔬 <strong>科学</strong><br>证据与变量、简化遗传模型</td>
<td valign="top">🔤 <strong>英语</strong><br>部分 CEFR A1–B1 阅读和语法任务</td>
<td valign="top">🗾 <strong>日语</strong><br>假名、助词和部分 JLPT N5–N4 阅读</td>
</tr>
</table>

界面支持 English、Español、简体中文、繁體中文、日本語、한국어，首次打开默认英语。覆盖范围有意收得窄：超出范围时会直接说明并追问。密度课题的非英语文案还没有请母语者复核。详见 [六科学习旅程](docs/learning-journeys-1.3.1.md) · [学习行为说明](docs/behaviour-notes.zh-CN.md) · [拍题支持范围](docs/ocr-intake.md)。

## 使用流程

| 步骤 | 做什么 |
| --- | --- |
| 1. 提问 | 输入题目，或拍照。浏览器本地识别印刷英文和横排日文。 |
| 2. 核对 | 确认题面文字和图中条件。 |
| 3. 弄懂 | 看提示，展开步骤，追问时同一张图更新。 |
| 4. 练习 | 自己做一道变式题。 |
| 5. 续学 | 已确认的题和进度保存在当前浏览器。 |

## 快速开始

需要 Node.js 22 或更新版本。项目没有第三方 npm 依赖，不用安装。

```sh
npm start
```

打开终端打印的地址（`http://127.0.0.1:8787/`）。macOS 和 Linux 上也可以运行 `./START.command`，端口固定为 8874。

<details>
<summary>端口、学习记录、升级和手机访问</summary>

- 服务只监听 `127.0.0.1`。
- 学习记录按浏览器和地址分别保存，请固定使用同一个入口。其它端口、`localhost` 地址和独立浏览器容器各存各的。
- 升级或回滚时，退出自己先前开启的启动窗口，再从目标版本启动，沿用原地址和同一浏览器。
- 临时测试可用 `./START.command --qa <空闲端口>`，不占用日常端口。
- 手机通过自己部署的 HTTPS 地址访问。只做静态托管时，运行 `node tools/export-static.mjs ../cf-next-static-0.1.0`，在 HTTPS 站点根路径提供输出目录。
- 安装到主屏幕后，先联网打开一次，等设备设置显示离线就绪。iPhone 和 iPad 上 Safari 与主屏幕 App 分开存储。

见 [部署与恢复](docs/deployment.zh-CN.md) · [手机安装与复验](docs/pwa-device-acceptance.md)。

</details>

## 制作自己的课题

harness 把一个课题做成**课包**，检查通过才能装进应用。它按「由 AI 编码助手执行」来设计：用助手打开本仓库，让它从 [AGENTS.md](AGENTS.md) 开始，然后说你想教什么。

> 加一个物理课题：给出质量和体积，求密度。

```mermaid
flowchart LR
  A[说出课题] --> B[确认范围] --> C[记录来源] --> D[写用例] --> E[制作] --> F{verify}
  F -- 不通过 --> E
  F -- 通过 --> G[register]
```

```sh
npm run tutor -- init <id> --subject physics   # 在 packs/<id>/ 生成模板
npm run tutor -- spec-check <id>               # 要求、来源、用例是否对得上
npm run tutor -- verify <id>                   # 运行全部检查
npm run tutor -- register <id>                 # 装进应用
npm run tutor -- unregister <id>               # 撤下，源文件保留
```

| 检查 | 查什么 |
| --- | --- |
| `contract` | 文件齐全且合规，没有未填项 |
| `spec` | 每条要求有用例，规则类有来源 |
| `routing` | 本课题的题能到达，别的题不会被接走 |
| `clarify` | 缺条件或超范围时提问 |
| `grading` | 对照手算例题，另用独立算法复算 200 个种子的变式 |
| `no-leak` | 提示里没有答案 |
| `determinism` | 同样的输入得到同样的结果 |

**检查通过不代表讲得对、讲得好。** 公式、来源和措辞仍要人来审。目前只有一个模板（两个已知量求一个结果的数值题），课包还不支持图解。详见 [harness 说明](harness/README.md) · [pack API](harness/kits/pack-api.md)。

## 目录结构

| 路径 | 内容 |
| --- | --- |
| [`web/`](web/) | PWA 应用：课程、图解、浏览器内 OCR、离线支持 |
| [`server/`](server/) | 本机服务的可选联网功能 |
| [`harness/`](harness/README.md) | `tutor` 命令、schema、模板、检查项和助手技能 |
| [`packs/`](packs/) | 课包源文件 |
| [`tools/`](tools/) | 启动、静态导出、打包和浏览器验证 |
| [`docs/`](docs/) | 设计、部署和验收文档 |

先读 [维护与复验](docs/MAINTAINING.zh-CN.md) · [产品设计](docs/PRODUCT-DESIGN.zh-CN.md) · [固定学科与课题扩展](docs/subject-extension.md)。

## 可选的联网讲解重排

联网模式默认**关闭**，需部署方开启，代码里不内置任何厂商。讲解在本机核验后，学习者可以预览完整请求并逐次确认发送。部署方配置的一个服务从已核讲解中挑选先显示哪一段，答案和图仍由本机校验；失败、超时或断网时继续用本地内容。

```sh
CF_NEXT_PROVIDERS_CONFIG=config/examples/deepseek.json DEEPSEEK_API_KEY=… npm run start:online
```

密钥请由密钥管理器注入，不要写进命令历史。发出的只有公开学科、课题、阶段和候选段落标签；提问原文、照片、历史和年龄资料留在本机，已标记未成年人的个人提问不提供该选项。见 [在线契约与隐私](docs/provider-contract.md) · [提供方配置](docs/provider-config.md) · [学习模型设置](docs/model-onboarding.md)。

## 测试与平台

```sh
npm test
```

<details>
<summary>浏览器测试和端到端验证</summary>

浏览器测试驱动真实的 Chrome 或 Chromium，会在 macOS、Linux、Windows 的常见位置查找，也可用 `CHROME_PATH` 指定。请在独立环境运行，不要占用日常浏览器。

```sh
CF_NEXT_TEST_SCENES_IN_CHROME=1 CF_NEXT_TEST_READINESS_IN_CHROME=1 CF_NEXT_TEST_TEACHING_STEPS_IN_CHROME=1 npm test
```

`package.json` 里的 `verify:*` 脚本覆盖 PWA 安装、离线、升级回滚、手机布局和课程范围，结果写到 `artifacts/`。`verify:online` 使用本机契约传输，不调用真实提供方。

</details>

| 范围 | 现状 |
| --- | --- |
| 本机服务 | 在 macOS 验证过。CI 在 Linux 上用 Node.js 22 和 24 运行测试，包括 Chrome 浏览器测试。Windows 未验证。 |
| `START.command` | macOS 和 Linux。Windows 用 `node tools/serve.mjs --port 8874`。 |
| 学习设备 | 用桌面 Chromium 的手机尺寸验证过。Android 和 iPhone 真机仍需[人工复验](docs/pwa-device-acceptance.md)。 |

## 路线图

以下是计划，尚未实现：

- 在数值题之外增加阅读理解模板。
- 更多检查：追问、六种语言、浏览器流程、未见过的题。
- 人工评审和盲测学习的流程。
- 真机验收和母语者复核。

## 参与贡献

见 [CONTRIBUTING](CONTRIBUTING.md) 和 [行为准则](CODE_OF_CONDUCT.md)。安全问题请按 [SECURITY](SECURITY.md) 私下报告。版本变化见 [CHANGELOG](CHANGELOG.md)。

## 许可

源码和原创教学内容使用 [Apache-2.0](LICENSE)，另见 [NOTICE](NOTICE)。随包的 OCR 引擎和语言数据有各自的授权，见 [第三方许可](docs/DEPENDENCIES.md)。本版源自内部候选版本 1.5.0-rc.89。
