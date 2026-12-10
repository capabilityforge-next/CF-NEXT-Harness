import { countToken, readCount } from './count-words.mjs';
import { parseDecimalNumber } from './common.mjs';

const name = '[\\p{L}][\\p{L}\\d-]{0,23}(?:\\s+[\\p{L}][\\p{L}\\d-]{0,19}){0,2}?';
const mirror = key => '(?<' + key + '>' + countToken + ')(?:\\s*\\(\\s*(?<' + key + 'Mirror>' + countToken + ')\\s*\\))?';
const decimal = '\\d+(?:[.,]\\d+)?';
const occasion = 'sprouts?|sprout(?:ed)?|germinated(?: seeds)?|success(?:es|ful(?: trials)?)?|passed|completed(?: tasks)?|correct answers|hits?';
const totalEvent = 'seeds?|trials?|tests?|attempts?|samples?|people|participants?|planted|tested|started|in total';
const rowLead = '^(?:(?:actual|observed|measured)\\s+)?(?:(?:in|for|the)\\s+)?(?<name>' + name +
  ')\\s*(?:[:=]\\s*|(?:had|recorded|reported|showed|got|counts?)\\s+|\\s+)';
const optionalEvent = '(?:\\s+(?<event>' + occasion + '))?';
const reportedRate = '(?:\\s*(?:[=,]\\s*|\\(\\s*(?:rate\\s*[:=]\\s*)?)(?<rate>' + decimal +
  ')\\s*(?:%|percent)\\s*\\)?)?';
const quantity = '(?:\\s+(?:' + totalEvent + '))?';
const proportion = '\\s*(?:/|out\\s+of|of|de)\\s*';
const observedRatio = new RegExp(rowLead + mirror('count') + optionalEvent + proportion + mirror('total') + quantity +
  '(?:\\s+(?<after>' + occasion + '))?' + reportedRate + '$', 'iu');
const bracketTotal = new RegExp(rowLead + mirror('count') + optionalEvent + '\\s*\\(\\s*(?:out of|of|n\\s*[:=]|tested|total of)\\s*' +
  mirror('total') + quantity + '\\)\\s*' + reportedRate + '$', 'iu');
const observedProportion = new RegExp(rowLead + '(?:(?:rate|proportion)\\s*[:=]?\\s*)?(?<rate>' + decimal + ')\\s*(?:%|percent)$', 'iu');
const countWithGap = new RegExp(rowLead + mirror('count') + optionalEvent + '\\s*(?:\\(\\s*(?:n\\s*[:=]\\s*)?' +
  '(?:unknown|unrecorded|not recorded|total unknown|unmeasured|\\?)\\s*\\)|(?:out of|of|/)\\s*(?:unknown|unrecorded|\\?)(?:\\s+' + totalEvent +
  ')?)$', 'iu');
const table = /\((?:tray|group|plot|cohort|sample|batch|bed)\s*[/|]\s*(?:sprouted|germinated|succeeded|successes?|counted|events?|completed)\s*[/|]\s*(?:started|planted|tested|total|group size|sample size)\)\s*:\s*/iu;
const headers = /^(?:(?:(?:actual|observed|measured)\s+)?(?:observations?|measurements?|observed|measured|actual|notes?|records?|results?|data|counts?|rates?|proportions?|sprout(?:ing)? counts?|trial results|actual values)(?:\s+in\s+(?:one|this|the)\s+(?:sample|trial|run|experiment))?\s*:\s*|(?:an? |the )?(?:observed |actual )?(?:trial|record|data|experiment)\s+(?:lists?|reports?|shows?|records?)\s+)/iu;
const possibleRow = new RegExp('(?:' + countToken + ')\\s*(?:(?:' + occasion + ')\\s*)?(?:/|out\\s+of|of\\s+|%|percent|\\()', 'iu');
const lookForPercent = /\b(?:rate|rates|proportion|proportions|percent(?:age)?s?)\b|比例|率|tasa|%/iu;
const scenario = /^(?:if|what if|suppose|imagine|assuming|in the hypothetical|hypothetical|instead if|assume|假[设設如]|如果|もし|仮に|만약|si\b|supongamos)/iu;
const planned = /^(?:(?:the\s+)?(?:planned|hypothetical|projected|expected|predicted|target)\b|(?:prediction|plan|goal)\s*:|假[设設]|预测|預測|予測|예상)/iu;
const statementAtEnd = /\b(?:is|was) (?:a |an )?(?:planned|hypothetical|projected|target|prediction)\b|\b(?:never|not yet|not) (?:measured|observed|recorded)\b/iu;
const queryOpen = /^(?:(?:and|also|then|now|finally)\s+)*(?:[¿¡]?\s*(?:which|what|how|can|should|could|does|do we|do they|would|why|is it|compare|calculate|find|give)\b|哪|能否|是否|什么|甚麼|どう|どの|なぜ|어느|어떻)/iu;
const questionSeparator = /[?？。；]\s*|[.;](?=\s+\p{L})\s+|(?:[,，]\s*|\s+and\s+|\s+also\s+)(?=(?:(?:and|then|now|also)\s+)*(?:if\b|suppose\b|imagine\b|assuming\b|what if\b|what\b|which\b|how\b|can\b|could\b|should\b|does\b|why\b|compare\b|calculate\b|find\b|explain\b|check\b|discuss\b|tell\b|whether\b|comment\b|evaluate\b|did\b|will\b|please\b|假[设設如]|如果|もし|만약))/giu;

