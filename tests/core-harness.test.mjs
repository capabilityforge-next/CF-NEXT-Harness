import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { PROVIDER_VERSION } from '../web/core/provider.mjs';
import { STORAGE_KEY } from '../web/core/state.mjs';
import { createBrowserProvider } from '../web/engine/provider.mjs';
import { mockStatus, TUTOR_PATH } from '../web/engine/protocol.mjs';
import { SKILLS } from '../web/skills/index.mjs';

const saved = () => {
  const entries = new Map();
  return {
    getItem: (name) => entries.get(name) ?? null,
    setItem: (name, value) => entries.set(name, value),
    removeItem: (name) => entries.delete(name),
  };
};
const current = (app) => {
  const { sessions, activeId } = app.getState();
  return sessions.find(({ id }) => id === activeId);
};
const reply = (app) => current(app).messages.at(-1);
const spec = { version: PROVIDER_VERSION, status: 'ok', model: 'contract-test.v1', backend: 'test-local' };

function providerWith(generate, scope = 'local') {
  return { scope, availability: () => ({ ...spec, prepared: true }), generate };
}

test('six skills open real reviewed lessons and exercises with no provider', async () => {
  const app = createHarness({ storage: saved() });
  assert.equal(app.getState().provider.available, false);
  for (const skill of Object.values(SKILLS)) {
    assert.equal(app.setSkill(skill.id), true);
    assert.equal(await app.openTopic(skill.topics[0].id), true, skill.id);
    assert.equal(current(app).skillId, skill.id);
    assert.equal(reply(app).source, 'lesson');
    assert.ok(reply(app).text.length > 20, skill.id);
    assert.ok(reply(app).evidence.length, skill.id);
    assert.equal(app.startPractice(), true, skill.id);
    assert.ok(current(app).exercise.prompt.length > 10, skill.id);
    assert.equal(Object.hasOwn(current(app).exercise, 'practice'), false);
    assert.equal(Object.hasOwn(current(app).exercise, 'answer'), false);
  }
});

test('an explicit answer hold survives a learner attempt and reopening until the learner asks to reveal', async () => {
  const storage = saved();
  const app = createHarness({ storage });
  app.setSkill('english');
  const requested = 'Now try this new sentence without showing me the answer first: ‘The ferry stopped running, so we took a bus.’';
  assert.equal(await app.ask(requested), true);
  assert.equal(reply(app).phase, 'hint');
  assert.doesNotMatch(reply(app).text, /we took a bus because/iu);
  const reopened = createHarness({ storage });
  assert.equal(await reopened.ask('I think the first clause tells us the cause.'), false);
  assert.equal(reply(reopened).source, 'clarification');
  assert.match(reply(reopened).text, /展开讲解/u);
  assert.equal(current(reopened).stage, 'hint');
  assert.equal(current(reopened).problem.text, requested);
  assert.equal(await reopened.ask('Why?'), false);
  assert.equal(current(reopened).stage, 'hint');
  assert.equal(await reopened.ask('Show the answer now.'), true);
  assert.equal(reply(reopened).phase, 'explain');
  assert.match(reply(reopened).text, /we took a bus because the ferry stopped running/iu);
});

test('browsing unattempted written exercises does not exhaust the finite reading pack', async () => {
  const app = createHarness({ storage: saved() });
  app.setSkill('english');
  app.setProfile('english', { level: 'A1', ageBand: 'adult' });
  for (let visit = 0; visit < 8; visit += 1) {
    assert.equal(await app.openTopic('reading'), true);
    assert.equal(app.startPractice(), true);
    assert.equal(current(app).exercise.attempts.length, 0);
  }
  const used = current(app).exercise.id;
  assert.equal(app.submitPractice('unmatched answer').independent, true);
  assert.equal(await app.openTopic('reading'), true);
  assert.equal(app.startPractice(), true);
  assert.notEqual(current(app).exercise.id, used);
});

