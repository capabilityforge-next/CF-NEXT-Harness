import { block, checkedRequests } from '../i18n/lesson-blocks.mjs';
import { normalizeText, source } from './common.mjs';
import { coordinatedOutputs, questionIdentity, questionPlan } from './question-coverage.mjs';

const noticeHeader = {
  en: /^(?:new\s+)?(?:my\s+)?(?:English\s+)?(?:notice|announcement|sign|reading|passage|text)\s*[:：]\s*/iu,
  ja: /^(?:(?:新しい|別の)\s*)?(?:お知らせ|案内|掲示|通知|本文|原文|文章)\s*[:：]\s*/u,
};
const shape = {
  en: {
    statement: /^(?<event>(?:the\s+|our\s+)?[\p{L}\d][\p{L}\p{M}\d '’/-]{1,65}?)\s+(?:(?:will|is scheduled to)\s+)?(?<verb>starts?|begins?|opens?|meets?|ends?|finishes?|closes?|takes? place|(?:be|is|are) held|is|are)\s+(?<tail>.+)$/iu,
    heading: /^(?<field>venue|place|location|date|day|(?:start(?:ing)?|end(?:ing)?) time)\s*(?::| is\b)\s*(?<value>.+)$/iu,
    query: /^(?:[¿\s]*(?:and|then|also|please)\s+)*(?:what|which|when|where|who|how|why|can|may|is|does|do|did|could|would|will|give|find|identify|list|show|quote|cite|report|state|tell)\b/iu,
    uncertainty: /\b(?:not|never|might|maybe|probably|tentative(?:ly)?|subject to change|cancel(?:led|ed|s)?|reschedul\p{L}*|postpon\p{L}*|moved|instead|either|or)\b/iu,
    pronoun: /^(?:it|this event|the event)$/iu,
    conflict: /\b(?:new|another|different)\s+(?:story|lesson|passage|text|question)|\bswitch to\b/iu,
  },
  ja: {
    statement: /^(?<event>[^。！!？?、:\n]{2,65}?)(?:は|が)\s*(?<tail>[^。！？?\n]+?)\s*(?<verb>始まります|始まる|開始します|開始です|開きます|開場します|終わります|終わる|終了します|終了です|閉まります|閉館します|行われます|開催されます|開催します|あります|です)$/u,
    heading: /^(?<field>会場|場所|日付|日時|曜日|開始時刻|開始時間|終了時刻|終了時間)\s*(?:は|[:：])\s*(?<value>.+)$/u,
    query: /(?:[?？]|(?:です|ます|ました|ません|でしょう|だろう|する|した)か[。！!]?$|教えてください|答えてください|何時|何曜日|いつ|どこ|どちら|根拠)/u,
    uncertainty: /(?:ではない|ではありません|始まりません|終わりません|未定|かもしれ|予定変更|変更にな|中止|延期|移動にな|または|あるいは|もしくは)/u,
    pronoun: /^(?:それ|この催し|このイベント|そのイベント|こちら)$/u,
    conflict: /^(?:(?:新しい|別の)(?:お知らせ|文章|本文|質問|問題)|次の[文題]|話題を変)/u,
  },
};
const stripClose = /[.!。！？!?]+$/u;
const fold = value => normalizeText(value).replace(/^[“"「『]|[”"」』]$/gu, '').trim().toLocaleLowerCase('und');
const eventKey = (value, lang) => lang === 'en' ? fold(value).replace(/^(?:the|our|a|an)\s+/u, '') : fold(value);

function sourceSections(text, lang) {
  // Preserve positions and the user's punctuation when masking abbreviation dots.
  const visible = lang === 'en' ? text.replace(/\b[ap]\.m\.(?!\s+(?:[A-Z]|$))/gu, mark => mark.replaceAll('.', '·'))
    .replace(/\b[ap]\.m(?=\.)/giu, mark => mark.replace('.', '·')) : text;
  const boundary = lang === 'en' ? /[.!?](?=\s|$)|\r?\n/gu : /[。！？!?]|\r?\n/gu;
  let start = 0;
  const sections = [];
  for (const match of visible.matchAll(boundary)) {
    const end = match.index + match[0].length;
    if (text.slice(start, end).trim()) sections.push({ start, end, raw: text.slice(start, end).trim() });
    start = end;
  }
  if (text.slice(start).trim()) sections.push({ start, end: text.length, raw: text.slice(start).trim() });
  return sections;
}

function extractSource(text, lang) {
  const original = text.trim();
  const header = noticeHeader[lang].exec(original);
  const body = original.slice(header?.[0].length ?? 0);
  const quote = /^(?:“([^”]+)”|"([^"]+)"|「([^」]+)」|『([^』]+)』)/u.exec(body);
  if (quote) return { passage: quote.slice(1).find(Boolean), query: body.slice(quote[0].length).trim() };
  const sections = sourceSections(body, lang);
  const first = sections[0]?.raw;
  if (first && shape[lang].query.test(first) && (lang === 'en' || /[?？]$|(?:です|ます|だろう|する|した)か。?$/u.test(first))) {
    return { passage: '', query: body };
  }
  let index = sections.findIndex(({ raw }, i) => i > 0 && shape[lang].query.test(raw));
  if (index < 0) index = sections.findIndex(({ raw }) => /^(?:question|q|質問|問い)\s*[:：]\s*/iu.test(raw));
  const stop = index < 0 ? body.length : sections[index].start;
  const query = body.slice(stop).trim().replace(/^(?:question|q|質問|問い)\s*[:：]\s*/iu, '');
  return { passage: body.slice(0, stop).trim(), query };
}

const dayWords = /\bon\s+((?:(?:this|next|last)\s+)?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/giu;
const calendarDay = /\bon\s+((?:(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+[1-9]\d?(?:st|nd|rd|th)?|\d{4}-\d{2}-\d{2}))\b/giu;
const amPm = '(?:[ap]\\s*\\.?\\s*m\\.?)';
const enClock = new RegExp('(?<![\\d:])(?:(?:1[0-2]|0?[1-9])(?::[0-5]\\d)?\\s*' +
  amPm + '|(?:[01]?\\d|2[0-3]):[0-5]\\d|\\b(?:noon|midnight))(?![\\p{L}\\p{N}:])', 'giu');
const jaInt = '(?:\\d{1,2}|[〇零一二三四五六七八九十]{1,3})';
const jaClock = new RegExp('(?<![\\d一二三四五六七八九十])(?:(?:午前|午後)\\s*)?' + jaInt + '時(?:' + jaInt + '分|半)?(?![\\d分])', 'gu');
const jaDay = /[月火水木金土日]曜日|(?:[1-9]|1[0-2])月(?:[1-9]|[12]\d|3[01])日/gu;
const jaPlace = /^[\p{L}\p{N}\sー・()\-]{1,44}(?:で|にて)$/u;

function clockKey(value) {
  const clean = fold(value).replace(/[\s.]/gu, '');
  if (clean === 'noon' || clean === 'midnight') return clean === 'noon' ? '12:00' : '0:00';
  const latin = /^(\d{1,2})(?::([0-5]\d))?([ap]m)?$/u.exec(clean);
  if (latin) {
    const [, hour, minutes = '00', period] = latin;
    return String(period ? Number(hour) % 12 + (period === 'pm' ? 12 : 0) : Number(hour)) + ':' + minutes;
  }
  const japanese = /^(午前|午後)?([0-9]+|[〇零一二三四五六七八九十]+)時(?:(\d+|[〇零一二三四五六七八九十]+)分|(半))?$/u.exec(clean);
  if (!japanese) return null;
  const count = token => {
    if (!token) return 0;
    if (/^\d+$/u.test(token)) return Number(token);
    if (/^[〇零一二三四五六七八九]$/u.test(token)) return Math.max(0, '〇一二三四五六七八九'.indexOf(token));
    const parts = /^([一二三四五])?十([一二三四五六七八九])?$/u.exec(token);
    return parts ? 10 * (parts[1] ? '〇一二三四五'.indexOf(parts[1]) : 1) + count(parts[2]) : NaN;
  };
  const hour = count(japanese[2]);
  const minutes = japanese[4] ? 30 : count(japanese[3]);
  if (!Number.isInteger(hour) || hour > (japanese[1] ? 12 : 23) || minutes > 59 || !Number.isInteger(minutes)) return null;
  const normalized = japanese[1] ? hour % 12 + (japanese[1] === '午後' ? 12 : 0) : hour;
  if (!japanese[1] && hour > 0 && hour <= 12) return 'unqualified:' + hour + ':' + minutes;
  return String(normalized) + ':' + String(minutes).padStart(2, '0');
}

function typedFields(body, lang, code) {
  const fields = [];
  const add = (kind, value, key = fold(value)) => { if (value?.trim() && key) fields.push({ kind, value: value.trim(), key }); };
  const when = lang === 'en' ? enClock : jaClock;
  const day = lang === 'en' ? dayWords : jaDay;
  const ending = lang === 'en' ? /^(?:ends?|closes?|finishes?)$/iu.test(code) : /^(?:終わ|終了|閉)/u.test(code);
  const timeSlot = ending ? 'end' : 'start';
  let remaining = body;
  for (const match of body.matchAll(when)) {
    const prefix = body.slice(0, match.index).trimEnd();
    const suffix = body.slice(match.index + match[0].length).trimStart();
    const qualifier = lang === 'en' ? /\b(?:about|around|approximately|before|after|by|between)\s*(?:at\s*)?$/iu.test(prefix) ||
      /^(?:or\s+)?(?:earlier|later)\b/iu.test(suffix) || /^(?:[-–—]|to)\s*\d/iu.test(suffix)
      : /^(?:ごろ|頃|前後|以降|頃から|より後|以前|までに)/u.test(suffix);
    if (!qualifier) add(timeSlot, match[0], clockKey(match[0]));
    const removed = remaining.indexOf(match[0]);
    if (removed >= 0) {
      const prior = remaining.slice(0, removed).replace(lang === 'en' ? /\b(?:at|from|until)\s*$/iu : /$/u, '');
      remaining = prior + ' ' + remaining.slice(removed + match[0].length);
    }
  }
  for (const match of body.matchAll(day)) {
    const value = match[1] ?? match[0];
    add('day', value);
    remaining = remaining.replace(match[0], ' ');
  }
  if (lang === 'en') {
    for (const match of body.matchAll(calendarDay)) {
      add('day', match[1]);
      remaining = remaining.replace(match[0], ' ');
    }
    const place = /\b(?:at|in)\s+(?<value>[\p{L}][\p{L}\p{N}\p{M}\- '’()]{1,72})$/iu.exec(remaining.trim())?.groups.value;
    if (place && (/^\p{Lu}/u.test(place) ||
        /\b(?:room|hall|studio|centre|center|library|museum|park|gym|school|theat(?:re|er)|garden|auditorium|entrance|lobby|shop|station|plaza|street|venue|building|field)\b/iu.test(place)) &&
        !/^(?:and|or|not|after|before|the time)\b/iu.test(place) &&
        !/\b(?:at (?:about|least)|morning|afternoon|evening|night|noon|midnight|dawn|sunrise|sunset|dusk|daybreak|lunchtime|spring|winter|summer|autumn|about|must|will|may|because)\b/iu.test(place)) {
      add('place', place);
    }
  } else {
    const rest = remaining.trim().replace(/^(?:(?:[、,の]|に|から|は|まで)\s*)+/u, '').trim();
    if (jaPlace.test(rest)) add('place', rest.replace(/(?:で|にて)$/u, '').trim());
  }
  return fields;
}

function fieldLabel(code, lang) {
  if (lang === 'en') {
    const label = code.toLowerCase();
    if (label === 'day' || label === 'date') return 'day';
    if (/venue|place|location/u.test(label)) return 'place';
    return label.startsWith('end') ? 'end' : 'start';
  }
  if (/会場|場所/u.test(code)) return 'place';
  if (/曜日|日付/u.test(code)) return 'day';
  if (code === '日時') return 'when';
  return code.startsWith('終了') ? 'end' : 'start';
}

function noticeFacts(passage, lang) {
  const sections = sourceSections(passage, lang);
  if (!sections.length || sections.length > 9 || passage.length > 900) return null;
  const events = new Map();
  const detached = [];
  const records = [];
  const spec = shape[lang];
  const unclear = new Set();
  for (const { raw } of sections) {
    const statement = normalizeText(raw).replace(stripClose, '').trim();
    const heading = spec.heading.exec(statement);
    if (heading) {
      detached.push({ raw, ...heading.groups });
      continue;
    }
    const item = spec.statement.exec(statement);
    if (!item) {
      if (spec.uncertainty.test(statement)) unclear.add(raw);
      continue;
    }
    const { event, verb, tail } = item.groups;
    if (lang === 'en' && /^(?:is|are)$/iu.test(verb) && !/^(?:on|at|in)\b/iu.test(tail)) {
      if (spec.uncertainty.test(statement)) unclear.add(raw);
      continue;
    }
    records.push({ event, key: eventKey(event, lang), raw, fields: typedFields(tail, lang, verb),
      pronoun: spec.pronoun.test(event), uncertain: spec.uncertainty.test(statement) });
  }
  const subjects = new Map(records.filter(record => !record.pronoun).map(record => [record.key, record.event]));
  for (const { event, key: observed, raw, fields, pronoun, uncertain } of records) {
    let key = observed;
    if (pronoun) key = subjects.size === 1 ? subjects.keys().next().value : null;
    else if (lang === 'en' && /^the\s+/iu.test(event)) {
      const matches = [...subjects.keys()].filter(existing => existing.endsWith(' ' + key));
      if (matches.length) key = matches.length === 1 ? matches[0] : null;
    }
    if (!key) continue;
    const model = events.get(key) ?? { key, name: subjects.get(key) ?? event, fields: [] };
    if (uncertain) unclear.add(raw);
    else model.fields.push(...fields.map(field => ({ ...field, raw })));
    events.set(key, model);
  }
  if (events.size === 1) {
    const model = events.values().next().value;
    for (const { raw, field, value: entered } of detached) {
      const value = lang === 'ja' ? entered.replace(/です$/u, '').trim() : entered;
      const kind = fieldLabel(field, lang);
      if (spec.uncertainty.test(value)) { unclear.add(raw); continue; }
      if (kind === 'start' || kind === 'end') {
        const key = clockKey(value);
        if (key) model.fields.push({ kind, value, key, raw });
      } else if (kind === 'when') {
        model.fields.push(...typedFields(value, lang, '').map(entry => ({ ...entry, raw })));
      } else if (value.length <= 72) {
        model.fields.push({ kind, value, key: fold(value), raw });
      }
    }
  }
  return [...events.values()].some(event => event.fields.length) ? { events: [...events.values()], unclear: [...unclear] } : null;
}

const locQuery = {
  en: /\b(?:where|(?:which|what) (?:room|hall|location|venue|place))\b/iu,
  ja: /どこ|会場|場所/u,
};
const timeQuery = {
  en: /\b(?:what(?:'s| is)? (?:the )?(?:(?:start|end|opening|closing) )?time|at what time)\b/iu,
  ja: /何時|時刻|開始時間|終了時間/u,
};
const dayQuery = {
  en: /\b(?:on (?:which|what) day|what day|which day|what date|which date)\b/iu,
  ja: /何曜日|何月何日|何日|日付|何月/u,
};
const broadWhen = { en: /\bwhen\b/iu, ja: /いつ/u };
const closes = { en: /\b(?:end|ends|finish|finishes|closes?|closing)\b/iu, ja: /終わ|終了|閉場|閉館|閉ま/u };
const starts = { en: /\b(?:start|starts|open|opens|begin|begins|starting|opening)\b/iu, ja: /始ま|開始|開場|開館/u };
const evidenceQuery = {
  en: /^(?:(?:which|what) (?:line|sentence|phrase|words?) (?:says?|shows?|supports?) (?:that|it|this|the answer)|(?:show|quote|cite)(?: me)? (?:the )?(?:line|words|evidence|source))[.?!\s]*$/iu,
  ja: /^(?:(?:どの文|どの言葉|どこ)が?(?:根拠|証拠)(?:ですか)?|(?:根拠|証拠)(?:となる箇所|の文)?(?:を教えてください|はどこですか)?)[。？?！\s]*$/u,
};

function requestsIn(text, lang) {
  if (lang === 'en') return questionPlan(text).units;
  const parts = sourceSections(text, lang).map(({ raw }) => ({
    text: raw, scope: /(?:もし|仮に|だったら|としたら)/u.test(raw) ? 'hypothesis' : 'recorded',
  }));
  return parts.length ? parts : [{ text, scope: 'recorded' }];
}

function wantedFields(query, lang) {
  if (evidenceQuery[lang].test(query)) return ['evidence'];
  if (!shape[lang].query.test(query) || /(?:なぜ|どうして|入場料|料金|予約|誰|何人|何分間)|\b(?:why|who|how (?:much|many|long)|fee|cost|ticket|admission|cancel|starts? late|changed to|would|could|if)\b/iu.test(query)) return [];
  const roles = [];
  if (locQuery[lang].test(query) &&
      !/\b(?:register|sign up|buy|purchase|park|drop off|pick up|after|before)\b|申し込|予約|チケット|駐車|終わった後|前に/u.test(query)) roles.push('place');
  if (dayQuery[lang].test(query)) roles.push('day');
  if (timeQuery[lang].test(query) || broadWhen[lang].test(query)) {
    if (closes[lang].test(query)) roles.push('end');
    if (starts[lang].test(query) || !roles.includes('end')) {
      roles.push(broadWhen[lang].test(query) && !timeQuery[lang].test(query) ? 'when' : 'start');
    }
  }
  return roles;
}

const fieldNouns = {
  en: [
    ['start', /^(?:start(?:ing)?|opening|beginning)(?: time)?$/iu],
    ['end', /^(?:end(?:ing)?|closing|finish(?:ing)?)(?: time)?$/iu],
    ['day', /^(?:day|date|weekday|event date)$/iu],
    ['place', /^(?:venue|location|room|hall|place)$/iu],
  ],
  ja: [
    ['start', /^(?:開始|開場)(?:の?(?:時刻|時間))?$/u], ['end', /^(?:終了|閉場)(?:の?(?:時刻|時間))?$/u],
    ['day', /^(?:開催日|日付|曜日)$/u], ['place', /^(?:会場|場所|部屋)$/u],
  ],
};

function noticeObjects(text, lang) {
  const projection = lang === 'ja' ? text.replace(/^[^。？！?]{2,60}?(?:は|の)(?=(?:開催日|開場|開始|終了|会場|場所|日付|曜日))/u, '') : text;
  const phrases = coordinatedOutputs(projection, lang);
  if (!phrases) return null;
  return phrases.map(phrase => ({
    text: phrase,
    role: fieldNouns[lang].find(([, recognizer]) => recognizer.test(phrase
      .replace(/^(?:the|its|their|a)\s+/iu, '').replace(/\s+(?:of|for|on)\b.+$/iu, '').trim()))?.[0],
  }));
}

function eventFor(events, query, lang, inherited, list = null) {
  const normalized = fold(query);
  const mentioned = events.filter(event => lang === 'en'
    ? (' ' + normalized.replace(/[?.,!“”"「」]/gu, ' ').replace(/['’]s\b/gu, '') + ' ').includes(' ' + event.key + ' ')
    : normalized.includes(event.key));
  if (mentioned.length) return { event: mentioned.length === 1 ? mentioned[0] : null, explicit: true };
  const explicit = list && lang === 'en' ? /\bfor\s+(?!(?:it|this (?:event|notice)|the (?:event|notice)|that (?:event|notice))\b)\p{L}/iu.test(query) ||
      list.some(item => item.role && /\bof\s+(?!(?:it|this (?:event|notice)|the (?:event|notice)|that (?:event|notice))\b)\p{L}/iu.test(item.text))
    : lang === 'en'
    ? /\b(?:does|did|will|is|are)\s+(?!(?:it|this|that|the (?:event|notice|venue|place|location|time|date|day|start time|end time))\b)[\p{L}][\p{L}\s'-]{1,65}/iu.test(query)
    : /^(?:[^。？！?はが]{2,30})(?:は|が)(?:いつ|何時|何曜日|どこ)/u.test(query) &&
      !/^(?:開始|終了|会場|場所|日時|時間|日付|それ|この催し|そのイベント)/u.test(query);
  if (explicit) return { event: null, explicit: true };
  return { event: inherited === undefined ? events.length === 1 ? events[0] : null : inherited, explicit: false };
}

const descriptions = {
  start: ['Start time', 'Hora de inicio', '开始时刻', '開始時刻', '開始時刻', '시작 시각'],
  end: ['End time', 'Hora de fin', '结束时刻', '結束時刻', '終了時刻', '종료 시각'],
  day: ['Day or date', 'Día o fecha', '日期', '日期', '日付・曜日', '날짜 또는 요일'],
  place: ['Venue', 'Lugar', '地点', '地點', '会場', '장소'],
  when: ['Schedule', 'Horario', '时间安排', '時間安排', '日時', '일정'],
};
const hintCopy = [
  'Find the event name first. Then look for the words that give its day, time, or venue.',
  'Busca primero el nombre del evento. Luego localiza las palabras que indican el día, la hora o el lugar.',
  '先圈出活动名称，再在原文找日期、时间或地点。', '先圈出活動名稱，再在原文找日期、時間或地點。',
  'まず催しの名前に印をつけ、日付・時刻・会場を示す言葉を探します。', '먼저 행사 이름을 찾은 뒤 날짜, 시각, 장소를 알려 주는 표현을 확인해요.',
];
const factCopy = [
  '{role} · {value}\nSource · “{quote}”',
  '{role} · {value}\nFuente · «{quote}»',
  '{role} · {value}\n原文依据 ·「{quote}」', '{role} · {value}\n原文依據 ·「{quote}」',
  '{role} · {value}\n本文の根拠 ·「{quote}」', '{role} · {value}\n원문 근거 · “{quote}”',
];
const missingCopy = [
  'I couldn’t confirm the {role} from this notice. If it is stated, point to the line that gives it.',
  'No pude confirmar {role} en este aviso. Si figura, señala la línea que lo indique.',
  '暂时无法从这份原文核对「{role}」。如果原文有写，请指出对应的一句。', '暫時無法從這份原文核對「{role}」。如果原文有寫，請指出對應的一句。',
  'この本文から「{role}」を確認できませんでした。記載があれば、その一文を示してください。',
  '안내문에서 ‘{role}’를 확인할 수 없었어요. 적혀 있다면 해당 문장을 알려 주세요.',
];
const inconsistentCopy = [
  'The notice gives competing details for {role}: “{choices}”. Check which line applies.',
  'El aviso da datos distintos sobre {role}: «{choices}». Comprueba qué línea se aplica.',
  '原文对「{role}」有不同说法：「{choices}」。请核对哪一句适用。', '原文對「{role}」有不同說法：「{choices}」。請核對哪一句適用。',
  '本文の「{role}」に異なる記載があります。「{choices}」のどれが適用されるか確認してください。',
  '‘{role}’에 서로 다른 내용이 있어요. “{choices}” 중 어떤 내용이 적용되는지 확인해 주세요.',
];
const uncertainCopy = [
  'A later or qualified line may change this detail. Check which part of the notice applies: “{quote}”.',
  'Una línea posterior o condicional puede cambiar ese dato. Comprueba qué parte del aviso se aplica: «{quote}».',
  '原文还有可能改变这项信息的条件。请核对适用的是哪一句：「{quote}」。', '原文還有可能改變這項資訊的條件。請核對適用的是哪一句：「{quote}」。',
  'この情報にかかわる条件や別の記載があります。適用される文を確認してください。「{quote}」。',
  '이 내용을 바꿀 수 있는 조건이나 다른 문장이 있어요. 적용되는 문장을 확인해 주세요. “{quote}”.',
];
const ambiguousEventCopy = [
  'Which event from your notice do you mean? Give its name, then ask for its day, time, or venue.',
  '¿A qué actividad del aviso te refieres? Indica su nombre y pregunta por el día, la hora o el lugar.',
  '你问的是通知里的哪个活动？请写活动名称，再问日期、时间或地点。', '你問的是通知裡的哪個活動？請寫活動名稱，再問日期、時間或地點。',
  '本文のどの催しですか。名前を示して、日付・時刻・会場のどれを確かめたいか教えてください。',
  '안내문의 어떤 행사인가요? 이름을 적고 날짜, 시각, 장소 중 무엇이 궁금한지 알려 주세요.',
];
const openCopy = [
  'I can check the event’s stated day, start or end time, and venue. For the other detail, point to the line that gives it.',
  'Puedo comprobar el día, la hora de inicio o fin y el lugar que figuran. Para el otro dato, señala la línea que lo indique.',
  '我可以核对通知写明的日期、开始或结束时间和地点。若要核对其他信息，请指出原句。',
  '我可以核對通知寫明的日期、開始或結束時間和地點。若要核對其他資訊，請指出原句。',
  '本文にある日付・開始／終了時刻・会場を確かめられます。ほかの情報は根拠となる一文を示してください。',
  '안내문에 적힌 날짜, 시작·종료 시각, 장소를 확인할 수 있어요. 다른 내용은 근거 문장을 알려 주세요.',
];
const unresolvedObjectCopy = [
  'Still open · “{field}”. The local check covers the stated date, times, and venue.',
  'Queda por resolver · «{field}». La comprobación local abarca la fecha, las horas y el lugar indicados.',
  '尚缺 ·「{field}」。本机可核对通知写明的日期、起止时间和地点。',
  '尚缺 ·「{field}」。本機可核對通知寫明的日期、起訖時間和地點。',
  '未確認 ·「{field}」。この端末では記載の日付・時刻・会場を確認できます。',
  '아직 확인할 항목 · “{field}”. 이 기기에서는 안내문의 날짜, 시각, 장소를 확인할 수 있어요.',
];
const changedCopy = [
  'That change is a separate scenario. Give the new condition explicitly; the source notice is still saved here.',
  'Ese cambio es otro escenario. Indica la nueva condición. El aviso original sigue guardado.',
  '这个变化属于另一种假设。请明确给出新条件，原通知保留在这节课。', '這個變化屬於另一種假設。請明確給出新條件，原通知保留在這節課。',
  '変更後は別の条件です。新しい条件を明記してください。元のお知らせはここに残ります。',
  '바꾼 조건은 별도의 상황이에요. 새 조건을 명시해 주세요. 원래 안내문은 보관돼 있어요.',
];
const dateNeedsEvidence = [
  'I couldn’t tie this event to {day} in the source. Point to the notice for that date.',
  'No pude relacionar esta actividad con {day} en el aviso. Señala el texto de esa fecha.',
  '原文还不能把这个活动与「{day}」对应起来。请指出该日期的通知。',
  '原文還不能把這個活動與「{day}」對應起來。請指出該日期的通知。',
  '本文から、この催しが「{day}」に行われるとは確認できません。その日の案内を示してください。',
  '원문에서 이 행사와 “{day}”를 연결할 수 없어요. 그 날짜의 안내문을 짚어 주세요.',
];

function resolvedField(event, role, uncertain, lang) {
  const labels = descriptions[role];
  const available = event.fields.filter(fact => fact.kind === role);
  const choices = [...new Map(available.map(fact => [fact.key, fact])).values()];
  if (choices.length > 1) {
    return { known: false, copy: block(inconsistentCopy.map((text, index) => text.replace('{role}', labels[index])),
      { choices: choices.map(fact => fact.value).join(' / ') }, choices.slice(0, 4).map(fact => ({ text: fact.value, lang }))) };
  }
  const rewrite = uncertain.find(line => fold(line).includes(event.key) ||
    (lang === 'en' ? /^(?:it|the event|note|update|however)\b/iu : /^(?:ただし|なお|その|変更)/u).test(line));
  if (rewrite) {
    return { known: false, copy: block(uncertainCopy, { quote: rewrite }, [{ text: rewrite, lang }]) };
  }
  if (!choices.length) return { known: false, copy: block(missingCopy.map((text, index) =>
    text.replace('{role}', labels[index].toLocaleLowerCase('und')))) };
  const fact = choices[0];
  return { known: true, copy: block(factCopy.map((text, index) => text.replace('{role}', labels[index])),
    { value: fact.value, quote: fact.raw }, [{ text: fact.value, lang }, { text: fact.raw, lang }]) };
}

export function noticeStudy(skillId, text, problem) {
  const lang = skillId === 'english' ? 'en' : skillId === 'japanese' ? 'ja' : null;
  if (!lang || typeof text !== 'string' || text.length > 1600) return null;
  const supplied = extractSource(text, lang);
  const record = noticeFacts(supplied.passage, lang);
  if (record) return { ...record, kind: 'notice', topicId: 'reading', lang, query: supplied.query, fromSource: true };
  if (noticeHeader[lang].test(text) || shape[lang].conflict.test(text) ||
      !shape[lang].query.test(text) || !problem?.confirmed || problem.origin === 'library' ||
      typeof problem.text !== 'string') return null;
  const before = extractSource(problem.text, lang);
  const active = noticeFacts(before.passage, lang);
  return active ? { ...active, kind: 'notice', topicId: 'reading', lang, query: text, fromSource: false } : null;
}

export function solveNotice(task, previous) {
  const { lang, events, unclear, query, fromSource } = task;
  const hint = block(hintCopy);
  const focus = !fromSource ? previous?.noticeFocus : null;
  const requests = [];
  const proofs = new Map();
  function add(text, outcome) {
    const id = requests.length;
    requests.push({ id, text });
    if (outcome) proofs.set(id, outcome);
  }
  const missing = (text, copy) => add(text, { missing: copy });
  const verifiedFields = [];
  const seen = new Set();
  let inherited = focus?.event ? events.find(item => item.key === focus.event) : undefined;
  const units = requestsIn(query, lang);
  for (const raw of units.slice(0, 7)) {
    if (raw.scope !== 'recorded') { missing(raw.text, block(changedCopy)); continue; }
    const objects = noticeObjects(raw.text, lang);
    const requested = objects ?? wantedFields(raw.text, lang).map(role => ({ role, text: raw.text }));
    const quoting = requested[0]?.role === 'evidence';
    const selected = quoting ? { event: events.find(item => item.key === focus?.event) } : eventFor(events, raw.text, lang, inherited, objects);
    const { event } = selected;
    if (selected.explicit) inherited = event;
    if (!requested.length) {
      const detail = questionIdentity(raw.text);
      if (units.length > 1 && detail && detail.length <= 140) add(detail);
      else missing(raw.text, block(openCopy));
      continue;
    }
    if (!event) {
      for (const request of requested) missing(request.text, block(ambiguousEventCopy));
      continue;
    }
    const days = lang === 'en' ? [...raw.text.matchAll(dayWords), ...raw.text.matchAll(calendarDay)].map(match => match[1])
      : [...raw.text.matchAll(jaDay)].map(match => match[0]);
    const unboundDay = days.find(day => !event.fields.some(fact => fact.kind === 'day' && fact.key === fold(day)));
    if (unboundDay) {
      for (const request of requested) missing(request.text, block(dateNeedsEvidence, { day: unboundDay }, [{ text: unboundDay, lang }]));
      continue;
    }
    const roles = quoting ? focus.fields.map(role => ({ role, text: raw.text })) : requested;
    for (const { role, text } of roles) {
      if (!role) { add(text); continue; }
      if (role === 'evidence' || seen.has(event.key + ':' + role)) continue;
      seen.add(event.key + ':' + role);
      const actual = role === 'when' ? ['day', 'start'].filter(kind => event.fields.some(fact => fact.kind === kind)) : [role];
      if (!actual.length) {
        missing(text, block(missingCopy.map((line, index) => line.replace('{role}', descriptions.when[index]))));
        continue;
      }
      for (const slot of actual) {
        const result = resolvedField(event, slot, unclear, lang);
        if (result.known) {
          add(text, { answer: result.copy });
          verifiedFields.push({ event: event.key, slot });
        } else missing(text, result.copy);
      }
    }
  }
  const unique = new Set(verifiedFields.map(item => item.event));
  const noticeFocus = unique.size === 1 ? { event: verifiedFields[0].event,
    fields: [...new Set(verifiedFields.map(item => item.slot))] } : undefined;
  for (const excess of units.slice(7)) add(excess.text);
  return checkedRequests({
    hint, requests, proofs,
    describeOpen: request => block(unresolvedObjectCopy, { field: request.text }, [{ text: request.text, lang }]),
    details: { context: { noticeFocus },
      sources: [source(lang === 'en' ? 'english.reading.notice-facts' : 'japanese.reading.notice-facts', '按学习者原文核对通知信息')] },
  });
}
