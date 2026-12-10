import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { checkLineOperation } from '../web/core/line-verification.mjs';
import { LOCALES } from '../web/i18n/index.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';
import { deriveLesson } from '../web/skills/index.mjs';
import { lineTurnFor } from '../web/skills/math.mjs';

const active = harness => {
  const { activeId, sessions } = harness.getState();
  return sessions.find(session => session.id === activeId);
};
const currentReply = harness => active(harness).messages.at(-1);
const words = (harness, locale = 'en') => learningTurn(currentReply(harness), locale).text;

async function learner() {
  const disk = new Map();
  const reopen = () => createHarness({
    storage: { getItem: key => disk.get(key) ?? null, setItem: (key, value) => disk.set(key, value) },
  });
  const app = reopen();
  assert.equal(await app.ask('For y=3x+1, find y at x=2.'), true);
  assert.equal(await app.explain(), true);
  return { app, reopen };
}

test('unbound conditions in a current-line turn cannot publish an old evaluation in six languages', async () => {
  const { app, reopen } = await learner();
  const before = active(app);
  const examples = [
    ['en', 'At x=2, what is y? For that calculation make the slope 5 instead.'],
    ['es', 'Calcula y para x=2. Para esa cuenta usa 5 como pendiente de la recta actual.'],
    ['zh-Hans', '在当前图上把斜率当作 5，再求 x=2 时的 y。'],
    ['zh-Hant', '實際上這條線的縱截距應該是 −4；請算 x=2 時的 y。'],
    ['ja', 'この直線は傾きが前より 2 大きいとして、x=2 のときの y の値を求めて。'],
    ['ko', '이 직선에서 이전 것보다 기울기가 두 배일 때 x=2의 y 값을 구해.'],
  ];
  for (const [locale, question] of examples) {
    assert.equal(await app.ask(question), false, question);
    assert.equal(currentReply(app).source, 'clarification', question);
    assert.equal(currentReply(app).lineEdit, undefined);
    assert.equal(currentReply(app).lineEditChoices, true);
    assert.equal(currentReply(app).diagramReference, 'earlier');
    assert.doesNotMatch(words(app, locale), /y\s*=\s*7/u);
    const saved = active(reopen());
    assert.deepEqual(saved.problem, before.problem);
    assert.equal(saved.id, before.id);
    assert.equal(saved.sceneVersion, before.sceneVersion);
    assert.equal(saved.sceneMessageId, before.sceneMessageId);
    assert.deepEqual(saved.scene, before.scene);
  }
  assert.equal(await app.ask('m = 5'), true);
  assert.match(words(app), /y=11/u);
  assert.deepEqual(active(reopen()).scene, { ...before.scene, m: 5 });
});

test('edit receipts commit the interpreted values, local calculation and drawing to one lesson revision', async () => {
  const { app, reopen } = await learner();
  const before = active(app);
  assert.equal(await app.ask('On the same graph, hold x at 2 and set the y-intercept to -4. What is the value of y at the same x?'), true);
  const edited = active(app);
  let reply = currentReply(app);
  assert.equal(reply.source, 'verified');
  assert.equal(reply.id, edited.sceneMessageId);
  assert.deepEqual(reply.lineEdit, {
    problemId: before.problem.id, problemRevision: before.problem.revision, beforeRevision: before.sceneVersion,
    revision: edited.sceneVersion, values: { b: -4 },
  });
  assert.deepEqual(edited.scene, { kind: 'line', m: 3, b: -4, focusX: 2 });
  assert.deepEqual(edited.problem, before.problem);
  for (const { id } of LOCALES) assert.match(words(app, id), /y=2/u, id);

  const cold = reopen();
  assert.deepEqual(active(cold).scene, edited.scene);
  assert.deepEqual(currentReply(cold).lineEdit, reply.lineEdit);
  await cold.ask('Using the original problem, what was y at x=2?');
  assert.match(words(cold), /Original problem.*y=7/u);
  assert.deepEqual(active(cold).scene, edited.scene);
  assert.equal(active(cold).sceneVersion, edited.sceneVersion);
  await cold.ask('What is y at the current x?');
  assert.match(words(cold), /y=2/u);
  assert.equal(currentReply(cold).lineEdit, undefined);
  assert.equal(active(cold).id, before.id);

  assert.equal(await cold.ask('b=-4'), true);
  reply = currentReply(cold);
  assert.equal(reply.id, active(cold).sceneMessageId);
  assert.equal(reply.lineEdit.revision, edited.sceneVersion + 1);
  assert.deepEqual(active(cold).scene, edited.scene);
  await cold.ask('New problem: find y at x=2 for y=5x-3.');
  assert.notEqual(active(cold).id, before.id);
  await cold.explain();
  assert.match(words(cold), /y=7/u);
  assert.deepEqual(reopen().getState().sessions.find(session => session.id === before.id).scene, edited.scene);
});

