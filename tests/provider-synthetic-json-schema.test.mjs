import assert from 'node:assert/strict';
import { createServer, request as httpRequest } from 'node:http';
import { once } from 'node:events';
import test from 'node:test';
import { createSyntheticLineAdapter } from '../server/synthetic-line.mjs';
import { BETA, BETA_URL, betaKey } from './fixtures/providers.mjs';
import { createTutorHandler } from '../server/tutor-handler.mjs';
import { createBrowserProvider } from '../web/engine/provider.mjs';
import { PROVIDER_VERSION as version, SYNTHETIC_PATH, TUTOR_PATH } from '../web/engine/protocol.mjs';

const model = BETA.model;
const key = betaKey;
const start = { scene: { kind: 'line', m: 2, b: 1, focusX: 4 }, valueY: 9 };
const followUp = { scene: { kind: 'line', m: -0.5, b: 1, focusX: 4 }, valueY: -1 };
const studentText = 'Synthetic sentinel that must never leave the workbench';
const localRequest = { version, maxTokens: 80, messages: [{ role: 'user', content: studentText }] };

function upstream(facts, extra = {}) {
  return Response.json({
    model,
    choices: [{ message: { role: 'assistant', content: JSON.stringify(facts) }, finish_reason: 'stop' }],
    provider: 'sample-service',
    usage: { prompt_tokens: 63, completion_tokens: 28, cost: 0 },
    ...extra,
  });
}

async function withServer(handler, callback) {
  const server = createServer(async (req, res) => {
    if (!await handler(req, res)) res.writeHead(404).end();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    return await callback('http://127.0.0.1:' + server.address().port);
  } finally {
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
  }
}

function localCall(origin, path, options = {}) {
  const { body, headers = {}, method = 'POST' } = options;
  const raw = body === undefined ? undefined : JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const req = httpRequest(new URL(path, origin), {
      method,
      headers: raw === undefined ? headers : {
        'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(raw), ...headers,
      },
    }, res => {
      const chunks = [];
      res.on('data', value => chunks.push(value));
      res.on('end', () => {
        const bodyText = Buffer.concat(chunks).toString('utf8');
        resolve({ status: res.statusCode, body: bodyText ? JSON.parse(bodyText) : null, headers: res.headers });
      });
      res.on('error', reject);
    });
    req.on('error', reject);
    req.end(raw);
  });
}

function syntheticOptions(fetchImpl, extra = {}) {
  return {
    mode: 'synthetic', allowSyntheticLive: true, syntheticProvider: { descriptor: BETA, apiKey: key },
    fetchImpl, ...extra,
  };
}

function step(origin, fixtureId, options = {}) {
  return localCall(origin, SYNTHETIC_PATH, { body: { version, fixtureId }, ...options });
}

test('default and unarmed configuration never call the upstream', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls += 1; throw new Error('stub should be unreachable'); };
  for (const options of [
    { fetchImpl, syntheticProvider: { descriptor: BETA, apiKey: key } },
    syntheticOptions(fetchImpl, { allowSyntheticLive: false }),
    syntheticOptions(fetchImpl, { syntheticProvider: { descriptor: { ...BETA, maxTokens: 0 }, apiKey: key } }),
    syntheticOptions(fetchImpl, { syntheticProvider: { descriptor: BETA } }),
  ]) {
    await withServer(createTutorHandler(options), async origin => {
      const info = await localCall(origin, TUTOR_PATH, { method: 'GET' });
      assert.equal(info.status, 200);
      assert.equal(info.body.status, 'unavailable');
      assert.equal(info.body.prepared, false);
      assert.equal(info.headers['cache-control'], 'no-store, private');
      assert.equal((await localCall(origin, TUTOR_PATH, { body: localRequest })).status, 503);
      assert.equal((await step(origin, 'line-start')).body.reason, 'synthetic_validation_disabled');
    });
  }
  assert.equal(calls, 0);
});

test('browser diagnostics and mock use only the local endpoint and never send lesson text', async () => {
  for (const mode of ['disabled', 'mock', 'synthetic']) {
    await withServer(createTutorHandler({ mode }), async origin => {
      const seen = [];
      const provider = createBrowserProvider({
        fetchImpl(path, options) {
          seen.push({ path, options });
          return fetch(new URL(path, origin), options);
        },
      });
      const availability = await provider.availability();
      const answer = await provider.generate(localRequest);
      assert.equal(provider.scope, 'local');
      assert.equal(availability.mode, mode);
      assert.equal(answer.status, mode === 'mock' ? 'ok' : 'unavailable');
      assert.equal(seen.filter(item => item.options.method === 'POST').length, mode === 'mock' ? 1 : 0);
      assert.ok(seen.every(item => item.path === TUTOR_PATH && item.options.credentials === 'omit'
        && item.options.redirect === 'error' && !item.options.body?.includes(studentText)));
      if (mode === 'mock') {
        assert.equal(answer.backend, 'mock');
        assert.equal(answer.isMock, true);
        assert.equal(answer.text, '{"focus":1}');
        assert.equal((await localCall(origin, TUTOR_PATH, { body: localRequest })).status, 400);
      }
    });
  }
});

