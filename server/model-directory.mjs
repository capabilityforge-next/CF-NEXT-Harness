import { runWithDeadline } from '../web/core/provider.mjs';
import { getModelChoice, getModelProvider } from '../web/engine/model-session-protocol.mjs';
import { ONLINE_LIMITS, onlineFocusPreview, readFocusNumber } from '../web/engine/online-protocol.mjs';
import { billingMismatch, unexpectedReasoning } from './upstream-checks.mjs';
import { boundedJson } from './upstream-json.mjs';

const MAX_DIRECTORY_BYTES = 2 * 1024 * 1024;
const MAX_MODELS = 2_000;
const failure = (status) => ({ status });

function pinnedTextChoices(catalog, provider) {
  if (!Array.isArray(catalog?.data) || catalog.data.length > MAX_MODELS) return null;
  const ids = new Set(catalog.data.map(row => row?.id).filter(id => typeof id === 'string'));
  return provider.models.filter(({ model }) => ids.has(model)).map(({ model }) => model);
}

export function createModelDirectoryAdapter({ fetchImpl, timeoutMs = 8_000 } = {}) {
  if (typeof fetchImpl !== 'function') throw new TypeError('Model directory requires an explicit transport');

  async function send(endpoint, apiKey, { body, signal } = {}) {
    if (typeof apiKey !== 'string' || !/^[!-~]{1,4096}$/u.test(apiKey)) return failure('invalid');
    const result = await runWithDeadline(async requestSignal => {
      const headers = { Authorization: 'Bearer ' + apiKey, Accept: 'application/json' };
      if (body) headers['Content-Type'] = 'application/json';
      const response = await fetchImpl(endpoint, {
        method: body ? 'POST' : 'GET', headers, ...(body ? { body } : {}),
        cache: 'no-store', redirect: 'error', credentials: 'omit', signal: requestSignal,
      });
      if (!response.ok || response.redirected || (response.url && response.url !== endpoint)) {
        void response.body?.cancel().catch(() => {});
        if (response.redirected || (response.url && response.url !== endpoint) ||
            (response.status >= 300 && response.status < 400)) return failure('unavailable');
        if (response.status === 401 || response.status === 403) return failure('rejected');
        if (response.status === 429) return failure('busy');
        return failure('unavailable');
      }
      const value = await boundedJson(response, body ? undefined : MAX_DIRECTORY_BYTES);
      return value && !value.error ? { status: 'ok', value } : failure('invalid');
    }, { signal, timeoutMs });
    if (result.status === 'ok') return result;
    return failure(['invalid', 'rejected', 'busy', 'timeout'].includes(result.status) ? result.status : 'unavailable');
  }

  return Object.freeze({
    async catalog(providerId, apiKey, { signal } = {}) {
      const provider = getModelProvider(providerId);
      if (!provider) return failure('invalid');
      const result = await send(provider.directory, apiKey, { signal });
      if (result.status !== 'ok') return result;
      // The in-app simulation confirms the pinned models are present in the directory.
      const models = pinnedTextChoices(result.value, provider);
      if (models === null) return failure('invalid');
      return models.length ? { status: 'ok', models, recommended: models[0] } : failure('empty');
    },

    async focus(providerId, model, apiKey, packet, { signal } = {}) {
      const selected = getModelChoice(providerId, model);
      const { name, ...descriptor } = selected ?? {};
      const preview = selected && onlineFocusPreview(descriptor, packet);
      if (!preview || Buffer.byteLength(preview.body) > ONLINE_LIMITS.requestBytes) return failure('invalid');
      const result = await send(preview.endpoint, apiKey, { body: preview.body, signal });
      if (result.status !== 'ok') return result;
      const output = result.value;
      const choice = Array.isArray(output.choices) && output.choices.length === 1 ? output.choices[0] : null;
      const message = choice?.message;
      const usage = output.usage;
      if (!descriptor.resolvedModels.includes(output.model) || choice?.finish_reason !== 'stop' ||
          message?.role !== 'assistant' || unexpectedReasoning(descriptor, message) || message.refusal || message.tool_calls?.length ||
          message.server_tool_calls?.length || !Number.isSafeInteger(usage?.prompt_tokens) ||
          usage.prompt_tokens < 0 || usage.prompt_tokens > ONLINE_LIMITS.promptTokens ||
          !Number.isSafeInteger(usage.completion_tokens) || usage.completion_tokens < 0 ||
          usage.completion_tokens > descriptor.maxTokens ||
          billingMismatch(descriptor, output, { requireProvider: true }) ||
          (descriptor.costField === 'reported' && (!Number.isFinite(usage.cost) || usage.cost < 0 ||
            usage.cost > (usage.prompt_tokens * descriptor.promptPerMillionUsd +
              usage.completion_tokens * descriptor.outputPerMillionUsd) / 1e6 + 1e-8))) return failure('invalid');
      const focus = readFocusNumber(message.content, packet.options.length);
      return focus === null ? failure('invalid') : { status: 'ok', focus };
    },
  });
}
