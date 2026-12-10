import { normalizeText } from './common.mjs';

const numericRun = /(?<![\p{L}\p{N}_])[-+]?(?:\d+(?:[.,]+\d+)*|[.,]+\d+)/gu;
const singleDecimal = /^[-+]?(?:\d+(?:[.,]\d+)?|\.\d+)$/u;
const strandedUnit = /^,\s*(?:(?:mm|cm|m|km|s|ms|ft|kg|g|ml|l|seconds?|metres?|meters?)\b|毫米|厘米|公尺|米|秒|%|°)/iu;
const numberContinuation = /^(?:[.,]{2}|[eE][+-]?\d|[₀-₉⁰¹²³⁴⁵⁶⁷⁸⁹])|^\s*(?:[+\-×*^=÷]\s*[+-]?(?:\d|\.\d)|\/(?!\s*[+-]?(?:\d|\.\d)))/u;
const repeatedFraction = /\d\s*\/\s*[+-]?(?:\d+(?:[.,]\d+)?|\.\d+)\s*\//u;
const coefficientClause = /^(?:(?:and|then|check|count|tell|show|explain|is|does|do|what|which|how|why|so|but|please|now)\b|in (?:the )?(?:same|given|original|this) (?:equation|reaction)\b|\p{Script=Han})/iu;
const mixedCoefficient = /^(?:[eE][+-]?\d|and\s+(?:[+\-\d]|(?:a |one )?half\b|(?:a |one )?quarter\b)|又[一二三四五六七八九十\d])/iu;

