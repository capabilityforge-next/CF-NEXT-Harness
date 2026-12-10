import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';

const current = app => app.getState().sessions.find(session => session.id === app.getState().activeId);
const last = app => current(app).messages.at(-1);
const rendered = app => learningTurn(last(app), 'en').text;
const retained = app => ({ id: current(app).id, problem: current(app).problem, scene: current(app).scene, steps: current(app).teachingSteps });

function study(skill, level) {
  const entries = new Map();
  const storage = { getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value) };
  const app = createHarness({ storage });
  app.setSkill(skill);
  if (level) app.setProfile(skill, { level });
  return { app, reopen: () => createHarness({ storage }) };
}

async function teach(app, text) {
  assert.equal(await app.ask(text), true, text);
  assert.equal(await app.explain(), true, text);
}

test('written order, named pause and hypothetical duration keep a consistent route and saved graph', async () => {
  const { app, reopen } = study('physics');
  await teach(app, 'The actual leg order was A, then B, then C. Section C: 35 m in 7 s. Section A: 18 m in 6 s. Section B: stays still for 4 s. What is the average speed for the whole trip?');
  const snapshot = retained(app);
  assert.deepEqual(snapshot.steps.legs.map(({ label, distance, time }) => [label, distance, time]), [['A', 18, 6], ['B', 0, 4], ['C', 35, 7]]);
  assert.match(rendered(app), /53 m ÷ 17 s/u);
  assert.equal(await app.ask('What if Section B lasted 8 s? What would the whole trip average be?'), true);
  assert.equal(last(app).source, 'lesson');
  assert.match(rendered(app), /53 m ÷ 21 s/u);
  assert.deepEqual(retained(app), snapshot);
  assert.deepEqual(retained(reopen()), snapshot);
  assert.equal(await app.ask('The duration for section C is 9 s. What is the whole trip average?'), true);
  assert.equal(current(app).id, snapshot.id);
  assert.match(rendered(app), /53 m ÷ 19 s/u);
});

test('prose standstill paraphrases separate stopped time; contested units do not certify a route', async () => {
  const { app } = study('physics');
  await teach(app, 'The cart travels 18 m in 6 s, stays still for 4 s, covers 35 m in 7 s. What is the average speed for the whole trip?');
  assert.match(rendered(app), /53 m ÷ 17 s/u);
  assert.deepEqual(current(app).teachingSteps.legs.map(item => item.pause), [false, true, false]);
  const clock = study('physics').app;
  assert.equal(await clock.ask('The survey robot moved for eighteen seconds (18 s) and paused seven seconds (7 s). Its start-to-finish clock says 24 s. It went 81 m. Find both average speeds.'), false);
  assert.match(rendered(clock), /18 s \+ 7 s = 25 s ≠ 24 s/u);
  assert.equal(last(clock).source, 'clarification');
  assert.equal(current(clock).teachingSteps, null);
  const duplicate = study('physics').app;
  assert.equal(await duplicate.ask('Trip log. Leg 1: 40 m in four seconds (5 s). Leg 2: 14 m in 2 s. What is the overall average speed?'), false);
  assert.match(rendered(duplicate), /four seconds.*5 s/u);
});

test('observations and each subquestion use separate premises without replacing the measured graph', async () => {
  const { app, reopen } = study('science');
  await teach(app, "Observed: Moss had six (6) sprouts out of eight (8) seeds; Fern had seven (7) sprouts out of fourteen (14) seeds, which group has the larger observed proportion, and what if Fern's denominator was never measured?");
  assert.match(rendered(app), /Moss · 75% · Fern · 50%[\s\S]*Fern has no starting total/u);
  assert.equal(last(app).source, 'lesson');
  const before = retained(app);
  assert.deepEqual(before.scene.values, [75, 50]);
  assert.equal(before.scene.unit, '%');
  assert.equal(await app.ask('If Fern had a total of twenty-one seeds but its observed count stayed the same, how would the rates compare?'), true);
  assert.match(rendered(app), /Fern · 33\.333333%/u);
  assert.equal(last(app).source, 'lesson');
  assert.deepEqual(retained(app), before);
  assert.equal(await app.ask('Which plot has a higher observed count, and which observed rate is higher?'), true);
  assert.match(rendered(app), /Higher count: Fern\. Higher proportion: Moss\./u);
  assert.deepEqual(retained(reopen()).scene, before.scene);
});

