import test from 'node:test';
import assert from 'node:assert/strict';
import { createHarness } from '../web/core/harness.mjs';
import { teachingStepText } from '../web/i18n/teaching-steps.mjs';
import { validateTeachingSteps } from '../web/scene/teaching-steps.mjs';

function saved() {
  const memory = new Map();
  return { getItem: key => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value),
    removeItem: key => memory.delete(key) };
}
const current = app => app.getState().sessions.find(({ id }) => id === app.getState().activeId);
const reply = app => current(app).messages.at(-1);

test('a new reading explains its own passage and opens a separate resumable session', async () => {
  const storage = saved();
  let tutor = createHarness({ storage });
  tutor.setSkill('english');
  await tutor.openTopic('reading');
  const authored = current(tutor).id;
  assert.match(reply(tutor).text, /Mia goes/u);

  const first = 'Nora went to the park because the pool was closed for repairs. Why did Nora go to the park?';
  assert.equal(await tutor.ask(first + '\nJust give me a hint.'), true);
  const supplied = current(tutor).id;
  assert.notEqual(supplied, authored);
  assert.match(current(tutor).problem.text, /Nora went/u);
  assert.equal(reply(tutor).phase, 'hint');
  assert.doesNotMatch(reply(tutor).text, /原因 “|Mia goes|Saturday/u);
  assert.equal(await tutor.explain(), true);
  assert.match(reply(tutor).text, /原因 “the pool was closed for repairs”/u);
  assert.equal(reply(tutor).evidence[0].id, 'english.reading.supplied-cause');
  assert.equal(await tutor.ask('Which words in this passage give the reason?'), true);
  assert.equal(current(tutor).id, supplied);
  assert.match(reply(tutor).text, /closed for repairs/u);

  tutor = createHarness({ storage });
  assert.equal(current(tutor).id, supplied);
  assert.equal(await tutor.ask('Why did Nora go to the park?'), true);
  assert.match(reply(tutor).text, /closed for repairs/u);

  const second = 'The station lift was broken, so Omar took the stairs. Why did Omar take the stairs?';
  await tutor.ask(second);
  assert.notEqual(current(tutor).id, supplied);
  assert.equal(await tutor.explain(), true);
  assert.match(reply(tutor).text, /the station lift was broken/iu);
  assert.doesNotMatch(reply(tutor).text, /Nora|Mia|pool/u);

  const incomplete = 'Viola took a tram. A shop was closed. Why did Viola take a tram?';
  assert.equal(await tutor.ask(incomplete), false);
  assert.equal(reply(tutor).source, 'clarification');
  assert.doesNotMatch(reply(tutor).text, /Omar|Nora|Mia|Saturday/u);
  assert.match(current(tutor).problem.text, /Viola/u);
  assert.equal(tutor.openSession(authored), true);
  assert.match(reply(tutor).text, /Mia goes/u);
});

test('a natural quoted N5 question keeps the original sentence, place edit and particle contrast together', async () => {
  const tutor = createHarness({ storage: saved() });
  tutor.setSkill('japanese');
  tutor.setProfile('japanese', { level: 'N5', ageBand: 'adult' });
  assert.equal(await tutor.ask('『駅で電車を待ちました。』の『で』って何を表しますか？'), true);
  const lesson = current(tutor).id;
  assert.equal(current(tutor).topicId, 'particles');
  assert.equal(await tutor.explain(), true);
  assert.match(reply(tutor).text, /駅で 是动作地点/u);
  assert.equal(await tutor.ask('場所を「公園」に変えるとどうなりますか？'), true);
  assert.equal(await tutor.ask('「で」を「に」にしたら、同じですか？'), true);
  assert.equal(current(tutor).id, lesson);
  assert.match(reply(tutor).text, /公園で電車を待ちました。/u);
  assert.match(reply(tutor).text, /保留地点＋で/u);
  assert.equal(await tutor.ask('『を』と『は』が文末の敬語を表しますか？'), false);
  assert.equal(reply(tutor).source, 'clarification');
  assert.doesNotMatch(reply(tutor).text, /これは私のノートです/u);
});