export const isCountScenario = (text) => scenario.test(text.replace(/^(?:(?:and|also|then|now)\s+)+/iu, '').trim());

export function splitObservationQuestion(text) {
  const sentence = /(?:^|(?<=[.!?。；;,，])\s+|\s+and\s+)(?=\S)/giu;
  const paragraphs = [...text.matchAll(sentence)];
  const boundary = paragraphs.find(match => {
    const tail = text.slice(match.index + match[0].length);
    return queryOpen.test(tail) || isCountScenario(tail) && /[?？]/u.test(tail);
  });
  const index = boundary ? boundary.index + boundary[0].length : -1;
  return index >= 0 ? { observations: text.slice(0, index).replace(/[,，\s]+$/u, ''), question: text.slice(index).trim() }
    : { observations: text, question: '' };
}

export function countSubquestions(text) {
  const clauses = text.split(questionSeparator).map(clause =>
    clause.replace(/^[,;:，。\s]+|[?？.。,，;；\s]+$/gu, '').trim()).filter(Boolean);
  const merged = [];
  for (const clause of clauses) {
    const previous = merged.at(-1);
    if (previous && isCountScenario(previous) && !queryOpen.test(previous) && !queryOpen.test(previous.split(',').at(-1)) &&
        queryOpen.test(clause) && !isCountScenario(clause)) merged[merged.length - 1] += ', ' + clause;
    else merged.push(clause);
  }
  return merged;
}

function parts(text) {
  return text.replace(/[.!?。,，\s]+$/u, '')
    .split(/\s*[;；。\n]+\s*|\.(?=\s+[\p{L}])\s+|,\s+(?=(?:and\s+)?[\p{L}])|\s+(?:and|versus|vs\.?)\s+(?=[\p{L}][\p{L}\d-]{0,15}(?:\s+[\p{L}][\p{L}\d-]{0,15}){0,2}\s*(?:[:=]|had\b|recorded\b|\d|(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)\b))/iu)
    .map(piece => piece.trim().replace(/^(?:and|versus)\s+/iu, '').replace(headers, '').trim()).filter(Boolean);
}

function integerWithRepeat(primary, alternate) {
  if (primary === undefined) return { value: undefined };
  const value = readCount(primary);
  if (value === undefined || alternate !== undefined && readCount(alternate) !== value) return { error: [primary, alternate ?? primary] };
  return { value };
}

function eventName(value) {
  const lower = value?.toLowerCase();
  if (!lower) return undefined;
  return /germinat|sprout/u.test(lower) ? 'germinated' : /success|passed/u.test(lower) ? 'success' : lower;
}

