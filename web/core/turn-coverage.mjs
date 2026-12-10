import { block } from '../i18n/lesson-blocks.mjs';
import { balanceBranch, balanceQuestionNeedsWhole } from '../skills/chemistry.mjs';
import { asksLineFocusEdit } from '../skills/math.mjs';
import { motionDistanceRead } from '../skills/physics.mjs';
import { showNumber } from '../skills/common.mjs';
import { routeBranch } from '../skills/motion-route.mjs';
import { differentRouteActor } from '../skills/route-requests.mjs';
import { triangleIntent, triangleTopicId } from '../skills/right-triangle.mjs';
import { SCENE_EDIT_NOT_CONFIRMED } from '../skills/number-edit.mjs';
import { clearQuestionLead, questionIdentity } from '../skills/question-coverage.mjs';
import { kanaReadAfterEdit } from '../skills/japanese.mjs';

const copy = {
  missing: [
    'Still open · “{question}”. Ask this part on its own and point to the condition or result you want to check.',
    'Queda por revisar · «{question}». Pregunta esta parte por separado e indica qué condición o resultado quieres comprobar.',
    '待核对 ·「{question}」。请单独问这一部分，并指出要核对的条件或结果。',
    '待核對 ·「{question}」。請單獨問這一部分，並指出要核對的條件或結果。',
    '未確認 ·「{question}」。確認したい条件や結果を一つ指定して、この部分を質問してください。',
    '추가 확인 · “{question}”. 확인하려는 조건이나 결과를 짚어 이 부분만 다시 물어보세요.',
  ],
  remainder: [
    'There are more questions in this turn. Send the remaining parts one at a time.',
    'Hay más preguntas en este turno. Envía las partes restantes de una en una.',
    '这轮还有其他小问。请把剩下的小问逐个发来。', '這輪還有其他小問。請把剩下的小問逐個發來。',
    'ほかの質問が残っています。残りを一つずつ送ってください。', '아직 남은 질문이 있어요. 나머지 질문을 하나씩 보내 주세요.',
  ],
};

const labels = {
  partial: ['Partly answered', 'Respuesta parcial', '仅回答部分', '僅回答部分', '一部を回答', '일부 답변'],
  comparison: ['Recorded and hypothetical', 'Datos e hipótesis', '实测与假设分列', '實測與假設分列', '記録と仮定', '기록과 가정'],
};
const locales = ['en', 'es', 'zh-Hans', 'zh-Hant', 'ja', 'ko'];

export function coverageLabel(status, locale) {
  return labels[status]?.[Math.max(0, locales.indexOf(locale))] ?? '';
}

const noteFor = unit => block(copy.missing, { question: questionIdentity(unit.text).slice(0, 145) });
const answers = lesson => lesson?.studyBlocks?.answer ?? [];

function coverageOutcome(lesson, coverage, notes = [], extra = {}) {
  return { ...lesson, coaching: coverage.status !== 'covered' || lesson.coaching, coverage, coverageNotes: notes, ...extra };
}

function requireOneChange(units) {
  return { support: 'clarify', facts: [], clarification: SCENE_EDIT_NOT_CONFIRMED, preservePlan: true,
    coverage: { status: 'partial', answered: 0, total: units.length } };
}

const motionFields = [
  /(?:\b(?:velocity|speed)\b|速度|速さ|속도)/iu,
  /(?:\b(?:time|duration)\b|时长|時長|时间|時間|시간)/iu,
  /(?:\b(?:origin|starting position)\b|起点|起點|原点|원점)/iu,
];
function atomicMotionChange(units, scene) {
  if (scene?.kind !== 'motion' || units.length > motionFields.length || units.some(({ scope }) => scope !== 'edit')) return false;
  const touched = units.map(({ text }) => motionFields.flatMap((pattern, index) => pattern.test(
    text.replace(/^.{0,42}(?:不变|不變|unchanged)[，,]\s*/iu, '')) ? [index] : []));
  return touched.every(entry => entry.length === 1) && new Set(touched.flat()).size === units.length;
}

function domainBranch(skillId, topicId, unit, lesson, priorContext, priorScene, settings) {
  if (skillId === 'chemistry' && topicId === 'balance') {
    return balanceBranch(unit, lesson.scene ?? priorScene, lesson.context ?? priorContext, settings, lesson.scenarioBalance, {
      newBoard: lesson.scene?.kind === 'balance', boundSource: lesson.balanceCountReference,
    });
  }
  if (skillId === 'physics' && topicId === 'distance') {
    return routeBranch(unit, lesson.context ?? priorContext);
  }
  return null;
}

