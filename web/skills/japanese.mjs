import { choicePractice, clarify, skill, source, supported, topic, unsupported } from './common.mjs';
import { isJapaneseCloze, particleCloze } from './japanese-cloze.mjs';
import { ABSENT_PARTICLE as absentParticle, initialParticleFrames, particleFrames, particleIntent } from './japanese-particle-context.mjs';
import { hasJapaneseSource, isJapaneseOrdinalQuestion, japaneseSourceReading, orderedJapaneseSentences } from './japanese-supplied.mjs';
import { languageActivityInterest, languageActivityLesson } from './language-activity.mjs';
import { particleStudyParts } from '../i18n/particle-study.mjs';
import { baseHiragana as hiragana, baseRomanizations as romanization, fullRomanizations, kanaRomaji, kanaVoicing, markedHiragana } from './japanese-kana.mjs';
import { attemptFeedback, block } from '../i18n/lesson-blocks.mjs';
import { learnerAttempt } from './learner-attempt.mjs';

const topics = [
  topic('kana', '平假名认读', '辨认基本平假名、浊音和半浊音，用短词联系字形与读法。', 'き 和 さ 怎样读？有没有一个能练习辨认的短词？'),
  topic('particles', '基础句型与助词', '在短句里比较 で、に、を、へ、は 和 の。', '「きのう 図書館で 本を 読みました。」里的 で 和 を 各有什么作用？'),
  topic('reading', '读懂日常短句', '从基础短句找地点、时间与动作，在 N4 短通知中读条件与后续行动。', '读一篇日语短文，练习怎样在原文找到答案。'),
];

export const japanese = skill('japanese', '日语', '看懂假名、助词与日常短句', '零基础平假名（基本音、浊音和半浊音）、N5 基础句型与 N4 日常通知的文字活动。各年龄适用。', topics,
  [], ['hiragana-reading', 'particle-context', 'short-reading']);

const notes = new Map([['は', '作主题助词时常读 wa。'], ['へ', '作表示方向的助词时常读 e。'], ['を', '作宾语助词时通常读 o。']]);

const commonWords = new Map([
  ['あさ', ['asa', '早晨']], ['えき', ['eki', '车站']], ['ほん', ['hon', '书']],
  ['ねこ', ['neko', '猫']], ['きのう', ['kinō', '昨天']], ['きょう', ['kyō', '今天']],
  ['ここ', ['koko', '这里']], ['みず', ['mizu', '水']], ['くるま', ['kuruma', '车']],
  ['さかな', ['sakana', '鱼']], ['さくら', ['sakura', '樱花']], ['いぬ', ['inu', '狗']],
]);

const sentenceBank = [
  {
    id: 'library', cue: /図書館|图书馆|読みました|读书/u,
    sentence: 'きのう 図書館で 本を 読みました。',
    reading: 'きのう としょかんで ほんを よみました。',
    question: '昨天在哪里读书？', choices: ['図書館', '駅', '公園'], answer: '図書館',
    evidence: '図書館で', translation: '昨天在图书馆读了书。',
    grammar: '図書館で 是动作地点，本を 标出读的对象，読みました 是礼貌体过去式。',
    particles: ['で', 'を'], place: '図書館', placeId: 'library',
  },
  {
    id: 'tea', cue: /お茶|飲みました|喝茶|うちで/u,
    sentence: 'けさ うちで お茶を 飲みました。',
    reading: 'けさ うちで おちゃを のみました。',
    question: '今天早上喝了什么？', choices: ['お茶', '水', 'コーヒー'], answer: 'お茶',
    evidence: 'お茶を', translation: '今天早上在家喝了茶。',
    grammar: 'けさ 是今天早上，うちで 指动作地点，お茶を 是喝的东西。',
    particles: ['で', 'を'], place: 'うち', placeId: 'home',
  },
  {
    id: 'station', cue: /駅で|七時|会います|碰面|见面|车站/u,
    sentence: 'あした 七時に 駅で 会います。',
    reading: 'あした しちじに えきで あいます。',
    question: '约定几点见面？', choices: ['七時', '六時', '八時'], answer: '七時',
    evidence: '七時に', translation: '明天七点在车站见面。',
    grammar: '七時に 标记时间点，駅で 表示在车站发生「见面」这个动作。',
    particles: ['に', 'で'], place: '駅', placeId: 'station',
  },
  {
    id: 'park', cue: /公園へ|友だち|日曜日|公园|朋友/u,
    sentence: '日曜日に 友だちと 公園へ 行きます。',
    reading: 'にちようびに ともだちと こうえんへ いきます。',
    question: '和谁一起去公园？', choices: ['友だち', '家族', '一人'], answer: '友だち',
    evidence: '友だちと', translation: '星期天和朋友一起去公园。',
    grammar: '日曜日に 标记时间，友だちと 说明和谁一起，公園へ 表示前往的方向。',
    particles: ['に', 'と', 'へ'], place: '公園', placeId: 'park',
  },
  {
    id: 'books', cue: /これは|私の|ノート|这是谁|谁的书/u,
    sentence: 'これは 私の ノートです。',
    reading: 'これは わたしの のーとです。',
    question: '这是谁的笔记本？', choices: ['私', '友だち', '先生'], answer: '私',
    evidence: '私の', translation: '这是我的笔记本。',
    grammar: 'これは 提出正在谈论的对象，私の 表示属于我，です 是礼貌表达。',
    particles: ['は', 'の'],
  },
  {
    id: 'bus', cue: /バス|乗って|电车|巴士|公交/u,
    sentence: 'きょう バスで 店へ 行きます。',
    reading: 'きょう ばすで みせへ いきます。',
    question: '今天怎样去店里？', choices: ['バスで', '徒歩で', '電車で'], answer: 'バスで',
    evidence: 'バスで', translation: '今天坐公交车去店里。',
    grammar: 'バスで 表示使用的交通方式，店へ 指前往的方向。',
    particles: ['で', 'へ'],
  },
];

