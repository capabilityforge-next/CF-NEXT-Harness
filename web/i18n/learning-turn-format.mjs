const locales = ['en', 'es', 'zh-Hant', 'ja', 'ko'];

export function lessonCopy(row, locale, values) {
  const template = row?.[Math.max(0, locales.indexOf(locale))];
  if (!template || !values) return template;
  const tokens = template.split(/(\{[a-z]+\})/u).filter(Boolean);
  const runs = tokens.flatMap((token) => {
    const key = /^\{([a-z]+)\}$/u.exec(token)?.[1];
    const value = key && Object.hasOwn(values, key) ? values[key] : token;
    if (Array.isArray(value)) return value;
    return typeof value === 'string' ? { text: value } : value;
  });
  return { text: runs.map(({ text }) => text).join(''), lang: locale, runs };
}

export function markLessonQuotes(text, locale, target, isTargetPhrase) {
  if (typeof text !== 'string' || locale === target) return text;
  const runs = [];
  let start = 0;
  for (const match of text.matchAll(/「([^」]+)」|“([^”]+)”|«([^»]+)»/gu)) {
    const phrase = match[1] ?? match[2] ?? match[3];
    if (!isTargetPhrase(phrase)) continue;
    const position = match.index + 1;
    runs.push({ text: text.slice(start, position) }, { text: phrase, lang: target });
    start = position + phrase.length;
  }
  if (start === 0) return text;
  runs.push({ text: text.slice(start) });
  return { text, lang: locale, runs };
}