// When an initial subquestion is open, a direct read of a separately named saved
// object can still be answered. This path cannot edit, infer a new object or change the plan.
function recoverRecordedParts(units, primary, { skillId, topicId, priorContext, priorScene, settings, boundProblem }) {
  if (!boundProblem?.confirmed || units[0].scope === 'edit') return null;
  const record = skillId === 'physics' && priorContext?.trip ?
    /\b(?:recorded|saved|actual|original|measured|given) (?:route|trip|journey|ride|run)\b|(?:原[题題]|已[记記]录|已記錄)的行程/iu :
    skillId === 'chemistry' && priorScene?.kind === 'balance' ?
      /\b(?:current|balanced|saved|original|given|checked) (?:equation|reaction)\b|(?:原[题題式]|已配平的)(?:方程|反[应應]式)?/iu : null;
  if (!record) return null;
  const parts = units.slice(1, 4).map(unit => {
    if (unit.scope !== 'recorded' || !record.test(unit.text) ||
        skillId === 'physics' && differentRouteActor(unit.text, boundProblem.text)) return { unit, result: null };
    const result = domainBranch(skillId, topicId, unit, {}, priorContext, priorScene, settings);
    return { unit, result };
  });
  const covered = ({ result }) => result?.support === 'supported' && result.branchScope === 'recorded' &&
    !['partial', 'comparison'].includes(result.coverage?.status) && answers(result).length > 0;
  const known = parts.filter(covered);
  if (!known.length) {
    if (!primary || !parts.some(({ result }) => result?.studyBlocks?.clarification?.length)) return null;
    return coverageOutcome(primary, { status: 'partial', answered: 0, total: units.length },
      parts.flatMap(({ unit, result }) => result?.studyBlocks?.clarification ?? [noteFor(unit)]),
      { preservePlan: true });
  }
  const first = known[0].result;
  const notes = [...(primary?.studyBlocks?.clarification ?? [noteFor(units[0])]),
    ...parts.flatMap(part => part.result === first ? [] : covered(part) ? answers(part.result).slice(0, 3)
      : part.result?.studyBlocks?.clarification ?? [noteFor(part.unit)])];
  if (units.length > 4) notes.push(block(copy.remainder));
  return coverageOutcome(first, { status: 'partial', answered: known.length, total: units.length }, notes,
    { scene: undefined, context: undefined, preservePlan: true, retainStudy: true, doNotRank: true });
}

function sameQuestion(left, right) {
  return questionIdentity(left).toLocaleLowerCase('und') === questionIdentity(right).toLocaleLowerCase('und');
}

function nativeCoverage(lesson, units) {
  const report = lesson?.answeredParts;
  if (!Array.isArray(report) || report.length !== units.length) return null;
  const exact = report.every((item, i) =>
    sameQuestion(item.text, units[i].text) || i === 0 &&
    questionIdentity(units[0].text).toLocaleLowerCase('und').endsWith(questionIdentity(item.text).toLocaleLowerCase('und')));
  return exact ? report : null;
}

