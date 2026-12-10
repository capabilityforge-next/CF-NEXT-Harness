# pack API v1

课包是现有某一学科下的一个课题。源文件在 `packs/<id>/`,注册后复制到 `web/packs/<id>/`。

## 文件

| 文件 | 内容 | 进应用 |
| --- | --- | --- |
| `pack.json` | `id`(与目录同名)、`skillId`、`version`、`starter`(条件完整的例题) | 生成到 `index.mjs` |
| `requirements.json` | 负责人原话和编号要求;`rule` 类要有来源 | 否 |
| `knowledge.json` | 每条规则的来源、版本、许可 | 否 |
| `cases.json` | `solve`(带手算的 `answer`,如 `200 Pa`)、`clarify`、`out-of-scope` | 否 |
| `model.mjs` | 数量、单位、算式、关键词(数值题模板) | 是 |
| `lesson.mjs` | `detect`、`derive`、`practice` | 是 |
| `i18n.mjs` | 六语文本,含 `title`、`description` | 是 |
| `oracle.mjs` | `solve(英文题干) → 数值`,独立复算 | 否 |

格式见 `schemas/`。`lesson.mjs` 只能导入 `./model.mjs` 和 `./i18n.mjs`,其余 `.mjs` 不能导入任何东西。不用时间、随机源、网络和浏览器存储。静态扫描只防手误,课包代码仍须人工审过。

## 文本行

一行是六个字符串,顺序 `en, es, zh-Hans, zh-Hant, ja, ko`。每条不换行、首尾无空格、最长 700 字符。

## 接口

```js
detect(text) // → boolean
derive({ text, data, settings })
  // → { support: 'supported', hint: 行, answer: [行, …最多 6 条], data? }
  // → { support: 'clarify', ask: 行, data? }
practice(random, { settings })
  // → { key, prompt: 行, hint: 行, explanation: 行, answer: 字符串, grading? }
```

- `text` 是整句,已做全角和减号归一。
- `data` 是本课包上一轮存下的普通对象(序列化后不超过 4000 字符),不要原地修改。
- `random(最小, 最大)` 返回闭区间内的整数。**不是** `Math.random` 那种无参函数。
- `grading` 省略时按文本相等判分;或 `{ kind: 'number', value, units? }`、`{ kind: 'integers', values }`。
- `key` 不含空格和冒号;相同的 `key` 视为同一道题。

## 运行时行为

- 内置课题的识别优先。`detect` 要窄。
- 第一次提问只显示 `hint`,学生选择展开后才显示 `answer`。
- `derive` 抛错或返回格式不对时,学生看到「无法核对」的提问。
- 一句话里读不到任何本题条件,必须返回 `clarify`,不能拿 `data` 再答一遍。
- 只改一个条件、沿用另一个时,这句话里不能还有别的内容;给了 0、负数或两个不同的值时提问。数值题模板已按此实现。
- `knowledge.json` 的 `cite` 会作为参考资料显示在应用的课程来源里。
- v1 不支持图示、选择题、学生试算反馈和联网重排。
