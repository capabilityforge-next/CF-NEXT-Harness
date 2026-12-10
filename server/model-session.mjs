import { randomBytes } from 'node:crypto';
import { exactKeys } from '../web/engine/protocol.mjs';
import {
  demoKey, demoKeyKind, getModelProvider, MODEL_PROVIDERS, MODEL_SESSION_ERRORS, MODEL_SESSION_VERSION,
} from '../web/engine/model-session-protocol.mjs';
import { validFocusPacket } from '../web/engine/online-protocol.mjs';
import { createModelDirectoryAdapter } from './model-directory.mjs';

const LEASE_TIME = 20 * 60 * 1000;
const LEASE_LIMIT = 32;
const FOCUS_LIMIT = 12;

function fixtureResponse(value, status = 200) {
  return new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } });
}

// Directory and chat endpoints of the simulated services, all on reserved `.invalid` hosts.
const FIXTURE_ROUTES = Object.freeze(Object.fromEntries(Object.entries(MODEL_PROVIDERS).flatMap(([id, provider]) => [
  [provider.directory, [id, 'GET']],
  ...provider.models.map(({ endpoint }) => [endpoint, [id, 'POST']]),
])));

/** Local synthetic transport answers OpenAI-style shapes without making any network request. */
export async function fixtureModelFetch(endpoint, { method, headers, body }) {
  const route = Object.hasOwn(FIXTURE_ROUTES, endpoint) ? FIXTURE_ROUTES[endpoint] : undefined;
  if (!route || route[1] !== method) return fixtureResponse({}, 404);
  const [providerId] = route;
  const kind = demoKeyKind(providerId, headers.Authorization?.slice('Bearer '.length));
  if (!kind || kind === 'rejected') return fixtureResponse({}, 401);
  if (kind === 'busy') return fixtureResponse({}, 429);
  const provider = getModelProvider(providerId);
  if (method === 'GET') {
    // Return a mismatched row ahead of eligible ones, and reverse the eligible directory order.
    const data = [{ id: 'cfnext-other-text-model', supported_endpoint_types: ['openai'] }];
    if (kind !== 'empty') for (const { model } of [...provider.models].reverse()) {
      data.push({ id: model, supported_endpoint_types: ['openai'] });
    }
    return fixtureResponse({ object: 'list', data });
  }
  const request = JSON.parse(body);
  if (kind !== 'connect' || !provider.models.some(({ model }) => model === request.model)) {
    return fixtureResponse({}, 404);
  }
  const { intent, cards } = JSON.parse(request.messages[1].content);
  const requested = { method: 'The underlying method or rule', result: 'A checked result or worked step',
    example: 'A teaching example' }[intent];
  const focus = cards.find(({ caption }) => caption === requested)?.number ?? 0;
  const descriptor = provider.models.find(({ model }) => model === request.model);
  return fixtureResponse({
    model: request.model, provider: descriptor.checks.upstreamProvider,
    choices: [{ message: { role: 'assistant', content: JSON.stringify({ focus }) }, finish_reason: 'stop' }],
    usage: { prompt_tokens: 42, completion_tokens: 6, ...(descriptor.costField === 'reported' ? { cost: 0 } : {}) },
  });
}

export function createModelSession({ transport = fixtureModelFetch, now = Date.now, timeoutMs } = {}) {
  const bridge = createModelDirectoryAdapter({ fetchImpl: transport, timeoutMs });
  const leases = new Map();
  const response = (status, payload = {}) => ({ version: MODEL_SESSION_VERSION, mode: 'simulation', status, ...payload });
  const fail = (result) => response(MODEL_SESSION_ERRORS.includes(result.status) ? result.status : 'unavailable');

  return async function modelSession(body, { signal } = {}) {
    if (body?.op === 'connect') {
      if (!exactKeys(body, ['op', 'providerId', 'key']) || !demoKeyKind(body.providerId, body.key)) {
        return response('invalid');
      }
      for (const [id, record] of leases) if (record.expires <= now()) leases.delete(id);
      if (leases.size >= LEASE_LIMIT) return response('busy');
      const result = await bridge.catalog(body.providerId, body.key, { signal });
      if (result.status !== 'ok') return fail(result);
      if (signal?.aborted) return response('unavailable');
      if (leases.size >= LEASE_LIMIT) return response('busy');
      const session = randomBytes(24).toString('base64url');
      leases.set(session, {
        providerId: body.providerId, models: result.models,
        expires: now() + LEASE_TIME, left: FOCUS_LIMIT, running: false,
      });
      return response('ok', { session, providerId: body.providerId, models: result.models, recommended: result.recommended });
    }
    if (!/^[A-Za-z0-9_-]{32}$/u.test(typeof body?.session === 'string' ? body.session : '')) return response('invalid');
    const lease = leases.get(body.session);
    if (!lease || lease.expires <= now()) {
      leases.delete(body.session);
      return response('expired');
    }
    if (body.op === 'disconnect' && exactKeys(body, ['op', 'session'])) {
      leases.delete(body.session);
      return response('ok');
    }
    if (body.op !== 'focus' || !exactKeys(body, ['op', 'session', 'providerId', 'model', 'packet']) ||
        lease.providerId !== body.providerId || !lease.models.includes(body.model) || !validFocusPacket(body.packet)) {
      return response('invalid');
    }
    if (lease.running) return response('busy');
    if (lease.left === 0) return response('limit');
    lease.left -= 1;
    lease.running = true;
    try {
      const result = await bridge.focus(body.providerId, body.model, demoKey(lease.providerId), body.packet, { signal });
      if (leases.get(body.session) !== lease) return response('expired');
      if (result.status !== 'ok') return fail(result);
      return response(result.focus ? 'ok' : 'no_match', {
        focus: result.focus, providerId: lease.providerId, model: body.model, left: lease.left,
      });
    } finally {
      lease.running = false;
    }
  };
}
