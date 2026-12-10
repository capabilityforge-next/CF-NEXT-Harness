import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';

function open(skill) {
  const saved = new Map();
  const storage = { getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) };
  const app = createHarness({ storage });
  app.setSkill(skill);
  return { app, reopen: () => createHarness({ storage }) };
}
const study = app => app.getState().sessions.find(session => session.id === app.getState().activeId);
const reply = app => study(app).messages.at(-1);
const answer = (app, locale = 'en') => learningTurn(reply(app), locale).text;
const state = app => {
  const { id, problem, scene, context, teachingSteps } = study(app);
  return { id, problem, scene, context, teachingSteps };
};

test('a stated compass convention and a hypothetical reference reversal keep observed legs', async () => {
  const { app, reopen } = open('physics');
  const text = 'Walk south 13 m then north 4.5 m, with south positive. Find the total distance and displacement.';
  assert.equal(await app.ask(text), true);
  assert.equal(await app.explain(), true);
  assert.match(answer(app), /displacement[\s\S]*8\.5 m[\s\S]*distance[\s\S]*17\.5 m/iu);
  const original = state(app);
  assert.equal(await app.ask('What would the displacement and total distance be if north is positive instead?'), true);
  assert.match(answer(app), /hypothetical[\s\S]*displacement[\s\S]*−8\.5 m[\s\S]*distance[\s\S]*17\.5 m/iu);
  assert.deepEqual(state(app), original);
  assert.deepEqual(state(reopen()), original);

  assert.equal(await app.ask('If north is positive and the last leg doubles, what is the total distance?'), false);
  assert.notEqual(reply(app).source, 'verified');
  assert.deepEqual(state(reopen()), original);
  assert.equal(await app.ask('What is the total displacement?'), true);
  assert.match(answer(app), /displacement[\s\S]*8\.5 m/iu);
  const latest = state(app);
  assert.equal(await app.ask('If the northbound leg is 6 m instead, what is the total displacement?'), true);
  assert.match(answer(app), /hypothetical leg length[\s\S]*7 m[\s\S]*19 m/iu);
  assert.deepEqual(state(reopen()), latest);
});

test('short rewrite feedback stays on the original and rewards a correct independent attempt', async () => {
  const { app, reopen } = open('english');
  const text = 'Rewrite “They waited inside because the doors were locked.” with so. Give me a hint first.';
  assert.equal(await app.ask(text), true);
  assert.equal(study(app).stage, 'hint');
  assert.doesNotMatch(answer(app), /The doors were locked, so they waited inside/iu);
  const original = state(app);

  assert.equal(await app.ask('My attempt is: “They waited inside, so the doors were locked.” Does that keep the same meaning?'), false);
  assert.match(answer(app), /cause and result are reversed/iu);
  assert.doesNotMatch(answer(app), /The doors were locked, so they waited inside/iu);
  assert.deepEqual(state(app), original);
  assert.equal(study(app).stage, 'hint');
  assert.equal(await app.ask('My attempt is: “They stayed indoors since the doors were locked.” Does my rewrite mean the same thing?'), false);
  assert.notEqual(reply(app).source, 'verified');
  assert.doesNotMatch(answer(app), /The doors were locked, so they waited inside/iu);

  assert.equal(await app.ask('My attempt is: “The doors were locked, so they waited inside.” Have I kept the same meaning?'), true);
  assert.match(answer(app), /keeps the original cause and result/iu);
  assert.match(answer(app, 'es'), /causa y el resultado/iu);
  assert.deepEqual(state(reopen()), original);
  assert.equal(study(reopen()).stage, 'hint');
  assert.equal(await app.explain(), true);
  assert.match(answer(app), /The doors were locked, so they waited inside/iu);
});

test('particle examples with a shop and natural object retain the sentence and distinguish means from destination', async () => {
  const { app, reopen } = open('japanese');
  const text = '「本屋で地図を買いました。」の「で」は何を表しますか？';
  assert.equal(await app.ask(text), true);
  assert.equal(await app.explain(), true);
  assert.match(answer(app), /本屋で[\s\S]*activity happens/iu);
  const original = study(app);
  assert.equal(await app.ask('では「電車で本屋に行きました。」の「で」と「に」はどう違いますか？'), true);
  const read = answer(app);
  assert.match(read, /電車で[\s\S]*(?:means|transport)/iu);
  assert.match(read, /本屋に[\s\S]*(?:destination|go to)/iu);
  assert.equal(study(app).id, original.id);
  assert.equal(study(reopen()).problem.text, text);
  assert.equal(await app.ask('「電車で本屋に食べました。」の「で」と「に」はどう違いますか？'), false);
  assert.notEqual(reply(app).source, 'verified');
  assert.equal(study(reopen()).id, original.id);
});

