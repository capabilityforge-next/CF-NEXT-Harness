import assert from 'node:assert/strict';
import { once } from 'node:events';
import { request } from 'node:http';
import test from 'node:test';
import { createSyntheticLineAdapter, SYNTHETIC_LIMITS } from '../server/synthetic-line.mjs';
import { ALPHA, ALPHA_URL, BETA, alphaKey, betaKey } from './fixtures/providers.mjs';
import { createAppServer } from '../tools/serve.mjs';
import { PROVIDER_VERSION, SYNTHETIC_PATH, TUTOR_PATH } from '../web/engine/protocol.mjs';

const key = alphaKey;
const original = { scene: { kind: 'line', m: 2, b: 1, focusX: 4 }, valueY: 9 };
const changed = { scene: { kind: 'line', m: -0.5, b: 1, focusX: 4 }, valueY: -1 };
const counts = { prompt_tokens: 101, completion_tokens: 43, prompt_cache_hit_tokens: 8, prompt_cache_miss_tokens: 93 };

function reply(facts, choice = {}, overrides = {}) {
  return Response.json({
    model: ALPHA.model,
    choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: JSON.stringify(facts) }, ...choice }],
    usage: counts,
    ...overrides,
  });
}

function post(origin, path, payload, options = {}) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload);
    const req = request(origin + path, { method: 'POST', headers: {
      'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body), ...options,
    } }, res => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('error', reject);
      res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(Buffer.concat(chunks)) }));
    });
    req.on('error', reject);
    req.end(body);
  });
}

async function withApp(tutorOptions, run) {
  const server = await createAppServer({ mode: 'synthetic', tutorOptions });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    return await run('http://127.0.0.1:' + server.address().port);
  } finally {
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
  }
}

const envelope = fixtureId => ({ version: PROVIDER_VERSION, fixtureId });

const alphaRun = (apiKey = key) => ({ allowSyntheticLive: true, syntheticProvider: { descriptor: ALPHA, apiKey } });

test('a json_object provider has a fixed text-only wire contract and patches the same verified scene', async () => {
  const outgoing = [];
  await withApp({ ...alphaRun(), fetchImpl(url, options) {
      outgoing.push({ url, options, body: JSON.parse(options.body) });
      return reply(outgoing.length === 1 ? original : changed, {}, {
        model: outgoing.length === 1 ? ALPHA.model : 'Alpha-Flash-2026',
      });
    },
  }, async origin => {
    const learner = await fetch(origin + TUTOR_PATH).then(res => res.json());
    assert.equal(learner.status, 'unavailable');
    assert.equal(learner.syntheticBackend, 'alpha');
    assert.equal((await post(origin, TUTOR_PATH, { question: 'no lesson transport' })).status, 503);
    assert.equal((await post(origin, SYNTHETIC_PATH, envelope('line-start'), { Origin: origin })).status, 403);
    assert.equal((await post(origin, SYNTHETIC_PATH, { ...envelope('line-start'), image: 'synthetic' })).status, 400);
    assert.equal((await post(origin, SYNTHETIC_PATH, envelope('line-follow-up'))).status, 409);
    const first = await post(origin, SYNTHETIC_PATH, envelope('line-start'));
    const second = await post(origin, SYNTHETIC_PATH, envelope('line-follow-up'));
    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    assert.equal(first.body.backend, 'alpha');
    assert.equal(first.body.route, 'official');
    assert.deepEqual(first.body.scene, original.scene);
    assert.equal(first.body.valueY, 9);
    assert.equal(first.body.metrics.promptCacheMissTokens, 93);
    assert.deepEqual(second.body.scene, changed.scene);
    assert.deepEqual(second.body.patch, { m: -0.5, focusX: 4 });
    assert.equal(second.body.valueY, -1);
    assert.equal((await post(origin, SYNTHETIC_PATH, envelope('line-start'))).status, 409);
  });
  assert.equal(outgoing.length, 2);
  for (const request of outgoing) {
    assert.equal(request.url, ALPHA_URL);
    assert.equal(request.options.redirect, 'error');
    assert.equal(request.options.credentials, 'omit');
    assert.deepEqual(request.options.headers, {
      Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', Accept: 'application/json',
    });
    const { messages, ...rest } = request.body;
    assert.deepEqual(rest, {
      model: 'alpha-flash', thinking: { type: 'disabled' }, response_format: { type: 'json_object' },
      stream: false, max_tokens: SYNTHETIC_LIMITS.completionTokens,
    });
    assert.match(messages[0].content, /JSON/);
    assert.ok(messages.every(message => typeof message.content === 'string'));
    assert.ok(Buffer.byteLength(request.options.body) <= SYNTHETIC_LIMITS.requestBytes);
  }
  assert.deepEqual(outgoing[1].body.messages.slice(0, 2), outgoing[0].body.messages);
  assert.deepEqual(JSON.parse(outgoing[1].body.messages[2].content), original);
  assert.match(outgoing[1].body.messages[3].content, /keep the previous y-intercept/i);
});

