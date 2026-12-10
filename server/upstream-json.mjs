const MAX_RESPONSE_BYTES = 32 * 1024;

export async function boundedJson(response, maxBytes = MAX_RESPONSE_BYTES) {
  const hintedSize = Number(response.headers.get('content-length'));
  if (!response.headers.get('content-type')?.match(/^application\/json(?:\s*;|$)/iu)
    || !response.body || hintedSize > maxBytes) {
    void response.body?.cancel().catch(() => {});
    return null;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let raw = '';
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > maxBytes) return null;
      raw += decoder.decode(chunk.value, { stream: true });
    }
    return JSON.parse(raw + decoder.decode());
  } catch {
    return null;
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export function statusReason(status) {
  if (status === 401 || status === 403) return 'upstream_authentication';
  if (status === 402) return 'upstream_billing_or_credit';
  if (status === 429) return 'upstream_rate_limited';
  if (status === 404 || status === 503) return 'upstream_route_unavailable';
  return 'upstream_request_failed';
}
