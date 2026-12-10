# CF NEXT Harness: Deployment and Recovery

This covers version 0.1.0. Verify the ZIP checksum first, then start from a clean directory. You can rehearse both options below on the loopback address. Moving to real devices or serving others needs your own address, certificate and hosting.

## Choose How to Run It

| You want | How to start | What you get |
| --- | --- | --- |
| To run locally, or keep the simulated model connection | `./START.command` in the runtime package; defaults to `127.0.0.1:8874` | Six subjects, photo OCR, practice and PWA. No model is connected at first. You can choose to use the same-origin simulation preset. |
| A static website only | Unpack, generate a new directory with the command below, and serve it from the root of your own HTTPS origin | The same local lessons, OCR, practice and PWA. There are no Node endpoints, so the model test preset reports that the connection is unavailable and you can go straight back to studying. |

## Static Export

Run this in the unpacked runtime or source directory. The target directory must not exist yet.

```sh
node tools/export-static.mjs ../cf-next-static-0.1.0
```

The exporter verifies the bundled OCR files, then writes the front end, a service worker with the asset hashes filled in, the version marker and the licenses. The first line of output gives the version and the app shell fingerprint. Use the generated directory as the web root. Assets are loaded from the site root, so give the app its own domain or subdomain and serve `index.html` at `/`. If your site configuration uses a placeholder domain, replace it with the real one in your hosting and TLS settings, and keep the HTTPS scheme, port and root path consistent. Nothing in the app needs the domain entered.

- `/.well-known/cf-next-harness` returns the JSON version marker with `mode` set to `static`. Serve `/sw.js` with a JavaScript MIME type and `no-cache` or `no-store`. Serve `manifest.webmanifest` as `application/manifest+json`, `.mjs` and `.js` as JavaScript, `.wasm` as `application/wasm`, and `.traineddata` as `application/octet-stream`. Static files must keep their exported bytes; transfer compression is fine.
- Serve only the exported directory. Keep the `/.well-known` and OCR paths, do not rewrite `/api/*` or missing assets to the home page, and check that missing routes return 404. Reuse the content security policy, no-sniff, same-origin camera and frame-blocking rules from the [local server](../tools/serve.mjs). A static server has no route that forwards to a model.
- Deploy the complete exported directory. The `sw.js` in the source tree is bound to asset fingerprints only when Node starts or when you export, so only the generated version can verify and cache assets for offline use.

## Keeping the Node Endpoints

A normal start listens only on `127.0.0.1`, and the version marker reports `mode` as `disabled`. If you already have a private TLS proxy, forward the root path, assets and any endpoints you use from one HTTPS origin to `127.0.0.1:8874`. When forwarding, keep the `Host` sent to Node as the loopback address, keep the browser's real `Origin`, and strip any `Forwarded` and `X-Forwarded-*` headers supplied by the client. POST requests for the model simulation and the development contract must come directly from a loopback origin. Local study keeps working behind an HTTPS reverse proxy. For the optional online re-ranking, configure the exact HTTPS origin and process credentials for `/api/tutor/focus` only. See the [provider contract](provider-contract.md) (Chinese).

## Models and Data

No model is connected at first. A default start sends no photos, OCR output, confirmed questions, history or keys to any provider. Image OCR runs in the browser, and history stays in that browser's storage. The normal model import accepts only the sample shown in the interface; it goes to the local simulation on the same origin, and the temporary connection lives only in process and page memory. Switching back to local study needs no key, and if the test endpoint stops working you can select "Continue studying". A static site needs no import.

A real service is connected through the configuration file named by `CF_NEXT_PROVIDERS_CONFIG` (see [provider configuration](provider-config.md), Chinese). Inject credentials into the process from a secret manager; never put them in web pages, ZIP files, URLs or logs. Even with online re-ranking enabled, only the options on pre-reviewed cards are sent, and only after the user confirms. Photos and the original study text stay on the device.

## Same Origin, Updates and Rollback

1. An origin is the scheme, domain and port together. An old domain, a QA port and a different browser container each keep their own local history. Study carries over only when you upgrade on the same HTTPS root path in the same browser container. Keep the old address available before moving domains, and do not read an empty history on the new site as lost records.
2. Keep the last working ZIP and its SHA, or the whole static output. Prepare the new directory completely before switching the web root, rather than overwriting file by file. Open the site online once in the browser or from the installed icon, and wait until "Offline & install" shows the workbench and lessons as ready. English and Japanese OCR data are each cached on first use.
3. If a release fails, restore the previous complete output on the same origin. Keep browser storage. Wait for the new service worker to finish verifying, close every tab and installed window for the site, then reopen it. Before a full upgrade, check whether the old version can read history written by the new one; if it cannot read new question types, switch back to the new version. See [PWA rollback and device checks](pwa-device-acceptance.md) (Chinese).

## Troubleshooting

- Check the package SHA and the version marker (`version`, `revision`, `mode`). The browser may still be using an old service worker on the same origin: wait for the update to finish, close every window for the site and reopen. Start a QA instance only on a port you know is free, not on the one learners use.
- If offline support is not ready, check HTTPS, the MIME type of `/sw.js`, missing assets and whether the output is complete. Typing questions still works. An OCR language that is not cached yet has to be loaded online once. Keep the questions and history; do not clear all browser storage.
- If a question or answer asks for more information, read which scope or condition it says is missing, then use "Add details". Practice follows once it succeeds. If the model page fails, keep the saved question and explanation and continue locally. A failed request is not retried automatically and the provider is not switched.
- After the server stops, the cached workbench can reopen saved questions from the same browser and address. On a first visit, with a cold cache or from a different origin, open the original address online and wait until it is ready. Test with synthetic questions, and log only versions, steps, status and non-sensitive errors.
