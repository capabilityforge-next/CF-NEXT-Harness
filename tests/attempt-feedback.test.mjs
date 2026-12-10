import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { LOCALES } from '../web/i18n/index.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';

function learner(skill) {
  const records = new Map();
  const storage = { getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) };
  const reopen = () => createHarness({ storage });
  const app = reopen();
  app.setSkill(skill);
  return { app, reopen };
}

const active = app => {
  const state = app.getState();
  return state.sessions.find(item => item.id === state.activeId);
};
const reply = app => active(app).messages.at(-1);
const english = app => learningTurn(reply(app), 'en').text;
function checkedState(app) {
  const { id, skillId, topicId, problem, scene, sceneVersion, sceneMessageId, teachingSteps, lastQuestion, context } = active(app);
  return { id, skillId, topicId, problem, scene, sceneVersion, sceneMessageId, teachingSteps, lastQuestion, context };
}
function expectFeedback(app, expected) {
  assert.equal(app.getState().route, null);
  assert.equal(reply(app).source, 'lesson');
  assert.equal(reply(app).diagramReference, 'earlier');
  assert.match(english(app), expected);
}

test('the first mismatched observation or arithmetic step is diagnosed without recommitting the chart', async () => {
  const { app, reopen } = learner('science');
  const source = 'Observations: Juniper 7 out of 20 germinated; Willow 12 out of 60 germinated. Which group had the higher rate?';
  assert.ok(await app.ask(source));
  assert.ok(await app.explain());
  const checked = checkedState(app);
  assert.deepEqual(checked.scene.values, [35, 20]);

  for (const [work, expected] of [
    ['My work: Willow: 12/60 = 20%; Juniper: 6/20 = 30%. Check my calculation.',
      /^Start with Juniper’s numerator.*used 6.*shows 7/u],
    ['I used 7 divided by 60 for Juniper. Is that right?',
      /^Start with Juniper’s denominator.*used 60.*started with 20/u],
    ['Mi cálculo: Juniper: 7/20 = 3,50%. ¿En qué me equivoqué?',
      /^Juniper’s count and total match.*7 \/ 20 = 35%/u],
    ['My work: Willow: 12/60 = 20%.', /^The written count and starting total match/u],
  ]) {
    assert.ok(await app.ask(work), work);
    expectFeedback(app, expected);
    for (const { id } of LOCALES) {
      const feedback = learningTurn(reply(app), id).text;
      assert.match(feedback, /Juniper · 7 \/ 20 = 35%[\s\S]*Willow · 12 \/ 60 = 20%/u, id);
      assert.doesNotMatch(feedback, /\{[a-z]+\}/iu, id);
    }
    assert.deepEqual(checkedState(app), checked);
  }

  for (const work of [
    'My work: Rowan: 7/60 = 5%. Check my calculation.',
    'My work: Willow: 12/..60 = 20%. Check my calculation.',
    'My work: Willow: 12/60 = 20%. Can you check my work? Also which plant species is tallest?',
    'I did not divide by the combined starting total. Check my calculation.',
  ]) {
    assert.equal(await app.ask(work), false, work);
    assert.equal(reply(app).source, 'clarification');
    assert.match(english(app), /Juniper \/ Willow/u);
    assert.deepEqual(checkedState(app), checked);
  }
  assert.deepEqual(checkedState(reopen()), checked);
});