test('reported counts, proportion-only data and inconsistent measurements never share the wrong unit', async () => {
  const { app } = study('science');
  await teach(app, 'Actual proportions: Deck A 40%, Deck B 25%. Which proportion is higher, and which had more actual counts?');
  assert.equal(last(app).source, 'lesson');
  assert.match(rendered(app), /Deck A · 40% · Deck B · 25%[\s\S]*number counted/u);
  assert.equal(current(app).scene.unit, '%');
  const contradiction = study('science').app;
  assert.equal(await contradiction.ask('Observations: River six (7) out of eight (8); Sand five (5) out of six (6). Which had the greater proportion?'), false);
  assert.match(rendered(contradiction), /River.*six and 7/u);
  assert.equal(last(contradiction).source, 'clarification');
  assert.equal(current(contradiction).scene, null);
});

test('English cites both edges for a reversed paraphrase and surfaces contrary source lines', async () => {
  const { app, reopen } = study('english', 'A2');
  const question = 'Read: “The kitchen opened after Lea checked the oven. Lea had washed the tray before checking the oven.” Which happened first, washing the tray or opening the kitchen?';
  await teach(app, question);
  assert.match(rendered(app), /Earlier · Lea had washed the tray.*Later · The kitchen opened/su);
  const cold = reopen();
  assert.equal(await cold.ask('Can I say “The kitchen opened before the tray was washed”? Show the evidence.'), true);
  assert.match(rendered(cold), /reverse order.*Lea had washed the tray before checking the oven\..*The kitchen opened after Lea checked the oven\./su);
  assert.equal(current(cold).id, current(app).id);
  assert.equal(current(cold).problem.text, question);
  assert.equal(await cold.ask('Suppose Lea washed a different tray later. Does the passage say that happened?'), false);
  assert.equal(last(cold).source, 'clarification');
  const conflict = study('english', 'A2').app;
  assert.equal(await conflict.ask('Read: “Lea checked the oven before opening the kitchen. The kitchen opened before Lea checked the oven.” Which occurred first, checking the oven or opening the kitchen?'), false);
  assert.match(rendered(conflict), /opposite orders/u);
});

test('Japanese quotes matched actions while keeping exact source and hypothetical wording distinct', async () => {
  const { app, reopen } = study('japanese', 'N4');
  const question = '本文：「美香は資料を印刷しました。その後、資料を送りました。それから、会議が始まりました。」資料を印刷したことと会議が始まったことでは、どちらが先ですか？';
  await teach(app, question);
  assert.match(rendered(app), /Earlier · 美香は資料を印刷しました.*Later · それから、会議が始まりました/su);
  const cold = reopen();
  assert.equal(await cold.ask('「その後、資料を送りました。」は根拠になりますか？'), true);
  assert.match(rendered(cold), /one of the lines used.*資料を印刷しました.*資料を送りました.*会議が始まりました/su);
  assert.equal(current(cold).problem.text, question);
  assert.equal(current(cold).id, current(app).id);
  assert.equal(await cold.ask('もし印刷が後だったら、これは本文に書いてありますか？'), false);
  assert.match(rendered(cold), /new assumption/u);
  assert.equal(await cold.ask('写真を印刷したことと会議が始まったことでは、どちらが先ですか？'), false);
  assert.equal(last(cold).source, 'clarification');
  assert.equal(current(cold).id, current(app).id);
});

test('a printed order alone is unresolved; a dependent what-if never opens or saves a pause-only trip', async () => {
  const { app, reopen } = study('physics');
  const rows = 'Leg 3: 15 m in 5 s. Leg 1: 24 m in 6 s. Leg 2: remained still for 3 s.';
  const original = 'The printed order was 3, 1, and 2. ' + rows + ' What is the average speed for the whole trip?';
  assert.equal(await app.ask(original), false);
  const unresolved = retained(app);
  assert.match(rendered(app), /which leg happened first/i);
  assert.equal(unresolved.steps, null);
  assert.equal(await app.ask('Suppose the recorded stop lasted 8 s instead. What is the average speed for the same trip?'), false);
  assert.equal(last(app).source, 'clarification');
  assert.doesNotMatch(rendered(app), /0 m\/s/u);
  assert.deepEqual(retained(app), unresolved);
  const cold = reopen();
  assert.equal(await cold.ask('What was the actual average speed for the recorded trip?'), false);
  assert.deepEqual(retained(cold), unresolved);

  const checked = study('physics').app;
  await teach(checked, 'The printed order was 3, 1, and 2. The actual travel order was 1, 2, and 3. ' + rows +
    ' What is the average speed for the whole trip?');
  assert.deepEqual(current(checked).teachingSteps.legs.map(item => item.label), ['1', '2', '3']);
  assert.match(rendered(checked), /39 m ÷ 14 s/u);
});

