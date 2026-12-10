import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';

const current = app => app.getState().sessions.find(session => session.id === app.getState().activeId);
const last = app => current(app).messages.at(-1);
const shown = app => learningTurn(last(app), 'en').text;

function workbook() {
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const reopen = () => createHarness({ storage });
  const app = reopen();
  app.setSkill('physics');
  return { app, reopen };
}

test('a confirmed numbered worksheet keeps signed velocities and accounts for both totals', async () => {
  const { app, reopen } = workbook();
  const original = 'Question 28.\nTake west as the positive direction.\nA runner moves at +1.5 m/s for 8 s,\nthen travels at -0.5 m/s for 6 s.\nFind the total distance and the signed displacement.';
  app.setDraft({ text: original });
  assert.equal(await app.confirmDraft(), true);
  const saved = current(app).problem;
  assert.equal(saved.origin, 'image');
  assert.equal(saved.text, original);
  assert.doesNotMatch(shown(app), /15 m|9 m/u);
  assert.equal(await app.explain(), true);
  assert.match(shown(app), /12 \+ 3 = 15 m total/u);
  assert.match(shown(app), /displacement[\s\S]*12\s*[−-]\s*3 = 9 m/u);
  const { id, teachingSteps } = current(app);
  assert.deepEqual(teachingSteps.legs, [{ velocity: 1.5, time: 8 }, { velocity: -.5, time: 6 }]);
  assert.equal(await app.ask('What is the total distance?'), true);
  assert.match(shown(app), /= 15 m total/u);
  assert.deepEqual(current(reopen()).problem, saved);
  assert.equal(current(reopen()).id, id);
  assert.deepEqual(current(reopen()).teachingSteps, teachingSteps);
});

test('an imported route asks for the missing stage speed, then accepts one new measurement', async () => {
  const { app, reopen } = workbook();
  const original = 'Q32.\nA walker goes east at 1.5 m/s for 6 s.\nAfterwards, the walker goes west for 5 s.\nThe speed in the second leg was not recorded.\nCan we determine the total distance, and why?';
  app.setDraft({ text: original });
  assert.equal(await app.confirmDraft(), false);
  assert.match(shown(app), /leg 2[\s\S]*5 s/u);
  assert.notEqual(last(app).source, 'verified');
  const { id, problem } = current(app);
  const resumed = reopen();
  assert.equal(await resumed.ask('For the second leg, the speed was 2.5 m/s south. What is the total distance?'), false);
  assert.match(shown(resumed), /direction/u);
  assert.equal(await resumed.ask('For the second leg, the speed was 2.5 m/s west. What is the total distance?'), true);
  assert.match(shown(resumed), /9 \+ 12\.5 = 21\.5 m total/u);
  assert.equal(current(resumed).id, id);
  assert.deepEqual(current(resumed).problem, problem);
  assert.deepEqual(current(reopen()).teachingSteps.legs.map(({ distance, time }) => [distance, time]), [[9, 6], [12.5, 5]]);
});

test('motion directions are required for signed displacement and ambiguous wheel sheets stay blocked', async () => {
  const { app } = workbook();
  const original = 'Question 34.\nA person walks at 3 m/s for 5 s, then walks at 2 m/s for 4 s. What are the total distance and signed displacement?';
  app.setDraft({ text: original });
  assert.equal(await app.confirmDraft(), true);
  assert.equal(await app.explain(), true);
  assert.match(shown(app), /15 \+ 8 = 23 m total[\s\S]*direction/u);
  assert.notEqual(last(app).source, 'verified');
  app.setDraft({ text: 'Question 52.\nA walker goes east at 2 m/s for 5 s. Find the total distance.\nQuestion 53.\nA walker goes west at 3 m/s for 9 s. Find the total distance.' });
  assert.equal(await app.confirmDraft(), false);
});

test('an elliptical second leg keeps its negative velocity and distinguishes distance from a net result', async () => {
  const { app, reopen } = workbook();
  const original = 'Question 61.\nChoose east as positive.\nA shuttle rolls at +3.5 m/s for 4 s,\nthen at -1.5 m/s for 6 s.\nFind its total distance and its signed displacement.';
  app.setDraft({ text: original });
  assert.equal(await app.confirmDraft(), true);
  assert.doesNotMatch(shown(app), /23 m total/u);
  assert.equal(await app.explain(), true);
  assert.match(shown(app), /14 \+ 9 = 23 m total[\s\S]*14 − 9 = 5 m/u);
  const checked = current(reopen());
  assert.equal(checked.problem.text, original);
  assert.deepEqual(checked.teachingSteps.legs, [{ velocity: 3.5, time: 4 }, { velocity: -1.5, time: 6 }]);
  assert.equal(await app.ask('What is its signed displacement?'), true);
  assert.match(shown(app), /14 − 9 = 5 m/u);
  assert.deepEqual(current(reopen()).teachingSteps, checked.teachingSteps);
});

test('a quantity-first supplement binds one missing speed to the pre-existing leg and direction', async () => {
  const { app, reopen } = workbook();
  const original = 'A runner goes north at 2.5 m/s for 4 s. Afterwards, the runner goes south for 7 s. The speed in the second leg was not recorded. Can we find the total distance?';
  app.setDraft({ text: original });
  assert.equal(await app.confirmDraft(), false);
  assert.match(shown(app), /leg 2[\s\S]*7 s/u);
  const { id, problem } = current(app);
  const resumed = reopen();
  assert.equal(await resumed.ask('The northbound speed in the second leg was 1.5 m/s. What is the total distance now?'), false);
  assert.match(shown(resumed), /direction/u);
  assert.equal(await resumed.ask('The southward speed on the second leg was 1..5 m/s. What is the total distance now?'), false);
  assert.notEqual(last(resumed).source, 'verified');
  assert.equal(await resumed.ask('The southbound speed in the second leg was 1.5 m/s. What is the total distance now?'), true);
  assert.match(shown(resumed), /10 \+ 10\.5 = 20\.5 m total/u);
  assert.equal(current(resumed).id, id);
  assert.deepEqual(current(resumed).problem, problem);
  assert.deepEqual(current(reopen()).teachingSteps.legs.map(({ distance }) => distance), [10, 10.5]);
});
