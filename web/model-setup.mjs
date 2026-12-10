import {
  DEFAULT_MODEL_PROVIDER, demoKey, getModelChoice, getModelProvider, MODEL_PROVIDERS,
} from './engine/model-session-protocol.mjs';
import { MODEL_PREFERENCE_KEY } from './durable-storage.mjs';
import { getLocale } from './i18n/index.mjs';
import { modelCopy } from './i18n/model-session.mjs';

const byId = (id) => document.getElementById(id);
const word = (key, values) => modelCopy(key, getLocale(), values);

function readPreferences(storage) {
  try {
    const value = JSON.parse(storage.getItem(MODEL_PREFERENCE_KEY));
    return {
      provider: getModelProvider(value?.provider) ? value.provider : DEFAULT_MODEL_PROVIDER,
      choices: Object.fromEntries(Object.entries(MODEL_PROVIDERS).flatMap(([id]) =>
        getModelChoice(id, value?.choices?.[id]) ? [[id, value.choices[id]]] : [])),
    };
  } catch {
    return { provider: DEFAULT_MODEL_PROVIDER, choices: {} };
  }
}

export function bindModelSetup(client, storage, onSessionChange) {
  const dialog = byId('model-dialog');
  const form = byId('model-form');
  const provider = byId('model-provider');
  const key = byId('model-key');
  const status = byId('model-status');
  const advanced = byId('model-advanced');
  const override = byId('model-override');
  const test = byId('model-test');
  const manual = byId('model-manual');
  const next = byId('model-continue');
  const sample = byId('model-example-key');
  let prefs = readPreferences(storage);
  let notice = null;
  let pending = null;

  function savePreferences() {
    try { storage.setItem(MODEL_PREFERENCE_KEY, JSON.stringify(prefs)); } catch {}
  }

  function activeMessage(active) {
    const descriptor = getModelChoice(active.providerId, active.model);
    return word('ready', { provider: descriptor.label, model: descriptor.name });
  }

  function render() {
    const active = client.getState();
    const ready = active?.providerId === prefs.provider;
    for (const id of ['home-model-state', 'settings-model-state']) {
      byId(id).textContent = active && navigator.onLine ? activeMessage(active) : word('local');
    }
    if (!dialog.open) return;
    const providerLabel = MODEL_PROVIDERS[prefs.provider].label;
    const plan = byId('model-pinned');
    plan.hidden = ready;
    plan.textContent = word('pinned', { model: MODEL_PROVIDERS[prefs.provider].models[0].name });
    status.textContent = pending ? word('checking') : !navigator.onLine ? word('offline') :
      notice ? word(notice.key, notice.values) : ready ? activeMessage(active) : word('local');
    status.dataset.state = pending ? 'checking' : !navigator.onLine ? 'offline' : notice?.key ?? (ready ? 'ready' : 'local');
    status.hidden = status.dataset.state === 'local';
    if (pending || !navigator.onLine || ready || !key.value.trim()) test.disabled = true;
    else test.disabled = false;
    test.hidden = ready;
    next.className = ready ? 'primary' : 'quiet';
    byId('model-credential').hidden = ready;
    key.disabled = Boolean(pending);
    sample.disabled = Boolean(pending) || !navigator.onLine;
    byId('model-disconnect').hidden = !ready;
    advanced.hidden = !ready || active.models.length < 2;
    if (advanced.hidden) advanced.open = false;
    if (ready) manual.open = false;
    if (ready) {
      override.replaceChildren(...active.models.map(model => {
        const { name } = getModelChoice(active.providerId, model);
        return new Option(model === active.recommended ? word('recommended', { model: name }) : name, model);
      }));
      override.value = active.model;
      byId('model-reset').disabled = active.model === active.recommended;
    }
    provider.setAttribute('aria-label', word('provider') + (ready ? ' · ' + providerLabel : ''));
  }

  function relabel() {
    for (const node of document.querySelectorAll('[data-model-copy]')) node.textContent = word(node.dataset.modelCopy);
    for (const node of document.querySelectorAll('[data-model-aria]')) {
      node.setAttribute('aria-label', word(node.dataset.modelAria));
    }
    provider.replaceChildren(...Object.entries(MODEL_PROVIDERS).map(([id, { label }]) =>
      new Option(id === DEFAULT_MODEL_PROVIDER ? word('preferred', { provider: label }) : label, id)));
    provider.value = prefs.provider;
    render();
  }

  function cancelCheck() {
    pending?.abort();
    pending = null;
  }

  for (const id of ['model-shortcut', 'settings-model-open']) byId(id).addEventListener('click', () => {
    key.value = '';
    notice = null;
    manual.open = false;
    dialog.showModal();
    render();
    provider.focus();
  });

  provider.addEventListener('change', () => {
    if (!getModelProvider(provider.value)) return;
    cancelCheck();
    client.forget({ notify: navigator.onLine });
    prefs.provider = provider.value;
    savePreferences();
    key.value = '';
    notice = null;
    render();
    void onSessionChange();
  });

  key.addEventListener('input', () => {
    notice = null;
    render();
  });

  sample.addEventListener('click', () => {
    key.value = demoKey(prefs.provider);
    notice = null;
    render();
    form.requestSubmit(test);
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (pending || !navigator.onLine || client.getState()) return;
    const controller = new AbortController();
    pending = controller;
    notice = null;
    render();
    const result = await client.connect(prefs.provider, key.value.trim(), prefs.choices[prefs.provider],
      { signal: controller.signal });
    if (pending !== controller) return;
    pending = null;
    if (result.status === 'ok') key.value = '';
    else {
      notice = { key: result.status };
      if (result.status === 'invalid' || result.status === 'rejected') manual.open = true;
    }
    render();
    (result.status === 'ok' ? next : manual.open ? key : sample).focus();
    void onSessionChange();
  });

  override.addEventListener('change', () => {
    const active = client.getState();
    if (!active || !client.setModel(override.value)) return;
    prefs.choices[active.providerId] = override.value;
    savePreferences();
    notice = null;
    render();
    void onSessionChange();
  });

  byId('model-reset').addEventListener('click', () => {
    const active = client.getState();
    if (!active || !client.setModel(active.recommended)) return;
    delete prefs.choices[active.providerId];
    savePreferences();
    notice = { key: 'restored', values: { model: getModelChoice(active.providerId, active.recommended).name } };
    render();
    override.focus();
    void onSessionChange();
  });

  byId('model-disconnect').addEventListener('click', () => {
    client.forget({ notify: navigator.onLine });
    notice = { key: 'closed' };
    render();
    sample.focus();
    void onSessionChange();
  });

  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    cancelCheck();
    key.value = '';
    advanced.open = false;
  });
  window.addEventListener('online', render);
  window.addEventListener('offline', () => { cancelCheck(); render(); });
  window.addEventListener('pagehide', () => {
    client.forget();
    cancelCheck();
    key.value = '';
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      render();
      void onSessionChange();
    }
  });

  return {
    relabel, render,
    clear() {
      client.forget({ notify: navigator.onLine });
      prefs = { provider: DEFAULT_MODEL_PROVIDER, choices: {} };
      try { storage.removeItem(MODEL_PREFERENCE_KEY); } catch {}
      relabel();
      void onSessionChange();
    },
  };
}
