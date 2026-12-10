# 教辅 harness

按固定步骤做一个「课包」,检查通过后装进工作台。接口见 [pack API](kits/pack-api.md)。
目前只有数值题模板(两个已知量求一个结果)。试点课包是 `packs/density/`。AI 编码助手从仓库根目录的 [AGENTS.md](../AGENTS.md) 开始。

需要 Node.js 22+,无第三方依赖。在仓库根目录运行。

```sh
npm run tutor -- init <id> --subject physics     # 在 packs/<id>/ 生成模板
npm run tutor -- spec-check <id>                 # 要求、来源、用例是否对得上
npm run tutor -- verify <id>                     # 全部检查,写 packs/<id>/qa/verification.json
npm run tutor -- verify <id> --only grading      # 单项,写 qa/subsets/
npm run tutor -- register <id>                   # 装进 web/packs/
npm run tutor -- unregister <id>                 # 从应用撤下,源文件保留
```

## 步骤

1. 把负责人原话和要求写进 `requirements.json`,请负责人确认范围。
2. 在 `knowledge.json` 记来源和许可。不凭记忆写规则。
3. 先写 `cases.json`:正例的答案手算。
4. 填 `model.mjs`、`i18n.mjs`、`oracle.mjs`;`lesson.mjs` 通常不用改。
5. `verify`,修到通过。
6. `register`,运行 `npm test`,在工作台里走一遍提示、讲解、追问、练习。

## 检查项

| 名称 | 查什么 |
| --- | --- |
| `contract` | 文件齐全、符合 schema、没有 TODO、没用禁止的东西 |
| `spec` | 每条要求有用例;规则类有来源 |
| `routing` | 本课题的题能到达;内置例题和无关的话不会被接走 |
| `clarify` | 缺条件、超范围、无关追问时提问 |
| `grading` | 例题对照手算;200 个种子的变式用 `oracle.mjs` 复算 |
| `no-leak` | 提示里没有答案;在运行时里先提示、展开后才有答案 |
| `determinism` | 同输入同结果,不改传入数据 |

检查通过不代表讲得对、讲得好:公式和来源是否正确、六种语言的措辞、`oracle.mjs` 是否真的独立写成,都要人看。

## 检查挡不住的

- 完整题面里的陷阱。拒答靠 `model.mjs` 的词表,堵不全;例如状态变化、混合物、容器题,要逐条加进词表和用例。
- 讲解写反、提示指错方向、译文错误。
- 编造的来源:检查只看字段是否填了。
