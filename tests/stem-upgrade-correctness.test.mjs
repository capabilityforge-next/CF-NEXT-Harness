import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import test from 'node:test';

const source = process.env.CF_NEXT_STEM_CORRECTNESS_ROOT ?? new URL('../', import.meta.url);
const load = (name) => import(source instanceof URL ? new URL(name, source) : pathToFileURL(resolve(source, name)));
const [{ createHarness }, { coreText, LOCALES, setLocale }, { learningTurn }, { deriveLesson, matchTopic }] = await Promise.all([
  load('web/core/harness.mjs'),
  load('web/i18n/index.mjs'),
  load('web/i18n/learning.mjs'),
  load('web/skills/index.mjs'),
]);

function storage() {
  const data = new Map();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  };
}

function current(app) {
  const { activeId, sessions } = app.getState();
  return sessions.find(({ id }) => id === activeId);
}

function last(app) {
  return current(app).messages.at(-1);
}

async function start(skill, prompt) {
  const disk = storage();
  const app = createHarness({ storage: disk });
  assert.equal(app.setSkill(skill), true);
  assert.equal(await app.ask(prompt), true);
  if (current(app).stage === 'hint') assert.equal(await app.explain(), true);
  assert.equal(last(app).source, 'verified');
  return { app, disk };
}

function checkLocales(message, tokens = []) {
  for (const { id } of LOCALES) {
    const turn = learningTurn(message, id);
    assert.equal(turn.displayLocale, id, turn.text);
    assert.equal(turn.hasLegacyProse, false, id + ': ' + turn.text);
    for (const token of tokens) assert.ok(turn.text.includes(token), id + ': ' + turn.text);
  }
}

test('crossing time in a saved motion lesson uses the original interval and new cursor', async () => {
  const { app, disk } = await start('physics', 'Find the final position for constant velocity motion: x₀=9 m, v=−2 m/s, t=7 s.');
  const { id } = current(app);
  assert.equal(await app.ask('What about at t = 4 s on the same graph?'), true);
  assert.match(last(app).text, /4 s.*x=1 m/u);
  assert.equal(current(app).scene.cursor, 4);
  const resumed = createHarness({ storage: disk });
  assert.equal(current(resumed).id, id);
  assert.equal(await resumed.ask('At what time does the robot first pass x=0?'), true);
  assert.equal(resumed.getState().route, null);
  assert.deepEqual(current(resumed).scene, { kind: 'motion', origin: 9, velocity: -2, time: 7, cursor: 4.5 });
  assert.equal(current(resumed).sceneMessageId, last(resumed).id);
  assert.doesNotMatch(last(resumed).text, /x=1 m/u);
  checkLocales(last(resumed), ['x=0 m', '4.5 s']);
});

test('crossing rejects missing conditions and distinguishes unreachable or stationary targets', async () => {
  const { app } = await start('physics', 'Find the final position for constant velocity motion: x₀=7 m, v=−3 m/s, t=3 s.');
  assert.equal(await app.ask('When does it reach x=4 m?'), true);
  assert.equal(current(app).scene.cursor, 1);
  const anchored = current(app).sceneMessageId;
  assert.equal(await app.ask('When does it reach x=-8 m?'), true);
  checkLocales(last(app), ['t=3 s', 'x=-8 m']);
  assert.match(learningTurn(last(app), 'en').text, /does not reach/u);
  assert.equal(current(app).sceneMessageId, anchored);
  assert.equal(await app.ask('When does it reach x=?'), false);
  assert.equal(last(app).source, 'clarification');
  assert.equal(current(app).sceneMessageId, anchored);
  for (const { id } of LOCALES) assert.ok(coreText(last(app).text, {}, id).length > 20);
  const stationary = deriveLesson({
    skillId: 'physics', text: 'When does it reach x=4 m?',
    priorScene: { kind: 'motion', origin: 4, velocity: 0, time: 5 },
  });
  assert.equal(stationary.support, 'supported');
  assert.match(stationary.facts[0], /始终位于 x=4/u);
  assert.equal(stationary.scene, undefined);
});

