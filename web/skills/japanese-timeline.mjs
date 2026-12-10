import { block, clarifyBlock } from '../i18n/lesson-blocks.mjs';
import { compareEvidenceOrder } from './evidence-order.mjs';

const later = /^(?:そのあと|その後|次に|それから|続いて)[、,\s]*/u;
const earlier = /^(?:その前に|それより前に|そのまえに)[、,\s]*/u;
const hypothetical = /(?:もし|仮に|だとしたら|だったら|場合には|と仮定|とすると)/u;
const uncertainty = /かもしれ|だろう|つもり|予定|しなかった|しませんでした|とは限ら/u;
const inline = /^(.*?)((?:する|した|着く|着いた|開ける|閉める|返す|送る|始まる|終わる|出る|来る|行く|買う|読む|洗う|書く|返した|開けた|入る)(?:より|の)?(?:前|後)に)[、,\s]*(.+)$/u;
const clauses = /[。！？]/u;
const quotedLines = /[「『“«]([^」』”»]{3,180})[」』”»]/gu;
const cleanLine = text => text.trim().replace(/[。！？]+$/u, '');
const askOrder = /(?:順番|順序|先に.{0,25}(?:した|行った|何|どちら)|どちら.{0,25}(?:先|前)|どっちが先|どれが先|どの.{0,8}(?:先|順[序番])|の前に何|の後に何)|\b(?:which|what)\b[^.!?]{0,55}\b(?:first|order|before|after)\b/iu;
const proofQuery = /(?:順序|順番|先になった|どちらが先).{0,28}(?:根拠|原文|本文|引用)|(?:根拠|原文|本文|引用).{0,30}(?:順番|順序|先後|先[・と]後)|\b(?:quote|which words)\b[^?!]{0,55}\b(?:order|sequence|first)\b/iu;
const categories = [
  ['return', /返却|返(?:す|し|した)|戻(?:す|し)|返した/u],
  ['call', /電話|連絡を入|かけ直/u],
  ['open', /開店|開館|開(?:け|く|いた)|オープン/u],
  ['close', /閉店|閉館|閉(?:め|じ|じた|まる|まった)/u],
  ['send', /送信|送付|送(?:る|り|った)|メールを出/u],
  ['print', /印刷|プリントを?し/u],
  ['write', /書(?:く|いて|い[たて]|き)|記入/u],
  ['arrive', /到着|着(?:く|い[たて]|き)/u],
  ['leave', /出発|出かけ|出(?:た|る|まし)|発車/u],
  ['eat', /食事|食べ|朝食をと/u],
  ['read', /読(?:む|み|ん[だで])|読書/u],
  ['check', /確認|調べ|点検/u],
  ['start', /始(?:め|ま)|開始/u],
  ['finish', /終了|終(?:え|わ)|片付け/u],
  ['buy', /買(?:う|っ[たて]|い)|購入/u],
  ['meet', /会(?:う|っ[たて]|い)|面会/u],
  ['wash', /洗(?:う|っ[たて]|い)/u],
  ['enter', /入(?:る|っ[たて]|り)|入場/u],
  ['take', /乗(?:る|っ[たて]|り)|乗車/u],
];

function actions(value) {
  return categories.flatMap(([key, pattern]) => {
    const found = pattern.exec(value);
    if (!found) return [];
    const lead = value.slice(0, found.index);
    const anchor = /([\p{Script=Han}\p{Script=Katakana}ー]{1,18})(?:を|が|に|へ|から)\s*$/u.exec(lead)?.[1] ?? '';
    const actor = /(?:^|[、,])\s*([\p{Script=Han}\p{Script=Katakana}ー]{1,15})は/u.exec(lead)?.[1] ?? '';
    return [{ key, offset: found.index, anchor, actor }];
  }).sort((a, b) => a.offset - b.offset);
}

