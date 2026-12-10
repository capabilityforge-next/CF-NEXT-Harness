import {
  exactKeys, mockStatus, PROVIDER_VERSION, SYNTHETIC_PATH, TUTOR_PATH, unavailableStatus,
} from '../web/engine/protocol.mjs';
import { ONLINE_CONSENT_HEADER, ONLINE_FOCUS_PATH, ONLINE_FOCUS_VERSION } from '../web/engine/online-protocol.mjs';
import { createSyntheticLineAdapter } from './synthetic-line.mjs';
import { SYNTHETIC_STEPS } from './line-fixtures.mjs';
import { createOnlineFocusService } from './online-focus.mjs';
import { MODEL_SESSION_HEADER, MODEL_SESSION_PATH, MODEL_SESSION_VERSION } from '../web/engine/model-session-protocol.mjs';
import { createModelSession } from './model-session.mjs';

const LOOPBACK_ADDRESSES = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const HOST = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/iu;
const MAX_BODY_BYTES = 512;
const BODY_TIMEOUT_MS = 2000;

function send(res, statusCode, value) {
  if (res.destroyed || res.writableEnded) return;
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, private',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(value));
}

function acceptableTransport(req) {
  return LOOPBACK_ADDRESSES.has(req.socket.remoteAddress) && HOST.test(req.headers.host ?? '')
    && !Object.keys(req.headers).some(key => key === 'forwarded' || key.startsWith('x-forwarded-'));
}

function operatorRequest(req) {
  return acceptableTransport(req) && !Object.keys(req.headers).some(key =>
    ['origin', 'referer', 'cookie', 'authorization'].includes(key) || key.startsWith('sec-fetch-'));
}

function sameOriginRequest(req) {
  if (!acceptableTransport(req)) return false;
  const origin = req.headers.origin;
  if (!origin) return req.headers['sec-fetch-site'] !== 'cross-site';
  const protocol = req.socket.encrypted ? 'https://' : 'http://';
  return origin === protocol + req.headers.host;
}

function permittedOnlineBrowser(req, trustedOrigin) {
  if (!acceptableTransport(req) || req.headers.authorization || req.headers.cookie) return false;
  const source = req.headers.origin;
  const site = req.headers['sec-fetch-site'];
  const protocol = req.socket.encrypted ? 'https://' : 'http://';
  const matching = source && (source === protocol + req.headers.host || source === trustedOrigin);
  if (req.method === 'GET') return (!source || matching) && (!site || ['same-origin', 'none'].includes(site));
  return matching && (!site || site === 'same-origin') &&
    req.headers[ONLINE_CONSENT_HEADER.toLowerCase()] === ONLINE_FOCUS_VERSION;
}

async function incomingJson(req) {
  const declaredLength = req.headers['content-length'];
  if (!req.headers['content-type']?.match(/^application\/json(?:\s*;|$)/iu)
    || (declaredLength !== undefined && (!/^[0-9]+$/u.test(declaredLength) || Number(declaredLength) > MAX_BODY_BYTES))) {
    return null;
  }
  return new Promise(resolve => {
    const chunks = [];
    let size = 0;
    const end = () => {
      try {
        const decoded = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
        finish(JSON.parse(decoded));
      } catch {
        stop();
      }
    };
    const data = chunk => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) stop();
      else chunks.push(chunk);
    };
    const stop = () => finish(null);
    const timer = setTimeout(stop, BODY_TIMEOUT_MS);
    function finish(value) {
      clearTimeout(timer);
      req.removeListener('data', data);
      req.removeListener('end', end);
      req.removeListener('aborted', stop);
      req.removeListener('error', stop);
      resolve(value);
    }
    req.on('data', data);
    req.once('end', end);
    req.once('aborted', stop);
    req.once('error', stop);
  });
}

