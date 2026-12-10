import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { checkRouteReply } from '../web/core/route-verification.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';
import { deriveLesson } from '../web/skills/index.mjs';
import { routeFollowup } from '../web/skills/motion-route.mjs';

const source = 'A rover travels 27 m in 9 s, waits for 6 s, and then travels 20 m in 5 s. Find the whole-trip average speed.';
const getSession = app => app.getState().sessions.find(row => row.id === app.getState().activeId);
const result = app => getSession(app).messages.at(-1);
const read = (app, language = 'en') => learningTurn(result(app), language).text;
const retained = app => {
  const { id, problem, scene, teachingSteps } = getSession(app);
  return { id, problem, scene, teachingSteps };
};

async function knownRoute() {
  const items = new Map();
  const storage = { getItem: key => items.get(key) ?? null, setItem: (key, value) => items.set(key, value) };
  const open = () => createHarness({ storage });
  const app = open();
  app.setSkill('physics');
  assert.equal(await app.ask(source), true);
  assert.equal(await app.explain(), true);
  return { app, open, raw: () => JSON.parse(items.get('cfnext.harness.v1')) };
}

test('verified route replies show both requested quantities in the composer path and preserve the recorded chart', async () => {
  const { app, open } = await knownRoute();
  const recorded = retained(app);
  for (const [lang, prompt] of [
    ['en', 'What was the time from start to finish and the average travel speed for the entire outing?'],
    ['en', 'What is the overall average speed together with the elapsed time?'],
    ['es', 'Dime la rapidez media del viaje completo y el tiempo total.'],
    ['zh-Hans', '求全程平均速率和总用时。'],
    ['zh-Hant', '請分別求全程總用時和平均速率。'],
    ['ja', '全行程の平均の速さと全行程の時間を教えてください。'],
    ['ko', '전체 평균 속력과 전체 시간을 알려 주세요.'],
  ]) {
    assert.equal(await app.ask(prompt), true, prompt);
    assert.equal(result(app).source, 'verified', prompt);
    assert.deepEqual(result(app).coverage, { status:'covered', answered:2, total:2 }, prompt);
    assert.match(read(app), /20 s: 14 s moving plus 6 s stopped/, prompt);
    assert.match(read(app, lang), /47 m ÷ 20 s = 2\.35 m\/s/, prompt);
    assert.deepEqual(retained(app), recorded, prompt);
  }
  assert.deepEqual(retained(open()), recorded);
});

test('an explicit moving selection uses the saved moving denominator and rejects a different number of moving legs', async () => {
  const { app, open } = await knownRoute();
  const recorded = retained(app);
  for (const prompt of [
    'For just the two moving legs, what was the average speed?',
    'Only use the two sections where it was in motion. How fast did it travel on average?',
    'What is the average speed for the same trip, counting just the parts when the rover moves?',
  ]) {
    assert.equal(await app.ask(prompt), true, prompt);
    assert.equal(result(app).source, 'verified', prompt);
    assert.match(read(app), /47 m ÷ 14 s ≈ 3\.3571429 m\/s/, prompt);
    assert.doesNotMatch(read(app), /47 m ÷ 20 s/, prompt);
  }
  await app.ask('Look only at the two moving stages; what was the mean speed and the time spent in motion?');
  assert.deepEqual(result(app).coverage, { status:'covered', answered:2, total:2 });
  assert.match(read(app), /47 m ÷ 14 s[\s\S]*14 s of moving time/);
  for (const prompt of [
    'Using only the three moving sections, what was the average speed?',
    'What was the average speed and elapsed time for only the three moving segments?',
    'Use the time before the gate. What is the average speed?',
  ]) {
    assert.equal(await app.ask(prompt), false, prompt);
    assert.equal(result(app).source, 'clarification', prompt);
    assert.doesNotMatch(read(app), /47 m ÷/, prompt);
  }
  assert.deepEqual(retained(open()), recorded);
});

test('distance has evidence before signed displacement and a confirmed axis supplies the independent missing proof', async () => {
  const { app, open } = await knownRoute();
  const recorded = retained(app);
  await app.ask('Give me the distance travelled and the signed displacement.');
  assert.equal(result(app).source, 'lesson');
  assert.deepEqual(result(app).coverage, { status:'partial', answered:1, total:2 });
  assert.match(read(app), /47 m total[\s\S]*direction of each leg/);
  await app.ask('The first moving leg headed east and the second moving leg headed west. Take east as positive. Give the signed displacement and total distance.');
  assert.equal(result(app).source, 'verified');
  assert.deepEqual(result(app).coverage, { status:'covered', answered:2, total:2 });
  assert.match(read(app), /27 \+ 0 − 20 = 7 m[\s\S]*47 m total/);
  assert.deepEqual(retained(open()), recorded);
});

test('direction declarations bind to moving stages, and incomplete or conflicting axes leave only distance checked', async () => {
  const { app, open, raw } = await knownRoute();
  const initial = retained(app);
  for (const prompt of [
    'The first moving leg goes north and the second moving leg goes south. Give the total distance and signed displacement.',
    'The first moving leg goes north and the second moving leg goes east. Use north as positive. Give the total distance and signed displacement.',
  ]) {
    await app.ask(prompt);
    assert.equal(result(app).source, 'lesson', prompt);
    assert.deepEqual(result(app).coverage, { status:'partial', answered:1, total:2 }, prompt);
    assert.match(read(app), /47 m total[\s\S]*direction of each leg/, prompt);
    assert.doesNotMatch(read(app), /Signed displacement:/, prompt);
  }
  assert.equal(raw().sessions[0].context.trip.positiveAxis, undefined);
  await app.ask('They moved north on the first moving leg, south on the second moving leg. Treat north as positive. What are the total distance and signed displacement?');
  assert.equal(result(app).source, 'verified');
  assert.match(read(app), /47 m total[\s\S]*27 \+ 0 − 20 = 7 m/);
  assert.equal(raw().sessions[0].context.trip.positiveAxis, 'north');
  await app.ask('On the first moving segment the bike went north and the second moving segment it went south. Use north as positive. Give the total distance and signed displacement.');
  assert.equal(result(app).source, 'clarification');
  assert.doesNotMatch(read(app), /47 m total|= 7 m/);
  assert.deepEqual(retained(open()), initial);
});

