import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { openBrowser } from '../tools/chromium.mjs';
import { createAppServer } from '../tools/serve.mjs';
import { startPwa } from '../web/pwa.mjs';

const message = 'cfnext:cache-readiness';
const revision = '0123456789abcdef';
const appCache = 'cfnext-shell-' + revision;
const ocrCache = 'cfnext-ocr-ocrrev';
const shellFiles = ['/', '/app.mjs', '/skills/index.mjs', '/i18n/learning.mjs'];
const engineFiles = ['/assets/ocr/worker.min.js', '/assets/ocr/tesseract-core-lstm.wasm.js'];
const eng = '/assets/ocr/eng.traineddata';
const jpn = '/assets/ocr/jpn.traineddata';
const workerSource = await readFile(new URL('../web/sw.js', import.meta.url), 'utf8');

function executeWorker(storage, ocrFiles = [...engineFiles, eng, jpn]) {
  const reads = [];
  const handlers = new Map();
  runInNewContext(workerSource, {
    self: {
      CF_NEXT_SHELL: {
        revision, ocrRevision: 'ocrrev',
        shell: Object.fromEntries(shellFiles.map((path) => [path, 'fixture'])),
        ocr: Object.fromEntries(ocrFiles.map((path) => [path, 'fixture'])),
      },
      addEventListener: (type, handler) => handlers.set(type, handler),
    },
    caches: {
      async match(path, { cacheName }) {
        reads.push([cacheName, path]);
        const cache = storage.get(cacheName);
        if (cache === null) throw new Error('CacheStorage inaccessible');
        return cache?.has(path) ? { ok: true } : undefined;
      },
    },
  });
  return {
    reads,
    async status() {
      let pending;
      let reply;
      handlers.get('message')({
        data: { type: message },
        ports: [{ postMessage: (data) => { reply = structuredClone(data); } }],
        waitUntil: (operation) => { pending = operation; },
      });
      await pending;
      return reply;
    },
  };
}

test('the worker checks only its revision, and keeps the two OCR packs lazy and independent', async () => {
  const storage = new Map([
    ['cfnext-shell-older', new Set(shellFiles)],
    ['cfnext-ocr-older', new Set([...engineFiles, eng, jpn])],
    [appCache, new Set(shellFiles)],
  ]);
  const worker = executeWorker(storage);
  assert.deepEqual(await worker.status(), {
    type: message, revision, shell: 'ready', courses: 'ready', ocr: { eng: 'pending', jpn: 'pending' },
  });
  const languages = new Set([...engineFiles, eng]);
  storage.set(ocrCache, languages);
  assert.deepEqual((await worker.status()).ocr, { eng: 'ready', jpn: 'pending' });
  languages.add(jpn);
  assert.deepEqual((await worker.status()).ocr, { eng: 'ready', jpn: 'ready' });
  languages.delete(engineFiles[1]);
  assert.deepEqual((await worker.status()).ocr, { eng: 'pending', jpn: 'pending' });
  storage.get(appCache).delete('/i18n/learning.mjs');
  const incomplete = await worker.status();
  assert.equal(incomplete.shell, 'pending');
  assert.equal(incomplete.courses, 'pending');
  assert.ok(worker.reads.every(([cache]) => cache === appCache || cache === ocrCache));
});

test('a missing language asset or unreadable cache has no positive evidence', async () => {
  const worker = executeWorker(new Map([[ocrCache, null]]), [...engineFiles, eng]);
  assert.deepEqual(await worker.status(), {
    type: message, revision, shell: 'pending', courses: 'pending', ocr: { eng: 'unavailable', jpn: 'unavailable' },
  });
  assert.equal(worker.reads.some(([, path]) => path === jpn), false);
});

function browserEnvironment(t, { secure = true } = {}) {
  const serviceWorker = new EventTarget();
  serviceWorker.register = async () => new EventTarget();
  const navigator = { onLine: true, userAgent: 'Android test browser', standalone: false, serviceWorker };
  const media = Object.assign(new EventTarget(), { matches: false });
  const globals = {
    navigator, isSecureContext: secure, window: new EventTarget(), document: new EventTarget(), matchMedia: () => media,
  };
  for (const [name, value] of Object.entries(globals)) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
    t.after(() => {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    });
  }
  return { navigator, serviceWorker, media };
}

function response(release = revision) {
  return { type: message, revision: release, shell: 'ready', courses: 'ready', ocr: { eng: 'ready', jpn: 'pending' } };
}

test('the page ignores a superseded controller reply and reports cache eviction on refresh', async (t) => {
  const { serviceWorker, media } = browserEnvironment(t);
  let status;
  const pwa = startPwa((next) => { status = next; });
  assert.equal(status.shell, 'pending');
  assert.equal(status.ready, false);
  assert.equal(status.platform, 'android');
  assert.equal(status.standalone, false);

  let replyFirst;
  serviceWorker.controller = {
    postMessage(data, [port]) { replyFirst = () => port.postMessage(response()); },
  };
  const firstRefresh = pwa.refreshReadiness();
  const current = 'abcdef0123456789';
  let assets = response(current);
  serviceWorker.controller = { postMessage(data, [port]) { port.postMessage(assets); } };
  serviceWorker.dispatchEvent(new Event('controllerchange'));
  assert.equal(status.revision, null);
  await pwa.refreshReadiness();
  assert.equal(status.revision, current);
  assert.equal(status.ready, true);
  assert.deepEqual(status.ocr, { eng: 'ready', jpn: 'pending' });

  replyFirst();
  await firstRefresh;
  assert.equal(status.revision, current);
  media.matches = true;
  media.dispatchEvent(new Event('change'));
  assert.equal(status.standalone, true);

  assets = { ...response(current), shell: 'pending', courses: 'pending', ocr: { eng: 'pending', jpn: 'pending' } };
  await pwa.refreshReadiness();
  assert.equal(status.ready, false);
  assert.equal(status.courses, 'pending');
  assert.deepEqual(status.ocr, { eng: 'pending', jpn: 'pending' });

  assets = { ...assets, revision: 'wrong-format' };
  await pwa.refreshReadiness();
  assert.equal(status.revision, null);
  assert.equal(status.shell, 'unavailable');
});