test('geometry accepts a whole edit with a natural hypotenuse question and preserves checked legs on invalid input', async () => {
  const storage = saved();
  let tutor = createHarness({ storage });
  const triangle = { kind: 'triangle', points: ['B', 'N', 'P'], legs: [12, 16], unit: 'cm' };
  const text = 'The right angle is at N. BN = 12 cm. NP = 16 cm. Find BP.';
  tutor.setDraft({ text, warnings: [] });
  assert.equal(await tutor.confirmDraft(text, {
    triangle, diagramFacts: { rightAngle: '∠BNP = 90°' }, diagramSource: 'student-checked',
  }), true);
  assert.equal(await tutor.explain(), true);

  assert.equal(await tutor.ask('Change BN to 30 cm. What is the hypotenuse now?'), true);
  assert.deepEqual(current(tutor).scene.legs, [30, 16]);
  assert.match(reply(tutor).text, /34 cm/u);
  assert.equal(await tutor.ask('Change BN to 30, cm. What is the hypotenuse now?'), false);
  assert.equal(reply(tutor).source, 'clarification');
  assert.deepEqual(current(tutor).scene.legs, [30, 16]);
  assert.equal(await tutor.ask('Change NP to 40 cm; how long is the hypotenuse now?'), true);
  assert.match(reply(tutor).text, /50 cm/u);
  assert.equal(await tutor.ask('Change BN to 30 cm. What is the hypotenuse and area now?'), false);
  tutor = createHarness({ storage });
  assert.deepEqual(current(tutor).scene.legs, [30, 40]);
  assert.equal(current(tutor).problem.diagramSource, 'student-checked');
});

test('commonsense numeric phrasing does not bypass exact boundaries', async () => {
  const tutor = createHarness({ storage: saved() });
  await tutor.ask('For y=-4x+3, calculate y when x is 1.25.');
  await tutor.explain();
  assert.equal(current(tutor).scene.focusX, 1.25);
  assert.match(reply(tutor).text, /y=-2/u);
  await tutor.ask('What if x=1..5?');
  assert.match(reply(tutor).text, /明确的 x 值/u);
  assert.doesNotMatch(reply(tutor).text, /动画时长/u);
  assert.equal(current(tutor).scene.focusX, 1.25);

  tutor.setSkill('science');
  await tutor.ask('Datos: A=2,5 cm, B=2,6 cm y C=3,2 cm. ¿Cuál tiene el valor mayor?');
  await tutor.explain();
  assert.deepEqual(current(tutor).scene.values, [2.5, 2.6, 3.2]);
  assert.equal(current(tutor).scene.unit, 'cm');
  const lesson = current(tutor).scene;
  assert.equal(await tutor.ask('Cambia B a 2, cm. ¿Cuál tiene el valor mayor?'), false);
  assert.deepEqual(current(tutor).scene, lesson);
  assert.equal(await tutor.ask('Cambia B a 2,8 m. ¿Cuál tiene el valor mayor?'), false);
  assert.deepEqual(current(tutor).scene, lesson);

  tutor.setSkill('physics');
  await tutor.ask('一個推車沿直線等速運動：x₀=10 公尺，v=-2 公尺/秒，t=6 秒。請問位置？');
  await tutor.explain();
  assert.match(reply(tutor).text, /x=-2 m/u);
  assert.equal(await tutor.ask('把運動時間改為 3 秒，位置是多少？'), true);
  assert.match(reply(tutor).text, /x=4 m/u);
});

test('science preview steps share the verified scene and change one measured group', async () => {
  const tutor = createHarness({ storage: saved() });
  tutor.setSkill('science');
  assert.equal(await tutor.openTopic('evidence'), true);
  const initial = current(tutor).scene;
  assert.equal(await tutor.tryExample(), true);
  const next = current(tutor);
  assert.deepEqual(next.teachingSteps.before, initial);
  assert.deepEqual(next.teachingSteps.after, next.scene);
  assert.deepEqual(next.scene.values, [8, 7, 5]);
  assert.equal(validateTeachingSteps({ ...next.teachingSteps, after: { ...next.scene, labels: ['D', 'B', 'C'] } }), null);
  assert.equal(validateTeachingSteps({ ...next.teachingSteps, after: { ...next.scene, values: [8, 11, 5] } }), null);
  const locales = ['en', 'es', 'zh-Hans', 'zh-Hant', 'ja', 'ko'];
  const comparisons = locales.map(locale => teachingStepText('evidenceCompareText', { groups: 'A' }, locale));
  assert.equal(new Set(comparisons).size, 6);
  assert.ok(comparisons.every(line => line.includes('A') && !line.includes('{')));

  assert.equal(await tutor.ask('Data: D=8, E=7, F=5. Which group has the largest recorded value?'), true);
  assert.deepEqual(current(tutor).scene.labels, ['D', 'E', 'F']);
  assert.equal(current(tutor).teachingSteps, null);
});

