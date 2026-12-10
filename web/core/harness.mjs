import { selectedStudyStep, studyStepIntent, deriveStudyStep } from './study-step.mjs';
import { freshMaterialBody, startsFreshMaterial } from '../skills/learner-attempt.mjs';
import {
  createPractice, deriveLesson, getSkill, gradePractice, matchTopic, packs, questionScopeIssue,
} from '../skills/index.mjs';
import { patchScene, validateScene } from '../scene/schema.mjs';
import { deriveTriangle, triangleTopicId } from '../skills/right-triangle.mjs';
import { explicitlyStartsEnglishReading, isSuppliedReading } from '../skills/english-supplied.mjs';
import { questionPlan } from '../skills/question-coverage.mjs';
import { coupledQuestions, evaluateTurnCoverage } from './turn-coverage.mjs';
import { checkRouteReply } from './route-verification.mjs';
import { checkLineOperation } from './line-verification.mjs';
import { checkBalanceTrialReply } from '../skills/chemistry.mjs';
import { displayedRouteDenominator, routeInterest, routeTimingFollowup } from '../skills/motion-route.mjs';
import { inferenceInterest } from '../skills/science-inference.mjs';
import { notebookInterest } from '../skills/science-notebook.mjs';
import { measurementInterest } from '../skills/science-measurements.mjs';
import { languageActivityInterest } from '../skills/language-activity.mjs';
import { hasJapaneseSource, japaneseOriginalMaterial } from '../skills/japanese-supplied.mjs';
import { noticeStudy } from '../skills/notice-facts.mjs';
import { intervalStudy } from '../skills/affine-interval.mjs';
import { beginsNewLineTask, lineTurnFor, refersToSavedLine } from '../skills/math.mjs';
import {
  buildJapanesePlaceExample, confirmedJapaneseText, JAPANESE_PLACE_CONFIRMATION, japanesePlaceExampleOptions,
  SOURCE_SAVED, startsNewJapaneseQuestion,
} from '../skills/japanese-image-particles.mjs';
import { explainJapaneseImageParticle } from '../skills/japanese.mjs';
import {
  hasConflictingSceneEdit, incompleteSceneNumber, requestsSceneEdit, changedSceneFacts,
  INCOMPLETE_SCENE_NUMBER, INCOMPLETE_X_NUMBER,
  SCENE_EDIT_NOT_CONFIRMED, WHOLE_COEFFICIENT,
} from '../skills/number-edit.mjs';
import { checkedHypotenusePrint, matchesTriangleProblem, TRIANGLE_CONFLICT } from '../ocr/triangle-review.mjs';
import { ONLINE_STATES, onlineFocusPreview } from '../engine/online-protocol.mjs';
import { providerState, runWithDeadline, textValue, validProviderRequest } from './provider.mjs';
import { teachingPlan } from './teaching-plan.mjs';
import { clarifyAttempt, confirmedJapaneseSource, studyAttempt, studyFollowUp } from './study-followup.mjs';
import { exampleInteraction } from '../study-examples.mjs';
import {
  defaultStorage, makeId, makeSession, masteryFrom, normalizeProfile, publicSession,
  readData, removeData, storageMatches, topicFor, writeData,
} from './state.mjs';
import {
  CLARIFY, NOT_COVERED, SAFETY, chooseReviewedBlock, cleanImportedText, evidenceFor, isExplainRequest, isExplicitRevealRequest, isHintRequest,
  modelRequest, nextTopic, phaseFor, safetyRedirect, suggestedRoute, teachingBlocks, teachingText, vettedScene,
} from './tutor.mjs';

const SAVE_ERROR = '本机存储未能保存更改。请在离开前检查浏览器存储空间或权限。';
const INPUT_LIMIT = 1_600;
const TOO_LONG = '输入超过 1600 字符，请截取一道题或拆成几个问题。';
const ANSWER_ON_REQUEST = '先写出自己的思路。准备好核对时，选择“展开讲解”。想换题可以选择“另开课题”。';
const OWN_SOURCE_REQUIRED = '还不能核对这部分。请指出原题中的一句话或一个条件，也可以打开内置课题练习。';
const asksForExample = /^(?:(?:please\s+)?(?:show|open|give|read)\b(?![^.!?]{0,60}\b(?:my|this|following|attached|above)\b)[^.!?]{0,65}\b(?:example|passage|notice|lesson)\b|(?:A1|A2|B1)\s+[A-Z][A-Z -]{0,24}[.!]?$|(?:请|給我|给我)?(?:看|打开|打開|读一|讀一|给我|給我)[^。！？]{0,30}(?:例题|例題|示例|课题|課題|短文|短句|通知))/iu;
const physicsConcept = /^(?:(?:what is|explain|what do you mean by) (?:the )?(?:constant velocity|the slope of a position(?:-time| vs time) graph)|(?:请|請)?(?:解[释釋]|什么是|什麼是)(?:位置图斜率|位置圖斜率|匀速运动|等速運動))[.?!。？!\s]*$/iu;
const DIAGRAM_REVIEW = '题面和你确认的图形条件已保存。本机课包暂不能核验这类几何解法。未确认的条件需要对照原图补录。';
const diagramFields = ['points', 'angles', 'rightAngle', 'equalSides', 'parallel'];
const OFFLINE = Object.freeze({ status: 'unavailable', available: false, model: '', backend: '', metrics: null,
  reason: null, notice: '已核课题、图示和练习可离线使用。' });
const SCENE_CONTROLS = new Set(['m', 'b', 'focusX', 'startX', 'endX', 'duration', 'origin', 'velocity', 'time', 'cursor']);

