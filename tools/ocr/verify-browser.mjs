import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { createAppServer } from '../serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.CF_NEXT_OCR_PLAYWRIGHT ?? 'playwright');
const server = await createAppServer();
const listening = once(server, 'listening');
server.listen(0, '127.0.0.1');
await listening;
const origin = `http://127.0.0.1:${server.address().port}`;
const external = [];
const writes = [];
const ocrPaths = new Set();
let browser;

async function workbench(page) {
  const evidenceDirectory = process.env.CF_NEXT_OCR_EVIDENCE_DIR;
  if (evidenceDirectory) await mkdir(evidenceDirectory, { recursive: true });
  const screenshot = async (name) => {
    if (evidenceDirectory) await page.screenshot({ path: join(evidenceDirectory, name + '.png'), animations: 'disabled' });
  };

  async function upload(clear) {
    const jpeg = await page.evaluate((sharp) => {
      const canvas = document.createElement('canvas');
      canvas.width = 1040;
      canvas.height = 235;
      const paint = canvas.getContext('2d');
      paint.fillStyle = '#fff';
      paint.fillRect(0, 0, canvas.width, canvas.height);
      paint.fillStyle = '#111';
      if (sharp) {
        paint.font = '40px sans-serif';
        paint.fillText('Find y when x = 2.', 34, 95);
        paint.fillText('y = 3x - 1', 34, 170);
      } else {
        paint.font = '8px sans-serif';
        paint.filter = 'blur(4px)';
        paint.fillText('Find y when x = 2.', 34, 95);
      }
      return canvas.toDataURL('image/jpeg', .92).split(',')[1];
    }, clear);
    await page.locator('#image-file').setInputFiles({ name: 'synthetic-question.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpeg, 'base64') });
    await page.locator('#crop-stage').waitFor({ state: 'visible' });
    await page.locator('#start-ocr').click();
  }

  const messages = page.locator('.thread-entry[data-role="user"][data-active="true"]');
  const textarea = page.locator('#extracted-text');
  const warning = page.locator('#ocr-warnings');
  await upload(false);
  await warning.waitFor({ state: 'visible' });
  assert.match(await warning.innerText(), /没.*读清/);
  assert.equal(await textarea.inputValue(), '');
  assert.equal(await messages.count(), 0);
  await screenshot('ocr-unclear');
  await page.locator('#image-dialog [data-close]').click();

  await upload(true);
  await warning.waitFor({ state: 'visible' });
  assert.match(await warning.innerText(), /负号.*上下标/);
  const recognized = await textarea.inputValue();
  assert.match(recognized, /x = 2/);
  assert.equal(await messages.count(), 0);
  await screenshot('ocr-review');
  const corrected = '当 x = 2 时，求 y = 3x - 2 的 y。';
  await textarea.fill(corrected);
  assert.equal(await messages.count(), 0);
  await page.locator('#image-confirm').click();
  await messages.waitFor({ state: 'visible' });
  assert.equal(await messages.count(), 1);
  assert.match(await messages.innerText(), /求 y = 3x - 2 的 y/);
  await screenshot('ocr-confirmed');
  return { blurredPromptCreated: false, recognized, confirmed: corrected, activeTurns: 1 };
}

try {
  browser = await chromium.launch({ executablePath: process.env.CF_NEXT_OCR_CHROME, headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  context.on('request', (req) => {
    if (!req.url().startsWith(origin + '/')) external.push(req.url());
    if (req.method() !== 'GET') writes.push(req.method());
    if (req.url().startsWith(origin + '/assets/ocr/')) ocrPaths.add(new URL(req.url()).pathname);
  });
  await context.route('**/*', (route) => {
    return route.request().url().startsWith(origin + '/') ? route.continue() : route.abort();
  });

  const page = await context.newPage();
  await page.goto(origin);
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));

  async function scan(kind) {
    return page.evaluate(async (type) => {
      const { recognizeImage } = await import('/ocr/index.mjs');
      const canvas = document.createElement('canvas');
      canvas.width = 1040;
      canvas.height = 320;
      const paint = canvas.getContext('2d');
      paint.fillStyle = '#fff';
      paint.fillRect(0, 0, canvas.width, canvas.height);
      paint.fillStyle = '#111';
      if (type.startsWith('eng') || type === 'abort') {
        paint.font = '40px sans-serif';
        paint.fillText('SYNTHETIC HEADER TO EXCLUDE', 32, 58);
        paint.fillText('A river carries water.', 32, 160);
        paint.fillText('Why is the water moving?', 32, 225);
      } else if (type === 'jpn') {
        paint.font = '44px "Hiragino Sans", "Noto Sans CJK JP", sans-serif';
        paint.fillText('きょうは雨です。', 32, 130);
        paint.fillText('何を持っていきますか。', 32, 205);
      } else if (type === 'blur') {
        paint.font = '8px sans-serif';
        paint.filter = 'blur(4px)';
        paint.fillText('y = x − 5 + a₂', 32, 75);
      }
      const file = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      const controller = new AbortController();
      const workers = { created: 0, terminated: 0 };
      const actualWorker = window.Worker;
      window.Worker = class extends actualWorker {
        constructor(...args) {
          super(...args);
          workers.created += 1;
        }
        terminate() {
          workers.terminated += 1;
          super.terminate();
        }
      };
      try {
        const start = performance.now();
        const result = await recognizeImage(file, {
          language: type === 'jpn' ? 'jpn' : 'eng',
          crop: type.startsWith('eng') ? { x: 0, y: .28, width: 1, height: .64 } : undefined,
          signal: controller.signal,
          onProgress: ({ stage }) => {
            if (type === 'abort' && stage === 'engine') controller.abort();
          },
        });
        await new Promise(requestAnimationFrame);
        return { ...result, milliseconds: Math.round(performance.now() - start), workers };
      } finally {
        window.Worker = actualWorker;
      }
    }, kind);
  }

  await context.setOffline(true);
  await page.reload();
  const coldOffline = await scan('eng-cold-offline');
  await context.setOffline(false);
  const english = await scan('eng');
  const japanese = await scan('jpn');
  const blur = await scan('blur');
  const aborted = await scan('abort');
  const cached = await page.evaluate(async () => {
    const name = (await caches.keys()).find((key) => key.startsWith('cfnext-ocr-'));
    const cache = await caches.open(name);
    return (await cache.keys()).map((request) => new URL(request.url).pathname).sort();
  });
  await context.setOffline(true);
  await page.reload();
  const offline = await scan('eng-offline');
  await context.setOffline(false);
  await page.reload();
  const intake = await workbench(page);
  const expectedAssets = ['eng.traineddata', 'jpn.traineddata', 'tesseract-core-lstm.wasm.js', 'worker.min.js']
    .map((file) => `/assets/ocr/${file}`).sort();
  const evidence = { browser: browser.version(), english, japanese, blur, aborted, coldOffline, offline, cached, requests: [...ocrPaths].sort(), external, writes, intake };
  console.log(JSON.stringify(evidence, null, 2));

  assert.equal(english.status, 'confirm');
  assert.match(english.text, /A river carries water\.\s+Why is the water moving\?/);
  assert.doesNotMatch(english.text, /HEADER/);
  assert.equal(japanese.status, 'confirm');
  assert.match(japanese.text.replace(/\s/g, ''), /きょうは雨です。.*何を持っていきますか。/);
  assert.equal(blur.status, 'manual');
  assert.equal(blur.text, '');
  assert.equal(aborted.status, 'cancelled');
  assert.equal(coldOffline.status, 'manual');
  assert.equal(coldOffline.text, '');
  assert.equal(offline.status, 'confirm');
  assert.equal(offline.text, english.text);
  for (const outcome of [english, japanese, blur, aborted, coldOffline, offline]) {
    assert.deepEqual(outcome.workers, { created: 1, terminated: 1 });
  }
  assert.deepEqual(cached, expectedAssets);
  assert.deepEqual([...ocrPaths].sort(), expectedAssets);
  assert.deepEqual(external, []);
  assert.deepEqual(writes, []);
} finally {
  await browser?.close();
  server.close();
  server.closeAllConnections();
}
