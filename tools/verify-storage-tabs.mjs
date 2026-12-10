import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const ownWorkspace = fileURLToPath(new URL('../', import.meta.url));
const app = process.env.CF_NEXT_TAB_APP || ownWorkspace;
const out = process.env.CF_NEXT_TAB_OUTPUT || join(ownWorkspace, 'artifacts', 'shared-storage');
const baseline = process.argv.includes('--baseline');
const { openBrowser } = await import(pathToFileURL(join(app, 'tools/chromium.mjs')));
const { createAppServer } = await import(pathToFileURL(join(app, 'tools/serve.mjs')));
const server = await createAppServer();
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
await mkdir(out, { recursive: true });
const records = {};

function durable() {
  return new Promise(resolve => {
    const request = indexedDB.open('cfnext.learning', 1);
    request.onerror = () => resolve(null);
    request.onsuccess = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('snapshots')) { db.close(); resolve(null); return; }
      const saved = db.transaction('snapshots').objectStore('snapshots').get('cfnext.harness.v1');
      saved.onsuccess = () => { db.close(); resolve(saved.result ?? null); };
      saved.onerror = () => { db.close(); resolve(null); };
    };
  });
}

const ledger = async page => {
  const now = await page.evaluate(durable);
  const data = JSON.parse(now?.value ?? 'null');
  return { revision: now?.revision, activeId: data?.activeId,
    sessions: data?.sessions.map(({ id, problem, scene, messages }) => ({ id, origin: problem?.origin, problem: problem?.text,
      scene, turns: messages.filter(x => !x.action && x.role === 'user').map(x => x.text) })) ?? [] };
};
async function ready(page) {
  await page.waitFor(() => navigator.serviceWorker?.controller && document.querySelector('#subjects').children.length === 6, [], 20000);
}
async function navigate(page) {
  await page.call('Page.navigate', { url: origin + '/' });
  await ready(page);
}
async function tab(root) {
  const { targetId } = await root.browserCall('Target.createTarget', { url: 'about:blank' });
  const page = await root.attach(targetId);
  await navigate(page);
  return page;
}
const read = page => page.evaluate(() => document.querySelector('#current-turn [data-role="assistant"]')?.innerText ?? '');
const waitSaved = page => page.waitFor(() => document.documentElement.dataset.studyStorage === 'saved');
const snap = async (page, name, anchor) => {
  await page.evaluate(selector => document.querySelector(selector)?.scrollIntoView({ block: 'center', behavior: 'instant' }), anchor);
  await page.screenshot(join(out, name + '.png'));
};
async function send(page, text) {
  await page.type('#question', text);
  await page.click('#send-question');
  await page.waitFor(value => document.querySelector('#current-turn [data-role="user"] .entry-text')?.textContent === value, [text]);
}
async function firstStudy(page) {
  await page.click('#ask-start');
  await send(page, 'For y = -2x+5, find y when x=-3.');
  await page.click('#explain');
  assert.match(await read(page), /y\s*=\s*11/u);
  await waitSaved(page);
}

