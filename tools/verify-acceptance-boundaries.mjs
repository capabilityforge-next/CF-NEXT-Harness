import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBrowser } from './chromium.mjs';
import { createAppServer } from './serve.mjs';

const workspace = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(process.env.CF_NEXT_BOUNDARY_EVIDENCE ?? join(workspace, 'artifacts', 'acceptance-boundaries'));
const fixtures = join(workspace, 'tests', 'fixtures');
await mkdir(output, { recursive: true });
const server = await createAppServer({ mode: 'disabled' });
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
const shell = await fetch(origin + '/sw.js').then((response) => response.text());
const revision = JSON.parse(shell.split('\n')[0].slice('self.CF_NEXT_SHELL = '.length, -1)).revision;
const cases = [];
let chrome;

function readText(page, selector) {
  return page.evaluate((query) => document.querySelector(query)?.innerText ?? '', selector);
}
function currentAnswer(page) {
  return readText(page, '#current-turn [data-role="assistant"] .entry-text');
}
function visible(page, selector) {
  return page.evaluate((query) => Boolean(document.querySelector(query)?.getClientRects().length), selector);
}
async function ask(page, question) {
  await page.type('#question', question);
  await page.click('#send-question');
}
async function snapshot(page, filename, selector) {
  await page.evaluate((query) => document.querySelector(query).scrollIntoView({ block: 'center' }), selector);
  await page.screenshot(join(output, filename + '.png'));
}
async function loadPage(page) {
  await page.waitFor(() => navigator.serviceWorker.controller && document.querySelectorAll('#subjects button').length === 6);
}
async function newPicture(page, file) {
  await page.click('#scan-start');
  await page.click('#scan-album');
  await page.chooseFile('#image-file', join(fixtures, file));
  await page.waitFor(() => document.querySelector('#image-dialog').open && document.querySelector('#image-preview').naturalWidth > 0);
}
async function readCrop(page, { requireText = true } = {}) {
  if (await visible(page, '#worksheet-verify-region')) await page.click('#worksheet-verify-region');
  await page.click('#start-ocr');
  await page.waitFor(() => !document.querySelector('#start-ocr').disabled && document.querySelector('#ocr-progress').textContent, [], 23000);
  const text = await page.evaluate(() => document.querySelector('#extracted-text').value);
  if (requireText) assert.ok(text.trim(), 'The selected crop did not produce reliable text');
  return text;
}
async function cropByPercent(page, values) {
  await page.evaluate((values) => {
    document.querySelector('#crop-detail').open = true;
    const fields = [...document.querySelectorAll('.crop-fields input')];
    fields.forEach((field, index) => { field.value = String(values[index]); });
    fields.at(-1).dispatchEvent(new Event('change', { bubbles: true }));
  }, values);
  if (await page.evaluate(() => !document.querySelector('#apply-crop').disabled)) await page.click('#apply-crop');
}

async function findQuestion(page, number) {
  await page.waitFor(() => !document.querySelector('#worksheet-find').disabled);
  await page.type('#worksheet-number', String(number));
  await page.click('#worksheet-find');
  await page.waitFor(() => !document.querySelector('#worksheet-find').disabled);
  return page.evaluate((target) => {
    const item = document.querySelector('#worksheet-candidates [aria-pressed="true"]');
    const selected = item?.textContent.match(/\d+/u)?.[0];
    return {
      cardSelected: selected === target,
      crop: [...document.querySelectorAll('.crop-fields input')].map(({ value }) => Number(value) / 100),
    };
  }, String(number));
}

function includesFigure([x, y, width, height], [left, top, right, bottom]) {
  return x <= left && y <= top && x + width >= right && y + height >= bottom;
}

