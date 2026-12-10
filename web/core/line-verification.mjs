import { lineEditClarification, lineOperationFacts } from '../skills/math.mjs';
import { normalizeText } from '../skills/common.mjs';
import { patchScene, validateScene } from '../scene/schema.mjs';
import { teachingBlocks } from './tutor.mjs';

/** Check the actual answer and figure before committing either to this lesson. */
export function checkLineOperation(lesson, { operation, question, session, phase }) {
  if (!operation) return { lesson };
  const expected = patchScene(session.scene, operation.change);
  const shown = lesson?.support === 'supported' ? teachingBlocks(lesson, phase) : [];
  const sameFigure = expected && JSON.stringify(expected) === JSON.stringify(validateScene(lesson?.scene));
  const required = sameFigure ? lineOperationFacts(expected, operation.change) : [];
  if (phase === 'hint' || operation.before !== session.scene || operation.question !== normalizeText(question) ||
      lesson?.lineProof !== operation || !sameFigure || lesson.coverageNotes?.length || lesson.studyBlocks ||
      lesson.facts?.length !== required.length || !required.every(fact => shown.includes(fact))) {
    return { lesson: lineEditClarification(session.scene) };
  }
  return {
    lesson,
    lineEdit: {
      problemId: session.problem?.id ?? null,
      problemRevision: session.problem?.revision ?? null,
      beforeRevision: session.sceneVersion,
      revision: session.sceneVersion + 1,
      values: operation.change,
    },
  };
}