test('natural conditional triangle follow-up respects the unchanged leg and rejects mixed requests', async () => {
  const tutor = createHarness({ storage: saved() });
  const text = 'The right angle is at V. UV = 15 cm. VW = 20 cm. Find UW.';
  tutor.setDraft({ text, warnings: [] });
  assert.equal(await tutor.confirmDraft(text, {
    triangle: { kind: 'triangle', points: ['U', 'V', 'W'], legs: [15, 20], unit: 'cm' },
    diagramFacts: { rightAngle: '∠UVW = 90°' }, diagramSource: 'student-checked',
  }), true);
  await tutor.explain();
  const original = current(tutor);
  assert.equal(await tutor.ask('If UV is 21 cm now, what is the new hypotenuse?'), true);
  assert.match(reply(tutor).text, /29 cm/u);
  assert.equal(reply(tutor).source, 'lesson');
  assert.deepEqual(current(tutor).scene, original.scene);
  assert.equal(await tutor.ask('Set UV to 21 cm.'), true);
  assert.equal(await tutor.ask('Set VW to 28 cm. What is the new hypotenuse?'), true);
  assert.match(reply(tutor).text, /35 cm/u);
  for (const question of ['If UW is 20 cm now, what is the new hypotenuse?',
    'If UV is 20, cm now, what is the new hypotenuse?', 'If UV is 20 cm and VW is 15 cm, what is the new hypotenuse?']) {
    assert.equal(await tutor.ask(question), false, question);
    assert.deepEqual(current(tutor).scene.legs, [21, 28], question);
    assert.equal(reply(tutor).source, 'clarification');
  }
  assert.equal(current(tutor).id, original.id);
  assert.deepEqual(current(tutor).problem, original.problem);
});

test('Spanish motion time stays on the checked lesson and malformed time never changes it', async () => {
  const tutor = createHarness({ storage: saved() });
  tutor.setSkill('physics');
  await tutor.ask('Movimiento a velocidad constante: x₀ = 11 m, v = −2 m/s, t = 6 s. ¿Cuál es la posición final?');
  await tutor.explain();
  const original = current(tutor);
  assert.equal(await tutor.ask('Ajusta el tiempo a 4 s. ¿Cuál es la posición final ahora?'), true);
  assert.equal(tutor.getState().route, null);
  assert.equal(current(tutor).id, original.id);
  assert.equal(current(tutor).scene.time, 4);
  assert.match(reply(tutor).text, /[=＝]3 m/u);
  assert.equal(await tutor.ask('Cambia t a 3, s. ¿Cuál es la posición final ahora?'), false);
  assert.equal(current(tutor).scene.time, 4);
});

test('an explicit connector rewrite with a hint instruction does not become reading', async () => {
  const tutor = createHarness({ storage: saved() });
  tutor.setSkill('english');
  const sentence = 'The road was flooded, so we took a different route.';
  assert.equal(await tutor.ask('Rewrite the sentence with because: ' + sentence +
    ' Give me a hint without showing the answer.'), true);
  assert.equal(current(tutor).topicId, 'connectors');
  assert.equal(reply(tutor).phase, 'hint');
  assert.doesNotMatch(reply(tutor).text, /route because|Mia|许可/u);
  assert.equal(await tutor.explain(), true);
  assert.match(reply(tutor).text, /We took a different route because the road was flooded\./u);
  assert.equal(current(tutor).problem.text.includes(sentence), true);
});

test('a why question about the plotted sign uses the current line and refuses a false premise', async () => {
  const tutor = createHarness({ storage: saved() });
  await tutor.ask('For y=-4x+2, calculate y when x is -2.');
  await tutor.explain();
  const original = current(tutor);
  assert.equal(await tutor.ask('Change the slope to 3.'), true);
  assert.match(reply(tutor).text, /y=-4/u);
  assert.equal(await tutor.ask('Why is the result negative now?'), true);
  assert.match(reply(tutor).text, /mx，再加上截距 b/u);
  assert.match(reply(tutor).text, /y=-4/u);
  assert.equal(await tutor.ask('¿Por qué el resultado es positivo ahora?'), false);
  assert.equal(current(tutor).id, original.id);
  assert.deepEqual(current(tutor).problem, original.problem);
  assert.equal(current(tutor).scene.m, 3);
});