test('an actual recount can change one typed observation; a hypothetical or broken recount leaves measured data alone', async () => {
  const { app, reopen } = study('science');
  const original = 'Observations: Ridge 6 sprouts out of 12 seeds, Valley 3 sprouts out of 10 seeds. Which group has the higher rate?';
  await teach(app, original);
  const id = current(app).id;
  assert.deepEqual(current(app).scene.values, [50, 30]);
  assert.equal(await app.ask('We recounted Valley: six sprouts out of ten seeds. Which group has the higher proportion now?'), true);
  assert.deepEqual(current(app).scene.values, [50, 60]);
  assert.equal(current(app).id, id);
  const saved = retained(reopen());
  assert.equal(saved.problem.text, original);
  assert.equal(await app.ask('Correction: Valley eight (7) sprouts out of ten seeds. Which group now has the higher rate?'), false);
  assert.deepEqual(retained(app), saved);
  assert.match(rendered(app), /Valley.*eight and 7/u);
  assert.equal(await app.ask('If Valley’s starting number was never recorded, could we calculate its rate?'), true);
  assert.deepEqual(retained(reopen()), saved);
});

test('unanswered reading and contradictory evidence keep their source when the next question refers back', async () => {
  const { app, reopen } = study('english', 'A2');
  const original = 'Read: “The gallery opened at noon. Salma carried an envelope inside.” Why did Salma carry the envelope?';
  assert.equal(await app.ask(original), false);
  const reading = retained(app);
  const restored = reopen();
  assert.equal(await restored.ask('Who was responsible for the gallery?'), false);
  assert.match(rendered(restored), /Your passage is kept/u);
  assert.deepEqual(retained(restored), reading);
  assert.equal(await restored.ask('Does that mean she worked there?'), false);
  assert.deepEqual(retained(reopen()), reading);

  const science = study('science').app;
  const observations = 'Observed counts: Alder eight (9) out of fourteen; Hemlock six out of twelve. Which group had the higher proportion?';
  assert.equal(await science.ask(observations), false);
  const unresolved = retained(science);
  assert.equal(await science.ask('Suppose the same totals had been recorded for both groups. Which observed rate would be higher?'), false);
  assert.match(rendered(science), /Alder.*eight and 9/u);
  assert.doesNotMatch(rendered(science), /saved chart/u);
  assert.deepEqual(retained(science), unresolved);
});

test('clarification is append-only even when the current topic was never recognized', async () => {
  for (const [skill, level, initial, pending, question] of [
    ['science', undefined, 'Here are growth notes with two parts: Group Pebble 5 out of ?. Group Silt unknown successes. Plan: nine seeds next week. Is there enough to compare the observed percentages?',
      'Suppose both groups started with the same number of seeds?', 'I found a partial entry for Silt.'],
    ['japanese', 'N4', '「灯りが消えました。弟は台所に行きましたが、だれかはまだ外にいます。」この段落の最初の目的は何ですか？',
      '二人は知り合いでしたか？', '「に」はどんな働きですか？'],
  ]) {
    const { app, reopen } = study(skill, level);
    assert.equal(await app.ask(initial), false);
    if (app.getState().route) await app.confirmRoute(skill);
    const anchor = retained(app);
    assert.equal(anchor.problem.text, initial);
    for (const request of [pending, question]) {
      assert.equal(await app.ask(request), false);
      if (app.getState().route) await app.confirmRoute(skill);
      assert.equal(last(app).source, 'clarification');
      assert.deepEqual(retained(app), anchor);
      assert.deepEqual(retained(reopen()), anchor);
    }
    const stored = reopen();
    const nextId = stored.newSession(skill);
    assert.notEqual(nextId, anchor.id);
    assert.equal(current(stored).problem, null);
    assert.equal(stored.getState().sessions.find(session => session.id === anchor.id).problem.text, initial);
  }
});

