import { questionPlan } from './question-coverage.mjs';
import { normalizeText } from './common.mjs';

// Reading a learner's work must never commit a new measured value or diagram.
export const LEARNING_ATTEMPT = 'learning-attempt';

const workLabel = /^(?:my (?:work(?:ing)?|steps?|calculation|attempt|answer|reasoning)|(?:mi|mis) (?:c[aá]lculos?|pasos?|respuesta|intento)|我的(?:解法|算式|步骤|步驟|计算|計算|答案)|私の(?:計算|答え)|제\s*(?:풀이|계산|답))\s*[:：]\s*/iu;
const voice = /^(?:(?:i\s+(?:think|thought|counted|got|calculated|picked|chose|compared|used|wrote|reckon|divided|added|treat(?:ed)?|put|multiplied|set)\b|my (?:answer|reasoning) (?:is|was)\b|(?:yo\s+)?(?:creo|pens[eé]|cont[eé]|calcul[eé]|eleg[ií]|compar[eé]|divid[ií]|puse)(?![\p{L}\p{N}])|mi (?:respuesta|raz[oó]n) (?:es|fue)\b)|我(?:认为|認為|以为|以為|[数數]出|[数數]了|算得|算出|算的是|觉得|覺得|选了|選了|用|把)|(?:私は|私の答えは)|(?:저는|제 답은|제가))/iu;

const checks = [
  /^(?:am i right|is (?:that|this|my answer) (?:right|correct)|does that make sense|what did i (?:miss|get wrong)|where did i go wrong|why is (?:that|my (?:answer|result)) (?:right|wrong|different))$/iu,
  /^(?:(?:can|could|would) you (?:please )?|please )?(?:check|review|look at|explain) (?:my (?:work(?:ing)?|attempt|reasoning|calculation|answer|steps?)|that|this|it)$/iu,
  /^(?:(?:can|could|would) you (?:help me )?)?(?:find|spot|point out|show) (?:me )?(?:my|the|a|any) (?:first )?(?:mistakes?|errors?)(?: in my (?:calculation|work|reasoning|steps?))?$|^(?:where is (?:my|the) (?:first )?(?:mistake|error)|which step (?:needs fixing|is wrong|did i get wrong))$/iu,
  /^(?:est[aá] (?:eso )?bien|es (?:eso )?correcto|voy bien|puedes (?:revisarlo|comprobar(?:lo| mi respuesta))|en qu[eé] (?:me equivoqu[eé]|fall[eé]))$/iu,
  /^(?:这样对吗|這樣對嗎|我算得对吗|我算得對嗎|哪里错了|哪裡錯了|对吗|對嗎|能帮我看哪一步错了吗|哪一步(?:错|錯)了|合っていますか|これで正しいですか|どこが違いますか|맞나요|어디가 틀렸나요)$/u,
];
const selfCheck = /^(?:did|have|am|was)\s+i\b.{0,70}\b(?:correct(?:ly)?|right|wrong|miss|misread|the reason|the result|the same meaning|make a mistake)(?:\b|$)/iu;
const locateCheck = /^(?:which|what)\s+(?:part|step|character|word)\b.{0,68}\b(?:i get wrong|of my (?:work|reasoning|calculation|answer|answering)|is wrong|needs correcting|needs fixing)\b/iu;
const sourceCheck = /^(?:(?:can|could|would)\s+you\s+)?(?:check|compare)\s+(?:that|this|it|my\s+(?:answer|work|reading))\s+(?:against|with)\s+(?:the|my|this)\s+(?:note|text|notice|passage|problem|source|table|diagram)$/iu;
const reasonCue = /\s*(?:[,，]\s*|\s+)(?:because|since|porque|ya que)\s+|[，,]?\s*(?:因为|因為)\s*|\s*(?:理由は|という理由で|때문에)\s*/iu;
const clauseBreak = /[?!。！？;\r\n；]+|\.(?!\d)|[,，]\s+(?=(?:can|could|would|is that|where|what did|which step)\b)/giu;
const quotedWork = /“[^”\r\n]+”|‘[^’\r\n]+’|「[^」\r\n]+」|『[^』\r\n]+』|«[^»\r\n]+»|"[^"\r\n]+"/gu;
const anotherAsk = /[?？]|(?:\b(?:and|then)\s+(?:also\s+)?(?:tell me|show me|calculate|set|change|replace|adjust|what|how|does|would|can|why|which)\b)|(?:再|还|還)(?:帮我|幫我|告诉我|告訴我|算出)|それから.{0,20}(?:何|なぜ)|그리고.{0,15}(?:얼마|왜)/iu;
const newTask = /^(?:new (?:question|problem|reaction|experiment)|another (?:question|problem|reaction|experiment)|switch to|另[开開]|新[题題]|別の(?:問題|実験)|새 문제)(?:\s*[:：]|\s+)/iu;

function checkPhrase(text) {
  const phrase = text.trim().replace(/^[¿¡]+|[?？.!。]+$/gu, '').trim();
  return checks.some(pattern => pattern.test(phrase)) || selfCheck.test(phrase) || locateCheck.test(phrase) || sourceCheck.test(phrase);
}

