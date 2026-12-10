import { attemptFeedback, block, clarifyBlock, verifiedBlocks } from '../i18n/lesson-blocks.mjs';
import { isShortWhy, source } from './common.mjs';
import { particleFrames } from './japanese-particle-context.mjs';
import { asksJapaneseTimeline, japaneseTimeline } from './japanese-timeline.mjs';
import { learnerAttempt } from './learner-attempt.mjs';

const quoting = /[「『“«]([^」』”»]{9,340})[」』”»]/gu;
const sourceQuotes = /「([^」]{4,340})」|『([^』]{4,340})』|“([^”]{4,340})”|«([^»]{4,340})»|"([^"]{4,340})"/gu;
const sourceLabel = /^\s*(?:[、,]\s*)?(?:(?:原文|本文|例文|学習文|文章|資料|お知らせ|文|sentence|example)\s*[a-z\d一二三ＡＢＣ]*\s*[:：]\s*)?/iu;
const japaneseSurface = /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Latin}ー々〆、，,・\d\s()-]+$/u;
const explicitSourceLabel = /^\s*(?:原文|本文|例文|学習文|文章|資料|お知らせ)\s*[:：]\s*/u;
const sentenceEnd = /(?:ます|ました|ません|ませんでした|です|でした|でしょう|ている|ていた|[うくぐすつぬぶむるただい])$/u;

function sourceSentence(value) {
  const sentence = value.replace(sourceLabel, '').trim();
  const body = sentence.replace(/[。.]$/u, '');
  return body.length >= 4 && /[\p{Script=Hiragana}]/u.test(body) &&
    japaneseSurface.test(body) && (sentenceEnd.test(body) || particleFrames(sentence).length) ? sentence : null;
}

export function orderedJapaneseSentences(value) {
  if (typeof value !== 'string' || value.length > 1_600) return [];
  const fragments = [...value.matchAll(sourceQuotes)].map(match => match.slice(1).find(Boolean))
    .flatMap(quote => quote.trim().match(/[^。！？!?\r\n]+[。！？!?]?/gu) ?? [])
    .map(sentence => sentence.trim())
    .filter(sentence => sentence.length >= 4 && /[\p{Script=Hiragana}]/u.test(sentence));
  if (fragments.length) return fragments;
  const lines = [];
  for (const match of value.matchAll(/[^。！？!?\r\n]+[。！？!?]?/gu)) {
    const sentence = sourceSentence(match[0]);
    if (!sentence) break;
    lines.push(sentence);
  }
  return lines;
}

const clauseBreak = /[。！？]/u;
const why = /どうして|なぜ|何故|为什么|為什麼|\bwhy\b/iu;
const evidence = /原文|本文|書いて|書かれ|根拠|明記|引用|文中|证据|證據|evidence|stated|exact words|文にあ|説明され/iu;
const roleQuestion = /助詞|助词|場所|手段|用法|作用|役割|働き|時刻|時間|理由|動作を説明|にもかか|particle|location|means|method|지점|장소|수단/iu;
const numbered = '(?:第)?[一二三四五六１２３４５６123456]';
const sentencePosition = '(?<sentence>(?:最初|最後)の一?文|' + numbered + '文目|' + numbered + '番目の文)';
const particlePosition = '(?<position>最初|最後|' + numbered + '(?:つ目|番目|番))';
const ordinalPattern = '(?:' + sentencePosition + '|' + particlePosition +
  ')\\s*(?:の|で|にある|に出てくる)?\\s*(?:助詞\\s*)?[「『“](?<particle>[でにへとをはがのも])[」』”]';
