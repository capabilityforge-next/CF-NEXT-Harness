import { block, clarifyBlock } from '../i18n/lesson-blocks.mjs';
import { normalizeText } from '../skills/common.mjs';
import { routeBranch } from '../skills/motion-route.mjs';
import { questionPlan } from '../skills/question-coverage.mjs';
import { excludesRecordedStopTime, recordedTimingPlan } from '../skills/recorded-timing.mjs';
import { hasRouteReadLimit, independentOpenRouteQuestion, routeMetricRequests } from '../skills/route-requests.mjs';
import { teachingBlocks } from './tutor.mjs';

const scopeCopy = [
  'Which time should I use: the whole trip with stops, only movement, or only stops? To use a subset of legs, name those legs. The saved trip is unchanged.',
  '¿Qué tiempo debo usar: todo el viaje con paradas, solo el movimiento o solo las paradas? Si quieres solo algunos tramos, indícalos. El viaje guardado no ha cambiado.',
  '用哪一种时间：含停留的全程、只算移动，还是只算停留？若只算几段，请指出是哪几段。行程记录未改动。',
  '要用哪一種時間：含停留的全程、只算移動，還是只算停留？若只算幾段，請指出是哪幾段。行程紀錄未改動。',
  '停止を含む全行程、移動のみ、停止のみのどの時間を使うか教えてください。一部の区間なら、その区間を指定してください。行程の記録はそのままです。',
  '정차를 포함한 전체 시간, 이동 시간, 정차 시간 중 어느 것을 쓸까요? 일부 구간만 계산하려면 구간을 지정해 주세요. 저장한 이동 기록은 그대로예요.',
];
const targetCopy = [
  'For this saved trip, tell me which result to check and whether to count stops. You can ask for average speed, time, distance or signed displacement.',
  'Para este viaje guardado, indica qué resultado quieres comprobar y si cuentan las paradas. Puedes pedir rapidez media, tiempo, distancia o desplazamiento con signo.',
  '请指出要核对这段行程的哪个量、是否计入停留。可以问平均速率、用时、路程或带符号位移。',
  '請指出要核對這段行程的哪個量、是否計入停留。可以問平均速率、用時、路程或帶符號位移。',
  'この行程で確認する量と、停止を含めるかを指定してください。平均の速さ、時間、道のり、符号付き変位を質問できます。',
  '저장한 이동에서 확인할 양과 정차를 포함할지 알려주세요. 평균 속력, 시간, 이동 거리 또는 부호가 있는 변위를 물을 수 있어요.',
];
const movingScopeCopy = [
  'You asked to leave out stops. I need a clear moving-only time or average, or the specific moving legs to count.',
  'Pediste que excluyera las paradas. Indica el tiempo o la rapidez solo en movimiento, o los tramos que debo contar.',
  '你要求排除停留。请确认要的是仅运动用时、仅运动平均速率，还是指定几段的结果。',
  '你要求排除停留。請確認要的是僅移動用時、僅移動平均速率，還是指定幾段的結果。',
  '停止を除く指定を確認しました。移動だけの時間、平均の速さ、または対象の移動区間を指定してください。',
  '정차를 빼 달라는 요청을 확인했어요. 이동 시간, 이동 중 평균 속력, 또는 계산할 구간을 지정해 주세요.',
];

function timedRecords(context) {
  return [context?.trip, context?.tripClock, context?.tripDraft?.model, context?.tripDraft?.clock]
    .filter(Boolean);
}

function belongsToRecord(proof, previous, computed) {
  const records = timedRecords(previous);
  if (proof.reference === 'original') return proof.record === previous.originalTrip;
  if (proof.reference === 'confirmed-directions') {
    return computed?.trip === proof.record && records.some(record => record.givens === proof.record.givens);
  }
  if (proof.reference === 'confirmed-clock') {
    return computed?.tripClock === proof.record && records.includes(proof.previousRecord);
  }
  if (proof.reference === 'confirmed-route-edit') {
    return computed?.trip === proof.record && records.includes(proof.previousRecord);
  }
  return records.includes(proof.record);
}

function shownCount(proof, shown) {
  return proof.requested.filter(item => item.metric && proof.proven.some(result =>
    result.id === item.id && result.metric === item.metric && shown.includes(result.answer.lines[2]) &&
    (result.values === undefined || result.values.every(Number.isFinite)))).length;
}

function respectsMovingScope(proof, shown) {
  return proof.proven.every(({ metric, answer }) => !shown.includes(answer.lines[2]) ||
    ['moving', 'moving-speed', 'distance', 'displacement'].includes(metric));
}

