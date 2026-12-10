import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';

const source = 'A track shuttle moves with constant velocity. At 2 s it is at 5 m and at 6 s it is at 17 m. Find the velocity.';
const active = app => app.getState().sessions.find(session => session.id === app.getState().activeId);
const latest = app => active(app).messages.at(-1);
const view = (app, locale = 'en') => learningTurn(latest(app), locale).text;
const record = app => {
  const { id, problem, scene, teachingSteps } = active(app);
  return { id, problem, scene, teachingSteps };
};

async function start() {
  const data = new Map();
  const storage = {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  };
  const reopen = () => createHarness({ storage });
  const app = reopen();
  app.setSkill('physics');
  assert.equal(await app.ask(source), true);
  assert.equal(await app.explain(), true);
  return { app, reopen };
}

test('conflicting same-time position reports are not certified or applied to the plot', async () => {
  const { app, reopen } = await start();
  const checked = record(app);
  assert.equal(await app.ask('The other reading lists x = 9 m at t = 2 s. Do both positions fit the same motion?'), false);
  assert.equal(latest(app).source, 'clarification');
  assert.match(view(app), /2 s[\s\S]*5 m[\s\S]*9 m/u);
  assert.match(view(app), /cannot both/u);
  assert.deepEqual(record(reopen()), checked);
  assert.equal(await app.ask('The second note says at t=6 s, x=19 m. Can both positions be correct at t=6 s?'), false);
  assert.match(view(app), /6 s[\s\S]*17 m[\s\S]*19 m/u);
  assert.match(view(app, 'zh-Hant'), /不能同時/u);
  assert.deepEqual(record(reopen()), checked);
});

test('natural-language observations share the conflict guard and require one complete pair', async () => {
  const { app, reopen } = await start();
  const checked = record(app);
  assert.equal(await app.ask('At 5 s the shuttle was at 18 m. Can that location and the line both be right?'), false);
  assert.equal(latest(app).source, 'clarification');
  assert.match(view(app), /5 s[\s\S]*14 m[\s\S]*18 m/u);
  assert.equal(await app.ask('At t=4 s, x=11..5 m. Does that position agree with the saved graph?'), false);
  assert.equal(latest(app).source, 'clarification');
  assert.doesNotMatch(view(app), /matches/u);
  assert.equal(await app.ask('At t=4 s, x=eleven. Does that position agree with the saved graph?'), false);
  assert.match(view(app), /one time in seconds and its position in metres/u);
  assert.equal(await app.ask('The log says at t=7 s, x=20 m. Can it match the saved graph?'), false);
  assert.match(view(app), /beyond|outside/u);
  assert.deepEqual(record(reopen()), checked);
});

test('confirming a matching pair does not stop plain time reads or explicit duration edits', async () => {
  const { app, reopen } = await start();
  const checked = record(app);
  assert.equal(await app.ask('At t=4 s, x=11 m. Does that position agree with the saved graph?'), true);
  assert.equal(latest(app).source, 'verified');
  assert.match(view(app), /4 s[\s\S]*11 m[\s\S]*matches/u);
  assert.deepEqual(record(reopen()), checked);
  assert.equal(await app.ask('Read the position at 3 s.'), true);
  assert.match(view(app), /After 3 s, the position is x=8 m/u);
  assert.equal(active(app).scene.cursor, 3);
  assert.equal(await app.ask('Set time to 8 s. What is the new position?'), true);
  assert.match(view(app), /After 8 s, the position is x=23 m/u);
  assert.equal(active(app).scene.time, 8);
});
