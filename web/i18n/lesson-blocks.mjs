const locales = ['en', 'es', 'zh-Hans', 'zh-Hant', 'ja', 'ko'];

/** Source quotes remain verbatim and keep their own language when the UI switches. */
export function block(strings, values = {}, source = []) {
  return {
    lines: strings.map(line => line.replace(/\{(\w+)\}/gu, (mark, name) => Object.hasOwn(values, name) ? values[name] : mark)),
    source,
  };
}

export function verifiedBlocks(hint, explanation, facts, details) {
  return {
    support: 'supported',
    hint: hint.lines[2], explanation: explanation.lines[2], facts: facts.map(fact => fact.lines[2]),
    studyBlocks: { hint: [hint], answer: [explanation, ...facts] },
    ...details,
  };
}

export function attemptFeedback(hint, diagnosis, facts, evidence) {
  return verifiedBlocks(hint, diagnosis, facts, {
    coaching: true, preservePlan: true, retainStudy: true, doNotRank: true,
    sources: [evidence],
  });
}

export function clarifyBlock(copy) {
  return { support: 'clarify', facts: [], clarification: copy.lines[2], studyBlocks: { clarification: [copy] } };
}

const moreFields = [
  'Send the remaining questions one at a time.', 'Envía las preguntas restantes de una en una.',
  '其余小问请逐个提交。', '其餘小問請逐個提交。',
  '残りの質問は一つずつ送ってください。', '나머지 질문은 하나씩 보내 주세요.',
];

/** A locally parsed task can teach the fields it proved while leaving the other questions open. */
export function checkedReadout({ hint, checked, open, details, omitted = false, counts = null }) {
  const facts = checked.slice(0, 6);
  const pending = open.slice(0, 5);
  if (omitted || checked.length > facts.length || open.length > pending.length) pending.push(block(moreFields));
  const count = counts?.total ?? facts.length + pending.length;
  const coverage = count > 1 ? { status: pending.length ? 'partial' : 'covered', answered: counts?.answered ?? facts.length, total: count } : null;
  if (!facts.length) {
    return { ...clarifyBlock(pending[0] ?? hint), preservePlan: true,
      ...(coverage && { coverage, coverageNotes: pending.slice(1) }) };
  }
  return verifiedBlocks(hint, facts[0], facts.slice(1), {
    ...details, doNotRank: true, preservePlan: true,
    ...(coverage && { coverage, coverageNotes: pending }),
    ...(pending.length && { coaching: true }),
  });
}

/** A proof covers only the requested item whose id it names. Missing items stay visible. */
export function checkedRequests({ hint, requests, proofs, describeOpen, details }) {
  const checked = [];
  const open = [];
  for (const request of requests) {
    const proof = proofs.get(request.id);
    if (proof?.answer && checked.length < 6) checked.push(proof.answer);
    else open.push(proof?.missing ?? describeOpen(request));
  }
  return {
    ...checkedReadout({ hint, checked, open, details, counts: { answered: checked.length, total: requests.length } }),
    requestCoverage: true,
    ...(checked.length && details?.preservePlan === false ? { preservePlan: false } : {}),
  };
}

function renderBlock(copy, language, index) {
  if (!Array.isArray(copy?.lines) || typeof copy.lines[index] !== 'string') return null;
  const text = copy.lines[index];
  const quotes = (Array.isArray(copy.source) ? copy.source : []).filter(quote =>
    ['en', 'ja'].includes(quote?.lang) && typeof quote.text === 'string' && quote.text.length > 0);
  const runs = [];
  let cursor = 0;
  for (const quote of quotes) {
    const start = text.indexOf(quote.text, cursor);
    if (start < 0) continue;
    if (cursor < start) runs.push({ text: text.slice(cursor, start) });
    runs.push({ text: quote.text, lang: quote.lang, learnerData: true });
    cursor = start + quote.text.length;
  }
  if (!runs.length) return { text, lang: language };
  if (cursor < text.length) runs.push({ text: text.slice(cursor) });
  if (runs.length === 1 && runs[0].lang && runs[0].text === text) return { text, lang: runs[0].lang };
  return { text, lang: language, runs };
}

export function studyTurnParts(message, language) {
  if (!Array.isArray(message?.studyBlocks) || message.role !== 'assistant') return null;
  const index = Math.max(0, locales.indexOf(language));
  const paragraphs = message.text.split(/\n\s*\n/u);
  const blocks = new Map(message.studyBlocks.slice(0, 6).map(copy => [copy?.lines?.[2], copy]));
  const parts = paragraphs.map(text => renderBlock(blocks.get(text), language, index));
  return parts.every(Boolean) && parts.length ? parts : null;
}

export function coverageNoteParts(notes, language) {
  const index = Math.max(0, locales.indexOf(language));
  return notes.map(note => renderBlock(note, language, index)).filter(Boolean);
}
