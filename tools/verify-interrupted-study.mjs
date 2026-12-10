import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const own = fileURLToPath(new URL('../', import.meta.url));
const app = process.env.CF_NEXT_INTERRUPTED_APP ?? own;
const evidence = resolve(process.env.CF_NEXT_INTERRUPTED_EVIDENCE ?? join(own, 'artifacts', 'interrupted-study'));
const requireRecovery = !process.argv.includes('--observe');
const { openBrowser } = await import(pathToFileURL(join(app, 'tools/chromium.mjs')));
const { createAppServer } = await import(pathToFileURL(join(app, 'tools/serve.mjs')));
await mkdir(evidence, { recursive: true });
const server = await createAppServer({ mode: 'disabled' });
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
const shell = await fetch(origin + '/sw.js').then(response => response.text());
const revision = JSON.parse(shell.split('\n')[0].slice('self.CF_NEXT_SHELL = '.length, -1)).revision;
const cases = [];
const composerAnswer = '#current-turn [data-role="assistant"] .entry-text';
const textQuestion = 'For y = 4x + 3, find y at x = 5.';
const photoQuestion = 'Q78. Find the length VX.\nVW = 20 cm.';
const expected = { text: '23', image: '29 cm' };

const ready = page => page.waitFor(() => navigator.serviceWorker?.controller &&
  document.querySelectorAll('#subjects button').length === 6);
const shown = (page, selector) => page.evaluate(q => Boolean(document.querySelector(q)?.getClientRects().length), selector);
async function newTab(browser, offline = false) {
  const { targetId } = await browser.browserCall('Target.createTarget', { url: 'about:blank' });
  const page = await browser.attach(targetId);
  if (offline) await page.offline(true);
  await page.call('Page.navigate', { url: origin + '/' });
  await ready(page);
  return page;
}

async function prepareText(page) {
  await page.click('#ask-start');
  const inserted = await page.evaluate(text => {
    const input = document.getElementById('question');
    input.focus();
    const data = new DataTransfer();
    data.setData('text/plain', text);
    const allowed = input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    if (!allowed) return false;
    // Synthetic paste events do not insert text by themselves.
    input.setRangeText(text, 0, input.value.length, 'end');
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste', data: text }));
    return input.value === text;
  }, textQuestion);
  assert.equal(inserted, true);
}

