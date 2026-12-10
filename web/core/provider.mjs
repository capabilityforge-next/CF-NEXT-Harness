export const PROVIDER_VERSION = 'cfnext.provider.v1';
export const PROPOSAL_VERSION = 'cfnext.tutor-proposal.v1';
export const REQUEST_LIMITS = Object.freeze({ messages: 10, characters: 7_000, maxTokens: 384 });
export const PROVIDER_STATES = Object.freeze([
  'ok', 'unavailable', 'unsupported', 'aborted', 'busy', 'timeout', 'error', 'invalid',
]);
const REQUEST_KEYS = ['version', 'messages', 'maxTokens', 'context'];
const CONTEXT_KEYS = ['proposalVersion', 'skillId', 'skillVersion', 'knowledgeVersion', 'topicId', 'phase', 'ageBand'];
const PROVIDER_REASONS = new Set([
  'aborted', 'disabled', 'gateway_error', 'http_503', 'invalid_provider_request', 'invalid_response',
  'mock_contract_unavailable', 'network_error', 'synthetic_validation_only', 'timeout',
]);

export function plainObject(value) {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export function textValue(value, limit = 1_600) {
  return typeof value === 'string'
    ? value.normalize('NFC').replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/gu, '').trim().slice(0, limit)
    : '';
}

export function providerState(result) {
  const status = PROVIDER_STATES.includes(result?.status) ? result.status : 'error';
  const reason = PROVIDER_REASONS.has(result?.reason) ? result.reason : null;
  return {
    status,
    available: status === 'ok' && result.prepared !== false && result.available !== false,
    model: textValue(result?.model, 120),
    backend: textValue(result?.backend, 50),
    metrics: safeMetrics(result?.metrics),
    reason,
    notice: reason ?? '',
  };
}

export function safeMetrics(value) {
  if (!plainObject(value)) return null;
  const entries = Object.entries(value).filter(([key, metric]) =>
    /^[a-z][a-zA-Z0-9_]{0,29}$/u.test(key) && Number.isFinite(metric) && metric >= 0,
  ).slice(0, 12);
  return Object.fromEntries(entries);
}

export function validProviderRequest(request) {
  return plainObject(request) && request.version === PROVIDER_VERSION &&
    Object.keys(request).every((key) => REQUEST_KEYS.includes(key)) &&
    (!Object.hasOwn(request, 'context') || (plainObject(request.context) &&
      Object.entries(request.context).every(([key, value]) => CONTEXT_KEYS.includes(key) &&
        (value === null || (typeof value === 'string' && value.length <= 100))))) &&
    Number.isInteger(request.maxTokens) && request.maxTokens >= 1 &&
    request.maxTokens <= REQUEST_LIMITS.maxTokens &&
    Array.isArray(request.messages) && request.messages.length >= 1 &&
    request.messages.length <= REQUEST_LIMITS.messages &&
    request.messages.every((message) =>
      plainObject(message) && ['system', 'user', 'assistant'].includes(message.role) &&
      Object.keys(message).every((key) => key === 'role' || key === 'content') &&
      typeof message.content === 'string' && textValue(message.content, REQUEST_LIMITS.characters).length > 0,
    ) &&
    request.messages.reduce((total, { content }) => total + content.length, 0) <= REQUEST_LIMITS.characters;
}

// A small text-only engine can return a single index. Richer providers may use JSON.
// JSON fields contain references to host-owned content, never prose or executable objects.
export function parseProposal(rawText, candidateCount) {
  if (!Number.isInteger(candidateCount) || candidateCount < 1 || candidateCount > 6) return null;
  const output = typeof rawText === 'string' ? rawText.trim() : '';
  if (output.length === 0 || output.length > 320) return null;
  let proposal;
  try {
    proposal = /^\d$/u.test(output) ? { focus: Number(output) } : JSON.parse(output);
  } catch {
    return null;
  }
  if (!plainObject(proposal) ||
      Object.keys(proposal).some((key) => !['focus', 'scenePatch'].includes(key)) ||
      !Number.isInteger(proposal.focus) || proposal.focus < 0 || proposal.focus > candidateCount) {
    return null;
  }
  if (Object.hasOwn(proposal, 'scenePatch')) {
    if (proposal.focus === 0 || !plainObject(proposal.scenePatch)) return null;
    const patches = Object.entries(proposal.scenePatch);
    if (patches.length < 1 || patches.length > 5 ||
        !patches.every(([key, value]) =>
          ['m', 'b', 'focusX', 'startX', 'endX', 'duration', 'origin', 'velocity', 'time', 'cursor'].includes(key) &&
          Number.isFinite(value),
        )) return null;
  }
  return proposal;
}

// The abort race also covers providers that hang or ignore AbortSignal.
export async function runWithDeadline(invoke, { signal, timeoutMs = 20_000 } = {}) {
  const controller = new AbortController();
  let timer;
  let onAbort;
  const interrupted = new Promise((resolve) => {
    onAbort = () => {
      resolve({ version: PROVIDER_VERSION, status: 'aborted' });
      controller.abort();
    };
    if (signal?.aborted) {
      onAbort();
      return;
    }
    signal?.addEventListener('abort', onAbort, { once: true });
    timer = setTimeout(() => {
      resolve({ version: PROVIDER_VERSION, status: 'timeout' });
      controller.abort();
    }, timeoutMs);
  });

  try {
    if (controller.signal.aborted) return await interrupted;
    return await Promise.race([
      interrupted,
      Promise.resolve().then(() => {
        if (controller.signal.aborted) return interrupted;
        return invoke(controller.signal);
      }),
    ]);
  } catch {
    return { version: PROVIDER_VERSION, status: 'error' };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}
