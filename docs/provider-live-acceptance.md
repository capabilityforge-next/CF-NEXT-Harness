# CF NEXT 外部模型实测与默认建议

## 1.0.0 学习工作台

使用测试机的 390 CSS 像素 Chromium 回环入口，向选择的模型提交已核教材的公开卡片标签。浏览器先检查本机算式在 x = 4 得 y = 11，再通过同一会话的两个追问依次得 y = 0 和 y = 9。确认前的取消未发送请求，两次追问保留原 SVG。在线成功后，已核段落重排并标注来源，图和结果仍由本机确定性校验。

| 尝试 | 结果 | 从服务端发起至响应 | 计量 |
| --- | --- | ---: | --- |
| DeepSeek 官方 `deepseek-flash` | 返回 focus=2，产品结构校验通过 | 513 ms | 输入 161、输出 5 token，峰时估算 $0.00005430 |
| OpenRouter `liquid/lfm-3-1.7b`，Liquid 固定路由 | 上游 finish_reason 为 length，界面保留原讲解 | 未取得完整响应 | 结算未知，发起前预留 $0.00052 |
| 同一 OpenRouter 路由单次复测 | 输出空间从 1,000 调为 2,400，返回 focus=2，产品结构校验通过 | 5,137 ms | 输入 144、输出 1,477 token，服务回报 $0.00030692 |

该轮三次请求共预留 $0.0026736。进课堂仍默认本机课包，机器配置联网后在同一工作台按次选择。此次调用只验证合成学习流程和两家的讲解排序能力。 [DeepSeek 定价](https://api-docs.deepseek.com/quick_start/pricing/) · [OpenRouter 固定路由](https://openrouter.ai/api/v1/models/liquid/lfm-3-1.7b/endpoints)

## 早期隔离的两轮文字题对照

2026 年 11 月 21 日，在测试机上用两家官方接口运行同一组合成文字题。每家先用短文本请求检查通路。两轮题由服务端按固定顺序发送，第二轮仅继承首轮已经验算的场景。浏览器另行读取合格场景并使用 CF NEXT 正式绘图组件。

## 默认建议

需要接入外部文字模型时，优先用官方 `deepseek-flash` 的非思考模式。它在本次首个两轮序列中通过，端到端时延低于对照。OpenRouter 保留固定 `liquid` 路由作为可选择的备选。这是单组验证。课程覆盖、普通学习数据的外发规则以及生产接入需要另行验收。`npm start` 仍为本地课包模式。

| 路线与公布版本 | 实测结果 | 两轮端到端耗时 |
| --- | --- | --- |
| `api.deepseek.com`／`deepseek-flash`，公布版本 `DeepSeek-V4.1-Flash-1017` | 最小请求通过，首个两轮均通过。JSON 模式中的结构和数学结果由 CF NEXT 双重验证。 | 454 ms、551 ms |
| `openrouter.ai`／`liquid/lfm-3-1.7b`，`liquid`，目录部署 `liquid/lfm-3-1.7b-20261106` | 最小请求与首轮通过。第一组追问返回 503，显式在同一预算内复验，两轮均通过，收到 `byok: false`。 | 复验 2,708 ms、1,323 ms |

实测图在 `x = 4` 由 `y = 9` 改为 `y = −1`。两家的场景均保持 `b = 1`，把 `m` 改为 `−0.5`。390 px Chromium 中保留同一 SVG、原坐标轴与点节点，移动点并更新读数及数表。浏览器仅读取回环静态资源。

早期 OpenRouter 400 发生在不同的免费请求。新版取消非必需 `reasoning` 扩展，保留字符串价格字段和固定路由，并实测已核定的低价版本。由于模型变体与请求内容均发生变化，早期 400 的唯一原因仍未确定。

## 预算和计量

本批共 8 个生成 POST，HTTP 200 七个、503 一个。OpenRouter 公开价为每百万输入 0.08 美元和输出 0.20 美元，服务给出的四笔成功用量费用合计 **0.00038008 美元**。503 没有取得费用回报。DeepSeek API 返回 token 用量。三笔均无缓存命中，按每百万输入 0.30 美元、输出 1.20 美元的峰时费率估算 **0.00018930 美元**。该日为周六，按官方非峰时费率估算 **0.00009465 美元**，账单金额未复核。 [OpenRouter 端点目录](https://openrouter.ai/api/v1/models/liquid/lfm-3-1.7b/endpoints) · [DeepSeek 定价](https://api-docs.deepseek.com/quick_start/pricing/) · [DeepSeek 用量字段](https://api-docs.deepseek.com/api/create-chat-completion/)

DeepSeek 两轮预算上限按 8,000 输入和 2,000 输出 token 计算为 **0.0048 美元**，以峰时全量未缓存计。两家每轮最多 1,000 输出 token，最小连通请求限 128 输出 token。实际发送固定的短消息并校验使用量。全部 8 次按计划上限估计 **0.0085792 美元**。发送前本地先按完整上下文上限预留预算，已取得用量的请求再结算，503 仍保留未知费用准备金。最终保守占用为 **0.0217409001 美元**，低于批次的 1 美元与 16 次双重限制。

## 本地验收和入口

- `node --test tests/provider-synthetic-json-object.test.mjs tests/provider-synthetic-json-schema.test.mjs` 用两个虚构服务和本地替代响应重验请求、模型、产物和异常。
- `CF_NEXT_TEST_SCENES_IN_CHROME=1 npm test` 运行全套自动化，`npm run verify:browser` 运行六科、拍图确认、断网续学及浏览器主链。
- 本页的两家实测当时写在代码里，现改由配置提供，参数保存在 `config/examples/deepseek.json`、`openrouter.json`。单提供方试验统一为 `--synthetic` 加 `CF_NEXT_SYNTHETIC_PROVIDER`，仅在显式开启的试验进程启用，密钥通过进程环境注入，见 [在线提供方配置](provider-config.md)。
- 普通启动保持离线。照片、身份和课程会话只在浏览器处理。

正式手机硬件、真实题图上传与课程学习质量均未纳入这批合成文本实测。
