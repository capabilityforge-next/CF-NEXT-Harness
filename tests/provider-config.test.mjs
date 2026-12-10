import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { credentialedProviders, parseProviderConfig, readProviderConfig } from '../server/provider-config.mjs';
import { maximumFocusUsd, ONLINE_LIMITS, validProviderDescriptor } from '../web/engine/online-protocol.mjs';
import { alphaKey, betaKey, providerConfig } from './fixtures/providers.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const serve = join(root, 'tools/serve.mjs');
const config = () => structuredClone(providerConfig);
const withEntry = (change) => {
  const value = config();
  change(value.providers[0]);
  return value;
};

test('every shipped example configuration is valid and within the per-request cap', () => {
  const files = readdirSync(join(root, 'config/examples')).filter((name) => name.endsWith('.json'));
  assert.ok(files.length >= 1);
  for (const name of files) {
    const entries = readProviderConfig(join(root, 'config/examples', name));
    assert.ok(entries.length >= 1, name);
    for (const { descriptor, keyEnv } of entries) {
      assert.ok(validProviderDescriptor(descriptor), name);
      assert.ok(maximumFocusUsd(descriptor) <= ONLINE_LIMITS.maxUsd, name);
      assert.match(keyEnv, /^[A-Z][A-Z0-9_]*$/u);
      assert.ok(Object.isFrozen(descriptor) && Object.isFrozen(descriptor.requestExtras));
    }
  }
});

test('invalid or unsafe provider entries are refused with a reason', () => {
  for (const [value, message] of [
    [{ version: 2, providers: config().providers }, /version 1/u],
    [{ version: 1, providers: [] }, /version 1/u],
    [{ ...config(), extra: true }, /version 1/u],
    [withEntry((entry) => { entry.endpoint = 'http://alpha.example.invalid/v1'; }), /descriptor/u],
    [withEntry((entry) => { entry.endpoint = 'https://user:pass@alpha.example.invalid/v1'; }), /descriptor/u],
    [withEntry((entry) => { entry.requestExtras = { model: 'other' }; }), /descriptor/u],
    [withEntry((entry) => { entry.requestExtras = { messages: [] }; }), /descriptor/u],
    [withEntry((entry) => { entry.headers = { Authorization: 'Bearer leaked' }; }), /descriptor/u],
    [withEntry((entry) => { entry.unknownField = 1; }), /descriptor/u],
    [withEntry((entry) => { entry.promptPerMillionUsd = 50; }), /over-budget/u],
    [withEntry((entry) => { entry.resolvedModels = ['Mixed-Case']; }), /descriptor/u],
    [withEntry((entry) => { entry.disclosure = { fr: 'Non pris en charge.' }; }), /descriptor/u],
    [withEntry((entry) => { entry.checks = { unknown: true }; }), /descriptor/u],
    [withEntry((entry) => { delete entry.keyEnv; }), /keyEnv/u],
    [withEntry((entry) => { entry.keyEnv = 'lower_case'; }), /keyEnv/u],
    [withEntry((entry) => { entry.keyPattern = 'sk-.*'; }), /keyPattern/u],
    [withEntry((entry) => { entry.keyPattern = '^(unclosed$'; }), /keyPattern/u],
    [withEntry((entry) => { entry.id = 'beta'; }), /repeats provider id/u],
    [withEntry((entry) => { entry.keyEnv = 'BETA_API_KEY'; }), /reuses keyEnv/u],
  ]) {
    assert.throws(() => parseProviderConfig(value), message);
  }
});

test('credentials are matched per entry, never shared, and consumed from the environment', () => {
  const entries = parseProviderConfig(config());
  const env = { ALPHA_API_KEY: alphaKey, BETA_API_KEY: betaKey, UNRELATED: 'kept' };
  const rows = credentialedProviders(entries, env, { consume: true });
  assert.deepEqual(rows.map(({ descriptor }) => descriptor.id), ['alpha', 'beta']);
  assert.deepEqual(env, { UNRELATED: 'kept' });
  assert.deepEqual(credentialedProviders(entries, { ALPHA_API_KEY: betaKey, BETA_API_KEY: alphaKey }), []);
  const shared = credentialedProviders(parseProviderConfig({
    version: 1,
    providers: config().providers.map(({ keyPattern, ...entry }) => entry),
  }), { ALPHA_API_KEY: 'same-key', BETA_API_KEY: 'same-key' });
  assert.deepEqual(shared.map(({ descriptor }) => descriptor.id), ['alpha']);
});

test('the command line needs a configuration for synthetic runs and reads keys only from it', (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'provider-config-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const file = join(folder, 'providers.json');
  writeFileSync(file, JSON.stringify(config()));
  const run = (args, env) => spawnSync(process.execPath, [serve, ...args, '--port', '0'], {
    encoding: 'utf8', env: { PATH: process.env.PATH, ...env }, timeout: 5000,
  });

  const unarmed = run(['--synthetic'], { CF_NEXT_PROVIDERS_CONFIG: file, CF_NEXT_SYNTHETIC_PROVIDER: 'alpha', ALPHA_API_KEY: alphaKey });
  assert.equal(unarmed.status, 1);
  assert.match(unarmed.stderr, /CF_NEXT_SYNTHETIC_LIVE=1/u);
  const noConfig = run(['--synthetic'], { CF_NEXT_SYNTHETIC_LIVE: '1', CF_NEXT_SYNTHETIC_PROVIDER: 'alpha' });
  assert.equal(noConfig.status, 1);
  assert.match(noConfig.stderr, /CF_NEXT_PROVIDERS_CONFIG/u);
  const noKey = run(['--synthetic'], { CF_NEXT_SYNTHETIC_LIVE: '1', CF_NEXT_PROVIDERS_CONFIG: file, CF_NEXT_SYNTHETIC_PROVIDER: 'alpha' });
  assert.equal(noKey.status, 1);
  assert.match(noKey.stderr, /CF_NEXT_SYNTHETIC_PROVIDER/u);
  writeFileSync(file, '{"version":1,"providers":[{"id":"alpha"}]}');
  const broken = run(['--online'], { CF_NEXT_PROVIDERS_CONFIG: file });
  assert.equal(broken.status, 1);
  assert.match(broken.stderr, /invalid or over-budget descriptor/u);
});

test('application code names no model vendor; vendors live only in configuration and its docs', () => {
  const vendors = /deepseek|openrouter|unikey|getunikey|liquid\/|sn119/iu;
  const offenders = [];
  const scan = (folder) => {
    for (const name of readdirSync(join(root, folder))) {
      const path = join(folder, name);
      if (path === join('web', 'assets') || path === join('tests', 'provider-config.test.mjs')) continue;
      if (statSync(join(root, path)).isDirectory()) scan(path);
      else if (/\.(?:mjs|js|html|css|json|webmanifest|command)$/u.test(name) &&
        vendors.test(readFileSync(join(root, path), 'utf8'))) offenders.push(path);
    }
  };
  for (const folder of ['server', 'web', 'tools', 'tests']) scan(folder);
  assert.deepEqual(offenders, []);
});
