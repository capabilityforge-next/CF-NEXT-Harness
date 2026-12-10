import { sourceBoundary, unavailableSourceCopy } from '../skills/source-boundary.mjs';
import { buildTeachingSteps } from '../scene/teaching-steps.mjs';
import { block, clarifyBlock, verifiedBlocks } from '../i18n/lesson-blocks.mjs';
import { showNumber, source } from '../skills/common.mjs';
import { readBalanceStep } from '../skills/chemistry.mjs';
import { questionPlan } from '../skills/question-coverage.mjs';

const explicitStep = /\b(?:this|current|selected|displayed|shown) (?:teaching |calculation )?(?:step|stage|frame)\b|\b(?:in|at|from|on) (?:step|stage) \d+\b|这一步|這一步|当前步骤|當前步驟|このステップ|現在の手順|이 단계|현재 단계|\b(?:este|actual) paso\b/iu;
const asksStep = /\b(?:show|explain|why|how|where|count|check|came from|what (?:is|does|changed|do|did)|which|how many)\b|[?？]|为什么|為什麼|解释|解釋|怎么|怎麼|なぜ|どう|왜|어떻|explica|qu[eé]|c[oó]mo/iu;
const otherTask = /\b(?:if|suppose|hypothetically|new|another|replace|edit|set|update|forecast|predict|prove|causes?|how tall|temperature)\b|如果|假[设設]|新[题題]|改变|改變|仮に|만약/iu;
const numbered = /\b(?:step|stage)\s+(\d+)\b/iu;
const choose = block([
  'Which value or calculation on the selected step do you want to check? The saved lesson is unchanged.',
  '¿Qué valor o cálculo del paso seleccionado quieres comprobar? La lección guardada no cambia.',
  '要核对所选步骤的哪个数值或算式？已保存的课程不变。',
  '要核對所選步驟的哪個數值或算式？已儲存的課程不變。',
  '選んだ手順のどの値または計算を確認しますか。保存したレッスンは変わりません。',
  '선택한 단계에서 어떤 값이나 식을 확인할까요? 저장한 학습은 바뀌지 않아요.',
]);
const stepPoint = [
  'Step {number} · at x={x}, y={value}. This uses the line at the end of that step, not a new point on the saved graph.',
  'Paso {number} · con x={x}, y={value}. Se usa la recta al final de ese paso, sin cambiar la gráfica guardada.',
  '第 {number} 步 · x={x} 时 y={value}。用的是该步骤结束时的直线，不会改变保存的图。',
  '第 {number} 步 · x={x} 時 y={value}。用的是該步驟結束時的直線，不會改變儲存的圖。',
  'ステップ {number} · x={x} のとき y={value}。この手順の終了時の直線を使い、保存したグラフは変更しません。',
  '{number}단계 · x={x}에서 y={value}예요. 이 단계가 끝날 때의 직선을 쓰며 저장한 그래프는 바뀌지 않아요.',
];
const stepEvidence = [
  'Step {number} · the displayed values after this step are {value}. These are the plotted values, not an explanation of what caused them.',
  'Paso {number} · los valores al final del paso son {value}. Son valores de la gráfica, no una explicación de su causa.',
  '第 {number} 步 · 本步骤结束时图示数值是 {value}。图示记录本身不说明原因。',
  '第 {number} 步 · 本步驟結束時圖示數值是 {value}。圖示紀錄本身不說明原因。',
  'ステップ {number} · 終了時の図の値は {value} です。値だけでは原因は分かりません。',
  '{number}단계 · 이 단계가 끝날 때 표시된 값은 {value}예요. 그래프의 값만으로 원인을 알 수 없어요.',
];

export function selectedStudyStep(session, selection) {
  if (!selection || !session?.problem?.confirmed || session.teachingSteps?.id !== selection.planId ||
      !Number.isSafeInteger(selection.index) || !session.messages.some(message =>
        message.id === selection.planId && message.active !== false && message.role === 'assistant' &&
        message.problemRevision === session.problem.revision)) return null;
  const definition = buildTeachingSteps(session.teachingSteps);
  const step = definition?.steps[selection.index];
  return step ? { kind: definition.plan.kind, number: selection.index + 1, ...step } : null;
}

export function refersToStep(text) {
  return explicitStep.test(text);
}

export function studyStepIntent(session, text, frame) {
  if (!frame || !refersToStep(text) || !asksStep.test(text) || otherTask.test(text) ||
      !['balance', 'evidence', 'line'].includes(frame.kind)) return null;
  if (frame.kind === 'balance' && session.skillId !== 'chemistry' ||
      frame.kind === 'evidence' && session.skillId !== 'science' || frame.kind === 'line' && session.skillId !== 'math') return null;
  const source = sourceBoundary(text, [explicitStep]);
  if (source.excluded && !refersToStep(source.positive) && !source.unavailable) return null;
  const index = numbered.exec(source.positive)?.[1];
  return { topicId: session.topicId, intent: { type: 'selected-study-step', frame, unavailable: source.unavailable,
    ambiguous: Boolean(index && Number(index) !== frame.number) || questionPlan(text).units.length > 1 } };
}

export function deriveStudyStep(intent, text) {
  const frame = intent.frame;
  if (intent.unavailable) return { ...clarifyBlock(block(unavailableSourceCopy)), preservePlan: true,
    ...(frame.kind === 'balance' && { balanceSourceBlocked: true }) };
  if (intent.ambiguous) return { ...clarifyBlock(choose), preservePlan: true };
  if (frame.kind === 'balance') return readBalanceStep(frame, text);
  const line = frame.kind === 'line';
  if (line && !/\b(?:why|how|where|what|explain)\b|[为為]什么|[怎如何]|なぜ|どう|왜|c[oó]mo/iu.test(text)) return { ...clarifyBlock(choose), preservePlan: true };
  const display = block(line ? stepPoint : stepEvidence, {
    number: frame.number,
    x: line ? showNumber(frame.x) : '',
    value: line ? showNumber(frame.to.m * frame.x + frame.to.b)
      : frame.to.labels.map((label, index) => label + ' · ' + showNumber(frame.to.values[index]) +
          (frame.to.unit === '%' ? '%' : frame.to.unit ? ' ' + frame.to.unit : '')).join(' / '),
  });
  return verifiedBlocks(display, display, [], { retainStudy: true, preservePlan: true, doNotRank: true,
    sources: [source(line ? 'math.linear' : 'science.evidence', '读取所选讲解步骤，不修改保存的图')] });
}
