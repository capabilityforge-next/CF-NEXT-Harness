import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';

function study(skill) {
  const saved = new Map();
  const storage = { getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) };
  const reopen = () => createHarness({ storage });
  const app = reopen();
  app.setSkill(skill);
  return { app, reopen };
}

function course(app) {
  const state = app.getState();
  return state.sessions.find(session => session.id === state.activeId);
}
const reply = app => course(app).messages.at(-1);
const en = app => learningTurn(reply(app), 'en').text;
const sameSource = app => ({ id: course(app).id, problem: course(app).problem });

async function submit(app, origin, text) {
  if (origin === 'text') return app.ask(text);
  app.setDraft({ text });
  return app.confirmDraft();
}

for (const origin of ['text', 'image']) {
  test('Japanese source identity survives unproved first-sentence questions from ' + origin, async () => {
    const { app, reopen } = study('japanese');
    const source = '昨日、陶芸室で粘土をこねました。午後は別の工房で棚を整えました。';
    await submit(app, origin, source);
    assert.equal(course(app).problem.text, source);
    assert.equal(course(app).problem.origin, origin);
    const original = sameSource(app);
    await app.ask('原文の一文目で「で」を使うのはなぜ？');
    assert.equal(reply(app).source, 'clarification');
    assert.doesNotMatch(en(app), /図書館|Where did they read yesterday/u);
    assert.deepEqual(sameSource(reopen()), original);
    await app.ask('一文目の「で」は何を表していますか？');
    assert.deepEqual(sameSource(app), original);
    assert.notEqual(reply(app).source, 'verified');
  });

  test('a first-sentence particle with a known frame uses the actual material from ' + origin, async () => {
    const { app, reopen } = study('japanese');
    const originalText = '駅で電車を待ちました。バスで学校へ行きました。';
    await submit(app, origin, originalText);
    const original = sameSource(app);
    assert.equal(await app.ask('最初の文の助詞「で」は何を表しますか？'), true);
    assert.match(en(app), /駅で[\s\S]*where|駅で[\s\S]*setting/u);
    assert.doesNotMatch(en(app), /図書館/u);
    const continued = reopen();
    assert.equal(await continued.ask('二文目の「で」は？'), true);
    assert.match(en(continued), /バスで[\s\S]*means of transport/u);
    assert.deepEqual(sameSource(continued), original);
    continued.newSession('japanese');
    await continued.ask('会場で受付をしました。玄関で傘を受け取りました。');
    assert.notEqual(course(continued).id, original.id);
    assert.equal(course(continued).problem.origin, 'text');
    assert.ok(continued.getState().sessions.some(session => session.id === original.id && session.problem.text === originalText));
  });

  test('English unknown details remain tied to the supplied text from ' + origin, async () => {
    const { app, reopen } = study('english');
    const source = 'The brass lever creaked once. Nina walked out of the workshop with her uncle.';
    await submit(app, origin, source);
    const original = sameSource(app);
    await app.ask('Which line says what colour Nina’s coat was?');
    assert.equal(reply(app).source, 'clarification');
    assert.doesNotMatch(en(app), /Mia|Lina|Saturday|noticeboard/u);
    assert.deepEqual(sameSource(reopen()), original);
  });

  test('an incomplete physical worksheet cannot receive example measurements from ' + origin, async () => {
    const { app, reopen } = study('physics');
    const source = 'Explain the motion of the cart in my worksheet. The starting position and duration were not recorded.';
    await submit(app, origin, source);
    const original = sameSource(app);
    assert.equal(original.problem?.text, source);
    assert.equal(reply(app).source, 'clarification');
    await app.ask('What was its final position?');
    assert.equal(reply(app).source, 'clarification');
    assert.equal(course(app).scene, null);
    assert.doesNotMatch(en(app), /origin.*3|example|示例/u);
    assert.deepEqual(sameSource(reopen()), original);
  });
}

test('new position evidence is checked even when the query omits comparison vocabulary', async () => {
  const { app, reopen } = study('physics');
  assert.equal(await app.ask('A rover moves with constant velocity. At 2 s it is at 6 m and at 6 s it is at 18 m. Find the velocity.'), true);
  await app.explain();
  const original = sameSource(app);
  const scene = course(app).scene;
  assert.equal(await app.ask('One more reading gives t = 6 s and x = 20 m. Could these data describe one rover at this instant?'), false);
  assert.equal(reply(app).source, 'clarification');
  assert.match(en(app), /6 s[\s\S]*18 m[\s\S]*20 m[\s\S]*cannot both/u);
  const offline = reopen();
  assert.deepEqual(course(offline).scene, scene);
  assert.deepEqual(sameSource(offline), original);
});

test('choosing a reviewed example is explicit and leaves the learner’s source in its own history', async () => {
  const { app } = study('japanese');
  const input = '温室で植木鉢を並べました。午後、研究室で記録を整理しました。';
  await app.ask(input);
  const original = sameSource(app);
  assert.equal(await app.openTopic('reading'), true);
  assert.notEqual(course(app).id, original.id);
  assert.equal(reply(app).source, 'lesson');
  assert.deepEqual(app.getState().sessions.find(session => session.id === original.id).problem, original.problem);
});
