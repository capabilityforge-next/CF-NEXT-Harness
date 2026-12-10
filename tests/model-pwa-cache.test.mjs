import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { collectShell } from '../tools/shell.mjs';
import { MODEL_SESSION_PATH } from '../web/engine/model-session-protocol.mjs';

test('verified shell can reopen offline while model calls and replies stay outside the PWA cache', async () => {
  const { files, worker } = await collectShell(fileURLToPath(new URL('../web/', import.meta.url)));
  const origin = 'http://localhost';
  const records = new Map([['cfnext-shell-obsolete', new Map()]]);
  const handlers = new Map();
  let offline = false;
  let claimed = false;
  runInNewContext(worker, {
    URL, Request, Response,
    fetch() { assert.equal(offline, false, 'An offline cache hit must not use the network'); },
    caches: {
      has: name => records.has(name),
      keys: () => [...records.keys()],
      delete: name => records.delete(name),
      open: async name => {
        if (!records.has(name)) records.set(name, new Map());
        const record = records.get(name);
        return {
          async addAll(requests) {
            for (const request of requests) {
              const path = new URL(request.url).pathname;
              const bytes = files.get(path);
              assert.equal(request.integrity, 'sha256-' + createHash('sha256').update(bytes).digest('base64'));
              record.set(path, new Response(bytes));
            }
          },
          match: path => record.get(path),
        };
      },
    },
    self: { location: { origin }, clients: { claim() { claimed = true; } },
      addEventListener(event, handler) { handlers.set(event, handler); } },
  });
  for (const phase of ['install', 'activate']) {
    let work;
    handlers.get(phase)({ waitUntil(promise) { work = promise; } });
    await work;
  }
  assert.ok(claimed);
  assert.equal(records.has('cfnext-shell-obsolete'), false);
  offline = true;
  const manifest = [...files.keys()].find(path => path.endsWith('.webmanifest'));
  assert.ok(manifest);
  for (const path of ['/', manifest, '/model-setup.mjs', '/i18n/model-session.mjs', '/engine/model-session-client.mjs']) {
    let response;
    handlers.get('fetch')({ request: new Request(origin + path), respondWith(value) { response = value; } });
    assert.ok((await response)?.ok, path);
  }
  for (const method of ['GET', 'POST']) {
    let intercepted = false;
    handlers.get('fetch')({ request: new Request(origin + MODEL_SESSION_PATH, { method }), respondWith() { intercepted = true; } });
    assert.equal(intercepted, false);
  }
  assert.ok([...records.values()].every(cache => !cache.has(MODEL_SESSION_PATH)));
});
