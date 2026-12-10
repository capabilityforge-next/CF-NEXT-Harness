import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';
import { recordedTimingPlan } from '../web/skills/recorded-timing.mjs';

const source = 'A shuttle rolls 24 m in 6 s, waits for 3 s, then travels 12 m in 4 s, stops for 5 s, and finally travels 21 m in 7 s. Find the whole-trip average speed.';
const active = app => app.getState().sessions.find(session => session.id === app.getState().activeId);
const latest = app => active(app).messages.at(-1);
const view = (app, language = 'zh-Hans') => learningTurn(latest(app), language).text;

async function savedTrip(problem = source) {
  const entries = new Map();
  const storage = { getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value) };
  const open = () => createHarness({ storage });
  const app = open();
  app.setSkill('physics');
  assert.equal(await app.ask(problem), true);
  assert.equal(await app.explain(), true);
  return { app, open, measured: () => JSON.parse(entries.get('cfnext.harness.v1')).sessions[0].context.trip };
}

test('recorded whole, moving and stopped views each bind to their own duration and numerator', async () => {
  const { app, open, measured } = await savedTrip();
  const original = active(app);
  const facts = measured();
  for (const [prompt, language, values] of [
    ['計入原地休息：從起點到終點的時間和平均速率是多少？', 'zh-Hant', ['25 s', '57 m ÷ 25 s']],
    ['不计休息；合起来用了多久？平均速率又是多少？', 'zh-Hans', ['17 s', '57 m ÷ 17 s']],
    ['Use only the stationary intervals: what was the total time and average speed?', 'en', ['8 s', '0 m ÷ 8 s = 0 m/s']],
    ['全程的平均速率是多少？停留共花了多少秒？', 'zh-Hans', ['57 m ÷ 25 s', '8 s']],
    ['這趟總共用了多久？平均每秒走幾公尺？', 'zh-Hant', ['25 s', '57 m ÷ 25 s']],
    ['回到全程的口径；一共经过了多少时间？平均每秒走多少米？', 'zh-Hans', ['25 s', '57 m ÷ 25 s']],
  ]) {
    assert.equal(await app.ask(prompt), true, prompt);
    assert.equal(latest(app).source, 'verified', prompt);
    assert.deepEqual(latest(app).coverage, { status: 'covered', answered: 2, total: 2 }, prompt);
    const blocks = view(app, language).split('\n\n');
    assert.equal(blocks.length, 2, prompt);
    assert.ok(values.every(value => blocks.some(block => block.includes(value))), blocks);
    assert.deepEqual(measured(), facts, prompt);
  }
  const resumed = active(open());
  assert.equal(resumed.id, original.id);
  assert.deepEqual(resumed.problem, original.problem);
  assert.deepEqual(resumed.teachingSteps, original.teachingSteps);
});

test('English scope frames and postfix references recover both known fields', async () => {
  const { app, measured } = await savedTrip();
  const original = measured();
  for (const [prompt, time, formula] of [
    ['With all pauses included. How long did the trip last and what was the mean speed?', '25 s', '57 m ÷ 25 s'],
    ['Use just the intervals in motion. What was the combined moving time, and what was the average speed in those moving stages?', '17 s', '57 m ÷ 17 s'],
    ['When the vehicle was stationary: how long did it remain at a standstill, and what was the mean speed in those stopped periods?', '8 s', '0 m ÷ 8 s = 0 m/s'],
    ['How long did the journey take, and what was the average speed?', '25 s', '57 m ÷ 25 s'],
  ]) {
    assert.equal(await app.ask(prompt), true, prompt);
    assert.equal(latest(app).source, 'verified');
    const [duration, rate] = view(app, 'en').split('\n\n');
    assert.match(duration, new RegExp(time), prompt);
    assert.doesNotMatch(duration, /÷/u);
    assert.ok(rate.includes(formula), rate);
    assert.deepEqual(measured(), original);
  }
  await app.ask('Give the moving time and the average speed.');
  assert.equal(latest(app).source, 'lesson');
  assert.deepEqual(latest(app).coverage, { status: 'partial', answered: 1, total: 2 });
  assert.match(view(app, 'en'), /17 s/u);
  assert.doesNotMatch(view(app, 'en'), /÷/u);
});

