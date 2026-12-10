# Test Fixture Provenance

Everything in this directory is synthetic content made for this project, released under Apache-2.0 like the rest of the repository (see `LICENSE` and `NOTICE` at the root).

## Images

25 PNG files, all rendered by program with system fonts and simple geometry. They show generic exercises written for this project (linear functions, right triangles, uniform motion, Japanese particles). Nothing is taken from a textbook, exam paper or website, and there is no handwriting, portrait, real student data or third-party mark. Some images deliberately include defects such as blur, cropping, tilt, a missing right-angle mark or text that contradicts the figure, to test recognition and review.

The generating scripts were not kept in the source. Another set of synthetic worksheets used in browser tests is drawn on Canvas at runtime by `tools/ocr/worksheet-fixtures.mjs` and never saved. When adding fixtures, commit the generating script or record how they were made in this table.

| File | Size | Contents |
| --- | --- | --- |
| `closure-original-ja-n5.png` | 1050×385 | Japanese N5 particle question (mixed English and Japanese) |
| `cfnext-blurred-line.png` | 650×360 | Deliberately blurred linear function question, for the "cannot read" path |
| `cfnext-mixed-linear-questions.png` | 1280×488 | Two linear function questions on one page |
| `cfnext-printed-line.png` | 900×248 | Printed linear function evaluation question |
| `geometry/clipped-lmn.png` | 770×1060 | Right-triangle worksheet where the selection cuts off the figure |
| `geometry/edited-selection.png` | 1120×1060 | Multi-question page, for testing a changed selection |
| `geometry/holdout-63-unmarked.png` | 1040×1180 | Held-out question Q63, without a right-angle mark |
| `geometry/holdout-63.png` | 1040×1180 | Held-out question Q63, with a right-angle mark |
| `geometry/manual-q78-clear.png` | 1080×860 | Q78 right triangle, clear |
| `geometry/manual-q78-no-square.png` | 1080×860 | Q78, missing the right-angle square |
| `geometry/manual-q78-page.png` | 1250×1540 | Full page with Q77–Q79 |
| `geometry/manual-q78-tilted.png` | 1080×860 | Q78, tilted |
| `geometry/missing-own-figure.png` | 1600×1200 | Two-column page where a question lacks its own figure |
| `geometry/neighbor-marker.png` | 1120×1060 | Right-angle marks of two neighbouring questions interfere |
| `geometry/right-lmn.png` | 1120×1060 | Right triangle LMN worksheet |
| `geometry/two-column-segments.png` | 1600×1200 | Two-column worksheet |
| `mobile-journey/clear-decimal.png` | 1060×800 | Triangle with decimal side lengths, clear |
| `mobile-journey/faint-decimal.png` | 1060×800 | Triangle with decimal side lengths, faint decimal point |
| `mobile-journey/original-decimal.png` | 1020×780 | Triangle with decimal side lengths, original |
| `physics-signed-worksheet.png` | 1370×940 | Physics motion question with signed velocities |
| `rc2/nqv-cut-no-mark.png` | 863×529 | Crop of triangle NQV, without a right-angle mark |
| `rc2/nqv-cut.png` | 863×529 | Crop of triangle NQV |
| `rc2/nqv-source.png` | 1040×1390 | Full geometry worksheet with Q13–Q15 |
| `rc2/q64-contradictory.png` | 1160×780 | Q64, text contradicts the right-angle position in the figure |
| `rc2/q64-matched.png` | 1160×780 | Q64, text matches the figure |

Metadata: apart from `rc2/nqv-source.png`, which has an EXIF block containing only pixel dimensions, the images carry no text or EXIF metadata. None contains GPS, device or author information (checked 2026-12-04).

## Text and Question Sets

The questions, answers and grading cases in `*.json` and `*.mjs` are synthetic text written for this project.

## Non-Image Fixtures

- `providers.mjs`: two fictional online providers, `alpha` and `beta`, used by the online re-ranking and synthetic trial tests. Their domains use the reserved `.invalid`, and the keys are obvious test placeholders that correspond to no real service or account.
