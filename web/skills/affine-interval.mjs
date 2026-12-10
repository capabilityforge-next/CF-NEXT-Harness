import { block, checkedReadout } from '../i18n/lesson-blocks.mjs';
import { intervalCoordinate, intervalLabel, intervalOutput } from '../scene/interval-values.mjs';
import { NUMBER, normalizeText, numericPractice, parseNumber, source, within } from './common.mjs';
import { readAffineExpression } from './affine-expression.mjs';
import { clearQuestionLead, coordinatedOutputs, questionIdentity, questionPlan } from './question-coverage.mjs';

const formulaMark = /(?<![\p{L}\p{N}_])(?:([a-z])\s*\(\s*x\s*\)|y)\s*=/giu;
const domainWord = /\b(?:domain|dominio|interval|range|rango)\b|定义域|定義域|정의역|值域|値域|치역/iu;
const scopeLead = /\b(?:on|over|within|in|for)\s*(?:the interval\s*)?$|(?:domain|input interval|allowed inputs?|dominio|定义域|定義域|정의역)\s*(?:is(?: actually)?|are|should be|es|=|:|是|为|為|は|[은는]|to|as)?\s*$|x\s*(?:∈|in|en)\s*$/iu;
const comparator = '(?:[<>]=?|[≤≥≦≧])';
const numberEnd = '(?![\\p{L}\\p{N}_/^⁰¹²³⁴⁵⁶⁷⁸⁹]|\\.(?=[.\\d])|,(?=\\d)|\\s*[%×÷·*±+−√∞π-])';
const chain = new RegExp('(?<![\\p{L}\\p{N}./])(' + NUMBER + ')\\s*(' + comparator +
  ')\\s*x\\s*(' + comparator + ')\\s*(' + NUMBER + ')' + numberEnd, 'giu');
