import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { STORAGE_KEY } from '../web/core/state.mjs';
import { coreText, hasTranslation, LOCALES } from '../web/i18n/index.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';

function memory() {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}
const active = app => app.getState().sessions.find(({ id }) => id === app.getState().activeId);
const latest = app => active(app).messages.at(-1);
const stored = storage => {
  const data = JSON.parse(storage.getItem(STORAGE_KEY));
  return data.sessions.find(({ id }) => id === data.activeId);
};
const truth = (storage) => {
  const { id, topicId, problem, scene, sceneVersion, sceneMessageId, context, lastQuestion, stage, exercise, teachingSteps } = stored(storage);
  return structuredClone({ id, topicId, problem, scene, sceneVersion, sceneMessageId, context, lastQuestion, stage, exercise, teachingSteps });
};

function localClarification(message) {
  assert.equal(message.source, 'clarification');
  assert.ok(hasTranslation(message.text));
  for (const { id } of LOCALES) {
    const text = coreText(message.text, {}, id);
    assert.ok(text && (id === 'zh-Hans' || text !== message.text), id);
    if (['en', 'es', 'ko'].includes(id)) assert.doesNotMatch(text, /\p{Script=Han}/u, id);
  }
}

test('checked geometry separates temporary hypotheses, explicit edits, and the original', async () => {
  const storage = memory();
  let app = createHarness({ storage });
  const subject = 'Triangle RST has a marked right angle at S. RS = 8 cm and ST = 15 cm. Find RT.';
  app.setDraft({ text: subject });
  assert.equal(await app.confirmDraft(subject, {
    triangle: { kind: 'triangle', points: ['R', 'S', 'T'], legs: [8, 15], unit: 'cm' },
    diagramFacts: { points: 'R, S, T', rightAngle: '∠RST=90°' }, diagramSource: 'student-checked',
  }), true);
  const beforeReveal = truth(storage);
  assert.equal(await app.ask('If RS were 20 centimeters instead, how long would RT be?'), false);
  localClarification(latest(app));
  assert.deepEqual(truth(storage), beforeReveal);
  assert.equal(await app.explain(), true);
  assert.match(latest(app).text, /17 cm/u);

  const original = truth(storage);
  for (const [hypothesis, expected] of [
    ['If RS were 20 centimeters instead, how long would RT be?', '25'],
    ['What length would RT have if side RS were twice its current length? Keep ST as drawn.', '21.9317'],
    ['Si el lado SR midiera 12,5 centímetros, ¿cuánto mediría RT?', '19.5256'],
    ['如果 ST 长为 6 厘米，那么 RT 有多长？', '10'],
    ['假設 RS 長為 20 公分，那麼 RT 有多長？', '25'],
    ['STを 6センチに変えたら、斜辺RTの長さはいくらですか？', '10'],
    ['RS가 20센티미터라면, RT의 길이는 얼마인가요?', '25'],
  ]) {
    assert.equal(await app.ask(hypothesis), true, hypothesis);
    assert.equal(latest(app).source, 'lesson', hypothesis);
    assert.equal(latest(app).diagramReference, 'earlier');
    for (const { id } of LOCALES) {
      const { text } = learningTurn(latest(app), id);
      assert.ok(text.includes(expected + ' cm'), hypothesis + ' ' + id);
      assert.match(text, /90°/u);
    }
    assert.deepEqual(truth(storage), original, hypothesis);
  }
  app = createHarness({ storage });
  assert.deepEqual(truth(storage), original);
  for (const [question, expected] of [
    ['Set RS to 20 centimeters. How long is RT now?', [20, 15]],
    ['Set TS to 21 cm. What length would RT have?', [20, 21]],
    ['Cambia el lado SR a 12,5 centímetros, ¿cuánto mide RT?', [12.5, 21]],
    ['把 ST 改为 24 厘米，那么 RT 有多长？', [12.5, 24]],
    ['將 RS 改為 7 公分，那麼 RT 有多長？', [7, 24]],
    ['STを 10センチに変えて、斜辺RTの長さはいくらですか？', [7, 10]],
    ['RS를 24센티미터로 바꿔 주세요, RT의 길이는 얼마인가요?', [24, 10]],
  ]) {
    const previous = truth(storage);
    assert.equal(await app.ask(question), true, question);
    const now = truth(storage);
    assert.equal(now.id, original.id);
    assert.deepEqual(now.problem, original.problem, question);
    assert.deepEqual(now.scene, { ...original.scene, legs: expected }, question);
    assert.equal(now.sceneVersion, previous.sceneVersion + 1);
    assert.deepEqual(latest(app).geometry.before.legs, previous.scene.legs);
    assert.equal(latest(app).source, 'verified');
    for (const { id } of LOCALES) {
      const result = learningTurn(latest(app), id);
      assert.match(result.text, /90°/u, id);
      assert.ok(result.text.includes(String(Number(Math.hypot(...expected).toFixed(4)))), id);
    }
  }
  const checked = truth(storage);
  for (const input of [
    'If RS were 13 cm, how long would ST be?', 'If RT were 18 cm, what is the hypotenuse?',
    'If RX were 11 cm, how long would RT be?', 'If that side were 13 cm, how long would RT be?',
    'If RS were 19 cm and ST were 23 cm, how long would RT be?',
    'What is RT if RS were 1..5 cm?', 'What is RT if RS were 2, cm?',
    'What length would RT have if RS were twice its current length? Keep RS unchanged.',
    'What length would RT have if RS were half its original length?',
    'If RS were 5 meters, how long would RT be?', 'Change RS to 0 cm.', 'If angle S were 80°, how long would RT be?',
    'If RS were 13 cm, how long is the hypotenuse and what is the area?',
  ]) {
    assert.equal(await app.ask(input), false, input);
    localClarification(latest(app));
    assert.deepEqual(truth(storage), checked, input);
  }
  app = createHarness({ storage });
  assert.deepEqual(truth(storage), checked);
  assert.equal(await app.ask('How long is RT now?'), true);
  assert.match(latest(app).text, /26 cm/u);
  assert.equal(app.startPractice(), true);
  assert.notEqual(active(app).exercise.prompt, subject);
  assert.equal(await app.ask('Find y for x=2 in y=5x+3.'), true);
  assert.equal(active(app).topicId, 'linear');
  assert.notEqual(active(app).id, original.id);
  assert.ok(app.getState().sessions.some(({ id }) => id === original.id));
});

