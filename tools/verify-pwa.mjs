import assert from 'node:assert/strict';
import { once } from 'node:events';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ALPHA, configured } from '../tests/fixtures/providers.mjs';
import { ONLINE_FOCUS_PATH } from '../web/engine/online-protocol.mjs';
import { openBrowser } from './chromium.mjs';
import { createAppServer } from './serve.mjs';

const workspace = fileURLToPath(new URL('../', import.meta.url));
const evidenceDirectory = process.env.CF_NEXT_PWA_EVIDENCE_DIR ?? join(workspace, 'artifacts', 'pwa-acceptance');
const previousRoot = process.env.CF_NEXT_PWA_PREVIOUS_RELEASE;
const tmpDirectory = join(workspace, '.tmp');
await Promise.all([mkdir(evidenceDirectory, { recursive: true }), mkdir(tmpDirectory, { recursive: true })]);
const scratch = await mkdtemp(join(tmpDirectory, 'pwa-'));
const profileRoot = process.env.CF_NEXT_PWA_PROFILE_DIR ?? tmpDirectory;
await mkdir(profileRoot, { recursive: true });
const profile = await mkdtemp(join(profileRoot, 'pwa-profile-'));
const firstRoot = join(scratch, 'first');
const secondRoot = join(scratch, 'second');
const checks = [];
const pages = [];
let browser;
let app;
let server;
let origin;
let installed = false;
let report = {};

function pass(name, evidence) {
  checks.push({ name, result: 'pass', evidence });
  process.stdout.write('PASS ' + name + '\n');
}

async function revisionAt() {
  const worker = await fetch(origin + '/sw.js').then((response) => response.text());
  return JSON.parse(worker.split('\n')[0].slice('self.CF_NEXT_SHELL = '.length, -1));
}

async function openOrigin(page) {
  const timeOrigin = await page.evaluate(() => performance.timeOrigin);
  await page.call('Page.navigate', { url: origin + '/' });
  await page.waitFor((previous) => performance.timeOrigin !== previous &&
    navigator.serviceWorker?.controller && document.querySelectorAll('#subjects [data-subject]').length === 6,
  [timeOrigin], 17000);
}

function visualRevision(page) {
  return page.evaluate(() => ({
    style: getComputedStyle(document.documentElement).getPropertyValue('--cfnext-pwa-revision-proof').trim(),
    markup: document.querySelector('meta[name="cfnext-pwa-revision-proof"]')?.content ?? '',
  }));
}

async function verifyShell(page, build) {
  const result = await page.evaluate(async ({ revision, shell }) => {
    const cache = await caches.open('cfnext-shell-' + revision);
    const paths = Object.entries(shell);
    const errors = (await Promise.all(paths.map(async ([path, integrity]) => {
      const response = await cache.match(path);
      if (!response) return path;
      const raw = new Uint8Array(await crypto.subtle.digest('SHA-256', await response.arrayBuffer()));
      const hash = 'sha256-' + btoa(String.fromCharCode(...raw));
      return hash === integrity ? null : path;
    }))).filter(Boolean);
    return { assetCount: paths.length, errors };
  }, build);
  assert.deepEqual(result.errors, []);
  return result.assetCount;
}

function cacheInventory(page) {
  return page.evaluate(async () => {
    const names = (await caches.keys()).sort();
    return Promise.all(names.map(async (name) => {
      const cache = await caches.open(name);
      return {
        name,
        paths: (await cache.keys()).map((request) => new URL(request.url).pathname).sort(),
      };
    }));
  });
}

async function checkNoKeyCache(page, build) {
  const before = await cacheInventory(page);
  const reply = await page.evaluate(async (path) => {
    const response = await fetch(path);
    return { http: response.status, cache: response.headers.get('cache-control'), body: await response.json() };
  }, ONLINE_FOCUS_PATH);
  assert.equal(reply.http, 200);
  assert.equal(reply.body.status, 'unavailable');
  assert.deepEqual(reply.body.providers, []);
  assert.match(reply.cache, /no-store/i);
  assert.deepEqual(await cacheInventory(page), before);
  assert.ok(before.every(({ paths }) => !paths.some((path) => path.startsWith('/api/'))));
  await verifyShell(page, build);
  pass('No-key app can query capability without adding API requests or responses to the PWA cache', {
    http: reply.http, providers: reply.body.providers.length,
  });
}

