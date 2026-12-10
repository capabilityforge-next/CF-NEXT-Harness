import { runWithDeadline } from '../core/provider.mjs';
import {
  demoKeyKind, getModelChoice, getModelProvider, MODEL_SESSION_ERRORS, MODEL_SESSION_HEADER, MODEL_SESSION_PATH,
  MODEL_SESSION_VERSION,
} from './model-session-protocol.mjs';

const lifeMs = 20 * 60 * 1000;
const failure = (status) => ({ status });

export function createModelSessionClient({ fetchImpl = globalThis.fetch, timeoutMs = 10_000 } = {}) {
  let current = null;
  let activeRequest = 0;

  async function post(body, signal) {
    const result = await runWithDeadline(async requestSignal => {
      const response = await fetchImpl(MODEL_SESSION_PATH, {
        method: 'POST', credentials: 'omit', redirect: 'error', cache: 'no-store', signal: requestSignal,
        headers: { 'Content-Type': 'application/json', [MODEL_SESSION_HEADER]: MODEL_SESSION_VERSION },
        body: JSON.stringify(body),
      });
      if (response.redirected || !/^application\/json(?:\s*;|$)/iu.test(response.headers.get('content-type') ?? '')) {
        return { ...failure('unavailable'), receiptUnknown: true };
      }
      const value = await response.json();
      if (value?.version !== MODEL_SESSION_VERSION || value.mode !== 'simulation' ||
          response.ok !== ['ok', 'no_match'].includes(value.status)) return failure('invalid');
      return response.ok ? value : failure(MODEL_SESSION_ERRORS.includes(value.status) ? value.status : 'unavailable');
    }, { signal, timeoutMs });
    return result.version === MODEL_SESSION_VERSION || MODEL_SESSION_ERRORS.includes(result.status)
      ? result : { ...failure('unavailable'), receiptUnknown: true };
  }

  function forget({ notify = false } = {}) {
    activeRequest += 1;
    const before = current;
    current = null;
    if (notify && before) void post({ op: 'disconnect', session: before.session });
  }

  function getState() {
    if (current && current.expires <= Date.now()) forget();
    if (!current) return null;
    const { providerId, model, recommended, models, remaining } = current;
    return { providerId, model, recommended, models: [...models], remaining };
  }

  return Object.freeze({
    forget, getState,
    async connect(providerId, key, override, { signal } = {}) {
      if (!demoKeyKind(providerId, key)) return failure('invalid');
      forget({ notify: true });
      const request = activeRequest;
      const result = await post({ op: 'connect', providerId, key }, signal);
      if (request !== activeRequest || signal?.aborted) return failure('unavailable');
      if (result.status !== 'ok') return result;
      const { session, models, recommended } = result;
      if (result.providerId !== providerId || typeof session !== 'string' || !/^[A-Za-z0-9_-]{32}$/u.test(session) ||
          !Array.isArray(models) || !models.length || models.length > getModelProvider(providerId).models.length ||
          models.some(id => !getModelChoice(providerId, id)) || new Set(models).size !== models.length ||
          recommended !== models[0]) return failure('invalid');
      current = { session, providerId, models, recommended, model: models.includes(override) ? override : recommended,
        expires: Date.now() + lifeMs, remaining: 12 };
      return { status: 'ok' };
    },
    setModel(model) {
      if (!getState() || !current.models.includes(model)) return false;
      current.model = model;
      return true;
    },
    async select(plan, { signal } = {}) {
      if (!getState() || plan.providerId !== current.providerId || plan.model !== current.model) return failure('stale');
      const before = current;
      const response = await post({
        op: 'focus', session: before.session, providerId: plan.providerId, model: plan.model, packet: plan.packet,
      }, signal);
      if (current !== before || current.model !== plan.model || signal?.aborted) return failure('stale');
      if (response.status === 'expired') {
        forget();
        return failure('unavailable');
      }
      if (response.status === 'limit') before.remaining = 0;
      if (!['ok', 'no_match'].includes(response.status)) return response;
      if (response.providerId !== plan.providerId || response.model !== plan.model ||
          !Number.isSafeInteger(response.left) || response.left < 0 || response.left >= before.remaining ||
          !Number.isInteger(response.focus) || response.focus < 0 || response.focus > plan.packet.options.length ||
          (response.focus === 0) !== (response.status === 'no_match')) return failure('invalid');
      before.remaining = response.left;
      return { ...response, mode: 'contract' };
    },
  });
}

export function combineModelProviders(session, legacy) {
  // Explicitly select the connected provider. An errored session call never retries on the legacy transport.
  return Object.freeze({
    resolveProvider(providerId) {
      const active = session.getState();
      if (active) {
        if (active.providerId !== providerId) return null;
        const { name, ...descriptor } = getModelChoice(active.providerId, active.model);
        return { descriptor, session: true };
      }
      const descriptor = legacy.describe?.(providerId);
      return descriptor ? { descriptor, session: false } : null;
    },
    async availability(options) {
      const active = session.getState();
      if (!active) return legacy.availability(options);
      const descriptor = getModelChoice(active.providerId, active.model);
      return { mode: 'contract', session: true, status: 'ok',
        providers: [{ id: descriptor.id, label: descriptor.label, model: descriptor.name }],
        budget: { remainingRequests: active.remaining } };
    },
    select(plan, options) {
      if (plan.session) return session.select(plan, options);
      if (session.getState()) return failure('stale');
      return legacy.select(plan, options);
    },
  });
}