const copy = {
  ordered: ['Earlier · {first}. Later · {second}.', 'Primero · {first}. Después · {second}.',
    '先发生 · {first}。后发生 · {second}。', '先發生 · {first}。後發生 · {second}。',
    '先に · {first}。その後 · {second}。', '먼저 · {first}. 나중 · {second}.'],
  proof: ['Exact source · {line}', 'Texto exacto · {line}', '原句 · {line}', '原句 · {line}',
    '本文のことば · {line}', '본문 그대로 · {line}'],
  choose: ['The passage is saved. Quote the two actions you want to compare, or point to one sentence for each.',
    'El fragmento está guardado. Cita las dos acciones o señala una oración para cada una.',
    '原文已保存。请引用要比先后的两个动作，或指出每个动作对应的句子。',
    '原文已儲存。請引用要比先後的兩個動作，或指出每個動作對應的句子。',
    '本文は保存されています。順序を比べたい二つの動作を引用するか、それぞれの文を指定してください。',
    '본문은 저장했어요. 순서를 비교할 두 행동을 인용하거나 각 행동의 문장을 알려주세요.'],
  sourceOnly: ['That change is a new assumption. The saved passage does not establish it. Point to a sentence if you want to compare its wording.',
    'Ese cambio es un supuesto nuevo. El texto guardado no lo establece. Puedes señalar una oración para comparar la redacción.',
    '这个变化是新的假设，原文没有证实。可以指出一句原文来比较措辞。',
    '這個變化是新的假設，原文沒有證實。可以指出一句原文來比較措辭。',
    'その変更は新しい仮定です。保存した本文では確認できません。言い方を比べたい文があれば示してください。',
    '그 변화는 새로운 가정이에요. 저장한 원문에는 근거가 없어요. 비교할 문장이 있다면 알려 주세요.'],
  quotedProof: ['This is one of the lines used for the order. Read it with the other cited line.',
    'Es una de las frases que indican el orden. Léela junto con la otra cita.',
    '这一句是顺序的依据之一，请与另一条引句连起来读。',
    '這一句是順序的依據之一，請與另一條引句連起來讀。',
    '順序の根拠の一つです。もう一つの引用と合わせて読みましょう。',
    '순서를 보여 주는 문장 중 하나예요. 다른 인용문과 함께 읽어 보세요.'],
  missing: ['The saved lines do not give a clear link between those actions. Point to a line that states their order.',
    'Las líneas guardadas no dan un vínculo claro entre esas acciones. Señala la oración que indica el orden.',
    '已保存的句子没有明确连起这两个动作。请指出写明先后的原句。',
    '已儲存的句子沒有明確連起這兩個動作。請指出寫明先後的原句。',
    '保存した文では二つの動作の順序が明確につながりません。順序が書かれた文を指定してください。',
    '저장한 문장은 두 행동의 순서를 분명히 연결하지 않아요. 순서를 보여 주는 문장을 알려주세요.'],
  conflict: ['These source phrases give different orders. Check which comes first: {line}.',
    'Estas citas dan órdenes distintos. Comprueba qué ocurre primero: {line}.',
    '下列原文给出的先后冲突。请核对发生顺序：{line}。', '下列原文給出的先後衝突。請核對發生順序：{line}。',
    '順序の記述が食い違っています。実際にどちらが先か確認してください：{line}。',
    '원문에서 순서가 서로 달라요. 무엇이 먼저인지 확인해 주세요. {line}.'],
};

const rendered = (kind, values) => block(copy[kind], values, Object.values(values).map(text => ({ text, lang: 'ja' })));

const quotedEvidence = text => /(?:根拠|証拠|引用)/u.test(text) && [...text.matchAll(quotedLines)].length === 1;
export const asksJapaneseTimeline = text => askOrder.test(text) || proofQuery.test(text);

function sourceEvents(material) {
  const events = [];
  const edges = [];
  let previous;
  const phrases = material.split(clauses).map(text => text.trim()).filter(Boolean);
  for (const line of phrases) {
    if (uncertainty.test(line) || hypothetical.test(line)) { previous = undefined; continue; }
    const pair = inline.exec(line);
    const first = pair && actions(pair[1] + pair[2]);
    const next = pair && actions(pair[3]);
    if (pair && first.length === 1 && next.length === 1 && first[0].key !== next[0].key) {
      const left = { index: events.length, raw: pair[1] + pair[2], ...first[0] };
      const right = { index: events.length + 1, raw: pair[3], ...next[0] };
      events.push(left, right);
      const [before, after] = /前に$/u.test(pair[2]) ? [right, left] : [left, right];
      edges.push({ before: before.index, after: after.index, evidence: [line] });
      previous = { event: after, line };
      continue;
    }
    const kind = actions(line);
    if (kind.length !== 1) { previous = undefined; continue; }
    const event = { index: events.length, raw: line, ...kind[0] };
    events.push(event);
    if (previous && (later.test(line) || earlier.test(line))) {
      const [before, after] = earlier.test(line) ? [event, previous.event] : [previous.event, event];
      edges.push({ before: before.index, after: after.index, evidence: [previous.line, line] });
    }
    previous = { event, line };
  }
  return { events, edges };
}