async function preparePhoto(page) {
  await page.click('#scan-start');
  await page.click('#scan-album');
  await page.chooseFile('#image-file', join(app, 'tests/fixtures/geometry/manual-q78-page.png'));
  await page.waitFor(() => document.querySelector('#image-preview').naturalWidth &&
    !document.querySelector('#crop-stage').hidden && !document.querySelector('#worksheet-find').disabled);
  await page.type('#worksheet-number', '78');
  await page.click('#worksheet-find');
  await page.waitFor(() => !document.querySelector('#worksheet-find').disabled);
  await page.click('#worksheet-verify-region');
  await page.click('#start-ocr');
  await page.waitFor(() => document.querySelector('#image-dialog').dataset.reviewing === 'true', [], 25000);
  assert.match(await page.evaluate(() => document.querySelector('#extracted-text').value), /Find the length VX/u);
  await page.click('#triangle-student-open');
  await page.click('[data-triangle-option="0"]');
  await page.type('#extracted-text', photoQuestion);
  for (const [name, value] of [['label-one', 'V'], ['label-right', 'W'], ['label-two', 'X'], ['leg-one', '20 cm'], ['leg-two', '21 cm']]) {
    await page.type('#triangle-student-' + name, value);
  }
  await page.evaluate(() => {
    const select = document.querySelector('#triangle-student-target');
    select.value = 'VX';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.click('#triangle-verify');
}

async function holdWriteSlot(page) {
  // Keep a read/write transaction open without changing any data. This produces
  // the same queued write as a busy origin, without modifying the running app.
  await page.evaluate(() => new Promise((resolveStart, reject) => {
    const open = indexedDB.open('cfnext.learning', 1);
    open.onerror = reject;
    open.onsuccess = () => {
      const db = open.result;
      const work = db.transaction('snapshots', 'readwrite');
      const store = work.objectStore('snapshots');
      window.cfNextHoldWrite = true;
      window.cfNextWriteSlotReleased = false;
      work.oncomplete = work.onabort = () => {
        window.cfNextWriteSlotReleased = true;
        db.close();
      };
      const limit = performance.now() + 12000;
      let started = false;
      function next() {
        const request = store.get('cfnext.harness.v1');
        request.onsuccess = () => {
          if (!started) { started = true; resolveStart(); }
          if (window.cfNextHoldWrite && performance.now() < limit) next();
        };
        request.onerror = reject;
      }
      next();
    };
  }));
}

function inspectReopened(originKind, question, resultNeedle) {
  return new Promise(resolve => {
    const dbRequest = indexedDB.open('cfnext.learning', 1);
    dbRequest.onerror = () => resolve({ failed: true });
    dbRequest.onsuccess = () => {
      const db = dbRequest.result;
      const read = db.transaction('snapshots').objectStore('snapshots').get('cfnext.harness.v1');
      read.onerror = () => { db.close(); resolve({ failed: true }); };
      read.onsuccess = () => {
        db.close();
        const saved = JSON.parse(read.result?.value ?? 'null');
        const active = saved?.sessions?.find(item => item.id === saved.activeId);
        const hasAnswer = active?.messages?.some(item => item.role === 'assistant' && item.phase === 'explain' && item.text.includes(resultNeedle)) ?? false;
        resolve({
          status: document.documentElement.dataset.studyStorage,
          receipt: document.getElementById('study-save-receipt')?.innerText ?? '',
          retained: active?.problem?.text === question && active.problem.origin === originKind,
          hasAnswer, photoPixelsPersisted: /data:image\/|blob:http/iu.test(read.result?.value ?? ''),
          hadStoredSession: Boolean(active), retainedDiagram: active?.problem?.triangle?.points?.join('') === 'VWX' &&
            active.problem.triangle.legs?.join(',') === '20,21' && active.problem.triangle.unit === 'cm' &&
            active.problem.diagramSource === 'student-checked',
          diagramPending: Object.keys(localStorage).filter(key => key.startsWith('cfnext.study-pending.v1.')).length,
        });
      };
    };
  });
}

async function closeTab(browser, page) {
  assert.equal((await browser.browserCall('Target.closeTarget', { targetId: page.targetId })).success, true);
  const limit = performance.now() + 5000;
  while ((await browser.browserCall('Target.getTargets')).targetInfos.some(target => target.targetId === page.targetId)) {
    assert.ok(performance.now() < limit, 'The study tab did not close.');
    await delay(6);
  }
}

async function releaseWriteSlot(page) {
  await page.evaluate(() => { window.cfNextHoldWrite = false; });
  await page.waitFor(() => window.cfNextWriteSlotReleased);
}

async function run(kind, timing, busy) {
  const name = [kind, timing, busy ? 'busy' : 'ordinary'].join('-');
  if (process.env.CF_NEXT_INTERRUPTED_CASE && process.env.CF_NEXT_INTERRUPTED_CASE !== name) return;
  const row = { name, kind, timing, busy };
  let browser;
  try {
    browser = await openBrowser({ workspace: own, width: 390, height: 844, reducedMotion: true, pipe: true });
    row.browser = (await browser.browserCall('Browser.getVersion')).product;
    await browser.call('Page.navigate', { url: origin + '/' });
    await ready(browser);
    const page = await newTab(browser);
    if (kind === 'text') await prepareText(page);
    else await preparePhoto(page);
    if (busy) await holdWriteSlot(browser);
    const started = performance.now();
    const submit = kind === 'text' ? '#send-question' : '#image-confirm';
    if (timing === 'first-answer') {
      await page.click(submit);
      await page.waitFor(() => !document.querySelector('#explain').hidden && !document.querySelector('#explain').disabled);
      row.atClose = await page.evaluate((selector, needle) => new Promise((resolve, reject) => {
        const before = performance.now();
        const watcher = new MutationObserver(check);
        const timer = setTimeout(() => { watcher.disconnect(); reject(new Error('The first answer did not render')); }, 7500);
        function check() {
          if (!document.querySelector(selector)?.innerText.includes(needle)) return;
          watcher.disconnect();
          clearTimeout(timer);
          resolve({ status: document.documentElement.dataset.studyStorage, replyVisible: true,
            receipt: document.getElementById('study-save-receipt')?.innerText ?? '',
            msToAnswer: Math.round(performance.now() - before) });
        }
        watcher.observe(document.querySelector('#current-turn'), { childList: true, subtree: true, characterData: true });
        document.querySelector('#explain').click();
        check();
      }), composerAnswer, expected[kind]);
    } else {
      row.atClose = await page.evaluate((selector, answerSelector) => {
        document.querySelector(selector).click();
        return { status: document.documentElement.dataset.studyStorage,
          receipt: document.getElementById('study-save-receipt')?.innerText ?? '',
          replyVisible: Boolean(document.querySelector(answerSelector)?.getClientRects().length) };
      }, submit, composerAnswer);
      if (timing === 'half-second') {
        await delay(500);
        row.atClose = await page.evaluate(selector => ({
          status: document.documentElement.dataset.studyStorage,
          receipt: document.getElementById('study-save-receipt')?.innerText ?? '',
          replyVisible: Boolean(document.querySelector(selector)?.getClientRects().length),
        }), composerAnswer);
      }
    }
    await closeTab(browser, page);
    row.msFromSubmissionToClose = Math.round(performance.now() - started);
    if (busy) await releaseWriteSlot(browser);
    const reopened = await newTab(browser, true);
    if (!await shown(reopened, '#study') && await shown(reopened, '#continue-start')) await reopened.click('#continue-start');
    row.reopened = await reopened.evaluate(inspectReopened, kind, kind === 'text' ? textQuestion : photoQuestion, expected[kind]);
    row.reopened.reply = await reopened.evaluate(q => document.querySelector(q)?.innerText ?? '', composerAnswer);
    assert.deepEqual(reopened.events.errors, []);
    assert.deepEqual([page, reopened].flatMap(tab => tab.events.requests).filter(r => r.origin !== origin || r.method !== 'GET'), []);
    assert.equal(row.reopened.photoPixelsPersisted, false);
    if (requireRecovery) {
      assert.equal(row.reopened.retained, true, 'The newly submitted problem did not survive.');
      assert.equal(row.reopened.retainedDiagram, kind === 'image');
      assert.equal(row.reopened.diagramPending, 0, 'After replay, the extra checkpoint must be removed.');
      if (busy) {
        assert.equal(row.atClose.status, 'checkpoint');
        assert.equal(row.atClose.receipt, 'Ready to resume here · finishing save');
        assert.equal(row.reopened.status, 'recovered');
        assert.equal(row.reopened.receipt, 'Study recovered after closing');
      }
      if (timing === 'first-answer') {
        assert.equal(row.reopened.hasAnswer, true, 'The displayed first answer did not survive.');
        assert.match(row.reopened.reply, new RegExp(expected[kind], 'u'));
      }
      assert.ok(['ready', 'saved', 'browser', 'recovered'].includes(row.reopened.status));
    }
    await reopened.screenshot(join(evidence, name + '-reopened.png'));
    row.result = 'pass';
  } catch (error) {
    row.result = 'fail';
    row.error = error.stack ?? String(error);
  } finally {
    await browser?.close();
    cases.push(row);
    await writeFile(join(evidence, 'results.json'), JSON.stringify({ revision, requireRecovery, cases }, null, 2) + '\n');
    console.log(name, row.result, row.reopened?.retained, row.reopened?.hasAnswer, row.error?.split('\n')[0] ?? '');
  }
}

async function checkConcurrentRecovery() {
  const browser = await openBrowser({ workspace: own, width: 320, height: 790, reducedMotion: true, pipe: true });
  try {
    await browser.call('Page.navigate', { url: origin + '/' });
    await ready(browser);
    await prepareText(browser);
    await browser.click('#send-question');
    await browser.click('#explain');
    await browser.waitFor(() => document.documentElement.dataset.studyStorage === 'saved');
    const first = await newTab(browser);
    const stale = await newTab(browser);
    await holdWriteSlot(browser);
    await first.type('#question', 'Find y when x=2.');
    await first.click('#send-question');
    assert.equal(await first.evaluate(() => document.documentElement.dataset.studyStorage), 'checkpoint');
    assert.equal(await first.evaluate(() => {
      const receipt = document.getElementById('study-save-receipt');
      const bounds = receipt.getBoundingClientRect();
      return !receipt.hidden && bounds.top >= 0 && bounds.bottom <= innerHeight;
    }), true, 'The save status should be visible beside the newly displayed answer.');
    await first.screenshot(join(evidence, 'checkpoint-saving-320.png'));
    const observer = await newTab(browser);
    const currentReply = page => page.evaluate(q => document.querySelector(q)?.innerText ?? '', composerAnswer);
    assert.match(await currentReply(observer), /y=23/u, 'Opening a tab must not replay a live writer.');
    assert.equal(await shown(observer, '#study-storage-notice'), false);
    await closeTab(browser, observer);
    const lateQuestion = 'Find y when x=9.';
    await stale.type('#question', lateQuestion);
    await stale.click('#send-question');
    assert.equal(await stale.evaluate(() => document.documentElement.dataset.studyStorage), 'checkpoint');
    await closeTab(browser, stale);
    await releaseWriteSlot(browser);
    await first.waitFor(() => document.documentElement.dataset.studyStorage === 'saved');

    const cold = await newTab(browser, true);
    assert.match(await currentReply(cold), /y=11/u, 'The stale checkpoint must not overwrite the newer submission.');
    assert.equal(await cold.evaluate(() => document.getElementById('study-storage-draft').value), lateQuestion);
    assert.equal(await shown(cold, '#study-storage-restore'), true);
    await cold.screenshot(join(evidence, 'stale-draft-320.png'));
    await cold.click('#settings-button');
    await cold.click('#clear-data');
    await cold.click('#accept-confirm');
    await cold.waitFor(() => !document.querySelector('#settings-dialog').open);
    const afterClear = await newTab(browser, true);
    assert.equal(await shown(afterClear, '#continue-start'), false);
    assert.equal(await shown(afterClear, '#study-storage-notice'), false);
    const pending = await afterClear.evaluate(() => Object.keys(localStorage)
      .filter(key => key.startsWith('cfnext.study-pending.v1.')).length);
    assert.equal(pending, 0, 'Clearing study must remove abandoned snapshots.');
    for (const page of [browser, first, stale, observer, cold, afterClear]) {
      assert.deepEqual(page.events.errors, []);
      assert.deepEqual(page.events.requests.filter(r => r.origin !== origin || r.method !== 'GET'), []);
    }
    const results = { revision, transport: 'Chromium CDP + native IndexedDB and Web Locks',
      liveWriterNotReplayed: true, latestAnswerPreserved: true, staleQuestionAvailableForReview: true,
      clearRemovesAbandonedCheckpoints: true, dataOnOfflineReopen: false };
    await writeFile(join(evidence, 'concurrent-results.json'), JSON.stringify(results, null, 2) + '\\n');
    console.log('interleaved live/stale/reopen/clear pass');
  } finally { await browser.close(); }
}

try {
  if (process.argv.includes('--concurrency')) await checkConcurrentRecovery();
  else for (const busy of [false, true]) {
    for (const kind of ['text', 'image']) {
      for (const timing of ['immediate', 'first-answer', 'half-second']) await run(kind, timing, busy);
    }
  }
} finally {
  server.closeAllConnections();
  await new Promise(resolveClose => server.close(resolveClose));
}
if (cases.some(row => row.result !== 'pass')) process.exitCode = 1;
