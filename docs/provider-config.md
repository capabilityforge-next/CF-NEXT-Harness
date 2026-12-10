# 在线提供方配置

代码里不写任何模型厂商。在线重排（`--online`）和两步合成试验（`--synthetic`）使用哪些服务，全部由部署方的 JSON 配置文件决定。默认启动不读取配置，也不发出任何外部请求。

## 环境变量

| 变量 | 作用 |
| --- | --- |
| `CF_NEXT_PROVIDERS_CONFIG` | 配置文件路径。`--online` 未设置时没有可选服务；`--synthetic` 必须设置。 |
| 每个条目的 `keyEnv` | 该服务的密钥，由进程环境注入。服务器读取后立即从自身环境删除。 |
| `CF_NEXT_SYNTHETIC_LIVE=1` | 显式开启两步合成试验。`--synthetic` 和 `tools/synthetic-check.mjs` 都要求。 |
| `CF_NEXT_SYNTHETIC_PROVIDER` | 合成试验使用的条目 `id`。`tools/synthetic-check.mjs` 也接受第二个参数。 |
| `CF_NEXT_ONLINE_MAX_REQUESTS`、`CF_NEXT_ONLINE_MAX_USD` | 在线重排的进程预算，默认 8 次、$0.02，最高 16 次、$0.04。 |
| `CF_NEXT_PRIVATE_HTTPS_ORIGIN` | 可选，私有 HTTPS 反向代理的精确外层 origin。 |

密钥不能写进配置文件、网页、URL、脚本参数或日志。

## 文件格式

```json
{ "version": 1, "providers": [ { "id": "…", "keyEnv": "…", "…": "…" } ] }
```

最多 8 个条目。`id` 和 `keyEnv` 不能重复；同一密钥不会同时用于两个条目。文件不超过 64 KiB，任何一项不合规时服务器拒绝启动并说明是第几个条目。

| 字段 | 要求 |
| --- | --- |
| `id` | 小写字母、数字和连字符，作为服务标识。 |
| `label` | 界面上显示的名称。 |
| `endpoint` | 精确的 HTTPS Chat Completions 地址，不含账号、查询串或片段。 |
| `keyEnv` | 存放密钥的环境变量名（大写）。 |
| `keyPattern` | 可选，以 `^` 开头、`$` 结尾的正则，用来拒绝填错服务的密钥。 |
| `model` | 请求里发送的模型名。 |
| `resolvedModels` | 允许的返回模型名（小写）。不在列表里的回复被拒绝。 |
| `route` | 路由说明，写入结果记录。 |
| `retention` | `provider-policy`（按服务条款处理）或 `may-retain-and-train`（可能保留并用于训练），界面据此显示提示。 |
| `promptPerMillionUsd`、`outputPerMillionUsd` | 每百万 token 价格，用于预扣预算。单次最高预留不得超过 $0.04。 |
| `maxTokens` | 单次输出上限。 |
| `responseFormat` | `json_object`、`json_schema`（使用应用固定的 schema）或 `none`。 |
| `requestExtras` | 附加到请求体的字段，不超过 1 KiB，不能覆盖 `model`、`messages`、`max_tokens`、`stream`、`response_format`。 |
| `headers` | 附加请求头，不能设置授权、内容类型等由服务器管理的头。 |
| `costField` | `estimated`（按价格估算）或 `reported`（要求回复 `usage.cost`，且不得超过按价格算出的上限）。 |
| `checks` | 可选的回复检查：`upstreamProvider`（回复的 `provider` 必须一致）、`rejectByok`、`rejectReasoningContent`、`rejectResponseHeaders`（出现这些响应头即拒绝）。 |
| `disclosure` | 可选，按界面语言（`en`、`es`、`zh-Hans`、`zh-Hant`、`ja`、`ko`）给出的处理说明；缺省时按 `retention` 显示通用文字。 |

浏览器从 `GET /api/tutor/focus` 取得同样的公开描述（不含 `keyEnv`、`keyPattern`），按同一规则生成请求预览。服务器重新生成请求体并核对预览的 SHA-256，配置的字段不会被浏览器改动。

## 示例

`config/examples/` 下的文件是可直接使用的示例，自动测试会校验它们：

- `deepseek.json`：DeepSeek 官方接口，非思考 JSON 模式。
- `openrouter.json`：OpenRouter，固定 Liquid 路由和价格上限，要求服务回报费用并拒绝 BYOK 与缓存命中。
- `deepseek-and-openrouter.json`：两者同时提供。

示例里的价格和模型名记录的是 2026 年 11 月核对时的值。使用前请按服务当前公布的信息复核。

```sh
# 在线重排
CF_NEXT_PROVIDERS_CONFIG=config/examples/deepseek.json DEEPSEEK_API_KEY=… npm run start:online

# 两步合成试验（另开终端运行 synthetic-check，第一个参数为端口）
CF_NEXT_SYNTHETIC_LIVE=1 CF_NEXT_PROVIDERS_CONFIG=config/examples/openrouter.json \
  CF_NEXT_SYNTHETIC_PROVIDER=openrouter OPENROUTER_API_KEY=… node tools/serve.mjs --synthetic --port 4173
CF_NEXT_SYNTHETIC_LIVE=1 node tools/synthetic-check.mjs 4173 openrouter
```

实际使用时请从进程环境或密钥管理工具注入密钥，不要像上面这样写在命令行历史里。

## 复核

```sh
node --test tests/provider-config.test.mjs tests/online-focus.test.mjs \
  tests/provider-synthetic-json-object.test.mjs tests/provider-synthetic-json-schema.test.mjs
```

测试只使用 `tests/fixtures/providers.mjs` 里的两个虚构服务（`.invalid` 域名），不会访问真实服务。`tests/provider-config.test.mjs` 还会检查 `server/`、`web/`、`tools/`、`tests/` 里没有出现厂商名。
