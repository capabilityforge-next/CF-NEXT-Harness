import { normalizeText } from './common.mjs';
import { particleFrames, reviewedParticlePlace, reviewedParticlePlaces } from './japanese-particle-context.mjs';

export const SOURCE_WORD = '请引用已确认日语原文中的一个地点词。若要换地点，也请写出一个新的日语地点词。';
export const SOURCE_ROLE_UNCHECKED = '已保留原句。这个句式暂不能核对，请指出你想问的一小句和其中的助词。';
export const SOURCE_PATTERN = '这次只核对一个地点词，并保留原句的动作和助词。请核对原文、动词和新的地点。';
export const SOURCE_COMPARISON = '原句的「で」说明动作在哪里发生。要比较表示目的地的「に」，可以另开课题并写出要对比的完整句子。';
export const SOURCE_SAVED = '日语原文已确认。可以引用原句里的词，询问它的助词用法。';
export const SOURCE_NOT_BOUND = '这个问项还没有和已确认的原文对应上。请核对要问的地点词，或另开课题输入新句子。';
export const SOURCE_MANUAL_EXAMPLE = '已确认的原句保持原样。可继续读原句，或打开替换示例，自行选择并确认一个地点。';
export const JAPANESE_PLACE_CONFIRMATION = 'confirmed-japanese-place-example';