async function chooseLanguage(page, locale) {
  await page.click('#language-button');
  await page.click('#language-list [data-locale="' + locale + '"]');
  await page.waitFor((expected) => document.documentElement.lang === expected && !document.querySelector('#language-dialog').open, [locale]);
}

async function checkIOSGuidance() {
  const guide = await openBrowser({ workspace, width: 390, height: 844, reducedMotion: true });
  pages.push(guide);
  try {
    await guide.call('Page.addScriptToEvaluateOnNewDocument', {
      source: 'Object.defineProperty(navigator, "userAgent", { value: "iPhone PWA copy check" });',
    });
    await openOrigin(guide);
    const expected = {
      en: [/old progress stays in Safari/i, /online once/i],
      es: [/progreso anterior se queda en Safari/i, /conexión una vez/i],
      'zh-Hans': [/旧进度仍在 Safari/u, /联网.*一次/u],
      'zh-Hant': [/舊進度仍在 Safari/u, /連線開啟.*一次/u],
      ja: [/以前の進捗は Safari に残ります/u, /オンラインで一度/u],
      ko: [/기존 진도는 Safari에 남습니다/u, /온라인에서 한 번/u],
    };
    for (const standalone of [false, true]) {
      await guide.evaluate((installed) => {
        Object.defineProperty(navigator, 'standalone', { configurable: true, value: installed });
        window.dispatchEvent(new Event('online'));
      }, standalone);
      for (const [locale, needs] of Object.entries(expected)) {
        await chooseLanguage(guide, locale);
        await guide.click('#device-button');
        const text = await guide.waitFor(() => {
          const note = document.querySelector('#ios-storage-note');
          return !note.hidden && note.innerText;
        });
        for (const phrase of needs) assert.match(text, phrase, locale);
        if ((!standalone && locale === 'es') || (standalone && locale === 'ja')) {
          await guide.evaluate(() => document.querySelector('#ios-storage-note').scrollIntoView({ block: 'center' }));
          await guide.screenshot(join(evidenceDirectory, 'ios-guidance-' + locale + '-simulated.png'));
        }
        await guide.click('#settings-dialog [data-close]');
      }
    }
    pass('Six iPhone handoff translations cover old Safari progress and first online launch', {
      locales: Object.keys(expected), branches: ['browser', 'standalone'], environment: 'Chromium UI branch simulation',
    });
  } finally {
    await guide.close();
  }
}

