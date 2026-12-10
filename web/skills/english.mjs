import { attemptFeedback, block, clarifyBlock, verifiedBlocks } from '../i18n/lesson-blocks.mjs';
import { choicePractice, clarify, skill, source, supported, topic, unsupported } from './common.mjs';
import { connectorInput, isSuppliedReading, noticePractice, suppliedReading } from './english-supplied.mjs';
import { languageActivityInterest, languageActivityLesson } from './language-activity.mjs';
import { learnerAttempt } from './learner-attempt.mjs';

const topics = [
  topic('reading', '短文找证据', '从原创日常短文中找时间、地点、原因或推断所需线索。', '读一篇短文，练习怎样在原文找到答案。'),
  topic('connectors', 'because 与 so', '辨认原因和结果，换一种连接方式表达同一件事。', 'because 和 so 有什么区别？请给一句能比较的例句。'),
  topic('past', '动词形式', '核对 did 后的动词原形，以及简单现在时的主语与动词一致。', '一般过去时：为什么说 Did she go? 而不是 Did she went?'),
];

export const english = skill('english', '英语', '读懂短句，比较表达', 'A1–B1 范围内的自编文字短读与推断、because／so、一般过去时和基础主谓一致。各年龄适用。', topics,
  [], ['read-for-evidence', 'connect-cause-and-result', 'simple-past']);

const passages = [
  {
    id: 'library', level: 'A1', cue: /图书馆|library/iu,
    title: '去图书馆', text: 'Mia goes to the library on Saturday. She takes a notebook. The library is next to the park.',
    question: 'Mia 星期几去图书馆？', choices: ['Saturday', 'Sunday', 'Friday'], answer: 'Saturday',
    evidence: 'on Saturday', explanation: 'on Saturday 给出日期。next to the park 说明图书馆的位置。',
  },
  {
    id: 'station', level: 'A1', cue: /公交|巴士|车站|\bbus\b|station/iu,
    title: '车站见面', text: 'Omar and Lin meet at the station at eight. They take a bus to the market.',
    question: '他们在哪里见面？', choices: ['At the station', 'At the market', 'On the bus'], answer: 'At the station',
    evidence: 'meet at the station', explanation: '第一个 at 后是见面地点。后句 to the market 表明市场是目的地。',
  },
  {
    id: 'club', level: 'A1', cue: /跑步|俱乐部|running club/iu,
    title: '跑步小组', text: 'Ivy joins a running club. The club meets on Monday mornings. New members meet near the cafe.',
    question: '新成员在哪里集合？', choices: ['Near the cafe', 'Inside the club office', 'At the park'], answer: 'Near the cafe',
    evidence: 'New members meet near the cafe', explanation: '先找到 new members，再读同句的地点短语 near the cafe。',
  },
  {
    id: 'garden', level: 'A2', cue: /花园|工作坊|garden|workshop/iu,
    title: '调整活动地点', text: 'The garden workshop was planned for the park, but rain was expected. Sara moved the class indoors. She put a note next to the park gate.',
    question: '为什么把活动改到室内？', choices: ['Rain was expected.', 'Sara lost the key.', 'The park gate was closed.'], answer: 'Rain was expected.',
    evidence: 'rain was expected', explanation: '前句的 but 引出打乱原计划的情况。留言在后面出现，但不是换地点的原因。',
  },
  {
    id: 'cafe', level: 'A2', cue: /咖啡馆|咖啡店|cafe|café/iu,
    title: '换一条路', text: 'Dean usually walks to the cafe on River Street. Today that street is closed, so he takes a different route. It costs him ten extra minutes.',
    question: '为什么 Dean 改走另一条路？', choices: ['River Street is closed.', 'The cafe is closed.', 'He missed his train.'], answer: 'River Street is closed.',
    evidence: 'that street is closed, so he takes a different route', explanation: 'that street 指 River Street，so 后说明封路造成的结果。',
  },
  {
    id: 'bookshop', level: 'A2', cue: /书店|bookshop|bookstore/iu,
    title: '一条留言', text: 'Nora stopped at the bookshop after work. The book she wanted was sold out, but the clerk offered to call when it came in. Nora left her number.',
    question: 'Nora 为什么留下号码？', choices: ['The clerk could call about the book.', 'She wanted a new job.', 'The shop had lost her book.'], answer: 'The clerk could call about the book.',
    evidence: 'the clerk offered to call when it came in', explanation: '把店员的建议和后一句的动作联系起来：留下号码让店员到货时联系。',
  },
  {
    id: 'repair', level: 'B1', cue: /修理店|自行车店|repair shop|bike repair/iu,
    title: '修理店的新柜台',
    text: 'The repair shop had one counter at the back of the room. On busy days, the queue reached the repair benches. In May, the manager opened a pick-up counter by the door. Customers who needed a repair still spoke to a mechanic at the back.',
    question: 'Why did the manager probably add a counter by the door?',
    choices: ['So customers could collect their bikes without crossing the repair area.', 'So the repair benches could be moved outside.', 'So all customers could speak to a mechanic at the front.'],
    answer: 'So customers could collect their bikes without crossing the repair area.',
    evidence: 'the queue reached the repair benches / opened a pick-up counter by the door',
    explanation: '前一处说队伍进入维修区，后一处说取车柜台改设在门旁。结合两处可推断顾客取车无需经过维修区。原文陈述位置变化，目的由读者推断。',
  },
  {
    id: 'parcel', level: 'B1', cue: /包裹|签收|parcel|signature/iu,
    title: '两层包裹货架',
    text: 'At Dara’s office, all parcels were left on the same table. On busy days, staff sometimes looked for a signature on a parcel that had already been signed for. Dara put two labelled shelves by reception. Staff used one for signed parcels and the other for those still waiting.',
    question: 'Why did Dara probably add the two shelves?',
    choices: ['So staff could tell which parcels still needed a signature.', 'So staff could send every parcel back.', 'So no one would need to sign for a parcel.'],
    answer: 'So staff could tell which parcels still needed a signature.',
    evidence: 'looked for a signature on a parcel that had already been signed for / one for signed parcels and the other for those still waiting',
    explanation: '旧方式让已签收的包裹也被重复检查。新货架按签收状态分开，因此可推断目标是快速区分哪些还要签。',
  },
  {
    id: 'community-board', level: 'B1', cue: /公告栏|社区活动|noticeboard|local events/iu,
    title: '社区公告栏',
    text: 'The local noticeboard listed events by hall name. Several new residents told Lina that they could not find the halls. Lina collected the street names and put a small map beside the list. The dates and venues stayed the same.',
    question: 'Why did Lina probably add the map?',
    choices: ['So more residents could find local events.', 'So events could move to one hall.', 'So only long-time residents could read the list.'],
    answer: 'So more residents could find local events.',
    evidence: 'new residents ... could not find the halls / put a small map beside the list',
    explanation: '新居民说找不到会场；地址和地图为会场提供定位信息。活动日期与场地不变，因此改动解决的是找路问题。',
  },
];

const connectors = [
  { id: 'walk', reason: 'The bus was late', result: 'Ari walked to work' },
  { id: 'window', reason: 'The room was warm', result: 'Kai opened the window' },
  { id: 'train', reason: 'The train was early', result: 'Leo waited on the platform' },
  { id: 'reading', reason: 'The page was difficult', result: 'June read it again' },
  { id: 'bag', reason: 'The bag was heavy', result: 'Ana carried only one book' },
  { id: 'water', reason: 'The bottle was empty', result: 'Sam filled it with water' },
];

