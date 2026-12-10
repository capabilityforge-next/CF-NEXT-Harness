import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { STORAGE_KEY } from '../web/core/state.mjs';
import { proposedTriangle, studentTriangleProposal, triangleConditionsAgree } from '../web/ocr/triangle-review.mjs';
import { deriveLesson } from '../web/skills/index.mjs';

function memory() {
  const values = new Map();
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) };
}
const active = (app) => app.getState().sessions.find(({ id }) => id === app.getState().activeId);
const latest = (app) => active(app)?.messages.at(-1);
const science = (text) => deriveLesson({ skillId: 'science', text });
const math = (text) => deriveLesson({ skillId: 'math', text });
const verified = (storage) => {
  const saved = JSON.parse(storage.getItem(STORAGE_KEY));
  const session = saved.sessions.find(({ id }) => id === saved.activeId);
  const { id, problem, scene, sceneVersion, sceneMessageId, lastQuestion, context, teachingSteps } = session;
  return { id, problem, scene, sceneVersion, sceneMessageId, lastQuestion, context, teachingSteps };
};

async function expectUnchangedEdit(app, storage, before, text) {
  assert.equal(await app.ask(text), false, text);
  assert.equal(latest(app).source, 'clarification', text);
  assert.deepEqual(verified(storage), before, text);
  assert.deepEqual(active(app).scene, before.scene, text);
}

test('malformed coefficient edits preserve the checked diagram, even in a batch or after reopen', async () => {
  const storage = memory();
  let app = createHarness({ storage });
  app.setSkill('chemistry');
  await app.ask('Balance Mg + O2 -> MgO without changing the formulas.');
  await app.explain();
  assert.equal(await app.ask('Change the coefficient of MgO to 3, then check the same equation.'), true);
  const before = verified(storage);
  const coefficient = () => active(app).scene.species.find(({ formula }) => formula === 'MgO').coefficient;
  assert.equal(coefficient(), 3);
  for (const text of [
    'Set the coefficient of MgO to 1..5 and check this entire equation.',
    'Set the coefficient of MgO to 1..5, then check the same equation.',
    'Set the coefficient of MgO to 1.5 then check the same equation.',
    'Set the coefficient of MgO to 1/2 then check the same equation.',
    'Set the coefficient of MgO to 1 and a half, then check the same equation.',
    'Set the coefficient of MgO to 1e2 then check the same equation.',
    'Set the coefficient of MgO to 1 e2 then check the same equation.',
    'Set the coefficient of MgO to 1+2 then check the same equation.',
    'Set the coefficient of MgO to 1 kg then check the same equation.',
    'Set the coefficient of MgO to 1, check that and change the coefficient of O2 to 3/2.',
    'Multiply all coefficients by 1..5 and check the same equation.',
  ]) await expectUnchangedEdit(app, storage, before, text);
  app = createHarness({ storage });
  assert.deepEqual(active(app).scene, before.scene);
  assert.equal(coefficient(), 3);
  assert.equal(await app.ask('Check the same equation and count the oxygen atoms.'), true);
  assert.equal(coefficient(), 3);
  assert.equal(active(app).sceneVersion, before.sceneVersion);
  assert.equal(await app.ask('Set the coefficient of MgO to 1, then check this entire equation.'), true);
  assert.equal(coefficient(), 1);
  assert.equal(latest(app).source, 'verified');
  assert.equal(active(app).sceneVersion, before.sceneVersion + 1);

  app.newSession();
  await app.ask('Balance H₂ + O₂ → H₂O.');
  await app.explain();
  const water = verified(storage);
  await expectUnchangedEdit(app, storage, water, 'Change the coefficient of H₂O to ２．．４, then check the same equation.');
  await expectUnchangedEdit(app, storage, water, '把 H₂O 的系数改为 4,,2，再检查同一个方程。');
  assert.equal(await app.ask('Change the coefficient of H₂O to 4. How many hydrogen atoms are on each side?'), true);
  assert.equal(active(app).scene.species.find(({ formula }) => formula === 'H2O').coefficient, 4);
  assert.equal(await app.ask('Multiply all coefficients by 2, then check the same equation.'), true);
  assert.equal(active(app).scene.species.find(({ formula }) => formula === 'H2O').coefficient, 8);
});

