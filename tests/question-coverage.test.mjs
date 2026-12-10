import test from 'node:test';
import assert from 'node:assert/strict';
import { createHarness } from '../web/core/harness.mjs';
import { STORAGE_KEY } from '../web/core/state.mjs';

import { coverageLabel } from '../web/core/turn-coverage.mjs';
import { questionPlan } from '../web/skills/question-coverage.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';
import { LOCALES } from '../web/i18n/index.mjs';

function open(skillId) {
  const records = new Map();
  const storage = { getItem: key => records.get(key), setItem: (key, value) => records.set(key, value),
    removeItem: key => records.delete(key) };
  const app = createHarness({ storage });
  app.setSkill(skillId);
  return { app, storage, reopen: () => createHarness({ storage }) };
}

const active = app => {
  const state = app.getState();
  return state.sessions.find(({ id }) => id === state.activeId);
};
const latest = app => active(app).messages.at(-1);
const view = (app, locale = 'en') => learningTurn(latest(app), locale).text;
async function learn(app, text) {
  assert.equal(await app.ask(text), true, text);
  if (latest(app).phase === 'hint') await app.explain();
  return latest(app);
}

test('shared request partition protects source quotes, decimal notation and the data between tasks', () => {
  const preface = 'Read: “Did Rosa leave? She did.” Find Rosa’s reason. Then suppose the hall was closed. What would change?';
  const language = questionPlan(preface).units;
  assert.equal(language.length, 2);
  assert.equal(language[0].scope, 'recorded');
  assert.match(language[0].text, /Did Rosa leave\? She did\./u);
  assert.equal(language[1].scope, 'hypothesis');
  assert.match(language[1].text, /What would change/u);
  for (const text of [
    'Cambia B a 2,6 cm. ¿Cuál es el valor mayor?',
    'For y = 4x - 1, find y when x = 2.5.',
    'Si AC mide 12,5 cm, ¿cuánto mide BC?',
    'Do not change “駅”. What does で do in “駅で”?'
  ]) assert.equal(questionPlan(text).units.length, 1, text);
  for (const text of [
    'Find the recorded speed. What if the break were doubled?',
    '¿Cuál es la rapidez registrada? Ahora, ¿qué pasaría si la pausa dura el doble?',
    '请计算原始平均速率。若停留加倍，结果会怎样？',
    '請計算原始平均速率。若停留加倍，結果會怎樣？',
    '記録の速さは何ですか。もし停止時間が倍なら、どうなりますか。',
    '기록된 평균 속력을 계산하세요. 만약 정차 시간이 두 배라면 어떻게 되나요?',
  ]) assert.equal(questionPlan(text).units.length, 2, text);
});

test('same reaction tracks reported, edited and hypothetical coefficients, including a pre-upgrade record', async () => {
  const { app, storage, reopen } = open('chemistry');
  const text = 'Balance Al + O2 -> Al2O3. Suppose I set just the coefficient of O2 to 1. Would that still conserve atoms on both sides?';
  assert.equal(await app.ask(text), true);
  assert.equal(latest(app).phase, 'hint');
  assert.doesNotMatch(view(app), /1 Al₂O₃|Hypothetical O/u);
  assert.equal(await app.explain(), true);
  const first = active(app);
  assert.notEqual(latest(app).source, 'verified');
  assert.deepEqual(latest(app).coverage, { status: 'comparison', answered: 2, total: 2 });
  assert.equal(first.problem.text, text);
  assert.deepEqual(first.scene.species.map(({ coefficient }) => coefficient), [4, 3, 2]);
  assert.match(view(app), /Hypothetical O: 2 on the left and 6 on the right/u);
  assert.equal(await app.ask('Change the coefficient of O2 to 4, then check the same equation.'), true);
  const updated = active(app);
  assert.deepEqual(updated.scene.species.map(({ coefficient }) => coefficient), [4, 4, 2]);
  const snapshot = JSON.parse(storage.getItem(STORAGE_KEY));
  delete snapshot.sessions.find(({ id }) => id === first.id).context.originalBalance;
  storage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  const reopened = reopen();
  assert.equal(await reopened.ask('What was the original oxygen total?'), true);
  assert.match(view(reopened), /Original equation · O atoms: 6 on the left and 6 on the right/u);
  assert.deepEqual(active(reopened).scene, updated.scene);
  assert.deepEqual(active(reopened).problem, first.problem);
  assert.equal(active(reopened).id, first.id);
  assert.equal(active(reopened).teachingSteps.id, updated.teachingSteps.id);
  assert.equal(await reopened.ask('Check the same equation. If I set the coefficient of O2 to 1..5, would the equation be balanced?'), true);
  assert.equal(latest(reopened).coverage.status, 'partial');
  assert.deepEqual(active(reopen()).scene, updated.scene);
});

