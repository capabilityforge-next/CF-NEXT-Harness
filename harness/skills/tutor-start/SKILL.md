---
name: tutor-start
description: "First step of a lesson pack: settle the scope in one round of questions and record the requester's own words."
---

# Set the Scope

1. Ask everything at once, skipping what the request already says: subject and topic, known quantities and the quantity to find, units, which phrasings should not be answered, and the target grade.
2. Check that it can be done. There is only a numeric template for "two known quantities, one result"; diagrams, multiple choice and unit conversion are not supported. If the request goes beyond that, say so instead of forcing it to fit.
3. `npm run tutor -- init <id> --subject <subject>`. Use lowercase English for `<id>`, and do not reuse an existing topic name.
4. Write `requirements.json`:
   - Copy the requester's words into `userWords` exactly, in their original language. Your own inferences and other people's paraphrases do not belong there; if you received a paraphrase, copy only the quoted words.
   - Number the requirements `R1`, `R2` and so on; mark formulas `rule` and behaviour `behavior`. Label an inferred requirement as "inferred, to be confirmed".
5. Ask the requester to confirm the scope. If they have clearly said to go ahead, list your inferences at handover.
