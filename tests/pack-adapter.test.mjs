import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { packs, SKILLS } from '../web/skills/index.mjs';
import { PACKS } from '../web/packs/registry.mjs';
import { createPackSet, derivePack, practicePack } from '../web/packs/adapter.mjs';
import fake from './fixtures/packs/fake-density.mjs';

// The registry is a static import. The test copies web/ and replaces the registry in the copy only.
let root;
let app;
let learning;
before(async () => {
  root = await mkdtemp(join(tmpdir(), 'cfnext-pack-'));
  await cp(fileURLToPath(new URL('../web', import.meta.url)), join(root, 'web'), {
    recursive: true, filter: source => !source.endsWith('/assets'),
  });
  await cp(fileURLToPath(new URL('./fixtures/packs/fake-density.mjs', import.meta.url)), join(root, 'web/packs/fake.mjs'));
  await writeFile(join(root, 'web/packs/registry.mjs'), "import fake from './fake.mjs';\nexport const PACKS = [fake];\n");
  const load = path => import(pathToFileURL(join(root, 'web', path)).href);
  app = { ...await load('core/harness.mjs'), ...await load('skills/index.mjs') };
  learning = await load('i18n/learning.mjs');
});
after(() => rm(root, { recursive: true, force: true }));

function memory() {
  let value = null;
  return { getItem: () => value, setItem: (_, next) => { value = next; }, removeItem: () => { value = null; } };
}

function open(storage = memory()) {
  const harness = app.createHarness({ storage });
  harness.setSkill('physics');
  const current = () => {
    const state = harness.getState();
    return state.sessions.find(({ id }) => id === state.activeId);
  };
  return { harness, storage, current, last: () => current().messages.at(-1) };
}

test('an empty registry leaves the built-in subjects unchanged', () => {
  if (PACKS.length) return;
  assert.deepEqual(packs.rejected, []);
  assert.equal(Object.values(SKILLS).flatMap(({ topics }) => topics).length, 17);
});

test('invalid or colliding packs are rejected without affecting the others', () => {
  const set = createPackSet([
    { ...fake, api: 2 }, { ...fake, skillId: 'history' }, { ...fake, id: 'motion' },
    { ...fake, title: ['only one'] }, { ...fake, derive: null }, fake, { ...fake },
  ], SKILLS);
  assert.deepEqual(set.rejected.map(({ reason }) => reason), ['api', 'skillId', 'id', 'title', 'derive', 'id']);
  assert.equal(set.get('physics', 'fake-density'), fake);
});

test('a throwing or malformed pack falls back to a clarification', () => {
  for (const derive of [() => { throw new Error('boom'); }, () => ({ support: 'supported', answer: [] })]) {
    assert.equal(derivePack({ ...fake, derive }, { text: 'x' }).support, 'clarify');
  }
  assert.equal(practicePack({ ...fake, practice: () => ({ key: 'a' }) }, Math.random, {}), null);
});

test('a typed pack question gets a hint first, then the answer, in every layer', async () => {
  const { harness, current, last } = open();
  assert.equal(await harness.ask('求密度:质量 200 g,体积 100 cm³'), true);
  assert.equal(current().topicId, 'fake-density');
  assert.equal(last().phase, 'hint');
  assert.doesNotMatch(JSON.stringify(last()), /= 2 g/u);

  assert.equal(await harness.explain(), true);
  assert.match(last().text, /density = 2 g/u);
  assert.equal(last().evidence[0].id, 'physics.fake-density');
  assert.match(learning.learningTurn(last(), 'ko').text, /^\[ko\] density = 2/u);
});

test('follow-ups stay bound to the pack problem despite physics motion rules', async () => {
  const { harness, current, last } = open();
  await harness.ask('密度:质量 200 g,体积 100 cm³');
  await harness.explain();
  const problem = current().problem;
  assert.equal(await harness.ask('把质量改为 300 g'), true);
  assert.equal(current().topicId, 'fake-density');
  assert.match(last().text, /density = 3 g/u);
  assert.deepEqual(current().problem, problem);
  assert.equal(await harness.ask('为什么?'), true);
  assert.equal(current().topicId, 'fake-density');
});

test('a missing condition is asked for and can be supplied in the next turn', async () => {
  const { harness, current, last } = open();
  assert.equal(await harness.ask('密度题:质量 200 g'), false);
  assert.equal(last().source, 'clarification');
  assert.match(learning.learningTurn(last(), 'en').text, /^\[en\] Give the volume/u);
  assert.equal(await harness.ask('体积 100 cm³'), true);
  assert.equal(current().topicId, 'fake-density');
  assert.equal(last().phase, 'hint');
});

test('a question for another subject still asks before leaving the pack', async () => {
  const { harness, current } = open();
  await harness.ask('密度:质量 200 g,体积 100 cm³');
  assert.equal(await harness.ask('画出 y = 2x + 1,求 x = 4 时的 y'), false);
  assert.ok(harness.getState().route.candidateSkillIds.includes('math'));
  assert.equal(current().topicId, 'fake-density');
});

test('leaving a pack topic opens a built-in lesson in a new session', async () => {
  const { harness, current } = open();
  await harness.ask('密度:质量 200 g,体积 100 cm³');
  const first = current().id;
  await harness.ask('机器人从 0 米处以 2 米/秒匀速运动 3 秒,位置在哪里?');
  assert.equal(current().topicId, 'motion');
  assert.notEqual(current().id, first);
});

test('the topic card, practice and reload work, and the answer is not exposed early', async () => {
  const { harness, storage, current, last } = open();
  assert.equal(learning.learningTopic(app.SKILLS.physics, app.SKILLS.physics.topics.at(-1), 'ja').title, '[ja] Fake density');
  await harness.openTopic('fake-density');
  assert.equal(last().source, 'lesson');
  assert.equal(harness.startPractice(), true);
  assert.equal(current().exercise.copy.explanation, undefined);
  assert.doesNotMatch(JSON.stringify(current().exercise), /answer is 3/u);
  assert.match(learning.learningExercise(current().exercise, 'es').prompt, /^\[es\] mass \d+ g, volume \d+ cm³$/u);
  assert.equal(harness.submitPractice('3 g/cm³').correct, true);
  assert.match(learning.learningExercise(current().exercise, 'es').feedback, /\[es\] the answer is 3/u);

  const reloaded = open(storage);
  assert.equal(reloaded.current().topicId, 'fake-density');
});
