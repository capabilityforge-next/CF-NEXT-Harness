export const VERSION = '1.2.0';
export const NUMBER = '[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)(?:\\s*/\\s*[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+))?';
const decimal = '(?:\\d+(?:[.,]\\d+)?|\\.\\d+)';
export const DECIMAL_NUMBER = '[+-]?' + decimal + '(?:\\s*/\\s*[+-]?' + decimal + ')?';
const NUMBER_LITERAL = new RegExp('^' + NUMBER + '$', 'u');

export function normalizeText(value) {
  return typeof value === 'string'
    ? value.normalize('NFC')
      .replace(/[！-～]/gu, (character) => String.fromCharCode(character.charCodeAt(0) - 0xFEE0))
      .replace(/[−–—]/gu, '-').replace(/　/gu, ' ').trim()
    : '';
}

export function parseNumber(value) {
  const text = normalizeText(value);
  if (!NUMBER_LITERAL.test(text)) return undefined;
  const [numerator, denominator = '1'] = text.split('/');
  const result = Number(numerator) / Number(denominator);
  return Number.isFinite(result) && Math.abs(result) <= 10_000 ? result : undefined;
}

export function parseDecimalNumber(value) {
  const text = normalizeText(value);
  // A lone three-digit comma group does not establish a decimal convention.
  if (/,\d{3}(?!\d)/u.test(text)) return undefined;
  return parseNumber(text.replace(/,/gu, '.'));
}

export function isShortWhy(value) {
  const question = normalizeText(value).replace(/^[¿¡\s]+|[?!。！？.\s]+$/gu, '');
  return /^(?:why|por\s*qu[eé]|为什[么麼](?:呢)?|為什麼(?:呢)?|为何|為何|なぜ(?:ですか)?|どうして(?:ですか)?|何故|왜(?:요)?|어째서(?:요)?)$/iu.test(question);
}

export function numberAfter(text, prefix, suffix = '') {
  // A period can end a sentence; keep rejecting partial reads of decimals, versions and scientific notation.
  const wholeNumber = '(?![\\d/^⁰¹²³⁴⁵⁶⁷⁸⁹₀-₉]|\\.(?!\\s+(?!\\s*\\d)|$)|[eE][+-]?\\d)';
  const matches = [...text.matchAll(new RegExp('(?:' + prefix + ')\\s*(' + NUMBER + ')' + wholeNumber + suffix, 'giu'))];
  const values = matches.map((match) => parseNumber(match[1]));
  if (values.length === 0) return undefined;
  return values.every((value) => value !== undefined && value === values[0]) ? values[0] : null;
}

export function within(value, min, max) {
  return Number.isFinite(value) && value >= min && value <= max;
}

export function showNumber(value) {
  if (!Number.isFinite(value)) return '未定义';
  return String(Number(value.toPrecision(8)));
}

export function topic(id, title, description, starter) {
  return Object.freeze({ id, title, description, starter });
}

export function skill(id, label, summary, coverage, topics, sceneKinds, tools) {
  return Object.freeze({
    id, label, summary, coverage, version: VERSION, knowledgeVersion: VERSION,
    topics: Object.freeze(topics), sceneKinds: Object.freeze(sceneKinds), tools: Object.freeze(tools),
  });
}

export function supported(details) {
  return { support: 'supported', facts: [], ...details };
}

export function clarify(clarification) {
  return { support: 'clarify', facts: [], clarification };
}

export function unsupported() {
  return { support: 'unsupported', facts: [] };
}

export function source(id, title) {
  return { id, title, origin: 'CF NEXT 自编课包', version: VERSION };
}

export function isFoundation(settings = {}) {
  if (settings.practiceScaffold === 'support') return true;
  if (settings.practiceScaffold === 'extend') return false;
  return typeof settings?.grade === 'number' && settings.grade <= 8;
}

export function seeded(value) {
  let hash = 2166136261;
  for (const character of String(value ?? '')) {
    hash = Math.imul(hash ^ character.codePointAt(0), 16777619) >>> 0;
  }
  return (minimum, maximum) => {
    hash = (Math.imul(hash, 1664525) + 1013904223) >>> 0;
    return minimum + Math.floor((hash / 4294967296) * (maximum - minimum + 1));
  };
}

export function numericPractice(key, prompt, answer, explanation, grading = {}) {
  return { key, prompt, answer: showNumber(answer), explanation, grading: { kind: 'number', value: answer, ...grading } };
}

export function choicePractice(key, prompt, choices, answer, explanation, random) {
  const ordered = [...choices];
  for (let index = ordered.length - 1; index > 0; index -= 1) {
    const next = random(0, index);
    [ordered[index], ordered[next]] = [ordered[next], ordered[index]];
  }
  return { key, prompt, choices: ordered, answer, explanation };
}
