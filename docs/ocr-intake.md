# In-Browser Question Image Recognition

## Use and Scope

In the workbench, take or import a photo, select one question, then press "Read selected area". Compare the preview, correct the editable question text, add axes, units and figure relations, then press "Confirm problem and continue". The review page shows side by side where the question number, selected image area, question text and figure evidence come from. Changing the selection invalidates the earlier OCR and figure checks. Text you typed stays in the review window for the current photo, and you can restore it after selecting the matching question number again and checking the new selection. Running OCR again puts the candidate text under "View OCR suggestion". Only a draft is shown before you confirm. You can correct a confirmed question again from the same workbench, or just type the text.

- OCR covers clear printed English and horizontal printed Japanese. JPEG, PNG and still WebP can be imported. When recognition is not good enough, manual entry remains. Other languages, handwriting, complex formulas, layouts, figures and unsupported photo formats should be typed in.
- Even a clear image can lose minus signs, fraction bars or superscripts, or turn similar-looking digits into other characters. No guessed text is shown when Tesseract's mean confidence is below 70. This threshold is an engineering filter; high-scoring text still has to be checked.
- Cropping uses normalised coordinates in preview orientation. Only the selected pixels reach the local recognition worker. Re-encoding through Canvas strips EXIF and other original metadata. The original photo, cropped pixels and OCR draft stay in local memory only; the workbench receives just the confirmed text.
- One question at a time. Files are limited to 12 MiB, source images to 16 million pixels and 8192 pixels per side, and the area sent for recognition to 1.8 million pixels and 1920 pixels per side. The recognition worker is terminated after 20 seconds or on cancel. If the browser's native decoding has already started, it is released as soon as it returns; this memory cost has to be measured at peak on real devices.

## Right-Triangle Images

- Import an original synthetic worksheet, then enter the target question number or select it on the image. Locating the question number and covering the whole question have to be checked separately. Changing the selection clears the previous text, figure fields and confirmation.
- Once the selection contains just one question and its figure, read the question text first, then check the figure evidence. For a clearly printed triangle with near-horizontal and near-vertical legs, a small square at the right angle and a question asking for the hypotenuse, the device can locate the square, three vertex names and two side lengths. Labels read from print are marked separately from candidates inferred from the other vertex names and the question.
- Confirm against the highlighted evidence to get a hint, then expand the Pythagorean solution. Changing one leg updates the same figure and keeps the other leg and the angle. The step-by-step view can be paused, replayed or stepped with the keyboard. Approximate readings during motion have at most two decimal places; static steps and explanations use the confirmed data.
- A cut-off figure asks you to reselect or retake. If no square is found, you are asked which vertex has the right-angle mark. Several questions or figures in one crop must be reselected. If text is unreadable by OCR but legible in the image, you can enter the length and confirm. Other geometric conditions can be noted by hand for reference.
- The original image stays in the browser tab that imported it. Reopening restores the question text, confirmed conditions, interactive figure and practice. Photos, temporary recognition pixels and API credentials never enter learning records. The Simplified Chinese interface on phones is independent of English and horizontal Japanese text recognition.

## Runtime and Redistribution

The app uses the Tesseract.js 7.0.0 worker, the non-SIMD LSTM WASM core of the same version and two official `tessdata_fast` 4.1.0 language files. The worker is started through a fixed message protocol and bound to one job; this wrapper lets cancel interrupt initialisation, so upgrades need the browser checks run again. The English path needs 8,120,879 bytes and the Japanese path 6,479,051 bytes; with the shared core counted once the total is 10,592,139 bytes. The first recognition loads same-origin static files. A cached language works offline. If offline and the language file is not cached or has been evicted, manual entry is offered. [Tesseract.js release](https://github.com/naptha/tesseract.js/releases/tag/v7.0.0) · [Worker transport source](https://github.com/naptha/tesseract.js/blob/42eae669e4b3a66429d8516f078912cc747a89df/src/worker-script/index.js) · [tessdata_fast repository](https://github.com/tesseract-ocr/tessdata_fast/tree/65727574dfcd264acbb0c3e07860e4e9e9b22185)

Worker code, WASM and language weights are packaged unmodified. Keep `web/assets/ocr/licenses/` and the adjacent `worker.min.js.LICENSE.txt`, which contain the upstream Apache-2.0 text and the MIT, BSD, IJG and other licenses and notices of dependencies built into the worker and WASM. The upstream version, member path, license and SHA-256 of every bundled file are in [`web/ocr/assets.json`](../web/ocr/assets.json); npm archives also have the official registry SHA-512. The language weight license covers the listed weight files; teaching content and user uploads are checked separately. [Core upstream version and build scripts](https://github.com/naptha/tesseract.js-core/tree/acffef2b66eb44a31df297e11d905f4b39001068) · [Weights license](https://github.com/tesseract-ocr/tessdata_fast/blob/65727574dfcd264acbb0c3e07860e4e9e9b22185/LICENSE)

This software is based in part on the work of the Independent JPEG Group.

Verifying the bundled files needs no network. Run `--restore` only to repair missing or damaged files; it needs HTTPS, `curl` and `tar`, and installs each file after checking its SHA-256.

```sh
node tools/ocr/prepare-assets.mjs --verify
node --test tests/ocr-image.test.mjs
```

## Test Evidence

Synthetic images were run on a test machine with Chrome 157.0.8103.80, this project's HTTP server and its service worker. An English crop was read in 171 ms with mean confidence 95, horizontal Japanese in 165 ms with 91. A title outside the selection did not enter the draft. A blurred formula produced no candidate text. Reopening offline without the English language file cached offered manual entry; after the cache was filled, reopening offline gave the same English text in 121 ms. Cancelling while the engine was starting was confirmed to terminate the worker. No cross-origin or HTTP write requests were observed. These were functional checks; accuracy on real photos, peak phone memory, temperature and storage eviction have not been measured.

At a 390 × 844 viewport, a blurred JPEG stayed blank, and closing and switching to a clear JPEG allowed recognition again. The intercept in a result was changed from −1 to −2; there was no question turn in the workbench before confirming, and one turn with the corrected text afterwards.

To rerun with an installed Playwright and Chromium, provide the Playwright package path and Chrome executable from your environment. Screenshots can optionally be written to `CF_NEXT_OCR_EVIDENCE_DIR`. The script uses a narrow 390 px viewport to check the workbench and the editable draft. Testing on real iPhone Safari and Android Chrome is still pending.

```sh
node tools/ocr/verify-browser.mjs
```
