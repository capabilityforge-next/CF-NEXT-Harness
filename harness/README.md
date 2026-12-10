# Tutor Harness

Build a "lesson pack" in fixed steps, and install it into the workbench once it passes the checks. The interface is described in [pack API](kits/pack-api.md).
There is currently one template, for numeric questions (two known quantities, one result). The pilot pack is `packs/density/`. AI coding assistants should start from [AGENTS.md](../AGENTS.md) at the repository root.

You need Node.js 22 or later and no third-party dependencies. Run these from the repository root.

```sh
npm run tutor -- init <id> --subject physics     # scaffold packs/<id>/
npm run tutor -- spec-check <id>                 # requirements, sources and cases agree
npm run tutor -- verify <id>                     # all checks; writes packs/<id>/qa/verification.json
npm run tutor -- verify <id> --only grading      # one check; writes qa/subsets/
npm run tutor -- register <id>                   # install into web/packs/
npm run tutor -- unregister <id>                 # remove from the app, keeping the source
```

## Steps

1. Put the requester's own words and the requirements in `requirements.json`, and ask them to confirm the scope.
2. Record sources and licenses in `knowledge.json`. Do not write rules from memory.
3. Write `cases.json` first, working out the answers to the positive cases by hand.
4. Fill in `model.mjs`, `i18n.mjs` and `oracle.mjs`; `lesson.mjs` usually needs no change.
5. Run `verify` and fix until it passes.
6. Run `register` and `npm test`, then go through hint, explanation, follow-up and practice in the workbench.

## Checks

| Name | What it looks at |
| --- | --- |
| `contract` | All files present and matching the schemas, no TODOs, nothing forbidden used |
| `spec` | Every requirement has a case; rules have a source |
| `routing` | The pack's questions reach it; built-in examples and unrelated sentences are not taken over |
| `clarify` | Missing conditions, out-of-scope questions and unrelated follow-ups lead to a question |
| `grading` | Cases match the hand-worked answers; variants from 200 seeds are recomputed with `oracle.mjs` |
| `no-leak` | The hint has no answer; at runtime the answer appears only after the hint is expanded |
| `determinism` | Same input, same result, and input data is not modified |

Passing the checks does not mean the lesson is right or teaches well. A person has to check that the formula and source are correct, review the wording in six languages, and confirm that `oracle.mjs` really was written independently.

## What the Checks Cannot Catch

- Traps inside a complete question. Refusals depend on the word lists in `model.mjs`, which cannot be exhaustive. Cases such as changes of state, mixtures and containers have to be added to the lists and the cases one by one.
- An explanation that says the opposite, a hint that points the wrong way, or a wrong translation.
- A made-up source: the check only sees that the field is filled in.
