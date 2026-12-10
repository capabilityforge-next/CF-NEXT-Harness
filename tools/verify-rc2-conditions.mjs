import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAppServer } from './serve.mjs';
import { openBrowser } from './chromium.mjs';

const workspace = fileURLToPath(new URL('../', import.meta.url));
const fixtures = join(workspace, 'tests/fixtures/rc2');
const out = process.env.CF_NEXT_RC2_PHOTO_OUTPUT ?? join(workspace, 'artifacts/rc2-conditions');
await mkdir(out, { recursive: true });
const server = await createAppServer();
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
const worker = await fetch(origin + '/sw.js').then(reply => reply.text());
const revision = JSON.parse(worker.split('\n')[0].slice('self.CF_NEXT_SHELL = '.length, -1)).revision;
const cases = [];
let browser;
const visible = (page, query) => page.evaluate(query => Boolean(document.querySelector(query)?.getClientRects().length), query);
const reply = page => page.evaluate(() => document.querySelector('#current-turn [data-role="assistant"]')?.innerText ?? '');

async function view(page, name, selector) {
  if (selector) await page.evaluate(selector => document.querySelector(selector)?.scrollIntoView({ block:'center' }), selector);
  await page.screenshot(join(out, name + '.png'));
}

async function submit(page, text, start = false) {
  if (start) await page.click('#ask-start');
  await page.type('#question', text);
  await page.click('#send-question');
  if (start && await visible(page, '#explain')) await page.click('#explain');
}

const currentStudy = async page => {
  await page.waitFor(() => document.documentElement.dataset.studyStorage !== 'saving');
  // “saved” can still describe the previous turn: wait until the stored latest reply is the one on screen.
  await page.waitFor(() => {
    const shown = document.querySelector('#current-turn [data-role="assistant"]')?.dataset.message;
    const state = JSON.parse(localStorage.getItem('cfnext.harness.v1') ?? 'null');
    const lesson = state?.sessions.find(entry => entry.id === state.activeId);
    return !shown || lesson?.messages.findLast(message => message.role === 'assistant')?.id === shown;
  }, [], 20000);
  return page.evaluate(() => {
  const state = JSON.parse(localStorage.getItem('cfnext.harness.v1'));
  const lesson = state?.sessions.find(entry => entry.id === state.activeId);
  return { id: lesson?.id, problem: lesson?.problem, scene: lesson?.scene,
    source: lesson?.messages.findLast(message => message.role === 'assistant')?.source };
  });
};

async function selectPhoto(page, file) {
  await page.click('#scan-start');
  await page.click('#scan-album');
  await page.chooseFile('#image-file', join(fixtures, file));
  await page.waitFor(() => document.querySelector('#image-preview').naturalWidth && !document.querySelector('#crop-stage').hidden &&
    !document.querySelector('#worksheet-find').disabled);
}

async function inspect(page) {
  return page.evaluate(async () => {
    const text = document.querySelector('#extracted-text').value;
    const { questionScopeIssue } = await import('/skills/index.mjs');
    return {
      text,
      scope: questionScopeIssue('math', text),
      status: document.querySelector('#triangle-status').innerText,
      verify: Boolean(document.querySelector('#triangle-verify').getClientRects().length),
      start: !document.querySelector('#image-confirm').hidden,
      cropShown: !document.querySelector('#worksheet-selected').hidden,
      choices: [...document.querySelectorAll('#worksheet-candidates button')].map(button => button.innerText),
      crop: [...document.querySelectorAll('.crop-fields input')].map(input => input.value),
      lengths: ['#triangle-leg-one', '#triangle-leg-two'].map(selector => document.querySelector(selector).value),
    };
  });
}

async function recognize(page) {
  const needsConfirmation = await page.evaluate(() => {
    const region = document.querySelector('#worksheet-verify-region');
    return region.getClientRects().length && !region.checked;
  });
  if (needsConfirmation) await page.click('#worksheet-verify-region');
  await page.waitFor(() => !document.querySelector('#start-ocr').disabled);
  await page.click('#start-ocr');
  await page.waitFor(() => document.querySelector('#image-dialog').dataset.reviewing === 'true', [], 27000);
  return inspect(page);
}

