import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { learningExercise, learningTurn } from '../web/i18n/learning.mjs';
import { buildTeachingSteps } from '../web/scene/teaching-steps.mjs';

function study(subject) {
  const data = new Map();
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  const open = () => {
    const harness = createHarness({ storage });
    harness.setSkill(subject);
    return harness;
  };
  return { app: open(), open };
}

const active = (app) => {
  const { sessions, activeId } = app.getState();
  return sessions.find(({ id }) => id === activeId);
};
const latest = app => active(app).messages.at(-1);
const text = (app, locale = 'en') => learningTurn(latest(app), locale).parts.map(part => part.text).join('\n');

async function reveal(app, question) {
  assert.equal(await app.ask(question), true, question);
  if (active(app).stage === 'hint') {
    assert.doesNotMatch(text(app), /\d+\s*(?:m\/s|%|cm).*(?:÷|=)|Exact words/u);
    assert.equal(await app.explain(), true);
  }
  assert.equal(latest(app).source, 'verified');
}

test('average route uses the same measurements in calculations, graph, follow-ups and transfer', async () => {
  const { app, open } = study('physics');
  const question = 'A courier cycles 600 m in 2 min, waits for 45 s, then travels another 0.3 km in 1 min. What is the average speed for the whole trip?';
  await reveal(app, question);
  const first = active(app);
  assert.match(text(app), /900 m ÷ 225 s = 4 m\/s/u);
  assert.match(text(app), /2 min = 120 s/u);
  assert.equal(first.problem.text, question);
  const definition = buildTeachingSteps(first.teachingSteps);
  assert.deepEqual(definition.steps.map(({ to }) => [to.time, to.distance, to.moving]),
    [[0, 0, 0], [120, 600, 120], [165, 600, 120], [225, 900, 180], [225, 900, 180]]);
  assert.equal(await app.ask('What is the average speed while moving only?'), true);
  assert.match(text(app), /900 m ÷ 180 s = 5 m\/s/u);
  assert.equal(await app.ask('What is the average if I count only the time the courier was cycling?'), true);
  assert.match(text(app), /900 m ÷ 180 s = 5 m\/s/u);
  assert.equal(await app.ask('Use only the time before the gate.'), false);
  assert.deepEqual(active(app).teachingSteps.legs, first.teachingSteps.legs);
  assert.equal(await app.ask('How fast before the stop?'), true);
  assert.match(text(app), /600 m ÷ 120 s = 5 m\/s/u);
  assert.equal(await app.ask('Change the pause duration to 15 s. What is the average speed?'), true);
  assert.match(text(app), /900 m ÷ 195 s ≈ 4.6153846 m\/s/u);
  const restored = open();
  const plan = active(restored).teachingSteps;
  assert.equal(active(restored).id, first.id);
  assert.equal(await restored.ask('How fast was the whole trip in km/h?'), true);
  assert.match(text(restored), /16.615385 km\/h/u);
  assert.deepEqual(active(restored).teachingSteps.legs, plan.legs);
  assert.equal(await restored.ask('Set the second leg time to 2..5 s. What is the average speed?'), false);
  assert.deepEqual(active(restored).teachingSteps.legs, plan.legs);
  assert.equal(await restored.ask('What is the average velocity?'), false);
  assert.deepEqual(active(restored).problem, first.problem);
  assert.equal(restored.startPractice(), true);
  const practice = active(restored).exercise;
  const displayed = learningExercise(active(restored).exercise, 'es');
  assert.match(displayed.prompt, /rapidez media de todo el viaje/iu);
  assert.doesNotMatch(displayed.prompt, /÷| = /u);
  const values = /^physics:distance:avg-route-(\d+)-(\d+)-(\d+)-(\d+)-(\d+)$/u.exec(practice.id).slice(1).map(Number);
  const [d1, t1, wait, d2, t2] = values;
  assert.equal(restored.submitPractice(String((d1 + d2) / (t1 + wait + t2))).correct, true);
});

