import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { coreText } from '../web/i18n/index.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';

function open(skill) {
  const saved = new Map();
  const storage = { getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) };
  const app = createHarness({ storage });
  app.setSkill(skill);
  return { app, reopen: () => createHarness({ storage }) };
}
const lesson = app => app.getState().sessions.find(session => session.id === app.getState().activeId);
const last = app => lesson(app).messages.at(-1);
const text = app => learningTurn(last(app), 'en').text;
const graph = app => {
  const { problem, id, teachingSteps, scene } = lesson(app);
  return { problem, id, teachingSteps, scene };
};
async function teach(app, question) {
  assert.equal(await app.ask(question), true, question);
  assert.equal(await app.explain(), true, question);
}

test('explicit provenance on atom totals reads the same original reaction after what-if, edits, and reopen', async () => {
  const { app, reopen } = open('chemistry');
  await teach(app, 'Balance Fe + O2 -> Fe2O3. Then imagine I change just the coefficient of O2 to 2. Would that still conserve atoms on each side?');
  assert.match(text(app), /6 on the left and 6 on the right[\s\S]*4 on the left and 6 on the right/u);
  const observed = graph(app);
  assert.equal(await app.ask('What were the original unedited atom totals for oxygen?'), true);
  assert.match(text(app), /Original equation · O atoms: 6 on the left and 6 on the right/u);
  assert.deepEqual(graph(reopen()), observed);
  assert.equal(await app.ask('What were the original atom counts for oxygen and fluorine?'), false);
  assert.notEqual(last(app).source, 'verified');
  assert.deepEqual(graph(reopen()), observed);
  await teach(app, 'How many hydrogen atoms are in 5 molecules of H2O?');
  assert.notEqual(lesson(app).id, observed.id);
});

test('short particle ordinals are read against saved material and do not create lessons under ambiguity', async () => {
  const { app, reopen } = open('japanese');
  await teach(app, '本文：「公園で写真を撮りました。電車で帰りました。」本文の「公園で」は何を表しますか？');
  const original = graph(app);
  assert.equal(await app.ask('最初の「で」'), true);
  assert.match(text(app), /公園で[\s\S]*(?:location|place|where)/iu);
  assert.deepEqual(graph(reopen()), original);
  assert.equal(await app.ask('最後の『で』は？'), true);
  assert.match(text(app), /電車で[\s\S]*(?:means|transport)/iu);
  assert.deepEqual(graph(reopen()), original);
  assert.equal(await app.ask('三つ目の「で」'), false);
  assert.notEqual(last(app).source, 'verified');
  assert.deepEqual(graph(reopen()), original);
  assert.equal(await app.ask('別の文章を読みます：本文：「駅で待ちました。雨だったので、バスで家に帰りました。」なぜバスで家に帰りましたか？'), true);
  assert.notEqual(lesson(app).id, original.id);
});

test('a paired denominator and stop-effect follow-up reads the last checked moving-only calculation', async () => {
  const { app, reopen } = open('physics');
  await teach(app, 'A cyclist travels 14 m in 7 s, stops for 5 s, then travels 10 m in 5 s. What was the average speed for the whole trip?');
  assert.equal(await app.ask('What is the average speed excluding the stop?'), true);
  assert.match(text(app), /24 m ÷ 12 s = 2 m\/s/u);
  const observed = graph(app);
  assert.equal(await app.ask('What time did you divide by, and how does the stop affect the average speed while moving?'), true);
  assert.match(text(app), /12 s[\s\S]*24 m ÷ 12 s = 2 m\/s/u);
  assert.doesNotMatch(text(app), /Still open/u);
  assert.equal(last(app).coverage?.status, 'covered');
  assert.deepEqual(graph(reopen()), observed);
  assert.equal(await app.ask('If the stop had lasted three times as long, what happens to the average speed while moving?'), true);
  assert.match(text(app), /24 m ÷ 12 s = 2 m\/s/u);
  assert.deepEqual(graph(reopen()), observed);
});

test('qualified language feedback checks same clauses with optional user meaning check', async () => {
  const { app } = open('english');
  const source = 'Rewrite “It was windy, so we tied the rope.” using “because”. Give me a hint first.';
  assert.equal(await app.ask(source), true);
  assert.equal(await app.ask('My attempt is: We tied the rope because it was windy. Did I keep the cause and the result the same?'), true);
  assert.match(text(app), /keeps the original cause and result/iu);
  assert.equal(lesson(app).problem.text, source);
  assert.equal(lesson(app).stage, 'hint');
});

test('an explicit Spanish probability ask stays on math and gets an actionable offline boundary', async () => {
  const { app } = open('math');
  assert.equal(await app.ask('En una bolsa hay seis fichas rojas y cuatro verdes. ¿Qué probabilidad hay de sacar dos verdes seguidas?'), false);
  const { error, route } = app.getState();
  assert.equal(route, null);
  assert.match(coreText(error, {}, 'es'), /fuera|sin conexión[\s\S]*probabilidad/iu);
});

