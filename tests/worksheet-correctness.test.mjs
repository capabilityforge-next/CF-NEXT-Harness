import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { LOCALES } from '../web/i18n/index.mjs';
import { learningExercise, learningTurn } from '../web/i18n/learning.mjs';
import { matchesTriangleProblem, printedTriangleRequest, proposedTriangle, studentTriangleProposal } from '../web/ocr/triangle-review.mjs';
import { buildTeachingSteps } from '../web/scene/teaching-steps.mjs';
import { deriveLesson, matchTopic } from '../web/skills/index.mjs';

function learner(skill = 'math') {
  const values = new Map();
  const storage = { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) };
  const app = createHarness({ storage });
  app.setSkill(skill);
  return { app, storage };
}
function active(app) {
  const state = app.getState();
  return state.sessions.find(({ id }) => id === state.activeId);
}
const reply = (app) => active(app).messages.at(-1);

const dataEdits = [
  ['en', 'Data: A=2,7 cm, B=2,5 cm. Which group has the largest recorded value?',
    'Change A to 2,7 cm. Which group has the largest recorded value now?', 'Why?'],
  ['es', 'Datos: A=2,7 cm; B=2,5 cm. ¿Cuál tiene el valor mayor?',
    'Cambia A a 2,7 cm. ¿Cuál tiene el valor mayor?', '¿Por qué?'],
  ['zh-Hans', '数据：A=2.7 cm，B=2.5 cm。哪组的数据最大？', '把 A 的值改为 2.7 cm。哪组观察值最大？', '为什么？'],
  ['zh-Hant', '資料。數據：A=2.7 cm，B=2.5 cm。哪組的數據最大？', '將 A 的值改為 2.7 cm。現在哪組最大？', '為什麼？'],
  ['ja', 'データ: A=2.7 cm、B=2.5 cm。最も大きい値はどれですか？', 'A の値を 2.7 cm に変更して。', 'なぜ？'],
  ['ko', '데이터: A=2.7 cm, B=2.5 cm. 가장 큰 값은 어느 쪽인가요?', 'A의 값을 2.7 cm로 바꿔 주세요.', '왜요?'],
];

test('science uses complete decimal values and original units in a new table and in-place edits', async () => {
  for (const [locale, initial, edit, why] of dataEdits) {
    const scene = { kind: 'evidence', labels: ['A', 'B'], values: [2.7, 2.5], unit: 'cm' };
    const direct = deriveLesson({ skillId: 'science', text: initial });
    assert.equal(direct.support, 'supported', locale);
    assert.deepEqual(direct.scene, scene, locale);
    const { app } = learner('science');
    await app.ask('Data: A=2.4 cm, B=2.5 cm. Which group has the largest recorded value?');
    await app.explain();
    assert.deepEqual(active(app).scene.values, [2.4, 2.5]);
    const id = active(app).id;
    assert.ok(await app.ask(edit), locale);
    assert.equal(active(app).id, id);
    assert.deepEqual(active(app).scene, scene);
    const shown = learningTurn(reply(app), locale);
    assert.equal(shown.displayLocale, locale);
    assert.match(shown.text, /A[^\n]*2[.,]7 cm|2[.,]7 cm[^\n]*\bA\b/u);
    assert.ok(await app.ask(why), locale);
    assert.equal(active(app).id, id);
    assert.deepEqual(active(app).scene, scene);
    assert.match(learningTurn(reply(app), locale).text, /A[^\n]*2[.,]7 cm|2[.,]7 cm[^\n]*\bA\b/u);
  }
});

test('bad, ambiguous or mixed readouts stop without replacing the verified chart', async () => {
  const { app } = learner('science');
  await app.ask('Data: A=2.4 cm, B=2.5 cm. Which record is largest?');
  await app.explain();
  const before = active(app).scene;
  for (const edit of ['Change A to 2, 7 cm.', 'Change A to 2..7 cm.', 'Change A to 2,700 cm.',
    'Change A to 2,7 cm/.', 'Change A to 2,7 m.', 'Change A to 2,7 cm; 8; compare.']) {
    assert.equal(await app.ask(edit), false, edit);
    assert.equal(reply(app).source, 'clarification');
    assert.deepEqual(active(app).scene, before);
  }
  assert.equal(deriveLesson({ skillId: 'science', text: 'Data: A=2,7 cm, B=2,5 m. Compare.' }).support, 'clarify');
  assert.equal(deriveLesson({ skillId: 'science', text: 'Data: A=2..7 cm; B=2.5 cm. Compare.' }).support, 'clarify');
});

