import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';

async function lineLesson() {
  const records = new Map();
  const storage = { getItem: key => records.get(key), setItem: (key, value) => records.set(key, value),
    removeItem: key => records.delete(key) };
  const app = createHarness({ storage });
  app.setSkill('math');
  assert.equal(await app.ask('Learner fixture: Find y at x = 4 if y = 2x + 3.'), true);
  await app.explain();
  return app;
}
const active = app => {
  const state = app.getState();
  return state.sessions.find(({ id }) => id === state.activeId);
};

test('"Keep the intercept." after the x reading holds the intercept, like the leading form', async () => {
  for (const [follow, m] of [
    ['Set slope to 1.5, x = 4. Keep the intercept.', 1.5],
    ['Set slope to -1, x = 4. Keep the intercept.', -1],
    ['Keep the intercept. Set slope to 1.5, x = 4.', 1.5],
  ]) {
    const app = await lineLesson();
    assert.equal(await app.ask(follow), true, follow);
    const session = active(app);
    assert.equal(session.messages.at(-1).source, 'verified', follow);
    assert.deepEqual(session.scene, { kind: 'line', m, b: 3, focusX: 4 }, follow);
  }
});

test('a trailing hold that contradicts the change or the line still asks first', async () => {
  for (const follow of [
    'Set slope to 1.5, x = 4. Keep the slope.',
    'Set slope to 1.5, x = 4. Keep the intercept at 9.',
    'Set slope to 1.5, x = 4. Keep the intercept and the slope.',
  ]) {
    const app = await lineLesson();
    await app.ask(follow);
    const session = active(app);
    assert.equal(session.messages.at(-1).source, 'clarification', follow);
    assert.deepEqual(session.scene, { kind: 'line', m: 2, b: 3, focusX: 4 }, follow);
  }
});
