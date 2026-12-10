import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { openBrowser } from './chromium.mjs';
import { createAppServer } from './serve.mjs';

const workspace = fileURLToPath(new URL('../', import.meta.url));
const fixtures = resolve(process.env.CF_NEXT_GEOMETRY_FIXTURES ?? join(workspace, 'tests', 'fixtures', 'geometry'));
const previous = process.env.CF_NEXT_WORKSHEET_REGRESSION_IMAGES;
const evidence = resolve(process.env.CF_NEXT_GEOMETRY_EVIDENCE ?? join(workspace, 'artifacts', 'worksheet-geometry'));
const server = await createAppServer({ mode: 'disabled' });
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
const rows = [];
await mkdir(evidence, { recursive: true });

const visible = (page, selector) => page.evaluate((id) => Boolean(document.querySelector(id)?.getClientRects().length), selector);
const latest = (page) => page.evaluate(() => document.querySelector('#current-turn [data-role="assistant"] .entry-text')?.innerText ?? '');
const step = (key) => '.ed-steps__controls button[data-action="' + key + '"]';
const limits = {
  lmn: [.050, .251, .823, .576],
  clipped: [.070, .244, .929, .583],
  target: [.042, .096, .770, .459],
  both: [.041, .094, .775, .870],
  q12: [.045, .127, .730, .446],
  q13: [.045, .628, .646, .135],
  holdout: [.068, .149, .647, .612],
};
const localFollowups = [
  ['zh-Hans', '把 MN 改为 9 cm。', '把 LM 改成 40 cm。'],
  ['zh-Hant', '將 MN 改為 9 cm。', '把 LM 設為 40 cm。'],
  ['ja', 'MN を 9 cm に変更して。', 'LM を 40 cm に変更して。'],
  ['ko', 'MN을 9 cm로 바꿔 주세요.', 'LM을 40 cm로 바꿔 주세요.'],
];

async function setup(page, lang) {
  await page.call('Page.navigate', { url: origin + '/' });
  await page.waitFor(() => document.querySelectorAll('#subjects button').length === 6 && Boolean(navigator.serviceWorker.controller));
  if (lang !== 'en') {
    await page.click('#language-button');
    await page.click('[data-locale="' + lang + '"]');
  }
  assert.equal(await page.evaluate(() => document.documentElement.lang), lang);
}

async function scan(page, path, number) {
  await page.click('#scan-start');
  await page.click('#scan-album');
  await page.chooseFile('#image-file', path);
  await page.waitFor(() => Boolean(document.querySelector('#image-preview').naturalWidth));
  await delay(90);
  await page.waitFor(() => Boolean(document.querySelector('#image-preview').naturalWidth) &&
    !document.querySelector('#worksheet-find').disabled);
  if (number !== undefined) await page.type('#worksheet-number', String(number));
  await page.click('#worksheet-find');
  await page.waitFor(() => !document.querySelector('#worksheet-find').disabled);
  return page.evaluate(() => ({
    locator: document.querySelector('#worksheet-status').textContent,
    candidates: Array.from(document.querySelectorAll('[data-worksheet-candidate]'), (node) => ({
      text: node.textContent, selected: node.getAttribute('aria-pressed') === 'true',
    })),
    crop: Array.from(document.querySelectorAll('.crop-fields input'), ({ value }) => Number(value)),
  }));
}

