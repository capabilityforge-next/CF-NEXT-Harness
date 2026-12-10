import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';
import { japaneseOriginalMaterial } from '../web/skills/japanese-supplied.mjs';

function open(skill) {
  const saved = new Map();
  const storage = { getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) };
  const app = createHarness({ storage });
  app.setSkill(skill);
  return { app, reopen: () => createHarness({ storage }) };
}

const lesson = app => app.getState().sessions.find(session => session.id === app.getState().activeId);
const last = app => lesson(app).messages.at(-1);
const view = app => learningTurn(last(app), 'en').text;
const retained = app => {
  const { id, problem, scene, teachingSteps } = lesson(app);
  return { id, problem, scene, teachingSteps };
};

test('read the exact elapsed, moving, and stopped times from one saved route', async () => {
  const { app, reopen } = open('physics');
  assert.equal(await app.ask('A sled travels 35 m in 7 s, stops for 8 s, then travels 12 m in 4 s. What is its average speed for the whole trip?'), true);
  assert.equal(await app.explain(), true);
  assert.match(view(app), /47 m ÷ 19 s/u);
  const recorded = retained(app);

  assert.equal(await app.ask('How many seconds actually went into the moving-time denominator?'), true);
  assert.match(view(app), /moving-only denominator is 11 s/u);
  assert.doesNotMatch(view(app), /19 s/u);
  assert.equal(await app.ask('Which duration did you use?'), true);
  assert.match(view(app), /19 s for the whole trip/u);
  assert.equal(await app.ask('What is the elapsed time? How long was the stop?'), true);
  assert.match(view(app), /19 s: 11 s moving plus 8 s stopped[\s\S]*stops total 8 s/u);
  assert.equal(last(app).coverage.status, 'covered');
  assert.equal(await app.ask('What are the stopped time and the moving time?'), true);
  assert.match(view(app), /stops total 8 s[\s\S]*11 s of moving time/u);
  assert.equal(await app.ask('How many seconds were used in the slope denominator?'), false);
  assert.notEqual(last(app).source, 'verified');
  assert.deepEqual(retained(reopen()), recorded);
});

test('tripling a pause leaves the moving-only average unchanged and keeps the recorded diagram', async () => {
  const { app, reopen } = open('physics');
  assert.equal(await app.ask('A cyclist travels 14 m in 7 s, waits for 5 s, then travels 10 m in 5 s. What is its average speed for the whole trip?'), true);
  assert.equal(await app.explain(), true);
  const recorded = retained(app);
  assert.equal(await app.ask('What is the average speed excluding the wait? If the wait were three times as long, would the moving-only average speed change?'), true);
  assert.match(view(app), /24 m ÷ 12 s = 2 m\/s[\s\S]*3 × 5 s = 15 s[\s\S]*24 m ÷ 12 s = 2 m\/s/u);
  assert.match(view(app), /same moving time and distance/u);
  assert.equal(last(app).coverage.answered, 2);
  assert.equal(last(app).coverage.status, 'comparison');
  assert.deepEqual(retained(reopen()), recorded);
  assert.equal(await app.ask('If you triple the wait and double the final distance, what is the average speed?'), false);
  assert.notEqual(last(app).source, 'verified');
  assert.deepEqual(retained(reopen()), recorded);
});

test('separately quoted Japanese examples keep their order and actual words on ordinal follow-up', async () => {
  const { app, reopen } = open('japanese');
  const source = '例文一「工場で働きました。」例文二「飛行機で空港に行きました。」二つの「で」の使い方はどう違いますか？';
  assert.equal(await app.ask(source), true);
  assert.equal(await app.explain(), true);
  const recorded = retained(app);
  assert.equal(japaneseOriginalMaterial(recorded.problem.text), '工場で働きました。\n飛行機で空港に行きました。');
  assert.equal(await app.ask('最初の「で」'), true);
  assert.match(view(app), /工場で[\s\S]*setting of the action/u);
  assert.doesNotMatch(view(app), /図書館|飛行機/u);
  const resumed = reopen();
  assert.equal(await resumed.ask('二つ目の「で」は何を表しますか？'), true);
  assert.match(view(resumed), /飛行機で[\s\S]*means of transport/u);
  assert.equal(await resumed.ask('三つ目の「で」は何を表しますか？'), false);
  assert.notEqual(last(resumed).source, 'verified');
  assert.deepEqual(retained(resumed), recorded);
});

