import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { deriveLesson } from '../web/skills/index.mjs';
import { hasConflictingSceneEdit, SCENE_EDIT_NOT_CONFIRMED } from '../web/skills/number-edit.mjs';

function studio(skill) {
  const records = new Map();
  const storage = { getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) };
  const tutor = createHarness({ storage });
  tutor.setSkill(skill);
  const current = () => active(tutor);
  function active(harness) {
    const state = harness.getState();
    return state.sessions.find(session => session.id === state.activeId);
  }
  return { tutor, current, reopen: () => active(createHarness({ storage })) };
}

const edits = [
  ['math', 'For y = 2x + 1, find y when x = 3.',
    'Do not change the slope to 4. What is y when x = 3?', 'Change slope to 4, without changing the y-intercept.'],
  ['chemistry', 'Balance H2 + O2 → H2O.',
    'Do not change the coefficient of H2O to 5. Which atoms balance now?', 'Change the coefficient of H2O to 3.'],
  ['science', 'Observations A = 3 g and B = 5 g. Which is largest?',
    'Do not change B to 1 g. Which is largest?', 'Change B to 1 g. Which group is largest?'],
];

test('negated numeric changes preserve the lesson, checked values and teaching steps through reload', async () => {
  for (const [skill, initial, negative, affirmative] of edits) {
    const { tutor, current, reopen } = studio(skill);
    await tutor.ask(initial);
    if (current()?.stage === 'hint') await tutor.explain();
    const before = current();
    assert.ok(before.scene, skill);
    assert.equal(await tutor.ask(negative), false);
    const refused = current();
    assert.equal(refused.id, before.id);
    assert.deepEqual(refused.problem, before.problem);
    assert.deepEqual(refused.scene, before.scene);
    assert.deepEqual(refused.teachingSteps, before.teachingSteps);
    assert.equal(refused.messages.at(-1).source, 'clarification');
    assert.equal(refused.messages.at(-1).text, SCENE_EDIT_NOT_CONFIRMED);
    assert.deepEqual(reopen().scene, before.scene);
    assert.equal(await tutor.ask(affirmative), true, affirmative);
    assert.notDeepEqual(current().scene, before.scene, affirmative);
  }
});

test('negated numeric editing and revised intent are blocked without discarding ordinary fixed constraints', () => {
  for (const input of [
    'No cambies la pendiente a 4. ¿Cuál es el valor?',
    '不要把斜率改成4。横截距是多少？',
    '請勿將斜率更改為4。橫截距是多少？',
    '傾きを4に変更しないで。今の値は？',
    '기울기를 4로 바꾸지 마세요.',
    'Set the slope to 4. Actually, never mind.',
  ]) assert.equal(hasConflictingSceneEdit(input), true, input);

  for (const input of [
    'Change slope to 4, without changing the y-intercept.',
    'Calculate the total distance travelled, not displacement.',
    'Balance H2 + O2 → H2O without changing the formulas.',
    'Cambia la pendiente a 2,5. No cambies el intercepto.',
  ]) assert.equal(hasConflictingSceneEdit(input), false, input);
});

test('explicitly varying speed never comes through the uniform-distance shortcut', () => {
  const first = 'A bus travels at 12 m/s for 10 seconds. ';
  for (const caveat of ['The speed is not constant.', 'The speed is variable.', 'Its velocity does not remain constant.',
    'The speed changes during the trip.', 'La velocidad no es constante.', '途中速度并不恒定。', '速さは一定ではない。', '속력이 일정하지 않아요.']) {
    const result = deriveLesson({ skillId: 'physics', topicId: 'distance', text: first + caveat + ' What is its total distance?' });
    assert.equal(result.support, 'clarify', caveat);
    assert.match(result.clarification, /各段/u);
  }
  const correct = deriveLesson({ skillId: 'physics', topicId: 'distance', text: first + 'The speed stays constant. What is its total distance?' });
  assert.equal(correct.support, 'supported');
  assert.match(correct.facts.join(' '), /120 m/u);
});

