import { getLocale } from './i18n/index.mjs';
import { onlineCopy } from './i18n/online.mjs';
import { modelCopy } from './i18n/model-session.mjs';

const byId = (id) => document.getElementById(id);
const word = (key, values) => onlineCopy(key, getLocale(), values);
const setText = (id, message) => { byId(id).textContent = message; };

function options(select, rows, previous) {
  select.replaceChildren(...rows.map(([value, label]) => new Option(label, value)));
  if (rows.some(([value]) => value === previous)) select.value = previous;
}

export function bindOnlineFocus(harness, client) {
  const action = byId('online-focus');
  const dialog = byId('online-dialog');
  const provider = byId('online-provider');
  const intent = byId('online-intent');
  const consent = byId('online-consent');
  const confirm = byId('online-confirm');
  const feedback = byId('online-feedback');
  let available = { providers: [] };
  let plan = null;
  let activeId = null;
  let completion = null;
  let generation = 0;
  let availabilityProbe = 0;

  function labelFor(id) {
    return available.providers.find((entry) => entry.id === id)?.label ?? id;
  }

  // The provider's own configured wording comes first, then a generic line for its retention class.
  function disclosure(entry) {
    const locale = getLocale();
    const configured = entry?.disclosure?.[locale] ?? entry?.disclosure?.en;
    if (configured) return configured;
    return word(entry?.retention === 'may-retain-and-train' ? 'retainTrain' : 'providerTerms', { provider: entry?.label ?? '' });
  }

  function relabel() {
    for (const node of document.querySelectorAll('[data-online-label]')) {
      const label = word(node.dataset.onlineLabel);
      if (node.matches('[data-close][aria-label]')) node.setAttribute('aria-label', label);
      else node.textContent = label;
    }
    renderPreview();
    render(harness.getState());
  }

  function renderPreview() {
    if (!dialog.open) return;
    const session = available.session === true;
    byId('online-provider-field').hidden = session;
    byId('online-consent-field').hidden = session;
    confirm.textContent = session ? modelCopy('useFocus', getLocale()) : word('confirm');
    const previous = [provider.value, intent.value];
    options(provider, available.providers.map((entry) => [
      entry.id, word('recipient', { provider: entry.label, model: entry.model }),
    ]), previous[0]);
    options(intent, ['method', 'result', 'example'].map((id) => [id, word(id)]), previous[1]);
    plan = provider.value ? harness.prepareOnlineFocus(provider.value, intent.value) : null;
    byId('online-request').hidden = !plan;
    byId('online-unavailable').hidden = Boolean(plan);
    if (!plan) {
      setText('online-unavailable', word(navigator.onLine ? 'blocked' : 'offline'));
      confirm.disabled = true;
      return;
    }
    const entry = available.providers.find(({ id }) => id === plan.providerId);
    setText('online-recipient', session
      ? [entry.label, entry.model].join(' · ')
      : word('route', { recipient: plan.preview.endpoint }));
    byId('online-retention').hidden = session;
    setText('online-retention', session ? '' : disclosure(entry));
    byId('online-disclosure-privacy').hidden = session;
    const lessonRole = byId('online-session-role');
    lessonRole.hidden = !session;
    if (session) lessonRole.textContent = modelCopy('role', getLocale());
    byId('online-contract').hidden = session || available.mode !== 'contract';
    setText('online-wire', plan.preview.body);
    options(consent, [['', word('selectConsent')], ...(plan.consents ?? []).map((id) => [id, word(id)])], session ? 'demo' : '');
    const remaining = available.budget?.remainingRequests;
    const nearLimit = Number.isSafeInteger(remaining) && (!session || remaining <= 2);
    byId('online-budget').hidden = !nearLimit;
    if (nearLimit) {
      setText('online-budget', word(remaining === 1 ? 'budgetLineOne' : 'budgetLine', { left: remaining }));
    }
    confirm.disabled = !session || !navigator.onLine;
  }

  function render(state) {
    const current = state.sessions.find(({ id }) => id === state.activeId);
    const reply = current?.messages.findLast(({ role }) => role === 'assistant');
    activeId = reply?.id ?? null;
    const ageBand = state.profiles[current?.skillId]?.ageBand;
    const isMinor = ageBand === 'child' || ageBand === 'teen';
    const capable = reply?.active !== false && !reply?.onlineFocus && !reply?.onlineReceipt &&
      ['verified', 'lesson'].includes(reply?.source) && ['explain', 'followup'].includes(reply?.phase) &&
      reply.text.includes('\n\n') && (available.session || !isMinor || reply.source === 'lesson');
    const configured = available.providers.length > 0;
    const limitReached = available.budget?.remainingRequests === 0;
    action.textContent = available.session ? modelCopy('focus', getLocale()) : word('action');
    action.hidden = !capable || !configured;
    action.disabled = Boolean(state.pending) || !navigator.onLine || limitReached;
    const status = reply?.onlineReceipt === 'unconfirmed' && !state.pending
      ? { code: 'unconfirmed' } : completion?.id === activeId ? completion : null;
    feedback.hidden = !status;
    if (!status) {
      delete feedback.dataset.status;
      return;
    }
    feedback.dataset.status = status.code;
    const detail = status.code === 'ok' ? status.mode === 'contract' ? 'appliedContract' : 'applied' :
      status.code === 'pending' ? 'pending' : status.code === 'stale' ? 'stale' :
        status.code === 'budget' ? 'limit' : 'unchanged';
    feedback.textContent = status.code === 'unconfirmed' ? word('unconfirmed') : word(detail, { provider: labelFor(status.provider) });
  }

  async function refresh() {
    if (!navigator.onLine) {
      render(harness.getState());
      return;
    }
    const request = ++availabilityProbe;
    try {
      const next = await client.availability();
      if (request === availabilityProbe) available = next;
    } catch {
      if (request === availabilityProbe) available = { providers: [] };
    }
    render(harness.getState());
  }

  action.addEventListener('click', () => {
    dialog.showModal();
    renderPreview();
    (available.session ? intent : provider).focus();
  });
  provider.addEventListener('change', renderPreview);
  intent.addEventListener('change', renderPreview);
  consent.addEventListener('change', () => {
    confirm.disabled = !navigator.onLine || !plan?.consents.includes(consent.value);
  });
  dialog.addEventListener('close', () => { if (!dialog.open) plan = null; });
  byId('online-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!plan?.consents.includes(consent.value) || !navigator.onLine) return;
    const approved = plan;
    const attestation = consent.value;
    const token = ++generation;
    completion = { id: approved.messageId, provider: approved.providerId, code: 'pending' };
    dialog.close();
    render(harness.getState());
    let result;
    try {
      result = await harness.confirmOnlineFocus(approved, { consent: attestation });
    } catch {
      result = { status: 'error' };
    }
    if (token === generation) {
      completion = { ...completion, code: result.status, mode: result.mode };
      render(harness.getState());
    }
    void refresh();
  });
  window.addEventListener('online', refresh);
  window.addEventListener('offline', () => {
    availabilityProbe += 1;
    confirm.disabled = true;
    render(harness.getState());
  });
  return { refresh, relabel, render };
}