// These tests draw on the actual image with native browser pointer events.
async function drag(page, [x, y, w, h]) {
  if (!await visible(page, '#crop-visual')) {
    await page.click(await visible(page, '#worksheet-expand-figure') ? '#worksheet-expand-figure' : '#review-recrop');
  }
  const points = await page.evaluate((crop) => {
    const img = document.querySelector('#image-preview');
    img.scrollIntoView({ block: 'center' });
    const rect = img.getBoundingClientRect();
    return [crop[0], crop[1], crop[0] + crop[2], crop[1] + crop[3]].map((fraction, index) =>
      Math.round(index % 2 ? rect.y + rect.height * fraction : rect.x + rect.width * fraction));
  }, [x, y, w, h]);
  const [oneX, oneY, twoX, twoY] = points;
  await page.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: oneX, y: oneY });
  await page.call('Input.dispatchMouseEvent', { type: 'mousePressed', x: oneX, y: oneY, button: 'left', buttons: 1, clickCount: 1 });
  for (const fraction of [.25, .65, 1]) {
    await page.call('Input.dispatchMouseEvent', {
      type: 'mouseMoved', x: Math.round(oneX + (twoX - oneX) * fraction), y: Math.round(oneY + (twoY - oneY) * fraction), button: 'left', buttons: 1,
    });
  }
  await page.call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: twoX, y: twoY, button: 'left', buttons: 0, clickCount: 1 });
}

async function read(page) {
  const needsCropConfirmation = await page.evaluate(() => {
    const checkbox = document.querySelector('#worksheet-verify-region');
    return checkbox.getClientRects().length > 0 && !checkbox.checked;
  });
  if (needsCropConfirmation) await page.click('#worksheet-verify-region');
  await page.waitFor(() => !document.querySelector('#start-ocr').disabled);
  await page.click('#start-ocr');
  await page.waitFor(() => !document.querySelector('#start-ocr').disabled && document.querySelector('#ocr-progress').textContent !== '', [], 23000);
  return page.evaluate(() => ({
    draft: document.querySelector('#extracted-text').value,
    status: document.querySelector('#triangle-status').innerText,
    visibleFacts: !!document.querySelector('#worksheet-facts').getClientRects().length,
    reviewBlock: !!document.querySelector('#triangle-review').getClientRects().length,
    original: !!document.querySelector('#worksheet-selected-canvas').getClientRects().length,
    readings: [...document.querySelectorAll('#triangle-evidence li')].map((item) => item.textContent),
    legFields: ['#triangle-leg-one', '#triangle-leg-two'].map((id) => document.querySelector(id).value),
    consentVisible: !!document.querySelector('#triangle-verify').getClientRects().length,
    crop: Array.from(document.querySelectorAll('.crop-fields input'), ({ value }) => Number(value)),
  }));
}

async function shot(page, name, element) {
  if (element) await page.evaluate((id) => document.querySelector(id).scrollIntoView({ block: 'center' }), element);
  await page.screenshot(join(evidence, name + '.png'));
}

async function submitQuestion(page, text) {
  await page.type('#question', text);
  await page.click('#send-question');
  await delay(75);
}

async function withPage(id, args, task) {
  const row = { id, ...args };
  const page = await openBrowser({ workspace, width: args.width ?? 390, height: 860, pipe: true });
  try {
    row.browser = (await page.browserCall('Browser.getVersion')).product;
    await setup(page, args.lang ?? 'en');
    await task(page, row);
    assert.deepEqual(page.events.errors, []);
    assert.ok(page.events.requests.every((request) => request.origin === origin && request.method === 'GET'));
    row.result = 'pass';
  } catch (error) {
    row.result = 'fail';
    row.error = String(error.stack ?? error);
    await shot(page, id + '-failed').catch(() => {});
  } finally {
    row.errors = page.events.errors;
    row.outgoing = page.events.requests.filter(({ origin: destination, method }) => destination !== origin || method !== 'GET');
    rows.push(row);
    await page.close();
    console.log(id, row.result, row.error?.split('\n')[0] ?? '');
    await writeFile(join(evidence, 'results.json'), JSON.stringify({ origin, rows }, null, 2));
  }
}