test('a natural stop scenario resolves separately without replacing the recorded timeline', async () => {
  const { app, reopen } = open('physics');
  const q = 'A jogger covers 18 m in 6 s, stays still for 3 s, and then travels 12 m in 6 s. ' +
    'What is the moving-only average speed? How would the whole-trip average speed change if the stop lasted twice as long?';
  await learn(app, q);
  assert.match(view(app), /30 m ÷ 12 s = 2.5 m\/s/u);
  assert.match(view(app), /2 × 3 s = 6 s/u);
  assert.match(view(app), /30 m ÷ 18 s ≈ 1.6666667 m\/s/u);
  assert.deepEqual(active(app).teachingSteps.legs.map(({ time }) => time), [6, 3, 6]);
  assert.deepEqual(latest(app).coverage, { status: 'comparison', answered: 2, total: 2 });
  const resumed = reopen();
  assert.equal(await resumed.ask('What is the original whole-trip average speed?'), true);
  assert.match(view(resumed), /30 m ÷ 15 s = 2 m\/s/u);
  const stored = active(resumed).teachingSteps;
  assert.equal(await resumed.ask('What is the moving-only average speed? If the final time is unknown, what would the overall average speed be?'), true);
  assert.equal(latest(resumed).coverage.status, 'partial');
  assert.equal(latest(resumed).coverage.answered, 1);
  assert.doesNotMatch(view(resumed).split('\n\n').at(-1), /2 m\/s/u);
  assert.deepEqual(active(resumed).teachingSteps.legs, stored.legs);
});

test('a projected missing denominator identifies the group and preserves the real percentages', async () => {
  const { app, reopen } = open('science');
  await learn(app, "Observation: Row L 11 out of 20; Row M 12 out of 24. What are the measured proportions, and what if M's total wasn't recorded?");
  const scene = active(app).scene;
  assert.deepEqual(scene.values, [55, 50]);
  assert.equal(scene.unit, '%');
  assert.match(view(app), /Row L · 55% · Row M · 50%/u);
  assert.match(view(app), /Row M has no starting total/u);
  assert.deepEqual(latest(app).coverage, { status: 'comparison', answered: 2, total: 2 });
  for (const { id } of LOCALES) {
    assert.ok(coverageLabel(latest(app).coverage.status, id));
    assert.match(view(app, id), /Row M/u);
  }
  assert.deepEqual(active(reopen()).scene, scene);
});

test('Japanese ordinal questions use the same reading source and never open unrelated particles', async () => {
  const { app, reopen } = open('japanese');
  const original = '本文：「由美は公園で鳥を見ました。それから、バスで駅に行きました。」公園での「で」はどんな働きですか？';
  await learn(app, original);
  const id = active(app).id;
  const reopened = reopen();
  assert.equal(await reopened.ask('最初の「で」は何を表しますか？'), true);
  assert.match(view(reopened), /公園で.*setting of the action/su);
  assert.equal(await reopened.ask('二つ目の「で」はどういう意味ですか？'), true);
  assert.match(view(reopened), /バスで.*means of transport/su);
  assert.equal(await reopened.ask('三つ目の「で」は何を表しますか？'), false);
  assert.match(view(reopened), /Point to one phrase and its verb/u);
  assert.equal(active(reopened).id, id);
  assert.equal(active(reopened).problem.text, original);
  assert.equal(reopened.getState().sessions.length, 1);
});

test('unanswered secondary requests cannot give a full badge or invoke model ranking', async () => {
  const { app, reopen } = open('math');
  await learn(app, 'For y=-3x+2, find y at x=2. Estimate the bus fare next week.');
  assert.match(view(app), /y=-4/u);
  assert.match(view(app), /Still open.*bus fare/u);
  assert.ok(view(app, 'es').includes('Queda por revisar'));
  assert.equal(latest(app).coverage.status, 'partial');
  assert.equal(latest(app).source, 'lesson');
  assert.equal(app.prepareOnlineFocus('example-a'), null);
  assert.equal(latest(reopen()).coverage.status, 'partial');

  const { app: english } = open('english');
  await learn(english, 'Read: “The gallery opened at noon. Salma carried an envelope inside because it was raining.” ' +
    'Why did Salma carry the envelope inside? How many paintings did Salma see?');
  assert.match(view(english), /because it was raining/u);
  assert.match(view(english), /Still open.*How many paintings/u);
  assert.notEqual(latest(english).source, 'verified');
});

test('an extra “I also need” instruction is visible even if the first calculation is correct', async () => {
  const { app } = open('math');
  await learn(app, 'For y = 2x + 3, find y at x = 2. I also need to know how many distinct lines are parallel to this one.');
  assert.equal(latest(app).source, 'lesson');
  assert.equal(latest(app).coverage.answered, 1);
  assert.match(view(app), /y=7/u);
  assert.match(view(app), /Still open.*parallel/u);
});

test('a separate factual question after a self-contained hypothetical remains its own part', async () => {
  const { app } = open('chemistry');
  await learn(app, 'Balance Mg + O2 -> MgO. What if I double all coefficients? What is the melting point of magnesium?');
  assert.deepEqual(latest(app).coverage, { status: 'partial', answered: 2, total: 3 });
  assert.match(view(app), /4 Mg \+ 2 O₂ → 4 MgO/u);
  assert.match(view(app), /Still open.*melting point/u);
  assert.deepEqual(active(app).scene.species.map(term => term.coefficient), [2, 1, 2]);
});

test('equal denominators cannot verify a proposed cause for observed counts', async () => {
  const { app } = open('science');
  await learn(app, 'Observations: East 2 out of 4; West 10 out of 20. What are the measured rates? If the two groups had equal sample sizes, what caused the outcome?');
  assert.deepEqual(latest(app).coverage, { status: 'partial', answered: 1, total: 2 });
  assert.match(view(app), /Equal starting totals would still leave the cause open/u);
  assert.doesNotMatch(view(app), /hypothetical proportion is higher/u);
  assert.deepEqual(active(app).scene.values, [50, 50]);
});

