import test from 'node:test';
import assert from 'node:assert/strict';
import { createHarness } from '../web/core/harness.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';
import { LOCALES } from '../web/i18n/index.mjs';

const active = app => app.getState().sessions.find(item => item.id === app.getState().activeId);
const reply = app => active(app).messages.at(-1);
const shown = (app, locale = 'en') => learningTurn(reply(app), locale).text;
const snapshot = ({ id, problem, scene, sceneVersion, sceneMessageId, teachingSteps, lastQuestion, context }) =>
  ({ id, problem, scene, sceneVersion, sceneMessageId, teachingSteps, lastQuestion, context });

async function study() {
  const data = new Map();
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  const reopen = () => createHarness({ storage });
  const app = reopen();
  app.setSkill('science');
  await app.ask('Observations: Scarlet 5 out of 10 germinated; Indigo 12 out of 40 germinated. Which group has the higher germination rate?');
  assert.ok(await app.explain());
  assert.deepEqual(active(app).scene.values, [50, 30]);
  return { app, reopen, saved: snapshot(active(app)) };
}

function staysOpen(app, saved) {
  const response = reply(app);
  assert.equal(response.source, 'clarification');
  assert.equal(response.evidence, undefined);
  assert.ok(!response.coverage || response.coverage.answered === 0);
  assert.match(shown(app), /starting total.*same group/su);
  assert.doesNotMatch(shown(app), /[35]0%|higher (?:count|proportion|rate):|[35] \/ 10|12 \/ 40|Scarlet has no starting total/iu);
  assert.deepEqual(snapshot(active(app)), saved);
  for (const { id } of LOCALES) assert.ok(shown(app, id).length > 0, id);
}

test('a comparison to an added group never substitutes either saved rate for its missing denominator', async () => {
  const { reopen, saved } = await study();
  for (const question of [
    "Let's say a third tray called Jade had eight sprouts, but I didn't give the starting total. Is its germination rate higher than Scarlet's?",
    "Assume an extra group named Violet logged 8 sprouts. Could its rate be higher than the Scarlet group? No number planted is provided.",
    "An imagined extra batch had 8 successes, but I haven't said how many things were tested. Would its success proportion exceed Scarlet’s?",
    "Suppose Copper had 8 sprouts but its starting total is unknown. Would its germination rate be higher than Scarlet?",
    "Would Scarlet’s rate still be higher if Copper had 8 sprouts but nobody recorded how many seeds were planted?",
    "Show me the measured rate for Scarlet. Then take a third tray named Blue with 8 sprouts; its total is unknown. Would it beat Scarlet’s rate?",
    '假设另一个试验组青组有8粒发芽，但不知道起始总数。它的发芽率会比 Scarlet 组高吗？',
  ]) {
    const cold = reopen();
    assert.equal(await cold.ask(question), false, question);
    staysOpen(cold, saved);
    assert.equal(reply(cold).rateOperandPending?.sceneVersion, saved.sceneVersion);
    assert.deepEqual(snapshot(active(reopen())), saved);
  }
  await reopen().ask('Okay.');
  const continued = reopen();
  assert.equal(await continued.ask('Could it be higher than Scarlet?'), false);
  staysOpen(continued, saved);
  assert.ok(await reopen().ask('What is the actual rate for Scarlet?'));
  assert.match(shown(reopen()), /Scarlet · 50%/u);
  assert.deepEqual(snapshot(active(reopen())), saved);
});

test('a complete assumed operand can use an explicitly named recorded benchmark, without updating the chart', async () => {
  const { reopen, saved } = await study();
  for (const [question, expected] of [
    ["Suppose a new group named Jade had 8 out of 16 seeds. Would its germination rate exceed Scarlet's?", /Jade · 8 \/ 16 = 50% · Scarlet · 5 \/ 10 = 50%[\s\S]*Higher rate under this assumption: tie/u],
    ['Imagine a third tray called Copper had 7 out of 10. Compare its rate with the recorded rate for Scarlet.', /Copper · 7 \/ 10 = 70% · Scarlet · 5 \/ 10 = 50%[\s\S]*Higher rate under this assumption: Copper/u],
    ['If Scarlet had 2 out of 10, which group would have the higher rate?', /Scarlet · 2 \/ 10 = 20% · Indigo · 12 \/ 40 = 30%[\s\S]*Higher rate under this assumption: Indigo/u],
  ]) {
    const cold = reopen();
    assert.ok(await cold.ask(question), question);
    assert.equal(reply(cold).source, 'lesson');
    assert.match(shown(cold), expected, question);
    assert.deepEqual(snapshot(active(reopen())), saved);
  }
  for (const invalid of [
    'Suppose a new group named Jade had 8 out of 0. Compare its rate to Scarlet.',
    'Suppose a new group named Jade had 8 out of 6. Compare its rate to Scarlet.',
    'Suppose a new group named Jade had 8 out of 10. Compare its rate to Lilac.',
    'Suppose a new group named Jade had 8 sprouts, but Scarlet started with 10. Compare its rate to Scarlet.',
  ]) {
    const cold = reopen();
    assert.equal(await cold.ask(invalid), false, invalid);
    staysOpen(cold, saved);
  }
  assert.ok(await reopen().ask('Which group had the higher observed count, and which observed rate is higher?'));
  assert.match(shown(reopen()), /Higher count: Indigo\. Higher proportion: Scarlet\./u);
  assert.deepEqual(reply(reopen()).coverage, { status: 'covered', answered: 2, total: 2 });
  assert.deepEqual(snapshot(active(reopen())), saved);
});