export function coupledQuestions(units, skillId, topicId, scene) {
  if (units.length !== 2 || units[1].scope !== 'recorded') return false;
  const previous = units[0].text, next = questionIdentity(units[1].text);
  if (skillId === 'math' && topicId === 'linear') {
    return units[0].scope === 'edit' && asksLineFocusEdit(previous) &&
      /^(?:(?:what is|calculate|find|tell me) (?:the value of )?y(?: now| here)?|¿?cu[aá]nto vale y(?: ahora)?|(?:现在|現在)?y\s*(?:是多少|等[于於]多少))$/iu.test(next);
  }
  if (skillId === 'math' && topicId === triangleTopicId && scene?.kind === 'triangle') {
    const separator = units[0].scope === 'edit' ? '. ' : '? ';
    const action = triangleIntent(questionIdentity(previous) + separator + next, scene)?.type;
    return units[0].scope === 'edit' ? action === 'edit' : units[0].scope === 'recorded' && action === 'read-pair';
  }
  if (skillId === 'physics' && scene?.kind === 'motion' && units[0].scope === 'recorded' && motionDistanceRead(previous)) {
    return /^(?:in )?(?:which|what) direction(?: did it (?:move|travel|go))?$/iu.test(next);
  }
  if (skillId === 'math' && topicId === 'intersection') {
    if (units[0].scope === 'edit' &&
      /^(?:where do (?:(?:the |these |both )?lines|they) (?:intersect|cross|meet)|(?:where|what) is (?:the |their )(?:new |updated )?intersection(?: point)?)(?: now)?$/iu.test(next)) {
      return true;
    }
    const twoExpressions = (previous.match(/(?:^|[\s：:])y\s*=|(?<=比较|比較)y\s*=/giu) ?? []).length === 2;
    if (twoExpressions && /\b(?:at|for) (?:which|what) x\b[^.!?]{0,29}\b(?:equal|the same|agree)\b/iu.test(previous) &&
        /^(?:what (?:is|was)|give|find) (?:their|the) (?:common|shared) y(?:[- ](?:value|coordinate))?$/iu.test(next)) return true;
    return twoExpressions && /^(?:compare|比较|比較)/iu.test(previous) &&
      /^(?:find (?:their |the )?intersection(?: and explain how it satisfies both lines)?|求(?:出)?交点(?:[，,\s]*(?:并|並)(?:说说|說說|说明|說明)为什么这个点同时满足两条规则)?)$/iu
        .test(questionIdentity(next.replace(/\s*先给我提示。?$/u, '')));
  }
  if (skillId === 'japanese' && topicId === 'kana') return kanaReadAfterEdit(previous, next);
  if (skillId === 'japanese' && topicId === 'reading' && /^\s*お知らせ\s*[:：]/u.test(previous)) {
    return /^(?:根拠|本文の根拠|理由となる文)も?(?:教えて|示して)ください$/u.test(next);
  }
  if (skillId === 'chemistry' && topicId === 'atom-count') {
    return units[0].scope === 'hypothesis' &&
      /\b(?:atoms?|molecules?|particles?)\s+(?:of|with)\s+(?:the )?same formula\b/iu.test(previous) &&
      /^how many atoms (?:of (?:each|every) (?:kind|element)|in total) (?:are|would be) there(?: now)?$/iu.test(next);
  }
  if (skillId === 'science' && topicId === 'variables') {
    return /^what should (?:i|we) measure$/iu.test(previous.split(/[.!?。]\s*/u).at(-1).trim()) &&
      /^what (?:conditions|variables|factors) should (?:i|we) (?:keep the same|hold constant)$/iu.test(next.replace(/\?\s*Just give me a hint$/iu, ''));
  }
  if (skillId === 'science' && topicId === 'genetics') {
    return units[0].scope === 'edit' &&
      /^(?:what is the (?:chance|probability) of (?:a )?(?:white|purple) flowers?(?: now)?|what fraction (?:is|would be) recessive)$/iu.test(next);
  }
  return false;
}

function zeroDisplacementCheck(remaining, primary) {
  if (remaining.length !== 1 || !primary?.context?.twoLeg ||
      !/^(?:is the total distance zero if (?:the )?displacement is zero|does zero displacement (?:necessarily )?mean zero (?:total )?distance)$/iu
        .test(questionIdentity(remaining[0].text))) return null;
  const { legs } = primary.context.twoLeg;
  const signed = legs.map(leg => leg.velocity * leg.time);
  const sum = signed.reduce((total, part) => total + part, 0);
  const distance = signed.reduce((total, part) => total + Math.abs(part), 0);
  return block([
    'Zero displacement means the finish is at the start. Distance counts every segment. Here the displacement is {sum} m and the distance is {distance} m.',
    'Con desplazamiento cero se termina en el punto de partida. La distancia cuenta todos los tramos. Aquí son {sum} m de desplazamiento y {distance} m de distancia.',
    '位移为零表示终点与起点相同。路程要累加走过的每段长度。这次位移 {sum} m，路程 {distance} m。',
    '位移為零表示終點與起點相同。路程要累加走過的每段長度。這次位移 {sum} m，路程 {distance} m。',
    '変位が 0 なら終点は出発点と同じです。道のりは各区間の長さの合計です。今回は変位 {sum} m、道のり {distance} m です。',
    '변위가 0이면 출발점으로 돌아온 거예요. 이동 거리는 모든 구간의 길이를 더합니다. 이 경우 변위는 {sum} m, 이동 거리는 {distance} m예요.',
  ], { sum: showNumber(sum), distance: showNumber(distance) });
}