async function verifyPositive(page, row, path, number, crop, original, first, second, correction) {
  row.initial = await scan(page, path, number);
  if (!row.initial.candidates.some(({ selected }) => selected) || previous && row.id === 'p07') await drag(page, crop);
  row.ocr = await read(page);
  const canCompleteOnThisCrop = correction && row.ocr.original && row.ocr.reviewBlock && row.ocr.legFields[1 - correction.index];
  if (!row.ocr.consentVisible && !canCompleteOnThisCrop &&
      row.initial.candidates.some(({ selected }) => selected) && row.id !== 'p07') {
    await drag(page, crop);
    row.afterDrag = await read(page);
  }
  const review = row.afterDrag ?? row.ocr;
  assert.ok(review.original && review.reviewBlock, JSON.stringify(review));
  row.automaticLengthReads = [...review.legFields];
  if (!review.consentVisible && correction) {
    assert.equal(review.legFields[correction.index], '');
    await shot(page, row.id + '-needs-correction', '#triangle-review');
    assert.equal(await visible(page, '#image-confirm'), false);
    assert.ok(await visible(page, '#image-dialog'));
    await page.type('#triangle-leg-' + ['one','two'][correction.index], correction.printed);
    row.operatorTranscription = correction;
  } else {
    assert.ok(review.consentVisible, JSON.stringify(review));
    assert.deepEqual(review.legFields.map((value) => Number.parseFloat(value)), original.legs);
  }
  await shot(page, row.id + '-crop', '#worksheet-selected');
  await shot(page, row.id + '-evidence', '#triangle-review');
  assert.equal(await visible(page, '#image-confirm'), false, 'Figure must be confirmed before starting');
  assert.equal(await visible(page, '#image-dialog'), true);
  await page.click('#triangle-verify');
  await page.click('#image-confirm');
  await page.waitFor(() => !document.querySelector('#study').hidden && !document.querySelector('#explain').hidden);
  row.hint = await latest(page);
  assert.match(row.hint, new RegExp(original.hyp));
  assert.doesNotMatch(row.hint, new RegExp('= ' + original.length + '(?: |$)'));
  await page.click('#worksheet-reference-heading');
  assert.ok(await visible(page, '#worksheet-reference-canvas'));
  await page.click('#worksheet-reference-heading');
  await page.click('#explain');
  await page.waitFor(() => Boolean(document.querySelector('#scene svg.ed-triangle')));
  row.initialAnswer = await latest(page);
  assert.match(row.initialAnswer, new RegExp(original.hyp + ' = √.* = ' + original.length));
  await page.evaluate(() => { window.triangleAuditNode = document.querySelector('#scene svg.ed-triangle'); });
  await shot(page, row.id + '-initial', '#scene');
  await submitQuestion(page, first.question);
  row.follow = await latest(page);
  assert.match(row.follow, new RegExp(original.hyp + ' = √.* = ' + first.length));
  assert.equal(await page.evaluate(() => window.triangleAuditNode === document.querySelector('#scene svg.ed-triangle')), true);
  await page.click('#visual-steps');
  if (row.id === 'p07') {
    await page.click(step('play'));
    await page.waitFor(() => document.querySelector('.ed-steps').dataset.step === '2' &&
      document.querySelector('.ed-steps__readings dd').textContent.startsWith('≈'));
    await page.click(step('play'));
    row.paused = await page.evaluate(() => [...document.querySelectorAll('.ed-steps__readings dd')].map(({ textContent }) => textContent));
    assert.match(row.paused[0], /^≈\d+(?:\.\d{1,2})?$/u);
    assert.equal(row.paused[1], '8');
    await delay(160);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.ed-steps__readings dd')].map(({ textContent }) => textContent)), row.paused);
    await shot(page, row.id + '-paused', '#teaching-player');
    await page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await page.waitFor(() => document.querySelector('.ed-steps').dataset.motion === 'reduced');
  } else {
    await page.click(step('next'));
  }
  row.transition = await page.evaluate(() => ({
    stage: document.querySelector('.ed-steps__stage').textContent,
    body: document.querySelector('.ed-steps__description').textContent,
    values: [...document.querySelectorAll('.ed-steps__readings dd')].map(({ innerText }) => innerText),
    active: document.querySelector('.ed-steps .ed-triangle__previous').hasAttribute('hidden') === false,
  }));
  assert.ok(row.transition.active);
  assert.match(row.transition.body, new RegExp(first.kept));
  await shot(page, row.id + '-animation', '#teaching-player');
  await page.evaluate(() => document.querySelector('.ed-steps__controls button[data-action="next"]').focus());
  await page.call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'End', code: 'End', windowsVirtualKeyCode: 35 });
  await page.call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'End', code: 'End', windowsVirtualKeyCode: 35 });
  assert.equal(await page.evaluate(() => document.querySelector('.ed-steps').dataset.step), '4');
  await submitQuestion(page, second.question);
  row.second = await latest(page);
  assert.match(row.second, new RegExp(original.hyp + ' = √.* = ' + second.length));
  assert.equal(await page.evaluate(() => window.triangleAuditNode === document.querySelector('#scene svg.ed-triangle')), true);

  await page.click('#new-exercise');
  row.practice = await page.evaluate(() => document.querySelector('#exercise-prompt').innerText);
  const sides = [...row.practice.matchAll(/(\d+) cm/gu)].map((match) => Number(match[1]));
  assert.equal(sides.length, 2);
  const sorted = (pair) => [...pair].sort((a, b) => a - b).join('/');
  for (const used of [original.legs, first.legs, second.legs]) assert.notEqual(sorted(sides), sorted(used));
  await page.type('#exercise-answer', String(Math.sqrt(sides[0] ** 2 + sides[1] ** 2)) + ' cm');
  await page.click('#submit-exercise');
  row.feedback = await page.evaluate(() => document.querySelector('#exercise-feedback').innerText);
  assert.match(row.feedback, /Correct|Correcto|正確|正确|正解|정답/u);
  await shot(page, row.id + '-practice', '#exercise-panel');
  await page.offline(true);
  await page.call('Page.reload', {});
  await page.waitFor(() => document.querySelectorAll('#subjects button').length === 6);
  if (!await visible(page, '#study')) await page.click('#continue-start');
  await page.waitFor(() => Boolean(document.querySelector('#scene svg.ed-triangle')));
  assert.match(await latest(page), new RegExp(original.hyp + ' = √.* = ' + second.length));
  assert.equal((await page.evaluate(() => navigator.onLine)), false);
  assert.equal(await visible(page, '#worksheet-reference-canvas'), false);
  assert.ok(await visible(page, '#worksheet-reference'));
  await shot(page, row.id + '-offline', '#scene');
  row.offlineResume = true;
}

