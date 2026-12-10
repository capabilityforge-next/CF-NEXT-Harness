import { validProviderDescriptor } from '../web/engine/online-protocol.mjs';
import { PROVIDER_VERSION } from '../web/engine/protocol.mjs';
import { lineMessages, lineResult, parseLine, SYNTHETIC_STEPS, SYSTEM } from './line-fixtures.mjs';
import { isPrintableKey } from './provider-config.mjs';
import { billingMismatch, blockedResponseHeader, unexpectedReasoning } from './upstream-checks.mjs';
import { boundedJson, statusReason } from './upstream-json.mjs';

export { SYNTHETIC_STEPS } from './line-fixtures.mjs';
export const SYNTHETIC_LIMITS = Object.freeze({ promptTokens: 4000, completionTokens: 1000, requestBytes: 2500 });

const JSON_INSTRUCTION = SYSTEM
  + ' JSON shape example for y=x+3 at x=2: {"scene":{"kind":"line","m":1,"b":3,"focusX":2},"valueY":5}.'
  + ' Use the numbers from the question you are answering.';
const LINE_SCHEMA = Object.freeze({
  type: 'json_schema',
  json_schema: {
    name: 'cfnext_line_scene',
    strict: true,
    schema: {
      type: 'object',
      properties: {
        scene: {
          type: 'object',
          properties: {
            kind: { type: 'string', enum: ['line'] },
            m: { type: 'number' },
            b: { type: 'number' },
            focusX: { type: 'number' },
          },
          required: ['kind', 'm', 'b', 'focusX'],
          additionalProperties: false,
        },
        valueY: { type: 'number' },
      },
      required: ['scene', 'valueY'],
      additionalProperties: false,
    },
  },
});

function measuredUsage(usage, elapsedMs) {
  const metrics = { elapsedMs };
  for (const [source, destination] of [
    ['prompt_tokens', 'promptTokens'], ['completion_tokens', 'completionTokens'],
    ['prompt_cache_hit_tokens', 'promptCacheHitTokens'], ['prompt_cache_miss_tokens', 'promptCacheMissTokens'],
  ]) {
    const count = usage?.[source];
    if (Number.isSafeInteger(count) && count >= 0) metrics[destination] = count;
  }
  if (typeof usage?.cost === 'number' && Number.isFinite(usage.cost) && usage.cost >= 0) metrics.costCredits = usage.cost;
  return metrics;
}

/**
 * An outbound adapter for exactly two authored prompts against one configured
 * provider. It never accepts a learner request.
 */