export function createHarness({ storage = defaultStorage(), provider, onlineProvider, timeoutMs = 15_000 } = {}) {
  const initial = readData(storage);
  let data = initial.data;
  const selection = storage?.getSelection?.();
  const selected = data.sessions.find(({ id, skillId }) => id === selection?.activeId && skillId === selection?.skillId);
  if (selected || selection?.activeId === null && getSkill(selection.skillId)) {
    data.activeId = selected?.id ?? null;
    data.skillId = selection.skillId;
  }
  let error = initial.error;
  let savedSnapshot = initial.snapshot;
  let draft = null;
  let route = null;
  let run = null;
  let onlinePreview = null;
  let placeExample = null;
  let model = provider?.scope === 'local' ? { ...OFFLINE, status: 'unknown' } : OFFLINE;
  let pendingProbe = 0;
  const listeners = new Set();

  const active = () => data.sessions.find(({ id }) => id === data.activeId) ?? null;
  const getState = () => structuredClone({
    activeId: data.activeId,
    skillId: data.skillId,
    sessions: [...data.sessions].sort((a, b) => b.updatedAt - a.updatedAt).map(publicSession),
    profiles: data.profiles,
    mastery: masteryFrom(data.practiceEvidence),
    draft,
    route: route?.view ?? null,
    pending: run ? { sessionId: run.sessionId, type: run.phase } : null,
    error,
    provider: model,
  });

  function publish(save = false) {
    placeExample = null;
    if (save) {
      const snapshot = writeData(storage, data);
      if (snapshot) {
        rememberSelection();
        savedSnapshot = snapshot;
        if (error === SAVE_ERROR) error = null;
      } else {
        error = SAVE_ERROR;
      }
    }
    for (const listener of listeners) listener(getState());
  }

  function rememberSelection() {
    storage?.setSelection?.({ activeId: data.activeId, skillId: data.skillId });
  }

  function publishSelection() {
    if (typeof storage?.setSelection !== 'function') publish(true);
    else {
      rememberSelection();
      publish();
    }
  }

  function fail(message) {
    error = message;
    publish();
    return false;
  }

  function cancelRun() {
    const previous = run;
    if (!previous) return false;
    run = null;
    if (previous.phase !== 'online-focus') {
      delete previous.reply.selectionPending;
      previous.reply.fallback = 'cancelled';
    }
    previous.controller.abort();
    return true;
  }

  function resetTransient() {
    cancelRun();
    onlinePreview = null;
    placeExample = null;
    draft = null;
    route = null;
    error = null;
  }

  function setSkill(skillId) {
    if (!getSkill(skillId)) return false;
    if (skillId === data.skillId) return true;
    resetTransient();
    data.skillId = skillId;
    data.activeId = data.sessions.filter((session) => session.skillId === skillId)
      .sort((a, b) => b.updatedAt - a.updatedAt)[0]?.id ?? null;
    publishSelection();
    return true;
  }

  function beginSession(skillId, topicId = null) {
    resetTransient();
    const session = makeSession(skillId, topicId);
    data.sessions.push(session);
    data.activeId = session.id;
    data.skillId = skillId;
    return session;
  }

  function newSession(skillId = data.skillId, topicId = null) {
    if (!getSkill(skillId) || (topicId && !topicFor(skillId, topicId))) return null;
    const session = beginSession(skillId, topicId);
    publish(true);
    return session.id;
  }

  function openSession(id) {
    const session = data.sessions.find((entry) => entry.id === id);
    if (!session) return false;
    if (id !== data.activeId) resetTransient();
    data.activeId = id;
    data.skillId = session.skillId;
    publishSelection();
    return true;
  }

  function deleteSession(id) {
    const match = data.sessions.find((session) => session.id === id);
    if (!match) return false;
    const deletingActive = data.activeId === id;
    const next = {
      ...data,
      activeId: deletingActive ? null : data.activeId,
      sessions: data.sessions.filter((session) => session.id !== id),
      practiceEvidence: data.practiceEvidence.filter((entry) => entry.sessionId !== id),
    };
    const snapshot = writeData(storage, next);
    if (!snapshot) return fail(SAVE_ERROR);
    if (deletingActive) resetTransient();
    data = next;
    rememberSelection();
    savedSnapshot = snapshot;
    error = null;
    publish();
    return true;
  }

  function clear() {
    if (!removeData(storage)) return fail('此浏览器未能删除本机学习记录。');
    resetTransient();
    data = readData(null).data;
    rememberSelection();
    savedSnapshot = null;
    publish();
    return true;
  }

  function resetProgress(skillId) {
    if (skillId && !getSkill(skillId)) return false;
    data.practiceEvidence = skillId ? data.practiceEvidence.filter((entry) => entry.skillId !== skillId) : [];
    error = null;
    publish(true);
    return error !== SAVE_ERROR;
  }

  function setProfile(skillId, fields) {
    if (!getSkill(skillId) || !fields || typeof fields !== 'object') return false;
    if (active()?.skillId === skillId) cancelRun();
    data.profiles[skillId] = normalizeProfile(skillId, { ...data.profiles[skillId], ...fields });
    error = null;
    publish(true);
    return error !== SAVE_ERROR;
  }

  async function refreshProvider(options = {}) {
    const wanted = ++pendingProbe;
    if (provider?.scope !== 'local' || typeof provider.availability !== 'function') return OFFLINE;
    const info = await runWithDeadline(
      (signal) => provider.availability({ signal }), { signal: options.signal, timeoutMs: 3_500 },
    );
    if (wanted === pendingProbe && !options.signal?.aborted) {
      model = providerState(info);
      if (!model.available && !model.notice) model.notice = OFFLINE.notice;
      publish();
    }
    return structuredClone(model);
  }

  function setDraft(value) {
    if (!value || typeof value !== 'object') return false;
    const cancelled = cancelRun();
    route = null;
    const raw = textValue(value.text, INPUT_LIMIT + 1);
    const text = cleanImportedText(raw);
    const warnings = Array.isArray(value.warnings) ? value.warnings.map((warning) => textValue(warning, 160)).filter(Boolean).slice(0, 8) : [];
    if (text !== raw) warnings.push('已移除疑似姓名、学校、班级或编号栏。');
    if (raw.length > INPUT_LIMIT) warnings.push('识别结果太长，请只保留一道题，再进行确认。');
    draft = { text, warnings, tooLong: raw.length > INPUT_LIMIT, mode: 'import', skillId: data.skillId, sessionId: data.activeId };
    error = null;
    publish(cancelled);
    return true;
  }

  function editProblem() {
    const session = active();
    if (!session?.problem) return false;
    const cancelled = cancelRun();
    route = null;
    draft = {
      text: session.problem.text, warnings: [], mode: 'correction',
      skillId: session.skillId, sessionId: session.id,
    };
    error = null;
    publish(cancelled);
    return true;
  }

  function cancelDraft() {
    draft = null;
    error = null;
    publish();
  }

  function confirmDraft(value = draft?.text, { diagramFacts, triangle, diagramSource } = {}) {
    if (!draft || draft.skillId !== data.skillId || draft.sessionId !== data.activeId) return false;
    const source = textValue(value, INPUT_LIMIT + 1);
    if (source.length > INPUT_LIMIT || (draft.tooLong && source === draft.text)) return fail(TOO_LONG);
    const text = cleanImportedText(source);
    if (!text) return fail('请对照题图输入完整题面、条件和要问的内容。');
    const scopeIssue = questionScopeIssue(data.skillId, text);
    if (scopeIssue) return fail(scopeIssue);
    const mode = draft.mode;
    const previous = mode === 'correction' ? active()?.problem : null;
    const sourceTriangle = triangle ?? previous?.triangle;
    const studentChecked = (triangle ? diagramSource : previous?.diagramSource) === 'student-checked';
    const geometry = validateScene(sourceTriangle);
    const verifiedTriangle = data.skillId === 'math' && matchesTriangleProblem(geometry, text, diagramFacts) ? geometry : null;
    if (sourceTriangle && !verifiedTriangle) return fail(TRIANGLE_CONFLICT);
    draft = null;
    return submitTurn(text, {
      origin: mode === 'import' ? 'image' : active()?.problem?.origin ?? 'text',
      phase: 'hint', replaceProblem: true, correction: mode === 'correction',
      ...(verifiedTriangle ? {
        triangle: verifiedTriangle, topicId: triangleTopicId,
        ...(studentChecked ? { diagramSource: 'student-checked' } : {}),
      } : {}),
      ...(diagramFacts && typeof diagramFacts === 'object' ? {
        diagramFacts: Object.fromEntries(diagramFields.map((field) => [field, textValue(diagramFacts[field], 160)])),
      } : {}),
    });
  }

  function confirmHypotenusePrint(value, { id, revision } = {}) {
    const problem = active()?.problem;
    if (draft || route || run || problem?.origin !== 'image' || !problem.confirmed ||
        problem.id !== id || problem.revision !== revision || storage?.studyConflict?.() ||
        !storageMatches(storage, savedSnapshot)) return false;
    const print = checkedHypotenusePrint(problem.triangle, value);
    if (!print) return false;
    const previous = problem.hypotenusePrint;
    problem.hypotenusePrint = print;
    error = null;
    publish(true);
    if (error !== SAVE_ERROR) return true;
    if (previous) problem.hypotenusePrint = previous;
    else delete problem.hypotenusePrint;
    publish();
    return false;
  }

  function confirmRoute(skillId = route?.view.suggestedSkillId) {
    if (!route) return false;
    const { view, options } = route;
    if (!getSkill(skillId) || ![view.fromSkillId, ...view.candidateSkillIds].includes(skillId)) return false;
    route = null;
    if (view.fromSkillId !== skillId) beginSession(skillId);
    return submitTurn(view.text, { ...options, skipRoute: true });
  }

  function cancelRoute() {
    route = null;
    error = null;
    publish();
  }

  function addMessage(session, role, text, source, phase, details = {}) {
    const message = {
      id: makeId(), role, text, source, phase, active: true,
      problemRevision: session.problem?.revision ?? null,
      ...details,
    };
    session.messages.push(message);
    session.updatedAt = Date.now();
    return message;
  }

  function replaceTopicContext(session) {
    for (const message of session.messages) {
      if (message.active !== false) message.active = false;
    }
    session.scene = null;
    session.sceneVersion += 1;
    session.sceneMessageId = null;
    session.teachingSteps = null;
    session.context = null;
    session.stage = null;
    session.exercise = null;
    session.lastQuestion = null;
  }

  // Pack topics take their own path: the subject heuristics below only know built-in topics.
  function packTarget(skillId, text, session, options) {
    if (options.diagramFacts || options.triangle) return null;
    const requested = options.topicId ?? matchTopic(skillId, text);
    if (requested) return packs.get(skillId, requested) ? requested : null;
    if (!packs.get(skillId, session?.topicId) || options.replaceProblem && !options.correction) return null;
    if (options.skipRoute || !suggestedRoute(skillId, text, session).some((id) => id !== skillId)) return session.topicId;
    // When another subject also recognises the sentence, stay only if the pack read a new condition from it; supported alone is not reliable.
    const own = deriveLesson({ skillId, topicId: session.topicId, text, priorContext: session.context });
    const readNew = own.support === 'supported' && own.context?.pack &&
      JSON.stringify(own.context.pack) !== JSON.stringify(session.context?.pack);
    return readNew ? session.topicId : null;
  }

  function submitPackTurn(skill, topicId, text, options) {
    let session = active();
    if (!session || session.topicId !== topicId && (session.topicId || session.messages.length)) {
      session = beginSession(skill.id, topicId);
    }
    const asksAgain = isHintRequest(text) || isExplainRequest(text);
    if (!options.revisit && !options.replaceProblem && session.stage === 'hint' &&
        isHintRequest(session.lastQuestion ?? '') && !isHintRequest(text)) {
      addMessage(session, 'user', text, 'student', 'hint', { input: options.origin ?? 'text' });
      addMessage(session, 'assistant', ANSWER_ON_REQUEST, 'clarification', 'hint');
      publish(true);
      return false;
    }
    // When asking for a missing condition, keep the pack's draft from the last turn.
    const awaiting = !session.stage && Boolean(session.context);
    const phase = options.phase ?? (isHintRequest(text) || awaiting ? 'hint' : phaseFor(text, session));
    const newProblem = Boolean(options.replaceProblem) ||
      !options.revisit && !awaiting && !asksAgain && (phase === 'hint' || !session.problem);
    const question = options.revisit || asksAgain && session.lastQuestion ? session.lastQuestion : text;
    const lesson = deriveLesson({
      skillId: skill.id, topicId, text: question, phase, settings: data.profiles[skill.id],
      priorContext: newProblem ? null : session.context,
    });
    const blocks = lesson.support === 'supported' ? teachingBlocks(lesson, phase) : [];
    // New input that could not be answered must not rewrite the confirmed question.
    const replace = newProblem && (options.replaceProblem || blocks.length > 0 || !session.problem?.confirmed);
    if (replace) {
      if (session.problem || session.stage || session.exercise) replaceTopicContext(session);
      session.problemVersion += 1;
      session.problem = {
        id: session.problem?.id ?? makeId(), revision: session.problemVersion,
        text, origin: options.origin ?? 'text', confirmed: true,
      };
    }
    session.topicId = topicId;
    session.title = topicFor(skill.id, topicId).title;
    const revealFromControl = options.revisit && options.revisitText === undefined;
    addMessage(session, 'user', options.revisit ? options.revisitText ?? '展开讲解' : text, 'student', phase, {
      input: options.origin ?? 'text', ...(revealFromControl ? { action: 'explain' } : {}),
      ...(options.correction ? { correction: true } : {}),
    });
    const context = lesson.context ? { ...lesson.context, skillId: skill.id, topicId } : null;
    if (blocks.length === 0) {
      if (context && !session.stage) session.context = context;
      addMessage(session, 'assistant', textValue(lesson.clarification) || NOT_COVERED, 'clarification', phase,
        lesson.studyBlocks?.clarification ? { studyBlocks: lesson.studyBlocks.clarification } : {});
      publish(true);
      return false;
    }
    session.stage = phase;
    session.lastQuestion = question;
    if (context) session.context = context;
    addMessage(session, 'assistant', teachingText(blocks), options.origin === 'library' ? 'lesson' : 'verified', phase, {
      evidence: evidenceFor(lesson),
      ...(lesson.studyBlocks ? { studyBlocks: lesson.studyBlocks[phase === 'hint' ? 'hint' : 'answer'] } : {}),
    });
    publish(true);
    return true;
  }

  async function submitTurn(rawText, options = {}) {
    const text = textValue(rawText, INPUT_LIMIT + 1);
    if (storage?.studyConflict?.()) return fail(SAVE_ERROR);
    if (!text) return fail('请输入你想问的问题。');
    if (text.length > INPUT_LIMIT) return fail(TOO_LONG);
    if (draft) return fail('请先确认或取消正在校对的题面。');
    if (run) return fail('本轮正在处理。可先取消，再提交问题。');
    route = null;
    error = null;

    const skill = getSkill(data.skillId);
    let session = active();
    const blocked = safetyRedirect(text);
    const scopeIssue = !blocked && questionScopeIssue(skill.id, text);
    if (scopeIssue) return fail(scopeIssue);
    if (!blocked) {
      const packTopic = packTarget(skill.id, text, session, options);
      if (packTopic) return submitPackTurn(skill, packTopic, text, options);
      // Leaving a pack topic starts a new session; built-in rules do not take over pack context.
      if (packs.get(skill.id, session?.topicId)) session = null;
    }
    const freshLesson = !blocked && !options.revisit && !options.replaceProblem && !options.topicId && startsFreshMaterial(text);
    const startsSeparateLesson = freshLesson &&
      (skill.id !== 'math' || session?.scene?.kind !== 'line' || beginsNewLineTask(text));
    const scopedQuestion = freshLesson && skill.id === 'science' ? freshMaterialBody(text) : text;
    const question = options.revisit ? session.lastQuestion : scopedQuestion || text;
    const step = !blocked && !freshLesson && !options.revisit && selectedStudyStep(session, options.step);
    const reportedWork = !blocked && !options.topicId && !options.revisit && !options.replaceProblem && !options.phase
      ? studyAttempt(session, text, step) : null;
    const stepRead = !reportedWork && step ? studyStepIntent(session, text, step) : null;
    const lineTurn = !freshLesson && !reportedWork && !stepRead && !blocked && skill.id === 'math' && !options.revisit && !options.replaceProblem && options.origin !== 'library'
      ? lineTurnFor(text, session?.scene, session?.problem?.text, session) : null;
    // Bind all requested timing views to the same measured trip before splitting generic questions.
    const timedRoute = !reportedWork && !blocked && !options.topicId && !options.revisit && !options.replaceProblem && !options.phase &&
      skill.id === 'physics' && session?.topicId === 'distance' && session.problem?.confirmed
      ? routeTimingFollowup(text, session.context, session.messages.findLast(message =>
        message.role === 'assistant' && message.active !== false), session.problem.revision) : null;
    const questionParts = timedRoute ? { units: [{ text, scope: 'recorded' }], alternate: false } : questionPlan(question || text);
    const sameIntersection = !questionParts.alternate && coupledQuestions(questionParts.units, skill.id, 'intersection');
    const handlingText = sameIntersection ? question || text : questionParts.units[0].text;
    if (!freshLesson && !reportedWork && !blocked && !options.revisit && !options.replaceProblem && session?.scene && hasConflictingSceneEdit(text)) {
      addMessage(session, 'user', text, 'student', 'followup', { input: options.origin ?? 'text' });
      addMessage(session, 'assistant', SCENE_EDIT_NOT_CONFIRMED, 'clarification', 'followup',
        lineTurn && !session.scene.reference ? { diagramReference: 'earlier', lineEditChoices: true } : {});
      publish(true);
      return false;
    }
    const storedProblem = options.replaceProblem ? null : session?.problem;
    const sourceTriangle = options.triangle ?? storedProblem?.triangle;
    const referenceOnly = !sourceTriangle && (options.diagramFacts || storedProblem?.diagramFacts);
    const importedJapanese = options.replaceProblem && skill.id === 'japanese'
      ? confirmedJapaneseText({ confirmed: true, origin: options.origin, text }) : null;
    const newJapaneseQuestion = !blocked && !options.replaceProblem && !options.revisit &&
      (confirmedJapaneseSource(session) || skill.id === 'japanese' && japaneseOriginalMaterial(session?.problem?.text)) &&
      startsNewJapaneseQuestion(text);
    const priorProblem = freshLesson || options.replaceProblem || options.revisit ? null : session?.problem;
    const structured = (!reportedWork || reportedWork.intent.type === 'work-needs-step') &&
      !lineTurn && !stepRead && !blocked && !referenceOnly && options.origin !== 'library' && (!options.topicId || options.revisit)
      ? noticeStudy(skill.id, question || text, priorProblem) ??
        intervalStudy(skill.id, question || text, options.revisit && question !== session?.problem?.text ? session?.problem : priorProblem,
          session?.context) : null;
    const wholeRouteRead = session?.context?.trip && !questionParts.alternate &&
      questionParts.units.every(({ scope }) => scope === 'recorded');
    const review = structured ? null : reportedWork;
    const study = freshLesson ? null : review ?? stepRead ?? (lineTurn ? { topicId: session.topicId, intent: lineTurn }
      : timedRoute ? { topicId: 'distance', intent: timedRoute }
      : structured ? structured.fromSource ? null : { topicId: structured.topicId, intent: { type: 'structured-read' } }
      : !blocked && !options.replaceProblem && (!options.topicId || options.revisit)
      ? studyFollowUp(session, wholeRouteRead || ['science', 'english'].includes(skill.id) || confirmedJapaneseSource(session) || ['triangle', 'balance', 'line', 'motion'].includes(session?.scene?.kind)
        ? text : handlingText,
        { sourceOnly: options.revisit }) : null);
    const topicId = referenceOnly ? null : options.topicId ?? structured?.topicId ??
      (study?.topicId ?? (blocked ? session?.topicId : nextTopic(skill.id, handlingText, importedJapanese || newJapaneseQuestion || freshLesson ? null : session) ??
        (importedJapanese ? 'reading' : null)));
    if (!review && !blocked && !options.revisit && !options.replaceProblem && session?.scene && topicId === session.topicId &&
        structured?.kind !== 'interval') {
      const incomplete = incompleteSceneNumber(handlingText);
      if (incomplete) {
        const kind = session.scene.kind;
        const prefix = handlingText.slice(0, Math.max(0, incomplete.index));
        const explanation = study?.intent.message ?? (kind === 'balance' ? WHOLE_COEFFICIENT
          : kind === 'line' && /\bx\s*(?:=|is|vale|[为為])\s*$/iu.test(prefix) ? INCOMPLETE_X_NUMBER : INCOMPLETE_SCENE_NUMBER);
        addMessage(session, 'user', text, 'student', 'followup', { input: options.origin ?? 'text' });
        addMessage(session, 'assistant', explanation, 'clarification', 'followup',
          lineTurn && !session.scene.reference ? { lineEditChoices: true, diagramReference: 'earlier' } : {});
        publish(true);
        return false;
      }
    }
    const boundStudy = study && !(lineTurn?.type === 'line-edit-clarify' && !refersToSavedLine(text));
    const candidates = options.skipRoute || blocked || referenceOnly || options.triangle || boundStudy || structured
      ? [] : suggestedRoute(skill.id, lineTurn ? text : handlingText, options.replaceProblem ? null : session);
    if (candidates.length > 0) {
      const alternatives = candidates.filter((id) => id !== skill.id);
      route = {
        options,
        view: {
          text, fromSkillId: skill.id, suggestedSkillId: alternatives.length === 1 ? alternatives[0] : null,
          candidateSkillIds: alternatives,
          message: '这个问题可能涉及其他学科。请选择用哪一科学习。',
        },
      };
      publish();
      return false;
    }

    const newReading = !blocked && !study && !options.revisit && options.origin !== 'library' &&
      (structured?.fromSource && structured.kind === 'notice' || skill.id === 'english' && (isSuppliedReading(handlingText) || languageActivityInterest('en', handlingText)) ||
        skill.id === 'japanese' && (hasJapaneseSource(handlingText) || languageActivityInterest('ja', handlingText)));
    const newTypedLine = !blocked && !options.replaceProblem && !options.revisit && skill.id === 'math' &&
      beginsNewLineTask(text);
    const newEvidence = !blocked && !study && !options.revisit && options.origin !== 'library' &&
      (newTypedLine || structured?.fromSource && structured.kind === 'interval' || skill.id === 'physics' && routeInterest(handlingText) ||
        skill.id === 'science' && (inferenceInterest(handlingText) || notebookInterest(handlingText) || measurementInterest(handlingText)));
    const inferredTransition = !options.replaceProblem && !study && session &&
      (Boolean(session.topicId && topicId && topicId !== session.topicId) || Boolean(session.messages.length && (startsSeparateLesson || newReading || newEvidence)));
    // An unverified interpretation of a reading follow-up cannot create a second lesson by itself.
    const deferNewReading = inferredTransition && skill.id === 'english' && session.problem?.confirmed && !structured?.fromSource &&
      !freshLesson && !explicitlyStartsEnglishReading(text);
    if (!session || newJapaneseQuestion || inferredTransition && !deferNewReading) {
      session = beginSession(skill.id, topicId);
    }
    if (!blocked && !options.revisit && !options.replaceProblem && !study?.intent.attempt && session.stage === 'hint' &&
        isHintRequest(session.lastQuestion ?? '') && !isHintRequest(text)) {
      addMessage(session, 'user', text, 'student', 'hint', { input: options.origin ?? 'text' });
      addMessage(session, 'assistant', ANSWER_ON_REQUEST, 'clarification', 'hint');
      publish(true);
      return false;
    }
    const phase = options.phase ?? (freshLesson || newReading || newEvidence || deferNewReading ? 'hint' : study ? (isHintRequest(text) ? 'hint' : 'followup')
      : referenceOnly || topicId === triangleTopicId ? 'followup' : phaseFor(text, session));
    const firstTypedMaterial = !session.problem && !session.stage && !session.scene && !session.exercise &&
      (!options.origin || options.origin === 'text');
    const beginNewProblem = !blocked && (options.replaceProblem ||
      (!options.revisit && !study && (phase === 'hint' || firstTypedMaterial)));
    const resetContext = beginNewProblem && Boolean(session.problem || session.stage || session.exercise);
    const profile = data.profiles[skill.id];
    const recentPractice = 'grade' in profile ? data.practiceEvidence.filter((entry) =>
      entry.skillId === skill.id && entry.topicId === topicId && entry.independent).slice(-2) : [];
    const settings = recentPractice.length === 2 && recentPractice.every((entry) => !entry.correct)
      ? { ...profile, practiceScaffold: 'support' }
      : profile;
    const priorSceneForLesson = resetContext ? null : session.scene;
    const priorContext = resetContext ? null : session.context;
    const derive = (segment = question) => stepRead ? deriveStudyStep(stepRead.intent, segment)
      : review?.intent.type === 'work-needs-step' ? clarifyAttempt(review.intent)
      : topicId === triangleTopicId
      ? deriveTriangle(segment, sourceTriangle, priorSceneForLesson, phase, {
        revisit: options.revisit, priorContext, priorSteps: session.teachingSteps, intent: study?.intent,
        photoPrint: storedProblem?.hypotenusePrint,
      })
      : study?.confirmedSource ? explainJapaneseImageParticle(study.intent) : deriveLesson({
        skillId: skill.id, topicId, text: segment, phase, settings, priorScene: priorSceneForLesson, priorContext, intent: study?.intent, structured,
      });
    let lesson = blocked || referenceOnly || !topicId ? null : review || structured || stepRead || lineTurn || study?.intent.wholeTurn ? derive() : evaluateTurnCoverage(questionParts, {
      derive, skillId: skill.id, topicId, phase, settings, priorContext, priorScene: priorSceneForLesson,
      confirmedSource: study?.confirmedSource, boundProblem: beginNewProblem ? null : session.problem,
    });
    const fromLibrary = options.origin === 'library' || !beginNewProblem && (
      session.problem?.origin === 'library' || !session.problem && session.messages[0]?.input === 'library');
    const choseExample = options.origin !== 'image' && (
      asksForExample.test(question) || !beginNewProblem && session.problem?.origin === 'text' && asksForExample.test(session.problem.text) ||
      skill.id === 'physics' && physicsConcept.test(question) && (!session.problem || session.problem.text === question));
    if (lesson?.exampleMaterial && !fromLibrary && !choseExample) {
      lesson = { support: 'clarify', facts: [], clarification: OWN_SOURCE_REQUIRED, preservePlan: true };
    }
    if (skill.id === 'physics' && topicId === 'distance' && !beginNewProblem && !options.revisit) {
      lesson = checkRouteReply(lesson, { question, phase, priorContext });
    }
    if (skill.id === 'chemistry' && topicId === 'balance') lesson = checkBalanceTrialReply(lesson, study?.intent);
    const checkedLine = checkLineOperation(lesson, { operation: lineTurn?.lineOperation, question, session, phase });
    lesson = review && checkedLine.lesson ? {
      ...checkedLine.lesson, scene: null, retainStudy: true, preservePlan: true, doNotRank: true, coaching: true,
    } : checkedLine.lesson;
    if (deferNewReading && lesson?.support === 'supported') session = beginSession(skill.id, topicId);
    const scene = phase === 'hint' || lesson?.support !== 'supported' ? null : vettedScene(skill, lesson.scene);
    const changedFacts = changedSceneFacts(priorSceneForLesson, scene);
    if (!options.revisit && !options.replaceProblem && !options.exampleControl &&
        changedFacts.length && study?.intent.type !== 'edit' && !study?.intent.edits && !requestsSceneEdit(text, changedFacts)) {
      addMessage(session, 'user', text, 'student', 'followup', { input: options.origin ?? 'text' });
      addMessage(session, 'assistant', SCENE_EDIT_NOT_CONFIRMED, 'clarification', 'followup');
      publish(true);
      return false;
    }
    // A failed answer can extend the conversation, but cannot rewrite its confirmed source.
    // Opening a new session or explicitly reconfirming a correction still creates a new anchor.
    const keepConfirmedSource = !options.replaceProblem && session.problem?.confirmed && lesson?.support !== 'supported';
    const retainCheckedLesson = keepConfirmedSource || lesson?.support === 'clarify' && Boolean(session.scene) &&
      (topicId === 'evidence' && session.scene.kind === 'evidence' || !options.replaceProblem);
    if (resetContext && !retainCheckedLesson) replaceTopicContext(session);
    if (topicId && !keepConfirmedSource) {
      session.topicId = topicId;
      session.title = topicFor(skill.id, topicId)?.title ?? session.title;
    } else if (!session.messages.length) {
      session.title = text.split('\n')[0].slice(0, 36);
    }

    if (beginNewProblem && !retainCheckedLesson) {
      session.problemVersion += 1;
      session.problem = {
        id: session.problem?.id ?? makeId(), revision: session.problemVersion,
        text, origin: options.origin ?? 'text', confirmed: true,
        ...(options.diagramFacts ? { diagramFacts: options.diagramFacts } : {}),
        ...(options.triangle ? { triangle: options.triangle } : {}),
        ...(options.diagramSource ? { diagramSource: options.diagramSource } : {}),
      };
      if (options.diagramFacts && !options.triangle) {
        session.topicId = null;
        session.title = text.split('\n')[0].slice(0, 36);
      }
    }
    const origin = options.origin ?? 'text';
    const revealFromControl = options.revisit && options.revisitText === undefined;
    addMessage(session, 'user', options.revisit ? options.revisitText ?? '展开讲解' : text, 'student', phase, {
      input: origin, ...(revealFromControl ? { action: 'explain' } : {}),
      ...(options.exampleControl ? { exampleControl: options.exampleControl } : {}),
      ...(options.correction ? { correction: true } : {}),
    });

    if (!blocked && referenceOnly) {
      addMessage(session, 'assistant', DIAGRAM_REVIEW, 'clarification', phase);
      publish(true);
      return Boolean(options.diagramFacts);
    }
    if (blocked || !topicId) {
      addMessage(session, 'assistant', blocked ? SAFETY : CLARIFY, 'clarification', phase);
      publish(true);
      return false;
    }

    const blocks = lesson?.support === 'supported' ? teachingBlocks(lesson, phase) : [];
    const coverageNotes = lesson?.coverageNotes ?? [];
    const coverageText = base => [base, ...coverageNotes.map(note => note.lines[2])].join('\n\n');
    const coverageDetails = lesson?.coverage ? { coverage: lesson.coverage, coverageNotes } : {};
    if (blocks.length === 0) {
      const acceptedSource = Boolean(importedJapanese && topicId === 'reading');
      if (lesson?.routeDraft && skill.id === 'physics' && topicId === 'distance' && !session.scene && !session.teachingSteps &&
          !session.context?.trip && !session.context?.tripClock && (beginNewProblem || study?.intent.type === 'route')) {
        session.context = { skillId: skill.id, topicId, tripDraft: structuredClone(lesson.routeDraft) };
      }
      addMessage(session, 'assistant', coverageText(acceptedSource ? SOURCE_SAVED : textValue(lesson?.clarification) || NOT_COVERED),
        'clarification', phase, {
          ...(lesson?.studyBlocks?.clarification ? { studyBlocks: lesson.studyBlocks.clarification } : {}),
          ...coverageDetails,
          ...(lesson?.lineEditChoices ? { lineEditChoices: true } : {}),
          ...(lesson?.tryAgain ? { tryAgain: true } : {}),
          ...(lesson?.balanceCountTarget ? { balanceCountTarget: lesson.balanceCountTarget } : {}),
          ...(lesson?.balanceSourceBlocked && skill.id === 'chemistry' && session.problem?.confirmed ? {
            balanceSourceBlocked: { problemRevision: session.problem.revision, sceneVersion: session.sceneVersion },
          } : {}),
          ...(lesson?.quantitativeSourceBlocked && session.problem?.confirmed ? {
            quantitativeSourceBlocked: { domain: lesson.quantitativeSourceBlocked, problemRevision: session.problem.revision,
              sceneVersion: session.sceneVersion },
          } : {}),
          ...(lesson?.quantitativeSourceResolved && session.problem?.confirmed ? {
            quantitativeSourceResolved: { domain: lesson.quantitativeSourceResolved, sceneVersion: session.sceneVersion },
          } : {}),
          ...(lesson?.rateOperandPending && session.problem?.confirmed ? {
            rateOperandPending: { sceneVersion: session.sceneVersion },
          } : {}),
          ...(review?.intent.type === 'balance-trial' ? { balanceTrial: null } : {}),
          ...(lesson?.preservePlan ? { diagramReference: 'earlier' } : {}),
        });
      publish(true);
      return acceptedSource;
    }

    const priorScene = session.scene;
    const mayRank = topicId !== triangleTopicId && !study?.confirmedSource && !lesson.coverage && !lesson.doNotRank && options.useProvider !== false &&
      provider?.scope === 'local' && typeof provider.generate === 'function';
    const request = mayRank ? modelRequest({ session, skill, profile, phase, question, blocks }) : null;

    // Build the complete reviewed turn before awaiting any optional provider work.
    if (!lesson.retainStudy) {
      session.stage = phase;
      session.lastQuestion = question;
      if (lesson.context) session.context = structuredClone(topicId === triangleTopicId
        ? { ...lesson.context, skillId: skill.id, topicId }
        : lesson.context);
    }
    if (scene && (checkedLine.lineEdit || JSON.stringify(scene) !== JSON.stringify(session.scene))) {
      session.scene = scene;
      session.sceneVersion += 1;
    }
    const routeDenominator = phase !== 'hint' && skill.id === 'physics' && topicId === 'distance' && session.problem?.confirmed
      ? displayedRouteDenominator(lesson, blocks, session.context?.trip) : null;
    const reply = addMessage(session, 'assistant', coverageText(teachingText(blocks)),
      origin === 'library' || lesson.coaching || lesson.exampleMaterial && !fromLibrary ? 'lesson' : 'verified', phase, {
      evidence: evidenceFor(lesson), ...coverageDetails,
      ...(lesson.geometry ? { geometry: lesson.geometry } : {}),
      ...(lesson.photoPrint === true ? { photoPrint: true } : {}),
      ...(lesson.particleStudy ? { particleStudy: lesson.particleStudy } : {}),
      ...(routeDenominator ? { routeDenominator } : {}),
      ...(phase !== 'hint' && lesson.balanceTrial ? { balanceTrial: lesson.balanceTrial } : {}),
      ...(phase !== 'hint' && lesson.balanceCountReference ? { balanceCountReference: lesson.balanceCountReference } : {}),
      ...(phase !== 'hint' && lesson.balanceCountProof ? { balanceCountProof: lesson.balanceCountProof } : {}),
      ...(lesson.rateOperandResolved && session.problem?.confirmed ? { rateOperandResolved: { sceneVersion: session.sceneVersion } } : {}),
      ...(checkedLine.lineEdit ? { lineEdit: checkedLine.lineEdit } : {}),
      ...(lesson.preservePlan ? { diagramReference: 'earlier' } : {}),
      ...(lesson.studyBlocks?.[phase === 'hint' ? 'hint' : 'answer']
        ? { studyBlocks: lesson.studyBlocks[phase === 'hint' ? 'hint' : 'answer'] } : {}),
    });
    if (scene) session.sceneMessageId = reply.id;
    if (phase !== 'hint' && !lesson.preservePlan && lesson.geometry?.reference !== 'original') {
      session.teachingSteps = teachingPlan(reply.id, lesson, scene, priorScene, session.teachingSteps);
    }
    if (!mayRank || !validProviderRequest(request)) {
      if (mayRank) reply.fallback = 'request';
      publish(true);
      return true;
    }

    const current = { sessionId: session.id, phase, reply, controller: new AbortController() };
    reply.selectionPending = true;
    run = current;
    publish(true);
    if (run !== current) return false;
    const signal = current.controller.signal;
    const available = model.status === 'unknown' ? await refreshProvider({ signal }) : model;
    if (run !== current) return false;
    let result;
    if (available.available) {
      result = await runWithDeadline((abortSignal) => provider.generate(request, { signal: abortSignal }), { signal, timeoutMs });
      if (run !== current) return false;
    }

    run = null;
    delete reply.selectionPending;
    if (!storageMatches(storage, savedSnapshot)) {
      // Another window or a reconstructed harness saved a newer state during selection.
      reply.fallback = 'interrupted';
      publish();
      return true;
    }
    if (available.available) {
      const selection = chooseReviewedBlock(result, { blocks, phase, scene, priorScene });
      if (selection.focus) {
        reply.text = teachingText(blocks, selection.focus);
        reply.source = 'model';
        reply.model = providerState(result);
      } else {
        reply.fallback = selection.fallback;
        if (selection.providerReason) reply.providerReason = selection.providerReason;
      }
    } else {
      reply.fallback = available.status === 'ok' ? 'unavailable' : available.status;
      if (available.reason) reply.providerReason = available.reason;
    }
    publish(true);
    return true;
  }

  function ask(value, { step } = {}) {
    const text = textValue(value, INPUT_LIMIT + 1);
    const session = active();
    if (session?.stage === 'hint' && (isExplicitRevealRequest(text) ||
        (!isHintRequest(session.lastQuestion ?? '') && isExplainRequest(text)))) return reveal(text);
    return submitTurn(text, { step });
  }

  function reveal(revisitText) {
    const session = active();
    if (!session?.lastQuestion || session.stage !== 'hint') return false;
    return submitTurn(session.lastQuestion, {
      revisit: true, revisitText, phase: 'explain', topicId: session.topicId, skipRoute: true,
    });
  }

  function prepareJapanesePlaceExample() {
    placeExample = null;
    const session = active();
    if (draft || route || run || !confirmedJapaneseSource(session)) return null;
    const options = japanesePlaceExampleOptions(session.problem);
    if (!options) return null;
    const plan = Object.freeze({ ...options, choices: Object.freeze(options.choices) });
    placeExample = { plan, session, problem: session.problem };
    return plan;
  }

  function cancelJapanesePlaceExample() {
    placeExample = null;
  }

  function confirmJapanesePlaceExample(plan, target) {
    const pending = placeExample;
    placeExample = null;
    const session = active();
    if (!pending || pending.plan !== plan || session !== pending.session || session.problem !== pending.problem ||
        draft || route || run || !confirmedJapaneseSource(session) || !storageMatches(storage, savedSnapshot) ||
        !plan.choices.includes(target)) return false;
    const intent = buildJapanesePlaceExample(session.problem, target);
    if (!intent) return false;
    const lesson = explainJapaneseImageParticle(intent);
    const action = JAPANESE_PLACE_CONFIRMATION;
    addMessage(session, 'user', target, 'student', 'followup', { input: 'control', action });
    addMessage(session, 'assistant', teachingText(teachingBlocks(lesson, 'followup')), 'verified', 'followup', {
      action, evidence: evidenceFor(lesson), particleStudy: lesson.particleStudy,
    });
    session.stage = 'followup';
    error = null;
    publish(true);
    return true;
  }

  function prepareOnlineFocus(providerId, intent = 'method') {
    onlinePreview = null;
    if (typeof onlineProvider?.select !== 'function' || draft || route || run) return null;
    const session = active();
    // Pack topics have no reviewed public labels, so they are not sent to online services.
    if (packs.get(session?.skillId, session?.topicId)) return null;
    const reply = session?.messages.at(-1);
    if (!reply || reply.active === false || reply.role !== 'assistant' || reply.onlineFocus || reply.onlineReceipt || reply.coverage ||
        !['lesson', 'verified'].includes(reply.source) || !['explain', 'followup'].includes(reply.phase)) return null;
    const blocks = reply.text.split(/\n\s*\n/u).filter(Boolean);
    if (blocks.length < 2) return null;
    // The provider answers with the descriptor it advertised: `{ descriptor, session }`.
    const provider = onlineProvider.resolveProvider
      ? onlineProvider.resolveProvider(providerId)
      : { descriptor: onlineProvider.describe?.(providerId), session: false };
    if (!provider?.descriptor) return null;
    const age = data.profiles[session.skillId].ageBand;
    const consents = [];
    if (!provider.session && (age === 'unknown' || age === 'adult')) consents.push('adult');
    if (provider.session || reply.source === 'lesson') consents.push('demo');
    if (consents.length === 0) return null;
    const options = blocks.slice(0, 6).map((block, index) => {
      if (index === 0) return 'method';
      if (/自[编編]示例|\b(?:example|ejemplo)\b|例として|예를 들어/iu.test(block)) return 'example';
      if (/[0-9=]|(?:代入|得到|正确|答案|結果|결과)/u.test(block)) return 'result';
      return 'detail';
    });
    const packet = Object.freeze({
      skillId: session.skillId, topicId: session.topicId, phase: reply.phase, intent, options: Object.freeze(options),
    });
    const preview = onlineFocusPreview(provider.descriptor, packet);
    if (!preview) return null;
    const plan = Object.freeze({
      providerId, model: provider.descriptor.model, label: provider.descriptor.label, session: provider.session === true, sessionId: session.id, messageId: reply.id,
      packet, preview: Object.freeze(preview), consents: Object.freeze(consents),
    });
    onlinePreview = { plan, reply, blocks, session, sceneVersion: session.sceneVersion, age };
    return plan;
  }

  async function confirmOnlineFocus(plan, { consent } = {}) {
    const prepared = onlinePreview;
    const stillCurrent = () => prepared && active() === prepared.session && !draft && !route &&
      prepared.session.messages.at(-1) === prepared.reply && !prepared.reply.onlineFocus &&
      prepared.session.sceneVersion === prepared.sceneVersion && data.profiles[prepared.session.skillId].ageBand === prepared.age;
    if (run) return { status: 'busy', reason: 'busy' };
    if (!prepared || prepared.plan !== plan || !stillCurrent() || !storageMatches(storage, savedSnapshot)) {
      return { status: 'stale', reason: 'stale' };
    }
    if (!plan.consents.includes(consent)) return { status: 'consent_required', reason: 'consent_required' };
    onlinePreview = null;
    const current = { sessionId: plan.sessionId, phase: 'online-focus', controller: new AbortController() };
    prepared.reply.onlineReceipt = 'unconfirmed';
    run = current;
    error = null;
    publish(true);
    await storage?.whenSaved?.();
    if (run !== current) return { status: 'aborted', reason: 'aborted' };
    if (error === SAVE_ERROR || storage?.studyConflict?.() || !stillCurrent() || !storageMatches(storage, savedSnapshot)) {
      delete prepared.reply.onlineReceipt;
      run = null;
      publish(true);
      return { status: 'stale', reason: 'stale' };
    }
    const result = await runWithDeadline(
      (signal) => onlineProvider.select(plan, { consent, signal }),
      { signal: current.controller.signal, timeoutMs: 20_000 },
    );
    if (run !== current) return { status: 'aborted', reason: 'aborted' };
    run = null;
    if (!stillCurrent() || !storageMatches(storage, savedSnapshot)) {
      publish();
      return { status: 'stale', reason: 'stale' };
    }
    if (result?.status === 'ok') {
      if (result.providerId !== plan.providerId || result.model !== plan.model || !['live', 'contract'].includes(result.mode) ||
          !Number.isInteger(result.focus) || result.focus < 1 || result.focus > plan.packet.options.length) {
        publish();
        return { status: 'invalid', reason: 'invalid_response' };
      }
      prepared.reply.text = teachingText(prepared.blocks, result.focus);
      delete prepared.reply.onlineReceipt;
      prepared.reply.onlineFocus = {
        providerId: plan.providerId, label: plan.label, model: plan.model, mode: result.mode, focus: result.focus,
      };
      prepared.session.updatedAt = Date.now();
      publish(true);
      return result;
    }
    const unknown = !result || result.receiptUnknown === true || ['aborted', 'timeout', 'invalid', 'error'].includes(result.status) ||
      ['network_error', 'upstream_transport', 'timeout'].includes(result.reason);
    if (!unknown) delete prepared.reply.onlineReceipt;
    publish(!unknown);
    return ONLINE_STATES.includes(result?.status) ? result : { status: 'invalid', reason: 'invalid_response' };
  }

  function openTopic(topicId) {
    const topic = topicFor(data.skillId, topicId);
    if (!topic || topic.fromPhoto) return false;
    beginSession(data.skillId, topicId);
    return submitTurn(topic.starter, { topicId, phase: 'explain', origin: 'library', skipRoute: true, useProvider: false });
  }

  function tryExample() {
    const session = active();
    const action = exampleInteraction(session);
    if (!action) return false;
    return submitTurn(action.prompt, {
      phase: 'followup', topicId: session.topicId, skipRoute: true, useProvider: false,
      exampleControl: { key: action.key, target: action.target },
    });
  }

  function updateScene(patch, expectedVersion) {
    const session = active();
    if (!session?.scene || !patch || typeof patch !== 'object' ||
        (expectedVersion !== undefined && expectedVersion !== session.sceneVersion)) return false;
    if (Object.hasOwn(patch, 'kind') && patch.kind !== session.scene.kind) return false;
    const fields = {};
    const species = session.scene.kind === 'balance' && Array.isArray(patch.species) ? patch.species : null;
    const sameSpecies = species && species.length === session.scene.species.length &&
      species.every((entry, index) => entry?.formula === session.scene.species[index].formula &&
        entry?.side === session.scene.species[index].side);
    for (const [key, value] of Object.entries(patch)) {
      if (key === 'kind') continue;
      if (SCENE_CONTROLS.has(key) || (sameSpecies && (key === 'species' || key === 'counts'))) fields[key] = value;
      else if (!Object.hasOwn(session.scene, key) || JSON.stringify(value) !== JSON.stringify(session.scene[key])) return false;
    }
    const scene = patchScene(session.scene, fields);
    if (!scene || JSON.stringify(scene) === JSON.stringify(session.scene)) return Boolean(scene);
    cancelRun();
    session.scene = scene;
    session.sceneVersion += 1;
    publish(true);
    return true;
  }

  function startPractice(topicId) {
    if (draft) return fail('请先确认或取消正在校对的题面。');
    if (run) return fail('请等本轮结束，或取消后开始练习。');
    if (route) return fail('请先确认这道题的所属学科。');
    const skill = getSkill(data.skillId);
    let session = active();
    const topic = topicFor(skill.id, topicId ?? session?.topicId ?? skill.topics[0]?.id);
    if (!topic) return false;
    if (!session || (session.topicId && session.topicId !== topic.id)) {
      newSession(skill.id, topic.id);
      session = active();
    }
    session.topicId = topic.id;
    session.title = topic.title;
    if (session.exercise?.status === 'open' || session.exercise?.status === 'retry') return true;
    const excludedIds = [
      ...data.practiceEvidence.map(({ exerciseId }) => exerciseId),
      ...data.sessions.flatMap(({ exercise }) => exercise?.hintUsed ? [exercise.id] : []),
    ];
    const practice = createPractice({
      skillId: skill.id, topicId: topic.id, settings: data.profiles[skill.id],
      priorContext: session.context, seed: makeId(), excludedIds, attempt: excludedIds.length,
    });
    if (!practice?.prompt || !practice.id) return fail('该课题暂时没有可核验的新练习。');
    session.exercise = {
      id: practice.id, prompt: practice.prompt, choices: practice.choices ?? [],
      status: 'open', feedback: null, attempts: [], hintUsed: false, practice,
      // The interface gets only the translated question and hint; the explanation contains the answer and is given after a correct reply.
      ...(practice.copy ? { copy: { prompt: practice.copy.prompt, hint: practice.copy.hint } } : {}),
    };
    session.updatedAt = Date.now();
    error = null;
    publish(true);
    return true;
  }

  function submitPractice(value, reason = '') {
    const session = active();
    const exercise = session?.exercise;
    const text = textValue(value, 500);
    if (!exercise || exercise.status === 'correct' || !text || draft) return false;
    const result = gradePractice(exercise.practice, text);
    if (typeof result?.correct !== 'boolean') return false;
    const independent = exercise.attempts.length === 0 && !exercise.hintUsed;
    const feedback = textValue(result.feedback, 900);
    const at = Date.now();
    exercise.attempts.push({ text, reason: textValue(reason, 600), correct: result.correct, feedback, independent });
    exercise.status = result.correct ? 'correct' : 'retry';
    exercise.feedback = feedback;
    if (result.correct && exercise.copy) exercise.copy.explanation = exercise.practice.copy.explanation;
    session.updatedAt = at;
    data.practiceEvidence.push({
      skillId: session.skillId, topicId: session.topicId, exerciseId: exercise.id, sessionId: session.id,
      correct: result.correct, independent, at,
    });
    error = null;
    publish(true);
    return { correct: result.correct, feedback, independent };
  }

  function showPracticeHint() {
    const exercise = active()?.exercise;
    if (!exercise || exercise.status === 'correct' || draft) return false;
    exercise.hintUsed = true;
    exercise.feedback = textValue(exercise.practice.hint, 650) ||
      '先圈出题目给出的条件和需要找的量、关系或证据。只用题里给出的信息再试一次。';
    publish(true);
    return true;
  }

  return Object.freeze({
    getState,
    subscribe(listener) {
      if (typeof listener !== 'function') throw new TypeError('Expected a state listener');
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setSkill, newSession, openTopic, openSession, deleteSession, clear, setProfile, resetProgress,
    ask, explain: () => reveal(), setDraft, confirmDraft, cancelDraft, editProblem, confirmHypotenusePrint, confirmRoute, cancelRoute,
    prepareJapanesePlaceExample, cancelJapanesePlaceExample, confirmJapanesePlaceExample,
    prepareOnlineFocus, confirmOnlineFocus,
    startPractice, submitPractice, showPracticeHint, updateScene, tryExample,
    setSceneControl: (name, value, version) => updateScene({ [name]: value }, version),
    refreshProvider,
    cancelPending() {
      const save = run?.phase !== 'online-focus';
      if (!cancelRun()) return false;
      error = null;
      publish(save);
      return true;
    },
  });
}
