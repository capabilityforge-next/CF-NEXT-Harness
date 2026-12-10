import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBrowser } from './chromium.mjs';
import { createAppServer } from './serve.mjs';

const workspace = fileURLToPath(new URL('../', import.meta.url));
const target = resolve(process.env.CF_NEXT_STUDENT_DIAGRAM_EVIDENCE ?? join(workspace, 'artifacts', 'student-diagram'));
const figures = join(workspace, 'tests', 'fixtures', 'geometry');
const server = await createAppServer({ mode: 'disabled' });
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
const sw = await fetch(origin + '/sw.js').then((reply) => reply.text());
const revision = JSON.parse(sw.split('\n')[0].slice('self.CF_NEXT_SHELL = '.length, -1)).revision;
await mkdir(target, { recursive: true });
const cases = [];
let browser;

const problem = 'Q78. Find the length VX.\nVW = 20 cm.';
const visible = (page, selector) => page.evaluate((query) => Boolean(document.querySelector(query)?.getClientRects().length), selector);
const text = (page, selector) => page.evaluate((query) => document.querySelector(query)?.innerText ?? '', selector);
const reply = (page) => text(page, '#current-turn [data-role="assistant"] .entry-text');
const step = (action) => '.ed-steps__controls button[data-action="' + action + '"]';

