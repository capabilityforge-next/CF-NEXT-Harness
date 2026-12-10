# OpenRouter 合成验收与费用

本文保留早期免费路由的合同与实测历史。后续低价路由已完成真实双轮验证，见 [两家真实对照](provider-live-acceptance.md)。当时 OpenRouter 写在代码里；现在端点、路由和价格上限改由配置文件提供，示例见 `config/examples/openrouter.json` 和 [在线提供方配置](provider-config.md)。下文的 200 token 上限等参数是当时的设置。

目录核查日期为 2026 年 11 月 21 日。读取了 OpenRouter 公共模型与端点目录，未请求生成。

| 项目 | 实测时核到的配置 |
| --- | --- |
| 模型 | `liquid/lfm-3-1.7b:free`，1.7B 文字模型。输入文本、输出文本，端点列出 `response_format`、`structured_outputs`、`max_tokens`。 |
| 精确路由 | `liquid`，目录显示 `Liquid / liquid/lfm-3-1.7b-20261106:free`。HTTP 只指向 `https://openrouter.ai/api/v1/chat/completions`。 |
| 费率 | 公开端点的提示与补全价格均为 **US$0／百万 token**。首轮仅两次，每次上限 200 补全 token。请求同时限定相应单价和每次请求费为 0。预计总上限 US$0，实际费用与 token 尚未实测。 |
| 数据 | Liquid 的免费路由页面注明可能保留数据或用于训练。该路由只允许本仓库两条固定的虚构代数请求，第二轮携带第一轮已验算的结构。正常学习绝不走该接口。账户自己的数据政策若拒绝此条路由，测试停止。 |
| 账户与授权 | 默认启动无需凭据。实测时通过进程环境向隔离的测试进程注入配置条目 `keyEnv` 指定的密钥（示例为 `OPENROUTER_API_KEY`）。 |

数据和单价按官方目录及端点可见信息确认。免费路由的可达性、请求速率及项目资格可能变化。启用前重查同一端点费率。服务端使用 `provider.only` 固定路由、`allow_fallbacks:false`、`require_parameters:true` 和三项零价上限。尽量使用明确的共享免费容量，避免账户设置的 BYOK 计费。拒绝任何有费用或 BYOK 标记的结果。收到 401、402、404 或 429 时结束，不重试或切换付费路由。 [模型页](https://openrouter.ai/liquid/lfm-3-1.7b:free) · [端点与价格](https://openrouter.ai/api/v1/models/liquid/lfm-3-1.7b:free/endpoints) · [路由参数](https://openrouter.ai/docs/guides/routing/provider-selection) · [Chat Completions](https://openrouter.ai/docs/api/api-reference/chat/create-a-chat-completion) · [结构化输出](https://openrouter.ai/docs/guides/features/structured-outputs)

## 本批实测与诊断

首轮用数字 `0` 传 `provider.max_price.prompt`、`completion` 和 `request`，收到 HTTP 400，耗时 666 ms。OpenAPI 中的 `ChatRequest` 引用 `ProviderPreferences`，三个字段类型均为字符串。修正为 `"0"` 后，本地结构检查及 50 项回归通过。真实复测只修改这三项的序列化类型，保留同一模型、固定路由、200 token 上限、严格 JSON Schema 和禁用备选。 [官方 OpenAPI](https://openrouter.ai/openapi.yaml)

复测仍收到 HTTP 400，耗时 732 ms。脱敏响应指出 `reasoning` 字段，现有记录无法细分到具体子字段或取值。上游未返回可校验的场景，实际费用和用量也未取得。该批两次生成请求已用完。下一批最低成本对照是保持现有价格和路由限制，只省略可选的 `reasoning` 配置，再检查首轮。

## 启动完整双轮试验

服务进程从运行环境获取密钥。浏览器、项目文件、脚本参数、响应与日志均保持无密钥。无需为本测试写环境文件。

~~~sh
CF_NEXT_SYNTHETIC_LIVE=1 CF_NEXT_PROVIDERS_CONFIG=config/examples/openrouter.json \
  CF_NEXT_SYNTHETIC_PROVIDER=openrouter node tools/serve.mjs --synthetic
# 另一个本机终端，只向上面的本机进程发两条固定合成请求
CF_NEXT_SYNTHETIC_LIVE=1 node tools/synthetic-check.mjs 8787 openrouter
~~~

第一轮应返回 `y=2x+1`，`x=4` 时 `y=9`。第二轮在保持截距的条件下改斜率为 `−0.5`，应得 `y=−1`。验收记录包含模型 ID、固定路由、两次正确的结构化结果、耗时、返回的用量及明确的零费用。两次后本服务进程结束试验序列。超时、费用未知或非零、不可达、缺结构或数值错误都计失败。
 
这条文字路由支持首轮必需输入输出。题图本地识别和人工修正已独立验证。若今后单独需要对照视觉识别，可以先重新查 `inclusionai/ling-3.2-flash:free` 与其 `antdigital/fp8` 端点的图像输入、结构化输出和费率，获得新增合成图片试验许可后开发及实测。当前服务没有上游文件上传路径。