test('route understands equivalent units and validates incomplete, impossible or ambiguous stages', async () => {
  const { app } = study('physics');
  await reveal(app, 'A tractor covers 120 cm in 3 s and another 180 cm in 2 s. What is the average speed?');
  assert.match(text(app), /3 m ÷ 5 s = 0.6 m\/s/u);
  await reveal(app, 'A tram travels at a constant 18 km/h for 8 s, stops for 2 s. What is its average speed overall?');
  assert.match(text(app), /40 m ÷ 10 s = 4 m\/s/u);
  assert.notEqual(active(app).problem.text.includes('tractor'), true);
  for (const question of [
    'The first leg covers 20 m at 5 m/s in 2 s, then waits for 1 s. What is the average speed?',
    'The skier starts at an initial speed of 12 km/h and accelerates for 2 minutes, then waits for 30 s. What is the average speed?',
    'A cart travels 4 m in 0 s, then stops for 1 s. What is its average speed?',
    'A truck went 45 m then waited for 3 s. What is its average speed?',
    'A walker covers 25..4 m in 3 s. What is the average speed?',
  ]) {
    const { app: trial } = study('physics');
    assert.equal(await trial.ask(question), false, question);
    assert.equal(latest(trial).source, 'clarification');
    assert.equal(active(trial).teachingSteps, null);
  }
  const { app: repaired } = study('physics');
  assert.equal(await repaired.ask('A wagon rolls 2 km in 4 min then waits. What is its average speed?'), false);
  assert.match(text(repaired), /leg 2/iu);
  assert.equal(await repaired.ask('Change the stop to 10 s. What is the average speed overall?'), true);
  assert.match(text(repaired), /2000 m ÷ 250 s = 8 m\/s/u);
  const listed = study('physics').app;
  await reveal(listed, 'Trip log, in order. Segment 1: 21 m in 7 s. Stop: 9 s. Segment 2: 19 m in 4 s. Calculate whole-trip average speed.');
  assert.match(text(listed), /40 m ÷ 20 s = 2 m\/s/u);
  assert.equal(await listed.ask('What was the average speed just during Segment 1?'), true);
  assert.match(text(listed), /21 m ÷ 7 s = 3 m\/s/u);
  const original = active(listed);
  assert.equal(await listed.ask('The last leg was only 9 m but still took 4 s. What is the whole-trip average speed?'), true);
  assert.match(text(listed), /30 m ÷ 20 s = 1.5 m\/s/u);
  assert.equal(active(listed).id, original.id);
  assert.deepEqual(active(listed).problem, original.problem);
  assert.deepEqual(active(listed).teachingSteps.legs.map(({ distance, time }) => [distance, time]), [[21, 7], [0, 9], [9, 4]]);
  assert.equal(await listed.ask('The last leg was only 9 m but still took 6 s. What is the average speed?'), false);
  assert.deepEqual(active(listed).teachingSteps.legs.map(({ time }) => time), [7, 9, 4]);
});

test('a cumulative distance log gives intervals without treating distance as position', async () => {
  const { app } = study('physics');
  await reveal(app, 'A cumulative travel distance counter reads 0 m at 0 s, 12 m at 4 s, 12 m at 8 s, and 36 m at 12 s. Find the whole-trip average speed and say when it stopped.');
  assert.match(text(app), /36 m ÷ 12 s = 3 m\/s.*Stopped from 4–8 s of elapsed time/su);
  assert.deepEqual(active(app).teachingSteps.legs.map(({ distance, time }) => [distance, time]), [[12, 4], [0, 4], [24, 4]]);
  assert.equal(await app.ask('Considering only the periods when the counter was increasing, what was the average?'), true);
  assert.match(text(app), /36 m ÷ 8 s = 4.5 m\/s/u);
  const bad = study('physics').app;
  assert.equal(await bad.ask('A cumulative travel distance counter reads 0 m at 0 s, 12 m at 4 s, 11 m at 8 s. Find the average speed.'), false);
  assert.equal(active(bad).teachingSteps, null);
});