test('the synthetic run needs its own armed provider and never follows an upstream redirect', async () => {
  let hits = 0;
  const fetchImpl = () => {
    hits += 1;
    return Response.redirect('https://outside.invalid/', 307);
  };
  for (const options of [
    { allowSyntheticLive: true },
    { ...alphaRun(), allowSyntheticLive: false },
    alphaRun('not printable ' + key),
    { allowSyntheticLive: true, syntheticProvider: { descriptor: { ...ALPHA, endpoint: 'http://alpha.example.invalid/' }, apiKey: key } },
  ]) {
    await withApp({ ...options, fetchImpl }, async origin => {
      assert.equal((await post(origin, SYNTHETIC_PATH, envelope('line-start'))).status, 503);
    });
  }
  assert.equal(hits, 0);
  const adapter = createSyntheticLineAdapter({ provider: ALPHA, apiKey: key, fetchImpl });
  assert.equal((await adapter.run('line-start')).reason, 'upstream_redirect_blocked');
  assert.equal(hits, 1);
});

test('a json_object provider rejects all invalid completions before emitting a scene', async () => {
  for (const [upstream, expected] of [
    [() => reply(original, { message: { role: 'assistant', content: '    ' } }), 'upstream_empty_completion'],
    [() => reply(original, { finish_reason: 'length' }), 'upstream_truncated_completion'],
    [() => reply(original, { message: { role: 'assistant', content: '{bad' } }), 'invalid_scene_json'],
    [() => new Response('{}', { headers: { 'Content-Type': 'text/html' } }), 'invalid_upstream_json'],
    [() => reply({ ...original, valueY: 8 }), 'unverified_scene'],
    [() => reply({ ...original, scene: { ...original.scene, script: key } }), 'unverified_scene'],
    [() => reply(original, {}, { model: 'alpha-pro' }), 'invalid_upstream_completion'],
    [() => reply(original, {}, { usage: { ...counts, prompt_tokens: 4001 } }), 'upstream_token_budget_exceeded'],
    [() => reply(original, {}, { usage: {} }), 'unverified_upstream_usage'],
    [() => reply(original, { message: { role: 'assistant', reasoning_content: key, content: JSON.stringify(original) } }), 'unexpected_upstream_thinking'],
    [() => Response.json({ error: { message: key } }, { status: 402 }), 'upstream_billing_or_credit'],
  ]) {
    const adapter = createSyntheticLineAdapter({ provider: ALPHA, apiKey: key, fetchImpl: upstream });
    const result = await adapter.run('line-start');
    assert.equal(result.reason, expected);
    assert.equal(result.scene, undefined);
    assert.ok(!JSON.stringify(result).includes(key));
  }
});

test('a failed start closes the two-call sequence', async () => {
  let calls = 0;
  await withApp({ ...alphaRun(),
    fetchImpl: () => { calls += 1; return reply(original, { finish_reason: 'length' }); },
  }, async origin => {
    assert.equal((await post(origin, SYNTHETIC_PATH, envelope('line-start'))).status, 502);
    assert.equal((await post(origin, SYNTHETIC_PATH, envelope('line-start'))).status, 409);
    assert.equal((await post(origin, SYNTHETIC_PATH, envelope('line-follow-up'))).status, 409);
  });
  assert.equal(calls, 1);
});