const verbs = [
  { base: 'go', past: 'went', target: 'to the market', distractor: 'goed' },
  { base: 'see', past: 'saw', target: 'two boats', distractor: 'seed' },
  { base: 'take', past: 'took', target: 'the early bus', distractor: 'taked' },
  { base: 'ride', past: 'rode', target: 'a bike to work', distractor: 'rided' },
  { base: 'call', past: 'called', target: 'the bookshop', distractor: 'calles' },
  { base: 'visit', past: 'visited', target: 'a new cafe', distractor: 'visitied' },
  { base: 'walk', past: 'walked', target: 'to the station', distractor: 'walkt' },
  { base: 'watch', past: 'watched', target: 'a film at home', distractor: 'watcht' },
  { base: 'read', past: 'read', target: 'two pages of a guide', distractor: 'readed' },
];

const pastVerbs = [
  ...verbs,
  { base: 'catch', past: 'caught', target: 'the bus', distractor: 'catched' },
  { base: 'buy', past: 'bought', target: 'a ticket', distractor: 'buyed' },
  { base: 'find', past: 'found', target: 'the keys', distractor: 'finded' },
];

const subjectPhrase = '(?:my|his|her|our|their|your|the|a|an) [A-Za-z]+|[A-Za-z][A-Za-z\'-]{0,30}';
const habitual = /\b(?:every (?:day|week|weekend|month|morning|evening|year|night|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)|usually|often|always|on (?:weekends|Mondays|Tuesdays|Wednesdays|Thursdays|Fridays|Saturdays|Sundays))\b/giu;
const priorTime = /\b(?:yesterday(?: morning| afternoon| evening)?|last (?:night|week|weekend|month|year|spring|summer|autumn|fall|winter|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)|(?:a|an|\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten) (?:minutes?|hours?|days?|weeks?|months?|years?) ago)\b/giu;
const leadingTime = '(?:(?:' + priorTime.source + '|' + habitual.source + ')(?:[ \\t]*,[ \\t]*|[ \\t]+))?';
const followingWords = "[A-Za-z][A-Za-z ’'0-9,\\-]{0,95}[.!]?";
const formChoices = new RegExp('(?:^|[\\n:‘“"「])\\s*(' + leadingTime + ')(' + subjectPhrase
  + ')\\s*\\(\\s*([a-z]+)\\s*(?:/|\\bor\\b)\\s*([a-z]+)\\s*\\)\\s*(' + followingWords + ')(?=\\s*(?:[’”"」]|$))', 'iu');
const optionPair = /\(\s*[A-Za-z]{2,25}\s*(?:\/|\bor\b)\s*[A-Za-z]{2,25}\s*\)/giu;
const fillIn = /\b(?:fill (?:in )?(?:the )?blank|choose (?:the )?(?:right|correct) verb|which verb form)\b|(?:选择|選擇).{0,6}动词/iu;
const presentBases = new Set(['read', 'write', 'walk', 'watch', 'go', 'do', 'have', 'work', 'learn', 'study', 'teach',
  'play', 'carry', 'fly', 'speak', 'listen', 'help', 'visit', 'take', 'ride', 'eat', 'drink', 'cook', 'make', 'clean']);
const finiteSubjectNouns = new Set(['sister', 'brother', 'friend', 'parent', 'neighbor', 'neighbour', 'colleague',
  'teacher', 'student', 'classmate', 'coach', 'doctor', 'chef', 'child', 'manager', 'team', 'dog', 'cat']);
const agreementQuestion = /\b(?:choose|which|compare|correct)\b|选择|選擇|哪(?:一|个|個)句/iu;
const subjectChange = new RegExp('\\b(?:(?:what|and) if (?:the )?subject (?:is|were)|(?:re)?write (?:it|that) with(?: the subject)?|(?:change|replace) (?:the )?subject (?:to|with))\\s+'
  + '(?:[‘“"「]([^’”"」]{1,45})[’”"」]|(' + subjectPhrase + ')(?=\\s*[,.?!]|\\s*$))', 'iu');
const timeChange = /\b(?:replace|change|swap)\s+[‘“"'「]?([a-z0-9 ]{1,29}?)[’”"'」]?\s+(?:with|to|for)\s+[‘“"'「]?([a-z0-9 ]{1,30})[’”"'」]?(?=\s*[,.?!]|\s*$)/iu;
const targetOptions = /‘([^’]{3,140})’|“([^”]{3,140})”|"([^"\n]{3,140})"|「([^」]{3,140})」/gu;
const finiteClause = new RegExp('^(' + leadingTime + ')(' + subjectPhrase + ')\\s+([a-z]+)\\s+(' + followingWords + ')$', 'iu');
const agreementClarification = '请写出一句包含明确主语和时间提示的英文，以及题目给出的两种动词形式。复杂句可从课包语法例题开始。';
const timeClarification = '请写出一个明确的时间提示，说明动作发生在过去还是经常发生。更改时间时，请写出原来的提示和新的提示。';
const pastChoices = new Map([
  ...verbs.map(({ base, past }) => [base, past]),
  ['eat', 'ate'], ['drink', 'drank'], ['write', 'wrote'], ['do', 'did'], ['have', 'had'],
  ['make', 'made'], ['study', 'studied'], ['work', 'worked'], ['play', 'played'], ['cook', 'cooked'],
]);


function thirdPerson(base) {
  if (base === 'have') return 'has';
  if (/(?:s|sh|ch|x|z|o)$/u.test(base)) return base + 'es';
  if (/[^aeiou]y$/u.test(base)) return base.slice(0, -1) + 'ies';
  return base + 's';
}

