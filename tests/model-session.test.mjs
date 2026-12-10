import assert from 'node:assert/strict';
import test from 'node:test';
import { createModelDirectoryAdapter } from '../server/model-directory.mjs';
import { createModelSession, fixtureModelFetch } from '../server/model-session.mjs';
import { createHarness } from '../web/core/harness.mjs';
import { combineModelProviders, createModelSessionClient } from '../web/engine/model-session-client.mjs';
import {
  demoKey, MODEL_SESSION_HEADER, MODEL_SESSION_PATH, MODEL_SESSION_VERSION,
} from '../web/engine/model-session-protocol.mjs';

const packet = { skillId: 'math', topicId: 'right-triangle', phase: 'explain', intent: 'result', options: ['method', 'result'] };
const json = (value, status = 200) => new Response(JSON.stringify(value), {
  status, headers: { 'Content-Type': 'application/json' },
});

test('each simulated service keeps its pinned model and routes only to its own reserved host', async () => {
  const calls = [];
  const adapter = createModelDirectoryAdapter({ fetchImpl: (url, init) => {
    calls.push({ url, method: init.method, body: init.body });
    assert.equal(init.redirect, 'error');
    assert.equal(init.cache, 'no-store');
    assert.equal(init.credentials, 'omit');
    const provider = new URL(url).hostname.startsWith('models-b.') ? 'example-b' : 'example-a';
    assert.match(new URL(url).hostname, /\.example\.invalid$/u);
    assert.equal(init.headers.Authorization, 'Bearer ' + demoKey(provider));
    return fixtureModelFetch(url, init);
  } });
  const first = await adapter.catalog('example-a', demoKey('example-a'));
  assert.deepEqual(first, { status: 'ok', recommended: 'example-text-a', models: ['example-text-a'] });
  assert.deepEqual(await adapter.focus('example-a', first.recommended, demoKey('example-a'), packet), { status: 'ok', focus: 2 });
  const second = await adapter.catalog('example-b', demoKey('example-b'));
  assert.deepEqual(second, { status: 'ok', recommended: 'example-text-b', models: ['example-text-b'] });
  assert.deepEqual(await adapter.focus('example-b', second.recommended, demoKey('example-b'), packet),
    { status: 'ok', focus: 2 });
  assert.deepEqual(calls.map(({ url, method }) => [method, url]), [
    ['GET', 'https://models-a.example.invalid/v1/models'], ['POST', 'https://models-a.example.invalid/v1/chat/completions'],
    ['GET', 'https://models-b.example.invalid/v1/models'], ['POST', 'https://models-b.example.invalid/v1/chat/completions'],
  ]);
  const a = JSON.parse(calls[1].body);
  assert.deepEqual(Object.keys(a).sort(), ['max_tokens', 'messages', 'model', 'response_format', 'stream']);
  assert.deepEqual(a.response_format, { type: 'json_object' });
  assert.equal(a.max_tokens, 128);
  const b = JSON.parse(calls[3].body);
  assert.equal(b.response_format.type, 'json_schema');
  assert.equal(b.response_format.json_schema.strict, true);
  assert.doesNotMatch(calls[1].body, /cfnext-example|data:image|https:/u);
});

test('ineligible models, malformed responses, redirects and time limits remain closed', async () => {
  const rejected = (fetchImpl, timeoutMs) => createModelDirectoryAdapter({ fetchImpl, timeoutMs });
  for (const [directory, expected] of [
    [{ data: [{ id: 'example-router', supported_endpoint_types: ['openai'] }] }, { status: 'empty' }],
    [{ data: [{ id: 'other-text-model', supported_endpoint_types: ['openai'] }] }, { status: 'empty' }],
    [{ object: 'list', data: [{ id: 'example-text-a', object: 'model' }] },
      { status: 'ok', recommended: 'example-text-a', models: ['example-text-a'] }],
    [{ data: [] }, { status: 'empty' }], [{ data: null }, { status: 'invalid' }], [{}, { status: 'invalid' }],
  ]) {
    assert.deepEqual(await rejected(() => json(directory)).catalog('example-a', demoKey('example-a')), expected);
  }
  assert.deepEqual(await rejected(() => json({})).catalog('example-b', demoKey('example-b')), { status: 'invalid' });
  assert.deepEqual(await rejected(() => json({ data: [{ id: 'other' }] })).catalog('example-b', demoKey('example-b')),
    { status: 'empty' });
  assert.deepEqual(await rejected(() => json({}, 401)).catalog('example-a', demoKey('example-a')), { status: 'rejected' });
  assert.deepEqual(await rejected(() => json({}, 402)).catalog('example-a', demoKey('example-a')), { status: 'unavailable' });
  assert.deepEqual(await rejected(() => json({}, 302)).catalog('example-a', demoKey('example-a')), { status: 'unavailable' });
  assert.deepEqual(await rejected(() => new Promise(() => {}), 20).catalog('example-a', demoKey('example-a')), { status: 'timeout' });
  const base = await (await fixtureModelFetch('https://models-a.example.invalid/v1/chat/completions', {
    method: 'POST', headers: { Authorization: 'Bearer ' + demoKey('example-a') },
    body: JSON.stringify({ model: 'example-text-a', messages: [{}, { content: '{"intent":"result","cards":[]}' }] }),
  })).json();
  for (const result of [
    { ...base, model: 'different' }, { ...base, usage: {} }, { ...base, choices: [{ ...base.choices[0], finish_reason: 'length' }] },
    { ...base, choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: '{"focus":1,"answer":"wrong"}' } }] },
  ]) {
    assert.deepEqual(await rejected(() => json(result)).focus('example-a', 'example-text-a', demoKey('example-a'), packet),
      { status: 'invalid' });
  }
  const routed = await (await fixtureModelFetch('https://models-b.example.invalid/v1/chat/completions', {
    method: 'POST', headers: { Authorization: 'Bearer ' + demoKey('example-b') },
    body: JSON.stringify({ model: 'example-text-b', messages: [{}, { content: '{"intent":"result","cards":[]}' }] }),
  })).json();
  for (const result of [
    { ...routed, provider: 'elsewhere' }, { ...routed, provider: undefined },
    { ...routed, usage: { ...routed.usage, cost: 1 } }, { ...routed, usage: { ...routed.usage, is_byok: true } },
  ]) {
    assert.deepEqual(await rejected(() => json(result)).focus('example-b', 'example-text-b', demoKey('example-b'), packet),
      { status: 'invalid' });
  }
});