const ordinalParticle = new RegExp(ordinalPattern, 'gu');
const ordinalParts = new RegExp(ordinalPattern, 'u');
const mentionParticle = /(?:何を表|何の意味|どういう意味|意味|助[詞词]|役割|働き|使い方|修飾|かかりま|係る|particle|modif\w*)/iu;
const unspecifiedOrdinal = /(?:最初|最後|初め|(?:第)?[一二三１２３123](?:つ目|番目|番))(?:の|に(?:出て|出|現れ|来|く)る?)?\s*助[詞词]|第[一二三123](?:個|个|处|處)助[詞词]|\b(?:first|second|third|last)\s+(?:occurring\s+)?particle\b|처음\s+(?:나오는\s+)?조사|첫\s*번째\s*조사/iu;
const quoteCharacter = /[「『“][でにへと][」』”]/u;
const placeFragment = /([\p{Script=Han}\p{Script=Katakana}ー]{1,16}[でにへと])\s*の?\s*[「『“][でにへと][」』”]/gu;
const newText = /^\s*(?:(?:別の|新しい)(?:文|文章|本文|課題)(?:[：:]|を読み|に切り替|[。.!?\s]*$)|(?:new (?:text|passage|lesson)|another (?:passage|lesson|example))\b|另[开開]|另一[段篇][：:]|새 글)/iu;
const nominal = /(?:「|『|“|«)([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\dー]{1,16}[でにへと])(?:」|』|”|»)/gu;
const placeEnding = /(?:入口|出口|外|中|店|駅|会社|学校|公園|広場|図書館|博物館|美術館|水族館|体育館|映画館|工場|廊下|空港|部屋|教室|庭|家|うち|港|病院|道|バス停|ベンチ|プール)$/u;
const vehicleEnding = /(?:バス|電車|地下鉄|自転車|車|タクシー|飛行機|船)$/u;
const activeVerb = /会(?:う|い|った)|待(?:つ|ち|った)|[鳴泣]い|走|泳|遊|見|読|食べ|働|撮|休|勉強|座|買|話|見つけ|飲|拾/u;
const travelVerb = /(?:行|来|帰|向か|着|戻|入(?:る|り|った))/u;
const explicitLink = /^([^。、]{2,130}?)(ので|から|ため(?:に)?)[、,\s]+(.{3,130})$/u;
const possibleClause = /[とし]?思(?:う|った)|のかもしれ|かもしれ|たぶん|だろう|とは限ら/u;
const interrogativeText = /[。！？?]/u;
const timelineQuestion = /(?:先に.{0,20}(?:した|行った|起きた|どちら)|どちら.{0,20}先|順番|先后|先後|which .{0,22}first)/iu;
const later = /^(?:そのあと|その後|次に|それから)[、,\s]*/u;
const jaPerson = '[\\p{Script=Han}\\p{Script=Katakana}]{1,10}';
const hereQuestion = new RegExp('(' + jaPerson + ')に(?:い|居)たのは(' + jaPerson + ')(?:さん)?ですか', 'u');
const destinationQuestion = new RegExp('(' + jaPerson + ')[にへ]((?:行|来|帰|向か|着|戻)[^。！？]{0,5}?)のは', 'u');
const transportClaim = new RegExp('(' + jaPerson + ')[はが](?:[^。！？]{0,16}?)((?:バス|電車|地下鉄|自転車|車|タクシー|飛行機|船)で(?:来|行|帰))[^。！？]{0,18}(?:と書|と本文|と明記)', 'u');
const locationOnly = /(?:変えても|変わっても|場所が変わ|別の場所).{0,18}(?:「で」|『で』|でですか|でのまま)/u;

const refersToOriginal = /同じ(?:文|本文|文章)|(?:原文|本文|この文|あの文|その文|最初の文).{0,80}(?:から|では|で|に|の|中)|原文|本文|同[一篇段].{0,12}(?:文|段|句)|\b(?:same (?:text|passage|sentence)|(?:in|from) (?:the|this|that) (?:original|saved|earlier)?\s*(?:text|passage|sentence))\b|원문|같은 문장/iu;

function savedSource(input, { referring = false } = {}) {
  const matches = [...input.matchAll(quoting)].filter(([, value]) =>
    value.includes('。') && /[\p{Script=Hiragana}]/u.test(value));
  if (!matches.length) return null;
  const [match] = matches;
  const explicit = /(?:本文|原文|文章)\s*[:：]\s*$/u.test(input.slice(0, match.index));
  if (matches.length !== 1 && !explicit) return null;
  const material = match[1].trim();
  const question = input.slice(match.index + match[0].length).trim();
  const sentences = material.split(clauseBreak).filter(value => value.trim());
  if (!explicit && !referring && !(why.test(question) || evidence.test(question) || sentences.length > 1 &&
      (roleQuestion.test(question) || mentionParticle.test(question) || asksJapaneseTimeline(question) || /か[。？?]$/u.test(question)))) return null;
  return { material, question };
}

export function hasJapaneseSource(input) {
  return Boolean(savedSource(input) ?? sequentialSource(input));
}

