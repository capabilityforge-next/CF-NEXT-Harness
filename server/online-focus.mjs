import { createHash } from 'node:crypto';
import { runWithDeadline } from '../web/core/provider.mjs';
import { exactKeys } from '../web/engine/protocol.mjs';
import {
  maximumFocusUsd, ONLINE_CONSENTS, ONLINE_FOCUS_VERSION, ONLINE_LIMITS, onlineFocusPreview, readFocusNumber,
  validFocusPacket, validProviderDescriptor,
} from '../web/engine/online-protocol.mjs';
import { isPrintableKey } from './provider-config.mjs';
import { billingMismatch, blockedResponseHeader, unexpectedReasoning } from './upstream-checks.mjs';
import { boundedJson, statusReason } from './upstream-json.mjs';

const SHA256 = /^[0-9a-f]{64}$/u;
const DOLLAR_SCALE = 1e9;

function authorizedOrigin(value) {
  if (value == null || value === '') return null;
  const origin = new URL(value);
  if (origin.protocol !== 'https:' || origin.origin !== value) {
    throw new TypeError('Expected an exact HTTPS origin for the local online focus proxy.');
  }
  return value;
}

function checkedUsage(output, provider, elapsedMs) {
  const { prompt_tokens: promptTokens, completion_tokens: completionTokens, cost } = output?.usage ?? {};
  if (![promptTokens, completionTokens].every((amount) => Number.isSafeInteger(amount) && amount >= 0)) {
    return { reason: 'upstream_unverified_usage' };
  }
  if (promptTokens > ONLINE_LIMITS.promptTokens || completionTokens > provider.maxTokens) {
    return { reason: 'upstream_token_budget_exceeded', lock: true };
  }
  const estimatedUsd = (promptTokens * provider.promptPerMillionUsd +
    completionTokens * provider.outputPerMillionUsd) / 1e6;
  if (billingMismatch(provider, output)) return { reason: 'upstream_billing_mismatch', lock: true };
  if (provider.costField === 'estimated') return { usage: { promptTokens, completionTokens, estimatedUsd, elapsedMs } };
  if (typeof cost === 'number' && (!Number.isFinite(cost) || cost < 0 || cost > estimatedUsd + 1e-8)) {
    return { reason: 'upstream_billing_mismatch', lock: true };
  }
  if (typeof cost !== 'number') return { reason: 'upstream_unverified_usage' };
  return { usage: { promptTokens, completionTokens, serviceUsd: cost, elapsedMs } };
}

/**
 * `providers` are `{ descriptor, apiKey }` rows, normally from provider-config.mjs.
 * The browser receives each public descriptor and builds the same request preview.
 */
