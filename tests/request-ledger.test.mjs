import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';

function study(skill) {
  const saved = new Map();
  const storage = { getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) };
  const reopen = () => createHarness({ storage });
  const app = reopen();
  app.setSkill(skill);
  return { app, reopen };
}
const active = app => app.getState().sessions.find(session => session.id === app.getState().activeId);
const last = app => active(app).messages.at(-1);
const text = (app, lang = 'en') => learningTurn(last(app), lang).text;

test('elapsed time and average speed each get their own proof on a saved route', async () => {
  const { app, reopen } = study('physics');
  const original = 'A cart covers 36 m in 12 s, waits for 5 s, and then travels 15 m in 3 s. Find average speed for the whole trip.';
  await app.ask(original);
  await app.explain();
  const before = active(app);
  for (const question of [
    'What is the total time and the mean speed over the entire trip?',
    'Report the whole-journey average speed and its total travel time.',
    'How long was the trip and what was its average speed?',
    'How fast on average over the full trip, and how long did it take?',
    'With the full trip in mind, what are the average speed and total elapsed time?',
    'I want to know the average speed for the entire trip as well as the total time.',
    'Can you tell me the total time and average speed of the whole journey?',
    'How much time elapsed over the whole trip, and what was the mean speed?',
    'What is the total duration, including the break, and the overall average speed?',
    '求全程平均速率和总用时。',
    '請分別求全程總用時和平均速率。',
    'Dime el tiempo total y la rapidez media de todo el recorrido.',
    '全行程の平均の速さと全行程の時間を教えてください。',
    '전체 평균 속력과 전체 시간을 알려 주세요.',
  ]) {
    assert.equal(await app.ask(question), true, question);
    assert.equal(last(app).source, 'verified', question);
    assert.deepEqual(last(app).coverage, { status: 'covered', answered: 2, total: 2 }, question);
    assert.match(text(app), /whole trip took 20 s/u, question);
    assert.match(text(app), /51 m ÷ 20 s = 2.55 m\/s/u, question);
    assert.deepEqual(active(app).teachingSteps, before.teachingSteps, question);
  }
  const cold = reopen();
  assert.deepEqual(active(cold).problem, before.problem);
  assert.equal(active(cold).id, before.id);
  await cold.ask('How much time did it spend moving, and what is the overall average speed?');
  assert.match(text(cold), /15 s of moving time[\s\S]*2.55 m\/s/u);
  assert.equal(last(cold).coverage.answered, 2);
});

test('a question under a changed pause keeps its requested denominator separate from the recorded answers', async () => {
  const { app } = study('physics');
  await app.ask('A rider covers 36 m in 12 s, waits 4 s, and then rides 14 m in 7 s. Find the average speed for the whole trip.');
  await app.explain();
  const before = active(app);
  await app.ask('Give the trip duration and mean speed with the stop. Suppose the stop were twice as long. What is the whole-trip average speed then?');
  assert.deepEqual(last(app).coverage, { status: 'comparison', answered: 3, total: 3 });
  assert.match(text(app), /23 s: 19 s moving plus 4 s stopped[\s\S]*50 m ÷ 23 s[\s\S]*Hypothetical whole trip · 50 m ÷ 27 s/u);
  assert.doesNotMatch(text(app), /27 s[\s\S]*whole trip · 50 m ÷ 23 s/iu);
  assert.deepEqual(active(app).teachingSteps, before.teachingSteps);
  assert.deepEqual(active(app).problem, before.problem);
});

test('a polite multi-request leaves a third unrelated result open', async () => {
  const { app } = study('physics');
  await app.ask('A rider covers 36 m in 12 s, waits 4 s, and then rides 14 m in 7 s. Find the average speed for the whole trip.');
  await app.explain();
  await app.ask('Can you find the elapsed time and the average speed, and was it raining?');
  assert.equal(last(app).source, 'lesson');
  assert.deepEqual(last(app).coverage, { status: 'partial', answered: 2, total: 3 });
  assert.match(text(app), /23 s[\s\S]*50 m ÷ 23 s[\s\S]*was it raining/u);
});

