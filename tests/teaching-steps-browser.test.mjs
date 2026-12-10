import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { openBrowser } from '../tools/chromium.mjs';
import { createAppServer } from '../tools/serve.mjs';

const workspace = fileURLToPath(new URL('../', import.meta.url));
const enabled = process.env.CF_NEXT_TEST_TEACHING_STEPS_IN_CHROME === '1' || process.env.CF_NEXT_TEST_SCENES_IN_CHROME === '1';
const screenshots = process.env.CF_NEXT_TEACHING_STEP_SCREENSHOTS;
const control = (name) => '.ed-steps button[data-action="' + name + '"]';

async function key(page, keyName) {
  const windowsVirtualKeyCode = { Home: 36, End: 35, ArrowLeft: 37, ArrowRight: 39 }[keyName];
  await page.call('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code: keyName, windowsVirtualKeyCode });
  await page.call('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code: keyName, windowsVirtualKeyCode });
}

function state(page) {
  return page.evaluate(() => {
    const widget = document.querySelector('.ed-steps');
    return {
      kind: widget.dataset.kind, step: widget.dataset.step, playing: widget.dataset.playing, motion: widget.dataset.motion,
      values: [...widget.querySelectorAll('dd')].map((entry) => entry.textContent),
      title: widget.querySelector('h3').textContent, stage: widget.querySelector('h4').textContent,
      summary: widget.querySelector('[role="status"]').textContent,
      language: widget.lang, fits: document.documentElement.scrollWidth === window.innerWidth,
      targets: [...widget.querySelectorAll('button')].map((button) => button.getBoundingClientRect().height),
    };
  });
}

async function save(page, name) {
  if (screenshots) await page.screenshot(join(screenshots, name + '.png'));
}

// These viewports run in desktop Chromium. Phone hardware and operating system behavior are separate.
test('verified teaching steps are operable in narrow Chromium with replay, pause, keyboard, and reduced-motion parity', { skip: !enabled, timeout: 25000 }, async () => {
  if (screenshots) await mkdir(screenshots, { recursive: true });
  const server = await createAppServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  let page;
  try {
    page = await openBrowser({ workspace, width: 360, height: 740 });
    const base = 'http://127.0.0.1:' + server.address().port;
    await page.call('Page.navigate', { url: base + '/scene/teaching-steps.css' });
    await page.waitFor(() => location.pathname === '/scene/teaching-steps.css' && document.readyState === 'complete');
    await page.evaluate(async () => {
      const viewport = document.createElement('meta');
      viewport.name = 'viewport';
      viewport.content = 'width=device-width, initial-scale=1';
      document.head.append(viewport);
      for (const href of ['/styles.css', '/scene/teaching-steps.css']) {
        const css = document.createElement('link');
        css.rel = 'stylesheet';
        css.href = href;
        document.head.append(css);
      }
      const { createTeachingSteps } = await import('/scene/teaching-steps.mjs');
      const { deriveLesson } = await import('/skills/index.mjs');
      const host = document.createElement('main');
      host.className = 'frame';
      document.body.replaceChildren(host);
      globalThis.viewer = createTeachingSteps(host);

      const lineStart = deriveLesson({ skillId: 'math', text: '画 y=2x+1，x=2 时看一下。' });
      const lineFinish = deriveLesson({
        skillId: 'math', topicId: 'linear', priorScene: lineStart.scene, priorContext: lineStart.context,
        text: '只把斜率改成 -3。',
      });
      const motion = deriveLesson({
        skillId: 'physics',
        text: '小车从 -2 米处出发。第一段以 -2 米/秒匀速运动 3 秒，第二段以 4 米/秒匀速运动 2 秒。求总位移和总路程。',
      });
      const chemStart = deriveLesson({ skillId: 'chemistry', text: '核对 A₂ + B₂ → AB₃。' });
      const chemMiddle = deriveLesson({
        skillId: 'chemistry', topicId: 'balance', priorScene: chemStart.scene, priorContext: chemStart.context,
        text: '把 AB₃ 的系数改为 2，再核对原子数。',
      });
      const chemFinish = deriveLesson({
        skillId: 'chemistry', topicId: 'balance', priorScene: chemMiddle.scene, priorContext: chemMiddle.context,
        text: '把 B₂ 的系数改为 3，再核对原子数。',
      });
      globalThis.plans = {
        line: { id: 'line-two-turns', kind: 'line', before: lineStart.scene, after: lineFinish.scene },
        motion: { id: 'motion-verified-legs', kind: 'motion', ...motion.context.twoLeg },
        balance: { id: 'balance-three-turns', kind: 'balance', snapshots: [chemStart.scene, chemMiddle.scene, chemFinish.scene] },
      };
      if (!viewer.update(plans.line)) throw new Error('Verified line did not load');
    });
    await page.waitFor(() => getComputedStyle(document.querySelector('.ed-steps__series')).stroke === 'rgb(24, 86, 73)');
    let snapshot = await state(page);
    assert.equal(snapshot.step, '1');
    assert.equal(snapshot.playing, 'false');
    assert.deepEqual(snapshot.values, ['2', '1', '2', '5']);
    assert.ok(snapshot.fits && snapshot.targets.every((height) => height >= 44));

    await page.click(control('play'));
    await page.waitFor(() => {
      const card = document.querySelector('.ed-steps');
      const slope = Number(card.querySelector('dd').textContent.replace('≈', '').replace('−', '-'));
      return card.dataset.step === '2' && slope < 1.9 && slope > -2.85;
    });
    await page.click(control('play'));
    const pause = await state(page);
    assert.equal(pause.playing, 'false');
    assert.equal(pause.step, '2');
    assert.equal(pause.values[1], '1');
    assert.match(pause.values[0], /^≈[−\d]+(?:\.\d{1,2})?$/u);
    await delay(180);
    assert.deepEqual((await state(page)).values, pause.values);
    assert.deepEqual(await page.evaluate(() => {
      const graph = document.querySelector('.ed-steps__plot');
      const pivot = graph.querySelector('.ed-steps__pivot');
      const series = graph.querySelector('.ed-steps__series');
      return [!!pivot.getAttribute('cx'), !!series.getAttribute('x1'), graph.getAttribute('aria-hidden')];
    }), [true, true, 'true']);

    await page.evaluate((selector) => document.querySelector(selector).focus(), control('next'));
    await key(page, 'ArrowRight');
    assert.deepEqual((await state(page)).values, ['−3', '1', '2', '−5']);
    assert.equal((await state(page)).step, '3');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.action), 'next');
    const stable = await page.evaluate(() => {
      const card = document.querySelector('.ed-steps');
      const graph = card.querySelector('.ed-steps__plot');
      const focused = document.activeElement;
      if (!viewer.update(structuredClone(plans.line))) return false;
      return card.dataset.step === '3' && graph === card.querySelector('.ed-steps__plot') && focused === document.activeElement;
    });
    assert.equal(stable, true);
    await save(page, 'line-360-en');

    await page.click(control('repeat'));
    snapshot = await state(page);
    assert.equal(snapshot.step, '1');
    assert.equal(snapshot.playing, 'true');
    assert.deepEqual(snapshot.values, ['2', '1', '2', '5']);
    await page.click(control('play'));
    await page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await page.waitFor(() => document.querySelector('.ed-steps').dataset.motion === 'reduced');
    await page.evaluate((selector) => document.querySelector(selector).focus(), control('next'));
    await key(page, 'End');
    assert.deepEqual((await state(page)).values, ['−3', '1', '2', '−5']);

    const localization = await page.evaluate(() => {
      const card = document.querySelector('.ed-steps');
      const current = document.activeElement;
      const plot = card.querySelector('svg');
      return ['en', 'es', 'zh-Hans', 'zh-Hant', 'ja', 'ko'].map((locale) => {
        viewer.setLocale(locale);
        return {
          lang: card.lang, title: card.querySelector('h3').textContent, summary: card.querySelector('[role="status"]').textContent,
          labels: [...card.querySelectorAll('button')].map((button) => button.getAttribute('aria-label')),
          preserved: plot === card.querySelector('svg') && current === document.activeElement && card.dataset.step === '3',
        };
      });
    });
    assert.deepEqual(localization.map(({ lang }) => lang), ['en', 'es', 'zh-Hans', 'zh-Hant', 'ja', 'ko']);
    assert.equal(new Set(localization.map(({ title }) => title)).size, 6);
    assert.equal(new Set(localization.map(({ summary }) => summary)).size, 6);
    assert.ok(localization.every(({ labels, preserved }) => labels.every(Boolean) && preserved));

    await page.call('Emulation.setDeviceMetricsOverride', { width: 390, height: 740, deviceScaleFactor: 1, mobile: true });
    await page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
    await page.waitFor(() => document.querySelector('.ed-steps').dataset.motion === 'animated');
    assert.equal(await page.evaluate(() => { viewer.setLocale('es'); return viewer.update(plans.motion); }), true);
    await page.click(control('play'));
    await page.waitFor(() => {
      const card = document.querySelector('.ed-steps');
      const position = Number.parseFloat(card.querySelectorAll('dd')[1].textContent.replace('≈', '').replace('−', '-'));
      return card.dataset.step === '2' && position < -2.1 && position > -7.9;
    });
    await page.click(control('play'));
    const heldMotion = await page.evaluate(() => document.querySelector('.ed-steps__series').getAttribute('points'));
    await delay(110);
    assert.equal(await page.evaluate(() => document.querySelector('.ed-steps__series').getAttribute('points')), heldMotion);
    await page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await page.waitFor(() => document.querySelector('.ed-steps').dataset.motion === 'reduced');
    assert.deepEqual((await state(page)).values, ['3 s', '−8 m', '−6 m', '6 m']);
    await page.click(control('next'));
    await page.click(control('next'));
    snapshot = await state(page);
    assert.equal(snapshot.step, '4');
    assert.equal(snapshot.motion, 'reduced');
    assert.deepEqual(snapshot.values, ['5 s', '0 m', '2 m', '14 m']);
    assert.ok(snapshot.fits && snapshot.targets.every((height) => height >= 44));
    await save(page, 'motion-390-es-reduced');

    await page.call('Emulation.setDeviceMetricsOverride', { width: 360, height: 740, deviceScaleFactor: 1, mobile: true });
    await page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
    await page.waitFor(() => document.querySelector('.ed-steps').dataset.motion === 'animated');
    assert.equal(await page.evaluate(() => { viewer.setLocale('zh-Hant'); return viewer.update(plans.balance); }), true);
    await page.click(control('play'));
    await page.waitFor(() => {
      const card = document.querySelector('.ed-steps');
      const progress = Number(card.dataset.progress);
      return card.dataset.step === '2' && progress > 0 && progress < 0.4;
    });
    await page.click(control('play'));
    const heldBalance = () => page.evaluate(() => {
      const card = document.querySelector('.ed-steps');
      const bar = card.querySelector('tr[data-element="B"] .ed-steps__bar-right');
      return {
        count: bar.closest('td').textContent, width: Number(bar.getAttribute('width')),
        playing: card.dataset.playing, progress: Number(card.dataset.progress),
      };
    });
    const frozenBalance = await heldBalance();
    assert.equal(frozenBalance.playing, 'false');
    assert.ok(frozenBalance.progress > 0 && frozenBalance.progress < 1);
    // The renderer switches whole coefficients and atom counts only between discrete verified states.
    assert.ok(['3', '6'].includes(frozenBalance.count));
    assert.equal(frozenBalance.width, frozenBalance.count === '3' ? 60 : 120);
    await delay(110);
    assert.deepEqual(await heldBalance(), frozenBalance);
    await page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await page.waitFor(() => document.querySelector('.ed-steps').dataset.motion === 'reduced');
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('tr[data-element]')].map((row) =>
      [...row.cells].map((cell) => cell.textContent))), [['A', '2', '2'], ['B', '2', '6']]);
    await page.click(control('next'));
    const table = await page.evaluate(() => {
      const row = [...document.querySelectorAll('tr[data-element]')].map((entry) => [...entry.cells].map((cell) => cell.textContent));
      return [document.querySelector('.ed-steps__equation').textContent, row, document.querySelector('.ed-steps__balance-status').textContent];
    });
    assert.equal(table[0], 'A₂ + 3 B₂ → 2 AB₃');
    assert.deepEqual(table[1], [['A', '2', '2'], ['B', '6', '6']]);
    assert.match(table[2], /相等/u);
    assert.ok((await state(page)).fits);
    await save(page, 'balance-360-zh-Hant-reduced');

    await page.evaluate(() => viewer.dispose());
    assert.equal(await page.evaluate(() => document.querySelector('.ed-steps')), null);
    assert.deepEqual(page.events.errors, []);
    assert.equal(page.events.requests.some(({ origin, path }) => origin !== base || path.startsWith('/api/')), false);
  } finally {
    await page?.close();
    await new Promise((resolve) => server.close(resolve));
  }
});