test('a following reference reads the exact duration view, not all recorded time', async () => {
  const { app, measured } = await savedTrip();
  const original = measured();
  const questions = [
    ['Include the pauses. How long did the entire ride actually last, and what speed did it average for that part of the trip?', 25, '57 m ÷ 25 s'],
    ['Limit the calculation to the intervals while the shuttle was actually moving. What was the combined movement duration during those stages, and how fast was it going on average over those stages?', 17, '57 m ÷ 17 s'],
    ['Count only the stops. How long was the shuttle at rest, and what was the average speed during that portion of the journey?', 8, '0 m ÷ 8 s = 0 m/s'],
    ['If we count only the time when it was moving, how many seconds was it in motion, and how fast did it go on average then?', 17, '57 m ÷ 17 s'],
    ['How long did it take from the beginning to the end? What was the mean travel speed during that interval?', 25, '57 m ÷ 25 s'],
    ['For the whole ride, how long did it take? What was the combined moving duration, and what was the average speed for that part?', 25, '57 m ÷ 17 s'],
    ['Go by just the seconds where the shuttle was moving, what did the actual movement time add up to, and what was its mean speed during those same moving stretches?', 17, '57 m ÷ 17 s'],
    ['Base the calculation on the stretches where the shuttle was actually moving. How long was the time spent moving in those same recorded portions? What was its mean speed within the same moving parts?', 17, '57 m ÷ 17 s'],
    ['For the intervals when the shuttle was in motion, what did the movement duration there work out to and what was its mean speed during those same moving stretches?', 17, '57 m ÷ 17 s'],
    ['Consider only the sections where the shuttle was actually moving. How long was the time spent moving in those? What speed did it average over those same moving portions?', 17, '57 m ÷ 17 s'],
    ['Switch back to counting the pauses. What was the total time and what was the mean travel speed side by side?', 25, '57 m ÷ 25 s'],
    ['Could we go back to the view with the pauses included? How long did the entire route last, and what was the average speed as a pair?', 25, '57 m ÷ 25 s'],
    ['For the stages in motion, how much moving time did that give us in those, and what was the mean speed across those same stages?', 17, '57 m ÷ 17 s'],
    ['Go back to the previous graph and include the pauses. What was the total duration and what was the average speed together?', 25, '57 m ÷ 25 s'],
  ];
  for (const [prompt, expectedTime, formula] of questions) {
    assert.equal(await app.ask(prompt), true, prompt);
    const result = latest(app);
    assert.equal(result.source, 'verified', prompt);
    assert.equal(result.coverage.status, 'covered', prompt);
    const [duration, ...remaining] = view(app, 'en').split('\n\n');
    assert.match(duration, new RegExp(expectedTime + ' s'), prompt);
    assert.doesNotMatch(duration, /÷/u);
    assert.ok(remaining.some(part => part.includes(formula)), view(app, 'en'));
    assert.deepEqual(measured(), original);
  }
});

test('0 recorded seconds of stop time has no average denominator', async () => {
  const { app } = await savedTrip('A cart rolls 12 m in 3 s, then travels 18 m in 6 s. Find the whole-trip average speed.');
  assert.equal(await app.ask('For the stops only: give the total duration and average speed.'), true);
  assert.equal(latest(app).source, 'lesson');
  assert.deepEqual(latest(app).coverage, { status: 'partial', answered: 1, total: 2 });
  assert.match(view(app, 'en'), /0 s[\s\S]*undefined/u);
  assert.doesNotMatch(view(app, 'en'), /÷/u);
});

test('a measured duration remains checkable if the separate instant has no reading', async () => {
  const { app } = await savedTrip();
  await app.ask('停留合计花了几秒？停车那一刻的瞬时速率是多少？');
  assert.equal(latest(app).source, 'lesson');
  assert.deepEqual(latest(app).coverage, { status: 'partial', answered: 1, total: 2 });
  assert.match(view(app), /8 s[\s\S]*停车那一刻[\s\S]*该时刻的读数/u);
});

test('the next denominator question reads the latest displayed view, including after a cold open', async () => {
  let { app, open } = await savedTrip();
  const problem = active(app).problem;
  const scene = active(app).teachingSteps;
  for (const [prompt, denominator, qualifier, followup] of [
    ['只算运动的时段：累计用了多久？平均每秒走多少米？', 17, /moving time/, 'For your most recent calculation, how many seconds went into the denominator?'],
    ['During the stops only: give the duration and average speed.', 8, /stopped-only/, 'What did you put in the denominator for that answer?'],
    ['全程多久？平均每秒走多少米？', 25, /whole trip/, 'Which denominator did you use?'],
  ]) {
    assert.equal(await app.ask(prompt), true);
    app = open();
    assert.equal(await app.ask(followup), true);
    assert.equal(latest(app).source, 'verified');
    assert.match(view(app, 'en'), new RegExp('used ' + denominator + ' s'));
    assert.match(view(app, 'en'), qualifier);
    assert.deepEqual(active(app).problem, problem);
    assert.deepEqual(active(app).teachingSteps, scene);
  }
  await app.ask('全程多久？只算运动的时段用了多久？');
  assert.equal(await app.ask('Which denominator did you use?'), false);
  assert.equal(latest(app).source, 'clarification');
  assert.doesNotMatch(view(app, 'en'), /That calculation used/u);
  assert.equal(await app.ask('Which number went into the denominator for the slope?'), false);
  assert.equal(latest(app).source, 'clarification');
});

test('edits, new assumptions, and a particular path subset do not become recorded view reads', () => {
  for (const text of [
    '改成停留十秒，再求全程多久和平均速率。',
    '假设完全没有休息，全程的时间和平均速率是多少？',
    '全程的平均速率是多少？（如果末段用时未知）',
    '只看过桥前的那一段：一共用了多久？平均每秒走多少米？',
    '只算上坡跑的时段，求平均速率和行进用时。',
    '全程用时多久？后半程的平均速率是多少？',
    'If we count only the last moving stage, how long was it in motion and how fast did it go on average then?',
    'If the last time was not measured, how long did the entire ride last and what speed did it average then?',
    'Count the stops, and give the duration and average speed.',
    'For the whole ride, how long did it take? What was the average speed for that part of a different trip?',
    'When the cart was stationary, how long was it stopped and what was its average speed for that interval?',
    'For the stops, how long was it stationary and what was its speed at that moment?',
    'Work with the first moving stretch. What did its movement time add up to and what was its mean speed during that stretch?',
    'Go by just the seconds when a different cart was moving. What did its movement time add up to and how fast was it going on average then?',
    'Return to the previous view. Give duration and average speed together.',
    'What did the movement duration for those work out to and what was the average speed in them?',
    'Switch back to counting a previously unknown pause. What was the total time and what was the mean speed side by side?',
  ]) assert.equal(recordedTimingPlan(text, 'shuttle'), null, text);
});