async function startChecked(page, expected) {
  assert.ok(await visible(page, '#triangle-verify'), (await inspect(page)).status);
  assert.equal(await visible(page, '#image-confirm'), false);
  await page.click('#triangle-verify');
  await page.click('#image-confirm');
  assert.doesNotMatch(await reply(page), new RegExp(expected + ' cm'));
  await page.click('#explain');
  const answer = await reply(page);
  assert.match(answer, new RegExp(expected + ' cm'));
  return answer;
}

async function run(id, task) {
  const row = { id, width: 320 };
  const page = await openBrowser({ workspace, width:320, height:780, pipe:true, reducedMotion:true });
  try {
    browser ??= (await page.browserCall('Browser.getVersion')).product;
    await page.call('Page.navigate', { url:origin + '/' });
    await page.waitFor(() => document.querySelectorAll('#subjects button').length === 6 && navigator.serviceWorker.controller);
    await task(page, row);
    assert.deepEqual(page.events.requests.filter(req => req.origin !== origin || req.method !== 'GET'), []);
    assert.deepEqual(page.events.errors, []);
    row.status = 'pass';
  } catch (error) {
    row.status = 'fail';
    row.failure = String(error.stack ?? error);
    await view(page, id + '-failed').catch(() => {});
  } finally {
    await page.close();
    cases.push(row);
    await writeFile(join(out,'results.json'), JSON.stringify({revision,browser,cases},null,2) + '\n');
    console.log(id, row.status, row.failure?.split('\n')[0] ?? '');
  }
}