test('simulation rejects unrecognized keys and stays bound to a provider, catalog and lease', async () => {
  let requestCount = 0;
  let time = 0;
  const service = createModelSession({ now: () => time, transport: async (...args) => {
    requestCount += 1;
    return fixtureModelFetch(...args);
  } });
  assert.equal((await service({ op: 'connect', providerId: 'example-a', key: 'invalid-test-value' })).status, 'invalid');
  assert.equal((await service({ op: 'connect', providerId: 'example-a', key: demoKey('example-b') })).status, 'invalid');
  assert.equal(requestCount, 0);
  for (const [variant, status] of [['rejected', 'rejected'], ['empty', 'empty'], ['busy', 'busy']]) {
    assert.equal((await service({ op: 'connect', providerId: 'example-a', key: demoKey('example-a', variant) })).status, status);
  }
  const { session } = await service({ op: 'connect', providerId: 'example-a', key: demoKey('example-a') });
  const action = { op: 'focus', providerId: 'example-a', model: 'example-text-a', packet, session };
  assert.equal((await service({ ...action, providerId: 'example-b' })).status, 'invalid');
  assert.equal((await service({ ...action, model: 'unknown' })).status, 'invalid');
  assert.equal((await service({ ...action, packet: { ...packet, text: 'student source' } })).status, 'invalid');
  assert.equal(requestCount, 4);
  for (let i = 0; i < 12; i += 1) assert.equal((await service(action)).focus, 2);
  assert.equal((await service(action)).status, 'limit');
  time += 20 * 60 * 1000;
  assert.equal((await service(action)).status, 'expired');
  assert.equal(requestCount, 16);
});

test('local verified geometry, chosen focus and restored recommendation share a lesson with no hidden fallback', async () => {
  const service = createModelSession();
  const client = createModelSessionClient({ fetchImpl: async (path, req) => {
    assert.equal(path, MODEL_SESSION_PATH);
    assert.equal(req.headers[MODEL_SESSION_HEADER], MODEL_SESSION_VERSION);
    assert.equal(req.cache, 'no-store');
    const value = await service(JSON.parse(req.body));
    return json(value, ['ok', 'no_match'].includes(value.status) ? 200 : 400);
  } });
  let fallbackCalls = 0;
  const legacy = { availability: () => ({ providers: [] }), select() { fallbackCalls += 1; } };
  const onlineProvider = combineModelProviders(client, legacy);
  const records = new Map();
  const storage = { getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) };
  const tutor = createHarness({ onlineProvider, storage });
  const active = () => {
    const state = tutor.getState();
    return state.sessions.find(({ id }) => id === state.activeId);
  };
  tutor.setProfile('math', { ageBand: 'teen' });
  assert.equal((await client.connect('example-a', demoKey('example-a'))).status, 'ok');
  assert.equal(client.getState().model, 'example-text-a');
  const source = 'Triangle DFG is shown. The right angle is at F. DF = 7 cm. FG = 24 cm. Find DG.';
  tutor.setDraft({ text: source });
  assert.equal(await tutor.confirmDraft(source, {
    triangle: { kind: 'triangle', points: ['D', 'F', 'G'], legs: [7, 24], unit: 'cm' },
    diagramFacts: { rightAngle: '∠DFG = 90°' }, diagramSource: 'student-checked',
  }), true);
  assert.equal(tutor.prepareOnlineFocus('example-a'), null);
  assert.equal(await tutor.explain(), true);
  const original = active();
  const plan = tutor.prepareOnlineFocus('example-a', 'result');
  assert.deepEqual(plan.consents, ['demo']);
  assert.deepEqual((await tutor.confirmOnlineFocus(plan, { consent: 'demo' })).status, 'ok');
  assert.deepEqual(active().messages.at(-1).onlineFocus, {
    providerId: 'example-a', label: 'Example A', model: 'example-text-a', mode: 'contract', focus: 2,
  });
  assert.equal(await tutor.ask('Set DF to 18 cm. What is the new hypotenuse?'), true);
  const second = active();
  assert.equal(second.id, original.id);
  assert.deepEqual(second.problem, original.problem);
  assert.deepEqual(second.scene.legs, [18, 24]);
  assert.equal(client.setModel('example-router'), false);
  assert.equal(client.setModel('other-text-model'), false);
  const override = tutor.prepareOnlineFocus('example-a', 'result');
  assert.equal(override.model, 'example-text-a');
  client.forget();
  assert.equal((await tutor.confirmOnlineFocus(override, { consent: 'demo' })).status, 'stale');
  assert.equal(fallbackCalls, 0);
  assert.equal((await client.connect('example-a', demoKey('example-a'))).status, 'ok');
  assert.equal(client.getState().model, 'example-text-a');
  assert.equal(tutor.startPractice(), true);
  assert.doesNotMatch(JSON.stringify([...records]), /cfnext-example-|model-session-spoof/u);
});