// Source admission checks sentence boundaries, not which grammatical roles the
// tutor can prove. The exact user text remains the separately stored problem.
function sequentialSource(input) {
  const lines = orderedJapaneseSentences(input).filter(line => sourceSentence(line));
  if (lines.length < 2 && !(lines.length === 1 && explicitSourceLabel.test(input))) return null;
  let end = 0;
  for (const line of lines) {
    const offset = input.indexOf(line, end);
    if (offset < 0) return null;
    end = offset + line.length;
  }
  return { material: lines.join('\n'), question: input.slice(end).replace(/^[」』”»"\s]+/u, '') };
}

export function japaneseOriginalMaterial(input) {
  if (typeof input !== 'string') return null;
  const passage = savedSource(input)?.material;
  const lines = orderedJapaneseSentences(input);
  if (passage && lines.every(line => passage.includes(line))) return passage;
  return lines.length ? lines.join('\n') : passage ?? null;
}

export function japaneseOrdinalFollowUp(input, original, reviewedImage) {
  if (!isJapaneseOrdinalQuestion(input) && !unspecifiedOrdinal.test(input)) return null;
  const lines = orderedJapaneseSentences(original);
  const material = reviewedImage ?? (lines.length ? lines.join('\n') : savedSource(original, { referring: true })?.material);
  if (!material) return { type: 'japanese-supplied', ordinalMissing: true };
  const offered = orderedJapaneseSentences(input);
  return {
    type: 'japanese-supplied', material,
    competingSource: offered.some(sentence => !material.includes(sentence)),
  };
}

export function japaneseSourceFollowUp(input, original) {
  if (!original || newText.test(input)) return null;
  const record = savedSource(original, { referring: refersToOriginal.test(input) }) ?? sequentialSource(original);
  if (!record) return null;
  const nextPassage = sequentialSource(input);
  if (nextPassage && nextPassage.material !== record.material) return null;
  const entered = savedSource(input) ?? nextPassage;
  if (!entered || entered.material !== record.material && record.material.includes(entered.material)) {
    return { type: 'japanese-supplied', material: record.material };
  }
  return { type: 'japanese-supplied', material: record.material,
    competingSource: entered.material !== record.material, question: entered.question };
}

const copy = {
  hint: ['Find the action in the question. In the passage, check which clause says why it happened or which phrase tells where it took place.',
    'Busca la acción de la pregunta. Comprueba qué parte del texto explica el motivo o indica el lugar.',
    '先找问题问的动作。再从原文看哪一部分写了原因，或哪个短语说明地点。',
    '先找問題問的動作。再從原文看哪一部分寫了原因，或哪個短語說明地點。',
    '質問されている動作を探しましょう。本文のどの部分が理由や場所を示すか確かめます。',
    '질문에 나온 행동을 찾으세요. 원문에서 어느 부분이 이유나 장소를 알려 주는지 확인해요.'],
  reason: ['“{clause}” gives the reason for the action after it.',
    '«{clause}» explica la acción que viene después.',
    '「{clause}」说明后面那个动作的原因。',
    '「{clause}」說明後面那個動作的原因。',
    '「{clause}」は、後に続く行動の理由を表します。',
    '“{clause}”는 뒤에 나온 행동의 이유를 설명합니다.'],
  quoted: ['Text evidence: “{line}”', 'Evidencia: «{line}»', '原句：「{line}」', '原句：「{line}」', '本文の根拠：「{line}」', '원문 근거: “{line}”'],
  limits: ['This passage states one reason for the action in the quoted sentence. It does not explicitly give the additional reason or action you proposed.',
    'El texto indica un motivo para la acción citada. No da explícitamente el motivo o la acción adicional que propones.',
    '原文明确给出的是引句这个动作的原因。你补充的原因或另一个动作，文中没有明确建立同样的联系。',
    '原文明確給出的是引句這個動作的原因。你補充的原因或另一個動作，文中沒有明確建立同樣的連結。',
    '引用した文には、その動作の理由が書かれています。質問にある別の理由や動作とのつながりは明記されていません。',
    '인용한 문장에는 그 행동의 이유가 나와요. 질문에 덧붙인 이유나 다른 행동과의 관계는 명시되어 있지 않습니다.'],
  presence: ['“{phrase}” tells where someone or something is. Read に with the verb that says they are there.',
    '«{phrase}» indica dónde está alguien o algo. Lee に junto al verbo que señala su presencia.',
    '「{phrase}」说人或物在哪里。把 に 和表示存在的动词一起读。',
    '「{phrase}」說人或物在哪裡。把 に 和表示存在的動詞一起讀。',
    '「{phrase}」は人やものがいる場所です。「に」を存在を表す動詞と一緒に読みます。',
    '“{phrase}”는 사람이나 물건이 있는 곳을 알려 줍니다. に를 존재를 나타내는 동사와 함께 읽으세요.'],
  instrument: ['“{phrase}” names what the person uses to do the action.',
    '«{phrase}» nombra la herramienta que usa la persona para hacer la acción.',
    '「{phrase}」说的是做这个动作使用的工具。',
    '「{phrase}」說的是做這個動作使用的工具。',
    '「{phrase}」は、その動作に使う道具を表します。',
    '“{phrase}”는 그 행동에 쓰는 도구를 나타냅니다.'],
  uncertainReason: ['Which part of your rewording corresponds to this sentence? “{line}”',
    '¿Qué parte de tu versión corresponde a esta frase? «{line}»',
    '你的说法中，哪一部分对应这句原文？「{line}」', '你的說法中，哪一部分對應這句原文？「{line}」',
    '言い換えた文のどこが、本文の「{line}」に対応しますか。',
    '바꿔 쓴 문장에서 원문의 “{line}”에 해당하는 부분은 어디인가요?'],
  chooseOccurrence: ['Which occurrence do you mean? Quote the particle together with the word just before it.',
    '¿A cuál te refieres? Cita la partícula junto con la palabra anterior.',
    '你问的是哪一处？请把助词和它前面的词一起引出来。',
    '你問的是哪一處？請把助詞和它前面的詞一起引出來。',
    'どの箇所ですか。助詞の前の語も一緒に引用してください。',
    '어느 부분을 말하나요? 조사 바로 앞의 단어도 함께 인용해 주세요.'],
  same: ['That wording gives the same stated reason for this action.',
    'Esa redacción conserva el mismo motivo para esta acción.', '这种说法保留了原文写出的同一个原因。',
    '這種說法保留了原文寫出的同一個原因。', 'その言い方でも、この動作について同じ理由を表せます。', '그 표현도 이 행동의 같은 이유를 나타냅니다.'],
  location: ['“{phrase}” tells where the action from your text takes place. Here で marks the setting of the action.',
    '«{phrase}» dice dónde ocurre la acción de tu texto. Aquí で marca su lugar.',
    '「{phrase}」说明原文这个动作发生在哪里。这里的 で 标记动作场所。',
    '「{phrase}」說明原文這個動作發生在哪裡。這裡的 で 標記動作場所。',
    '「{phrase}」は本文の動作が行われる場所です。この「で」は動作の場所を示します。',
    '“{phrase}”는 원문의 행동이 일어나는 곳입니다. 여기서 で는 행동의 장소를 나타냅니다.'],
  vehicle: ['“{phrase}” tells how the person travels. Here で marks the means of transport.',
    '«{phrase}» indica cómo se desplaza la persona. Aquí で marca el medio de transporte.',
    '「{phrase}」说明人物怎样出行。这里的 で 标记交通方式。',
    '「{phrase}」說明人物怎麼出行。這裡的 で 標記交通方式。',
    '「{phrase}」は何に乗って移動するかを表します。この「で」は交通手段です。',
    '“{phrase}”는 무엇을 타고 이동하는지 알려 줍니다. 여기서 で는 교통수단을 나타냅니다.'],
  destination: ['“{phrase}” marks the destination of the movement in this sentence. The verb shows what place the person goes into or reaches.',
    '«{phrase}» indica el destino del movimiento. El verbo muestra a qué lugar entra o llega la persona.',
    '「{phrase}」标记原句中移动的目的地。动词说明人物进入或到达了哪个地方。',
    '「{phrase}」標記原句中移動的目的地。動詞說明人物進入或到達了哪個地方。',
    '「{phrase}」は本文の移動の行き先です。どこに入るか、どこに着くかを動詞と一緒に確かめます。',
    '“{phrase}”는 원문 속 이동의 목적지를 나타냅니다. 동사와 함께 어디로 들어가거나 도착하는지 알 수 있어요.'],
  companion: ['“{phrase}” identifies who took part in that action together. It gives a companion, so it does not state a reason for a separate action.',
    '«{phrase}» identifica con quién se realizó esa acción. Indica compañía y no explica el motivo de otra acción.',
    '「{phrase}」说明与谁一起做这个动作。它表示同伴，不能据此读成另一动作的原因。',
    '「{phrase}」說明與誰一起做這個動作。它表示同伴，不能據此讀成另一動作的原因。',
    '「{phrase}」は一緒に行動した相手を示します。別の動作の理由を述べる表現ではありません。',
    '“{phrase}”는 그 행동을 함께한 사람을 나타냅니다. 다른 행동의 이유를 말해 주는 표현은 아니에요.'],
  askOrdinal: ['For the position you mention, quote the exact particle, such as で or に, and one nearby word from your text.',
    'Para esa posición, cita la partícula exacta, como で o に, y una palabra cercana del texto.',
    '请从原文引用你说的那个助词（如 で 或 に），再抄一个旁边的词。',
    '請從原文引用你說的那個助詞（如 で 或 に），再抄一個旁邊的詞。',
    'その位置の助詞（例：で、に）と、本文のすぐ近くにある語を一つ引用してください。',
    '말한 위치의 조사(예: で, に)와 원문에서 가까이 있는 단어 하나를 인용해 주세요.'],
  competing: ['This lesson still has the saved passage. Ask about it here, or choose New topic to work from the other passage.',
    'Esta lección conserva el pasaje guardado. Pregunta por él aquí o selecciona un tema nuevo para trabajar con el otro.',
    '这节课仍保留着已确认的原文。可在这里继续问原文，或选「另开课题」再读新文章。',
    '這節課仍保留已確認的原文。可在這裡繼續問原文，或選「另開課題」再讀新文章。',
    'このレッスンでは、確認した本文を保持しています。別の本文を読むには新しいトピックを開いてください。',
    '이 수업의 확인된 원문을 유지했어요. 여기서 원문을 계속 질문하거나 새 주제를 열어 다른 글을 읽으세요.'],
  need: ['I’ve kept your Japanese text. Point to one phrase and its verb, or name the exact action whose reason you want to check.',
    'Conservo tu texto en japonés. Señala una expresión y su verbo, o la acción exacta cuyo motivo quieres comprobar.',
    '已保留你给的日语原文。请指出一个短语和对应动词，或说明想核对哪个动作的原因。',
    '已保留你給的日語原文。請指出一個短語和對應動詞，或說明想核對哪個動作的原因。',
    '入力した本文を保持しています。短い語句と対応する動詞、または理由を確かめたい動作を指定してください。',
    '입력한 일본어 원문을 유지했어요. 확인할 표현과 동사, 또는 이유를 물으려는 행동을 알려 주세요.'],
};

const exact = (type, field, value) => block(copy[type], { [field]: value }, [{ text: value, lang: 'ja' }]);
const justClause = text => text.replace(/[\s、，。！？?]+/gu, '').replace(/か$/u, '');

function linkedSentences(material) {
  return material.split(clauseBreak).map(text => text.trim()).filter(Boolean).flatMap(line => {
    const matching = explicitLink.exec(line);
    if (!matching || possibleClause.test(line) || (line.match(/(?:ので|から|ため(?:に)?)[、,\s]/gu) ?? []).length !== 1) return [];
    const [, reason, link, effect] = matching;
    // A dictionary-form verb before ために often describes a goal. This
    // deterministic reading only takes a recorded, completed cause.
    if (link.startsWith('ため') && !/(?:[っいんしきりちびみぎめねべえげけせてれぜで][ただ]|だった|でした|ました|なかった)$/u.test(reason)) return [];
    return [{ line, reason, link, effect }];
  });
}

function rolesInSourceLine(line) {
  const clause = line.trim().replace(/^(?:次に|そのあと|その後|それから)[、,\s]+/u, '');
  const roles = particleFrames(clause);
  if (roles.length) return roles;
  // Work on a bounded clause without the named subject. Exact quotes still
  // use the full source line with its subject and transition.
  return particleFrames(clause.replace(/^[\p{Script=Han}\p{Script=Katakana}]{1,10}[はが][、,\s]*/u, ''));
}

function explainRole(phrase, line, offset) {
  const tail = line.slice(offset + phrase.length).split(/ので|から|ため|[、，]/u)[0];
  const noun = phrase.slice(0, -1).trimEnd();
  const known = rolesInSourceLine(line).find(item => item.phrase === noun + phrase.at(-1));
  const checkedRole = known && ({ place: 'location', transport: 'vehicle', destination: 'destination', presence: 'presence', instrument: 'instrument' })[known.role];
  if (checkedRole) return [exact(checkedRole, 'phrase', phrase), exact('quoted', 'line', line)];
  let type;
  if (phrase.endsWith('で') && vehicleEnding.test(noun) && travelVerb.test(tail)) type = 'vehicle';
  if (phrase.endsWith('で') && placeEnding.test(noun) && activeVerb.test(tail)) type = 'location';
  if (phrase.endsWith('に') && placeEnding.test(noun) && travelVerb.test(tail)) type = 'destination';
  if (phrase.endsWith('と') && /友[だ達]ち?|友人|同僚|先生|家族|母|父|姉|弟|兄|妹/u.test(noun) && activeVerb.test(tail)) type = 'companion';
  return type ? [exact(type, 'phrase', phrase), exact('quoted', 'line', line)] : [];
}

export function isJapaneseOrdinalQuestion(text) {
  return ordinalParts.test(text) && (mentionParticle.test(text) || /(?:使う|使われる)(?:の)?はなぜ/u.test(text) ||
    /^(?:(?:では|それなら|じゃあ|(?:原文|本文|この文)の)[、,\s]*)?(?:は|について)?\s*(?:(?:何|どれ)?ですか)?[.。!?！？\s]*$/u.test(text.trim().replace(ordinalParts, '')));
}

function particleOccurrences(lines, particle) {
  return lines.flatMap(line => {
    const roles = rolesInSourceLine(line);
    return [...line.matchAll(new RegExp(particle, 'gu'))].flatMap(match => {
      const offset = match.index;
      if (particle === 'に' && line.startsWith('次に') && offset === 1) return [];
      if (particle === 'で' && /^(?:です(?:か|ね|よ|が)?|でした(?:か|ね|よ|が)?|でしょう)[、,\s]*$/u.test(line.slice(offset))) return [];
      const known = roles.find(frame =>
        frame.particle === particle && line.slice(0, offset).trimEnd().endsWith(frame.phrase.slice(0, -1)));
      const word = known?.phrase.slice(0, -1) ?? /[\p{Script=Han}\p{Script=Katakana}ー]{1,16}$/u.exec(line.slice(0, offset).trimEnd())?.[0];
      const start = word ? line.slice(0, offset).lastIndexOf(word) : -1;
      const phrase = start >= 0 ? line.slice(start, offset + particle.length) : null;
      return [phrase ? explainRole(phrase, line, start) : []];
    });
  });
}

const askedParticle = /[「『“](?<marker>[でにと]|ので|から|ため(?:に)?)[」』”]/gu;
const roleWording = /どこで.{0,10}(?:起き|行われ|した|する)|何で.{0,10}(?:来|行|移動|書)|どう(?:やって|違)|違い|(?:どこ|何).{0,9}(?:表|示)|理由|原因|reason|where|difference|what.{0,12}mean/iu;
const changesRole = /(?:変え|置き換|言い換|言いかえ|なら|もし|仮に|ではなく|じゃなく|と同じ|比べて別)|\b(?:replace|instead|suppose|what if|change)\b/iu;

function shortRole(query, material, links) {
  const requested = [...query.matchAll(askedParticle)].map(({ groups }) => groups.marker);
  if (!requested.length || requested.length > 2 || new Set(requested).size !== requested.length || !roleWording.test(query) && !mentionParticle.test(query) ||
      [...query.matchAll(nominal)].length || changesRole.test(query)) return null;
  const lines = material.split(/[。！？!?\r\n]+/u).map(line => line.trim()).filter(Boolean);
  const proof = requested.map(particle => {
    if (particle.length > 1) {
      const matches = links.filter(({ link }) => link === particle);
      return matches.length === 1 ? reasonParts(matches[0]) : [];
    }
    const occurrences = particleOccurrences(lines, particle);
    return occurrences.length === 1 ? occurrences[0] : [];
  });
  return proof.every(parts => parts.length) ? proof.flat() : [];
}

function reasonParts(link) {
  const clause = link.reason + link.link;
  return [exact('reason', 'clause', clause), exact('quoted', 'line', link.line)];
}

function ordinalRole(text, material) {
  if (!isJapaneseOrdinalQuestion(text)) return null;
  const targets = [...text.matchAll(ordinalParticle)];
  if (targets.length !== 1 || /ではなく|じゃなく|(?:も|とも)違|別の文|同じ使い方|同じ用法|と同じ/u.test(text) ||
      [...text.matchAll(nominal)].length) return [];
  const { particle, position, sentence } = targets[0].groups;
  const selection = sentence ?? position;
  const numeral = selection.normalize('NFKC').match(/[一二三四五六123456]/u)?.[0];
  const kanjiOrder = '一二三四五六';
  const index = selection.startsWith('最後') ? -1 : selection.startsWith('最初') ? 0 :
    kanjiOrder.includes(numeral) ? kanjiOrder.indexOf(numeral) : Number(numeral) - 1;
  const lines = material.split(/[。！？!?\r\n]+/u).map(line => line.trim()).filter(Boolean);
  const occurrences = particleOccurrences(sentence ? [lines.at(index)].filter(Boolean) : lines, particle);
  if (sentence) return occurrences.length === 1 ? occurrences[0] : [];
  const selected = occurrences.at(index);
  // An earlier unresolved occurrence means the numbered position is not proved.
  const prior = index < 0 ? occurrences.slice(0, -1) : occurrences.slice(0, index);
  return selected?.length && prior.every(parts => parts.length) ? selected : [];
}

function sourceRole(text, material) {
  if (!roleQuestion.test(text) && !mentionParticle.test(text)) return null;
  const requested = [...new Set([...text.matchAll(nominal), ...text.matchAll(placeFragment)].map(([, phrase]) => phrase))];
  if (!requested.length || requested.length > 2) return null;
  const results = requested.map(phrase => {
    const lines = material.split(clauseBreak).filter(line => line.includes(phrase));
    if (lines.length !== 1 || lines[0].split(phrase).length - 1 !== 1) return [];
    return explainRole(phrase, lines[0], lines[0].indexOf(phrase));
  });
  return results.every(list => list.length) ? results.flat() : [];
}

const additional = {
  order: ['Earlier · {first}. Then · {second}. The time marker connects the two events.',
    'Primero · {first}. Luego · {second}. La expresión temporal enlaza los dos hechos.',
    '先发生 · {first}。接着 · {second}。原文的时间词把两件事连起来。',
    '先發生 · {first}。接著 · {second}。原文的時間詞把兩件事連起來。',
    '先に · {first}。次に · {second}。時間を示すことばが二つをつなぎます。',
    '먼저 · {first}. 그다음 · {second}. 시간을 알려 주는 말이 두 사건을 연결합니다.'],
  actor: ['The source attributes this detail to {person}.', 'El texto atribuye ese detalle a {person}.',
    '这条线索在原文里是说 {person}。', '這條線索在原文裡是說 {person}。',
    '本文では、このことは {person} について述べています。', '본문에서 이 내용은 {person}에 해당합니다.'],
  noReason: ['This line gives a location. The passage does not state why the person was there.',
    'Esta línea da un lugar. El texto no explica por qué estaba allí.',
    '这句说明了地点。原文没有给出这个人为什么在那里。', '這句說明了地點。原文沒有給出這個人為什麼在那裡。',
    'この文にあるのは場所です。なぜそこにいたかは本文に書かれていません。',
    '이 문장은 장소를 말합니다. 그 사람이 왜 그곳에 있었는지는 본문에 없습니다.'],
  sameParticle: ['For the same action at a different location, で can still mark where it happens. The original sentence stays as written.',
    'Para la misma acción en otro lugar, で sigue indicando dónde ocurre. La oración original se conserva.',
    '若动作不变，只换发生地点，仍可用「で」标出地点。原句保留。',
    '若動作不變，只換發生地點，仍可用「で」標出地點。原句保留。',
    '同じ動作を別の場所でする場合も、場所には「で」が使えます。元の文はそのままです。',
    '같은 행동을 다른 장소에서 한다면 위치를 표시할 때 여전히 で를 쓸 수 있어요. 원래 문장은 그대로입니다.'],
  localLink: ['Read this phrase with the verb in its own sentence. The passage does not link it to the action in the other sentence.',
    'Lee esa expresión con el verbo de su oración. El texto no la vincula con la acción de la otra oración.',
    '这个短语要与所在句的动词连起来读。原文没有把它连到另一句的动作。',
    '這個短語要與所在句的動詞連起來讀。原文沒有把它連到另一句的動作。',
    'この表現は同じ文の動詞と読みます。別の文の動作にかかるとは本文に書かれていません。',
    '이 표현은 같은 문장의 동사와 연결하세요. 다른 문장의 행동과 연결된다는 말은 본문에 없어요.'],
};

function sourceDetails(query, material, links) {
  const lines = material.split(clauseBreak).map(value => value.trim()).filter(Boolean);
  if (timelineQuestion.test(query)) {
    const indices = lines.flatMap((line, i) => i > 0 && later.test(line) ? [i] : []);
    if (indices.length === 1) {
      const second = lines[indices[0]], first = lines[indices[0] - 1];
      return [block(additional.order, { first, second }, [{ text: first, lang: 'ja' }, { text: second, lang: 'ja' }])];
    }
  }
  const where = hereQuestion.exec(query), ride = transportClaim.exec(query), to = destinationQuestion.exec(query);
  if (where || ride || to) {
    const matches = lines.filter(line => where ? line.includes(where[1] + 'に') && /に(?:い|居)ま(?:した|す)/u.test(line)
      : ride ? line.includes(ride[2]) : ['に', 'へ'].some(particle => line.includes(to[1] + particle + to[2][0])));
    const name = matches.length === 1 && /^([\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}]{1,10})[はが]/u.exec(matches[0])?.[1];
    if (name) return [block(additional.actor, { person: name }, [{ text: name, lang: 'ja' }]), exact('quoted', 'line', matches[0])];
  }
  if (evidence.test(query) && /理由/u.test(query) && !links.some(({ effect }) => query.includes(effect.slice(0, 4)))) {
    const places = lines.filter(line => /^([\p{Script=Han}\p{Script=Katakana}]{1,10})[はが].+に(?:い|居)ま(?:した|す)$/u.test(line));
    const linked = places.filter(line => {
      const [name, location] = line.split(/[はがに]/u);
      return query.includes(name) && query.includes(location);
    });
    if (linked.length === 1 && !links.length) return [block(additional.noReason), exact('quoted', 'line', linked[0])];
  }
  if (locationOnly.test(query) && !/(?:移動|到着|来る|行く|住む|いる|存在)/u.test(query)) {
    const original = lines.find(line => /(?:駅|学校|図書館|部屋|公園|店)で/u.test(line) && /待|読|勉強|遊|走|買/u.test(line));
    if (original) return [block(additional.sameParticle), exact('quoted', 'line', original)];
  }
  return null;
}

const noticeNoun = '[\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\d々ー]{1,22}';
const noticeEvent = new RegExp('^(?<name>' + noticeNoun + ')(?:は|が)(?<value>' + noticeNoun + ')で(?:行います|行われます|開かれます)[。.]?$', 'u');
const noticeClosed = new RegExp('^(?:[^。]{1,65}(?:ため|ので)[、,\\s]*|[^。]{1,65}?[、,]|[^。は]{1,28}(?:曜日|今日|明日|時)は)?(?<value>' + noticeNoun + ')(?:が|は)(?:使えません|使用できません|利用できません)[。.]?$', 'u');
const noticeUse = new RegExp('^(?<name>' + noticeNoun + 'を(?:返す|受け取る|出す|提出する))(?:人|方)は(?<value>' +
  noticeNoun + ')を(?:使って|利用して)ください[。.]?$', 'u');
const venueQuery = /どこ(?:の|で(?:行|開|あり|ある|あっ)|ですか)|場所は/u;
const unusableQuery = /(?:使えない|使用できない|利用できない).{0,12}(?:どこ|何)|(?:どこ|何).{0,9}(?:使えない|使用できない|利用できない)/u;
const useQuery = /(?:どこ|何)(?:を|に|で)(?:使|入|返)|どこへ行|(?:箱|場所)(?:は|を)(?:どこ|何)/u;
const readingNotice = {
  value: ['The notice specifies 「{value}」 for this part of the question.',
    'El aviso especifica 「{value}」 para esta parte de la pregunta.',
    '这一问在通知中对应「{value}」。', '這一問在通知中對應「{value}」。',
    'この問いに対応する記載は「{value}」です。', '이 질문에 해당하는 안내문 내용은 「{value}」예요.'],
  role: ['The two lines describe different actions. Look at what each clause says to do and where.',
    'Las dos líneas describen acciones distintas. Fíjate en qué se hace en cada una y dónde.',
    '这两句分别说了两件事。对照每句的动作和地点。',
    '這兩句分別說了兩件事。對照每句的動作和地點。',
    '二つの文は別の行動について書いています。それぞれの動作と場所を比べましょう。',
    '두 문장은 서로 다른 행동을 설명해요. 각각 어떤 행동을 어디서 하는지 비교하세요.'],
};

function noticeSlots(material) {
  const chunks = orderedJapaneseSentences(material);
  const unique = pattern => chunks.flatMap(line => {
    const fields = pattern.exec(line)?.groups;
    return fields ? [{ ...fields, line }] : [];
  });
  return { events: unique(noticeEvent), closed: unique(noticeClosed), uses: unique(noticeUse) };
}

export function japaneseNoticeAttempt(text, original) {
  const record = savedSource(original, { referring: true });
  const attempt = learnerAttempt(text);
  if (!record || !attempt?.review || attempt.unclear) return null;
  const { events, uses } = noticeSlots(record.material);
  const event = events.length === 1 && events[0];
  const use = uses.length === 1 && uses[0];
  if (!event || !use || !attempt.claim.includes(event.name) || !/[思考](?:い|っ|え)/u.test(attempt.claim) ||
      !attempt.claim.includes(use.value.split('の')[0] + 'で')) return null;
  return { type: 'japanese-supplied', material: record.material, noticeAttempt: true, attempt };
}

function readSuppliedNotice(query, material, isAttempt) {
  const { events, closed, uses } = noticeSlots(material);
  const found = [];
  if (isAttempt && events.length === 1 && uses.length === 1) {
    return [block(readingNotice.role), exact('quoted', 'line', events[0].line), exact('quoted', 'line', uses[0].line)];
  }
  if (unusableQuery.test(query) && closed.length === 1) found.push(closed[0]);
  if (venueQuery.test(query)) {
    const named = events.filter(event => query.includes(event.name));
    if (named.length === 1) found.push(named[0]);
  }
  if (useQuery.test(query)) {
    const named = uses.filter(use => {
      const [object, action] = use.name.split('を');
      return query.includes(object) && query.includes(action);
    });
    if (named.length === 1) found.push(named[0]);
  }
  if (found.length !== 1) return null;
  const { value, line } = found[0];
  return [block(readingNotice.value, { value }, [{ text: '「' + value + '」', lang: 'ja' }]), exact('quoted', 'line', line)];
}

export function japaneseSourceReading(text, context, intent) {
  const grounding = intent ?? japaneseOrdinalFollowUp(text, text);
  if (grounding?.ordinalMissing) return clarifyBlock(block(copy.askOrdinal));
  const anchored = grounding?.type === 'japanese-supplied' ? grounding.material : null;
  const entered = anchored ? null : savedSource(text) ?? sequentialSource(text);
  const material = entered?.material ?? anchored;
  if (!material) return null;
  if (grounding?.competingSource) return clarifyBlock(block(copy.competing));
  const query = entered?.question ?? grounding?.question ?? text;
  const notice = readSuppliedNotice(query, material, grounding?.noticeAttempt);
  if (notice?.length) {
    const [explanation, ...quotes] = notice;
    const reference = source('japanese.reading.supplied-clause', '根据提供的通知定位动作与地点');
    return grounding?.noticeAttempt ? attemptFeedback(block(copy.hint), explanation, quotes, reference)
      : verifiedBlocks(block(copy.hint), explanation, quotes, { sources: [reference] });
  }
  const ordinal = ordinalRole(query, material);
  const needsParticle = unspecifiedOrdinal.test(query);
  if (needsParticle || ordinal && !ordinal.length) {
    const open = block(needsParticle ? copy.askOrdinal : copy.need);
    const known = sourceRole(query, material);
    if (!known?.length) return clarifyBlock(open);
    const [first, ...more] = known;
    const answered = known.length / 2;
    return verifiedBlocks(block(copy.hint), first, [...more, open], {
      coaching: true, coverage: { status: 'partial', answered, total: answered + 1 },
      sources: [source('japanese.reading.supplied-clause', '使用你提供的原文核对助词')],
    });
  }
  const period = japaneseTimeline(material, query, entered ? null : context?.sourceTimeline);
  if (period?.clarification) return period.clarification;
  if (period?.parts.length) {
    return verifiedBlocks(block(copy.hint), period.parts[0], period.parts.slice(1), {
      context: { sourceTimeline: { material, lines: period.lines } },
      sources: [source('japanese.reading.supplied-clause', '使用你提供的原文核对先后')],
    });
  }
  const links = linkedSentences(material);
  const memory = !entered && context?.sourceReason;
  const remembered = memory && links.find(({ line, reason, effect }) =>
    line === memory.line && reason === memory.reason && effect === memory.effect);
  const role = ordinal ?? sourceDetails(query, material, links) ?? sourceRole(query, material) ??
    shortRole(query, material, links);
  if (role && !role.length) return clarifyBlock(block(copy.chooseOccurrence));
  if (role?.length && /(?:にもかか|他の文)/u.test(query)) role.push(block(additional.localLink));
  let parts = role;
  let known = remembered || null;
  if (!role && why.test(query)) {
    const boundary = query.search(why);
    const who = /([\p{Script=Han}\p{Script=Katakana}]{1,8})は\s*$/u.exec(query.slice(0, boundary))?.[1];
    const after = justClause(query.slice(boundary).replace(why, '').split(interrogativeText)[0]);
    const suitable = links.filter(({ effect }) => justClause(effect).endsWith(after) && after.length >= 3 &&
      (!who || effect.startsWith(who + 'は') || effect.startsWith(who + 'が')));
    if (suitable.length === 1) {
      known = suitable[0];
      parts = reasonParts(known);
    }
  }
  if (!role && !parts && known && (evidence.test(query) || isShortWhy(query))) {
    const proposal = /[「『“«]([^」』”»]{2,80})[」』”»]/u.exec(query)?.[1];
    const checkMore = /(?:も|とも).{0,30}(?:書|本文)|と(?:も)?(?:本文に)?書いて|別の理由|other reason|because/iu.test(query);
    const normalized = proposal && justClause(proposal).replace(/(?:から|ので|ため(?:に)?)$/u, '');
    const same = normalized && normalized === justClause(known.reason);
    if (checkMore && proposal && !same && /言い換|言いかえ|つまり|同じ意味|同義|paraphras/iu.test(query)) {
      return clarifyBlock(exact('uncertainReason', 'line', known.line));
    }
    parts = reasonParts(known);
    if (checkMore) return attemptFeedback(block(copy.hint), block(same ? copy.same : copy.limits), parts,
      source('japanese.reading.supplied-clause', '使用你提供的日语原文核对'));
  }
  if (!parts?.length) return clarifyBlock(block(copy.need));
  return verifiedBlocks(block(copy.hint), parts[0], parts.slice(1), {
    context: { sourceReason: known },
    sources: [source('japanese.reading.supplied-clause', '使用你提供的日语原文核对')],
  });
}