async function checkOnlineCache(page, build, transport) {
  const before = await cacheInventory(page);
  const visibleBlocks = () => page.evaluate(() => [...document.querySelectorAll(
    '#current-turn [data-role="assistant"] .entry-text p',
  )].map((node) => node.textContent));
  const originalOrder = await visibleBlocks();
  assert.ok(originalOrder.length > 1);
  await page.waitFor(() => {
    const action = document.querySelector('#online-focus');
    return !action.hidden && !action.disabled;
  });
  await page.click('#online-focus');
  await page.waitFor(() => document.querySelector('#online-dialog').open &&
    document.querySelector('#online-contract').hidden === false);
  assert.equal(await page.evaluate(() => document.querySelector('#online-confirm').disabled), true);
  const preview = await page.evaluate(() => {
    const dialog = document.querySelector('#online-dialog');
    dialog.querySelector('details').open = true;
    return document.querySelector('#online-wire').textContent;
  });
  const expectedProvider = ALPHA.model;
  const approved = JSON.parse(preview);
  assert.equal(approved.model, expectedProvider);
  const selection = JSON.parse(approved.messages[1].content);
  assert.deepEqual(Object.keys(selection), ['subject', 'topic', 'phase', 'intent', 'cards']);
  assert.equal(selection.subject, 'math');
  assert.equal(selection.topic, 'linear');
  assert.doesNotMatch(preview, /Find y for x|Set the slope to|data:image|Authorization/iu);
  assert.equal(transport.length, 0);
  await page.click('#online-dialog [data-close]');
  assert.equal(transport.length, 0);
  await page.click('#online-focus');
  await page.evaluate(() => {
    const select = document.querySelector('#online-consent');
    select.value = 'adult';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  assert.equal(transport.length, 0);
  await page.waitFor(() => !document.querySelector('#online-confirm').disabled);
  await page.screenshot(join(evidenceDirectory, '07-online-consent.png'));
  await page.click('#online-confirm');
  const completed = await page.waitFor(() => {
    const feedback = document.querySelector('#online-feedback');
    const status = feedback.dataset.status;
    return status && status !== 'pending' && { status, label: feedback.textContent };
  });
  assert.equal(completed.status, 'ok', completed.label);
  assert.match(completed.label, /local test transport/i);
  const focusedOrder = await visibleBlocks();
  assert.deepEqual(focusedOrder, [originalOrder[1], originalOrder[0], ...originalOrder.slice(2)]);
  assert.equal(transport.length, 1);
  assert.equal(transport[0].body, preview);
  assert.equal(transport[0].cache, 'no-store');
  assert.equal(transport[0].redirect, 'error');
  assert.deepEqual(await cacheInventory(page), before);
  assert.ok(before.every(({ paths }) => !paths.some((path) => path.startsWith('/api/'))));
  await verifyShell(page, build);
  await page.screenshot(join(evidenceDirectory, '08-online-contract-result.png'));

  await page.offline(true);
  try {
    await page.waitFor(() => navigator.onLine === false && document.querySelector('#online-focus').disabled &&
      !document.querySelector('#offline-banner').hidden && /offline/i.test(document.querySelector('#offline-banner').textContent));
    const availableOffline = await page.evaluate(async (path) => {
      try { return (await fetch(path)).ok; }
      catch { return false; }
    }, ONLINE_FOCUS_PATH);
    assert.equal(availableOffline, false);
    assert.equal(transport.length, 1);
    assert.deepEqual(await cacheInventory(page), before);
  } finally {
    await page.offline(false);
  }
  pass('Explicit consent triggers one loopback contract request whose preview and cache boundaries match', {
    mode: 'contract', providerModel: expectedProvider, injectedRequests: transport.length,
    externalRequests: 0, cacheUnchanged: true, availabilityReplayedOffline: false, checkedBlocksReordered: true,
  });
}

async function waitForRelease(page, build, version) {
  const expected = version === 'second' ? { style: 'second', markup: 'second' } : { style: '', markup: '' };
  const wantedCache = 'cfnext-shell-' + build.revision;
  let observed;
  // Close the former client. Navigating it away can preserve it in Chrome's back/forward cache.
  for (let attempt = 0; attempt < 4; attempt++) {
    const { targetId } = await browser.browserCall('Target.createTarget', { url: 'about:blank' });
    assert.equal((await browser.browserCall('Target.closeTarget', { targetId: page.targetId })).success, true);
    page = await browser.attach(targetId);
    pages.push(page);
    await delay(400);
    await openOrigin(page);
    const cachesInUse = await page.evaluate(async () => (await caches.keys()).filter((key) => key.startsWith('cfnext-shell-')));
    const ui = await visualRevision(page);
    observed = { cachesInUse, ui };
    if (cachesInUse.length === 1 && cachesInUse[0] === wantedCache &&
        ui.style === expected.style && ui.markup === expected.markup) return { page, assets: await verifyShell(page, build) };
  }
  assert.fail('The applied release did not match its full shell ' + build.revision + ': ' + JSON.stringify(observed));
}

async function checkUpdate(page, expected) {
  const outcome = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    const outcome = new Promise((resolve) => {
      const timer = setTimeout(() => resolve('timeout'), 9500);
      function watch() {
        const worker = registration.installing;
        if (!worker) return;
        worker.addEventListener('statechange', () => {
          if (!['installed', 'redundant'].includes(worker.state)) return;
          clearTimeout(timer);
          resolve(worker.state);
        });
      }
      registration.addEventListener('updatefound', watch, { once: true });
      watch();
    });
    registration.update().catch(() => {});
    return outcome;
  });
  assert.equal(outcome, expected);
}

async function launchApp() {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await attachAppWindow();
    } catch (error) {
      if (!error.message.includes('调试连接已关闭') || attempt === 2) throw error;
      await delay(1100);
    }
  }
}

