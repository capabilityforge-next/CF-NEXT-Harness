import { PROVIDER_VERSION } from '../core/provider.mjs';

export { PROVIDER_VERSION };
export const TUTOR_PATH = '/api/tutor';
export const SYNTHETIC_PATH = '/api/tutor/synthetic';

export function exactKeys(value, keys) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

export function mockStatus() {
  return {
    version: PROVIDER_VERSION, status: 'ok', mode: 'mock',
    prepared: true, model: 'cfnext-contract-mock', backend: 'mock', isMock: true,
  };
}

export function unavailableStatus(mode = 'disabled', reason = 'disabled') {
  return {
    version: PROVIDER_VERSION, status: 'unavailable', mode,
    prepared: false, model: null, backend: 'none', reason,
  };
}
