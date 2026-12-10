import { labels } from './labels.mjs';
import { aliases, statusLabels } from './legacy.mjs';
import { sceneLabels } from './scenes.mjs';
import { clarifications } from './clarifications.mjs';
import { hansLabels } from './hans.mjs';

export const LOCALES = Object.freeze([
  Object.freeze({ id: 'en', label: 'English', indicator: 'EN' }),
  Object.freeze({ id: 'es', label: 'Español', indicator: 'ES' }),
  Object.freeze({ id: 'zh-Hans', label: '简体中文', indicator: '简中' }),
  Object.freeze({ id: 'zh-Hant', label: '繁體中文', indicator: '繁中' }),
  Object.freeze({ id: 'ja', label: '日本語', indicator: '日本語' }),
  Object.freeze({ id: 'ko', label: '한국어', indicator: '한국어' }),
]);
export const LOCALE_STORAGE_KEY = 'cf-next.interface-language';
const localeById = new Map(LOCALES.map((entry) => [entry.id, entry]));
// Keep the original translation row order independent of the language picker.
const localeIndex = new Map(['en', 'es', 'zh-Hant', 'ja', 'ko'].map((id, index) => [id, index]));
const messages = { ...labels, ...sceneLabels, ...statusLabels };
const clarificationKeys = new Set(Object.keys(clarifications));
let locale = 'en';
try {
  const preference = globalThis.window?.localStorage?.getItem(LOCALE_STORAGE_KEY);
  if (localeById.has(preference)) locale = preference;
} catch {
  // The current tab can still change language when storage is unavailable.
}

export function getLocale() {
  return locale;
}

export function setLocale(next) {
  if (localeById.has(next)) {
    locale = next;
    try {
      globalThis.window?.localStorage?.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // Preserve the selection for this tab.
    }
  }
  return locale;
}

export function getLocaleInfo(id = locale) {
  const entry = localeById.get(id) ?? LOCALES[0];
  return { ...entry, tag: entry.id, name: entry.label, brand: t('brand', {}, entry.id) };
}

function interpolate(template, params) {
  return template.replace(/\{([a-zA-Z]+)\}/gu, (token, name) => {
    const value = params[name] ?? (name === 'subject' ? params.skill : undefined);
    return value === undefined ? token : String(value);
  });
}

export function t(key, params = {}, language = locale) {
  if (!Object.hasOwn(messages, key)) return key;
  const copy = language === 'zh-Hans' ? hansLabels[key] : messages[key][localeIndex.get(language) ?? 0];
  return interpolate(copy ?? key, params);
}

export function hasTranslation(source) {
  return Object.hasOwn(aliases, source) || clarificationKeys.has(source);
}

/** Localizes known UI/status copy. Callers keep learner input and lesson material outside this lookup. */
export function ui(source, params = {}, language = locale) {
  if (Object.hasOwn(aliases, source)) return t(aliases[source], params, language);
  if (clarificationKeys.has(source)) {
    if (language === 'zh-Hans') return interpolate(source, params);
    return interpolate(clarifications[source][localeIndex.get(language) ?? 0], params);
  }
  return source;
}

export function coreText(source, params = {}, language = locale) {
  return ui(source, params, language);
}

function setLocalizedContent(element, value) {
  if (!element.children.length) {
    element.textContent = value;
    return;
  }
  // Preserve inline controls and SVG icons in labels and buttons.
  const textNode = [...element.childNodes].find((node) => node.nodeType === 3 && node.textContent.trim());
  if (textNode) textNode.textContent = value;
  else element.prepend(element.ownerDocument.createTextNode(value));
}

export function translateDocument(root = globalThis.document) {
  if (!root) return;
  if (root.documentElement) {
    root.documentElement.lang = locale;
    root.title = t('brand');
  }
  for (const [prefix, lookup] of [['i18n', t], ['ui', ui]]) {
    for (const attribute of ['', 'placeholder', 'aria-label', 'title', 'content', 'alt']) {
      const name = 'data-' + prefix + (attribute ? '-' + attribute : '');
      const selector = '[' + name + ']';
      const elements = Array.from(root.querySelectorAll(selector));
      if (root.matches?.(selector)) elements.unshift(root);
      for (const element of elements) {
        const value = lookup(element.getAttribute(name));
        if (attribute) element.setAttribute(attribute, value);
        else setLocalizedContent(element, value);
      }
    }
  }
}
