<div align="center">

English · [简体中文](README.zh-CN.md)

<img src="web/icon.svg" width="96" height="96" alt="CF NEXT Harness logo">

<h1>CF NEXT Harness</h1>

<p><strong>An offline-first study workbench, and a harness for building new lessons with AI.</strong></p>

<p>Get a hint, work through the steps, then try one yourself.</p>

![Version 0.1.0](https://img.shields.io/badge/version-0.1.0-243f86?style=flat) ![Node.js 22 or later](https://img.shields.io/badge/Node.js-22%2B-339933?style=flat&logo=nodedotjs&logoColor=white) ![No npm dependencies](https://img.shields.io/badge/npm%20dependencies-0-1d6b55?style=flat) ![Offline first](https://img.shields.io/badge/offline-first-b7791f?style=flat) [![Apache-2.0 License](https://img.shields.io/badge/License-Apache--2.0-57534E?style=flat)](LICENSE)

[Learn by Doing](#learn-by-doing) · [Subjects](#subjects) · [Quick Start](#quick-start) · [Build Your Own Lesson](#build-your-own-lesson) · [What's Inside](#whats-inside) · [Roadmap](#roadmap)

</div>

## Learn by Doing

**Start from your own question, typed or photographed. The answer is checked on the device before you see it.**

- 💡 **Hint first:** think one step ahead, then open the worked explanation.
- ✅ **Checked locally:** when a condition is missing, the app asks for it instead of guessing.
- 📈 **Diagrams that follow you:** change the slope or a coefficient and the same figure updates.
- 🔁 **Practise on your own:** a new variant, with feedback after you answer.
- 🔒 **Stays on your device:** no account or API key; photos and history remain in the browser.

<table>
<tr>
<td width="33%" valign="top">
<img src="docs/readme/math.en.png" width="100%" alt="A straight-line graph for y = 2x + 1 with the point at x = 4"><br>
<b>Mathematics → Linear functions</b><br>
Move along the line and read <strong>slope, intercept and value</strong> from one figure.
</td>
<td width="33%" valign="top">
<img src="docs/readme/chemistry.en.png" width="100%" alt="Atom counts before and after 2 H2 + O2 → 2 H2O"><br>
<b>Chemistry → Balancing equations</b><br>
Adjust coefficients and watch the <strong>atom counts</strong> on both sides.
</td>
<td width="33%" valign="top">
<img src="docs/readme/physics.en.png" width="100%" alt="A checked density explanation for 54 g and 20 mL"><br>
<b>Physics → Density</b><br>
A lesson pack built with the harness: <strong>ρ = m / V</strong>, with its sources.
</td>
</tr>
</table>

## Subjects

<table>
<tr>
<td width="33%" valign="top">📐 <strong>Mathematics</strong><br>Linear relations, proportionality, intersections, the Pythagorean theorem</td>
<td width="33%" valign="top">🚀 <strong>Physics</strong><br>Uniform and piecewise motion, density from mass and volume</td>
<td width="33%" valign="top">⚗️ <strong>Chemistry</strong><br>Atom counting and conservation, balancing</td>
</tr>
<tr>
<td valign="top">🔬 <strong>Science</strong><br>Evidence and variables, simple genetics</td>
<td valign="top">🔤 <strong>English</strong><br>Selected CEFR A1–B1 reading and grammar tasks</td>
<td valign="top">🗾 <strong>Japanese</strong><br>Kana, particles and selected JLPT N5–N4 reading</td>
</tr>
</table>

The interface is available in English, Español, 简体中文, 繁體中文, 日本語 and 한국어. Coverage is deliberately narrow: outside it, the app says so and asks. The density lesson's non-English wording has not been reviewed by native speakers.

## How It Works

| Step | What happens |
| --- | --- |
| 1. Ask | Type a question, or photograph one. Printed English and horizontal Japanese are read in the browser. |
| 2. Check | Confirm the text and the facts in the diagram. |
| 3. Understand | Get a hint, open the steps, and ask follow-ups that update the same figure. |
| 4. Practise | Answer a new variant yourself. |
| 5. Resume | Your confirmed question and progress are saved in this browser. |

## Quick Start

Use Node.js 22 or later. There is nothing to install: the project has no third-party npm dependencies.

```sh
npm start
```

Open the address it prints (`http://127.0.0.1:8787/`). On macOS and Linux, `./START.command` starts the server on port 8874.

<details>
<summary>Ports, saved progress and phones</summary>

- The server listens only on `127.0.0.1`.
- Learning records are stored per browser and per address, so keep using the same port.
- For phones, deploy behind your own HTTPS origin, or export a static site with `node tools/export-static.mjs ../cf-next-static-0.1.0` and host it at the root of an HTTPS origin. See [deployment](docs/deployment.zh-CN.md) (Chinese).

</details>

## Build Your Own Lesson

The harness turns a topic into a **lesson pack** that has to pass checks before it enters the app. It is written to be driven by an AI coding assistant: open this repository in your assistant, point it at [AGENTS.md](AGENTS.md), and say what you want to teach.

> Add a physics topic: given a mass and a volume, find the density.

```mermaid
flowchart LR
  A[Say the topic] --> B[Confirm scope] --> C[Record sources] --> D[Write cases] --> E[Build] --> F{verify}
  F -- fails --> E
  F -- passes --> G[register]
```

```sh
npm run tutor -- init <id> --subject physics   # scaffold packs/<id>/
npm run tutor -- spec-check <id>               # requirements, sources and cases agree
npm run tutor -- verify <id>                   # run all checks
npm run tutor -- register <id>                 # install into the app
npm run tutor -- unregister <id>               # remove it, keeping the source
```

| Check | What it looks at |
| --- | --- |
| `contract` | All files present and valid, no leftovers |
| `spec` | Every requirement has a case; rules cite a source |
| `routing` | The pack's questions reach it and others do not |
| `clarify` | Missing or out-of-scope input leads to a question |
| `grading` | Hand-worked cases, and 200 seeded variants recomputed independently |
| `no-leak` | The hint does not contain the answer |
| `determinism` | Same input, same result |

**Passing the checks does not mean the lesson is right or teaches well.** A person still has to review the formula, its source and the wording. There is currently one template, for numeric questions with two known quantities and one result; packs have no diagrams yet. Details: [harness guide](harness/README.md) (Chinese) · [pack API](harness/kits/pack-api.md).

## What's Inside

| Path | What you'll find |
| --- | --- |
| [`web/`](web/) | The PWA: lessons, diagrams, in-browser OCR, offline support |
| [`server/`](server/) | The local server's optional online features |
| [`harness/`](harness/README.md) | The `tutor` CLI, schemas, templates, checks and assistant skills |
| [`packs/`](packs/) | Lesson pack sources |
| [`tools/`](tools/) | Launcher, static export, packaging and browser verification |
| [`docs/`](docs/) | Design, deployment and acceptance notes (mostly Chinese) |

## Optional Online Re-ranking

Online mode is **off** unless the operator turns it on, and the code names no model vendor. After an explanation has been checked locally, a learner may preview the exact request and confirm sending it. One configured Chat Completions service then picks which checked paragraph to show first. Only public subject, topic, phase and card labels are sent.

```sh
CF_NEXT_PROVIDERS_CONFIG=config/examples/deepseek.json DEEPSEEK_API_KEY=… npm run start:online
```

Inject keys from your secret manager rather than the shell history. See [provider configuration](docs/provider-config.md) and the [provider contract](docs/provider-contract.md) (Chinese).

## Testing and Platforms

```sh
npm test
```

<details>
<summary>Browser tests and end-to-end checks</summary>

Browser tests drive a real Chrome or Chromium, found in the usual places on macOS, Linux and Windows, or set with `CHROME_PATH`.

```sh
CF_NEXT_TEST_SCENES_IN_CHROME=1 CF_NEXT_TEST_READINESS_IN_CHROME=1 CF_NEXT_TEST_TEACHING_STEPS_IN_CHROME=1 npm test
```

The `verify:*` scripts in `package.json` run browser journeys (PWA install, offline use, upgrade and rollback, mobile layouts, curriculum coverage) and write evidence to `artifacts/`. `verify:online` uses a local contract transport and never calls a real provider.

</details>

| Area | Status |
| --- | --- |
| Server | Verified on macOS. CI runs the tests on Linux with Node.js 22 and 24, including browser tests in Chrome. Windows is unverified. |
| `START.command` | macOS and Linux. On Windows, use `node tools/serve.mjs --port 8874`. |
| Learner devices | Verified in desktop Chromium at phone sizes. Real Android and iPhone devices still need [manual checks](docs/pwa-device-acceptance.md). |

## Roadmap

Planned, not built yet:

- A reading-comprehension template alongside the numeric one.
- More checks: follow-ups, all six languages, browser journeys and held-out questions.
- Review workflows for people and for blind study sessions.
- Real-device acceptance and native-speaker review.

## Contributing

See [CONTRIBUTING](CONTRIBUTING.md) and the [code of conduct](CODE_OF_CONDUCT.md). Report vulnerabilities privately as described in [SECURITY](SECURITY.md). Changes are listed in the [CHANGELOG](CHANGELOG.md).

## License

Source code and original teaching content are licensed under [Apache-2.0](LICENSE); see [NOTICE](NOTICE). The bundled OCR engine and language data have their own terms, listed in [third-party dependencies](docs/DEPENDENCIES.md).