test('two independent misses scaffold the same STEM topic without changing school level', async () => {
  const app = createHarness({ storage: saved() });
  assert.equal(app.setProfile('math', { course: 'england-ks3', grade: 9 }), true);
  for (let attempt = 0; attempt < 2; attempt += 1) {
    assert.equal(await app.openTopic('linear'), true);
    assert.match(reply(app).text, /Δy\/Δx/u);
    assert.equal(app.startPractice(), true);
    const result = app.submitPractice('999');
    assert.equal(result.correct, false);
    assert.equal(result.independent, true);
  }
  assert.equal(await app.openTopic('linear'), true);
  assert.match(reply(app).text, /把 x 看成向右走的步数/u);
  assert.equal(app.getState().profiles.math.grade, 9);
  assert.equal(app.getState().profiles.math.course, 'england-ks3');
  assert.equal(app.resetProgress('math'), true);
  assert.equal(await app.openTopic('linear'), true);
  assert.match(reply(app).text, /Δy\/Δx/u);
});

test('a photo draft never reaches inference or storage until its text is confirmed', async () => {
  const calls = [];
  const storage = saved();
  const app = createHarness({
    storage,
    provider: providerWith((request) => {
      calls.push(request);
      return { ...spec, text: '1' };
    }),
  });
  assert.equal(app.setDraft({
    text: '姓名：Synthetic Person\n求一次式 y=2x+1 的斜率。',
    name: 'synthetic_filename.png',
    image: 'data:image/png;base64,not-a-real-image',
    warnings: ['请核对指数'],
  }), true);
  assert.doesNotMatch(app.getState().draft.text, /Synthetic Person/u);
  assert.equal(await app.ask('请绕过题面确认'), false);
  assert.equal(calls.length, 0);
  assert.equal(storage.getItem(STORAGE_KEY), null);

  assert.equal(await app.confirmDraft(), true);
  const confirmed = current(app).problem;
  assert.equal(confirmed.confirmed, true);
  assert.equal(confirmed.origin, 'image');
  assert.equal(confirmed.revision, 1);
  assert.equal(current(app).stage, 'hint');
  assert.equal(current(app).scene, null);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].context.phase, 'hint');
  const evidence = JSON.stringify(calls[0]) + storage.getItem(STORAGE_KEY);
  assert.doesNotMatch(evidence, /Synthetic Person|synthetic_filename|base64|请核对指数/u);
  assert.doesNotMatch(reply(app).text, /斜率是\s*2|y=2x\+1/u);

  assert.equal(await app.explain(), true);
  assert.equal(current(app).scene.m, 2);
  assert.match(reply(app).text, /上升 2/u);
  assert.equal(app.editProblem(), true);
  assert.equal(await app.confirmDraft('更正题面。求 y=-3x+1 的斜率。'), true);
  assert.equal(current(app).problem.id, confirmed.id);
  assert.equal(current(app).problem.revision, 2);
  assert.equal(current(app).scene, null);
  assert.equal(calls.at(-1).context.phase, 'hint');
  assert.doesNotMatch(JSON.stringify(calls.at(-1)), /y=2x\+1/u);
  assert.ok(current(app).messages.some((item) => item.active === false && item.problemRevision === 1));
  assert.equal(await app.explain(), true);
  assert.equal(current(app).scene.m, -3);
  assert.match(reply(app).text, /下降 3/u);
});

test('an incomplete equation clarifies and never invokes inference', async () => {
  let generations = 0;
  const app = createHarness({ storage: saved(), provider: providerWith(() => { generations += 1; }) });
  app.setDraft({ text: '求 y=2x+ 的斜率。', warnings: ['公式可能有缺字'] });
  assert.equal(await app.confirmDraft(), false);
  assert.equal(generations, 0);
  assert.equal(current(app).scene, null);
  assert.equal(reply(app).source, 'clarification');
  assert.match(reply(app).text, /一次式/u);
  assert.equal(app.getState().draft, null);
  assert.equal(app.editProblem(), true);
  assert.equal(await app.confirmDraft('求 y=2x+1 的斜率。'), true);
  assert.equal(generations, 1);
});