try {
  const root = await openBrowser({ workspace:ownWorkspace, width:390, height:844, pipe:true });
  try {
    await navigate(root);
    await firstStudy(root);
    const stale = await tab(root);
    const first = await ledger(stale);
    await send(root, 'Find y when x=2.');
    assert.match(await read(root), /y\s*=\s*1/u);
    await waitSaved(root);
    const newer = await ledger(root);
    assert.ok(newer.revision > first.revision);
    assert.deepEqual(newer.sessions[0].turns, ['For y = -2x+5, find y when x=-3.', 'Find y when x=2.']);
    await stale.offline(true);
    await send(stale, 'Find y when x=0.');
    if (baseline) {
      await waitSaved(stale);
      const lost = await ledger(stale);
      assert.ok(!lost.sessions[0].turns.includes('Find y when x=2.'));
      await snap(stale, '01-rc5-stale-reply', '#current-turn');
      records.sameSession = { prior: newer, after: lost, observed: 'newer-turn-overwritten' };
    } else {
      await stale.waitFor(() => document.documentElement.dataset.studyStorage === 'conflict');
      assert.deepEqual(await ledger(stale), newer);
      assert.match(await stale.evaluate(() => document.querySelector('#study-storage-message').innerText), /Another tab saved/iu);
      assert.equal(await stale.evaluate(() => document.querySelector('#study-storage-draft').value), 'Find y when x=0.');
      await snap(stale, '01-conflict-draft', '#study-storage-notice');
      const originTime = await stale.evaluate(() => performance.timeOrigin);
      await stale.click('#study-storage-reload');
      await stale.waitFor(time => performance.timeOrigin !== time && navigator.serviceWorker?.controller, [originTime], 18000);
      await stale.waitFor(() => !document.querySelector('#study-storage-restore').hidden);
      assert.match(await read(stale), /y\s*=\s*1/u);
      await snap(stale, '02-offline-recover', '#study-storage-notice');
      await stale.click('#study-storage-restore');
      assert.equal(await stale.evaluate(() => document.querySelector('#question').value), 'Find y when x=0.');
      await stale.click('#send-question');
      await waitSaved(stale);
      assert.match(await read(stale), /y\s*=\s*5/u);
      const recovered = await ledger(stale);
      assert.deepEqual(recovered.sessions[0].turns, [...newer.sessions[0].turns, 'Find y when x=0.']);
      records.sameSession = { prior: newer, after: recovered, observed: 'draft-recovered-offline' };
      await snap(stale, '03-offline-resend', '#current-turn');
    }
  } finally { await root.close(); }

  const otherRoot = await openBrowser({ workspace:ownWorkspace, width:320, height:790, pipe:true });
  try {
    const root = otherRoot;
    await navigate(root);
    await firstStudy(root);
    const stale = await tab(root);
    const oldId = (await ledger(stale)).activeId;
    await root.click('#home-button');
    await root.click('#scan-start');
    await root.click('#scan-album');
    await root.chooseFile('#image-file', join(app, 'tests/fixtures/rc2/nqv-cut.png'));
    await root.waitFor(() => !document.querySelector('#start-ocr').disabled);
    await root.click('#start-ocr');
    await root.waitFor(() => document.querySelector('#image-dialog').dataset.reviewing === 'true', [], 25000);
    await root.type('#triangle-leg-one', '8 cm');
    await root.type('#triangle-leg-two', '15 cm');
    await root.click('#triangle-verify');
    await root.click('#image-confirm');
    await root.click('#explain');
    assert.match(await read(root), /17 cm/u);
    await waitSaved(root);
    const photo = await ledger(root);
    assert.equal(photo.sessions.length, 2);
    assert.equal(photo.sessions.find(({ id }) => id === photo.activeId).origin, 'image');
    await snap(root, '04-new-photo-seventeen', '#current-turn');
    // Simulate an older background tab being foregrounded and only opening an old lesson.
    await root.browserCall('Target.activateTarget', { targetId: stale.targetId });
    await stale.click('#history-button');
    await stale.click('#history-list [data-session="' + oldId + '"]');
    assert.match(await read(stale), /y\s*=\s*11/u);
    const cold = await tab(root);
    const afterNav = await ledger(cold);
    if (baseline) assert.equal(afterNav.sessions.length, 1);
    else assert.deepEqual(afterNav, photo);
    records.browsing = { savedPhoto: photo, afterTabOpenedOldLesson: afterNav,
      observed: baseline ? 'new-photo-lost' : 'pure-navigation-kept-database-revision' };
    await snap(cold, '05-cold-window', '#current-turn');
    for (const page of [root, stale, cold]) {
      assert.deepEqual(page.events.errors, []);
      assert.deepEqual(page.events.requests.filter(req => req.origin !== origin || req.method !== 'GET'), []);
    }
  } finally { await otherRoot.close(); }
  await recordings(records);
} finally {
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
}

async function recordings(values) {
  await writeFile(join(out, 'results.json'), JSON.stringify({ baseline, transport:'actual Chromium shared IndexedDB', ...values }, null, 2) + '\n');
  console.log(values.sameSession.observed, values.browsing.observed);
}

