import { block, clarifyBlock, verifiedBlocks } from '../i18n/lesson-blocks.mjs';
import { source } from './common.mjs';
import { compareEvidenceOrder } from './evidence-order.mjs';

const person = '[A-Z][a-z’\'-]{1,24}';
const directOrder = /^([^.!?]{3,110}?)\s+(before|after)\s+([^.!?]{3,100})[.!]?$/iu;
const namedAction = new RegExp('^(' + person + '|she|he|they)\\s+(.+)$', 'u');
const firstQuestion = /\b(?:which (?:action|event|thing) (?:happened|happens|came|comes|occurred|took place) first|which (?:happened|happens|came|comes|was|occurred|took place) first|what (?:happened|came|occurred|did .{1,20}do) first)\b/iu;
const actorQuestion = /\bwho\s+(put|placed|set|moved|opened|closed|picked up|fed|left|took|saw|sorted|counted|checked|signed|printed|sent|washed|wrote|read|approved)\s+([^?]+?)(?=,?\s+and which|\?|$)/iu;
const actorVerification = /^(?:[Dd]id|[Hh]as)\s+([A-Z][a-z’'-]{1,24})\s+(?:ever\s+)?([a-z]+)(?:\s+([^?]{1,80}))?\?/u;
const locationQuery = /^(?:do we know )?where\s+(?:was\s+(?:the )?([a-z’ '-]{2,30})|(?:the )?([a-z’ '-]{2,30})\s+(?:was|went|is))\?/iu;
const asksPermission = /\b(?:permission|unconditional|what condition|only if|before leaving|could leave|before (?:leaving|entering)|paraphrase|phrase .*rule|preserve the condition)\b/iu;
const asked = new RegExp('^(' + person + ') asked (?:if|whether) (?:he|she|they|\\1) could (.+?)[.!]?$', 'u');
const approval = new RegExp('^(?:' + person + '|The [A-Za-z][a-z -]{1,23}) (?:agreed|said yes|gave permission) only if (' +
  person + ') (.+?)[.!]?$', 'u');
const quotes = /[“"‘]([^”"’]{5,145})[”"’]/u;
const sourceWhy = new RegExp('^(?:Does (?:this|the) (?:text|passage|source) say why|Why did)\\s+(' + person + ')\\s+([^?]{3,110})\\?', 'u');
const sourceBecause = new RegExp('^(?:Does (?:this|the) (?:text|passage|source) (?:show|say) that|Did)\\s+(' +
  person + ')\\s+([^?]{3,110}?)\\s+because\\s+[^?]{3,100}\\?', 'u');
const orderProof = /^(?:show|quote|cite|point to)\s+(?:(?:me|just|only)\s+)*(?:the\s+)?(?:short\s+)?(?:wording|evidence|words|lines?|clauses?|sentences?)\b[^?]{0,100}\b(?:order|sequence|happened first)\b/iu;
const verifyClaim = /\b(?:does|did)\s+(?:the|this|that)\s+(?:passage|text|paragraph|source|excerpt)\s+(?:support|confirm|contradict|say|show)\b|\b(?:is (?:that|this|my (?:answer|claim)) (?:supported|correct)|can i (?:infer|say|write))\b/iu;
const reasonOrOrder = /^(?:does|would) (?:that|this|the (?:wording|order|sequence)) (?:prove|show|tell us) why\b|\b(?:why|reason|cause|late|delay)\b[^?]{0,110}\b(?:or (?:only|just) (?:the )?(?:order|sequence|when)|(?:just|only) (?:the )?(?:order|sequence))\b/iu;
const referenceOrder = /\b(?:order|sequence|chronolog\w*|before|after|first|earlier)\b/iu;
const weak = /\b(?:may have|might|probably|allegedly|or|unless|not before)\b/iu;
const stop = value => (value ?? '').trim().replace(/[.!?\s]+$/u, '');
const atom = value => stop(value).toLowerCase().replace(/\b(?:the|a|an)\s+/gu, '').replace(/\s+/gu, ' ');
const compared = /\b(?:first|earlier)\s*[:,]?\s*([^?]{4,120}?)\s+or\s+([^?]{4,120})\?/iu;
const verbs = new Map(Object.entries({
  sort: ['sort', 'sorted', 'sorting'], count: ['count', 'counted', 'counting'],
  put: ['put', 'putting', 'placed', 'placing'],
  'turn on': ['turn on', 'turned on', 'turning on', 'switch on', 'switched on', 'switching on'],
  'turn off': ['turn off', 'turned off', 'turning off', 'switch off', 'switched off', 'switching off'],
  feed: ['feed', 'fed', 'feeding'], close: ['close', 'closed', 'closing'], open: ['open', 'opened', 'opening'],
  leave: ['leave', 'left', 'leaving'], arrive: ['arrive', 'arrived', 'arriving'], read: ['read', 'reading'],
  take: ['take', 'took', 'taking'], move: ['move', 'moved', 'moving'], call: ['call', 'called', 'calling'],
  send: ['send', 'sent', 'sending'], check: ['check', 'checked', 'checking'],
  eat: ['eat', 'ate', 'eating'], sign: ['sign', 'signed', 'signing'], return: ['return', 'returned', 'returning'],
  start: ['start', 'started', 'starting', 'begin', 'began', 'begun', 'beginning'], finish: ['finish', 'finished', 'finishing', 'end', 'ended', 'ending'],
  wash: ['wash', 'washed', 'washing'], print: ['print', 'printed', 'printing'], prepare: ['prepare', 'prepared', 'preparing'],
  submit: ['submit', 'submitted', 'submitting'], lock: ['lock', 'locked', 'locking'], write: ['write', 'wrote', 'written', 'writing'],
  enter: ['enter', 'entered', 'entering'], ring: ['ring', 'rang', 'rung', 'ringing'], approve: ['approve', 'approved', 'approving'],
}).flatMap(([root, forms]) => forms.map(format => [format, root])));

function eventKey(phrase) {
  const clean = atom(phrase).replace(/^(?:had|has|have)\s+/u, '');
  const chunks = clean.split(' ');
  const pair = chunks.slice(0, 2).join(' ');
  const name = verbs.get(pair) ?? verbs.get(chunks[0]);
  if (!name) return null;
  const label = chunks.slice(verbs.has(pair) ? 2 : 1).filter((token, index) => index !== 0 || name !== 'put' || token !== 'away');
  return { name, label };
}

function describes(request, event) {
  return request && event && request.name === event.name && request.label.every(word => event.label.includes(word));
}

function groundedEvent(phrase, sameSubject = '') {
  const raw = stop(phrase);
  const actor = namedAction.exec(raw);
  if (actor) {
    const key = eventKey(actor[2]);
    if (key) return { raw, subject: /^(?:she|he|they)$/u.test(actor[1]) ? sameSubject : actor[1], normalized: key };
  }
  const role = /^(the (?:assistant|clerk|teacher|student|host|guide|manager|volunteer|driver|organizer|coordinator))\s+(.+)$/iu.exec(raw);
  if (role) {
    const key = eventKey(role[2]);
    if (key) return { raw, subject: role[1], normalized: key };
  }
  const passive = /^(?:the\s+|a\s+|an\s+)?([\w'’-]+(?:\s+[\w'’-]+){0,4})\s+(?:had been|has been|was|were)\s+([a-z]+)(?:\s+by\s+([A-Z][a-z’'-]{1,24}))?$/iu.exec(raw);
  if (passive) {
    const normalized = eventKey(passive[2] + ' ' + passive[1]);
    if (normalized) return { raw, subject: passive[3] ?? '', normalized };
  }
  const entity = /^(?:the|a|an)\s+([a-z]+(?:\s+[a-z]+){0,2}?)\s+([a-z]+)(?:\s+(early|late))?$/iu.exec(raw);
  if (entity) {
    const normalized = eventKey(entity[2] + ' ' + entity[1]);
    if (normalized) return { raw, subject: '', normalized };
  }
  const normalized = eventKey(raw);
  return normalized ? { raw, subject: sameSubject, normalized } : null;
}

function explicitEdges(lines) {
  const pairs = [];
  let previous = null;
  for (const line of lines) {
    if (weak.test(line) || /\b(?:did not|didn['’]t|never|had not)\b/iu.test(line)) {
      previous = null;
      continue;
    }
    const direct = directOrder.exec(line);
    if (direct) {
      const first = groundedEvent(direct[1]);
      const linked = groundedEvent(direct[3], first?.subject);
      if (first?.subject && linked?.subject === first.subject && first.normalized.label.length &&
          /^(?:it|them)$/u.test(linked.normalized.label.join(' '))) {
        linked.normalized = { ...linked.normalized, label: first.normalized.label };
      }
      if (first && linked) {
        const [before, after] = direct[2].toLowerCase() === 'before' ? [first, linked] : [linked, first];
        pairs.push({ before, after, evidence: [line] });
        previous = { event: after, evidence: line };
        continue;
      }
    }
    const next = /^(?:then|after that|next)\s*[,]?\s+(.+)$/iu.exec(line);
    const event = groundedEvent(next ? next[1] : line, previous?.event.subject);
    if (next && previous && event) pairs.push({ before: previous.event, after: event, evidence: [previous.evidence, line] });
    previous = event ? { event, evidence: line } : null;
  }
  return pairs;
}

function sequence(lines, query) {
  const actor = actorQuestion.exec(query);
  const proposed = verifyClaim.test(query) ? directOrder.exec(quotes.exec(query)?.[1] ?? '') : null;
  if (!actor && !firstQuestion.test(query) && !proposed) return null;
  const pairs = explicitEdges(lines);
  const nodes = new Map();
  const verbObject = event => event.normalized.name + '|' + event.normalized.label.join(' ');
  const explicit = new Map();
  for (const pair of pairs) for (const event of [pair.before, pair.after]) {
    if (event.subject) {
      const actors = explicit.get(verbObject(event)) ?? new Set();
      actors.add(event.subject);
      explicit.set(verbObject(event), actors);
    }
  }
  const keyFor = event => {
    const actors = explicit.get(verbObject(event));
    const subject = event.subject || (actors?.size === 1 ? [...actors][0] : '');
    const id = subject + '|' + verbObject(event);
    if (!nodes.has(id) || event.subject && !nodes.get(id).subject) nodes.set(id, event);
    return id;
  };
  const edges = pairs.map(pair => ({ before: keyFor(pair.before), after: keyFor(pair.after), evidence: pair.evidence }));
  const choose = input => {
    const target = groundedEvent(input);
    return [...nodes].filter(([, event]) => (!target?.subject || target.subject === event.subject) && describes(target?.normalized, event.normalized));
  };
  const actorMatches = actor ? choose(actor[1] + ' ' + actor[2]).filter(([, event]) => event.subject) : [];
  if (actor && actorMatches.length !== 1) return { unavailable: true };
  const actorId = actorMatches[0]?.[0];
  const name = actorMatches[0]?.[1].subject;
  const actorEvidence = actorId ? edges.find(edge => edge.before === actorId || edge.after === actorId).evidence : [];
  if (!firstQuestion.test(query) && !proposed) return { name, evidence: actorEvidence };
  const targets = proposed ? [proposed[1], proposed[3]] : compared.exec(query)?.slice(1);
  if (!targets) {
    if (edges.length !== 1 || /\bor\b/iu.test(query)) return { unavailable: true };
    const [{ before, after, evidence }] = edges;
    if (before === after) return { unavailable: true };
    return { name, first: nodes.get(before).raw, second: nodes.get(after).raw, evidence };
  }
  const [left, right] = targets.map(choose);
  if (left.length !== 1 || right.length !== 1) return { unavailable: true, targets };
  const comparedOrder = compareEvidenceOrder(edges, left[0][0], right[0][0]);
  if (comparedOrder.status !== 'ordered') {
    return comparedOrder.status === 'conflict' ? { conflict: comparedOrder.evidence } : { unavailable: true, targets };
  }
  const claimedDirection = proposed?.[2].toLowerCase() === 'before' ? left[0][0] : right[0][0];
  return { name, first: nodes.get(comparedOrder.first).raw, second: nodes.get(comparedOrder.second).raw,
    ...(proposed ? { supportedOrder: claimedDirection === comparedOrder.first } : {}),
    evidence: [...new Set([...actorEvidence, ...comparedOrder.evidence])] };
}

const copy = {
  hint: ['Find the named person and the action. Circle the word that tells you the order or the condition.',
    'Busca a la persona y la acción. Rodea la palabra que indica el orden o la condición.',
    '先找人物和动作，圈出说明先后或条件的词。', '先找人物和動作，圈出說明先後或條件的詞。',
    '人物と動作を探し、順序や条件を示す言葉を囲みましょう。', '인물과 행동을 찾고 순서나 조건을 나타내는 말에 표시하세요.'],
  order: ['Earlier · {first}. Later · {second}.', 'Primero · {first}. Después · {second}.',
    '先发生 · {first}。后发生 · {second}。', '先發生 · {first}。後發生 · {second}。',
    '先に · {first}。あとで · {second}。', '먼저 · {first}. 나중 · {second}.'],
  actor: ['The person named for the action is {name}.', 'La persona que hace la acción es {name}.',
    '原句写的是 {name} 做的。', '原句寫的是 {name} 做的。', 'その動作をしたと書かれているのは {name} です。',
    '그 행동을 한 사람으로 본문에 나온 인물은 {name}입니다.'],
  negative: ['The passage does not establish that extra action. It explicitly says · {line}',
    'El texto no afirma esa acción adicional. Dice explícitamente · {line}',
    '原文没有确认你问的额外动作。它明确写道 · {line}', '原文沒有確認你問的額外動作。它明確寫道 · {line}',
    'その追加の動作は本文で確認できません。明記されているのは · {line}', '그 추가 행동은 본문에서 확인되지 않습니다. 명시된 내용은 · {line}'],
  missingPlace: ['The passage mentions {item}. It does not give that person or thing a stated location here.',
    'El texto menciona a {item}. Aquí no dice dónde estaba.', '原文提到了 {item}，没有直接说明其位置。',
    '原文提到了 {item}，沒有直接說明其位置。', '本文に {item} は出てきますが、居場所は明記されていません。',
    '본문에 {item}이(가) 나오지만 여기서는 위치를 명시하지 않습니다.'],
  condition: ['The permission was conditional. This was the requirement · {condition}',
    'El permiso era condicional. El requisito era · {condition}', '许可有条件。原文要求 · {condition}',
    '許可有條件。原文要求 · {condition}', '許可には条件がありました。条件は · {condition}',
    '허락에는 조건이 있었어요. 조건은 · {condition}'],
  equivalent: ['That wording keeps the stated requirement. It does not tell us whether the person later met it or acted.',
    'Esa formulación conserva el requisito. No dice si la persona lo cumplió después o realizó la acción.',
    '这句话保留了原文的必要条件。它没有断言后来满足条件或完成了动作。',
    '這句話保留了原文的必要條件。它沒有斷言後來滿足條件或完成了動作。',
    'その言い換えは条件を保っています。その後で条件を満たしたか、実際に行動したかは分かりません。',
    '원래 조건을 유지한 표현입니다. 이후 조건을 충족했는지 또는 행동했는지는 알 수 없습니다.'],
  excerpt: ['Source · {line}', 'Cita · {line}', '原句 · {line}', '原句 · {line}', '原文 · {line}', '원문 · {line}'],
  orderMissing: ['I cannot establish the order of those two actions from the saved passage. Which line connects them?',
    'El texto guardado no permite establecer el orden de esas dos acciones. ¿Qué línea las relaciona?',
    '已保存的原文无法确定这两个动作的先后。哪一句把它们连起来？', '已保存的原文無法確定這兩個動作的先後。哪一句把它們連起來？',
    '保存した本文からはその二つの順序が決まりません。二つを結ぶ一文はどれですか。',
    '저장한 본문으로 두 행동의 순서를 정할 수 없습니다. 둘을 연결하는 구절을 알려주세요.'],
  orderChoices: ['I cannot establish the order until I can match “{left}” and “{right}” to the passage. Select the sentence for either action or quote its exact wording.',
    'No pude vincular cada descripción a un solo hecho: «{left}» y «{right}». Elige una oración o cita sus palabras exactas.',
    '我暂不能把「{left}」和「{right}」各自对应到原文里的一个动作。请选择其中一项，指明原句或引用原词。',
    '我暫不能把「{left}」和「{right}」各自對應到原文裡的一個動作。請選擇其中一項，指明原句或引用原詞。',
    '「{left}」と「{right}」をそれぞれ本文の一つの動作に結び付けられません。片方に合う文を選ぶか、その部分を引用してください。',
    '“{left}”와 “{right}”가 각각 본문의 어느 한 행동인지 찾지 못했어요. 하나를 골라 해당 문장이나 원문 표현을 알려 주세요.'],
  orderConflict: ['Two source paths give opposite orders. Check these lines before choosing which action came first: {lines}',
    'Dos partes del texto dan órdenes opuestos. Comprueba estas líneas antes de elegir qué pasó primero: {lines}',
    '原文给出了相反的先后。请先核对这些句子，再判断哪件事在前：{lines}',
    '原文給出了相反的先後。請先核對這些句子，再判斷哪件事在前：{lines}',
    '本文には逆の順序が二つあります。先に起きたことを選ぶ前に、この文を確認してください：{lines}',
    '본문에 순서가 서로 반대로 적혀 있어요. 먼저 일어난 일을 고르기 전에 다음 문장을 확인하세요. {lines}'],
  orderYes: ['That order is supported by the passage.', 'Ese orden está respaldado por el texto.',
    '这一先后顺序有原文依据。', '這一先後順序有原文依據。', 'その順序は本文で確認できます。', '그 순서는 본문에서 확인할 수 있어요.'],
  orderReversed: ['The passage gives the reverse order.', 'El texto presenta el orden inverso.',
    '原文给出的先后正好相反。', '原文給出的先後正好相反。', '本文が示す順序は逆です。', '본문에서는 반대 순서로 나옵니다.'],
  orderOnly: ['The cited lines establish relative order. They give no clock time or reason for lateness.',
    'Las citas indican el orden. No dan una hora ni el motivo de un retraso.',
    '这几句说明相对先后，没有说明几点发生或迟到的原因。', '這幾句說明相對先後，沒有說明幾點發生或遲到的原因。',
    '引用した文からは順序が分かります。時刻や遅れた理由は書かれていません。',
    '인용한 문장은 상대적인 순서를 보여 줍니다. 시각이나 늦은 이유는 나오지 않아요.'],
  orderNoCause: ['The quoted lines establish the order. They do not give the reason for the action.',
    'Las citas indican el orden. No explican el motivo de la acción.',
    '引句说明了先后，未交代这个动作的原因。', '引句說明了先後，未交代這個動作的原因。',
    '引用した文から分かるのは順序です。その動作の理由は書かれていません。',
    '인용한 문장은 순서를 보여 줘요. 그 행동의 이유는 적혀 있지 않아요.'],
  timeOnly: ['This sentence tells when it happened. The passage does not state a reason for this action.',
    'Esta oración indica cuándo ocurrió. El texto no da el motivo de esta acción.',
    '这句讲的是发生在什么时候。原文没有交代该动作的原因。',
    '這句講的是發生在什麼時候。原文沒有交代該動作的原因。',
    'この文が示すのはいつ起きたかです。この動作の理由は本文に明記されていません。',
    '이 문장은 언제 일어났는지를 알려 줍니다. 이 행동의 이유는 본문에 적혀 있지 않습니다.'],
};

const literal = (key, name, text) => block(copy[key], { [name]: text }, [{ text, lang: 'en' }]);

function grammarKey(value) {
  return atom(value).replace(/\b(?:finished|completed|signed|checked|returned|showed|brought)\b/gu, token =>
    ({ finished: 'finish', completed: 'finish', signed: 'sign', checked: 'check', returned: 'return', showed: 'show', brought: 'bring' })[token])
    .replace(/^i\s+/u, '');
}

export const claimsFollowUp = text => sourceWhy.test(text) || sourceBecause.test(text) || orderProof.test(text) ||
  actorVerification.test(text) || locationQuery.test(text) ||
  actorQuestion.test(text) || firstQuestion.test(text) || asksPermission.test(text) ||
  verifyClaim.test(text) || reasonOrOrder.test(text);

export function suppliedClaimsLesson(passage, query, priorContext) {
  const lines = passage.split(/(?<=[.!?])\s+|\n/u).map(value => value.trim()).filter(Boolean);
  const earlierEvidence = priorContext?.notice === passage && Array.isArray(priorContext.orderEvidence) &&
    priorContext.orderEvidence.every(line => lines.includes(line)) ? priorContext.orderEvidence : null;
  const lesson = (answer, facts, evidence = earlierEvidence) => verifiedBlocks(block(copy.hint), answer, facts, {
    context: { notice: passage, ...(evidence ? { orderEvidence: evidence } : {}) },
    sources: [source('english.reading.supplied-words', '按原句核对事件和必要条件')],
  });
  if (orderProof.test(query)) {
    const prior = priorContext?.notice === passage ? priorContext.orderEvidence : null;
    if (!Array.isArray(prior) || !prior.length || prior.some(line => !lines.includes(line))) return clarifyBlock(block(copy.orderMissing));
    const [first, ...rest] = prior.map(line => literal('excerpt', 'line', line));
    return lesson(first, rest, prior);
  }
  if (reasonOrOrder.test(query)) {
    const proof = priorContext?.notice === passage ? priorContext.orderEvidence : null;
    if (!Array.isArray(proof) || !proof.length || proof.some(line => !lines.includes(line)) ||
        /\b(?:late|delay(?:ed)?|because|so that|since|therefore)\b/iu.test(passage)) return clarifyBlock(block(copy.orderMissing));
    return lesson(block(/\b(?:late|delay|clock time)\b/iu.test(query) ? copy.orderOnly : copy.orderNoCause),
      proof.map(line => literal('excerpt', 'line', line)), proof);
  }
  const order = sequence(lines, query);
  if (order?.conflict) {
    const evidence = order.conflict.slice(0, 4);
    return clarifyBlock(block(copy.orderConflict, { lines: evidence.join(' / ') }, evidence.map(text => ({ text, lang: 'en' }))));
  }
  if (order?.unavailable) return clarifyBlock(order.targets
    ? block(copy.orderChoices, { left: order.targets[0], right: order.targets[1] },
      order.targets.map(text => ({ text, lang: 'en' })))
    : block(copy.orderMissing));
  if (order) {
    const observedOrder = order.first ? block(copy.order, { first: order.first, second: order.second },
      [{ text: order.first, lang: 'en' }, { text: order.second, lang: 'en' }]) : null;
    const excerpts = order.evidence.map(line => literal('excerpt', 'line', line));
    if (order.supportedOrder !== undefined) {
      return lesson(block(order.supportedOrder ? copy.orderYes : copy.orderReversed), [observedOrder, ...excerpts], order.evidence);
    }
    return order.name ? lesson(literal('actor', 'name', order.name), [...(observedOrder ? [observedOrder] : []), ...excerpts],
      observedOrder ? order.evidence : earlierEvidence) : lesson(observedOrder, excerpts, order.evidence);
  }
  const why = sourceWhy.exec(query) ?? sourceBecause.exec(query);
  if (why && !/\b(?:because|so that|since|to avoid|as a result|reason|therefore)\b/iu.test(passage)) {
    const matches = lines.filter(line => {
      const parsed = directOrder.exec(line);
      const event = parsed && groundedEvent(parsed[1]);
      return event?.subject === why[1] && !weak.test(line) && describes(eventKey(why[2]), event.normalized);
    });
    if (matches.length === 1) return lesson(block(copy.timeOnly), [literal('excerpt', 'line', matches[0])]);
  }
  const action = actorVerification.exec(query);
  if (action) {
    const supports = lines.filter(line => line.startsWith(action[1] + ' did not ') || line.startsWith(action[1] + ' didn’t ') ||
      line.startsWith(action[1] + " didn't "));
    if (supports.length === 1) return lesson(literal('negative', 'line', supports[0]), []);
  }
  const where = locationQuery.exec(query);
  if (where) {
    const target = (where[1] ?? where[2]).trim();
    const exact = new RegExp('\\b' + target + '\\b', 'iu');
    const mention = lines.filter(line => exact.test(line));
    if (mention.length && !mention.some(line => new RegExp('\\b' + target + '\\s+(?:was|is|went|stayed|sat|slept|stood)\\b', 'iu').test(line))) {
      return lesson(literal('missingPlace', 'item', target), [literal('excerpt', 'line', mention[0])]);
    }
  }
  if (!asksPermission.test(query)) return null;
  const demands = lines.flatMap(line => {
    const match = approval.exec(line);
    return match && lines.some(text => asked.exec(text)?.[1] === match[1]) && !weak.test(match[2]) ? [{ line, condition: match[2] }] : [];
  });
  if (demands.length !== 1) return null;
  const [rule] = demands;
  const phrasing = quotes.exec(query)?.[1];
  const proposed = /^(?:i had to )(.+?)\s+before\s+.+$/iu.exec(phrasing ?? '')?.[1] ??
    /^(?:i could .+?)\s+(?:once|only if|only after)\s+(?:i\s+)?(.+)$/iu.exec(phrasing ?? '')?.[1];
  const matched = proposed && grammarKey(proposed) === grammarKey(rule.condition);
  const requirement = literal('condition', 'condition', rule.condition);
  return lesson(matched ? block(copy.equivalent) : requirement, [
    ...(matched ? [requirement] : []), literal('excerpt', 'line', rule.line),
  ]);
}
