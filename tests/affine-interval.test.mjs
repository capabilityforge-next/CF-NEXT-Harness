import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { learningExercise, learningTurn } from '../web/i18n/learning.mjs';
import { patchScene, validateScene } from '../web/scene/schema.mjs';

function lab() {
  const local = new Map();
  const storage = { getItem: key => local.get(key) ?? null, setItem: (key, value) => local.set(key, value) };
  const reopen = () => createHarness({ storage });
  return { app: reopen(), reopen };
}
const active = app => app.getState().sessions.find(session => session.id === app.getState().activeId);
const latest = app => active(app).messages.at(-1);
const words = (app, locale = 'en') => learningTurn(latest(app), locale).text;

test('decreasing output range swaps open endpoints and rejects an excluded input', async () => {
  const { app, reopen } = lab();
  const problem = 'For f(x) = -2x+1 on (-2, 4], find the range. Is f(-2) defined?';
  assert.equal(await app.ask(problem), true);
  assert.doesNotMatch(words(app), /−7|undefined/u);
  assert.equal(await app.explain(), true);
  assert.equal(latest(app).source, 'verified');
  assert.deepEqual(latest(app).coverage, { status: 'covered', answered: 2, total: 2 });
  assert.match(words(app), /\[−7, 5\)[\s\S]*x = −2[\s\S]*undefined/u);
  const before = active(app);
  assert.deepEqual(before.scene, { kind: 'line-interval', m: -2, b: 1, low: -2, high: 4, left: false, right: true });
  assert.equal(patchScene(before.scene, { high: 6 }), null);
  assert.equal(validateScene({ ...before.scene, high: -3 }), null);
  const resumed = reopen();
  assert.equal(await resumed.ask('Give f(4). What is the maximum?'), true);
  assert.match(words(resumed), /f\(4\) = −7[\s\S]*no maximum/u);
  assert.equal(active(resumed).id, before.id);
  assert.deepEqual(active(resumed).scene, before.scene);
  assert.deepEqual(active(resumed).problem, before.problem);
});

test('separate inequalities and a constant rule both honor excluded endpoints', async () => {
  const { app } = lab();
  await app.ask('Given g(x)=3x-2, x>=-1 and x<5, find the range and maximum.');
  assert.equal(await app.explain(), true);
  assert.match(words(app), /\[−5, 13\)[\s\S]*no maximum/u);
  const prior = active(app);
  await app.ask('Let f(x)=4 for 0<x<2. Find the range.');
  assert.equal(await app.explain(), true);
  assert.match(words(app), /\{4\}/u);
  assert.notEqual(active(app).id, prior.id);
  assert.equal(active(app).scene.m, 0);
  for (const [question, pattern] of [['Evaluate f(1).', /f\(1\) = 4/u], ['Is f(2) defined?', /undefined/u]]) {
    await app.ask(question);
    assert.match(words(app), pattern);
  }
});

test('a finite numeric interval check uses the same exact decimal boundaries in six languages', async () => {
  const { app } = lab();
  await app.ask('Let y = 0.3x + 0.07 with x∈[0.3, 0.5). Find the range and the minimum.');
  await app.explain();
  for (const locale of ['en', 'es', 'zh-Hans', 'zh-Hant', 'ja', 'ko']) {
    const turn = learningTurn(latest(app), locale);
    assert.match(turn.text, /\[0.16, 0.22\)/u, locale);
    assert.ok(turn.parts.every(part => part.lang === locale), locale);
  }
  await app.ask('Find y at x=0.4.');
  assert.match(words(app), /y = 0.19/u);
  assert.equal(latest(app).source, 'verified');
});

