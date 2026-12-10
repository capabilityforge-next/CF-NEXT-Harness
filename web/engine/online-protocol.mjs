import { findTopic, getSkill } from '../skills/index.mjs';
import { exactKeys } from './protocol.mjs';

export const ONLINE_FOCUS_VERSION = 'cfnext.online-focus.v1';
export const ONLINE_FOCUS_PATH = '/api/tutor/focus';
export const ONLINE_CONSENT_HEADER = 'X-CF-Next-Online-Consent';
export const ONLINE_INTENTS = Object.freeze(['method', 'result', 'example']);
export const ONLINE_CONSENTS = Object.freeze(['adult', 'demo']);
export const ONLINE_STATES = Object.freeze([
  'ok', 'no_match', 'unavailable', 'consent_required', 'stale', 'aborted',
  'timeout', 'invalid', 'error', 'budget', 'busy',
]);
export const ONLINE_REASONS = Object.freeze([
  'aborted', 'budget_exhausted', 'busy', 'consent_required', 'not_configured',
  'invalid_input', 'invalid_response', 'network_error', 'preview_changed', 'stale',
  'upstream_authentication', 'upstream_billing_or_credit', 'upstream_rate_limited',
  'upstream_route_unavailable', 'upstream_request_failed', 'upstream_redirect_blocked',
  'upstream_token_budget_exceeded', 'upstream_billing_mismatch', 'upstream_truncated_completion',
  'upstream_transport', 'upstream_unverified_usage', 'timeout',
]);

const OPTIONS = Object.freeze({
  method: 'The underlying method or rule',
  result: 'A checked result or worked step',
  example: 'A teaching example',
  detail: 'Further supporting detail',
});
const SYSTEM = 'Choose one public teaching card to show first. Use the requested reading focus, topic, and card captions.'
  + ' Method means reasoning or rule. Result means a worked step or checked outcome. Example means an illustration.'
  + ' The only valid response is a JSON object such as {"focus":1}. Use a listed number, or 0 if no card fits.';
const CAPTURE_SCHEMA = Object.freeze({
  type: 'json_schema',
  json_schema: {
    name: 'cfnext_online_focus',
    strict: true,
    schema: {
      type: 'object',
      properties: { focus: { type: 'integer', minimum: 0, maximum: 6 } },
      required: ['focus'],
      additionalProperties: false,
    },
  },
});

export const ONLINE_LIMITS = Object.freeze({
  promptTokens: 4_000, requestBytes: 2_000, responseChars: 160, maxRequests: 16, maxUsd: 0.04, maxProviders: 8,
});

export const PROVIDER_RETENTIONS = Object.freeze(['provider-policy', 'may-retain-and-train']);
export const PROVIDER_RESPONSE_FORMATS = Object.freeze(['json_object', 'json_schema', 'none']);
export const PROVIDER_COST_FIELDS = Object.freeze(['estimated', 'reported']);
export const PROVIDER_LOCALES = Object.freeze(['en', 'es', 'zh-Hans', 'zh-Hant', 'ja', 'ko']);
const DESCRIPTOR_KEYS = Object.freeze([
  'id', 'label', 'endpoint', 'model', 'route', 'retention', 'resolvedModels', 'promptPerMillionUsd',
  'outputPerMillionUsd', 'maxTokens', 'responseFormat', 'requestExtras', 'headers', 'costField', 'checks', 'disclosure',
]);
const CHECK_KEYS = Object.freeze(['upstreamProvider', 'rejectByok', 'rejectReasoningContent', 'rejectResponseHeaders']);
const RESERVED_BODY_KEYS = Object.freeze(['model', 'messages', 'max_tokens', 'stream', 'response_format']);
const RESERVED_HEADERS = Object.freeze(['authorization', 'content-type', 'accept', 'content-length', 'host', 'cookie']);
const ID = /^[a-z][a-z0-9-]{0,31}$/u;
const NAME = /^[\x20-\x7e]{1,128}$/u;
const HEADER_NAME = /^[A-Za-z0-9-]{1,64}$/u;
const HEADER_VALUE = /^[\x20-\x7e]{0,256}$/u;
const MAX_EXTRAS_BYTES = 1_024;

function plain(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype;
}

function text(value, limit = 128) {
  return typeof value === 'string' && value.trim() === value && value.length > 0 && value.length <= limit;
}

function price(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1_000;
}

function exactHttps(value) {
  if (typeof value !== 'string' || value.length > 512) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.hash && url.href === value;
  } catch {
    return false;
  }
}

function jsonData(value, depth = 0) {
  if (depth > 6) return false;
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return value.length <= 32 && value.every((item) => jsonData(item, depth + 1));
  return plain(value) && Object.keys(value).length <= 32 &&
    Object.values(value).every((item) => jsonData(item, depth + 1));
}

function validChecks(checks) {
  if (!plain(checks) || !Object.keys(checks).every((key) => CHECK_KEYS.includes(key))) return false;
  const { upstreamProvider, rejectByok, rejectReasoningContent, rejectResponseHeaders } = checks;
  return (upstreamProvider === undefined || (text(upstreamProvider, 64) && NAME.test(upstreamProvider))) &&
    [rejectByok, rejectReasoningContent].every((flag) => flag === undefined || typeof flag === 'boolean') &&
    (rejectResponseHeaders === undefined || (Array.isArray(rejectResponseHeaders) && rejectResponseHeaders.length <= 8 &&
      rejectResponseHeaders.every((name) => typeof name === 'string' && HEADER_NAME.test(name))));
}