function compatible(target, event) {
  return target.key === event.key &&
    (!target.anchor || target.anchor === event.anchor) &&
    (!target.actor || target.actor === event.actor);
}

function conflictingQuotes(events, edges, targets) {
  if (targets.length !== 2) return null;
  const direct = edges.filter(edge => edge.evidence.length === 1 &&
    events[edge.before].anchor && events[edge.after].anchor);
  for (const first of direct) {
    const a = events[first.before], b = events[first.after];
    if (!(compatible(targets[0], a) && compatible(targets[1], b) ||
        compatible(targets[1], a) && compatible(targets[0], b))) continue;
    const reverse = direct.find(edge => edge !== first &&
      compatible(a, events[edge.after]) && compatible(events[edge.after], a) &&
      compatible(b, events[edge.before]) && compatible(events[edge.before], b));
    if (reverse) return [...first.evidence, ...reverse.evidence];
  }
  return null;
}

export function japaneseTimeline(material, query, prior) {
  const hypotheticalQuestion = hypothetical.test(query) &&
    (asksJapaneseTimeline(query) || prior?.material === material && /本文|原文|書いて|text|passage/iu.test(query));
  if (hypotheticalQuestion) return { clarification: clarifyBlock(block(copy.sourceOnly)) };
  const quoteOfSequence = prior?.material === material && quotedEvidence(query);
  if (!asksJapaneseTimeline(query) && !quoteOfSequence) return null;
  const { events, edges } = sourceEvents(material);
  const priorProof = prior?.material === material && Array.isArray(prior.lines) &&
    prior.lines.length && prior.lines.every(line => material.includes(line)) ? prior.lines : null;
  if (quoteOfSequence) {
    const [quoted] = query.matchAll(quotedLines);
    const current = cleanLine(quoted[1]);
    if (!priorProof?.includes(current)) return { clarification: clarifyBlock(block(copy.choose)) };
    return { parts: [block(copy.quotedProof), ...priorProof.map(line => rendered('proof', { line }))], lines: priorProof };
  }
  if (proofQuery.test(query) && priorProof) {
    return { parts: priorProof.map(line => rendered('proof', { line })), lines: priorProof };
  }
  const named = actions(query);
  const distinct = [...new Map(events.map(event => [event.key + '|' + event.anchor + '|' + event.actor, event])).values()];
  const types = !named.length && distinct.length === 2 && /(?:どちら|どっち|どれ|何が)(?:が)?先/u.test(query)
    ? distinct : named;
  const contradiction = conflictingQuotes(events, edges, types);
  if (contradiction) return { clarification: clarifyBlock(rendered('conflict', { line: contradiction.join(' / ') })) };
  let candidates = types.map(target => events.filter(event => compatible(target, event)));
  if (!candidates.length && edges.length === 1 && /(?:何が先|先に何を|どの.{0,7}順番)/u.test(query)) {
    candidates = [[events[edges[0].before]], [events[edges[0].after]]];
  }
  if (candidates.length !== 2 || candidates.some(list => list.length !== 1)) return { clarification: clarifyBlock(block(copy.choose)) };
  const answer = compareEvidenceOrder(edges, candidates[0][0].index, candidates[1][0].index);
  if (answer.status !== 'ordered') return { clarification: clarifyBlock(block(copy.missing)) };
  const lines = answer.evidence.slice(0, 5);
  return {
    parts: [rendered('ordered', { first: events[answer.first].raw, second: events[answer.second].raw }),
      ...lines.map(line => rendered('proof', { line }))], lines,
  };
}