export function createSyntheticLineAdapter({ provider, apiKey, fetchImpl = globalThis.fetch, timeoutMs = 20_000 } = {}) {
  if (!validProviderDescriptor(provider) || !isPrintableKey(apiKey)) return null;
  const timeout = Number.isFinite(timeoutMs) ? Math.min(30_000, Math.max(50, timeoutMs)) : 20_000;
  const instruction = provider.responseFormat === 'json_schema' ? undefined : JSON_INSTRUCTION;

  return Object.freeze({
    model: provider.model,
    async run(fixtureId, previous, { signal } = {}) {
      const base = {
        version: PROVIDER_VERSION, mode: 'synthetic', model: provider.model,
        backend: provider.id, route: provider.route, fixtureId,
      };
      const failure = (reason, status = 'error') => ({ ...base, status, reason });
      if (!SYNTHETIC_STEPS.includes(fixtureId)) return failure('invalid_fixture');
      if (signal?.aborted) return failure('aborted', 'aborted');
      const needsPrior = fixtureId === SYNTHETIC_STEPS[1];
      const first = needsPrior ? parseLine(previous) : null;
      if (needsPrior && !first) return failure('missing_verified_previous_scene');

      const request = {
        model: provider.model,
        messages: lineMessages(first, instruction),
        max_tokens: SYNTHETIC_LIMITS.completionTokens,
        stream: false,
      };
      if (provider.responseFormat === 'json_object') request.response_format = { type: 'json_object' };
      else if (provider.responseFormat === 'json_schema') request.response_format = LINE_SCHEMA;
      Object.assign(request, provider.requestExtras);
      const body = JSON.stringify(request);
      if (Buffer.byteLength(body) > SYNTHETIC_LIMITS.requestBytes) return failure('request_size_budget_exceeded');

      const controller = new AbortController();
      const abort = () => controller.abort();
      signal?.addEventListener('abort', abort, { once: true });
      const timer = setTimeout(abort, timeout);
      const start = performance.now();
      try {
        const response = await fetchImpl(provider.endpoint, {
          method: 'POST',
          headers: {
            ...provider.headers,
            Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json', Accept: 'application/json',
          },
          credentials: 'omit', redirect: 'error', cache: 'no-store', signal: controller.signal,
          body,
        });
        if (response.redirected || (response.url && response.url !== provider.endpoint)
          || (response.status >= 300 && response.status < 400)) {
          void response.body?.cancel().catch(() => {});
          return failure('upstream_redirect_blocked');
        }
        if (!response.ok) {
          void response.body?.cancel().catch(() => {});
          return { ...failure(statusReason(response.status)), upstreamStatus: response.status };
        }
        if (blockedResponseHeader(provider, response)) {
          void response.body?.cancel().catch(() => {});
          return failure('unexpected_upstream_cache');
        }
        const output = await boundedJson(response);
        if (controller.signal.aborted) return signal?.aborted ? failure('aborted', 'aborted') : failure('upstream_timeout', 'timeout');
        if (billingMismatch(provider, output)) return failure('unexpected_upstream_cost_or_billing');
        const metrics = measuredUsage(output?.usage, Math.round(performance.now() - start));
        const invalid = reason => ({ ...failure(reason), metrics });
        if (!output) return invalid('invalid_upstream_json');
        const choice = Array.isArray(output.choices) && output.choices.length === 1 ? output.choices[0] : null;
        const message = choice?.message;
        if (choice?.finish_reason === 'length') return invalid('upstream_truncated_completion');
        if (output.error || choice?.error || typeof output.model !== 'string'
            || !provider.resolvedModels.includes(output.model.toLowerCase()) || message?.role !== 'assistant'
            || choice.finish_reason !== 'stop' || message.refusal || message.tool_calls?.length
            || message.server_tool_calls?.length) {
          return invalid('invalid_upstream_completion');
        }
        if (unexpectedReasoning(provider, message)) return invalid('unexpected_upstream_thinking');
        if (message.content == null || (typeof message.content === 'string' && !message.content.trim())) {
          return invalid('upstream_empty_completion');
        }
        if (typeof message.content !== 'string' || message.content.length > 512) return invalid('invalid_upstream_completion');
        let candidate;
        try {
          candidate = JSON.parse(message.content);
        } catch {
          return invalid('invalid_scene_json');
        }
        const facts = parseLine(candidate, first?.scene);
        if (!facts) return invalid('unverified_scene');
        if (metrics.promptTokens === undefined || metrics.completionTokens === undefined) return invalid('unverified_upstream_usage');
        if (metrics.promptTokens > SYNTHETIC_LIMITS.promptTokens || metrics.completionTokens > SYNTHETIC_LIMITS.completionTokens) {
          return invalid('upstream_token_budget_exceeded');
        }
        if (provider.costField === 'reported') {
          if (metrics.costCredits === undefined) return invalid('unverified_upstream_cost');
          const costCap = (metrics.promptTokens * provider.promptPerMillionUsd
            + metrics.completionTokens * provider.outputPerMillionUsd) / 1e6;
          if (metrics.costCredits > costCap + 1e-8) return invalid('unexpected_upstream_cost_or_billing');
        }
        return {
          ...base, status: 'ok', resolvedModel: output.model, ...lineResult(facts, first),
          text: JSON.stringify(facts), metrics,
        };
      } catch {
        if (signal?.aborted) return failure('aborted', 'aborted');
        return controller.signal.aborted ? failure('upstream_timeout', 'timeout') : failure('upstream_transport');
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener('abort', abort);
      }
    },
  });
}
