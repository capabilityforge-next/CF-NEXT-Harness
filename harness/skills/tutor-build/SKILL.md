---
name: tutor-build
description: 先写用例,再按数值题模板填课包。
---

# 实现

## 先写 `cases.json`

- `solve`:至少两条,中英文各一;`answer` **自己手算**,写成「数值 单位」,与讲解里显示的一致。
- `clarify`:缺一个条件;单位不对。
- `out-of-scope`:沾边但不该答的问法(同一批关键词,问别的量或别的现象)。

## 再填文件

- `pack.json`:`starter` 是条件完整的一道题。
- `model.mjs`:
  - `keywords` 要窄,只匹配本课题。
  - `outOfScope` 覆盖不回答的问法。
  - `names` 列各语言里这个量的常见写法;模板只认「量名在前、数值在后」。
  - `also` 列**同一单位**的其他写法(如中文单位名)。不要放需要换算的单位;数值相同但名称不同的单位(如 mL 与 cm³)是否接受,由负责人决定。
  - `practice` 的组合要让结果不超过三位小数。
- `i18n.mjs`:删掉 `todo` 辅助函数,每条写六种语言(en, es, zh-Hans, zh-Hant, ja, ko)。
  - `hint` 引导思路,不给结果,也不要出现可能与结果相同的数字。
  - `method` 说清关系和理由,`working` 写代入过程。
  - 追问用的各条要说明缺什么、下一步怎么写。
  - `practicePrompt` 的英文句子是 `oracle.mjs` 的输入,写清哪个数是哪个量。
- `oracle.mjs`:只看英文题干复算。**按来源里的公式重写,不要照抄 `model.mjs`**,按单位或措辞认数,不要只靠出现顺序。
- `lesson.mjs` 不改。觉得非改不可时先说明原因。