const editValue = /(?<![a-z0-9_])[-+]?(?:\d|\.\d)/iu;
const negativeEditStarts = [
  /\b(?:not|don['’]t|never|without|avoid)\s+(?:(?:want|need)\s+to\s+)?(?:chang(?:e|ing)|set(?:ting)?|adjust(?:ing)?|replac(?:e|ing)|updat(?:e|ing)|edit(?:ing)?|modif(?:y|ying)|increas(?:e|ing)|decreas(?:e|ing)|use)\b/iu,
  /\b(?:no\s+(?:(?:quiero|necesito|debo|debes?)\s+)?|sin\s+)(?:cambi\p{L}*|ajust\p{L}*|fij\p{L}*|modific\p{L}*|pongas|poner|sustitu\p{L}*)/iu,
  /(?:不要|不必|不用|不应|不應|请勿|請勿|别|別|无须|無須|不需要|不想)[^。！？；]{0,36}?(?:更改|改[成为為到動动]?|设为|設為|设定|設定|调整|調整|换成|換成|修改)/u,
];
const negativeEditEnds = /(?:変更|修正|更新|設定|調整)(?:は|を)?(?:しない|しなくて|してはいけ|する必要はありません|しません)|(?:変え|換え)(?:ない|なくて|ません|る必要はありません)|(?:바꾸|변경하|수정하|설정하|조정하|교체하)지\s*(?:마|말|않)/u;
const editDirective = /\b(?:change|set|update|adjust|replace|modify|cambia|ajusta|fija|modifica)\b|改(?:成|为|為|到)|設為|设为|変更|바꿔|변경/iu;
const withdrawEdit = /\b(?:scratch that|cancel that (?:change|edit)|never mind|keep it as it is|olvida ese cambio)\b|(?:刚才|剛才).{0,12}(?:不改|撤销|撤銷)|やっぱり.{0,18}(?:変えない|変更しない)|방금.{0,18}취소/iu;

export const SCENE_EDIT_NOT_CONFIRMED = '当前数值未改动。可以继续问原值，或写明一项要改的数值。';

/** An expressly negated or withdrawn value is never a new diagram value. */
export function hasConflictingSceneEdit(input) {
  const text = normalizeText(input);
  if (editValue.test(text) && editDirective.test(text) && withdrawEdit.test(text)) return true;
  const clauses = text.split(/[!?;。！？；\n]+|\.(?!\d)|,\s+(?=[\p{L}¿¡])/u);
  return clauses.some(clause => {
    if (editValue.test(clause) && negativeEditEnds.test(clause)) return true;
    return negativeEditStarts.some(pattern => {
      const match = pattern.exec(clause);
      return Boolean(match && editValue.test(clause.slice(match.index + match[0].length)));
    });
  });
}

const sceneEditRequests = [
  /^(?:(?:please|now|just|only)\b[\s,]*){0,3}(?:change|set|adjust|update|revise|replace|use|raise|lower|increase|decrease|balance|multiply|double|triple|halve|flip|reverse|switch|let|make)\b/iu,
  /^(?:keep(?:ing)?|maintain(?:ing)?)\b[^.!?]{0,68}(?:\band\b|[,.;])\s*(?:now\s+)?(?:change|set|adjust|update|replace|use|increase|decrease)\b/iu,
  /^(?:what if|if|when)\s+(?:(?:the|its)\s+)?(?:[mbtvx]|[a-z]{2,3}|slope|intercept|speed|velocity|origin|time|coefficient)\s*(?:=|(?:is|were|becomes)\b)\s*[-+]?(?:\d|\.\d)/iu,
  /^(?:por favor[,\s]+|ahora[,\s]+)?(?:cambia|cambie|cambiar|ajusta|ajuste|fija|establece|pon|usa|modifica|sustituye)\b|^mant[eé]n\b[^.!?]{0,68}\by\s+(?:cambia|ajusta|fija|pon|usa)\b/iu,
  /^(?:(?:只|先|请|請|如果|现在|現在)\s*){0,3}(?:把|将|將)?[^。！？；]{0,46}?(?:改成|改为|改為|改到|设为|設為|换成|換成|更改为|更改為|調整為|调整为)\s*(?:[-+]?(?:\d|\.\d)|[A-Za-z]{2}\s*[×x]\s*[A-Za-z]{2})/u,
  /^(?:\p{Lu}{1,3}|傾き|切片|速さ|速度|時間|係数)[^。！？]{0,45}?(?:変更して|変更すると|変えて|変えると|設定して|設定すると)/u,
  /^(?:\p{Lu}{1,3}|기울기|절편|속력|속도|시간|계수)(?:[^.?!]|\.(?=\d)){0,45}?(?:바꿔|바꾸면|변경해|변경하면|설정해|설정하면)/u,
  /^(?:the\s+)?(?:price|cost)\s+(?:per|of (?:one|each))\b[^.!?]{0,48}\s+changes?\s+to\s+[$£€]\s*\d/iu,
  /^(?:[mbvtx]|y)\s*=|^(?:data|observations|datos|数据|數據|观察|觀察|観測|관찰)\s*[:：]/iu,
];
const originCorrection = /^(?:(?:it|the (?:cart|car|robot|object))\s+)?actually\s+(?:starts?|started|begins?)\s+(?:at|from)\s+(?:x0|x₀)\s*=\s*[-+]?(?:\d|\.\d)/iu;

const knownFields = {
  m: /\b(?:slope|m)\b|斜率|傾き|기울기/iu,
  b: /\b(?:intercept|b)\b|截距|切片|절편/iu,
  origin: /\b(?:origin|starting position)\b|起点|起點|原点|원점/iu,
  velocity: /\b(?:velocity|speed)\b|速度|速率|速さ|속도|속력/iu,
  time: /\b(?:time|duration)\b|时间|時間|시간/iu,
};
const keepValues = /(?:^|[,.;]\s*)(?:(?:and|but)\s+)?(?:keep(?:ing)?|leave)\b\s+([^.!?]{1,65}?)(?=\s+(?:and\s+(?:now\s+)?(?:change|set|adjust|use)|unchanged\b|the same\b)|[.!?;,]|$)/giu;
const checkedSlots = {
  line: ['m', 'b', 'reference'],
  triangle: ['points', 'legs', 'unit'],
  motion: ['origin', 'velocity', 'time'],
  balance: ['species'],
  evidence: ['labels', 'values', 'unit'],
  genetics: ['parents'],
};

/** An active command or an explicit new value is required to change a checked fact. */
export function requestsSceneEdit(text, slots) {
  const normalized = normalizeText(text);
  for (const [, retained] of normalized.matchAll(keepValues)) {
    if (slots.some(slot => knownFields[slot]?.test(retained))) return false;
  }
  const active = normalized
    .replace(/^(?:on|in|for|with|using) (?:this|the same|the current|these|the checked) (?:graph|diagram|table|equation|pair of lines|two lines|line comparison)[,:]\s*/iu, '')
    .replace(/^(?:keep|leave) [^.!?]{1,68} (?:unchanged|the same)[.;]\s*/iu, '');
  if (originCorrection.test(active)) return slots.every(slot => slot === 'origin');
  return sceneEditRequests.some(pattern => pattern.test(active));
}

export function changedSceneFacts(before, after) {
  if (!before || !after || before.kind !== after.kind) return [];
  return (checkedSlots[before.kind] ?? []).filter(key => JSON.stringify(before[key]) !== JSON.stringify(after[key]));
}

export const INCOMPLETE_SCENE_NUMBER = '请把要修改的数值完整写成一个数。当前图和已核对的条件保持原值。';
export const INCOMPLETE_X_NUMBER = '请给出一个明确的 x 值，例如 x=1.5。';
export const WHOLE_COEFFICIENT = '请指明图中一种已存在的粒子式，以及 1 到 24 的整数系数。';

/** Reject a broken token before a skill can mistake its prefix for a valid edit. */
export function incompleteSceneNumber(input) {
  const text = normalizeText(input);
  for (const match of text.matchAll(numericRun)) {
    const [literal] = match;
    const after = text.slice(match.index + literal.length);
    if (!singleDecimal.test(literal) || numberContinuation.test(after) ||
        /^,\s*$/u.test(after) || strandedUnit.test(after)) return { literal, index: match.index };
  }
  return repeatedFraction.test(text) ? { literal: '', index: -1 } : null;
}

/**
 * Read a coefficient as an integer field. Its suffix may start a new clause,
 * but must not extend the number, attach a unit, or leave part of an expression.
 */
export function readIntegerEdit(input) {
  const text = normalizeText(input);
  const match = /^([1-9]\d*)([\s\S]*)$/u.exec(text);
  if (!match || incompleteSceneNumber(text)) return undefined;
  const [, literal, rest] = match;
  if (!rest) return Number(literal);
  if (!/^[\s.,;!?、。\p{Script=Han}]/u.test(rest)) return undefined;
  const continuation = rest.trimStart();
  if (/^[.!?。]$/u.test(continuation)) return Number(literal);
  const separator = /^[.,;!?、。]\s*/u.exec(continuation)?.[0];
  const clause = separator ? continuation.slice(separator.length) : continuation;
  if (strandedUnit.test(',' + clause) || mixedCoefficient.test(clause) ||
      !(separator ? /^[\p{L}¿¡]/u.test(clause) : coefficientClause.test(clause))) return undefined;
  return Number(literal);
}