async function sceneReady(page) {
  await page.waitFor(() => navigator.serviceWorker.controller && document.querySelectorAll('#subjects button').length === 6);
}
async function snapshot(page, name, selector) {
  await page.evaluate((query) => document.querySelector(query).scrollIntoView({ block: 'center' }), selector);
  await page.screenshot(join(target, name + '.png'));
}
async function scan(page, file) {
  await page.click('#scan-start');
  await page.click('#scan-album');
  await page.chooseFile('#image-file', join(figures, file));
  await page.waitFor(() => document.querySelector('#image-preview').naturalWidth && !document.querySelector('#crop-stage').hidden &&
    !document.querySelector('#worksheet-find').disabled);
}
async function find78(page) {
  await page.type('#worksheet-number', '78');
  await page.waitFor(() => !document.querySelector('#worksheet-find').disabled);
  await page.click('#worksheet-find');
  await page.waitFor(() => !document.querySelector('#worksheet-find').disabled);
  const found = await page.evaluate(() => ({
    selected: document.querySelector('#worksheet-candidates [aria-pressed="true"]')?.textContent ?? '',
    crop: [...document.querySelectorAll('.crop-fields input')].map(({ value }) => Number(value) / 100),
  }));
  assert.match(found.selected, /78/u);
  const [left, top, w, h] = found.crop;
  return {
    ...found,
    // Includes each printed vertex, both numeric labels and both lines of the question.
    complete: left <= .065 && top <= .270 && left + w >= .774 && top + h >= .741,
  };
}
async function crop(page, values) {
  await page.evaluate((values) => {
    document.querySelector('#crop-detail').open = true;
    const fields = [...document.querySelectorAll('.crop-fields input')];
    fields.forEach((field, i) => { field.value = String(values[i]); });
    fields.at(-1).dispatchEvent(new Event('change', { bubbles: true }));
  }, values);
  if (await page.evaluate(() => !document.querySelector('#apply-crop').disabled)) await page.click('#apply-crop');
}
async function recognize(page) {
  if (await page.evaluate(() => {
    const region = document.querySelector('#worksheet-verify-region');
    return region.getClientRects().length && !region.checked;
  })) await page.click('#worksheet-verify-region');
  await page.click('#start-ocr');
  await page.waitFor(() => !document.querySelector('#start-ocr').disabled &&
    Boolean(document.querySelector('#ocr-progress').textContent), [], 25000);
  const inspected = await page.evaluate(() => ({
    text: document.querySelector('#extracted-text').value,
    status: document.querySelector('#triangle-status').textContent,
    reported: [...document.querySelectorAll('#triangle-evidence li')].map(({ textContent }) => textContent),
    allowsAutomaticCheck: !document.querySelector('#triangle-verify-wrap').hidden,
    allowsManualReview: !document.querySelector('#triangle-student-open').hidden,
    hasStartAction: !document.querySelector('#image-confirm').hidden,
    hasOriginal: !document.querySelector('#worksheet-selected').hidden,
  }));
  assert.ok(inspected.hasOriginal, JSON.stringify(inspected));
  assert.equal(inspected.hasStartAction, false, 'A photo may not start without checked conditions');
  assert.match(inspected.text, /Find the length VX/iu);
  return inspected;
}
async function selectSide(page, side) {
  await page.evaluate((value) => {
    const select = document.querySelector('#triangle-student-target');
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }, side);
}
async function openManual(page) {
  await page.click('#triangle-student-open');
  assert.equal(await visible(page, '#triangle-student-readings'), false);
  assert.equal(await visible(page, '#image-confirm'), false);
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('[data-triangle-corner]')].map((node) => node.getAttribute('aria-pressed'))),
    ['false', 'false', 'false']);
}
async function enterDiagram(page, keyboard = false) {
  await openManual(page);
  // W is the leftmost printed corner in the tilted original.
  const corner = '[data-triangle-corner="0"]';
  if (keyboard) {
    await snapshot(page, '03-choose-visible-square', '#triangle-student-photo');
    await page.evaluate((selector) => document.querySelector(selector).focus(), corner);
    const space = { key: ' ', code: 'Space', windowsVirtualKeyCode: 32, nativeVirtualKeyCode: 49 };
    await page.call('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...space });
    await page.call('Input.dispatchKeyEvent', { type: 'keyUp', ...space });
    await page.waitFor(() => !document.querySelector('#triangle-student-readings').hidden, [], 1600);
  } else {
    await page.click(corner);
  }
  assert.ok(await visible(page, '#triangle-student-readings'));
  for (const [id, value] of [
    ['label-one', 'V'], ['label-right', 'W'], ['label-two', 'X'], ['leg-one', '20 cm'], ['leg-two', '21 cm'],
  ]) await page.type('#triangle-student-' + id, value);
  assert.equal(await visible(page, '#image-confirm'), false);
  assert.equal(await visible(page, '#triangle-verify'), false, 'There is no default requested side');
  await selectSide(page, 'VW');
  assert.equal(await visible(page, '#triangle-verify'), false, 'The selected side must be the requested hypotenuse');
  await selectSide(page, 'VX');
  assert.ok(await visible(page, '#triangle-verify'), await text(page, '#triangle-status'));
}
async function ask(page, input) {
  await page.type('#question', input);
  await page.click('#send-question');
}

async function run(id, scenario, { locale = 'en', width = 390, ocrGlyphWarnings = false } = {}) {
  const row = { id, locale, width };
  const page = await openBrowser({ workspace, width, height: 844, pipe: true });
  try {
    browser ??= (await page.browserCall('Browser.getVersion')).product;
    await page.call('Page.navigate', { url: origin + '/' });
    await sceneReady(page);
    if (locale !== 'en') {
      await page.click('#language-button');
      await page.click('#language-list [data-locale="' + locale + '"]');
    }
    await scenario(page, row);
    const knownGlyphMessage = /^(?:Image too small to scale!! \(\d+x\d+ vs min width of \d+\)|Line cannot be recognized!!)$/u;
    if (ocrGlyphWarnings) row.ocrWarnings = page.events.errors.filter((reason) => knownGlyphMessage.test(reason));
    assert.deepEqual(page.events.errors.filter((reason) => !ocrGlyphWarnings || !knownGlyphMessage.test(reason)), []);
    assert.ok(page.events.requests.every((request) => request.origin === origin && request.method === 'GET'));
    row.result = 'pass';
  } catch (error) {
    row.result = 'fail';
    row.error = String(error.stack ?? error);
    await page.screenshot(join(target, id + '-failed.png')).catch(() => {});
  } finally {
    row.outgoing = page.events.requests.filter((request) => request.origin !== origin || request.method !== 'GET');
    cases.push(row);
    console.log(id, row.result, row.error?.split('\n')[0] ?? '');
    await writeFile(join(target, 'results.json'), JSON.stringify({ revision, browser, cases }, null, 2));
    await page.close();
  }
}

try {
  await run('original-page-diagnosis', async (page, row) => {
    await scan(page, 'manual-q78-page.png');
    row.initial = await find78(page);
    await snapshot(page, '01-original-page-selection', '#crop-visual');
    row.adjusted = !row.initial.complete;
    if (row.adjusted) await crop(page, [4, 23.4, 86.4, 55.8]);
    row.review = await recognize(page);
    assert.equal(row.review.allowsAutomaticCheck, false);
    assert.equal(row.review.allowsManualReview, true);
  });

  await run('direct-complete-crop-diagnosis', async (page, row) => {
    await scan(page, 'manual-q78-tilted.png');
    assert.equal(await visible(page, '#worksheet-verify-region'), false);
    row.review = await recognize(page);
    assert.equal(row.review.allowsAutomaticCheck, false);
    assert.equal(row.review.allowsManualReview, true);
    await snapshot(page, '02-complete-crop-review', '#triangle-review');
  });

  await run('straight-print-comparison', async (page, row) => {
    await scan(page, 'manual-q78-clear.png');
    row.review = await recognize(page);
    assert.ok(row.review.reported.some((readout) => /Possible right-angle square\. Check the original\./u.test(readout)));
    assert.equal(row.review.hasStartAction, false);
    if (!row.review.allowsAutomaticCheck) {
      row.manualValueEntry = true;
      await page.type('#triangle-leg-one', '20 cm');
      await page.type('#triangle-leg-two', '21 cm');
    }
    await page.click('#triangle-verify');
    await page.click('#image-confirm');
    await page.click('#explain');
    row.answer = await reply(page);
    assert.match(row.answer, /VX = √841 = 29 cm/u);
  }, { ocrGlyphWarnings: true });

  await run('manual-original-photo-teaching', async (page, row) => {
    await scan(page, 'manual-q78-page.png');
    row.initial = await find78(page);
    if (!row.initial.complete) await crop(page, [4, 23.4, 86.4, 55.8]);
    row.review = await recognize(page);
    await page.type('#extracted-text', problem);
    await enterDiagram(page, true);
    await snapshot(page, '04-checked-values-and-side', '#triangle-student-readings');
    await page.type('#extracted-text', problem.replace('20', '19'));
    assert.equal(await visible(page, '#image-confirm'), false);
    assert.equal(await visible(page, '#triangle-verify'), false);
    row.conflict = await text(page, '#triangle-status');
    assert.match(row.conflict, /conflict/u);
    await page.type('#extracted-text', problem);
    assert.equal(await visible(page, '#image-confirm'), false);
    assert.match(await text(page, '#triangle-verify-caption'), /I can see the square/u);
    await page.click('#triangle-verify');
    await page.click('#image-confirm');
    row.hint = await reply(page);
    assert.match(row.hint, /right angle at W/u);
    assert.doesNotMatch(row.hint, /29/u);
    await page.click('#worksheet-reference-heading');
    row.source = await text(page, '#worksheet-reference-source');
    assert.match(row.source, /checked by you/u);
    assert.ok(await visible(page, '#worksheet-reference-canvas'));
    await page.click('#explain');
    row.answer = await reply(page);
    assert.match(row.answer, /VX = √841 = 29 cm/u);
    await page.evaluate(() => { window.previewScene = document.querySelector('#scene svg.ed-triangle'); });
    await snapshot(page, '05-original-and-explanation', '#current-turn');
    await ask(page, 'Change WX to 15 cm.');
    row.follow = await reply(page);
    assert.match(row.follow, /VX = √625 = 25 cm/u);
    assert.match(row.follow, /VW still measures 20 cm/u);
    assert.equal(await page.evaluate(() => window.previewScene === document.querySelector('#scene svg.ed-triangle')), true);
    await page.click('#visual-steps');
    await page.call('Page.bringToFront');
    await page.evaluate(() => document.querySelector('#teaching-player').scrollIntoView({ block: 'center' }));
    await page.click(step('repeat'));
    row.paused = await page.waitFor(() => {
      const card = document.querySelector('.ed-steps');
      const labels = [...card.querySelectorAll('.ed-steps__readings dd')].map((node) => node.textContent);
      if (card.dataset.step !== '2' || !labels[1]?.startsWith('≈')) return null;
      card.querySelector('button[data-action="play"]').click();
      return labels;
    }, [], 11000);
    assert.equal(row.paused[0], '20 cm');
    assert.match(row.paused[1], /^≈\d+(?:\.\d{1,2})? cm$/u);
    await snapshot(page, '06a-followup-paused', '#teaching-player');
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.ed-steps__readings dd')].map(({ textContent }) => textContent)), row.paused);
    assert.equal(await page.evaluate(() => document.querySelector('.ed-steps').dataset.playing), 'false');
    await page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await page.waitFor(() => document.querySelector('.ed-steps').dataset.motion === 'reduced');
    await page.click(step('previous'));
    await page.click(step('next'));
    row.animation = await page.evaluate(() => ({
      step: document.querySelector('.ed-steps').dataset.step,
      stage: document.querySelector('.ed-steps__stage').textContent,
      values: [...document.querySelectorAll('.ed-steps__readings dd')].map((node) => node.textContent),
      previousVisible: !document.querySelector('.ed-steps .ed-triangle__previous').hasAttribute('hidden'),
    }));
    assert.equal(row.animation.previousVisible, true);
    assert.match(row.animation.stage, /one side/iu);
    assert.deepEqual(row.animation.values.slice(0, 3), ['20 cm', '15 cm', '90°']);
    await snapshot(page, '06-followup-same-triangle-steps', '#teaching-player');
    await page.click('#new-exercise');
    row.practice = await text(page, '#exercise-prompt');
    const legs = [...row.practice.matchAll(/(\d+) cm/gu)].map((group) => Number(group[1]));
    assert.equal(legs.length, 2);
    assert.notDeepEqual([...legs].sort(), [20, 21]);
    assert.notDeepEqual([...legs].sort(), [15, 20]);
    await page.type('#exercise-answer', String(Math.hypot(...legs)));
    await page.click('#submit-exercise');
    row.feedback = await text(page, '#exercise-feedback');
    assert.match(row.feedback, /Correct/u);
    await snapshot(page, '07-independent-problem', '#exercise-panel');
    await page.offline(true);
    await page.call('Page.reload');
    await sceneReady(page);
    if (!await visible(page, '#study')) await page.click('#continue-start');
    assert.match(await reply(page), /VX = √625 = 25 cm/u);
    await page.click('#worksheet-reference-heading');
    assert.match(await text(page, '#worksheet-reference-source'), /checked by you/u);
    assert.equal(await visible(page, '#worksheet-reference-canvas'), false);
    const state = await page.evaluate(() => {
      const stored = JSON.parse(localStorage.getItem('cfnext.harness.v1'));
      return stored.sessions.find(({ id }) => id === stored.activeId).problem;
    });
    assert.equal(state.diagramSource, 'student-checked');
    assert.deepEqual(state.triangle, { kind: 'triangle', points: ['V', 'W', 'X'], legs: [20, 21], unit: 'cm' });
    assert.doesNotMatch(JSON.stringify(state), /data:image|blob:/u);
    row.resumed = { source: state.diagramSource, originalLegs: state.triangle.legs, answer: await reply(page) };
    await snapshot(page, '08-offline-resume-provenance', '#worksheet-reference-source');
  });

  await run('same-photo-square-removed', async (page, row) => {
    await scan(page, 'manual-q78-no-square.png');
    row.review = await recognize(page);
    assert.equal(row.review.allowsAutomaticCheck, false);
    if (row.review.allowsManualReview) {
      await openManual(page);
      assert.equal(await visible(page, '#triangle-verify'), false);
      await page.click('#triangle-student-cannot-read');
    }
    assert.equal(await visible(page, '#image-confirm'), false);
    assert.equal(await visible(page, '#study'), false);
    assert.ok(await visible(page, '#worksheet-expand-figure'));
    assert.ok(await visible(page, '#worksheet-retake-figure'));
    row.guidance = await text(page, '#triangle-status');
    assert.match(row.guidance, /square/u);
    await snapshot(page, '09-square-removed-only-recovery', '#triangle-review');
  });

  await run('new-crop-clears-student-evidence', async (page, row) => {
    await scan(page, 'manual-q78-page.png');
    const first = await find78(page);
    if (!first.complete) await crop(page, [4, 23.4, 86.4, 55.8]);
    await recognize(page);
    await page.type('#extracted-text', problem);
    await enterDiagram(page);
    await page.click('#triangle-verify');
    assert.ok(await visible(page, '#image-confirm'));
    await page.click('#worksheet-expand-figure');
    await crop(page, [4, 78, 70, 14]);
    row.cleared = await page.evaluate(() => ({
      labels: [...document.querySelectorAll('[data-triangle-label]')].map(({ value }) => value),
      lengths: [...document.querySelectorAll('[data-triangle-leg]')].map(({ value }) => value),
      target: document.querySelector('#triangle-student-target').value,
      checked: document.querySelector('#triangle-verify').checked,
      text: document.querySelector('#extracted-text').value,
    }));
    assert.deepEqual(row.cleared, { labels: ['', '', ''], lengths: ['', ''], target: '', checked: false, text: '' });
    assert.equal(await visible(page, '#triangle-student'), false);
    assert.equal(await visible(page, '#study'), false);
    await snapshot(page, '10-crop-revision-cleared', '#worksheet-crop-note');
  });

  await run('science-lexical-guard-and-reopen', async (page, row) => {
    await page.click('#subjects [data-subject="science"]');
    await ask(page, 'Data: Birch=2.8 cm, Maple=2.5 cm. Which group is highest?');
    await page.click('#explain');
    await ask(page, 'Change Birch to 2, cm, then tell me which group is highest');
    assert.match(await reply(page), /complete number.*retain their current values/iu);
    const chart = () => page.evaluate(() => [...document.querySelectorAll('#scene [data-kind="evidence"] tbody tr')].map((r) => r.textContent));
    assert.deepEqual(await chart(), ['Birch2.8', 'Maple2.5']);
    await page.waitFor(() => document.documentElement.dataset.studyStorage === 'saved');
    const firstStart = await page.evaluate(() => performance.timeOrigin);
    await page.offline(true);
    await page.call('Page.reload');
    await page.waitFor(old => old !== performance.timeOrigin, [firstStart]);
    await sceneReady(page);
    if (!await visible(page, '#study')) await page.click('#continue-start');
    await page.waitFor(() => document.querySelectorAll('#scene [data-kind="evidence"] tbody tr').length === 2);
    assert.deepEqual(await chart(), ['Birch2.8', 'Maple2.5']);
    await ask(page, 'Which group has the largest recorded value?');
    row.prior = await reply(page);
    assert.match(row.prior, /2\.8 cm for Birch/u);
    await ask(page, 'Change Birch to 2 cm, then tell me which group is highest');
    row.accepted = await reply(page);
    assert.match(row.accepted, /2\.5 cm for Maple/u);
    assert.deepEqual(await chart(), ['Birch2', 'Maple2.5']);
    await snapshot(page, '11-science-legal-continuation', '#current-turn');
  });

  const localized = [
    ['es', /vértice numerado/u, /En la|en la figura/u, /comprobaste/u],
    ['zh-Hans', /编号顶点/u, /本题原图/u, /对照原图/u],
    ['zh-Hant', /編號頂點/u, /本題原圖/u, /對照原圖/u],
    ['ja', /頂点の番号/u, /問題の元の図/u, /元の図を見て/u],
    ['ko', /꼭짓점 번호/u, /문항의 원본/u, /직접 확인/u],
  ];
  for (const [locale, instruction, attestation, source] of localized) {
    await run('manual-ui-' + locale, async (page, row) => {
      await scan(page, 'manual-q78-tilted.png');
      await recognize(page);
      await page.type('#extracted-text', problem);
      await enterDiagram(page);
      row.guide = await text(page, '#triangle-student-help');
      row.confirm = await text(page, '#triangle-verify-caption');
      assert.match(row.guide, instruction);
      assert.match(row.confirm, attestation);
      assert.ok(await page.evaluate(() => {
        const dialog = document.querySelector('#image-dialog');
        return dialog.scrollWidth <= dialog.clientWidth + 1 &&
          [...document.querySelectorAll('.triangle-corner')].every((button) => button.offsetWidth >= 44 && button.offsetHeight >= 44);
      }));
      await snapshot(page, 'locale-' + locale + '-diagram', '#triangle-student-photo');
      await page.click('#triangle-verify');
      await page.click('#image-confirm');
      await page.click('#worksheet-reference-heading');
    row.source = await text(page, '#worksheet-reference-source');
      assert.match(row.source, source);
      await page.click('#explain');
      row.answer = await reply(page);
      assert.match(row.answer, /VX = √841 = 29 cm/u);
    }, { locale, width: 360 });
  }
} finally {
  server.closeAllConnections();
  server.close();
}
if (cases.some(({ result }) => result !== 'pass')) process.exitCode = 1;
