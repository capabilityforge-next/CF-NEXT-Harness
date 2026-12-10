import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';

function workbook() {
  const db = new Map();
  const storage = { getItem: key => db.get(key), setItem: (key, data) => db.set(key, data) };
  const reopen = () => createHarness({ storage });
  const app = reopen();
  app.setSkill('chemistry');
  return { app, reopen };
}

function active(app) {
  const { activeId, sessions } = app.getState();
  return sessions.find(session => session.id === activeId);
}

function evidence(app) {
  const { id, topicId, problem, scene, sceneVersion, sceneMessageId, teachingSteps, lastQuestion } = active(app);
  return { id, topicId, problem, scene, sceneVersion, sceneMessageId, teachingSteps, lastQuestion };
}

const reply = app => active(app).messages.findLast(message => message.role === 'assistant');
const read = (app, locale = 'en') => learningTurn(reply(app), locale).text;

test('a different grammatical wrapper still checks the full submitted trial instead of certifying the saved answer', async () => {
  const { app, reopen } = workbook();
  assert.ok(await app.ask('Balance Al + O₂ → Al₂O₃.'));
  assert.ok(await app.explain());
  const anchor = evidence(app);
  for (const statement of [
    'After adding the coefficients, the equation I arrived at is 2 Al + 2 O2 → Al2O3. Does it balance?',
    'Would 2 O2 + 2 Al → Al2O3 conserve each kind of atom?',
    'My proposed solution is “2 Al + 2 O₂ → Al₂O₃”. Is it balanced now?',
  ]) {
    assert.equal(await app.ask(statement), true, statement);
    assert.equal(reply(app).source, 'lesson', statement);
    assert.match(read(app), /Start with O.[\s\S]*4 on the left and 3 on the right/u, statement);
    assert.deepEqual(evidence(reopen()), anchor);
  }
  assert.ok(await app.ask('For my proposed coefficients, 3 O₂ + 4 Al → 2 Al₂O₃. Would this conserve atoms?'));
  assert.equal(reply(app).source, 'lesson');
  assert.match(read(app), /same number of atoms on both sides[\s\S]*O count: left 3×2=6, right 2×3=6/u);
  assert.deepEqual(evidence(reopen()), anchor);
  for (const ambiguous of [
    'My proposed result is 2 Al + 1..5 O₂ → Al₂O₃. Does this balance?',
    'My proposed equation is -2 Al + O2 → Al2O3. Does this balance?',
    'I wrote 0 Al + O2 → Al2O3. Could you check it?',
    'I got 2 Al + 2 O2 → Al2O3 or 4 Al + 3 O2 → 2 Al2O3. Which one is balanced?',
    'My proposal is 2 Mg + O2 → 2 MgO. Did I balance this equation?',
  ]) {
    assert.equal(await app.ask(ambiguous), false, ambiguous);
    assert.equal(reply(app).source, 'clarification');
    assert.deepEqual(evidence(reopen()), anchor);
  }
});

test('an unspecified side asks on the same board through correction and a cold start', async () => {
  const { app, reopen } = workbook();
  assert.ok(await app.ask('Balance Mg + O2 → MgO.'));
  assert.ok(await app.explain());
  assert.ok(await app.ask('Change the coefficient of MgO to 3, then check the same equation.'));
  const anchor = evidence(app);
  assert.equal(await app.ask('How many oxygen atoms are there now?'), false);
  assert.equal(reply(app).source, 'clarification');
  assert.match(read(app), /reactants, products, or both/u);
  assert.match(read(app, 'zh-Hans'), /反应物、生成物，还是两侧/u);
  assert.deepEqual(evidence(app), anchor);
  assert.equal(await app.ask('What is the right number of oxygen atoms?'), false);
  assert.equal(reply(app).source, 'clarification');
  assert.match(read(app), /reactants, products, or both/u);
  assert.equal(await app.ask('How many oxygen atoms did we have in total?'), false);
  assert.match(read(app), /^Which side of this equation/u);
  assert.deepEqual(evidence(app), anchor);
  const cold = reopen();
  assert.deepEqual(evidence(cold), anchor);
  assert.ok(await cold.ask('Products.'));
  assert.equal(reply(cold).source, 'verified');
  assert.match(read(cold), /Products · O: 3×1=3 atoms/u);
  assert.deepEqual(evidence(cold), anchor);
  assert.ok(await cold.ask('How many oxygen atoms are on the product side in the current equation?'));
  assert.match(read(cold), /O count: left 1×2=2, right 3×1=3/u);
  assert.equal(active(cold).id, anchor.id);
  assert.deepEqual(active(cold).scene, anchor.scene);
  assert.ok(await cold.ask('How many hydrogen atoms are in 5 molecules of H2O?'));
  assert.notEqual(active(cold).id, anchor.id);
  assert.deepEqual(cold.getState().sessions.find(session => session.id === anchor.id).problem, anchor.problem);
});

test('the tentative equation on a first turn stays separate from a worked solution', async () => {
  const { app, reopen } = workbook();
  const original = 'Our proposal is 2 Mg + 2 O2 → 2 MgO. Does this conserve atoms?';
  assert.ok(await app.ask(original));
  assert.notEqual(reply(app).source, 'verified');
  assert.equal(active(app).problem.text, original);
  if (active(app).stage === 'hint') assert.ok(await app.explain());
  assert.equal(reply(app).source, 'lesson');
  assert.match(read(app), /Start with O.[\s\S]*4 on the left and 2 on the right/u);
  assert.equal(evidence(reopen()).scene, null);
  assert.equal(evidence(reopen()).problem.text, original);
});
