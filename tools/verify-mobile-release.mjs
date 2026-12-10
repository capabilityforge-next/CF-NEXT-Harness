import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getLocaleInfo, LOCALES, t, ui } from '../web/i18n/index.mjs';
import { journeyCopy } from '../web/i18n/journey.mjs';
import { openBrowser } from './chromium.mjs';
import { createAppServer } from './serve.mjs';

import metadata from '../package.json' with { type: 'json' };

const workspace = fileURLToPath(new URL('../', import.meta.url));
const out = process.env.CF_NEXT_MOBILE_EVIDENCE ?? join(workspace, 'artifacts', 'release-' + metadata.version, 'visual');
const fixture = join(workspace, 'tests', 'fixtures', 'cfnext-printed-line.png');
await mkdir(out, { recursive: true });
const temporary = join(workspace, '.tmp');
await mkdir(temporary, { recursive: true });
const profile = await mkdtemp(join(temporary, 'mobile-release-'));
const server = await createAppServer();
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
const pages = new Set();
const evidence = {};

async function open(width, height, useProfile) {
  const page = await openBrowser({ workspace, width, height, profile: useProfile, reducedMotion: true });
  pages.add(page);
  return page;
}

async function navigate(page) {
  await page.call('Page.navigate', { url: origin + '/' });
  await page.waitFor(() => document.querySelector('#subjects')?.children.length === 6 &&
    document.querySelector('#question')?.getClientRects().length > 0);
}

async function capture(page, name, selector) {
  if (selector) await page.evaluate((css) => {
    document.querySelector(css).scrollIntoView({ block: 'start' });
  }, selector);
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.screenshot(join(out, name + '.png'));
}

async function chooseLanguage(page, language) {
  await page.click('#language-button');
  await page.waitFor(() => document.querySelector('#language-dialog').open);
  await page.click('#language-list [data-locale="' + language + '"]');
  await page.waitFor((want) => document.documentElement.lang === want && !document.querySelector('#language-dialog').open, [language]);
}

async function verifyLocaleWidths(page) {
  return page.evaluate(() => {
    const rect = (selector) => {
      const r = document.querySelector(selector).getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), width: Math.round(r.width), height: Math.round(r.height) };
    };
    const dialog = document.querySelector('dialog[open]');
    const subjects = [...document.querySelectorAll('#subjects .subject')].map(button => {
      const target = button.getBoundingClientRect();
      const overflow = Math.max(0, ...[...button.children].flatMap(child => {
        const content = child.getBoundingClientRect();
        return [target.left - content.left, content.right - target.right,
          target.top - content.top, content.bottom - target.bottom];
      }));
      return { id: button.dataset.subject, height: target.height, overflow };
    });
    return {
      viewport: { width: innerWidth, height: innerHeight },
      scrollWidth: document.documentElement.scrollWidth,
      dialogOverflow: dialog ? dialog.scrollWidth > dialog.clientWidth + 2 : false,
      subjects,
      ask: rect('#ask-start'), scan: rect('#scan-start'), profile: rect('#profile-shortcut'),
      emptyResumeHidden: !document.querySelector('#continue-start').getClientRects().length,
      header: rect('.masthead'), title: document.title,
    };
  });
}

