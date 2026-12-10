import assert from 'node:assert/strict';
import { test } from 'node:test';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAppServer, identifyLocalEntry } from '../tools/serve.mjs';

async function server(t, mode = 'disabled', webRoot) {
  const app = await createAppServer({ mode, webRoot });
  app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  t.after(() => {
    app.closeAllConnections();
    return new Promise((resolve) => app.close(resolve));
  });
  return 'http://127.0.0.1:' + app.address().port;
}

async function servedShell(origin) {
  const worker = await fetch(origin + '/sw.js');
  assert.equal(worker.headers.get('cache-control'), 'no-store');
  const prefix = (await worker.text()).split('\n')[0];
  assert.match(prefix, /^self\.CF_NEXT_SHELL = /);
  return JSON.parse(prefix.slice('self.CF_NEXT_SHELL = '.length, -1));
}

test('single local PWA serves shell, manifest and revisioned service worker without private project files', async (t) => {
  const origin = await server(t);
  const home = await fetch(origin + '/');
  assert.equal(home.status, 200);
  assert.match(await home.text(), /CF NEXT Harness/);
  assert.match(home.headers.get('content-security-policy'), /connect-src 'self' data:/);
  assert.doesNotMatch(home.headers.get('content-security-policy'), /'unsafe-eval'/);
  const value = await servedShell(origin);
  assert.match(value.revision, /^[0-9a-f]{16}$/);
  assert.match(value.ocrRevision, /^[0-9a-f]{16}$/);
  const languages = ['en', 'es', 'zh-Hans', 'zh-Hant', 'ja', 'ko'];
  const manifestPaths = languages.map((language) =>
    '/manifest' + (language === 'en' ? '' : '.' + language) + '.webmanifest');
  const manifests = await Promise.all(manifestPaths.map((path) => fetch(origin + path).then((res) => res.json())));
  for (const [index, manifest] of manifests.entries()) {
    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.id, '/');
    assert.equal(manifest.start_url, '/');
    assert.equal(manifest.scope, '/');
    assert.equal(manifest.lang, languages[index]);
    assert.match(manifest.name, /^CF NEXT/);
    assert.deepEqual(manifest.icons, manifests[0].icons);
  }
  assert.equal(manifests[0].name, 'CF NEXT Harness');
  for (const [path, width] of [
    ['/icon-192.png', 192], ['/icon-512.png', 512], ['/icon-maskable.png', 512], ['/apple-touch-icon.png', 180],
  ]) {
    const bytes = Buffer.from(await fetch(origin + path).then((res) => res.arrayBuffer()));
    assert.equal(bytes.subarray(1, 4).toString(), 'PNG');
    assert.equal(bytes.readUInt32BE(16), width);
    assert.equal(bytes.readUInt32BE(20), width);
    assert.ok(bytes.length > 1000, path + ' contains visible artwork');
  }
  const paths = [
    '/', '/index.html', '/styles.css', '/study-workspace.css', '/app.mjs', '/core/harness.mjs', '/skills/index.mjs',
    '/scene/index.mjs', '/pwa.mjs', '/apple-touch-icon.png', ...manifestPaths,
  ];
  for (const path of paths) {
    const response = await fetch(origin + path);
    assert.equal(response.status, 200, path);
    const sha256 = createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('base64');
    assert.equal(value.shell[path], 'sha256-' + sha256, path);
  }
  assert.equal(Object.keys(value.shell).some((path) => path.startsWith('/assets/ocr/')), false);
  assert.match(value.ocr['/assets/ocr/eng.traineddata'], /^sha256-/);
  assert.equal((await fetch(origin + '/server/synthetic-line.mjs')).status, 404);
  assert.equal((await fetch(origin + '/.env.local')).status, 404);
  assert.equal((await fetch(origin + '/styles.css', { method: 'POST' })).status, 405);
});

test('a running server keeps the bytes of one shell revision until restart', async (t) => {
  const webRoot = await mkdtemp(join(tmpdir(), 'cfnext-shell-'));
  t.after(() => rm(webRoot, { recursive: true, force: true }));
  await Promise.all([
    writeFile(join(webRoot, 'index.html'), '<p>First release</p>'),
    writeFile(join(webRoot, 'app.mjs'), '/* first release */'),
    writeFile(join(webRoot, 'sw.js'), '/* worker */'),
  ]);
  const first = await server(t, 'disabled', webRoot);
  const revision = (await servedShell(first)).revision;
  await Promise.all([
    writeFile(join(webRoot, 'index.html'), '<p>Second release</p>'),
    writeFile(join(webRoot, 'app.mjs'), '/* second release */'),
    writeFile(join(webRoot, 'next.mjs'), '/* new file */'),
  ]);
  const second = await server(t, 'disabled', webRoot);
  assert.match(await fetch(first + '/').then((res) => res.text()), /First release/);
  assert.match(await fetch(first + '/app.mjs').then((res) => res.text()), /first release/);
  assert.equal((await fetch(first + '/next.mjs')).status, 404);
  assert.equal((await servedShell(first)).revision, revision);
  assert.notEqual((await servedShell(second)).revision, revision);
  assert.match(await fetch(second + '/').then((res) => res.text()), /Second release/);
});