test('an insecure browser context reports PWA cache unavailable', async (t) => {
  const { serviceWorker } = browserEnvironment(t, { secure: false });
  serviceWorker.register = () => assert.fail('registration attempted without a secure context');
  let status;
  const pwa = startPwa((next) => { status = next; });
  await pwa.refreshReadiness();
  assert.equal(status.supported, false);
  assert.equal(status.revision, null);
  assert.equal(status.shell, 'unavailable');
  assert.equal(status.courses, 'unavailable');
  assert.deepEqual(status.ocr, { eng: 'unavailable', jpn: 'unavailable' });
});

test('isolated Chromium reports real English and Japanese OCR caches before and after an offline reload', {
  skip: process.env.CF_NEXT_TEST_READINESS_IN_CHROME !== '1',
}, async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'cfnext-ready-'));
  const app = await createAppServer({ mode: 'disabled' });
  let page;
  async function stopServer() {
    if (!app.listening) return;
    await new Promise((resolve) => {
      app.close(resolve);
      app.closeAllConnections();
    });
  }
  t.after(async () => {
    await page?.close();
    await stopServer();
    await rm(directory, { recursive: true, force: true });
  });
  app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  const origin = 'http://127.0.0.1:' + app.address().port;
  const worker = await fetch(origin + '/sw.js').then((response) => response.text());
  const { revision } = JSON.parse(worker.split('\n')[0].slice('self.CF_NEXT_SHELL = '.length, -1));
  page = await openBrowser({ workspace: directory, profile: directory, width: 390, height: 844, pipe: true });

  async function inspect() {
    await page.waitFor(() => navigator.serviceWorker?.controller);
    return page.evaluate(async () => {
      const { startPwa } = await import('/pwa.mjs');
      window.readinessProbe = startPwa((status) => { window.readinessStatus = status; });
      await window.readinessProbe.refreshReadiness();
      return window.readinessStatus;
    });
  }

  await page.call('Page.navigate', { url: origin + '/' });
  const initial = await inspect();
  assert.equal(initial.revision, revision);
  assert.equal(initial.standalone, false);
  assert.equal(initial.shell, 'ready');
  assert.equal(initial.courses, 'ready');
  assert.deepEqual(initial.ocr, { eng: 'pending', jpn: 'pending' });

  const recognized = [];
  for (const [language, text] of [
    ['eng', 'Find the width of the rectangle.'],
    ['jpn', 'きょうはほんをよみます。'],
  ]) {
    const scan = await page.evaluate(async (language, text) => {
      const { recognizeImage } = await import('/ocr/index.mjs');
      const canvas = Object.assign(document.createElement('canvas'), { width: 900, height: 180 });
      const ink = canvas.getContext('2d');
      ink.fillStyle = 'white';
      ink.fillRect(0, 0, canvas.width, canvas.height);
      ink.fillStyle = 'black';
      ink.font = '46px sans-serif';
      ink.fillText(text, 36, 94);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve));
      const photo = new File([blob], 'synthetic-readiness.png', { type: 'image/png' });
      const result = await recognizeImage(photo, { language });
      await window.readinessProbe.refreshReadiness();
      return { recognition: result.status, readText: Boolean(result.text?.trim()), ...window.readinessStatus.ocr };
    }, language, text);
    assert.equal(scan.recognition, 'confirm');
    assert.equal(scan.readText, true);
    assert.equal(scan.eng, 'ready');
    assert.equal(scan.jpn, language === 'eng' ? 'pending' : 'ready');
    recognized.push({ language, ...scan });
  }

  await stopServer();
  await assert.rejects(fetch(origin + '/'));
  const before = await page.evaluate(() => performance.timeOrigin);
  await page.call('Page.reload');
  await page.waitFor((time) => performance.timeOrigin !== time && !!document.querySelector('#subjects'), [before]);
  const offline = await inspect();
  assert.equal(offline.revision, revision);
  assert.equal(offline.shell, 'ready');
  assert.equal(offline.courses, 'ready');
  assert.deepEqual(offline.ocr, { eng: 'ready', jpn: 'ready' });
  assert.ok(page.events.requests.every((request) => request.origin === origin && request.method === 'GET'));
  const { product: browser } = await page.browserCall('Browser.getVersion');
  t.diagnostic(JSON.stringify({ browser, viewport: '390 × 844 CSS px', revision, initial: initial.ocr, recognized,
    afterLoopbackServerStopped: { shell: offline.shell, courses: offline.courses, ...offline.ocr } }));
});