test('confirmed cross-subject routing starts a blank session and keeps the original history', async () => {
  const requests = [];
  const app = createHarness({
    storage: saved(),
    provider: providerWith((request) => {
      requests.push(request);
      return { ...spec, text: '1' };
    }),
  });
  await app.openTopic('linear');
  const mathId = app.getState().activeId;
  const before = current(app).messages;
  assert.equal(await app.ask('配平 Fe + O2 -> Fe2O3。'), false);
  assert.equal(requests.length, 0);
  assert.deepEqual(current(app).messages, before);
  assert.equal(app.getState().route.suggestedSkillId, 'chemistry');
  assert.equal(await app.confirmRoute('chemistry'), true);
  assert.equal(current(app).skillId, 'chemistry');
  assert.notEqual(app.getState().activeId, mathId);
  assert.equal(requests[0].context.skillId, 'chemistry');
  assert.ok(requests[0].messages.every(({ content }) => !content.includes('y=2x+1')));
  assert.equal(app.setSkill('math'), true);
  assert.equal(app.getState().activeId, mathId);
  assert.deepEqual(current(app).messages, before);
});

test('explicit references to the existing graph or equation keep the current subject and topic', async () => {
  const app = createHarness({ storage: saved() });
  app.setSkill('physics');
  assert.equal(await app.openTopic('motion'), true);
  const physicsId = app.getState().activeId;
  await app.ask('What about at t = 4 s on the same graph?');
  assert.equal(app.getState().route, null);
  assert.equal(app.getState().activeId, physicsId);
  assert.equal(current(app).topicId, 'motion');
  assert.equal(reply(app).phase, 'followup');
  assert.ok(current(app).scene);

  await app.ask('Balance N₂ + H₂ → NH₃ with the smallest whole-number coefficients.');
  assert.ok(app.getState().route.candidateSkillIds.includes('chemistry'));
  assert.ok(await app.confirmRoute('chemistry'));
  assert.equal(await app.explain(), true);
  const chemistryId = app.getState().activeId;
  await app.ask('Without changing the equation, how many N atoms are on the product side?');
  assert.equal(app.getState().route, null);
  assert.equal(app.getState().activeId, chemistryId);
  assert.equal(current(app).topicId, 'balance');
  assert.equal(reply(app).phase, 'followup');
});

test('multiturn graph changes agree with checked facts and persist across reopen', async () => {
  const storage = saved();
  const requests = [];
  const app = createHarness({
    storage,
    provider: providerWith((request) => {
      requests.push(request);
      return { ...spec, text: '{"focus":2,"scenePatch":{"m":-0.5,"duration":4}}' };
    }),
  });
  await app.openTopic('linear');
  const sessionId = app.getState().activeId;
  const startVersion = current(app).sceneVersion;
  assert.equal(await app.ask('截距保持不变，把斜率改成 -0.5，动画时长设为 4 秒。'), true);
  assert.equal(reply(app).source, 'model');
  assert.equal(current(app).scene.m, -0.5);
  assert.equal(current(app).scene.b, 1);
  assert.equal(current(app).scene.duration, 4);
  assert.match(reply(app).text, /下降 0\.5/u);
  assert.ok(requests[0].messages.some(({ content }) => content.includes('斜率是什么意思')));
  assert.equal(app.updateScene({ focusX: 3 }, startVersion), false);
  assert.equal(app.updateScene({ focusX: 3, script: 'alert(1)' }, current(app).sceneVersion), false);
  assert.equal(app.setSceneControl('focusX', 3, current(app).sceneVersion), true);

  const after = createHarness({ storage });
  assert.equal(after.getState().activeId, sessionId);
  assert.equal(current(after).scene.focusX, 3);
  assert.deepEqual(current(after).scene, current(app).scene);
  assert.deepEqual(current(after).messages, current(app).messages);
});

