import { plainObject, runWithDeadline } from '../core/provider.mjs';
import {
  maximumFocusUsd, ONLINE_CONSENT_HEADER, ONLINE_CONSENTS, ONLINE_FOCUS_PATH, ONLINE_FOCUS_VERSION, ONLINE_LIMITS,
  ONLINE_REASONS, ONLINE_STATES, onlineFocusPreview, publicDescriptor,
} from './online-protocol.mjs';

function failure(status, reason = status) {
  return { status, reason };
}

function checkedBudget(budget) {
  if (!plainObject(budget) ||
      !Number.isInteger(budget.limitRequests) || budget.limitRequests < 1 || budget.limitRequests > ONLINE_LIMITS.maxRequests ||
      !Number.isInteger(budget.remainingRequests) || budget.remainingRequests < 0 || budget.remainingRequests > budget.limitRequests ||
      !Number.isFinite(budget.capUsd) || budget.capUsd <= 0 || budget.capUsd > ONLINE_LIMITS.maxUsd ||
      !Number.isFinite(budget.reservedUsd) || budget.reservedUsd < 0 || budget.reservedUsd > budget.capUsd) return null;
  const { limitRequests, remainingRequests, capUsd, reservedUsd } = budget;
  return { limitRequests, remainingRequests, capUsd, reservedUsd };
}

function checkedStatus(value) {
  if (value?.version !== ONLINE_FOCUS_VERSION || !ONLINE_STATES.includes(value.status)) return failure('invalid', 'invalid_response');
  const state = { status: value.status };
  if (['live', 'contract', 'disabled'].includes(value.mode)) state.mode = value.mode;
  if (ONLINE_REASONS.includes(value.reason)) state.reason = value.reason;
  if (Number.isInteger(value.upstreamStatus) && value.upstreamStatus >= 400 && value.upstreamStatus <= 599) {
    state.upstreamStatus = value.upstreamStatus;
  }
  const budget = checkedBudget(value.budget);
  if (budget) state.budget = budget;
  return state;
}

function checkedProviders(providers) {
  if (!Array.isArray(providers) || providers.length > ONLINE_LIMITS.maxProviders) return [];
  const accepted = [];
  for (const row of providers) {
    if (row === null || typeof row !== 'object') continue;
    const { maxRequestUsd, ...fields } = row;
    const provider = publicDescriptor(fields);
    if (!provider || accepted.some(({ id }) => id === provider.id) ||
        maxRequestUsd !== maximumFocusUsd(provider)) continue;
    accepted.push(Object.freeze({ ...provider, maxRequestUsd }));
  }
  return accepted;
}

async function digest(body) {
  const value = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(body));
  return [...new Uint8Array(value)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function createOnlineFocusClient({ fetchImpl = globalThis.fetch, timeoutMs = 18_000 } = {}) {
  // Descriptors from the latest availability answer. Previews and replies are checked against them.
  let known = new Map();

  async function request(init, options = {}) {
    const result = await runWithDeadline(async (signal) => {
      let response;
      try {
        response = await fetchImpl(ONLINE_FOCUS_PATH, {
          ...init, credentials: 'omit', cache: 'no-store', redirect: 'error', signal,
        });
      } catch {
        return { failure: failure('unavailable', 'network_error') };
      }
      try {
        if (!/^application\/json(?:\s*;|$)/iu.test(response.headers.get('content-type') ?? '')) {
          return { failure: response.status === 503 ? failure('unavailable', 'not_configured') : failure('invalid', 'invalid_response') };
        }
        const value = await response.json();
        if (response.ok !== ['ok', 'no_match'].includes(value?.status) &&
            !(init.method === 'GET' && response.ok && value?.status === 'unavailable')) {
          return { failure: failure('invalid', 'invalid_response') };
        }
        return { value };
      } catch {
        return { failure: failure('invalid', 'invalid_response') };
      }
    }, { signal: options.signal, timeoutMs });
    if (['aborted', 'timeout'].includes(result.status)) return { failure: failure(result.status) };
    return result;
  }

  return Object.freeze({
    async availability(options = {}) {
      const { value, failure: problem } = await request({ method: 'GET' }, options);
      if (problem) return { ...problem, providers: [] };
      const state = checkedStatus(value);
      const providers = state.status === 'ok' && ['live', 'contract'].includes(state.mode) ? checkedProviders(value.providers) : [];
      if (state.status === 'ok' && (providers.length === 0 || !state.budget)) {
        known = new Map();
        return { ...failure('invalid', 'invalid_response'), providers: [] };
      }
      known = new Map(providers.map(({ maxRequestUsd, ...provider }) => [provider.id, Object.freeze(provider)]));
      return { ...state, providers };
    },
    describe(providerId) {
      return known.get(providerId) ?? null;
    },
    async select(plan, { consent, signal } = {}) {
      if (!ONLINE_CONSENTS.includes(consent)) return failure('consent_required', 'consent_required');
      const provider = known.get(plan?.providerId);
      const preview = provider ? onlineFocusPreview(provider, plan?.packet) : null;
      if (!preview || !plan.preview || preview.endpoint !== plan.preview.endpoint || preview.body !== plan.preview.body) {
        return failure('stale', 'preview_changed');
      }
      if (signal?.aborted) return failure('aborted');
      let previewSha256;
      try {
        previewSha256 = await digest(preview.body);
      } catch {
        return failure('unavailable', 'network_error');
      }
      const { value, failure: problem } = await request({
        method: 'POST',
        headers: { 'Content-Type': 'application/json', [ONLINE_CONSENT_HEADER]: ONLINE_FOCUS_VERSION },
        body: JSON.stringify({
          version: ONLINE_FOCUS_VERSION, providerId: plan.providerId, consent, packet: plan.packet, previewSha256,
        }),
      }, { signal });
      if (problem) return problem;
      const state = checkedStatus(value);
      if (!['ok', 'no_match'].includes(state.status)) return state;
      const { focus, usage, model, resolvedModel, route } = value;
      if (!['live', 'contract'].includes(state.mode) || value.providerId !== provider.id ||
          provider.model !== model || provider.route !== route || !provider.resolvedModels.includes(resolvedModel) ||
          !Number.isInteger(focus) || focus < 0 || focus > plan.packet.options.length ||
          (focus === 0) !== (state.status === 'no_match') || !plainObject(usage)) return failure('invalid', 'invalid_response');
      const { promptTokens, completionTokens, elapsedMs } = usage;
      const cost = provider.costField === 'reported' ? 'serviceUsd' : 'estimatedUsd';
      if (!Number.isInteger(promptTokens) || promptTokens < 0 || promptTokens > ONLINE_LIMITS.promptTokens ||
          !Number.isInteger(completionTokens) || completionTokens < 0 || completionTokens > provider.maxTokens ||
          !Number.isFinite(elapsedMs) || elapsedMs < 0 ||
          !Number.isFinite(usage[cost]) || usage[cost] < 0 || usage[cost] > maximumFocusUsd(provider) + 1e-8) {
        return failure('invalid', 'invalid_response');
      }
      return { ...state, providerId: provider.id, model, resolvedModel, route, focus,
        usage: { promptTokens, completionTokens, elapsedMs, [cost]: usage[cost] } };
    },
  });
}
