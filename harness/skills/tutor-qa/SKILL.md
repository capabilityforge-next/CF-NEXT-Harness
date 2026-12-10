---
name: tutor-qa
description: Verify, register and try out a lesson pack, then report honestly.
---

# Verify and Hand Over

1. `npm run tutor -- verify <id>`. Fix from the top down; the other checks do not run until `contract` passes.
2. When a check fails, change the pack, not the check. If you think the check itself is wrong, stop and explain.
3. Try a few phrasings the checks do not cover (different word order, another language, an extra unrelated quantity, the reverse question) and look for wrong answers. A wrong answer is worse than one extra question. Add whatever you find to `cases.json`.
4. Once everything passes, run `npm run tutor -- register <id>`, then `npm test`.
5. Walk through it at runtime: hint → expand → follow up by changing one condition → practice. If you can open a browser, look at it 390 px wide. If not, write a script that calls `createHarness` in `web/core/harness.mjs` (`ask`, `explain`, `startPractice`, `submitPractice`), and say that you did not see the interface. The `storage` in `createHarness({ storage })` is an object with `getItem`, `setItem` and `removeItem`; the current session is the one in `getState().sessions` with `id === activeId`. You can copy `open` from `harness/checks/context.mjs`.
6. Report the results as described under "What to Report at Handover" in `AGENTS.md`. Say what you did not do.