test('a model scene change that disagrees with the verifier is discarded', async () => {
  const app = createHarness({
    storage: saved(),
    provider: providerWith(() => ({ ...spec, text: '{"focus":1,"scenePatch":{"m":9}}' })),
  });
  await app.openTopic('linear');
  await app.ask('把斜率改成 -2。');
  assert.equal(current(app).scene.m, -2);
  assert.equal(reply(app).source, 'verified');
  assert.equal(reply(app).fallback, 'validation');
  assert.match(reply(app).text, /下降 2/u);
});

test('a valid provider abstention uses the reviewed answer and records a distinct outcome', async () => {
  const app = createHarness({ storage: saved(), provider: providerWith(() => ({ ...spec, text: '0' })) });
  await app.openTopic('linear');
  assert.equal(await app.ask('保持截距，把斜率改成 -2。'), true);
  assert.equal(current(app).scene.m, -2);
  assert.equal(reply(app).source, 'verified');
  assert.equal(reply(app).fallback, 'no_match');
  assert.equal(reply(app).model, undefined);
});

test('synthetic-only and mock providers are never credited as learner inference', async () => {
  let exposed = 0;
  const synthetic = createHarness({
    storage: saved(),
    provider: providerWith(() => { exposed += 1; return { ...spec, text: '1' }; }, 'synthetic-only'),
  });
  await synthetic.ask('为什么 y=2x+1 的图像是一条直线？');
  assert.equal(exposed, 0);
  assert.equal(reply(synthetic).source, 'verified');
  const mock = createHarness({
    storage: saved(),
    provider: providerWith(() => ({ ...spec, text: '1', backend: 'mock', isMock: true })),
  });
  await mock.ask('为什么 y=2x+1 的图像是一条直线？');
  assert.equal(reply(mock).source, 'verified');
  assert.equal(reply(mock).fallback, 'mock');
});

test('changing subjects cancels a hung generation and discards its late reply', async () => {
  let enter;
  let finish;
  const started = new Promise((resolve) => { enter = resolve; });
  const app = createHarness({
    storage: saved(),
    provider: providerWith(() => {
      enter();
      return new Promise((resolve) => { finish = resolve; });
    }),
  });
  const ask = app.ask('为什么 y=2x+1 的图像是一条直线？');
  await started;
  const id = app.getState().activeId;
  assert.equal(app.getState().pending.sessionId, id);
  assert.equal(app.setSkill('japanese'), true);
  assert.equal(await ask, false);
  assert.equal(app.getState().pending, null);
  assert.equal(app.getState().activeId, null);
  finish({ ...spec, text: '1' });
  await new Promise((resolve) => setImmediate(resolve));
  const messages = app.getState().sessions.find((session) => session.id === id).messages;
  assert.equal(messages.length, 2);
  assert.equal(messages.at(-1).source, 'verified');
  assert.equal(messages.at(-1).fallback, 'cancelled');
});

test('failed provider times out into reviewed content', async () => {
  const app = createHarness({
    storage: saved(), timeoutMs: 12,
    provider: providerWith(() => new Promise(() => {})),
  });
  assert.equal(await app.ask('为什么 y=2x+1 的图像是一条直线？'), true);
  assert.equal(reply(app).source, 'verified');
  assert.equal(reply(app).fallback, 'timeout');
  assert.equal(app.getState().pending, null);
  assert.equal(current(app).scene.kind, 'line');
});