test('a mixed Japanese source cannot silently skip an unproved earlier particle', async () => {
  const { app, reopen } = open('japanese');
  const source = '手順で準備を調整しました。地下鉄で市役所に行きました。二つの「で」の意味の違いは？';
  assert.equal(await app.ask(source), false);
  const recorded = retained(app);
  assert.equal(recorded.problem.text, source);
  assert.equal(japaneseOriginalMaterial(source), '手順で準備を調整しました。\n地下鉄で市役所に行きました。');
  const resumed = reopen();
  assert.equal(await resumed.ask('最初の「で」'), false);
  assert.equal(last(resumed).source, 'clarification');
  assert.doesNotMatch(view(resumed), /図書館|under the hypothesis/u);
  assert.deepEqual(retained(resumed), recorded);
});

test('an unquoted Japanese pair anchors first and last to the supplied evidence', async () => {
  const { app } = open('japanese');
  const source = '体育館で走りました。タクシーで公園に行きました。二つの「で」の働きはどう違いますか？';
  assert.equal(await app.ask(source), true);
  assert.equal(await app.explain(), true);
  const original = retained(app);
  assert.equal(await app.ask('最初の「で」は何ですか？'), true);
  assert.match(view(app), /体育館で[\s\S]*走りました/u);
  assert.equal(await app.ask('最後の「で」は何を表しますか？'), true);
  assert.match(view(app), /タクシーで[\s\S]*means of transport/u);
  assert.deepEqual(retained(app), original);
});


test('a missing duration does not block an independently known distance or the later repair', async () => {
  const { app, reopen } = open('physics');
  const question = 'A delivery cart travels 18 m in 6 s, then travels another 12 m. What is its average speed for the whole trip? What is the total distance?';
  assert.equal(await app.ask(question), true);
  assert.equal(lesson(app).stage, 'hint');
  assert.doesNotMatch(view(app), /= 30 m total/u);
  assert.equal(await app.explain(), true);
  assert.match(view(app), /18 \+ 12 = 30 m total/u);
  assert.match(view(app), /leg 2|second leg/u);
  assert.equal(last(app).coverage.answered, 1);
  assert.equal(last(app).coverage.status, 'partial');
  assert.notEqual(last(app).source, 'verified');
  assert.equal(lesson(app).teachingSteps, null);
  const resumed = reopen();
  assert.equal(await resumed.ask('The final leg took 4 s. What is the average speed for the whole trip?'), true);
  assert.match(view(resumed), /30 m ÷ 10 s = 3 m\/s/u);
  assert.deepEqual(lesson(resumed).teachingSteps.legs.map(leg => [leg.time, leg.distance]), [[6, 18], [4, 12]]);
  assert.equal(lesson(resumed).problem.text, question);
});

test('an unsupported metric does not suppress a separately requested recorded total', async () => {
  const { app } = open('physics');
  const question = 'A hiker travels 27 m in 9 s, then travels 15 m in 3 s. What is the maximum speed? What is the total distance?';
  assert.equal(await app.ask(question), true);
  assert.equal(await app.explain(), true);
  assert.match(view(app), /27 \+ 15 = 42 m total/u);
  assert.doesNotMatch(view(app), /maximum speed is/u);
  assert.equal(last(app).coverage.status, 'partial');
  assert.equal(last(app).coverage.answered, 1);
  assert.notEqual(last(app).source, 'verified');
  assert.equal(await app.ask('How many seconds were spent moving?'), true);
  assert.match(view(app), /12 s of moving time/u);
});