try {
  await run('restricted-linear-domain', async (page, row) => {
    await submit(page, 'For x greater than 4 only, y = 2x + 1. What is y when x = 2?', true);
    row.reply = await reply(page);
    assert.match(row.reply, /restricts x.*allowed interval/isu);
    assert.doesNotMatch(row.reply, /Checked on this device|y\s*=\s*5/u);
    assert.equal((await currentStudy(page)).source, 'clarification');
    assert.equal((await currentStudy(page)).scene, null);
    await view(page, '07-domain-clarification', '#current-turn');
    await submit(page, 'For y=3x+2, only consider x from 0 to 4. What is y when x=-2?');
    row.prose = await reply(page);
    assert.match(row.prose, /restricts x.*allowed interval/isu);
    assert.equal((await currentStudy(page)).source, 'clarification');
    assert.equal((await currentStudy(page)).scene, null);
    await view(page, '13-domain-prose-clarification', '#current-turn');
    await submit(page, 'For the line y=-2x+7, x can only be between 1 and 6. Find y when x=8.');
    row.qualifiedRange = await reply(page);
    assert.match(row.qualifiedRange, /restricts x.*allowed interval/isu);
    assert.equal((await currentStudy(page)).source, 'clarification');
    assert.equal((await currentStudy(page)).scene, null);
    await view(page, '16-domain-between-clarification', '#current-turn');
  });
  await run('chemistry-fixed-coefficients', async (page, row) => {
    await page.click('#subjects [data-subject="chemistry"]');
    await submit(page, 'Balance H2 + O2 → H2O by changing the coefficient of H2O only. Keep both reactant coefficients at 1.', true);
    row.conflict = await reply(page);
    assert.match(row.conflict, /coefficients fixed.*cannot all balance/isu);
    assert.doesNotMatch(row.conflict, /Checked on this device/u);
    assert.equal((await currentStudy(page)).scene, null);
    await view(page, '08-chemistry-conflict', '#current-turn');
    await submit(page, 'Balance H2 + O2 → H2O. Fix the coefficient of O2 at 2.');
    if (await visible(page, '#explain')) await page.click('#explain');
    await page.waitFor(() => !!document.querySelector('#scene .ed-scene__coefficient select'));
    row.controls = await page.evaluate(() => [...document.querySelectorAll('#scene .ed-scene__coefficient select')]
      .map(input => ({ value: Number(input.value), disabled: input.disabled, label: input.parentNode.textContent.slice(0,40) })));
    assert.deepEqual(row.controls.map(({ value, disabled }) => [value, disabled]), [[4,false],[2,true],[4,false]]);
    const verified = await currentStudy(page);
    assert.deepEqual(verified.scene.locked, ['O2']);
    await view(page, '09-chemistry-fixed-control', '#scene');
    await submit(page, 'Change the coefficient of O2 to 3, then check the same equation.');
    assert.equal((await currentStudy(page)).source, 'clarification');
    assert.deepEqual((await currentStudy(page)).scene, verified.scene);
  });
  await run('physics-observe-and-edit-duration', async (page, row) => {
    await page.click('#subjects [data-subject="physics"]');
    await submit(page, 'A cart moves at constant velocity with x₀ = -9 m, v = 3 m/s and t = 5 s. What is its position?', true);
    const original = await currentStudy(page);
    assert.equal(original.scene.time, 5);
    await page.evaluate(() => { globalThis.motionGraph = document.querySelector('#scene svg'); });
    await submit(page, 'At t = 4 s, where is the cart?');
    row.observation = await currentStudy(page);
    assert.deepEqual([row.observation.scene.time, row.observation.scene.cursor], [5,4]);
    assert.match(await reply(page), /x\s*=\s*3 m/u);
    await view(page, '10-physics-observe-four', '#current-turn');
    await submit(page, 'Set the duration to 4 seconds and find its position.');
    row.edit = await currentStudy(page);
    assert.equal(row.edit.scene.time, 4);
    assert.equal(row.edit.scene.cursor, undefined);
    assert.equal(row.edit.id, original.id);
    assert.deepEqual(row.edit.problem, original.problem);
    assert.equal(await page.evaluate(() => globalThis.motionGraph === document.querySelector('#scene svg')), true);
    assert.match(await reply(page), /After 4 s,[\s\S]*x\s*=\s*3 m/u);
    await view(page, '11-physics-duration-four', '#current-turn');
    await submit(page, 'At 4 seconds instead of 5 seconds, what is its position now?');
    row.timingClarification = await reply(page);
    assert.match(row.timingClarification, /how long.*read the position.*seconds/isu);
    assert.doesNotMatch(row.timingClarification, /Checked on this device/u);
    assert.deepEqual((await currentStudy(page)).scene, row.edit.scene);
    await view(page, '12-physics-elapsed-comparison-clarification', '#current-turn');
    await submit(page, 'At four seconds instead of five seconds, what is its position now?');
    row.writtenTimeClarification = await reply(page);
    assert.match(row.writtenTimeClarification, /how long.*read the position.*seconds/isu);
    assert.equal((await currentStudy(page)).source, 'clarification');
    assert.deepEqual((await currentStudy(page)).scene, row.edit.scene);
    await view(page, '14-physics-written-seconds-clarification', '#current-turn');
    const timeOrigin = await page.evaluate(() => performance.timeOrigin);
    await page.offline(true);
    await page.call('Page.reload');
    await page.waitFor(previous => performance.timeOrigin !== previous && navigator.serviceWorker.controller, [timeOrigin]);
    assert.deepEqual((await currentStudy(page)).scene, row.edit.scene);
  });
  await run('nqv-standalone', async (page,row) => {
    await selectPhoto(page,'nqv-cut.png');
    row.raw = await recognize(page);
    await view(page,'01-nqv-standalone-review','#worksheet-selected');
    assert.match(row.raw.text,/find the length of NV/iu);
    assert.equal(row.raw.scope,null);
    assert.equal(row.raw.cropShown,true);
    row.answer = await startChecked(page,17);
    await page.evaluate(() => { globalThis.firstTriangle = document.querySelector('#scene svg.ed-triangle'); });
    await page.type('#question','Change QV to 6 cm. What is the new hypotenuse?');
    await page.click('#send-question');
    row.followUp = await reply(page);
    assert.match(row.followUp,/10 cm/u);
    assert.equal(await page.evaluate(() => globalThis.firstTriangle === document.querySelector('#scene svg.ed-triangle')),true);
    await view(page,'02-nqv-same-diagram','#scene');
  });
  await run('nqv-worksheet-q14', async (page,row) => {
    await selectPhoto(page,'nqv-source.png');
    await page.type('#worksheet-number','14');
    await page.waitFor(() => !document.querySelector('#worksheet-find').disabled);
    await page.click('#worksheet-find');
    await page.waitFor(() => !document.querySelector('#worksheet-find').disabled);
    await view(page,'03-q14-selected','#crop-visual');
    row.raw = await recognize(page);
    await view(page,'04-q14-review','#worksheet-selected');
    assert.match(row.raw.text,/find the length of NV/iu);
    assert.equal(row.raw.verify,true,row.raw.status);
    row.answer = await startChecked(page,17);
  });
  await run('nqv-no-square', async (page,row) => {
    await selectPhoto(page,'nqv-cut-no-mark.png');
    row.raw = await recognize(page);
    assert.equal(row.raw.verify,false);
    assert.equal(row.raw.start,false);
    await view(page,'05-nqv-no-square','#triangle-status');
  });
  await run('adjacent-mixed-worksheet', async (page,row) => {
    await selectPhoto(page,'nqv-source.png');
    row.raw = await recognize(page);
    assert.ok(row.raw.scope || /(?:several|multiple|one question)/iu.test(row.raw.status),JSON.stringify(row.raw));
    assert.equal(row.raw.verify,false);
    assert.equal(row.raw.start,false);
    await view(page,'06-real-mixed-worksheet','#triangle-status');
  });
  for (const [id, constraint] of [
    ['q64-contradictory','GH is perpendicular to GJ.'], ['q64-matched','The right-angle square is at H.'],
  ]) {
    await run(id,async(page,row) => {
      await selectPhoto(page,id + '.png');
      row.raw = await recognize(page);
      await page.type('#extracted-text','Q64. In triangle GHJ, find the length GJ.\nGH = 9 cm. HJ = 12 cm.\n'+constraint);
      if (await visible(page,'#triangle-leg-one')) {
        await page.type('#triangle-leg-one','9 cm');
        await page.type('#triangle-leg-two','12 cm');
      }
      row.review = await inspect(page);
      await view(page, id + '-conditions', '#triangle-status');
      if (id === 'q64-contradictory') {
        assert.match(row.review.status,/conflict|disagree|check.*original/iu);
        assert.equal(row.review.verify,false);
        assert.equal(row.review.start,false);
        assert.equal(row.review.cropShown,true);
        assert.equal(await visible(page, '#triangle-text-conflict #triangle-status'), true);
        assert.equal(await page.evaluate(() => {
          const editor = document.querySelector('#extracted-text').getBoundingClientRect();
          const warning = document.querySelector('#triangle-status').getBoundingClientRect();
          // The warning sits right under the editor; the one-line “View OCR suggestion” disclosure in between adds ~15px.
          return warning.top >= editor.bottom && warning.top - editor.bottom < 72;
        }), true);
        await page.click('#triangle-original-jump');
        assert.equal(await page.evaluate(() => document.activeElement.id), 'worksheet-selected');
        await page.type('#extracted-text','Q64. In triangle GHJ, find the length GJ.\nGH = 9 cm. HJ = 12 cm.\nThe right-angle square is at H.');
        assert.equal(await visible(page, '#triangle-text-conflict'), false);
        row.correctedInSamePhoto = await startChecked(page,15);
        await view(page, '15-q64-corrected-without-new-photo', '#current-turn');
      } else {
        row.answer = await startChecked(page,15);
      }
    });
  }
} finally {
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
}
process.exitCode = cases.some(row => row.status === 'fail') ? 1 : 0;
