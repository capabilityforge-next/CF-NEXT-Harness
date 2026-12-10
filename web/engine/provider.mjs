import { runWithDeadline, validProviderRequest } from '../core/provider.mjs';
import { mockStatus, PROVIDER_VERSION, TUTOR_PATH, unavailableStatus } from './protocol.mjs';

function failure(status, reason, mode = 'disabled') {
  return { ...unavailableStatus(mode, reason), status };
}

/** Same-origin contract client. Lesson input stays in the browser in every current mode. */
export function createBrowserProvider({ fetchImpl = globalThis.fetch, timeoutMs = 3500 } = {}) {
  const pending = new Set();

  async function request(options, { signal } = {}) {
    if (signal?.aborted) return { failure: failure('aborted', 'aborted') };
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal?.addEventListener('abort', abort, { once: true });
    pending.add(controller);
    try {
      const outcome = await runWithDeadline(async (requestSignal) => {
        let response;
        try {
          response = await fetchImpl(TUTOR_PATH, {
            ...options, credentials: 'omit', cache: 'no-store', redirect: 'error', signal: requestSignal,
          });
        } catch {
          return { failure: failure('unavailable', 'network_error') };
        }
        if (response.status === 503) return { failure: failure('unavailable', 'http_503') };
        if (!response.ok) return { failure: failure('error', 'gateway_error') };
        try {
          if (/^application\/json(?:\s*;|$)/iu.test(response.headers.get('content-type') ?? '')) {
            const result = await response.json();
            if (result?.version === PROVIDER_VERSION) return { result };
          }
        } catch {
          // Route diagnostics use fixed reason codes and do not expose the transport body.
        }
        return { failure: failure('invalid', 'invalid_response') };
      }, { signal: controller.signal, timeoutMs });
      if (outcome.status === 'aborted' || outcome.status === 'timeout') {
        return { failure: failure(outcome.status, outcome.status) };
      }
      return outcome;
    } finally {
      signal?.removeEventListener('abort', abort);
      pending.delete(controller);
    }
  }

  async function availability(options = {}) {
    const { result, failure: problem } = await request({ method: 'GET' }, options);
    if (problem) return problem;
    if (result?.mode === 'mock' && result.status === 'ok' && result.prepared === true
      && result.backend === 'mock') return mockStatus();
    if (result?.mode === 'synthetic') return unavailableStatus('synthetic', 'synthetic_validation_only');
    if (result?.mode === 'disabled') return unavailableStatus();
    return failure('invalid', 'invalid_response');
  }

  return Object.freeze({
    scope: 'local',
    availability,
    prepare: availability,
    release() {
      for (const controller of pending) controller.abort();
    },
    async generate(input, options = {}) {
      if (!validProviderRequest(input)) {
        return { ...unavailableStatus(), status: 'invalid', reason: 'invalid_provider_request' };
      }
      const state = await availability(options);
      if (state.mode !== 'mock' || state.status !== 'ok') return state;
      // The local contract test uses a fixed envelope, never the request messages or context.
      const { result, failure: problem } = await request({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version: PROVIDER_VERSION }),
      }, options);
      if (problem) return { ...problem, mode: 'mock' };
      if (result?.status === 'ok' && result.backend === 'mock' && result.isMock === true
        && result.text === '{"focus":1}') return { ...state, text: result.text };
      return failure('invalid', 'invalid_response', 'mock');
    },
  });
}