/**
 * A provider descriptor is operator configuration. The server reads it from the
 * deployment's provider file and the browser receives the same public fields, so
 * both sides build the identical request preview from it. Credentials never appear here.
 */
export function validProviderDescriptor(provider) {
  if (!plain(provider) || !Object.keys(provider).every((key) => DESCRIPTOR_KEYS.includes(key))) return false;
  const {
    id, label, endpoint, model, route, retention, resolvedModels, promptPerMillionUsd, outputPerMillionUsd, maxTokens,
    responseFormat, requestExtras, headers, costField, checks, disclosure,
  } = provider;
  if (!ID.test(id ?? '') || !text(label, 40) || !exactHttps(endpoint) || !text(model) || !NAME.test(model) ||
      !text(route, 64) || !NAME.test(route) || !PROVIDER_RETENTIONS.includes(retention) ||
      !Array.isArray(resolvedModels) || resolvedModels.length < 1 || resolvedModels.length > 8 ||
      !resolvedModels.every((name) => text(name) && NAME.test(name) && name === name.toLowerCase()) ||
      !price(promptPerMillionUsd) || !price(outputPerMillionUsd) ||
      !Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > 4_000 ||
      !PROVIDER_RESPONSE_FORMATS.includes(responseFormat) || !PROVIDER_COST_FIELDS.includes(costField)) return false;
  if (!plain(requestExtras) || !jsonData(requestExtras) ||
      RESERVED_BODY_KEYS.some((key) => Object.hasOwn(requestExtras, key)) ||
      new TextEncoder().encode(JSON.stringify(requestExtras)).length > MAX_EXTRAS_BYTES) return false;
  if (!plain(headers) || Object.keys(headers).length > 8 || !Object.entries(headers).every(([name, value]) =>
    HEADER_NAME.test(name) && !RESERVED_HEADERS.includes(name.toLowerCase()) &&
    typeof value === 'string' && HEADER_VALUE.test(value))) return false;
  if (!validChecks(checks)) return false;
  if (disclosure !== undefined && (!plain(disclosure) || !Object.keys(disclosure).length ||
      !Object.entries(disclosure).every(([locale, line]) => PROVIDER_LOCALES.includes(locale) && text(line, 240)))) return false;
  return maximumFocusUsd(provider) <= ONLINE_LIMITS.maxUsd;
}

/** A frozen copy holding only descriptor fields, for sharing between server and browser. */
export function publicDescriptor(provider) {
  if (!validProviderDescriptor(provider)) return null;
  return JSON.parse(JSON.stringify(provider), (key, value) => (value && typeof value === 'object' ? Object.freeze(value) : value));
}

export function maximumFocusUsd(provider) {
  return (ONLINE_LIMITS.promptTokens * provider.promptPerMillionUsd + provider.maxTokens * provider.outputPerMillionUsd) / 1e6;
}

export function validFocusPacket(packet) {
  if (!exactKeys(packet, ['skillId', 'topicId', 'phase', 'intent', 'options']) ||
      typeof packet.skillId !== 'string' || typeof packet.topicId !== 'string' ||
      !['explain', 'followup'].includes(packet.phase) || !ONLINE_INTENTS.includes(packet.intent) ||
      !Array.isArray(packet.options) || packet.options.length < 2 || packet.options.length > 6 ||
      packet.options[0] !== 'method' ||
      !packet.options.every((option) => typeof option === 'string' && Object.hasOwn(OPTIONS, option))) return false;
  const skill = getSkill(packet.skillId);
  return Boolean(skill && findTopic(skill, packet.topicId));
}

/** Browser preview and server send share this canonical JSON string. */
export function onlineFocusPreview(provider, packet) {
  if (!validProviderDescriptor(provider) || !validFocusPacket(packet)) return null;
  const cards = packet.options.map((kind, index) => ({ number: index + 1, caption: OPTIONS[kind] }));
  const body = {
    model: provider.model,
    messages: [
      { role: 'system', content: SYSTEM },
      { role: 'user', content: JSON.stringify({
        subject: packet.skillId, topic: packet.topicId, phase: packet.phase, intent: packet.intent, cards,
      }) },
    ],
    max_tokens: provider.maxTokens,
    stream: false,
  };
  if (provider.responseFormat === 'json_object') body.response_format = { type: 'json_object' };
  else if (provider.responseFormat === 'json_schema') body.response_format = CAPTURE_SCHEMA;
  Object.assign(body, provider.requestExtras);
  return { endpoint: provider.endpoint, body: JSON.stringify(body) };
}

export function readFocusNumber(content, optionsLength) {
  if (typeof content !== 'string' || content.length > ONLINE_LIMITS.responseChars) return null;
  try {
    const value = JSON.parse(content);
    return exactKeys(value, ['focus']) && Number.isInteger(value.focus) &&
      value.focus >= 0 && value.focus <= optionsLength ? value.focus : null;
  } catch {
    return null;
  }
}
