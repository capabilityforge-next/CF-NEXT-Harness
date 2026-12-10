import { attemptFeedback, block, clarifyBlock, verifiedBlocks } from '../i18n/lesson-blocks.mjs';
import { isShortWhy, source } from './common.mjs';

const quote = /“([^”\n]{3,210})”|"([^"\n]{3,210})"|「([^」\n]{3,210})」|‘([^’\n]{3,210})’/gu;
const sentence = /(?:\r?\n|(?<!\b[ap]\.m\.)(?<=[.!?])\s+)/iu;
const who = '[A-Za-z][A-Za-z’-]{0,23}';
const actorPattern = new RegExp('^(' + who + ')\\s+([a-z]+)(?:\\s+(.+))?$', 'iu');
const interrogative = new RegExp('^(Why|Where|When|How)\\s+did\\s+(' + who + ')\\s+([a-z]+)(?:\\s+([^?]{1,120}))?\\s*\\??$', 'iu');
const alternative = new RegExp('^Did\\s+(' + who + ')\\s+([a-z]+)(?:\\s+([^?]{1,90}?))?\\s+because\\s+([^?]{3,120})\\??$', 'iu');
const paraphrase = /^(?:can (?:i|we) (?:say|write|answer)|does (?:this|it|my answer) mean the same|is (?:this|that|my answer) (?:right|correct|also supported)|would this (?:work|be correct)|my answer is)\b/iu;
const naturalComparison = /^(?:so[, :]?\s+|then[, :]?\s+)?(?:(?:does (?:that|this|it) mean|(?:would|can|could) (?:we|i) (?:say|put it as|rephrase (?:that|it) as|put it this way)|(?:is|would) it (?:fair|right|correct|reasonable|okay|ok) to say|can (?:that|this) be (?:said|rephrased) as|(?:my (?:answer|paraphrase|reading|interpretation) is|i (?:thought|read it as|understood it as|would say|figured|assumed)(?: that)?))\s+|(?:in other words|put another way)\s*[:,]\s*)/iu;
const reviewTail = /(?:[,.!?]\s*|\s+)(?:right|correct|did i get (?:it|that|the order) (?:right|backwards)|is that (?:what (?:it|the (?:text|passage)) (?:says|means)|(?:also )?(?:right|correct|supported)|the same(?: meaning)?)|does (?:that|this) (?:follow|mean the same(?: thing)?|match (?:the (?:text|passage|evidence)|your reading))|(?:can|could) you (?:check (?:that|this|my reading)|tell me if i (?:got it right|got that backwards)))\s*[.!?]*$/iu;
const restatementStart = /^(?:(?:so|and|then)[, :]?\s+)*(?:what (?:does|did) (?:that|this|it) mean|what (?:exactly )?made (?:him|her|them) do that|why did (?:he|she|they) do (?:that|it)|(?:can|could) you (?:explain|restate|say) (?:that|this|it) (?:in (?:other|simpler) words|again))[.!?\s]*$/iu;
const reasonAnaphora = /^(?:(?:so|and|then)[, :]?\s+)*(?:(?:was|is) (?:it|that|this) because|(?:is|was) (?:the reason|that because))\s+([^?]{3,145})[?!.]*$/iu;
const paraphraseFrame = /^(?:does|would) @ (?:mean(?: the| exactly the) same(?: thing)?|keep the same meaning|work here)\s*[.!?]*$/iu;
const supportQuery = /\b(?:which (?:words|part|line|sentence)|where (?:does the (?:text|passage)|does it|is that)|what evidence|evidence for (?:that|this)|show (?:me )?(?:the )?(?:evidence|exact sentence)|quote (?:the )?(?:evidence|line|sentence)|what does the source say|stated directly|explicit(?:ly)? stated|an inference)\b|原句|原文.*(?:证据|證據|哪|推[断斷])|根拠|出典|근거|\b(?:qu[eé] (?:frase|palabras)|evidencia)\b/iu;
const comparable = /^(?:what if|and if|could it be|maybe|was it because|could (?:that|this) mean)\s+/iu;
const followupEvidence = /^(?:was|is) (?:it|that|this) because ([^?]{4,100})[?!.]*$/iu;
const personalPronoun = /^(?:he|she|they|it|we|i|you)$/iu;
const ability = new RegExp('^Why\\s+(?:was|were)\\s+(' + who + ')\\s+able to\\s+(.+[?])$', 'iu');
const relationSigns = /\bbecause\b|,\s+so\b|\bthat(?: is|['’]s) why\b|\btherefore\b|\b(?:due to|was caused by)\b/giu;
const uncertainty = /\b(?:might|may have|perhaps|maybe|allegedly|reportedly|possibly|either|or|not because|if|unless)\b/iu;
const prefixGoal = /^to\s+((?:avoid|catch|meet|get|reach|bring|find|help|keep|pick up|return|see|save|finish|make|take)\b[^,]{2,100}),\s*(.+)$/iu;
const suffixGoal = /^(.+?)\s+(to\s+(?:avoid|catch|meet|get|reach|bring|find|help|keep|pick up|return|see|save|finish|make|take)\b[\w ’'-]{2,100})$/iu;
const causePrefix = /^because\s+([^,]{3,135}),\s*(.+)$/iu;
const causeSuffix = /^(.+?)\s+(?:because(?: of)?|due to)\s+(.+)$/iu;
const result = /^([^,]{3,145})[,;]\s*(?:so|therefore)\s+(.+)$/iu;
const previous = /^(?:that(?: is|['’]s) why|for that reason,)\s+(.+)$/iu;
const location = /(?:^|\s)((?:in|at|on|by|under|near|outside|inside|to|from)\s+(?:the |a |an )?[a-z][a-z ’'-]{1,55})$/iu;
const timing = /(?:^|\s)((?:on (?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)|(?:at|before|after|until) (?:noon|midday|dawn|sunset|midnight|\d{1,2}(?::\d\d)?(?:\s*(?:a\.?m\.?|p\.?m\.?))?)|in the (?:morning|afternoon|evening)|(?:yesterday|today|tomorrow)|(?:last|next) (?:night|week|month|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)|(?:until|after|before) (?:the|a|an) (?:[a-z-]+ ){1,4}(?:opened|closed|arrived|ended|started|finished|stopped|came|left|began)))$/iu;
const transport = /(?:^|\s)((?:by\s+(?:bus|train|bike|bicycle|car|taxi|ferry|boat|subway|air|plane)|on foot))$/iu;
const forms = {
  go: ['go', 'went'], take: ['take', 'took'], leave: ['leave', 'left'], stay: ['stay', 'stayed'],
  choose: ['choose', 'chose'], move: ['move', 'moved'], walk: ['walk', 'walked'], come: ['come', 'came'],
  wait: ['wait', 'waited'], use: ['use', 'used'], skip: ['skip', 'skipped'], visit: ['visit', 'visited'],
  ride: ['ride', 'rode'], return: ['return', 'returned'], call: ['call', 'called'], stop: ['stop', 'stopped'],
  open: ['open', 'opened'], close: ['close', 'closed'], cancel: ['cancel', 'canceled', 'cancelled'],
  arrive: ['arrive', 'arrived'], meet: ['meet', 'met'], put: ['put'], keep: ['keep', 'kept'],
  read: ['read'], bring: ['bring', 'brought'], see: ['see', 'saw'], send: ['send', 'sent'],
  finish: ['finish', 'finished'], buy: ['buy', 'bought'], find: ['find', 'found'], eat: ['eat', 'ate'],
  ask: ['ask', 'asked'], work: ['work', 'worked'], catch: ['catch', 'caught'], park: ['park', 'parked'],
  switch: ['switch', 'switched'], turn: ['turn', 'turned'], carry: ['carry', 'carried'], plan: ['plan', 'planned'],
  travel: ['travel', 'traveled', 'travelled'], miss: ['miss', 'missed'],
  decide: ['decide', 'decided'],
  delay: ['delay', 'delayed'], fall: ['fall', 'fell'], cycle: ['cycle', 'cycled'], change: ['change', 'changed'],
  phone: ['phone', 'phoned'], postpone: ['postpone', 'postponed'],
  board: ['board', 'boarded'], check: ['check', 'checked'],
  hurry: ['hurry', 'hurried'], enter: ['enter', 'entered'],
  join: ['join', 'joined'], look: ['look', 'looked'], share: ['share', 'shared'],
  shut: ['shut'], lock: ['lock', 'locked'], reserve: ['reserve', 'reserved'],
  reschedule: ['reschedule', 'rescheduled'], avoid: ['avoid', 'avoided'],
  run: ['run', 'ran'], study: ['study', 'studied'], unlock: ['unlock', 'unlocked'],
};
const verbs = new Map(Object.entries(forms).flatMap(([base, spellings]) => spellings.map(form => [form, base])));
const stop = (value) => value.trim().replace(/[.!?\s]+$/u, '');
const key = (value) => stop(value).toLowerCase().replace(/[’]/gu, "'").replace(/\s+/gu, ' ');
const objectKey = (value) => key(value).replace(/^(?:the|a|an)\s+/u, '').replace(/\s+(?:instead|there|then)$/u, '').trim();
const queryCore = (value) => value.trim().replace(/\s+(?:quote|cite) (?:the )?(?:evidence|(?:exact )?sentence)[.!?\s]*$/iu, '')
  .replace(/\s+which (?:exact )?words support (?:that|your answer)[.!?\s]*$/iu, '')
  .replace(/\s*(?:[.!?]\s*|,\s*)(?:(?:please )?(?:show|quote|cite) (?:me )?(?:the )?(?:evidence|exact (?:words|line|sentence))|which (?:exact )?words (?:support|show) (?:that|this|your answer))[.!?\s]*$/iu, '')
  .replace(ability, 'Why did $1 $2').trim();

export function readingComparison(text) {
  const input = queryCore(text);
  return paraphrase.test(input) || naturalComparison.test(input) || reviewTail.test(input) ||
    paraphraseFrame.test(input.replace(quote, '@'));
}

export function groundedQuestion(text) {
  const value = queryCore(text);
  return isShortWhy(text) || interrogative.test(value) || alternative.test(value) || supportQuery.test(value) ||
    readingComparison(value) || followupEvidence.test(value) || reasonAnaphora.test(value) || restatementStart.test(value) || comparable.test(value);
}

function clauses(passage) {
  const chunks = passage.split(sentence).map(value => value.trim()).filter(Boolean);
  return chunks.flatMap((original, index) => {
    const value = stop(original);
    if (value.length > 220 || uncertainty.test(value)) return [];
    let effect = value, reason = null, purpose = false, prior = null;
    const link = causePrefix.exec(value);
    const ending = causeSuffix.exec(value);
    const joined = result.exec(value);
    const reference = index > 0 && previous.exec(value);
    const purposeFront = prefixGoal.exec(value);
    const purposeBack = suffixGoal.exec(value);
    if ((value.match(relationSigns) ?? []).length > 1) return [];
    if (link) [, reason, effect] = link;
    else if (ending) [, effect, reason] = ending;
    else if (joined) [, reason, effect] = joined;
    else if (reference && chunks[index - 1].length <= 190 && !uncertainty.test(chunks[index - 1])) {
      [, effect] = reference;
      prior = chunks[index - 1];
      reason = stop(prior);
    } else if (purposeFront) {
      [, reason, effect] = purposeFront;
      reason = 'to ' + reason;
      purpose = true;
    } else if (purposeBack) {
      [, effect, reason] = purposeBack;
      purpose = true;
    }
    const parsed = actorPattern.exec(effect.trim());
    if (!parsed || personalPronoun.test(parsed[1]) || !verbs.has(key(parsed[2])) || !/^[A-Z]/u.test(parsed[1])) return [];
    return [{ name: parsed[1], verb: verbs.get(key(parsed[2])), tail: parsed[3] ?? '',
      original, effect: effect.trim(), reason, prior, purpose }];
  });
}

function extractDetail(frame, requested) {
  const test = requested === 'where' ? location : requested === 'when' ? timing : requested === 'how' ? transport : null;
  if (!test) return null;
  const match = test.exec(frame.tail);
  return match ? { value: match[1], object: frame.tail.slice(0, match.index).trim() } : null;
}

function findClaim(query, frames, remembered) {
  const question = interrogative.exec(query);
  const hypothesis = alternative.exec(query);
  if (!question && !hypothesis) return null;
  const [, questionWord, actor, verb, object] = question ?? ['', 'why', hypothesis[1], hypothesis[2], hypothesis[3]];
  const mode = questionWord.toLowerCase();
  const base = verbs.get(key(verb));
  const who = personalPronoun.test(actor) ? remembered?.name : actor;
  if (!base || !who) return [];
  return frames.flatMap(frame => {
    if (key(frame.name) !== key(who) || base !== frame.verb) return [];
    const original = frame.tail;
    const detail = extractDetail(frame, mode);
    const temporal = mode === 'why' && !frame.reason ? extractDetail(frame, 'when') : null;
    const acceptable = !object || /^(?:instead|there|then)$/iu.test(object) ||
      objectKey(object) === objectKey(original) || detail && objectKey(object) === objectKey(detail.object) ||
      temporal && objectKey(object) === objectKey(temporal.object);
    if (!acceptable) return [];
    return mode === 'why' && frame.reason ? [{ frame, mode, value: frame.reason, proposal: hypothesis?.[4] }]
      : detail ? [{ frame, mode, value: detail.value }] : temporal ? [{ frame, mode: 'time-only', value: temporal.value }] : [];
  });
}

function paraphraseKey(value) {
  return key(value).replace(/\b(?:was|were) (?:shut|closed)\b/gu, 'closed')
    .replace(/\b(?:was|were) (?:cancelled|canceled|called off)\b/gu, 'cancelled')
    .replace(/\b(can|could|did|is|was|were)n['’]t\b/gu, '$1 not')
    .replace(/\b([a-z]+) went on foot\b/gu, '$1 walked').replace(/\b(?:a|an|the)\b\s*/gu, '').replace(/\s+/gu, ' ').trim();
}

const copy = {
  hint: ['Find the named person and action in the text. Ask which exact words give the reason, time, place or way it happened.',
    'Localiza a la persona y su acción. Busca qué palabras indican el motivo, la hora, el lugar o la manera.',
    '先找原文里的人和动作。看看哪些原词给出了原因、时间、地点或方式。', '先找原文裡的人和動作。看看哪些原詞給出了原因、時間、地點或方式。',
    '本文で人物と行動を探します。理由・時刻・場所・手段を示す語句を見つけましょう。', '원문에서 사람과 행동을 찾으세요. 이유, 시간, 장소, 방법을 알려 주는 표현을 확인하세요.'],
  direct: ['The text directly supports this answer: “{value}”.',
    'El texto respalda directamente esta respuesta: «{value}».', '原文直接支持这个回答：“{value}”。', '原文直接支持這個回答：「{value}」。',
    '本文で直接確かめられる答えは「{value}」です。', '원문에서 바로 확인할 수 있는 답은 “{value}”입니다.'],
  reason: ['The reason stated in the text is “{value}”.', 'La razón que indica el texto es «{value}».',
    '原文给出的原因 “{value}”。', '原文給出的原因：「{value}」。', '本文に示された理由は「{value}」です。', '원문에 나온 이유는 “{value}”입니다.'],
  purpose: ['“{value}” expresses the purpose of the action. It tells you the goal. The sentence alone does not show that the goal was reached.',
    '«{value}» expresa el propósito de la acción, sin confirmar que se lograra.',
    '“{value}” 表示这个动作的目的。这里只知道想达到什么目标，无法据此判断是否达成。',
    '「{value}」表示這個動作的目的。這裡只知道想達到什麼目標，無法據此判斷是否達成。',
    '「{value}」は行動の目的を表します。目標が達成されたかどうかは、この文だけではわかりません。',
    '“{value}”는 행동의 목적입니다. 이 문장만으로 목적을 이루었는지는 알 수 없어요.'],
  evidence: ['Exact words: “{value}”', 'Palabras exactas: «{value}»', '原句：“{value}”', '原句：「{value}」', '本文の表現：「{value}」', '원문 표현: “{value}”'],
  alternate: ['That wording keeps the same meaning as the evidence for this answer.',
    'Esa redacción conserva el sentido de la evidencia para esta respuesta.',
    '这种说法保留了本题证据所支持的意思。', '這種說法保留了本題證據所支持的意思。',
    'その言い方でも、この答えを支える本文の意味が保たれています。', '그 표현도 이 답을 뒷받침하는 원문의 뜻을 유지합니다.'],
  uncertain: ['Which part of your wording matches this line? “{value}”',
    '¿Qué parte de tu respuesta corresponde a esta frase? «{value}»',
    '你的说法中，哪一部分对应这句原文？“{value}”', '你的說法中，哪一部分對應這句原文？「{value}」',
    'あなたの言い方のどの部分が、本文の「{value}」に当たりますか。', '내가 쓴 표현에서 원문의 “{value}”에 해당하는 부분은 어디인가요?'],
  bind: ['Who or what does your wording refer to in this line? “{value}”',
    '¿A quién o a qué se refiere tu respuesta en esta frase? «{value}»',
    '你的说法指的是这句原文里的谁或什么事？“{value}”', '你的說法指的是這句原文裡的誰或什麼事？「{value}」',
    'あなたの表現は、本文の「{value}」の誰、または何を指していますか。', '내 표현은 원문의 “{value}”에서 누구 또는 무엇을 가리키나요?'],
  anotherReason: ['The text does not confirm that wording as an additional reason. Which words could establish it?',
    'El texto no confirma esa formulación como otro motivo. ¿Qué palabras podrían demostrarlo?',
    '原文没有确认这是另一个原因。哪几个词能支持这个原因？',
    '原文沒有確認這是另一個原因。哪幾個詞能支持這個原因？',
    'それが別の理由だとは本文に書かれていません。どの語句が根拠になりそうですか。',
    '원문은 그 표현을 추가 이유로 확인해 주지 않아요. 어떤 말이 그 이유를 뒷받침할까요?'],
  differentClock: ['These two time expressions give different times for the action in this line.',
    'Las dos expresiones indican horas distintas para la acción de esta frase.',
    '这两个时间表达给原句中的动作标出了不同的时间。', '這兩個時間表達給原句中的動作標出了不同的時間。',
    '二つの時刻表現は、本文中のこの行動について異なる時刻を示します。', '두 시간 표현은 원문에 나온 이 행동의 시간을 다르게 나타내요.'],
  review: ['I’ll keep your passage. I can’t tie this question to one explicit line yet. Name the person and action, or point to the sentence you want to check.',
    'Conservo tu texto. Aún no puedo vincular la pregunta a una frase explícita. Indica la persona y la acción, o señala la frase que quieres comprobar.',
    '原文已保留。这一问暂不能对应到唯一明确的句子。可以写出人物和动作，或指出你要核对的那一句。',
    '原文已保留。這一問暫不能對應到唯一明確的句子。可以寫出人物和動作，或指出你要核對的那一句。',
    '入力した本文は保持します。この質問に対応する明確な文を一つに絞れません。人物と行動か、確認したい文を示してください。',
    '입력한 원문을 유지합니다. 이 질문에 해당하는 명확한 문장을 하나로 고르기 어려워요. 인물과 행동을 적거나 확인할 문장을 짚어 주세요.'],
};

const exact = (kind, value) => block(copy[kind], { value }, [{ text: value, lang: 'en' }]);
const timeOnly = ['The text gives a time · {value}. It does not give a reason for the action.',
  'El texto indica un momento · {value}. No da un motivo para la acción.',
  '原文给出了时间「{value}」，没有说明该动作的原因。', '原文給出了時間「{value}」，沒有說明該動作的原因。',
  '本文にあるのは時を示す表現「{value}」です。動作の理由は書かれていません。',
  '본문은 때를 나타내는 「{value}」를 알려 줍니다. 행동의 이유는 적혀 있지 않습니다.'];

function clock(value) {
  const text = key(value).replace(/\./gu, '');
  if (/^(?:at )?(?:noon|midday)$/u.test(text)) return 720;
  if (/^(?:at )?midnight$/u.test(text)) return 0;
  const parsed = /^(?:at )?(1[0-2]|[1-9])(?::([0-5]\d))?\s*(am|pm)$/u.exec(text);
  if (!parsed) return null;
  return ((Number(parsed[1]) % 12) + (parsed[3] === 'pm' ? 12 : 0)) * 60 + Number(parsed[2] ?? 0);
}

// Compare only closed fields that keep their time, scope and referent.
function serviceState(value) {
  const match = /^(?:the )?(ferry|bus|train|tram|shuttle)(?: service)? (?:was (?:temporarily )?suspended|was not running|was out of service)$/u
    .exec(key(value).replace(/\bwasn't\b/gu, 'was not'));
  return match?.[1] ?? null;
}

function method(value) {
  const text = key(value);
  if (/^(?:on foot|walking|by walking)$/u.test(text)) return 'foot';
  const ride = /^by (bus|train|bike|bicycle|car|taxi|ferry|boat|subway|air|plane)$/u.exec(text)?.[1];
  return ride === 'bicycle' ? 'bike' : ride ?? null;
}

function namesOnlyOneActor(passage, name) {
  const introductions = new Set(['a', 'an', 'the', 'because', 'before', 'after', 'that', 'for', 'to', 'this', 'then', 'therefore', 'later', 'next']);
  const names = (passage.match(/\b[A-Z][a-z’-]+/gu) ?? []).map(key);
  return names.includes(key(name)) && names.every(token => token === key(name) || introductions.has(token));
}


const eventDiction = [
  [/^(.*?) (?:had shut|was (?:shut|closed|not open)|had (?:been )?closed|closed|close|was shut down|did not open)$/u, '$1 closed'],
  [/^(.*?) (?:was (?:called off|cancell?ed)|got cancell?ed|had been cancell?ed|did not go ahead|was scrubbed)$/u, '$1 cancelled'],
  [/^(.*?) (?:cancellation|being cancelled)$/u, '$1 cancelled'],
  [/^(.*?) (?:was (?:temporarily )?suspended|was not running|was out of service|stopped running|was not in service|was taken out of service|was no longer running)$/u, '$1 out-of-service'],
  [/^(.*?) (?:broke down|had broken down|had a breakdown|breakdown|stopped working|was not working|was broken|malfunctioned)$/u, '$1 broke-down'],
  [/^(.*?) (?:was late|was running late|was running behind schedule|did not arrive on time)$/u, '$1 delayed'],
  [/^(.*?) (?:was blocked|was obstructed|was closed off|had been blocked)$/u, '$1 blocked'],
  [/^(.*?) (?:was locked|had been locked)$/u, '$1 locked'],
  [/^it (?:was raining|rained)$|^rain (?:was falling|fell)$|^(?:the )?rain$/u, 'rain fell'],
  [/^it (?:was snowing|snowed)$|^snow (?:was falling|fell)$|^(?:the )?snow$/u, 'snow fell'],
  [/^(?:there was )?(?:a |the )?power (?:cut|failure|outage)$|^(?:the )?power (?:was out|went out)$/u, 'power out'],
];

function directedEvent(value, known, passage) {
  let event = key(value).replace(/^(?:that|because(?: of)?|due to)\s+/u, '')
    .replace(/\b(was|were|is|did|could|can)n['’]t\b/gu, '$1 not').replace(/\s+/gu, ' ');
  const question = /^(was|were|did) (.{1,90})$/u.exec(event);
  if (question) {
    const link = /^(.*?)\s+((?:not )?(?:closed|locked|cancell?ed|shut|blocked|late|out of (?:service|order)|broken|not open))$/u.exec(question[2]);
    if (link && question[1] !== 'did') event = link[1] + ' ' + question[1] + ' ' + link[2];
    else if (question[1] === 'did') event = question[2];
  }
  if (/\b(?:he|she|they)\b/u.test(event)) {
    if (!namesOnlyOneActor(passage, known.frame.name)) return null;
    // Only an actor in the subject slot is bound. A possessive or pronoun in
    // an object/condition is not evidence about who or what it refers to.
    if (!/^(?:he|she|they)\b/u.test(event) || /\b(?:he|she|they)\b/u.test(event.replace(/^\S+\s+/u, ''))) return null;
    event = key(known.frame.name) + event.slice(event.indexOf(' '));
  }
  if (/\b(?:his|their|hers?|them|him|its)\b/u.test(event)) {
    // Exact source wording can still be quoted, but we cannot infer ownership.
    return event;
  }
  // Preserve the subject, tense and qualifier when normalizing this state.
  const closure = /^(?<object>.+?) (?<time>was|were|had been) (?:closed|shut)(?<qualifier> (?:for|until|during|after|before) .+)$/u.exec(event)?.groups;
  if (closure) return closure.object.replace(/^(?:the|a|an) /u, '') + ' ' + closure.time + ' closed' + closure.qualifier;
  for (const [pattern, replacement] of eventDiction) {
    if (pattern.test(event)) return event.replace(pattern, replacement).replace(/^(?:the|a|an) /u, '')
      .replace(/\b(ferry|bus|train|tram|shuttle) service\b/u, '$1');
  }
  const actor = /^([\p{L}'’-]+)\s+([a-z]+)\s+(.+)$/u.exec(event);
  if (actor && verbs.has(actor[2])) {
    const base = verbs.get(actor[2]);
    const object = key(actor[3]).replace(/^(?:the|a|an)\s+/u, '');
    const rideObject = /^(?:subway|metro|underground|train|bus|tram|shuttle|ferry)$/u.test(object);
    if (rideObject && ['take', 'ride'].includes(base)) return actor[1] + ' ride ' + object.replace(/^(?:metro|underground)$/u, 'subway');
    const by = /^by (subway|metro|underground|train|bus|tram|shuttle|ferry)$/u.exec(object);
    if (by && ['go', 'travel'].includes(base)) return actor[1] + ' ride ' + by[1].replace(/^(?:metro|underground)$/u, 'subway');
    const foot = /^(.*?)(?:\s+)?on foot$/u.exec(object);
    if (['go','come','travel'].includes(base) && foot) return actor[1] + ' walk' + (foot[1] ? ' ' + foot[1] : '');
    const bike = /^(.*?)(?:\s+)?by (?:bike|bicycle)$/u.exec(object);
    if (['go','come','travel'].includes(base) && bike) return actor[1] + ' cycle' + (bike[1] ? ' ' + bike[1] : '');
    if (base === 'ride') {
      const bicycle = /^(?:(?:a|the) )?(?:bike|bicycle)(?: (.+))?$/u.exec(object);
      if (bicycle) return actor[1] + ' cycle' + (bicycle[1] ? ' ' + bicycle[1] : '');
    }
    return actor[1] + ' ' + base + ' ' + object;
  }
  const walk = /^([\p{L}'’-]+) walked$/u.exec(event);
  return walk ? walk[1] + ' walk' : event.replace(/^(?:the|a|an) /u, '');
}

const leadingReason = /^(?:because(?: of)?|due to|as a result of)\s+(.{2,145}),\s*(.+)$/iu;
const trailingReason = /^(.{2,145}?)\s+(?:because(?: of)?|due to|as a result of|since|owing to)\s+(.{2,145})$/iu;
const reasonThen = /^(.{2,150}?)[.;,]\s*(?:and\s+)?(?:so|that(?: is|['’]s) why|for that reason|therefore|this(?: is|['’]s) why)\s+(.{2,150})$/iu;
const reversalNoun = /^(.{2,145}?)\s+(?:was|is) (?:the )?(?:cause|reason)(?: for| why)?\s+(.{2,145})$/iu;
const consequentQuestion = /^(.{2,135}?)[.!;]\s*(?:did|does|could|would)\s+(?:that|this|it)\s+(?:make|cause|lead to|explain)\s+(.{2,110})$/iu;
const reversedPassive = /^(.{2,145}?)\s+(?:was|were|is) (?:caused|explained) by\s+(.{2,145})$/iu;

function causalPair(value) {
  const text = stop(value).replace(/^(?:that\s+)?(?:is it that|was it that)\s+/iu, '');
  const pointer = consequentQuestion.exec(text);
  if (pointer && !uncertainty.test(text)) return { reason: pointer[1], effect: pointer[2] };
  if (uncertainty.test(text) || /[?][^\s]/u.test(text) || /\b(?:and (?:also )?why|as well as|what about|tell me about|also show)\b/iu.test(text)) return null;
  if ((text.match(relationSigns) ?? []).length > 1) return null;
  const front = leadingReason.exec(text);
  if (front) return { reason: front[1], effect: front[2] };
  const back = trailingReason.exec(text) ?? reversedPassive.exec(text);
  if (back && !/\bsince (?:then|last|the morning|yesterday|Monday|Tuesday|\d|noon)\b/iu.test(text)) {
    return { reason: back[2], effect: back[1] };
  }
  const then = reasonThen.exec(text) ?? reversalNoun.exec(text);
  return then ? { reason: then[1], effect: then[2] } : null;
}

function compareCause(proposal, known, passage) {
  const candidate = causalPair(proposal);
  if (candidate) {
    const make = input => directedEvent(input, known, passage);
    const reason = make(known.value), effect = make(known.frame.effect ?? known.frame.original.split(/\sbecause\s/iu)[0]);
    const proposedReason = make(candidate.reason), proposedEffect = make(candidate.effect);
    if (!proposedReason || !proposedEffect) return 'bind';
    if (reason && effect && reason !== effect) {
      if (proposedReason === effect && proposedEffect === reason) return 'reversed';
      if (proposedReason === reason && proposedEffect === effect) return 'supported';
    }
    return 'uncertain';
  }
  const statement = directedEvent(proposal, known, passage);
  const evidence = directedEvent(known.value, known, passage);
  if (statement === null) return 'bind';
  return statement && evidence === statement ? 'supported' : null;
}

function compareMeaning(proposal, known, passage) {
  if (!proposal || known.mode === 'time-only' || uncertainty.test(proposal)) return 'uncertain';
  const sourceValue = known.value;
  const raw = stop(proposal);
  if (paraphraseKey(raw) === paraphraseKey(sourceValue)) return 'supported';
  if (known.mode === 'why' && !known.frame.purpose) {
    const causal = compareCause(raw, known, passage);
    if (causal) return causal;
  }

  const semantic = known.mode === 'when' ? clock : known.mode === 'how' ? method
    : known.mode === 'why' && !known.frame.purpose ? serviceState : null;
  if (!semantic) return 'uncertain';
  let candidate = raw;
  if (semantic(raw) === null) {
    const actor = actorPattern.exec(raw)?.[1];
    const pronoun = actor && personalPronoun.test(actor);
    if (pronoun && (!/^(?:he|she|they)$/iu.test(actor) || !namesOnlyOneActor(passage, known.frame.name))) return 'bind';
    const bound = pronoun ? known.frame.name + raw.slice(actor.length) : raw;
    const actual = known.frame;
    const [claim] = clauses(bound);
    const arrived = known.mode === 'when' && actual.verb === 'arrive' &&
      new RegExp('^' + actual.name + " (?:got there|reached the destination) (.+)$", 'iu').exec(bound);
    const walking = known.mode === 'how' && ['go', 'get', 'arrive', 'travel', 'come'].includes(actual.verb) &&
      new RegExp('^' + actual.name + ' walked(?: (.+))?$', 'iu').exec(bound);
    const detail = extractDetail(actual, known.mode);
    if (arrived && !detail?.object) candidate = arrived[1];
    else if (walking && objectKey(walking[1] ?? '') === objectKey(detail?.object ?? '')) candidate = 'on foot';
    else if (claim && key(claim.name) === key(actual.name) && claim.verb === actual.verb) {
      if (known.mode === 'why' && claim.reason && !claim.purpose &&
          objectKey(claim.tail) === objectKey(actual.tail)) candidate = claim.reason;
      else {
        const proposed = extractDetail(claim, known.mode);
        if (!proposed || claim.reason || objectKey(proposed.object) !== objectKey(detail?.object ?? '')) return 'bind';
        candidate = proposed.value;
      }
    } else if (pronoun || actor && passage.includes(actor)) return 'bind';
  }
  const value = semantic(candidate), reference = semantic(sourceValue);
  if (value !== null && value === reference) return 'supported';
  if (known.mode === 'when' && value !== null && reference !== null) return 'differentClock';
  return 'uncertain';
}

const looseRestatementLead = /^(?:(?:so|then|well)[,:]?\s+)*(?:(?:i (?:read (?:it|that)|took (?:it|that) as|understood (?:it|that as)|take it|guess|thought|mean|think|figured|understand)(?: as| to mean| that)?|(?:does|did) (?:that|this|it) (?:say|mean|imply)|did you mean|what you['’]re saying is|apparently|in other words|if i understood (?:it|that) correctly|my (?:own )?(?:claim|answer|interpretation|paraphrase|reading)(?: is| was)?|(?:would it be )?(?:right|fair|accurate|okay) to (?:say|write)|I read the line as)[:,]?\s+)?/iu;
const secondLook = /(?:[,.!?;]\s*|\s+)(?:(?:is|was) (?:that|this|it) (?:what happened|how it goes|what (?:happened|you meant|the line says)|the right way to read it|what makes sense|right|correct|backwards?)|does (?:that|this) (?:follow|sound right|fit what (?:the text|it) says)|(?:am i|have i) (?:got it right|reading (?:it|that) right|confusing the two)|did i (?:get the cause right|mix up (?:the|cause and) results?)|can (?:you|i) (?:check (?:that|this)|say it that way)|where (?:did|do) i (?:misread|go wrong))\s*[?!\s.]*$/iu;
const overtFresh = /^(?:(?:new|another|different)\s+(?:passage|text|reading|story|question)|read\s*:|(?:my )?(?:passage|notice|story|paragraph|excerpt|article|text)\s*:|\b(?:switch to|let['’]s start a)\b|(?:原文|短文|文段)\s*[:：])/iu;

export function comparisonProposal(query) {
  const rest = queryCore(query).replace(paraphrase, '').replace(naturalComparison, '').replace(looseRestatementLead, '')
    .replace(reviewTail, '').replace(secondLook, '').trim()
    .replace(/^(?:that\s+|[:：]\s*)/iu, '');
  if (!rest || restatementStart.test(rest)) return null;
  const matches = [...rest.matchAll(quote)];
  if (!matches.length) return /^[^:;!?]{3,235}[.!?]?$/u.test(rest) ? stop(rest) : null;
  const [one] = matches;
  if (matches.length !== 1) return null;
  const framed = paraphraseFrame.test(rest.replace(quote, '@'));
  const quotedAnswer = one.index === 0 && /^[.?!\s]*$/u.test(rest.slice(one[0].length));
  return framed || quotedAnswer ? one.slice(1).find(Boolean) : null;
}


function availableCausalFrames(passage, remembered) {
  // Prefer frames the reader actually asked about, but verify the phrase is
  // verbatim in this exact passage before rebinding it after a cold reopen.
  const strict = clauses(passage).filter(frame => frame.reason && !frame.purpose);
  if (remembered?.frame) {
    const exact = strict.find(frame => ['name','verb','tail','original','reason','prior','purpose']
      .every(field => frame[field] === remembered.frame[field]));
    if (exact && remembered.mode === 'why' && remembered.value === exact.reason) return [exact];
  }
  return strict;
}

export function sourceCausalRestatement(text, passage, remembered) {
  if (!passage || overtFresh.test(text) || /\b(?:new (?:passage|question)|switch (?:topics?|to)|read the following)\b/iu.test(text)) return null;
  const query = queryCore(text);
  const stripped = comparisonProposal(query) ??
    stop(query.replace(looseRestatementLead, '').replace(reviewTail, '').replace(secondLook, ''));
  const pair = causalPair(stripped);
  const frames = availableCausalFrames(passage, remembered);
  if (frames.length !== 1) return null;
  const frame = frames[0];
  const named = key(frame.name);
  const cue = readingComparison(query) || secondLook.test(query) || /^so\b|^then\b|^i\b|^my\b|^does that mean\b/iu.test(query);
  const referencesActor = value => new RegExp('(?:^|[^\\p{L}])' + named.replace(/[.*+?^$\x24{}()|[\]\\]/gu, '\\$&') +
    '(?![\\p{L}])|\\b(?:he|she|they)\\b', 'iu').test(value);
  if (pair && ((referencesActor(pair.effect) || referencesActor(pair.reason)) || cue) &&
      !/\b(?:which|what|how|why|who) (?:would|can|should|did|does)\b.+[?]/iu.test(stripped)) return { candidate: stripped, frame };
  if (cue && stripped.length >= 3 && stripped.length <= 130 && !/[?!.;]/u.test(stripped) &&
      (!/\b(?:who|which|what|how|when|where|why)\b/iu.test(stripped) || /^because\b/iu.test(stripped)) &&
      !overtFresh.test(stripped)) return { candidate: stripped, frame };
  return null;
}

const reversedCauseCopy = [
  'That wording reverses the cause and the result. The text gives “{cause}” as the reason for “{effect}”, not the other way around.',
  'Esa frase invierte la causa y el resultado. El texto da «{cause}» como motivo de «{effect}», no al revés.',
  '这个说法把原因和结果颠倒了。原文里「{cause}」是「{effect}」的原因，不能反过来说。',
  '這個說法把原因和結果顛倒了。原文裡「{cause}」是「{effect}」的原因，不能反過來說。',
  'この言い方は原因と結果が逆です。本文では「{cause}」が「{effect}」の理由です。逆ではありません。',
  '그 표현은 원인과 결과가 바뀌었어요. 원문에서는 “{cause}”가 “{effect}”의 이유예요. 그 반대가 아니에요.',
];
const shortRestatementCopy = [
  'Here is the distinction in this line: “{effect}” is what happened; “{cause}” is why.',
  'La distinción es esta: «{effect}» es lo que pasó; «{cause}» es el motivo.',
  '这句里「{effect}」是发生的事，「{cause}」才是原因。', '這句裡「{effect}」是發生的事，「{cause}」才是原因。',
  '「{effect}」が起きたことで、「{cause}」がその理由です。', '“{effect}”는 일어난 일이고, “{cause}”는 그 이유예요.',
];

export function groundedReading(passage, query, remembered) {
  if (typeof passage !== 'string') return null;
  const conversational = sourceCausalRestatement(query, passage, remembered);
  if (!groundedQuestion(query) && !conversational) return null;
  const questions = queryCore(query);
  const frames = clauses(passage);
  // A retained answer belongs to the same parsed frame in this same passage.
  const anchor = remembered?.frame && frames.some(frame =>
    ['name', 'verb', 'tail', 'original', 'reason', 'prior', 'purpose'].every(field => frame[field] === remembered.frame[field])) ? remembered : null;
  const result = findClaim(questions, frames, anchor?.frame);
  const comparison = readingComparison(questions);
  const anaphoric = reasonAnaphora.exec(questions)?.[1] ?? followupEvidence.exec(questions)?.[1];
  const proposed = comparison ? comparisonProposal(questions) : anaphoric;
  const restatement = restatementStart.test(questions);
  const review = isShortWhy(query) || supportQuery.test(query) || comparable.test(query) || comparison || Boolean(anaphoric) || restatement;
  // A failed independent actor/action lookup cannot freely borrow an old
  // answer. The exception is an explicit two-event proposal checked against
  // the anchored causal pair, which may be worded in reverse.
  const reverseQuery = result?.length === 0 && anchor?.mode === 'why' && causalPair(questions);
  const known = conversational ? { frame: conversational.frame, mode: 'why', value: conversational.frame.reason }
    : result?.length === 1 ? result[0] : reverseQuery ? anchor : result ? null : review ? anchor : null;
  if (!known) return clarifyBlock(block(copy.review));
  const candidate = conversational?.candidate ?? proposed ?? (reverseQuery ? questions : known.proposal);
  const actual = known.mode === 'why' ? known.frame.purpose ? 'purpose' : 'reason' : 'direct';
  const response = restatement && known.mode === 'why' && !known.frame.purpose && known.frame.effect
    ? block(shortRestatementCopy, { effect: known.frame.effect, cause: known.value },
      [{ text: known.frame.effect, lang: 'en' }, { text: known.value, lang: 'en' }]) : known.mode === 'time-only'
    ? block(timeOnly, { value: known.value }, [{ text: known.value, lang: 'en' }]) : exact(actual, known.value);
  const facts = [...(known.frame.prior ? [exact('evidence', known.frame.prior)] : []), exact('evidence', known.frame.original)];
  const reference = source(known.mode === 'why' ? 'english.reading.supplied-cause' : 'english.reading.supplied-words',
    '使用学生给出的原文核对证据');
  const hint = block(copy.hint);
  const checking = Boolean(candidate || comparison || comparable.test(questions));
  if (checking) {
    const meaning = compareMeaning(candidate, known, passage);
    if (meaning === 'reversed') {
      const effect = known.frame.effect ?? known.frame.original.split(/\s+because\s+/iu)[0];
      return attemptFeedback(hint, block(reversedCauseCopy, { cause: known.value, effect },
        [{ text: known.value, lang: 'en' }, { text: effect, lang: 'en' }]), facts, reference);
    }
    if (reverseQuery) return clarifyBlock(exact(meaning === 'bind' ? 'bind' : 'uncertain', known.frame.original));
    if (meaning !== 'supported' && known.mode === 'why' && alternative.test(questions)) {
      return attemptFeedback(hint, block(copy.anotherReason), [response, ...facts], reference);
    }
    if (meaning === 'uncertain' || meaning === 'bind') {
      const cue = exact(meaning, known.frame.original);
      if (known.mode === 'why' && !known.frame.purpose && known.frame.effect) {
        const details = block(shortRestatementCopy, { effect: known.frame.effect, cause: known.value },
          [{ text: known.frame.effect, lang: 'en' }, { text: known.value, lang: 'en' }]);
        return { ...clarifyBlock(block(cue.lines.map((line, i) => line + ' ' + details.lines[i]), {},
          [...cue.source, ...details.source])), preservePlan: true };
      }
      return clarifyBlock(cue);
    }
    return attemptFeedback(hint, block(meaning === 'supported' ? copy.alternate : copy.differentClock), [response, ...facts], reference);
  }
  return verifiedBlocks(hint, response, facts, {
    context: { causalPassage: passage, grounded: { frame: known.frame, mode: known.mode, value: known.value } },
    sources: [reference],
    ...(restatement && { retainStudy: true, preservePlan: true, doNotRank: true }),
  });
}
