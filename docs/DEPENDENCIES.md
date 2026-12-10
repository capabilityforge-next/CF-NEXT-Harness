# 依赖、权利和许可建议

原创程序按仓库根目录的 Apache-2.0 许可发布，版权声明见 [NOTICE](../NOTICE)。该许可证允许再分发、修改，并包含明确专利许可。原创课程、练习、SVG、图标(`web/icon*`、`web/apple-touch-icon.png`)和专用合成题图随源码发布，适用同一许可。数据入库应登记来源、权利和用途，真实未成年人资料不作为测试或训练内容。

| 内容 | 许可、来源和落地 |
| --- | --- |
| OCR | 第三方 Tesseract.js、WASM core 和固定版本官方英日 traineddata 位于 `web/assets/ocr`。逐项出处和摘要见 [OCR 可复验记录](ocr-intake.md)，保留 `web/assets/ocr/licenses` 所有通知。 |
| 界面、图形和题材 | 将早期原型的线性图/位置图、原子计数、遗传四格和表图同步移植到可随会话更新的受限 SVG 组件。图形、代码、课包和图标为本次工程所写，使用系统字体。MotionBook 的参考范围是滑轨定位、键盘步进和重放的手感。 [Graph slider 示例](https://github.com/blueberrycongee/motionbook/tree/main/examples/graph-slider) |
| 运行环境 | Node.js 22+ 的内建 HTTP、文件、测试 API，以及浏览器 DOM、Fetch、SVG、Service Worker 与 WebAssembly。常规运行无需第三方包管理器下载。开发验收使用本机已安装的 Chromium。 |
| DeepSeek 官方与 OpenRouter | 可选的服务端提供者。接口访问权和费用适用各方条款。随包交付独立适配器及本地契约测试。 |
| 本地语言模型 | 当前交付没有嵌入本地 LLM 权重。早期候选和浏览器研究与源包独立，不能据此推断端侧模型可用或获得其分发许可。 |

## 随包第三方组件

以下清单由 `web/ocr/assets.json` 生成，该文件同时记录每个文件的下载地址与 SHA-256。完整许可与通知正文在 `web/assets/ocr/licenses/`。界面不随包任何字体，使用系统字体。

| 组件 | 版本 | 许可证 | 随包文件(位于 `web/assets/ocr/`) |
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

法定许可正文见 [LICENSE](../LICENSE)。版权保留和第三方归属不因替换适配器而变化。