test('the shared edit admission rejects partial numbers in math, physics, science, and confirmed geometry', async () => {
  const storage = memory();
  const app = createHarness({ storage });
  const paths = [
    ['math', 'Find y for x=5 in y=3x-4.', 'What if x=1..5?', 'What if x=−2/4?', 'focusX', -0.5],
    ['physics', 'A cart starts at x0=8 m in uniform motion. v=-2 m/s and t=3 s. What is its position?',
      'Change t to 3^2 s. What is the position now?', 'Change t to 4 s. What is the position now?', 'time', 4],
    ['science', 'Data: Birch=2.8 cm, Maple=2.5 cm. Which group is highest?',
      'Change Birch to 2, cm. Which group is highest?', 'Change Birch to 2 cm, then tell me which group is highest', 'values', [2, 2.5]],
  ];
  for (const [skill, question, invalid, valid, field, value] of paths) {
    app.setSkill(skill);
    assert.equal(await app.ask(question), true);
    assert.equal(await app.explain(), true);
    const before = verified(storage);
    await expectUnchangedEdit(app, storage, before, invalid);
    assert.equal(await app.ask(valid), true, valid);
    assert.deepEqual(active(app).scene[field], value, valid);
  }

  app.setSkill('math');
  const question = 'Q41. Triangle KMR is shown below. Find the length KR. KM = 9 cm.';
  app.setDraft({ text: question });
  assert.equal(await app.confirmDraft(question, {
    triangle: { kind: 'triangle', points: ['K', 'M', 'R'], legs: [9, 12], unit: 'cm' },
    diagramFacts: { points: 'K, M, R', rightAngle: '∠KMR=90°' },
  }), true);
  assert.equal(await app.explain(), true);
  const before = verified(storage);
  await expectUnchangedEdit(app, storage, before, 'Change MR to 4.0.1 cm. What is the hypotenuse now?');
  assert.equal(await app.ask('Change MR to 40 cm.'), true);
  assert.deepEqual(active(app).scene.legs, [9, 40]);
  assert.match(latest(app).text, /41 cm/u);
});

test('a dangling decimal and detached unit must not replace a reviewed record, including after reopen', async () => {
  const storage = memory();
  const app = createHarness({ storage });
  app.setSkill('science');
  await app.ask('Data: Cedar=2.8 cm, Aspen=2.5 cm. Which has the largest recorded value?');
  await app.explain();
  const before = verified(storage);
  assert.deepEqual(before.scene, { kind: 'evidence', labels: ['Cedar', 'Aspen'], values: [2.8, 2.5], unit: 'cm' });
  for (const text of [
    'Change Cedar to 2, cm. Which group has the largest recorded value?',
    'Change Cedar to 3; cm. Which has the largest measured value?',
    'Change Cedar to 2. cm.',
    'Change Cedar to 3,, which is higher?',
    'Change Cedar to 3+, which is higher?',
    'Change Cedar to 3,', 'Change Cedar to 2, /cm.',
    'Cambia Cedar a 2, cm. ¿Cuál es el valor mayor?',
    '把 Cedar 改为 2，厘米。哪组最大？',
    'Cedar の記録を 2, cm に変更して。',
    'Cedar의 값을 2, cm로 바꿔 주세요.',
    'Find the largest record. Data: Cedar=2, cm; Aspen=2.5 cm.',
  ]) {
    assert.equal(await app.ask(text), false, text);
    assert.equal(latest(app).source, 'clarification');
    assert.deepEqual(verified(storage), before, text);
  }
  const reopened = createHarness({ storage });
  assert.deepEqual(active(reopened).scene, before.scene);
  assert.equal(await reopened.ask('Which group has the largest recorded value?'), true);
  assert.match(latest(reopened).text, /Cedar的观察值最大，为 2\.8 cm/u);
  assert.equal(await reopened.ask('Change Cedar to 2 cm, which is higher?'), true);
  assert.deepEqual(active(reopened).scene.values, [2, 2.5]);
  assert.match(latest(reopened).text, /Aspen的观察值最大，为 2\.5 cm/u);
});

test('the same measurement boundaries guard whole tables and their declared units', () => {
  for (const text of [
    'Data: Moss=4, cm; Pine=5. Which is largest?',
    'Data: Moss=4, cm/s; Pine=5. Which is largest?',
    'Data: Moss=4. mm; Pine=5. Which is largest?',
    'Data: Moss=4,; Pine=5. Which is largest?',
    'Data: Moss=4,5, 6 cm; Pine=5 cm.',
    'Data: Moss=4, Pine=5. Unit: cm, mm.',
    'Data: Moss=4, Pine=5. Unit: cm/.',
    'Data: Moss=4 cm, Pine=5 m. Compare.',
  ]) assert.equal(science(text).support, 'clarify', text);
  for (const [text, values, unit] of [
    ['Data: Moss=4, Pine=5. Compare.', [4, 5], undefined],
    ['Data: Moss=4; Pine=5. Unit: cm.', [4, 5], 'cm'],
    ['Data: Moss=4,5 cm, Pine=5 cm. Which is largest?', [4.5, 5], 'cm'],
    ['Datos: Moss=4 cm; Pine=5 cm, ¿cuál es mayor?', [4, 5], 'cm'],
    ['数据：苔藓=4株，松苗=5株。哪个记录值更大？', [4, 5], '株'],
  ]) {
    const lesson = science(text);
    assert.equal(lesson.support, 'supported', text);
    assert.deepEqual(lesson.scene.values, values);
    assert.equal(lesson.scene.unit, unit);
  }
});