test('live synthetic guard rejects browser, proxy and data-bearing requests', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls += 1; return upstream(start); };
  await withServer(createTutorHandler(syntheticOptions(fetchImpl)), async origin => {
    for (const headers of [
      { Origin: origin }, { 'Sec-Fetch-Site': 'same-origin' }, { Referer: origin },
      { Host: 'outside.invalid' }, { 'X-Forwarded-Host': 'outside.invalid' }, { Cookie: 'any=1' },
    ]) {
      assert.equal((await step(origin, 'line-start', { headers })).status, 403);
    }
    for (const body of [
      { ...localRequest, fixtureId: 'line-start' },
      { version, fixtureId: 'line-start', image: 'some-image' },
      { version, fixtureId: 'line-start', model },
      { version, fixtureId: 'line-start', note: 'x'.repeat(1024) },
      { version, fixtureId: 'unknown' },
    ]) {
      assert.equal((await step(origin, 'line-start', { body })).status, 400);
    }
    assert.equal((await localCall(origin, SYNTHETIC_PATH + '?fixture=line-start')).status, 400);
    assert.equal((await localCall(origin, SYNTHETIC_PATH, { method: 'GET' })).status, 405);
    assert.equal((await localCall(origin, TUTOR_PATH, { body: localRequest })).status, 503);
    assert.equal((await step(origin, 'line-follow-up')).status, 409);
  });
  assert.equal(calls, 0);
});

test('the verified synthetic graph calls the exact route twice in sequence', async () => {
  const outbound = [];
  const fetchImpl = async (url, options) => {
    outbound.push({ url, options, body: JSON.parse(options.body) });
    return upstream(outbound.length === 1 ? start : followUp);
  };
  const handler = createTutorHandler(syntheticOptions(fetchImpl));
  await withServer(handler, async origin => {
    const first = await step(origin, 'line-start');
    assert.equal(first.status, 200);
    assert.deepEqual(first.body.scene, start.scene);
    assert.equal(first.body.valueY, 9);
    assert.equal(first.body.metrics.costCredits, 0);
    assert.equal(first.body.route, 'sample-service');
    assert.equal(first.body.resolvedModel, model);
    assert.equal((await step(origin, 'line-start')).status, 409);
    const next = await step(origin, 'line-follow-up');
    assert.equal(next.status, 200);
    assert.deepEqual(next.body.patch, { m: -0.5, focusX: 4 });
    assert.deepEqual(next.body.scene, followUp.scene);
    assert.equal(next.body.valueY, -1);
    assert.equal((await step(origin, 'line-follow-up')).status, 409);
    assert.ok(!JSON.stringify([first, next]).includes(key));
  });
  assert.equal(outbound.length, 2);
  for (const item of outbound) {
    assert.equal(item.url, BETA_URL);
    assert.equal(item.options.redirect, 'error');
    assert.deepEqual(item.options.headers, {
      'X-Sample-Cache': 'false',
      Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', Accept: 'application/json',
    });
    assert.equal(item.body.model, model);
    assert.equal(item.body.max_tokens, 1000);
    assert.equal(item.body.stream, false);
    assert.equal(item.body.response_format.json_schema.strict, true);
    assert.equal(item.body.response_format.json_schema.schema.additionalProperties, false);
    assert.deepEqual(item.body.provider, BETA.requestExtras.provider);
    assert.equal(item.body.temperature, 0);
    assert.deepEqual(Object.keys(item.body).sort(),
      ['max_tokens', 'messages', 'model', 'provider', 'response_format', 'stream', 'temperature']);
  }
  const followUpMessages = outbound[1].body.messages;
  assert.deepEqual(followUpMessages.slice(0, 2), outbound[0].body.messages);
  assert.equal(followUpMessages[2].role, 'assistant');
  assert.deepEqual(JSON.parse(followUpMessages[2].content), start);
  assert.match(followUpMessages[3].content, /keep the previous y-intercept/i);
  assert.doesNotMatch(followUpMessages[3].content, /y\s*=\s*-1/);
});

