import { choicePractice, clarify, source, supported } from './common.mjs';
import { groundedQuestion, groundedReading, readingComparison, sourceCausalRestatement } from './english-grounded.mjs';
import { claimsFollowUp, suppliedClaimsLesson } from './english-source-claims.mjs';
import { attemptFeedback, block, checkedReadout, clarifyBlock, verifiedBlocks } from '../i18n/lesson-blocks.mjs';
import { learnerAttempt } from './learner-attempt.mjs';

const review = '请用课包内的阅读材料，或提供一条有明确许可用语和适用条件的英文短通知。当前无法核验这段自带材料的答案。';
const savedReadingReview = block([
  'Your passage is kept. Point to a line with the stated reason, or name the two actions you want to compare.',
  'El texto sigue aquí. Señala una frase que indique el motivo o nombra las dos acciones que quieres comparar.',
  '你的原文还在。请指出说明原因的原句，或说出想比较的两个动作。',
  '你的原文還在。請指出說明原因的原句，或說出想比較的兩個動作。',
  '本文は保持しています。理由を書いた一文か、比べたい二つの動作を示してください。',
  '원문은 그대로예요. 이유가 적힌 문장이나 비교할 두 행동을 알려 주세요.',
]);
const evidence = source('english.reading.supplied-notice', '按照通知明确写出的许可与条件核验');
const causeEvidence = source('english.reading.supplied-cause', '根据你提供的原句核对原因');
const readingCue = /\b(?:passage|notice|sign|article|paragraph|text|evidence)\b|^\s*(?:please\s+)?read\s*:|通知|公告|这段|以下短文|原文|哪一句/iu;
const quoted = /“([^”]{1,650})”|‘([^’]{1,650})’|"([^"\n]{1,650})"|「([^」]{1,650})」/gu;
const marker = /\b(?:read|passage|notice|sign|article|paragraph|text)(?:\s+(?:says|reads))?\s*:\s*|(?:短文|文章|原文|通知)(?:说|写着)?\s*[:：]\s*/iu;
const words = (text) => (text.match(/\b[A-Za-z]+\b/gu) ?? []).length;
const citeRequest = /(?:\s*(?:quote|cite) the evidence[.!?]?|\s*which words support (?:that|your answer)\?)\s*$/iu;
const questionAtEnd = /(?:^|\n|(?<=[.!’”"」])\s+)((?:(?:Why|Where|When|How) (?:did(?:n['’]t| not)?|can|may|could|is|was)|Can|May|Could|Had|Who|Which (?:action happened|event happened|happened) first:?|Is .* allowed to|What (?:has|does|must|condition|permission)) [^\n?]{4,155}\?)\s*$/iu;
const trailingHint = /(?:\n\s*|(?<=\?)\s+)(?:please\s+)?(?:just\s+)?(?:give me a hint(?: first)?|a hint only|hint only|do not show the answer(?: yet)?)[.!?\s]*$/iu;

function suppliedText(text) {
  text = text.replace(trailingHint, '').replace(citeRequest, '').trim();
  const starts = marker.exec(text);
  if (!starts && readingComparison(text)) return null;
  const quotes = [...text.matchAll(quoted)].filter((match) => {
    const segment = match.slice(1).find(Boolean);
    return words(segment) >= 5 && /[.!?]$/u.test(segment.trim());
  });
  if ((readingCue.test(text) || questionAtEnd.test(text)) && quotes.length) {
    const first = quotes[0];
    const explicit = starts && first.index === starts.index + starts[0].length;
    const proposalOnly = !starts && /\b(?:i (?:wrote|thought|said)|my (?:answer|claim|paraphrase) is|do you agree with)\s*[:,-]?\s*$/iu
      .test(text.slice(0, first.index));
    if (proposalOnly) return null;
    const proposalAfter = first.index === 0 && /^\s*(?:i (?:wrote|thought|said)|my (?:answer|claim|paraphrase) is)\b/iu
      .test(text.slice(first.index + first[0].length));
    return {
      passage: quotes.length === 1 || explicit || proposalAfter ? first.slice(1).find(Boolean).trim() : null,
      question: text.slice(first.index + first[0].length).trim(),
    };
  }

  if (starts) {
    const rest = text.slice(starts.index + starts[0].length).trim();
    const split = /(?:^|\n|(?<=[.!])\s+)\s*(?:question|q|问题)\s*[:：]\s*/iu.exec(rest);
    if (split && words(rest.slice(0, split.index)) >= 5) {
      return { passage: rest.slice(0, split.index).trim(), question: rest.slice(split.index + split[0].length).trim() };
    }
    const why = questionAtEnd.exec(rest);
    if (why && words(rest.slice(0, why.index)) >= 5) {
      return { passage: rest.slice(0, why.index).trim(), question: why[1] };
    }
    if (words(rest) >= 4 && /[.!?](?:\s|$)|\n/u.test(rest)) return { passage: null, question: '' };
  }

  const why = questionAtEnd.exec(text);
  const narrative = why && text.slice(0, why.index).trim();
  if (narrative && words(narrative) >= 4 && /[.!]$/u.test(narrative)) {
    const subject = /\b(?:did|does|was|were|can|could|will|would|may|is|has|had)\s+([A-Z][a-z'’-]{1,26})\b/u.exec(why[1])?.[1];
    const introducesSubject = subject && narrative.split(/(?<=[.!])\s+|\n/u).some(line => line.startsWith(subject + ' '));
    return { passage: narrative, question: why[1], independentNarrative: Boolean(introducesSubject) };
  }

  const sentences = text.match(/(?:^|\n|(?<=[.!])\s+)[A-Z][\p{Script=Latin}\d\s’',:-]{9,}?[.!](?=\s|$)/gu) ?? [];
  if (sentences.length >= 2 && /\?|\b(?:answer|summarize)\b/iu.test(text)) return { passage: null, question: '' };
  return null;
}

const ownReadingLabel = /^(?:new\s+)?(?:my\s+)?(?:reading|notice|passage|article|paragraph|text|sign|story)(?:\s+(?:says|reads))?\s*[:：]\s*/iu;
const nextReadingQuery = /(?:^|\n|(?<=[.!’”"」])\s+)(?=(?:(?:and|then)\s+)?(?:who|what|where|when|why|how|which|can|may|is|does|did|could)\s+[\p{L}\d])/iu;
const plainEnglishSentence = /^(?!(?:Give|Show|Tell|Explain|Read|Write|Try|Pick|Choose|Answer|Analyse|Translate|Replace|Rewrite|Compare|Combine|Join)\b)[\p{Lu}][\p{L}\p{N}\p{M} :',’\-–/]+[.!]?$/u;

// A real passage is stored even where its question does not match a local rule.
export function learnerEnglishSource(text) {
  const existing = suppliedText(text);
  if (existing?.passage) return existing;
  const input = text.trim();
  const header = ownReadingLabel.exec(input)?.[0];
  const body = input.slice(header?.length ?? 0);
  const split = nextReadingQuery.exec(body);
  const position = split && split.index > 0 ? split.index : body.length;
  const passage = body.slice(0, position).trim();
  const sentences = passage.replace(/\b([ap])\.m\./giu, '$1m').split(/(?<=[.!])\s+|\n+/u)
    .map(line => line.trim()).filter(Boolean);
  if (passage.length > 900 || /\?/u.test(passage) || (!header && (sentences.length < 2 ||
      !sentences.every(line => words(line) >= 4 && plainEnglishSentence.test(line)))) ||
      header && words(passage) < 4) return existing;
  return { passage, question: body.slice(position).trim(), independentNarrative: true };
}

const connectorInstruction = [
  /^\s*(?:please\s+)?(?:rewrite|rephrase|combine|join)\b[^.!?:\n]{0,80}\b(?:with|using)\s+[“"'‘]?(?:because|so)\b\s*[”"'’]?\s*(?:[:.!?]\s*|$)/iu,
  /^\s*(?:please\s+)?(?:help(?:\s+me)?\s+with|explain|practi[cs]e|compare|(?:i['’]m|i am|we['’]re|we are)\s+practi[cs]ing)\s+(?:the\s+difference\s+between\s+)?["“‘]?(?:because|so)\b["”’]?\s+(?:and|or|vs\.?|versus)\s+["“‘]?(?:because|so)\b["”’]?\s*(?:[:.!?]\s*|$)/iu,
];

export function connectorInput(text) {
  for (const pattern of connectorInstruction) {
    const match = pattern.exec(text);
    if (match) return text.slice(match[0].length);
  }
  return null;
}

export function isSuppliedReading(text) {
  // Explicit study instructions can be followed by a source sentence and then a hint request.
  return !/\(\s*[A-Za-z]{2,25}\s*(?:\/|\bor\b)\s*[A-Za-z]{2,25}\s*\)/iu.test(text) &&
    connectorInput(text) === null && learnerEnglishSource(text) !== null;
}

const actions = '(return|borrow|deposit|collect|leave|deliver|pick up|drop off)';
const items = '((?:books?|parcels?|keys?|passes?|tickets?|items?|forms?|bikes?|tools?|documents?|dvds?))';
const through = '(?:\\s+((?:through|via|at|from|into|in|inside) (?:the |a |an )?[a-z]+(?:[ -][a-z]+){0,4}?))';
const states = '(?:closed|locked|unattended|empty|dark)';
const rule = new RegExp('^You (?:can|may) ' + actions + ' ' + items + through
  + ' (even when (?:the )?[a-z]+(?:[ -][a-z]+){0,4} is ' + states + ')\\.$', 'iu');
const permissionQuestion = new RegExp('\\b(?:can|may) [A-Za-z]+(?: [A-Z][A-Za-z]+)? ' + actions
  + ' (?:(?:a|an|the|their|his|her|my|our) )?' + items + through + '?(?: right)?(?: now)?\\s*\\?', 'giu');
const explanationQuestion = /\b(?:what does\s*[‘’“”"'「」]?even when[‘’“”"'「」]?\s+(?:add|mean)|(?:what is the )?meaning of\s*[‘’“”"'「」]?even when)|(?:有什么用|是什么意思).*even when|even when.*(?:有什么用|是什么意思)/iu;
const permissionAction = '(borrow|use|enter|take|pick up|collect|leave|return|reserve|bring|join|open|sit)';
const gateRecord = new RegExp('^([A-Za-z][\\w’\' -]{1,33}?)\\s+(?:can|may|(?:is|are) allowed to)\\s+' +
  permissionAction + '(?:\\s+(.{1,58}?))?\\s+(only (?:after|if)|provided that|even (?:if|when))\\s+(.{3,110}?)[.!]?$', 'iu');
const gateQuestion = new RegExp('^(?:(when|how|under what condition)\\s+)?(?:can|may|could)\\s+([A-Za-z][A-Za-z -]{0,25}?)\\s+' +
  permissionAction + '(?:\\s+(.{1,72}?))?(?:\\s+(before|without|after|if|while|when)\\s+(.{3,105}?))?\\s*\\?$', 'iu');
const gateEvidence = /\b(?:which (?:line|words|sentence)|where does (?:it|the (?:text|notice)) say|what (?:does [“"‘']?(?:only after|only if|even when)|condition|permission|has to happen)|what evidence|show (?:me )?(?:the )?evidence)\b|哪.{0,8}(?:原句|证据|證據)|根拠|근거|qu[eé] (?:condici[oó]n|palabras)/iu;
const doubtfulGate = /\b(?:maybe|might|probably|or|not|except|unless|either)\b/iu;
const gateKey = value => (value ?? '').trim().toLowerCase().replace(/[.!?]+$/u, '').replace(/\b(?:a|an|the)\s+/gu, '').replace(/\s+/gu, ' ');

const gateCopy = {
  hint: ['Find the action in the notice. Underline the words that set a condition on permission.',
    'Busca la acción en el aviso. Subraya las palabras que ponen una condición al permiso.',
    '找出通知中的动作，再划出限制许可的词。', '找出通知中的動作，再劃出限制許可的詞。',
    '通知の動作を探し、許可の条件を示す言葉に下線を引きましょう。', '안내문의 행동을 찾고 허락 조건을 정하는 말에 밑줄을 그으세요.'],
  necessary: ['The text sets this requirement · {condition}. Check that it applies to the person and that the requirement is met.',
    'El texto fija este requisito · {condition}. Comprueba que se aplique a la persona y que se cumpla.',
    '原文规定的必要条件是「{condition}」。请核对提问的人是否适用，以及条件是否满足。',
    '原文規定的必要條件是「{condition}」。請核對提問的人是否適用，以及條件是否滿足。',
    '本文の必要条件は「{condition}」です。その人が対象か、条件を満たすかを確認しましょう。',
    '본문의 필요 조건은 「{condition}」입니다. 그 사람이 대상이고 조건을 충족하는지 확인하세요.'],
  denied: ['The notice does not allow that action before the stated requirement is met.',
    'El aviso no permite esa acción antes de que se cumpla el requisito.', '按这条通知，满足所写条件前不许可该动作。',
    '按這條通知，滿足所寫條件前不許可該動作。', '通知では、この条件を満たす前はその動作は許されません。',
    '안내문에서 정한 조건을 충족하기 전에는 그 행동이 허용되지 않습니다.'],
  even: ['The notice says the permission still applies in that situation. Compare the person and action with the exact wording.',
    'El aviso indica que el permiso sigue vigente en esa situación. Compara la persona y la acción con el texto.',
    '通知明确说该情形下许可仍有效。请将对象和动作与原句核对。', '通知明確說該情形下許可仍有效。請將對象和動作與原句核對。',
    '通知によると、その場合でも許可は有効です。対象と動作を原文と照らし合わせてください。', '안내문은 그 상황에서도 허락이 유효하다고 합니다. 대상과 행동을 원문과 대조하세요.'],
  excerpt: ['Notice · {line}', 'Aviso · {line}', '通知原句 · {line}', '通知原句 · {line}', '通知の原文 · {line}', '안내문 원문 · {line}'],
  check: ['The notice is already saved. Is the person part of the stated group, and did the stated condition happen?',
    'El aviso ya está guardado. ¿La persona pertenece al grupo indicado? ¿Se cumplió la condición?',
    '原文已保存。请只核对这个人是否属于指定对象，以及原文写的条件是否发生。',
    '原文已保存。請只核對這個人是否屬於指定對象，以及原文寫的條件是否發生。',
    '通知は保存済みです。その人は対象で、記載の条件は満たされていますか。',
    '안내문은 저장되어 있어요. 그 사람은 명시된 대상에 속하고 조건을 충족했나요?'],
};

function gateLesson(passage, query) {
  const rules = passage.split(/(?<=[.!])\s+|\n/u).map(line => ({ line: line.trim(), match: gateRecord.exec(line.trim()) }))
    .filter(({ match }) => match && !doubtfulGate.test(match[5]));
  if (rules.length !== 1) return null;
  const [{ line, match }] = rules;
  const [, group, action, item, trigger, condition] = match;
  const question = gateQuestion.exec(query);
  if (!question && !gateEvidence.test(query) && !/^(?:why|por qu[eé]|なぜ|怎么|怎麼|為什麼|为什么|왜)[?？.\s]*$/iu.test(query)) return null;
  const point = block(gateCopy.excerpt, { line }, [{ text: line, lang: 'en' }]);
  if (question && (gateKey(question[3]) !== gateKey(action) || gateKey(question[4]) !== gateKey(item))) {
    return clarifyBlock(block(gateCopy.check.map((value, i) => value + ' ' + point.lines[i]), {}, [{ text: line, lang: 'en' }]));
  }
  const matchesCondition = question?.[6] && gateKey(question[6]) === gateKey(condition);
  const groupApplies = !question || /^(?:i|we|they|he|she|you)$/iu.test(group) || gateKey(group) === gateKey(question[2]) ||
    gateKey(group).replace(/s$/u, '') === gateKey(question[2]).replace(/s$/u, '');
  const excerptOfRequirement = block(gateCopy.necessary, { condition: endPunctuation(condition) }, [{ text: endPunctuation(condition), lang: 'en' }]);
  const reply = /^(?:only |provided)/iu.test(trigger) && matchesCondition && /^(?:before|without)$/iu.test(question[5])
    ? block(gateCopy.denied) : /^even/iu.test(trigger) ? block(gateCopy.even) : excerptOfRequirement;
  return verifiedBlocks(block(gateCopy.hint), reply, [point, ...(!groupApplies ? [block(gateCopy.check)] : [])], {
    context: { notice: passage }, sources: [evidence],
  });
}

const statedException = new RegExp(
  '^You (?:can|may) ' + actions + ' (?:(?:a|an|the) )?' + items + through +
  '\\s+(even (?:when|if|on days (?:when )?)(?:the )?([a-z]+(?: [a-z]+){0,4}) is (' + states + '))[.!]?$', 'iu');
const personalPermission = new RegExp('^(?:can|may|could) (?:i|we) ' + actions +
  ' (?:(?:a|an|the|my|our) )?' + items + '([^?]{0,86})\\?', 'iu');
const mistakenProhibition = new RegExp('^(?:i (?:thought|assumed|believed) (?:that )?)?(?<condition>.+?)\\s+(?:meant|means)\\s+' +
  '(?:i|we) (?:couldn[\\x27’]t|can[\\x27’]t|could not|cannot) (?<action>' + actions.slice(1, -1) +
  ') (?:(?:a|an|the|my|our) )?(?<item>' + items.slice(1, -1) + ')$', 'iu');
const accessHours = /\b(?:morning|afternoon|evening|at night|today|tomorrow|weekend|(?:mon|tues|wednes|thurs|fri|satur|sun)day|\d{1,2}(?::\d\d)?\s*(?:am|pm))\b/iu;
const actualClosure = /\b(?:blocked|jammed|broken|inaccessible|locked|unavailable)\b/iu;

const exceptionCopy = {
  hint: ['Underline the permitted action and the words that say when it still applies.',
    'Subraya la acción permitida y las palabras que indican cuándo sigue vigente.',
    '划出通知允许的动作，再找许可仍然有效的条件。', '劃出通知允許的動作，再找許可仍然有效的條件。',
    '許可されている行動と、その許可が続く条件を示す語句に下線を引きましょう。',
    '허용된 행동과 그 허용이 유지되는 조건에 밑줄을 그어 보세요.'],
  time: ['This line gives a method. Check separately whether that method is available at the time you asked about.',
    'Esta frase indica una forma de hacerlo. Comprueba por separado si se puede usar a la hora que propones.',
    '这句话写了办理方式。你问的时间能否用这个方式，还须另行核对。',
    '這句話寫了辦理方式。你問的時間能否用這個方式，還須另行核對。',
    'この一文には方法が書かれています。質問の時間帯にその方法が使えるかは、別に確認してください。',
    '이 문장에는 이용 방법이 나와 있어요. 질문한 시간에도 그 방법을 이용할 수 있는지 따로 확인하세요.'],
  access: ['This line gives no alternative if that access is blocked. Look for another instruction before deciding.',
    'Esta frase no da otra opción si el acceso está bloqueado. Busca otra indicación antes de decidir.',
    '这句没有说明入口被堵时的替代方式。请看看是否另有指引。',
    '這句沒有說明入口被堵時的替代方式。請看看是否另有指引。',
    'この一文には、使えない場合の代わりの方法は書かれていません。別の案内があるか確認してください。',
    '이 문장에는 접근이 막혔을 때의 대안이 없어요. 다른 안내가 있는지 확인해 보세요.'],
  phrase: ['The permission still applies under this condition · “{condition}”.',
    'El permiso sigue vigente en esta condición · «{condition}».',
    '许可在这个条件下仍有效 · “{condition}”。', '許可在這個條件下仍有效 · “{condition}”。',
    'この条件でも許可は続きます · “{condition}”。',
    '이 조건에서도 허용돼요 · “{condition}”.'],
};

function permissionException(passage) {
  const clauses = passage.split(/(?<=[.!])\s+|\n/u).flatMap(line => {
    const parsed = statedException.exec(line.trim());
    if (!parsed) return [];
    const [, action, item, path, condition, subject, state] = parsed;
    return [{ action, item, path, condition, subject, state, line: line.trim() }];
  });
  return clauses.length === 1 ? clauses[0] : null;
}

function sameExceptionCondition(text, record) {
  const subject = record.subject.toLowerCase(), state = record.state.toLowerCase();
  return [subject + ' is ' + state, state + ' ' + subject].includes(gateKey(text));
}

export function permissionAttemptIntent(text, original) {
  const passage = learnerEnglishSource(original)?.passage;
  const record = passage && permissionException(passage);
  const attempt = record && learnerAttempt(text);
  const claim = attempt?.review && !attempt.unclear && mistakenProhibition.exec(attempt.claim)?.groups;
  if (!claim || gateKey(claim.action) !== gateKey(record.action) ||
      itemKey(claim.item) !== itemKey(record.item) || !sameExceptionCondition(claim.condition, record)) return null;
  return { type: 'supplied-reading', source: original, permissionAttempt: true };
}

function permissionExceptionLesson(passage, query, reviewing) {
  const record = permissionException(passage);
  if (!record) return null;
  const hint = block(exceptionCopy.hint);
  const point = block(gateCopy.excerpt, { line: record.line }, [{ text: record.line, lang: 'en' }]);
  const emphasis = block(exceptionCopy.phrase, { condition: record.condition }, [{ text: record.condition, lang: 'en' }]);
  const details = { sources: [evidence], context: { notice: passage } };
  if (reviewing) return attemptFeedback(hint, emphasis, [point], evidence);
  const question = personalPermission.exec(query);
  const pathWords = gateKey(record.path).split(/\s+/u);
  if (/^(?:what if|suppose|if)\b/iu.test(query) && actualClosure.test(query) && pathWords.length > 1 &&
      pathWords.slice(1).some(word => word.length > 2 && new RegExp('\\b' + word + '\\b', 'iu').test(query))) {
    return verifiedBlocks(hint, block(exceptionCopy.access), [point], { ...details, coaching: true, retainStudy: true, preservePlan: true });
  }
  if (/^(?:which (?:words|part|line)|what (?:words|phrase)|where (?:does|in the notice))\b/iu.test(query) &&
      /\b(?:still applies|closed (?:day|days)|even (?:on|when|if)|exception)\b/iu.test(query)) {
    return verifiedBlocks(hint, emphasis, [point], details);
  }
  if (!question) return null;
  const [, action, item, condition] = question;
  if (gateKey(action) !== gateKey(record.action) || itemKey(item) !== itemKey(record.item)) return null;
  const remainder = query.slice(question[0].length).trim();
  const citation = !remainder || /^(?:quote|cite|show) (?:the (?:evidence|words|line|sentence)|(?:the )?part of (?:the|this) (?:notice|text))(?: that supports (?:that|your answer))?[.!?]?$/iu.test(remainder);
  if (!citation) return null;
  const conditionText = condition.trim().replace(/^(?:when|if|while|even when)\s+/iu, '');
  if (!conditionText || sameExceptionCondition(conditionText, record)) return verifiedBlocks(hint, emphasis, [point], details);
  if (!accessHours.test(conditionText)) return null;
  return checkedReadout({ hint, checked: [point], open: [block(exceptionCopy.time)], details, counts: { answered: 1, total: 2 } });
}

function endPunctuation(text) {
  return text.trim().replace(/[.!?]+$/u, '');
}

const itemKey = (text) => text.toLowerCase().replace(/s$/u, '');
const pathname = (text) => text?.toLowerCase().replace(/^(\w+) (?:the |a |an )/u, '$1 ');
function sameDeliveryPath(given, requested) {
  if (!requested) return true;
  const path = pathname(given);
  const proposed = pathname(requested);
  const [requestedMethod, requestedName] = proposed.split(' ');
  return path === proposed || (
    proposed.split(' ').length === 2 && path.startsWith(requestedMethod + ' ') && path.endsWith(' ' + requestedName)
  );
}

const clock = '((?:1[0-2]|[1-9])(?::[0-5]\\d)?\\s*[ap]\\.?m\\.?)';
const audiences = new Map([
  ['members', 'member'], ['visitors', 'visitor'], ['employees', 'employee'],
  ['residents', 'resident'], ['guests', 'guest'], ['passengers', 'passenger'],
]);
const timedRule = new RegExp('^([a-z]+) may (enter|leave) using ((?:the |a )?[a-z]+(?: [a-z]+){0,4}?) after ' + clock + '\\.?' + '$', 'iu');
const arrives = new RegExp('^\\s*[. ]*A[n]? ([a-z]+) arrives at ' + clock
  + '\\.?\\s+(?:Can|May) (?:they|he|she|this person|the [a-z]+) (enter|leave)\\?'
  + '(?:\\s*(?:Where|How)\\?)?\\s*$', 'iu');

function minutesOfDay(time) {
  const match = /^(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?$/iu.exec(time);
  const [, hour, minute = '0', half] = match;
  return (Number(hour) % 12 + (half.toLowerCase() === 'p' ? 12 : 0)) * 60 + Number(minute);
}

function timedNotice(passage, query) {
  const notice = timedRule.exec(passage);
  if (!notice) return undefined;
  const arrival = arrives.exec(query);
  const audience = audiences.get(notice[1].toLowerCase());
  if (!arrival || !audience) {
    return clarify('请写明谁在什么时间到达，以及想做什么。通知须明确写出适用对象、动作和起始时间。');
  }
  const [, , allowedAction, path, opening] = notice;
  const [, person, time, action] = arrival;
  const samePermission = person.toLowerCase() === audience && allowedAction.toLowerCase() === action.toLowerCase();
  const isLater = minutesOfDay(time) > minutesOfDay(opening);
  const explanation = samePermission && isLater
    ? '可以。通知适用于这个人，且到达时间晚于规定时间。'
    : '在题目所给的身份、动作和时间下，这条通知没有明确给出许可。';
  const facts = [passage];
  if (samePermission && isLater) facts.push(`到达时间 “${time}” 晚于规定时间 “${opening}”。通知指定的通道是 “${path}”。`);
  return supported({
    hint: passage + '\n\n先核对通知适用于谁、允许什么，再比较到达时间和通知规定的时间。',
    explanation, facts, sources: [evidence], context: { notice: passage, noticeType: 'time' },
  });
}

const admissionDocuments = { tickets: 'ticket', passes: 'pass', permits: 'permit' };

function admissionRequirements(passage, question) {
  const listed = /^The [a-z]+(?: [a-z]+){0,3} is open only to members with (tickets|passes|permits)\.$/iu.exec(passage);
  if (!listed) return undefined;
  const scenario = /^\s*[. ]*([A-Za-z][A-Za-z'-]{0,22}) has (?:a |an |the )?(ticket|pass|permit)\.\s*Can \1 (?:enter|go in)(?: the [a-z]+(?: [a-z]+){0,3})?\?\s*$/iu.exec(question);
  if (scenario && scenario[2].toLowerCase() === admissionDocuments[listed[1].toLowerCase()]) {
    return clarify('通知要求同时是会员并持有相应票证。题目只确认持有票证。请确认此人是否也是会员。');
  }
  return clarify('这条通知要求同时符合会员和票证条件。请分别说明这两项是否满足，才能判断题目所给的信息。');
}

const causalQuestion = /^Why did(n['’]t| not)? ([A-Za-z][A-Za-z'-]{0,22}) ([a-z]+)(?: ([a-z][a-z0-9 '’-]{0,90}))?\s*\?$/iu;
const causalEffect = /^([A-Za-z][A-Za-z'-]{0,22}) ([a-z]+)(?: ([a-z][a-z0-9 '’-]{0,90}))?$/iu;
const possibleCause = /^Did ([A-Za-z][A-Za-z'-]{0,22}) ([a-z]+)(?: ([a-z][a-z0-9 '’-]{0,90}?))? because ([^?]{4,120})\s*\?$/iu;
const pastEffects = {
  go: 'went', take: 'took', leave: 'left', stay: 'stayed', choose: 'chose', move: 'moved', walk: 'walked',
  come: 'came', wait: 'waited', use: 'used', skip: 'skipped', visit: 'visited', ride: 'rode', return: 'returned',
  call: 'called', stop: 'stopped', open: 'opened', close: 'closed', cancel: 'canceled|cancelled',
};
const exactWords = (text) => text.trim().toLowerCase().replace(/\s+/gu, ' ');
const sourceFollowUp = /^(?:which (?:words|part|sentence) (?:in (?:the|this) (?:passage|text) )?(?:give|gives|state|states|show|shows) (?:the )?(?:reason|cause)|where (?:does (?:the|this) (?:text|passage)|do you) (?:say|find) (?:that|the reason)|(?:show|cite) (?:me )?(?:the )?(?:evidence|exact sentence))[?!. ]*$/iu;
const sourceReference = /\b(?:the|this|that|same)\s+(?:passage|paragraph|source|excerpt|text|notice|line|sentence)\b|\b(?:quote|cite)\s+(?:both|the|a|which|just)\b|原文|本文|根拠|근거|\b(?:el|este) texto\b/iu;
const dependentReadingQuestion = /^(?:(?:and|then|so|also)\s+)*(?:who|which|what|where|when|why|how|does|did|can|could|would|is|was)\b[^!?]{2,210}[?？]/iu;
const differentTask = /^(?:new (?:question|lesson|passage)|switch to|another (?:lesson|passage)|另[开開]|別の(?:文|課題)|새 문제)/iu;
const priorMaterialReference = /\b(?:same|original|previous|earlier)\s+(?:passage|paragraph|source|excerpt|text|notice|quote|quotation|sentence|event|account)\b|\b(?:passage|quote|quotation|excerpt|text|line|source|sentence)\s+(?:i|you)\s+(?:shared|gave|provided|quoted|used)\b|原文|前の本文|さっきの文|앞의 원문|(?:el|del) mismo texto/iu;

export function explicitlyStartsEnglishReading(text) {
  if (/^(?:new|another|different) (?:passage|text|reading|story)\b/iu.test(text)) return true;
  if (priorMaterialReference.test(text) && !/^switch to\b/iu.test(text)) return false;
  return differentTask.test(text) || marker.exec(text)?.index === 0 || Boolean(learnerEnglishSource(text)?.independentNarrative);
}

export function suppliedCausalContinuation(text, original, remembered) {
  if (typeof original !== 'string') return false;
  const current = learnerEnglishSource(original);
  return Boolean(current?.passage && sourceCausalRestatement(text, current.passage, remembered));
}

export function suppliedReadingFollowUp(text, original, remembered) {
  if (!original) return false;
  if (suppliedCausalContinuation(text, original, remembered)) return true;
  if (explicitlyStartsEnglishReading(text)) return false;
  const current = learnerEnglishSource(original);
  const refersBack = priorMaterialReference.test(text) && (current || readingCue.test(original) && words(original) >= 10);
  if (refersBack) return true;
  if (text.length > 480 || !current) return false;
  const offered = learnerEnglishSource(text)?.passage;
  if (isSuppliedReading(text) && offered && !current.passage?.includes(offered)) return false;
  const query = text.trim().replace(citeRequest, '');
  return (Boolean(current.passage) && dependentReadingQuestion.test(query)) ||
    groundedQuestion(query) || sourceFollowUp.test(text.trim()) || causalQuestion.test(query) || possibleCause.test(query) ||
    gateQuestion.test(query) || gateEvidence.test(query) || claimsFollowUp(query) || sourceReference.test(query);
}

function supportsLeavingAnItem(effect, subject, object, reason) {
  const left = /^([A-Za-z][A-Za-z'-]{0,22}) left (.+?) (?:behind|in (?:the|her|his|their|a) [a-z -]{2,36})$/iu.exec(effect);
  const substitute = /\b(?:asked|told|instructed|required) [a-z]+(?: [a-z]+){0,4} to use ([a-z -]{2,38})$/iu.exec(reason);
  return left && substitute && exactWords(left[1]) === exactWords(subject) &&
    exactWords(left[2]) === exactWords(object) && exactWords(substitute[1]) !== exactWords(object);
}

function explicitCause(passage, query, remembered) {
  const text = query.trim().replace(citeRequest, '');
  const question = causalQuestion.exec(text);
  const alternative = possibleCause.exec(text);
  if (!question && !alternative && !remembered && !/\bwhy\b/iu.test(query)) return undefined;
  const [, negative, name, action, object] = question ?? (alternative ? [null, null, ...alternative.slice(1, 4)] : []);
  const verb = action?.toLowerCase();
  const past = Object.hasOwn(pastEffects, verb) ? pastEffects[verb] : undefined;
  const asked = question || alternative;
  if (!asked && (!remembered || !sourceFollowUp.test(query)) || asked && !past) return clarifyBlock(savedReadingReview);
  const matches = asked ? passage.split(/(?<=[.!?])\s+|\n/u).flatMap((original) => {
    const sentence = original.trim().replace(/[.!]$/u, '');
    const link = /^(?<effect>.+?)\s+because\s+(?<reason>.+)$/iu.exec(sentence) ??
      /^because\s+(?<reason>[^,]+),\s+(?<effect>.+)$/iu.exec(sentence) ??
      /^(?<reason>[^,]+),\s+so\s+(?<effect>.+)$/iu.exec(sentence);
    if (!link || (sentence.match(/\bbecause\b|,\s+so\s+/giu) ?? []).length !== 1) return [];
    const { effect, reason } = link.groups;
    const parsed = causalEffect.exec(effect);
    if (words(reason) < 3 || /\b(?:not because|might|maybe|perhaps|possibly|either|or)\b/iu.test(sentence)) return [];
    const subject = alternative && /^(?:he|she|they)$/iu.test(name) ? remembered?.name : name;
    const matchesEffect = parsed && subject && exactWords(parsed[1]) === exactWords(subject) &&
      past.split('|').includes(exactWords(parsed[2])) && (!object || parsed[3] && exactWords(parsed[3]) === exactWords(object));
    if (negative ? verb !== 'use' || !object || !supportsLeavingAnItem(effect, name, object, reason) : !matchesEffect) return [];
    return [{ sentence: original.trim(), reason, name: parsed?.[1] ?? name }];
  }) : [remembered];
  if (matches.length !== 1) return clarifyBlock(savedReadingReview);
  const match = matches[0];
  return supported({
    hint: passage + '\n\n先找到问题中的人物和动作，再找原文用来连接原因与结果的词。',
    explanation: alternative ? '原文给出的原因如下；别的原因需要额外证据。'
      : '这道题的原因可以从你给出的原句直接核对。',
    facts: [passage, '原句 “' + match.sentence + '”', '原因 “' + match.reason + '”'],
    sources: [causeEvidence], context: { causalPassage: passage, causeMatch: match },
  });
}

export function suppliedReading(text, priorContext, confirmedSource, reviewing = false) {
  const anchored = confirmedSource && learnerEnglishSource(confirmedSource)?.passage;
  if (confirmedSource && !anchored) return clarifyBlock(savedReadingReview);
  const entered = anchored ? null : learnerEnglishSource(text);
  const passage = entered?.passage ?? anchored ?? priorContext?.notice ?? priorContext?.causalPassage;
  if (!entered && !passage) return undefined;
  const query = entered ? entered.question : text;
  if (typeof passage === 'string') {
    const notice = permissionExceptionLesson(passage, query, reviewing) ??
      admissionRequirements(passage, query) ?? timedNotice(passage, query) ??
      (!rule.test(passage) ? gateLesson(passage, query) ?? suppliedClaimsLesson(passage, query, entered ? null : priorContext) : null);
    if (notice) return notice;
    if (!rule.test(passage)) {
      const grounding = groundedReading(passage, query, !entered && priorContext?.causalPassage === passage ? priorContext.grounded : null);
      if (grounding?.support === 'supported' || grounding?.studyBlocks?.clarification?.[0]?.source?.length) return grounding;
      const cause = explicitCause(passage, query, entered ? null : priorContext?.causeMatch);
      if (cause || grounding) return cause ?? grounding;
    }
  }
  const grant = typeof passage === 'string' && rule.exec(passage);
  if (!grant) return passage ? clarifyBlock(savedReadingReview) : clarify(review);

  const [, action, item, path, condition] = grant;
  let explanation;
  if (explanationQuestion.test(query)) {
    explanation = '这里的 even when 表示：从句写出的情形原本可能让人以为服务不可用，但通知说许可在这个情形下仍然有效。';
  } else {
    const matches = Array.from(query.matchAll(permissionQuestion));
    if (matches.length !== 1) return clarify('请根据这条通知写一个明确的许可问题。说明想做的动作、对象和需要核对的条件。');
    const [, operation, object, requestedPath] = matches[0];
    explanation = operation.toLowerCase() === action.toLowerCase() && itemKey(object) === itemKey(item) && sameDeliveryPath(path, requestedPath)
      ? '可以。通知明确允许你问的这个动作，并说明即使在所写的条件下也可以做。'
      : '这条通知只说明了原文写出的许可。它没有提供足够信息判断另一个动作、对象或方式是否也被允许。';
  }

  return supported({
    hint: passage + '\n\n先找通知明确允许的动作，再找它在什么条件下仍然适用。把原文的动作和条件与你的问题对照。',
    explanation,
    facts: [passage, `关键条件是 “${condition}”。`],
    sources: [evidence],
    context: { notice: passage },
  });
}

const noticeExercises = [
  {
    id: 'tool-room',
    sign: 'You may leave tools in the blue cabinet even when the repair shop is closed.',
    question: 'The repair shop is closed. What does the notice say about leaving tools in the cabinet?',
    answer: 'The notice says you may do it.',
  },
  {
    id: 'pass-box',
    sign: 'You can collect passes from the front box even when the office is unattended.',
    question: 'The office is unattended. What does the notice say about leaving passes in the box?',
    answer: 'The notice gives too little information.',
  },
  {
    id: 'hired-bikes',
    sign: 'You may return bikes at the rear rack even when the kiosk is closed.',
    question: 'The kiosk is closed. What does the notice say about returning bikes at the rack?',
    answer: 'The notice says you may do it.',
  },
  {
    id: 'entry-forms',
    sign: 'You can deposit forms through the marked slot even when the desk is unattended.',
    question: 'The desk is unattended. What does the notice say about collecting forms at the desk?',
    answer: 'The notice gives too little information.',
  },
];

export function noticePractice(random) {
  const { id, sign, question, answer } = noticeExercises[random(0, noticeExercises.length - 1)];
  const allowed = answer === 'The notice says you may do it.';
  return choicePractice('notice-' + id, sign + '\n\n' + question, [
    'The notice says you may do it.',
    'The notice says you must wait.',
    'The notice gives too little information.',
  ], answer, allowed ? '通知明确写出了你的操作和这个条件。' : '你问的是原文未列出的操作，需要更多信息。', random);
}
