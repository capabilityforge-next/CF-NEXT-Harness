import { readFileSync } from 'node:fs';
import { ONLINE_LIMITS, publicDescriptor } from '../web/engine/online-protocol.mjs';

export const PROVIDER_CONFIG_VERSION = 1;
const ENTRY_KEYS = Object.freeze(['keyEnv', 'keyPattern']);
const KEY_ENV = /^[A-Z][A-Z0-9_]{0,63}$/u;
const MAX_CONFIG_BYTES = 64 * 1024;

/** Credentials are printable ASCII. A provider entry may narrow this with its own pattern. */
export function isPrintableKey(value) {
  return typeof value === 'string' && /^[!-~]{1,4096}$/u.test(value);
}

function keyMatcher(source) {
  if (source === undefined) return isPrintableKey;
  if (typeof source !== 'string' || source.length > 256 || !source.startsWith('^') || !source.endsWith('$')) return null;
  let pattern;
  try {
    pattern = new RegExp(source, 'u');
  } catch {
    return null;
  }
  return (value) => isPrintableKey(value) && pattern.test(value);
}

/**
 * Validates parsed provider configuration. Each entry is a public descriptor plus
 * `keyEnv` (the environment variable that holds its credential) and an optional
 * anchored `keyPattern`. Returns frozen `{ descriptor, keyEnv, acceptsKey }` rows.
 */
export function parseProviderConfig(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).some((key) => !['version', 'providers'].includes(key)) ||
      value.version !== PROVIDER_CONFIG_VERSION || !Array.isArray(value.providers) ||
      value.providers.length < 1 || value.providers.length > ONLINE_LIMITS.maxProviders) {
    throw new TypeError('Provider configuration needs version 1 and 1 to ' + ONLINE_LIMITS.maxProviders + ' providers.');
  }
  const ids = new Set();
  const keyEnvs = new Set();
  return Object.freeze(value.providers.map((entry, index) => {
    const where = 'Provider entry ' + (index + 1);
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) throw new TypeError(where + ' is not an object.');
    const { keyEnv, keyPattern, ...fields } = entry;
    const descriptor = publicDescriptor(fields);
    if (!descriptor) throw new TypeError(where + ' has an invalid or over-budget descriptor.');
    if (typeof keyEnv !== 'string' || !KEY_ENV.test(keyEnv)) throw new TypeError(where + ' needs keyEnv, an upper-case environment variable name.');
    const acceptsKey = keyMatcher(keyPattern);
    if (!acceptsKey) throw new TypeError(where + ' has an invalid keyPattern. Use an anchored ^…$ expression.');
    if (ids.has(descriptor.id)) throw new TypeError(where + ' repeats provider id ' + descriptor.id + '.');
    if (keyEnvs.has(keyEnv)) throw new TypeError(where + ' reuses keyEnv ' + keyEnv + '.');
    ids.add(descriptor.id);
    keyEnvs.add(keyEnv);
    return Object.freeze({ descriptor, keyEnv, acceptsKey });
  }));
}

export function readProviderConfig(file) {
  const raw = readFileSync(file);
  if (raw.length > MAX_CONFIG_BYTES) throw new TypeError('Provider configuration is larger than 64 KiB.');
  return parseProviderConfig(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw)));
}

/**
 * Pairs configured providers with credentials from `env`. Providers without a
 * usable credential are left out. The same credential may not serve two providers.
 * Each used variable is deleted from `env` once read, when `consume` is set.
 */
export function credentialedProviders(entries, env = process.env, { consume = false } = {}) {
  const seen = new Set();
  const rows = [];
  for (const { descriptor, keyEnv, acceptsKey } of entries) {
    const apiKey = env[keyEnv];
    if (consume) delete env[keyEnv];
    if (!acceptsKey(apiKey) || seen.has(apiKey)) continue;
    seen.add(apiKey);
    rows.push(Object.freeze({ descriptor, apiKey }));
  }
  return Object.freeze(rows);
}
