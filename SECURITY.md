# Security policy

## Reporting a vulnerability

Please do **not** open a public issue for a security problem. Instead, use GitHub's private vulnerability reporting: open the repository's **Security** tab and choose **Report a vulnerability**.

Include what you found, how to reproduce it, and which version or commit you tested. Use synthetic data only and never real learner data. We aim to acknowledge reports within 7 days and will keep you informed until a fix or decision is published.

## Supported versions

Only the latest 0.x release receives security fixes.

## Scope

Reports are especially welcome for:

- The local server (`tools/serve.mjs`), for example anything that exposes it beyond `127.0.0.1`, bypasses its origin, consent or header checks, or reads files outside the web root.
- Online re-ranking (`POST /api/tutor/focus`), for example sending more than the previewed, consented request, leaking learner text, photos or keys to a provider, or exceeding the request and spending budget.
- Provider configuration, for example a configuration or reply that leads to credential disclosure, requests to unconfigured hosts, or overriding protected request fields.
- Learner data in the browser, for example data from one origin or profile becoming readable by another, or private content written to logs or exported files.
- The service worker and offline cache, for example cache poisoning or serving mismatched files across releases.

Out of scope: problems that need an already compromised machine or browser; a deployment's own HTTPS proxy setup; and the policies of third-party model providers that an operator chooses to configure.

## Handling secrets

Provider keys are read only from the server's environment and removed from it after reading. They must never appear in configuration files, URLs, the browser, logs or packages. If you find a key committed anywhere, report it privately as above.