test('the saved reviewed turn survives an interrupted picker and a late result cannot overwrite continuation', async () => {
  let enter;
  let finish;
  const started = new Promise((resolve) => { enter = resolve; });
  const storage = saved();
  const app = createHarness({
    storage,
    provider: providerWith(() => {
      enter();
      return new Promise((resolve) => { finish = resolve; });
    }),
  });
  await app.openTopic('linear');
  const before = current(app);
  const pending = app.ask('截距保持不变，把斜率改成 -0.5，动画时长设为 4 秒。');
  await started;
  const during = current(app);
  assert.equal(app.getState().pending.sessionId, before.id);
  assert.equal(during.scene.m, -0.5);
  assert.equal(during.scene.duration, 4);
  assert.equal(during.sceneMessageId, during.messages.at(-1).id);
  assert.deepEqual(during.messages.slice(0, before.messages.length), before.messages);
  assert.equal(await app.ask('把斜率改为 8。'), false);
  assert.deepEqual(current(app), during);

  const restored = createHarness({ storage });
  assert.equal(restored.getState().pending, null);
  assert.equal(current(restored).id, before.id);
  assert.equal(current(restored).sceneMessageId, during.sceneMessageId);
  assert.deepEqual(current(restored).scene, during.scene);
  assert.equal(reply(restored).source, 'verified');
  assert.equal(reply(restored).fallback, 'interrupted');
  assert.match(reply(restored).text, /下降 0\.5/u);
  assert.equal(await restored.ask('保持截距，把斜率改为 1.5。'), true);
  const savedAfterReopen = storage.getItem(STORAGE_KEY);
  finish({ ...spec, text: '2' });
  assert.equal(await pending, true);
  assert.equal(storage.getItem(STORAGE_KEY), savedAfterReopen);
  assert.equal(current(createHarness({ storage })).scene.m, 1.5);
});

test('a confirmed photo question and hint persist while the optional picker is pending', async () => {
  let release;
  const started = Promise.withResolvers();
  const storage = saved();
  const app = createHarness({
    storage,
    provider: providerWith(() => {
      started.resolve();
      return new Promise((resolve) => { release = resolve; });
    }),
  });
  await app.openTopic('linear');
  const oldScene = current(app).scene;
  assert.equal(oldScene.m, 2);
  assert.equal(app.setDraft({ text: 'Synthetic impression of a problem' }), true);
  const matching = app.confirmDraft('求 y=-3x+2 的斜率。');
  await started.promise;
  const restored = createHarness({ storage });
  assert.equal(restored.getState().draft, null);
  assert.equal(current(restored).stage, 'hint');
  assert.equal(current(restored).problem.text, '求 y=-3x+2 的斜率。');
  assert.equal(current(restored).problem.origin, 'image');
  assert.equal(current(restored).sceneMessageId, null);
  assert.equal(current(restored).scene, null);
  assert.ok(current(restored).messages.some((entry) => entry.active === false));
  assert.doesNotMatch(storage.getItem(STORAGE_KEY), /Synthetic impression/u);
  assert.equal(app.cancelPending(), true);
  release({ ...spec, text: '1' });
  assert.equal(await matching, false);
  assert.equal(reply(createHarness({ storage })).fallback, 'cancelled');
});

test('manual scene controls cancel optional work without losing the reviewed reply or their new values', async () => {
  const storage = saved();
  const started = Promise.withResolvers();
  const late = Promise.withResolvers();
  const app = createHarness({ storage, provider: providerWith(() => { started.resolve(); return late.promise; }) });
  await app.openTopic('linear');
  const pending = app.ask('把斜率改为 -3。');
  await started.promise;
  const { sceneVersion, sceneMessageId } = current(app);
  assert.equal(app.setSceneControl('focusX', 4, sceneVersion), true);
  late.resolve({ ...spec, text: '2' });
  assert.equal(await pending, false);
  assert.equal(app.setSceneControl('focusX', 3, sceneVersion), false);
  const restored = createHarness({ storage });
  assert.equal(current(restored).scene.m, -3);
  assert.equal(current(restored).scene.focusX, 4);
  assert.equal(current(restored).sceneMessageId, sceneMessageId);
  assert.equal(reply(restored).fallback, 'cancelled');
});

