import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';
import { createAppServer } from '../tools/serve.mjs';
import { createHarness } from '../web/core/harness.mjs';
import { STORAGE_KEY } from '../web/core/state.mjs';
import { createOnlineFocusClient } from '../web/engine/online-provider.mjs';
import {
  ONLINE_CONSENT_HEADER, ONLINE_FOCUS_PATH, ONLINE_FOCUS_VERSION, onlineFocusPreview,
} from '../web/engine/online-protocol.mjs';
import { credentialedProviders } from '../server/provider-config.mjs';
import { ALPHA, alphaKey, BETA, betaKey, configured, providerEntries } from './fixtures/providers.mjs';

const descriptors = { alpha: ALPHA, beta: BETA };
const keyFor = { alpha: alphaKey, beta: betaKey };
const both = () => ({ providers: configured() });
const localPacket = {
  skillId: 'math', topicId: 'linear', phase: 'followup', intent: 'result', options: ['method', 'result'],
};
const responseFor = (providerId, { output = '{"focus":2}', finish = 'stop', ...extra } = {}) => Response.json({
  model: descriptors[providerId].model,
  choices: [{ finish_reason: finish, message: { role: 'assistant', content: output } }],
  usage: { prompt_tokens: 180, completion_tokens: 20,
    ...(providerId === 'beta' ? { is_byok: false, cost: 0.0000184 } : {}) },
  ...(providerId === 'beta' ? { provider: 'Sample-Service' } : {}),
  ...extra,
});

function memory() {
  const entries = new Map();
  return {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: (key) => entries.delete(key),
  };
}

function session(harness) {
  const state = harness.getState();
  return state.sessions.find(({ id }) => id === state.activeId);
}

async function loopback(t, options = {}) {
  const server = await createAppServer(options);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => {
    server.close(resolve);
    server.closeAllConnections();
  }));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = [];
  const client = createOnlineFocusClient({
    fetchImpl(path, init) {
      assert.equal(path, ONLINE_FOCUS_PATH);
      assert.equal(init.credentials, 'omit');
      assert.equal(init.redirect, 'error');
      browser.push({ method: init.method, body: init.body });
      return fetch(origin + path, { ...init, headers: {
        ...init.headers, ...(init.method === 'POST' ? { Origin: origin } : {}),
      } });
    },
  });
  return { origin, client, browser };
}

function rawFocus(providerId = 'alpha', packet = localPacket) {
  const { body } = onlineFocusPreview(descriptors[providerId], packet);
  return {
    version: ONLINE_FOCUS_VERSION, providerId, consent: 'adult', packet,
    previewSha256: createHash('sha256').update(body).digest('hex'),
  };
}

function post(origin, value, headers = {}) {
  return fetch(origin + ONLINE_FOCUS_PATH, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json', Origin: origin,
      [ONLINE_CONSENT_HEADER]: ONLINE_FOCUS_VERSION,
      ...headers,
    },
    body: JSON.stringify(value),
  });
}

test('default local app and online mode without usable keys cannot generate', async (t) => {
  const never = () => assert.fail('disabled transport attempted an external call');
  for (const config of [
    { tutorOptions: { onlineOptions: { ...both(), fetchImpl: never } } },
    { mode: 'online', tutorOptions: { onlineOptions: { fetchImpl: never } } },
    // Credentials swapped between providers fail each entry's key pattern and are left out.
    { mode: 'online', tutorOptions: { onlineOptions: {
      providers: credentialedProviders(providerEntries, { ALPHA_API_KEY: betaKey, BETA_API_KEY: 'not ' + alphaKey }),
      fetchImpl: never,
    } } },
    { mode: 'online', tutorOptions: { onlineOptions: {
      providers: configured([[ALPHA, 'has spaces'], [BETA, '']]), fetchImpl: never,
    } } },
  ]) {
    const { origin, client } = await loopback(t, config);
    const availability = await client.availability();
    assert.equal(availability.status, 'unavailable');
    assert.deepEqual(availability.providers, []);
    assert.equal((await post(origin, rawFocus())).status, 503);
  }
});

