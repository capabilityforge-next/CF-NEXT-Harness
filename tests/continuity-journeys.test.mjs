import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';

const active = app => app.getState().sessions.find(session => session.id === app.getState().activeId);
const message = app => active(app).messages.at(-1);
const reply = (app, language = 'en') => learningTurn(message(app), language).text;
const frames = app => active(app).teachingSteps?.legs.map(({ distance, time }) => [distance, time]);
const languages = ['en', 'es', 'zh-Hans', 'zh-Hant', 'ja', 'ko'];

function study(skillId, level) {
  const records = new Map();
  const storage = { getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) };
  const reopen = () => createHarness({ storage });
  const app = reopen();
  app.setSkill(skillId);
  if (level) app.setProfile(skillId, { level, ageBand: 'adult' });
  return { app, reopen };
}

async function reveal(app, text) {
  assert.equal(await app.ask(text), true, text);
  assert.equal(active(app).stage, 'hint');
  assert.equal(await app.explain(), true, text);
}

test('a named natural route edit changes one measurement; changed assumptions keep the saved timeline', async () => {
  let { app, reopen } = study('physics');
  const initial = 'A runner moved 36 m in 9 s. It stopped for 5 s. Then it moved 0.018 km in 6 s. What is its average speed overall?';
  await reveal(app, initial);
  assert.match(reply(app), /54 m ÷ 20 s = 2.7 m\/s/u);
  assert.deepEqual(frames(app), [[36, 9], [0, 5], [18, 6]]);
  const id = active(app).id;
  assert.equal(await app.ask('The final leg was 24 m. What is the new average speed?'), true);
  assert.match(reply(app), /60 m ÷ 20 s = 3 m\/s/u);
  assert.equal(await app.ask('What if the last leg time is unknown, can we find the average speed?'), false);
  assert.equal(message(app).source, 'clarification');
  assert.doesNotMatch(reply(app), /60 m ÷ 20 s/u);
  assert.equal(await app.ask('What if we skip the parking stop?'), true);
  assert.match(reply(app), /separate calculation.*60 m ÷ 15 s = 4 m\/s/su);
  assert.deepEqual(frames(app), [[36, 9], [0, 5], [24, 6]]);
  app = reopen();
  assert.equal(active(app).id, id);
  assert.equal(active(app).problem.text, initial);
  assert.equal(await app.ask('How fast was the whole trip?'), true);
  assert.match(reply(app), /60 m ÷ 20 s = 3 m\/s/u);
});

test('incomplete legs carry confirmed facts across reload; inconsistent whole-trip clocks ask for correction', async () => {
  let { app, reopen } = study('physics');
  assert.equal(await app.ask('A buggy runs 12 m in 3 s, waits, then moves for 5 s. What is its average speed for the whole trip?'), false);
  assert.match(reply(app), /How long was the stop in leg 2/u);
  const id = active(app).id;
  assert.equal(await app.ask('The break lasted 4 s.'), false);
  assert.match(reply(app), /distance or constant speed for leg 3/u);
  app = reopen();
  assert.equal(active(app).id, id);
  assert.equal(await app.ask('The final leg covered 8 m. What was the average speed?'), true);
  assert.match(reply(app), /20 m ÷ 12 s ≈ 1.6666667 m\/s/u);
  assert.deepEqual(frames(app), [[12, 3], [0, 4], [8, 5]]);

  const clock = study('physics').app;
  assert.equal(await clock.ask('Trip log: total distance = 75 m. Moving time = 18 s. Stop time = 7 s. The clock reads 20 s. What was the average speed?'), false);
  assert.match(reply(clock), /18 s \+ 7 s = 25 s ≠ 20 s/u);
  assert.equal(await clock.ask('The clock reads 25 s. What was the average speed?'), true);
  assert.match(reply(clock), /75 m ÷ 25 s = 3 m\/s/u);
  assert.equal(await clock.ask('Suppose the moving time were missing, what would the clock say?'), false);
});

