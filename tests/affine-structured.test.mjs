import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';
import { readAffineExpression } from '../web/skills/affine-expression.mjs';

function lab() {
  const saved = new Map();
  const storage = { getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) };
  const reopen = () => createHarness({ storage });
  return { app: reopen(), reopen };
}
const active = app => app.getState().sessions.find(session => session.id === app.getState().activeId);
const last = app => active(app).messages.at(-1);
const words = (app, language = 'en') => learningTurn(last(app), language).text;

test('the bounded parser consumes a whole expression using exact affine arithmetic', () => {
  for (const [raw, result] of [
    [' 7 - (3/2)x ', { m: -1.5, b: 7 }],
    ['4 + 2(x-3)', { m: 2, b: -2 }],
    [' -(x - 3) + (4x+2) / 2', { m: 1, b: 4 }],
    ['(5x - 7) ÷ (-2)', { m: -2.5, b: 3.5 }],
    ['0.000001 + x/4', { m: .25, b: .000001 }],
    ['4,5 - 2,5x ', { m: -2.5, b: 4.5 }],
  ]) assert.deepEqual(readAffineExpression(raw).line, result, raw);
  for (const invalid of ['1/2x', 'x*x', 'x/(x+2)', '(x+1)^2', '2x+25%', 'xπ+2', 'x/0', '2x+4..5', 'x+4garbage']) {
    assert.equal(readAffineExpression(invalid).line, null, invalid);
  }
});

test('a nonstandard letter and constant-first equation keep the same source and graph', async () => {
  const { app, reopen } = lab();
  const original = 'Let p(x)=9 - (x+2)/2 for -2 < x ≤ 4. Find the range and evaluate p(4).';
  assert.equal(await app.ask(original), true);
  assert.doesNotMatch(words(app), /\[6, 9\)/u);
  assert.equal(await app.explain(), true);
  assert.deepEqual(last(app).coverage, { status: 'covered', answered: 2, total: 2 });
  assert.match(words(app), /\[6, 9\)[\s\S]*p\(4\) = 6/u);
  const before = active(app);
  assert.deepEqual(before.scene, { kind: 'line-interval', m: -.5, b: 8, low: -2, high: 4, left: false, right: true });
  const cold = reopen();
  assert.equal(await cold.ask('Is p(-2) defined?'), true);
  assert.match(words(cold), /undefined/u);
  assert.equal(await cold.ask('Evaluate f(4).'), false);
  assert.notEqual(last(cold).source, 'verified');
  assert.equal(active(cold).id, before.id);
  assert.equal(active(cold).problem.text, original);
  assert.deepEqual(active(cold).scene, before.scene);
});

test('natural positive endpoint, contrast and spoken-bounds corrections are versioned and reversible', async () => {
  const { app, reopen } = lab();
  const original = 'For k(x) = 2 - 3(x - 1) on (-2, 4], find the range.';
  await app.ask(original);
  await app.explain();
  const initial = active(app);
  assert.match(words(app), /\[−7, 11\)/u);
  assert.equal(await app.ask('I rechecked the worksheet. The left endpoint is included. Find the range.'), true);
  assert.match(words(app), /confirmed domain \[−2, 4\][\s\S]*\[−7, 11\]/u);
  assert.equal(await app.ask('I looked again: the correct domain is [-2, 4), not [-2, 4]. Tell me the current range.'), true);
  assert.match(words(app), /confirmed domain \[−2, 4\)[\s\S]*\(−7, 11\]/u);
  assert.equal(await app.ask('After rechecking: x ranges from -1 through 3, both included. Find the range.'), true);
  assert.match(words(app), /confirmed domain \[−1, 3\][\s\S]*\[−4, 8\]/u);
  const edited = active(app);
  assert.deepEqual(edited.problem, initial.problem);
  assert.equal(edited.id, initial.id);
  const cold = reopen();
  assert.equal(await cold.ask('What was the original range?'), true);
  assert.match(words(cold), /\[−7, 11\)/u);
  assert.deepEqual(active(cold).scene, edited.scene);
  assert.equal(await cold.ask('What is the current range?'), true);
  assert.match(words(cold), /\[−4, 8\]/u);
});

