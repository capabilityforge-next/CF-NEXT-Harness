# Online Provider Configuration

The code names no model vendor. Which services online re-ranking (`--online`) and the two-step synthetic trial (`--synthetic`) use is decided entirely by the operator's JSON configuration file. A default start reads no configuration and makes no external requests.

## Environment Variables

| Variable | Purpose |
| --- | --- |
| `CF_NEXT_PROVIDERS_CONFIG` | Path to the configuration file. Without it, `--online` offers no services; `--synthetic` requires it. |
| Each entry's `keyEnv` | That service's key, injected through the process environment. The server deletes it from its own environment as soon as it has read it. |
| `CF_NEXT_SYNTHETIC_LIVE=1` | Explicitly enables the two-step synthetic trial. Required by both `--synthetic` and `tools/synthetic-check.mjs`. |
| `CF_NEXT_SYNTHETIC_PROVIDER` | The `id` of the entry to use in the synthetic trial. `tools/synthetic-check.mjs` also accepts it as the second argument. |
| `CF_NEXT_ONLINE_MAX_REQUESTS`, `CF_NEXT_ONLINE_MAX_USD` | Per-process budget for online re-ranking. Defaults to 8 requests and $0.02; the maximum is 16 requests and $0.04. |
| `CF_NEXT_PRIVATE_HTTPS_ORIGIN` | Optional. The exact outer origin of a private HTTPS reverse proxy. |

Never put keys in the configuration file, web pages, URLs, script arguments or logs.

## File Format

```json
{ "version": 1, "providers": [ { "id": "…", "keyEnv": "…", "…": "…" } ] }
```

At most 8 entries. `id` and `keyEnv` must be unique, so one key is never used by two entries. The file must be no larger than 64 KiB. If anything is invalid, the server refuses to start and says which entry is at fault.

| Field | Requirement |
| --- | --- |
| `id` | Lowercase letters, digits and hyphens. Identifies the service. |
| `label` | The name shown in the interface. |
| `endpoint` | The exact HTTPS Chat Completions URL, with no credentials, query string or fragment. |
| `keyEnv` | Name (uppercase) of the environment variable holding the key. |
| `keyPattern` | Optional regular expression starting with `^` and ending with `$`, used to reject a key meant for another service. |
| `model` | The model name sent in requests. |
| `resolvedModels` | Model names (lowercase) allowed in replies. Replies naming anything else are rejected. |
| `route` | Description of the route, written to result records. |
| `retention` | `provider-policy` (handled under the service's terms) or `may-retain-and-train` (may be retained and used for training). The interface shows a notice accordingly. |
| `promptPerMillionUsd`, `outputPerMillionUsd` | Price per million tokens, used to reserve budget. A single request may reserve at most $0.04. |
| `maxTokens` | Output limit per request. |
| `responseFormat` | `json_object`, `json_schema` (the app's fixed schema) or `none`. |
| `requestExtras` | Extra request body fields, at most 1 KiB. Cannot override `model`, `messages`, `max_tokens`, `stream` or `response_format`. |
| `headers` | Extra request headers. Cannot set headers the server manages, such as authorization and content type. |
| `costField` | `estimated` (from the prices) or `reported` (the reply must include `usage.cost`, no higher than the limit computed from the prices). |
| `checks` | Optional reply checks: `upstreamProvider` (the reply's `provider` must match), `rejectByok`, `rejectReasoningContent`, `rejectResponseHeaders` (reject if any of these response headers appear). |
| `disclosure` | Optional data-handling notice per interface language (`en`, `es`, `zh-Hans`, `zh-Hant`, `ja`, `ko`). Without it, generic text is shown according to `retention`. |

The browser gets the same public description (without `keyEnv` and `keyPattern`) from `GET /api/tutor/focus` and builds the request preview by the same rules. The server rebuilds the request body and compares its SHA-256 with the preview, so the browser cannot change configured fields.

## Examples

The files in `config/examples/` are ready to use and are validated by the automated tests:

- `deepseek.json`: the official DeepSeek API, non-thinking JSON mode.
- `openrouter.json`: OpenRouter with a fixed Liquid route and price cap; requires the service to report cost, and rejects BYOK and cache hits.
- `deepseek-and-openrouter.json`: both.

Prices and model names in the examples are as checked in November 2026. Confirm them against what each service currently publishes before use.

```sh
# Online re-ranking
CF_NEXT_PROVIDERS_CONFIG=config/examples/deepseek.json DEEPSEEK_API_KEY=… npm run start:online

# Two-step synthetic trial (run synthetic-check in another terminal; the first argument is the port)
CF_NEXT_SYNTHETIC_LIVE=1 CF_NEXT_PROVIDERS_CONFIG=config/examples/openrouter.json \
  CF_NEXT_SYNTHETIC_PROVIDER=openrouter OPENROUTER_API_KEY=… node tools/serve.mjs --synthetic --port 4173
CF_NEXT_SYNTHETIC_LIVE=1 node tools/synthetic-check.mjs 4173 openrouter
```

In real use, inject keys from the process environment or a secret manager rather than leaving them in your shell history as above.

## Checking

```sh
node --test tests/provider-config.test.mjs tests/online-focus.test.mjs \
  tests/provider-synthetic-json-object.test.mjs tests/provider-synthetic-json-schema.test.mjs
```

The tests use only the two fictional services in `tests/fixtures/providers.mjs` (on `.invalid` domains) and never contact a real one. `tests/provider-config.test.mjs` also checks that no vendor name appears in `server/`, `web/`, `tools/` or `tests/`.