test('each selection sends the exact consented body to one configured pinned host and only reorders the current stored reply', async (t) => {
  const calls = [];
  const { client, browser } = await loopback(t, {
    mode: 'online',
    tutorOptions: { onlineOptions: {
      ...both(), maxRequests: 2,
      fetchImpl(destination, init) {
        const providerId = destination === ALPHA.endpoint ? 'alpha' : 'beta';
        assert.equal(destination, descriptors[providerId].endpoint);
        assert.equal(init.headers.Authorization, 'Bearer ' + keyFor[providerId]);
        for (const [name, value] of Object.entries(descriptors[providerId].headers)) assert.equal(init.headers[name], value);
        assert.equal(init.redirect, 'error');
        assert.equal(init.credentials, 'omit');
        calls.push({ providerId, body: init.body });
        return responseFor(providerId);
      },
    } },
  });
  const discovery = await client.availability();
  assert.equal(discovery.mode, 'contract');
  assert.deepEqual(discovery.providers.map(({ id }) => id), ['alpha', 'beta']);
  assert.equal(discovery.providers[0].endpoint, ALPHA.endpoint);
  assert.deepEqual(discovery.providers[0].disclosure, ALPHA.disclosure);
  assert.equal(discovery.providers[1].retention, 'may-retain-and-train');
  const storage = memory();
  const app = createHarness({ storage, onlineProvider: client });
  app.setProfile('math', { ageBand: 'adult', grade: 8 });
  assert.equal(await app.ask('Synthetic learner text. For y=2x+1, find y at x=4.'), true);
  assert.equal(await app.explain(), true);
  for (const [index, providerId] of ['alpha', 'beta'].entries()) {
    assert.equal(await app.ask('截距保持不变，把斜率改为 ' + (index ? '-0.5' : '1.5') + '，查看 x=4。'), true);
    const before = session(app);
    const reply = before.messages.at(-1);
    const plan = app.prepareOnlineFocus(providerId, 'result');
    assert.equal(plan.messageId, reply.id);
    assert.deepEqual(plan.consents, ['adult']);
    assert.equal(calls.length, index);
    assert.equal((await app.confirmOnlineFocus(plan)).status, 'consent_required');
    assert.equal(calls.length, index);
    const result = await app.confirmOnlineFocus(plan, { consent: 'adult' });
    assert.equal(result.status, 'ok');
    assert.equal(result.mode, 'contract');
    assert.equal(result.usage.promptTokens, 180);
    assert.equal(result.budget.remainingRequests, 1 - index);
    assert.deepEqual(calls.at(-1), { providerId, body: plan.preview.body });
    const wire = JSON.parse(calls.at(-1).body);
    const remoteInput = JSON.parse(wire.messages[1].content);
    assert.deepEqual(Object.keys(remoteInput), ['subject', 'topic', 'phase', 'intent', 'cards']);
    assert.doesNotMatch(plan.preview.body, /Synthetic learner|student|identity|profile|attachment|adult|1\.5|-0\.5/u);
    assert.ok(!plan.preview.body.includes(before.id) && !plan.preview.body.includes(reply.id));
    assert.equal(browser.filter(({ method }) => method === 'POST').length, 1 + index);
    const sameOriginBody = JSON.parse(browser.at(-1).body);
    assert.deepEqual(Object.keys(sameOriginBody), ['version', 'providerId', 'consent', 'packet', 'previewSha256']);
    assert.equal(sameOriginBody.previewSha256, createHash('sha256').update(plan.preview.body).digest('hex'));
    assert.doesNotMatch(browser.at(-1).body, /Synthetic learner|profile|attachment/u);
    const after = session(app);
    assert.equal(after.messages.at(-1).text.split('\n\n')[0], reply.text.split('\n\n')[1]);
    assert.equal(after.messages.at(-1).source, 'verified');
    assert.deepEqual(after.messages.at(-1).onlineFocus, {
      providerId, label: descriptors[providerId].label, model: result.model, focus: 2, mode: 'contract',
    });
    assert.deepEqual(after.scene, before.scene);
    assert.equal(after.sceneMessageId, before.sceneMessageId);
    assert.equal(after.sceneVersion, before.sceneVersion);
    assert.equal(after.scene.m * after.scene.focusX + after.scene.b, index ? -1 : 7);
    assert.equal(app.prepareOnlineFocus(providerId), null);
    assert.equal((await app.confirmOnlineFocus(plan, { consent: 'adult' })).status, 'stale');
  }
  const restored = createHarness({ storage });
  assert.deepEqual(session(restored), session(app));
  const stored = storage.getItem(STORAGE_KEY);
  assert.doesNotMatch(stored, /previewSha256|public teaching card|synthetic-test-secret|estimatedUsd|serviceUsd|example\.invalid/u);
  assert.equal(calls.length, 2);
});

