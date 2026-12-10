import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ONLINE_FOCUS_PATH } from '../web/engine/online-protocol.mjs';
import { credentialedProviders, readProviderConfig } from '../server/provider-config.mjs';
import { configured as fixtureProviders } from '../tests/fixtures/providers.mjs';
import { createAppServer } from './serve.mjs';
import { openBrowser } from './chromium.mjs';

const workspace = fileURLToPath(new URL('../', import.meta.url));
const live = process.argv.includes('--live');
if (live && process.env.CF_NEXT_AUTHORIZED_SYNTHETIC_FOCUS !== '1') {
  throw new Error('Live verification requires explicit synthetic-only authorization.');
}
if (live && !process.env.CF_NEXT_PROVIDERS_CONFIG) throw new Error('Live verification reads providers from CF_NEXT_PROVIDERS_CONFIG.');
const mode = live ? 'live' : 'contract';
// Contract runs use two fictional providers; live runs use the deployment's configuration and its keys.
const configuredProviders = live
  ? credentialedProviders(readProviderConfig(process.env.CF_NEXT_PROVIDERS_CONFIG), process.env, { consume: true }).slice(0, 2)
  : fixtureProviders();
if (!configuredProviders.length) throw new Error('No configured provider has a usable credential.');
const [firstId, secondId = firstId] = configuredProviders.map(({ descriptor }) => descriptor.id);
const descriptorFor = (id) => configuredProviders.find(({ descriptor }) => descriptor.id === id).descriptor;
const out = join(workspace, 'artifacts', 'final-online-' + mode);
await mkdir(out, { recursive: true });
const checks = [];
const rows = [];
const transport = [];
let nextFailure = false;

async function localTransport(endpoint, init) {
  const provider = configuredProviders.map(({ descriptor }) => descriptor).find((entry) => entry.endpoint === endpoint);
  assert.ok(provider);
  assert.equal(init.redirect, 'error');
  assert.equal(init.method, 'POST');
  transport.push({ providerId: provider.id, body: init.body });
  if (nextFailure) {
    nextFailure = false;
    return new Response('', { status: 503 });
  }
  return Response.json({
    model: provider.model, provider: provider.checks.upstreamProvider,
    usage: { prompt_tokens: 170, completion_tokens: 8, ...(provider.costField === 'reported' ? { cost: 0.000015 } : {}) },
    choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: '{"focus":2}' } }],
  });
}