/** Read a bounded account of the learner's work and one explicit feedback request. */
export function learnerAttempt(value, { equation = false } = {}) {
  const text = normalizeText(value);
  if (!text || text.length > 500 || newTask.test(text)) return null;
  const quotes = [...text.matchAll(quotedWork)].map(match => [match.index, match.index + match[0].length]);
  const boundaries = [
    ...[...text.matchAll(clauseBreak)].filter(match => !quotes.some(([start, end]) => match.index >= start && match.index < end))
      .map(match => [match.index, match.index + match[0].length]),
    ...quotes.map(([, end]) => [end, end]),
  ].sort((first, second) => first[0] - second[0]);
  let body = text, review = false;
  for (const [start, end] of boundaries) {
    if (checkPhrase(text.slice(end))) {
      body = text.slice(0, start);
      review = true;
      break;
    }
  }
  if (!review && boundaries.length) {
    const [start, end] = boundaries[0];
    if (checkPhrase(text.slice(0, start))) {
      body = text.slice(end);
      review = true;
    }
  }
  const label = workLabel.exec(body.trim());
  if (label) body = body.trim().slice(label[0].length);
  body = body.trim().replace(/[.!。;；]+\s*$/u, '');
  const self = voice.test(body) || /\b(?:on (?:the )?(?:left|right)|for the (?:reactants|products))\s+i\b/iu.test(body);
  if (!label && !self && !review) return null;
  const framing = body.replace(quotedWork, match => ' '.repeat(match.length));
  const unclear = !body || anotherAsk.test(framing) || !equation && /→|->|⇒/u.test(body);
  const cue = !unclear && reasonCue.exec(framing);
  const claim = cue ? body.slice(0, cue.index).trim() : body;
  const reason = cue ? body.slice(cue.index + cue[0].length).trim() : '';
  return { body, claim, reason, review, unclear };
}

// A continuation is not a new worksheet merely because it contains the
// vocabulary of another topic. Only the caller's verified anchor can admit a
// bare assertion as work, and only explicit new-material framing breaks it.
const freshMaterial = /^(?:(?:please\s+)?(?:(?:start|open|switch to|try|let['’]s try)\s+(?:a |an )?)?(?:new|another|different)\s+(?:lesson|exercise|example|problem|question|reaction|equation|dataset|experiment|passage|story|text)\b|(?:另[开開]|换一道|換一道|新[题題]|新实验|新實驗)|(?:新しい|別の)(?:問題|式|実験|文章)|(?:새(?:로운)?|다른)\s*(?:문제|반응식|실험|지문)|(?:otr[oa]|nuev[oa])\s+(?:problema|pregunta|reacci[oó]n|experimento|texto|ejercicio)\b)/iu;
export const startsFreshMaterial = value => freshMaterial.test(normalizeText(value));
export const freshMaterialBody = value => normalizeText(value).replace(freshMaterial, '').replace(/^[\s:：,，.。-]+/u, '');

const reviewSuffix = /(?:^|[,.!?。！？]\s*|\s+)(?:(?:right|correct|is that (?:why|right|correct|the idea)|does that (?:follow|make sense)|have i got that right)|(?:can|could) you (?:tell me|show me|explain) (?:what (?:i missed|i got wrong)|where (?:i went wrong|my count went wrong)|why (?:that|this|my answer) (?:is|would be) (?:wrong|different))|(?:这样对吗|這樣對嗎|合っていますか|맞나요))\s*[.?!。！？]*$/iu;
const reportedStance = /^(?:(?:so|then|well)\s*[:,]?\s+)?(?:i\s+(?:(?:had|have)\s+)?(?:assumed|believed|expected|figured|said|supposed|ended up|came up|noticed|read|am getting|was getting|started|began|tried|found|worked out|see|understand)\b|i['’](?:m|d|ve)\s+(?:getting|counting|say|thought|got|calculated|written)\b|my (?:count|reading|interpretation|guess|paraphrase|working|calculation)\b|我(?:理解|猜|数到|數到|算到|刚才|剛才))/iu;

/**
 * Admit natural-language work only after a subject parser finds a claim tied
 * to the active problem. This helper conveys stance, never numerical proof.
 */
export function anchoredAttempt(value, admits, options) {
  const text = normalizeText(value);
  if (!text || text.length > 500 || startsFreshMaterial(text)) return null;
  const first = learnerAttempt(text, options);
  if (first && !first.unclear) return first;
  const trailer = reviewSuffix.exec(text);
  const body = (trailer ? text.slice(0, trailer.index) : text).trim().replace(/[.!。;；]+\s*$/u, '');
  if (!body || !admits(body) || !trailer && !reportedStance.test(body) && !options?.assertion) return first;
  const unquoted = body.replace(quotedWork, match => ' '.repeat(match.length));
  if (anotherAsk.test(unquoted) && (!options?.questionClaim || /[?？].+$/u.test(unquoted) ||
      questionPlan(unquoted).units.length !== 1) || /→|->|⇒/u.test(unquoted) && !options?.equation) return first;
  const reason = reasonCue.exec(unquoted);
  return { body, claim: reason ? body.slice(0, reason.index).trim() : body,
    reason: reason ? body.slice(reason.index + reason[0].length).trim() : '', review: Boolean(trailer) || Boolean(first?.review), unclear: false };
}
