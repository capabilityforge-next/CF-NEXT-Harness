import { DECIMAL_NUMBER, parseDecimalNumber } from './common.mjs';

const label = '[\\p{L}][\\p{L}\\p{N} _-]{0,15}?';
const unit = '(?:[A-Za-zµμ]{1,12}(?:/[A-Za-zµμ]{1,8})?|[\\p{Script=Han}]{1,12}|°[CF]|%)';
const boundary = '(?=$|[.,，、;；!?。！？\\r\\n])';
const quantity = '^[ \\t]*(' + DECIMAL_NUMBER + ')(?:[ \\t]*(' + unit + '))?[ \\t]*';
const unitName = '(?:单位|單位|単位|단위|units?|unidad(?:es)?)';
const unitField = new RegExp(unitName + '\\s*(?:是|为|為|is\\b|are\\b|=|:)\\s*', 'giu');
const tableTitle = new RegExp('(?:\\b(?:data|datos|records?|observations?)\\b|数据|數據|记录|記錄|观察|觀察|データ|자료|데이터)(?:如下|为|為|是)?\\s*:?\\s*(?=' + label + '\\s*[=:])', 'giu');
const fieldConjunction = new RegExp('[ \\t]+(?:and|y)[ \\t]+(?=' + label + '\\s*[=:])', 'giu');
const groupHead = new RegExp('(?:^|(?<=[.。！？!?;,，:、\\n]))\\s*(' + label + ')\\s*(?:=|:(?=\\s*[+-]?(?:\\d|\\.\\d))|为|為)\\s*', 'gu');
const editHeads = [
  new RegExp('(?:把|将|將)\\s*(' + label + ')\\s*(?:(?:的\\s*)?(?:记录|記錄|数据|數據|数值|數值|值)\\s*)?(?:改成|改[为為]|[设設]成|[设設][为為]|[变變][为為])\\s*', 'gu'),
  new RegExp('\\b(?:change|set|update|revise)\\s+(?:(?:the\\s+)?(?:record|value|reading|observation)\\s+(?:for|of)\\s+)?(' + label + ')(?:\\s+to\\b|\\s*=)\\s*', 'giu'),
  new RegExp('\\b(?:cambia|cambiar|ajusta|actualiza|fija)\\s+(?:el valor de\\s+)?(' + label + ')(?:\\s+a\\b|\\s*=)\\s*', 'giu'),
  new RegExp('(' + label + ')\\s*の\\s*(?:値|記録)\\s*を\\s*', 'gu'),
  new RegExp('(' + label + ')\\s*의\\s*(?:값|기록)(?:을|를)?\\s*', 'gu'),
];
const plainReading = new RegExp(quantity + boundary, 'u');
const editValues = [
  plainReading, plainReading, plainReading,
  new RegExp(quantity + '(?:に[ \\t]*(?:変更(?:して|する)?|変え(?:て|る)?))[ \\t]*' + boundary, 'u'),
  new RegExp(quantity + '(?:으?로[ \\t]*(?:변경|바꿔|바꾸어)(?:[ \\t]*주세요)?)[ \\t]*' + boundary, 'u'),
];
const declaredUnit = new RegExp('^[ \\t]*(' + unit + ')[ \\t]*' + boundary, 'u');
const leadingField = [groupHead, unitField, tableTitle, ...editHeads];
// A separator can introduce another field or a comparison clause. A bare unit,
// duplicate separator, or numeric fragment after it belongs to an unfinished value.
const requestLead = /^(?:[¿¡]|(?:compare|which|what|why|how|where|can|could|do|does|is|are|find|explain|show|now|please|use|rank|sort)\b|(?:compara|cu[aá]l(?:es)?|qu[eé]|c[oó]mo|cu[aá]nt[oa]s?|ahora|ordena|indica|muestra|por qu[eé])\b|(?:[现現]在)?哪|(?:重新|再次)?(?:比较|比較)|最大|最小|请|請|是否|谁|誰|能否|ど[れこちの]|何|最も|確認|なぜ|어느|어떤|무엇|가장|비교|확인|왜)/iu;

function completeField(tail) {
  if (!tail.trim()) return true;
  const separator = tail[0];
  const continuation = tail.slice(1).trimStart();
  if (!continuation) return /[.。!?！？\r\n]/u.test(separator);
  if (leadingField.some((pattern) => continuation.search(pattern) === 0)) return true;
  const request = continuation.replace(/^(?:(?:and\s+)?then|and)\s+/iu, '')
    .replace(/^tell (?:me|us)\s+/iu, '');
  return requestLead.test(request);
}

function readField(text, head, pattern) {
  const body = head.index + head[0].length;
  const match = pattern.exec(text.slice(body));
  const end = body + (match?.[0].length ?? 0);
  return { match: match && completeField(text.slice(end)) ? match : null, start: head.index, end };
}

export function refersToReadings(text) {
  return /数据|數據|观察|觀察|推断|推斷|结论|結論|记录|記錄|最大|最小|图上|圖上|データ|観測|最も大き|기록|관측|데이터|가장 큰|\b(?:evidence|observations?|data|datos|chart|records?|largest|smallest|highest|lowest|mayor|menor)\b/iu.test(text)
    || editHeads.some((head) => text.search(head) >= 0) || [...text.matchAll(groupHead)].length >= 2;
}

/** Initial rows, updates, and unit declarations use the same field boundary. */
export function readMeasurementTable(text) {
  const source = text.replace(tableTitle, '。').replace(fieldConjunction, '; ');
  const edits = editHeads.flatMap((head, index) => [...source.matchAll(head)]
    .map((hit) => ({ ...readField(source, hit, editValues[index]), label: hit[1].trim() })));
  const unitFields = [...source.matchAll(unitField)].map((hit) => readField(source, hit, declaredUnit));
  const claimed = [...edits, ...unitFields];
  const records = [...source.matchAll(groupHead)]
    .filter((hit) => !claimed.some(({ start, end }) => hit.index >= start && hit.index < end))
    .map((hit) => ({ ...readField(source, hit, plainReading), label: hit[1].trim() }));
  const numbers = (fields) => fields.map(({ label: name, match }) => [
    name, match && parseDecimalNumber(match[1]), match?.[2],
  ]);
  const pairs = numbers(records);
  const updates = numbers(edits);
  let remainder = source;
  for (const { start, end } of [...claimed, ...records].sort((a, b) => b.start - a.start)) {
    remainder = remainder.slice(0, start) + ' ' + remainder.slice(end);
  }
  return {
    pairs, units: [...new Set(unitFields.flatMap(({ match }) => match ? [match[1]] : []))], edits: updates,
    malformed: remainder.includes('=') || unitFields.some(({ match }) => !match)
      || [...pairs, ...updates].some(([, value]) => !Number.isFinite(value)),
  };
}
