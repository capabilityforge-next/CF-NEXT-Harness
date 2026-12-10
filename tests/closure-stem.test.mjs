import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { coreText, LOCALES } from '../web/i18n/index.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';
import { isLineEvaluationFollowUp } from '../web/skills/math.mjs';

function active(harness) {
  const state = harness.getState();
  return state.sessions.find(({ id }) => id === state.activeId);
}

function reply(harness) {
  return active(harness).messages.at(-1);
}

async function reviewed(skill, prompt) {
  const values = new Map();
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const harness = createHarness({ storage });
  assert.equal(harness.setSkill(skill), true);
  assert.equal(await harness.ask(prompt + '\nJust give me a hint.'), true, prompt);
  assert.equal(reply(harness).phase, 'hint');
  assert.equal(active(harness).scene, null);
  assert.equal(await harness.explain(), true);
  assert.equal(reply(harness).source, 'verified');
  return { harness, storage };
}

function localized(message, tokens) {
  for (const { id } of LOCALES) {
    const turn = learningTurn(message, id);
    assert.equal(turn.displayLocale, id, turn.text);
    assert.equal(turn.hasLegacyProse, false, id + ': ' + turn.text);
    for (const token of tokens) assert.ok(turn.text.includes(token), id + ': ' + turn.text);
  }
}

function localizedClarification(message) {
  assert.equal(message.source, 'clarification');
  for (const { id } of LOCALES) {
    const text = coreText(message.text, {}, id);
    assert.ok(text.length > 10);
    if (id !== 'zh-Hans') assert.notEqual(text, message.text, id);
  }
}

const linePrompt = 'For y = 4x - 3, find y when x = 3.';

test('a natural evaluation after a hint and reveal uses the already verified equation', async () => {
  for (const ask of [
    'Now find y at x=1.5.',
    'Ahora calcule y para x=1,5.',
    '求出 x=1.5 时的 y 值。',
    '求出 x=1.5 時的 y 值。',
    'x=1.5 のとき、y の値を求めて。',
    'x=1.5일 때 y 값을 구해.',
  ]) {
    const { harness, storage } = await reviewed('math', linePrompt);
    const initial = active(harness);
    assert.match(reply(harness).text, /得 y=9/u);
    assert.equal(isLineEvaluationFollowUp(ask, initial.scene), true, ask);
    assert.equal(await harness.ask(ask), true, ask);
    const changed = active(harness);
    assert.equal(changed.id, initial.id, ask);
    assert.deepEqual(changed.problem, initial.problem, ask);
    assert.deepEqual(changed.scene, { kind: 'line', m: 4, b: -3, focusX: 1.5 }, ask);
    assert.ok(changed.sceneVersion > initial.sceneVersion, ask);
    assert.equal(reply(harness).phase, 'followup', ask);
    assert.equal(reply(harness).source, 'verified', ask);
    localized(reply(harness), ['x=1.5', 'y=3']);
    const reopened = createHarness({ storage });
    assert.deepEqual(active(reopened).scene, changed.scene, ask);
  }
});

test('bad scalar inputs and separate tasks never borrow the current line as their answer', async () => {
  const { harness, storage } = await reviewed('math', linePrompt);
  const saved = active(harness);
  for (const ask of [
    'Now find y at x=1..5.',
    'Find y at x=1.5 or x=1..5.',
    'Now find y at x=2,',
    'New problem: find y at x=1.5.',
  ]) {
    assert.equal(isLineEvaluationFollowUp(ask, saved.scene), false, ask);
    assert.equal(await harness.ask(ask), false, ask);
    localizedClarification(reply(harness));
    assert.deepEqual(active(harness).scene, saved.scene, ask);
    assert.deepEqual(active(harness).problem, saved.problem, ask);
    assert.deepEqual(active(createHarness({ storage })).scene, saved.scene, ask);
  }

  const mixed = 'Question one: Find y in y=3x-4 at x=2. Question two: Find y in y=-2x+1 at x=5.';
  assert.equal(await harness.ask(mixed), false);
  assert.match(harness.getState().error, /一道题/u);
  assert.deepEqual(active(harness).scene, saved.scene);

  const fresh = 'New problem: for y=x+2, find y at x=1.5.';
  assert.equal(isLineEvaluationFollowUp(fresh, saved.scene), false);
  assert.equal(await harness.ask(fresh), true);
  assert.equal(reply(harness).phase, 'hint');
  assert.equal(active(harness).scene, null);
  assert.equal(await harness.explain(), true);
  assert.deepEqual(active(harness).scene, { kind: 'line', m: 1, b: 2, focusX: 1.5 });
  localized(reply(harness), ['y=3.5']);
});