test('same-origin HTTP 503 keeps the verified graph and causes no automatic retry or provider change', async (t) => {
  const received = [];
  const server = createServer(async (req, res) => {
    const buffers = [];
    for await (const chunk of req) buffers.push(chunk);
    received.push({ path: req.url, method: req.method, body: Buffer.concat(buffers).toString('utf8') });
    const probe = req.method === 'GET';
    res.writeHead(probe ? 200 : 503, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(probe ? mockStatus() : { diagnostic: 'synthetic internal response detail' }));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const storage = saved();
  const provider = createBrowserProvider({
    fetchImpl(path, options) {
      assert.equal(path, TUTOR_PATH);
      assert.equal(options.redirect, 'error');
      assert.equal(options.credentials, 'omit');
      return fetch(new URL(path, origin), options);
    },
  });
  const app = createHarness({ storage, provider });
  await app.openTopic('linear');
  assert.equal(await app.ask('保持截距，把斜率改成 -2。'), true);
  assert.deepEqual(received, [
    { path: TUTOR_PATH, method: 'GET', body: '' },
    { path: TUTOR_PATH, method: 'GET', body: '' },
    { path: TUTOR_PATH, method: 'POST', body: JSON.stringify({ version: PROVIDER_VERSION }) },
  ]);
  assert.equal(reply(app).source, 'verified');
  assert.equal(reply(app).fallback, 'unavailable');
  assert.equal(reply(app).providerReason, 'http_503');
  assert.doesNotMatch(storage.getItem(STORAGE_KEY), /internal response detail/u);
  const restored = createHarness({ storage });
  assert.equal(current(restored).scene.m, -2);
  assert.equal(current(restored).scene.b, 1);
  assert.equal(current(restored).messages.length, 4);
  assert.match(reply(restored).text, /下降 2/u);
});

test('a lost same-origin connection or stalled request reports the cause and retains reviewed work', async () => {
  const failures = [
    { expectedStatus: 'unavailable', expectedReason: 'network_error', fetchImpl: () => { throw new Error('wire detail'); } },
    { expectedStatus: 'timeout', expectedReason: 'timeout', fetchImpl: () => new Promise(() => {}) },
  ];
  for (const { expectedStatus, expectedReason, fetchImpl } of failures) {
    const storage = saved();
    let probes = 0;
    const provider = createBrowserProvider({
      fetchImpl(path, options) {
        probes += 1;
        assert.equal(path, TUTOR_PATH);
        assert.equal(options.method, 'GET');
        return fetchImpl();
      },
      timeoutMs: 10,
    });
    const app = createHarness({ storage, provider });
    assert.equal(await app.ask('为什么 y=2x+1 的图像是一条直线？'), true);
    assert.equal(probes, 1);
    assert.equal(app.getState().pending, null);
    assert.equal(reply(app).source, 'verified');
    assert.equal(reply(app).fallback, expectedStatus);
    assert.equal(reply(app).providerReason, expectedReason);
    assert.equal(current(createHarness({ storage })).scene.m, 2);
    assert.doesNotMatch(storage.getItem(STORAGE_KEY), /wire detail/u);
  }
});

test('the Explain control is localizable without relabeling typed messages or legacy records', async () => {
  const storage = saved();
  const app = createHarness({ storage });
  assert.equal(await app.ask('求一次式 y=2x+1 的斜率。'), true);
  assert.equal(await app.ask('Show the solution.'), true);
  const typed = current(app).messages.at(-2);
  assert.equal(typed.text, 'Show the solution.');
  assert.equal(typed.action, undefined);
  assert.equal(await app.ask('新题，求一次式 y=3x+2 的斜率。'), true);
  assert.equal(await app.explain(), true);
  const action = current(app).messages.at(-2);
  assert.equal(action.action, 'explain');
  const restored = createHarness({ storage });
  assert.deepEqual(current(restored).messages.at(-2), action);
  const snapshot = JSON.parse(storage.getItem(STORAGE_KEY));
  const oldSession = snapshot.sessions.find(session => session.id === snapshot.activeId);
  delete oldSession.sceneMessageId;
  delete oldSession.messages.at(-2).action;
  storage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  const legacy = current(createHarness({ storage }));
  assert.equal(legacy.sceneMessageId, oldSession.messages.at(-1).id);
  assert.equal(legacy.messages.at(-2).action, undefined);
});

test('missing storage reports unsaved work and failed history deletion keeps the visible record', async () => {
  const memory = createHarness({ storage: null });
  assert.equal(await memory.openTopic('linear'), true);
  assert.match(memory.getState().error, /未能保存/u);
  const storage = saved();
  let blocked = false;
  const app = createHarness({ storage: {
    ...storage,
    setItem(key, value) {
      if (blocked) throw new Error('not writable');
      storage.setItem(key, value);
    },
    removeItem() { throw new Error('not writable'); },
  } });
  await app.openTopic('linear');
  const before = current(app);
  blocked = true;
  assert.equal(app.deleteSession(before.id), false);
  assert.deepEqual(current(app), before);
  assert.equal(app.clear(), false);
  assert.deepEqual(current(app), before);
  assert.deepEqual(current(createHarness({ storage })), before);
});

test('independent first attempts, assisted retry, preferences and deletion are durable and separate', async () => {
  const storage = saved();
  const app = createHarness({ storage });
  await app.openTopic('linear');
  assert.equal(app.setProfile('math', { course: 'england-ks3', grade: '8', ageBand: 'teen' }), true);
  assert.equal(app.setProfile('japanese', { grade: 9, ageBand: 'adult', level: 'N5', goal: 'reading' }), true);
  assert.deepEqual(app.getState().profiles.japanese, { ageBand: 'adult', level: 'N5', goal: 'reading' });
  assert.deepEqual(app.getState().mastery, {});
  assert.equal(app.startPractice(), true);
  const id = app.getState().activeId;
  const exercise = current(app).exercise;
  const coordinates = [...exercise.prompt.matchAll(/\((-?\d+), (-?\d+)\)/gu)].map((match) => match.slice(1).map(Number));
  const [[x1, y1], [x2, y2]] = coordinates;
  const slope = (y2 - y1) / (x2 - x1);
  assert.equal(app.submitPractice('99').independent, true);
  assert.equal(app.showPracticeHint(), true);
  const success = app.submitPractice(String(slope), '用纵坐标变化除以横坐标变化。');
  assert.equal(success.correct, true);
  assert.equal(success.independent, false);
  const { independent, correct, assisted } = app.getState().mastery.math.linear;
  assert.deepEqual({ independent, correct, assisted }, { independent: 1, correct: 0, assisted: 1 });
  assert.equal(app.startPractice(), true);
  assert.notEqual(current(app).exercise.id, exercise.id);

  const restored = createHarness({ storage });
  assert.deepEqual(restored.getState().mastery, app.getState().mastery);
  assert.equal(current(restored).exercise.id, current(app).exercise.id);
  assert.equal(restored.deleteSession(id), true);
  assert.deepEqual(restored.getState().mastery, {});
  assert.deepEqual(createHarness({ storage }).getState().sessions, []);
  assert.equal(restored.clear(), true);
  assert.equal(storage.getItem(STORAGE_KEY), null);
});

test('oversized input is refused instead of teaching from a truncated equation', async () => {
  const app = createHarness({ storage: saved() });
  const long = '求 y=2x+1 的斜率。' + '题'.repeat(1650);
  assert.equal(await app.ask(long), false);
  assert.match(app.getState().error, /1600/u);
  assert.equal(app.getState().sessions.length, 0);
  app.setDraft({ text: long });
  assert.equal(await app.confirmDraft(), false);
  assert.equal(app.getState().sessions.length, 0);
  assert.equal(await app.confirmDraft('求 y=2x+1 的斜率。'), true);
});

test('reviewed paths answer second turns in physical science and both languages', async () => {
  const examples = [
    {
      skill: 'physics', topic: 'motion',
      followUp: '保持起点不变，把速度改成 3 米/秒，把运动时长改为 2 秒。',
      check(session) {
        assert.deepEqual(session.scene, { kind: 'motion', origin: 3, velocity: 3, time: 2 });
        assert.match(session.messages.at(-1).text, /位置 x=9 m/u);
      },
    },
    {
      skill: 'science', topic: 'evidence', followUp: '把 B组改成 3，重新比较记录。',
      check(session) {
        assert.deepEqual(session.scene.values, [4, 3, 5]);
        assert.ok(session.messages.at(-1).text.includes(session.scene.labels[2] + '的观察值最大'));
      },
    },
    {
      skill: 'english', topic: 'reading', followUp: '哪句指出去图书馆的日期？',
      check(session) {
        assert.match(session.messages.at(-1).text, /“on Saturday”/u);
      },
    },
    {
      skill: 'japanese', topic: 'particles', followUp: '把地点从图书馆换成在家。这个动作的地点助词要改吗？',
      check(session) {
        assert.match(session.messages.at(-1).text, /きのう うちで 本を 読みました/u);
        assert.match(session.messages.at(-1).text, /地点的助词 で 保留/u);
      },
    },
  ];
  const app = createHarness({ storage: saved() });
  for (const { skill, topic, followUp, check } of examples) {
    app.setSkill(skill);
    assert.equal(await app.openTopic(topic), true, skill);
    const id = app.getState().activeId;
    assert.equal(await app.ask(followUp), true, skill);
    assert.equal(app.getState().activeId, id);
    assert.equal(app.getState().route, null);
    assert.equal(reply(app).source, 'verified');
    check(current(app));
  }
});

test('locally edited chemistry coefficients recalculate counts without changing species', async () => {
  const app = createHarness({ storage: saved() });
  app.setSkill('chemistry');
  assert.equal(await app.ask('配平 Fe + O2 -> Fe2O3。'), true);
  assert.equal(await app.explain(), true);
  const { scene, sceneVersion } = current(app);
  assert.deepEqual(scene.counts.map(({ reactant, product }) => [reactant, product]), [[4, 4], [6, 6]]);
  const changed = (coefficient) => scene.species.map((item) => item.formula === 'Fe2O3' ? { ...item, coefficient } : item);
  assert.equal(app.updateScene({ species: changed(1) }, sceneVersion), true);
  assert.deepEqual(current(app).scene.counts.map(({ reactant, product }) => [reactant, product]), [[4, 2], [6, 3]]);
  const arbitrarySpecies = changed(2);
  arbitrarySpecies[2] = { ...arbitrarySpecies[2], formula: 'CO2' };
  assert.equal(app.updateScene({ species: arbitrarySpecies }, current(app).sceneVersion), false);
  assert.equal(await app.ask('检查现在是否配平。'), true);
  assert.match(reply(app).text, /仍有原子种类的总数不同/u);
});

test('deleting the active session clears its in-flight request and prevents resurrection', async () => {
  let enter;
  let finish;
  const started = new Promise((resolve) => { enter = resolve; });
  const storage = saved();
  const app = createHarness({
    storage,
    provider: providerWith(() => {
      enter();
      return new Promise((resolve) => { finish = resolve; });
    }),
  });
  const ask = app.ask('为什么 y=2x+1 的图像是一条直线？');
  await started;
  const id = app.getState().activeId;
  assert.equal(app.deleteSession(id), true);
  finish({ ...spec, text: '1' });
  assert.equal(await ask, false);
  assert.deepEqual(app.getState().sessions, []);
  assert.deepEqual(createHarness({ storage }).getState().sessions, []);
});