function subjectNumber(subject) {
  if (/^(?:he|she|it)$/iu.test(subject)) return 'singular';
  if (/^(?:I|you|we|they|people|children|men|women)$/iu.test(subject)) return 'base';
  const noun = /^(?:my|his|her|our|their|your|the|a|an) ([a-z]+)$/iu.exec(subject)?.[1]?.toLowerCase();
  if (noun) {
    if (finiteSubjectNouns.has(noun)) return 'singular';
    if (!/^(?:a|an) /iu.test(subject) && noun.endsWith('s') && finiteSubjectNouns.has(noun.slice(0, -1))) return 'base';
    return undefined;
  }
  if (/^[A-Z][a-z][a-z'-]*$/u.test(subject)) return 'singular';
  return undefined;
}

function isSentenceChoice(text) {
  return /\b(?:which|choose|compare|correct)\b.{0,40}\bsentences?\b|(?:哪(?:一|个|個)句|选择句子|選擇句子)/iu.test(text)
    && Array.from(text.matchAll(targetOptions)).length === 2;
}

function clauseOptions(text) {
  if (!agreementQuestion.test(text)) return null;
  const terms = Array.from(text.matchAll(targetOptions), (match) => match.slice(1).find(Boolean));
  if (terms.length !== 2) return null;
  const choices = terms.map((entry) => finiteClause.exec(entry.trim()));
  if (choices.some((entry) => !entry)) return null;
  const [, head, subject, first, rest] = choices[0];
  const [, secondHead, secondSubject, second, secondRest] = choices[1];
  const sameSubject = subject.toLowerCase() === secondSubject.toLowerCase();
  const clean = (value) => value.replace(/[.!]$/u, '').toLowerCase();
  if (!sameSubject || clean(head) !== clean(secondHead) || clean(rest) !== clean(secondRest)) return null;
  return { head, subject, first, second, rest };
}

function timeMarkers(rest) {
  return [
    ...Array.from(rest.matchAll(priorTime), (match) => ({ text: match[0], start: match.index, tense: 'past' })),
    ...Array.from(rest.matchAll(habitual), (match) => ({ text: match[0], start: match.index, tense: 'present' })),
  ];
}

function clozeCount(text) {
  return Array.from(text.matchAll(optionPair)).length;
}

function timeEditIn(text) {
  const edit = timeChange.exec(text);
  return edit && (timeMarkers(edit[1]).length || timeMarkers(edit[2]).length) ? edit : null;
}

function sentenceTimes(head, rest) {
  return [
    ...timeMarkers(head).map((marker) => ({ ...marker, leading: true })),
    ...timeMarkers(rest),
  ];
}

function editTime(head, rest, edit) {
  const old = sentenceTimes(head, rest);
  const replacement = edit[2].trim();
  const markers = timeMarkers(replacement);
  if (old.length !== 1 || old[0].text.toLowerCase() !== edit[1].trim().toLowerCase() ||
      markers.length !== 1 || markers[0].text !== replacement) return null;
  const marker = old[0];
  const update = (text, replacement) => text.slice(0, marker.start) + replacement + text.slice(marker.start + marker.text.length);
  return marker.leading ? { head: update(head, uppercaseStart(replacement)), rest } : { head, rest: update(rest, replacement) };
}

function verbChoice(text, priorContext) {
  const count = clozeCount(text);
  if (count > 1) return clarify(agreementClarification);
  const match = formChoices.exec(text);
  const explicit = match
    ? { head: match[1], subject: match[2], first: match[3], second: match[4], rest: match[5] }
    : clauseOptions(text);
  const prior = priorContext?.agreement;
  const changed = subjectChange.exec(text);
  const retimed = timeEditIn(text);
  if (!explicit && !changed && !retimed) {
    return count || fillIn.test(text) || isSentenceChoice(text) ? clarify(agreementClarification) : undefined;
  }
  if (!explicit && !prior) return clarify(retimed ? timeClarification : agreementClarification);
  if (!explicit && changed && retimed) return clarify(timeClarification);
  const choice = explicit ?? prior;
  const { first, second } = choice;
  const requestedSubject = changed?.[1] ?? changed?.[2];
  const subject = explicit || !requestedSubject ? choice.subject : uppercaseStart(requestedSubject);
  const number = subjectNumber(subject);
  let { head = '', rest } = choice;
  if (!number || typeof rest !== 'string' || typeof head !== 'string' || head.length > 40 || rest.length > 100 ||
      /\b(?:will|when|if|because)\b/iu.test(rest)) return clarify(agreementClarification);
  if (retimed && !explicit) {
    const updated = editTime(head, rest, retimed);
    if (!updated) return clarify(timeClarification);
    ({ head, rest } = updated);
  }

  const markers = sentenceTimes(head, rest);
  if (markers.length !== 1) return clarify(timeClarification);
  const [time] = markers;
  const variants = [first, second].map((value) => typeof value === 'string' ? value.toLowerCase() : '');
  const bases = [...presentBases].filter((base) => new Set(variants).size === 2 &&
    variants.every((form) => form === base || form === thirdPerson(base) || form === pastChoices.get(base)));
  if (bases.length !== 1) return clarify(agreementClarification);
  const [base] = bases;
  const past = time.tense === 'past';
  const answer = past ? pastChoices.get(base) : number === 'singular' ? thirdPerson(base) : base;
  if (!answer || (explicit && !variants.includes(answer))) return clarify(agreementClarification);

  let explanation = '一般现在时描述经常发生的事。这里的主语用动词原形。';
  if (number === 'singular') explanation = answer === base + 's'
    ? '一般现在时描述经常发生的事。这里的主语是第三人称单数，给动词原形加 -s。'
    : '一般现在时描述经常发生的事。这里的主语是第三人称单数，要用相应的动词形式。';
  if (past) explanation = '这里的时间提示 “' + time.text + '” 表示动作已经发生，因此用过去式。';
  const renderedSubject = head ? (requestedSubject && !explicit ? lowercaseStart(subject) : subject) : uppercaseStart(subject);
  const facts = [head + renderedSubject + ' ' + answer + ' ' + rest.replace(/[.!]$/u, '') + '.', '应使用动词 “' + answer + '”。'];
  if (!past && retimed) facts.push('时间提示 “' + time.text + '” 表示经常发生的动作。');
  return supported({
    hint: past || variants.includes(pastChoices.get(base)) && !variants.includes(thirdPerson(base))
      ? '先圈出句中表示时间的词。判断动作已经发生，还是经常发生，再选择动词形式。'
      : '先看主语是一个人、几个人，还是 I 或 you。再找表示经常发生的时间短语，决定用哪种动词形式。',
    explanation, facts,
    sources: [source(past ? 'english.past.time-choice' : 'english.past.present-agreement',
      past ? '根据时间提示选择已完成动作的动词形式' : '一般现在时的主语与动词一致')],
    context: { exampleId: base, verbMode: time.tense, agreement: { head, subject: renderedSubject, first, second, rest } },
  });
}

export function detectEnglish(text) {
  if (frontedPunctuationTask(text) || connectorRewriteTask(text)) return 'connectors';
  if (pastTransformation(text)) return 'past';
  if (languageActivityInterest('en', text)) return 'reading';
  if (isSuppliedReading(text)) return 'reading';
  if (clozeCount(text) || fillIn.test(text) || clauseOptions(text) || subjectChange.test(text) || timeEditIn(text) || didQuestion.test(text)) return 'past';
  if (asksAboutReadingEvidence(text)) return 'reading';
  if (/because|(?:因为|原因).*(?:所以|结果)|\bso\b|连接词|理由和结果/iu.test(text)) return 'connectors';
  if (isSentenceChoice(text) || negativeRequest.test(text) || /过去式|过去时|^\s*did\b|simple past|past tense|past form/iu.test(text)) return 'past';
  if (/短文|原文|阅读|证据|读一篇|读懂|read(?:ing)?|passage|A1|A2|B1/iu.test(text) || passages.some((item) => item.cue.test(text))) return 'reading';
  return null;
}

function levelFor(settings, text = '', previous) {
  const chosen = /\b(A1|A2|B1)\b/iu.exec(text)?.[1].toUpperCase();
  return chosen ?? previous ?? (['A2', 'B1'].includes(settings?.level) ? settings.level : 'A1');
}

const reviewedReading = /^(?:read|show|give|open)\b[^.!?]{0,34}\b(?:passage|reading example)\b|(?:读一篇|读一段|阅读练习|短文找证据|短文阅读|阅读理解)/iu;
const referenceRequired = '请提供这道题所引用的英文原文，或打开已核对的阅读课题后再提问。';
const evidenceQuestion = /^(?:which (?:(?:one|two|three) )?(?:words?|sentences?|lines?|parts?) (?:shows?|gives?|supports?) (?:that|the answer|the inference|the evidence)|what (?:is|was) the evidence|show (?:me )?the evidence|(?:哪(?:一|两|兩|二|几|幾)?[句行段]|哪里|哪裡|怎么找|怎麼找)[^?？。]{0,16}(?:指出|说明|說明|是(?:原文)?(?:证据|證據|依据|依據|线索|線索))[^?？。]{0,24})$/iu;
const inferenceQuestion = /^(?:(?:was|is) (?:the )?(?:reason|purpose) (?:stated|given)(?: directly)? or inferred|(?:原因|目的)(?:是)?(?:原文|文中)(?:说|說|写|寫|明说|明說)[^?？。]{0,6}还是(?:推断|推斷|推论|推論)的?|(?:原因|目的)(?:是)?(?:原文|文中)(?:说|說|写|寫|明说|明說)[^?？。]{0,6}還是(?:推断|推斷|推论|推論)的?)$/iu;

function asksAboutReadingEvidence(text) {
  const clauses = text.split(/[.?!。？！]+/u).map(value => value.trim()).filter(Boolean);
  return clauses.length > 0 && clauses.length <= 2 &&
    clauses.every(value => evidenceQuestion.test(value) || inferenceQuestion.test(value));
}


function readingLesson({ text, settings, priorContext, intent }) {
  const supplied = suppliedReading(text, priorContext, intent?.source, intent?.permissionAttempt);
  if (supplied) return supplied;
  const prior = passages.find((item) => item.id === priorContext?.exampleId);
  const level = levelFor(settings, text, prior?.level);
  const explicit = /\b(?:A1|A2|B1)\b/iu.test(text);
  const match = passages.find((item) => item.level === level && item.cue.test(text))
    ?? (!explicit ? passages.find((item) => item.cue.test(text)) : undefined);
  if (!match && !prior && detectEnglish(text) !== 'reading') return unsupported();
  if (/\b(?:B2|C[12])\b|听力|口语评分|发音评分|speaking (?:test|score)|listening test/iu.test(text) ||
      !explicit && !prior && ['B2', 'C1', 'C2'].includes(settings?.level)) {
    return clarify('内置课包覆盖 A1、A2 和 B1 的部分文字任务。请选择这三个级别的阅读或基础语法。');
  }
  if (/(?:把|翻译|分析).*(?:以下|下面|这段我写|整篇|长文)|逐句翻译|[“「"][A-Za-z][A-Za-z,.’' -]{30,}[”」"]/iu.test(text)) return unsupported();
  const choosesExample = reviewedReading.test(text) || /^(?:A1|A2|B1)\s+[A-Za-z][A-Za-z -]{0,24}[.!]?$/iu.test(text);
  if (!choosesExample && (!prior || match && match.id !== prior.id)) return clarify(referenceRequired);
  if (!choosesExample && prior && !(
    asksAboutReadingEvidence(text)
    || text.trim().replace(/[?？。.!\s]+$/u, '') === prior.question.replace(/[?？。.!\s]+$/u, ''))) return clarify(referenceRequired);

  if (!match && prior && !/时间|地点|原因|证据|依据|线索|推断|为什么|哪(?:里|天|句|个)|(?:原|那|这)句|原文|短文|怎么找|which|why|when|where|read|evidence/iu.test(text)) return unsupported();
  const selected = match ?? (explicit || !prior ? passages.find((item) => item.level === level) : prior);
  return supported({
    facts: [selected.text, `${selected.question} 答案是 ${selected.answer} 证据是 “${selected.evidence}”。`],
    hint: selected.level === 'B1'
      ? `${selected.text}\n\n${selected.question} 先找事情原来是什么样，再找人物做了什么改变。把两处线索连起来。`
      : `${selected.text}\n\n${selected.question} 先找到问题中的人物和动作，再回到原文圈出相关短语。`,
    explanation: selected.explanation,
    exampleMaterial: true,
    sources: [source('english.reading.' + selected.id, selected.title + ' · ' + selected.level)],
    context: { exampleId: selected.id },
  });
}

function lowercaseStart(value) {
  const [start] = value.split(/\s+/u);
  if (!['The', 'A', 'An', 'He', 'She', 'It', 'They', 'We', 'You'].includes(start)) return value;
  return value[0].toLowerCase() + value.slice(1);
}

function uppercaseStart(value) {
  return value[0].toUpperCase() + value.slice(1);
}

const clauseText = String.raw`[\p{Script=Latin}][\p{Script=Latin}\p{Mark}’' -]{2,64}`;
const clauseSentenceStart = '(?:^|[“「"\\n:])\\s*';
const clauseSentenceEnd = '(?=[.?!“”"」\\p{Script=Han}]|$)';
const startingBecause = new RegExp(clauseSentenceStart + 'because\\s+(' + clauseText + '?),\\s*(' + clauseText + '?)' + clauseSentenceEnd, 'iu');
const centralConnector = new RegExp(clauseSentenceStart + '(' + clauseText + '?)(?:,\\s*(so|because)|\\s+(because|so(?=\\s+(?:I|you|he|she|it|we|they)\\s)))\\s+('
  + clauseText + '?)' + clauseSentenceEnd, 'iu');

function shortClause(value) {
  return new RegExp('^' + clauseText + '$', 'u').test(value) && value.split(/\s+/u).length >= 3 &&
    !/\bbecause\b|^(?:when|why|can|did|do|if|but|and|that)\b/iu.test(value);
}

const sentenceQuotes = /‘((?:[^’]|’(?=[A-Za-z])){1,160})’|“([^”]{1,160})”|「([^」]{1,160})」|『([^』]{1,160})』|«([^»]{1,160})»|"([^"\n]{1,160})"|(?<![A-Za-z])'((?:[^'\n]|'(?=[A-Za-z])){1,160})'(?![A-Za-z])/gu;
const connectorToken = /\b(?:because|so)\b/iu;
const connectorComparison = /\b(because|so)[”’"'»」]?\s*(?:and|or|vs\.?|versus|\/|y|和|與|与|、|と|와)\s*[“‘"'«「]?(because|so)\b/iu;
const connectorReference = /\bbecause\b|\b(?:connector|conjunction|clause|punctuation|comma|cause|result)\b|\b(?:use|using|with|before|after)\s+[“‘"'«「]?so\b|[“‘"'«「]so[”’"'»」]|连接词|連接詞|改写|改寫|原因|结果|結果|标点|標點|逗号|逗號/iu;
const intensifierQuestion = /\b(?:intensifier|so (?:hard|tired|happy|fast|much|many|far|soon))\b/iu;
const connectorReview = '请给两个简单的独立分句，用 because 或 so 连接。嵌套句和其它 so 用法需要更多上下文。';
const commaQuestion = /\b(?:comma|punctuation)\b|逗[号號]|[标標][点點]|コンマ|쉼표|\bcoma\b/iu;
const pronoun = '(?:I|you|he|she|it|we|they)';
const article = '(?:the|a|an|my|your|his|her|its|our|their|this|that|these|those)';
const independentStart = '(?:' + pronoun + '|' + article + "(?: (?!"+ pronoun + '\\b|' + article + "\\b)[a-z][a-z'-]*){1,3})";
const simpleFinite = '(?:am|are|is|was|were|can|could|will|would|did|do|does|has|have|had|' +
  'ate|became|bought|brought|built|came|caught|drove|felt|found|gave|got|grew|heard|held|kept|knew|led|left|lost|made|' +
  'met|paid|ran|read|rose|said|sat|saw|sent|spoke|stood|struck|thought|told|took|went|won|wrote|[a-z]{2,}ed)';
const simpleClauseStart = new RegExp('^(?:' + independentStart + ')\\s+' + simpleFinite + '\\b', 'iu');
const properClauseStart = new RegExp("^[A-Z][a-z'-]{1,23}\\s+(?=" + simpleFinite + '\\b)', 'u');

function missingFrontComma(original) {
  const front = /^because\s+([\p{Script=Latin}\p{Mark}’' -]{6,128})[.!?]?$/iu.exec(original);
  if (!front || /\b(?:if|when|while|although|unless|because|who|which)\b/iu.test(front[1])) return null;
  const simple = value => shortClause(value) && (simpleClauseStart.test(value) || properClauseStart.test(value));
  const candidates = [...front[1].matchAll(/\s+/gu)].flatMap(({ index, 0: gap }) => {
    const reason = front[1].slice(0, index), result = front[1].slice(index + gap.length);
    return simple(reason) && simple(result) ? [{ reason, result }] : [];
  });
  return candidates.length === 1 ? candidates[0] : null;
}

function quotedConnectorInput(text) {
  return Array.from(text.matchAll(sentenceQuotes), (match) => match.slice(1).find(Boolean).trim())
    .filter((quoted) => quoted.split(/\s+/u).length >= 4 && /[A-Za-z]/u.test(quoted));
}

function frontedPunctuationTask(text) {
  const quoted = quotedConnectorInput(text);
  return quoted.length === 1 && /^because\s/iu.test(quoted[0]) && commaQuestion.test(text.replace(sentenceQuotes, ''));
}

const rewriteVerb = /\b(?:rewrite|rephrase|change|turn|switch|convert)\b/iu;
const bareRewrite = /^(?<original>[^\n.!?]{6,145}[.])\s+(?<directive>(?:(?:please|help me|(?:can|could|would) you(?: please)?)\s+)?(?:rewrite|rephrase|change|turn|switch|convert)\s+(?:this sentence|the sentence|it|this|that)\s+(?:with|using|to|into)\s+(?:the (?:word|connector)\s+)?[“"'‘]?(?:because|so)[”"'’]?(?:\s+please)?[.?!]?)$/iu;

function connectorRewrite(text) {
  const quoted = quotedConnectorInput(text);
  const unquoted = !quoted.length ? bareRewrite.exec(text)?.groups : null;
  if (quoted.length !== 1 && !unquoted) return null;
  const original = unquoted?.original ?? quoted[0];
  const directive = unquoted?.directive ?? text.replace(original, ' ');
  const separated = !unquoted && combinedClauses(original, directive);
  const clauses = userClauses(original, true) ?? separated;
  if (!clauses || !rewriteVerb.test(directive) && !/\b(?:combine|join|connect)\b/iu.test(directive)) return null;
  const targets = new Set([...directive.matchAll(/\b(?:with|using|use|to|into)\s+(?:the (?:word|connector)\s+)?[“‘'"«「]?(so|because)\b/giu)]
    .map(([, target]) => target.toLowerCase()));
  return targets.size === 1 ? { original, clauses, target: [...targets][0], separated: Boolean(separated) } : null;
}

function combinedClauses(original, directive) {
  const halves = original.replace(/\.$/u, '').split(/\.\s+/u);
  if (halves.length !== 2 || !halves.every(clause => shortClause(clause) &&
      (simpleClauseStart.test(clause) || properClauseStart.test(clause)))) return null;
  const rest = directive.replace(/“\s*”|‘\s*’|"\s*"|「\s*」/gu, ' ');
  const order = /\b(?:the\s+)?(first|second) (?:sentence|clause) (?:is|was) the (?:cause|reason)\b/iu.exec(rest);
  const label = /\b(?:the )?([a-z]+(?: [a-z]+){0,3}) (?:is|was) the (?:reason|cause)\s*[.!?]?\s*$/iu.exec(rest)?.[1]?.toLowerCase();
  const matching = order ? [order[1].toLowerCase() === 'first' ? 0 : 1] : label ? halves.flatMap((half, index) =>
    (' ' + half.toLowerCase() + ' ').includes(' ' + label + ' ') ? [index] : []) : [];
  return matching.length === 1 ? { reason: halves[matching[0]], result: halves[1 - matching[0]] } : null;
}

function connectorRewriteTask(text) {
  if (connectorRewrite(text)) return true;
  const quoted = quotedConnectorInput(text);
  if (quoted.length !== 1 || !userClauses(quoted[0], true)) return false;
  const request = text.replace(sentenceQuotes, ' ');
  return /\b(?:rewrite|rephrase|change|turn|switch|convert)\b[^?!]{0,90}\b(?:so|because)\b/iu.test(request);
}

const attemptLead = /^(?:my (?:attempt|rewrite|answer|sentence)(?: is)?|here(?: is|['’]s) my (?:attempt|rewrite|answer)|mi (?:intento|respuesta)(?: es)?|我(?:的)?(?:尝试|嘗試|改写|改寫|答案)(?:是)?|私の(?:答え|文|書き換え)(?:です)?|제\s*(?:답|문장)(?:은)?)\s*(?:[:：]\s*|(?=[“‘"'«「]))/iu;
const meaningCheck = /^(?:(?:does|did) (?:it|this|that|my (?:answer|rewrite|sentence)) (?:still )?(?:keep|preserve) the (?:(?:same|original) )?(?:meaning|idea)|(?:does|did) (?:it|this|that|my (?:answer|rewrite|sentence)) (?:still )?mean the same thing|(?:have|did) i (?:kept|keep|preserve|preserved) the (?:same|original) (?:meaning|idea)|(?:is (?:this|that|it|my (?:answer|rewrite|sentence)) (?:correct|still equivalent))|(?:¿?(?:significa lo mismo|mantiene el mismo significado)|意思(?:还|還)?(?:一[样樣]|相同)(?:吗|嗎)|同じ意味(?:ですか)?|같은 뜻인가요))\s*[.?？。]?$/iu;

const restatementCheck = /^(?:this time,?\s+)?(?:(?:does|did) (?:it|this|that|my (?:answer|attempt|rewrite|version|sentence))|(?:did|have) i) (?:still )?(?:keep|kept|preserve|preserved|leave|left) (?:the (?:same )?(?:cause|reason) and (?:the )?(?:same )?(?:result|effect)(?: the same)?|the meaning (?:the same|unchanged))(?: this time)?\s*[.?]?$/iu;

export function connectorAttemptFollowUp(text, sourceText) {
  const task = connectorRewrite(sourceText);
  if (!task) return null;
  const submitted = text.trim().replace(attemptLead, '').replace(/^i\s+(?:wrote|used|tried)\s*(?:this\s*)?(?=[“‘"'«「])/iu, '');
  const quote = [...submitted.matchAll(sentenceQuotes)][0];
  let candidate;
  let rest;
  if (quote?.index === 0) {
    candidate = quote.slice(1).find(Boolean).trim();
    rest = submitted.slice(quote[0].length);
  } else {
    const stop = /[.!?](?=\s|$)/u.exec(submitted);
    if (stop && stop[0] !== '.') return null;
    candidate = submitted.slice(0, stop?.index ?? submitted.length).trim();
    rest = stop ? submitted.slice(stop.index + 1) : '';
  }
  const followUp = rest.replace(/^[\s.。]+/u, '').trim();
  if (followUp && !meaningCheck.test(followUp) && !restatementCheck.test(followUp) && !learnerAttempt(text)?.review ||
      !/^[\p{Script=Latin}][\p{Script=Latin}\p{Mark}’', -]{6,156}[.]?$/u.test(candidate)) return null;
  if (!userClauses(candidate, true) && !/\b(?:because|so|since|as|therefore)\b/iu.test(candidate)) return null;
  return { type: 'connector-attempt', attempt: true, task, candidate };
}

const attemptCopy = {
  kept: [
    'Your rewrite keeps the original cause and result and uses {connector} as requested.',
    'Tu versión conserva la causa y el resultado originales y usa {connector} como se pedía.',
    '你的改写保留了原句的原因和结果，也用上了题目要求的 {connector}。',
    '你的改寫保留了原句的原因和結果，也用上了題目要求的 {connector}。',
    '元の原因と結果を保ち、指定された {connector} も使えています。',
    '원래 문장의 원인과 결과가 그대로이고, 요청한 {connector}도 사용했어요.',
  ],
  reverse: [
    'The cause and result are reversed. Work out which event explains the other, then try again.',
    'La causa y el resultado están invertidos. Identifica qué hecho explica al otro e inténtalo de nuevo.',
    '原因和结果的位置颠倒了。先找出哪件事解释了另一件事，再试一次。',
    '原因和結果的位置顛倒了。先找出哪件事解釋了另一件事，再試一次。',
    '原因と結果が逆です。どちらの出来事がもう一方の理由になるか考えて、もう一度書いてみましょう。',
    '원인과 결과가 뒤바뀌었어요. 어느 사건이 다른 사건의 이유인지 생각한 뒤 다시 써 보세요.',
  ],
  connector: [
    'The same two events are there. Try again using {connector}, as the question asks.',
    'Has mantenido los dos hechos. Vuelve a intentarlo con {connector}, como pide la pregunta.',
    '两件事都保留了。请用题目指定的 {connector} 再写一遍。',
    '兩件事都保留了。請用題目指定的 {connector} 再寫一遍。',
    '二つの出来事は保たれています。指定された {connector} で書き直してみましょう。',
    '두 사건을 그대로 썼어요. 문제에서 지정한 {connector}로 다시 써 보세요.',
  ],
  punctuation: [
    'The two events keep their roles. Add a comma before so to separate the two complete clauses.',
    'Los dos hechos conservan su función. Añade una coma antes de so para separar las dos oraciones completas.',
    '两件事的关系没变。请在 so 前加逗号，隔开两个完整分句。',
    '兩件事的關係沒變。請在 so 前加逗號，隔開兩個完整分句。',
    '二つの出来事の関係は同じです。so の前にコンマを入れ、独立した二つの節を区切りましょう。',
    '두 사건의 관계는 같아요. 완전한 두 절을 나누도록 so 앞에 쉼표를 넣어 보세요.',
  ],
  beyond: [
    'This check compares the two original clauses. Keep their words and try moving the clauses with {connector}. A freer rewrite may also work.',
    'Esta revisión compara las dos oraciones originales. Conserva sus palabras y reordénalas con {connector}. Una versión más libre también podría funcionar.',
    '这一步核对原句的两个分句。请保留分句用词，用 {connector} 调整顺序。更自由的写法也可能成立。',
    '這一步核對原句的兩個分句。請保留分句用詞，用 {connector} 調整順序。更自由的寫法也可能成立。',
    'ここでは元の二つの節を比べます。節内の語はそのままに、{connector} を使って並べ替えてください。別の表現も成り立つことがあります。',
    '여기서는 원래 문장의 두 절을 비교해요. 절 안의 단어는 유지하고 {connector}를 써서 순서를 바꿔 보세요. 더 자유롭게 바꿔도 뜻이 같을 수 있어요.',
  ],
};

function compareConnectorAttempt({ task: { clauses, target }, candidate }) {
  const answer = userClauses(candidate, true, true);
  const words = clause => clause.toLocaleLowerCase('en').replaceAll('’', "'").replace(/\s+/gu, ' ').trim();
  const same = (left, right) => words(left) === words(right);
  const matched = answer && same(answer.reason, clauses.reason) && same(answer.result, clauses.result);
  const reversed = answer && same(answer.reason, clauses.result) && same(answer.result, clauses.reason);
  const langBlock = key => block(attemptCopy[key], { connector: target }, [{ text: target, lang: 'en' }]);
  // The learner can retry or reveal the explanation: this feedback asks for another attempt, not for missing details.
  const retry = copy => ({ ...clarifyBlock(copy), tryAgain: true });
  if (!matched) return retry(langBlock(reversed ? 'reverse' : 'beyond'));
  if (answer.link !== target) return retry(langBlock('connector'));
  if (answer.link === 'so' && !answer.comma) return retry(langBlock('punctuation'));
  const feedback = langBlock('kept');
  return verifiedBlocks(feedback, feedback, [], { retainStudy: true, preservePlan: true, doNotRank: true,
    sources: [source('english.connectors.attempt', '核对原句的因果和连接词')] });
}

export function connectorSourceFollowUp(text, sourceText) {
  if (typeof sourceText !== 'string' || !(frontedPunctuationTask(sourceText) || connectorRewrite(sourceText)) || quotedConnectorInput(text).length ||
      /\b(?:new|another|different) (?:question|task|sentence|example|topic)\b|另[开開]|別の(?:問題|文)|새로운\s*(?:문제|문장)/iu.test(text)) return null;
  const sameSentence = /\b(?:the same|this|that|my|the (?:quoted|original))\s+(?:sentence|example|clause|thing|meaning|idea)\b|\b(?:front|main|reason|result) clause\b|本句|这个句子|這個句子/iu.test(text);
  const ordering = /\b(?:before|after|first|last|instead|move|reorder|reverse|rewrite|put|go|placement)\b|\bat the (?:start|beginning|end)\b/iu.test(text);
  return (sameSentence || ordering) && connectorReference.test(text) ? { type: 'connector-source', sourceText } : null;
}

function userClauses(text, requireWhole = false, includeLink = false) {
  const complete = (match) => !requireWhole || match[0].trim() === text.replace(/[.!?]$/u, '');
  const front = startingBecause.exec(text);
  if (front && complete(front)) {
    const [, reason, result] = front.map((part) => part.trim());
    return shortClause(reason) && shortClause(result) ? { reason, result, ...(includeLink ? { link: 'because' } : {}) } : null;
  }
  const central = centralConnector.exec(text);
  if (!central || !complete(central)) return null;
  const [, first, commaLink, spaceLink, second] = central.map((part) => part?.trim());
  if (![first, second].every(shortClause)) return null;
  const link = (commaLink ?? spaceLink).toLowerCase();
  const roles = link === 'so' ? { reason: first, result: second } : { reason: second, result: first };
  return includeLink ? { ...roles, link, comma: Boolean(commaLink) } : roles;
}

function connectorLesson({ text, priorContext, intent }) {
  if (intent?.type === 'connector-attempt') return compareConnectorAttempt(intent);
  if (!/because|\bso\b|因为|所以|连接词|原因|结果|改写|哪一句|正反|标点|逗号|punctuation|comma/iu.test(text)) return unsupported();
  if (/\bso\s+that\b|\bso\s+as\b|\bjust\s+because\b|从句嵌套/iu.test(text)) return unsupported();
  const quoted = quotedConnectorInput(text);
  const request = connectorRewrite(text);
  const sourceRequest = intent?.type === 'connector-source' ? connectorRewrite(intent.sourceText) : null;
  const anchored = intent?.type === 'connector-source'
    ? sourceRequest?.original ?? quotedConnectorInput(intent.sourceText)[0] : '';
  const original = request?.original ?? (quoted.length === 1 ? quoted[0] : anchored);
  const punctuationCheck = original && commaQuestion.test(text);
  const recovered = punctuationCheck || anchored ? missingFrontComma(original) : null;
  const directTask = request ?? sourceRequest;
  const parsed = directTask?.clauses ?? (original ? userClauses(original, true) ?? recovered : userClauses(connectorInput(text) ?? text));
  const custom = parsed && { ...parsed, ...(original ? { original } : {}) };
  if (quoted.length > 1 || original && (!connectorToken.test(original) && !directTask?.separated || !custom)) {
    return clarify(connectorReview);
  }
  const remembered = priorContext?.clauses;
  const prior = remembered && [remembered.reason, remembered.result].every((clause) => typeof clause === 'string' && shortClause(clause))
    ? remembered : connectors.find((item) => item.id === priorContext?.exampleId);
  const comparison = connectorComparison.exec(text);
  const asksForExample = comparison && comparison[1].toLowerCase() !== comparison[2].toLowerCase();
  if (!custom && (
    intensifierQuestion.test(text) ||
    /[“「"][A-Za-z][A-Za-z’' ,.-]{15,}[”」"]/u.test(text) ||
    !asksForExample && !(prior && connectorReference.test(text))
  )) {
    return clarify(connectorReview);
  }
  const example = custom ?? prior ?? connectors[0];
  const fromReason = `${uppercaseStart(example.reason)}, so ${lowercaseStart(example.result)}.`;
  const fromResult = `${uppercaseStart(example.result)} because ${lowercaseStart(example.reason)}.`;
  const fronted = `Because ${lowercaseStart(example.reason)}, ${lowercaseStart(example.result)}.`;
  const hint = '把两个事件拆开。先说出哪个回答「为什么」，哪个回答「结果怎样」，再选连接词。';
  const useSo = /\b(?:rewrite|rephrase|say|express)\b[^.!?]{0,80}\b(?:with|using)\s+[“"‘']?so\b/iu.test(text);
  const useFronted = Boolean(punctuationCheck && /^because\s/iu.test(original)) ||
    /\bbecause(?: clause)?\b[^.!?]{0,45}\b(?:go(?:es)? first|come(?:s)? first|clause first|at the (?:start|beginning|front))\b|\bput\b[^.!?]{0,18}\bbecause(?: clause)? first\b/iu.test(text);
  const explanation = useSo
    ? '把原因放在前面。用逗号和 so 连接两个完整分句，so 后面写结果。'
    : useFronted
      ? '可以把 because 从句放在句首。用逗号标出原因从句结束的位置，再接结果。'
      : 'because 引出原因。「结果 because 原因」通常不用逗号。把 because 原因从句放在句首时，在它后面用逗号。用 so 连接两个完整分句时，先说原因，再用逗号和 so 引出结果。';
  const examples = useSo ? [fromReason] : useFronted ? [fronted] : [fromReason, fromResult, fronted];
  return supported({
    hint: example.original ? example.original + '\n\n' + hint : hint,
    explanation,
    facts: [...examples, `原因是 “${example.reason}”，结果是 “${example.result}”。`],
    sources: [source('english.connectors', '同一因果关系的三种写法')],
    context: example.id ? { exampleId: example.id } : { clauses: example },
  });
}

function knownPast(text) {
  const tokens = new Set(text.toLowerCase().match(/[a-z]+/gu) ?? []);
  return pastVerbs.find((entry) => tokens.has(entry.base) || tokens.has(entry.past) || tokens.has(entry.distractor));
}

const didStart = '(?:^|[“‘「『«"\\n:])\\s*';
const didQuestion = new RegExp(didStart + "(Did\\s+([A-Za-z][A-Za-z'-]{0,22})\\s+([a-z]+)(?:\\s+([a-zA-Z0-9’' ,-]{1,64}))?\\s*\\?)", 'iu');
const didAttempt = new RegExp(didStart + 'Did\\b[^?]{0,100}\\?', 'iu');

function parseDidQuestion(text) {
  const match = didQuestion.exec(text);
  if (!match) return null;
  const [, original, subject, typedVerb, tail = ''] = match;
  const verb = pastVerbs.find((entry) => [entry.base, entry.past, entry.distractor].includes(typedVerb.toLowerCase()));
  if (!verb || /\b(?:when|because|although|which|where|if)\b/iu.test(tail)) return null;
  return { verb, subject, tail: tail.trim(), original };
}

const negativeRequest = /否定句|\bnegative (?:form|sentence|statement)\b|\b(?:make|turn|change|rewrite) (?:it|that) negative\b/iu;
const requestedNegative = /^(?:how (?:do|can|should) (?:i|we) )?(?:write|make|turn|change|rewrite) (?:it|that|the (?:original|given|same) sentence) (?:as (?:a )?)?(?:negative(?: sentence| form)?)[.?!\s]*$/iu;
const didChange = /\b(?:rewrite|turn|change|make|convert)\b[^.!?]{0,85}\b(?:yes\s*\/\s*no question|question (?:using|with) did|negative (?:form|sentence)|negative)\b/iu;
const pastWhy = /^(?:why (?:do (?:i|we) (?:need to use|need|use)|is it))\s+(?<base>[a-z]+)(?: there| after did)?[.?!\s]*$/iu;

function pastTransformation(text) {
  const fragments = [...text.matchAll(sentenceQuotes)];
  if (fragments.length !== 1 || !didChange.test(text.replace(sentenceQuotes, ' '))) return null;
  const given = fragments[0].slice(1).find(Boolean).trim();
  const affirmative = /^(?<subject>[A-Za-z][A-Za-z'-]{0,22})\s+(?<form>[a-z]+)(?:\s+(?<tail>[A-Za-z'’ ,-]{1,64}))?[.]?$/u.exec(given);
  if (!affirmative) return null;
  const { subject, form, tail = '' } = affirmative.groups;
  if (/\b(?:when|because|although|which|where|if|and)\b/iu.test(tail)) return null;
  const verb = pastVerbs.find(entry => entry.past === form);
  return verb ? { verb, subject, tail, original: given } : null;
}

const didProcess = [
  'Did already marks past time. In this question, use the base form {base} after did.',
  'Did ya marca el pasado. En esta pregunta, usa la forma base {base} después de did.',
  'did 已经标出过去时间。在这句问话中，did 后用动词原形 {base}。',
  'did 已經標出過去時間。在這句問話中，did 後用動詞原形 {base}。',
  'did が過去を表します。この疑問文で did の後は原形 {base} になります。',
  'did가 이미 과거를 나타내요. 이 질문에서는 did 뒤에 동사원형 {base}를 써요.',
];
const verifyDidProcess = [
  'You used {base}, the base form. Did already supplies the past tense in this question.',
  'Usaste la forma base {base}. Did ya expresa el pasado en esta pregunta.',
  '你用了动词原形 {base}。这句问话的过去时由 did 表达。',
  '你用了動詞原形 {base}。這句問話的過去時由 did 表達。',
  '原形 {base} を使えています。過去はこの疑問文の did が表します。',
  '동사원형 {base}를 썼어요. 이 질문의 과거 시제는 did가 나타내요.',
];

export function pastSourceFollowUp(text, context) {
  const previous = typeof context?.didQuestion === 'string' && parseDidQuestion(context.didQuestion);
  if (!previous) return null;
  const attempt = learnerAttempt(text);
  if (attempt?.review) {
    const supplied = parseDidQuestion(attempt.claim);
    if (supplied && supplied.subject.toLowerCase() === previous.subject.toLowerCase() &&
        supplied.tail.toLowerCase() === previous.tail.toLowerCase() && supplied.verb.base === previous.verb.base) {
      const selected = /\bdid\s+\S+\s+([a-z]+)\b/iu.exec(supplied.original)?.[1]?.toLowerCase();
      return { type: 'past-review', attempt, alreadyBase: selected === previous.verb.base };
    }
  }
  if (requestedNegative.test(text)) return { type: 'past-source', operation: 'negative' };
  if (pastWhy.exec(text)?.groups.base.toLowerCase() === previous.verb.base) return { type: 'past-source', operation: 'why' };
  return null;
}

function pastLesson({ text, priorContext, intent }) {
  const agreement = verbChoice(text, priorContext);
  if (agreement) return agreement;
  if (/过去完成|虚拟语气|过去进行|past perfect|past continuous/iu.test(text)) return unsupported();
  const grammarCue = /过去时|过去式|simple past|\bdid\b|动词原形|这个动词|这个词的词形|肯定句|换成.*问句/iu.test(text) || negativeRequest.test(text) || intent;
  if (!grammarCue) return unsupported();
  const entered = pastTransformation(text) ?? parseDidQuestion(text);
  if (!entered && didAttempt.test(text)) {
    return clarify('请用已支持的动词和一个简单句核对，例如 Did they see the film? 复杂句或其它动词请从课包示例开始。');
  }
  const previous = typeof priorContext?.didQuestion === 'string' ? parseDidQuestion(priorContext.didQuestion) : null;
  const enteredOrPrior = intent ? previous : entered ?? previous;
  const namedVerb = knownPast(text);
  const entry = namedVerb ?? verbs.find((item) => item.base === priorContext?.exampleId);
  if (!enteredOrPrior && !entry && /(?:过去式|past tense|past form)\s*(?:是\s*)?[:：]?\s*[a-z]+|[a-z]+\s*的过去式|[a-z]+\s*(?:改成|变成)过去式/iu.test(text)) {
    return clarify('这组练习可核对 go、see、take、ride、call、visit、walk、watch、read 的过去式。请检查词形或选一个已覆盖的例子。');
  }
  if (!enteredOrPrior && !entry && !/过去时|过去式|simple past|\bdid\b/iu.test(text)) return unsupported();
  const verb = enteredOrPrior?.verb ?? entry ?? verbs[0];
  const subject = enteredOrPrior?.subject ?? 'she';
  const displaySubject = subject === 'I' || !/^(?:he|she|we|they|you|it)$/iu.test(subject) ? subject : subject.toLowerCase();
  const tail = enteredOrPrior ? enteredOrPrior.tail : verb.target + ' yesterday';
  const suffix = tail ? ' ' + tail : '';
  const affirm = `${uppercaseStart(displaySubject)} ${verb.past}${suffix}.`;
  const question = `Did ${displaySubject} ${verb.base}${suffix}?`;
  const negative = `${uppercaseStart(displaySubject)} did not ${verb.base}${suffix}.`;
  const wantsNegative = negativeRequest.test(text) || requestedNegative.test(text);
  const hint = '找句子中哪个词已经标出了过去时间。看看 did 后面是否还要给主要动词加过去式。';
  if (intent?.type === 'past-review' || intent?.type === 'past-source') {
    const evidence = source('english.past', '用原句核对 did 和动词原形');
    const reasoning = block(intent.alreadyBase ? verifyDidProcess : didProcess, { base: verb.base });
    const example = wantsNegative ? negative : question;
    const shown = block(Array(6).fill(example), {}, [{ text: example, lang: 'en' }]);
    return intent.type === 'past-review' ? attemptFeedback(reasoning, reasoning, [shown], evidence)
      : verifiedBlocks(reasoning, reasoning, [shown], { preservePlan: true, retainStudy: true, doNotRank: true, sources: [evidence] });
  }
  return supported({
    hint: entered ? entered.original + '\n\n' + hint : hint,
    explanation: '一般过去时讲已经结束的事件。肯定句用过去式；did 或 did not 已带有过去时信息，后面的主要动词用原形。',
    facts: [
      ...(wantsNegative ? [negative] : []),
      `${verb.base} 的过去式是 ${verb.past}。`, question, affirm,
      ...(verb.base === 'read' ? ['read 的现在和过去拼写相同。现在常读 /riːd/，过去读 /red/。'] : []),
    ],
    sources: [source('english.past', '过去式和 did 后的动词原形')],
    context: { exampleId: verb.base, ...(enteredOrPrior ? { didQuestion: question } : {}) },
  });
}

export function deriveEnglish(args) {
  if (args.intent?.type === 'connector-attempt' || args.intent?.type === 'connector-source') return connectorLesson(args);
  if (args.intent?.type === 'past-review' || args.intent?.type === 'past-source') return pastLesson(args);
  const activity = languageActivityLesson('en', args);
  if (activity) return activity;
  if (args.topicId === 'connectors') return connectorLesson(args);
  if (args.topicId === 'past') return pastLesson(args);
  return readingLesson(args);
}

const presentExercises = [
  { base: 'carry', subject: 'Mira', routine: 'a water bottle every morning', singular: true },
  { base: 'have', subject: 'they', routine: 'a meeting every week', singular: false },
  { base: 'watch', subject: 'Lea', routine: 'a film every Friday', singular: true },
  { base: 'read', subject: 'we', routine: 'the weather report every day', singular: false },
  { base: 'study', subject: 'Jon', routine: 'at the centre every week', singular: true },
  { base: 'go', subject: 'you', routine: 'to the pool every morning', singular: false },
];

function presentPractice(random, usedVerb) {
  const options = presentExercises.filter(({ base }) => base !== usedVerb);
  const { base, subject, routine, singular } = options[random(0, options.length - 1)];
  const third = thirdPerson(base);
  const answer = singular ? third : base;
  return choicePractice('present-' + base, `${uppercaseStart(subject)} _____ ${routine}.`, [base, third], answer,
    singular ? `主语是第三人称单数，填 ${answer}。` : `这个主语用动词原形，填 ${answer}。`, random);
}

export function practiceEnglish(topicId, random, { settings, priorContext } = {}) {
  if (topicId === 'connectors') {
    const options = connectors.filter((item) => item.id !== priorContext?.exampleId);
    const example = options[random(0, options.length - 1)];
    const causeFirst = Boolean(random(0, 1));
    const answer = causeFirst ? 'so' : 'because';
    const prompt = causeFirst
      ? `Choose the connector.\n${example.reason}, _____ ${lowercaseStart(example.result)}.`
      : `Choose the connector.\n${example.result} _____ ${lowercaseStart(example.reason)}.`;
    return choicePractice(example.id + '-' + answer, prompt, ['so', 'because', 'or'], answer,
      causeFirst ? '空格后是结果，用 so。' : '空格后是原因，用 because。', random);
  }
  if (topicId === 'past') {
    if (priorContext?.verbMode === 'present') return presentPractice(random, priorContext.exampleId);
    const options = verbs.filter((item) => item.base !== priorContext?.exampleId && item.base !== item.past);
    const verb = options[random(0, options.length - 1)];
    const usesDid = Boolean(random(0, 1));
    return choicePractice(verb.base + '-' + usesDid,
      usesDid ? `Did Jo _____ ${verb.target} yesterday?` : `Yesterday, Jo _____ ${verb.target}.`,
      [verb.base, verb.past, verb.distractor], usesDid ? verb.base : verb.past,
      usesDid ? 'did 已表示过去，主要动词用原形。' : `这是过去发生的事且句中没有 did，用过去式 ${verb.past}。`, random);
  }
  if (typeof priorContext?.notice === 'string') return noticePractice(random);
  const seen = passages.find((item) => item.id === priorContext?.exampleId);
  if (!seen && ['B2', 'C1', 'C2'].includes(settings?.level)) return null;
  const options = passages.filter((item) => item.level === levelFor(settings, '', seen?.level) && item.id !== seen?.id);
  const item = options[random(0, options.length - 1)];
  return choicePractice(item.id, item.text + '\n\n' + item.question, item.choices, item.answer,
    `原文的依据是 “${item.evidence}”。${item.explanation}`, random);
}
