// A source grant for an atom count is compositional: one admitted equation
// selector plus an independently parsed request. Unmatched words must reach
// the request parser. A familiar noun inside another artifact grants nothing.
const current = '(?:the\\s+)?(?:current(?:ly (?:checked|shown|displayed))?|checked|saved|standard|accepted|corrected|balanced|displayed|shown|existing|on[- ]screen|present|actual)\\s+(?:(?:checked|balanced|chemical|chemistry)\\s+)?(?:equation|reaction|formula|board|chart|diagram)(?:\\s+(?:already |currently )?on (?:the )?screen)?|(?:the )?(?:equation|reaction|board|chart)(?: (?:already )?(?:shown|displayed))? on (?:the )?screen|(?:the )?(?:balance|equation|reaction|chart|diagram) already (?:shown|displayed)';
const original = '(?:the\\s+)?(?:original|initial)\\s+(?:(?:checked|balanced|unedited|unchanged|chemical)\\s+){0,2}(?:equation|reaction|formula|board|chart|diagram|problem|exercise)|(?:the )?(?:given|provided) (?:equation|reaction)';
const relativeTrial = '(?:(?:the )?(?:(?:first|earlier|previous) )?(?:equation|reaction|version|attempt) (?:that |which )?|what )(?:i|we) (?:(?:had|have|first|initially|originally|previously) )?(?:tried|wrote|used|entered|worked out)(?: before (?:correcting it|fixing it|i (?:fixed|corrected) (?:it|the (?:reaction|equation))|the correction))?';
const trial = '(?:(?:my|our|the student[’\\x27]s)\\s+(?:(?:first|initial|latest|last|most recent|earlier|previous|saved|own)\\s+){0,2}(?:trial|try|draft|attempt|version|answer|equation)|' + relativeTrial + ')';
const deictic = '(?:(?:the )?same|this|that|the) (?:chemical )?(?:equation|reaction|board|chart|diagram)';
const zhEquation = '(?:化学|化學)?(?:方程(?:式)?|反[应應]式|式子|配平图|配平圖|图|圖)';
const zhCurrent = '(?:(?:当前|當前|目前|现有|現有|已核[对對]|已配平|核[对對]过|核[对對]過|屏幕上(?:的)?|螢幕上(?:的)?)\\s*(?:的)?\\s*' + zhEquation + ')';
const zhOriginal = '(?:原式|原方程(?:式)?|原[题題](?:(?:给|給)(?:的)?\\s*' + zhEquation + ')?|[题題]面(?:给|給)的\\s*' + zhEquation + ')';
const zhTrial = '(?:我(?:的)?(?:最初|第一次|先前|之前|最新|最后|最後|上一[次版]|保存的)?(?:试算|試算|尝试|嘗試|算式)|我(?:改好|改正|修正|更正|訂正|订正)(?:之|以)?前(?:自己)?(?:写|寫|试|試|配)的(?:那[个個条條])?' + zhEquation + ')';
const zhDeictic = '(?:(?:这|這|那)条|這條|那條|同一[条條])(?:的)?' + zhEquation;
const local = [
  ['current', zhCurrent + '|(?:la )?ecuaci[oó]n (?:actual|comprobada|guardada)|現在の(?:反応式|式)|현재 (?:반응식|식)'],
  ['original', zhOriginal + '|(?:la )?ecuaci[oó]n original|元の(?:反応式|式)|원래 (?:반응식|식)'],
  ['trial', zhTrial + '|mi (?:primer |[uú]ltimo |anterior )?intento|(?:私の(?:保存した|最初の|前の)?(?:試算|式))|(?:저장된 |첫 |최근 |이전 )?제 (?:풀이|반응식)'],
  ['implicit', zhDeictic + '|(?:esta|esa) ecuaci[oó]n|この(?:反応式|式)|이 반응식'],
];
const english = [['current', current], ['original', original], ['trial', trial], ['implicit', deictic]];
const exactKind = [...english, ...local].map(([kind, words]) => [kind, new RegExp('^(?:' + words + ')$', 'iu')]);
const enObject = '(?:' + english.map(([, words]) => words).join('|') + ')';
const otherObject = '(?:' + local.map(([, words]) => words).join('|') + ')';
const object = '(?:' + enObject + '|' + otherObject + ')';
const prefix = new RegExp('^(?:(?:please )?(?:use|using|read|in|on|from|for|with|about|based on|according to)\\s+(?<en>' + enObject + ')' +
  '(?:\\s+as (?:it is|shown|saved))?|' +
  '(?<heading>' + enObject + ')(?=\\s*[:：])|' +
  '(?<keep>' + enObject + ')\\s+(?:stays?|remains?|is)\\s+unchanged|' +
  '(?:keep|leave)\\s+(?<hold>' + enObject + ')\\s+(?:unchanged|as (?:it is|shown|saved))|' +
  '(?:(?:请|請)?(?:使用|按(?:照)?|用|以|在)\\s*)?(?<local>' + otherObject + ')\\s*(?:里|裡|内|內|中|上|で|では|에서|기준(?:으로)?)?|' +
  '(?:en|seg[uú]n|usando)\\s+(?<es>' + otherObject + '))\\s*(?:[,.:;，。：；、]\\s*|(?=[左反右生两兩請请是有含原氫氢氧]|$))', 'iu');