const notices = [
  {
    id: 'clinic', cue: /诊所|診所|診療所|クリニック|改约|改約|clinic/iu, primaryFocus: 'morning-deadline',
    sentence: 'お知らせ：今週の土曜日の午後は休みます。午後に予約した方は午前中に変更できます。午前中に来られない方は、金曜日までに電話をしてください。',
    question: '午前中に来られない人は、いつまでに何をしますか。',
    choices: ['金曜日までに電話します。', '土曜日の午後に行きます。', '金曜日の午後に窓口へ行きます。'],
    answer: '金曜日までに電話します。', evidence: '午前中に来られない方は、金曜日までに電話をしてください',
    explanation: '周六下午休诊，下午预约者可改到上午。「午前中に来られない方は」限定条件，「金曜日までに」给出打电话的截止时间。',
  },
  {
    id: 'course-room', cue: /料理教室|课程教室|課程教室|cooking class|course room/iu, primaryFocus: 'afternoon-place',
    sentence: '水曜日の料理教室のお知らせです。午前のクラスはいつもの教室で行います。午後のクラスは、市民センターに変わります。時間はどちらも予定どおりです。',
    question: '水曜日の午後のクラスに参加する人は、どこへ行きますか。',
    choices: ['市民センターへ行きます。', 'いつもの教室へ行きます。', '水曜日はどこへも行きません。'],
    answer: '市民センターへ行きます。', evidence: '午後のクラスは、市民センターに変わります',
    explanation: '先用水曜日和午後确定是哪一班。「変わります」前的市民センター是新地点。予定どおり说的是时间。',
    hint: '先找题目说的是上午还是下午，再看那一句给出的地点。',
    followUps: {
      'class-time': {
        question: '授業の時間は変わりますか。',
        answer: 'いいえ。どちらも予定どおりです。',
        evidence: '時間はどちらも予定どおりです',
        explanation: '「時間は」说明接下来说的是时间。「どちらも」包括两个班，「予定どおり」表示按原定安排。',
        hint: '先找到说时间的那一句，再分辨那里提到的是哪几个班。',
      },
      'morning-place': {
        question: '午前のクラスはどこで行いますか。',
        answer: 'いつもの教室で行います。',
        evidence: '午前のクラスはいつもの教室で行います',
        explanation: '题目指定「午前のクラス」，回通知找这个短语。「いつもの教室で」给出上课地点。',
        hint: '先找题目说的是上午还是下午，再看那一句给出的地点。',
      },
    },
  },
  {
    id: 'library-return', cue: /返却|还书|還書|dvd|return box/iu, primaryFocus: 'sunday-dvd',
    sentence: '日曜日は図書館が休みです。本は入口の返却ポストに入れられますが、DVDは入れないでください。DVDを返す方は、月曜日に窓口へ持ってきてください。',
    question: '日曜日にDVDを返したかった人は、どうしますか。',
    choices: ['月曜日に窓口へ持って行きます。', '日曜日に返却ポストに入れます。', '月曜日に入口へ置いて帰ります。'],
    answer: '月曜日に窓口へ持って行きます。', evidence: 'DVDは入れないでください / 月曜日に窓口へ持ってきてください',
    explanation: '「が」转入例外：投递口可还书，DVD不能投。最后一句给出替代做法和日期。',
    followUps: {
      'dvd-monday': {
        question: '月曜日にDVDをどこに持って行きますか。',
        answer: '窓口へ持って行きます。',
        evidence: '月曜日に窓口へ持ってきてください',
        explanation: '最后一句直接给出星期一归还 DVD 的地点：「窓口へ」。',
      },
    },
  },
];

const places = [
  { id: 'home', text: 'うち', reading: 'うち', translation: '家里', cue: /家里|(?:到|在)家|^家(?:$|怎么|可以|呢|[。?？])|うち/iu },
  { id: 'school', text: '学校', reading: 'がっこう', translation: '学校', cue: /学校|學校/iu },
  { id: 'park', text: '公園', reading: 'こうえん', translation: '公园', cue: /公园|公園/iu },
  { id: 'library', text: '図書館', reading: 'としょかん', translation: '图书馆', cue: /图书馆|図書館/iu },
  { id: 'station', text: '駅', reading: 'えき', translation: '车站', cue: /车站|車站|駅/iu },
  { id: 'office', text: '会社', reading: 'かいしゃ', translation: '公司', cue: /公司|会社/iu },
];

const particleNotes = {
  'で': 'で 可以标记动作发生的地点，也可标记交通工具等手段。看它前面是什么，以及后面的动词。',
  'に': 'に 可标记具体时间、到达点或存在的位置。这里要先看后面的动词属于哪类。',
  'を': 'を 标出动作作用的对象。在「本を 読みます」中，本是读的对象。作为助词常读 o。',
  'へ': 'へ 标出前往的方向，作助词时读 e。某些移动句也可以用 に 标到达点。',
  'は': 'は 把前面的词提为话题。作为助词常读 wa。',
  'の': 'の 可连接两个名词，例如「私の 本」表达书属于谁。',
  'と': 'と 在「友だちと 行きます」里标记一起行动的人。',
};

