import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';

function open(skillId) {
  const records = new Map();
  const storage = { getItem: key => records.get(key), setItem: (key, value) => records.set(key, value),
    removeItem: key => records.delete(key) };
  const app = createHarness({ storage });
  app.setSkill(skillId);
  return { app, reopen: () => createHarness({ storage }) };
}
const active = app => {
  const state = app.getState();
  return state.sessions.find(({ id }) => id === state.activeId);
};
const latest = app => active(app).messages.at(-1);

async function twoLines() {
  const { app, reopen } = open('math');
  assert.equal(await app.ask('Where do y = 3x + 5 and y = x - 3 intersect?'), true);
  await app.explain();
  return { app, reopen };
}

test('a numbered-line edit may say "on line N" as well as "of line N"', async () => {
  for (const edit of [
    'On the same pair of lines, set b on line 2 to 1. Keep both slopes and leave line 1 unchanged. Where is the intersection now?',
    'On the same pair of lines, set b of line 2 to 1. Keep both slopes and leave line 1 unchanged. Where is the intersection now?',
    'On the same pair of lines, set the y-intercept on line 2 to 1. Keep both slopes and leave line 1 unchanged. Where is the intersection now?',
  ]) {
    const { app } = await twoLines();
    assert.equal(await app.ask(edit), true, edit);
    assert.deepEqual(active(app).scene, { kind: 'line', m: 3, b: 5, reference: { m: 1, b: 1 } }, edit);
    assert.match(latest(app).text ?? JSON.stringify(latest(app)), /\(-2, -1\)/u, edit);
  }
  const { app } = await twoLines();
  assert.equal(await app.ask('Set b on line 1 to 3. Keep both slopes and leave line 2 unchanged. Where is the intersection now?'), true);
  assert.deepEqual(active(app).scene, { kind: 'line', m: 3, b: 3, reference: { m: 1, b: -3 } });
});

test('"before that edit" reads the original intersection and leaves the current graph alone', async () => {
  for (const phrase of ['that edit', 'that change', 'the edit', 'the change']) {
    const { app } = await twoLines();
    assert.equal(await app.ask('On the same pair of lines, set b on line 2 to 1. Keep both slopes. Where is the intersection now?'), true);
    const edited = structuredClone(active(app).scene);
    const question = `What was the intersection in the original question before ${phrase}? Keep the current graph on the screen.`;
    assert.equal(await app.ask(question), true, question);
    assert.notEqual(latest(app).source, 'clarification', question);
    assert.match(learningTurn(latest(app), 'en').text, /\(-4, -7\)/u, question);
    assert.deepEqual(active(app).scene, edited, question);
  }
});

test('a line edit that also names another source is still refused and changes nothing', async () => {
  for (const edit of [
    'Set b on line 2 to 1 according to the saved table. Where is the intersection now?',
    'Set b on line 2 to 1 using the second experiment’s data. Where is the intersection now?',
  ]) {
    const { app } = await twoLines();
    const before = structuredClone(active(app).scene);
    await app.ask(edit);
    assert.deepEqual(active(app).scene, before, edit);
    assert.notEqual(latest(app).source, 'lesson', edit);
  }
});

test('a reversed-clause attempt asks for a retry without hiding the way to the explanation', async () => {
  const { app, reopen } = open('english');
  assert.equal(await app.ask('Rewrite “We stayed inside because the field was wet.” using “so”. Give me a hint first.'), true);
  assert.equal(active(app).stage, 'hint');
  for (const attempt of [
    'My attempt is “We stayed inside, so the field was wet.” Does it preserve the same meaning?',
    'My attempt is “The field was wet because we stayed inside.” Does it preserve the same meaning?',
  ]) {
    await app.ask(attempt);
    assert.equal(latest(app).source, 'clarification', attempt);
    assert.equal(latest(app).tryAgain, true, attempt);
    assert.equal(active(app).stage, 'hint', attempt);
  }
  assert.equal(active(reopen()).messages.at(-1).tryAgain, true);
  assert.equal(await app.ask('My attempt is “The field was wet, so we stayed inside.” Does that preserve the meaning?'), true);
  assert.equal(latest(app).source, 'lesson');
  assert.equal(latest(app).tryAgain, undefined);
});

test('a clarification that really needs details is not marked as a retry', async () => {
  const { app } = open('math');
  assert.equal(await app.ask('Where do y = 3x + 5 and y = x - 3 intersect?'), true);
  await app.explain();
  await app.ask('Set b on line 2 to 1 according to the saved table. Where is the intersection now?');
  assert.equal(latest(app).tryAgain, undefined);
});