test('a scalar distance question and a fair-test design need the given conditions only', () => {
  const distance = deriveLesson({ skillId: 'physics',
    text: 'A robot travels at a constant speed of 2.5 m/s for 12 s. Calculate the total distance travelled, not displacement.' });
  assert.equal(distance.support, 'supported');
  assert.match(distance.facts.join(' '), /30\s*m/u);
  const prompt = 'Plant A gets 4 hours of light and plant B gets 8 hours of light. What should be kept the same for a fair experiment?';
  assert.equal(matchTopic('science', prompt), 'variables');
  const fair = deriveLesson({ skillId: 'science', text: prompt });
  assert.equal(fair.support, 'supported');
  assert.equal(fair.scene, undefined);
  assert.match(fair.explanation + fair.facts.join(' '), /光照/);
});

test('local triangle evidence ties request, labels, mark, and units to one supported triangle', () => {
  const question = 'Q52. Triangle XZY is printed below. Find the length XY.';
  const read = {
    status: 'marked', points: [{ value: 'X' }, { value: '', bounds: [.5, .7, .02, .04] }, { value: 'Y' }],
    legs: [{ value: '20 cm' }, { value: '21 cm' }],
  };
  assert.deepEqual(printedTriangleRequest(question), { points: ['X', 'Z', 'Y'], target: ['X','Y'] });
  assert.deepEqual(proposedTriangle(read, question), { kind: 'triangle', points: ['X','Z','Y'], legs: [20, 21], unit: 'cm' });
  assert.equal(proposedTriangle(read, question, ['20 cm', '21 mm']), null);
  assert.equal(proposedTriangle(read, question, ['20 cm', '21cm/']), null);
  assert.equal(proposedTriangle(read, question.replace('XY', 'XZ')), null);
  assert.equal(proposedTriangle(read, question + '\nXZ = 22 cm.'), null);
  assert.equal(proposedTriangle(read, question + '\n∠XYZ = 90°.'), null);
  assert.equal(proposedTriangle(read, question + '\nXZ = 20 cm and ZY = 21 cm.')?.unit, 'cm');
  assert.equal(proposedTriangle(read, question + '\nQ53. A second task.'), null);
  for (const status of ['no-mark', 'outline', 'clipped', 'multiple', 'unreadable']) {
    assert.equal(proposedTriangle({ ...read, status }, question), null, status);
  }
});

test('a role description is bound to the confirmed side, with target and data conflicts distinguished', () => {
  const scene = { kind: 'triangle', points: ['V', 'T', 'R'], legs: [9, 40], unit: 'cm' };
  const proof = { points: scene.points, lengths: ['9 cm', '40 cm'], target: 'RV' };
  for (const ask of [
    'Find the length of the hypotenuse RV.',
    'Find VR (the hypotenuse).',
    'Halla la hipotenusa VR.',
    '求斜边 RV。',
    '求斜邊 RV。',
    '斜辺 VR の長さを求めて。',
    '빗변 VR의 길이를 구하세요.',
  ]) {
    assert.equal(matchesTriangleProblem(scene, ask), true, ask);
    assert.deepEqual(studentTriangleProposal(proof, ask), { scene }, ask);
  }
  const target = 'Find the length of the hypotenuse RV.';
  assert.deepEqual(studentTriangleProposal(proof, target + '\nVR (the hypotenuse) = 41 cm.'), { scene });
  assert.deepEqual(studentTriangleProposal(proof, target + '\nVR = 41 cm (the hypotenuse).'), { scene });
  assert.equal(studentTriangleProposal(proof, target + '\nVR = 42 cm (the hypotenuse).').issue, 'conflict');
  assert.equal(studentTriangleProposal(proof, target + '\nVT (the hypotenuse) = 9 cm.').issue, 'conflict');
  assert.equal(studentTriangleProposal(proof, 'Find the hypotenuse VT.').issue, 'scope');
  assert.equal(studentTriangleProposal(proof, 'Find RV (the leg).').issue, 'scope');
  assert.equal(studentTriangleProposal(proof, 'Find the hypotenuse RV (the leg).').issue, 'scope');
  assert.equal(studentTriangleProposal(proof, 'Find RV and the leg VT.').issue, 'scope');
  assert.equal(studentTriangleProposal(proof, 'Find RV or the hypotenuse RT.').issue, 'scope');
  assert.equal(studentTriangleProposal(proof, 'Find the hypotenuse.').issue, 'scope');
});