test('a Japanese original with an unresolved first question stays bound through a short reference, reopen and explicit new work', async () => {
  const { app, reopen } = open('japanese');
  const original = '「花子は図書館で本を読みました。帰りはバスで駅に行きました。」何番目の「で」が交通手段ですか？';
  assert.equal(await app.ask(original), false);
  const first = active(app);
  assert.equal(first.problem.text, original);
  assert.equal(await app.ask('図書館の語句が出てくる場面はどこですか。'), false);
  assert.equal(active(app).id, first.id);
  assert.deepEqual(active(app).problem, first.problem);
  const resumed = reopen();
  assert.equal(await resumed.ask('「バスで」は何を表しますか？'), true);
  assert.match(view(resumed), /バスで.*means of transport/su);
  assert.equal(await resumed.ask('同じ本文で、花子の好きな本も分かりますか？'), false);
  assert.equal(resumed.getState().sessions.length, 1);
  assert.deepEqual(active(resumed).problem, first.problem);
  assert.match(view(resumed), /kept your Japanese text/u);
  const newQuestion = 'New question: 「犬は公園で走りました。」の「で」は何を表しますか？';
  await resumed.ask(newQuestion);
  assert.notEqual(active(resumed).id, first.id);
  assert.deepEqual(resumed.getState().sessions.find(session => session.id === first.id).problem, first.problem);
});

test('balance, original readings and normal verified coefficient reads share the same chart', async () => {
  const { app, reopen } = open('chemistry');
  await learn(app, 'Balance H2 + O2 -> H2O. How many oxygen atoms are on the product side in the balanced equation?');
  assert.equal(latest(app).coverage.status, 'covered');
  assert.match(view(app), /O count: left 1×2=2, right 2×1=2/u);
  assert.doesNotMatch(view(app), /Still open/u);
  const initial = active(app);
  await learn(app, 'What is the coefficient in front of H₂O in the current equation?');
  assert.match(view(app), /coefficient in front of H₂O is 2/u);
  assert.equal(active(app).id, initial.id);
  assert.equal(await app.ask('Change the coefficient of H2O to 3, then check the same equation.'), true);
  const changed = active(app);
  assert.equal(await app.ask('Give the total number of atoms on each side in the current equation.'), true);
  assert.match(view(app), /6 atoms on the left and 9 on the right/u);
  const resumed = reopen();
  assert.equal(await resumed.ask('What was the coefficient of H2O in the original equation?'), true);
  assert.match(view(resumed), /saved original equation.*H₂O is 2/su);
  assert.deepEqual(active(resumed).scene, changed.scene);
  assert.deepEqual(active(resumed).problem, initial.problem);
});

test('plain-language per-side totals and singular minimum coefficients are checked in the same balancing turn', async () => {
  const { app } = open('chemistry');
  await learn(app, 'Balance C + O2 -> CO2. Tell me how many oxygen atoms there are on each side.');
  assert.equal(latest(app).coverage.status, 'covered');
  assert.match(view(app), /O count: left 1×2=2, right 1×2=2/u);
  app.newSession('chemistry', 'balance');
  await learn(app, 'Balance N2 + H2 -> NH3. Which smallest whole-number coefficient goes in front of NH3?');
  assert.equal(latest(app).coverage.status, 'covered');
  assert.match(view(app), /smallest whole-number balance.*NH₃ is 2/u);
  assert.doesNotMatch(view(app), /Still open/u);
});

test('read-only chemical reasoning with a saved board never changes the source, including after reopen', async () => {
  const { app, reopen } = open('chemistry');
  await learn(app, 'Balance Al + O2 -> Al2O3.');
  const original = active(app);
  const thought = 'Keep the saved equation and graph unchanged. In a hypothetical, imagine setting the product coefficient to 3. ' +
    'How many oxygen atoms would there be on each side then? Would the stored equation itself change?';
  assert.equal(await app.ask(thought), true);
  assert.deepEqual(latest(app).coverage, { status: 'comparison', answered: 2, total: 2 });
  assert.match(view(app), /Hypothetical O: 6 on the left and 9 on the right/u);
  assert.match(view(app), /saved equation and diagram stay as shown/u);
  assert.deepEqual(active(app).scene, original.scene);
  assert.deepEqual(active(app).problem, original.problem);
  const restored = reopen();
  assert.equal(active(restored).id, original.id);
  assert.equal(active(restored).teachingSteps.id, original.teachingSteps.id);
  await restored.ask('Do not change the saved equation. If the coefficient of O2 were 1, would it still conserve atoms?');
  assert.match(view(restored), /Hypothetical O: 2 on the left and 6 on the right/u);
  await restored.ask('Suppose the reactant coefficient were 1. How many oxygen atoms would there be on each side then?');
  assert.equal(latest(restored).source, 'clarification');
  assert.deepEqual(active(restored).scene, original.scene);
});