test('an explicit rule correction changes the same model and leaves the original rule available', async () => {
  const { app, reopen } = lab();
  const original = 'Let r(x)=9 - (x+2)/2 for -2 < x ≤ 4. Find the range.';
  await app.ask(original);
  await app.explain();
  const before = active(app);
  assert.equal(await app.ask('Correction: the same rule is r(x) = 3 - 2(x-1). Show the rule and find the range.'), true);
  assert.match(words(app), /confirmed rule r\(x\) = 3 - 2\(x-1\)[\s\S]*\[−3, 9\)/u);
  const revised = active(app);
  assert.equal(revised.id, before.id);
  assert.deepEqual(revised.problem, before.problem);
  assert.deepEqual(revised.scene, { ...before.scene, m: -2, b: 5 });
  const cold = reopen();
  assert.equal(await cold.ask('What were the original rule and range?'), true);
  assert.match(words(cold), /r\(x\)=9 - \(x\+2\)\/2[\s\S]*\[6, 9\)/u);
  assert.deepEqual(active(cold).scene, revised.scene);
  assert.equal(await cold.ask('What are the current rule and range?'), true);
  assert.match(words(cold), /r\(x\) = 3 - 2\(x-1\)[\s\S]*\[−3, 9\)/u);
  assert.deepEqual(active(cold).scene, revised.scene);
});

test('conditional, mismatched and partial corrections leave the source and the last verified scene stable', async () => {
  const { app } = lab();
  await app.ask('For f(x) = 5 - 2x on [-1,2), find the range.');
  await app.explain();
  const before = active(app);
  for (const prompt of [
    'Correction: the rule is g(x) = 3(x+1). Find the range.',
    'Correction: the rule is f(x) = (x+1)/(x-2). Find the range.',
    'I checked the graph. The correct domain is [-1, 2], not [-4, 0]. Find the range.',
    'I rechecked the worksheet. Both endpoints are included, but do not update the domain. Find the range.',
    'If the domain were [-1, 2], what would the range be?',
    'Use the domain [-1, 2]. I might be wrong. Find the range.',
  ]) {
    assert.equal(await app.ask(prompt), false, prompt);
    assert.equal(last(app).source, 'clarification', prompt);
    assert.deepEqual(active(app).scene, before.scene, prompt);
    assert.deepEqual(active(app).problem, before.problem, prompt);
    assert.equal(active(app).id, before.id, prompt);
  }
});

test('a correction requested as a hint waits to write the changed scene until the explanation', async () => {
  const { app } = lab();
  await app.ask('For f(x)=2(x+1) on [-2,4), find the range.');
  await app.explain();
  const before = active(app);
  assert.equal(await app.ask('Correction: the rule is f(x) = 2 - 3x. Find the range. Just give me a hint.'), true);
  assert.equal(last(app).phase, 'hint');
  assert.deepEqual(active(app).scene, before.scene);
  assert.doesNotMatch(words(app), /2 - 3x|−10|8\]/u);
  assert.equal(await app.explain(), true);
  assert.deepEqual(active(app).scene, { ...before.scene, m: -3, b: 2 });
  assert.match(words(app), /\(−10, 8\]/u);
});

test('a request for attainable outputs and the method proves both from the same endpoint values', async () => {
  const { app } = lab();
  const original = 'For w(x)=13-(x+1)/2 on [-1, 5), what values can w take? Explain how the endpoint marks determine which limits are reached.';
  await app.ask(original);
  await app.explain();
  assert.deepEqual(last(app).coverage, { status: 'covered', answered: 2, total: 2 });
  assert.match(words(app), /Output range · \(10, 13\][\s\S]*x = −1 gives y = 13[\s\S]*x = 5 gives y = 10/u);
  assert.equal(active(app).problem.text, original);
  const before = active(app);
  await app.ask('Give the range and the inverse of that function.');
  assert.equal(last(app).source, 'lesson');
  assert.deepEqual(last(app).coverage, { status: 'partial', answered: 1, total: 2 });
  assert.deepEqual(active(app).scene, before.scene);
});

test('an interrogative equation or proposed answer never replaces an unresolved user problem', async () => {
  const { app, reopen } = lab();
  const original = 'Take q(x)=7-3(x-4) and sketch the graph.';
  await app.ask(original);
  const before = active(app);
  assert.equal(before.scene, null);
  for (const prompt of [
    'Does the graph have y = 4 on [-3, 5] and an intercept of 2?',
    'I think y = 7 on [-2, 3] and the intercept is 2. Is this correct?',
  ]) {
    assert.equal(await app.ask(prompt), false);
    assert.equal(last(app).source, 'clarification');
    assert.match(words(app), /claims to check/u);
    assert.equal(active(app).id, before.id);
    assert.deepEqual(active(app).problem, before.problem);
    assert.equal(active(app).scene, null);
  }
  const cold = reopen();
  assert.equal(active(cold).id, before.id);
  assert.deepEqual(active(cold).problem, before.problem);
  assert.equal(active(cold).scene, null);
  await cold.ask('Given y = 3 on [-2, 3], find the range.');
  await cold.explain();
  assert.match(words(cold), /\{3\}/u);
  assert.notEqual(active(cold).id, before.id);
  assert.equal(cold.getState().sessions.find(session => session.id === before.id).problem.text, original);
});