test('a summary clock with its total distance can prove time and speed independently', async () => {
  const { app, reopen } = study('physics');
  await app.ask('A cyclist traveled 48 m. A trip log records elapsed time: 16 s; moving time: 12 s; stopped time: 4 s. Find the overall average speed.');
  await app.explain();
  const before = active(app);
  const cold = reopen();
  await cold.ask('Tell me the total time and mean speed over the entire trip.');
  assert.deepEqual(last(cold).coverage, { status: 'covered', answered: 2, total: 2 });
  assert.match(text(cold), /16 s: 12 s moving plus 4 s stopped[\s\S]*48 m ÷ 16 s = 3 m\/s/u);
  assert.equal(active(cold).id, before.id);
  assert.deepEqual(active(cold).teachingSteps, before.teachingSteps);
});

test('an unsupported quantity or absent direction leaves only proved recorded time answered', async () => {
  const { app } = study('physics');
  await app.ask('A runner covers 12 m in 4 s, stops for 2 s, then travels another 18 m in 6 s. What is the average speed overall?');
  await app.explain();
  const before = active(app);
  for (const [question, missing] of [
    ['Tell me its total time and the amount of fuel used.', /fuel used/u],
    ['Give the whole-trip average velocity and total time.', /direction|axis/u],
  ]) {
    await app.ask(question);
    assert.equal(last(app).source, 'lesson');
    assert.deepEqual(last(app).coverage, { status: 'partial', answered: 1, total: 2 });
    assert.match(text(app), /whole trip took 12 s/u);
    assert.match(text(app), missing);
    assert.doesNotMatch(text(app), /2.5 m\/s/u);
    assert.deepEqual(active(app).teachingSteps, before.teachingSteps);
  }
});

test('an initial route with all times can answer elapsed even if a leg distance is missing', async () => {
  const { app, reopen } = study('physics');
  const original = 'A cart rolls 26 m in 4 s, pauses for 3 s, then rolls for 5 s. Give the total time and the overall average speed.';
  assert.equal(await app.ask(original), true);
  assert.doesNotMatch(text(app), /12 s|26 m/u);
  assert.equal(await app.explain(), true);
  assert.deepEqual(last(app).coverage, { status: 'partial', answered: 1, total: 2 });
  assert.notEqual(last(app).source, 'verified');
  assert.match(text(app), /12 s for the whole trip[\s\S]*distance or constant speed for leg 3/u);
  const cold = reopen();
  assert.equal(active(cold).problem.text, original);
  assert.equal(active(cold).teachingSteps, null);
});

test('a negated stop stays out of the measured legs and a proposed extra stop cannot be checked against them', async () => {
  const { app, reopen } = study('physics');
  const original = 'A trolley rolls 12 m in 4 s. It did not stop. Then it rolls 30 m in 6 s. Find its average speed over the entire trip.';
  assert.equal(await app.ask(original), true);
  await app.explain();
  assert.match(text(app), /42 m ÷ 10 s = 4.2 m\/s/u);
  const before = active(app);
  assert.deepEqual(before.teachingSteps.legs.map(({ pause, time }) => [pause, time]), [[false, 4], [false, 6]]);
  assert.equal(await app.ask('Could a 3 s stop also fit in the recorded trip?'), false);
  assert.match(text(app), /no stop.*positive stop would change/su);
  assert.equal(last(app).source, 'clarification');
  const cold = reopen();
  assert.deepEqual(active(cold).teachingSteps, before.teachingSteps);
  assert.deepEqual(active(cold).problem, before.problem);
  assert.equal(active(cold).id, before.id);
});