async function textContrast(page) {
  return page.evaluate(() => {
    function luminance(color) {
      const rgb = (color.match(/\d+(?:\.\d+)?/gu) ?? []).slice(0, 3).map(Number);
      const linear = rgb.map((raw) => {
        const value = raw / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
    }
    return Object.fromEntries([
      ['headline', '#home-heading', 'html'], ['intro', '#welcome-summary', 'html'],
      ['ask', '#ask-start', '#ask-start'], ['scan', '#scan-start', '#scan-start'],
    ].map(([name, selector, surface]) => {
      const ink = luminance(getComputedStyle(document.querySelector(selector)).color);
      const background = luminance(getComputedStyle(document.querySelector(surface)).backgroundColor);
      const ratio = (Math.max(ink, background) + 0.05) / (Math.min(ink, background) + 0.05);
      return [name, Number(ratio.toFixed(2))];
    }));
  });
}

async function ask(page, value, marker) {
  await page.type('#question', value);
  await page.click('#send-question');
  await page.waitFor((wanted) => {
    const text = document.querySelector('#current-turn [data-role="assistant"] .entry-text');
    return text?.textContent.replaceAll('−', '-').includes(wanted);
  }, [marker]);
}

async function offlineScenario() {
  const page = await open(390, 844, profile);
  await navigate(page);
  await page.waitFor(() => Boolean(navigator.serviceWorker.controller));
  assert.equal(await page.evaluate(() => matchMedia('(display-mode: standalone)').matches), false);
  assert.equal(await page.evaluate(() => isSecureContext), true);
  await page.click('#scan-start');
  await page.waitFor(() => document.querySelector('#scan-dialog').open);
  const intake = await page.evaluate(() => document.querySelector('#scan-dialog').innerText);
  assert.match(intake, /English.*Japanese/u);
  await capture(page, '06-scan-entry-390');
  await page.call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await page.waitFor(() => !document.querySelector('#scan-dialog').open);
  await page.click('#scan-start');
  await page.click('#scan-album');
  await page.waitFor(() => !document.querySelector('#scan-dialog').open);
  await page.chooseFile('#image-file', fixture);
  await page.waitFor(() => document.querySelector('#image-dialog').open && !document.querySelector('#start-ocr').disabled);
  await page.click('#start-ocr');
  const extracted = await page.waitFor(() => {
    const field = document.querySelector('#extracted-text');
    return field.value.includes('Find y') && field.value;
  }, [], 24000);
  assert.match(extracted, /2x\s*\+\s*1/u);
  assert.equal(await page.evaluate(() => document.querySelectorAll('#thread [data-message]').length), 0);
  const confirmInView = await page.evaluate(() => {
    const button = document.querySelector('#image-confirm');
    return !button.hidden && button.getBoundingClientRect().bottom <= document.querySelector('#image-dialog').getBoundingClientRect().bottom;
  });
  assert.ok(confirmInView, 'The first OCR review should also show its confirmation action at 390 px.');
  await capture(page, '07-reviewed-ocr-390');
  const problem = 'Find y at x = 4 for y = 2x + 1.';
  await page.type('#extracted-text', problem);
  await page.click('#image-confirm');
  await page.waitFor(() => !document.querySelector('#study').hidden && !document.querySelector('#explain').hidden);
  await page.click('#explain');
  await page.waitFor(() => document.querySelector('#scene .ed-scene__readout')?.textContent.includes('y = 9'));
  await page.evaluate(() => {
    globalThis.originalFigure = document.querySelector('#scene svg');
    globalThis.originalAxis = document.querySelector('#scene .ed-scene__axis');
  });
  await ask(page, 'Keep the intercept. Set slope to -0.5, x = 4', '-1');
  await page.waitFor(() => /y = −1\b/u.test(document.querySelector('#scene .ed-scene__readout')?.textContent));
  await page.offline(true);
  await ask(page, 'Keep the intercept. Set slope to 1.5, x = 4', '7');
  const scene = await page.evaluate(() => {
    const figure = document.querySelector('#scene svg');
    const axis = document.querySelector('#scene .ed-scene__axis');
    const readout = document.querySelector('#scene .ed-scene__readout');
    document.querySelector('#current-turn [data-role="assistant"]').scrollIntoView({ block: 'start' });
    return {
      sameFigure: figure === globalThis.originalFigure,
      sameAxis: axis === globalThis.originalAxis,
      readout: readout.textContent,
      reference: document.querySelector('#visual-reference').textContent,
      pastCollapsed: !document.querySelector('#past-turns').open,
      gap: document.querySelector('#visual-panel').getBoundingClientRect().top -
        document.querySelector('#current-turn').getBoundingClientRect().bottom,
      graphicReadoutInView: readout.getBoundingClientRect().bottom <= innerHeight,
      actionsGap: document.querySelector('#study-next').getBoundingClientRect().top -
        document.querySelector('#visual-panel').getBoundingClientRect().bottom,
      actionsTop: Math.round(document.querySelector('#new-exercise').getBoundingClientRect().top),
      offline: !navigator.onLine,
    };
  });
  assert.ok(scene.sameFigure && scene.sameAxis && scene.pastCollapsed && scene.offline);
  assert.match(scene.readout, /x = 4 · y = 7/u);
  assert.equal(scene.reference, t('latestDiagram', {}, 'en'));
  assert.ok(scene.gap >= 0 && scene.gap < 24 && scene.graphicReadoutInView &&
    scene.actionsGap >= 0 && scene.actionsGap < 24, JSON.stringify(scene));
  await capture(page, '08-latest-reply-and-graph-390', '#current-turn [data-role="assistant"]');

  await page.click('#new-exercise');
  const practice = await page.waitFor(() => !document.querySelector('#exercise-panel').hidden && document.querySelector('#exercise-prompt').textContent);
  assert.equal(await page.evaluate(() => document.querySelector('#exercise-feedback').textContent), '');
  // Independent answer from the coordinates visible in the transfer prompt.
  const points = [...practice.matchAll(/\((-?\d+),\s*(-?\d+)\)/gu)].map((match) => match.slice(1).map(Number));
  assert.equal(points.length, 2);
  const [[x1, y1], [x2, y2]] = points;
  await page.type('#exercise-answer', String((y2 - y1) / (x2 - x1)));
  await page.click('#submit-exercise');
  await page.waitFor(() => document.querySelector('#exercise-feedback').dataset.state === 'correct');
  await capture(page, '09-transfer-feedback-390', '#exercise-panel');

  await page.click('#home-button');
  const resume = await page.evaluate(() => {
    const card = document.querySelector('#resume-list [data-session]');
    return { visible: card.getBoundingClientRect().bottom < innerHeight, title: card.textContent };
  });
  assert.ok(resume.visible);
  await capture(page, '10-home-continue-390');
  await page.click('#continue-start');
  await page.waitFor(() => !document.querySelector('#study').hidden &&
    document.documentElement.dataset.studyStorage === 'saved');
  // The library save above covers the completed exercise. Navigation stores
  // the view separately; wait for that transaction before interrupting Chrome.
  await page.waitFor(() => new Promise((resolve) => {
    const open = indexedDB.open('cfnext.learning');
    open.onerror = () => resolve(false);
    open.onsuccess = () => {
      const db = open.result;
      const read = db.transaction('snapshots').objectStore('snapshots').get('cfnext.view.v1');
      read.onerror = () => { db.close(); resolve(false); };
      read.onsuccess = () => {
        db.close();
        resolve(JSON.parse(read.result?.value ?? 'null')?.view === 'study');
      };
    };
  }));
  assert.ok(page.events.requests.every((entry) => entry.origin === origin && entry.method === 'GET'));
  assert.deepEqual(page.events.errors, []);
  const process = await page.close({ force: true });
  pages.delete(page);
  assert.equal(process.signal, 'SIGKILL');
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));

  const restarted = await open(390, 844, profile);
  await restarted.offline(true);
  await navigate(restarted);
  await restarted.waitFor(() =>
    !document.querySelector('#study').hidden && document.querySelector('#scene .ed-scene__readout')?.textContent.includes('y = 7'), [], 20000);
  const recovered = await restarted.evaluate(() => {
    const raw = localStorage.getItem('cfnext.harness.v1');
    const runtime = document.querySelector('#thread').textContent;
    return {
      savedProblem: runtime.includes('Find y at x = 4 for y = 2x + 1.'),
      bothFollowUps: runtime.includes('Set slope to -0.5') && runtime.includes('Set slope to 1.5'),
      graphicalReadout: document.querySelector('#scene .ed-scene__readout').textContent,
      exercise: document.querySelector('#exercise-feedback').dataset.state,
      noImageData: !/blob:|data:image/u.test(raw ?? ''),
      online: navigator.onLine,
      controlled: Boolean(navigator.serviceWorker.controller),
    };
  });
  assert.deepEqual(recovered, {
    savedProblem: true, bothFollowUps: true, graphicalReadout: 'x = 4 · y = 7',
    exercise: 'correct', noImageData: true, online: false, controlled: true,
  });
  await capture(restarted, '11-force-quit-offline-reopened-390', '#current-turn');
  return { problem, extracted, confirmInView, scene, practice, resume, process, recovered };
}