// A partition never changes the stored source. Only the primary recorded solution can set
// the scene. Additional worked states are answer blocks, never edits to the saved lesson.
export function evaluateTurnCoverage(plan, { derive, skillId, topicId, phase, priorContext, priorScene, settings, confirmedSource, boundProblem }) {
  const { units, alternate } = plan;
  if (units.length === 1) return derive(undefined, units[0]);
  if (!alternate && coupledQuestions(units, skillId, topicId, priorScene)) return derive();
  if (!alternate && skillId === 'chemistry' && topicId === 'balance' && balanceQuestionNeedsWhole(units)) return derive();
  if (!alternate && skillId === 'physics' && atomicMotionChange(units, priorScene)) return derive();
  if (confirmedSource || priorScene?.kind === 'triangle' && units[0].scope !== 'recorded') {
    const full = derive();
    if (full.support === 'clarify') return full;
  }
  if (alternate || units.slice(1).some(unit => unit.scope === 'edit')) return requireOneChange(units);
  if (skillId === 'physics' && topicId === 'distance' && units.every(unit => unit.scope === 'recorded')) {
    const combined = derive();
    if (combined?.requestCoverage) return combined;
  }
  const first = units[0];
  const candidate = derive(first.text, first);
  const primary = first.scope === 'hypothesis' && candidate?.support === 'supported'
    ? candidate.branchScope === 'hypothesis' ? { ...candidate, scene: undefined, context: undefined, preservePlan: true } : null
    : candidate;
  if (skillId === 'physics' && topicId === 'distance' && first.scope === 'recorded' &&
      primary?.support !== 'supported' && candidate?.routeDraft?.model) {
    const retained = { ...priorContext, tripDraft: candidate.routeDraft };
    const branches = units.slice(1, 4).map(unit => ({ unit, result: unit.scope === 'recorded' ? routeBranch(unit, retained) : null }));
    const proven = branches.filter(({ result }) => result?.support === 'supported' && result.branchScope === 'recorded');
    if (proven.length) {
      const leading = proven[0].result;
      const unresolvedFirst = phase === 'hint' ? [noteFor(first)] : candidate.studyBlocks?.clarification ?? [noteFor(first)];
      const notes = [...unresolvedFirst,
        ...branches.flatMap(({ unit, result }) => result === leading ? [] : result?.support === 'supported'
          ? phase === 'hint' ? [] : answers(result) : result?.studyBlocks?.clarification ?? [noteFor(unit)])];
      if (units.length > 4) notes.push(block(copy.remainder));
      return coverageOutcome({ ...leading, context: leading.context ?? retained, retainStudy: false },
        { status: 'partial', answered: phase === 'hint' ? 0 : proven.length, total: units.length }, notes);
    }
  }
  if (skillId === 'physics' && topicId === 'distance' && (candidate?.context?.tripDraft || candidate?.routeDraft) &&
      units.every(({ scope, text }) => scope === 'recorded' && /\b(?:trip|moving|speed|average|distance)\b/iu.test(text))) {
    const full = derive();
    if (full?.support === 'clarify' && full.routeDraft) return full;
  }

  if (phase === 'hint') {
    return primary?.support === 'supported' ? { ...primary, coaching: true, doNotRank: true } : primary;
  }

  // A skill can report particular jointly answered targets, but must account for each
  // requested clause. The unpartitioned answer is never trusted just for returning "supported".
  if (skillId === 'science' && topicId === 'evidence') {
    const combined = derive(undefined, units[0]);
    const report = nativeCoverage(combined, units);
    if (combined?.support === 'supported' && report) {
      const answered = report.filter(part => part.handled).length;
      const status = answered !== units.length ? 'partial' : units.some(unit => unit.scope === 'hypothesis') ? 'comparison' : 'covered';
      return coverageOutcome(combined, { status, answered, total: units.length });
    }
  }

  if (primary?.support !== 'supported') {
    const known = recoverRecordedParts(units, primary, { skillId, topicId, priorContext, priorScene, settings, boundProblem });
    if (known) return known;
    const fallback = primary ?? { support: 'clarify', facts: [] };
    return coverageOutcome(fallback, { status: 'partial', answered: 0, total: units.length },
      units.slice(fallback.clarification ? 1 : 0, 4).map(noteFor), { preservePlan: true });
  }

  const displacement = skillId === 'physics' && zeroDisplacementCheck(units.slice(1), primary);
  if (displacement) return coverageOutcome(primary, { status: 'covered', answered: 2, total: 2 }, [displacement]);

  const proven = locallyProvenRelatedParts(primary, units.slice(1), { derive, skillId, topicId });
  if (proven) {
    return coverageOutcome(proven, { status: 'covered', answered: units.length, total: units.length });
  }

  const counted = primary.requestCoverage ? primary.coverage : null;
  let answered = counted?.answered ?? 1;
  let total = (counted?.total ?? 1) + units.length - 1;
  let scenarioBalance = primary.scenarioBalance;
  const notes = [...(counted ? primary.coverageNotes ?? [] : [])];
  const remaining = units.slice(1);
  for (const unit of remaining.slice(0, 3)) {
    const branchBasis = scenarioBalance === primary.scenarioBalance ? primary : { ...primary, scenarioBalance };
    const branch = domainBranch(skillId, topicId, unit, branchBasis, priorContext, priorScene, settings);
    if (branch?.support === 'supported' && branch.branchScope === unit.scope && answers(branch).length) {
      const branchCounts = branch.requestCoverage ? branch.coverage : null;
      notes.push(...answers(branch).slice(0, 6));
      if (branchCounts) notes.push(...(branch.coverageNotes ?? []));
      scenarioBalance = branch.scenarioBalance ?? scenarioBalance;
      total += (branchCounts?.total ?? 1) - 1;
      answered += branchCounts?.answered ?? 1;
    } else if (branch?.studyBlocks?.clarification?.length) {
      notes.push(...branch.studyBlocks.clarification);
    } else {
      notes.push(noteFor(unit));
    }
  }
  if (remaining.length > 3) notes.push(block(copy.remainder));
  const status = answered !== total ? 'partial' : units.some(unit => unit.scope === 'hypothesis') ? 'comparison' : 'covered';
  return coverageOutcome(primary, { status, answered, total }, notes,
    !primary.scene && priorScene ? { preservePlan: true } : {});
}