async function attachAppWindow() {
  const { targetId } = await browser.browserCall('PWA.launch', { manifestId: origin + '/' });
  const { windowId } = await browser.browserCall('Browser.getWindowForTarget', { targetId });
  let appPage;
  // Some Chrome versions return an outer tab rather than the inspectable page.
  for (let attempt = 0; !appPage && attempt < 100; attempt++) {
    const { targetInfos } = await browser.browserCall('Target.getTargets');
    const candidates = targetInfos.filter(({ type, url }) => type === 'page' && url === origin + '/');
    for (const candidate of candidates) {
      const target = await browser.browserCall('Browser.getWindowForTarget', { targetId: candidate.targetId });
      if (target.windowId === windowId) { appPage = candidate; break; }
    }
    if (!appPage) await delay(60);
  }
  assert.ok(appPage, 'Chrome did not expose the installed app page');
  const result = await browser.attach(appPage.targetId);
  pages.push(result);
  await result.waitFor(() => matchMedia('(display-mode: standalone)').matches &&
    navigator.serviceWorker?.controller && document.querySelectorAll('#subjects [data-subject]').length === 6);
  return result;
}

async function useMath(page) {
  await page.click('#ask-start');
  const problem = 'Find y for x=4 in y=2x+1.';
  await page.type('#question', problem);
  await page.click('#send-question');
  await page.waitFor(() => !document.querySelector('#study').hidden && !document.querySelector('#explain').hidden);
  await page.click('#explain');
  await page.waitFor(() => document.querySelector('#scene [data-kind="line"] .ed-scene__readout')?.textContent === 'x = 4 · y = 9');
  await page.evaluate(() => { globalThis.initialGraph = document.querySelector('#scene svg'); });
  await page.type('#question', 'Keep the intercept. Set the slope to -0.5 at x=4.');
  await page.click('#send-question');
  await page.waitFor(() => {
    const readout = document.querySelector('#scene [data-kind="line"] .ed-scene__readout')?.textContent;
    return /^x = 4 · y = [-−]1$/.test(readout);
  });
  assert.ok(await page.evaluate(() => globalThis.initialGraph === document.querySelector('#scene svg')));
  await page.type('#question', 'Now read the graph at x=2.');
  await page.click('#send-question');
  await page.waitFor(() => document.querySelector('#scene [data-kind="line"] .ed-scene__readout')?.textContent === 'x = 2 · y = 0');
  assert.ok(await page.evaluate(() => globalThis.initialGraph === document.querySelector('#scene svg')));
  await page.evaluate(() => { document.querySelector('#scene input[type="range"]').focus(); });
  for (const type of ['keyDown', 'keyUp']) {
    await page.call('Input.dispatchKeyEvent', { type, key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 });
  }
  const x = await page.evaluate(() => Number(document.querySelector('#scene input[type="range"]').value));
  assert.equal(x, 1.5);
  await page.waitFor(() => document.documentElement.dataset.studyStorage === 'saved');
  return { x, problem };
}

async function compareStudy(page, saved) {
  const state = await page.waitFor(() => {
    const range = document.querySelector('#scene input[type="range"]');
    return range ? {
      x: Number(range.value),
      readout: document.querySelector('#scene .ed-scene__readout')?.textContent,
      thread: document.querySelector('#thread').textContent,
    } : false;
  });
  assert.equal(state.x, saved.x);
  assert.equal(state.readout, 'x = 1.5 · y = 0.25');
  assert.ok(state.thread.includes(saved.problem));
  assert.ok(state.thread.includes('Set the slope to -0.5'));
  assert.ok(state.thread.includes('Now read the graph at x=2'));
}

