# Contributing

Thank you for helping. This guide covers what you need to get a change accepted.

## Setup

- Node.js 22 or later. There are no npm dependencies, so `npm install` is not needed.
- Chrome or Chromium, only for the browser tests and `verify:*` scripts. They are found automatically, or you can set `CHROME_PATH`.

```sh
npm start        # http://127.0.0.1:8787/
npm test         # unit and integration tests
CF_NEXT_TEST_SCENES_IN_CHROME=1 CF_NEXT_TEST_READINESS_IN_CHROME=1 CF_NEXT_TEST_TEACHING_STEPS_IN_CHROME=1 npm test
```

Run the `verify:*` script that matches the area you changed; see `package.json`. Their output goes to `artifacts/`, which is ignored by git.

## Ground rules

- **Learning works offline.** Nothing may send learner text, photos, history, age or identity off the device. Online re-ranking sends only the public card labels the learner previewed and confirmed. A change that widens what is sent needs an issue and a maintainer's agreement first.
- **Answers are checked locally.** A model may suggest, but subject packs verify every number and diagram before display. Do not let unverified output reach the scene runtime.
- **No vendor names in code.** Providers belong in configuration (`config/examples/`, `docs/provider-config.md`). `tests/provider-config.test.mjs` enforces this.
- **No secrets and no real learner data.** Tests and fixtures use synthetic questions, images and placeholder keys on reserved domains such as `.invalid` and `.test`. Record the origin of every new fixture in `tests/fixtures/PROVENANCE.md`.
- **No new runtime dependencies** without discussion. Third-party assets need a compatible license, an entry in `web/ocr/assets.json` or `docs/DEPENDENCIES.md`, and their license text.
- **Six interface languages.** Add new interface text to every locale in `web/i18n/`.

## Pull requests

1. For anything beyond a small fix, open an issue first.
2. Keep each pull request focused. Add or update tests that fail without your change.
3. Make sure `npm test` passes. Mention which `verify:*` scripts you ran.
4. Update the documentation and add a line under `Unreleased` in `CHANGELOG.md` when behaviour changes.

Documentation is mostly in Chinese for now. English or Chinese are both fine in issues and pull requests.

## License

By contributing, you agree that your contributions are licensed under the [Apache License 2.0](LICENSE), as described in its section 5.