test('concurrent duplicate requests consume one first-step attempt', async () => {
  let acknowledge;
  const reachedUpstream = new Promise(resolve => { acknowledge = resolve; });
  let finish;
  const gate = new Promise(resolve => { finish = resolve; });
  let calls = 0;
  const fetchImpl = async () => {
    calls += 1;
    acknowledge();
    await gate;
    return upstream(start);
  };
  await withServer(createTutorHandler(syntheticOptions(fetchImpl)), async origin => {
    const first = step(origin, 'line-start');
    try {
      await reachedUpstream;
      assert.equal((await step(origin, 'line-start')).status, 409);
      assert.equal((await step(origin, 'line-follow-up')).status, 409);
    } finally {
      finish();
      assert.equal((await first).status, 200);
    }
  });
  assert.equal(calls, 1);
});

test('bad scene, unsafe billing and provider errors close the chain without a retry', async () => {
  for (const [response, reason] of [
    [() => upstream({ ...start, valueY: 8 }), 'unverified_scene'],
    [() => upstream({ ...start, scene: { ...start.scene, script: 'do not approve' } }), 'unverified_scene'],
    [() => upstream(start, { usage: { cost: 0.01 } }), 'unverified_upstream_usage'],
    [() => upstream(start, { usage: { prompt_tokens: 63, completion_tokens: 28, cost: 0.01 } }), 'unexpected_upstream_cost_or_billing'],
    [() => new Response('{}', { headers: { 'X-Sample-Cache-Status': 'HIT' } }), 'unexpected_upstream_cache'],
    [() => upstream(start, { usage: { is_byok: true, cost: 0 } }), 'unexpected_upstream_cost_or_billing'],
    [() => upstream(start, { service_metadata: { is_byok: true } }), 'unexpected_upstream_cost_or_billing'],
    [() => upstream(start, { provider: 'another-service' }), 'unexpected_upstream_cost_or_billing'],
    [() => upstream(start, { usage: { prompt_tokens: 63, completion_tokens: 28 } }), 'unverified_upstream_cost'],
    [() => upstream(start, { model: 'vendor/a-different-model' }), 'invalid_upstream_completion'],
    [() => new Response('upstream details ' + key, { status: 429 }), 'upstream_rate_limited'],
    [() => new Response('X'.repeat(40_000), { headers: { 'Content-Type': 'application/json' } }), 'invalid_upstream_json'],
  ]) {
    let calls = 0;
    const fetchImpl = async () => { calls += 1; return response(); };
    await withServer(createTutorHandler(syntheticOptions(fetchImpl)), async origin => {
      const error = await step(origin, 'line-start');
      assert.equal(error.status, 502);
      assert.equal(error.body.reason, reason);
      assert.ok(!JSON.stringify(error.body).includes(key));
      assert.equal((await step(origin, 'line-follow-up')).status, 409);
      assert.equal((await step(origin, 'line-start')).status, 409);
    });
    assert.equal(calls, 1);
  }
});

test('adapter timeout and client abort are explicit, with no raw transport errors', async () => {
  const fetchImpl = async (url, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(new Error(key)), { once: true });
  });
  const adapter = createSyntheticLineAdapter({ provider: BETA, apiKey: key, fetchImpl, timeoutMs: 50 });
  const timedOut = await adapter.run('line-start');
  assert.equal(timedOut.status, 'timeout');
  assert.equal(timedOut.reason, 'upstream_timeout');
  assert.ok(!JSON.stringify(timedOut).includes(key));
  const controller = new AbortController();
  const generating = adapter.run('line-start', null, { signal: controller.signal });
  controller.abort();
  assert.equal((await generating).status, 'aborted');
});

test('a reported-cost provider refuses output above its configured price', async () => {
  const make = cost => createSyntheticLineAdapter({ provider: BETA, apiKey: key, fetchImpl(url, options) {
    assert.equal(url, BETA_URL);
    assert.equal(options.redirect, 'error');
    const payload = JSON.parse(options.body);
    assert.equal(payload.max_tokens, 1000);
    assert.deepEqual(payload.provider.only, ['sample-service']);
    assert.equal(payload.provider.allow_fallbacks, false);
    return upstream(start, { usage: { prompt_tokens: 100, completion_tokens: 30, cost } });
  } });
  const valid = await make(0.000014).run('line-start');
  assert.equal(valid.status, 'ok');
  assert.equal(valid.metrics.costCredits, 0.000014);
  const costly = await make(0.001).run('line-start');
  assert.equal(costly.reason, 'unexpected_upstream_cost_or_billing');
  assert.equal(costly.scene, undefined);
});