test('a global no-stop statement and an actual timed pause require clarification', async () => {
  const { app } = study('physics');
  assert.equal(await app.ask('A scooter rides 16 m in 4 s. It never stopped. It waited for 5 s, then rode 21 m in 7 s. Find the whole-trip average speed.'), false);
  assert.equal(last(app).source, 'clarification');
  assert.match(text(app), /never stopped.*recorded stop and duration/u);
  assert.equal(active(app).teachingSteps, null);
});

test('an explicitly unobserved pause cannot become part of the saved route through a yes-or-no follow-up', async () => {
  const { app, reopen } = study('physics');
  const original = 'A cyclist goes 28 m in 7 s and then travels 18 m in 6 s. Find the average speed for the whole trip.';
  await app.ask(original);
  await app.explain();
  const before = active(app);
  for (const question of [
    'Should a pause that never happened go into the originally recorded whole-trip time?',
    'The rider never took a break. Is it still okay to count a positive stoppage in the reported average?',
    'A 2 s break was not observed. Is it appropriate to put it into the measured elapsed time?',
  ]) {
    assert.equal(await app.ask(question), false, question);
    assert.notEqual(last(app).source, 'verified', question);
    assert.match(text(app), /recorded route says there was no stop/u, question);
    assert.doesNotMatch(text(app), /46 m ÷ 13 s/u, question);
    assert.equal(active(app).id, before.id);
    assert.deepEqual(active(app).teachingSteps, before.teachingSteps);
  }
  const cold = reopen();
  assert.deepEqual(active(cold).problem, before.problem);
  assert.deepEqual(active(cold).teachingSteps, before.teachingSteps);
});

test('a separated added pause proves a hypothetical average without changing the two recorded legs', async () => {
  const { app, reopen } = study('physics');
  await app.ask('A shopper moves 24 m in 6 s and then covers another 12 m in 4 s. Find the whole-trip average speed.');
  await app.explain();
  const before = active(app);
  await app.ask('How long did the full trip last, and what was its average speed from departure to arrival?');
  assert.match(text(app), /whole trip took 10 s[\s\S]*36 m ÷ 10 s = 3.6 m\/s/u);
  assert.deepEqual(last(app).coverage, { status: 'covered', answered: 2, total: 2 });
  await app.ask('Suppose it took an extra pause of 5 s between the moving legs. What would the full-trip average speed and total duration be?');
  assert.equal(last(app).source, 'lesson');
  assert.deepEqual(last(app).coverage, { status: 'covered', answered: 2, total: 2 });
  assert.match(text(app), /assumption only[\s\S]*36 m ÷ 15 s = 2.4 m\/s[\s\S]*15 s: 10 s moving plus 5 s stopped/u);
  await app.ask('If it paused for 5 s but then walked a shorter distance, what is the average speed and trip duration?');
  assert.equal(last(app).source, 'clarification');
  assert.doesNotMatch(text(app), /36 m ÷ 15 s/u);
  const cold = reopen();
  assert.equal(active(cold).id, before.id);
  assert.deepEqual(active(cold).teachingSteps, before.teachingSteps);
  assert.deepEqual(active(cold).problem, before.problem);
});

test('known path length is useful before directions, and a confirmed axis answers both without a new trip', async () => {
  const { app, reopen } = study('physics');
  const original = 'A guide walks 28 m in 7 s, then stands still for 6 s, then walks another 15 m in 5 s. What are the total path length and signed displacement?';
  await app.ask(original);
  await app.explain();
  assert.deepEqual(last(app).coverage, { status: 'partial', answered: 1, total: 2 });
  assert.match(text(app), /28 \+ 0 \+ 15 = 43 m total[\s\S]*direction of each leg/u);
  const before = active(app);
  await app.ask('The first moving leg headed west and the second moving leg headed east. Take east as positive. Give the signed displacement and total path length.');
  assert.deepEqual(last(app).coverage, { status: 'covered', answered: 2, total: 2 });
  assert.match(text(app), /Signed displacement: -28 \+ 0 \+ 15 = -13 m[\s\S]*= 43 m total/u);
  const cold = reopen();
  assert.equal(active(cold).id, before.id);
  assert.deepEqual(active(cold).problem, before.problem);
  assert.deepEqual(active(cold).teachingSteps, before.teachingSteps);
  await cold.ask('The first moving leg headed north and the second moving leg headed south. Take east as positive. Give the signed displacement and total path length.');
  assert.notEqual(last(cold).source, 'verified');
  assert.deepEqual(active(cold).teachingSteps, before.teachingSteps);
  await cold.ask('What are the total path length and signed displacement?');
  assert.match(text(cold), /43 m total[\s\S]*-13 m/u);
});