test('previously withheld explicit finite intervals now use the right domain', async () => {
  for (const [question, pattern, low, high] of [
    ['Use y = 3x + 2 only for 4 ≤ x ≤ 9. Find y when x=2.', /outside the allowed inputs \[4, 9\]/u, 4, 9],
    ['一次函数 y=3x−2 只在 x∈[4,8] 定义，求 x=5 时的 y。', /y = 13/u, 4, 8],
    ['Use y=4x+5 on the interval [1,3]. Find y when x=5.', /outside the allowed inputs \[1, 3\]/u, 1, 3],
  ]) {
    const { app } = lab();
    assert.equal(await app.ask(question), true, question);
    assert.equal(await app.explain(), true, question);
    assert.match(words(app), pattern, question);
    assert.equal(latest(app).source, 'verified', question);
    assert.equal(active(app).scene.kind, 'line-interval', question);
    assert.equal(active(app).scene.low, low, question);
    assert.equal(active(app).scene.high, high, question);
  }
});

test('bad bound syntax, alternate branches, and a proposed range never become checked input intervals', async () => {
  for (const question of [
    'For y=2x+1 with x>=0 or x<5, find the range.',
    'Given f(x)=2x+1 on [0, 3] and x != 2, find the range.',
    'Given f(x)=3x where 0 ≤ x < 4%, find the range.',
    'For f(x)=2x+1, is [1, 7] the range?',
    'For f(x)=2x+1 with x≤5, find the range.',
  ]) {
    const { app } = lab();
    assert.equal(await app.ask(question), false, question);
    assert.equal(latest(app).source, 'clarification', question);
    assert.equal(active(app).scene, null, question);
    assert.match(words(app), /finite x-endpoints/u, question);
    assert.equal(active(app).problem.text, question);
  }
});

test('use the stated portion of a task without silently covering a separate unresolved request', async () => {
  const { app } = lab();
  await app.ask('Find the domain and range given x in [-3, 7).');
  assert.equal(await app.explain(), true);
  assert.match(words(app), /\[−3, 7\)[\s\S]*linear rule/u);
  assert.deepEqual(latest(app).coverage, { status: 'partial', answered: 1, total: 2 });
  assert.notEqual(latest(app).source, 'verified');
  assert.equal(active(app).scene, null);

  app.newSession('math');
  await app.ask('Let f(x)=2x+1 on [1,5). What is f(2)? Then find the inverse.');
  assert.equal(await app.explain(), true);
  assert.match(words(app), /f\(2\) = 5[\s\S]*Specify the quantity/u);
  assert.deepEqual(latest(app).coverage, { status: 'partial', answered: 1, total: 2 });
  const before = active(app);
  await app.ask('If we open both endpoints, what is the range?');
  assert.notEqual(latest(app).source, 'verified');
  assert.deepEqual(active(app).problem, before.problem);
  assert.deepEqual(active(app).scene, before.scene);
});

test('the next generated interval problem grades an independent answer and survives offline reopen', async () => {
  const { app, reopen } = lab();
  await app.ask('For f(x)=5x+1 on (0, 4], calculate the range.');
  await app.explain();
  assert.equal(app.startPractice(), true);
  const exercise = active(app).exercise;
  assert.match(exercise.id, /^math:linear:interval:/u);
  assert.equal(exercise.feedback, null);
  for (const locale of ['en', 'es', 'zh-Hans', 'zh-Hant', 'ja', 'ko']) {
    const display = learningExercise(exercise, locale);
    assert.equal(display.promptLocale, locale);
    assert.match(display.prompt, /f\(x\)[\s\S]*x ∈/u);
  }
  const [m, b, low, high] = exercise.id.split(':').at(-1).split(',').map(Number);
  const value = m * (m < 0 ? low : high) + b;
  const cold = reopen();
  assert.equal(active(cold).exercise.id, exercise.id);
  const result = cold.submitPractice(String(value));
  assert.equal(result.correct, true);
  assert.equal(result.independent, true);
  assert.match(result.feedback, /正确/u);
  assert.match(learningExercise(active(cold).exercise, 'en').feedback, /included endpoint/u);
});

