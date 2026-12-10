import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { createAppServer } from '../tools/serve.mjs';
import { openBrowser } from '../tools/chromium.mjs';

const workspace = fileURLToPath(new URL('../', import.meta.url));
const enabled = process.env.CF_NEXT_TEST_SCENES_IN_CHROME === '1';
const rangeKey = (browser, key, code) => browser.call('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: { Home: 36, End: 35, ArrowRight: 39 }[key] });

// Desktop Chromium with a 360 px viewport. Device testing is a separate acceptance check.
test('real DOM keeps a narrow lesson scene consistent through a follow-up, timeline and reload', { skip: !enabled, timeout: 30000 }, async () => {
  const server = await createAppServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  let browser;
  try {
    browser = await openBrowser({ workspace, width: 360, height: 820 });
    const base = `http://127.0.0.1:${server.address().port}`;
    const openFixture = async (restore = false) => {
      // A same-origin text document lets this test exercise only the production renderer.
      await browser.call('Page.navigate', { url: `${base}/scene/scene.css` });
      await browser.waitFor(() => location.pathname === '/scene/scene.css' && document.readyState === 'complete');
      await browser.evaluate(async (load) => {
        const css = document.createElement('link');
        css.rel = 'stylesheet';
        css.href = '/scene/scene.css';
        document.head.append(css);
        const { createSceneView } = await import('/scene/index.mjs');
        const container = document.createElement('main');
        document.body.replaceChildren(container);
        globalThis.observed = [];
        globalThis.lesson = createSceneView(container, { onChange(scene) {
          observed.push(scene);
          localStorage.setItem('scene-test', JSON.stringify(scene));
        } });
        lesson.update(load ? JSON.parse(localStorage.getItem('scene-test')) : { kind: 'line', m: 2, b: 1, reference: { m: 1, b: 1 } });
      }, restore);
      await browser.waitFor(() => getComputedStyle(document.querySelector('.ed-scene__series')).stroke === 'rgb(24, 86, 73)');
    };
    await openFixture();
    assert.deepEqual(await browser.evaluate(() => {
      const svg = document.querySelector('.ed-scene__graph');
      const range = document.querySelector('.ed-scene__timeline input');
      const reference = document.querySelector('.ed-scene__reference');
      const axis = document.querySelector('.ed-scene__axis');
      const details = document.querySelector('.ed-scene__data');
      const referenceEndpoints = reference.outerHTML;
      const axisEndpoints = axis.outerHTML;
      details.open = true;
      range.focus();
      lesson.update({ kind: 'line', m: -0.5, b: 1, duration: 4, startX: 0, endX: 4, reference: { m: 1, b: 1 } });
      return {
        sameGraph: svg === document.querySelector('.ed-scene__graph'),
        sameFocus: range === document.activeElement,
        equalAxes: axis === document.querySelector('.ed-scene__axis') && axisEndpoints === axis.outerHTML,
        equalReference: reference === document.querySelector('.ed-scene__reference') && referenceEndpoints === reference.outerHTML,
        detailsOpen: details.open,
        fitsViewport: document.documentElement.scrollWidth === 360,
        noChangeEvent: observed.length === 0,
      };
    }), { sameGraph: true, sameFocus: true, equalAxes: true, equalReference: true, detailsOpen: true, fitsViewport: true, noChangeEvent: true });

    await rangeKey(browser, 'ArrowRight', 'ArrowRight');
    await rangeKey(browser, 'ArrowRight', 'ArrowRight');
    assert.equal(await browser.evaluate(() => observed.at(-1).focusX), 1);
    assert.match(await browser.evaluate(() => document.querySelector('.ed-scene__readout').textContent), /^1 s · x = 1 · y = 0.5/);
    assert.deepEqual(await browser.evaluate(() => [...document.querySelector('.ed-scene__table tfoot tr').cells].map((cell) => cell.textContent)), ['Current 1', '0.5', '2']);
    await rangeKey(browser, 'End', 'End');
    assert.match(await browser.evaluate(() => document.querySelector('.ed-scene__readout').textContent), /^4 s · x = 4 · y = −1/);
    await rangeKey(browser, 'Home', 'Home');
    assert.equal(await browser.evaluate(() => observed.at(-1).focusX), 0);

    const pixels = await browser.evaluate(() => {
      const surface = document.querySelector('.ed-scene__drag');
      surface.scrollIntoView({ block: 'center' });
      const box = surface.getBoundingClientRect();
      const xAt = (value) => box.left + (value + 6) / 12 * box.width;
      const y = box.top + box.height / 2;
      globalThis.traffic = [];
      for (const type of ['pointerdown', 'pointermove', 'pointerup', 'gotpointercapture', 'lostpointercapture', 'pointercancel']) {
        document.addEventListener(type, (event) => traffic.push({ type, x: event.clientX, target: event.target === surface, buttons: event.buttons, id: event.pointerId }), { capture: true });
      }
      return [xAt(1), xAt(3), y, document.elementFromPoint(xAt(1), y) === surface];
    });
    assert.equal(pixels[3], true, `Pointer start ${pixels.slice(0, 3).join(', ')}`);
    await browser.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pixels[0], y: pixels[2], buttons: 0 });
    await browser.call('Input.dispatchMouseEvent', { type: 'mousePressed', x: pixels[0], y: pixels[2], button: 'left', buttons: 1, clickCount: 1 });
    await browser.waitFor(() => document.querySelector('.ed-scene__timeline input').valueAsNumber > 0.5);
    await browser.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pixels[1], y: pixels[2], button: 'left', buttons: 1 });
    await browser.waitFor(() => document.querySelector('.ed-scene__timeline input').valueAsNumber > 2.5, [], 1500).catch(async () => {
      throw new Error(JSON.stringify({ traffic: await browser.evaluate(() => traffic), pixels, errors: browser.events.errors }));
    });
    await browser.call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pixels[1], y: pixels[2], button: 'left', buttons: 0, clickCount: 1 });
    const pointerX = await browser.evaluate(() => observed.at(-1).focusX);
    assert.ok(Math.abs(pointerX - 3) < 0.065, `Pointer settled at x=${pointerX}`);
    const held = await browser.evaluate(() => document.querySelector('.ed-scene__readout').textContent);
    await openFixture(true);
    assert.equal(await browser.evaluate(() => document.querySelector('.ed-scene__readout').textContent), held);

    await browser.click('.ed-scene__buttons button:first-child');
    await browser.waitFor(() => document.querySelector('.ed-scene__timeline input').valueAsNumber > 3.06);
    assert.equal(await browser.evaluate(() => document.querySelector('.ed-scene__buttons button').textContent), 'Pause');
    await browser.click('.ed-scene__buttons button:first-child');
    const paused = await browser.evaluate(() => document.querySelector('.ed-scene__timeline input').valueAsNumber);
    await delay(120);
    assert.equal(await browser.evaluate(() => document.querySelector('.ed-scene__timeline input').valueAsNumber), paused);
    assert.equal(await browser.evaluate(() => document.querySelector('.ed-scene__buttons button').textContent), 'Play');
    await browser.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await browser.waitFor(() => document.querySelector('.ed-scene__buttons button').hidden);
    await browser.click('.ed-scene__buttons button:last-child');
    await browser.click('.ed-scene__buttons button:nth-child(2)');
    assert.match(await browser.evaluate(() => document.querySelector('.ed-scene__readout').textContent), /^0.5 s · x = 0.5 · y = 0.75/);

    const localeCheck = await browser.evaluate(async () => {
      const { setLocale } = await import('/i18n/index.mjs');
      const svg = document.querySelector('.ed-scene__graph');
      const range = document.querySelector('.ed-scene__timeline input');
      const details = document.querySelector('.ed-scene__data');
      details.open = true;
      range.focus();
      const saved = observed.length;
      const localized = [];
      for (const locale of ['es', 'zh-Hans', 'zh-Hant', 'ja', 'ko', 'en']) {
        setLocale(locale);
        lesson.refreshLocale();
        localized.push({
          xAxis: svg.querySelector('.ed-scene__axis-title').textContent,
          current: document.querySelector('.ed-scene__table tfoot th').textContent,
          replay: document.querySelector('.ed-scene__buttons button:last-child').textContent,
          accessibleValue: range.getAttribute('aria-valuetext'),
        });
      }
      return {
        localized,
        sameScene: svg === document.querySelector('.ed-scene__graph'),
        sameFocus: document.activeElement === range,
        samePosition: range.valueAsNumber === 0.5,
        detailsOpen: details.open,
        noChangeEvent: saved === observed.length,
      };
    });
    assert.deepEqual(localeCheck.localized.map(({ xAxis, current, replay }) => [xAxis, current, replay]), [
      ['Coordenada x', 'Actual 0.5', 'Volver al inicio'],
      ['横坐标 x', '当前 0.5', '回到起点'],
      ['橫坐標 x', '目前 0.5', '回到起點'],
      ['x 座標', '現在 0.5', '先頭に戻る'],
      ['x 좌표', '현재 0.5', '시작점으로'],
      ['x-coordinate', 'Current 0.5', 'Return to start'],
    ]);
    assert.ok(localeCheck.localized.every(({ accessibleValue }) => accessibleValue.includes('x = 0.5 · y = 0.75')));
    assert.equal(new Set(localeCheck.localized.map(({ accessibleValue }) => accessibleValue)).size, 6);
    assert.ok(localeCheck.sameScene && localeCheck.sameFocus && localeCheck.samePosition && localeCheck.detailsOpen && localeCheck.noChangeEvent);

    const priceScene = await browser.evaluate(async () => {
      const line = { kind: 'line', m: 4, b: 0, focusX: 7, price: { currency: '$', quantityLimit: 12 } };
      lesson.update(line);
      const graph = document.querySelector('.ed-scene__graph');
      const range = document.querySelector('.ed-scene__timeline input');
      const readout = document.querySelector('.ed-scene__readout');
      const readouts = [readout.textContent];
      lesson.update({ ...line, focusX: 4 });
      readouts.push(readout.textContent);
      lesson.update({ ...line, focusX: 4, m: 5 });
      readouts.push(readout.textContent);
      range.focus();
      return {
        sameGraph: graph === document.querySelector('.ed-scene__graph'),
        readouts, domain: [range.min, range.max, range.step],
        axes: [...graph.querySelectorAll('.ed-scene__axis-title')].map(({ textContent }) => textContent),
      };
    });
    assert.deepEqual(priceScene, {
      sameGraph: true, readouts: ['Quantity 7 · Total $28', 'Quantity 4 · Total $16', 'Quantity 4 · Total $20'],
      domain: ['0', '12', '1'], axes: ['Quantity', 'Total ($)'],
    });
    await rangeKey(browser, 'ArrowRight', 'ArrowRight');
    assert.equal(await browser.evaluate(() => observed.at(-1).focusX), 5);
    assert.equal(await browser.evaluate(() => document.querySelector('.ed-scene__readout').textContent), 'Quantity 5 · Total $25');

    const result = await browser.evaluate(() => {
      lesson.update({ kind: 'motion', origin: 2, velocity: -1, time: 3 });
      const motion = document.querySelector('.ed-scene__readout').textContent;
      lesson.update({ kind: 'balance', species: [
        { formula: 'H2O2', side: 'reactant', coefficient: 1 }, { formula: 'H2O', side: 'product', coefficient: 1 },
        { formula: 'O2', side: 'product', coefficient: 1 },
      ] });
      for (const field of Array.from(document.querySelectorAll('.ed-scene select')).slice(0, 2)) {
        field.value = '2';
        field.dispatchEvent(new Event('change', { bubbles: true }));
      }
      const balance = document.querySelector('.ed-scene__readout').textContent;
      const label = '<img src="/do-not-load">';
      lesson.update({ kind: 'evidence', labels: [label, '对照'], values: [10, -2] });
      const literal = document.body.textContent.includes(label) && document.querySelector('img') === null;
      lesson.update({ kind: 'genetics', parents: ['Bb', 'Bb'] });
      return { motion, balance, literal, genetics: document.querySelector('.ed-scene__readout').textContent };
    });
    assert.equal(result.motion, '3 s · Position −1 m · Displacement −3 m · Distance 3 m');
    assert.equal(result.balance, 'Each element has the same atom count before and after.');
    assert.equal(result.literal, true);
    assert.equal(result.genetics, 'BB 25% · Bb 50% · bb 25%');
    assert.deepEqual(browser.events.errors, []);
    assert.equal(browser.events.requests.some((request) => request.origin !== base || request.path === '/do-not-load'), false);
  } finally {
    await browser?.close();
    await new Promise((resolve) => server.close(resolve));
  }
});