test('a reported atom-count attempt checks side and coefficient without applying any edit', async () => {
  const { app, reopen } = learner('chemistry');
  assert.ok(await app.ask('Balance N2 + H2 → NH3 without changing formulas.'));
  assert.ok(await app.explain());
  const checked = checkedState(app);
  assert.deepEqual(checked.scene.species.map(item => item.coefficient), [1, 3, 2]);

  assert.ok(await app.ask('On the left I counted 6; on the right I counted 3 hydrogen atoms. Can you find my mistake?'));
  expectFeedback(app, /^Start on the right: you wrote 3 H atoms.* is 6/u);
  assert.match(english(app), /3×2=6, right 2×3=6/u);
  const restored = reopen();
  assert.ok(await restored.ask('I used 2 in front of H2 and counted 4 hydrogen atoms on the reactant side. Is that right?'));
  expectFeedback(restored, /draft does not conserve H[\s\S]*checked equation uses 3[\s\S]*2×2=4, right 2×3=6/u);
  assert.deepEqual(checkedState(reopen()), checked);

  for (const work of [
    'My work: H: left = 2; left = 5. Can you check my work?',
    'I used 2 in front of H2 and 3 in front of NH3. Can you check my work?',
    'I used 1..5 in front of H2 and counted hydrogen atoms. Can you check my work?',
    'I counted hydrogen and nitrogen atoms from the subscripts. Is that correct?',
  ]) {
    assert.equal(await restored.ask(work), false, work);
    assert.equal(reply(restored).source, 'clarification', work);
    assert.deepEqual(checkedState(reopen()), checked);
  }
  assert.ok(await restored.ask('My work: H: left = 4.'));
  expectFeedback(restored, /^Start on the left: you wrote 4 H atoms.* is 6/u);
  assert.deepEqual(checkedState(reopen()), checked);

  assert.ok(await restored.ask('Set the coefficient of H2 to 2.'));
  assert.deepEqual(active(restored).scene.species.map(item => item.coefficient), [1, 2, 2]);
});

test('the denominator question and a natural percent report use source counts instead of opening the chart editor', async () => {
  const { app, reopen } = learner('science');
  assert.ok(await app.ask('Observations: North 14 out of 28 germinated; South 11 out of 20 germinated. Which group had the higher rate?'));
  assert.ok(await app.explain());
  const checked = checkedState(app);
  for (const [sentence, expected] of [
    ['I used 14 divided by 20 for North. Did I use the right total?', /North’s denominator.*used 20.*started with 28/u],
    ['I got 20% for North. Is that right?', /North.*20%[\s\S]*14 \/ 28 = 50%/u],
    ['North had 14 sprouts and South had 11 sprouts, so I said North had a higher rate. Did I get the comparison right?', /counts are right.*14.*11[\s\S]*28.*20/u],
    ['I used 14 divided by 28 for North. Did I use the right denominator?', /written count and starting total match/u],
  ]) {
    assert.ok(await app.ask(sentence), sentence);
    expectFeedback(app, expected);
    assert.deepEqual(checkedState(app), checked);
  }
  assert.deepEqual(checkedState(reopen()), checked);
});

test('a complete trial with real reaction species locates the failed element and preserves the saved scene', async () => {
  const { app, reopen } = learner('chemistry');
  assert.ok(await app.ask('Balance H2O2 -> H2O + O2 without changing formulas.'));
  assert.ok(await app.explain());
  const checked = checkedState(app);
  assert.ok(await app.ask('My equation: 2 H2O2 -> 2 H2O + 2 O2. Can you find my first mistake?'));
  expectFeedback(app, /Start with O.*4 on the left and 6 on the right/u);
  assert.ok(await app.ask('I wrote 2 H2O2 -> O2 + 2 H2O. Did I balance it correctly?'));
  expectFeedback(app, /Each element has the same number of atoms on both sides[\s\S]*O count: left 2×2=4, right 1×2 \+ 2×1=4/u);
  assert.deepEqual(checkedState(reopen()), checked);
});

test('an instrument-role follow-up leaves an independent Japanese practice item available', async () => {
  const { app, reopen } = learner('japanese');
  assert.ok(await app.ask('「ペンで手紙を書きました」の「で」はどんな役割ですか？'));
  assert.equal(active(app).topicId, 'particles');
  if (active(app).stage === 'hint') assert.ok(await app.explain());
  assert.ok(app.startPractice());
  assert.match(active(app).exercise.prompt, /はさみ|筆|スプーン/u);
  assert.equal(app.submitPractice('に').correct, false);
  assert.equal(active(reopen()).exercise.status, 'retry');
  assert.equal(reopen().submitPractice('で').correct, true);
});