const numbered = 'Question one: For y = 2x + 9, find y when x = 5. Question two: For y = -3x + 4, find y when x = 5.';
const independent = 'Compute y for y=2x+6 at x=4. Compute y for y=-3x+5 at x=4.';

test('separate worksheet questions stay separate even when both equations have the same x', () => {
  for (const text of [
    numbered, independent,
    'For y=2x+6 find its value at x=4; for y=-3x+5 find its value at x=4.',
    'Q7. Find y for y=4x+1 at x=3. Q8. Find y for y=x+6 at x=3.',
    'Exercise A: Graph y=2x+6. Exercise B: Graph y=-3x+5.',
    'y=3x+1. y=-x+9. Which one should I evaluate?',
  ]) {
    const lesson = math(text);
    assert.equal(lesson.support, 'clarify', text);
    assert.equal(lesson.scene, undefined);
  }
  const joint = math('For the lines y=3x+1 and y=-x+9, where do they intersect?');
  assert.equal(joint.support, 'supported');
  assert.deepEqual(joint.scene.reference, { m: -1, b: 9 });
  assert.match(joint.facts.join(' '), /\(2, 7\)/u);
  assert.equal(math('y=3x+1\ny=-x+9\nFind the point where both lines cross.').support, 'supported');
  assert.equal(math('Q8. Compare y=3x+1 from Q7 with y=-x+9. Where do the lines intersect?').support, 'supported');
  assert.equal(math('Explain why y=3x is a direct proportion but y=3x+2 is not.').support, 'supported');
  const single = math('Question two: For y=-3x+4, find y when x=5.');
  assert.equal(single.support, 'supported');
  assert.match(single.facts.join(' '), /得 y=-11/u);
});

test('photo confirmation can keep the crop open without altering a previous lesson for either mixed-text form', async () => {
  const storage = memory();
  const app = createHarness({ storage });
  await app.ask('Evaluate y=3x+1 at x=2.');
  await app.explain();
  const before = verified(storage);
  for (const text of [numbered, independent]) {
    const beforeBytes = storage.getItem(STORAGE_KEY);
    assert.equal(app.setDraft({ text }), true);
    assert.equal(await app.confirmDraft(), false);
    assert.ok(app.getState().draft);
    assert.equal(storage.getItem(STORAGE_KEY), beforeBytes);
    assert.deepEqual(verified(storage), before);
    app.cancelDraft();
  }
  assert.equal(await app.ask(independent), false);
  assert.deepEqual(verified(storage), before);
});

const geometry = { kind: 'triangle', points: ['K', 'M', 'R'], legs: [9, 12], unit: 'cm' };
const prompt = 'Q41. Triangle KMR is shown below. Find the length KR.';
const proof = {
  status: 'marked',
  points: ['K', 'M', 'R'].map((value) => ({ value })),
  legs: [{ value: '9 cm' }, { value: '12 cm' }],
};

