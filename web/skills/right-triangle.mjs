import { validateScene } from '../scene/schema.mjs';
import { geometryCopy, triangleReadingCopy, triangleValues } from '../i18n/geometry.mjs';
import { attemptFeedback, block, clarifyBlock, verifiedBlocks } from '../i18n/lesson-blocks.mjs';
import { parseLeg } from '../ocr/triangle-review.mjs';
import { clarify, isShortWhy, normalizeText, numericPractice, source, supported } from './common.mjs';
import { LEARNING_ATTEMPT, learnerAttempt } from './learner-attempt.mjs';
import { incompleteSceneNumber } from './number-edit.mjs';

export const triangleTopicId = 'right-triangle';
export const triangleTopic = Object.freeze({
  id: triangleTopicId, title: '直角三角形', description: '从标出的直角和两条直角边求斜边。', fromPhoto: true,
});
export const triangleSourceId = 'math.right-triangle';
const evidence = source(triangleSourceId, '勾股定理：直角三角形');

export const TRIANGLE_UNCOVERED = '请告诉我你要改哪条已确认的直角边、改成多长。只支持同一单位下用两条直角边求斜边。';
export const TRIANGLE_VALUE = '请把边长写成一个完整的正数，并沿用原图单位。当前图的条件保持不变。';
export const TRIANGLE_TARGET = '这张图只能改一条已确认的直角边，再求斜边。请核对所求的边，或另开一道题。';
export const TRIANGLE_START = '请先展开原题的讲解，再改图上已确认的边长。';

const edge = '(?<edge>[A-Z]{2})(?![A-Za-z])';
const units = {
  mm: /^(?:mm|millimeters?|mil[ií]metros?|毫米|ミリ(?:メートル)?|밀리미터)$/iu,
  cm: /^(?:cm|centimeters?|cent[ií]metros?|厘米|釐米|公分|センチ(?:メートル)?|센티미터)$/iu,
  m: /^(?:m|meters?|metres?|metros?|公尺|米|メートル|미터)$/iu,
  in: /^(?:in|inches?|pulgadas?|英寸|インチ|인치)$/iu,
  ft: /^(?:ft|feet|foot|pies|英尺|フィート|피트)$/iu,
};
const unitPattern = Object.values(units).map(pattern => pattern.source.slice(1, -1)).join('|');
const amount = '(?<length>[+-]?\\d+(?:[.,]\\d{1,2})?)\\s*(?<unit>' + unitPattern + ')?';
const statements = [
  String.raw`(?:please\s+)?(?:change|set|make|adjust)\s+(?:the\s+)?(?:(?:side|leg|segment)\s+)?${edge}\s*(?:to\b|=)\s*${amount}`,
  String.raw`(?:(?:what\s+)?if|suppose(?:\s+that)?|say)\s+(?:the\s+)?(?:(?:side|leg|segment)\s+)?${edge}\s*(?:is\b|was\b|were\b|measured?\b|=)\s*${amount}(?:\s+(?:instead|now))?`,
  String.raw`${edge}\s*(?:=|(?:now\s+)?(?:is|measures)\s+)\s*${amount}`,
  String.raw`(?:cambia|ajusta|si|sup[oó]n(?:\s+que)?)\s+(?:el\s+(?:lado|cateto|segmento)\s+)?${edge}\s*(?:a\b|mide\b|midiera\b|fuera\b|=)\s*${amount}`,
  String.raw`ahora\s+(?:el\s+(?:lado|cateto|segmento)\s+)?${edge}\s+(?:mide|vale)\s+${amount}`,
  String.raw`(?:如果|假[如设設]|若|把|將|将)?\s*(?:[线線]段|直角[边邊])?\s*${edge}\s*(?:改成|改[为為]|改到|[设設][为為]|[长長](?:[为為])?|[为為]|是|=)\s*${amount}`,
  String.raw`${edge}\s*(?:を|が|は)\s*${amount}\s*(?:に(?:変えて|変更して|すると|変えたら)|(?:だと|なら|だったら|になると))`,
  String.raw`${edge}\s*(?:를|을|가|이|는|은)\s*${amount}\s*(?:(?:으?로)\s*(?:바꿔|바꾸면|변경해)(?:\s*주세요)?|(?:라면|이면|일 때))`,
].map(pattern => new RegExp('^' + pattern.trim() + '$', 'iu'));

const conditional = /^(?:what\s+)?(?:if|suppose|imagine|assume|say|si|sup[oó]n)\b|^(?:如果|假[如设設]|若)|(?:変えたら|変更したら|になると|(?:だと|なら|だったら)|이라면|라면|이면|일 때)$/iu;
const relativeClause = new RegExp('^(?:(?:what\\s+)?if|suppose(?:\\s+that)?)\\s+(?:the\\s+)?(?:(?:side|leg|segment)\\s+)?' +
  edge + '\\s*(?:were|was|is)\\s+(?<factor>twice|double|half|three times)\\s+(?:of\\s+)?(?:its|the)\\s+(?:current|confirmed)\\s+length$', 'iu');