test('scalar speed and duration determine distance while unsigned position still needs a direction', async () => {
  const { app } = await start('physics', 'A runner moves at a constant speed of 2.5 m/s for 12 s. What is the total distance traveled?');
  assert.equal(current(app).topicId, 'distance');
  assert.equal(current(app).scene, null);
  checkLocales(last(app), ['30 m', '12 s', '2.5 m/s']);
  const alternate = deriveLesson({ skillId: 'physics', text: 'A cyclist travels at 1.75 m/s for 8 seconds. How far did the cyclist travel?' });
  assert.equal(alternate.support, 'supported');
  assert.match(alternate.facts[0], /= 14 m。$/u);
  for (const text of [
    'A rover starts at 5 m and moves at a constant speed of 2.5 m/s for 12 s. East is positive. What is its final position?',
    'A runner moves at a constant speed of 2.5 m/s for 12 ms. What is the total distance traveled?',
    'A runner moves at a constant speed of 2.5 m/s for 12 s, then slows down. What is the total distance?',
  ]) {
    const uncertain = deriveLesson({ skillId: 'physics', text });
    assert.equal(uncertain.support, 'clarify', text);
    assert.deepEqual(uncertain.facts, []);
    assert.equal(uncertain.scene, undefined);
  }
});

test('a historical slope explanation uses the earlier attested calculation and retains the newer figure anchor', async () => {
  const { app, disk } = await start('math', 'Evaluate y=−3x+5 at x=−2.');
  assert.match(last(app).text, /y=11/u);
  assert.equal(await app.ask('Change the slope to 2.'), true);
  assert.match(last(app).text, /得 y=1。/u);
  const after = current(app);
  const resumed = createHarness({ storage: disk });
  assert.equal(await resumed.ask('Why didn’t the earlier negative slope mean a negative output?'), true);
  checkLocales(last(resumed), ['m=-3', 'x=-2', 'y=11']);
  assert.doesNotMatch(last(resumed).text, /y=1。/u);
  assert.equal(current(resumed).sceneMessageId, after.sceneMessageId);
  assert.notEqual(last(resumed).id, after.sceneMessageId);
  assert.deepEqual(current(resumed).scene, after.scene);
  const fresh = await start('math', 'Find y at x=-2 for y=2x+5.');
  assert.equal(await fresh.app.ask('Why did the earlier negative slope give a positive output?'), false);
  assert.equal(last(fresh.app).source, 'clarification');
});

test('localized scalar decimal forms update the same line and preserve raw learner notation', async () => {
  const variants = [
    ['en', 'Change the slope to -0.5, x=4.'],
    ['es', 'Cambia la pendiente a -0.5 en x=4.'],
    ['es', 'Cambia la pendiente a -0,5 en x=4.'],
    ['zh-Hans', '保持截距，把斜率改为 -0.5，x=4。'],
    ['zh-Hant', '保持截距，把斜率改為 -0.5，x=4。'],
    ['ja', '傾きを -0.5 に変えて、x=4 のときの y は？'],
    ['ko', 'x=4에서 기울기를 -0,5로 바꿔 줘.'],
  ];
  try {
    for (const [locale, text] of variants) {
      setLocale(locale);
      const { app } = await start('math', 'Find y at x=4 for y=2x+1.');
      const before = current(app);
      assert.equal(await app.ask(text), true, text);
      assert.equal(current(app).id, before.id);
      assert.equal(app.getState().route, null, text);
      assert.deepEqual(current(app).scene, { kind: 'line', m: -0.5, b: 1, focusX: 4 }, text);
      assert.equal(current(app).sceneMessageId, last(app).id);
      assert.equal(current(app).messages.findLast(({ role }) => role === 'user').text, text);
      checkLocales(last(app), ['y=-1']);
    }
  } finally {
    setLocale('en');
  }
});