test('a named hypotenuse assignment is checked together with both measured legs and the angle', async () => {
  for (const extra of [
    'KR = 17 cm.', 'RK = 17 cm.', 'KR measures 17 cm.',
    'KR = 15 mm.', 'KR = 15 cm,5.', 'KR = 15 cm, RK = 17 cm.', 'KR = cm.',
    'KM = 10 cm.', '∠KRM = 90°.', '∠KMR = 85°.', '∠MKR = 25°.',
  ]) {
    assert.equal(triangleConditionsAgree(geometry, prompt + ' ' + extra), false, extra);
    assert.equal(proposedTriangle(proof, prompt + ' ' + extra), null, extra);
  }
  assert.deepEqual(proposedTriangle(proof, prompt + ' KR = 15 cm.'), geometry);
  assert.deepEqual(proposedTriangle(proof, 'Q41. Find the length KR.'), geometry);
  assert.equal(proposedTriangle(proof, 'Q41. Find the length KM.'), null);
  assert.equal(proposedTriangle({ ...proof, status: 'no-mark' }, 'Q41. Find KR.'), null);
  assert.equal(triangleConditionsAgree(geometry, prompt + ' ∠MKR = 53°.'), true);
  assert.equal(triangleConditionsAgree(geometry, prompt, { equalSides: 'KM = MR' }), false);
  assert.equal(triangleConditionsAgree(geometry, prompt, { angles: '∠KRM = 90°' }), false);
  const storage = memory();
  const app = createHarness({ storage });
  const confirm = (text) => app.confirmDraft(text, { triangle: geometry, diagramFacts: { points: 'K, M, R', rightAngle: '∠KMR=90°' } });
  app.setDraft({ text: prompt });
  assert.equal(await confirm(prompt), true);
  assert.equal(await app.explain(), true);
  assert.match(latest(app).text, /KR = √225 = 15 cm/u);
  assert.equal(await app.ask('Change MR to 40 cm.'), true);
  assert.match(latest(app).text, /KR = √1681 = 41 cm/u);
  assert.equal(app.startPractice(), true);
  const beforeBytes = storage.getItem(STORAGE_KEY);
  const before = verified(storage);
  assert.equal(app.editProblem(), true);
  assert.equal(await confirm(prompt + ' KR = 17 cm.'), false);
  assert.equal(storage.getItem(STORAGE_KEY), beforeBytes);
  assert.deepEqual(verified(storage), before);
  assert.equal(await app.confirmDraft(prompt + ' KR = 17 cm.', { diagramFacts: { points: 'K, M, R' } }), false);
  assert.equal(storage.getItem(STORAGE_KEY), beforeBytes);
  assert.deepEqual(active(createHarness({ storage })).scene, before.scene);
});

test('a new comparison request can follow the full measurement but cannot close a detached unit', async () => {
  const storage = memory();
  const app = createHarness({ storage });
  app.setSkill('science');
  await app.ask('Data: Birch=2.8 cm, Maple=2.5 cm. Which group is highest?');
  await app.explain();
  const original = verified(storage);
  assert.equal(await app.ask('Change Birch to 2, cm, then tell me which group is highest'), false);
  assert.deepEqual(verified(storage), original);
  const reopened = createHarness({ storage });
  assert.deepEqual(active(reopened).scene, original.scene);
  assert.equal(await reopened.ask('Change Birch to 2 cm, then tell me which group is highest'), true);
  assert.deepEqual(active(reopened).scene.values, [2, 2.5]);
  assert.equal(active(reopened).scene.unit, 'cm');
  assert.match(latest(reopened).text, /Maple的观察值最大，为 2\.5 cm/u);
});

test('student-checked original, printed conditions and period survive the real confirmation path', async () => {
  const notes = { points: 'K, M, R', rightAngle: '∠KMR=90°' };
  const checked = { points: ['Ｋ', 'm', 'R'], lengths: ['9 cm', '12 cm'], target: 'KR' };
  const together = prompt + ' KM = 9 cm.';
  assert.deepEqual(studentTriangleProposal(checked, together, notes).scene, geometry);
  assert.equal(triangleConditionsAgree(geometry, together + ' ∠KMR=90°.', notes), true);
  for (const suffix of [' KM = 10 cm.', ' KM = 9 mm.', ' KR = 17 cm.', ' KM = 9, cm.', ' ∠KRM = 90°.']) {
    assert.equal(studentTriangleProposal(checked, prompt + suffix, notes).issue, 'conflict', suffix);
  }
  assert.equal(studentTriangleProposal({ ...checked, points: ['K', 'M', 'M'] }, together, notes).issue, 'studentLabels');
  assert.equal(studentTriangleProposal({ ...checked, target: '' }, together, notes).issue, 'studentTarget');
  assert.equal(studentTriangleProposal({ ...checked, target: 'KM' }, together, notes).issue, 'scope');
  assert.equal(studentTriangleProposal({ ...checked, lengths: ['9 cm', '12 mm'] }, together, notes).issue, 'lengths');

  const storage = memory();
  const app = createHarness({ storage });
  app.setDraft({ text: together });
  assert.equal(await app.confirmDraft(together, { triangle: geometry, diagramFacts: notes, diagramSource: 'student-checked' }), true);
  assert.equal(await app.explain(), true);
  assert.match(latest(app).text, /KR = √225 = 15 cm/u);
  assert.equal(active(app).problem.diagramSource, 'student-checked');
  const before = verified(storage);
  app.editProblem();
  assert.equal(await app.confirmDraft(prompt + ' KM = 10 cm.', { diagramFacts: notes }), false);
  assert.deepEqual(verified(storage), before);
  assert.equal(await app.confirmDraft(together, { diagramFacts: notes }), true);
  assert.equal(active(createHarness({ storage })).problem.diagramSource, 'student-checked');
});
