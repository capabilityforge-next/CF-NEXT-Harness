import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { printedTriangleRequest } from '../web/ocr/triangle-review.mjs';

const active = app => {
  const s = app.getState();
  return s.sessions.find(session => session.id === s.activeId);
};
const reply = app => active(app).messages.at(-1);
function learner(skill) {
  const values = new Map();
  const storage = { getItem: index => values.get(index) ?? null, setItem: (index, value) => values.set(index, value) };
  const open = () => createHarness({ storage });
  const app = open();
  app.setSkill(skill);
  return { app, open };
}

async function openTriangle(app, text, labels, legs) {
  app.setDraft({ text });
  assert.equal(await app.confirmDraft(text, {
    triangle: { kind: 'triangle', points: labels, legs, unit: 'cm' }, diagramSource: 'student-checked',
  }), true);
  assert.equal(await app.explain(), true);
}

test('read-only geometry computes the original and the current view without changing either', async () => {
  const { app, open } = learner('math');
  await openTriangle(app, 'Triangle UVW. UV = 8 cm. VW = 15 cm. What is the length of UW?', ['U','V','W'], [8,15]);
  assert.match(reply(app).text, /17 cm/u);
  assert.equal(await app.ask('Change UV to 20 cm.'), true);
  assert.match(reply(app).text, /25 cm/u);
  assert.equal(await app.ask('Change VW to 21 cm.'), true);
  assert.match(reply(app).text, /29 cm/u);
  const state = active(app);
  assert.equal(await app.ask('How long was UW in the original photo, before I changed UV?'), true);
  assert.match(reply(app).text, /17 cm/u);
  assert.equal(reply(app).geometry.reference, 'original');
  assert.equal(active(app).sceneMessageId, state.sceneMessageId);
  assert.deepEqual(active(app).scene, state.scene);
  assert.deepEqual(active(app).problem, state.problem);
  assert.deepEqual(active(app).teachingSteps, state.teachingSteps);
  const restored = open();
  assert.equal(await restored.ask('How long is UW on the current diagram now?'), true);
  assert.match(reply(restored).text, /29 cm/u);
  assert.equal(await restored.ask('Why did the hypotenuse change, even though UV stayed at 20 cm?'), true);
  assert.match(reply(restored).text, /UV 仍是 20 cm.*\n\n有一条边的平方变了/u);
  assert.equal(await restored.ask('Why did the hypotenuse change, even though UV stayed at 19 cm?'), false);
  assert.deepEqual(active(restored).scene, state.scene);
});

test('the printed target is explicit and decimal adjustments keep the other leg', async () => {
  assert.equal(printedTriangleRequest('Triangle ABC. What is the length of AC or AB?'), null);
  for (const decimal of ['1,5', '1.5']) {
    const { app } = learner('math');
    await openTriangle(app, 'Triángulo ABC. AB = ' + decimal + ' cm. BC = 2 cm. ¿Cuánto mide AC?', ['A','B','C'], [1.5,2]);
    const original = active(app).problem;
    assert.match(reply(app).text, /2\.5 cm/u);
    assert.equal(await app.ask('Ahora BC mide 3,6 cm. ¿Cuánto mide AC?'), true);
    assert.match(reply(app).text, /3\.9 cm/u);
    assert.deepEqual(active(app).scene.legs, [1.5,3.6]);
    assert.deepEqual(active(app).problem, original);
    assert.equal(await app.ask('Ahora BC mide 3,,6 cm. ¿Cuánto mide AC?'), false);
    assert.deepEqual(active(app).scene.legs, [1.5,3.6]);
  }
});

test('a chemical equation with an unverified mass calculation cannot receive an all-task check', async () => {
  const { app } = learner('chemistry');
  const question = 'Balance H2 + O2 → H2O. Then tell me the theoretical mass of water if I start with 2 g H2 and 8 g O2. Use H=1 and O=16 g/mol.';
  assert.equal(await app.ask(question), false);
  assert.equal(reply(app).source, 'clarification');
  assert.match(reply(app).text, /产量/u);
  assert.equal(active(app).scene, null);
  assert.equal(await app.ask('Balance H2 + O2 → H2O with the smallest whole-number coefficients.'), true);
  assert.equal(await app.explain(), true);
  assert.deepEqual(active(app).scene.species.map(({ coefficient }) => coefficient), [2,1,2]);
});

