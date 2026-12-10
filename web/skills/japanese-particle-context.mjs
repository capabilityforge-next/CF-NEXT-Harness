import { normalizeText } from './common.mjs';

export const PARTICLE_SAMPLE = '请写出带动词的日语短句。我会先核对「に」是不是目的地，或「で」表示动作场所还是交通方式。';
export const PARTICLE_CONTRAST = '请只写要比较的一到两个短句，并指出要问的「に」或「で」。当前学习句保留。';
export const ABSENT_PARTICLE = '这个助词没有出现在当前句子中。请核对你想问的助词，或给出包含它的另一个短句。';

const places = '図書館|学校|大学|公園|会社|駅|うち|家|教室|体育館|食堂|カフェ|店|市役所|郵便局|病院|映画館|コンビニ|博物館|美術館|空港|港|広場|プール|パン屋|本屋|書店|薬局|八百屋|花屋|喫茶店|スーパー|会議室|工場|歯医者|ホテル|市民センター|バス停|海辺|山|海';
export const reviewedParticlePlaces = Object.freeze(places.split('|'));
export const reviewedParticlePlace = new RegExp('^(?:' + places + ')$', 'u');
const vehicles = 'バス|電車|地下鉄|自転車|車|タクシー|新幹線|飛行機|船';
const isVehicle = new RegExp('^(?:' + vehicles + ')$', 'u');
const writingTools = '鉛筆|えんぴつ|ペン|ボールペン|万年筆';
const isWritingTool = new RegExp('^(?:' + writingTools + ')$', 'u');
const nouns = '新聞|本|雑誌|絵本|小説|教科書|記事|手紙|日記|メモ|お茶|水|映画|写真|電車|バス|日本語|英語|漢字|宿題|音楽|パン|薬|切符|チケット|魚|昼ご飯|昼食|コーヒー|弁当|資料|ノート|地図|野菜|果物|花|牛乳|卵|お菓子|服|靴|文房具';
const polite = '(?:ます|ました|ません|ませんでした|ています)';
const transitive = '(?:読む|読んだ|読み' + polite + '|書く|書いた|書き' + polite + '|飲む|飲んだ|飲み' + polite
  + '|見る|見た|見' + polite + '|撮る|撮った|撮り' + polite + '|待つ|待った|待ち' + polite
  + '|聞く|聞いた|聞き' + polite + '|話す|話した|話し' + polite
  + '|買う|買った|買い' + polite + '|食べる|食べた|食べ' + polite + '|探す|探した|探し' + polite + ')';
const writingActivity = '(?:(?:' + nouns + ')\\s*を\\s*)?(?:書く|書いた|書き' + polite + ')';
const activity = '(?:(?:' + nouns + ')\\s*を\\s*' + transitive
  + '|(?:本|絵本|ノート|教科書|雑誌|資料|地図)\\s*を\\s*(?:開く|開いた|開き' + polite + '|閉じる|閉じた|閉じ' + polite + ')'
  + '|(?:日本語|英語|漢字)\\s*を\\s*勉強(?:し' + polite + '|する|した)'
  + '|(?:勉強|仕事|運動|練習|読書|食事|会話|散歩|買い物|会議|昼寝|休憩)(?:\\s*を\\s*)?(?:し' + polite + '|する|した)|(?:遊び|会い|走り|泳ぎ|働き|休み)' + polite
  + '|(?:遊んで|会って|走って|泳いで|働いて|休んで)います|遊ぶ|遊んだ|会う|会った|走る|走った|泳ぐ|泳いだ|働く|働いた|休む|休んだ)';
const movement = '(?:行き' + polite + '|来' + polite + '|帰り' + polite + '|向かい' + polite + '|着き' + polite + '|戻り' + polite + '|到着し' + polite
  + '|行く|行った|来る|来た|帰る|帰った|向かう|向かった|着く|着いた|戻る|戻った|到着する|到着した)';
