import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';

function workbook(subject) {
  const entries = new Map();
  const storage = { getItem: key => entries.get(key), setItem: (key, value) => entries.set(key, value) };
  const open = () => createHarness({ storage });
  const app = open();
  app.setSkill(subject);
  return { app, open };
}
const active = app => {
  const { activeId, sessions } = app.getState();
  return sessions.find(({ id }) => id === activeId);
};
const latest = app => active(app).messages.at(-1);
const read = app => learningTurn(latest(app), 'en').text;
const anchor = app => {
  const { id, problem, scene, sceneVersion, topicId } = active(app);
  return { id, problem, scene, sceneVersion, topicId };
};

async function teach(app, material) {
  assert.equal(await app.ask(material), true);
  assert.equal(await app.explain(), true);
  return anchor(app);
}

test('an English causal paraphrase keeps the recorded qualifier and compares the direction', async () => {
  const { app, open } = workbook('english');
  const origin = await teach(app, 'Passage: Imani took the bus because the library was closed until noon.\nWhy did Imani take the bus?');
  for (const paraphrase of [
    'Could I say “She took the bus because the library was shut until noon”?',
    'Can I say “Imani took the bus because the library was shut until noon”?',
    'Does “Because the library was shut until noon, she took the bus” mean the same thing?',
  ]) {
    assert.equal(await app.ask(paraphrase), true, paraphrase);
    assert.equal(latest(app).source, 'lesson');
    assert.match(read(app), /same meaning.*the library was closed until noon/su);
    assert.deepEqual(anchor(app), origin);
  }
  const cold = open();
  assert.equal(await cold.ask('Does “She took the bus, so the library was shut until noon” mean the same thing?'), true);
  assert.match(read(cold), /reverses the cause.*library was closed until noon/su);
  assert.equal(latest(cold).source, 'lesson');
  for (const change of ['after noon', 'until midnight', 'permanently']) {
    assert.equal(await cold.ask('Can I say “She took the bus because the library was shut ' + change + '”?'), false);
    assert.equal(latest(cold).source, 'clarification');
  }
  assert.deepEqual(anchor(open()), origin);
});

test('a full attempt admits a scoped explanation, then resumes the side and original equation separately', async () => {
  const { app, open } = workbook('chemistry');
  const origin = await teach(app, 'Balance N2 + H2 → NH3.');
  assert.ok(await app.ask('The skeleton is the same, and I got N2 + 2H2 → 2NH3. Will this add up on both sides? Which element should I check first?'));
  assert.match(read(app), /H.*4 on the left and 6 on the right/su);
  assert.equal(latest(app).source, 'lesson');
  assert.equal(await app.ask('Could you take me through the hydrogen tally in my attempt?'), false);
  assert.match(read(app), /Which side of your attempt/u);
  const cold = open();
  assert.equal(await cold.ask('Reactants.'), true);
  assert.match(read(cold), /Reactants · H: 2×2=4 atoms.*Your attempt/su);
  assert.equal(latest(cold).source, 'lesson');
  assert.ok(await cold.ask('Show the actual equation.'));
  assert.match(read(cold), /Equation on the current diagram.*N₂ \+ 3 H₂ → 2 NH₃/su);
  assert.equal(await cold.ask('Could you go over the hydrogen count from my lecture slide?'), false);
  assert.equal(latest(cold).source, 'clarification');
  assert.doesNotMatch(read(cold), /2×2=4|3×2=6/u);
  assert.deepEqual(anchor(open()), origin);
});

test('typed hypothetical numerator and denominator share one group and do not change its measured bar chart', async () => {
  const { app, open } = workbook('science');
  const origin = await teach(app, 'Observed: Cedar had 9 sprouts out of 15 seeds; Birch had 8 sprouts out of 10 seeds. Which group has the larger observed proportion?');
  for (const reason of ['Cedar 的数量较多，所以 Cedar 的比例较高。', 'Cedar recorded more sprouts, so Cedar had the higher proportion.']) {
    assert.ok(await app.ask(reason));
    assert.equal(latest(app).source, 'lesson');
    assert.match(read(app), /Cedar · 9 \/ 15 = 60%.*Birch · 8 \/ 10 = 80%/su);
  }
  assert.ok(await app.ask('Suppose Cedar’s numerator were seven and its denominator were eight. Which proportion would be higher?'));
  assert.equal(latest(app).source, 'lesson');
  assert.match(read(app), /Cedar · 7 \/ 8 = 87\.5%.*Birch · 8 \/ 10 = 80%.*Higher rate under this assumption: Cedar/su);
  assert.doesNotMatch(read(app), /Cedar · (?:9 \/ 15 = )?60%/u);
  assert.ok(await app.ask('If Birch’s denominator were twenty and its count were three, what would its rate be?'));
  assert.match(read(app), /Birch · 3 \/ 20 = 15%/u);
  for (const invalid of [
    'If Cedar’s numerator were nine and its denominator were eight, which proportion would be higher?',
    'If Cedar’s denominator were eight and its starting total were nine, which proportion would be higher?',
    'If Cedar’s numerator were seven and its denominator were eight, would its rate be higher than Spruce?',
  ]) {
    assert.equal(await app.ask(invalid), false, invalid);
    assert.equal(latest(app).source, 'clarification');
    assert.deepEqual(anchor(app), origin);
  }
  const cold = open();
  assert.ok(await cold.ask('Show the actual proportions.'));
  assert.match(read(cold), /Cedar · 9 \/ 15 = 60%.*Birch · 8 \/ 10 = 80%/su);
  assert.deepEqual(anchor(cold), origin);
});