test('a subset of an unverified motion stays in clarification instead of opening an example', async () => {
  const { app } = learner('physics');
  await app.ask('A scooter travels north for 4 s, then stops for 5 s. How much distance is travelled, and what is the average speed across both parts?');
  const { problem, scene } = active(app);
  assert.equal(reply(app).source, 'clarification');
  for (const question of ['What is the average speed while moving only?', 'What is the average speed during the first leg?']) {
    assert.equal(await app.ask(question), false);
    assert.equal(reply(app).source, 'clarification');
    assert.match(reply(app).text, /请核对第 1 段/u);
    assert.deepEqual(active(app).problem, problem);
    assert.deepEqual(active(app).scene, scene);
  }
});

test('unresolved motion uses the original problem, even when a scope is phrased differently', async () => {
  const { app, open } = learner('physics');
  const task = 'A ferry covers 30 m in its first 10 s and another stretch in the next 15 s. What is its average speed?';
  await app.ask(task);
  assert.equal(reply(app).source, 'clarification');
  const { problem, id } = active(app);
  const continued = open();
  for (const question of ['What is the average speed overall?', 'What is its result for this whole trip?', 'Could you simply tell me the average speed?']) {
    assert.equal(await continued.ask(question), false, question);
    assert.equal(reply(continued).source, 'clarification');
    assert.equal(active(continued).id, id);
    assert.equal(active(continued).scene, null);
    assert.deepEqual(active(continued).problem, problem);
  }
  continued.newSession('physics');
  assert.equal(await continued.ask('What is constant velocity?'), true);
  if (active(continued).stage === 'hint') assert.equal(await continued.explain(), true);
  assert.match(reply(continued).text, /自编匀速示例/u);
});

test('a supplied reading retains its own quoted evidence and a named actor through follow-ups', async () => {
  const { app, open } = learner('english');
  const passage = 'Tess planned to take a shortcut. The bridge was closed for repairs, so Tess walked to the station.';
  const question = 'Read: “' + passage + '” Why did Tess walk to the station? Quote the evidence.';
  assert.equal(await app.ask(question), true);
  assert.equal(await app.explain(), true);
  assert.match(reply(app).text, /The bridge was closed for repairs/u);
  const restored = open(), original = active(restored).problem;
  assert.equal(await restored.ask('Did she walk to the station because she was hungry? Which words support your answer?'), true);
  assert.equal(active(restored).topicId, 'reading');
  assert.match(reply(restored).text, /原文给出的原因.*\n\n.*bridge was closed/su);
  assert.deepEqual(active(restored).problem, original);
  const other = learner('english').app;
  assert.equal(await other.ask('Read: “Ari spoke to Kim after they left.” Which person exactly left?'), false);
  assert.equal(reply(other).source, 'clarification');
});

test('a supplied Japanese location stays anchored for destination and transport readings', async () => {
  const { app, open } = learner('japanese');
  const source = '「今朝、会社で日本語を勉強しました。」の「で」は何を表しますか？';
  assert.equal(await app.ask(source), true);
  assert.equal(await app.explain(), true);
  assert.match(reply(app).text, /会社で.*动作发生的地点/u);
  const prior = active(app);
  const reopened = open();
  assert.equal(await reopened.ask('「会社に行きました」の「に」とどう違いますか？'), true);
  assert.match(reply(reopened).text, /会社に.*目的地/u);
  assert.equal(await reopened.ask('「自転車で会社に行きました」の「で」は何ですか？'), true);
  assert.match(reply(reopened).text, /自転車で.*交通方式/u);
  assert.equal(active(reopened).id, prior.id);
  assert.deepEqual(active(reopened).problem, prior.problem);
});


