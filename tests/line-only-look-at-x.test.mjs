import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';

async function lineLesson() {
  const records = new Map();
  const storage = { getItem: key => records.get(key), setItem: (key, value) => records.set(key, value),
    removeItem: key => records.delete(key) };
  const app = createHarness({ storage });
  app.setSkill('math');
  assert.equal(await app.ask('y=2x+1，当 x=3 时，y 是多少？'), true);
  await app.explain();
  return app;
}
const active = app => {
  const state = app.getState();
  return state.sessions.find(({ id }) => id === state.activeId);
};

test('"only look at x = N" reads the same line at that x', async () => {
  for (const follow of [
    '只看 x=5 时，y 是多少？',
    '仅看 x=5 时，y 是多少？',
    'Only look at x = 5. What is y?',
    'Just look at x = 5. What is y?',
    'Look only at x = 5. What is y?',
  ]) {
    const app = await lineLesson();
    assert.equal(await app.ask(follow), true, follow);
    const session = active(app);
    assert.deepEqual(session.scene, { kind: 'line', m: 2, b: 1, focusX: 5 }, follow);
    assert.equal(session.messages.at(-1).source, 'verified', follow);
  }
});

test('"only look at" mixed with another instruction, several x values or an unreadable x still asks first', async () => {
  for (const follow of [
    '只看 x=5 时，y 是多少？并把斜率改成 9。',
    'Only look at x = 5 and set m to 9. What is y?',
    '只看 x=5 和 x=6 时，y 是多少？',
    'Only look at x = 5, not x = 6. What is y?',
    '只看 x=100000 时，y 是多少？',
  ]) {
    const app = await lineLesson();
    const before = structuredClone(active(app).scene);
    assert.equal(await app.ask(follow), false, follow);
    assert.deepEqual(active(app).scene, before, follow);
    assert.equal(active(app).messages.at(-1).source, 'clarification', follow);
  }
});

async function priceLesson(question) {
  const records = new Map();
  const storage = { getItem: key => records.get(key), setItem: (key, value) => records.set(key, value),
    removeItem: key => records.delete(key) };
  const app = createHarness({ storage });
  app.setSkill('math');
  assert.equal(await app.ask(question), true, question);
  await app.explain();
  return app;
}

test('"总价" is read as y on a price story whose line passes through the origin', async () => {
  for (const follow of [
    '只看 x=5 时，总价是多少？',
    'x=5 时，总价是多少？',
    '当 x=5 时，总价是多少？',
    '把 x 改成 5，总价是多少？',
  ]) {
    const app = await priceLesson('铅笔每支 4 元，正比例关系 y=4x。当 x=3 时，总价是多少？');
    assert.equal(await app.ask(follow), true, follow);
    const session = active(app);
    assert.deepEqual(session.scene, { kind: 'line', m: 4, b: 0, focusX: 5 }, follow);
    assert.match(session.messages.at(-1).text, /y=20/u, follow);
    assert.equal(session.messages.at(-2).text, follow, follow);
  }
});

test('"总价" is not guessed to be y without a priced story or with a fixed fee', async () => {
  for (const [story, follow] of [
    ['直线 y=4x，当 x=3 时，y 是多少？', '只看 x=5 时，总价是多少？'],
    ['铅笔每支 4 元，另收运费 3 元，总价 y=4x+3。当 x=3 时，总价是多少？', '只看 x=5 时，总价是多少？'],
  ]) {
    const app = await priceLesson(story);
    const before = structuredClone(active(app).scene);
    assert.equal(await app.ask(follow), false, story);
    assert.deepEqual(active(app).scene, before, story);
    assert.equal(active(app).messages.at(-1).source, 'clarification', story);
  }
});

test('"Keep the intercept and set the slope …" is one edit, with or without a following question', async () => {
  for (const [follow, expectedScene] of [
    ['Keep the intercept and set the slope to -3/4.', { kind: 'line', m: -0.75, b: -0.5 }],
    ['Keep the intercept and change the slope to -3/4.', { kind: 'line', m: -0.75, b: -0.5 }],
    ['Keep the y-intercept and set the slope to -0.75. What is y when x = -4?', { kind: 'line', m: -0.75, b: -0.5, focusX: -4 }],
    ['Keep the intercept and set the slope to -3/4. What is y when x = -4?', { kind: 'line', m: -0.75, b: -0.5, focusX: -4 }],
  ]) {
    const records = new Map();
    const storage = { getItem: key => records.get(key), setItem: (key, value) => records.set(key, value),
      removeItem: key => records.delete(key) };
    const app = createHarness({ storage });
    app.setSkill('math');
    app.setProfile('math', { grade: 8 });
    assert.equal(await app.ask('Can you show the slope and intercept of the line through (-3, -5) and (5, 7)?'), true);
    await app.explain();
    assert.equal(await app.ask(follow), true, follow);
    assert.deepEqual(active(app).scene, expectedScene, follow);
  }
  // Keeping the very field that is being changed is still a conflict, not an edit.
  const app = await lineLesson();
  const before = structuredClone(active(app).scene);
  assert.equal(await app.ask('Keep the slope and set the slope to 9.'), false);
  assert.deepEqual(active(app).scene, before);
});
