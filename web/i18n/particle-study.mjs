import { markLessonQuotes } from './learning-turn-format.mjs';

const languages = ['en', 'es', 'zh-Hans', 'zh-Hant', 'ja', 'ko'];
const replacement = [
  'Yes. 「{old}」 becomes 「{new}」 and で stays. The verb is the same, so the phrase still says where the activity happens.',
  'Sí. 「{old}」 pasa a ser 「{new}」 y se conserva で. El verbo sigue siendo el mismo, así que la frase todavía indica dónde ocurre la acción.',
  '可以。「{old}」换成「{new}」，仍用「で」。动词不变，这个短语仍表示动作发生的地点。',
  '可以。「{old}」換成「{new}」，仍用「で」。動詞不變，這個短語仍表示動作發生的地點。',
  'はい。「{old}」が「{new}」に変わっても「で」を使います。動詞が同じなので、動作の場所を表す役割は変わりません。',
  '네. 「{old}」가 「{new}」로 바뀌어도 「で」를 써요. 동사가 같으므로 동작이 일어나는 장소를 나타내는 역할은 그대로예요.',
];
const sourceHint = [
  'Find the verb in the confirmed sentence. Is its action still the same with the new place?',
  'Busca el verbo en la frase confirmada. ¿Sigue siendo la misma acción con el nuevo lugar?',
  '找出已确认原句的动词。换了地点后，做的还是同一个动作吗？',
  '找出已確認原句的動詞。換了地點後，做的還是同一個動作嗎？',
  '確認した文の動詞を見つけましょう。場所を変えても、動作は同じでしょうか。',
  '확인한 원문에서 동사를 찾아보세요. 장소를 바꾸어도 동작은 같은가요?',
];
const copy = {
  singleHint: [
    'Find the verb. What does the noun before the particle tell you about that action?',
    'Busca el verbo. ¿Qué indica sobre la acción el sustantivo que va antes de la partícula?',
    '先找出动词。助词前的名词为这个动作补充了什么信息？',
    '先找出動詞。助詞前的名詞為這個動作補充了什麼資訊？',
    '動詞を見つけましょう。助詞の前の名詞は、動作についてどんな情報を伝えていますか。',
    '먼저 동사를 찾으세요. 조사 앞 명사는 동작에 어떤 정보를 덧붙이나요?',
  ],
  place: [
    '「{phrase}」 marks where the activity happens. Look at what the verb says someone does there.',
    '「{phrase}」 indica dónde tiene lugar la actividad. Fíjate en lo que la persona hace allí según el verbo.',
    '「{phrase}」标记动作发生的地点。看动词说的是在那里做什么。',
    '「{phrase}」標記動作發生的地點。看動詞說的是在那裡做什麼。',
    '「{phrase}」の「で」は動作の場所を示します。そこで何をするのか、後ろの動詞を見ましょう。',
    '「{phrase}」의 「で」는 동작이 일어나는 장소를 나타내요. 그곳에서 무엇을 하는지 뒤의 동사를 보세요.',
  ],
  destination: [
    '「{phrase}」 marks the destination of the movement. Look at where the verb says someone is going.',
    '「{phrase}」 indica el destino del desplazamiento. Fíjate en adónde se dirige la persona según el verbo.',
    '「{phrase}」标记移动的目的地。看动词说的是要去哪里。',
    '「{phrase}」標記移動的目的地。看動詞說的是要去哪裡。',
    '「{phrase}」の「{particle}」は移動の行き先を示します。動詞が表す移動は、どこに向かうでしょうか。',
    '「{phrase}」의 「{particle}」는 이동하는 곳을 나타내요. 동사가 가리키는 이동이 어디를 향하는지 보세요.',
  ],
  direction: [
    '「{phrase}」 indicates the direction of travel. With a verb such as “go”, に can indicate a destination. へ puts the emphasis on heading that way.',
    '「{phrase}」 indica la dirección. Con un verbo como «ir», に puede señalar el destino. へ destaca el rumbo.',
    '「{phrase}」标记前往的方向。与「去」这样的动词搭配，に 可以标目的地，へ 强调朝那个方向。',
    '「{phrase}」標記前往的方向。與「去」這樣的動詞搭配，に 可以標目的地，へ 強調朝那個方向。',
    '「{phrase}」の「へ」は向かう方向を示します。「行く」などでは「に」で到達点を、「へ」で方向を表せます。',
    '「{phrase}」의 「へ」는 이동 방향을 나타내요. 가는 동작에서는 「に」로 목적지를, 「へ」로 방향을 나타낼 수 있어요.',
  ],
  transport: [
    '「{phrase}」 marks the means of transport. It tells you how the person travels.',
    '「{phrase}」 indica el medio de transporte. Dice cómo viaja la persona.',
    '「{phrase}」标记交通方式，说明人用什么交通工具出行。',
    '「{phrase}」標記交通方式，說明人搭什麼交通工具出行。',
    '「{phrase}」の「で」は交通手段を示します。何に乗って移動するかを表します。',
    '「{phrase}」의 「で」는 교통수단을 나타내요. 무엇을 타고 이동하는지 알려 줘요.',
  ],
  instrument: [
    '「{phrase}」 marks the tool the person uses to write.',
    '「{phrase}」 indica la herramienta que se utiliza para escribir.',
    '「{phrase}」说明用什么工具写字。', '「{phrase}」說明用什麼工具寫字。',
    '「{phrase}」の「で」は、書くときに使う道具を示します。',
    '「{phrase}」의 「で」는 글을 쓸 때 쓰는 도구를 나타내요.',
  ],
  presence: [
    '「{phrase}」 marks the place where someone or something is. The verb says what is there.',
    '「{phrase}」 indica el lugar en el que está alguien o algo. El verbo te ayuda a ver quién o qué está allí.',
    '「{phrase}」标记人或物所在的位置。动词说的是存在于那里。',
    '「{phrase}」標記人或物所在的位置。動詞說的是存在於那裡。',
    '「{phrase}」の「に」は、人や物がいる・ある場所を示します。動詞で何がそこにあるかを確かめましょう。',
    '「{phrase}」의 「に」는 사람이나 물건이 있는 위치를 나타내요. 무엇이 있는지는 동사를 보고 확인하세요.',
  ],
  hint: [
    'Read the verbs in both sentences first. Ask what the noun before the particle tells you about each verb.',
    'Lee primero los verbos de ambas oraciones. Pregúntate qué indica sobre cada verbo el sustantivo que va antes de la partícula.',
    '先看两句话的动词。再想想助词前的名词和动词有什么关系。',
    '先看兩句話的動詞。再想想助詞前的名詞和動詞有什麼關係。',
    'まず二つの文の動詞を見ましょう。助詞の前の名詞は、その動詞にどんな情報を加えていますか。',
    '먼저 두 문장의 동사를 보세요. 조사의 앞에 있는 명사가 동사에 어떤 정보를 더하는지 생각해 보세요.',
  ],
};