test('invalid shape, preview, consent, origin and proxy headers fail before budget is spent', async (t) => {
  let calls = 0;
  const privateHttps = 'https://localhost.education.test';
  const { origin, client } = await loopback(t, {
    mode: 'online',
    tutorOptions: { onlineOptions: {
      ...both(), trustedOrigin: privateHttps,
      fetchImpl() { calls += 1; return responseFor('alpha'); },
    } },
  });
  const valid = rawFocus();
  for (const [body, headers, status] of [
    [{ ...valid, packet: { ...valid.packet, image: 'synthetic image' } }, {}, 400],
    [{ ...valid, packet: { ...valid.packet, options: ['method', 'raw private content'] } }, {}, 400],
    [{ ...valid, packet: { ...valid.packet, topicId: 'variables' } }, {}, 400],
    [{ ...valid, consent: 'unknown' }, {}, 403],
    [{ ...valid, providerId: 'Unknown Provider' }, {}, 400],
    [{ ...valid, providerId: 'gamma' }, {}, 503],
    [{ ...valid, previewSha256: 'f'.repeat(64) }, {}, 409],
    [valid, { Origin: 'https://foreign.example' }, 403],
    [valid, { Origin: '' }, 403],
    [valid, { [ONLINE_CONSENT_HEADER]: '' }, 403],
    [valid, { Cookie: 'id=synthetic' }, 403],
    [valid, { 'X-Forwarded-Host': 'foreign.example' }, 403],
    [valid, { 'Sec-Fetch-Site': 'same-site' }, 403],
    [valid, { Origin: privateHttps + '/' }, 403],
  ]) {
    assert.equal((await post(origin, body, headers)).status, status);
  }
  assert.equal((await client.availability()).budget.reservedUsd, 0);
  assert.equal(calls, 0);
  assert.equal((await post(origin, valid, { Origin: privateHttps, 'Sec-Fetch-Site': 'same-origin' })).status, 200);
  assert.equal(calls, 1);
});

test('known minors can only preview authored demonstration, and consent is specific to the unchanged reply and scene', async () => {
  const storage = memory();
  let submitted = 0;
  const onlineProvider = {
    describe: (id) => descriptors[id] ?? null,
    select() { submitted += 1; assert.fail('unconfirmed plan must not call transport'); },
  };
  const app = createHarness({ storage, onlineProvider });
  app.setProfile('math', { ageBand: 'teen' });
  await app.openTopic('linear');
  const demonstration = app.prepareOnlineFocus('alpha');
  assert.deepEqual(demonstration.consents, ['demo']);
  assert.equal((await app.confirmOnlineFocus(demonstration, { consent: 'adult' })).status, 'consent_required');
  await app.ask('保持截距，把斜率改成 -1。');
  assert.equal(app.prepareOnlineFocus('alpha'), null);
  assert.equal((await app.confirmOnlineFocus(demonstration, { consent: 'demo' })).status, 'stale');
  app.setProfile('math', { ageBand: 'adult' });
  const current = app.prepareOnlineFocus('alpha');
  assert.ok(current && current.consents.includes('adult'));
  app.setSceneControl('focusX', 3, session(app).sceneVersion);
  assert.equal((await app.confirmOnlineFocus(current, { consent: 'adult' })).status, 'stale');
  assert.equal(submitted, 0);
});