const factors = { twice: 2, double: 2, half: 0.5, 'three times': 3 };
const keepOther = /[.;?]\s*(?:please\s+)?(?:keep|leave)\s+(?:(?:side|leg|segment)\s+)?([A-Z]{2})\s+(?:as (?:drawn|shown)|unchanged)$/iu;

const namedOrHypotenuse = String.raw`(?:the\s+(?:new\s+)?hypotenuse(?:\s+${edge})?|(?:(?:side|segment)\s+)?(?<named>[A-Z]{2})(?![A-Za-z]))`;
const questions = [
  String.raw`(?:what (?:is|would|would be) (?:the length of )?|what['’]s (?:the length of )?|how long (?:is|would) |what length would )${namedOrHypotenuse}(?:\s+(?:be|have|measure))?(?:\s+now)?`,
  String.raw`(?:cu[aá]nto (?:mide|medir[ií]a)|cu[aá]l es(?: la longitud de)?)\s+(?:la hipotenusa(?:\s+${edge})?|(?:el\s+lado\s+)?(?<named>[A-Z]{2}))(?:\s+ahora)?`,
  String.raw`(?:那么现在|那麼現在|那么|那麼|现在|現在)?\s*(?:斜[边邊](?:\s*${edge})?|(?:[线線]段)?\s*(?<named>[A-Z]{2}))(?:的[长長]度|[长長]度)?\s*(?:[会會]有)?(?:多[长長]|是多少|是多少呢|有多[长長]|[变變]成多少)`,
  String.raw`(?:では|じゃあ)?\s*(?:斜辺(?:\s*${edge})?|(?<named>[A-Z]{2}))(?:の長さ)?は\s*(?:今)?(?:いくら|何(?:センチ|cm)?)(?:ですか|になりますか)?`,
  String.raw`(?:이제\s*)?(?:빗변(?:\s*${edge})?|(?<named>[A-Z]{2}))(?:의\s*길이)?(?:는|이)?\s*(?:얼마|몇)(?:인가요|예요|가 되나요)?`,
].map(pattern => new RegExp('^' + pattern.trim() + '$', 'iu'));
const lessonQuestion = /^(?:(?:show|explain|calculate)\s+(?:(?:the|this)\s+)?(?:hypotenuse|result|formula)|explain|show the solution|展开讲解|展开|解释|展開講解|看講解|explica|muestra la solución|解説して|풀이를 보여줘)$/iu;
const triangleTerm = /hypotenuse|right[\s-]angle|hipotenusa|cateto|斜[边邊辺]|直角[边邊辺]|빗변|직각변/iu;
const hypotenuseWord = /\bhypotenuse\b|\bhipotenusa\b|斜[边邊辺]|빗변/iu;
const originalFigure = /\b(?:original|initial) (?:photo|picture|figure|diagram|triangle|question|problem|situation|givens|measurements|hypotenuse|distance|length|separation)\b|\b(?:photo|figure|diagram|triangle|drawing|hipotenusa|figura|foto|tri[aá]ngulo|situaci[oó]n) original\b|\bbefore (?:(?:the|that|this) (?:change|edit|update)|(?:we |I |you )?changed)\b|原[图圖题題]|最初|元の(?:写真|図|問題)|원래(?:의)?\s*(?:사진|그림|빗변)/iu;
const printedSource = /\b(?:original (?:photo|picture|image|crop|scan|diagram|figure)|(?:foto|imagen|figura|recorte) original)\b|原(?:始)?(?:照片|照相|[图圖]|卷|影像)|元の(?:写真|画像|図)|원본\s*(?:사진|그림|이미지)|원래(?:의)?\s*(?:사진|그림)/iu;
const photoSourcePhrase = new RegExp(String.raw`(?:\b(?:in|on|from|en|de)\s+(?:(?:the|my|la|el)\s+)?)?(?:${printedSource.source})`, 'iu');
const printedDetail = /\b(?:print(?:ed)?|written|inscribed|labels?|labell?ed|mark(?:ing|ed)?s?|symbols?|annotations?|drawn)\b|\b(?:marca|s[ií]mbolo|impres[oa]|etiqueta)\b|印[著着刷有了的]|[标標][记記注着了的]|符号|符號|印字|記号|ラベル|인쇄|표시|기호/iu;
const sideIdentifier = /\b(?:side|segment|leg|hypotenuse)\s+(?:(?:labell?ed|marked)\s+(?:as\s+)?|with\s+(?:the\s+)?label\s+)[A-Z]{2}\b/giu;
const qualifiedPhotoSide = /(?:\b(?:side|segment|leg|edge|hypotenuse|diagonal|hipotenusa|lado(?!\s+de\b)|segmento|cateto)\s+(?:(?:labell?ed|marked|named|called)\s+(?:as\s+)?)?|(?:[线線]段|[边邊辺]|변)\s*)([A-Z]{2})(?![A-Za-z])/giu;
const besidePhotoSide = /\b(?:beside\s+|next\s+to\s+|alongside\s+|junto\s+a\s+(?!(?:la|el)\b))([A-Z]{2})(?![A-Za-z])/giu;
const printedLength = /\b(?:length|number|value|measurement|longitud|n[uú]mero|medida)\b|[数數][值字]|[长長]度|長さ|数値|수치|숫자|길이/iu;
const anotherMark = /\b(?:other|extra|different|symbols?|degrees?|angle|serial|page|question number|not|instead)\b|另外|其[他它]|角度|符号|符號|記号|기호/iu;
const calculateHypotenuse = /^(?:(?:please\s+)?(?:calculate|compute|find) (?:the )?(?:length of the )?hypotenuse(?: length)?|calcula(?:r)? (?:la longitud de )?la hipotenusa|(?:请|請)?(?:计算|計算|求(?:出)?)\s*斜[边邊](?:的)?[长長]度|斜辺の長さを(?:求めて|計算して)(?:ください)?|빗변(?:의)?\s*길이를?\s*(?:구해|계산해)\s*(?:주세요)?)$/iu;
const currentFigure = /\b(?:current|updated|edited) (?:picture|figure|diagram|graph|triangle|situation|measurements|hypotenuse|distance|length|separation)\b|\b(?:hipotenusa|figura|tri[aá]ngulo|situaci[oó]n) actual\b|当前|當前|现在|現在|今の|현재|지금/iu;
const readLengthQuestion = /^(?:(?:on|in|from|before|after) (?:the )?[^,]{1,40},\s*)?(?:what (?:is|was)|what (?:did|does) (?:the )?(?:[a-z]{2}|hypotenuse) measure|what['’]s|how long (?:is|was)|how much (?:is|was)|read|remind me)\b|\b(?:cu[aá]nto mide|cu[aá]nto med[ií]a|cu[aá]l era|cu[aá]l es)\b|(?:多少|多[长長]|いくら|何\s*(?:cm|センチ)|얼마|몇)/iu;
const whyChange = /^(?:why|por qu[eé]|为什么|為什麼|なぜ|どうして|왜)\b|^(?:为什么|為什麼|なぜ|どうして|왜)/iu;
const asksAboutChange = /\b(?:chang(?:e|ed|es)|longer|shorter|increase[ds]?|decrease[ds]?|stays?|unchanged)\b|cambi|[变變]|不[变變]|変わ|変化|바뀌|변했/iu;
const anotherInstruction = /\b(?:if|suppose|assume|set|replace|adjust|convert)\b|(?:改成|改[为為]|假[设設]|如果|换算|換算)/iu;
const dualRead = /\band\b|\bboth\b|[?;；]|(?:和|與|与|以及|それから|と今|그리고)/iu;
const noDualRead = /\b(?:don['’]t|do not|instead|only|except|neither|unknown|why|whether|area|perimeter|volume|degrees?|angle|coordinates?)\b|不要|不必|只看|仅看|面积|面積|周[长長]|角度|だけ|만 읽/iu;
function sameLengthQueries(text) {
  const requests = text.split(/[?;；]\s*(?=\p{L})|\band\s+(?=(?:what|how|where|which|why|is|did|does|can|give|tell|show)\b)/iu);
  return requests.length <= 2 && requests.every(request => readLengthQuestion.test(request.trim()));
}
function repeatedHypotenuse(text) {
  const requests = text.split(/\s*(?:[?;]\s*(?:and\s+)?|,?\s+and\s+)(?=(?:what|how)\b)/iu);
  if (requests.length !== 2) return false;
  const [original, current] = requests.map(part => part.trim().replace(/,$/u, ''));
  return /^(?:what (?:is|was) the (?:length of the )?|how long (?:is|was) the )original hypotenuse$/iu.test(original) &&
    /^(?:what (?:is|was) the (?:current|updated|edited) one|how long is it now)$/iu.test(current);
}
export const TRIANGLE_READ = '请说明要查看原图，还是改动后的当前图。现在的图和已确认的原题都保留。';
const keptStatement = new RegExp(edge + '\\s+(?:stayed at|remained at|still measures|was kept at)\\s*' + amount + '(?![.,\\d\\w])', 'iu');
const legLabel = label => [...label.toUpperCase()].sort().join('');
const pairKey = legs => [...legs].sort((a, b) => a - b).join('/');
const sentence = text => text.trim().replace(/^[¿¡\s]+|[.!?。！？\s]+$/gu, '');
const matchClause = (patterns, text) => patterns.map(pattern => pattern.exec(text)).find(Boolean)?.groups;
const toQuestion = text => sentence(text).replace(/^(?:(?:and\s+)?then\s+(?:tell me\s+)?|and\s+(?:tell me\s+)?|entonces\s+|그럼\s*)/iu, '').replace(/^¿/u, '');

const sidesOf = ([a, b, c]) => [a + b, b + c, a + c];
const namedSides = /(?<!\p{L})[A-Z]{2}(?!\p{L})/gu;
const lengthRead = /\b(?:how far apart|distance|length|separation|distancia|longitud)\b|距[离離]|[长長]度|長さ|길이|거리/iu;
const followsLength = /\bhow far apart\b/iu;
const pairQuestion = /(?<!\p{L})(?:between|from|entre)\s+([A-Z])\s+(?:and|to|y|a)\s+([A-Z])(?!\p{L})|(?<!\p{L})([A-Z])\s*(?:到|与|與|和|と|から|에서)\s*([A-Z])(?!\p{L})/gu;
const pairAfterApart = /(?<!\p{L})([A-Z])\s+and\s+([A-Z])(?!\p{L})/gu;
const compactRead = /^(?:original (?:photo|figure)|current diagram|foto original|figura actual|原照片|[当當]前[图圖]|元の写真|現在の図|원본 사진|현재 그림)\s*:\s*([A-Z]{2})$/iu;
const freshGeometry = /^(?:please )?(?:new (?:question|problem|topic)|another (?:question|problem|topic)|switch to|start (?:a )?new |otro (?:problema|tema)|另[开開]|新[题題]|別の問題|새 문제)(?:[\s:：]|$)/iu;
const otherRequest = /[?？;；]|\b(?:and|then|also)\s+(?:what|how|why|show|find|compute|calculate|tell me|give me)\b|(?:以及|還有|还有).{0,10}(?:多少|如何|為什麼|为什么)/iu;
const sumOfLegs = /\b(?:add(?:ed)?|summed?|combined)\s+(?:up\s+)?(?:the\s+)?(?:two|both)\s+(?:legs?|leg lengths?|side lengths?)\b|\b(?:sum of|add|sum[eé]) (?:the |los )?(?:two |dos )?(?:catetos?|legs?)\b|两条直角边相加|兩條直角邊相加|直角を挟む\s*2\s*辺を足|두 직각변을 더/iu;
const methodQualification = /\b(?:not|never|didn['’]t|rather|instead|squares?|squared|square root|subtract(?:ed)?|multiply|multiplied|unless|but)\b|[²√]|ではな|じゃな|아니|不[是要能]|平方|cuadrad|no (?:sum|añad)/iu;
const methodQuestion = /\b(?:legs?|pythagoras|pythagorean|square|root|catetos?|ra[ií]z)\b|直角[边邊辺]|平方|平方根|직각변|제곱/iu;

function readNamedSide(text, scene) {
  const original = originalFigure.test(text);
  const current = currentFigure.test(text);
  const compact = compactRead.exec(text)?.[1];
  if (!compact && ((!original && !current) || !lengthRead.test(text) ||
      !readLengthQuestion.test(text) && !followsLength.test(text))) return null;
  const pairs = [...text.matchAll(pairQuestion), ...(followsLength.test(text) ? [...text.matchAll(pairAfterApart)] : [])];
  const labels = [...text.matchAll(namedSides)].map(([name]) => name);
  const endpoints = pairs.map((parts) => parts[1] ? parts[1] + parts[2] : parts[3] + parts[4]);
  const targets = new Set((compact ? [compact] : [...labels, ...endpoints]).map(legLabel));
  const compactOriginal = compact && /^(?:original |foto |原照片|元の写真|원본 사진)/iu.test(text);
  const reference = compact ? compactOriginal ? 'original' : 'current'
    : original && !current ? 'original' : current && !original ? 'current' : null;
  const available = sidesOf(scene.points);
  if (!targets.size && hypotenuseWord.test(text)) targets.add(legLabel(available[2]));
  const side = targets.size === 1 && available.find(name => targets.has(legLabel(name)));
  return reference && side && !otherRequest.test(text) && !noDualRead.test(text) && !/\d|=/u.test(text)
    ? { type: 'read-side', reference, side } : { type: 'read-choice', reference };
}

// Short function words that must not be read as a side name when they happen to spell one of the scene's sides.
const shortWords = new Set(['am', 'an', 'as', 'at', 'be', 'by', 'do', 'en', 'el', 'es', 'go', 'he', 'if', 'in', 'is', 'it', 'la', 'me', 'my', 'no', 'of', 'on', 'or', 'se', 'so', 'to', 'un', 'up', 'us', 'we']);

function photoDetailIntent(text, hypotenuse, sides = []) {
  const details = text.replace(photoSourcePhrase, '');
  const sceneSides = new Set(sides.map(legLabel));
  // An unqualified name counts when it is upper case, or in any case when it spells a side of this figure,
  // so a lower-case neighbouring side is never mistaken for the hypotenuse.
  const looseName = name => /^[A-Z]{2}$/u.test(name) || !shortWords.has(name.toLowerCase()) && sceneSides.has(legLabel(name));
  const labels = [
    ...[...details.matchAll(qualifiedPhotoSide), ...details.matchAll(besidePhotoSide)].map(([, name]) => name),
    ...[...details.matchAll(/(?<![A-Za-z])[A-Za-z]{2}(?![A-Za-z])/gu)].map(([name]) => name).filter(looseName),
  ];
  const asksForHypotenuse = labels.length ? labels.every(label => legLabel(label) === legLabel(hypotenuse))
    : hypotenuseWord.test(text);
  const side = asksForHypotenuse && printedLength.test(text) && !anotherMark.test(text) && !otherRequest.test(text)
    ? hypotenuse : null;
  return { type: 'photo-detail', side };
}

export function triangleAttemptIntent(text, scene) {
  const attempt = learnerAttempt(normalizeText(text));
  if (!attempt) return null;
  const named = [...attempt.body.matchAll(namedSides)].map(([name]) => legLabel(name));
  const known = sidesOf(scene.points).some(side => named.includes(legLabel(side)));
  return known || triangleTerm.test(attempt.body) || methodQuestion.test(attempt.body)
    ? { type: LEARNING_ATTEMPT, attempt } : null;
}

// A full edit clause and at most one result question are needed to update a measured leg.
export function triangleIntent(value, scene) {
  const raw = normalizeText(value);
  if (!scene || freshGeometry.test(raw)) return null;
  const whole = sentence(raw);
  const hold = keepOther.exec(whole);
  const text = hold ? sentence(whole.slice(0, hold.index)) : whole;
  if (!text) return null;
  const [first, right, last] = scene.points;
  // Side identifiers name the question's subject. Printed detail needs independent photo evidence.
  if (printedSource.test(text) && printedDetail.test(text.replace(sideIdentifier, ''))) {
    return photoDetailIntent(text, first + last, sidesOf(scene.points));
  }
  if (calculateHypotenuse.test(text)) return { type: 'calculate' };
  const hyp = legLabel(first + last);
  const legs = [legLabel(first + right), legLabel(right + last)];
  const measure = hypotenuseWord.test(text) || new RegExp('(?<![A-Za-z])(?:' + first + last + '|' + last + first + ')(?![A-Za-z])', 'iu').test(text);
  const resolve = (change, query) => {
    const target = query?.edge ?? query?.named;
    if (target && legLabel(target) !== hyp) return { type: 'clarify', message: TRIANGLE_TARGET };
    if (!change) return { type: 'explain' };
    const index = legs.indexOf(legLabel(change.edge));
    if (index < 0) return { type: 'clarify', message: TRIANGLE_TARGET };
    const unit = change.unit && Object.keys(units).find(key => units[key].test(change.unit));
    if (hold && legs[1 - index] !== legLabel(hold[1])) return { type: 'clarify', message: TRIANGLE_TARGET };
    const length = change.factor ? scene.legs[index] * factors[change.factor.toLowerCase()] : parseLeg(change.length)?.length;
    if (!Number.isFinite(length) || length < .01 || length > 1000 || change.unit && unit !== scene.unit) {
      return { type: 'clarify', message: TRIANGLE_VALUE };
    }
    return { type: change.preview ? 'hypothesis' : 'edit', index, length };
  };
  const changeClause = (clause) => {
    const explicit = matchClause(statements, clause);
    const relative = explicit ? null : relativeClause.exec(clause)?.groups;
    if (!explicit && !relative) return null;
    return { ...(explicit ?? relative), preview: Boolean(relative || conditional.test(clause)) };
  };
  if (incompleteSceneNumber(raw)) return triangleTerm.test(text) || /(?:^|\s)[A-Z]{2}(?=\s*(?:to\b|were\b|=))/u.test(text)
    ? { type: 'clarify', message: TRIANGLE_VALUE } : null;
  const edit = changeClause(text);
  if (edit) return resolve(edit);
  if (!hold && repeatedHypotenuse(text)) return { type: 'read-pair' };
  const targetedRead = !hold && !anotherInstruction.test(text) ? readNamedSide(text, scene) : null;
  if (!hold && measure && !anotherInstruction.test(text)) {
    if (whyChange.test(text) && asksAboutChange.test(text)) {
      const statement = keptStatement.exec(text);
      if (!/\d|=/u.test(text.replace(statement?.[0] ?? '', ''))) {
        return { type: 'explain-change', kept: statement?.groups };
      }
    }
    if (!/\d|=/u.test(text) && readLengthQuestion.test(text) && (originalFigure.test(text) || currentFigure.test(text))) {
      const original = originalFigure.test(text);
      const current = currentFigure.test(text);
      if (original && current && dualRead.test(text) && !noDualRead.test(text) && sameLengthQueries(text)) {
        const mentioned = [...text.matchAll(/\b[A-Z]{2}\b/gu)];
        if (mentioned.every(([label]) => legLabel(label) === hyp)) return { type: 'read-pair' };
      }
      if (targetedRead) return targetedRead;
      if (otherRequest.test(text) || noDualRead.test(text)) return { type: 'read-choice' };
      return original && current ? { type: 'clarify', message: TRIANGLE_READ }
        : { type: 'read', reference: original ? 'original' : 'current' };
    }
  }
  if (targetedRead) return targetedRead;
  const question = matchClause(questions, toQuestion(text));
  if (question && !hold) return resolve(null, question);
  if (isShortWhy(text) || lessonQuestion.test(text)) return { type: 'explain' };

  for (const divider of text.matchAll(/[,.;!?](?!\d)\s*|[、。]\s*|\b(?:if|si|and\s+(?=(?:then|tell|how|what)\b)|what|how long)\b|如果|假[如设設]|若/giu)) {
    const start = divider.index;
    if (!start) continue;
    const firstPart = sentence(text.slice(0, start));
    const punctuation = /^[,.!?;、。]/u.test(divider[0]);
    const secondPart = text.slice(start + (punctuation ? divider[0].length : 0)).trim();
    const afterQuestion = matchClause(questions, toQuestion(secondPart));
    const beforeEdit = afterQuestion && changeClause(firstPart);
    if (beforeEdit) return resolve(beforeEdit, afterQuestion);
    const beforeQuestion = matchClause(questions, toQuestion(firstPart));
    const afterEdit = beforeQuestion && changeClause(sentence(secondPart));
    if (afterEdit) return resolve(afterEdit, beforeQuestion);
  }
  return triangleTerm.test(text) ? { type: 'clarify', message: TRIANGLE_UNCOVERED } : null;
}

export function sameTriangleShape(original, current) {
  return original?.kind === 'triangle' && current?.kind === 'triangle' &&
    current.unit === original.unit && current.points.join('') === original.points.join('');
}

const triangleLocales = ['en', 'es', 'zh-Hans', 'zh-Hant', 'ja', 'ko'];
const unconfirmedPhotoDetail = [
  'Check that label or number on the original photo and enter it here. Import the photo again if needed. The checked conditions stay in this lesson.',
  'Comprueba esa etiqueta o cifra en la foto original y escríbela aquí. Vuelve a importar la foto si hace falta. Los datos comprobados siguen en esta lección.',
  '请对照原照片，把这个标记或数字填在这里。需要时重新导入照片。已核条件保留在本课。',
  '請對照原始照片，把這個標記或數字填在這裡。需要時重新匯入照片。已核對的條件保留在本課。',
  '元の写真でその印や数字を確認して、ここに入力してください。必要なら写真を読み込み直せます。確認済みの条件はこのレッスンに残ります。',
  '원본 사진에서 그 기호나 숫자를 확인해 여기에 입력하세요. 필요하면 사진을 다시 가져오세요. 확인한 조건은 이 학습에 남아요.',
];
const chooseSide = [
  'Which side should I read: {sides}? For example, reply “{view}: {side}”.',
  '¿Qué lado quieres consultar: {sides}? Por ejemplo, responde «{view}: {side}».',
  '要查 {sides} 中的哪条边？例如可回复「{view}：{side}」。',
  '要查 {sides} 中的哪條邊？例如可回覆「{view}：{side}」。',
  '{sides} のどの辺を調べますか。例えば「{view}：{side}」と入力してください。',
  '{sides} 중 어느 변을 볼까요? 예를 들어 “{view}: {side}”라고 답해 주세요.',
];
const diagramViews = {
  original: ['Original photo', 'Foto original', '原照片', '原照片', '元の写真', '원본 사진'],
  current: ['Current diagram', 'Figura actual', '当前图', '當前圖', '現在の図', '현재 그림'],
};
const attemptStep = [
  'Which step should we check: choosing {hyp}, adding the squares, or taking the square root? Write that step.',
  '¿Qué paso revisamos: elegir {hyp}, sumar los cuadrados o hallar la raíz cuadrada? Escribe ese paso.',
  '要检查哪一步：找出 {hyp}、平方后相加，还是开平方？请写下那一步。',
  '要檢查哪一步：找出 {hyp}、平方後相加，還是開平方？請寫下那一步。',
  '{hyp} の選び方、平方の足し算、平方根のどれを確認しますか。その式を書いてください。',
  '{hyp} 찾기, 제곱의 합, 제곱근 중 어떤 단계를 확인할까요? 그 식을 적어 주세요.',
];
const addFirst = [
  'Adding the leg lengths measures a path around the right angle. Square each leg first, then add the squares to find the square of the straight side.',
  'La suma de los catetos mide el recorrido por los lados que forman el ángulo recto. Para hallar el lado opuesto, eleva cada cateto al cuadrado y suma.',
  '把两条边长直接相加，得到的是绕过直角的那段路。要求对面的直边，先分别平方再相加。',
  '把兩條邊長直接相加，得到的是繞過直角的那段路。要求對面的直邊，先分別平方再相加。',
  '直角を挟む辺をそのまま足すと、角を通る道のりになります。向かい側の辺を求めるには、辺ごとに 2 乗してから足します。',
  '두 직각변을 그냥 더하면 직각 꼭짓점을 거치는 거리예요. 맞은편의 곧은 변을 구하려면 각 직각변을 먼저 제곱해서 더하세요.',
];
const squaredFirst = [
  'The squared legs belong together here. Take the positive square root to turn the sum into a length.',
  'Aquí se suman los cuadrados de los catetos. Toma la raíz cuadrada positiva para obtener una longitud.',
  '这里先相加两条直角边的平方。再取正平方根，得到边长。',
  '這裡先相加兩條直角邊的平方。再取正平方根，得到邊長。',
  'ここでは直角を挟む辺の 2 乗を足します。その正の平方根が辺の長さになります。',
  '여기서는 두 직각변의 제곱을 더해요. 양의 제곱근을 구하면 변의 길이가 돼요.',
];

function namedTriangleWork(claim, { sides, hyp, a, b }) {
  const requested = hypotenuseWord.test(claim) || [...claim.matchAll(namedSides)].some(([name]) => legLabel(name) === legLabel(hyp));
  if (!requested || /\b(?:perimeter|around the corner|would not|didn['’]t|not|instead|if)\b|周[长長]|不是|如果/iu.test(claim)) return null;
  const work = [...claim.matchAll(/(?<![A-Za-z])([A-Z]{2})(²|\^2)?\s*\+\s*([A-Z]{2})(²|\^2)?(?![A-Za-z0-9^²])/gu)];
  const known = sides.map(legLabel).sort().join('/');
  if (work.length === 1) {
    const [, left, squareLeft, right, squareRight] = work[0];
    if ([left, right].map(legLabel).sort().join('/') !== known || Boolean(squareLeft) !== Boolean(squareRight)) return null;
    return squareLeft ? 'squared' : 'lengths';
  }
  const squaredValues = /(?<![A-Za-z])([A-Z]{2})(?:²|\^2)\s*=\s*(\d+(?:\.\d{1,4})?)(?:²|\^2)\s*\+\s*(\d+(?:\.\d{1,4})?)(?:²|\^2)\s*$/u.exec(claim);
  if (squaredValues && legLabel(squaredValues[1]) === legLabel(hyp) &&
      pairKey(squaredValues.slice(2).map(Number)) === pairKey([Number(a), Number(b)])) return 'squared';
  const numerical = /\b(?:added|summed)\s+(\d+(?:\.\d{1,4})?)\s*(?:cm|mm|m|in|ft)?\s+(?:and|plus)\s+(\d+(?:\.\d{1,4})?)(?![\d.,])/iu.exec(claim);
  if (numerical && pairKey(numerical.slice(1).map(Number)) === pairKey([Number(a), Number(b)])) return 'lengths';
  return null;
}

function readTriangleSide(scene, { reference, side }, context) {
  const v = triangleValues(scene);
  const index = v.sides.indexOf(side);
  const length = index === -1 ? v.hyp + ' = √' + v.sum + ' ' + v.shown
    : side + ' = ' + [v.a, v.b][index];
  const hint = block(triangleLocales.map(locale => geometryCopy('hint', locale, v)));
  const answer = block(triangleLocales.map(locale => geometryCopy(reference + 'Length', locale, { equation: length + v.unit })));
  return verifiedBlocks(hint, answer, [], { preservePlan: true, retainStudy: true, doNotRank: true, context, sources: [evidence] });
}

function readPhotoDetail(side, print) {
  if (!side || print?.side !== side) {
    const copy = side
      ? triangleLocales.map(locale => geometryCopy('printNeeded', locale, { side }))
      : unconfirmedPhotoDetail;
    return { ...clarifyBlock(block(copy)), preservePlan: true };
  }
  const answer = block(triangleLocales.map(locale => geometryCopy('printReadout', locale, print)));
  return verifiedBlocks(answer, answer, [], { photoPrint: true, preservePlan: true, retainStudy: true, doNotRank: true });
}

function checkTriangleAttempt(attempt, original, current) {
  const wasOriginal = originalFigure.test(attempt.body);
  const v = triangleValues(wasOriginal ? original : current);
  const choose = block(attemptStep, { hyp: v.hyp });
  if (attempt.unclear || wasOriginal && currentFigure.test(attempt.body)) return clarifyBlock(choose);
  const work = namedTriangleWork(attempt.claim, v) ??
    (sumOfLegs.test(attempt.claim) && !methodQualification.test(attempt.claim) ? 'lengths' : null);
  if (!work) return clarifyBlock(choose);
  const where = block(triangleLocales.map(locale => geometryCopy(wasOriginal ? 'originalReading' : 'currentReading', locale)));
  const equation = block(Array(6).fill(v.hyp + '² = ' + v.a + '² + ' + v.b + '² = ' + v.sum));
  const facts = [where, equation];
  if (work === 'squared') facts.push(block(Array(6).fill(v.hyp + ' = √' + v.sum + ' ' + v.shown + v.unit)));
  return attemptFeedback(choose, block(work === 'squared' ? squaredFirst : addFirst), facts, evidence);
}

function comparePhotoLength(original, current, context) {
  const reading = (scene, label) => {
    const v = triangleValues(scene);
    const equation = `${v.hyp} = √${v.sum} ${v.shown}${v.unit}`;
    return block(triangleLocales.map(locale => geometryCopy(label, locale, { equation })));
  };
  return verifiedBlocks(block(triangleLocales.map(locale => triangleReadingCopy(locale, original, 'hint')[0])),
    reading(original, 'originalLength'), [reading(current, 'currentLength')],
    { preservePlan: true, retainStudy: true, doNotRank: true, context, sources: [evidence] });
}

function triangleHypothesis(current, changed, index) {
  const locales = ['en', 'es', 'zh-Hans', 'zh-Hant', 'ja', 'ko'];
  const before = triangleValues(current), after = triangleValues(changed);
  const lengths = [after.a, after.b], old = [before.a, before.b];
  const setup = { side: after.sides[index], length: lengths[index] + after.unit,
    kept: after.sides[1 - index], same: old[1 - index] + after.unit, right: after.right };
  const equations = after.a + '² + ' + after.b + '² = ' + after.sum + ' · ' + after.hyp + ' = √' + after.sum + ' ' +
    after.shown + after.unit;
  return verifiedBlocks(block(locales.map(locale => triangleReadingCopy(locale, changed, 'hint')[0])),
    block(locales.map(locale => geometryCopy('hypothesis', locale, setup))),
    [block(Array(6).fill(equations)), block(locales.map(locale => geometryCopy('hypothesisSaved', locale)))],
    { coaching: true, retainStudy: true, preservePlan: true, doNotRank: true, sources: [evidence] });
}

export function deriveTriangle(text, sourceScene, priorScene, phase, { revisit, priorContext, priorSteps, intent, photoPrint } = {}) {
  const original = validateScene(sourceScene);
  if (original?.kind !== 'triangle') return clarify(TRIANGLE_UNCOVERED);
  if (intent?.type === 'clarify') return clarify(intent.message);
  const current = validateScene(priorScene);
  const previous = validateScene(priorContext?.lastChange ?? (priorSteps?.kind === 'triangle' ? priorSteps.before : undefined));
  let scene = original, before = null, reference;
  if (phase === 'followup' && !revisit) {
    if (!sameTriangleShape(original, current)) return clarify(TRIANGLE_START);
    // A question's photo reference must not carry into another question in the same reply.
    const turn = intent?.type === 'photo-detail' ? triangleIntent(text, current) : intent ?? triangleIntent(text, current);
    if (!turn || turn.type === 'clarify') return clarify(turn?.message ?? TRIANGLE_UNCOVERED);
    if (turn.type === 'photo-detail') return readPhotoDetail(turn.side, photoPrint);
    if (turn.type === 'read-pair') return comparePhotoLength(original, current, priorContext);
    if (turn.type === 'read-choice') {
      const names = sidesOf(current.points);
      const view = diagramViews[turn.reference ?? 'original'];
      const expect = block(chooseSide.map((line, i) => line.replace('{view}', view[i])),
        { sides: names.join(' / '), side: names[2] });
      return { ...clarifyBlock(expect), preservePlan: true };
    }
    if (turn.type === 'read-side') return readTriangleSide(turn.reference === 'original' ? original : current, turn, priorContext);
    if (turn.type === LEARNING_ATTEMPT) return checkTriangleAttempt(turn.attempt, original, current);
    scene = current;
    if (turn.type === 'calculate') {
      reference = 'calculated';
    } else if (turn.type === 'edit' || turn.type === 'hypothesis') {
      scene = validateScene({ ...current, legs: current.legs.map((value, index) => index === turn.index ? turn.length : value) });
      if (!scene) return clarify(TRIANGLE_VALUE);
      if (turn.type === 'hypothesis') return triangleHypothesis(current, scene, turn.index);
      if (scene.legs[turn.index] !== current.legs[turn.index]) before = current;
    } else if (turn.type === 'read') {
      reference = turn.reference;
      if (reference === 'original') scene = original;
    } else if (turn.type === 'explain-change') {
      if (!sameTriangleShape(previous, current) || current.legs.filter((leg, index) => leg !== previous.legs[index]).length !== 1) {
        return clarify(TRIANGLE_READ);
      }
      if (turn.kept) {
        const [first, right, last] = current.points;
        const keptIndex = [legLabel(first + right), legLabel(right + last)].indexOf(legLabel(turn.kept.edge));
        const value = parseLeg(turn.kept.length)?.length;
        if (keptIndex < 0 || value !== current.legs[keptIndex] || value !== previous.legs[keptIndex] ||
            turn.kept.unit && !units[current.unit]?.test(turn.kept.unit)) return clarify(TRIANGLE_READ);
      }
      reference = 'change';
      before = previous;
    }
  }
  if (!scene) return clarify(TRIANGLE_VALUE);
  const hint = triangleReadingCopy('zh-Hans', scene, 'hint')[0];
  const [explanation, ...facts] = triangleReadingCopy('zh-Hans', scene, 'explain', before, reference);
  const lastChange = before ?? (sameTriangleShape(previous, current) ? previous : null);
  return supported({
    hint, explanation, facts, scene: ['original', 'calculated'].includes(reference) ? null : scene,
    geometry: { scene, before, ...(reference ? { reference } : {}) }, sources: [evidence],
    ...(reference === 'calculated' ? { preservePlan: true, retainStudy: true, doNotRank: true } : {}),
    ...(['original', 'calculated'].includes(reference) ? {} : { context: {
      geometry: scene, question: text,
      ...(lastChange ? { lastChange } : {}),
      seenPairs: [...new Set([...(Array.isArray(priorContext?.seenPairs) ? priorContext.seenPairs : []),
        pairKey(original.legs), pairKey(scene.legs)])].slice(-60),
    } }),
  });
}

export function practiceTriangle(random, { priorContext } = {}) {
  const seen = new Set(Array.isArray(priorContext?.seenPairs) ? priorContext.seenPairs : []);
  const seeds = [[3, 4, 5], [5, 12, 13], [7, 24, 25], [8, 15, 17], [9, 40, 41], [12, 35, 37]];
  const triple = [1, 2, 3, 4].flatMap((scale) => seeds.map((values) => values.map((value) => value * scale)))
    .filter(([a, b]) => !seen.has(pairKey([a, b])));
  if (!triple.length) return null;
  const [a, b, c] = triple[random(0, triple.length - 1)];
  return numericPractice([a, b, c].join('-'), '新直角三角形的两条直角边是 ' + a + ' cm 和 ' + b + ' cm。斜边多长？',
    c, '√(' + a + '² + ' + b + '²) = ' + c + ' cm。', { units: ['cm'] });
}