test('reading an unchecked printed detail stays in its photo lesson, while confirmed lengths remain readable', async () => {
  const { app, open } = learner('math');
  await openTriangle(app, 'Triangle GHK. Find GK.', ['G', 'H', 'K'], [7, 24]);
  assert.equal(await app.ask('Change GH to 10 cm.'), true);
  const before = active(app);
  const reopened = open();
  for (const query of [
    'Which symbol is printed beside point H in the original photo?',
    '¿Qué símbolo está impreso junto a H en la foto original?',
    '原照片上 H 旁邊印著哪個符號？',
  ]) {
    assert.equal(await reopened.ask(query), false);
    assert.equal(reopened.getState().route, null);
    assert.equal(reply(reopened).source, 'clarification');
    assert.match(reply(reopened).text, /标记或数字/u);
  }
  assert.equal(active(reopened).id, before.id);
  assert.deepEqual(active(reopened).problem, before.problem);
  assert.deepEqual(active(reopened).scene, before.scene);
  assert.deepEqual(active(reopened).teachingSteps, before.teachingSteps);
  assert.equal(await reopened.ask('Original photo: GK'), true);
  assert.match(reply(reopened).text, /25 cm/u);
  assert.deepEqual(active(reopened).scene, before.scene);
});

test('literal print questions cannot inherit the verified length of a named side', async () => {
  const { app, open } = learner('math');
  await openTriangle(app, 'Question 31. Triangle LMO is shown. LM = 7 cm. MO = 24 cm. What is the length of LO?', ['L', 'M', 'O'], [7, 24]);
  assert.match(reply(app).text, /25 cm/u);
  assert.equal(await app.ask('Change LM to 10 cm.'), true);
  assert.match(reply(app).text, /26 cm/u);
  const saved = active(app);
  const reopened = open();

  for (const query of [
    'What was the length printed beside the hypotenuse LO in the original photo?',
    'In the original photo, what number is printed on the diagonal LO?',
    'What length was written next to LO in the original diagram?',
    'What number was written beside the side labelled LO in the original photo?',
    '¿Qué longitud estaba impresa junto a la hipotenusa LO en la foto original?',
    '原照片上斜邊 LO 旁標注的長度是多少？',
    '元の写真の斜辺 LO の横にある印字の長さはいくらですか？',
    '원본 사진의 빗변 LO 옆에 인쇄된 길이는 얼마인가요?',
  ]) {
    assert.equal(await reopened.ask(query), false, query);
    assert.equal(reopened.getState().route, null);
    assert.equal(reply(reopened).source, 'clarification');
    assert.match(reply(reopened).text, /标记或数字/u);
    assert.doesNotMatch(reply(reopened).text, /2[56]\s*cm/u);
    const current = active(reopened);
    assert.equal(current.id, saved.id);
    assert.deepEqual(current.problem, saved.problem);
    assert.deepEqual(current.scene, saved.scene);
    assert.deepEqual(current.teachingSteps, saved.teachingSteps);
  }

  for (const [query, length] of [
    ['Original photo: LO', 25],
    ['What was the length of the hypotenuse LO in the original photo?', 25],
    ['What was the length of the side labelled LO in the original photo?', 25],
    ['Original photo: LM', 7],
    ['Original photo: MO', 24],
    ['Current diagram: LO', 26],
  ]) {
    assert.equal(await reopened.ask(query), true, query);
    assert.equal(reply(reopened).source, 'verified');
    assert.match(reply(reopened).text, new RegExp('= ' + length + '\\s*cm', 'u'));
    assert.deepEqual(active(reopened).problem, saved.problem);
    assert.deepEqual(active(reopened).scene, saved.scene);
  }
});