function usable(frame) {
  return ['place', 'destination', 'direction', 'transport', 'presence', 'instrument'].includes(frame?.role) &&
    typeof frame?.phrase === 'string' && /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]{2,14}$/u.test(frame.phrase) &&
    typeof frame.sentence === 'string' && frame.sentence.length <= 160;
}

export function particleStudyParts(study, language, phase) {
  const { anchor, samples } = study ?? {};
  if (!usable(anchor) || !Array.isArray(samples) || !samples.length || samples.length > 4 || !samples.every(usable)) return [];
  const index = Math.max(0, languages.indexOf(language));
  const source = study.relation === 'source-replacement' || study.relation === 'source-role';
  const frames = source ? [anchor, ...samples] : [...samples, anchor];
  const sentences = [...new Set(frames.map(({ sentence }) => sentence))].map(text => ({ text, lang: 'ja' }));
  if (phase === 'hint') {
    if (source) return [{ text: sourceHint[index], lang: language }, sentences[0]];
    return [{ text: copy[sentences.length === 1 ? 'singleHint' : 'hint'][index], lang: language }, ...sentences];
  }
  if (study.relation === 'source-replacement') {
    const sample = samples[0];
    const text = replacement[index].replace('{old}', anchor.phrase).replace('{new}', sample.phrase);
    const marked = markLessonQuotes(text, language, 'ja', word => [anchor.phrase, sample.phrase, 'で'].includes(word));
    return [typeof marked === 'string' ? { text, lang: language } : marked, ...sentences];
  }
  const seen = new Set();
  const readings = [];
  for (const { role, phrase, particle } of frames) {
    const key = role + ':' + phrase;
    if (seen.has(key)) continue;
    seen.add(key);
    const text = copy[role][index].replace('{phrase}', phrase).replace('{particle}', particle ?? phrase.at(-1));
    const marked = markLessonQuotes(text, language, 'ja', word => word === phrase || /^[にで]$/u.test(word));
    readings.push(typeof marked === 'string' ? { text, lang: language } : marked);
  }
  return [...readings, ...sentences];
}