const side = new RegExp('(?<![\\p{L}\\p{N}_])x\\s*(' + comparator + ')\\s*(' + NUMBER + ')' + numberEnd, 'giu');
const intervalMark = new RegExp('([\\[(])\\s*(' + NUMBER + ')\\s*[,;]\\s*(' + NUMBER + ')\\s*([\\])])', 'gu');
const numericTail = /^(?:[+\-×*.\d/\sx^²³⁰⁴⁵⁶⁷⁸⁹₀-₉()]|(?<=\d),(?=\d))+/iu;
const ask = /\b(?:what|which|where|how|why|does|do|can|could|would|give|find|determine|compute|calculate|evaluate|state|show|explain|justify|identify)\b|\bis\s+(?=\[|\(|[fgh]\s*\(|[xy]\s*=)|[.?!]\s*(?=is\b)|(?:qué|calcula|determina|halla)|(?:求|算|计算|計算|多少|吗|嗎|能否|求め|何ですか|計算して|구하|얼마)/iu;
const newInput = /^(?:new|another|different)\s+(?:example|problem|question|function)|^(?:新题|新題|另[开開]|別の問題|다른 문제)/iu;
const broaderDomain = /[∪∩∞≠]|!=|\\(?:cup|infty)|\b(?:union|piecewise|integer inputs?|whole numbers? only|exclud\p{L}*|except|not in|outside of|cannot be in)\b|并集|聯集|和集合|합집합/iu;
const mathClaims = /x\s*(?:∈|[<>≤≥≦≧])|(?:\d|\))\s*[<>≤≥≦≧]\s*x/iu;
const endpointClaim = /\b(?:the\s+)?(left|right|lower|upper|both)\s+endpoints?\s+(?:is|are|should be|must be|looks?)\s+(open|closed|included|excluded|hollow|filled)\b/giu;
const otherEndpointClaim = /(?:左|右|两|兩)[端侧側][点點]?(?:应为|應為|是|为|為|表示)?(?:空心|实心|實心|不取|[取包含])/u;
const confirmInputs = /^(?:(?:actually|to clarify|correction|now|okay|yes)[,:]?\s+)*(?:(?:i\s+)?(?:confirm(?:ed)?|checked|verify|use|set|correct|update|take)\b[^.!?]{0,55}\b(?:domain|input interval|allowed inputs?|allowed x)\b|(?:the\s+)?(?:(?:correct(?:ed)?|confirmed|actual|intended)\s+)?(?:domain|input interval|allowed inputs?)\s*(?:is|are|[:=])\s*|(?:usa|confirma|el dominio correcto|el dominio es)\b|(?:确认|確認|采用|採用|改用|改为|改為|实际|實際|正确|正確).{0,12}(?:定义域|定義域)|(?:定義域を|定義域は)|(?:정의역은|정의역을))/iu;
const confirmationBefore = /^(?:(?:actually|to clarify|correction|now|okay|yes)[,:]?\s+)*(?:(?:i\s+)?confirm(?:ed)?|use|take|set)\s*$/iu;
const confirmationAfter = /^\s*(?:as|is|for)\s+(?:the\s+)?(?:(?:correct(?:ed)?|confirmed|actual|intended)\s+)?(?:domain|input interval|allowed inputs?)\b/iu;
const disownsCorrection = /\b(?:do not|don['’]t|never|cancel|ignore|unless|instead of)\b.{0,35}\b(?:use|accept|update|change|domain|interval|inputs?)\b|(?:不要|不用|不採用|不采用|取消).{0,12}(?:定義域|定义域|区间|區間|修正)|(?:訂正|変更)を取り消|구간을 취소/iu;
const triesWritingDomain = /(?:\bdomain\b|定[义義]域|정의역)[^.?!]{0,30}[[\uFF3B(]/iu;
const originalInterval = /\b(?:original|initial|as printed|in the worksheet|before the correction|originalmente|dominio original)\b|原[题題图圖来來始]|最初|印刷|修正前|원래|수정 전/iu;
const currentInterval = /\b(?:current|confirmed|updated|after the correction)\b|现[在行]|現[在行]|修正後|현재/iu;
const evidenceLead = /^(?:actually|correction|on rechecking|after rechecking|(?:i|we) (?:just )?(?:checked|rechecked|looked again)(?: (?:the|my) (?:worksheet|work|graph|question|original|brackets|text))?(?: again)?)\s*[,.!:;]\s*/iu;
const repairLanguage = /\b(?:maybe|perhaps|might|apparently|if|suppose|imagine|assuming|or possibly)\b|可能|也许|也許|如果|假设|假設|もし|仮に|만약/iu;
const repairTail = /^(?:[.。;；!?]\s*|,\s*(?=(?:then|now|so)\b)|and\s+(?=(?:then|find|give|show|calculate|what)\b))+/iu;
const anchoredFollowup = /^(?:(?:and |then |now |so |please |just )*(?:what|which|where|does|do|is|can|could|tell|give|find|determine|compute|show|calculate|evaluate|state)\b|[请請]?(?:求|算|计算|計算|告诉|告訴)|求め|계산|calcula|dime)/iu;
const alternativeOf = /^(?:not|instead of|rather than)\s+/iu;
const domainLead = /^(?:(?:please )?(?:use|take|set|keep|make|confirm)\s+(?:(?:the|my|our)\s+)?(?:(?:correct|actual|right)\s+)?(?:domain|input interval|allowed inputs?|allowed x(?: values?)?)\s*(?:to be|is|are|as|to|=|:)?\s*|(?:the\s+)?(?:(?:correct|corrected|actual|confirmed)\s+)?(?:domain|input interval|allowed inputs?|allowed x(?: values?)?)\s*(?:is|are|should be|=|:)\s*|it\s+(?:is|should be)\s*)/iu;
const ruleLead = /^(?:(?:use|take)\s+)?(?:(?:the|my|our)\s+)?(?:(?:correct|corrected|actual|same|confirmed)\s+)?(?:rule|equation|formula|expression|function)\s*(?:is|reads?|should be|=|:)?\s*|^it\s+(?:is|should be)\s*/iu;

const requestKind = {
  rule: /^(?:(?:what|which) (?:is|are|was|were) |(?:show|give|state|write|identify|tell me) )?(?:the |its )?(?:(?:original|current|confirmed|updated|exact|linear) )*(?:rule|formula|expression)\b|(?:求|给出|列出|什么是|寫出|寫下)\s*(?:解析式|表达式|表達式)|^(?:解析式|表达式|表達式|関数式|함수식)|式を(?:示|書)/iu,
  domain: /\b(?:domain|allowed (?:x|inputs?)|which x values|included (?:endpoints?|inputs?))\b|定义域|定義域|정의역/iu,
  range: /\b(?:range|output(?: values?)? interval|interval of (?:y|outputs?)|rango|(?:outputs?|y(?:[- ]values?)?) (?:are|is) (?:attainable|possible|reachable)|(?:attainable|possible|reachable) (?:outputs?|y[- ]values?)|(?:what|which) (?:(?:[yY][- ]?)?values?|outputs?) (?:can|could) [^.!?]{1,38}?\b(?:take|reach|attain|produce|output|return|give)|(?:all|set of) (?:possible )?(?:output|y[- ]) ?values)\b|值域|値域|치역/iu,
  min: /\b(?:minimum|minimal|smallest|lowest)\b|最小值|最小値|최솟값/iu,
  max: /\b(?:maximum|maximal|largest|highest)\b|最大值|最大値|최댓값/iu,
};
const queryExample = /(?:^|[^\p{L}])[a-z]\s*\(\s*[+\-.\d]/iu;
const targetAt = new RegExp('(?<![\\p{L}\\p{N}])x\\s*=\\s*(' + NUMBER + ')' + numberEnd, 'giu');
const functionAt = new RegExp('(?<![\\p{L}\\p{N}])([a-z])\\s*\\(\\s*(' + NUMBER + ')\\s*\\)', 'giu');
const otherAsk = /\b(?:slope|intercept|inverse|derivative|integral|zeroes|zeros|roots|linear system|quadratic|turning point|average rate|reflection|symmetry)\b|截距|导数|導數|交点|交點/iu;
const alteredQuery = /\b(?:if|suppose|instead|change|replace|different|assuming|hypothetical)\b|(?:如果|假[如设設]|改成|もし|仮に|만약)/iu;
const membershipOnly = /\b(?:in (?:the )?domain|an allowed input|included|belongs to|permitted)\b|(?:在.{0,8}定义域|在.{0,8}定義域|属于|屬於|含まれ|포함)/iu;
const inputDomain = /\b(?:domain|input interval|allowed inputs?)\b|定[义義]域|정의역/iu;
const includedClaim = /\b(?:includ\p{L}*|contain\p{L}*|belongs?|within|inside|closed|filled|admitted|is in)\b|(?:取到|包含|[属屬]于|[属屬]於|[实實]心|閉区間|含まれ|포함)/iu;
const excludedClaim = /\b(?:exclud\p{L}*|remov\p{L}*|outside|open|hollow|not in|never in|not part of)\b|(?:不取|不包含|不[属屬][于於]|排除|空心|開区間|含まない|제외)/iu;
const simpleAlternatives = /^(?:is|are)\b[^.!?;]{1,50}\b(?:included or excluded|excluded or included|open or closed|closed or open)(?:\s+(?:in|from|for)\s+(?:the|this|current|original)\s+(?:current\s+)?(?:domain|interval))?[.?!\s]*$/iu;

function competingMembership(query) {
  const tokens = query.replace(/\b(?:not|never)\s+(?:included|contained|admitted)\b|不包含|不[属屬][于於]|含まれない|포함되지 않/giu, 'excluded');
  const opposing = includedClaim.test(tokens) && excludedClaim.test(tokens) && !simpleAlternatives.test(tokens);
  const competingIntervals = inputDomain.test(tokens) && [...tokens.matchAll(intervalMark)].length > 1;
  return opposing || competingIntervals;
}

function orderedBounds(low, high, left, right) {
  if (![low, high].every(value => within(value, -100, 100) && intervalCoordinate(value)) ||
      typeof left !== 'boolean' || typeof right !== 'boolean' || low > high ||
      (high === low && !(left && right))) return null;
  return { low, high, left, right };
}

const closed = operator => /[=≤≥≦≧]/u.test(operator);
const directed = operator => /^[<≤≦]/u.test(operator);

function readBounds(text) {
  const brackets = declaredIntervals(text);
  const chains = [...text.matchAll(chain)];
  const other = [...text.matchAll(side)].filter(match => !chains.some(pair =>
    match.index >= pair.index && match.index < pair.index + pair[0].length));
  const tokens = [...brackets, ...chains, ...other].sort((a, b) => a.index - b.index);
  let body = text;
  for (const entry of [...tokens].reverse()) {
    const lead = brackets.includes(entry) ? /\bx\s*(?:∈|in|en)\s*$/iu.exec(text.slice(0, entry.index)) : null;
    body = body.slice(0, lead?.index ?? entry.index) + ' ' + body.slice(entry.index + entry[0].length);
  }
  if (broaderDomain.test(text) || mathClaims.test(body)) return { bounds: null, body };
  if (tokens.length === 1 && brackets.length === 1) {
    const [, left, low, high, right] = brackets[0];
    return { bounds: orderedBounds(parseNumber(low), parseNumber(high), left === '[', right === ']'), body };
  }
  if (tokens.length === 1 && chains.length === 1) {
    const [, left, forward, backward, right] = chains[0];
    if (directed(forward) !== directed(backward)) return { bounds: null, body };
    const a = [parseNumber(left), parseNumber(right), closed(forward), closed(backward)];
    return { bounds: directed(forward) ? orderedBounds(...a) : orderedBounds(a[1], a[0], a[3], a[2]), body };
  }
  if (tokens.length === 2 && other.length === 2 && directed(other[0][1]) !== directed(other[1][1])) {
    const between = text.slice(other[0].index + other[0][0].length, other[1].index);
    if (!/^\s*(?:(?:and|y|且|和|及|かつ|그리고)\s*|[;,，；]\s*)?$/iu.test(between)) return { bounds: null, body };
    const [low, high] = [...other].sort((a, b) => Number(directed(a[1])) - Number(directed(b[1])));
    return { bounds: orderedBounds(parseNumber(low[2]), parseNumber(high[2]), closed(low[1]), closed(high[1])), body };
  }
  return { bounds: null, body };
}

function declaredIntervals(text) {
  return [...text.matchAll(intervalMark)].filter(match =>
    scopeLead.test(text.slice(Math.max(0, match.index - 35), match.index)) ||
    confirmationOf(text, match));
}

const confirmationOf = (text, match) => confirmationBefore.test(text.slice(0, match.index)) &&
  confirmationAfter.test(text.slice(match.index + match[0].length));

function readNamedRule(body) {
  const formulas = [...body.matchAll(formulaMark)];
  const first = formulas[0];
  const name = first?.[1]?.toLowerCase() ?? 'y';
  let remainder = body;
  let line = null;
  let expression = null;
  for (const start of [...formulas].reverse()) {
    const after = start.index + start[0].length;
    const tail = body.slice(after);
    const parsed = readAffineExpression(tail);
    const length = parsed.end || numericTail.exec(tail)?.[0].length || 0;
    remainder = remainder.slice(0, start.index) + ' ' + remainder.slice(after + length);
    if (formulas.length === 1 && parsed.line) {
      line = parsed.line;
      expression = body.slice(start.index, after + length).trim();
    }
  }
  return { line, name, expression, remainder };
}

const propertyQuestion = /^(?:is|are|was|were|does|do|did|can|could|would|will|has|have|should|check if|check whether|verify whether|is it true|to check|at [^,.!?]{1,26},\s*(?:is|does))\b|^(?:是否|能否|这个.{0,15}吗|這個.{0,15}嗎)|^(?:es|tiene|puede)\b/iu;
const declaredWithQuestion = /\b(?:given|for|on|using|follow(?:ing)?|defined by)\s*(?:(?:the |this )?(?:rule|line|function|equation)\s*)?$/iu;
const uncertainProposal = /^(?:(?:i|we) (?:think|guess|believe|assume|suspect)|(?:my|our) (?:answer|attempt|prediction|guess) is|it looks (?:like|as if)|perhaps|maybe)\b|^(?:我想|我猜|也许|也許|もしかして|아마)/iu;

function proposedGraphClaim(query, math = [...query.matchAll(formulaMark)][0]) {
  if (!math || newInput.test(query) || evidenceLead.test(query)) return false;
  const prefix = clearQuestionLead(query.slice(0, math.index)).trim();
  return (propertyQuestion.test(prefix) || uncertainProposal.test(prefix)) && !declaredWithQuestion.test(prefix);
}

function affineInput(text) {
  const normalized = normalizeText(text);
  const starts = [...normalized.matchAll(formulaMark)];
  const explicitInterval = declaredIntervals(normalized).length > 0;
  if (!domainWord.test(normalized) && !mathClaims.test(normalized) && !explicitInterval) return null;
  if (!starts.length && !mathClaims.test(normalized) && !explicitInterval) return null;
  const parsed = readBounds(normalized);
  const { line, name, expression, remainder } = readNamedRule(parsed.body);
  const request = remainder.search(ask);
  const givens = request < 0 ? remainder : remainder.slice(0, request);
  const bounds = parsed.bounds && !otherEndpointClaim.test(givens) &&
    [...givens.matchAll(endpointClaim)].every(([, edge, mark]) => {
      const includes = /^(?:closed|included|filled)$/iu.test(mark);
      return (/^(?:right|upper)$/iu.test(edge) || parsed.bounds.left === includes) &&
        (/^(?:left|lower)$/iu.test(edge) || parsed.bounds.right === includes);
    }) ? parsed.bounds : null;
  return { line, bounds, candidateBounds: parsed.bounds, name, expression, claims: explicitInterval || mathClaims.test(normalized),
    query: request < 0 ? '' : remainder.slice(request).replace(/^[.?!]\s*/u, '').trim() };
}

function relevantFollowUp(text) {
  return Object.values(requestKind).some(expression => expression.test(text)) ||
    queryExample.test(text) || [...text.matchAll(targetAt)].length ||
    /\b(?:this interval|that interval|these endpoints?|show me why|why)\b|这一区间|這一區間|为什么|為什麼|なぜ|왜/iu.test(text);
}

function confirmedTail(text) {
  if (!text.trim()) return '';
  const trimmed = text.trimStart();
  const stop = repairTail.exec(trimmed);
  if (!stop) return null;
  const after = trimmed.slice(stop[0].length).trim();
  return !after || anchoredFollowup.test(after) ? after : null;
}

function bracketAtStart(text) {
  const first = [...text.matchAll(intervalMark)][0];
  if (!first || first.index !== 0) return null;
  const [, lo, lower, upper, hi] = first;
  const bounds = orderedBounds(parseNumber(lower), parseNumber(upper), lo === '[', hi === ']');
  return bounds && { bounds, rest: text.slice(first[0].length) };
}

const sameBounds = (a, b) => a && b && a.low === b.low && a.high === b.high && a.left === b.left && a.right === b.right;

/** Read a correction as one affirmative, fully consumed change tied to this source. */
function correctionOf(query, active) {
  if (disownsCorrection.test(query)) return null;
  const lead = evidenceLead.exec(query);
  const body = query.slice(lead?.[0].length ?? 0);
  if (repairLanguage.test(body.split(/[;；]|[.](?=\s|$)/u)[0])) return null;
  const domain = domainLead.exec(body);
  const bracket = domain && bracketAtStart(body.slice(domain[0].length));
  if (bracket) {
    const remaining = bracket.rest.replace(/^\s*,\s*|\s+/u, '').trimStart();
    const contrast = alternativeOf.exec(remaining);
    if (contrast) {
      const rejected = bracketAtStart(remaining.slice(contrast[0].length));
      const next = rejected && confirmedTail(rejected.rest);
      return rejected && next !== null && sameBounds(rejected.bounds, active.bounds ?? active.candidateBounds) &&
        !sameBounds(rejected.bounds, bracket.bounds) ? { bounds: bracket.bounds, query: next } : null;
    }
    const next = confirmedTail(bracket.rest);
    if (next !== null) return { bounds: bracket.bounds, query: next };
  }
  const open = /^(?:(?:the\s+)?(?:allowed\s+)?(?:domain|inputs?|x(?: values?)?)\s*(?:is|are|runs?|go(?:es)?|range(?:s)?)?\s*)?from\s+/iu.exec(body);
  if (lead && open) {
    const numbers = new RegExp('^(' + NUMBER + ')\\s+(?:to|through)\\s+(' + NUMBER +
      ')\\s*[,，]?\\s*(both\\s+(?:included|excluded|inclusive|exclusive)|inclusive|exclusive)\\b', 'iu')
      .exec(body.slice(open[0].length));
    const next = numbers && confirmedTail(body.slice(open[0].length + numbers[0].length));
    if (numbers && next !== null) {
      const closed = /included|inclusive/iu.test(numbers[3]);
      const bounds = orderedBounds(parseNumber(numbers[1]), parseNumber(numbers[2]), closed, closed);
      if (bounds) return { bounds, query: next };
    }
  }
  if (lead) {
    const claims = [...body.matchAll(endpointClaim)];
    if (claims.length === 1 && claims[0].index === 0) {
      const [statement, edge, mark] = claims[0];
      const next = confirmedTail(body.slice(statement.length));
      const named = edge.toLowerCase();
      const bound = active.bounds ?? (named === 'both' ? active.candidateBounds : null);
      const included = /^(?:closed|included|filled)$/iu.test(mark);
      if (bound && next !== null) {
        const bounds = orderedBounds(bound.low, bound.high,
          named === 'right' || named === 'upper' ? bound.left : included,
          named === 'left' || named === 'lower' ? bound.right : included);
        if (bounds) return { bounds, query: next };
      }
    }
    const formula = ruleLead.exec(body);
    const statement = body.slice(formula?.[0].length ?? 0).trimStart();
    const first = [...statement.matchAll(formulaMark)][0];
    if (first?.index === 0) {
      const text = readNamedRule(statement);
      const next = text.expression && confirmedTail(statement.slice(text.expression.length));
      if (text.line && text.name === active.name && active.bounds && next !== null) {
        return { rule: text, query: next };
      }
    }
  }
  return null;
}

export function intervalStudy(skillId, text, problem, context) {
  if (skillId !== 'math' || typeof text !== 'string' || text.length > 1600) return null;
  const query = normalizeText(text);
  const current = affineInput(query);
  const hasFormula = [...query.matchAll(formulaMark)].length > 0;
  const task = { kind: 'interval', topicId: 'linear' };
  if ((current || problem?.confirmed) && proposedGraphClaim(query)) return { ...task, fromSource: false, needsSourceProof: true };
  const saved = problem?.confirmed && problem.origin !== 'library' && !newInput.test(text) ? affineInput(problem.text) : null;
  const repair = Boolean(saved && evidenceLead.test(query));
  if (current && ((!repair && hasFormula) || current.bounds && !problem?.confirmed)) return { ...current, ...task, fromSource: true };
  const attempted = current?.claims || triesWritingDomain.test(query) || confirmInputs.test(query) ||
    inputDomain.test(query) && [...query.matchAll(intervalMark)].length > 0;
  if (!saved || !repair && (hasFormula ||
      !attempted && !relevantFollowUp(query) && !/[?？]$|端[点點]|끝점|\bendpoints?\b/iu.test(query))) return null;
  const record = context?.intervalRecord;
  const edited = record?.sourceId === problem.id && record.bounds && orderedBounds(
    record.bounds.low, record.bounds.high, record.bounds.left, record.bounds.right);
  const revisedRule = edited && typeof record.rule === 'string' && record.rule.length <= 300 ? readNamedRule(record.rule) : null;
  const savedRule = revisedRule?.line && revisedRule.name === saved.name && !revisedRule.remainder.trim() ? revisedRule : saved;
  const original = originalInterval.test(query);
  const active = { ...saved, ...task, fromSource: false, query, originalExpression: saved.expression,
    line: original ? saved.line : savedRule.line, expression: original ? saved.expression : savedRule.expression,
    bounds: original ? saved.bounds : edited || saved.bounds, intervalRecord: edited ? record : undefined, original };
  const choice = questionPlan(query).units[0].scope !== 'hypothesis' && correctionOf(query, active);
  if (choice && (!original || repair)) {
    const bounds = choice.bounds ?? active.bounds;
    const rule = choice.rule?.expression ?? (revisedRule?.line ? record.rule : undefined);
    return { ...active, original: false, bounds, ...(choice.rule ? { line: choice.rule.line, expression: rule, updatedRule: true } : {}),
      query: choice.query || (choice.rule ? 'Show the rule' : 'Find the domain'),
      updated: true, intervalRecord: { sourceId: problem.id, bounds, ...(rule && { rule }) } };
  }
  if (original && currentInterval.test(query)) {
    const { units, alternate } = questionPlan(query);
    const fields = units.map(({ scope, text }) => scope === 'recorded' &&
      /^(?:(?:what (?:is|was)|show|give|state) )?(?:the )?(?<version>original|initial|current|confirmed|updated) (?<kind>domain|range|output interval)$/iu
        .exec(questionIdentity(text))?.groups);
    if (!alternate && edited && saved.bounds && saved.line && savedRule.line && fields.length === 2 &&
        fields.every(Boolean) && new Set(fields.map(({ version }) => /^(?:original|initial)$/iu.test(version))).size === 2) {
      const readouts = fields.map(({ version, kind }) => {
        const initial = /^(?:original|initial)$/iu.test(version);
        return { original: initial, kind: kind.toLowerCase(), bounds: initial ? saved.bounds : edited,
          line: initial ? saved.line : savedRule.line };
      });
      return { ...active, readouts };
    }
    return { ...active, needsView: true };
  }
  if (competingMembership(query)) return { ...active, competingMembership: true };
  if (repair && hasFormula) return { ...active, needsRule: true };
  if (attempted || [...query.matchAll(endpointClaim)].length || repair && /from|between/iu.test(query)) {
    const affirm = confirmInputs.test(query) || declaredIntervals(query).some(match => confirmationOf(query, match));
    const resolves = current?.bounds && affirm && !disownsCorrection.test(query) && !repairLanguage.test(query) &&
      questionPlan(query).units[0].scope !== 'hypothesis';
    if (!resolves || original) return { ...active, needsConfirmation: true };
    return { ...active, bounds: current.bounds, query: current.query || 'Find the domain',
      updated: true, intervalRecord: { sourceId: problem.id, bounds: current.bounds,
        ...(revisedRule?.line && { rule: record.rule }) } };
  }
  return active;
}

const copy = {
  hint: [
    'Mark the allowed x-values first. Then compare the line’s two boundary values and check which endpoints are included.',
    'Marca los valores permitidos de x. Después compara los dos valores en los extremos y comprueba cuáles se incluyen.',
    '先标出允许的 x，再比较两端的函数值，检查端点是否取到。', '先標出允許的 x，再比較兩端的函數值，檢查端點是否取到。',
    '使える x の範囲を示し、両端の値と、端点を含むかどうかを確かめます。', '가능한 x 범위를 표시하고 양끝의 함수값과 끝점의 포함 여부를 확인하세요.',
  ],
  bounds: [
    'Check both finite x-endpoints and whether each is included. Give a single interval, for example −2 < x ≤ 4.',
    'Comprueba los dos extremos finitos de x y si se incluyen. Da un solo intervalo, por ejemplo −2 < x ≤ 4.',
    '请核对定义域中两个有限的 x 端点及端点是否取到。请用一个区间，例如 −2 < x ≤ 4。',
    '請核對定義域中兩個有限的 x 端點及端點是否取到。請用一個區間，例如 −2 < x ≤ 4。',
    '有限な x の両端と、それぞれを含むかどうかを、−2 < x ≤ 4 のように一つの区間で示してください。',
    '유한한 x의 양 끝점과 포함 여부를 −2 < x ≤ 4처럼 하나의 구간으로 써 주세요.',
  ],
  rule: [
    'Give one linear rule, such as f(x) = 2x + 1. This local check supports coefficients up to 100 in magnitude with at most six decimal places.',
    'Escribe una sola regla lineal, como f(x) = 2x + 1. La comprobación local admite coeficientes de hasta 100 en valor absoluto y seis decimales.',
    '请写一条完整的一次式，例如 f(x) = 2x + 1。本机支持绝对值不超过 100、至多六位小数的系数。',
    '請寫一條完整的一次式，例如 f(x) = 2x + 1。本機支援絕對值不超過 100、至多六位小數的係數。',
    'f(x) = 2x + 1 のように一次式を一つ書いてください。係数は絶対値 100 以下、小数第 6 位まで確認できます。',
    'f(x) = 2x + 1처럼 일차식 하나를 써 주세요. 기기의 확인 범위는 계수 절댓값 100 이하, 소수점 아래 여섯 자리까지예요.',
  ],
  review: [
    'I can read this interval, its output range, or a particular x. Specify the quantity you want to check.',
    'Puedo leer el intervalo, su recorrido o un valor de x. Indica qué quieres comprobar.',
    '可以核对定义域、值域或某个 x。请指出要核对的量。', '可以核對定義域、值域或某個 x。請指出要核對的量。',
    '定義域・値域・特定の x のどれを確かめたいか教えてください。', '정의역, 치역, 특정 x 가운데 무엇을 확인할지 알려 주세요.',
  ],
  unconfirmedGraph: [
    'Treat the values in your question as claims to check. To verify them I need the stated function and, if restricted, its allowed x-values. Your saved question stays here.',
    'Los valores de tu pregunta quedan por comprobar. Necesito la función del enunciado y, si está restringida, sus valores permitidos de x. Tu pregunta sigue guardada.',
    '这里的数值是待核对的说法。请指出原题给出的函数式，若有限定区间，也请给出允许的 x。已保存题面会保留。',
    '這裡的數值是待核對的說法。請指出原題提供的函數式，若有限定區間，也請給出允許的 x。已儲存題面會保留。',
    '質問の数値は確認したい候補として扱います。問題に書かれた式と、範囲が限られる場合は使える x の値を示してください。保存した問題はそのままです。',
    '질문 속 숫자는 확인할 값으로 남겨 둘게요. 문제에 나온 함수식과 범위가 있다면 가능한 x 값을 알려 주세요. 저장한 문제는 그대로예요.',
  ],
  confirm: [
    'Check the exact interval against the original. To apply a correction, write “Use the domain [a, b)” with both numbers and their brackets. Your saved source stays here.',
    'Comprueba el intervalo en el enunciado. Para corregirlo, indica «El dominio es [a, b)» con ambos números y sus corchetes. Se conserva el enunciado.',
    '请对照原题核对区间。确定后，请写「确认定义域是 [a, b)」，填入两个数并标明开闭。原题会保留。',
    '請對照原題核對區間。確定後，請寫「確認定義域是 [a, b)」，填入兩個數並標明開閉。原題會保留。',
    '元の問題で区間を確認してください。修正する場合は「定義域は [a, b)」に両端の数と括弧を書いてください。元の問題は残ります。',
    '원문에서 구간을 확인해 주세요. 고치려면 “정의역은 [a, b)”에 양쪽 수와 괄호를 적으세요. 원문은 그대로 보관돼요.',
  ],
  conflict: [
    'One endpoint cannot be both included and excluded from the same domain. Check which endpoint each statement refers to and which marking applies.',
    'Un extremo no puede incluirse y excluirse del mismo dominio a la vez. Comprueba a qué extremo se refiere cada afirmación y qué marca se aplica.',
    '同一个端点在同一定义域内不能既取到又不取。请对照两条说法分别指哪个端点，以及原题以哪个标记为准。',
    '同一個端點在同一定義域內不能既取到又不取。請對照兩條說法分別指哪個端點，以及原題以哪個標記為準。',
    '同じ定義域で、同じ端点を含める条件と除く条件を同時には使えません。二つの記載がどの端点を指し、どの印が適用されるか確認してください。',
    '같은 정의역에서 끝점 하나가 포함되면서 동시에 제외될 수는 없어요. 두 조건이 가리키는 끝점과 적용할 표시를 확인하세요.',
  ],
  versionOriginal: ['Original problem', 'Enunciado original', '原题', '原題', '元の問題', '원래 문제'],
  versionConfirmed: ['Confirmed version', 'Versión confirmada', '确认后的版本', '確認後的版本', '確認した版', '확인한 버전'],
  currentDomain: [
    'With your confirmed domain {set}.', 'Con el dominio que confirmaste {set}.',
    '按你确认的定义域 {set}。', '按你確認的定義域 {set}。',
    '確認した定義域 {set} で計算します。', '확인한 정의역 {set}을 사용해요.',
  ],
  showRule: [
    'Rule for this version · {rule}.', 'Regla de esta versión · {rule}.',
    '这一版的原式 · {rule}。', '這一版的原式 · {rule}。', 'この版の式 · {rule}。', '이 버전의 식 · {rule}.',
  ],
  currentRule: [
    'With your confirmed rule {rule}.', 'Con la regla que confirmaste {rule}.',
    '按你确认的一次式 {rule}。', '按你確認的一次式 {rule}。',
    '確認した式 {rule} で計算します。', '확인한 식 {rule}을 사용해요.',
  ],
  chooseView: [
    'Which version should I use for this question? Choose the original or the one you confirmed.',
    '¿Qué versión quieres usar aquí? Elige el enunciado original o la versión que confirmaste.',
    '这次要读哪一版？请选择原题，或你确认后的版本。', '這次要讀哪一版？請選擇原題，或你確認後的版本。',
    '元の問題と、確認後の版のどちらを使いますか。', '원래 문제와 확인한 버전 중 어느 쪽을 읽을까요?',
  ],
  domain: ['Allowed inputs · {set}.', 'Entradas permitidas · {set}.', '定义域 · {set}。', '定義域 · {set}。', '定義域 · {set}。', '정의역 · {set}.'],
  ascending: [
    'Output range · {set}. The line rises, so each output limit keeps the inclusion of its matching x-endpoint.',
    'Recorrido · {set}. La recta sube y cada extremo conserva la inclusión de su x correspondiente.',
    '值域 · {set}。直线递增，两个输出端点各保留对应 x 端点的取舍。', '值域 · {set}。直線遞增，兩個輸出端點各保留對應 x 端點的取捨。',
    '値域 · {set}。直線は増加し、各 y の端点は対応する x の端点の含み方を引き継ぎます。',
    '치역 · {set}. 직선이 증가하므로 각 출력 끝점은 해당 x 끝점의 포함 여부를 따릅니다.',
  ],
  descending: [
    'Output range · {set}. The line falls, so the x-endpoints trade places when you order the outputs. Keep each endpoint’s inclusion.',
    'Recorrido · {set}. La recta baja, por lo que se invierte el orden de los extremos. Conserva la inclusión de cada extremo.',
    '值域 · {set}。直线递减，按输出从小到大排列时两端换位，同时保留各端点的取舍。', '值域 · {set}。直線遞減，按輸出從小到大排列時兩端換位，同時保留各端點的取捨。',
    '値域 · {set}。減少するので出力の順序は逆になります。各端点を含むかどうかはそのまま対応します。',
    '치역 · {set}. 감소하므로 출력의 순서가 뒤집힙니다. 각 끝점의 포함 여부는 그대로 따라가요.',
  ],
  constant: [
    'Output range · {set}. Every allowed input gives the same output.',
    'Recorrido · {set}. Todas las entradas permitidas dan el mismo valor.',
    '值域 · {set}。每一个允许的输入都得到同一个输出。', '值域 · {set}。每一個允許的輸入都得到同一個輸出。',
    '値域 · {set}。定義域のどの x でも出力は同じです。', '치역 · {set}. 허용된 모든 입력에서 같은 출력이 나와요.',
  ],
  endpointWork: [
    'At the two x-boundaries, x = {lo} gives y = {yLo}, and x = {hi} gives y = {yHi}. Check each input boundary’s mark before deciding which output limits are reached.',
    'En los extremos de x, x = {lo} da y = {yLo} y x = {hi} da y = {yHi}. Mira la marca de cada extremo para decidir qué valores límite se alcanzan.',
    '把两个边界代入原式，x = {lo} 对应 y = {yLo}，x = {hi} 对应 y = {yHi}。再看每个 x 端点的标记，判断对应的 y 边界是否实际取到。',
    '把兩個邊界代入原式，x = {lo} 對應 y = {yLo}，x = {hi} 對應 y = {yHi}。再看每個 x 端點的標記，判斷對應的 y 邊界是否實際取到。',
    '両端の x を式に代入します。x = {lo} で y = {yLo}、x = {hi} で y = {yHi} です。各端点の印で、対応する境界値に達するかを確かめます。',
    '양쪽 경계를 대입하면 x = {lo}에서 y = {yLo}, x = {hi}에서 y = {yHi}예요. 각 x 끝점 표시를 보고 그 y 경계에 실제로 닿는지 확인하세요.',
  ],
  include: [
    'x = {x} belongs to {set}.', 'x = {x} pertenece a {set}.', 'x = {x} 属于 {set}。', 'x = {x} 屬於 {set}。', 'x = {x} は {set} に含まれます。', 'x = {x}는 {set}에 속해요.',
  ],
  value: [
    'x = {x} belongs to {set}. Substituting gives {f} = {value}.',
    'x = {x} pertenece a {set}. Al sustituir, {f} = {value}.',
    'x = {x} 属于 {set}。代入原式得 {f} = {value}。', 'x = {x} 屬於 {set}。代入原式得 {f} = {value}。',
    'x = {x} は {set} に含まれます。代入すると {f} = {value} です。',
    'x = {x}는 {set}에 포함돼요. 대입하면 {f} = {value}예요.',
  ],
  outside: [
    'x = {x} is outside the allowed inputs {set}. This restricted function is undefined there.',
    'x = {x} queda fuera de {set}. La función restringida no está definida allí.',
    'x = {x} 不属于定义域 {set}。这个受限函数在该点无定义。', 'x = {x} 不屬於定義域 {set}。這個受限函數在該點無定義。',
    'x = {x} は定義域 {set} に含まれず、この関数の値は定義されません。',
    'x = {x}는 정의역 {set}에 속하지 않으므로 이 함수에서 정의되지 않아요.',
  ],
  low: ['The minimum is {value}.', 'El mínimo es {value}.', '最小值是 {value}。', '最小值是 {value}。', '最小値は {value} です。', '최솟값은 {value}예요.'],
  high: ['The maximum is {value}.', 'El máximo es {value}.', '最大值是 {value}。', '最大值是 {value}。', '最大値は {value} です。', '최댓값은 {value}예요.'],
  noLow: [
    'The outputs approach {value} from above. This lower boundary is excluded, so there is no minimum.',
    'Los valores se acercan a {value} por arriba. Ese límite queda excluido y no hay mínimo.',
    '输出从上方靠近 {value}。下端点未取到，所以没有最小值。', '輸出從上方靠近 {value}。下端點未取到，所以沒有最小值。',
    '出力は上から {value} に近づきます。この端点を含まないため最小値はありません。', '출력은 위에서 {value}에 가까워져요. 이 끝점을 포함하지 않아 최솟값이 없어요.',
  ],
  noHigh: [
    'The outputs approach {value} from below. This upper boundary is excluded, so there is no maximum.',
    'Los valores se acercan a {value} por abajo. Ese límite queda excluido y no hay máximo.',
    '输出从下方靠近 {value}。上端点未取到，所以没有最大值。', '輸出從下方靠近 {value}。上端點未取到，所以沒有最大值。',
    '出力は下から {value} に近づきます。この端点を含まないため最大値はありません。', '출력은 아래에서 {value}에 가까워져요. 이 끝점을 포함하지 않아 최댓값이 없어요.',
  ],
};

const endpoints = ({ low, high, left, right }) => low === high ? '{' + intervalLabel(low) + '}' :
  (left ? '[' : '(') + intervalLabel(low) + ', ' + intervalLabel(high) + (right ? ']' : ')');

function imageOf(bound, line) {
  const low = intervalOutput(line, bound.low).label;
  const high = intervalOutput(line, bound.high).label;
  return line.m === 0 ? { low, high, left: true, right: true } : line.m < 0 ?
    { low: high, high: low, left: bound.right, right: bound.left } :
    { low, high, left: bound.left, right: bound.right };
}

const methodAsk = /^(?:why\b|how (?:do|did|does|would|can)\b[^.!?]{0,65}\b(?:tell|find|know|determine|work out|decide|give|compute|obtain|use|affect|change)|(?:explain|show|justify|give|describe|provide|include|walk me through)\s+(?:me\s+)?(?:your |the |this |those |an? )?(?:how|why|working|work|steps?|method|reasoning|reason|explanation|endpoint (?:work|calculation|marks)))\b|为什么|為什麼|说明(?:计算过程|端点)|說明(?:計算過程|端點)|なぜ|端点.{0,12}説明|왜|끝점.{0,15}설명/iu;

function intervalPhrases(text) {
  for (const lang of ['en', 'es', 'zh', 'ja', 'ko']) {
    const phrases = coordinatedOutputs(text, lang);
    if (phrases) return phrases;
  }
  return [text];
}

function intervalRequests(text) {
  const words = questionIdentity(text);
  const requests = Object.entries(requestKind).filter(([id, expression]) => expression.test(words) &&
    (id !== 'domain' || !membershipOnly.test(words) || /\b(?:find|give|state) (?:the )?domain\b/iu.test(words))).map(([id]) => ({ id }));
  if (methodAsk.test(words) && !otherAsk.test(words)) requests.push({ id: 'method' });
  const values = [...words.matchAll(functionAt)].map(([, fn, value]) => ({ fn: fn.toLowerCase(), value }))
    .concat([...words.matchAll(targetAt)].map(([, value]) => ({ value })));
  for (const { fn, value } of values) requests.push({ id: 'value', fn, x: parseNumber(value) });
  return requests;
}

function rangeReadout(range, line) {
  return block(line.m === 0 || range.low === range.high ? copy.constant :
    line.m < 0 ? copy.descending : copy.ascending, { set: endpoints(range) });
}

export function solveInterval(task) {
  const { line, bounds, name, query } = task;
  const hint = block(copy.hint);
  if (task.needsSourceProof) return checkedReadout({ hint, checked: [], open: [block(copy.unconfirmedGraph)] });
  if (task.readouts) {
    const checked = task.readouts.map(({ original, kind, bounds, line }) => {
      const value = kind === 'domain' ? block(copy.domain, { set: endpoints(bounds) }) : rangeReadout(imageOf(bounds, line), line);
      const label = copy[original ? 'versionOriginal' : 'versionConfirmed'];
      return { ...value, lines: value.lines.map((text, i) => label[i] + ' · ' + text) };
    });
    return checkedReadout({ hint, checked, open: [], details: {
      retainStudy: true, preservePlan: true,
      sources: [source('math.linear.interval', '用允许的输入核对端点与值域')],
    } });
  }
  if (task.needsRule || task.needsView) return checkedReadout({
    hint, checked: [], open: [block(task.needsRule ? copy.rule : copy.chooseView)],
  });
  if (task.competingMembership || competingMembership(query)) {
    return checkedReadout({ hint, checked: [], open: [block(copy.conflict)] });
  }
  if (task.needsConfirmation) return checkedReadout({ hint, checked: [], open: [block(copy.confirm)] });
  const checked = [], open = [];
  const range = bounds && line ? imageOf(bounds, line) : null;
  const units = questionPlan(query).units.flatMap(unit => unit.scope === 'recorded'
    ? intervalPhrases(unit.text).map(text => ({ ...unit, text })) : [unit]);
  const scene = bounds && line ? { kind: 'line-interval', ...line, ...bounds } : undefined;
  const visited = new Set();
  for (const unit of units.slice(0, 6)) {
    if (unit.scope !== 'recorded' || alteredQuery.test(unit.text)) { open.push(block(copy.review)); continue; }
    const requests = intervalRequests(unit.text);
    if (!requests.length || otherAsk.test(unit.text)) open.push(block(copy.review));
    for (const { id, fn, x } of requests) {
      const key = id + ':' + (fn ?? '') + ':' + (x ?? '');
      if (visited.has(key)) continue;
      visited.add(key);
      if (id === 'rule') {
        if (task.expression) checked.push(block(copy.showRule, { rule: task.expression }));
        else open.push(block(copy.rule));
        continue;
      }
      if (!bounds) { open.push(block(copy.bounds)); continue; }
      const set = endpoints(bounds);
      if (id === 'domain') checked.push(block(copy.domain, { set }));
      else if (id === 'value') {
        if (!intervalCoordinate(x) || fn && fn !== name) { open.push(block(copy.review)); continue; }
        const included = (x > bounds.low || bounds.left && x === bounds.low) && (x < bounds.high || bounds.right && x === bounds.high);
        const shown = { x: intervalLabel(x), set };
        if (!included) checked.push(block(copy.outside, shown));
        else if (membershipOnly.test(unit.text) && !/\b(?:evaluate|calculate|compute)\b|函数值|函數值|値を|함수값/u.test(unit.text) && !fn) checked.push(block(copy.include, shown));
        else if (!line) open.push(block(copy.rule));
        else {
          const value = intervalOutput(line, x).label;
          checked.push(block(copy.value, { ...shown, f: name === 'y' ? 'y' : name + '(' + shown.x + ')',
            value }));
        }
      } else if (!range) open.push(block(copy.rule));
      else if (id === 'method') checked.push(block(copy.endpointWork, { lo: intervalLabel(bounds.low), hi: intervalLabel(bounds.high),
        yLo: intervalOutput(line, bounds.low).label, yHi: intervalOutput(line, bounds.high).label }));
      else if (id === 'range') checked.push(rangeReadout(range, line));
      else if (id === 'min') checked.push(block(range.left ? copy.low : copy.noLow, { value: range.low }));
      else if (id === 'max') checked.push(block(range.right ? copy.high : copy.noHigh, { value: range.high }));
    }
  }
  if (task.updated && checked.length) {
    const confirmed = task.updatedRule ? block(copy.currentRule, { rule: task.expression }) : block(copy.currentDomain, { set: endpoints(bounds) });
    checked[0] = { ...checked[0], lines: checked[0].lines.map((line, index) => confirmed.lines[index] + '\n' + line) };
  }
  return checkedReadout({ hint, checked, open, omitted: units.length > 6,
    details: { scene: task.original ? undefined : scene, retainStudy: Boolean(task.original),
      context: { intervalTransfer: Boolean(scene), intervalRecord: task.intervalRecord },
      sources: [source('math.linear.interval', '用允许的输入核对端点与值域')] } });
}

export function intervalPracticeCopy(m, b, low, high) {
  const decreasing = m < 0;
  const rule = 'f(x) = ' + intervalLabel(m) + 'x ' + (b < 0 ? '− ' : '+ ') + Math.abs(b);
  const domain = (decreasing ? '[' : '(') + intervalLabel(low) + ', ' + intervalLabel(high) + (decreasing ? ')' : ']');
  const edge = decreasing ? low : high;
  const value = m * edge + b;
  const setup = rule + ', x ∈ ' + domain + '. ';
  return {
    prompt: [
      'What is the largest value the function actually reaches?', '¿Cuál es el mayor valor que alcanza la función?',
      '函数实际取到的最大值是多少？', '函數實際取到的最大值是多少？', 'この関数が実際にとる最大値は何ですか。', '함수가 실제로 갖는 최댓값은 얼마인가요?',
    ].map(line => setup + line),
    feedback: [
      'Correct. The larger output is at the included endpoint x = {edge}. Its value is {value}.',
      'Correcto. El valor mayor está en el extremo incluido x = {edge}. Vale {value}.',
      '正确。输出较大的一端 x = {edge} 在定义域内，函数值为 {value}。',
      '正確。輸出較大的一端 x = {edge} 在定義域內，函數值為 {value}。',
      '正解です。大きい方は、定義域に含まれる端点 x = {edge} で {value} です。',
      '맞았어요. 더 큰 값은 정의역에 포함된 끝점 x = {edge}에서 나오는 {value}예요.',
    ].map(line => line.replace('{edge}', intervalLabel(edge)).replace('{value}', intervalLabel(value))),
    hint: copy.hint,
    value,
  };
}

export function intervalPractice(random) {
  const slope = random(2, 6) * (random(0, 1) ? 1 : -1);
  const intercept = random(-4, 5);
  const low = random(-4, 1);
  const high = low + random(2, 5);
  const copy = intervalPracticeCopy(slope, intercept, low, high);
  return { ...numericPractice('interval:' + [slope, intercept, low, high].join(','), copy.prompt[2], copy.value, copy.feedback[2]),
    hint: copy.hint[2] };
}