test('a direction read gives only the recorded route length until its assignment is fully bound', async () => {
  const { app, open, raw } = await knownRoute();
  const initial = retained(app);
  await app.ask('The first moving leg headed east. The other movement went back the opposite way. Use east as positive. Give the total distance and signed displacement.');
  assert.deepEqual(result(app).coverage, { status:'partial', answered:1, total:2 });
  assert.match(read(app), /47 m total[\s\S]*direction of each leg/);
  assert.doesNotMatch(read(app), /Signed displacement:/);
  assert.equal(raw().sessions[0].context.trip.positiveAxis, undefined);
  await app.ask('The first movement was heading east. The second movement was going west. Use east as positive for the sign convention. Give the total distance and signed displacement.');
  assert.equal(result(app).source, 'verified');
  assert.match(read(app), /47 m total[\s\S]*27 \+ 0 − 20 = 7 m/);
  assert.equal(raw().sessions[0].context.trip.positiveAxis, 'east');
  await app.ask('The first moving leg headed east. The second moving leg was changed to 18 m. Use east as positive. Give the total distance and signed displacement.');
  assert.equal(result(app).source, 'clarification');
  assert.doesNotMatch(read(app), /47 m total|= 7 m/);
  assert.deepEqual(retained(open()), initial);
});

test('the final boundary cannot certify a clipped answer or reuse a different turn’s proof', async () => {
  const { raw } = await knownRoute();
  const data = raw();
  const context = data.sessions.find(session => session.id === data.activeId).context;
  const question = 'What is the overall average speed together with the elapsed time?';
  const lesson = deriveLesson({ skillId:'physics', topicId:'distance', text:question, phase:'followup',
    priorContext:context, intent:routeFollowup(question, context, source) });
  const identity = { question, phase:'followup', priorContext:context };
  assert.equal(checkRouteReply(lesson, identity).support, 'supported');
  assert.equal(checkRouteReply({ ...lesson, facts:[] }, identity).support, 'clarify');
  assert.equal(checkRouteReply({ ...lesson, routeProof:undefined }, identity).support, 'clarify');
  assert.equal(checkRouteReply(lesson, { ...identity, question:'For only the moving legs, what was the average speed?' }).support, 'clarify');
  assert.equal(checkRouteReply(lesson, { ...identity, priorContext:structuredClone(context) }).support, 'clarify');
});

test('pause exclusions apply to both numbers and unresolved selectors cannot show whole-trip partials', async () => {
  const { app, open } = await knownRoute();
  const recorded = retained(app);
  for (const question of [
    'Leave the pause out of the clock. What was the elapsed time and how fast on average?',
    'No stop time in either number. What is total duration? What is average speed?',
    'Calculate the mean speed and the elapsed time, with the stationary intervals omitted.',
  ]) {
    assert.equal(await app.ask(question), true, question);
    assert.equal(result(app).source, 'verified');
    assert.deepEqual(result(app).coverage, { status: 'covered', answered: 2, total: 2 });
    assert.equal(result(app).routeDenominator?.basis, 'moving');
    assert.match(read(app), /14 s of moving time/u);
    assert.match(read(app), /47 m ÷ 14 s/u);
    assert.doesNotMatch(read(app), /47 m ÷ 20 s/u);
  }
  for (const question of [
    'Estimate the mean of the two leg speeds without counting the stop. What was the elapsed time?',
    'Use only the rest periods. Use only the moving sections. What time and speed?',
    'For both answers, apply the supervisor’s orange-clock convention. How long did it take? What was the average speed?',
    'Can you apply the supervisor’s convention instead? What was the average speed?',
  ]) {
    assert.equal(await app.ask(question), false, question);
    assert.equal(result(app).source, 'clarification', question);
    assert.doesNotMatch(read(app), /20 s|47 m ÷/u, question);
  }
  assert.deepEqual(retained(open()), recorded);

  assert.equal(await app.ask('Use the entire trip again. Give the elapsed time and the average speed.'), true);
  assert.match(read(app), /47 m ÷ 20 s/u);
  assert.deepEqual(retained(open()), recorded);
});

test('read-only timing scopes follow the current edit without changing its facts or the original problem', async () => {
  const { app, open } = await knownRoute();
  const original = retained(app);
  assert.equal(await app.ask('Change the pause time to 9 s. What is the whole-trip average speed?'), true);
  const edited = retained(app);
  assert.equal(edited.id, original.id);
  assert.deepEqual(edited.problem, original.problem);
  assert.notDeepEqual(edited.teachingSteps, original.teachingSteps);
  assert.match(read(app), /47 m ÷ 23 s/u);
  const resumed = open();
  assert.equal(await resumed.ask('Use only the stretches in which it moved. How long did it take? What was its average speed?'), true);
  assert.equal(result(resumed).source, 'verified');
  assert.match(read(resumed), /14 s of moving time[\s\S]*47 m ÷ 14 s/u);
  assert.doesNotMatch(read(resumed), /20 s|23 s/u);
  assert.equal(await resumed.ask('Use the entire trip again. Give the elapsed time and the average speed.'), true);
  assert.match(read(resumed), /47 m ÷ 23 s/u);
  assert.deepEqual(retained(open()), edited);
});