test('shared route references and separate interrogatives name the same two quantities', async () => {
  const { app } = study('physics');
  const first = 'A rider goes 18 m in 6 s and then travels 36 m in 12 s. Find the whole-trip average speed.';
  await app.ask(first);
  await app.explain();
  const before = active(app);
  for (const question of [
    'What are the total time and the overall average speed for that same ride?',
    'For the route as recorded, how many seconds did it take from start to finish and what was the average speed over that time?',
    'What was the average speed for all legs together, and how many seconds passed in all?',
    'What’s the whole-trip average speed, and what total time did you use?',
  ]) {
    await app.ask(question);
    assert.deepEqual(last(app).coverage, { status: 'covered', answered: 2, total: 2 }, question);
    assert.match(text(app), /whole trip took 18 s/u, question);
    assert.match(text(app), /54 m ÷ 18 s = 3 m\/s/u, question);
    assert.deepEqual(active(app).teachingSteps, before.teachingSteps, question);
  }
});

test('recorded motion time and a past-counterfactual speed get independent coverage', async () => {
  const { app, reopen } = study('physics');
  const first = 'A rider rides 18 m in 6 s and then travels 36 m in 12 s. Find the whole-trip average speed.';
  await app.ask(first);
  await app.explain();
  const before = active(app);
  for (const question of [
    'How much time did it spend moving? If the rider had waited for 2 s between the legs, what would the overall average speed have been?',
    'How much time did it spend moving, and if she’d waited 2 s between the two legs, what would the overall average speed be?',
  ]) {
    await app.ask(question);
    assert.deepEqual(last(app).coverage, { status: 'comparison', answered: 2, total: 2 });
    assert.match(text(app), /18 s of moving time[\s\S]*54 m ÷ 20 s = 2.7 m\/s/u);
  }
  const cold = reopen();
  assert.equal(active(cold).id, before.id);
  assert.deepEqual(active(cold).teachingSteps, before.teachingSteps);
  assert.equal(active(cold).problem.text, first);
});

test('an ordinary how-far question and plain ordered directions follow the saved moving legs', async () => {
  const { app, reopen } = study('physics');
  const first = 'A survey cart moves 25 m in 5 s, stays still for 3 s, then moves another 18 m in 6 s. How far did the cart travel in all, and what was its net signed displacement?';
  await app.ask(first);
  await app.explain();
  assert.deepEqual(last(app).coverage, { status: 'partial', answered: 1, total: 2 });
  assert.match(text(app), /25 \+ 0 \+ 18 = 43 m total[\s\S]*direction of each leg/u);
  const saved = active(app);
  await app.ask('The first leg went north and the second leg went south. Take north as +x. What are the net signed displacement and the distance traveled?');
  assert.deepEqual(last(app).coverage, { status: 'covered', answered: 2, total: 2 });
  assert.match(text(app), /25 \+ 0 − 18 = 7 m[\s\S]*43 m total/u);
  const cold = reopen();
  await cold.ask('How far did the cart go, and what was its signed displacement?');
  assert.match(text(cold), /43 m total[\s\S]*= 7 m/u);
  await cold.ask('How far did the van go, and what was its signed displacement?');
  assert.notEqual(last(cold).source, 'verified');
  assert.match(text(cold), /Which recorded trip/u);
  assert.doesNotMatch(text(cold), /43 m|7 m/u);
  assert.equal(active(cold).id, saved.id);
  assert.deepEqual(active(cold).problem, saved.problem);
  assert.deepEqual(active(cold).teachingSteps, saved.teachingSteps);
});