test('a Japanese source answer leaves an unnamed ordinal open after explaining the named words', async () => {
  const { app, reopen } = open('japanese');
  const passage = '本文：「優子は図書館で本を読みました。それから、バスで学校に行きました。」図書館での「で」の役割は何ですか？';
  await learn(app, passage);
  const saved = active(app);
  assert.equal(await app.ask('「図書館で」と「バスで」の役割を説明して、さらに最初の助詞が何を表すか教えてください。'), true);
  assert.notEqual(latest(app).source, 'verified');
  assert.equal(latest(app).coverage.answered, 2);
  assert.equal(latest(app).coverage.total, 3);
  assert.match(view(app), /図書館で.*setting of the action.*バスで.*means of transport/su);
  assert.match(view(app), /quote the exact particle and|quote the exact particle, such as/u);
  const resumed = reopen();
  assert.deepEqual(active(resumed).problem, saved.problem);
  assert.equal(active(resumed).id, saved.id);
  assert.equal(await resumed.ask('最初の「で」は何を表しますか？'), true);
  assert.match(view(resumed), /図書館で.*setting of the action/su);
});

test('per-side totals with a formula preservation instruction match the verified equation', async () => {
  const { app } = open('chemistry');
  await learn(app, 'Balance Mg + O2 -> MgO with the smallest whole-number coefficients. ' +
    'Without altering the formulas, what are the magnesium atom totals on the two sides?');
  assert.deepEqual(latest(app).coverage, { status: 'covered', answered: 2, total: 2 });
  assert.match(view(app), /Mg count: left 2×1=2, right 2×1=2/u);
  assert.doesNotMatch(view(app), /Still open/u);
  app.newSession('chemistry', 'balance');
  await learn(app, 'Balance C + O2 -> CO2. Keep the chemical formulas. What are the total numbers of oxygen atoms for each of the two sides?');
  assert.match(view(app), /O count: left 1×2=2, right 1×2=2/u);
  app.newSession('chemistry', 'balance');
  await learn(app, 'Balance C + O2 -> CO2. What are the oxygen atom totals on the two sides of the equation in a new reaction?');
  assert.equal(latest(app).coverage.status, 'partial');
  assert.match(view(app), /Still open.*new reaction/u);
});

test('a request explicitly tied to the checked balance stays on that record for reads and clarifications', async () => {
  const { app, reopen } = open('chemistry');
  await learn(app, 'Balance Al + O2 -> Al2O3.');
  const original = active(app);
  assert.equal(await app.ask('Use the original balanced diagram as it is. What are the aluminum atom totals on the two sides? Were the subscripts changed during balancing?'), true);
  assert.deepEqual(latest(app).coverage, { status: 'covered', answered: 2, total: 2 });
  assert.match(view(app), /Al atoms: 4 on the left and 4 on the right/u);
  assert.match(view(app), /subscripts match the original formulas/u);
  assert.equal(active(app).id, original.id);
  assert.deepEqual(active(app).problem, original.problem);
  assert.deepEqual(active(app).scene, original.scene);
  const cold = reopen();
  assert.equal(active(cold).id, original.id);
  assert.equal(await cold.ask('About the existing chemistry diagram: how many atoms of an unspecified element are there? Did balancing change the formulas?'), false);
  assert.equal(latest(cold).source, 'clarification');
  assert.match(view(cold), /Name the element to count/u);
  assert.equal(active(cold).id, original.id);
  assert.deepEqual(active(cold).scene, original.scene);
  await cold.ask('New question: How many hydrogen atoms are in 5NH3?');
  assert.notEqual(active(cold).id, original.id);
  assert.deepEqual(cold.getState().sessions.find(session => session.id === original.id).problem, original.problem);
});

test('an ordinal line edit and its intersection read stay a single, checked follow-up', async () => {
  const { app, reopen } = open('math');
  await learn(app, 'For y = -2x + 6 and y = x - 3, what is their intersection?');
  const before = active(app);
  assert.equal(await app.ask('Keep the second line and set b to 3 on the first line. Where is the intersection now?'), true);
  assert.match(view(app), /intersection \(2, -1\)/u);
  assert.deepEqual(active(app).scene, { kind: 'line', m: -2, b: 3, reference: { m: 1, b: -3 } });
  assert.equal(active(app).id, before.id);
  assert.deepEqual(active(app).problem, before.problem);

  const resumed = reopen();
  assert.equal(await resumed.ask('Set m on the second line to -0.5. What is the updated intersection point?'), true);
  assert.match(view(resumed), /intersection \(4, -5\)/u);
  const checked = active(resumed);
  assert.deepEqual(checked.scene.reference, { m: -0.5, b: -3 });
  for (const text of [
    'Keep the second line and set b to 2 on the second line. Where is the intersection now?',
    'Set b to 8..5 on the first line. Where is the intersection now?',
    'Set the colour on the first line to 8. Where is the intersection now?',
  ]) {
    await resumed.ask(text);
    assert.equal(latest(resumed).source, 'clarification', text);
    assert.equal(active(resumed).id, before.id, text);
    assert.deepEqual(active(resumed).scene, checked.scene, text);
    assert.doesNotMatch(view(resumed), /intersection \(4, -5\)/u, text);
  }
  assert.deepEqual(active(reopen()).scene, checked.scene);
});