test('observed range and a hypothetical counterexample keep their different provenance', async () => {
  const { app, open } = study('science');
  const input = 'At 15 °C the result was 2 cm. At 25 °C the result was 3 cm. At 35 °C the result was 6 cm. Can we conclude that the values always rise?';
  await reveal(app, input);
  const initial = active(app);
  assert.deepEqual(initial.scene.values, [2, 3, 6]);
  assert.match(text(app), /measured temperatures.*outside the recorded range/su);
  assert.equal(await app.ask('Suppose at 45 °C the reading was 4 cm. Is that a counterexample?'), true);
  assert.match(text(app), /hypothetical.*45 °C has 4 cm, below 6 cm at 35 °C/su);
  assert.deepEqual(active(app).scene, initial.scene);
  const restored = open();
  assert.equal(await restored.ask('Add measured observation at 45 °C = 4 cm. What can we conclude?'), true);
  assert.match(text(restored), /has been added/u);
  assert.deepEqual(active(restored).scene.values, [2, 3, 6, 4]);
  assert.equal(await restored.ask('Add measured observation at 50 °C = 2, cm. What can we conclude?'), false);
  assert.deepEqual(active(restored).scene.values, [2, 3, 6, 4]);
  assert.equal(active(restored).id, initial.id);
  assert.deepEqual(active(restored).problem, initial.problem);
});

test('causal claims, replication and denominators stay different from observed counts', async () => {
  const { app } = study('science');
  await reveal(app, 'A survey reports people who choose a garden club grow more vegetables. Does this prove joining the club caused the outcome?');
  assert.match(text(app), /association.*does not establish.*comparison group/su);
  const before = active(app).problem;
  assert.equal(await app.ask('Would randomly assigning groups with the same starting level help?'), true);
  assert.match(text(app), /starting value/u);
  assert.deepEqual(active(app).problem, before);
  await reveal(app, 'In a germination trial, control: 3 of 7; treatment: 8 of 20. Which has the higher proportion and count?');
  assert.match(text(app), /Higher count: treatment. Higher proportion: control/u);
  assert.deepEqual(active(app).scene.values, [3 / 7 * 100, 40]);
  assert.equal(await app.ask('What about the denominator?'), true);
  assert.match(text(app), /3 \/ 7.*8 \/ 20/su);
  const counts = active(app);
  assert.equal(await app.ask('If both groups started with exactly the same number, would counting and ranking by rate disagree for those two groups?'), true);
  assert.match(text(app), /equal positive group sizes.*same ranking/u);
  assert.doesNotMatch(text(app), /Higher count: treatment/u);
  assert.equal(latest(app).diagramReference, 'earlier');
  assert.deepEqual(active(app).scene, counts.scene);
  assert.equal(await app.ask('If the control group had a different number, would the counts and rates agree?'), false);
  assert.deepEqual(active(app).scene, counts.scene);
  const { app: illegal } = study('science');
  assert.equal(await illegal.ask('In a trial, control: 8 of 7; treatment: 7 of 20. Which has the higher rate?'), false);
  assert.equal(latest(illegal).source, 'clarification');
  assert.equal(active(illegal).scene, null);
});

test('supplied reading accepts a bounded equivalent cause and cites unmodified evidence after reopen', async () => {
  const { app, open } = study('english');
  const question = 'Read: “Dara left her coat on the desk. The trail was closed for repairs. That is why Dara took the bus.” Why did Dara take the bus?';
  await reveal(app, question);
  assert.match(text(app), /closed for repairs/u);
  const initial = active(app);
  const saved = open();
  assert.equal(await saved.ask('Can I say “The trail was shut for repairs”?'), true);
  assert.match(text(saved), /keeps the same meaning/u);
  assert.equal(await saved.ask('Did she take the bus because it rained?'), true);
  assert.match(text(saved), /does not confirm that wording/u);
  assert.equal(await saved.ask('Where did she leave her coat?'), true);
  assert.match(text(saved), /on the desk/u);
  for (const language of ['en', 'es', 'zh-Hans', 'zh-Hant', 'ja', 'ko']) {
    const localized = learningTurn(latest(saved), language);
    assert.ok(localized.parts.some(({ runs }) => runs?.some(({ text, lang }) => lang === 'en' && text.includes('Dara left'))));
    assert.equal(localized.parts[0].lang, language);
  }
  assert.equal(active(saved).id, initial.id);
  assert.equal(active(saved).problem.text, question);
  assert.equal(await saved.ask('Where did someone else leave their coat?'), false);
  assert.equal(active(saved).id, initial.id);
});

