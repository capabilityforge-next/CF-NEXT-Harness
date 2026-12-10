# pack API v1

A lesson pack is one topic under an existing subject. Its source is in `packs/<id>/`; registering copies it to `web/packs/<id>/`.

## Files

| File | Contents | Shipped in the app |
| --- | --- | --- |
| `pack.json` | `id` (same as the directory name), `skillId`, `version`, `starter` (an example question with all its conditions) | Generated into `index.mjs` |
| `requirements.json` | The requester's own words and numbered requirements; `rule` requirements need a source | No |
| `knowledge.json` | Source, version and license of every rule | No |
| `cases.json` | `solve` (with a hand-worked `answer`, such as `200 Pa`), `clarify`, `out-of-scope` | No |
| `model.mjs` | Quantities, units, formula and keywords (numeric template) | Yes |
| `lesson.mjs` | `detect`, `derive`, `practice` | Yes |
| `i18n.mjs` | Text in six languages, including `title` and `description` | Yes |
| `oracle.mjs` | `solve(English question) → number`, an independent recalculation | No |

Formats are in `schemas/`. `lesson.mjs` may import only `./model.mjs` and `./i18n.mjs`; other `.mjs` files may not import anything. Do not use time, random sources, the network or browser storage. The static scan only catches slips, so pack code still needs human review.

## Text Lines

A line is six strings in the order `en, es, zh-Hans, zh-Hant, ja, ko`. Each string has no line breaks, no leading or trailing spaces, and at most 700 characters.

## Interface

```js
detect(text) // → boolean
derive({ text, data, settings })
  // → { support: 'supported', hint: line, answer: [line, … up to 6], data? }
  // → { support: 'clarify', ask: line, data? }
practice(random, { settings })
  // → { key, prompt: line, hint: line, explanation: line, answer: string, grading? }
```

- `text` is the whole sentence, with full-width characters and minus signs already normalised.
- `data` is the plain object this pack saved on the previous turn (at most 4000 characters when serialised). Do not modify it in place.
- `random(min, max)` returns an integer in the closed range. It is **not** a no-argument function like `Math.random`.
- Without `grading`, answers are compared as text. Otherwise use `{ kind: 'number', value, units? }` or `{ kind: 'integers', values }`.
- `key` contains no spaces or colons. The same `key` means the same question.

## Runtime Behaviour

- Built-in topics are matched first. Keep `detect` narrow.
- The first question shows only `hint`; `answer` appears after the student chooses to expand it.
- If `derive` throws or returns the wrong shape, the student sees a "cannot check this" question.
- If a sentence contains none of this topic's conditions, you must return `clarify`, not answer again from `data`.
- When a sentence changes one condition and keeps the other, it must contain nothing else. Ask when given zero, a negative number or two different values. The numeric template already does this.
- `cite` in `knowledge.json` is shown as a reference among the app's lesson sources.
- v1 does not support diagrams, multiple choice, feedback on student working or online re-ranking.