test('verified photo proof teaches, recomputes, clarifies, and creates a different local exercise in every locale', async () => {
  const { app, storage } = learner();
  const text = 'Q52. Triangle XZY is printed below. Find the length XY.';
  const triangle = { kind: 'triangle', points: ['X','Z','Y'], legs: [20, 21], unit: 'cm' };
  app.setDraft({ text });
  assert.ok(await app.confirmDraft(text, { triangle, diagramFacts: { points: 'X, Z, Y', rightAngle: '∠XZY=90°' } }));
  assert.equal(active(app).scene, null);
  for (const { id } of LOCALES) assert.doesNotMatch(learningTurn(reply(app), id).text, /29/u);
  await app.explain();
  assert.deepEqual(active(app).scene, triangle);
  for (const { id } of LOCALES) assert.match(learningTurn(reply(app), id).text, /XY = √841 = 29 cm/u);
  assert.ok(await app.ask('Change XZ to 28 cm.'));
  const edit = active(app).teachingSteps;
  assert.deepEqual(edit.before, triangle);
  assert.deepEqual(edit.after.legs, [28, 21]);
  assert.deepEqual(buildTeachingSteps(edit).steps.map(({ heading }) => heading), ['stepAngle','stepChanged','stepSquares','stepRoot']);
  assert.equal(await app.ask('Change XY to 25 cm.'), false);
  assert.equal(reply(app).source, 'clarification');
  assert.deepEqual(active(app).scene.legs, [28, 21]);
  assert.ok(await app.ask('¿Por qué?'));
  assert.ok(learningTurn(reply(app), 'es').text.includes('35 cm'));
  assert.ok(app.startPractice());
  const exercise = active(app).exercise;
  assert.equal(exercise.hintUsed, false);
  for (const { id } of LOCALES) {
    const shown = learningExercise(exercise, id);
    assert.equal(shown.promptLocale, id);
    assert.match(shown.prompt, /\d+ cm/u);
    assert.equal(shown.feedback, null);
  }
  const reopened = createHarness({ storage });
  assert.deepEqual(active(reopened).problem.triangle, triangle);
  assert.deepEqual(active(reopened).scene.legs, [28, 21]);
});

test('a learner’s count-versus-rate explanation is coached against the current observations', async () => {
  const { app, storage } = learner('science');
  const recorded = 'Observations: Sage 18 out of 60 germinated; Alder 12 out of 20 germinated. Which has the higher proportion?';
  assert.ok(await app.ask(recorded));
  assert.ok(await app.explain());
  const { id, scene, problem, sceneVersion } = active(app);
  assert.deepEqual(scene.values, [30, 60]);
  await app.ask('I thought Sage had the higher percentage because more seeds sprouted there. What did I miss?');
  assert.equal(reply(app).source, 'lesson');
  assert.match(learningTurn(reply(app), 'en').text, /denominator before choosing Sage/u);
  for (const { id: locale } of LOCALES) assert.match(learningTurn(reply(app), locale).text, /18 \/ 60 = 30%[\s\S]*12 \/ 20 = 60%/u);
  await app.ask('I think Alder has a higher percentage than Sage because it had the higher raw count. Is that correct?');
  assert.match(learningTurn(reply(app), 'en').text, /Alder has the higher proportion here/u);
  await app.ask('I think Sage does not have the higher percentage because it has more germinated seeds. Is that right?');
  assert.doesNotMatch(learningTurn(reply(app), 'en').text, /before choosing Sage/u);
  assert.match(learningTurn(reply(app), 'en').text, /Higher count: Sage. Higher proportion: Alder/u);
  const reopened = active(createHarness({ storage }));
  assert.equal(reopened.id, id);
  assert.deepEqual(reopened.scene, scene);
  assert.deepEqual(reopened.problem, problem);
  assert.equal(reopened.sceneVersion, sceneVersion);
});

test('coaching an atom tally uses each side of the same confirmed equation and preserves the plan', async () => {
  for (const [prompt, attempt, proof] of [
    ['Balance H2O2 → H2O + O2 without changing formulas.',
      'I counted 2 oxygen atoms on both sides because I read only the subscript in O2. Is that right?', /2×2=4[\s\S]*2×1 \+ 1×2=4/u],
    ['Balance N2 + H2 → NH3.',
      'Conté 2 átomos de hidrógeno porque miré el subíndice. ¿Voy bien?', /3×2=6[\s\S]*2×3=6/u],
  ]) {
    const { app, storage } = learner('chemistry');
    assert.ok(await app.ask(prompt));
    assert.ok(await app.explain());
    const { id, problem, scene, teachingSteps, sceneVersion } = active(app);
    assert.equal(scene.kind, 'balance');
    assert.ok(await app.ask(attempt));
    assert.equal(reply(app).source, 'lesson');
    for (const { id: locale } of LOCALES) assert.match(learningTurn(reply(app), locale).text, proof);
    const follow = active(createHarness({ storage }));
    assert.equal(follow.id, id);
    assert.deepEqual(follow.problem, problem);
    assert.deepEqual(follow.scene, scene);
    assert.deepEqual(follow.teachingSteps, teachingSteps);
    assert.equal(follow.sceneVersion, sceneVersion);
    await app.ask('I counted oxygen and hydrogen because I used only the subscripts. Is that right?');
    assert.equal(reply(app).source, 'clarification');
    assert.match(learningTurn(reply(app), 'en').text, /Name one element/u);
    assert.deepEqual(active(app).scene, scene);
  }
});
