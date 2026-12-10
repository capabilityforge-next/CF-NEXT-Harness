import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { openBrowser } from './chromium.mjs';
import { createAppServer } from './serve.mjs';

import metadata from '../package.json' with { type: 'json' };

const workspace = fileURLToPath(new URL('../', import.meta.url));
const artifacts = join(workspace, 'artifacts', 'release-' + metadata.version, 'browser');
const fixture = join(workspace, 'tests', 'fixtures', 'cfnext-blurred-line.png');
await mkdir(artifacts, { recursive: true });
const server = await createAppServer();
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
const checks = [];
const pages = [];

function pass(name, evidence = undefined) {
  checks.push({ name, result: 'pass', ...(evidence ? { evidence } : {}) });
  process.stdout.write('PASS ' + name + '\n');
}

async function navigate(page) {
  await page.call('Page.navigate', { url: origin + '/' });
  await page.waitFor(() => document.querySelectorAll('#subjects [data-subject]').length === 6);
}

async function select(page, subject, topic) {
  await page.click("#subjects button[data-subject='" + subject + "']");
  await page.waitFor((id) => {
    const button = document.querySelector('#topic-list [data-topic="' + id + '"]');
    return button && !button.closest('[hidden]');
  }, [topic]);
  await page.click('#topic-list [data-topic="' + topic + '"]');
  await page.waitFor(() => !document.querySelector('#study').hidden && document.querySelector('#thread').innerText.trim());
}

async function ask(page, text, confirmed) {
  await page.type('#question', text);
  await page.click('#send-question');
  await page.waitFor(confirmed);
}