test('the final check rejects a mismatched scene, a clipped calculation, an added claim and a stale plan', async () => {
  const { app } = await learner();
  const session = active(app);
  const question = 'Set m to -2, at x=3.';
  const intent = lineTurnFor(question, session.scene, session.problem.text);
  const identity = { operation: intent.lineOperation, question, session, phase: 'followup' };
  const lesson = deriveLesson({
    skillId: 'math', topicId: 'linear', text: question, phase: 'followup', intent, priorScene: session.scene,
  });
  assert.equal(checkLineOperation(lesson, identity).lineEdit.revision, session.sceneVersion + 1);
  for (const change of [
    { scene: session.scene },
    { facts: lesson.facts.slice(0, 1) },
    { coverageNotes: [{ lines: ['Old result'] }] },
    { studyBlocks: { answer: [{ lines: ['Unbound result'] }] } },
  ]) {
    const outcome = checkLineOperation({ ...lesson, ...change }, identity);
    assert.equal(outcome.lesson.support, 'clarify');
    assert.equal(outcome.lineEdit, undefined);
  }
  assert.equal(checkLineOperation(lesson, { ...identity, question: question + ' Use a different slope.' }).lesson.support, 'clarify');
  assert.equal(checkLineOperation(lesson, { ...identity, session: structuredClone(session) }).lesson.support, 'clarify');
});

test('a named line is applied as one revision, while an additional unbound change cannot replace the intersection', async () => {
  const { app, reopen } = await learner();
  assert.equal(await app.ask('New problem: where do y=2x+1 and y=x+3 intersect?'), true);
  assert.equal(await app.explain(), true);
  const source = active(app);
  assert.equal(await app.ask('Set the y-intercept of line 2 to 7. Where do the lines meet now?'), true);
  const checked = active(app);
  assert.match(words(app), /intersection \(6, 13\)/u);
  assert.equal(checked.sceneMessageId, currentReply(app).id);
  assert.deepEqual(currentReply(app).lineEdit.values.reference, { m: 1, b: 7 });
  assert.deepEqual(checked.problem, source.problem);
  assert.equal(await app.ask('Set the y-intercept of line 2 to 9. Take the other slope as three times its old value and find the intersection.'), false);
  assert.equal(currentReply(app).source, 'clarification');
  assert.doesNotMatch(words(app), /\(6, 13\)|\(8, 17\)/u);
  assert.deepEqual(active(reopen()).scene, checked.scene);
});

test('a complete second clause provides the point for a named edit without inheriting an old cursor', async () => {
  const { app } = await learner();
  assert.equal(await app.ask('Change the slope to -2. What will y be at x=5?'), true);
  assert.match(words(app), /x=5.*y=-9/u);
  assert.deepEqual(active(app).scene, { kind: 'line', m: -2, b: 1, focusX: 5 });
  const updated = active(app);
  assert.equal(currentReply(app).lineEdit.revision, updated.sceneVersion);
  assert.equal(updated.teachingSteps.id, currentReply(app).id);
  assert.equal(await app.ask('Set m to 3 at x=4. What is y at x=1?'), false);
  assert.equal(currentReply(app).source, 'clarification');
  assert.deepEqual(active(app).scene, updated.scene);
});