const suffix = new RegExp('(?:\\s*,\\s*|\\s+)(?:(?:in|of|from|using|according to|on|for|with)\\s+(?<en>' + enObject + ')|' +
  '(?:en|seg[uú]n|usando)\\s+(?<es>' + otherObject + '))\\s*$', 'iu');
const inset = new RegExp('(?:\\s*,\\s*|\\s+)(?:(?:in|of|from|using|according to|on|for|with)\\s+(?<en>' + enObject + '))\\s*,\\s*(?=(?:on|in|for)\\s)', 'iu');
const exclusionLead = '(?:(?:not(?: (?:using|from|counting from))?|rather than|instead of|don[’\\x27]t use|do not use|exclude)\\s+|(?:不用|不要用|不是用|不按|而非|排除)\\s*)';
const negativeStart = new RegExp('^' + exclusionLead + '(?<ref>' + object + ')\\s*[,.;:，。；：、]\\s*', 'iu');
const negativeEnd = new RegExp('(?:[,.;:，。；：、]\\s*|\\s+)' + exclusionLead + '(?<ref>' + object + ')\\s*$', 'iu');
const inlineQualifier = /^(?<lead>(?:(?:what (?:is|was|are|were)|give|show|tell me|report) )?(?:the )?)(?<source>original(?: unedited| unchanged)?|initial(?:ly checked)?|current) (?=(?:[a-z]+ )?(?:atom[ -])?(?:counts?|totals?)\b)/iu;
const end = /[.?!。！？\s]+$/u;
const contractions = /\s+/gu;
const trim = text => text.trim().replace(end, '').trim();
const refName = groups => Object.values(groups).find(Boolean);
const exact = text => exactKind.find(([, form]) => form.test(text))?.[0];
const balanced = label => /(?:^|\s)balanced\b|已配平/iu.test(label);

export function balanceCountScope(value) {
  let query = trim(value.replace(contractions, ' ')).replace(/^(?:without changing|without editing) (?:the )?(?:equation|reaction)\s*[,;.:]\s*/iu, '');
  let selected = null, label = null;
  const exclusions = [];
  const grant = (name, kind = exact(name)) => {
    // A second selector is a comparison or competing scope, even if it maps
    // to the same category (e.g. first versus latest saved trial).
    if (!kind || selected !== null) return false;
    selected = kind;
    label = name;
    return true;
  };
  for (let i = 0; i < 5; i += 1) {
    const not = negativeStart.exec(query) ?? negativeEnd.exec(query);
    if (not) {
      exclusions.push(exact(not.groups.ref));
      query = trim(query.slice(0, not.index) + ' ' + query.slice(not.index + not[0].length));
      continue;
    }
    const match = prefix.exec(query) ?? suffix.exec(query) ?? inset.exec(query);
    if (match) {
      const name = refName(match.groups);
      if (!grant(name)) return null;
      query = trim(query.slice(0, match.index) + ' ' + query.slice(match.index + match[0].length));
      continue;
    }
    const inline = inlineQualifier.exec(query);
    if (inline) {
      const kind = /^current$/iu.test(inline.groups.source) ? 'current' : 'original';
      if (selected !== kind && !grant(inline.groups.source, kind)) return null;
      query = inline.groups.lead + query.slice(inline[0].length);
      continue;
    }
    break;
  }
  if (exclusions.length && (!selected || selected === 'implicit' || exclusions.includes(selected) ||
      exclusions.includes('implicit') && selected === 'current')) return null;
  if (!selected && exact(query)) {
    grant(query);
    query = '';
  }
  return { query, reference: selected === 'implicit' ? null : selected, label, balanced: Boolean(label && balanced(label)) };
}

export const balanceSourceChoices = [
  'Which equation should I use? I don’t have the source for that count. Say “current equation”, “original equation”, or “my saved attempt”, or paste both sides of the equation you mean.',
  '¿Qué ecuación quieres usar? No tengo la fuente para ese recuento. Di «ecuación actual», «ecuación original» o «mi intento», o pega ambos lados de la ecuación.',
  '要数哪条方程？我没有这次计数的依据。请说「当前方程」、「原式」或「我的试算」，也可以贴出所指方程的左右两侧。',
  '要數哪條方程？我沒有這次計數的依據。請說「目前方程」、「原式」或「我的試算」，也可以貼出所指方程的左右兩側。',
  'どの式で数えますか。参照する式を確認できません。「現在の式」「元の式」「私の保存した式」のいずれかを選ぶか、反応式の両辺を入力してください。',
  '어느 식에서 셀까요? 계산할 식을 확인할 수 없어요. “현재 식”, “원래 식”, “저장된 제 풀이”라고 적거나, 반응식 양쪽을 써 주세요.',
];