test('a signed comma decimal changes the full velocity or safely requests clarification', async () => {
  const { harness, storage } = await reviewed('physics',
    'A cart moves with constant velocity; x0=7 m, v=-3 m/s, t=4 s. What is its position?');
  assert.equal(await harness.ask('On the same graph, look at 2 s.'), true);
  const original = active(harness);
  assert.equal(await harness.ask('On the same graph, change v to -4,5 m/s.'), true);
  const transformed = active(harness);
  assert.deepEqual(transformed.problem, original.problem);
  assert.deepEqual(transformed.scene, { kind: 'motion', origin: 7, velocity: -4.5, time: 4, cursor: 2 });
  localized(reply(harness), ['v=-4.5 m/s', 'x=-2 m']);
  assert.equal(transformed.messages.at(-2).text, 'On the same graph, change v to -4,5 m/s.');
  for (const token of ['-4,', '-4.5.0', '-1,000', '-4,5e1', '-4, 5']) {
    const ask = 'On the same graph, change v to ' + token + ' m/s.';
    assert.equal(await harness.ask(ask), false, ask);
    localizedClarification(reply(harness));
    assert.deepEqual(active(harness).scene, transformed.scene, ask);
    assert.deepEqual(active(createHarness({ storage })).scene, transformed.scene, ask);
  }
  assert.equal(await harness.ask('On the same graph, change v to -4 m/s, then show the position.'), true);
  assert.equal(active(harness).scene.velocity, -4);
  localized(reply(harness), ['v=-4 m/s', 'x=-1 m']);
});

test('an exact coefficient edit recomputes both sides and refuses a malformed or partially read change', async () => {
  const { harness, storage } = await reviewed('chemistry', 'Balance CH4 + O2 → CO2 + H2O.');
  const balanced = active(harness);
  assert.equal(await harness.ask('Change the coefficient of O₂ to 3, then check the same equation.'), true);
  const changed = active(harness);
  assert.deepEqual(changed.problem, balanced.problem);
  assert.deepEqual(changed.scene.species.map(({ formula, coefficient }) => [formula, coefficient]),
    [['CH4', 1], ['O2', 3], ['CO2', 1], ['H2O', 2]]);
  assert.deepEqual(changed.scene.counts.find(({ element }) => element === 'O'), { element: 'O', reactant: 6, product: 4 });
  localized(reply(harness), ['CH₄ + 3 O₂ → CO₂ + 2 H₂O', '6', '4']);
  for (const ask of [
    'Change the coefficient of O2 to 2.5, then check the same equation.',
    'Change the coefficient of O2 to 2,5, then check the same equation.',
    'Change the coefficient of O2 to 2/3, then check the same equation.',
    'Change the coefficient of CO2 from 1 to 2 and change the coefficient of O2 to 2.',
    'Change the coefficient of Fe2O3 to 2, then check the same equation.',
  ]) {
    assert.equal(await harness.ask(ask), false, ask);
    localizedClarification(reply(harness));
    assert.deepEqual(active(harness).scene, changed.scene, ask);
    assert.deepEqual(active(createHarness({ storage })).scene, changed.scene, ask);
  }

  assert.equal(await harness.ask('Set O₂’s coefficient to 2, then check the same equation.'), true);
  assert.deepEqual(active(harness).scene, balanced.scene);
  assert.equal(await harness.ask('把 O₂ 的系数改为 3，再核对配平。'), true);
  assert.deepEqual(active(harness).scene, changed.scene);
});
