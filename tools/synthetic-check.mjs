import assert from 'node:assert/strict';
import { request } from 'node:http';
import { SYNTHETIC_LIMITS } from '../server/synthetic-line.mjs';

const rawPort = process.argv[2] || '8787';
const backend = process.argv[3] || process.env.CF_NEXT_SYNTHETIC_PROVIDER;
if (!/^\d{1,5}$/.test(rawPort) || +rawPort < 1 || +rawPort > 65535) {
  throw new Error('仅接受本地服务端口。');
}
if (!/^[a-z][a-z0-9-]{0,31}$/u.test(backend ?? '')) throw new Error('请给出配置中的合成试验提供方 id。');
if (process.env.CF_NEXT_SYNTHETIC_LIVE !== '1') {
  throw new Error('尚未确认此提供方的合成试验(需要 CF_NEXT_SYNTHETIC_LIVE=1)。');
}
const origin = 'http://127.0.0.1:' + rawPort;
const readiness = await fetch(origin + '/api/tutor', { signal: AbortSignal.timeout(3000) });
const capabilities = await readiness.json();
assert.equal(capabilities.mode, 'synthetic', '此端口未启用合成上游测试。');
assert.equal(capabilities.syntheticBackend, backend, '此端口的合成试验提供方不匹配。');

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
        if (raw.length > 8192) res.destroy(new Error('本机结果超过上限。'));
      });
      res.on('error', reject);
      res.on('end', () => {
        try {
          resolve({ ok: res.statusCode === 200, status: res.statusCode, body: JSON.parse(raw) });
        } catch {
          reject(new Error('本机结果未通过 JSON 解析。'));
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
    throw new Error('合成上游检查停止 ' + status + ' ' + reason + '。本脚本不会重试。');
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
