import assert from 'node:assert/strict';
import { request } from 'node:http';
import { SYNTHETIC_LIMITS } from '../server/synthetic-line.mjs';

const rawPort = process.argv[2] || '8787';
const backend = process.argv[3] || process.env.CF_NEXT_SYNTHETIC_PROVIDER;
if (!/^\d{1,5}$/.test(rawPort) || +rawPort < 1 || +rawPort > 65535) {
  throw new Error('Only a local server port is accepted.');
}
if (!/^[a-z][a-z0-9-]{0,31}$/u.test(backend ?? '')) throw new Error('Give the id of a synthetic trial provider from the configuration.');
if (process.env.CF_NEXT_SYNTHETIC_LIVE !== '1') {
  throw new Error('The synthetic trial for this provider is not confirmed (set CF_NEXT_SYNTHETIC_LIVE=1).');
}
const origin = 'http://127.0.0.1:' + rawPort;
const readiness = await fetch(origin + '/api/tutor', { signal: AbortSignal.timeout(3000) });
const capabilities = await readiness.json();
assert.equal(capabilities.mode, 'synthetic', 'The synthetic upstream test is not enabled on this port.');
assert.equal(capabilities.syntheticBackend, backend, 'The synthetic trial provider on this port does not match.');

function submit(fixtureId) {
  const payload = JSON.stringify({ version: 'cfnext.provider.v1', fixtureId });
  return new Promise((resolve, reject) => {
    const req = request(origin + '/api/tutor/synthetic', {
      method: 'POST', signal: AbortSignal.timeout(25000),
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) },
    }, (res) => {
      let raw = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        raw += chunk;
        if (raw.length > 8192) res.destroy(new Error('The local result exceeded the size limit.'));
      });
      res.on('error', reject);
      res.on('end', () => {
        try {
          resolve({ ok: res.statusCode === 200, status: res.statusCode, body: JSON.parse(raw) });
        } catch {
          reject(new Error('The local result is not valid JSON.'));
        }
      });
    });
    req.on('error', reject);
    req.end(payload);
  });
}

for (const [fixtureId, expected] of [
  ['line-start', { m: 2, b: 1, focusX: 4, y: 9 }],
  ['line-follow-up', { m: -0.5, b: 1, focusX: 4, y: -1 }],
]) {
  const { ok, status, body } = await submit(fixtureId);
  if (!ok || body.status !== 'ok') {
    const reason = typeof body.reason === 'string' && /^[a-z_]+$/.test(body.reason) ? body.reason : 'unknown';
    throw new Error('Synthetic upstream check stopped: ' + status + ' ' + reason + '. This script does not retry.');
  }
  assert.equal(body.backend, backend);
  assert.ok(body.metrics?.promptTokens <= SYNTHETIC_LIMITS.promptTokens);
  assert.ok(body.metrics?.completionTokens <= SYNTHETIC_LIMITS.completionTokens);
  assert.equal(body.scene.kind, 'line');
  for (const key of ['m', 'b', 'focusX']) assert.equal(body.scene[key], expected[key]);
  assert.equal(body.valueY, expected.y);
  process.stdout.write(JSON.stringify({
    fixtureId, backend: body.backend, model: body.model, resolvedModel: body.resolvedModel, route: body.route,
    scene: body.scene,
    valueY: body.valueY, metrics: body.metrics,
  }) + '\n');
}