test('a reason-first connector answer accounts for its requested punctuation only', async () => {
  const { app, reopen } = open('english');
  const first = 'Change this sentence to use because: “The footbridge closed early, so the hikers used the paved path.”';
  await learn(app, first);
  const lesson = active(app);
  const resumed = reopen();
  await resumed.ask('Can I put because at the start, and what punctuation goes between the clauses?');
  assert.equal(active(resumed).id, lesson.id);
  assert.match(view(resumed), /Because the footbridge closed early, the hikers used the paved path\./u);
  assert.match(view(resumed), /comma/u);
  assert.doesNotMatch(view(resumed), /Still open/u);
  assert.deepEqual(latest(resumed).coverage, { status: 'covered', answered: 2, total: 2 });
  await resumed.ask('Can I put because at the start, and what punctuation goes between the clauses in a question tag?');
  assert.equal(latest(resumed).coverage.status, 'partial');
  assert.notEqual(latest(resumed).source, 'verified');
});

test('an anchored equation answers named element counts and reads the original subscripts without editing', async () => {
  const tutor = open('chemistry');
  await learn(tutor.app, 'Balance Na + Cl2 -> NaCl without changing the formulas.');
  const before = active(tutor.app);
  assert.deepEqual(before.scene.species.map(({ coefficient }) => coefficient), [2, 1, 2]);
  const resumed = tutor.reopen();
  await resumed.ask('The original balanced chart stays unchanged. How many sodium and chlorine atoms were on each side? Did the subscripts change when you balanced it?');
  assert.match(view(resumed), /Na atoms: 2 on the left and 2 on the right/u);
  assert.match(view(resumed), /Cl atoms: 2 on the left and 2 on the right/u);
  assert.match(view(resumed), /subscripts match the original formulas/u);
  assert.deepEqual(latest(resumed).coverage, { status: 'covered', answered: 2, total: 2 });
  assert.deepEqual(active(tutor.reopen()).scene, before.scene);
  assert.deepEqual(active(resumed).problem, before.problem);
  assert.equal(active(resumed).id, before.id);

  await resumed.ask('Using the saved reaction, count sodium and oxygen atoms on both sides.');
  assert.equal(latest(resumed).source, 'clarification');
  assert.doesNotMatch(view(resumed), /Na count:/u);
  assert.deepEqual(active(resumed).scene, before.scene);
  await resumed.ask('Keep the same chart. What would happen if the product coefficient changed without a new value?');
  assert.equal(latest(resumed).source, 'clarification');
  assert.match(view(resumed), /coefficient change to compare/u);
  assert.deepEqual(active(tutor.reopen()).scene, before.scene);
});

test('numbered lines are editable and an unspecified new intercept cannot certify a new intersection', async () => {
  const { app, reopen } = open('math');
  await learn(app, 'Where do y = 3x + 5 and y = x - 3 intersect?');
  const before = active(app);
  assert.equal(await app.ask('On the same pair of lines, set the y-intercept of line 1 to 3. Keep both slopes and leave line 2 unchanged. Where is the updated intersection?'), true);
  assert.match(view(app), /intersection \(-3, -6\)/u);
  const checked = active(app);
  assert.deepEqual(checked.scene, { kind: 'line', m: 3, b: 3, reference: { m: 1, b: -3 } });
  assert.deepEqual(checked.problem, before.problem);
  const resumed = reopen();
  for (const text of [
    'If no new intercept is specified for line 1, can you determine the new intersection? Leave the checked graph as it is.',
    'What would the intersection be if the intercept of line 2 were missing?',
    'If the y-intercept of line 1 were -4, where would the lines meet? Leave the checked graph unchanged.',
    'Change the slope of line 2 to 5. Keep both slopes unchanged. Where is the new intersection?',
    'Set the y-intercept of line 2 to 2. Line 2 stays unchanged. Where is the new intersection?',
  ]) {
    await resumed.ask(text);
    assert.equal(latest(resumed).source, 'clarification', text);
    assert.doesNotMatch(view(resumed), /intersection \(-3, -6\)/u, text);
    assert.deepEqual(active(resumed).scene, checked.scene, text);
    assert.equal(active(resumed).id, before.id, text);
  }
  assert.equal(await resumed.ask('Where is the current intersection?'), true);
  assert.match(view(resumed), /intersection \(-3, -6\)/u);
  assert.deepEqual(active(reopen()).scene, checked.scene);
});

test('a targeted x edit on a verified line cannot switch subject or answer the previous x', async () => {
  const { app, reopen } = open('math');
  await learn(app, 'Find y for y = -1.5x+4 when x=2.');
  const before = active(app);
  assert.equal(await app.ask('Keep the slope and intercept. Change x to 4. What is y now?'), true);
  assert.match(view(app), /y=-2/u);
  assert.equal(active(app).scene.focusX, 4);
  assert.equal(active(app).id, before.id);
  assert.deepEqual(active(app).problem, before.problem);
  assert.equal(await app.ask('Set x to -0.5.'), true);
  assert.match(view(app), /y=4.75/u);
  const resumed = reopen();
  for (const text of ['Change x to 1..5. What is y now?', 'Set x to an unspecified point. What is y now?']) {
    await resumed.ask(text);
    assert.equal(resumed.getState().route, null);
    assert.equal(latest(resumed).source, 'clarification');
    assert.equal(active(resumed).scene.focusX, -0.5);
  }
});