async function verifyBlocked(page, row, path, text) {
  row.initial = await scan(page, path);
  await drag(page, row.crop);
  // Use the learner-facing editor when the first pass cannot identify a cut question.
  if (text) await page.type('#extracted-text', text);
  row.ocr = await read(page);
  assert.ok(row.ocr.original && row.ocr.reviewBlock && !row.ocr.consentVisible);
  assert.match(row.ocr.status, row.id.includes('clip') ? /edge|borde/u : /vertex|mark its corner|several figures|vértice|varias figuras/iu);
  assert.equal(await visible(page, '#image-confirm'), false);
  assert.ok(await visible(page, '#image-dialog'));
  assert.equal(await visible(page, '#study'), false);
  await shot(page, row.id + '-blocked', '#triangle-review');
}

async function scienceDecimal(page, row) {
  await page.click('#subjects [data-subject="science"]');
  await page.click('#ask-start');
  const set = row.lang === 'es' ? {
    before: 'Datos: A=2,4 cm; B=2,5 cm. ¿Cuál tiene el valor mayor?',
    edit: 'Cambia A a 2,7 cm. ¿Cuál tiene el valor mayor?',
    why: '¿Por qué?',
  } : {
    before: 'Data: A=2.4 cm, B=2.5 cm. Which group has the largest recorded value?',
    edit: 'Change A to 2,7 cm. Which group has the largest recorded value now?',
    why: 'Why?',
  };
  await submitQuestion(page, set.before);
  await page.click('#explain');
  await page.waitFor(() => Boolean(document.querySelector('#scene [data-kind="evidence"] table')));
  const chart = () => page.evaluate(() => [...document.querySelectorAll('#scene [data-kind="evidence"] tbody tr')]
    .map((item) => item.textContent));
  row.before = await chart();
  assert.deepEqual(row.before, ['A2.4', 'B2.5']);
  await page.evaluate(() => { window.scienceAuditTable = document.querySelector('#scene [data-kind="evidence"] table'); });
  await submitQuestion(page, set.edit);
  row.changed = await chart();
  assert.deepEqual(row.changed, ['A2.7', 'B2.5']);
  assert.match(await latest(page), /A[^\n]*2[.,]7 cm|2[.,]7 cm[^\n]*\bA\b/u);
  assert.equal(await page.evaluate(() => window.scienceAuditTable === document.querySelector('#scene [data-kind="evidence"] table')), true);
  await submitQuestion(page, set.why);
  assert.deepEqual(await chart(), row.changed);
  await submitQuestion(page, 'Change A to 2,7 m.');
  assert.deepEqual(await chart(), row.changed);
  row.unitGuard = await latest(page);
  assert.match(row.unitGuard, /unit|unidad/iu);
  await shot(page, row.id, '#scene');
}