const hira = /\p{Script=Hiragana}/u;
const onlyJapanese = /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々\d「」『』、。,.!?！？・:：;；\s]+$/u;
const token = '[「『“‘"«]?\\s*([\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}ー]{1,18})\\s*[」』”’"»]?';
const edits = [
  '\\b(?:change|replace|swap)\\s+' + token + '\\s+(?:to|with|for)\\s+' + token,
  '\\b(?:cambia(?:r|mos)?|cambio|sustitu(?:ye|yo|ir))\\s+' + token + '\\s+(?:por|a)\\s+' + token,
  '(?:把|將|将)?\\s*' + token + '\\s*(?:[換换替]|改)(?:成|為|为|作)\\s*' + token,
  token + '\\s*(?:を|は|から)\\s*' + token + '\\s*に(?:は)?(?:変え|替え|する|した|して|し(?=ない|なく|ません|なければ)|置き換え)',
  token + '\\s*(?:을|를)\\s*' + token + '\\s*(?:으?로)\\s*(?:바꾸|바꿔|변경)',
].map(pattern => new RegExp(pattern, 'giu'));
const quotes = /[「『“‘"«]\s*([^」』”’"»\n]{1,146})\s*[」』”’"»]/gu;
const marker = /(?<![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])([でにへをはのと])(?![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])|(?:保留|仍用|[還还]用|use|keep)\s*[「『“"«]?\s*([でにへをはのと])(?![\p{Script=Hiragana}\p{Script=Katakana}])|(?:助[詞词]\s*|[問问]\s*|(?<![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]))([でに])(?=\s*(?:の|的)\s*(?:意味|意思|働き|役割|使い方|作用|用法))/giu;
const grammar = /\b(?:particle|part[ií]cula|still use|same (?:use|role|particle)|what does|why (?:is|use)|keep)\b|助[词詞]|用法|作用|意思|保留|表[示達达]|同じ|どう使|意味|役割|何を(?:表|示)し|問うのは|조사|그대로|같은\s*쓰임|역할/iu;
const change = /\b(?:change|replace|swap|cambia(?:r|mos)?|cambio|sustitu(?:ye|yo|ir))\b|換|换|改(?:成|作|地點|地点|為|为)|替(?:換|换|代)|変え|替え|置き換え|바꾸|바꿔|변경/iu;
const choice = /\b(?:or|either|both|alternatively|and also|o)\b|或者|或(?=[「『\p{Script=Han}])|それとも|または|もしくは|또는|아니면/iu;
const newTopic = /^\s*(?:another (?:question|problem)|new (?:question|problem)|(?:una )?nueva pregunta|新[题題]|另[一開开][道題题]|別の問題|新しい問題|새\s*(?:문제|질문))\s*[:：]/iu;
const compact = value => normalizeText(value).replace(/[\s、,。.]+/gu, '');

const placeSpellings = new Map([
  ['體育館', '体育館'], ['体育馆', '体育館'], ['體育馆', '体育館'],
  ['圖書館', '図書館'], ['图书馆', '図書館'], ['學校', '学校'],
  ['公园', '公園'], ['會社', '会社'], ['映畫館', '映画館'], ['映画馆', '映画館'],
]);
const placeSpelling = word => placeSpellings.get(word) ?? word;
const knownQuote = value => {
  const word = compact(value);
  return word.endsWith('で') ? placeSpelling(word.slice(0, -1)) + 'で' : placeSpelling(word);
};
const chineseNegation = /^(?:[請请])?(?:先)?(?:不要|[別别]|不想|不能|不用|不必|无须|無須|不(?=[把將将換换改替]))\s*(?:[把將将])?\s*/u;
const beforeNegativeEdit = /(?:\b(?:do\s+not|don['’]t|never|can(?:not|['’]t)|must\s+not|should(?:\s+not|n['’]t)|no\s+need\s+to|not\s+to|rather\s+than|without|no)\s+(?:(?:actually|just|want to)\s+)?|(?:不要|[別别]|不想|不能|不用|不必|无须|無須|不(?=[把將将]))\s*(?:[把將将])?\s*)$/iu;
const afterNegativeEdit = /^\s*(?:ない(?:で|まま|と|よう)?|なく(?:て|ても)|なければ|ません|ず(?:に)?|(?:る|ること)?必要(?:は|が)?(?:ない|ありません)|지\s*(?:말|마|않))/u;
const keepPlace = [
  /\b(?:keep|leave)\s+(?:the\s+)?(?:original|current)\s+(?:place|location|sentence)\b|\b(?:do\s+not|don['’]t|never|no\s+need\s+to)\s+change\s+(?:the\s+)?(?:(?:original|current)\s+)?(?:place|location|sentence)\b/iu,
  /(?:保留|保持|維持|维持)(?:原本的?|原來的?|原来的?)?(?:原句|原文|原地[點点]|地[點点]不[變变])|(?:原句|原文|(?:原)?地[點点])(?:保持)?不[變变]|(?:不要|[別别]|不用|不必|不)(?:再)?(?:[換换改](?:地[點点]|地方|場所)|[動动]原句)/u,
  /(?:元の(?:文|場所)(?:のまま|を変えず)|場所は(?:元の)?そのまま)|(?:場所[をは]|[」』]\s*[をは])\s*変え(?:ずに|ないで|る必要(?:は|が)?(?:ない|ありません))/u,
  /장소는\s*그대로/u,
];
const retainsPlace = text => keepPlace.some(pattern => pattern.test(text));
const reversal = /\b(?:do (?:it|that) anyway|actually (?:make the|do the) change|make the change after all)\b|(?:[還还]是(?:要|請|请)?|やっぱり)(?:[換换改]|変えて|替えて)/iu;
const excludedObject = /(?:ではなく|じゃなく|でなく)|(?:不是|而非|[別别]問|[別别]问|排除)\s*(?:[「『“‘"«]|[\p{Script=Han}\p{Script=Katakana}])|\b(?:not\s+(?:about\s+)?|except\s+(?:for\s+)?)\s*(?:[「『“‘"«]|[\p{Script=Han}\p{Script=Katakana}])/iu;
const objectSelections = [
  token + '\\s*(?:ではなく(?:て)?|じゃなく(?:て)?|でなく)\\s*[,、]?\\s*' + token + '(?=\\s*(?:です|だ|[。.!?,、]|$))',
  '(?:不是|[別别][問问])\\s*' + token + '\\s*[,、]?\\s*(?:而是|要[問问]|想[問问])\\s*' + token,
  '\\bnot\\s+(?:about\\s+)?' + token + '\\s*,?\\s*but\\s+(?:about\\s+)?' + token,
].map(pattern => new RegExp(pattern, 'giu'));
const namedPhrase = /(?<![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])([\p{Script=Han}\p{Script=Katakana}ー]{1,14})[ \t]*で(?![すし])/gu;
const explicitPhrase = /(?:\b(?:about|in|at)\s+|(?:我[問问]|想[問问]|我指)的是\s*)([\p{Script=Han}\p{Script=Katakana}ー]{1,14})[ \t]*で/giu;

export const startsNewJapaneseQuestion = text => newTopic.test(text);

export function confirmedJapaneseText(problem) {
  const text = problem?.text;
  return problem?.confirmed === true && problem.origin === 'image' && typeof text === 'string' &&
    hira.test(text) && onlyJapanese.test(text) ? text : null;
}

function confirmedPlaceFrame(problem) {
  const original = confirmedJapaneseText(problem);
  const frames = particleFrames(original);
  return frames.length === 1 && frames[0].role === 'place' ? { ...frames[0], sentence: original } : null;
}

export function japanesePlaceExampleOptions(problem) {
  const frame = confirmedPlaceFrame(problem);
  if (!frame) return null;
  const place = frame.phrase.slice(0, -1);
  return { original: frame.sentence, place, choices: reviewedParticlePlaces.filter(word => word !== place) };
}

export function buildJapanesePlaceExample(problem, target) {
  const frame = confirmedPlaceFrame(problem);
  if (!frame || !reviewedParticlePlaces.includes(target)) return null;
  const place = frame.phrase.slice(0, -1);
  if (target === place) return null;
  const replacement = frame.sentence.replace(place, target);
  const [sample] = particleFrames(replacement);
  if (sample?.role !== 'place' || sample.phrase !== target + 'で') return null;
  return { type: 'source-particles', anchor: frame, samples: [{ ...sample, sentence: replacement }], relation: 'source-replacement' };
}

function uniqueTarget(pairs, from) {
  if (pairs.length !== 1 || placeSpelling(pairs[0][0]) !== from) return null;
  const target = placeSpelling(pairs[0][1]);
  if (target === from) return null;
  return reviewedParticlePlace.test(target) ? target : null;
}

function classifyEdit(question, substitutions) {
  const plain = question.replace(quotes, ' ');
  const retain = retainsPlace(question);
  const negated = substitutions.filter(match => chineseNegation.test(match[1]) ||
    beforeNegativeEdit.test(question.slice(0, match.index)) ||
    afterNegativeEdit.test(question.slice(match.index + match[0].length)));
  if (!retain && !negated.length) return 'replacement';
  if (substitutions.length > negated.length || reversal.test(plain)) return 'clarification';
  return 'original';
}

function targetsAnotherSentence(question, anchor) {
  const noun = anchor.phrase.slice(0, -1);
  const allowed = [noun, anchor.phrase, compact(anchor.sentence), 'で'];
  if ([...question.matchAll(quotes)].some(([, word]) => !allowed.includes(knownQuote(word)))) return true;
  const plain = question.replace(quotes, ' ');
  const named = [...plain.matchAll(namedPhrase)].map(([, word]) => placeSpelling(word));
  if (named.some(word => reviewedParticlePlace.test(word) && word !== noun)) return true;
  return [...plain.matchAll(explicitPhrase)].some(([, word]) => !/^助[詞词]$/u.test(word) && placeSpelling(word) !== noun);
}

export function japaneseImageParticleIntent(problem, value) {
  const original = confirmedJapaneseText(problem);
  const question = normalizeText(value);
  if (!original || newTopic.test(question) || !grammar.test(question) && !change.test(question) &&
      !retainsPlace(question) && !excludedObject.test(question)) return null;
  const tokens = [...question.matchAll(quotes)].map(([, part]) => part.trim());
  const substitutions = edits.flatMap(pattern => [...question.matchAll(pattern)]);
  const rest = substitutions.reduce((remaining, match) => remaining.replace(match[0], ' '), question);
  const quotedMarkers = [...rest.matchAll(quotes)].map(([, part]) => part.trim()).filter(part => /^[でにへをはのと]$/u.test(part));
  const spokenMarkers = [...rest.replace(quotes, ' ').matchAll(marker)].flatMap(([, bare, named, functionWord]) =>
    quotedMarkers.length && !named && !functionWord && /^[のはをと]$/u.test(bare ?? '') ? [] : [bare ?? named ?? functionWord]);
  const markers = new Set([
    ...quotedMarkers,
    ...spokenMarkers,
  ]);
  const editing = change.test(question);
  const asksParticle = markers.size || tokens.some(part => /^[でにへをはのと]$/u.test(part));
  const clarify = message => ({ type: 'clarify', message });
  const hasExclusion = excludedObject.test(rest);
  if (!asksParticle && !grammar.test(question) || !editing && !asksParticle && !/助[词詞]|particle|part[ií]cula|조사/iu.test(question)) return null;
  const anchor = confirmedPlaceFrame(problem);
  if (!anchor) return clarify(editing ? SOURCE_PATTERN : SOURCE_ROLE_UNCHECKED);
  if (choice.test(question)) return clarify(SOURCE_PATTERN);

  const noun = anchor.phrase.slice(0, -1);
  const useOriginal = () => ({ type: 'source-particles', anchor, samples: [anchor], relation: 'source-role' });
  if (hasExclusion) {
    const selections = objectSelections.flatMap(pattern => [...rest.matchAll(pattern)]);
    if (editing || selections.length !== 1 || !markers.has('で') || [...markers].some(particle => particle !== 'で')) {
      return clarify(SOURCE_NOT_BOUND);
    }
    const [selection, excluded, requested] = selections[0];
    const outside = rest.replace(selection, ' ');
    const anchors = [noun, anchor.phrase];
    return !anchors.includes(knownQuote(excluded)) && anchors.includes(knownQuote(requested)) &&
      !excludedObject.test(outside) && !targetsAnotherSentence(outside, anchor) ? useOriginal() : clarify(SOURCE_NOT_BOUND);
  }
  const intent = classifyEdit(question, substitutions);
  if (intent === 'clarification') return clarify(SOURCE_PATTERN);
  // A comparison with に can quote the original. It remains a question about its existing で.
  if (!editing && markers.size === 2 && markers.has('で') && markers.has('に') &&
      tokens.some(part => compact(part) === compact(original)) &&
      tokens.every(part => [noun, anchor.phrase, compact(original), 'で', 'に'].includes(knownQuote(part))) &&
      !targetsAnotherSentence(rest.replace(quotes, (all, part) => part.trim() === 'に' ? ' ' : all), anchor)) {
    return clarify(SOURCE_COMPARISON);
  }
  if ((intent === 'original' || !editing) && targetsAnotherSentence(rest, anchor)) return clarify(SOURCE_NOT_BOUND);
  if ([...markers].some(particle => particle !== 'で')) return clarify(SOURCE_PATTERN);
  if (intent === 'original') {
    if (substitutions.some(([, from]) => placeSpelling(from.replace(chineseNegation, '')) !== noun)) return clarify(SOURCE_NOT_BOUND);
    if (!markers.has('で') || !grammar.test(rest)) return clarify(SOURCE_WORD);
    return useOriginal();
  }
  if (!editing) {
    const references = tokens.some(part => [noun, anchor.phrase, compact(original)].includes(knownQuote(part))) ||
      new RegExp('(?<![\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}])' + anchor.phrase +
        '(?![\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}])', 'u').test(question);
    return references ? useOriginal() : clarify(SOURCE_WORD);
  }

  const pairs = substitutions.map(([, from, to]) => [from, to]);
  if (pairs.length !== 1) return clarify(SOURCE_WORD);
  const target = uniqueTarget(pairs, noun);
  const acceptedQuotes = [noun, target, anchor.phrase, compact(original), 'で'];
  if (!target || change.test(rest) || tokens.some(part => !acceptedQuotes.includes(knownQuote(part)))) return clarify(SOURCE_PATTERN);
  return clarify(SOURCE_MANUAL_EXAMPLE);
}