test('a board described by its current location binds named atoms to the existing reaction', async () => {
  const { app, reopen } = open('chemistry');
  await learn(app, 'Balance CH4 + O2 -> CO2 + H2O with the smallest whole-number coefficients.');
  const before = active(app);
  await app.ask('Using the balanced chart already on screen, give the carbon and hydrogen atom counts for both sides. Were any of the subscripts changed during balancing?');
  assert.deepEqual(latest(app).coverage, { status: 'covered', answered: 2, total: 2 });
  assert.match(view(app), /C count: left 1×1=1, right 1×1=1.*H count: left 1×4=4, right 2×2=4.*subscripts match the original formulas/su);
  assert.equal(active(app).id, before.id);
  assert.deepEqual(active(reopen()).problem, before.problem);
  assert.deepEqual(active(reopen()).scene, before.scene);
});

test('a comma can be supplied for a unique simple because-clause boundary, retaining the original', async () => {
  const { app, reopen } = open('english');
  const original = 'In “Because the gallery closed early we checked the catalog.” Because comes first. Do I need a comma, and where does it go?';
  await learn(app, original);
  assert.match(view(app), /Because the gallery closed early, we checked the catalog\./u);
  assert.match(view(app), /Put a comma/u);
  assert.doesNotMatch(view(app), /Still open/u);
  const first = active(app);
  assert.equal(first.problem.text, original);
  const resumed = reopen();
  await resumed.ask('Can I put because after the result instead?');
  assert.match(view(resumed), /We checked the catalog because the gallery closed early\./u);
  assert.deepEqual(active(reopen()).problem, first.problem);
  const next = open('english');
  await next.app.ask('In “Because the gallery closed early although it usually opens at seven we checked the catalog.” Where should I put the comma?');
  assert.equal(latest(next.app).source, 'clarification');
});

test('a line comparison will not infer an unnamed target or a second requested edit', async () => {
  const { app, reopen } = open('math');
  await learn(app, 'For y = 4x + 6 and y = x - 3, find their intersection.');
  const source = active(app);
  for (const text of [
    'Change the slope of line B to 2. Where is the new intersection?',
    'Change the third line slope to 1. What is the intersection now?',
    'Change the y-intercept to 2. Where do the lines meet?',
    'Set the intercept of line 1 to 2 and use a new slope for that line. Where is the new intersection?',
  ]) {
    await app.ask(text);
    assert.equal(latest(app).source, 'clarification');
    assert.equal(active(app).id, source.id);
    assert.deepEqual(active(app).scene, source.scene);
  }
  assert.equal(await app.ask('With this pair of lines, set the y-intercept of line 1 to 3 and leave the second line unchanged. What is their updated intersection?'), true);
  assert.match(view(app), /intersection \(-2, -5\)/u);
  assert.equal(await app.ask('On the graph we made, move the first line’s y-intercept from 3 up to 6. Keep both slopes and the second equation the same. Where do they meet now?'), true);
  assert.match(view(app), /intersection \(-3, -6\)/u);
  const current = active(app);
  assert.deepEqual(current.scene, source.scene);
  assert.deepEqual(current.problem, source.problem);
  await app.ask('On this graph, move the y-intercept of line 1 from 6 down to 7. Where do the lines meet?');
  assert.equal(latest(app).source, 'clarification');
  assert.deepEqual(active(reopen()).scene, source.scene);
});

test('displayed balance accepts a side-first request and answers historical formula integrity separately', async () => {
  const { app, reopen } = open('chemistry');
  await learn(app, 'Balance Mg + O2 -> MgO.');
  const source = active(app);
  await app.ask('Read the balance already displayed. List the left and right totals for magnesium and oxygen. Were any of the subscripts changed by balancing?');
  assert.match(view(app), /Mg count: left 2×1=2, right 2×1=2.*O count: left 1×2=2, right 2×1=2.*subscripts match the original formulas/su);
  assert.deepEqual(active(reopen()).scene, source.scene);
  assert.deepEqual(active(reopen()).problem, source.problem);
  assert.equal(active(app).id, source.id);
  assert.deepEqual(latest(app).coverage, { status: 'covered', answered: 2, total: 2 });
});

test('an ambiguous quoted connector question remains the original after a rephrasing request', async () => {
  const { app, reopen } = open('english');
  const original = '“Because the music started when we were still outside we waited.” The because clause comes first. Is a comma needed?';
  await app.ask(original);
  const before = active(app);
  assert.equal(latest(app).source, 'clarification');
  await reopen().ask('Can you put because after the main clause in the same sentence instead?');
  const after = reopen();
  assert.equal(latest(after).source, 'clarification');
  assert.equal(active(after).id, before.id);
  assert.deepEqual(active(after).problem, before.problem);
  const positive = open('english');
  await learn(positive.app, '“Because the clock struck noon we met downstairs.” The because clause comes first. Where does a comma go?');
  assert.match(view(positive.app), /Because the clock struck noon, we met downstairs/u);
});