test('a named request cannot borrow observations from another person and keep a whole-turn badge', async () => {
  const { app, reopen } = study('physics');
  const source = 'Cleo walks 28 m in 7 s and then walks 18 m in 6 s. Find the whole-trip average speed.';
  await app.ask(source);
  await app.explain();
  const before = active(app);
  for (const prompt of [
    'What were Cleo’s total elapsed time and Soren’s average speed? There is no recorded trip for Soren.',
    'What were Cleo’s total elapsed time and Soren’s average speed? Soren is a different person and has no recorded trip.',
    'Give the total elapsed time for Cleo and the overall average speed for Soren.',
  ]) {
    assert.equal(await app.ask(prompt), true);
    assert.equal(last(app).source, 'lesson');
    assert.deepEqual(last(app).coverage, { status: 'partial', answered: 1, total: 2 });
    assert.match(text(app), /whole trip took 13 s[\s\S]*Still open for Soren[\s\S]*their distance and elapsed time/u);
    assert.doesNotMatch(text(app), /46 m ÷|m\/s/u);
    assert.equal(active(app).id, before.id);
    assert.deepEqual(active(app).teachingSteps, before.teachingSteps);
  }
  const cold = reopen();
  assert.equal(active(cold).problem.text, source);
  await cold.ask('What is Soren’s average speed?');
  assert.equal(last(cold).source, 'clarification');
  assert.match(text(cold), /Still open for Soren/u);
  await cold.ask('What was Cleo’s total elapsed time?');
  assert.equal(last(cold).source, 'verified');
  assert.match(text(cold), /whole trip took 13 s/u);
  await cold.ask('For Cleo alone, what was the overall average speed?');
  assert.equal(last(cold).source, 'verified');
  assert.match(text(cold), /46 m ÷ 13 s/u);
  for (const prompt of [
    'For Cleo alone, what was the whole-trip average speed on the already recorded ride?',
    'For Cleo only, what was the overall mean speed based on those recorded measurements?',
    'For Cleo alone, what was the full-trip average speed over the trip we recorded?',
  ]) {
    await cold.ask(prompt);
    assert.equal(last(cold).source, 'verified', prompt);
    assert.match(text(cold), /46 m ÷ 13 s/u, prompt);
  }
  await cold.ask('For Soren alone, what was the whole-trip average speed on the recorded ride?');
  assert.equal(last(cold).source, 'clarification');
  assert.match(text(cold), /Still open for Soren/u);
  assert.doesNotMatch(text(cold), /46 m ÷ 13 s/u);
  await cold.ask('For Cleo alone, what was the overall average speed during the first leg in the recorded trip?');
  assert.doesNotMatch(text(cold), /46 m ÷ 13 s/u);
  await cold.ask('What was Cleo’s total elapsed time? Cleo has no recorded trip.');
  assert.equal(last(cold).source, 'clarification');
  assert.match(text(cold), /saved trip has measurements for Cleo[\s\S]*Which record/u);
  assert.deepEqual(active(cold).teachingSteps, before.teachingSteps);
});