test('natural x-intercept is never used as the y-intercept', () => {
  const question = 'Find y at x=3. The slope is 2 and the ';
  const incorrect = deriveLesson({ skillId: 'math', text: question + 'x intercept is 1.' });
  assert.equal(incorrect.support, 'clarify');
  assert.match(incorrect.clarification, /y 为 0/u);
  const correct = deriveLesson({ skillId: 'math', text: question + 'y intercept is 1.' });
  assert.equal(correct.support, 'supported');
  assert.match(correct.facts.join(' '), /7/u);
});

test('two evidence clauses stay bound to the checked passage, a mismatched passage stays unverified', async () => {
  const { tutor, current } = studio('english');
  tutor.setProfile('english', { level: 'B1', ageBand: 'adult' });
  assert.equal(await tutor.ask('B1 repair shop'), true);
  if (current()?.stage === 'hint') await tutor.explain();
  const original = current();
  assert.equal(await tutor.ask('哪两句是原文依据？原因是原文说出的还是推断的？'), true);
  assert.equal(current().id, original.id);
  assert.deepEqual(current().problem, original.problem);
  assert.match(current().messages.at(-1).text, /the queue reached the repair benches/u);
  assert.match(current().messages.at(-1).text, /opened a pick-up counter by the door/u);
  const unbound = deriveLesson({ skillId: 'english', topicId: 'reading',
    text: 'Which sentence supports the answer? Mallory was at a separate library on Tuesday.',
    priorContext: current().context });
  assert.notEqual(unbound.support, 'supported');
});

test('a checked coefficient cannot change on a suggestion, narration, or an optional request', async () => {
  for (const input of ['Do not raise the slope to 4. Find y when x = 2.',
    'No need to set the slope to 4. Find y when x = 2.',
     'Someone suggested setting the slope to 4, but keep the original slope. Find y when x = 2.',
    'Set the slope to 4, but keep the original slope. Find y when x = 2.']) {
    const { tutor, current, reopen } = studio('math');
    await tutor.ask('For y = -3x + 2, find y when x = 2.');
    await tutor.explain();
    const before = current();
    assert.equal(before.scene.m, -3);
    assert.equal(await tutor.ask(input), false, input);
    assert.equal(current().messages.at(-1).source, 'clarification');
    assert.deepEqual(current().scene, before.scene);
    assert.deepEqual(reopen().scene, before.scene);
    assert.equal(await tutor.ask('Set the slope to 4.'), true);
    assert.equal(current().scene.m, 4);
  }
});

test('an initial rate alone cannot determine total distance', () => {
  for (const text of [
    'A scooter starts at 8 m/s and decelerates for 6 seconds. How far did it travel?',
    'A scooter starts at 8 m/s for 6 seconds. What is the total distance?',
    'A runner travels at 8 m/s for 6 seconds. The speed is not always the same. What is the total distance?',
  ]) assert.equal(deriveLesson({ skillId: 'physics', topicId: 'distance', text }).support, 'clarify', text);
});

test('a bounded evidence question stays in the current English reading lesson', async () => {
  const { tutor, current } = studio('english');
  tutor.setProfile('english', { level: 'B1' });
  await tutor.ask('Read a B1 passage about parcels and practise finding clues.');
  if (current().stage === 'hint') await tutor.explain();
  const lesson = current();
  assert.ok(lesson.messages.at(-1).evidence.some(source => source.id === 'english.reading.parcel'));
  assert.equal(await tutor.ask('Which two sentences show the evidence? Is the reason stated directly or inferred?'), true);
  assert.equal(tutor.getState().route, null);
  assert.equal(current().id, lesson.id);
  assert.ok(current().messages.at(-1).evidence.some(source => source.id === 'english.reading.parcel'));
});


test('an explicit edit can follow a full sentence preserving a different checked fact', async () => {
  const { tutor, current, reopen } = studio('math');
  await tutor.ask('Find y for x=4 in y=2x+1.');
  await tutor.explain();
  const original = current();
  assert.equal(await tutor.ask('Keep the intercept. Set the slope to -0.5 at x=4.'), true);
  const changed = current();
  assert.equal(changed.id, original.id);
  assert.deepEqual(changed.problem, original.problem);
  assert.deepEqual(changed.scene, { ...original.scene, m: -0.5 });
  assert.equal(await tutor.ask('Keep the slope. Set the slope to 4.'), false);
  assert.deepEqual(current().scene, changed.scene);
  assert.deepEqual(reopen().scene, changed.scene);
});
