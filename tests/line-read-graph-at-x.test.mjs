import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';

async function lineLesson() {
  const records = new Map();
  const storage = { getItem: key => records.get(key), setItem: (key, value) => records.set(key, value),
    removeItem: key => records.delete(key) };
  const app = createHarness({ storage });
  app.setSkill('math');
  assert.equal(await app.ask('Find y for x=4 in y=2x+1.'), true);
  await app.explain();
  return app;
}
const active = app => {
  const state = app.getState();
  return state.sessions.find(({ id }) => id === state.activeId);
};
const last = session => session.messages.at(-1);

test('"read the graph at x = N" re-reads the saved line at that x', async () => {
  for (const follow of [
    'Now read the graph at x=2.', 'Read the graph at x=2.', 'Now read the graph at x = 2', 'Read it at x=2.',
    'Please read the line at x=2.', 'Now read y at x=2.', 'Read the graph when x is 2.', 'Now look at x=2.',
    'Look at the graph at x=2.',
  ]) {
    const app = await lineLesson();
    assert.equal(await app.ask(follow), true, follow);
    const session = active(app);
    assert.equal(last(session).source, 'verified', follow);
    assert.equal(session.scene.focusX, 2, follow);
    assert.equal(session.scene.m, 2, follow);
    assert.equal(session.scene.b, 1, follow);
  }
});

test('a read request with a conflicting or malformed x still asks first', async () => {
  for (const follow of ['Read the graph at x=2 and x=5.', 'Read the graph at x=abc.', 'Read the graph at.']) {
    const app = await lineLesson();
    await app.ask(follow);
    const session = active(app);
    assert.equal(last(session).source, 'clarification', follow);
    assert.equal(session.scene.focusX, 4, follow);
  }
});

test('reading at x after a slope change keeps the changed line', async () => {
  const app = await lineLesson();
  await app.ask('Keep the intercept. Set the slope to -0.5 at x=4.');
  await app.ask('Now read the graph at x=2.');
  const session = active(app);
  assert.equal(last(session).source, 'verified');
  assert.deepEqual([session.scene.m, session.scene.b, session.scene.focusX], [-0.5, 1, 2]);
});

test('Chinese "读一下 x=N 处的图" re-reads the saved line at that x', async () => {
  for (const follow of [
    '现在读一下 x=2 处的图。', '读一下 x=2 处的图', '现在看一下 x = 2 时的图。', '请查看 x=2 处的值。',
    '现在读一下图在 x=2 处的值。',
  ]) {
    const app = await lineLesson();
    assert.equal(await app.ask(follow), true, follow);
    const session = active(app);
    assert.equal(last(session).source, 'verified', follow);
    assert.deepEqual([session.scene.m, session.scene.b, session.scene.focusX], [2, 1, 2], follow);
  }
});

test('Chinese read requests with extra or conflicting content still ask first', async () => {
  for (const follow of ['现在读一下 x=2 和 x=5 处的图。', '现在读一下 x=2 处的图，并把斜率改成 9。', '现在读一下 x=abc 处的图。']) {
    const app = await lineLesson();
    await app.ask(follow);
    const session = active(app);
    assert.equal(last(session).source, 'clarification', follow);
    assert.deepEqual([session.scene.m, session.scene.focusX], [2, 4], follow);
  }
});