test('a Japanese particles lesson keeps its action sentence when comparing destinations, means, and another place', async () => {
  const store = memory();
  let app = createHarness({ storage: store });
  app.setSkill('japanese');
  app.setProfile('japanese', { level: 'N5', ageBand: 'adult' });
  const anchor = '今朝、うちで手紙を書きました。';
  const starter = '「' + anchor + '」の「で」は何を表しますか？';
  assert.equal(await app.ask(starter), true);
  assert.equal(await app.explain(), true);
  const checked = truth(store);

  const examples = [
    ['「会社に行きます」とはどう違いますか？', '会社に', 'destination'],
    ['じゃあ、地下鉄で会社に行く場合の「で」は？', '地下鉄で', 'transport'],
    ['バスで帰る場合は', 'バスで', 'transport'],
    ['「図書館で手紙を書きました。」でも同じ使い方ですか？', '図書館で', 'place'],
  ];
  for (const [question, phrase, role] of examples) {
    assert.equal(await app.ask(question), true, question);
    assert.equal(active(app).id, checked.id);
    assert.deepEqual(active(app).problem, checked.problem);
    assert.equal(active(app).topicId, 'particles');
    assert.equal(app.getState().sessions.length, 1);
    const turn = latest(app);
    assert.equal(turn.source, 'verified');
    assert.equal(turn.evidence[0].id, 'japanese.particles.current-context');
    assert.equal(turn.particleStudy.anchor.sentence, anchor);
    assert.deepEqual(turn.particleStudy.samples.map(({ phrase, role }) => [phrase, role]), [[phrase, role]]);
    for (const { id } of LOCALES) {
      const view = learningTurn(turn, id);
      assert.equal(view.displayLocale, id);
      assert.equal(view.hasLegacyProse, false);
      assert.ok(view.parts.some(part => part.lang === 'ja' && part.text === anchor));
      assert.ok(view.text.includes(phrase));
      assert.doesNotMatch(view.text, /これは 私の ノートです|notebook/u);
    }
    app = createHarness({ storage: store });
    assert.equal(stored(store).context.particleAnchor, anchor);
  }

  const before = truth(store);
  for (const text of ['じゃあ駅には？', '「公園に本を読みます」の「に」は？',
    '「会社に行きます」と「学校で手紙を書きます」と「バスで帰ります」はどう違いますか？']) {
    assert.equal(await app.ask(text), false, text);
    localClarification(latest(app));
    assert.deepEqual(truth(store), before, text);
  }
  assert.equal(await app.ask('では、自転車で駅に行くときの「で」は何を表しますか？'), true);
  assert.match(learningTurn(latest(app), 'en').text, /means of transport/u);
  assert.equal(app.startPractice(), true);
  assert.match(active(app).exercise.prompt, /___/u);
  assert.notEqual(active(app).exercise.prompt, anchor);
  await app.openTopic('reading');
  assert.equal(active(app).topicId, 'reading');
  assert.notEqual(active(app).id, checked.id);
});