try {
  if (previous) {
    await withPage('p07', { cohort: 'previous operator regression' }, (p, row) => verifyPositive(
      p, row, join(previous, 'p07.png'), 21, [.053, .121, .688, .680],
      { hyp: 'AC', legs: [6, 8], length: 10 },
      { question: 'Change AB to 15.', length: 17, kept: 'BC', legs: [15, 8] },
      { question: 'Set BC to 20.', length: 25, legs: [15, 20] },
    ));
    for (const [id, crop] of [['p06-clip', [.081,.15,.918,.79]], ['p08', [.053,.121,.688,.68]], ['p09', [.05,.12,.74,.64]]]) {
      const photo = id.slice(0,3);
      // The clipped image is checked even if OCR can only read the learner's selected printed fragment.
      await withPage(id, { crop, cohort: 'previous operator regression' }, (p, row) =>
        verifyBlocked(p, row, join(previous, photo + '.png'), photo === 'p06' ? 'Check the marked triangle in this crop.' : undefined));
    }
  }

  await withPage('right-lmn', { width: 360, lang: 'es', cohort: 'new synthetic workbench input' }, (p, row) => verifyPositive(
    p, row, join(fixtures, 'right-lmn.png'), 32, limits.lmn,
    { hyp: 'LN', legs: [12, 5], length: 13 },
    { question: 'Cambia el lado MN a 9 cm.', length: 15, kept: 'LM', legs: [12, 9] },
    { question: 'Cambia el lado LM a 40 cm.', length: 41, legs: [40, 9] },
  ));
  for (const [lang, first, second] of localFollowups) {
    await withPage('lmn-' + lang, { width: lang === 'ja' || lang === 'ko' ? 390 : 360, lang, cohort: 'six-locale UI regression' },
      (p, row) => verifyPositive(p, row, join(fixtures, 'right-lmn.png'), 32, limits.lmn,
        { hyp: 'LN', legs: [12, 5], length: 13 },
        { question: first, length: 15, kept: 'LM', legs: [12, 9] },
        { question: second, length: 41, legs: [40, 9] }));
  }
  await withPage('holdout-63', { cohort: 'separate synthetic input frozen after the OCR adjustments' }, (p, row) => verifyPositive(
    p, row, join(fixtures, 'holdout-63.png'), 63, limits.holdout,
    { hyp: 'SV', legs: [16, 12], length: 20 },
    { question: 'Change ST to 5 cm.', length: 13, kept: 'TV', legs: [5, 12] },
    { question: 'Change ST to 9 cm.', length: 15, legs: [9, 12] },
    { index: 0, printed: '16 cm' },
  ));
  await withPage('holdout-63-unmarked', { crop: limits.holdout, cohort: 'separate synthetic input frozen after the OCR adjustments' },
    (p, row) => verifyBlocked(p, row, join(fixtures, 'holdout-63-unmarked.png')));
  await withPage('clipped-lmn', { crop: limits.clipped }, (p, row) =>
    verifyBlocked(p, row, join(fixtures, 'clipped-lmn.png'), 'Q32. Triangle LMN is printed below. Calculate the length LN.'));
  for (const [id, crop] of [['target-no-square', limits.target], ['two-figures', limits.both]]) {
    await withPage(id, { crop }, (p, row) => verifyBlocked(p, row, join(fixtures, 'neighbor-marker.png')));
  }
  await withPage('edited-q12-to-q13', { width: 360, cohort: 'new synthetic pointer regression' }, async (p, row) => {
    row.initial = await scan(p, join(fixtures, 'edited-selection.png'), 12);
    await drag(p, limits.q12);
    row.before = await read(p);
    assert.ok(row.before.reviewBlock);
    assert.match(row.before.draft, /Q12/u);
    await p.type('#extracted-text', 'Q12. Triangle JKL is marked below. Find the length JL. My typed correction.');
    if (await visible(p, '[data-diagram-fact="angles"]')) {
      await p.type('[data-diagram-fact="angles"]', 'typed note tied to Q12');
      await p.type('[data-diagram-fact="points"]', 'typed J K L');
    }
    if (await visible(p, '#triangle-leg-one')) await p.type('#triangle-leg-one', '16');
    if (await visible(p, '#triangle-verify')) await p.click('#triangle-verify');
    await shot(p, row.id + '-before', '#triangle-review');
    await drag(p, limits.q13);
    row.afterDrag = await p.evaluate(() => ({
      draft: document.querySelector('#extracted-text').value,
      fields: [...document.querySelectorAll('[data-diagram-fact]')].map(({ value }) => value),
      legs: ['#triangle-leg-one','#triangle-leg-two'].map((id) => document.querySelector(id).value),
      checked: document.querySelector('#triangle-verify').checked,
      region: document.querySelector('#worksheet-verify-region').checked,
      note: document.querySelector('#worksheet-crop-note').innerText,
    }));
    assert.deepEqual([row.afterDrag.draft, ...row.afterDrag.fields, ...row.afterDrag.legs], Array(8).fill(''));
    assert.equal(row.afterDrag.checked, false);
    assert.equal(row.afterDrag.region, false);
    // The old text, fields, legs and confirmations are asserted cleared above; the note asks for a fresh review.
    assert.match(row.afterDrag.note, /new crop/iu);
    await shot(p, row.id + '-cleared', '#worksheet-selected');
    row.nextOcr = await read(p);
    assert.match(row.nextOcr.draft, /Q13.*y\s*=\s*3x\s*\+\s*4/iu);
    assert.doesNotMatch(row.nextOcr.draft, /Q12|triangle/iu);
    assert.equal(row.nextOcr.visibleFacts, false);
    await p.click('#worksheet-needs-diagram');
    assert.ok(await visible(p, '#worksheet-facts'));
    await p.click('#worksheet-needs-diagram');
    await p.click('#image-confirm');
    await p.waitFor(() => !document.querySelector('#explain').hidden);
    await p.click('#explain');
    row.verified = await latest(p);
    assert.match(row.verified, /\b10\b/u);
    await shot(p, row.id + '-verified', '#current-turn');
  });
  for (const lang of ['en', 'es']) await withPage('decimal-' + lang, { width: 390, lang }, scienceDecimal);
} finally {
  await new Promise((done) => server.close(done));
}
process.exitCode = rows.every(({ result }) => result === 'pass') ? 0 : 1;