/** Handles only tutor routes. The live transport requires deliberate loopback CLI operation. */
export function createTutorHandler({
  mode = 'disabled', allowSyntheticLive = false, syntheticProvider, fetchImpl, timeoutMs, onlineOptions, modelOptions,
} = {}) {
  if (!['disabled', 'mock', 'synthetic', 'online'].includes(mode)) throw new TypeError('Invalid CF NEXT tutor mode');
  const online = mode === 'online' ? createOnlineFocusService(onlineOptions) : null;
  const modelSession = createModelSession(modelOptions);
  let live = null;
  if (mode === 'synthetic' && allowSyntheticLive === true) {
    // `syntheticProvider` is one `{ descriptor, apiKey }` row from the provider configuration.
    live = createSyntheticLineAdapter({
      provider: syntheticProvider?.descriptor, apiKey: syntheticProvider?.apiKey, fetchImpl, timeoutMs,
    });
  }
  const status = mode === 'mock' ? mockStatus()
    : unavailableStatus(mode, mode === 'synthetic' ? 'synthetic_validation_only' : 'disabled');
  if (mode === 'synthetic' && syntheticProvider?.descriptor?.id) status.syntheticBackend = syntheticProvider.descriptor.id;
  let attempts = 0;
  let inFlight = false;
  let prior = null;

  function reject(req, res, httpStatus, reason) {
    req.resume();
    send(res, httpStatus, { ...status, status: 'unavailable', reason });
  }

  async function handleOnlineFocus(req, res) {
    const unavailable = { version: ONLINE_FOCUS_VERSION, status: 'unavailable', mode: 'disabled', reason: 'not_configured' };
    const rejectFocus = (code, status, reason) => {
      req.resume();
      send(res, code, { version: ONLINE_FOCUS_VERSION, status, reason });
    };
    if (req.url !== ONLINE_FOCUS_PATH) return rejectFocus(400, 'invalid', 'invalid_input');
    if (!['GET', 'POST'].includes(req.method)) {
      res.setHeader('Allow', 'GET, POST');
      return rejectFocus(405, 'invalid', 'invalid_input');
    }
    if (!permittedOnlineBrowser(req, online?.trustedOrigin)) return rejectFocus(403, 'consent_required', 'consent_required');
    if (req.method === 'GET') {
      return send(res, 200, online?.availability() ?? { ...unavailable, providers: [], budget: null });
    }
    if (!online) {
      req.resume();
      return send(res, 503, unavailable);
    }
    const body = await incomingJson(req);
    if (!body) return rejectFocus(400, 'invalid', 'invalid_input');
    if (req.aborted || res.destroyed) return;
    const controller = new AbortController();
    const abort = () => controller.abort();
    res.once('close', abort);
    try {
      const result = await online.select(body, { signal: controller.signal });
      const codes = {
        ok: 200, no_match: 200, unavailable: 503, consent_required: 403, stale: 409,
        aborted: 503, timeout: 504, invalid: 400, error: 502, budget: 429, busy: 409,
      };
      send(res, codes[result.status] ?? 502, result);
    } finally {
      res.removeListener('close', abort);
    }
  }

  async function handleModelSession(req, res) {
    const invalid = { version: MODEL_SESSION_VERSION, mode: 'simulation', status: 'invalid' };
    if (req.method !== 'POST' || req.url !== MODEL_SESSION_PATH) {
      req.resume();
      return send(res, req.method === 'POST' ? 400 : 405, invalid);
    }
    if (!sameOriginRequest(req) || !req.headers.origin || req.headers.cookie || req.headers.authorization ||
        req.headers[MODEL_SESSION_HEADER.toLowerCase()] !== MODEL_SESSION_VERSION) {
      req.resume();
      return send(res, 403, invalid);
    }
    const body = await incomingJson(req);
    if (!body) return send(res, 400, invalid);
    if (req.aborted || res.destroyed) return;
    const controller = new AbortController();
    const abort = () => controller.abort();
    res.once('close', abort);
    try {
      const result = await modelSession(body, { signal: controller.signal });
      const codes = { ok: 200, no_match: 200, invalid: 400, rejected: 401, empty: 422,
        busy: 429, timeout: 504, unavailable: 503, expired: 410, limit: 429 };
      send(res, codes[result.status] ?? 502, result);
    } finally {
      res.removeListener('close', abort);
    }
  }

  return async function tutor(req, res) {
    const path = (req.url ?? '').split('?', 1)[0];
    if (path === MODEL_SESSION_PATH) {
      await handleModelSession(req, res);
      return true;
    }
    if (path === ONLINE_FOCUS_PATH) {
      await handleOnlineFocus(req, res);
      return true;
    }
    if (path !== TUTOR_PATH && path !== SYNTHETIC_PATH) return false;
    if (req.url !== path) {
      reject(req, res, 400, 'query_parameters_not_allowed');
      return true;
    }
    if (path === TUTOR_PATH && req.method === 'GET') {
      send(res, 200, status);
      return true;
    }

    if (req.method !== 'POST') {
      res.setHeader('Allow', path === SYNTHETIC_PATH ? 'POST' : 'GET, POST');
      reject(req, res, 405, 'method_not_allowed');
      return true;
    }
    if (path === TUTOR_PATH) {
      if (mode !== 'mock') {
        reject(req, res, 503, status.reason);
      } else if (!sameOriginRequest(req)) {
        reject(req, res, 403, 'same_origin_required');
      } else {
        const body = await incomingJson(req);
        if (!exactKeys(body, ['version']) || body.version !== PROVIDER_VERSION) {
          reject(req, res, 400, 'invalid_mock_envelope');
        } else {
          send(res, 200, { ...status, text: '{"focus":1}' });
        }
      }
      return true;
    }

    if (!live) {
      reject(req, res, 503, 'synthetic_validation_disabled');
      return true;
    }
    if (!operatorRequest(req)) {
      reject(req, res, 403, 'loopback_cli_required');
      return true;
    }
    const body = await incomingJson(req);
    if (!exactKeys(body, ['version', 'fixtureId']) || body.version !== PROVIDER_VERSION
      || !SYNTHETIC_STEPS.includes(body.fixtureId)) {
      reject(req, res, 400, 'invalid_synthetic_envelope');
      return true;
    }
    if (req.aborted || res.destroyed) return true;
    if (inFlight || attempts >= 2 || body.fixtureId !== SYNTHETIC_STEPS[attempts] || (attempts === 1 && !prior)) {
      reject(req, res, 409, 'synthetic_sequence_unavailable');
      return true;
    }

    attempts += 1;
    inFlight = true;
    const controller = new AbortController();
    const abort = () => controller.abort();
    res.once('close', abort);
    try {
      const result = await live.run(body.fixtureId, prior, { signal: controller.signal });
      if (attempts === 1 && result.status === 'ok') prior = { scene: result.scene, valueY: result.valueY };
      if (attempts === 2) prior = null;
      send(res, result.status === 'ok' ? 200 : result.status === 'timeout' ? 504 : 502, result);
    } finally {
      inFlight = false;
      res.removeListener('close', abort);
    }
    return true;
  };
}