const existence = '(?:い' + polite + '|あり' + polite + '|いる|いた|ある|あった)';
const motionEnd = new RegExp('^' + movement + '$', 'u');
const placeEnd = new RegExp('^' + activity + '$', 'u');
const existenceEnd = new RegExp('^' + existence + '$', 'u');
const entities = '私|わたし|僕|友だち|学生|先生|子ども|子供|お客さん|父|母|弟|姉|犬|猫|鳥|本|かばん|机|自転車|車';
const entityPhrase = '(?:(?:' + entities + ')\\s*[はが][、,\\s]*)?';
const prefix = '(?:(?:毎朝|毎日|昨日|今朝|今日|午後|朝|きのう|けさ|きょう|明日|あした|先週|夏休み)は?[、,\\s]*)?' + entityPhrase + '(?:[一二三四五六七八九十\\d]+時(?:半)?に\\s*)?';
const core = prefix + '(' + places + '|' + vehicles + '|' + writingTools + ')\\s*([でにへ])\\s*(?:((' + places + ')\\s*([にへ]))\\s*)?' + entityPhrase + '(' + activity + '|' + movement + '|' + existence + '|' + writingActivity + ')';
const fullSentence = new RegExp('^' + core + '[ \\t]*[。.]?$', 'u');
const ja = '[\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Han}ー]';
const inline = new RegExp('(?<!' + ja + ')(' + core + ')(?=$|(?!' + ja + ')|(?:とき|時|場合|の|と(?:は|どう)|なら|では|って))', 'gu');
const fragment = new RegExp('(?:' + places + '|' + vehicles + '|' + writingTools + ')\\s*[にでへ]', 'u');
const links = /(?:同じ(?:使い方|用法|意味)?|どう違|何が違|違い|それと|この(?:使い方|場合)|(?:使用|用法|作用|区[别別]|[還还]是|一[样樣]|怎[么麼]用)|같은\s*(?:쓰임|용법)|차이|역할|\b(?:same (?:use|way|role)|different|difference|contrast|compare|what about|what does|which role|why use|diferencia|mismo uso|qué (?:indica|significa))\b)/iu;
const question = /[?？]\s*$|どう(?:使|いう)|何を(?:表|示)し|何の(?:意味|役割)|どんな使い方|でしょうか|(?:場合は|ときは|時は|なら|の[にで]は)[。.]?$/iu;
const quotes = /[「『“‘"«]([^」』”’"»\n]{1,146})[」』”’"»]/gu;

export function particleFrames(value) {
  const sentence = normalizeText(value);
  if (sentence.length > 146) return [];
  const match = fullSentence.exec(sentence);
  if (!match) return [];
  const [, noun, particle, destination, endpoint, endpointParticle, predicate] = match;
  const verb = predicate.replace(/\s+/gu, '');
  const frame = (role, term, marker) => ({ role, phrase: term + marker, particle: marker, sentence });
  const heading = !/^(?:着|到着)/u.test(verb);
  if (isVehicle.test(noun)) {
    if (particle !== 'で' || !motionEnd.test(verb)) return [];
    if (endpointParticle === 'へ' && !heading) return [];
    return [frame('transport', noun, particle), ...(destination
      ? [frame(endpointParticle === 'へ' ? 'direction' : 'destination', endpoint, endpointParticle)] : [])];
  }
  if (isWritingTool.test(noun)) {
    return !destination && particle === 'で' && new RegExp('^' + writingActivity + '$', 'u').test(verb)
      ? [frame('instrument', noun, particle)] : [];
  }
  if (destination) return [];
  if (particle === 'で' && placeEnd.test(verb)) return [frame('place', noun, particle)];
  if (particle === 'に' && motionEnd.test(verb)) return [frame('destination', noun, particle)];
  if (particle === 'へ' && heading && motionEnd.test(verb)) return [frame('direction', noun, particle)];
  if (particle === 'に' && existenceEnd.test(verb)) return [frame('presence', noun, particle)];
  return [];
}

function quotedFrames(text) {
  const sentences = [...text.matchAll(quotes)].map(([, value]) => value.trim())
    .filter(value => value.length >= 3 && /[でにへ]/u.test(value) && /[\p{Script=Han}\p{Script=Katakana}]/u.test(value));
  if (!sentences.length) return null;
  const readings = sentences.map(particleFrames);
  return readings.some(list => !list.length) ? [] : readings.flat();
}

export function initialParticleFrames(value) {
  const text = normalizeText(value);
  const readings = quotedFrames(text);
  if (readings !== null) return readings;
  return [...text.matchAll(inline)].flatMap(([, match]) => particleFrames(match));
}

/** Interpret one or two grounded clauses against the active particles lesson. */
export function particleIntent(value, anchor, named) {
  const text = normalizeText(value);
  const quoted = quotedFrames(text);
  const unquoted = text.replace(quotes, ' ')
    .replace(/^(?:じゃあ|では|今度は|もし|それなら)[、,\s]*/u, '');
  const input = quoted ?? [...unquoted.matchAll(inline)].flatMap(([, match]) => particleFrames(match));
  const asking = links.test(text) || question.test(text);
  const standalone = quoted !== null && !unquoted.trim() || particleFrames(unquoted).length > 0;
  if ((!asking && !standalone) || quoted === null && !input.length && !fragment.test(text)) return null;
  const bare = sentence => sentence.replace(/[。.]\s*$/u, '');
  if (input.length === 1 && bare(input[0].sentence) === bare(anchor.sentence)) return null;
  const sentences = new Set(input.map(({ sentence }) => sentence));
  const selected = named.length ? input.filter(({ particle }) => named.includes(particle)) : input;
  if (!selected.length) {
    if (!sentences.size && named.some(marker => marker === anchor.particle) && asking && !fragment.test(text)) {
      return { type: 'particles', anchor, samples: [anchor] };
    }
    const absent = sentences.size && named.length && named.every(particle => [...sentences].every(sentence => !sentence.includes(particle)));
    return { type: 'clarify', message: absent ? ABSENT_PARTICLE : PARTICLE_SAMPLE };
  }
  if (sentences.size > 2 || selected.length > 4) return { type: 'clarify', message: PARTICLE_CONTRAST };
  return { type: 'particles', anchor, samples: selected };
}
