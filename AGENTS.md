# 给 AI 编码助手:做一个课包

本仓库是离线优先的学习工作台。你的任务通常是**新增一个课题(课包)**,不是改应用本身。

## 流程

按顺序读并照做:

1. [tutor-start](harness/skills/tutor-start/SKILL.md):定范围,记原话。
2. [tutor-domain](harness/skills/tutor-domain/SKILL.md):查来源和许可。
3. [tutor-build](harness/skills/tutor-build/SKILL.md):写用例和课包。
4. [tutor-qa](harness/skills/tutor-qa/SKILL.md):验证、注册、实测、交付。

接口见 [pack API](harness/kits/pack-api.md),命令见 [harness/README.md](harness/README.md)。

## 环境

需要 Node.js 22+,先看 `node -v`。版本不够时找已安装的新版本(如 `~/.nvm/versions/node/`),不要降低要求。无需 `npm install`。

## 边界

- 只新增和修改 `packs/<id>/`。`web/packs/` 由 `tutor register` 生成,不手改。
- 不改 `web/`、`harness/`、`tests/`、`tools/`。检查项或模板挡住了正确的做法时,停下来说明,不要绕过检查。
- 不凭记忆写公式和常数。没有可用来源就停下来问。
- 不加第三方依赖、联网调用、厂商名称,不用真实学生资料。
- 范围之外的决定(要讲什么、不讲什么)属于负责人。

## 交付时说清楚

做了哪些文件;`verify` 和 `npm test` 的实际结果;哪些没有验证;六种语言的文案中哪些需要母语者复核;遇到的模板或手册问题。
