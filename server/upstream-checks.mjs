/** Response checks a provider entry can switch on in its `checks` block. */

export function blockedResponseHeader(provider, response) {
  return (provider.checks.rejectResponseHeaders ?? []).some((name) => response.headers?.has?.(name));
}

function byokReported(output) {
  if (output?.usage?.is_byok === true) return true;
  return Object.entries(output ?? {}).some(([key, value]) =>
    key.endsWith('_metadata') && value && typeof value === 'object' && value.is_byok === true);
}

/** Billing and routing evidence that must hold before usage is trusted. */
export function billingMismatch(provider, output, { requireProvider = false } = {}) {
  const { upstreamProvider, rejectByok } = provider.checks;
  if (rejectByok && byokReported(output)) return true;
  if (upstreamProvider) {
    const reported = output?.provider;
    if (typeof reported === 'string' ? reported.toLowerCase() !== upstreamProvider.toLowerCase() : requireProvider) return true;
  }
  return false;
}

export function unexpectedReasoning(provider, message) {
  return provider.checks.rejectReasoningContent === true && Boolean(message?.reasoning_content);
}