test('decimal equations and focus values differ from tuple delimiters, and unsafe tails fail closed', () => {
  const equation = deriveLesson({ skillId: 'math', text: 'Calcula y cuando x=4 en y=2,5x+1.' });
  assert.equal(equation.support, 'supported');
  assert.equal(equation.scene.m, 2.5);
  assert.match(equation.facts.at(-1), /y=11。$/u);
  const position = deriveLesson({ skillId: 'math', text: 'Calcula y cuando x=1,5 en y=2x+1.' });
  assert.equal(position.scene.focusX, 1.5);
  assert.match(position.facts.at(-1), /y=4。$/u);
  const points = deriveLesson({ skillId: 'math', text: 'What is the slope through (1,5) and (3,9)?' });
  assert.deepEqual(points.scene, { kind: 'line', m: 2, b: 3 });
  for (const text of [
    'Find y at x=4 for y=2x+25%.',
    'Find y at x=4 for y=2x+25 %.',
    'Find y at x=4 for y=xπ+2.',
    'Find y at x=4 for y=x π+2.',
    'Find y at x=4 for y=x√2+1.',
    'Find y at x=4 for y=x ± 2.',
    'Find y at x=4 for y=2x!+1.',
    'Find y at x=4 for y=2x+1 k + 2.',
    'Find y at x=1,234 for y=2x+1.',
    'Find y at x=1, 5 for y=2x+1.',
    'Find y at x=1.2,5 for y=2x+1.',
    'Find y at x=25% for y=2x+1.',
    'Find y at x=4√2 for y=2x+1.',
    'Find the line through (1,5,4) and (3,9).',
  ]) {
    const uncertain = deriveLesson({ skillId: 'math', text });
    assert.equal(uncertain.support, 'clarify', text);
    assert.deepEqual(uncertain.facts, []);
    assert.equal(uncertain.scene, undefined);
  }
});

test('seedlings with variable lighting need a controlled comparison, and explicit parents retain genetics', async () => {
  const prompt = 'I want to compare bean seedlings grown with different amounts of light. What changes and what stays the same?';
  assert.equal(matchTopic('science', prompt), 'variables');
  const { app } = await start('science', prompt);
  assert.equal(current(app).topicId, 'variables');
  checkLocales(last(app));
  assert.match(learningTurn(last(app), 'en').text, /hours of light per day.*soil, water, and temperature/su);
  assert.equal(await app.ask('What if one group also gets more water?'), true);
  assert.match(last(app).text, /同时改变两个条件/u);
  const intensity = deriveLesson({ skillId: 'science', text: 'Compare bean plants under two light intensities. Which variable is changed?' });
  assert.match(intensity.facts[0], /光照强度.*时长/u);
  assert.equal(matchTopic('science', 'What fraction of Aa × aa offspring will show the recessive trait?'), 'genetics');
});

test('a causal question keeps the current verified evidence chart and distinguishes observation from cause', async () => {
  const { app } = await start('science', '数据：甲组=2，乙组=7，丙组=9。单位：株。哪组发芽最多？');
  const before = current(app);
  const prompt = '现在丙组发芽最多，能证明阳光是实验结果的原因吗？';
  assert.deepEqual(before.scene, { kind: 'evidence', labels: ['甲组', '乙组', '丙组'], values: [2, 7, 9], unit: '株' });
  assert.equal(await app.ask(prompt), true);
  assert.equal(current(app).topicId, 'evidence');
  assert.deepEqual(current(app).scene, before.scene);
  assert.equal(current(app).sceneVersion, before.sceneVersion);
  assert.equal(current(app).sceneMessageId, last(app).id);
  checkLocales(last(app), ['丙组', '9 株']);
  const english = learningTurn(last(app), 'en').text;
  assert.match(english, /readings alone cannot establish the cause/u);
  assert.match(english, /vary it alone.*repeat .*independent samples/u);
  const hans = learningTurn(last(app), 'zh-Hans').text;
  assert.match(hans, /仅凭这组读数还无法确定原因/u);
  assert.match(hans, /只改变它.*独立样本重复比较/u);

  assert.equal(await app.ask('把丙组改为 5。'), true);
  assert.equal(await app.ask('Can these numbers prove that sunlight caused the result?'), true);
  assert.deepEqual(current(app).scene, { ...before.scene, values: [2, 7, 5] });
  assert.match(learningTurn(last(app), 'en').text, /highest reading was 7 株 for 乙组/u);

  const noChart = deriveLesson({ skillId: 'science', text: prompt });
  assert.equal(noChart.support, 'clarify');
  assert.deepEqual(noChart.facts, []);
  assert.equal(noChart.scene, undefined);
});