test('moving-only rate reports the requested units before a read-only trailing phrase', async () => {
  const { app } = study('physics');
  await teach(app, 'Rolling leg one: 16 m in 4 s. Wait: 3 s. Rolling leg two: 12 m in 6 s. What is the average only while rolling?');
  const anchor = retained(app);
  assert.equal(await app.ask('Report that moving-only average speed in km/h, keeping the measured data unchanged.'), true);
  assert.match(rendered(app), /2\.8 m\/s = 10\.08 km\/h/u);
  assert.deepEqual(retained(app).steps.legs, anchor.steps.legs);
  assert.equal(await app.ask('Report the moving-only average speed in knots.'), false);
  assert.match(rendered(app), /Choose m\/s, km\/h or cm\/s/u);
  assert.equal(current(app).problem.text, anchor.problem.text);
});

test('an explicit reference keeps an unresolved English reading even with a new quoted paraphrase', async () => {
  const { app, reopen } = study('english', 'A2');
  const original = 'Read: “The gallery opened at noon. Salma carried an envelope inside.” Why did Salma carry the envelope?';
  assert.equal(await app.ask(original), false);
  const anchor = retained(app);
  const follow = 'I mean the same passage. I guessed “Salma put the envelope into the box at dawn.” Do we know where she left it?';
  assert.equal(await app.ask(follow), false);
  assert.equal(last(app).source, 'clarification');
  assert.deepEqual(retained(app), anchor);
  assert.deepEqual(retained(reopen()), anchor);
  await teach(app, 'Read: “Nia stayed at the station because her normal school bus was late.” Why did Nia stay at the station?');
  assert.notEqual(current(app).id, anchor.id);
  assert.match(rendered(app), /normal school bus was late/u);
  assert.equal(reopen().getState().sessions.find(session => session.id === anchor.id).problem.text, original);
});

test('an inferred English reading transition opens a separate record only if it is supported or requested explicitly', async () => {
  const { app, reopen } = study('english', 'A2');
  const original = 'Read: “The gallery opened at noon. Salma carried an envelope inside.” Why did Salma carry the envelope?';
  assert.equal(await app.ask(original), false);
  const anchor = retained(app);
  assert.equal(await app.ask('I am asking about this occurrence again. “Three reporters muted the door throughout the flood.” What does that line tell us?'), false);
  assert.deepEqual(retained(app), anchor);
  assert.deepEqual(retained(reopen()), anchor);
  assert.equal(await app.ask('I am still looking at the wording I used above. Why did it mention the doorway?'), false);
  assert.deepEqual(retained(app), anchor);
  assert.equal(await app.ask('Read: “An artist arrived after lunch. The south corridor was empty.” Why was the corridor empty?'), false);
  assert.notEqual(current(app).id, anchor.id);
  assert.equal(reopen().getState().sessions.find(session => session.id === anchor.id).problem.text, original);
});

test('an unquoted rewrite binds a single complete supplied sentence before reading detection', async () => {
  for (const [source, candidate] of [
    ['The café was closed, so I read at home.', 'Because the café was closed, I read at home.'],
    ['Mina missed the bus because the ticket machine broke.', 'The ticket machine broke, so Mina missed the bus.'],
  ]) {
    const target = candidate.startsWith('Because') ? 'because' : 'so';
    const prompt = source + ' Please rewrite this sentence using ' + target + '.';
    const { app, reopen } = study('english');
    assert.ok(await app.ask(prompt));
    const original = current(app);
    assert.equal(original.topicId, 'connectors');
    assert.equal(original.problem.text, prompt);
    assert.ok(!last(app).text.includes(candidate));
    assert.ok(await app.explain());
    assert.ok(last(app).text.includes(candidate));
    assert.equal(current(reopen()).problem.id, original.problem.id);
    assert.ok(await app.ask('Can I put the because clause first in the same sentence?'));
    assert.equal(current(app).id, original.id);
  }
});
