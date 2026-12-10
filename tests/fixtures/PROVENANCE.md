# 测试素材出处

本目录的全部素材都是为本项目制作的合成内容，与仓库其余部分一样按 Apache-2.0 发布(见根目录 `LICENSE` 和 `NOTICE`)。

## 图片

共 25 张 PNG。均由程序用系统字体和简单几何图形渲染：内容是自拟的通用练习题(一次函数、直角三角形、匀速运动、日语助词);不取自任何教材、试卷或网站，不含手写、人像、真实学生资料或第三方标识。部分图片故意加入模糊、裁切、倾斜、缺少直角标记、图文矛盾等缺陷，用来测试识别与核对流程。

生成脚本没有随源码保留。浏览器测试中的另一批合成卷面由 `tools/ocr/worksheet-fixtures.mjs` 在运行时用 Canvas 现画，不落盘。新增素材时请提交生成脚本，或在下表登记生成方式。

| 文件 | 尺寸 | 内容 |
| --- | --- | --- |
| `closure-original-ja-n5.png` | 1050×385 | 日语 N5 助词问句(英日混排) |
| `cfnext-blurred-line.png` | 650×360 | 故意模糊的一次函数题，用于测试「无法识别」路径 |
| `cfnext-mixed-linear-questions.png` | 1280×488 | 同页两道一次函数题 |
| `cfnext-printed-line.png` | 900×248 | 印刷体一次函数求值题 |
| `geometry/clipped-lmn.png` | 770×1060 | 选区截断图形的直角三角形练习页 |
| `geometry/edited-selection.png` | 1120×1060 | 多题页，用于测试改选区 |
| `geometry/holdout-63-unmarked.png` | 1040×1180 | 留出题 Q63，无直角标记 |
| `geometry/holdout-63.png` | 1040×1180 | 留出题 Q63，有直角标记 |
| `geometry/manual-q78-clear.png` | 1080×860 | Q78 直角三角形，清晰 |
| `geometry/manual-q78-no-square.png` | 1080×860 | Q78，缺直角方框 |
| `geometry/manual-q78-page.png` | 1250×1540 | Q77–Q79 整页 |
| `geometry/manual-q78-tilted.png` | 1080×860 | Q78，倾斜 |
| `geometry/missing-own-figure.png` | 1600×1200 | 双栏页，题目缺自己的图 |
| `geometry/neighbor-marker.png` | 1120×1060 | 相邻两题的直角标记互相干扰 |
| `geometry/right-lmn.png` | 1120×1060 | 直角三角形 LMN 练习页 |
| `geometry/two-column-segments.png` | 1600×1200 | 双栏练习页 |
| `mobile-journey/clear-decimal.png` | 1060×800 | 小数边长三角形，清晰 |
| `mobile-journey/faint-decimal.png` | 1060×800 | 小数边长三角形，小数点模糊 |
| `mobile-journey/original-decimal.png` | 1020×780 | 小数边长三角形，原图 |
| `physics-signed-worksheet.png` | 1370×940 | 带正负速度的物理运动题 |
| `rc2/nqv-cut-no-mark.png` | 863×529 | 三角形 NQV 裁切，无直角标记 |
| `rc2/nqv-cut.png` | 863×529 | 三角形 NQV 裁切 |
| `rc2/nqv-source.png` | 1040×1390 | Q13–Q15 几何练习整页 |
| `rc2/q64-contradictory.png` | 1160×780 | Q64，文字与图中直角位置矛盾 |
| `rc2/q64-matched.png` | 1160×780 | Q64，文字与图一致 |

元数据：除 `rc2/nqv-source.png` 带一段只含像素尺寸的 EXIF 外，其余图片不含文本或 EXIF 元数据;均不含 GPS、设备或作者信息(2026-12-04 检查)。

## 文本与题库

`*.json` 和 `*.mjs` 中的题目、作答与评分用例均为项目自拟的合成文本。

## 非图片夹具

- `providers.mjs`：两个虚构的在线提供方 `alpha`、`beta`，供在线重排和合成试验测试使用。域名为保留的 `.invalid`，密钥是明显的测试占位串，不对应任何真实服务或账号。
