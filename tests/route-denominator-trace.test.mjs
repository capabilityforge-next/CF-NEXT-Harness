import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { STORAGE_KEY } from '../web/core/state.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';

const problem = 'A rover travels 24 m in 8 s, pauses for 5 s, then travels 27 m in 9 s. What is its average speed for the whole trip?';
const moving = 'For the moving parts only, give moving time and average speed.';
const trace = 'Which legs went into the denominator in that last answer?';
const returnToWhole = 'Put the recorded pause back into the total this time.';

async function recordedTrip() {
  const entries = new Map();
  const storage = { getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value) };
  const open = () => createHarness({ storage });
  const app = open();
  const read = () => JSON.parse(entries.get(STORAGE_KEY));
  const session = () => {
    const data = read();
    return data.sessions.find(entry => entry.id === data.activeId);
  };
  const last = () => session().messages.at(-1);
  const answer = (language = 'en') => learningTurn(last(), language).text;
  const rewrite = edit => {
    const data = read();
    edit(data.sessions.find(entry => entry.id === data.activeId));
    entries.set(STORAGE_KEY, JSON.stringify(data));
  };
  app.setSkill('physics');
  assert.equal(await app.ask(problem), true);
  assert.equal(await app.explain(), true);
  return { app, open, session, last, answer, rewrite };
}

function routeSnapshot({ id, problem, context, teachingSteps }) {
  return { id, problem, trip: context.trip, originalTrip: context.originalTrip, teachingSteps };
}

test('trace counted and excluded stages of the immediately previous shown rate across reopen', async () => {
  const { app, open, session, last, answer } = await recordedTrip();
  const recorded = routeSnapshot(session());
  assert.equal(last().routeDenominator.basis, 'elapsed');
  assert.equal(await app.ask(moving), true);
  assert.equal(last().routeDenominator.basis, 'moving');
  assert.equal(await open().ask(trace), true);
  assert.equal(last().source, 'verified');
  assert.match(answer(), /counted stages 1 \(0–8 s\) · 3 \(13–22 s\)[\s\S]*8 s \+ 9 s = 17 s[\s\S]*51 m ÷ 17 s[\s\S]*2 \(8–13 s\) were excluded/u);
  assert.deepEqual(routeSnapshot(session()), recorded);
});

test('bare return from a witnessed moving calculation restores both whole-trip fields on the same route', async () => {
  const { app, open, session, last, answer } = await recordedTrip();
  const recorded = routeSnapshot(session());
  for (const followup of [returnToWhole, 'How about the whole trip again?', '回到全程。']) {
    assert.equal(await open().ask(moving), true);
    assert.equal(await open().ask(followup), true, followup);
    assert.deepEqual(last().coverage, { status: 'covered', answered: 2, total: 2 });
    assert.match(answer(), /took 22 s[\s\S]*51 m ÷ 22 s/u);
    assert.deepEqual(routeSnapshot(session()), recorded);
  }
  assert.equal(await open().ask('上一條回答的分母計入哪些路段？'), true);
  assert.match(answer('zh-Hant'), /1 \(0–8 s\) · 2 \(8–13 s\) · 3 \(13–22 s\)[\s\S]*8 s \+ 5 s \+ 9 s = 22 s/u);
  assert.doesNotMatch(answer('zh-Hant'), /未計入/u);
  assert.equal(await open().ask('上一个分母实际用到哪些段？'), true);
  assert.match(answer('zh-Hans'), /分母计入[\s\S]*8 s \+ 5 s \+ 9 s = 22 s/u);
});

test('an intervening clarification, two equations, or an old reply cannot justify a definite trace', async () => {
  const { open, session, last, answer, rewrite } = await recordedTrip();
  const recorded = routeSnapshot(session());
  for (const interruption of [
    'What was its speed at the instant before it started?',
    'For the whole route, give duration and average speed. What was the average speed in the moving intervals?',
  ]) {
    assert.equal(await open().ask(moving), true);
    await open().ask(interruption);
    assert.equal(last().routeDenominator, undefined);
    assert.equal(await open().ask(trace), false);
    assert.equal(last().source, 'clarification');
    assert.match(answer(), /previous reply has no single recorded average/u);
    assert.deepEqual(routeSnapshot(session()), recorded);
  }
  await open().ask(moving);
  rewrite(previous => { delete previous.messages.at(-1).routeDenominator; });
  assert.equal(await open().ask(trace), false);
  assert.equal(last().source, 'clarification');
  assert.deepEqual(routeSnapshot(session()), recorded);
});

test('a confirmed timing correction replaces only its verified current terms', async () => {
  const { app, open, session, last, answer } = await recordedTrip();
  const original = session().context.originalTrip;
  assert.equal(await app.ask('Change the pause time to 9 s. What is the whole-trip average speed?'), true);
  assert.equal(await open().ask('What went into that denominator?'), true);
  assert.equal(last().source, 'verified');
  assert.match(answer(), /2 \(8–17 s\)[\s\S]*8 s \+ 9 s \+ 9 s = 26 s[\s\S]*51 m ÷ 26 s/u);
  assert.deepEqual(session().context.originalTrip, original);
  assert.equal(session().problem.text, problem);
  assert.equal(session().teachingSteps.legs[1].time, 9);
});

test('a source reference inherited by two metrics does not put recorded stops back into moving time', async () => {
  const { app, session, last, answer } = await recordedTrip();
  const recorded = routeSnapshot(session());
  for (const question of [
    'Without the stationary interval, give the moving time and the mean speed for the same journey.',
    'Excluding recorded stopped time, show the duration and average speed from the saved ride.',
    'Ignoring the rest period, give the time and mean speed for that recorded route.',
  ]) {
    assert.equal(await app.ask(question), true, question);
    assert.deepEqual(last().coverage, { status: 'covered', answered: 2, total: 2 });
    assert.match(answer(), /17 s[\s\S]*51 m ÷ 17 s/u, question);
    assert.equal(last().routeDenominator?.basis, 'moving');
    assert.deepEqual(routeSnapshot(session()), recorded);
  }
  for (const question of [
    'Without the stationary interval, give the moving time and the mean speed for the whole journey including stops.',
    'Without the stationary interval, give the moving time and the mean speed for a different route.',
  ]) {
    await app.ask(question);
    assert.notEqual(last().source, 'verified', question);
    assert.doesNotMatch(answer(), /51 m ÷ 22 s|51 m ÷ 17 s/u, question);
    assert.deepEqual(routeSnapshot(session()), recorded);
  }
});