/** Decide whether the actual, about-to-be-saved answer can carry a check for this route. */
export function checkRouteReply(lesson, { question, phase, priorContext }) {
  if (phase === 'hint' || lesson?.support !== 'supported') return lesson;
  const records = timedRecords(priorContext);
  if (!records.length || !lesson.sources?.some(({ id }) => /^physics\.distance\.route-(?:average|clock)$/u.test(id))) return lesson;
  const { units, alternate } = questionPlan(question);
  const excludingStops = units.some(unit => unit.scope === 'recorded' && excludesRecordedStopTime(unit.text));
  const typed = recordedTimingPlan(question, records[0]?.actor);
  const mixedViews = typed?.requests.some(({ metric }) => /^elapsed(?:-|$)/u.test(metric ?? '')) &&
    typed.requests.some(({ metric }) => /^moving(?:-|$)/u.test(metric ?? ''));
  const requireMovingProof = excludingStops && !mixedViews;
  const clarifyMoving = () => ({ ...clarifyBlock(block(movingScopeCopy)), preservePlan: true });
  if (lesson.branchScope === 'hypothesis' && units.every(unit => unit.scope === 'hypothesis')) return lesson;

  const shown = teachingBlocks(lesson, phase);
  const proof = lesson.routeProof;
  const recordPlan = typed ?? routeMetricRequests(question, { single: true });
  if (recordPlan?.scopeOpen && !recordPlan.requests.some(({ metric }) => metric)) {
    return { ...clarifyBlock(block(scopeCopy)), preservePlan: true };
  }
  if (proof && belongsToRecord(proof, priorContext, lesson.context) &&
      normalizeText(proof.question) === normalizeText(question)) {
    if (requireMovingProof && !respectsMovingScope(proof, shown)) return clarifyMoving();
    if (typed && (typed.requests.length !== proof.requested.length ||
        typed.requests.some(({ id, metric }) => !proof.requested.some(item => item.id === id && item.metric === metric)))) {
      return { ...clarifyBlock(block(scopeCopy)), preservePlan: true };
    }
    if (recordPlan?.scopeOpen &&
        proof.proven.some(({ id, metric, answer }) => shown.includes(answer.lines[2]) &&
          !recordPlan.requests.some(request => request.id === id && request.metric === metric))) {
      return { ...clarifyBlock(block(scopeCopy)), preservePlan: true };
    }
    const proven = shownCount(proof, shown);
    if (proven === proof.requested.length && proven > 0) return lesson;
    if (proven && lesson.coverage?.status === 'partial' &&
        lesson.coverage.answered === proven && lesson.coverage.total === proof.requested.length) return lesson;
  }
  // When the whole turn was not solved by one typed plan, validate each recorded
  // subquestion against the same saved route. A modifier which did not bind to
  // an output is never permission to fall back to the elapsed-time view.
  if (!alternate && units.length > 1) {
    const published = [...shown, ...(lesson.coverageNotes ?? []).map(note => note.lines[2])];
    const parts = units.filter(({ scope }) => scope === 'recorded').map(unit => {
      const part = routeBranch(unit, priorContext)?.routeProof;
      const valid = part && belongsToRecord(part, priorContext) && part.requested.length > 0 &&
        (!excludesRecordedStopTime(unit.text) || respectsMovingScope(part, published));
      return { unit, proof: valid ? part : null, shown: valid ? shownCount(part, published) : 0 };
    });
    const allRecordedBound = parts.length > 0 &&
      parts.every(part => part.shown || independentOpenRouteQuestion(part.unit.text));
    const source = parts.find(part => part.shown && proof &&
      normalizeText(part.proof.question) === normalizeText(proof.question) &&
      shownCount(proof, shown) >= 1 && belongsToRecord(proof, priorContext, lesson.context));
    if (allRecordedBound && parts.some(part => part.shown)) {
      if (lesson.coverage?.status === 'comparison' && parts.every(part => part.shown)) return lesson;
      if (lesson.coverage?.status === 'partial' && source && !requireMovingProof) return lesson;
      if (parts.length === units.length && parts.every(part => part.proof && part.shown === part.proof.requested.length)) return lesson;
    }
  }
  if (requireMovingProof) return clarifyMoving();
  // An edit may commit its newly confirmed record, but cannot claim to cover an
  // unresolved scope. Edits which produce a typed proof were checked above.
  if (lesson.routeSourceEdit && !recordPlan?.scopeOpen) return { ...lesson, coaching: true, doNotRank: true };
  return { ...clarifyBlock(block(hasRouteReadLimit(question) || recordPlan?.scopeOpen ? scopeCopy : targetCopy)), preservePlan: true };
}