async function main() {
  const desktop = await openBrowser({ workspace, width: 1360, height: 940 });
  pages.push(desktop);
  await navigate(desktop);
  await desktop.waitFor(() => navigator.serviceWorker.controller != null);
  const metrics = await desktop.evaluate(async () => ({
    width: innerWidth, pageWidth: document.documentElement.scrollWidth,
    offlineReady: Boolean(navigator.serviceWorker.controller),
    offlineStore: (await caches.keys()).filter((key) => key.startsWith('cfnext-shell-')),
    webgpuAdvertised: Boolean(navigator.gpu), wasm: typeof WebAssembly !== 'undefined',
  }));
  assert.ok(metrics.pageWidth <= metrics.width);
  assert.ok(metrics.offlineReady);
  const manifest = await fetch(origin + '/manifest.webmanifest').then((response) => response.json());
  assert.equal(manifest.display, 'standalone');
  await desktop.screenshot(join(artifacts, '01-desktop-workbench.png'));
  pass('First load, six subject entries, PWA manifest and service worker', metrics);

  await select(desktop, 'math', 'linear');
  // Opening a topic shows its worked example (y = 2x + 1); a message in that session is a follow-up on that graph.
  await ask(desktop, '把 x 改成 4，y 是多少？', () => {
    const view = document.querySelector('#scene .ed-scene[data-kind="line"]');
    return view && /9/.test(view.innerText);
  });
  await desktop.evaluate(() => {
    globalThis.cfNextInitialSVG = document.querySelector('#scene svg.ed-scene__graph');
    globalThis.cfNextInitialAxis = document.querySelector('#scene .ed-scene__axis');
  });
  await ask(desktop, '保持截距，把斜率改成 -0.5。', () => {
    const view = document.querySelector('#scene .ed-scene[data-kind="line"]') || document.querySelector('#scene [data-kind="line"]');
    return view && /-0\.5|−0\.5/.test(view.innerText) && /(?:-|−)1\b/.test(view.innerText);
  });
  const graph = await desktop.evaluate(() => ({
    sameSvg: globalThis.cfNextInitialSVG === document.querySelector('#scene svg.ed-scene__graph'),
    sameAxis: globalThis.cfNextInitialAxis === document.querySelector('#scene .ed-scene__axis'),
    hasOriginalTurn: document.querySelector('#current-turn').innerText.includes('保持截距') && document.querySelector('#past-turn-list').textContent.includes('把 x 改成 4'),
    readout: (document.querySelector('#scene [data-kind="line"]') || document.querySelector('#scene')).innerText.slice(0, 400),
  }));
  assert.ok(graph.sameSvg && graph.sameAxis && graph.hasOriginalTurn, '追问应复用同一图及轴并保留话题。');
  await desktop.screenshot(join(artifacts, '02-math-follow-up.png'));
  pass('Two follow-ups on one topic keep the intercept and axes and recompute readings', graph);

  await desktop.click('#new-exercise');
  await desktop.waitFor(() => !document.querySelector('#exercise-panel').hidden && document.querySelector('#exercise-prompt').innerText.trim());
  const prompt = await desktop.evaluate(() => document.querySelector('#exercise-prompt').innerText);
  assert.equal(await desktop.evaluate(() => document.querySelector('#exercise-feedback').innerText.trim()), '');
  await desktop.type('#exercise-answer', '999');
  await desktop.type('#exercise-reason', '合成验收：测试独立首答与反馈。');
  await desktop.click('#submit-exercise');
  await desktop.waitFor(() => document.querySelector('#exercise-feedback').innerText.trim().length > 0);
  pass('New variant is answered first; feedback appears only after submitting', { prompt });

  await select(desktop, 'physics', 'motion');
  assert.equal(await desktop.evaluate(() => document.querySelector('#thread').textContent.includes('保持截距')), false);
  await desktop.waitFor(() => document.querySelector('#scene [data-kind="motion"]'));
  pass('Subject context is isolated after switching to physics');

  for (const [subject, topic, expectedKind] of [
    ['chemistry', 'balance', 'balance'],
    ['science', 'evidence', 'evidence'],
    ['english', 'reading', null],
    ['japanese', 'particles', null],
  ]) {
    await select(desktop, subject, topic);
    if (expectedKind) await desktop.waitFor((kind) => document.querySelector('#scene [data-kind="' + kind + '"]') != null, [expectedKind]);
    await desktop.click('#new-exercise');
    await desktop.waitFor(() => !document.querySelector('#exercise-panel').hidden && document.querySelector('#exercise-prompt').innerText.trim());
    pass(subject + ' topic and independent practice');
  }

  await desktop.click('#history-button');
  await desktop.waitFor(() => document.querySelector('#history-dialog').open && document.querySelector('#history-list [data-session]'));
  await desktop.evaluate(() => {
    const buttons = [...document.querySelectorAll('#history-list [data-session]')];
    const match = buttons.find((button) => /Math|Linear/.test(button.textContent));
    if (!match) throw new Error('Mathematics topic not found in history.');
    match.click();
  });
  await desktop.waitFor(() => !document.querySelector('#history-dialog').open && document.querySelector('#thread').textContent.includes('保持截距'));
  // The save-progress line (“finishing save”) turns into “Saved on this device”; take the baseline after it settles.
  await desktop.waitFor(() => !document.querySelector('#thread').innerText.includes('finishing save'));
  const beforePhoto = await desktop.evaluate(() => document.querySelector('#thread').innerText);
  await desktop.chooseFile('#image-file', fixture);
  await desktop.waitFor(() => document.querySelector('#image-dialog').open);
  assert.equal(await desktop.evaluate(() => document.querySelector('#thread').innerText), beforePhoto);
  await desktop.waitFor(() => !document.querySelector('#start-ocr').disabled);
  await desktop.click('#start-ocr');
  await desktop.waitFor(() => {
    const warning = document.querySelector('#ocr-warnings');
    return !warning.hidden && warning.innerText.trim();
  }, [], 22000);
  assert.equal(await desktop.evaluate(() => document.querySelector('#thread').innerText), beforePhoto);
  await desktop.type('#extracted-text', '已人工核对：已知 y=-2x+1，求 x=4 时的 y。');
  await desktop.screenshot(join(artifacts, '03-photo-confirmation.png'));
  await desktop.click('#image-confirm');
  await desktop.waitFor(() => !document.querySelector('#image-dialog').open &&
    document.querySelector('#thread').textContent.includes('已人工核对'));
  await desktop.click('#explain');
  await desktop.waitFor(() => {
    const scene = document.querySelector('#scene [data-kind="line"]');
    return scene && /(?:-|−)7\b/.test(scene.innerText);
  });
  pass('Noisy question image goes through local OCR, is corrected by hand and explained with the new condition');
  const absentPosts = desktop.events.requests.filter((item) => item.path.startsWith('/api/') && item.method !== 'GET');
  assert.deepEqual(absentPosts, []);
  pass('Normal study makes no API POST and loads no external HTTP resources');

  await desktop.offline(true);
  await desktop.call('Page.reload');
  await desktop.waitFor(() => navigator.onLine === false && document.querySelector('#subjects [data-subject="math"]'), [], 18000);
  await desktop.click('#history-button');
  await desktop.waitFor(() => document.querySelector('#history-dialog').open && document.querySelector('#history-list [data-session]'));
  await desktop.evaluate(() => {
    const buttons = [...document.querySelectorAll('#history-list [data-session]')];
    const match = buttons.find((button) => /Math|Linear/.test(button.textContent));
    if (match) match.click();
  });
  await desktop.waitFor(() => document.querySelector('#thread').textContent.includes('已人工核对'));
  await desktop.screenshot(join(artifacts, '04-offline-resume.png'));
  pass('App reloads with Chromium offline and resumes the same question');

  const mobileWidth = await openBrowser({ workspace, width: 390, height: 844, reducedMotion: true });
  pages.push(mobileWidth);
  await navigate(mobileWidth);
  await mobileWidth.waitFor(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const narrow = await mobileWidth.evaluate(() => ({
    width: innerWidth, contentWidth: document.documentElement.scrollWidth,
    inputVisible: Boolean(document.querySelector('#question').getClientRects().length),
  }));
  assert.ok(narrow.contentWidth <= narrow.width && narrow.inputVisible);
  await mobileWidth.screenshot(join(artifacts, '05-narrow-workbench.png'));
  await select(mobileWidth, 'math', 'linear');
  await mobileWidth.waitFor(() => document.querySelector('#scene input[type="range"]') != null);
  await mobileWidth.evaluate(() => {
    document.querySelector('#visual-panel').scrollIntoView({ block: 'start' });
    document.querySelector('#scene input[type="range"]').focus({ preventScroll: true });
  });
  async function press(key, code) {
    for (const type of ['keyDown', 'keyUp']) {
      await mobileWidth.call('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: code });
    }
  }
  await press('Home', 36);
  const atStart = await mobileWidth.evaluate(() => Number(document.querySelector('#scene input[type="range"]').value));
  await press('ArrowRight', 39);
  const next = await mobileWidth.evaluate(() => Number(document.querySelector('#scene input[type="range"]').value));
  assert.ok(next > atStart, '键盘右键须移动滑轨。');
  await mobileWidth.screenshot(join(artifacts, '06-narrow-study.png'));
  pass('390px desktop Chromium viewport, reduced motion and keyboard input on the figure', narrow);

  const errors = pages.flatMap((page) => page.events.errors);
  assert.deepEqual(errors, []);
  const outside = pages.flatMap((page) => page.events.requests).filter((item) => item.origin !== origin);
  assert.deepEqual(outside, []);
  pass('No console errors or cross-origin requests at either viewport');
}

try {
  await main();
  await writeFile(join(artifacts, 'browser-results.json'), JSON.stringify({
    environment: 'Desktop Chromium on loopback; narrow viewport is not a phone',
    upstream: 'not called',
    checks,
  }, null, 2) + '\n');
} catch (error) {
  await Promise.allSettled(pages.map((page, index) => page.screenshot(join(artifacts, 'failure-' + index + '.png'))));
  throw error;
} finally {
  await Promise.allSettled(pages.map((page) => page.close()));
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
}