try {
  await cp(join(workspace, 'web'), firstRoot, { recursive: true });
  await cp(firstRoot, secondRoot, { recursive: true });
  const css = join(secondRoot, 'styles.css');
  const index = join(secondRoot, 'index.html');
  await Promise.all([
    readFile(css, 'utf8').then((source) => writeFile(css, source + '\n:root { --cfnext-pwa-revision-proof: second; }\n')),
    readFile(index, 'utf8').then((source) => writeFile(index,
      source.replace('</head>', '<meta name="cfnext-pwa-revision-proof" content="second"></head>'))),
  ]);
  const transport = [];
  let previous;
  let previousVersion;
  if (previousRoot) {
    previousVersion = JSON.parse(await readFile(join(previousRoot, 'package.json'), 'utf8')).version;
    const { createAppServer: createPreviousServer } = await import(pathToFileURL(join(previousRoot, 'tools', 'serve.mjs')));
    previous = (await createPreviousServer({ webRoot: join(previousRoot, 'web') })).listeners('request')[0];
  }
  const [first, second, online] = await Promise.all([
    createAppServer({ webRoot: firstRoot }),
    createAppServer({ webRoot: secondRoot }),
    createAppServer({
      webRoot: firstRoot,
      mode: 'online',
      tutorOptions: { onlineOptions: {
        providers: configured([[ALPHA, 'sk-cfnext-local-pwa-contract-test-placeholder']]),
        maxRequests: 1,
        fetchImpl: async (endpoint, { body, cache, redirect }) => {
          assert.equal(endpoint, ALPHA.endpoint);
          transport.push({ body, cache, redirect });
          return Response.json({
            model: ALPHA.model,
            choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: '{"focus":2}' } }],
            usage: { prompt_tokens: 80, completion_tokens: 9 },
          });
        },
      } },
    }),
  ]).then((servers) => servers.map((app) => app.listeners('request')[0]));
  let active = first;
  let corrupt = false;
  let corruptedResponses = 0;
  const apiResponses = [];
  server = createServer((req, res) => {
    if (req.url === ONLINE_FOCUS_PATH) res.once('finish', () => apiResponses.push({
      method: req.method, status: res.statusCode, cache: res.getHeader('cache-control'),
    }));
    if (corrupt && req.url === '/styles.css') {
      corruptedResponses++;
      res.writeHead(200, { 'Content-Type': 'text/css', 'Cache-Control': 'no-store' });
      res.end('/* Deliberately mismatched bytes for this test release. */');
      return;
    }
    active(req, res);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = 'http://127.0.0.1:' + server.address().port;
  const firstBuild = await revisionAt();

  browser = await openBrowser({ workspace, profile, headless: false, pipe: true, width: 390, height: 844, reducedMotion: true });
  pages.push(browser);
  const { product } = await browser.browserCall('Browser.getVersion');
  report = { browser: product, origin, environment: 'Headed desktop Chrome, isolated test profile, loopback', transport: 'Default no-key and injected local contract with a non-secret test placeholder. No upstream generation.' };
  await openOrigin(browser);
  assert.ok(await browser.evaluate(() => matchMedia('(display-mode: browser)').matches));
  assert.equal(await browser.evaluate(() => document.documentElement.lang), 'en');
  assert.equal(await browser.evaluate(() => document.title), 'CF NEXT Harness');
  assert.deepEqual((await browser.call('Page.getInstallabilityErrors')).installabilityErrors, []);
  const { appId } = await browser.call('Page.getAppId');
  assert.equal(appId, origin + '/');
  pass('Ordinary tab boots English and validates every offline shell byte', {
    revision: firstBuild.revision, assets: await verifyShell(browser, firstBuild),
  });

  await checkNoKeyCache(browser, firstBuild);
  for (const locale of ['es', 'zh-Hans', 'zh-Hant', 'ja', 'ko', 'en']) {
    await chooseLanguage(browser, locale);
    const filename = locale === 'en' ? '/manifest.webmanifest' : '/manifest.' + locale + '.webmanifest';
    const manifest = await browser.call('Page.getAppManifest');
    assert.equal(manifest.url, origin + filename);
    const localized = JSON.parse(manifest.data);
    assert.equal(localized.lang, locale);
    assert.equal(localized.name, await browser.evaluate(() => document.title));
    assert.equal((await browser.call('Page.getAppId')).appId, appId);
  }
  pass('Chrome reads six localized manifests under one install identity', { appId });
  await browser.screenshot(join(evidenceDirectory, '01-browser-tab-390.png'));
  await checkIOSGuidance();

  await browser.browserCall('PWA.install', { manifestId: appId, installUrlOrBundleUrl: origin + '/' }, 25000);
  installed = true;
  await browser.browserCall('PWA.changeAppUserSettings', { manifestId: appId, displayMode: 'standalone' });
  app = await launchApp();
  const tabWindow = await browser.browserCall('Browser.getWindowForTarget', { targetId: browser.targetId });
  const appWindow = await browser.browserCall('Browser.getWindowForTarget', { targetId: app.targetId });
  assert.notEqual(tabWindow.windowId, appWindow.windowId);
  await app.click('#device-button');
  const guide = await app.evaluate(() => document.querySelector('#install-guide').textContent);
  assert.match(guide, /installed app/i);
  await app.screenshot(join(evidenceDirectory, '02-installed-window.png'));
  await app.click('#settings-dialog [data-close]');
  const study = await useMath(app);
  await app.screenshot(join(evidenceDirectory, '03-standalone-study.png'));
  pass('Installed via Chrome PWA API, launched a separate window, and updated one graph through two follow-ups', {
    display: 'standalone', separateChromeWindow: true, sliderX: study.x,
  });

  await app.offline(true);
  await app.call('Page.reload');
  await app.waitFor(() => navigator.onLine === false && !document.querySelector('#offline-banner').hidden);
  await compareStudy(app, study);
  await app.screenshot(join(evidenceDirectory, '04-installed-offline.png'));
  await app.offline(false);
  await app.waitFor(() => navigator.onLine && document.querySelector('#offline-banner').hidden);
  pass('Installed window resumes the exact problem and slider after browser network interruption', { sliderX: study.x });

  active = second;
  corrupt = true;
  const secondBuild = await revisionAt();
  assert.notEqual(firstBuild.revision, secondBuild.revision);
  await checkUpdate(browser, 'redundant');
  assert.ok(corruptedResponses > 0);
  assert.deepEqual(await visualRevision(app), { style: '', markup: '' });
  assert.deepEqual(await browser.evaluate(async () => (await caches.keys()).filter((name) => name.startsWith('cfnext-shell-'))),
    ['cfnext-shell-' + firstBuild.revision]);
  await compareStudy(app, study);
  await verifyShell(browser, firstBuild);
  pass('Mismatched HTTP 200 asset aborts the update and preserves the active release', { attemptedRevision: secondBuild.revision });

  const inconsistentFetchRejected = await browser.evaluate(async (revision) => {
    const cache = await caches.open('cfnext-shell-' + revision);
    const path = '/styles.css';
    const saved = await cache.match(path);
    await cache.delete(path);
    try {
      await fetch(path);
      return false;
    } catch {
      return true;
    } finally {
      await cache.put(path, saved);
    }
  }, firstBuild.revision);
  assert.ok(inconsistentFetchRejected);
  pass('A missing old cache entry does not pull mismatched bytes from the new server');

  corrupt = false;
  await checkUpdate(browser, 'installed');
  await browser.waitFor(async () => Boolean((await navigator.serviceWorker.getRegistration()).waiting));
  await browser.waitFor(() => /update.+ready/i.test(document.querySelector('#device-notice').textContent));
  assert.deepEqual(await visualRevision(app), { style: '', markup: '' });
  assert.deepEqual(await visualRevision(browser), { style: '', markup: '' });
  await browser.click('#device-button');
  await browser.screenshot(join(evidenceDirectory, '05-update-waiting.png'));
  await browser.click('#settings-dialog [data-close]');
  await browser.browserCall('Target.closeTarget', { targetId: app.targetId });
  await browser.waitFor(async () => Boolean((await navigator.serviceWorker.getRegistration()).waiting));
  const upgraded = await waitForRelease(browser, secondBuild, 'second');
  await compareStudy(upgraded.page, study);
  pass('New release waits for both old clients, activates consistently, and preserves saved study', {
    revision: secondBuild.revision, assets: upgraded.assets,
  });

  active = first;
  await checkUpdate(upgraded.page, 'installed');
  const rollback = await waitForRelease(upgraded.page, firstBuild, 'first');
  await compareStudy(rollback.page, study);
  pass('Serving the previous release again rolls back the app without clearing study', {
    revision: firstBuild.revision, assets: rollback.assets,
  });
  if (previous) {
    active = previous;
    const previousBuild = await revisionAt();
    assert.notEqual(previousBuild.revision, firstBuild.revision);
    await checkUpdate(rollback.page, 'installed');
    const previousRelease = await waitForRelease(rollback.page, previousBuild, 'first');
    await compareStudy(previousRelease.page, study);
    await previousRelease.page.screenshot(join(evidenceDirectory, '09-previous-release-rollback.png'));
    await chooseLanguage(previousRelease.page, 'es');

    active = first;
    await checkUpdate(previousRelease.page, 'installed');
    const { page: migrated } = await waitForRelease(previousRelease.page, firstBuild, 'first');
    assert.equal(await migrated.evaluate(() => document.documentElement.lang), 'es');
    await chooseLanguage(migrated, 'zh-Hans');
    assert.equal((await migrated.call('Page.getAppId')).appId, appId);
    await openOrigin(migrated);
    assert.equal(await migrated.evaluate(() => document.documentElement.lang), 'zh-Hans');
    await compareStudy(migrated, study);
    await migrated.screenshot(join(evidenceDirectory, '10a-simplified-after-release-upgrade.png'));
    await chooseLanguage(migrated, 'en');
    await compareStudy(migrated, study);
    await migrated.screenshot(join(evidenceDirectory, '10-same-origin-release-upgrade.png'));
    pass('The previous packaged release and this release read the same saved study and locale on one origin', {
      previousVersion, previousRevision: previousBuild.revision, currentRevision: firstBuild.revision,
      previousAssets: previousRelease.assets, languagesPreserved: ['es', 'zh-Hans'],
    });
  }

  report.cold = { step: 'open installed window before force-quit' };
  active = online;
  app = await launchApp();
  await compareStudy(app, study);
  await checkOnlineCache(app, firstBuild, transport);
  await compareStudy(app, study);
  report.cold.step = 'close test server';
  await new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); });
  report.cold.step = 'force-quit browser';
  const exit = await browser.close({ force: true });
  assert.equal(exit.signal, 'SIGKILL');
  await assert.rejects(fetch(origin + '/'));
  report.cold.step = 'start browser with prior profile';
  // The native window helper can outlive the Chrome process for a short time.
  await delay(2300);
  browser = await openBrowser({ workspace, profile, headless: false, pipe: true, width: 390, height: 844, reducedMotion: true });
  pages.push(browser);
  report.cold.step = 'launch installed app';
  app = await launchApp();
  report.cold.step = 'compare saved study';
  await compareStudy(app, study);
  assert.match(await app.evaluate(() => document.querySelector('#current-turn [data-role="assistant"] .entry-label').textContent),
    /local test transport/i);
  report.cold.step = 'capture resumed graph';
  async function captureCold(page) {
    await page.evaluate(() => document.querySelector('#visual-panel').scrollIntoView({ block: 'start' }));
    await page.screenshot(join(evidenceDirectory, '06-cold-offline-resume.png'));
  }
  try {
    await captureCold(app);
  } catch (error) {
    if (!error.message.includes('调试连接已关闭')) throw error;
    await browser.browserCall('Browser.getVersion', {}, 1500);
    report.cold.step = 'relaunch native window after Chrome released the first';
    app = await launchApp();
    await compareStudy(app, study);
    await captureCold(app);
    report.nativeRelaunches = 1;
  }
  delete report.cold;
  pass('Cold relaunch of the installed app after forced browser quit and server shutdown', {
    serverReachable: false, priorProcess: exit, sliderX: study.x,
  });

  const requests = pages.flatMap((page) => page.events.requests);
  assert.ok(requests.every((request) => request.origin === origin));
  assert.deepEqual(requests.filter((request) => request.method !== 'GET'),
    [{ origin, path: ONLINE_FOCUS_PATH, method: 'POST' }]);
  assert.ok(apiResponses.every(({ cache }) => /no-store/i.test(cache)));
  assert.equal(apiResponses.filter(({ method, status }) => method === 'POST' && status === 200).length, 1);
  assert.deepEqual(pages.flatMap((page) => page.events.errors), []);
  pass('No unhandled app errors or external browser requests, with one consented local POST');
} catch (error) {
  await (app ?? browser)?.screenshot(join(evidenceDirectory, 'failure.png')).catch(() => {});
  await writeFile(join(evidenceDirectory, 'results.json'), JSON.stringify({ ...report, checks, failure: error.message }, null, 2) + '\n');
  throw error;
} finally {
  if (installed && browser) {
    await browser.browserCall('PWA.uninstall', { manifestId: origin + '/' }).catch((error) => {
      process.stderr.write('Chrome could not clean up the isolated test install: ' + error.message + '\n');
    });
  }
  await browser?.close();
  if (server?.listening) await new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); });
  await Promise.all([scratch, profile].map((directory) => rm(directory, { recursive: true, force: true })));
}

await rm(join(evidenceDirectory, 'failure.png'), { force: true });
await writeFile(join(evidenceDirectory, 'results.json'), JSON.stringify({
  ...report, checks, excluded: ['physical phone', 'private HTTPS', 'mobile camera and photo picker', 'mobile keyboard and safe areas'],
}, null, 2) + '\n');