test('503, extra model fields and spend violations never replace a checked lesson or switch route', async (t) => {
  let calls = 0;
  const { client } = await loopback(t, {
    mode: 'online',
    tutorOptions: { onlineOptions: {
      ...both(), maxRequests: 4,
      fetchImpl(destination) {
        calls += 1;
        assert.equal(destination, BETA.endpoint);
        if (calls === 1) return Response.json({ diagnostic: 'upstream raw error' }, { status: 503 });
        if (calls === 2) return responseFor('beta', { output: '{"focus":2,"m":5}' });
        return responseFor('beta', { usage: { prompt_tokens: 180, completion_tokens: 20, cost: 0.6, is_byok: true } });
      },
    } },
  });
  await client.availability();
  const storage = memory();
  const app = createHarness({ storage, onlineProvider: client });
  await app.openTopic('linear');
  const expected = [
    ['unavailable', 'upstream_route_unavailable', false], ['invalid', 'invalid_response', true],
    ['invalid', 'upstream_billing_mismatch', true], ['budget', 'budget_exhausted', false],
  ];
  for (const [status, reason, unconfirmed] of expected) {
    if (session(app).messages.at(-1).onlineReceipt) await app.openTopic('linear');
    const local = session(app);
    const plan = app.prepareOnlineFocus('beta', 'result');
    const result = await app.confirmOnlineFocus(plan, { consent: 'demo' });
    assert.equal(result.status, status);
    assert.equal(result.reason, reason);
    if (unconfirmed) local.messages.at(-1).onlineReceipt = 'unconfirmed';
    assert.deepEqual(session(app), local);
    assert.deepEqual(session(createHarness({ storage })), local);
    if (unconfirmed) assert.equal(app.prepareOnlineFocus('beta', 'result'), null);
  }
  assert.equal(calls, 3);
  assert.equal((await client.availability()).budget.remainingRequests, 0);
});

test('one pending online selection, abort, and a deadline leave practice and graph state intact', async (t) => {
  const entered = Promise.withResolvers();
  let calls = 0;
  const { client } = await loopback(t, {
    mode: 'online',
    tutorOptions: { onlineOptions: {
      ...both(), timeoutMs: 50,
      fetchImpl() {
        calls += 1;
        entered.resolve();
        return new Promise(() => {});
      },
    } },
  });
  await client.availability();
  const storage = memory();
  const app = createHarness({ storage, onlineProvider: client });
  await app.openTopic('linear');
  const local = session(app);
  const first = app.prepareOnlineFocus('alpha');
  const inProgress = app.confirmOnlineFocus(first, { consent: 'demo' });
  await entered.promise;
  assert.equal(app.getState().pending.type, 'online-focus');
  assert.equal((await app.confirmOnlineFocus(first, { consent: 'demo' })).status, 'busy');
  assert.equal(app.cancelPending(), true);
  assert.equal((await inProgress).status, 'aborted');
  local.messages.at(-1).onlineReceipt = 'unconfirmed';
  assert.deepEqual(session(app), local);
  assert.equal(createHarness({ storage, onlineProvider: client }).prepareOnlineFocus('alpha'), null);
  assert.equal(calls, 1);
  await app.openTopic('linear');
  const later = session(app);
  const second = app.prepareOnlineFocus('alpha');
  const result = await app.confirmOnlineFocus(second, { consent: 'demo' });
  assert.equal(result.status, 'timeout');
  assert.equal(result.reason, 'timeout');
  assert.equal(calls, 2);
  later.messages.at(-1).onlineReceipt = 'unconfirmed';
  const reopened = createHarness({ storage, onlineProvider: client });
  assert.deepEqual(session(reopened), later);
  assert.equal(reopened.prepareOnlineFocus('alpha'), null);
  assert.equal(calls, 2);
});

test('a reply that disagrees with the advertised descriptor is rejected in the browser', async (t) => {
  const { client } = await loopback(t, {
    mode: 'online',
    tutorOptions: { onlineOptions: {
      ...both(),
      fetchImpl: () => responseFor('alpha', { model: 'alpha-other' }),
    } },
  });
  await client.availability();
  const plan = { providerId: 'alpha', packet: localPacket, preview: onlineFocusPreview(ALPHA, localPacket) };
  assert.equal((await client.select(plan, { consent: 'adult' })).reason, 'invalid_response');
  const unknown = { ...plan, providerId: 'gamma' };
  assert.equal((await client.select(unknown, { consent: 'adult' })).status, 'stale');
  const edited = { ...plan, preview: { ...plan.preview, endpoint: BETA.endpoint } };
  assert.equal((await client.select(edited, { consent: 'adult' })).status, 'stale');
});