test('a learner can explain a wrong or correct choice of sides without changing the original photo facts', async () => {
  const { app, reopen } = learner('math');
  const text = 'Triangle KLR has a right angle at L. KL = 8 cm and LR = 15 cm. Find KR.';
  app.setDraft({ text });
  const triangle = { kind: 'triangle', points: ['K', 'L', 'R'], legs: [8, 15], unit: 'cm' };
  assert.ok(await app.confirmDraft(text, { triangle, diagramSource: 'student-checked' }));
  assert.ok(await app.explain());
  const checked = checkedState(app);
  assert.ok(await app.ask('I used KL + LR to get KR = 23 cm. Did I do that right?'));
  expectFeedback(app, /path around the right angle[\s\S]*8² \+ 15² = 289/u);
  assert.ok(await app.ask('I used KR² = 8² + 15². Is that right?'));
  expectFeedback(app, /289[\s\S]*17 cm/u);
  assert.deepEqual(checkedState(reopen()), checked);

  assert.ok(await app.ask('Change LR to 6 cm. How long is KR now?'));
  const edited = checkedState(app);
  assert.ok(await app.ask('What was the original hypotenuse, and what is the current one?'));
  assert.match(english(app), /Original photo · KR = √289 = 17 cm[\s\S]*Current diagram · KR = √100 = 10 cm/u);
  assert.deepEqual(checkedState(reopen()), edited);
  assert.equal(await app.ask('What was the original hypotenuse, and what is the current area?'), false);
  assert.notEqual(reply(app).source, 'verified');
  assert.deepEqual(checkedState(reopen()), edited);
});

test('photo geometry reads named original or current sides, offers a working clarification, and gives a method hint', async () => {
  const { app, reopen } = learner('math');
  const text = 'Triangle RPT has a right angle at P. RP = 9 cm and PT = 40 cm. Find RT.';
  app.setDraft({ text });
  const triangle = { kind: 'triangle', points: ['R','P','T'], legs: [9,40], unit: 'cm' };
  assert.ok(await app.confirmDraft(text, { triangle, diagramSource: 'student-checked' }));
  assert.ok(await app.explain());
  assert.ok(await app.ask('Change RP to 30 cm. How long is RT now?'));
  const edited = checkedState(app);
  assert.deepEqual(edited.scene.legs, [30, 40]);

  for (const [question, expected] of [
    ['What was the separation between R and T in the original problem?', /Original photo · RT = √1681 = 41 cm/u],
    ['What is the distance from P to R in the current diagram?', /Current diagram · RP = 30 cm/u],
  ]) {
    assert.ok(await app.ask(question), question);
    assert.equal(reply(app).source, 'verified');
    assert.match(english(app), expected);
    assert.deepEqual(checkedState(app), edited);
  }

  for (const question of [
    'What was the distance in the original situation?',
    'What was the original distance between R and X?',
    'What was the original distance between R and T and what is its area?',
  ]) {
    assert.equal(await app.ask(question), false, question);
    assert.equal(app.getState().route, null);
    assert.equal(reply(app).source, 'clarification');
    assert.match(english(app), /RP \/ PT \/ RT/u);
    assert.deepEqual(checkedState(app), edited);
  }

  const restored = reopen();
  for (const [id, request, scope] of [
    ['en', 'Original photo: RP', 'Original photo'],
    ['es', 'Foto original: RP', 'Foto original'],
    ['zh-Hans', '原照片：RP', '原照片'],
    ['zh-Hant', '當前圖：RP', '當前圖'],
    ['ja', '元の写真：RP', '元の写真'],
    ['ko', '현재 그림: RP', '현재 그림'],
  ]) {
    assert.ok(await restored.ask(request), id);
    const length = ['zh-Hant', 'ko'].includes(id) ? 30 : 9;
    assert.equal(learningTurn(reply(restored), id).text, scope + ' · RP = ' + length + ' cm', id);
  }
  assert.ok(await restored.ask('Can you check my work? I added both leg lengths to get RT.'));
  expectFeedback(restored, /Square each leg first[\s\S]*RT² = 30² \+ 40² = 2500/u);
  assert.deepEqual(checkedState(reopen()), edited);
  assert.equal(await restored.ask('What is the average speed of a runner who travels 40 m in 10 s?'), false);
  assert.ok(restored.getState().route.candidateSkillIds.includes('physics'));
  assert.deepEqual(checkedState(reopen()), edited);
});