test('API routes stay outside the install cache even if a filename matches them', async (t) => {
  const webRoot = await mkdtemp(join(tmpdir(), 'cfnext-shell-api-'));
  t.after(() => rm(webRoot, { recursive: true, force: true }));
  await mkdir(join(webRoot, 'api'), { recursive: true });
  await Promise.all([
    writeFile(join(webRoot, 'index.html'), '<p>CF NEXT Harness</p>'),
    writeFile(join(webRoot, 'sw.js'), '/* worker */'),
    writeFile(join(webRoot, 'api', 'status.json'), '{"example":"reserved route"}'),
  ]);
  const origin = await server(t, 'disabled', webRoot);
  assert.equal(Object.keys((await servedShell(origin)).shell).some((path) => path.startsWith('/api/')), false);
  assert.equal((await fetch(origin + '/api/status.json')).status, 404);
});

test('default server keeps cloud disabled and denies cross-site requests', async (t) => {
  const origin = await server(t);
  const { mode, status } = await fetch(origin + '/api/tutor').then((response) => response.json());
  assert.equal(mode, 'disabled');
  assert.equal(status, 'unavailable');
  for (const path of ['/api/tutor', '/api/tutor/synthetic']) {
    const res = await fetch(origin + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: '{"version":"cfnext.provider.v1","fixtureId":"line-start"}',
    });
    assert.equal(res.status, 503);
  }
  const rejected = await fetch(origin + '/', { headers: { 'Sec-Fetch-Site': 'cross-site' } });
  assert.equal(rejected.status, 403);
});

test('explicit local contract mode returns a clearly marked mock with a minimal envelope', async (t) => {
  const origin = await server(t, 'mock');
  const res = await fetch(origin + '/api/tutor', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: '{"version":"cfnext.provider.v1"}',
  });
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.equal(body.mode, 'mock');
  assert.equal(body.backend, 'mock');
  assert.equal(body.isMock, true);
  const unsafe = await fetch(origin + '/api/tutor', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: '{"version":"cfnext.provider.v1","messages":[{"role":"user","content":"Synthetic rejection probe"}]}',
  });
  assert.equal(unsafe.status, 400);
});

test('the launcher distinguishes an existing release, a known older site, and a different listener', async (t) => {
  const address = await server(t);
  const port = Number(new URL(address).port);
  const identity = await fetch(address + '/.well-known/cf-next-harness').then(res => res.json());
  assert.equal(identity.app, 'cf-next-harness');
  assert.deepEqual(await identifyLocalEntry(port, identity), { status: 'reuse' });
  assert.deepEqual(await identifyLocalEntry(port, { ...identity, mode: 'mock' }), { status: 'other-edition' });
  assert.deepEqual(await identifyLocalEntry(port, { ...identity, version: 'previous' }), { status: 'other-edition' });
  async function localStub(responder) {
    const listener = createServer(responder);
    listener.listen(0, '127.0.0.1');
    await once(listener, 'listening');
    t.after(() => {
      listener.closeAllConnections();
      return new Promise(resolve => listener.close(resolve));
    });
    return listener.address().port;
  }
  const legacy = await localStub((req, res) => {
    if (req.url === '/manifest.webmanifest') res.end('{"id":"/","start_url":"/","scope":"/","name":"CF NEXT Harness"}');
    else if (req.url === '/sw.js') res.end('self.CF_NEXT_SHELL = {"revision":"0123456789abcdef","shell":{"x":"' + 'a'.repeat(10_000) + '"}};');
    else res.writeHead(404).end();
  });
  assert.deepEqual(await identifyLocalEntry(legacy, identity), { status: 'other-edition' });
  let redirects = 0;
  const unknown = await localStub((req, res) => {
    if (req.url === '/untouched') redirects += 1;
    res.writeHead(302, { Location: '/untouched' }).end();
  });
  assert.deepEqual(await identifyLocalEntry(unknown, identity), { status: 'unknown' });
  assert.equal(redirects, 0);
  assert.equal((await fetch('http://127.0.0.1:' + unknown + '/', { redirect: 'manual' })).status, 302);
});
