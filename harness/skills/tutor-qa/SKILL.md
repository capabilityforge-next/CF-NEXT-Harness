---
name: tutor-qa
description: 验证、注册、实测课包并如实交付。
---

# 验证与交付

1. `npm run tutor -- verify <id>`。从上往下修;`contract` 不过时其余检查不运行。
2. 失败时改课包,不改检查项。认为检查本身错了,停下来说明。
3. 自己再试几句检查项没覆盖的说法(换语序、换语言、多给一个无关的量、问相反方向),看是否有错答。错答比多问一句严重。把发现的问题补成 `cases.json` 用例。
4. 全部通过后 `npm run tutor -- register <id>`,再跑 `npm test`。
5. 在运行时走一遍:提示 → 展开 → 改一个条件追问 → 练习。能开浏览器就在 390 px 宽下看,不能就写脚本调用 `web/core/harness.mjs` 的 `createHarness`(`ask`、`explain`、`startPractice`、`submitPractice`),并注明没看界面。`createHarness({ storage })` 的 `storage` 是带 `getItem`、`setItem`、`removeItem` 的对象;当前会话是 `getState().sessions` 里 `id === activeId` 的那个。可照抄 `harness/checks/context.mjs` 的 `open`。
6. 按 `AGENTS.md` 的「交付时说清楚」写结果。没做的写没做。
