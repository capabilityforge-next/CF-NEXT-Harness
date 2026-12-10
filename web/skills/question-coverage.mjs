// Keep student passages and numerical notation intact while finding distinct requests.
const pairs = new Map([['“','”'], ['‘','’'], ['«','»'], ['「','」'], ['『','』'], ['"','"'], ["'","'"],
  ['(',')'], ['（','）'], ['[',']'], ['【','】']]);
const word = /[\p{L}\p{N}]/u;
const localeLeads = '如果|假[如设設]|假定|假設|若|设想|設想|如果说|もし|仮に|仮定|만약|가정';
const imagine = 'what\\s+if\\b|if\\b|suppos(?:e|ing)\\b|imagine\\b|assum(?:e|ing)\\b|hypothetic(?:ally|al)\\b|in\\s+(?:a|this|that)\\s+(?:hypothetical(?: scenario)?|scenario)\\b|si\\b|supongamos\\b|imagina\\b|suponiendo\\b|' + localeLeads;
const extraRequest = '(?:(?:i|we)\\s+(?:(?:also|still)\\s+)*(?:need|want|would like)\\s+(?:to (?:know|find out|understand|see|calculate)|the(?=\\s+\\p{L}))|(?:también\\s+)?(?:necesito|quiero)\\s+saber|(?:我)?(?:还|還|也)(?:想|要)(?:知道|问|問)|(?:さらに|追加で)知りたい|추가로\\s+알고\\s+싶)';
const requests = extraRequest + '|what\\b|which\\b|how\\b|who\\b|where\\b|when\\s+(?:is|are|was|were|would|will|did|does|do|can|could|should)\\b|why\\b|can\\b|could\\b|would\\b|does\\b|did\\b|do\\b|is\\b|are\\b|should\\b|will\\b|find\\b|calculat(?:e|ing)\\b|comput(?:e|ing)\\b|solv(?:e|ing)\\b|balance\\b|count\\b|check\\b|explain\\b|giv(?:e|ing)\\b|show\\b|tell\\b|whether\\b|comment\\b|discuss\\b|evaluate\\b|describe\\b|propose\\b|predict\\b|justify\\b|estimate\\b|identify\\b|summari[sz]e\\b|list\\b|name\\b|interpret\\b|recalculat(?:e|ing)\\b|convert\\b|compare\\b|determine\\b|report\\b|prove\\b|verify\\b|(?:qu[eé]|cu[aá]l(?:es)?|cu[aá]nt[oa]s?|c[oó]mo|por qu[eé]|calcula|explica|compara|indica|justifica|resume|describe|determina)\\b|[请請]?(?:配平|[计計]算|求出|[说說]明|[比较較]{2}|核[对對]|求|[问問])|哪|多少|[为為]什[么麼]|是否|能否|求め|どれ|どこ|どの|どう|なぜ|얼마|어느|어떻|왜|구해|계산';
const editLine = '(?:move|shift)(?=\\s+(?:(?:the|only|just)\\s+){0,2}(?:[ymb]\\b|intercept\\b|slope\\b|(?:first|second) line\\b|line\\s+[12]\\b))';
const edits = '(?:change|set|update|adjust|replace|correct|edit|revise|fix)\\b|' + editLine + '|(?:cambia|ajusta|corrige|fija)\\b|(?:把|將|将).{0,30}(?:改[成为為]|[设設][为為])|変更して|바꿔';
const leadNoise = '(?:(?:and|also|then|now|next|finally|please|adem[aá]s|ahora|y|luego|despu[eé]s)(?:\\s*[,，]\\s*|\\s+)|接着|接著|然后|然後|再问|再問|再|并且|並且|另外|那么|那麼|さらに|次に|また|그리고|또)\\s*';
const lead = new RegExp('^(?:' + leadNoise + ')*[¿¡]?\\s*', 'iu');
const scenarioHead = new RegExp('^(?:' + imagine + ')', 'iu');
const embeddedScenario = /^(?:how|what|where|which|would|could|can|does|will)\b[^!?]{0,150}\b(?:if|assuming|supposing)\b|^(?:¿?c[oó]mo|¿?qu[eé])\b[^!?]{0,100}\bsi\b/iu;
const requestHead = new RegExp('^(?:' + requests + ')', 'iu');
const editHead = new RegExp('^(?:' + edits + ')', 'iu');
const nextHead = '(?=(?:' + leadNoise + ')*[¿¡]?\\s*(?:' + imagine + '|' + requests + '|' + edits + '))';
const boundary = new RegExp('[?？!！。;；\\n]+|[.](?=\\s|$)|(?:[，,、]\\s*|\\s+(?:and|or|plus|y|o)\\s+|以及|并且|並且|或者|それから|そして|그리고)' + nextHead, 'giu');
const shortRead = /^(?:where|when|why|how|how so|how much|why not|d[oó]nde|por qu[eé]|哪里|哪裡|[为為]什么|なぜ|どこ|왜|어디)[.?!？。\s]*$/iu;
const premiseContinuation = /^(?:would|does|did|is|are|could|can|what|which|how|why|should|will|能否|是否|还能|還能|那|那么|那麼|その|どう|그러면|entonces|cu[aá](?:l|nt)|qu[eé]|c[oó]mo|有多|길이는|斜辺)/iu;
const combinedCheck = /^(?:check|find|calculate|compute|report|give|tell|show|compare|what|which|how|cu[aá]nt[oa]|cu[aá]l|calcula)\b|(?:[计計]算|求|核[对對])|求め|계산/iu;
const checksChangedValue = /\b(?:same (?:equation|reaction|chart|graph)|position|velocity|speed|distance|time|hypotenuse|triangle|side|total|denominator|rate|proportion|value|highest|largest|lowest|smallest|(?:group|line) (?:is|has)|balance|atoms?|equation|coefficient|conserv\p{L}*|slope|intercept|result|axis)\b|\b(?:[xyzt]|[A-Z]{2})\s*(?:\?|=)|(?:配平|斜[边邊]|结果|結果|位置|速度|路程|[数數][值據据]|原子|比例|斜率|直線|方程|移动|移動)|(?:算出|斜辺|좌표|빗변|mayor|menor|hipotenusa|resulta)/iu;
const incidental = /^(?:(?:just|only)\s+)?(?:give me a hint|a hint only|hint only|let me try|do not show (?:the )?answer)(?:\b|$)/iu;
const scenarioIntroducer = /^(?:in (?:a|this|that) (?:hypothetical(?: (?:scenario|case|example))?|scenario)|hypothetically|under (?:a|this|the) (?:hypothetical scenario|assumption))$/iu;
const instructionOnly = /^(?:do not|don['’]t|never|no need to|without|keep|leave|only use)\b|^(?:不要|不[必需用]|保留|保持|請勿|请勿|不[要可]以)/iu;
const interrogativeEnd = /(?:吗|嗎|何ですか|何でしょうか|(?:です|ます|ました|ません|でしょう|だろう|する|した|なる|できる)か|인가요|나요|습니까|까요|일까요|계산하세요|구하세요|설명하세요|求めてください)[.。!！]?$/u;
const conditionalContinuation = /^(?:would|will|could|can)\b|^(?:what|how|which|when|where)\s+(?:would|could|will)\b|^(?:(?:does|do|is|are|would|will)\s+(?:it|that|this|they|those|the same)\b)|\b(?:in that (?:case|scenario)|under (?:that|this|the) (?:assumption|scenario)|after (?:that|the|this) change|had that happened|(?:on each side|per side|would it) then)\b|^(?:那|その場合|그럼|그러면|entonces)|(?:该假设|該假設|仮定|supuesto)/iu;
const contextualRead = /^(?:where|when|why|how|how so|how much)[\s.?!？。]*$/iu;
const scenarioReference = /(?:\b(?:then|in that case|under those conditions)|在这(?:种|个)假设下|在這(?:種|個)假設下|その場合|그 경우)[\s.?!？。]*$/iu;
const recordedReference = /\b(?:original|unedited|recorded|actual|before (?:that|the) change)\b|原[题題来來]|假设前|仮定前|변경 전/iu;

export function clearQuestionLead(text) {
  return text.trim().replace(lead, '');
}

function outsideQuotedText(text) {
  const view = text.split('');
  const closing = [];
  for (let i = 0; i < text.length; i++) {
    const glyph = text[i], previous = text[i - 1] ?? '', following = text[i + 1] ?? '';
    const apostrophe = ["'",'’'].includes(glyph) && word.test(previous) && word.test(following);
    if (closing.length) {
      view[i] = ' ';
      if (!apostrophe && closing.at(-1) === glyph) closing.pop();
      else if (!apostrophe && pairs.has(glyph) && !['"', "'", '‘'].includes(glyph)) closing.push(pairs.get(glyph));
    } else if (!apostrophe && pairs.has(glyph) && !(glyph === "'" && word.test(previous))) {
      closing.push(pairs.get(glyph));
      view[i] = ' ';
    }
  }
  return view.join('')
    .replace(/\b[ap]\.m\.(?=\s*[^.!?。])/giu, mark => mark.replaceAll('.', '·'))
    .replace(/(?:\/|\bout of|[:=＝])\s*[?？](?=[\s;；,，]|$)/giu, mark => mark.replace(/[?？]/gu, '_'));
}

function requestAfterSource(visible, original) {
  for (const gap of visible.matchAll(/\s{3,}(?=\S)/gu)) {
    const phrase = original.slice(gap.index, gap.index + gap[0].length);
    if (!/[」』”’»"']/u.test(phrase)) continue;
    const next = clearQuestionLead(visible.slice(gap.index + gap[0].length));
    if (requestHead.test(next) || scenarioHead.test(next) || editHead.test(next)) return next;
  }
  return null;
}

export function questionPlan(text) {
  const visible = outsideQuotedText(text);
  const sections = [];
  let start = 0;
  for (const match of visible.matchAll(boundary)) {
    const mark = match[0];
    const stop = /^[.?!！？。]/u.test(mark) ? match.index + mark.length : match.index;
    if (stop > start) sections.push({ start, stop, mark });
    start = match.index + mark.length;
  }
  if (start < text.length) sections.push({ start, stop: text.length, mark: '' });

  const units = [];
  let pending = null;
  let introduction = null;
  let alternate = false;
  for (const piece of sections) {
    const outside = visible.slice(piece.start, piece.stop);
    const fullLead = clearQuestionLead(outside);
    const ask = requestHead.test(fullLead) || editHead.test(fullLead) || scenarioHead.test(fullLead) ? fullLead
      : requestAfterSource(outside, text.slice(piece.start, piece.stop)) ?? fullLead;
    if (!ask || incidental.test(ask)) continue;
    if (/^[,，、]/u.test(piece.mark) && scenarioIntroducer.test(ask)) {
      introduction = piece.start;
      continue;
    }
    const describedStart = introduction;
    introduction = null;
    const isPremise = describedStart !== null || scenarioHead.test(ask);
    const isScenario = isPremise || embeddedScenario.test(ask);
    const question = /[?？]$/u.test(piece.mark);
    const isEdit = editHead.test(ask);
    const isRequest = !instructionOnly.test(ask) && (requestHead.test(ask) || question && /\p{L}/u.test(ask) || interrogativeEnd.test(ask) || shortRead.test(ask));
    const previous = units.at(-1);

    if (!isRequest && !isEdit && !isScenario) {
      if (previous) {
        previous.stop = piece.stop;
        previous.mark = piece.mark;
      }
      continue;
    }
    if (pending) {
      const sameSentence = /[,，、]\s*$/u.test(pending.mark);
      const refersBack = scenarioReference.test(ask) && !recordedReference.test(ask);
      if (!isScenario && premiseContinuation.test(ask) && (sameSentence || conditionalContinuation.test(ask) || refersBack)) {
        pending.stop = piece.stop;
        pending = null;
        continue;
      }
      pending = null;
    }
    // A command followed by its check uses one change to one state.
    if (previous?.scope === 'edit' && !previous.hasCheck && !isScenario && !isEdit &&
        combinedCheck.test(ask) && (checksChangedValue.test(ask) || /^(?:compare|check)[.!?]*$/iu.test(ask)) &&
        !contextualRead.test(ask) && units.length === 1 && !/\bor\b|或者|または/iu.test(previous.mark)) {
      previous.stop = piece.stop;
      previous.mark = piece.mark;
      previous.hasCheck = true;
      continue;
    }
    if (previous && /\bor\b|或者|または/iu.test(previous.mark)) alternate = true;
    const unit = { start: describedStart ?? piece.start, stop: piece.stop, mark: piece.mark,
      scope: isScenario ? 'hypothesis' : isEdit ? 'edit' : 'recorded' };
    units.push(unit);
    if (isPremise && !/(?:,|，|;)\s*(?:what|which|how|would|does|can|是否|怎|どう|어떻)/iu.test(ask)) pending = unit;
  }
  if (units.length <= 1) return { units: [{ text, scope: units[0]?.scope ?? 'recorded' }], alternate: false };
  const planned = units.map(({ start, stop, scope }, i) => ({
    scope,
    text: text.slice(i === 0 ? 0 : start, i === units.length - 1 ? text.length : stop).trim(),
  }));
  return { units: planned, alternate };
}

export function questionIdentity(text) {
  return clearQuestionLead(text).replace(/[.?!。！？;,；，\s]+$/u, '').replace(/\s+/gu, ' ').normalize('NFKC');
}

const objectFrame = {
  en: /^(?:(?:(?:can|could|would) you\s+(?:please\s+)?)?(?:(?:what|which) (?:is|are|was|were)|(?:give|state|show|report|list|find|calculate|determine|compute|get|work out)(?: (?:me|us))?|tell (?:me|us))|(?:i|we)\s+(?:(?:also|still)\s+)?(?:want|would like|need) to know)\s+(?:both\s+)?(?<objects>.+)$/iu,
  es: /^(?:(?:cuál(?:es)?|qué) (?:es|son|fue|fueron)|calcula|indica|determina|dime)\s+(?<objects>.+)$/iu,
  zh: /^(?:请|請)?(?:分别|分別)?(?:求出?|算出?|计算|計算|列出|告诉我|告訴我)\s*(?<objects>.+)$/u,
  ja: /^(?<objects>.+?)(?:を(?:それぞれ)?教えて(?:ください)?|を答えて(?:ください)?|は(?:それぞれ)?何(?:ですか)?|はいくら(?:ですか)?)$/u,
  ko: /^(?<objects>.+?)(?:을|를|은|는)\s*(?:각각\s*)?(?:알려\s*주세요|구해\s*주세요|얼마인가요)$/u,
};
const objectBoundary = {
  en: /,\s*(?:and\s+)?(?=\p{L})|\s+(?:and|plus|as well as)\s+/giu,
  es: /,\s*(?:y\s+)?(?=\p{L})|\s+(?:y|e)\s+/giu,
  zh: /[、，]|(?:以及|还有|還有|和|與|与)/gu,
  ja: /[、，]|(?:および|及び|と)/gu,
  ko: /[、,]|\s+및\s+|(?:와|과)\s+/gu,
};

/** Expand a shared command/interrogative into its top-level requested noun phrases. */
export function coordinatedOutputs(text, language = 'en') {
  const query = questionIdentity(text);
  const projection = language === 'en' ? query.replace(/^(what|which) (?:would|will) (.+) (?:be|have been)$/iu, '$1 is $2') : query;
  const frame = objectFrame[language]?.exec(projection);
  if (!frame) return null;
  const objects = frame.groups.objects;
  const visible = outsideQuotedText(objects);
  const breaks = [...visible.matchAll(objectBoundary[language])];
  if (!breaks.length) return null;
  const phrases = [];
  let start = 0;
  for (const point of breaks) {
    phrases.push(objects.slice(start, point.index).trim());
    start = point.index + point[0].length;
  }
  phrases.push(objects.slice(start).trim());
  return phrases.every(item => item && item.length <= 140) ? phrases : null;
}
