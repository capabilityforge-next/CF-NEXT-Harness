import { refersToStep } from './study-step.mjs';
import { comparisonProposal, readingComparison } from '../skills/english-grounded.mjs';
import { matchTopic } from '../skills/index.mjs';
import { validateScene } from '../scene/schema.mjs';
import { permissionAttemptIntent, suppliedCausalContinuation, suppliedReadingFollowUp } from '../skills/english-supplied.mjs';
import { connectorAttemptFollowUp, connectorSourceFollowUp, pastSourceFollowUp } from '../skills/english.mjs';
import { directedAxisFollowUp, motionDistanceRead, motionIntervalFollowUp, motionTimeAction, physicsAttemptIntent, scalarMotionFollowUp } from '../skills/physics.mjs';
import { atomCountAttemptIntent, balanceAttemptIntent, balanceReadIntent, referencesBalance, startsChemistryCountTask, unresolvedBalanceFollowUp } from '../skills/chemistry.mjs';
import { lineSourceAdmission, mathAttemptIntent, purchaseFollowUp } from '../skills/math.mjs';
import { learnerAttempt, startsFreshMaterial } from '../skills/learner-attempt.mjs';
import { block, clarifyBlock } from '../i18n/lesson-blocks.mjs';
import { routeFollowup } from '../skills/motion-route.mjs';
import { inferenceFollowup, rateAttemptIntent, rateOperandIntent } from '../skills/science-inference.mjs';
import { germinationIntent } from '../skills/germination-design.mjs';
import { notebookFollowup } from '../skills/science-notebook.mjs';
import { measurementFollowup } from '../skills/science-measurements.mjs';
import { scienceChartIntent, scienceSourceIntent } from '../skills/science.mjs';
import { languageActivityFollowup } from '../skills/language-activity.mjs';
import { japaneseParticleFeedback, japaneseParticleIntent, kanaAttemptIntent } from '../skills/japanese.mjs';
import { japaneseNoticeAttempt, japaneseOrdinalFollowUp, japaneseOriginalMaterial, japaneseSourceFollowUp } from '../skills/japanese-supplied.mjs';
import { confirmedJapaneseText, japaneseImageParticleIntent, SOURCE_WORD, startsNewJapaneseQuestion } from '../skills/japanese-image-particles.mjs';
import { sameTriangleShape, triangleAttemptIntent, triangleIntent, triangleTopicId } from '../skills/right-triangle.mjs';

const freshPhysicsLesson = /\b(?:start|open|show|give) (?:me )?(?:a |another |the )?(?:new |fresh )?(?:example|lesson|topic|problem|question)\b|^(?:new|another) (?:problem|question)\b|(?:另开|另開|换|換)(?:一道|一题|一題|个|個)?(?:课题|課題|例题|例題)|(?:新しい|別の)(?:例|課題)|(?:새|새로운|다른)\s*(?:예제|주제)|\b(?:otro|otro nuevo|un nuevo)\s+(?:ejemplo|tema)\b/iu;

// Bind a follow-up to a verified learning object before keyword-based topic routing.
export function confirmedJapaneseSource(session) {
  return session?.skillId === 'japanese' && (!session.topicId || ['reading', 'particles'].includes(session.topicId))
    ? confirmedJapaneseText(session.problem) : null;
}

export function studyAttempt(session, text, step) {
  const { skillId, topicId, stage, problem, context, scene } = session ?? {};
  if (!topicId || !problem?.confirmed || startsFreshMaterial(text)) return null;
  let intent;
  if (skillId === 'science' && topicId === 'evidence') intent = rateOperandIntent(text, context, session) ?? scienceSourceIntent(text, scene, session) ?? rateAttemptIntent(text, context) ?? scienceChartIntent(text, scene, { work: true });
  if (skillId === 'science' && ['variables', 'evidence'].includes(topicId)) {
    const design = germinationIntent(text, context);
    if (design?.mode === 'attempt' && !intent?.type.startsWith('science-source-') && !intent?.type.startsWith('rate-')) intent = design;
  }
  if (skillId === 'chemistry' && topicId === 'balance') intent = balanceAttemptIntent(text, problem, scene, session);
  if (intent?.type === 'learning-attempt' && skillId === 'chemistry' && topicId === 'balance' && step?.kind === 'balance' && refersToStep(text)) {
    intent = { ...intent, step };
  }
  if (skillId === 'chemistry' && topicId === 'atom-count') intent = atomCountAttemptIntent(text, context);
  if (skillId === 'physics' && stage) intent = physicsAttemptIntent(text, scene, context);
  if (skillId === 'math' && ['linear', 'intersection', 'proportion'].includes(topicId)) intent = lineSourceAdmission(text, scene, session) ?? mathAttemptIntent(text, scene, context, problem.text);
  if (skillId === 'math' && topicId === triangleTopicId && problem.origin === 'image' &&
      sameTriangleShape(validateScene(problem.triangle), validateScene(scene))) intent = triangleAttemptIntent(text, scene);
  if (skillId === 'english' && topicId === 'connectors') intent = connectorAttemptFollowUp(text, problem.text);
  if (skillId === 'english' && topicId === 'reading') {
    intent = permissionAttemptIntent(text, problem.text);
    if (!intent && (suppliedCausalContinuation(text, problem.text, context?.grounded) ||
        context?.grounded && readingComparison(text) && comparisonProposal(text) &&
        suppliedReadingFollowUp(text, problem.text, context.grounded))) {
      intent = { type: 'supplied-reading', source: problem.text };
    }
  }
  if (skillId === 'english' && topicId === 'past') {
    const follow = pastSourceFollowUp(text, context);
    if (follow?.type === 'past-review') intent = follow;
  }
  if (skillId === 'japanese' && topicId === 'kana') intent = kanaAttemptIntent(text, context);
  if (skillId === 'japanese' && topicId === 'reading') intent = japaneseNoticeAttempt(text, problem.text);
  if (skillId === 'japanese' && topicId === 'particles') intent = japaneseParticleFeedback(text, context);
  if (!intent && learnerAttempt(text)?.review) intent = { type: 'work-needs-step', language: ['english', 'japanese'].includes(skillId) };
  return intent ? { topicId, intent } : null;
}