const kanaQuery = /\b(?:hiragana|kana|romaji)\b/iu;
const readKana = /\b(?:read|pronounce)\b/iu;
const editKana = /\b(?:change|replace|set)\s+(?:just\s+|only\s+)?(?:the\s+)?(first|second|third|last)\s+(?:kana|character)(?:\s+in\s+(?:it|the word))?\s+(?:to|with)\s*[「『“‘"']?([\p{Script=Hiragana}])(?![\p{Script=Hiragana}])/iu;
const conditionalEditKana = /\b(?:if|when)\s+(?:the\s+)?(first|second|third|last)\s+(?:kana|character)\s+(?:changes|is (?:changed|replaced))\s+(?:to|with)\s*[「『“‘"']?([\p{Script=Hiragana}])(?![\p{Script=Hiragana}])/iu;
const replaceKana = /\b(?:change|replace|swap)\s+(?:the kana\s+)?[「『“‘"']?([\p{Script=Hiragana}])[」』”’"']?\s+(?:to|with|for)\s+[「『“‘"']?([\p{Script=Hiragana}])(?![\p{Script=Hiragana}])/iu;
const compareKana = /^(?:which|what) (?:kana|characters?) (?:stayed|remain(?:ed)?|are|is) (?:the same|unchanged)(?: in (?:both|the two) (?:words|readings))?[?.!\s]*$/iu;
const editCue = /\b(?:change|replace|set)\b.{0,34}\b(?:kana|character)\b/iu;
const reverseKana = /\b(?:write|spell|type)\s+([‘“"']?[a-zōū]+[’”"']?)\s+(?:back\s+)?(?:as|in|with)\s+(?:hiragana|kana)\b/iu;
const reverseCue = /\b(?:write|spell|type)\b.{1,45}\b(?:as|in|with)\s+(?:hiragana|kana)\b/iu;
const kanaPositions = { first: 0, second: 1, third: 2 };
const romajiTokens = [...hiragana, ...markedHiragana].map((kana) => [kanaRomaji(kana), kana]).sort((a, b) => b[0].length - a[0].length);
const audioAssessment = /\b(?:(?:pronunciation|speaking|listening)\s+(?:test|assessment|score)|(?:score|grade|assess|rate|evaluate)\s+(?:my|the)\s+(?:pronunciation|speech|speaking)|listen to my (?:audio|voice|pronunciation))\b|发音评分|發音評分|口语测评|口語測評|听力测试|聽力測試|発音の採点|発音を採点|발음 평가|말하기 평가/iu;
const actionFrameReview = '请用课包支持的基础句型核对这个用法，例如「図書館で 本を 読みます。」。其他句型可从已核短句开始。';

const kanaSource = source('japanese.kana', '基本平假名与罗马字对照');
const finalNasal = '词尾的「ん」是一个拍（mora）的鼻音，在这里写作 n，后面不加元音。';
const kanaEditClarification = '请先给出完整的原平假名词，再写明替换哪个位置的假名。';

function readableKana(kana) {
  return typeof kana === 'string' && kana.length >= 1 && kana.length <= 12 && [...kana].every((letter) => kanaRomaji(letter) !== undefined);
}

function compareKanaWords(priorContext) {
  const words = priorContext?.kanaComparison;
  if (!Array.isArray(words) || words.length !== 2 || !words.every(readableKana) || words[0].length !== words[1].length) {
    return clarify('请先给出修改前后的两个平假名词，才能比较哪些假名保留在同一位置。');
  }
  const [before, after] = words;
  const same = [...before].filter((letter, index) => letter === after[index]);
  const fact = same.length
    ? `「${before}」和「${after}」中，在相同位置保留的假名是 ${same.join('、')}。`
    : `「${before}」和「${after}」在相同位置没有保留同一个假名。`;
  return supported({
    hint: '把修改前后的两个词并排放好，从第一个位置起逐个对照。',
    explanation: '用相同的位置对照，就能看清哪个假名替换了，哪些保留了。',
    facts: [fact],
    sources: [kanaSource],
    context: { exampleId: after, singleKana: true, kanaComparison: [before, after], usedKana: priorContext.usedKana },
  });
}

function kanaFromRomaji(roman) {
  for (const [text, [reading]] of commonWords) if (reading === roman) return { kana: text };
  let result = '';
  let balance = roman;
  while (balance) {
    const candidates = romajiTokens.filter(([reading]) =>
      balance.startsWith(reading) && (reading !== 'n' || !/^n[aiueoy]/u.test(balance)));
    const token = candidates[0];
    if (!token) return null;
    if (token[0] === candidates[1]?.[0]) return { ambiguous: true };
    result += token[1];
    balance = balance.slice(token[0].length);
  }
  return { kana: result };
}

function kanaReading(kana) {
  return [...kana].map((letter) => kanaRomaji(letter)).join('');
}

const learnerRomaji = /^(?:i\s+(?:read|wrote|said|typed|pronounced|got)\s*(?:(?:it|this|that)\s+)?(?:as\s+)?)?[‘'"“]?([a-zōū]{1,24})[’'"”]?$/iu;
const kanaCheckCopy = [
  'In 「{kana}」, start at position {position}. 「{letter}」 is {reading} here. Read the whole sequence again: {expected}.',
  'En 「{kana}」, revisa la posición {position}. Aquí 「{letter}」 se lee {reading}. Lee toda la secuencia otra vez: {expected}.',
  '看「{kana}」第 {position} 个假名。「{letter}」在这里读 {reading}。再连起来读：{expected}。',
  '看「{kana}」第 {position} 個假名。「{letter}」在這裡讀 {reading}。再連起來讀：{expected}。',
  '「{kana}」の {position} 文字目を確認しましょう。「{letter}」は {reading} と読みます。全体は {expected} です。',
  '「{kana}」에서 {position}번째 글자를 보세요. 「{letter}」는 {reading}으로 읽어요. 전체는 {expected}예요.',
];
const kanaAgreesCopy = [
  'Your romaji matches 「{kana}」: {expected}.', 'Tu rōmaji coincide con 「{kana}」: {expected}.',
  '「{kana}」的罗马字写对了：{expected}。', '「{kana}」的羅馬字寫對了：{expected}。',
  '「{kana}」のローマ字表記は合っています。{expected} です。', '「{kana}」의 로마자 표기가 맞아요. {expected}예요.',
];
export function kanaAttemptIntent(text, context) {
  const attempt = learnerAttempt(text);
  const original = context?.singleKana !== false && context?.exampleId;
  const written = attempt && learnerRomaji.exec(attempt.claim)?.[1];
  return written && !attempt.unclear && readableKana(original) &&
      (!commonWords.has(original) || commonWords.get(original)[0] === kanaReading(original))
    ? { type: 'kana-review', kana: original, written: written.toLowerCase(), attempt } : null;
}

export function kanaReadAfterEdit(previous, next) {
  const change = (editKana.exec(previous) ?? replaceKana.exec(previous))?.[0];
  return Boolean(change) && previous.trim().replace(/[.?!。！？\s]+$/u, '') === change &&
    /^(?:how (?:would|will|does) (?:it|that|the word) read|what (?:would|will|is) (?:its|the) (?:new )?romaji)$/iu.test(next);
}

function checkKanaWork({ kana, written }) {
  const expected = kanaReading(kana);
  if (written === expected) {
    const read = block(kanaAgreesCopy, { kana, expected }, [{ text: '「' + kana + '」', lang: 'ja' }]);
    return attemptFeedback(read, read, [], kanaSource);
  }
  let offset = 0;
  const letters = [...kana];
  const position = letters.findIndex(letter => {
    const reading = kanaRomaji(letter);
    if (!written.startsWith(reading, offset)) return true;
    offset += reading.length;
    return false;
  });
  if (position < 0) return clarify('请删掉与原词不对应的额外罗马字，再逐个对照假名。');
  const letter = letters[position];
  const proof = block(kanaCheckCopy, { kana, position: position + 1, letter, reading: kanaRomaji(letter), expected },
    [{ text: '「' + kana + '」', lang: 'ja' }, { text: '「' + letter + '」', lang: 'ja' }]);
  return attemptFeedback(proof, proof, [], kanaSource);
}

function kanaBreakdown(kana) {
  return [...kana].map((letter) => letter + ' → ' + kanaRomaji(letter)).join('、');
}

function comparisonQuotes(text) {
  return Array.from(text.matchAll(/[「『“‘"«]([^」』”’"»\n]{1,125})[」』”’"»]/gu), (match) => match[1].trim())
    .filter((quote) => quote.length > 3);
}

function asksParticleContrast(text) {
  const comparison = /どう違|何が違|違い|異な|有何不[同样樣]|区別|区别|差別|差别|差[异異]|비교|다르|\b(?:different|difference|contrast|compare|diferencia|comparar)\b/iu;
  const particle = /助[詞词]|[」』”’"]\s*(?:の|的)\s*[でにをへはのと]|(?<![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])[でにをへはのと](?![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])/u;
  return comparison.test(text) && (particle.test(text) || comparisonQuotes(text).some((quote) => existenceFrame.test(quote)));
}

const particleGrammarCue = /\bparticles?\b|\bpart[ií]culas?\b|助[词詞]|句型|句式|조사/iu;
const particleFunctionCue = /\b(?:what does|what is the role|why (?:use|is)|explain|how is)\b|\b(?:qué (?:función|significa)|para qué sirve|por qué se usa)\b|作用|用法|有什么|有什麼|是什[么麼]意思|怎么用|怎麼用|どんな(?:働き|役割)|(?:何の|どういう)役割|どう使|何を(?:表|示)し|どういう意味|何の意味|어떤 역할|무슨 역할|왜 쓰/iu;
const isolatedParticle = /(?<![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])([でにをへはのと])(?![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])/gu;
const replaceWithNi = /(?:改|换|換)(?:成|为|為)\s*[「『“"']?に|\b(?:replace|change|swap)\s+(?:[「『“"']?で[」』”"']?|it)\s+(?:with|for|to)\s*[「『“"']?に|\b(?:use|try)\s+[「『“"']?に[」』”"']?\s+instead\b|[「『]で[」』]\s*を\s*[「『]に[」』]\s*に\s*(?:する|した|変え|替え)/iu;

function requestedParticles(text) {
  const quotedTokens = Array.from(text.matchAll(/[「『“‘"«]\s*([でにをへはのと])\s*[」』”’"»]/gu), (part) => part[1]);
  if (quotedTokens.length) return [...new Set(quotedTokens)];
  const withoutSentences = text.replace(/[「『“"«][^」』”"»\n]{3,360}[」』”"»]/gu, '');
  return [...new Set(Array.from(withoutSentences.matchAll(isolatedParticle), (part) => part[1]))];
}

function asksParticleFunction(text) {
  return particleGrammarCue.test(text) || particleFunctionCue.test(text) && requestedParticles(text).length > 0;
}

export function detectJapanese(text) {
  if (/^\s*お知らせ\s*[:：]/u.test(text) && hasJapaneseSource(text)) return 'reading';
  if (isJapaneseOrdinalQuestion(text) || /^\s*(?:本文|原文|文章)\s*[:：]/u.test(text) && hasJapaneseSource(text)) return 'reading';
  if (firstParticleReading(text)) return 'particles';
  if (languageActivityInterest('ja', text)) return 'reading';
  if (hasJapaneseSource(text)) return 'reading';
  if (isJapaneseCloze(text) || asksParticleContrast(text) || replaceWithNi.test(text)) return 'particles';
  if (asksParticleFunction(text) || /・(?:で|に|を)|(?:で|に|を|へ|は|の)\s*(?:和|是什么意思|是啥|有何|怎么用|的用法)/u.test(text) || placeEdit(text) || actionExample(text) ||
    (/(?:違い|どう違|同じ|役割|何を表|何を示|助詞|どこで|どうやって|compare|contrast|difference)/iu.test(text) && initialParticleFrames(text).length)) return 'particles';
  const isolatedReading = readKana.test(text) && /[\p{Script=Hiragana}]/u.test(text) &&
    !/[\p{Script=Han}\p{Script=Katakana}]/u.test(text);
  if (kanaQuery.test(text) || replaceKana.test(text) || conditionalEditKana.test(text) || compareKana.test(text) || isolatedReading || /平假名|假名|ひらがな|片假名|ローマ字|romaji|hiragana|どう読|読み方|怎么读|怎样读|读音/u.test(text) || /^[\p{Script=Hiragana}\s、，,!?？。]+$/u.test(text)) return 'kana';
  if (suppliedJapanese(text) || /短句|短文|原文|词组|N[45]|読む|阅读|日语短|Japanese (?:notice|reading)/iu.test(text) || [...sentenceBank, ...notices].some((entry) => entry.cue.test(text))) return 'reading';
  return null;
}

function kanaLesson(text, priorContext) {
  if (/片假名|カタカナ|拗音|音调|音高|方言/u.test(text) || audioAssessment.test(text)) {
    return clarify('本地文字包可练基本平假名、浊音、半浊音和部分常用词。复杂读音请先选择课包中的例题。');
  }
  if (compareKana.test(text)) return compareKanaWords(priorContext);
  const reverse = reverseKana.exec(text);
  const substitution = editKana.exec(text) ?? conditionalEditKana.exec(text);
  const namedSubstitution = replaceKana.exec(text);
  if (reverseCue.test(text) && !reverse || editCue.test(text) && !substitution && !namedSubstitution) {
    return clarify('请给一组明确的平假名或罗马字，说明要替换哪一个假名，或要转换成哪种写法。');
  }
  let targets;
  let comparison;
  let inputRomaji;
  if (reverse) {
    inputRomaji = reverse[1].replace(/^[‘“"']|[’”"']$/gu, '').toLowerCase();
    const result = inputRomaji.length <= 24 && kanaFromRomaji(inputRomaji);
    if (result?.ambiguous) return clarify('同一个罗马字写法可以对应不同的平假名。请给出原词的写法，或指出题目要核对的是哪个假名。');
    if (!result?.kana) return clarify('请给课包支持的标准罗马字。范围包括基本平假名、常用浊音和半浊音，以及部分常用词。');
    targets = [result.kana];
  } else if (substitution || namedSubstitution) {
    const original = priorContext?.exampleId;
    if (!readableKana(original) || priorContext.singleKana === false || substitution && namedSubstitution) return clarify(kanaEditClarification);
    const letters = [...original];
    let index;
    let replacement;
    if (namedSubstitution) {
      const matches = letters.flatMap((letter, index) => letter === namedSubstitution[1] ? [index] : []);
      if (matches.length !== 1) return clarify(kanaEditClarification);
      [index] = matches;
      replacement = namedSubstitution[2];
    } else {
      const position = substitution[1].toLowerCase();
      index = position === 'last' ? letters.length - 1 : kanaPositions[position];
      replacement = substitution[2];
    }
    if (!letters[index] || kanaRomaji(replacement) === undefined || letters[index] === replacement) return clarify(kanaEditClarification);
    letters[index] = replacement;
    const changed = letters.join('');
    targets = [changed];
    comparison = [original, changed];
  } else {
    const quoted = [...text.matchAll(/[「『“"]([\p{Script=Hiragana}]{1,12})[」』”"]/gu)].map((match) => match[1]);
    const script = text.replace(/ひらがな|ローマ字(?:で)?|はどう読みますか|をどう読みますか|どう読みますか|読み方(?:を教えてください)?/gu, ' ');
    const groups = quoted.length ? quoted : [...script.matchAll(/[\p{Script=Hiragana}]{1,12}/gu)].map((match) => match[0]);
    if (!groups.length && !/^(?:.*(?:basic|intro|beginner|平假名认读|基本平假名|假名入门|平假名怎么读|假名是什么)|hiragana|kana|romaji)[?？。.!！\s]*$/iu.test(text)) {
      return clarify('请输入基本平假名、浊音或半浊音，或用「きょう」「えき」等已核对的入门词练习。');
    }
    targets = groups.length ? [...new Set(groups)] : ['き', 'さ', 'さかな'];
  }

  if (targets.length > 8 || targets.some((kana) => !commonWords.has(kana) && ![...kana].every((letter) => kanaRomaji(letter) !== undefined))) {
    return clarify('请输入基本平假名、浊音或半浊音，或用「きょう」「えき」等已核对的入门词练习。');
  }
  const previous = Array.isArray(priorContext?.usedKana) ? priorContext.usedKana : [];
  const breakdownRequested = Boolean(comparison) || /逐字|一个个|一个假名|one kana at a time|each (?:kana|character)|break it down|last kana|final kana|ending sound|nasal|mora/iu.test(text);
  const facts = targets.flatMap((kana) => {
    const word = commonWords.get(kana);
    const letters = [...kana];
    let reading;
    if (inputRomaji) reading = `罗马字 ${inputRomaji} 对应平假名 ${kana}。`;
    else if (word) reading = `${kana} → ${word[0]}，意思是「${word[1]}」。`;
    else if (letters.length > 1) reading = `${kana} 连读可写作 ${kanaReading(kana)}。`;
    else reading = `${kana} → ${kanaReading(kana)}。${notes.get(kana) ?? ''}`;
    const entries = [reading];
    if (breakdownRequested && letters.length > 1 && readableKana(kana)) entries.push('逐个假名读：' + kanaBreakdown(kana) + '。');
    const marked = letters.find((letter) => kanaVoicing(letter));
    if (marked) {
      const { base, mark } = kanaVoicing(marked);
      const name = mark === 'dakuten' ? '浊点' : '半浊点';
      entries.push(`「${marked}」是「${base}」加${name}后的写法，罗马字写 ${kanaRomaji(marked)}。`);
    }
    if (kana.endsWith('ん')) entries.push(finalNasal);
    return entries;
  });
  return supported({
    hint: '先看假名的形状，再试着读出来。把相似字形分别找一个记忆点。',
    explanation: '这一组按罗马字给出基本平假名、浊音和半浊音的读法。假名作助词时，先确认它在句中的角色。',
    facts, sources: [kanaSource],
    context: {
      exampleId: targets[0],
      singleKana: targets.length === 1,
      ...(comparison ? { kanaComparison: comparison } : {}),
      usedKana: [...new Set([...previous, ...targets.flatMap((target) => [...target])])].filter((letter) => kanaRomaji(letter) !== undefined),
    },
  });
}

function contextualSentence(text, priorContext) {
  return sentenceBank.find((entry) => entry.sentence === text)
    ?? sentenceBank.find((entry) => entry.cue.test(text))
    ?? sentenceBank.find((entry) => entry.id === priorContext?.exampleId);
}

const grammarWords = new Map([
  ['毎朝', 'まいあさ'], ['毎日', 'まいにち'], ['昨日', 'きのう'], ['今朝', 'けさ'], ['今日', 'きょう'],
  ['新聞', 'しんぶん'], ['本', 'ほん'], ['手紙', 'てがみ'], ['お茶', 'おちゃ'], ['水', 'みず'],
  ['映画', 'えいが'], ['写真', 'しゃしん'], ['電車', 'でんしゃ'], ['バス', 'バス'],
  ['待ちます', 'まちます'], ['待ちました', 'まちました'], ['読みます', 'よみます'], ['読みました', 'よみました'],
  ['書きます', 'かきます'], ['書きました', 'かきました'], ['飲みます', 'のみます'], ['飲みました', 'のみました'],
  ['見ます', 'みます'], ['見ました', 'みました'], ['撮ります', 'とります'], ['撮りました', 'とりました'],
]);
const timeWords = '毎朝|毎日|昨日|今朝|今日|きのう|けさ|きょう';
const objectWords = '新聞|本|手紙|お茶|水|映画|写真|電車|バス';
const actionWords = '(?:読み|書き|飲み|見|撮り|待ち)(?:ます|ました)';
const placeWords = places.map(({ text }) => text).join('|');
const placeAction = new RegExp(`^(?:(${timeWords})([、,\\s]*))?(${placeWords})(\\s*で\\s*)(${objectWords})(\\s*を\\s*)(${actionWords})[。.]?$`, 'u');
const changingPlace = /(?:地点|场所|場所).{0,12}(?:换成|改成|换到|改到|换为|改为)|(?:换成|改成|换到|改到)(?:在|到)?(?:家|学校|公园|车站|图书馆|公司|うち)/u;

const nativePlaceChange = /(?:場所|ところ)(?:を|は)\s*(?:[「『“"]([^」』”"]{1,20})[」』”"]|([\p{Script=Han}\p{Script=Hiragana}ー]{1,20}?))\s*(?:に|へ)(?:(?:変え|替え)(?:て|ます|たら|る)|変更(?:して|します|したら|する))/u;
const shortPlaceChange = new RegExp('^(?:今度は|次は)?\\s*[「『“"]?(' + placeWords
  + ')[」』”"]?\\s*(?:に|へ)(?:(?:変え|替え)(?:て|ます|たら|る)|変更(?:して|します|したら|する))', 'u');

const namedPlaceChange = /\b(?:change|replace|switch)\s+(?:the\s+)?(?:place|location)\s+(?:to|with)\s+|\b(?:cambia|cambiar|sustituye)\s+(?:el\s+)?(?:lugar|sitio)\s+(?:a|al|por)\s+/iu;
const koreanPlaceChange = /장소(?:를|는)\s*(.+?)\s*(?:으로|로)\s*(?:바꾸|바꿔|변경)/u;
const placeAliases = {
  home: /^(?:home|casa)$/iu,
  school: /^(?:school|escuela)$/iu,
  park: /^(?:park|parque)$/iu,
  library: /^(?:library|biblioteca)$/iu,
  station: /^(?:station|estación|estacion)$/iu,
  office: /^(?:office|oficina)$/iu,
};

function placeEdit(text) {
  const named = namedPlaceChange.exec(text);
  const korean = koreanPlaceChange.exec(text);
  if (named || korean) {
    const target = (korean?.[1] ?? text.slice(named.index + named[0].length))
      .replace(/[.!?。！？\s]+$/u, '').replace(/^(?:the|la|el)\s+/iu, '')
      .replace(/^[「『“"'«]|[」』”"'»]$/gu, '').trim();
    return { place: places.find((place) => place.text === target || placeAliases[place.id].test(target)) };
  }
  const native = nativePlaceChange.exec(text);
  const short = shortPlaceChange.exec(text);
  if (!native && !short && !changingPlace.test(text)) return null;
  const requested = native?.[1] ?? native?.[2] ?? short?.[1] ?? text.split(/换成|改成|换到|改到|换为|改为/u).at(-1);
  return { place: places.find((place) => place.text === requested || place.cue.test(requested)) };
}

function suppliedJapanese(text, { quotedOnly = false } = {}) {
  const quote = /[「『“"«]([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}A-Z0-9ー、。,. ：:!?！？\s]{7,360})[」』”"»]/gu;
  const pieces = [...text.matchAll(quote)].map((match) => match[1].trim());
  const material = pieces.filter((value) => /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(value));
  if (material.length === 1) return material[0];
  if (material.length > 1) return material.join('\n');
  if (quotedOnly) return undefined;
  const sentence = /(?<![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー、 \t]{4,150}(?:ます|ました|ません|です|でした|ください|だ|ない)[。.]?)(?![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])/u.exec(text)?.[1]?.trim();
  if (sentence && /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(sentence)) return sentence;
  return undefined;
}

function actionExample(sentence) {
  const match = typeof sentence === 'string' ? placeAction.exec(sentence) : null;
  if (!match) return null;
  const [, time, separator, place, de, object, wo, action] = match;
  const knownPlace = places.find((entry) => entry.text === place);
  return {
    sentence, place, object, action,
    reading: (time ? (grammarWords.get(time) ?? time) + separator : '') + knownPlace.reading + de + grammarWords.get(object) + wo + grammarWords.get(action) + '。',
  };
}

function actionLesson(text, entered, prior) {
  const current = entered ? actionExample(entered) : prior;
  if (!current) return clarify(actionFrameReview);
  const change = placeEdit(text);
  const requestedPlace = change?.place;
  if (change && !requestedPlace) return clarify('请给出一个已支持的动作场所，例如图书馆、车站、公园、学校、家或公司。');
  const functionQuestion = asksParticleFunction(text);
  const substitution = replaceWithNi.test(text);
  const named = functionQuestion || !entered ? requestedParticles(text) : [];
  if (!substitution && named.some((particle) => particle !== 'で' && particle !== 'を')) return clarify(absentParticle);
  if (!entered && !change && !functionQuestion && !substitution && !named.length && !/语法|功能|作用|区别|原句|动词|宾语/u.test(text)) return unsupported();
  const result = requestedPlace ? actionExample(current.sentence.replace(current.place, requestedPlace.text)) : current;
  const placeRole = result.place + 'で 是动作地点；动作在这个地方进行。';
  const objectRole = result.object + 'を 是动作对象；这个名词是动词所指的对象。';
  const onlyObject = named.length === 1 && named[0] === 'を';
  const onlyPlace = substitution || !change && named.length === 1 && named[0] === 'で';
  const explanation = onlyObject ? objectRole : onlyPlace ? placeRole : placeRole + objectRole;
  const substitutionNote = '这个句式说动作发生场所，保留地点＋で。に 可以在其他句式标记时间、目的地或存在位置。';
  return supported({
    hint: result.sentence + '\n\n先找动词，再看动词前的各个助词和名词组合。每个名词跟动作有什么关系？',
    explanation,
    facts: [result.sentence, '读法 ' + result.reading, ...(substitution ? [substitutionNote] : [])],
    sources: [source('japanese.particles.action-frame', '动作场所与动作对象的常见句型')],
    context: { actionSentence: result.sentence, particleRoles: onlyObject ? ['object'] : onlyPlace ? ['place'] : ['place', 'object'] },
  });
}

const existenceFrame = new RegExp('^(' + placeWords + ')\\s*に\\s*(います|いました|あります|ありました)[。.]?$', 'u');
const comparisonClarification = '请提供两个简短句子。可以用一个带「で」的动作场所句，和一个带「にいます」或「にあります」的存在地点句来比较。';

function contrastParticles(text, priorContext) {
  const quotes = comparisonQuotes(text);
  const actions = quotes.map(actionExample).filter(Boolean);
  const locations = quotes.map((quote) => ({ quote, match: existenceFrame.exec(quote) }))
    .filter((entry) => entry.match);
  if (actions.length > 1 || locations.length !== 1 || actions.length + locations.length !== quotes.length) {
    return clarify(comparisonClarification);
  }
  const action = actions[0] ?? actionExample(priorContext?.actionSentence);
  if (!action) return clarify(comparisonClarification);

  const [{ quote, match }] = locations;
  const [, place, verb] = match;
  const entity = verb.startsWith('い') ? '人或动物' : '物品';
  const explanation = `「${action.place}で」标记动作发生的地点。「${place}に」和「${verb}」一起标记${entity}所在的地点。`;
  return supported({
    hint: action.sentence + '\n\n' + quote + '\n\n先看两个句子的动词，找出哪一句描述活动，哪一句说明谁或什么在某地。',
    explanation,
    facts: [action.sentence, quote],
    sources: [source('japanese.particles.place-contrast', '比较动作场所和存在地点')],
    context: { actionSentence: action.sentence, particleRoles: ['place'] },
  });
}

const startReading = /^\s*(?:read|open|show me)\s+(?:a|the|another|an)\s*(?:new\s+)?(?:reading|notice|passage)|^(?:读|讀|换|換)(?:一|到|個|个|另).{0,8}(?:短文|通知|阅读|閱讀)|(?:新しい|別の)(?:お知らせ|文章)(?:を)?(?:読|見)|새(?:로운)?\s*(?:안내문|글)(?:을|를)?\s*(?:읽|보)/iu;

export function japaneseParticleIntent(text, context) {
  if (!context || isJapaneseCloze(text) || placeEdit(text) || replaceWithNi.test(text) || noticeOpening.test(text) || startReading.test(text) ||
      actionExample(context.actionSentence) && asksParticleContrast(text) && comparisonQuotes(text).some(quote => existenceFrame.test(quote))) return null;
  const example = sentenceBank.find(entry => entry.id === context.exampleId);
  const adjusted = places.find(entry => entry.id === context.placeId);
  const reviewed = adjusted && example?.place
    ? example.sentence.replace(example.place + 'で', adjusted.text + 'で') : example?.sentence;
  const filled = typeof context.clozeSentence === 'string' && ['place', 'destination'].includes(context.particleRoles?.[0])
    ? context.clozeSentence.replace(/\(\s*\)|\[\s*\]|_{2,}|□/u, context.particleRoles[0] === 'place' ? 'で' : 'に') : null;
  const anchor = [context.actionSentence, context.particleAnchor, reviewed, filled]
    .flatMap(particleFrames)[0];
  return anchor ? particleIntent(text, anchor, requestedParticles(text)) : null;
}

export function japaneseParticleFeedback(text, context) {
  const attempt = learnerAttempt(text);
  if (!attempt?.review || attempt.unclear) return null;
  const named = requestedParticles(attempt.claim);
  if (named.length !== 1 || !/(?:行き先|目的地|動作の場所|手段|交通|道具|destination|location|place|tool|transport)/iu.test(attempt.claim)) return null;
  const frames = particleFrames(context?.particleAnchor ?? context?.actionSentence);
  const match = frames.filter(frame => frame.particle === named[0]);
  return match.length === 1 ? { type: 'particles', anchor: match[0], samples: match, attempt } : null;
}

function firstParticleReading(text) {
  if (!(asksParticleFunction(text) || asksParticleContrast(text) || /(?:違い|どう違|同じ使い方|何を表|何を示|どこで|どうやって)/u.test(text))
      || placeEdit(text) || replaceWithNi.test(text)) return null;
  const example = comparisonQuotes(text);
  if (example.length === 1 && asksParticleContrast(text) && existenceFrame.test(example[0])) return null;
  if (example.length === 1 && (actionExample(example[0]) ||
      sentenceBank.some(({ sentence }) => sentence === example[0]))) return null;
  if (example.length === 2 && asksParticleContrast(text) && example.some(actionExample) && example.some(sentence => existenceFrame.test(sentence))) return null;
  const lines = orderedJapaneseSentences(text);
  const multi = lines.length > 1;
  const named = requestedParticles(text);
  const select = frames => named.length ? frames.filter(frame => named.includes(frame.particle)) : frames;
  const selected = multi ? lines.flatMap(line => select(particleFrames(line))) : select(initialParticleFrames(text));
  if (multi && (lines.length > 2 || lines.some(line => !select(particleFrames(line)).length))) {
    return { type: 'clarify', message: actionFrameReview };
  }
  if (selected.length && selected.length <= 4 && new Set(selected.map(({ sentence }) => sentence)).size <= 2 &&
      named.every(particle => selected.some(frame => frame.particle === particle))) {
    return { type: 'particles', anchor: selected[0], samples: selected };
  }
  return null;
}

function particlesLesson({ text, priorContext, intent }) {
  const followUp = intent ?? japaneseParticleIntent(text, priorContext) ?? firstParticleReading(text);
  if (followUp?.type === 'clarify') return clarify(followUp.message);
  if (followUp?.type === 'particles') {
    const { anchor, samples } = followUp;
    const particleStudy = { anchor, samples };
    const [explanation, ...facts] = particleStudyParts(particleStudy, 'zh-Hans', 'followup').map(({ text }) => text);
    return supported({
      hint: particleStudyParts(particleStudy, 'zh-Hans', 'hint').map(({ text }) => text).join('\n\n'),
      explanation, facts, particleStudy,
      sources: [source('japanese.particles.current-context', '根据动词比较助词的角色')],
      context: { ...priorContext, particleAnchor: anchor.sentence,
        particleRoles: [...new Set(samples.map(({ role }) => role === 'presence' ? 'place' : role === 'direction' ? 'destination' : role))] },
    });
  }
  if (asksParticleContrast(text)) return contrastParticles(text, priorContext);
  const cloze = particleCloze(text, priorContext);
  if (cloze) return cloze;
  if (/被动|敬语层次|终助词|古文|长文|作文批改/u.test(text)) return unsupported();
  const change = placeEdit(text);
  const entered = suppliedJapanese(text, { quotedOnly: Boolean(change) }) ?? (actionExample(text) ? text : undefined);
  const priorAction = actionExample(priorContext?.actionSentence);
  const named = asksParticleFunction(text) ? requestedParticles(text) : [];
  if ((entered && !sentenceBank.some((entry) => entry.sentence === entered)) || (!entered && priorAction)) {
    return actionLesson(text, entered, priorAction);
  }
  const current = sentenceBank.find((entry) => entry.id === priorContext?.exampleId);
  let example = contextualSentence(text, priorContext);
  const questionCue = /助词|助詞|句型|怎么用|作用|地点|改(?:成|为|到)|换(?:成|为|到)|[でにをへはの](?:吗|\s*[和与、/])|意思|区别|功能/u;
  if (!change && !asksParticleFunction(text) && !questionCue.test(text) && !sentenceBank.some((entry) => entry.sentence === text)) return unsupported();
  if (named.length && (!entered && !current || !example)) return clarify(actionFrameReview);
  if (named.some((particle) => !example.particles.includes(particle))) return clarify(absentParticle);
  if (!example && !/助词|助詞|句型|怎么用|作用|[でにをへはの](?:吗|\s*[和与、/])/u.test(text)) return unsupported();
  example ??= sentenceBank[0];
  const mentions = [...text.matchAll(/([でにをへはのと])(?=\s*(?:[」』”"、，/]|(?:和|与|吗|是什么意思|什么作用|有何不同|有什么区别|用法)))/gu)]
    .map((match) => match[1]);
  const focused = named.length ? named : [...new Set(mentions.length ? mentions : example.particles)];
  if (change && current) example = current;
  const priorPlace = example.id === current?.id ? places.find((place) => place.id === priorContext?.placeId) : undefined;
  const changeTo = change?.place;
  if (change && (!current || !changeTo || !example.placeId || !example.particles.includes('で'))) {
    return clarify('请先确定要替换的是做某个动作的地点，例如在图书馆读书改成在家读。');
  }
  const selectedPlace = changeTo ?? (priorPlace?.id !== example.placeId ? priorPlace : undefined);
  const placeStart = places.find((place) => place.id === example.placeId);
  const adjusted = selectedPlace && placeStart && example.particles.includes('で')
    ? {
      sentence: example.sentence.replace(example.place + 'で', selectedPlace.text + 'で'),
      reading: example.reading.replace(placeStart.reading + 'で', selectedPlace.reading + 'で'),
      explanation: `在这个动作地点的句子中，${selectedPlace.text} 是「${selectedPlace.translation}」。地点换了，表示动作地点的助词 で 保留。`,
    } : null;
  const lookingAtNi = /(?:改|换)(?:成|为)\s*[「『“"']?に/u.test(text) && example.particles.includes('で');
  const facts = [
    adjusted?.sentence ?? example.sentence,
    '读法 ' + (adjusted?.reading ?? example.reading),
    ...focused.map((particle) => particleNotes[particle]),
  ];
  if (lookingAtNi) facts.push('若问的是读书、喝茶或见面的发生地点，这些句子用地点＋で。换成 に 会改变这里的语法联系；移动的目的地或动作时间另看动词和场景。');
  return supported({
    hint: `${adjusted?.sentence ?? example.sentence}\n\n找到动词前的几个短语。每个助词连接的名词，对动作分别起什么作用？`,
    explanation: adjusted?.explanation ?? example.grammar,
    facts, exampleMaterial: entered !== example.sentence && !text.includes(example.sentence),
    sources: [source('japanese.particles.' + example.id, '日常句的助词比较')],
    context: {
      exampleId: example.id, placeId: adjusted ? selectedPlace.id : example.placeId,
      particleRoles: [...(example.place && example.particles.includes('で') ? ['place'] : []), ...(example.particles.includes('を') ? ['object'] : [])],
    },
  });
}

export function explainJapaneseImageParticle(intent) {
  if (intent.type === 'clarify') return clarify(intent.message);
  const particleStudy = { anchor: intent.anchor, samples: intent.samples, relation: intent.relation };
  const [explanation, ...facts] = particleStudyParts(particleStudy, 'zh-Hans', 'followup').map(({ text }) => text);
  return supported({
    hint: particleStudyParts(particleStudy, 'zh-Hans', 'hint').map(({ text }) => text).join('\n\n'),
    explanation, facts, particleStudy,
    sources: [source('japanese.particles.confirmed-original', '已确认原文中的地点助词')],
  });
}

const noticeOpening = /\b(?:show|offer|give|open|read)\b[^.!?]{0,80}\b(?:notice|announcement|reading|example)\b|\b(?:lee|muestra|abre)\b[^.!?]{0,80}\b(?:aviso|anuncio|lectura)\b|(?:读|讀|看)(?:一[条條则則段篇])?.{0,16}(?:通知|公告|短文)|お知らせ(?:を)?(?:読ん|見せ)|(?:안내문|공지)(?:을|를)?\s*(?:보여|읽어)/iu;
const noticeReview = '这组 N4 活动使用审定的生活通知。请选择通知主题后读条件和时间。';

function noticeFocus(text) {
  const time = /\b(?:time|schedule|horario)\b|时间|時間|시간/iu.test(text);
  const change = /\b(?:change[sd]?|same|unchanged|as (?:planned|scheduled)|cambi[ao]|previsto)\b|改[变變]|变动|變動|照常|変更|変わ|予定どおり|바뀌|변경|예정대로/iu.test(text);
  const place = /\b(?:where|d[oó]nde)\b|哪里|哪裡|何处|何處|どこ|어디/iu.test(text);
  const morning = /\b(?:morning|mañana)\b|上午|午前|오전/iu.test(text);
  const afternoon = /\b(?:afternoon|tarde)\b|下午|午後|오후/iu.test(text);
  const className = /\b(?:class(?:es)?|lessons?|clases?)\b|上午班|下午班|[兩两]班|上[课課]|クラス|授業|수업/iu.test(text);
  const otherDetail = /\b(?:teacher|instructor|parking|price|profesor|precio)\b|教师|教師|老师|老師|停车|停車|費用|先生|駐車|선생님|주차/iu.test(text);
  const unavailable = /\b(?:can(?:not|'t|’t)|unable|no (?:puedo|puede|pueden))\b|不能|[无無]法|來不了|来られない|来られなければ|못\s*(?:가|오)/iu.test(text);
  const deadline = /\b(?:deadline|by when|until when|what (?:should|must))\b|截止|期限|最晚|怎么联系|怎麼聯絡|までに|마감|언제까지/iu.test(text);
  if (morning && unavailable && deadline) return 'morning-deadline';
  if (/\bDVD\b/iu.test(text) && /\b(?:Sunday|domingo)\b|周日|週日|星期天|日曜日|일요일/iu.test(text) &&
      /\b(?:return|devolver|hacer)\b|[归還还]还?|返す|返却|반납/iu.test(text)) return 'sunday-dvd';
  if (/\bDVD\b/iu.test(text) && /\b(?:Monday|lunes)\b|周一|週一|星期一|月曜日|월요일/iu.test(text) &&
      /\b(?:where|what (?:should|must)|d[oó]nde|qu[eé] debo)\b|哪里|哪裡|どこ|어디/iu.test(text)) return 'dvd-monday';
  if (!otherDetail && className && time && change && !place) return 'class-time';
  if (!otherDetail && className && place && morning !== afternoon) return morning ? 'morning-place' : 'afternoon-place';
  return null;
}

function readNotice(text, previous, candidate, exact) {
  const opening = noticeOpening.test(text);
  const selection = exact ?? (opening ? candidate ?? previous ?? notices[0] : previous);
  if (!selection) return clarify(noticeReview);
  const focus = opening ? null : noticeFocus(text);
  const review = focus === selection.primaryFocus ? selection : selection.followUps?.[focus];
  if (!opening && !exact && !review && text !== selection.question) return unsupported();
  const item = review ?? selection;
  const hint = item.hint ?? '先找通知里限制适用对象的条件，再找动作和时间。';
  return supported({
    hint: selection.sentence + '\n\n' + item.question + ' ' + hint,
    explanation: item.explanation,
    exampleMaterial: true,
    facts: [selection.sentence, item.question + ' 答案是 ' + item.answer + ' 原文依据是 ' + item.evidence + '。'],
    sources: [source('japanese.reading.' + selection.id, 'N4 日常通知的条件与行动')],
    context: { exampleId: selection.id },
  });
}

function readingLesson({ text, priorContext, settings }) {
  if (/\bN[1-3]\b|听力|聽力/iu.test(text) || audioAssessment.test(text) ||
      !/\bN[45]\b|零基础/u.test(text) && !priorContext?.exampleId && ['N1', 'N2', 'N3'].includes(settings?.level)) {
    return clarify('内置课包覆盖零基础、N5 和 N4 的部分文字材料。请选择假名、基础助词、短句或生活通知。');
  }
  const previousNotice = notices.find((item) => item.id === priorContext?.exampleId);
  const explicitNotice = /\bN4\b|生活通知|日常通知|短通知/iu.test(text);
  const candidateNotice = notices.find((item) => item.cue.test(text));
  const entered = suppliedJapanese(text);
  if ((explicitNotice || candidateNotice || previousNotice || settings?.level === 'N4') && !/\bN5\b|零基础/u.test(text)) {
    const exact = notices.find((item) => item.sentence === entered || item.sentence === text);
    if (entered && !exact && !notices.some((item) => item.question === text || Object.values(item.followUps ?? {}).some(({ question }) => question === text))) {
      return clarify(noticeReview);
    }
    return readNotice(text, previousNotice, candidateNotice, exact);
  }
  const previous = sentenceBank.find((item) => item.id === priorContext?.exampleId);
  const example = contextualSentence(text, priorContext);
  if (!example && detectJapanese(text) !== 'reading') return unsupported();
  if (entered && !sentenceBank.some((entry) => entry.sentence === entered)) return clarify('当前短句阅读使用自编的已核句子。可选择短句主题，或用助词课核对受支持的简单句型。');
  if (/全文|长篇|^(?!.*(?:短文|短句|原文)).{50,}$/u.test(text) && !example) return unsupported();
  if (example && previous && !/读|词|意[思义]|哪里|在哪|什么时候|怎么|什么|为什|哪天|哪一|时间|地点|原文|证据|角色|动作|人|翻译/u.test(text)) return unsupported();
  const selected = example ?? ((settings?.level === 'beginner' || /零基础/u.test(text)) ? sentenceBank[4] : sentenceBank[0]);
  return supported({
    hint: `${selected.sentence}\n\n${selected.question} 先读动词，再回看前面的短语。`,
    explanation: selected.grammar,
    exampleMaterial: true,
    facts: [selected.sentence, '读法 ' + selected.reading, '句意 ' + selected.translation,
      `${selected.question} 答案是 ${selected.answer}，原句依据是 ${selected.evidence}。`],
    sources: [source('japanese.reading.' + selected.id, '日常短句与原文依据')],
    context: { exampleId: selected.id },
  });
}

export function deriveJapanese(args) {
  if (args.intent?.type === 'kana-review') return checkKanaWork(args.intent);
  if (args.intent?.type === 'particles') return particlesLesson(args);
  if (args.intent?.type === 'japanese-supplied') return japaneseSourceReading(args.text, args.priorContext, args.intent);
  const activity = languageActivityLesson('ja', args);
  if (activity) return activity;
  if (args.topicId === 'kana') return kanaLesson(args.text, args.priorContext);
  if (args.topicId === 'particles') return particlesLesson(args);
  const supplied = japaneseSourceReading(args.text, args.priorContext, args.intent);
  if (supplied) return supplied;
  return readingLesson(args);
}

const particleExercises = [
  { id: 'desk', role: 'place', sentence: '家 ___ 手紙を 書きます。', choices: ['で', 'に', 'を'], answer: 'で', feedback: '家是写信这个动作的地点，填 で。' },
  { id: 'hour', sentence: '八時 ___ 会社へ 行きます。', choices: ['に', 'を', 'で'], answer: 'に', feedback: '八時是时间点，填 に。' },
  { id: 'tea', role: 'object', sentence: '毎朝 お茶 ___ 飲みます。', choices: ['を', 'で', 'へ'], answer: 'を', feedback: 'お茶是喝的对象，填 を。' },
  { id: 'bag', sentence: 'それは 友だち ___ かばんです。', choices: ['の', 'を', 'へ'], answer: 'の', feedback: '友だちの かばん 表示朋友的包，填 の。' },
  { id: 'bus', role: 'transport', sentence: 'バス ___ 市役所へ 行きます。', choices: ['で', 'を', 'は'], answer: 'で', feedback: 'バス是所用的交通工具，填 で。' },
  { id: 'park', sentence: '友だち ___ 公園に 行きます。', choices: ['と', 'で', 'に'], answer: 'と', feedback: '友だちと 表示和朋友一起，填 と。' },
  { id: 'photo', role: 'place', sentence: '公園 ___ 写真を 撮ります。', choices: ['で', 'に', 'を'], answer: 'で', feedback: '公園是拍照这个动作的地点，填 で。' },
  { id: 'scissors', role: 'instrument', sentence: 'はさみ ___ 紙を 切ります。', choices: ['で', 'に', 'を'], answer: 'で', feedback: 'はさみ是剪纸用的工具，填 で。' },
  { id: 'brush', role: 'instrument', sentence: '筆 ___ 名前を 書きます。', choices: ['で', 'へ', 'を'], answer: 'で', feedback: '筆是写名字用的工具，填 で。' },
  { id: 'spoon', role: 'instrument', sentence: 'スプーン ___ スープを 飲みます。', choices: ['で', 'を', 'に'], answer: 'で', feedback: 'スプーン是喝汤用的工具，填 で。' },
  { id: 'station-destination', role: 'destination', sentence: '明日 駅 ___ 行きます。', choices: ['に', 'で', 'を'], answer: 'に', feedback: '駅是要去的目的地，填 に。' },
  { id: 'school-destination', role: 'destination', sentence: '朝 学校 ___ 行きます。', choices: ['に', 'で', 'を'], answer: 'に', feedback: '学校是要去的目的地，填 に。' },
  { id: 'office-destination', role: 'destination', sentence: '午後 会社 ___ 行きます。', choices: ['に', 'で', 'を'], answer: 'に', feedback: '会社是要去的目的地，填 に。' },
  { id: 'new-book', role: 'object', sentence: '新しい本 ___ 読みます。', choices: ['を', 'で', 'へ'], answer: 'を', feedback: '新しい本是读的对象，填 を。' },
];

export function practiceJapanese(topicId, random, { settings, priorContext } = {}) {
  if (topicId === 'particles') {
    const roles = priorContext?.particleRoles;
    const pool = particleExercises.filter((item) => item.id !== priorContext?.exampleId && (!roles?.length || roles.includes(item.role)));
    const item = pool[random(0, pool.length - 1)];
    if (!item) return null;
    return choicePractice(item.id, '选一个助词填进空格。\n' + item.sentence, item.choices, item.answer, item.feedback, random);
  }
  if (topicId === 'reading') {
    const taughtNotice = notices.some((item) => item.id === priorContext?.exampleId);
    const taughtSentence = sentenceBank.some((item) => item.id === priorContext?.exampleId);
    if (!taughtNotice && !taughtSentence && ['N1', 'N2', 'N3'].includes(settings?.level)) return null;
    if (taughtNotice || (!taughtSentence && settings?.level === 'N4')) {
      const pool = notices.filter((item) => item.id !== priorContext?.exampleId);
      const item = pool[random(0, pool.length - 1)];
      return choicePractice(item.id, item.sentence + '\n\n' + item.question, item.choices, item.answer,
        `依据是 ${item.evidence}。${item.explanation}`, random);
    }
    const pool = sentenceBank.filter((item) => item.id !== priorContext?.exampleId && (settings?.level !== 'beginner' || item.id !== 'bus'));
    const item = pool[random(0, pool.length - 1)];
    return choicePractice(item.id, item.sentence + '\n\n' + item.question, item.choices, item.answer,
      `原句的依据是 ${item.evidence}。${item.grammar}`, random);
  }
  const seen = Array.isArray(priorContext?.usedKana) ? priorContext.usedKana : [priorContext?.exampleId];
  const modifiedPool = seen.some((kana) => kanaVoicing(kana)) ? markedHiragana.filter((kana) => !seen.includes(kana)) : [];
  const pool = modifiedPool.length ? modifiedPool : hiragana.filter((kana) => !seen.includes(kana));
  if (!pool.length) return null;
  const kana = pool[random(0, pool.length - 1)];
  const answer = kanaRomaji(kana);
  const alternatives = kanaVoicing(kana) ? fullRomanizations : romanization;
  const wrong = alternatives.filter((reading) => reading !== answer);
  const index = random(0, wrong.length - 1);
  const other = (index + random(1, wrong.length - 1)) % wrong.length;
  return choicePractice(kana, `平假名「${kana}」单独出现时，哪一个罗马字标记对应它？`,
    [answer, wrong[index], wrong[other]], answer, `${kana} 对应 ${answer}。${notes.get(kana) ?? ''}`, random);
}