test('the recorded mathematics source, updated line and unsupported future state stay distinct', async () => {
  const { app, reopen } = open('math');
  const original = 'Where do y = 5x + 7 and y = 2x + 1 intersect?';
  await learn(app, original);
  const first = active(app);
  assert.match(view(app), /intersection \(-2, -3\)/u);
  assert.equal(await app.ask('Set the slope of line 1 to 4. What is the updated intersection?'), true);
  assert.match(view(app), /intersection \(-3, -5\)/u);
  const updated = active(app);
  const resumed = reopen();
  assert.equal(await resumed.ask('What was the intersection in the original question before that change?'), true);
  assert.match(view(resumed), /original question.*intersection \(-2, -3\)/su);
  assert.doesNotMatch(view(resumed), /intersection \(-3, -5\)/u);
  assert.equal(latest(resumed).diagramReference, 'earlier');
  assert.deepEqual(active(resumed).scene, updated.scene);
  assert.deepEqual(active(resumed).problem, first.problem);
  assert.equal(await resumed.ask('What is the current intersection?'), true);
  assert.match(view(resumed), /intersection \(-3, -5\)/u);
  for (const text of [
    'What is the new intersection if the first line is now different?',
    'Without that change, can you tell me both the original and current intersection?',
    'What was the intersection before the last edit?',
    'Where is the new intersection?',
  ]) {
    await resumed.ask(text);
    assert.equal(latest(resumed).source, 'clarification', text);
    assert.doesNotMatch(view(resumed), /intersection \(-3, -5\)/u, text);
    assert.equal(active(resumed).id, first.id);
    assert.deepEqual(active(resumed).scene, updated.scene);
  }
  assert.deepEqual(active(reopen()).problem, first.problem);
  assert.deepEqual(active(reopen()).scene, updated.scene);
});

test('a source-only preservation instruction does not select a second comparison result', async () => {
  const { app, reopen } = open('math');
  await learn(app, 'Where do y=5x+3 and y=2x-6 intersect?');
  const original = active(app);
  assert.equal(await app.ask('Set the y-intercept of line 1 to 6. What is their updated intersection?'), true);
  const updated = active(app);
  assert.match(view(app), /intersection \(-4, -14\)/u);

  const resumed = reopen();
  await resumed.ask('Using the original equations, what was their intersection before the edit? Leave the current graph just as it is.');
  assert.equal(latest(resumed).source, 'verified');
  assert.match(view(resumed), /original question.*intersection \(-3, -12\)/su);
  assert.deepEqual(active(resumed).scene, updated.scene);
  assert.equal(active(resumed).id, original.id);

  for (const text of [
    'I have not picked which saved version I mean. Could you show the earlier answer?',
    'Can you give a result using whichever previous version you think I meant?',
    'Which intersection does the older answer refer to? Keep the current graph.',
    'Where is the intersection? I have not selected which version.',
  ]) {
    await resumed.ask(text);
    assert.equal(latest(resumed).source, 'clarification', text);
    assert.doesNotMatch(view(resumed), /\(-4, -14\)|\(-3, -12\)/u, text);
    assert.equal(active(resumed).id, original.id);
    assert.deepEqual(active(resumed).scene, updated.scene);
  }

  assert.equal(await resumed.ask('Where do the lines intersect now?'), true);
  assert.match(view(resumed), /intersection \(-4, -14\)/u);
  for (const text of ['原题交点', '原題的交點', 'intersección original', '元の交点', '원래 교점']) {
    assert.equal(await resumed.ask(text), true, text);
    assert.match(view(resumed), /original question.*intersection \(-3, -12\)/su, text);
    assert.deepEqual(active(resumed).scene, updated.scene);
  }
  assert.deepEqual(active(reopen()).scene, updated.scene);
  assert.deepEqual(active(reopen()).problem, original.problem);
});

test('a read of direction and distance from the starting point keeps the checked constant-motion lesson', async () => {
  const { app, reopen } = open('physics');
  await learn(app, 'A trolley starts at x = 8 m and moves at a constant -3 m/s. What is its position at t=5 s?');
  const before = active(app);
  assert.deepEqual(before.scene, { kind: 'motion', origin: 8, velocity: -3, time: 5, cursor: 5 });
  const resumed = reopen();
  await resumed.ask('How far did the trolley travel from where it started, and in which direction?');
  assert.equal(latest(resumed).source, 'verified');
  assert.match(view(resumed), /15 m[\s\S]*negative x direction/u);
  assert.equal(active(resumed).id, before.id);
  assert.deepEqual(active(reopen()).scene, before.scene);
  assert.deepEqual(active(resumed).problem, before.problem);
  assert.doesNotMatch(view(resumed), /Still open/u);
});

test('losing a denominator in a hypothesis still leaves independently known counts comparable', async () => {
  const { app, reopen } = open('science');
  await learn(app, 'Observations: Ridge tray 18 out of 50 germinated; Grove tray 12 out of 20 germinated. Which has more actual sprouts, and which has the higher proportion?');
  const before = active(app);
  assert.deepEqual(before.scene.values, [36, 60]);
  const resumed = reopen();
  await resumed.ask('Suppose the starting total for Grove tray was never recorded. What kind of comparison could we still make?');
  assert.match(view(resumed), /Grove tray has no starting total/u);
  assert.match(view(resumed), /compare the recorded counts.*Ridge tray · 18.*Grove tray · 12/su);
  assert.deepEqual(active(resumed).scene, before.scene);
  assert.deepEqual(active(reopen()).problem, before.problem);
  assert.equal(active(resumed).id, before.id);
});

test('an explicit read may include a current-screen qualifier and a separate hold instruction', async () => {
  const { app, reopen } = open('math');
  await learn(app, 'Where do y=3x+2 and y=x-6 intersect?');
  const before = active(app);
  await app.ask('Set the y-intercept of line 1 to 4. What is their updated intersection?');
  const current = active(app);
  await app.ask('Using the original equations, what was their intersection before the edit? Keep the current graph on the screen.');
  assert.match(view(app), /original question.*intersection \(-4, -10\)/su);
  await app.ask('What is the current intersection of the two lines shown on the graph now?');
  assert.match(view(app), /intersection \(-5, -11\)/u);
  assert.equal(active(app).id, before.id);
  assert.deepEqual(active(reopen()).scene, current.scene);
  assert.deepEqual(active(app).problem, before.problem);
});

