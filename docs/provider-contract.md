# CF NEXT 模型提供者契约

学生工作台以本地、可审核的学科 Skill、知识库、练习判定和绘图组件作为学习主链。提供者失效、缺失或断网时，已安装的学习内容仍可用。工作台负责会话、学科上下文、练习、数据保存和场景执行。提供者只提出受限的教学建议。

## 浏览器接口

| 方法 | 契约 |
| --- | --- |
| availability({signal?}) | 返回版本、status、prepared、model、backend 和可选原因。诊断只读取同源 GET /api/tutor。 |
| prepare({signal?}) | 当前与 availability 相同。 |
| generate(request, {signal?}) | 接受 cfnext.provider.v1、messages、maxTokens 和可选 context。消息只有 role 与纯文本 content，限 10 条、合计 7,000 字符，输出上限 384 token。 |
| release() | 取消由当前同源客户端发起的请求。 |

常规生成通过纯文本结果携带 cfnext.tutor-proposal.v1 结构。工作台校验 focus 索引及允许的 scenePatch，文字和知识来源由工作台拥有。未经核准的输出不进入图形运行时。模型响应质量、权限和输入数据处理要单独验收。

| 模式 | 学生工作台 | 验收来源 |
| --- | --- | --- |
| disabled（默认） | 学习链路使用本地内容。提供者返回 unavailable。 | 本地内容和确定性程序。 |
| mock（--contract） | 同源客户端可发送仅含版本的契约信封。回复明确标有 mock。 | 注入的固定契约回复，不代表模型推理。 |
| synthetic（独立试验） | 学生工作台提供者仍返回 unavailable。 | 独立回环进程使用配置中的一个服务，每次只运行固定的两步合成图形。 |
| online（--online） | 先显示本地核对过的讲解。学生主动预览并确认后，选中的服务可从公开卡片中挑一张优先展示。 | 实际 HTTPS 连接标记为 live。程序化注入的测试传输标记为 contract。 |
| 端侧语言模型 | 可以实现相同的本地 provider 对象。 | 这版应用没有嵌入语言模型。 |

照片、OCR 文本、输入问题、会话和掌握进度留在本机。独立试验使用两条固定合成文字。浏览器客户端在 mock 模式仅发送版本信封。网关响应禁用缓存。

## 产品内按次在线调整讲解重点

默认 `npm start` 启动本地课包。需要在线辅助时，操作者用 `CF_NEXT_PROVIDERS_CONFIG` 指定提供方配置文件，通过进程环境注入各服务的密钥，再运行 `npm run start:online`。可选择的服务来自同源 `GET /api/tutor/focus`。每个服务的密钥绑定自己的 HTTPS 端点。只有配置有效且有可用密钥的服务才会出现在列表中。配置格式见 [在线提供方配置](provider-config.md)。

有至少两个核对过的讲解段落时，成人可以确认发送当前段落的公开类型和排列选项。已登记为未成年人的个人学习题留在本机，内建课包演示可以单独确认。年龄条件由工作台根据本机档案和这次自述处理，与线上求解分开。

1. `prepareOnlineFocus(providerId, intent)` 生成具体讲解的预览。可选重点为方法、结果和示例。接收方、UTF-8 JSON 请求体和提供者处理规则在发送前可查看。
2. `confirmOnlineFocus(plan, { consent })` 把版本、服务标识、一次性同意类型、封闭的 `packet` 和预览体的 SHA-256 发给同源 `POST /api/tutor/focus`。服务器重新生成并验证预览体，核对同源浏览器的 Origin、同意请求头和各字段。
3. 上游取得教材学科、课题标识、讲解阶段、所选重点和应用固定的卡片类型。原题、个人数字、照片、学龄、课程档案、会话标识及确认类型留在各自本地边界。接收侧只接受 `{"focus":n}`，选项不存在、额外字段、超时、503 或取消时保留已核讲解和图。成功时在同一条讲解中优先显示选中的核对段落，保存提供者和选项编号，图值、上下文、练习及验证流程继续由工作台负责。

每个服务的端点、模型、价格、请求附加字段和回复检查都写在配置里。单次预留按「4,000 输入 token + `maxTokens` 输出 token」与配置价格计算，不得超过 $0.04。`retention` 为 `may-retain-and-train` 的服务，界面会提示可能保留公开卡片请求并用于训练。`costField` 为 `reported` 时记录服务回报的费用，否则按价格估算。

独立进程默认预留不超过 8 次、$0.02。可用 `CF_NEXT_ONLINE_MAX_REQUESTS` 和 `CF_NEXT_ONLINE_MAX_USD` 调整，最高 16 次、$0.04。预算在尝试前预扣，失败也占用一次，同一时间只处理一笔。重启创建新的本机预算；服务账单按其公布费率计算。重定向、自动重试、自动换厂商均关闭。

Node 服务仍只监听回环地址。另行配置的私有 HTTPS 代理可以设置 `CF_NEXT_PRIVATE_HTTPS_ORIGIN` 为精确的外层 HTTPS origin，后端连接使用回环地址与回环 Host，保留真实 Origin，把外部提供的 Forwarded／X-Forwarded 字段剥离。实机访问需要该私有环境。 `node --test tests/online-focus.test.mjs` 可复核请求体、确切预览、预算、异常处理和本地续学，使用本机回环和明确标识的测试传输。

## 两步合成验收

已有对应凭据时，以 `--synthetic` 单独启动回环实例。需要同时设置 `CF_NEXT_SYNTHETIC_LIVE=1`、`CF_NEXT_PROVIDERS_CONFIG` 和 `CF_NEXT_SYNTHETIC_PROVIDER`（配置中的条目 `id`），该条目 `keyEnv` 指定的密钥由此服务端进程读取，只用于该条目端点的授权头。普通启动和契约测试无需凭据。命令示例见 [在线提供方配置](provider-config.md)。

本地 POST /api/tutor/synthetic 只接受 JSON 对象，字段严格为 version=cfnext.provider.v1 和 fixtureId，拒绝带浏览器来源、转发、Cookie、查询字符串或额外字段的请求。两个固定请求依次进行。

1. line-start 绘制 y=2x+1，选中 x=4，验证 y=9。
2. line-follow-up 使用经过第一轮校验的场景作为同一合成会话的前文。仅指定斜率改为 −0.5、保留截距、选中 x=4，验证 y=−1。响应携带 scene 及 patch={m:-0.5,focusX:4}，可提供给同一受限的 line 组件。

每个进程最多接受这两个有序上游请求。首步失败会关闭本次序列。每次上游请求限 1,000 输出 token、4,000 输入 token、2,500 字节请求体、20 秒及 32 KiB 响应。`responseFormat` 为 `json_schema` 时使用固定的严格 schema，否则在系统提示里给出 JSON 示例；配置的 `requestExtras` 和 `headers` 同样附加。缓存、重定向、自动重试和备选供应商均关闭。结果在本地按同一图形 schema 和数学计算复核。CLI 只记录请求的路由、通过检查的返回模型 ID、结构化图、读数、完整响应耗时及计量。配置要求的检查（返回服务、BYOK、思考内容、缓存响应头、回报费用上限）任一不符即中止本次验收。

`node --test tests/provider-synthetic-json-object.test.mjs tests/provider-synthetic-json-schema.test.mjs` 用两个虚构服务离线复核版本契约、上游报文和图形验证。测试用真 loopback HTTP 及明确注入的上游响应检验，启动命令与测试不会自行发真实推理。真实试验的是否执行及结果单独记录，历史实测见 [外部模型实测](provider-live-acceptance.md)。