function locallyProvenRelatedParts(primary, remaining, { derive, skillId, topicId }) {
  if (remaining.length !== 1 || remaining[0].scope !== 'recorded') return null;
  const question = clearQuestionLead(remaining[0].text);
  const isEvidencePrompt = /^(?:which|what) (?:(?:part|words?|line|sentence)[^?!]* supports? (?:that|your answer|this)|(?:evidence|words?) (?:guides?|support|tells?) (?:you|that))\s*[?!]?$/iu.test(question) ||
    /^which part of the sentence tells you which form to use\??$/iu.test(question);
  const source = primary.sources?.[0]?.id;
  if (skillId === 'english' && /^english\.(?:reading\.supplied-(?:words|notice|cause)|past\.time-choice)$/u.test(source ?? '') &&
      isEvidencePrompt && answers(primary).some(item => item.source?.length)) return primary;
  if (source === 'english.reading.supplied-notice' && /^where[?!.]*$/iu.test(question) &&
      primary.context?.noticeType === 'time') return primary;
  const connectorPunctuation = /^(?:what happens to the comma|explain the comma|(?:what|which) punctuation(?: mark)? (?:goes|belongs|do (?:i|we) use|should (?:i|we) use) (?:between|to separate) the (?:two )?clauses)[.?!]*$/iu;
  const commaPlacement = /^where(?: exactly)? (?:does|should|would) (?:(?:a|the) comma go|(?:i|we|you) (?:put|place) (?:a|the) comma)(?: in (?:the|this) sentence)?[.?!]*$/iu;
  const referencedPlacement = /^where(?: exactly)?(?: (?:does|should|would) (?:it go|(?:i|we|you) (?:put|place) it))?[.?!]*$/iu.test(question) &&
    /\bcomma\b|逗[号號]/iu.test(primary.context?.question ?? '');
  if (source === 'english.connectors' && (connectorPunctuation.test(question) || commaPlacement.test(question) || referencedPlacement) &&
      /句首.{0,20}逗号/u.test(primary.explanation)) return primary;
  if (source?.startsWith('english.reading.') && !source.includes('.supplied-') &&
      /^is the reason stated directly or inferred[.?!]*$/iu.test(question) &&
      /^which (?:two |three )?(?:sentences|words|lines) show the evidence\??$/iu.test(clearQuestionLead(primary.context?.question ?? ''))) {
    return derive();
  }
  if (source === 'japanese.reading.supplied-clause' && /^[^。！？?]{2,75}(?:にもかかりますか|にもかかるのですか|他の文にかかりますか)[。？?]*$/u.test(question) &&
      answers(primary).some(item => item.source?.some(quote => quote.lang === 'ja'))) {
    const combined = derive();
    if (answers(combined).some(item => /自身の文|別の文/u.test(item.lines[4]))) return combined;
  }
  if (source === 'japanese.kana' && /^what does it mean\??(?:\s+read it one kana at a time[.!]?)?$/iu.test(question) &&
      topicId === 'kana' && primary.context?.singleKana && primary.facts.some(fact => fact.includes('意思是'))) return derive();
  if (skillId === 'science' && topicId === 'variables' && /^(?:what stays the same|what should stay the same)[.?!]*$/iu.test(question) &&
      /控制|保持|一样|相同/u.test([primary.explanation, ...primary.facts].join(' '))) return primary;
  return null;
}