test('an unplotted count needs its own total even when only the benchmark is named in the question', async () => {
  const { reopen, saved } = await study();
  for (const question of [
    "Rowan had ten sprouts, but we never wrote down how many seeds we planted. Would its germination rate top Indigo's?",
    "In the Wren pan, 9 seeds sprouted. We did not note how many were planted. Is its germination percentage above Scarlet's?",
    "Basil had seven seeds germinate; we didn't count how many went in. Would Basil's germination percentage put it ahead of Indigo?",
    '海棠托盘发芽 7 粒，播种时没有记一共多少。它的发芽率会比 Scarlet 高吗？',
  ]) {
    const cold = reopen();
    assert.equal(await cold.ask(question), false, question);
    staysOpen(cold, saved);
    assert.equal(reply(cold).rateOperandPending?.sceneVersion, saved.sceneVersion);
  }
});

test('an explicitly named rate must bind to a recorded row or a complete new operand', async () => {
  const { reopen, saved } = await study();
  for (const question of [
    "Linden pan: 11 sprouted. The sowing figure never made it into our notebook. Would Linden pan's germination rate outrank Scarlet's?",
    "Sorrel: nine sprouts. The note omitted how many went in. Could Sorrel’s germination proportion exceed Indigo’s?",
    "Does Scarlet’s observed rate exceed Indigo II’s?",
    '青禾托盘：发芽八粒。起初播种的数据漏在记录外了。青禾托盘的发芽率会比 Scarlet 高吗？',
  ]) {
    const cold = reopen();
    assert.equal(await cold.ask(question), false, question);
    staysOpen(cold, saved);
  }
  for (const question of [
    'Compare Scarlet’s germination rate with Indigo’s recorded rate.',
    'Which is higher, Scarlet’s germination rate or Indigo’s germination rate?',
    'Which group had the higher germination rate, Scarlet or Indigo?',
  ]) {
    const records = reopen();
    assert.ok(await records.ask(question), question);
    assert.match(shown(records), /Scarlet · 5 \/ 10 = 50%[\s\S]*Indigo · 12 \/ 40 = 30%/u);
    assert.deepEqual(snapshot(active(reopen())), saved);
  }
});

test('completing the added operand retires only its pending scope and preserves the recorded chart on reopen', async () => {
  const { reopen, saved } = await study();
  const first = reopen();
  assert.equal(await first.ask("A new tray called Willow had 12 sprouts. Its starting total was not known. Would its rate exceed Scarlet's?"), false);
  staysOpen(first, saved);
  const next = reopen();
  assert.ok(await next.ask("Suppose another tray named Willow had 12 out of 15 seeds. Would its germination rate exceed Scarlet's?"));
  assert.equal(reply(next).source, 'lesson');
  assert.match(shown(next), /Willow · 12 \/ 15 = 80%.*Scarlet · 5 \/ 10 = 50%/su);
  assert.equal(reply(next).rateOperandResolved?.sceneVersion, saved.sceneVersion);
  assert.deepEqual(snapshot(active(next)), saved);

  const pronoun = reopen();
  assert.equal(await pronoun.ask("Would its rate be higher than Scarlet’s?"), false);
  assert.match(shown(pronoun), /Which group do you want to compare/u);
  assert.doesNotMatch(shown(pronoun), /starting total\?|[358]0%/u);
  assert.deepEqual(snapshot(active(reopen())), saved);

  // A natural question about the two rows on screen starts after the scenario.
  for (const question of [
    'Which is higher in our chart now?',
    'Which group had the higher rate in the chart we have now?',
    '现在这张图里哪组更高？',
    '此處這張圖裡哪組更高？',
    '眼前这张图里哪组更高？',
  ]) {
    const reopened = reopen();
    assert.ok(await reopened.ask(question), question);
    assert.match(shown(reopened), /Higher proportion: Scarlet\.[\s\S]*Scarlet · 5 \/ 10 = 50%[\s\S]*Indigo · 12 \/ 40 = 30%/u);
    assert.doesNotMatch(shown(reopened), /Willow|80%|starting total\?/iu);
    assert.deepEqual(snapshot(active(reopen())), saved);
  }

  for (const question of [
    'According to my other chart, which germination rate is higher?',
    'According to the chart we had yesterday, which rate is higher?',
    '根据我另存的图表，哪组比例更高？',
  ]) {
    const unrelated = reopen();
    assert.equal(await unrelated.ask(question), false, question);
    assert.match(shown(unrelated), /source for this calculation/u);
    assert.doesNotMatch(shown(unrelated), /[358]0%/u);
    assert.deepEqual(snapshot(active(reopen())), saved);
  }
});