test('balancing preserves formula subscripts and rejects incomplete or competing actual formulas', async () => {
  const { app } = await start('chemistry', 'Balance Al + O₂ → Al₂O₃.');
  const balanced = current(app).scene;
  assert.deepEqual(balanced.species.map(({ formula, coefficient }) => [formula, coefficient]), [['Al', 4], ['O2', 3], ['Al2O3', 2]]);
  assert.deepEqual(balanced.counts.map(({ reactant, product }) => [reactant, product]), [[4, 4], [6, 6]]);
  assert.equal(await app.ask('Can I change the subscript in O₂ instead of changing its coefficient to balance it?'), true);
  assert.equal(current(app).topicId, 'balance');
  assert.deepEqual(current(app).scene, balanced);
  checkLocales(last(app), ['Al₂O₃']);
  assert.match(learningTurn(last(app), 'en').text, /keep each formula and adjust only the coefficients/u);
  const anchored = current(app).sceneMessageId;
  for (const text of ['Balance Al + O? → Al₂O₃.', 'Balance Al + O₂ → Al₂O₃?₂.', 'Balance Al + O₂ → Al₂O₃ or AlO.']) {
    assert.equal(await app.ask(text), false, text);
    assert.equal(last(app).source, 'clarification');
    assert.equal(current(app).sceneMessageId, anchored);
    assert.deepEqual(current(app).scene, balanced);
  }
});

test('a natural one-slot edit binds to the saved line and checks stated invariants', async () => {
  const saved = storage();
  const app = createHarness({ storage: saved });
  app.setSkill('math');
  assert.equal(await app.ask('Calcula y cuando x=2 en y=3,5x-2.'), true);
  await app.explain();
  const original = current(app).problem;

  assert.equal(await app.ask('Sustituye x por 3,5, sin cambiar la fórmula.'), true);
  assert.deepEqual(current(app).scene, { kind: 'line', m: 3.5, b: -2, focusX: 3.5 });
  assert.equal(await app.ask('Reemplaza el intercepto por 1. ¿Cuánto vale y?'), true);
  assert.deepEqual(current(app).scene, { kind: 'line', m: 3.5, b: 1, focusX: 3.5 });
  assert.equal(await app.ask('Mantén la pendiente en 2,5 y cambia solo x a 4.'), false);
  assert.equal(await app.ask('Pon x en 4 y pon x en 5.'), false);
  assert.equal(await app.ask('Pon la pendiente en 7 sin cambiar la fórmula.'), false);
  assert.equal(await app.ask('Toma x igual a 2, x'), false);
  assert.deepEqual(current(app).scene, { kind: 'line', m: 3.5, b: 1, focusX: 3.5 });

  assert.equal(await app.ask('Mantén la pendiente en 3,5 y cambia solo x a 4.'), true);
  assert.equal(await app.ask('Use x equal to -3 on the same line.'), true);
  const reopened = current(createHarness({ storage: saved }));
  assert.deepEqual(reopened.problem, original);
  assert.deepEqual(reopened.scene, { kind: 'line', m: 3.5, b: 1, focusX: -3 });

  const resumed = createHarness({ storage: saved });
  assert.equal(await resumed.ask('Keep x at -3 and change the slope to 4. What is y at that same x?'), true);
  assert.equal(current(resumed).id, reopened.id);
  assert.deepEqual(current(resumed).scene, { kind: 'line', m: 4, b: 1, focusX: -3 });
  checkLocales(last(resumed), ['x=-3', 'y=-11']);
  assert.equal(await resumed.ask('New problem: find the value of y at x=2 for y=2x+3.'), true);
  assert.notEqual(current(resumed).id, reopened.id);
  const previous = resumed.getState().sessions.find(session => session.id === reopened.id);
  assert.deepEqual(previous.problem, original);
  assert.deepEqual(previous.scene, { kind: 'line', m: 4, b: 1, focusX: -3 });
});
