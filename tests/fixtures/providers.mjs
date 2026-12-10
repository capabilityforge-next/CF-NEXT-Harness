// Two fictional providers for tests. Hosts use the reserved `.invalid` TLD, so nothing here can reach a real service.
import { parseProviderConfig } from '../../server/provider-config.mjs';

export const ALPHA_URL = 'https://alpha.example.invalid/v1/chat/completions';
export const BETA_URL = 'https://beta.example.invalid/api/v1/chat/completions';

export const providerConfig = Object.freeze({
  version: 1,
  providers: [
    {
      id: 'alpha', label: 'Alpha', endpoint: ALPHA_URL, keyEnv: 'ALPHA_API_KEY', keyPattern: '^sk-(?!beta-)[!-~]{1,4093}$',
      model: 'alpha-flash', resolvedModels: ['alpha-flash', 'alpha-flash-2026'], route: 'official',
      retention: 'provider-policy', promptPerMillionUsd: 0.3, outputPerMillionUsd: 1.2, maxTokens: 128,
      responseFormat: 'json_object', requestExtras: { thinking: { type: 'disabled' } }, headers: {},
      costField: 'estimated', checks: { rejectReasoningContent: true },
      disclosure: { en: 'Alpha processes this request under its API terms.' },
    },
    {
      id: 'beta', label: 'Beta', endpoint: BETA_URL, keyEnv: 'BETA_API_KEY', keyPattern: '^sk-beta-[A-Za-z0-9._-]{1,4080}$',
      model: 'vendor/beta-small', resolvedModels: ['vendor/beta-small', 'vendor/beta-small-2026'], route: 'sample-service',
      retention: 'may-retain-and-train', promptPerMillionUsd: 0.08, outputPerMillionUsd: 0.2, maxTokens: 2400,
      responseFormat: 'json_schema',
      requestExtras: {
        temperature: 0,
        provider: {
          only: ['sample-service'], allow_fallbacks: false, require_parameters: true,
          max_price: { prompt: '0.08', completion: '0.2', request: '0' },
        },
      },
      headers: { 'X-Sample-Cache': 'false' },
      costField: 'reported',
      checks: { upstreamProvider: 'sample-service', rejectByok: true, rejectResponseHeaders: ['x-sample-cache-status'] },
    },
  ],
});

export const providerEntries = parseProviderConfig(structuredClone(providerConfig));
export const ALPHA = providerEntries[0].descriptor;
export const BETA = providerEntries[1].descriptor;
export const alphaKey = 'sk-alpha-synthetic-test-secret';
export const betaKey = 'sk-beta-synthetic-test-secret';
export const configured = (rows = [[ALPHA, alphaKey], [BETA, betaKey]]) =>
  rows.map(([descriptor, apiKey]) => ({ descriptor, apiKey }));
