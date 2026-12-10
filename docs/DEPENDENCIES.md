# Dependencies, Rights and Licensing

The original program is released under the Apache-2.0 license at the repository root; the copyright notice is in [NOTICE](../NOTICE). The license permits redistribution and modification and includes an express patent grant. The original lessons, exercises, SVG, icons (`web/icon*`, `web/apple-touch-icon.png`) and purpose-made synthetic question images ship with the source under the same license. Record the source, rights and purpose of any data you add. Real data from minors is not used for testing or training.

| Item | License, source and use |
| --- | --- |
| OCR | Third-party Tesseract.js, the WASM core and pinned official English and Japanese traineddata are in `web/assets/ocr`. Sources and digests are in the [OCR notes](ocr-intake.md). Keep all notices in `web/assets/ocr/licenses`. |
| Interface, figures and content | The line and position graphs, atom counts, genetics squares and tables from an early prototype were ported to restricted SVG components that update with the session. Figures, code, lessons and icons were written for this project and use system fonts. MotionBook was a reference for the feel of slider positioning, keyboard stepping and replay. [Graph slider example](https://github.com/blueberrycongee/motionbook/tree/main/examples/graph-slider) |
| Runtime | The built-in HTTP, file and test APIs of Node.js 22+, plus the browser's DOM, Fetch, SVG, Service Worker and WebAssembly. Normal use needs no package-manager downloads. Development checks use a locally installed Chromium. |
| Online providers | Optional, and configured by the operator (examples in `config/examples/`). Access and fees are subject to each provider's terms. |
| Local language models | No local LLM weights are included. |

## Bundled Third-Party Components

This list is generated from `web/ocr/assets.json`, which also records each file's download URL and SHA-256. Full license and notice texts are in `web/assets/ocr/licenses/`. No fonts are bundled; the interface uses system fonts.

| Component | Version | License | Bundled files (in `web/assets/ocr/`) |
| --- | --- | --- | --- |
| tesseract.js | 7.0.0 | Apache-2.0 | `worker.min.js`, `worker.min.js.LICENSE.txt`, `licenses/tesseract.js-LICENSE.txt` |
| tesseract.js-core | 7.0.0 | Apache-2.0 with listed third-party notices | `tesseract-core-lstm.wasm.js`, `licenses/tesseract.js-core-LICENSE.txt` |
| tessdata_fast | 4.1.0 | Apache-2.0 | `eng.traineddata` |
| tessdata_fast | 4.1.0 | Apache-2.0 | `jpn.traineddata` |
| tessdata_fast | 4.1.0 | Apache-2.0 | `licenses/tessdata_fast-LICENSE.txt` |
| buffer | 6.0.3 | MIT | `licenses/buffer-LICENSE.txt` |
| ieee754 | 1.2.1 | BSD-3-Clause | `licenses/ieee754-LICENSE.txt` |
| regenerator-runtime | 0.13.11 | MIT | `licenses/regenerator-runtime-LICENSE.txt` |
| zlibjs | 0.3.1 | MIT | `licenses/zlibjs-LICENSE.txt` |
| wasm-feature-detect | 1.8.0 | Apache-2.0 | `licenses/wasm-feature-detect-LICENSE.txt` |
| base64-js | 1.5.1 | MIT | `licenses/base64-js-LICENSE.txt` |
| bmp-js | 0.1.0 | MIT | `licenses/bmp-js-LICENSE.txt` |
| is-url | 1.2.4 | MIT | `licenses/is-url-LICENSE.txt` |
| idb-keyval | 6.2.1 | Apache-2.0 | `licenses/idb-keyval-LICENSE.txt` |
| tesseract | 2a9c1c49c360 | Apache-2.0 | `licenses/tesseract.txt` |
| leptonica | 4af068b56a96 | BSD-2-Clause | `licenses/leptonica.txt` |
| libjpeg | 6c0fcb8ddee3 | IJG | `licenses/libjpeg.txt` |
| giflib | fa37672085ce | MIT | `licenses/giflib.txt` |
| libpng | a37d48365195 | Libpng | `licenses/libpng.txt` |
| libwebp | 20ef03ee351d | BSD-3-Clause | `licenses/libwebp.txt` |
| libwebp-PATENTS | 20ef03ee351d | WebM additional patent grant | `licenses/libwebp-PATENTS.txt` |
| openlibm | ae2d91698508 | BSD-style and individual file notices | `licenses/openlibm.txt` |
| zlib | 21767c654d31 | Zlib | `licenses/zlib.txt` |
| emscripten | 09f52557f0d4 | MIT OR NCSA | `licenses/emscripten.txt` |
| musl | 09f52557f0d4 | MIT with listed notices | `licenses/musl.txt` |
| compiler-rt | 09f52557f0d4 | Apache-2.0 WITH LLVM-exception | `licenses/compiler-rt.txt` |
| libcxx | 09f52557f0d4 | Apache-2.0 WITH LLVM-exception | `licenses/libcxx.txt` |
| libcxxabi | 09f52557f0d4 | Apache-2.0 WITH LLVM-exception | `licenses/libcxxabi.txt` |
| libtiff | b51bb1571232 | libtiff | `licenses/libtiff.txt` |

The full license text is in [LICENSE](../LICENSE). Replacing an adapter does not change copyright or third-party attribution.