test('Japanese OCR routed directly to particles keeps the confirmed source when comparing markers', async () => {
  const tutor = createHarness({ storage: saved() });
  tutor.setSkill('japanese');
  const source = '図書館で新聞を読みました。';
  tutor.setDraft({ text: source });
  assert.equal(await tutor.confirmDraft(source), true);
  assert.equal(current(tutor).topicId, 'particles');
  assert.equal(await tutor.explain(), true);
  const original = current(tutor);
  assert.equal(await tutor.ask('在原句「図書館で新聞を読みました。」裡，為什麼用「で」不用表示目的地的「に」？'), false);
  assert.equal(reply(tutor).source, 'clarification');
  assert.equal(current(tutor).id, original.id);
  assert.equal(current(tutor).topicId, 'particles');
  assert.deepEqual(current(tutor).problem, original.problem);
  assert.equal(await tutor.ask('原句「図書館で新聞を読みました。」的「で」有什麼用法？'), true);
  assert.match(reply(tutor).text, /図書館で/u);
  assert.equal(current(tutor).id, original.id);
  assert.deepEqual(current(tutor).problem, original.problem);
});

test('a direct help request about because and so anchors the supplied sentence', async () => {
  const tutor = createHarness({ storage: saved() });
  tutor.setSkill('english');
  const text = 'Please help me with because and so. The shop was closing, so we waited at the café. Just give me a hint without showing the answer.';
  assert.equal(await tutor.ask(text), true);
  assert.equal(current(tutor).topicId, 'connectors');
  assert.equal(reply(tutor).phase, 'hint');
  assert.doesNotMatch(reply(tutor).text, /café because|permission|许可|Mia/u);
  assert.equal(await tutor.explain(), true);
  assert.match(reply(tutor).text, /We waited at the café because the shop was closing/u);
  assert.equal(current(tutor).problem.text, text);
});

test('a first person grammar-study request and an independent reading prompt stay distinct', async () => {
  const tutor = createHarness({ storage: saved() });
  tutor.setSkill('english');
  const text = 'I’m practising because and so. The lights were out, so we used a torch. Could you give only a hint for this sentence?';
  assert.equal(await tutor.ask(text), true);
  assert.equal(current(tutor).topicId, 'connectors');
  assert.equal(reply(tutor).phase, 'hint');
  assert.doesNotMatch(reply(tutor).text, /torch because|许可/u);
  assert.equal(await tutor.explain(), true);
  assert.match(reply(tutor).text, /We used a torch because the lights were out/u);
  assert.equal(await tutor.ask('The exit was locked, so Suri took the stairs. Why did Suri take the stairs?'), true);
  assert.equal(current(tutor).topicId, 'reading');
  assert.equal(await tutor.explain(), true);
  assert.match(reply(tutor).text, /exit was locked/u);
});

test('a common source reading object supports its action-place particle without rewriting the source', async () => {
  const tutor = createHarness({ storage: saved() });
  tutor.setSkill('japanese');
  const source = '図書館で雑誌を読みます。';
  tutor.setDraft({ text: source });
  await tutor.confirmDraft(source);
  await tutor.explain();
  const baseline = current(tutor);
  assert.equal(await tutor.ask('原句中「図書館」後面的「で」是什麼用法？'), true);
  assert.match(reply(tutor).text, /図書館で/u);
  assert.equal(await tutor.ask('在「図書館で雑誌を読みます。」裡，「で」是什麼用法？這裡可以改「に」嗎？'), false);
  assert.match(reply(tutor).text, /动作在哪里发生/u);
  assert.equal(await tutor.ask('在「図書館で雑誌を読みます。」裡，「公園」和「に」有什麼用法？'), false);
  assert.doesNotMatch(reply(tutor).text, /公園に雑誌/u);
  assert.equal(current(tutor).id, baseline.id);
  assert.deepEqual(current(tutor).problem, baseline.problem);
});
