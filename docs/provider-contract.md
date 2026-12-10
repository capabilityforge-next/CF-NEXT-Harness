# CF NEXT Model Provider Contract

The study workbench is built on local, reviewable subject skills, a knowledge base, practice grading and drawing components. Installed lessons keep working when a provider fails, is absent or is offline. The workbench owns sessions, subject context, practice, saved data and scene execution. A provider only offers restricted teaching suggestions.

## Browser Interface

| Method | Contract |
| --- | --- |
| `availability({signal?})` | Returns version, status, prepared, model, backend and an optional reason. Diagnostics only read the same-origin `GET /api/tutor`. |
| `prepare({signal?})` | Currently the same as `availability`. |
| `generate(request, {signal?})` | Accepts `cfnext.provider.v1`, `messages`, `maxTokens` and an optional `context`. Messages have only `role` and plain-text `content`, at most 10 of them and 7,000 characters in total, with output limited to 384 tokens. |
| `release()` | Cancels requests made by the current same-origin client. |

Ordinary generation returns a plain-text result carrying a `cfnext.tutor-proposal.v1` structure. The workbench validates the focus index and the allowed `scenePatch`; text and knowledge sources belong to the workbench. Unapproved output never reaches the figure runtime. Response quality, permissions and input data handling must be accepted separately.

| Mode | Study workbench | What it is verified against |
| --- | --- | --- |
| disabled (default) | Study uses local content. The provider reports unavailable. | Local content and deterministic code. |
| mock (`--contract`) | The same-origin client may send a contract envelope containing only the version. Replies are clearly marked mock. | Injected fixed contract replies, which are not model inference. |
| synthetic (separate trial) | The workbench provider still reports unavailable. | A separate loopback process uses one configured service and only runs a fixed two-step synthetic figure. |
| online (`--online`) | The locally checked explanation is shown first. After the student previews and confirms, the chosen service may pick one public card to show first. | Real HTTPS connections are marked live. Test transports injected by code are marked contract. |
| On-device language model | Could implement the same local provider object. | This version includes no language model. |

Photos, OCR text, typed questions, sessions and mastery progress stay on the device. The separate trial uses two fixed synthetic texts. In mock mode the browser client sends only the version envelope. Gateway responses disable caching.

## Per-Request Online Focus in the Product

A default `npm start` runs the local lessons. For online assistance, the operator names a provider configuration file with `CF_NEXT_PROVIDERS_CONFIG`, injects each service's key through the process environment, and runs `npm run start:online`. The available services come from the same-origin `GET /api/tutor/focus`. Each key is bound to its own HTTPS endpoint. Only services with valid configuration and an available key are listed. See [provider configuration](provider-config.md) for the format.

When there are at least two checked explanation paragraphs, an adult can confirm sending the public types of the current paragraphs and their ordering options. Personal study questions of a registered minor stay on the device; built-in lesson demos can be confirmed separately. The workbench applies the age condition from the local profile and the learner's statement this time, separately from anything sent online.

1. `prepareOnlineFocus(providerId, intent)` builds a preview for a specific explanation. The possible focuses are method, result and example. The recipient, the UTF-8 JSON request body and the provider's data-handling rules can be viewed before sending.
2. `confirmOnlineFocus(plan, { consent })` sends the version, service ID, one-time consent type, a closed `packet` and the SHA-256 of the previewed body to the same-origin `POST /api/tutor/focus`. The server rebuilds and verifies the body, and checks the browser's same-origin `Origin`, the consent header and every field.
3. The upstream service receives the subject, topic ID, explanation phase, chosen focus and the app's fixed card types. The original question, personal numbers, photos, school age, course profile, session ID and consent type stay local. Only `{"focus":n}` is accepted back. On a nonexistent option, extra fields, timeout, 503 or cancellation, the checked explanation and figure are kept. On success, the chosen checked paragraph is shown first in the same explanation and the provider and option number are saved; figure values, context, practice and verification remain the workbench's job.

Each service's endpoint, model, prices, extra request fields and reply checks come from configuration. The reservation per request is computed as 4,000 input tokens plus `maxTokens` output tokens at the configured prices, and may not exceed $0.04. For services whose `retention` is `may-retain-and-train`, the interface warns that the public card request may be retained and used for training. When `costField` is `reported`, the cost reported by the service is recorded; otherwise it is estimated from the prices.

A process reserves at most 8 requests and $0.02 by default. Adjust with `CF_NEXT_ONLINE_MAX_REQUESTS` and `CF_NEXT_ONLINE_MAX_USD`, up to 16 requests and $0.04. Budget is reserved before each attempt, a failure still uses one, and only one request runs at a time. Restarting creates a new local budget; the service bills at its published rates. Redirects, automatic retries and automatic provider switching are all disabled.

The Node server still listens only on the loopback address. For a separately configured private HTTPS proxy, set `CF_NEXT_PRIVATE_HTTPS_ORIGIN` to the exact outer HTTPS origin; the backend connection uses the loopback address and a loopback `Host`, keeps the real `Origin`, and strips externally supplied `Forwarded` and `X-Forwarded-*` fields. Access from real devices requires that private setup. `node --test tests/online-focus.test.mjs` checks the request body, exact preview, budget, error handling and continued local study, using local loopback and clearly marked test transports.

## Two-Step Synthetic Trial

If you have the credentials, start a separate loopback instance with `--synthetic`. Set `CF_NEXT_SYNTHETIC_LIVE=1`, `CF_NEXT_PROVIDERS_CONFIG` and `CF_NEXT_SYNTHETIC_PROVIDER` (an entry `id` from the configuration). The server process reads the key named by that entry's `keyEnv` and uses it only in the authorization header for that entry's endpoint. Normal starts and contract tests need no credentials. See [provider configuration](provider-config.md) for example commands.

The local `POST /api/tutor/synthetic` accepts only a JSON object with exactly `version=cfnext.provider.v1` and `fixtureId`, and rejects requests carrying a browser origin, forwarding headers, cookies, a query string or extra fields. Two fixed requests run in order.

1. `line-start` draws y=2x+1, selects x=4 and checks y=9.
2. `line-follow-up` uses the scene validated in the first step as the earlier context of the same synthetic session. It changes only the slope to −0.5, keeps the intercept, selects x=4 and checks y=−1. The response carries `scene` and `patch={m:-0.5,focusX:4}`, usable by the same restricted line component.

Each process accepts at most these two ordered upstream requests. If the first step fails, the sequence is closed. Each upstream request is limited to 1,000 output tokens, 4,000 input tokens, a 2,500-byte body, 20 seconds and a 32 KiB response. When `responseFormat` is `json_schema` a fixed strict schema is used; otherwise the system prompt gives a JSON example. Configured `requestExtras` and `headers` are added too. Caching, redirects, automatic retries and fallback providers are disabled. Results are rechecked locally against the same figure schema and arithmetic. The CLI records only the requested route, the returned model ID that passed the check, the structured figure, readings, total response time and usage. If any configured check fails (returned service, BYOK, reasoning content, cache headers, reported cost limit), the trial stops.

`node --test tests/provider-synthetic-json-object.test.mjs tests/provider-synthetic-json-schema.test.mjs` checks the versioned contract, upstream messages and figure validation offline with two fictional services. The tests use real loopback HTTP with explicitly injected upstream responses; neither the start command nor the tests make real inference calls on their own.