test('short observations compare counts and group proportions; a conjecture keeps the real bars', async () => {
  const { app, reopen } = study('science');
  const notes = 'North plot 22/80, South plot 18 out of 40 germinated. Which had more successes and which had the higher proportion?';
  await reveal(app, notes);
  assert.match(reply(app), /Higher count: North plot. Higher proportion: South plot./u);
  const graph = active(app).scene;
  assert.deepEqual(graph.values, [27.5, 45]);
  assert.equal(graph.unit, '%');
  assert.equal(await app.ask('If both groups had the same starting number, keeping observed counts, which proportion is higher?'), true);
  assert.match(reply(app), /hypothetical proportion is higher for North plot/u);
  assert.deepEqual(reopen().getState().sessions[0].scene, graph);
  assert.equal(active(app).problem.text, notes);
  assert.equal(await app.ask('If both groups had size 0, how do the rates compare?'), false);
  assert.deepEqual(active(app).scene, graph);
});

test('lab notes state what was observed and controlled, and do not certify a planned condition', async () => {
  const { app } = study('science');
  await reveal(app, 'Lab notes: Changed: type of surface. Held constant: ramp height. Observations: cork 18 cm, felt 11 cm. Hypothesis: the cork surface causes the difference. Can we prove it?');
  assert.equal(message(app).source, 'lesson');
  assert.match(reply(app), /Recorded outcome · cork 18 cm, felt 11 cm.*Recorded controls · ramp height.*Prediction or planned condition/su);
  assert.equal(await app.ask('What if we also keep the release point the same?'), true);
  assert.match(reply(app), /treat your added condition as a proposal.*cork 18 cm/sui);
  for (const language of languages) assert.equal(learningTurn(message(app), language).hasLegacyProse, false, language);
});

test('open expressions teach multiple options after a hint and keep the original task', async () => {
  for (const [skill, level, text, fit, mismatch, first, second] of [
    ['english', 'A2', 'How can I politely ask a colleague to close the hall window?',
      'Is “Could you close the hall window, please?” suitable?', 'Can I say “Could I close the hall window?”',
      'Could you close the hall window, please?', 'Would you be able to close the hall window?'],
    ['japanese', 'N4', '「辞書を借りてもいいですか。」を別の丁寧な言い方にしてください。',
      '「辞書を借りてもよろしいでしょうか。」でも同じですか。', '「辞書を借りていただけますか。」でもいいですか。',
      '辞書を借りてもいいですか。', '辞書を借りてもよろしいでしょうか。'],
  ]) {
    const { app, reopen } = study(skill, level);
    assert.equal(await app.ask(text), true);
    assert.equal(active(app).stage, 'hint');
    assert.ok(!reply(app).includes(first));
    assert.equal(await app.explain(), true);
    assert.equal(message(app).source, 'lesson');
    assert.ok(reply(app).includes(first) && reply(app).includes(second));
    const id = active(app).id;
    assert.equal(await app.ask(fit), true);
    assert.match(reply(app), /fits this situation/u);
    assert.equal(await app.ask(mismatch), true);
    assert.match(reply(app), /changes the action or who|different request from asking permission/u);
    assert.equal(active(app).id, id);
    assert.equal(active(reopen()).problem.text, text);
    for (const language of languages) {
      const shown = learningTurn(message(app), language);
      assert.equal(shown.hasLegacyProse, false, language);
      assert.equal(shown.parts.flatMap(part => part.runs ?? []).filter(run => run.learnerData).length, 2);
    }
  }
});

test('a short supplied English notice and a time-only clause stay grounded in their source', async () => {
  const { app } = study('english', 'A2');
  const input = 'Workshop members may borrow a soldering mat only after a staff member signs the form. Can a workshop member borrow a soldering mat before a staff member signs the form?';
  await reveal(app, input);
  assert.match(reply(app), /does not allow that action before/u);
  const id = active(app).id;
  assert.equal(await app.ask('Which sentence gives the condition?'), true);
  assert.match(reply(app), /only after a staff member signs the form/u);
  assert.equal(active(app).id, id);
  const second = study('english', 'B1').app;
  await reveal(second, '“Jules waited outside until the doors opened. Jules put a bag on the bench.” Why did Jules wait outside?');
  assert.match(reply(second), /gives a time · until the doors opened.*does not give a reason/su);
});