test('Japanese analyses actual movement and existence clauses across two follow-ups', async () => {
  const { app, open } = study('japanese');
  await reveal(app, '「犬は広場にいます。」と「犬は広場で走ります。」の「に」と「で」はどう違いますか？');
  assert.match(text(app), /someone or something is.*activity happens/su);
  const initial = active(app);
  const saved = open();
  assert.equal(await saved.ask('「飛行機で空港に行きます」の「で」は？'), true);
  assert.match(text(saved), /means of transport/u);
  assert.equal(await saved.ask('「港へ向かいました」はどう違いますか？'), true);
  assert.match(text(saved), /direction of travel/u);
  const parts = learningTurn(latest(saved), 'es').parts;
  assert.ok(parts.some(({ text, lang }) => lang === 'ja' && text === '港へ向かいました'));
  assert.equal(active(saved).id, initial.id);
  assert.deepEqual(active(saved).problem, initial.problem);
});

test('independent trips produce separate rates instead of a made-up journey diagram', async () => {
  const { app, open } = study('physics');
  const question = "Two walkers follow different paths. Iris walks 80 m in 10 s and Lin goes 120 m in 30 s. Can these logs be successive intervals of one rider's trip?";
  await reveal(app, question);
  const saved = open();
  assert.equal(await saved.ask('What is the mean of the two individual speeds as a group statistic?'), true);
  assert.match(text(saved), /individuals’ speeds: 6 m\/s.*pooled time: 5 m\/s/u);
  assert.equal(active(saved).scene, null);
  assert.equal(active(saved).teachingSteps, null);
  assert.equal(active(saved).problem.text, question);
});

test('a hypothetical coefficient has its own count and keeps the checked equation', async () => {
  const { app, open } = study('chemistry');
  await reveal(app, 'Balance Mg + O2 -> MgO, keeping the MgO coefficient fixed at 2.');
  const before = active(app);
  assert.deepEqual(before.scene.locked, ['MgO']);
  const saved = open();
  assert.equal(await saved.ask('Would doubling just the coefficient of Mg keep the original balanced?'), true);
  assert.match(text(saved), /hypothetical equation is not balanced.*Mg: 4 on the left and 2 on the right/su);
  assert.equal(latest(saved).diagramReference, 'earlier');
  assert.deepEqual(active(saved).scene, before.scene);
  assert.deepEqual(active(saved).teachingSteps, before.teachingSteps);
});

test('multi-clause Japanese reading keeps the supplied reason and phrase after reopening', async () => {
  const { app, open } = study('japanese');
  const question = '「電車が止まったので、明はバスに乗りました。駅の出口で友だちに会いました。」明はどうしてバスに乗りましたか。';
  await reveal(app, question);
  assert.match(text(app), /電車が止まった/u);
  const initial = active(app);
  const saved = open();
  assert.equal(await saved.ask('「お金を節約するため」とも本文に書いてありますか。'), true);
  assert.match(text(saved), /does not explicitly give/u);
  assert.equal(await saved.ask('原文の「出口で」は場所ですか。それとも手段ですか。'), true);
  assert.match(text(saved), /出口で.*where the action.*駅の出口で友だちに会いました/su);
  assert.equal(await saved.ask('原文の「海で」は場所ですか。'), false);
  assert.equal(active(saved).id, initial.id);
  assert.deepEqual(active(saved).problem, initial.problem);
});

test('a role question on multi-clause Japanese never opens an unrelated reading hint', async () => {
  const { app } = study('japanese');
  const input = '「図書館で先生と会いました。寒かったので、喫茶店に入りました。」の「喫茶店に」の「に」は時刻ですか。';
  await reveal(app, input);
  const initial = active(app);
  assert.match(text(app), /喫茶店に.*destination/su);
  assert.equal(await app.ask('原文の「先生と」は、入った理由ですか。'), true);
  assert.match(text(app), /先生と.*companion/su);
  assert.equal(active(app).id, initial.id);
  assert.deepEqual(active(app).problem, initial.problem);
});