test('a move and an elliptical parallel direction clause require one bound positive axis', async () => {
  const { app, reopen } = study('physics');
  const source = 'A courier walks 25 m in 5 s, stays still for 3 s, then walks 18 m in 6 s. How far did the courier walk, and what was the signed displacement?';
  await app.ask(source);
  await app.explain();
  const before = active(app);
  assert.match(text(app), /43 m total/u);
  await app.ask('The first leg was northbound and the second southbound. Choose north to be positive. Report the signed displacement and total distance.');
  assert.match(text(app), /25 \+ 0 − 18 = 7 m[\s\S]*43 m total/u);
  assert.deepEqual(last(app).coverage, { status: 'covered', answered: 2, total: 2 });
  const cold = reopen();
  await cold.ask('The second to the west. Use west as positive. Give the signed displacement and total distance.');
  assert.notEqual(last(cold).source, 'verified');
  assert.deepEqual(active(cold).teachingSteps, before.teachingSteps);
  assert.equal(active(cold).problem.text, source);
});

test('a validated past condition before or after its question creates only a hypothetical speed', async () => {
  const { app, reopen } = study('physics');
  const source = 'An inline skater goes 15 m in 5 s and then travels another 21 m in 7 s. Find the whole-trip average speed.';
  await app.ask(source);
  await app.explain();
  const before = active(app);
  for (const question of [
    'How much time did it spend moving? If the skater had waited for 3 s between those two moving phases, what would the new average speed be for the whole trip?',
    'How much time was spent moving? What would the average speed have been if the skater had waited three seconds between the two legs?',
  ]) {
    await app.ask(question);
    assert.deepEqual(last(app).coverage, { status: 'comparison', answered: 2, total: 2 });
    assert.match(text(app), /12 s of moving time[\s\S]*Hypothetical whole trip · 36 m ÷ 15 s = 2.4 m\/s/u);
    assert.deepEqual(active(app).teachingSteps, before.teachingSteps);
  }
  const cold = reopen();
  await cold.ask('What were the whole-trip average speed and total duration?');
  assert.match(text(cold), /36 m ÷ 12 s = 3 m\/s[\s\S]*12 s: 12 s moving plus 0 s stopped/u);
  assert.equal(active(cold).problem.text, source);
});

test('independent English notice fields keep the missing output visible in an elliptical list', async () => {
  const { app, reopen } = study('english');
  const original = 'Notice: The model railway exhibition opens on Saturday at 11:40 in Hall Birch. What are the opening time, the venue, and the name of the organizer?';
  assert.equal(await app.ask(original), true);
  await app.explain();
  assert.deepEqual(last(app).coverage, { status: 'partial', answered: 2, total: 3 });
  assert.match(text(app), /Start time · 11:40[\s\S]*Venue · Hall Birch[\s\S]*name of the organizer/u);
  for (const lang of ['en', 'es', 'zh-Hans', 'zh-Hant', 'ja', 'ko']) {
    const reply = learningTurn(last(app), lang);
    assert.match(reply.text, /Hall Birch/u, lang);
    assert.match(reply.text, /name of the organizer/u, lang);
  }
  const cold = reopen();
  assert.equal(active(cold).problem.text, original);
  await cold.ask('What are the event date and the opening time?');
  assert.deepEqual(last(cold).coverage, { status: 'covered', answered: 2, total: 2 });
  assert.match(text(cold), /Saturday[\s\S]*11:40/u);
});

test('a Japanese list preserves each requested field and quoted source separately', async () => {
  const { app } = study('japanese');
  const original = '案内：折り紙教室は木曜日の午後二時に始まります。会場は二階の集会室です。開始時刻と会場と参加費を教えてください。';
  assert.equal(await app.ask(original), true);
  await app.explain();
  assert.deepEqual(last(app).coverage, { status: 'partial', answered: 2, total: 3 });
  assert.match(text(app), /午後二時[\s\S]*二階の集会室[\s\S]*参加費/u);
  const jp = learningTurn(last(app), 'ja');
  assert.ok(jp.parts.flatMap(part => part.runs ?? []).some(run => run.text === '会場は二階の集会室です。' && run.lang === 'ja'));
  const before = active(app);
  await app.ask('開始時刻と会場は何ですか？');
  assert.equal(last(app).source, 'verified');
  assert.equal(active(app).id, before.id);
  assert.equal(active(app).problem.text, original);
});