const server = await createAppServer({
  mode: 'online',
  tutorOptions: {
    onlineOptions: {
      maxRequests: 4, maxUsd: 0.008, providers: configuredProviders,
      ...(live ? {} : { fetchImpl: localTransport }),
    },
  },
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
let page;

function mark(name, evidence = {}) {
  checks.push({ name, evidence });
  process.stdout.write('PASS ' + name + '\n');
}

async function ask(text, readout) {
  await page.type('#question', text);
  await page.click('#send-question');
  if (readout) await page.waitFor((expected) =>
    document.querySelector('#scene .ed-scene__readout')?.textContent === expected, [readout]);
}

async function select(id, value) {
  await page.evaluate((id, value) => {
    const field = document.getElementById(id);
    field.value = value;
    if (field.value !== value) throw new Error('Missing option ' + value);
    field.dispatchEvent(new Event('change', { bubbles: true }));
  }, id, value);
}

async function openFocus(id) {
  await page.click('#online-focus');
  await page.waitFor(() => document.querySelector('#online-dialog').open && document.querySelector('#online-wire').textContent);
  await select('online-provider', id);
  await select('online-intent', 'result');
  const view = await page.evaluate(() => ({
    wire: document.querySelector('#online-wire').textContent,
    label: document.querySelector('#online-recipient').textContent,
    disabled: document.querySelector('#online-confirm').disabled,
  }));
  assert.ok(view.label.endsWith(descriptorFor(id).endpoint));
  assert.ok(view.disabled);
  const body = JSON.parse(view.wire);
  const packet = JSON.parse(body.messages[1].content);
  assert.deepEqual(Object.keys(packet), ['subject', 'topic', 'phase', 'intent', 'cards']);
  assert.equal(packet.subject, 'math');
  assert.equal(packet.topic, 'linear');
  assert.equal(packet.intent, 'result');
  assert.doesNotMatch(view.wire, /Learner fixture|y\s*=|Try once/iu);
  return view;
}

async function approve(id, expectedStatus, screenshot) {
  const { wire } = await openFocus(id);
  await select('online-consent', 'adult');
  assert.equal(await page.evaluate(() => document.querySelector('#online-confirm').disabled), false);
  if (screenshot) await page.screenshot(join(out, screenshot));
  await page.click('#online-confirm');
  const ordinal = rows.length + 1;
  const receipt = await page.waitFor((index) => globalThis.focusReceipts[index], [ordinal - 1], 22000);
  const status = await page.waitFor(() => {
    const feedback = document.querySelector('#online-feedback');
    return !feedback.hidden && feedback.dataset.status !== 'pending' && feedback.dataset.status;
  });
  assert.equal(status, receipt.body.status);
  rows.push({ provider: id, httpStatus: receipt.httpStatus, status, body: receipt.body });
  if (!live) assert.equal(transport.at(-1).body, wire);
  if (expectedStatus) assert.equal(status, expectedStatus);
  return receipt.body;
}

try {
  page = await openBrowser({ workspace, width: 390, height: 844, reducedMotion: true });
  await page.call('Page.addScriptToEvaluateOnNewDocument', { source: `
    globalThis.focusReceipts = [];
    const delegate = globalThis.fetch.bind(globalThis);
    globalThis.fetch = async (url, init) => {
      const response = await delegate(url, init);
      if (url === ${JSON.stringify(ONLINE_FOCUS_PATH)} && init?.method === 'POST') {
        globalThis.focusReceipts.push({ httpStatus: response.status, body: await response.clone().json() });
      }
      return response;
    };
  ` });
  await page.call('Page.navigate', { url: origin + '/' });
  await page.waitFor(() => document.querySelectorAll('#subjects [data-subject]').length === 6);
  await ask('Learner fixture: Find y at x = 4 if y = 2x + 3.');
  await page.waitFor(() => !document.querySelector('#explain').hidden);
  await page.click('#explain');
  await page.waitFor(() => !document.querySelector('#online-focus').hidden &&
    document.querySelector('#scene .ed-scene__readout')?.textContent === 'x = 4 · y = 11');
  await page.evaluate(() => { globalThis.studySvg = document.querySelector('#scene svg'); });
  await openFocus(firstId);
  await page.click('#online-dialog button[data-online-label="cancel"]');
  assert.equal(await page.evaluate(() => focusReceipts.length), 0);
  mark('Local explanation, graph and a review/cancel completed without a provider call');

  const first = await approve(firstId, live ? null : 'ok', '01-' + firstId + '-user-review.png');
  if (first?.status === 'ok') {
    const label = await page.evaluate(() => document.querySelector('#current-turn [data-role="assistant"] .entry-label').textContent);
    if (live) assert.ok(label.includes(descriptorFor(firstId).label));
    else assert.match(label, /Local test transport/u);
  }
  await ask('Keep the intercept. Set slope to -0.75, x = 4.', 'x = 4 · y = 0');
  await ask('Set slope to 1.5, x = 4. Keep the intercept.', 'x = 4 · y = 9');
  assert.equal(await page.evaluate(() => globalThis.studySvg === document.querySelector('#scene svg')), true);
  const second = await approve(secondId, live ? null : 'ok', '02-' + secondId + '-user-review.png');
  assert.equal(await page.evaluate(() => globalThis.studySvg === document.querySelector('#scene svg')), true);
  const selected = [first, second].filter(Boolean);
  if (selected.every((row) => row.status === 'ok' && row.mode === mode)) {
    mark('Configured providers selected checked lesson focus on the real study screen', { mode, providerCount: selected.length });
  }
  await page.evaluate(() => document.querySelector('#current-turn [data-role="assistant"]').scrollIntoView());
  await page.screenshot(join(out, '03-follow-up-with-provider-source.png'));
  if (!live) {
    await ask('Set slope to -1, x = 4. Keep the intercept.', 'x = 4 · y = −1');
    const verified = await page.evaluate(() => document.querySelector('#current-turn [data-role="assistant"] .entry-text').textContent);
    nextFailure = true;
    const error = await approve(firstId, 'unavailable');
    assert.equal(error.upstreamStatus, 503);
    assert.equal(await page.evaluate(() => document.querySelector('#current-turn [data-role="assistant"] .entry-text').textContent), verified);
    assert.deepEqual(transport.map(({ providerId }) => providerId), [firstId, secondId, firstId]);
    mark('Injected same-origin 503 leaves local text and transport route stable');
  }
  assert.ok(page.events.requests.every((request) => request.origin === origin &&
    (request.method === 'GET' || request.path === ONLINE_FOCUS_PATH)));
  assert.deepEqual(page.events.errors, []);
  await writeFile(join(out, 'results.json'), JSON.stringify({ mode, syntheticOnly: true, checks, rows }, null, 2) + '\n');
  assert.ok(selected.every(({ status }) => status === 'ok'), 'A provider turn did not select focus. Read the audited receipt.');
} finally {
  await page?.close();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
}
