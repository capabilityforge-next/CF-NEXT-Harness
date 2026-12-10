import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cases } from '../tests/fixtures/curriculum-18.mjs';
import { openBrowser } from './chromium.mjs';
import { createAppServer } from './serve.mjs';

import metadata from '../package.json' with { type: 'json' };

const workspace = fileURLToPath(new URL('../', import.meta.url));
const output = join(workspace, 'artifacts', 'release-' + metadata.version, 'curriculum-browser');
await mkdir(output, { recursive: true });
const server = await createAppServer();
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
const localeFor = { math: 'zh-Hans', physics: 'es', chemistry: 'zh-Hant', science: 'ja', english: 'ko', japanese: 'en' };
const advanced = new Set(['M03', 'P03', 'C03', 'S03', 'E03', 'J03']);
const rows = [];
let page;

async function showReply(query, phase) {
  await page.type('#question', query);
  await page.click('#send-question');
  await page.waitFor((text) => document.querySelector('#current-turn [data-role="user"] .entry-text')?.textContent === text &&
    document.querySelector('#current-turn [data-role="assistant"]'), [query]);
  await checkReply(phase);
}

async function checkReply(phase) {
  await page.waitFor((expected) => {
    const data = JSON.parse(localStorage.getItem('cfnext.harness.v1'));
    const current = data?.sessions.find((item) => item.id === data.activeId);
    return current?.stage === expected && current.messages.at(-1).role === 'assistant' &&
      current.messages.at(-1).source !== 'clarification';
  }, [phase]);
}

try {
  page = await openBrowser({ workspace, width: 390, height: 844, reducedMotion: true });
  await page.call('Page.navigate', { url: origin + '/' });
  await page.waitFor(() => document.querySelector('#subjects')?.children.length === 6);
  for (const [index, item] of cases.entries()) {
    const locale = localeFor[item.skill];
    try {
      await page.click('#home-button');
      await page.click('#subjects [data-subject="' + item.skill + '"]');
      if (await page.evaluate(() => document.documentElement.lang) !== locale) {
        await page.click('#language-button');
        await page.click('[data-locale="' + locale + '"]');
        await page.waitFor((expected) => document.documentElement.lang === expected, [locale]);
      }
      await page.click('#settings-button');
      await page.waitFor(() => document.querySelector('#settings-dialog').open);
      await page.evaluate(({ grade, level, targetLevel }) => {
        const set = (id, value) => { document.getElementById(id).value = value; };
        set('age-band', grade ? 'teen' : 'adult');
        if (grade) {
          set('course', 'england-ks3');
          set('grade', String(grade));
        } else {
          set('level', targetLevel ?? level);
        }
      }, item);
      await page.click('#profile-form [type="submit"]');
      await showReply(item.question + ' 先给我提示。', 'hint');
      assert.equal(await page.evaluate(() => document.querySelector('#visual-panel').hidden), true);
      await page.click('#explain');
      await checkReply('explain');
      await showReply(item.follow, 'followup');
      let teachingSteps = null;
      if (item.followSteps) {
        teachingSteps = await page.evaluate(() => {
          const host = document.querySelector('#teaching-player');
          const card = host.querySelector('.ed-steps:not([hidden])');
          if (host.hidden || !card) return null;
          const next = card.querySelector('button[data-action="next"]');
          next.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
          return { kind: card.dataset.kind, step: Number(card.dataset.step),
            readings: [...card.querySelectorAll('dd')].map((value) => value.textContent) };
        });
        assert.deepEqual(teachingSteps, item.followSteps);
      }
      const result = await page.evaluate(() => {
        const reply = document.querySelector('#current-turn [data-role="assistant"]');
        const graph = document.querySelector('#visual-panel');
        const next = document.querySelector('#study-next');
        const data = JSON.parse(localStorage.getItem('cfnext.harness.v1'));
        const session = data.sessions.find((item) => item.id === data.activeId);
        return {
          hasFigure: !graph.hidden,
          figureGap: graph.hidden ? null : graph.getBoundingClientRect().top - reply.getBoundingClientRect().bottom,
          actionGap: next.getBoundingClientRect().top - (graph.hidden ? reply : graph).getBoundingClientRect().bottom,
          horizontalFit: document.documentElement.scrollWidth <= innerWidth &&
            reply.scrollWidth <= reply.clientWidth + 2 && (graph.hidden || graph.scrollWidth <= graph.clientWidth + 2),
          liveResponse: Boolean(reply.textContent.trim()),
          problem: session.problem.text,
          lastReply: session.messages.at(-1).text,
        };
      });
      assert.equal(result.hasFigure, Boolean(item.followScene || item.followSteps));
      assert.ok(result.horizontalFit && result.liveResponse && result.actionGap >= 0 && result.actionGap < 28);
      assert.ok(result.figureGap === null || (result.figureGap >= 0 && result.figureGap < 28));
      assert.ok(item.followAnswer.every((value) => result.lastReply.includes(value)));
      assert.ok(result.problem.includes(item.question));
      if (advanced.has(item.id)) {
        await page.evaluate(() => document.querySelector('#current-turn').scrollIntoView({ block: 'start' }));
        await page.screenshot(join(output, item.id + '-390.png'));
      }
      await page.click('#new-exercise');
      await page.waitFor(() => !document.querySelector('#exercise-panel').hidden && document.querySelector('#exercise-prompt').textContent);
      const exercise = await page.evaluate(() => {
        const panel = document.querySelector('#exercise-panel');
        const prompt = document.querySelector('#exercise-prompt');
        return {
          promptParts: [...prompt.children].map((part) => part.lang),
          independentlyClosed: !document.querySelector('#exercise-feedback').textContent.trim(),
          wraps: panel.scrollWidth <= panel.clientWidth + 2 && prompt.scrollWidth <= prompt.clientWidth + 2,
          noAutoReveal: !document.querySelector('#exercise-form').hidden,
        };
      });
      assert.ok(exercise.wraps && exercise.independentlyClosed && exercise.noAutoReveal);
      rows.push({ id: item.id, locale, hasFigure: result.hasFigure, figureGap: result.figureGap, actionGap: result.actionGap,
        horizontalFit: result.horizontalFit, teachingSteps, exercise, status: 'pass' });
    } catch (error) {
      rows.push({ id: item.id, locale, status: 'fail', reason: String(error) });
      await page.screenshot(join(output, item.id + '-failure.png'));
    }
    process.stdout.write((index + 1) + '/18 ' + item.id + ' ' + rows.at(-1).status + '\n');
  }
  assert.deepEqual(page.events.errors, []);
  assert.ok(page.events.requests.every((entry) => entry.origin === origin && entry.method === 'GET'));
  await writeFile(join(output, 'checks.json'), JSON.stringify({
    environment: 'Desktop Chromium, 390×844 viewport. No physical handset or upstream provider.',
    verified: rows.filter((row) => row.status === 'pass').length, rows,
  }, null, 2) + '\n');
  assert.ok(rows.every(({ status }) => status === 'pass'));
} finally {
  await page?.close();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
}
