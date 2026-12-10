# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/). While the version is 0.x, the configuration format and HTTP interfaces may still change.

## [0.1.0] - Unreleased

First open-source release. It is derived from the internal release candidate 1.5.0-rc.89, and its packages and SHA-256 files do not match those of that candidate.

### Added

- A physics topic on density: given a mass in g and a volume in cm³ or mL, it finds the density. Its non-English wording has not been reviewed by native speakers.
- Lesson packs and the `tutor` command (`harness/`, `packs/`, `AGENTS.md`) for building and checking new topics. See `harness/README.md` (Chinese).

### Changed

- The project is now named CF NEXT Harness (package `cf-next-harness`). Environment variables use the `CF_NEXT_` prefix, and cache, storage, protocol and app identifiers were renamed to match. Study records and offline caches saved by internal builds are not carried over.
- Online providers are now configured, not built in. The server reads a JSON file named by `CF_NEXT_PROVIDERS_CONFIG`. Each entry gives the endpoint, model, prices, request extras, reply checks and the environment variable that holds its key. Example configurations are in `config/examples/`, and the format is documented in `docs/provider-config.md`.
- The two-step synthetic trial uses one command for every provider: `--synthetic` with `CF_NEXT_SYNTHETIC_LIVE=1` and `CF_NEXT_SYNTHETIC_PROVIDER`. Synthetic requests now include the provider's configured `requestExtras` and `headers`.
- The model-setup simulation uses two fictional services, Example A and Example B, on reserved `.invalid` hosts.
- Browser tooling finds Chrome or Chromium on macOS, Linux and Windows, and honours `CHROME_PATH`.
- The English README is now `README.md`. The Chinese README moved to `README.zh-CN.md`.
- The internal handoff documents became `docs/MAINTAINING.zh-CN.md`, and machine-specific wording was removed from the docs and verification scripts.

### Removed

- Release and upgrade notes for internal versions. The photo-question scope they described is now in `docs/ocr-intake.md`.
- Built-in vendor adapters, along with the `--synthetic-deepseek` and `--acceptance-unikey` flags and the vendor-specific `CF_NEXT_*_SYNTHETIC_LIVE` switches.
- An internal replay contract and the `provider-live-compare` and `verify-provider-comparison` tools.
- The vendor-specific check on which route an aggregator selected. Generic checks for the upstream provider name, BYOK billing, cache headers and the reported cost cap remain.

### Fixed

- Worksheet photos: leftover strokes inside a text line (seen with Japanese) no longer count as a nearby figure, which had stopped the middle question from being suggested.
- Right-triangle photo follow-ups now recognize side names in any letter case and no longer quote the hypotenuse label for a leg.
- With reduced motion enabled, teaching steps no longer hide the before and after states.
- Linear-relation follow-ups now accept these phrasings, which were previously rejected or misread:
  - `set b on line 2 to 1`
  - `before that edit`
  - "only look at x = N"
  - "read the graph at x = N"
  - "Keep … and set …"
  - a hold clause after an x reading
  - "总价" as y
- After a wrong attempt, the "Next step" button stays available.
- Clarification wording for `line B` and hypothetical questions now matches the source check.
- Several verification scripts were out of date or timing-sensitive. They now wait for saves and follow the current flows.

### Added

- `.gitignore`, `NOTICE`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md` and this changelog.
- A third-party component table in `docs/DEPENDENCIES.md` and a provenance list for test fixtures in `tests/fixtures/PROVENANCE.md`.
- `tests/provider-config.test.mjs`, which validates the example configurations and fails if a vendor name appears in application code.
- A GitHub Actions workflow that runs the test suite and the browser tests.