try {
  const widths = [320, 360, 390];
  const locales = {};
  for (const width of widths) {
    const page = await open(width, ({ 320: 760, 360: 800, 390: 844 })[width]);
    await page.call('Page.addScriptToEvaluateOnNewDocument', {
      source: "Object.defineProperty(navigator, 'language', { value: 'es-MX' });",
    });
    await navigate(page);
    assert.equal(await page.evaluate(() => navigator.language), 'es-MX');
    assert.equal(await page.evaluate(() => document.documentElement.lang), 'en');
    await page.click('#ask-start');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'question');
    const draft = 'A draft: y = 2x + 1; 図書館で';
    await page.type('#question', draft);
    for (const [index, { id: language }] of LOCALES.entries()) {
      await chooseLanguage(page, language);
      assert.equal(await page.evaluate(() => document.querySelector('#question').value), draft);
      const labels = await page.evaluate(() => ({
        starts: ['ask', 'scan', 'continue'].map((name) => document.querySelector('#' + name + '-start').textContent.trim()),
        homeName: document.querySelector('#home-button').getAttribute('aria-label'),
        photoAlt: document.querySelector('#image-preview').alt,
        manifest: document.querySelector('link[rel=manifest]').getAttribute('href'),
        motionReduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
      }));
      assert.deepEqual(labels.starts.slice(0, 2), ['myQuestion', 'photoProblem'].map((name) => journeyCopy(name, language)));
      assert.ok(labels.starts[2].includes(journeyCopy('continueLast', language)));
      assert.equal(labels.homeName, t('brandHome', {}, language));
      assert.equal(labels.photoAlt, ui('所选题图', {}, language));
      assert.equal(labels.manifest, language === 'en' ? '/manifest.webmanifest' : '/manifest.' + language + '.webmanifest');
      assert.equal(labels.motionReduced, true);
      await page.evaluate(() => window.scrollTo(0, 0));
      const metrics = await verifyLocaleWidths(page);
      assert.equal(metrics.title, getLocaleInfo(language).brand);
      assert.ok(metrics.scrollWidth <= width);
      assert.ok(metrics.subjects.every(({ height, overflow }) => height >= 44 && overflow < .5), JSON.stringify(metrics.subjects));
      assert.equal(metrics.emptyResumeHidden, true);
      assert.ok([metrics.ask, metrics.scan, metrics.profile].every((control) =>
        control.bottom < metrics.viewport.height && control.height >= 44 && control.width >= 44));
      (locales[language] ??= {})[width] = { metrics, labels };
      if (width === 390 || language === 'en') {
        await page.evaluate(() => { document.querySelector('#question').value = ''; });
        await capture(page, '0' + (index + 1) + '-' + language + '-home-' + width);
        await page.evaluate((text) => { document.querySelector('#question').value = text; }, draft);
      }
    }
    await page.call('Page.reload');
    await page.waitFor(() => document.documentElement.lang === 'ko' && document.querySelector('#subjects').children.length === 6);
    assert.equal(await page.evaluate(() => localStorage.getItem('cf-next.interface-language')), 'ko');
    await page.click('#subjects [data-subject="japanese"]');
    await page.click('#settings-button');
    const languageSettings = await page.evaluate(() => ({
      courseHidden: document.querySelector('#course-field').hidden,
      gradeHidden: document.querySelector('#grade-field').hidden,
      levelVisible: !document.querySelector('#level-field').hidden,
      readout: document.querySelector('#level-heading').textContent,
      overflow: document.querySelector('#settings-dialog').scrollWidth > document.querySelector('#settings-dialog').clientWidth + 2,
    }));
    assert.ok(languageSettings.courseHidden && languageSettings.gradeHidden && languageSettings.levelVisible && !languageSettings.overflow);
    assert.equal(languageSettings.readout, ui('JLPT 学习目标', {}, 'ko'));
    if (width === 390) await capture(page, '12-ko-japanese-preferences-390');
    assert.deepEqual(page.events.errors, []);
    pages.delete(page);
    await page.close();
  }
  evidence.locales = locales;
  const contrastPage = await open(390, 844);
  await navigate(contrastPage);
  evidence.textContrast = await textContrast(contrastPage);
  assert.ok(Object.values(evidence.textContrast).every((ratio) => ratio >= 4.5));
  pages.delete(contrastPage);
  await contrastPage.close();
  evidence.learning = await offlineScenario();
  await writeFile(join(out, 'checks.json'), JSON.stringify({
    chrome: 'Actual desktop Chromium, emulated viewports. No physical mobile results.',
    privacy: 'Original synthetic text/image. Upstream calls: 0.',
    ...evidence,
  }, null, 2) + '\n');
  process.stdout.write('PASS ' + LOCALES.length + ' locales at 320/360/390 px, OCR, two in-place turns, independent transfer and forced offline recovery\n');
} catch (error) {
  if (pages.size) await [...pages].at(-1).screenshot(join(out, 'debug-failure.png')).catch(() => {});
  throw error;
} finally {
  await Promise.allSettled([...pages].map((page) => page.close()));
  if (server.listening) {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
  await rm(profile, { recursive: true, force: true });
}
