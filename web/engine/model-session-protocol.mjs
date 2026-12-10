import { publicDescriptor } from './online-protocol.mjs';

export const MODEL_SESSION_PATH = '/api/tutor/model-session';
export const MODEL_SESSION_VERSION = 'cfnext.model-session.v1';
export const MODEL_SESSION_HEADER = 'X-CF-Next-Model-Session';

// The in-app model setup is a simulation: two fictional services on reserved
// `.invalid` hosts, answered by the local fixture transport. No real provider is named or called.
const example = (letter, fields) => publicDescriptor({
  id: 'example-' + letter, label: 'Example ' + letter.toUpperCase(),
  endpoint: 'https://models-' + letter + '.example.invalid/v1/chat/completions',
  model: 'example-text-' + letter, route: 'simulated', retention: 'provider-policy',
  resolvedModels: ['example-text-' + letter], promptPerMillionUsd: 0.1, outputPerMillionUsd: 0.4, maxTokens: 128,
  requestExtras: {}, headers: {}, checks: {}, ...fields,
});
export const MODEL_PROVIDERS = Object.freeze({
  'example-a': Object.freeze({
    label: 'Example A', directory: 'https://models-a.example.invalid/v1/models',
    models: Object.freeze([Object.freeze({ ...example('a', { responseFormat: 'json_object', costField: 'estimated' }),
      name: 'Example Text A' })]),
  }),
  'example-b': Object.freeze({
    label: 'Example B', directory: 'https://models-b.example.invalid/v1/models',
    models: Object.freeze([Object.freeze({ ...example('b', {
      responseFormat: 'json_schema', costField: 'reported', checks: { upstreamProvider: 'simulated', rejectByok: true },
    }), name: 'Example Text B' })]),
  }),
});
export const DEFAULT_MODEL_PROVIDER = 'example-a';

export function getModelProvider(id) {
  return typeof id === 'string' && Object.hasOwn(MODEL_PROVIDERS, id) ? MODEL_PROVIDERS[id] : null;
}

export function getModelChoice(providerId, modelId) {
  return getModelProvider(providerId)?.models.find(({ model }) => model === modelId) ?? null;
}

export function demoKey(providerId, variant = 'connect') {
  return getModelProvider(providerId) && ['connect', 'rejected', 'empty', 'busy'].includes(variant)
    ? 'cfnext-example-' + providerId + '-' + variant : '';
}

export function demoKeyKind(providerId, value) {
  if (typeof value !== 'string' || !getModelProvider(providerId)) return null;
  return ['connect', 'rejected', 'empty', 'busy'].find(variant => value === demoKey(providerId, variant)) ?? null;
}

export const MODEL_SESSION_ERRORS = Object.freeze([
  'invalid', 'rejected', 'empty', 'busy', 'timeout', 'unavailable', 'expired', 'limit',
]);