function rowFor(groups, source) {
  const count = integerWithRepeat(groups.count, groups.countMirror), total = integerWithRepeat(groups.total, groups.totalMirror);
  const name = groups.name.trim();
  if (count.error || total.error) return { issue: 'notation', name, detail: count.error ?? total.error };
  const numerator = count.value, denominator = total.value;
  const rate = groups.rate === undefined ? undefined : parseDecimalNumber(groups.rate);
  const event = [eventName(groups.event), eventName(groups.after)].filter(Boolean);
  if (denominator !== undefined && (!denominator || numerator > denominator) || groups.rate !== undefined &&
      (!Number.isFinite(rate) || rate < 0 || rate > 100)) return { issue: 'values', name };
  if (denominator !== undefined && rate !== undefined && Math.abs(numerator * 100 - rate * denominator) > 1e-8) {
    return { issue: 'rateConflict', name, detail: [numerator + '/' + denominator, rate + '%'] };
  }
  return { name, numerator, denominator, rate, event: [...new Set(event)], source };
}

function tableRows(material) {
  const start = table.exec(material);
  if (!start) return null;
  const cells = parts(material.slice(start.index + start[0].length)).map(piece => piece.split('|').map(cell => cell.trim()));
  const cell = new RegExp('^' + mirror('field') + '$', 'iu');
  return cells.map(([label, count, total, ...extra]) => {
    if (extra.length || !label || !new RegExp('^' + name + '$', 'u').test(label)) return { issue: 'values', name: label ?? '' };
    const first = cell.exec(count ?? '')?.groups, second = cell.exec(total ?? '')?.groups;
    return first && second ? rowFor({ name: label, count: first.field, countMirror: first.fieldMirror,
      total: second.field, totalMirror: second.fieldMirror }, [label, count, total].join(' | ')) : { issue: 'values', name: label };
  });
}

export function typedCountObservations(material, query) {
  const requested = lookForPercent.test(query);
  const typed = requested || headers.test(material) || table.test(material) ||
    /\b(?:experiment|observed|recorded|out of|germinated|sprouts?|trials?)\b/iu.test(material);
  if (!typed) return null;
  const tabular = tableRows(material);
  const speculative = [];
  const unmatched = [];
  const records = tabular ?? parts(material).flatMap(piece => {
    if (scenario.test(piece) || planned.test(piece) || statementAtEnd.test(piece) && !countWithGap.test(piece)) {
      if (possibleRow.test(piece)) speculative.push(piece);
      return [];
    }
    const found = observedRatio.exec(piece) ?? bracketTotal.exec(piece) ?? countWithGap.exec(piece) ??
      (requested ? observedProportion.exec(piece) : null);
    if (found) return [rowFor(found.groups, piece)];
    if (possibleRow.test(piece)) unmatched.push(piece);
    return [];
  });
  const issues = records.filter(row => row.issue);
  if (issues.length) return { issue: issues[0] };
  if (!records.length) return speculative.length ? { speculative, rows: [] } : null;
  const differentRoles = new Set(records.flatMap(row => row.event)).size > 1;
  const validLabels = new Set(records.map(row => row.name.toLowerCase()));
  if (records.length >= 2 && unmatched.length || records.length > 2 || validLabels.size !== records.length || differentRoles) return { issue: { issue: 'values', name: '' } };
  return { rows: records, speculative };
}

const denominatorPrefix = '^(?:the\\s+)?(?<name>' + name + ')\\s+(?:(?:had )?started with|was tested with|planted|had a total of|had|total was|denominator (?:is|was))\\s+' +
  mirror('total') + '(?:\\s+(?:' + totalEvent + '))?';
const denominatorEdit = new RegExp(denominatorPrefix + '(?=$|[.;?!]|,\\s)', 'iu');
const denominatorAssumption = new RegExp(denominatorPrefix + '(?=$|[.;?!]|,\\s|\\s+(?:and|but|while)\\b)', 'iu');

export function suppliedDenominator(text, { assumption = false } = {}) {
  if (!assumption && isCountScenario(text)) return null;
  const material = assumption ? text.replace(/^(?:(?:and|then|also)\s+)*(?:what if|if|suppose|assuming|imagine)(?:\s+that)?\s+/iu, '') : text;
  const match = (assumption ? denominatorAssumption : denominatorEdit).exec(material);
  if (!match) return null;
  const total = integerWithRepeat(match.groups.total, match.groups.totalMirror);
  return { name: match.groups.name.trim(), denominator: total.value, conflict: total.error, remainder: material.slice(match[0].length) };
}
