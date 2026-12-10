import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { matchesTriangleProblem } from '../web/ocr/triangle-review.mjs';
import { hasMultipleProblemHeadings } from '../web/skills/problem-scope.mjs';

function tutorFor(skill = 'math') {
  const data = new Map();
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  const tutor = createHarness({ storage });
  tutor.setSkill(skill);
  return { tutor, reopen: () => createHarness({ storage }) };
}

function active(tutor) {
  const state = tutor.getState();
  const session = state.sessions.find(entry => entry.id === state.activeId);
  return { state, session, reply: session?.messages.findLast(message => message.role === 'assistant') };
}

async function show(tutor, text) {
  await tutor.ask(text);
  if (active(tutor).session?.stage === 'hint') await tutor.explain();
  return active(tutor);
}

test('unproved linear restrictions never become unrestricted lines', async () => {
  for (const input of [
    'For x greater than 4 only, y = 2x + 1. What is y when x = 2?',
    'For x ≥ 4 only, y = 3x + 2. Find y when x=2.',
    'For y = 3x - 2 with x ≥ 5, find y at x = 1.',
    'Calcula y en x=0 si y=2x-7 y x debe ser menor que -2.',
    'For positive x only, y=6x+4. Find y at x=-2.',
    'For y=3x+2, only consider x from 0 to 4. What is y when x=-2?',
    'Use y=-4x+8 with x ranging from 1 to 5. Find y for x=0.',
    'For the line y=-2x+7, x can only be between 1 and 6. Find y when x=8.',
    'When x varies continuously between negative two and four, use y=3x+1. Find y when x=7.',
    'Calcula y para x=0 si y=2x+4, con x desde 1 hasta 3.',
    'Da y=3x+1, donde x puede estar solamente entre 1 y 5. Calcula y cuando x=7.',
    'y=2x+3，x 的取值从 2 到 5，求 x=1 时的 y。',
    'y=2x+3，x 只能在 2 和 5 之间，求 x=1 时的 y。',
  ]) {
    const { tutor } = tutorFor();
    const { reply, session } = await show(tutor, input);
    assert.equal(reply?.source, 'clarification', input);
    assert.match(reply.text, /定义域|范围/u, input);
    assert.equal(session.scene, null, input);
  }
  const { tutor } = tutorFor();
  const existing = (await show(tutor, 'For y = 3x + 2, find y when x=2.')).session;
  assert.deepEqual(existing.scene, { kind: 'line', m: 3, b: 2, focusX: 2 });
  await tutor.ask('Keep the same graph, but only for x > 4. Find y when x=2.');
  const { session, reply } = active(tutor);
  assert.equal(reply.source, 'clarification');
  assert.deepEqual(session.scene, existing.scene);
  assert.deepEqual(session.problem, existing.problem);
});

test('explicit text perpendicularity and printed-angle statements must agree with the checked corner', async () => {
  const triangle = { kind: 'triangle', points: ['G', 'H', 'J'], legs: [9, 12], unit: 'cm' };
  const base = 'Q64. In triangle GHJ, find the length GJ. GH = 9 cm. HJ = 12 cm. ';
  for (const constraint of [
    'GH is perpendicular to GJ.', 'GH ⟂ GJ.', 'Angle G is 90 degrees.',
    'The right-angle mark is at G.', 'GH is not perpendicular to HJ.', "The right angle isn't at H.",
    'GH is perpendicular to the dashed line.',
  ]) {
    const { tutor } = tutorFor();
    const text = base + constraint;
    assert.equal(tutor.setDraft({ text }), true);
    assert.equal(await tutor.confirmDraft(text, { triangle, diagramSource: 'student-checked' }), false, constraint);
    assert.ok(tutor.getState().draft, 'keep the source in review');
    assert.equal(active(tutor).session?.scene ?? null, null);
  }
  for (const constraint of ['GH ⟂ HJ.', 'GH is perpendicular to HJ.', 'Angle H is 90 degrees.']) {
    assert.equal(matchesTriangleProblem(triangle, base + constraint), true, constraint);
  }
});

