import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { learningExercise, learningTurn } from '../web/i18n/learning.mjs';

const locales = ['en', 'es', 'zh-Hans', 'zh-Hant', 'ja', 'ko'];
const active = app => app.getState().sessions.find(({ id }) => id === app.getState().activeId);
const last = app => active(app).messages.at(-1);
const read = (app, locale = 'en') => learningTurn(last(app), locale);
const anchor = app => {
  const { id, problem, scene, sceneVersion, topicId, teachingSteps } = active(app);
  return { id, problem, scene, sceneVersion, topicId, teachingSteps };
};

function workbook(skill, level) {
  const data = new Map();
  const storage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) };
  const reopen = () => createHarness({ storage });
  const app = reopen();
  app.setSkill(skill);
  if (level) app.setProfile(skill, { level });
  return { app, reopen };
}

async function teach(app, text) {
  assert.equal(await app.ask(text), true, text);
  assert.equal(await app.explain(), true, text);
  return anchor(app);
}

function showsOwnSource(app, sourceLocale, expected) {
  for (const locale of locales) {
    const parts = read(app, locale).parts;
    assert.ok(parts.some(({ text, lang, runs }) => lang === sourceLocale && expected.test(text) ||
      runs?.some(run => run.lang === sourceLocale && expected.test(run.text))), locale);
  }
}

test('English clock equivalents bind a pronoun to its one saved actor and retain the exact line', async () => {
  const { app, reopen } = workbook('english', 'A1');
  const start = await teach(app, 'Milo arrived at midnight.\nWhen did Milo arrive?');
  const cold = reopen();
  assert.equal(await cold.ask('Does “He got there at 12 a.m.” mean the same thing?'), true);
  assert.equal(last(cold).source, 'lesson');
  assert.match(read(cold).text, /same meaning/u);
  showsOwnSource(cold, 'en', /Milo arrived at midnight/u);
  assert.equal(await cold.ask('Can I answer “He got there at midday”?'), true);
  assert.equal(last(cold).source, 'lesson');
  assert.match(read(cold).text, /different times/u);
  assert.equal(await cold.ask('Can I answer “He got there after midnight”?'), false);
  assert.equal(last(cold).source, 'clarification');
  assert.deepEqual(anchor(reopen()), start);
});

test('English low-overlap cause feedback evaluates the stated cause without grading an extra detail', async () => {
  const { app, reopen } = workbook('english', 'A2');
  const start = await teach(app, 'Read: “Ada took the subway because the shuttle service was suspended.” Why did Ada take the subway?');
  assert.equal(await app.ask('Can I say “She took the subway because the shuttle wasn’t running”?'), true);
  assert.equal(last(app).source, 'lesson');
  assert.match(read(app).text, /same meaning.*shuttle service was suspended/su);
  const cold = reopen();
  for (const proposal of [
    'Can I say “She took the subway because the bus wasn’t running”?',
    'Can I say “The shuttle stopped running because the driver was late”?',
    'Can I say “The shuttle wasn’t running” or “The subway was closed”?',
  ]) {
    assert.equal(await cold.ask(proposal), false, proposal);
    assert.equal(last(cold).source, 'clarification', proposal);
    assert.match(read(cold).text, /Which part|Who or what/u);
    showsOwnSource(cold, 'en', /Ada took the subway/u);
    assert.deepEqual(anchor(cold), start);
  }
  assert.ok(await cold.ask('New passage: Lian arrived at noon. Where did Lian arrive?'));
  assert.notEqual(active(cold).id, start.id);
});

test('English declines to select a pronoun in a multi-person passage until the learner names it', async () => {
  const { app } = workbook('english', 'B1');
  const start = await teach(app, 'Passage: Eva arrived at dawn. Paz arrived at noon.\nWhen did Paz arrive?');
  assert.equal(await app.ask('Would this work: “She got there at midday”?'), false);
  assert.equal(last(app).source, 'clarification');
  assert.match(read(app).text, /Who or what does your wording refer to/u);
  assert.equal(await app.ask('Can I say “Paz got there at midday”?'), true);
  assert.match(read(app).text, /same meaning/u);
  assert.deepEqual(anchor(app), start);
});

test('Japanese N5 reading distinguishes a place, a destination and an ambiguous particle on the same page', async () => {
  const { app, reopen } = workbook('japanese', 'N5');
  const start = await teach(app, '本文：優は食堂で昼ご飯を食べました。次に、優は学校に行きました。\n最初の文の「で」は何を表しますか？');
  const cold = reopen();
  assert.ok(await cold.ask('「で」によって、どこで行われたかがわかりますか？'));
  assert.match(read(cold).text, /食堂で.*where the action/su);
  assert.ok(await cold.ask('「で」と「に」はどう違いますか？'));
  assert.match(read(cold).text, /食堂で.*学校に.*destination/su);
  showsOwnSource(cold, 'ja', /優は学校に行きました/u);
  assert.deepEqual(anchor(reopen()), start);
  const two = workbook('japanese', 'N5').app;
  const other = await teach(two, '本文：美穂は体育館で運動しました。次に、バスで帰りました。\n最初の文の「で」は何を表しますか？');
  assert.equal(await two.ask('「で」は何を表しますか？'), false);
  assert.match(read(two).text, /Which occurrence/u);
  assert.equal(last(two).source, 'clarification');
  assert.deepEqual(anchor(two), other);
});

