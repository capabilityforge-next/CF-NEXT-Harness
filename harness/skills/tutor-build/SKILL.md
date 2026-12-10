---
name: tutor-build
description: Write the cases first, then fill in the pack from the numeric template.
---

# Build

## Write `cases.json` First

- `solve`: at least two, one in Chinese and one in English. **Work out `answer` by hand** and write it as "value unit", matching what the explanation shows.
- `clarify`: one condition missing; a wrong unit.
- `out-of-scope`: questions that come close but should not be answered (same keywords, asking about another quantity or phenomenon).

## Then Fill In the Files

- `pack.json`: `starter` is a question with all its conditions.
- `model.mjs`:
  - Keep `keywords` narrow so they match only this topic.
  - Cover the phrasings you will not answer in `outOfScope`.
  - List in `names` the common ways each language writes the quantity; the template only recognises "name first, value second".
  - List in `also` other spellings of **the same unit** (such as unit names in Chinese). Do not include units that need conversion. Whether to accept a unit with the same value but a different name (such as mL and cm³) is the requester's decision.
  - Choose `practice` combinations whose results have at most three decimal places.
- `i18n.mjs`: delete the `todo` helper and write every entry in six languages (en, es, zh-Hans, zh-Hant, ja, ko).
  - `hint` guides the thinking without giving the result, and contains no number that could equal it.
  - `method` states the relation and the reason; `working` shows the substitution.
  - The follow-up entries say what is missing and how to write the next message.
  - The English sentence in `practicePrompt` is the input to `oracle.mjs`, so make clear which number is which quantity.
- `oracle.mjs`: recalculate from the English question alone. **Rewrite the formula from the source rather than copying `model.mjs`**, and identify numbers by unit or wording, not just by order.
- Do not change `lesson.mjs`. If you think you must, explain why first.