export function createOnlineFocusService({
  providers = [], fetchImpl = globalThis.fetch, timeoutMs = 13_000, maxRequests = 8, maxUsd = 0.02, trustedOrigin,
} = {}) {
  if (!Number.isInteger(maxRequests) || maxRequests < 1 || maxRequests > ONLINE_LIMITS.maxRequests ||
      !Number.isFinite(maxUsd) || maxUsd <= 0 || maxUsd > ONLINE_LIMITS.maxUsd) {
    throw new TypeError('Online focus budget exceeds process limits.');
  }

  if (!Array.isArray(providers) || providers.length > ONLINE_LIMITS.maxProviders) {
    throw new TypeError('Online focus accepts at most ' + ONLINE_LIMITS.maxProviders + ' providers.');
  }
  const configured = new Map();
  const keys = new Set();
  for (const row of providers) {
    const descriptor = row?.descriptor;
    if (!validProviderDescriptor(descriptor) || configured.has(descriptor.id)) {
      throw new TypeError('Online focus needs distinct, valid provider descriptors.');
    }
    if (!isPrintableKey(row.apiKey) || keys.has(row.apiKey)) continue;
    keys.add(row.apiKey);
    configured.set(descriptor.id, { provider: descriptor, apiKey: row.apiKey });
  }
  const available = Object.freeze([...configured.values()].map(({ provider }) => Object.freeze({
    ...provider, maxRequestUsd: maximumFocusUsd(provider),
  })));
  const origin = authorizedOrigin(trustedOrigin);
  const mode = fetchImpl === globalThis.fetch ? 'live' : 'contract';
  const timeout = Number.isFinite(timeoutMs) ? Math.min(20_000, Math.max(15, timeoutMs)) : 13_000;
  const requestLimit = maxRequests;
  const requestBytes = ONLINE_LIMITS.requestBytes;
  const deadline = timeout;
  const cap = Math.floor(maxUsd * DOLLAR_SCALE);
  let attempts = 0;
  let reserved = 0;
  let inFlight = false;
  let locked = false;
  const budget = () => ({
    remainingRequests: locked || !available.some(({ maxRequestUsd }) => Math.ceil(maxRequestUsd * DOLLAR_SCALE) <= cap - reserved)
      ? 0 : requestLimit - attempts,
    limitRequests: requestLimit,
    capUsd: cap / DOLLAR_SCALE,
    reservedUsd: reserved / DOLLAR_SCALE,
  });
  const state = (status, extra) => ({ version: ONLINE_FOCUS_VERSION, mode, status, ...extra, budget: budget() });
  const fail = (status, reason) => state(status, { reason });

  async function select(request, { signal } = {}) {
    if (!exactKeys(request, ['version', 'providerId', 'consent', 'packet', 'previewSha256']) ||
        request.version !== ONLINE_FOCUS_VERSION || typeof request.previewSha256 !== 'string' ||
        !SHA256.test(request.previewSha256) || !validFocusPacket(request.packet)) {
      return fail('invalid', 'invalid_input');
    }
    if (!ONLINE_CONSENTS.includes(request.consent)) return fail('consent_required', 'consent_required');
    if (typeof request.providerId !== 'string' || !/^[a-z][a-z0-9-]{0,31}$/u.test(request.providerId)) {
      return fail('invalid', 'invalid_input');
    }
    const entry = configured.get(request.providerId);
    if (!entry) return fail('unavailable', 'not_configured');
    const { provider, apiKey } = entry;
    const { endpoint, body } = onlineFocusPreview(provider, request.packet);
    if (Buffer.byteLength(body) > requestBytes) return fail('invalid', 'invalid_input');
    if (request.previewSha256 !== createHash('sha256').update(body).digest('hex')) {
      return fail('stale', 'preview_changed');
    }
    if (signal?.aborted) return fail('aborted', 'aborted');
    const nextReserve = Math.ceil(maximumFocusUsd(provider) * DOLLAR_SCALE);
    if (locked || attempts >= requestLimit || reserved + nextReserve > cap) return fail('budget', 'budget_exhausted');
    if (inFlight) return fail('busy', 'busy');
    attempts += 1;
    reserved += nextReserve;
    inFlight = true;
    const start = performance.now();
    try {
      const outcome = await runWithDeadline(async (requestSignal) => {
        const headers = {
          ...provider.headers,
          Authorization: 'Bearer ' + apiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        };
        let response;
        try {
          response = await fetchImpl(endpoint, {
            method: 'POST', headers, credentials: 'omit', redirect: 'error', cache: 'no-store', signal: requestSignal, body,
          });
        } catch {
          return fail('unavailable', 'upstream_transport');
        }
        if (response.redirected || (response.url && response.url !== endpoint) || (response.status >= 300 && response.status < 400)) {
          void response.body?.cancel().catch(() => {});
          return fail('invalid', 'upstream_redirect_blocked');
        }
        if (!response.ok) {
          void response.body?.cancel().catch(() => {});
          const status = [404, 429, 503].includes(response.status) ? 'unavailable' : 'error';
          return state(status, { reason: statusReason(response.status), upstreamStatus: response.status });
        }
        if (blockedResponseHeader(provider, response)) {
          void response.body?.cancel().catch(() => {});
          return fail('invalid', 'invalid_response');
        }
        const output = await boundedJson(response);
        if (requestSignal.aborted) return fail('aborted', 'aborted');
        const measured = checkedUsage(output, provider, Math.round(performance.now() - start));
        if (measured.lock) locked = true;
        const choice = Array.isArray(output?.choices) && output.choices.length === 1 ? output.choices[0] : null;
        const message = choice?.message;
        const resolved = typeof output?.model === 'string' ? output.model.toLowerCase() : '';
        if (!provider.resolvedModels.includes(resolved) || output?.error || choice?.error ||
            message?.role !== 'assistant' || unexpectedReasoning(provider, message) ||
            message.refusal || message.tool_calls?.length || message.server_tool_calls?.length) {
          return fail('invalid', 'invalid_response');
        }
        if (choice.finish_reason === 'length') return fail('invalid', 'upstream_truncated_completion');
        if (choice.finish_reason !== 'stop') return fail('invalid', 'invalid_response');
        if (measured.reason) return fail('invalid', measured.reason);
        const focus = readFocusNumber(message.content, request.packet.options.length);
        if (focus === null) return fail('invalid', 'invalid_response');
        return state(focus === 0 ? 'no_match' : 'ok', {
          providerId: provider.id, model: provider.model, resolvedModel: resolved, route: provider.route,
          focus, usage: measured.usage,
        });
      }, { signal, timeoutMs: deadline });
      if (outcome.version === ONLINE_FOCUS_VERSION) return outcome;
      if (outcome.status === 'aborted' || outcome.status === 'timeout') return fail(outcome.status, outcome.status);
      return fail('error', 'upstream_request_failed');
    } finally {
      inFlight = false;
    }
  }

  return Object.freeze({
    trustedOrigin: origin,
    availability() {
      return state(available.length ? 'ok' : 'unavailable', {
        providers: available, ...(available.length ? {} : { reason: 'not_configured' }),
      });
    },
    select,
  });
}