async function run(id, scenario) {
  const row = { id };
  const page = await openBrowser({ workspace, width: 390, height: 860, pipe: true });
  try {
    chrome ??= (await page.browserCall('Browser.getVersion')).product;
    await page.call('Page.navigate', { url: origin + '/' });
    await loadPage(page);
    await scenario(page, row);
    assert.deepEqual(page.events.errors, []);
    assert.ok(page.events.requests.every((request) => request.origin === origin && request.method === 'GET'));
    row.result = 'pass';
  } catch (error) {
    row.result = 'fail';
    row.error = String(error.stack ?? error);
    await page.screenshot(join(output, id + '-failed.png')).catch(() => {});
  } finally {
    row.outgoing = page.events.requests.filter((request) => request.origin !== origin || request.method !== 'GET');
    cases.push(row);
    console.log(id, row.result, row.error?.split('\n')[0] ?? '');
    await writeFile(join(output, 'results.json'), JSON.stringify({ revision, chrome, cases }, null, 2));
    await page.close();
  }
}

try {
  await run('science-reopen', async (page, row) => {
    await page.click('#subjects [data-subject="science"]');
    await ask(page, 'Data: Cedar=2.8 cm, Aspen=2.5 cm. Which group has the largest recorded value?');
    await page.click('#explain');
    const chart = () => page.evaluate(() => [...document.querySelectorAll('#scene [data-kind="evidence"] tbody tr')].map((r) => r.textContent));
    await page.waitFor(() => document.querySelectorAll('#scene [data-kind="evidence"] tbody tr').length === 2);
    assert.deepEqual(await chart(), ['Cedar2.8', 'Aspen2.5']);
    assert.match(await currentAnswer(page), /2\.8 cm for Cedar/u);
    await ask(page, 'Change Cedar to 2, cm. Which group has the largest recorded value?');
    row.clarification = await currentAnswer(page);
    assert.match(row.clarification, /complete number.*current values/u);
    assert.deepEqual(await chart(), ['Cedar2.8', 'Aspen2.5']);
    await snapshot(page, 'science-rejected-update', '#current-turn');
    await page.offline(true);
    await page.call('Page.reload', {});
    await loadPage(page);
    if (!await visible(page, '#study')) await page.click('#continue-start');
    await page.waitFor(() => document.querySelectorAll('#scene [data-kind="evidence"] tbody tr').length === 2);
    assert.deepEqual(await chart(), ['Cedar2.8', 'Aspen2.5']);
    await ask(page, 'Which group has the largest recorded value?');
    row.reopened = await currentAnswer(page);
    assert.match(row.reopened, /2\.8 cm for Cedar/u);
    await snapshot(page, 'science-reopened-offline', '#scene');
    await ask(page, 'Change Cedar to 2 cm, which is higher?');
    assert.deepEqual(await chart(), ['Cedar2', 'Aspen2.5']);
    assert.match(await currentAnswer(page), /2\.5 cm for Aspen/u);
    row.validUpdate = await chart();
  });

  await run('worksheet-one-question', async (page, row) => {
    await newPicture(page, 'cfnext-mixed-linear-questions.png');
    row.ocr = await readCrop(page);
    assert.match(row.ocr, /Question one[\s\S]*Question two/iu);
    for (const text of [row.ocr, 'Compute y for y=2x+6 at x=4. Compute y for y=-3x+5 at x=4.']) {
      await page.type('#extracted-text', text);
      assert.equal(await visible(page, '#image-confirm'), false);
      assert.equal(await visible(page, '#image-dialog'), true);
      assert.match(await readText(page, '#worksheet-review-issue'), /one question/u);
      assert.equal(await visible(page, '#study'), false);
    }
    await snapshot(page, 'worksheet-two-questions-blocked', '#worksheet-review-issue');
    await cropByPercent(page, [3, 48, 94, 38]);
    const only = await readCrop(page);
    assert.doesNotMatch(only, /Question one/iu);
    assert.match(only, /Question two/iu);
    await page.click('#image-confirm');
    assert.equal(await visible(page, '#image-dialog'), false);
    await page.click('#explain');
    row.singleAnswer = await currentAnswer(page);
    assert.match(row.singleAnswer, /y=-11/u);
    await snapshot(page, 'worksheet-chosen-question-solved', '#current-turn');
    await page.click('#home-button');
    await ask(page, 'For y=3x+1 and y=-x+9, where do the two lines intersect?');
    await page.click('#explain');
    row.jointAnswer = await currentAnswer(page);
    assert.match(row.jointAnswer, /\(2, 7\)/u);
  });

  await run('triangle-confirmation-conflict', async (page, row) => {
    await newPicture(page, 'geometry/right-lmn.png');
    await page.waitFor(() => !document.querySelector('#worksheet-find').disabled);
    await page.type('#worksheet-number', '32');
    await page.click('#worksheet-find');
    await page.waitFor(() => !document.querySelector('#worksheet-find').disabled);
    const clean = await readCrop(page);
    assert.match(clean, /Triangle LMN/);
    assert.ok(await visible(page, '#triangle-verify'));
    await page.type('#extracted-text', clean + '\nLN = 19 cm.');
    row.photoConflict = await readText(page, '#triangle-status');
    assert.match(row.photoConflict, /conflict.*right angle.*mark on the original/isu);
    assert.equal(await visible(page, '#triangle-verify'), false);
    assert.equal(await visible(page, '#image-confirm'), false);
    assert.equal(await visible(page, '#image-dialog'), true);
    await snapshot(page, 'triangle-photo-conflict', '#triangle-status');
    await page.type('#extracted-text', clean);
    await page.click('#triangle-verify');
    await page.click('#image-confirm');
    await page.click('#explain');
    assert.match(await currentAnswer(page), /LN = √169 = 13 cm/u);
    await page.evaluate(() => { window.boundarySVG = document.querySelector('#scene svg.ed-triangle'); });
    await ask(page, 'Change MN to 9 cm.');
    assert.match(await currentAnswer(page), /LN = √225 = 15 cm/u);
    await ask(page, 'Change LM to 40 cm.');
    row.normal = await currentAnswer(page);
    assert.match(row.normal, /LN = √1681 = 41 cm/u);
    assert.equal(await page.evaluate(() => window.boundarySVG === document.querySelector('#scene svg.ed-triangle')), true);
    await page.click('#new-exercise');
    const sides = [...(await readText(page, '#exercise-prompt')).matchAll(/(\d+) cm/gu)].map((item) => Number(item[1]));
    assert.equal(sides.length, 2);
    await page.type('#exercise-answer', Math.hypot(...sides).toFixed(0));
    await page.click('#submit-exercise');
    assert.match(await readText(page, '#exercise-feedback'), /Correct/u);
    await page.click('#edit-problem');
    await page.type('#extracted-text', clean + '\nLN = 19 cm.');
    await page.click('#image-confirm');
    assert.equal(await visible(page, '#image-dialog'), true);
    row.correctionConflict = await readText(page, '#worksheet-review-issue');
    assert.match(row.correctionConflict, /conflict.*right angle.*mark on the original/isu);
    await snapshot(page, 'triangle-revision-blocked', '#worksheet-review-issue');
    await page.click('#image-dialog [data-close]');
    assert.equal(await page.evaluate(() => window.boundarySVG === document.querySelector('#scene svg.ed-triangle')), true);
    assert.equal(await currentAnswer(page), row.normal);
  });

  await run('numbered-card-with-bounded-figure', async (page, row) => {
    await newPicture(page, 'geometry/two-column-segments.png');
    row.suggested = await findQuestion(page, 51);
    assert.equal(row.suggested.cardSelected, true);
    row.suggested.figureContained = includesFigure(row.suggested.crop, [224 / 1600, 315 / 1200, 750 / 1600, 654 / 1200]);
    assert.equal(row.suggested.figureContained, true);
    row.ocr = await readCrop(page);
    assert.match(row.ocr, /Find the length FH/iu);
    assert.equal(await visible(page, '#triangle-review'), true);
    assert.equal(await visible(page, '#worksheet-expand-figure'), true);
    assert.equal(await visible(page, '#worksheet-retake-figure'), true);
    row.evidence = await readText(page, '#triangle-status');
    await snapshot(page, 'own-figure-in-selected-column', '#worksheet-selected');
    if (await visible(page, '#triangle-verify')) {
      await page.click('#triangle-verify');
      await page.click('#image-confirm');
      await page.click('#explain');
      row.solution = await currentAnswer(page);
      assert.match(row.solution, /FH = √289 = 17 cm/u);
    }
  });

  await run('same-column-expand-and-neighbour-block', async (page, row) => {
    await newPicture(page, 'geometry/missing-own-figure.png');
    row.suggested = await findQuestion(page, 62);
    assert.equal(row.suggested.cardSelected, true);
    row.suggested.figureContained = includesFigure(row.suggested.crop, [170 / 1600, 702 / 1200, 730 / 1600, 1115 / 1200]);
    assert.equal(row.suggested.figureContained, false);
    row.initialHint = await readText(page, '#triangle-status');
    assert.match(row.initialHint, /Expand the crop in the same column/u);
    row.textOnly = await readCrop(page);
    assert.match(row.textOnly, /Find the length ST/iu);
    assert.equal(await visible(page, '#image-confirm'), false);
    assert.equal(await visible(page, '#image-dialog'), true);
    await snapshot(page, 'text-only-crop-needs-own-figure', '#triangle-review');
    await page.click('#worksheet-expand-figure');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'crop-visual');
    assert.equal(await page.evaluate(() => document.querySelector('#crop-detail').open), true);

    // Only Q62's heading is inside; the visible marked triangle is from the other column.
    await cropByPercent(page, [3, 35, 94, 29]);
    row.neighbourOcr = await readCrop(page, { requireText: false });
    if (!row.neighbourOcr) await page.type('#extracted-text', 'Q62. Find the length ST.');
    row.neighbourWarning = await readText(page, '#triangle-status');
    assert.match(row.neighbourWarning, /which question this figure belongs to/u);
    assert.equal(await visible(page, '#triangle-student-open'), false);
    assert.equal(await visible(page, '#triangle-verify'), false);
    assert.equal(await visible(page, '#image-confirm'), false);
    assert.equal(await visible(page, '#image-dialog'), true);
    await snapshot(page, 'neighbour-marker-blocked', '#triangle-review');

    await cropByPercent(page, [3, 35, 45, 59]);
    row.ownExpandedOcr = await readCrop(page, { requireText: false });
    if (!row.ownExpandedOcr) await page.type('#extracted-text', 'Q62. Find the length ST.');
    row.ownUnmarkedWarning = await readText(page, '#triangle-status');
    assert.match(row.ownUnmarkedWarning, /right-angle square/u);
    assert.equal(await visible(page, '#triangle-verify'), false);
    assert.equal(await visible(page, '#worksheet-retake-figure'), true);
    await snapshot(page, 'own-expanded-figure-needs-mark', '#triangle-review');
  });

  await run('ink-opens-review-without-a-keyword', async (page, row) => {
    await newPicture(page, 'geometry/missing-own-figure.png');
    row.suggested = await findQuestion(page, 81);
    assert.equal(row.suggested.cardSelected, true);
    row.suggested.figureContained = includesFigure(row.suggested.crop, [1027 / 1600, 430 / 1200, 1500 / 1600, 756 / 1200]);
    assert.equal(row.suggested.figureContained, false);
    await cropByPercent(page, [53.5, 10, 43, 55]);
    row.ocr = await readCrop(page);
    assert.match(row.ocr, /Work it out/iu);
    assert.doesNotMatch(row.ocr, /triangle|find|diagram|right angle/iu);
    assert.equal(await visible(page, '#triangle-review'), true);
    assert.equal(await visible(page, '#worksheet-selected-canvas'), true);
    assert.equal(await visible(page, '#worksheet-retake-figure'), true);
    assert.equal(await visible(page, '#triangle-verify'), false);
    assert.equal(await visible(page, '#image-confirm'), false);
    assert.equal(await visible(page, '#image-dialog'), true);
    row.evidence = await readText(page, '#triangle-status');
    await snapshot(page, 'figure-review-without-cue', '#triangle-review');
  });
} finally {
  await new Promise((done) => server.close(done));
}
process.exitCode = cases.every(({ result }) => result === 'pass') ? 0 : 1;