test('a full confirmed correction resolves conflicting interval assertions without replacing the source', async () => {
  const { app, reopen } = lab();
  const original = 'Given g(x) = -3x + 4 with -2 < x ≤ 5. The left endpoint is included. Find the range.';
  assert.equal(await app.ask(original), false);
  assert.match(words(app), /finite x-endpoints/u);
  const before = active(app);
  assert.equal(before.scene, null);
  assert.equal(before.problem.text, original);
  assert.equal(await app.ask('Correction: I confirm the domain is [-2, 5]. Find the range.'), true);
  assert.equal(latest(app).source, 'verified');
  assert.match(words(app), /confirmed domain \[−2, 5\][\s\S]*\[−11, 10\]/u);
  assert.deepEqual(active(app).scene, { kind: 'line-interval', m: -3, b: 4, low: -2, high: 5, left: true, right: true });
  const cold = reopen();
  assert.equal(active(cold).id, before.id);
  assert.deepEqual(active(cold).problem, before.problem);
  assert.equal(await cold.ask('Is g(-2) defined?'), true);
  assert.match(words(cold), /g\(−2\) = 10/u);
  assert.equal(await cold.ask('What was the original range?'), false);
  assert.equal(latest(cold).source, 'clarification');
  assert.equal(active(cold).scene.left, true);
});

test('only a positively confirmed current interval can change the same drawing', async () => {
  const { app, reopen } = lab();
  const original = 'For f(x)=2x+1 on (-3,4], what is the range?';
  await app.ask(original);
  await app.explain();
  const initial = active(app);
  for (const question of [
    'Do not use the domain [-3, 4]. What is its range?',
    'What if it is on the domain [-3, 4]? What is its range?',
    'Use the domain [-3, 4] or x < 5. Find the range.',
    'Use the domain [-3, 4. Find the range.',
    'Use the domain [-3, 4]. Wait, don’t use that interval. What is the range?',
  ]) {
    assert.equal(await app.ask(question), false, question);
    assert.equal(latest(app).source, 'clarification', question);
    assert.deepEqual(active(app).scene, initial.scene, question);
    assert.deepEqual(active(app).problem, initial.problem, question);
  }
  assert.equal(await app.ask('Use the domain [-3, 4]. Find the range.'), true);
  assert.match(words(app), /Output range · \[−5, 9\]/u);
  const revised = active(app);
  assert.equal(revised.id, initial.id);
  assert.deepEqual(revised.problem, initial.problem);
  assert.equal(revised.scene.left, true);
  const cold = reopen();
  await cold.ask('What was the original range?');
  assert.match(words(cold), /Output range · \(−5, 9\]/u);
  assert.deepEqual(active(cold).scene, revised.scene);
  await cold.ask('What is the current range?');
  assert.match(words(cold), /Output range · \[−5, 9\]/u);
  assert.equal(await cold.ask('I confirm [-2.5, 4] is the domain. Find the range.'), true);
  assert.equal(active(cold).scene.low, -2.5);
  assert.match(words(cold), /Output range · \[−4, 9\]/u);
});

test('contradictory membership cannot be verified by reporting a single cached endpoint', async () => {
  const { app, reopen } = lab();
  const original = 'Given h(x) = -2x + 4 on [-1, 2), find its range.';
  await app.ask(original);
  await app.explain();
  const before = active(app);
  for (const prompt of [
    'The chart seems to include x=-1, but the caption excludes it. Can these both describe the same domain?',
    'At x=-1, one line says it is excluded and another says it is included. Can both be true?',
    'Can the intervals [-1, 2) and (-1, 2) both be its domain?',
  ]) {
    assert.equal(await app.ask(prompt), false, prompt);
    assert.equal(latest(app).source, 'clarification', prompt);
    assert.match(words(app), /cannot be both included and excluded/u);
    assert.doesNotMatch(words(app), /h\(−1\) = 6/u);
    assert.deepEqual(active(app).scene, before.scene);
    assert.deepEqual(active(app).problem, before.problem);
  }
  const cold = reopen();
  assert.equal(active(cold).id, before.id);
  assert.deepEqual(active(cold).scene, before.scene);
  assert.equal(await cold.ask('Is x=-1 included or excluded in the domain?'), true);
  assert.equal(latest(cold).source, 'verified');
  assert.match(words(cold), /x = −1 belongs/u);
  assert.equal(await cold.ask('Is h(2) defined?'), true);
  assert.match(words(cold), /undefined/u);
});