const unclearWork = [
  'Point to one step in your calculation and the given value you used.',
  'Señala un paso de tu cálculo y el dato que usaste.',
  '请指出算式里的一步，并写出你用到的题目条件。', '請指出算式裡的一步，並寫出你用到的題目條件。',
  '計算の一箇所と、そのとき使った問題の条件を示してください。', '계산 한 단계와 그때 사용한 문제의 조건을 알려 주세요.',
];
const unclearReadingWork = [
  'Point to the exact word or phrase you used for that conclusion. I’ll keep the original here.',
  'Señala la palabra o frase que usaste para llegar a esa conclusión. Conservo el texto original aquí.',
  '请指出你用来作判断的词或短语，原文保留在本课。', '請指出你用來作判斷的詞或短語，原文保留在本課。',
  'そう考えた根拠の語句を一つ示してください。元の文はこのレッスンに残ります。',
  '그렇게 판단한 단어나 구절을 짚어 주세요. 원문은 이 학습에 있어요.',
];

export function clarifyAttempt(intent) {
  return clarifyBlock(block(intent.language ? unclearReadingWork : unclearWork));
}

export function studyFollowUp(session, text, { sourceOnly = false } = {}) {
  const { skillId, topicId, stage, problem, context } = session ?? {};
  if (startsFreshMaterial(text)) return null;
  if (!sourceOnly && problem?.confirmed) {
    const read = skillId === 'math' && topicId === 'proportion' ? purchaseFollowUp(text, context)
      : skillId === 'physics' && topicId === 'distance' ? scalarMotionFollowUp(text, context)
      : skillId === 'english' && topicId === 'past' ? pastSourceFollowUp(text, context) : null;
    if (read) return { topicId, intent: read };
    if (skillId === 'science' && ['variables', 'evidence'].includes(topicId)) {
      const design = germinationIntent(text, context);
      if (design) return { topicId, intent: design };
    }
  }
  const japaneseOriginal = confirmedJapaneseSource(session);
  const newJapanese = startsNewJapaneseQuestion(text);
  if (skillId === 'japanese' && problem?.confirmed && !sourceOnly && !newJapanese) {
    const ordinal = japaneseOrdinalFollowUp(text, problem.text, japaneseOriginal);
    if (ordinal) return { topicId: topicId === 'particles' ? topicId : 'reading', intent: ordinal };
  }
  if (japaneseOriginal && !newJapanese) {
    const intent = japaneseImageParticleIntent(problem, text);
    if (intent) return { topicId: topicId ?? 'reading', intent, confirmedSource: true };
    if (!sourceOnly) return { topicId: topicId ?? 'reading', intent: { type: 'clarify', message: SOURCE_WORD }, confirmedSource: true };
  }
  if (!sourceOnly && ['english', 'japanese'].includes(skillId)) {
    const activity = languageActivityFollowup(skillId === 'english' ? 'en' : 'ja', text, context);
    if (activity) return { topicId: topicId ?? 'reading', intent: activity };
  }
  if (!sourceOnly && skillId === 'japanese' && (!topicId || topicId === 'reading') && problem?.confirmed &&
      problem.origin !== 'library' &&
      japaneseOriginalMaterial(problem.text) && !startsNewJapaneseQuestion(text)) {
    const intent = japaneseSourceFollowUp(text, problem.text);
    if (intent) return { topicId: 'reading', intent };
  }
  if (!sourceOnly && skillId === 'japanese' && topicId === 'particles' && stage && context) {
    const intent = japaneseParticleIntent(text, context);
    if (intent?.type === 'particles' || intent?.type === 'clarify' && context.particleAnchor) return { topicId, intent };
  }
  if (!sourceOnly && skillId === 'japanese' && (!topicId || ['reading', 'particles'].includes(topicId)) &&
      problem?.confirmed && !startsNewJapaneseQuestion(text)) {
    const intent = japaneseSourceFollowUp(text, problem.text);
    if (intent) return { topicId: 'reading', intent };
  }
  if (!sourceOnly && skillId === 'english' && topicId === 'connectors' && problem?.confirmed) {
    const intent = (stage === 'hint' && connectorAttemptFollowUp(text, problem.text)) || connectorSourceFollowUp(text, problem.text);
    if (intent) return { topicId, intent };
  }
  if (!sourceOnly && skillId === 'english' && problem?.confirmed && suppliedReadingFollowUp(text, problem.text, context?.grounded)) {
    return { topicId: 'reading', intent: { type: 'supplied-reading', source: problem.text } };
  }
  if (!sourceOnly && skillId === 'chemistry' && topicId === 'balance' && problem?.confirmed) {
    const read = balanceReadIntent(text, session);
    if (read) return { topicId, intent: read };
    if (referencesBalance(text, session.scene)) return { topicId, intent: { type: 'balance-reference', sourceText: problem.text } };
    if (!startsChemistryCountTask(text) && matchTopic(skillId, text) === 'atom-count') {
      return { topicId, intent: { type: session.scene ? 'balance-reference' : 'balance-source-needed', sourceText: problem.text } };
    }
  }
  if (!sourceOnly && skillId === 'chemistry' && topicId === 'balance' && problem?.confirmed && !session.scene &&
      unresolvedBalanceFollowUp(text)) return { topicId, intent: { type: 'balance-source-needed' } };
  if (!sourceOnly && skillId === 'physics' && topicId === 'distance' && problem?.confirmed &&
      context?.directedTrip && directedAxisFollowUp(text)) return { topicId, intent: { type: 'directed-axis' } };
  if (!sourceOnly && skillId === 'science' && topicId === 'evidence') {
    const operands = rateOperandIntent(text, context, session);
    if (operands) return { topicId, intent: operands };
    const scoped = scienceSourceIntent(text, session.scene, session);
    if (scoped) return { topicId, intent: scoped };
    const inference = notebookFollowup(text, context) ?? measurementFollowup(text, context) ?? inferenceFollowup(text, context, problem?.text) ??
      scienceChartIntent(text, session.scene);
    if (inference) return { topicId, intent: inference };
  }
  if (!sourceOnly && skillId === 'physics' && topicId && problem?.confirmed && !context?.twoLeg && !context?.directedTrip) {
    const trip = topicId === 'distance' ? routeFollowup(text, context, problem.text) : null;
    if (trip) return { topicId, intent: trip };
    if (context?.trip || context?.tripClock) return null;
    if (stage && session.scene?.kind === 'motion' && motionDistanceRead(text, problem.text)) {
      return { topicId, intent: { type: 'motion-distance-read', sourceText: problem.text } };
    }
    if (motionIntervalFollowUp(text)) return { topicId, intent: { type: 'motion-interval' } };
    // A rejected quantitative question is still the active learning material.
    // An unbound follow-up must not promote it to an unrelated worked example.
    if (!session.scene && !stage && (/\d/u.test(problem.text) || /\b(?:worksheet|this exercise|not (?:recorded|given)|missing)\b/iu.test(problem.text)) &&
        !/\d/u.test(text) &&
        !freshPhysicsLesson.test(text) && session.messages.at(-1)?.source === 'clarification') {
      return { topicId, intent: { type: 'unresolved-motion' } };
    }
  }
  if (!stage || sourceOnly) return null;
  let intent;
  if (skillId === 'math' && topicId === triangleTopicId && problem?.origin === 'image' && problem.confirmed) {
    const original = validateScene(problem.triangle);
    const current = validateScene(session.scene);
    if (sameTriangleShape(original, current)) intent = triangleIntent(text, current);
  } else if (skillId === 'physics' && session.scene?.kind === 'motion' && !context?.twoLeg && !context?.directedTrip &&
      !freshPhysicsLesson.test(text)) {
    const action = motionTimeAction(text);
    if (action) intent = { type: 'motion-time', action };
  } else if (skillId === 'japanese' && topicId === 'particles' && context?.skillId === skillId && context.topicId === topicId) {
    intent = japaneseParticleIntent(text, context);
  }
  return intent ? { topicId, intent } : null;
}