test('Japanese N4 ties the reason marker to the recorded event and leaves a goal open', async () => {
  const { app, reopen } = workbook('japanese', 'N4');
  const start = await teach(app, '本文：風が強かったため、紗季は外で走りませんでした。\n紗季はなぜ外で走りませんでしたか？');
  const cold = reopen();
  assert.ok(await cold.ask('「ため」はその理由をどう示すのですか？'));
  assert.match(read(cold).text, /風が強かったため.*reason.*紗季は外で走りませんでした/su);
  showsOwnSource(cold, 'ja', /風が強かったため/u);
  assert.deepEqual(anchor(cold), start);
  const goal = workbook('japanese', 'N4').app;
  assert.equal(await goal.ask('本文：試験に合格するために、私たちは毎日勉強しました。\n「ために」は理由ですか？'), false);
  assert.equal(last(goal).source, 'clarification');
});

test('a complete chemistry trial keeps all its counts and its own pending side through cold reopen', async () => {
  const { app, reopen } = workbook('chemistry');
  const start = await teach(app, 'Balance N2 + H2 → NH3.');
  assert.ok(await app.ask('My attempt: N2 + 2H2 → 2NH3. Would that make the two sides even?'));
  assert.equal(last(app).source, 'lesson');
  assert.match(read(app).text, /H.*4 on the left and 6 on the right/su);
  assert.match(last(app).balanceTrial.equation, /N₂ \+ 2 H₂ → 2 NH₃/u);
  assert.deepEqual(last(app).balanceTrial.totals, [{ element: 'N', left: 2, right: 2 }, { element: 'H', left: 4, right: 6 }]);
  assert.equal(await app.ask('How many hydrogen atoms are on the product side?'), false);
  assert.match(read(app).text, /Which equation should I use/u);
  assert.equal(await app.ask('Could you walk through the count for hydrogen in my version?'), false);
  assert.match(read(app).text, /Which side of your attempt/u);
  const cold = reopen();
  assert.ok(await cold.ask('I mean the reactants.'));
  assert.match(read(cold).text, /Reactants · H: 2×2=4 atoms.*Your attempt/su);
  assert.equal(last(cold).source, 'lesson');
  assert.deepEqual(anchor(cold), start);
  assert.equal(await cold.ask('My attempt is N2 + 1..5H2 → 2NH3. Would that balance?'), false);
  assert.equal(await cold.ask('What is the hydrogen tally in my version, on the reactants?'), false);
  assert.equal(last(cold).source, 'clarification');
  assert.match(read(cold).text, /Which equation did you try/u);
  assert.deepEqual(anchor(reopen()), start);
});

test('natural count requests stay on the balance lesson, and a complete trial that changes formulas gets specific guidance', async () => {
  const { app, reopen } = workbook('chemistry');
  const start = await teach(app, 'Balance Fe + O2 → Fe2O3.');
  for (const ask of [
    'Can you break down the oxygen tally for me?',
    'Where did that number of O come from?',
    '¿Puedes explicar el recuento de oxígeno?',
  ]) {
    assert.equal(await app.ask(ask), false, ask);
    assert.equal(last(app).source, 'clarification', ask);
    assert.match(read(app).text, /Which side/u, ask);
    assert.deepEqual(anchor(app), start);
  }
  const cold = reopen();
  assert.ok(await cold.ask('En los productos.'));
  assert.equal(last(cold).source, 'verified');
  assert.match(read(cold).text, /Products · O: 2×3=6 atoms/u);
  assert.equal(await cold.ask('I wrote 2Fe + O2 → FeO. Will that balance?'), false);
  assert.match(read(cold).text, /FeO.*Fe₂O₃.*formula/su);
  assert.deepEqual(anchor(cold), start);
  assert.ok(await cold.ask('New question: How many hydrogen atoms are in 5 molecules of H2O?'));
  assert.notEqual(active(cold).id, start.id);
});

test('the first practice miss can teach the next step in all languages without giving away numeric answers', async () => {
  for (const [skill, topic, prompt] of [
    ['math', 'linear', /compare.*x and y|divide/iu],
    ['physics', 'distance', /(?:clock|length|stop|leg)/iu],
    ['chemistry', 'balance', /pick one kind of atom/iu],
    ['science', 'evidence', /recorded values/iu],
    ['english', 'reading', /question.*phrase.*supports/iu],
    ['japanese', 'particles', /find the verb.*role/iu],
  ]) {
    const { app, reopen } = workbook(skill);
    assert.ok(app.startPractice(topic), skill);
    const exercise = active(app).exercise;
    assert.equal(exercise.feedback, null, skill);
    assert.deepEqual(app.submitPractice('99999').independent, true, skill);
    const after = active(reopen()).exercise;
    assert.equal(after.status, 'retry', skill);
    assert.equal(after.hintUsed, false, skill);
    for (const locale of locales) {
      const display = learningExercise(after, locale);
      assert.equal(display.feedbackLocale, locale, skill + '/' + locale);
      assert.equal(display.retryGuided, true, skill + '/' + locale);
      if (locale === 'en') assert.match(display.feedback, prompt, skill);
      if (skill === 'math' && locale === 'en') assert.doesNotMatch(display.feedback, /\d/u, skill + '/' + locale);
    }
  }
});
