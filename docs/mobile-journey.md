# CF NEXT Harness

设计沿着一道题从开始到继续上次组织。默认 English，切换顺序为 English、Español、简体中文、繁體中文、日本語、한국어。课程语言、印刷题图 OCR 和界面语言各自独立。

| 步骤 | 初次使用时可以做什么 | 检查什么 |
| --- | --- | --- |
| 1. 开始 | 学科与「水平和年龄」相邻。可直接输入、打开相册，或从真实课包试做一题。产生学习记录后显示继续上次。 | 320 和 390 px 主任务可见。成人语言课不要求年级。 |
| 2. 选题和核对 | 选择一个有完整题面和自己图形的选区。读图后直接看原图及对应核对项，必要时回到选区。 | 多题、裁断、看不清、归属不明确、缺标和本地范围外的题都要提示原因。未有足够证据时不出现开始按钮。 |
| 3. 提示及讲解 | 先想一步，再主动看推导。物理、数学、化学和科学用同图或同一表格读数和变式，适合的语言题用原句与依据。 | 只改变要修改的条件，其它条件固定。暂停显示当前与目标，减动效保留同一确定值。 |
| 4. 独立练习 | 操作新题，自己作答后获得反馈，可再练一道或回首页。 | 提示前的首答单独计入。通过一条合成典型链不代表学生已经掌握。 |
| 5. 保存和恢复 | 浏览器保留确认的条件、图板读数、动画步骤与练习位置。可重新导入原图作为参照。 | 重导图片只供对照。不会覆盖已核条件，不把已释放的照片当成已恢复。 |
| 6. 安装和离线 | 设备设置分开显示安装形态、应用壳、随壳课包、两种按需缓存 OCR 及学习记录。 | 首次须准备。英文印刷体和横排日语 OCR 需要各自准备。实体手机容器、权限、系统键盘和安全区须实机复验。 |

## 复验重点

检查普通方程追问不要求重复输入、N5 常见助词问法不转入阅读、拍题核对动作在窄屏首屏内，以及改值后同图、步骤位置和原图来源。先在两种宽度完成一条有正例、无标及混题反例的完整旅程，再用六科各三条新题复核提示、讲解、两轮追问和不看答案做新题。

手机正式复验需要可信的 HTTPS 地址 和真实 iPhone Safari、Android Chrome。分别比较浏览器和主屏版的首次启动、有壳无 OCR、OCR 预热后断网、后台回收、重开续学及相册和键盘。只使用合成资料。用户学习效果要用无提示迁移任务评估，桌面套件考察的是程序与内容边界。

## 参考设计

- 选择、核对、学习、恢复按四屏结构组织。暖纸底与墨色保留，色彩用于科目和确认状态。频繁操作的触达像素按项目的 44×44 目标复查，提供等价键盘动作和减动效。
- 借鉴交互原则而保留现成的受限教学图组件。MotionBook 原仓库页列出 Graph Slider，可借用可回看、定位和单变量反馈的交互思路。仓库顶层许可未确认，当前源码未引入示例代码、素材或依赖。 [MotionBook 仓库](https://github.com/blueberrycongee/motionbook)
- Khanmigo 的官方材料描述引导学生自己思考，PhET 公开说明以互动建立科学探究。Photomath 公布分步和教学动画，QANDA 的帮助页支持照片与后续追问。这些是设计参照，未作实机排名或教育效果比较。 [Khanmigo](https://www.khanacademy.org/khanmigo) · [PhET](https://phet.colorado.edu/en/about) · [Photomath 教学动画](https://photomath.com/articles/math-from-all-angles-photomath-for-different-learning-styles/) · [QANDA 帮助](https://qandahelp.qanda.ai/hc/en-us/articles/32992015661337-How-can-I-solve-my-problems)

## 本地复验

```sh
npm start -- --port 8801
CF_NEXT_TEST_SCENES_IN_CHROME=1 CF_NEXT_TEST_READINESS_IN_CHROME=1 npm test
npm run verify:first-journey
npm run verify:closure-curriculum
npm run verify:mobile
npm run verify:boundaries
npm run verify:worksheet-geometry
```

本机服务只绑定回环，默认提供方关闭。前述旅程脚本使用隔离 Chromium、真实本地课包和原创合成输入。受控 Chromium profile 在工作目录下。