test('a paired original-and-current photograph reading computes each length without changing either source', async () => {
  const { app, reopen } = open('math');
  const text='The right angle is at E. DE = 5 cm. EF = 12 cm. Find DF.';
  app.setDraft({ text });
  assert.ok(await app.confirmDraft(text, {
    triangle: { kind: 'triangle', points: ['D','E','F'], legs: [5,12], unit: 'cm' },
    diagramFacts: { rightAngle: '∠DEF=90°' }, diagramSource: 'student-checked',
  }));
  await app.explain();
  const original = active(app);
  await app.ask('Change EF to 24 cm. How long is DF now?');
  const current = active(app);
  await app.ask('What was the length of DF in the original photo and what is it in the current diagram?');
  assert.match(view(app), /Original photo.*DF = √169 = 13 cm.*Current diagram.*DF = √601 ≈ 24\.5153 cm/su);
  assert.equal(latest(app).source, 'verified');
  assert.deepEqual(active(reopen()).problem, original.problem);
  assert.deepEqual(active(reopen()).scene, current.scene);
  await app.ask('What was the length of DF in the original photo and what is its area in the current diagram?');
  assert.notEqual(latest(app).source, 'verified');
  assert.deepEqual(active(app).scene, current.scene);
});

test('clear two-segment lengths and bearings do not need invented times', async () => {
  const { app, reopen } = open('physics');
  await learn(app, 'A walker goes east for 11 m, then walks west for another 17 m. Take east as positive. Calculate the total distance and displacement.');
  const first = active(app);
  assert.match(view(app), /displacement is -6 m.*distance is 28 m/su);
  await app.ask('Take west as positive. What are the distance and displacement now?');
  assert.match(view(app), /displacement is 6 m.*distance is 28 m/su);
  assert.equal(active(app).id, first.id);
  assert.deepEqual(active(app).problem, first.problem);
  const resumed = reopen();
  await resumed.ask('Take east as positive. What are the distance and displacement?');
  assert.match(view(resumed), /displacement is -6 m.*distance is 28 m/su);
  assert.equal(active(resumed).id, first.id);
  const bad = open('physics');
  await bad.app.ask('The cart walks east for 1..5 m, then west for 2 m. Take east as positive. Calculate distance and displacement.');
  assert.equal(latest(bad.app).source, 'clarification');
});

test('a preposed missing record identifies the group and keeps the actual percentage chart', async () => {
  const { app, reopen } = open('science');
  await learn(app, 'Observations: Bed H 12 out of 24; Bed J 9 out of 10. Which has a higher germination rate?');
  const checked = active(app);
  await app.ask("If I had not recorded Bed J's total number of seeds, could I still compare the germination rates?");
  assert.match(view(app), /Bed J has no starting total/u);
  assert.deepEqual(active(reopen()).scene, checked.scene);
});

test('a source-grounded connector rewrite starts as a hint and reveals the learner sentence', async () => {
  const { app } = open('english');
  const text = 'Read: “The art studio was full, so Mira tried the workshop.” Rephrase the sentence with because. Give me just a hint first.';
  assert.equal(await app.ask(text), true);
  assert.equal(active(app).topicId, 'connectors');
  assert.equal(latest(app).phase, 'hint');
  assert.doesNotMatch(view(app), /Because the art studio was full, Mira/u);
  assert.equal(await app.explain(), true);
  assert.match(view(app), /Mira tried the workshop because the art studio was full\./u);
});

test('two supported N5 particle roles in a new example stay with the current language lesson', async () => {
  const { app, reopen } = open('japanese');
  await learn(app, '「映画館で映画を見ました。」の「で」は何を表しますか？');
  const first = active(app);
  await app.ask('「地下鉄で大学に行きます。」の「で」と「に」はそれぞれ何を表しますか？');
  assert.match(view(app), /地下鉄で.*means of transport.*大学に.*destination/su);
  assert.equal(active(app).id, first.id);
  assert.deepEqual(active(reopen()).problem, first.problem);
});

test('a compound read cannot call the edited unbalanced board the balanced equation', async () => {
  const { app, reopen } = open('chemistry');
  await learn(app, 'Balance Al + O2 -> Al2O3.');
  assert.equal(await app.ask('Change the coefficient of O2 to 2, then check the same equation.'), true);
  const saved = active(app);
  assert.equal(saved.scene.counts.find(({ element }) => element === 'O').reactant, 4);
  assert.equal(await app.ask('Can you predict the theoretical yield? How many oxygen atoms are on each side in the balanced equation?'), false);
  assert.match(view(app), /current equation is unbalanced/u);
  assert.doesNotMatch(view(app), /left 2×2=4/u);
  assert.equal(await app.ask('Can you predict the theoretical yield? What were the original atom totals for oxygen in the original equation?'), true);
  assert.match(view(app), /6 on the left and 6 on the right/u);
  assert.equal(latest(app).coverage.status, 'partial');
  assert.deepEqual(active(reopen()).scene, saved.scene);
});