test('an identical printed and calculated hypotenuse needs separate confirmation after a cold restart', async () => {
  const blank = learner('math');
  const inscribed = learner('math');
  const prompt = 'Triangle LMO. LM = 9 cm. MO = 40 cm. What is the length of LO?';
  const literal = '原图在斜边旁印了什么数值？';
  const calculation = '请计算斜边长度。';
  for (const { app } of [blank, inscribed]) {
    await openTriangle(app, prompt, ['L', 'M', 'O'], [9, 40]);
    assert.equal(await app.ask(literal), false);
    assert.equal(reply(app).source, 'clarification');
    assert.doesNotMatch(reply(app).text, /41\s*cm/u);
  }
  let original = active(inscribed.app);
  assert.equal(inscribed.app.confirmHypotenusePrint('41 cm', { ...original.problem, revision: -1 }), false);
  assert.equal(inscribed.app.confirmHypotenusePrint('41..2 cm', original.problem), false);
  assert.equal(inscribed.app.confirmHypotenusePrint('41 cm', original.problem), true);
  assert.deepEqual(active(inscribed.app).problem.hypotenusePrint, { side: 'LO', reading: '41 cm' });
  assert.deepEqual(active(inscribed.app).scene, original.scene);
  assert.deepEqual(active(inscribed.app).teachingSteps, original.teachingSteps);

  for (const [fixture, confirmed] of [[blank, false], [inscribed, true]]) {
    const cold = fixture.open();
    const prior = active(cold);
    assert.equal(await cold.ask(literal), confirmed);
    assert.equal(reply(cold).photoPrint, confirmed ? true : undefined);
    if (confirmed) {
      assert.match(reply(cold).text, /原图印字.*LO 旁印着 41 cm/u);
      assert.doesNotMatch(reply(cold).text, /√/u);
    } else {
      assert.equal(reply(cold).source, 'clarification');
      assert.match(reply(cold).text, /重新导入原图/u);
      assert.doesNotMatch(reply(cold).text, /41\s*cm/u);
    }
    assert.equal(await cold.ask(calculation), true);
    assert.equal(reply(cold).source, 'verified');
    assert.equal(reply(cold).photoPrint, undefined);
    assert.match(reply(cold).text, /由两条已核直角边推导/u);
    assert.match(reply(cold).text, /√1681 = 41 cm/u);
    assert.deepEqual(active(cold).problem, prior.problem);
    assert.deepEqual(active(cold).scene, prior.scene);
    assert.deepEqual(active(cold).teachingSteps, prior.teachingSteps);
    if (confirmed) {
      assert.equal(await cold.ask('What number was printed beside LM in the original photo?'), false);
      assert.equal(await cold.ask('Which symbol was printed beside LO in the original photo?'), false);
      assert.equal(reply(cold).source, 'clarification');
      assert.equal(await cold.ask('Change LM to 30 cm.'), true);
      assert.match(reply(cold).text, /50 cm/u);
      assert.equal(await cold.ask(literal), true);
      assert.match(reply(cold).text, /41 cm/u);
      assert.equal(await cold.ask(calculation), true);
      assert.match(reply(cold).text, /50 cm/u);
      await openTriangle(cold, prompt, ['L', 'M', 'O'], [9, 40]);
      assert.equal(cold.confirmHypotenusePrint('41 cm', prior.problem), false);
      assert.equal(active(cold).problem.hypotenusePrint, undefined);
      assert.equal(await cold.ask(literal), false);
    }
  }
});

test('an explicitly named side controls literal photo questions across letter case', async () => {
  const { app, open } = learner('math');
  await openTriangle(app, 'Triangle LMO. LM = 7 cm. MO = 24 cm. Find LO.', ['L', 'M', 'O'], [7, 24]);
  assert.equal(app.confirmHypotenusePrint('25 cm', active(app).problem), true);
  const cold = open();
  const saved = active(cold);
  for (const prompt of [
    'What number is printed beside side lm near the hypotenuse in the original photo?',
    'What number is printed beside side LM near the hypotenuse in the original photo?',
    'What length was written next to mO near side LO on the original diagram?',
    'What length is printed beside the hypotenuse lm in the original photo?',
    'What number is printed beside side xy near the hypotenuse in the original photo?',
    '¿Qué longitud está impresa junto a la hipotenusa lm en la foto original?',
    '原图线段 lm 旁印了什么数值？',
  ]) {
    assert.equal(await cold.ask(prompt), false, prompt);
    assert.equal(reply(cold).source, 'clarification');
    assert.doesNotMatch(reply(cold).text, /25\s*cm/u);
  }
  for (const prompt of [
    'What number is printed beside side lo in the original photo?',
    'What length was written next to oL in the original diagram?',
    'What number is printed beside the hypotenuse in the original photo?',
    '¿Qué longitud está impresa junto a la hipotenusa LO en la foto original?',
  ]) {
    assert.equal(await cold.ask(prompt), true, prompt);
    assert.equal(reply(cold).photoPrint, true);
    assert.match(reply(cold).text, /LO 旁印着 25 cm/u);
  }
  assert.equal(await cold.ask('Original photo: LM'), true);
  assert.match(reply(cold).text, /LM = 7 cm/u);
  assert.equal(await cold.ask('Calculate the hypotenuse length.'), true);
  assert.equal(reply(cold).photoPrint, undefined);
  assert.match(reply(cold).text, /√625 = 25 cm/u);
  assert.equal(active(cold).id, saved.id);
  assert.deepEqual(active(cold).problem, saved.problem);
  assert.deepEqual(active(cold).scene, saved.scene);
});