test('fixed chemistry coefficients survive solving and the checked explanation', async () => {
  for (const input of [
    'Balance H2 + O2 → H2O by changing the coefficient of H2O only. Keep both reactant coefficients at 1.',
    'Balance H2 + O2 → H2O. Keep the coefficient of H2 at 1.',
    'Balance Al + O2 → Al2O3. Leave the reactant coefficients unchanged.',
    'Balance H2 + O2 → H2O. Only the product coefficient may change.',
    'Balance H2 + O2 → H2O. Only the coefficient of H2O may be adjusted.',
    'Balance H2 + O2 → H2O. Both reactant coefficients are set to 1 and must not change.',
    'Balance H2 + O2 → H2O. Keep the coefficient of O2 at 1..5.',
  ]) {
    const { tutor } = tutorFor('chemistry');
    const { reply, session } = await show(tutor, input);
    assert.equal(reply?.source, 'clarification', input);
    assert.match(reply.text, /系数/u);
    assert.equal(session.scene, null);
  }
  for (const [input, expected] of [
    ['Balance H2 + O2 → H2O. Keep the coefficient of O2 at 1.', [2, 1, 2]],
    ['Balance H2 + O2 → H2O. Fix the coefficient of O2 at 2.', [4, 2, 4]],
    ['Balance H2 + O2 → H2O. Lock O2 = 2.', [4, 2, 4]],
    ['把抽象粒子式 A₂B + B₂D → AB₂ + D₂ 配平。只改系数，找最小正整数比例。', [4, 6, 8, 3]],
    ['Balance H2 + O2 → H2O without changing the formulas.', [2, 1, 2]],
  ]) {
    const { tutor } = tutorFor('chemistry');
    const { reply, session } = await show(tutor, input);
    assert.equal(reply?.source, 'verified', input);
    assert.deepEqual(session.scene?.species.map(term => term.coefficient), expected, input);
  }

  const { tutor, reopen } = tutorFor('chemistry');
  const { session } = await show(tutor, 'Balance H2 + O2 → H2O. Fix the coefficient of O2 at 2.');
  assert.deepEqual(session.scene.locked, ['O2']);
  assert.ok(session.teachingSteps.snapshots.every(frame =>
    frame.locked.includes('O2') && frame.species.find(term => term.formula === 'O2').coefficient === 2));
  const altered = session.scene.species.map(term => term.formula === 'O2' ? { ...term, coefficient: 3 } : term);
  assert.equal(tutor.updateScene({ species: altered }, session.sceneVersion), false);
  assert.equal(await tutor.ask('Change the coefficient of O2 to 3, then check the same equation.'), false);
  assert.equal(active(tutor).reply.source, 'clarification');
  assert.deepEqual(active(reopen()).session.scene, session.scene);
});

test('a motion duration edit uses the new time; an observation keeps the end of the motion', async () => {
  const initial = 'A cart moves at constant velocity with x₀ = -9 m, v = 3 m/s and t = 5 s. What is its position?';
  for (const question of ['Set the duration to 4 seconds and find its position.', 'Change time to 4 s.', 'Set t=4 s.']) {
    const { tutor, reopen } = tutorFor('physics');
    const { session: first } = await show(tutor, initial);
    assert.equal(await tutor.ask(question), true, question);
    const { state, session, reply } = active(reopen());
    assert.equal(state.route, null);
    assert.equal(session.id, first.id);
    assert.deepEqual(session.problem, first.problem);
    assert.deepEqual(session.scene, { kind: 'motion', origin: -9, velocity: 3, time: 4 });
    assert.equal(reply.source, 'verified');
    assert.match(reply.text, /x=3 m/u);
  }
  const { tutor } = tutorFor('physics');
  await show(tutor, initial);
  assert.equal(await tutor.ask('At t = 4 s, where is the cart?'), true);
  assert.deepEqual(active(tutor).session.scene, { kind: 'motion', origin: -9, velocity: 3, time: 5, cursor: 4 });
  assert.match(active(tutor).reply.text, /x=3 m/u);
  const scene = active(tutor).session.scene;
  assert.equal(await tutor.ask('Set the duration to 4..5 seconds and find its position.'), false);
  assert.deepEqual(active(tutor).session.scene, scene);
  assert.equal(active(tutor).reply.source, 'clarification');
  assert.equal(await tutor.ask('At t = 8 s, where is the cart?'), false);
  assert.deepEqual(active(tutor).session.scene, scene);
  assert.equal(active(tutor).reply.source, 'clarification');

  const second = tutorFor('physics');
  await show(second.tutor, 'A cart moves at constant velocity. x0 = 4 m, v = 3 m/s, t = 5 s. Find x.');
  assert.equal(await second.tutor.ask('What is the position at t=2 s?'), true);
  assert.equal(await second.tutor.ask('Set the duration to 7 s.'), true);
  const prior = active(second.tutor).session.scene;
  assert.equal(prior.time, 7);
  await second.tutor.ask('How far from the origin is the cart at t=3 s?');
  const beforeComparison = active(second.tutor).session.scene;
  for (const question of [
    'At 4 seconds instead of 5 seconds, what is its position now?',
    'At four seconds instead of five seconds, what is its position now?',
    'Where is the cart after six seconds?',
    '¿Cuál es la posición después de cuatro segundos?',
    '现在看四秒后的位置是多少？',
  ]) {
    assert.equal(await second.tutor.ask(question), false, question);
    assert.equal(active(second.tutor).reply.source, 'clarification', question);
    assert.deepEqual(active(second.reopen()).session.scene, beforeComparison, question);
  }
  assert.equal(await second.tutor.ask('What is the position at t=4 s?'), true);
  assert.match(active(second.tutor).reply.text, /x=16 m/u);
});

test('a diagram vertex followed by a measured length is not another question heading', () => {
  assert.equal(hasMultipleProblemHeadings('14. In triangle NQV, find the length of NV.\nN\n8 cm\nQ 15 cm V'), false);
  assert.equal(hasMultipleProblemHeadings('14. In triangle NQV, find the length of NV.\nQ15. Find y when x=2.'), true);
  assert.equal(hasMultipleProblemHeadings('14. Find NV.\nQ 15 Find y when x=2.'), true);
});
