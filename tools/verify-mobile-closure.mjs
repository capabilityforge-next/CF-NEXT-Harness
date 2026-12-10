import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAppServer } from './serve.mjs';
import { openBrowser } from './chromium.mjs';
import { demoKey } from '../web/engine/model-session-protocol.mjs';

const workspace = fileURLToPath(new URL('../', import.meta.url));
const fixtures = join(workspace, 'tests/fixtures/mobile-journey');
const out = process.env.CF_NEXT_MOBILE_JOURNEY_OUTPUT ?? join(workspace, 'artifacts/mobile-journey');
await mkdir(out, { recursive: true });
const server = await createAppServer();
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
const results = [];
const visible = (page, selector) => page.evaluate(s => !!document.querySelector(s)?.getClientRects().length, selector);
const reply = page => page.evaluate(() => document.querySelector('#current-turn [data-role="assistant"]')?.innerText || '');
async function capture(page, name, anchor) {
  if (anchor) await page.evaluate(s => document.querySelector(s)?.scrollIntoView({ block:'center', behavior:'instant' }), anchor);
  await page.screenshot(join(out, name + '.png'));
}
async function send(page, text) {
  await page.type('#question', text);
  await page.click('#send-question');
  await page.waitFor(value => document.querySelector('#current-turn [data-role="user"] .entry-text')?.textContent === value, [text]);
}
async function waitSaved(page) {
  await page.waitFor(() => document.documentElement.dataset.studyStorage === 'saved');
}
const readStudy = page => page.evaluate(() => {
  const data = JSON.parse(localStorage.getItem('cfnext.harness.v1') ?? 'null');
  return data?.sessions.find(entry => entry.id === data.activeId);
});
async function run(id, width, task) {
  const row = { id, width };
  const page = await openBrowser({ workspace, width, height:844, pipe:true, reducedMotion:true });
  try {
    await page.call('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: true });
    await page.call('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await page.call('Page.navigate', { url: origin + '/' });
    await page.waitFor(() => navigator.serviceWorker?.controller && document.querySelectorAll('#subjects button').length === 6);
    assert.equal(await page.evaluate(() => document.documentElement.lang), 'en');
    await task(page, row);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.deepEqual(page.events.requests.filter(request => request.origin !== origin), []);
    row.console = page.events.errors.filter(error => !/leptonica|scale|recogniz/i.test(error));
    assert.deepEqual(row.console, []);
    row.status = 'pass';
  } catch (error) {
    row.status = 'fail';
    row.error = String(error.stack ?? error);
    await capture(page, id + '-failed').catch(() => {});
  } finally {
    await page.close();
    results.push(row);
    await writeFile(join(out, 'results.json'), JSON.stringify({ viewport:'Desktop Chromium mobile emulation', cases:results }, null, 2) + '\n');
    console.log(id, row.status, row.error?.split('\n')[0] ?? '');
  }
}
async function importer(page,file) {
  await page.click('#scan-start');
  await page.call('Page.setInterceptFileChooserDialog', { enabled:true });
  await page.click('#scan-album');
  await page.chooseFile('#image-file', join(fixtures,file));
  await page.waitFor(() => !document.querySelector('#start-ocr').disabled);
  await page.click('#start-ocr');
  await page.waitFor(() => document.querySelector('#image-dialog').dataset.reviewing === 'true', [], 23000);
}
const main = [
  {file:'original-decimal.png', name:'original-decimal', width:320, requested:/what is the length of RT/iu, inputs:['12.0 cm','5.0 cm'], result:/13 cm/u},
  {file:'clear-decimal.png', name:'mixed-decimal-separators', width:390, requested:/how long is KM/iu, inputs:['8.4 cm','3,5 cm'], result:/9\.1 cm/u},
  {file:'faint-decimal.png', name:'faint-decimal-stays-in-review', width:320, requested:/how long is KM/iu, inputs:['8.4 cm','3,5 cm'], result:/9\.1 cm/u},
];

try {
  for (const {file,name,width,requested,inputs,result} of main) {
    await run(name,width, async(page,row) => {
      await importer(page,file);
      row.ocr = await page.evaluate(() => ({
        statement: document.querySelector('#extracted-text').value,
        proposed: ['#triangle-leg-one','#triangle-leg-two'].map(selector => document.querySelector(selector).value),
        zoom: ['#triangle-leg-one-sample','#triangle-leg-two-sample'].map(selector =>
          !!document.querySelector(selector).getClientRects().length && document.querySelector(selector).width > 16),
        action: !document.querySelector('#image-confirm').hidden,
        review: document.querySelector('#triangle-status').innerText,
      }));
      assert.match(row.ocr.statement,requested);
      assert.equal(row.ocr.action,false);
      for (const [i, proposed] of row.ocr.proposed.entries()) {
        const normalized = value => value.replace(/\s/g,'').replace(',', '.');
        assert.ok(!proposed || normalized(proposed) === normalized(inputs[i]), 'unsafe decimal OCR: ' + proposed);
      }
      assert.ok(row.ocr.zoom.some(Boolean));
      await capture(page,name + '-review','#triangle-lengths');
      if (file.startsWith('faint')) {
        assert.ok(row.ocr.proposed.includes(''), 'Unreadable decimal expected a manual check');
        assert.equal(await visible(page,'#triangle-verify'),false);
        assert.equal(await visible(page,'#worksheet-selected'),true);
        await page.call('Input.dispatchKeyEvent', { type:'keyDown', key:'Escape', code:'Escape', windowsVirtualKeyCode:27 });
        await page.call('Input.dispatchKeyEvent', { type:'keyUp', key:'Escape', code:'Escape', windowsVirtualKeyCode:27 });
        await page.waitFor(() => !document.querySelector('#image-dialog').open);
        assert.equal(await readStudy(page), undefined);
        await capture(page,name + '-cancelled','#home-heading');
        return;
      }
      await page.type('#triangle-leg-one',inputs[0]);
      await page.type('#triangle-leg-two',inputs[1]);
      assert.ok(await visible(page,'#triangle-verify'), row.ocr.review);
      assert.equal(await page.evaluate(() => document.querySelector('#extracted-text').value),row.ocr.statement);
      await page.click('#triangle-verify');
      await page.click('#image-confirm');
      assert.doesNotMatch(await reply(page),result);
      await page.click('#explain');
      assert.match(await reply(page),result);
      await waitSaved(page);
      const original = await readStudy(page);
      assert.equal(original.problem.text,row.ocr.statement);
      if (file.startsWith('original')) {
        await page.evaluate(() => { window.lessonGraphic = document.querySelector('#scene svg'); });
        await page.click('#language-button');
        await page.click('[data-locale="es"]');
        await send(page,'Ahora SR mide 9,0 cm. ¿Cuánto mide RT?');
        assert.match(await reply(page),/15 cm/u);
        await capture(page,'decimal-spanish-same-figure','#current-turn');
        await page.click('#language-button');
        await page.click('[data-locale="en"]');
        await send(page,'How long was RT in the original photo?');
        assert.match(await reply(page),/Original photo[\s\S]+13 cm/u);
        assert.equal(await page.evaluate(() => window.lessonGraphic === document.querySelector('#scene svg')),true);
        await waitSaved(page);
        assert.deepEqual((await readStudy(page)).scene.legs,[12,9]);
        await capture(page,name + '-original-vs-live','#current-turn');
        await send(page,'What is the length of RT on the current diagram?');
        assert.match(await reply(page),/Current diagram · TR = √225 = 15 cm/u);
        await send(page,'Why did the hypotenuse change even though TS stayed at 12 cm?');
        assert.match(await reply(page),/One squared length changes/u);
        await capture(page,name + '-why-readout','#current-turn');
        await page.click('#visual-steps');
        assert.ok(await visible(page,'#teaching-player'));
        await page.click('#new-exercise');
        const prompt = await page.evaluate(() => document.querySelector('#exercise-prompt').textContent);
        const sides = [...prompt.matchAll(/(\d+) cm/gu)].map(match => Number(match[1]));
        assert.equal(sides.length,2);
        assert.equal(await page.evaluate(() => document.querySelector('#exercise-feedback').innerText), '');
        await page.type('#exercise-answer',String(Math.hypot(...sides)));
        await page.click('#submit-exercise');
        assert.match(await page.evaluate(() => document.querySelector('#exercise-feedback').innerText),/Correct/u);
        await waitSaved(page);
        const stamp = await page.evaluate(() => performance.timeOrigin);
        await page.offline(true);
        await page.call('Page.reload');
        await page.waitFor(time => time !== performance.timeOrigin && navigator.serviceWorker?.controller,[stamp]);
        await page.waitFor(() => /Correct/u.test(document.querySelector('#exercise-feedback').innerText));
        await capture(page,name + '-exercise-offline','#exercise-feedback');
      } else await capture(page,name + '-accepted','#current-turn');
    });
  }

  await run('camera-cancel-language-and-model',320, async(page,row) => {
    await capture(page,'00-first-launch','#home-heading');
    await page.click('#language-button');
    row.languages = await page.evaluate(() => [...document.querySelectorAll('#language-list [data-locale]')].map(el => el.dataset.locale));
    assert.deepEqual(row.languages,['en','es','zh-Hans','zh-Hant','ja','ko']);
    await page.click('[data-locale="es"]');
    await capture(page,'01-spanish-first-launch','#home-heading');
    await page.click('#scan-start');
    await page.evaluate(() => { window.cameraClicks = 0; document.querySelector('#camera-file').addEventListener('click',() => window.cameraClicks++); });
    await page.call('Page.setInterceptFileChooserDialog', { enabled:true });
    await page.click('#scan-camera');
    row.camera = await page.evaluate(() => ({ capture: document.querySelector('#camera-file').getAttribute('capture'), clicks:window.cameraClicks }));
    assert.deepEqual(row.camera,{ capture:'environment',clicks:1 });
    await page.call('Page.setInterceptFileChooserDialog', { enabled:false });
    await page.click('#scan-start');
    assert.ok(await visible(page,'#scan-album'));
    await page.call('Input.dispatchKeyEvent', { type:'keyDown', key:'Escape', code:'Escape', windowsVirtualKeyCode:27 });
    await page.call('Input.dispatchKeyEvent', { type:'keyUp', key:'Escape', code:'Escape', windowsVirtualKeyCode:27 });
    await page.waitFor(() => !document.querySelector('#scan-dialog').open);
    await page.click('#ask-start');
    await send(page,'Calcula y cuando x=4 en y=2,5x+1.');
    await page.click('#explain');
    assert.match(await reply(page),/y\s*=\s*11/u);
    await waitSaved(page);
    const verified = await readStudy(page);
    await page.click('#home-button');
    await page.click('#model-shortcut');
    assert.match(await page.evaluate(() => document.querySelector('#model-pinned').innerText),/Example Text A[\s\S]*solo texto/iu);
    await capture(page,'02-provider-before-connection','#model-dialog');
    await page.click('#model-example-key');
    await page.waitFor(() => document.querySelector('#model-status').dataset.state === 'ready');
    assert.match(await page.evaluate(() => document.querySelector('#model-status').innerText),/Example A.*Example Text A/isu);
    assert.equal(await page.evaluate(() => document.querySelector('#model-key').value),'');
    await page.click('#model-disconnect');
    await page.click('#model-manual summary');
    await page.type('#model-key',demoKey('example-a','empty'));
    await page.click('#model-test');
    await page.waitFor(() => document.querySelector('#model-status').dataset.state === 'empty');
    await capture(page,'03-empty-model-keeps-local','#model-status');
    await page.click('#model-continue');
    await page.click('#continue-start');
    assert.equal((await readStudy(page)).id,verified.id);
    assert.match(await reply(page),/y\s*=\s*11/u);
    assert.ok(!await page.evaluate(() => JSON.stringify(localStorage).includes('cfnext-example-')));
  });
} finally {
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
}
process.exitCode = results.some(row => row.status === 'fail') ? 1 : 0;

