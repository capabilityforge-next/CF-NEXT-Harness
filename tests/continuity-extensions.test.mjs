import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';

const current = app => app.getState().sessions.find(session => session.id === app.getState().activeId);
const read = app => learningTurn(current(app).messages.at(-1), 'en').text;
const openStudy = skill => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const app = createHarness({ storage });
  app.setSkill(skill);
  return app;
};

async function expand(app, question) {
  assert.equal(await app.ask(question), true);
  assert.equal(await app.explain(), true);
}

test('independent elapsed check cannot replace plausible leg timing and compact summary corrections stay local', async () => {
  const route = openStudy('physics');
  assert.equal(await route.ask('A hiker carries a box 40 m in 8 s, pauses, and then travels 25 m in 5 s. What is the moving-only average speed? Can I find the whole-trip average?'), true);
  assert.equal(await route.explain(), true);
  assert.match(read(route), /65 m ÷ 13 s = 5 m\/s/u);
  assert.match(read(route), /How long was the stop/u);
  assert.equal(await route.ask('The pause lasted 7 s. Now find the whole-trip average without changing either travel interval.'), true);
  assert.match(read(route), /65 m ÷ 20 s = 3.25 m\/s/u);
  const before = current(route).teachingSteps.legs;
  assert.equal(await route.ask('The stopwatch says it was 13 s. Could the recorded periods fit with no overlaps?'), false);
  assert.match(read(route), /20 s ≠ 13 s/u);
  assert.deepEqual(current(route).teachingSteps.legs, before);
  const log = openStudy('physics');
  assert.equal(await log.ask('A model truck covered 66 m. The log gives 33 s elapsed, 24 s moving, and two separate stops of 3 s and 7 s in that same period. Does the log allow both a moving average and an overall average?'), false);
  assert.match(read(log), /24 s \+ 10 s = 34 s ≠ 33 s/u);
  assert.equal(await log.ask('The second stop was 6 s, not 7. Keep the other entries. What is the overall average now?'), true);
  assert.match(read(log), /66 m ÷ 33 s = 2 m\/s/u);
});

test('columns and incomplete group records keep their denominators, and planned values stay off measured plots', async () => {
  const app = openStudy('science');
  await expand(app, 'Actual sprout table (plot / sprouted / total): Red | 8 | 16; Gold | 10 | 25. Which plot has the higher sprouting rate?');
  assert.deepEqual(current(app).scene.values, [50, 40]);
  assert.equal(current(app).scene.unit, '%');
  assert.equal(await app.ask("Suppose the starting numbers weren't recorded. Could the counts alone tell which rate is higher?"), true);
  assert.match(read(app), /Counts alone cannot determine/u);
  assert.deepEqual(current(app).scene.values, [50, 40]);
  const partial = openStudy('science');
  await expand(partial, "Fiber had 8 sprouts out of 16 seeds. Gravel had 10 sprouts but I didn't give how many seeds were planted. Can we compare germination rates?");
  assert.match(read(partial), /Gravel has 10 observed events/u);
  assert.equal(current(partial).scene, null);
  assert.equal(await partial.ask('Gravel started with 20 seeds. Which group had the higher observed rate?'), true);
  assert.match(read(partial), /Higher proportion: tie/u);
  const measured = openStudy('science');
  await expand(measured, "Measurements today: Red=2.5 cm, Blue=3.2 cm. Green=4.1 cm is a planned target, not measured. Which actual measurement is largest?");
  assert.deepEqual(current(measured).scene.values, [2.5, 3.2]);
  assert.equal(await measured.ask('If Green comes out at 2.9 cm tomorrow, would Blue be overtaken?'), true);
  assert.match(read(measured), /below the current maximum of 3.2 cm/u);
  assert.deepEqual(current(measured).scene.values, [2.5, 3.2]);
  assert.equal(await measured.ask('We actually measured Green=3.5 cm. Add that observation. What is the highest measured value?'), true);
  assert.deepEqual(current(measured).scene.values, [2.5, 3.2, 3.5]);
});

test('practice guidance respects do not rewrite, and reading follows the provided event and actor', async () => {
  const english = openStudy('english');
  await expand(english, 'To a friend, “Thanks for inviting me, but I can’t make it because I work late.” What sounds natural? Don’t rewrite it.');
  const id = current(english).id;
  assert.equal(await english.ask('“Thanks for the invite, but I’m working late tonight.” Does omitting “because” lose the reason?'), true);
  assert.match(read(english), /reason is still clear/u);
  assert.doesNotMatch(read(english), /thanks for the invite/iu);
  assert.equal(current(english).id, id);
  const japanese = openStudy('japanese');
  await expand(japanese, '「雪だったので、蓮は学校で友だちを待ちました。友だちは電車で来ました。」蓮が電車で来たと書いてありますか。');
  assert.match(read(japanese), /友だちは電車で来ました/u);
  assert.equal(await japanese.ask('「学校で」と「電車で」の働きを教えてください。'), true);
  assert.match(read(japanese), /action.*電車で.*means/su);
});

test('source chronology answers the two requested actions through an intermediate one', async () => {
  const app = openStudy('english');
  const original = 'Read: “Nia turned on the fan after Sam closed the door. Sam had put a bag on the shelf before closing the door.” Does the passage say why Nia turned on the fan?';
  await expand(app, original);
  assert.match(read(app), /does not state a reason/u);
  const id = current(app).id;
  assert.equal(await app.ask('Which happened first, putting the bag on the shelf or switching on the fan?'), true);
  assert.match(read(app), /Earlier · Sam had put a bag on the shelf\. Later · Nia turned on the fan/u);
  assert.equal(await app.ask('Which happened first, picking up the key or switching on the fan?'), false);
  assert.match(read(app), /cannot establish the order/u);
  assert.equal(current(app).problem.text, original);
  assert.equal(current(app).id, id);
});

test('Japanese source-linked questions preserve actors and polite requests keep the counterpart role', async () => {
  const app = openStudy('japanese');
  const original = '「おじは公園で友だちに会いました。父は電車で美術館に行きました。」美術館に行ったのはおじですか、父ですか。';
  await expand(app, original);
  assert.match(read(app), /attributes this detail to 父/u);
  const id = current(app).id;
  assert.equal(await app.ask('「電車で」はどの動作を説明しますか。公園で会ったことにもかかりますか。'), true);
  assert.match(read(app), /own sentence.*other sentence/su);
  assert.equal(current(app).problem.text, original);
  assert.equal(current(app).id, id);
  const coached = openStudy('japanese');
  assert.equal(await coached.ask('部屋の中で、係の人に窓を開けてほしいです。答え全部は書かず、丁寧に頼む言い方の形だけ教えてください。'), true);
  assert.match(read(coached), /〜ていただけますか/u);
  assert.doesNotMatch(read(coached), /窓を開けて/u);
  assert.equal(await coached.ask('「窓を開けていただけますか。」で自然ですか。'), true);
  assert.match(read(coached), /fits this situation/u);
  assert.equal(await coached.ask('「窓を開けてもいいですか。」でも同じですか。'), true);
  assert.match(read(coached), /permission to do it yourself/u);
});

test('numbered records and one independently timed stop support repairs without discarding other measurements', async () => {
  const app = openStudy('physics');
  assert.equal(await app.ask('Move segment 1: 18 m in 6 s. Move segment 2: 42 m at a steady speed, duration missing. Final rest segment: 9 s. What one quantity is missing for the full-route average?'), false);
  assert.match(read(app), /distances total 60 m.*add to 15 s/su);
  assert.equal(await app.ask('Segment 2 speed was 7 m/s and was constant. Give the overall average.'), true);
  assert.match(read(app), /60 m ÷ 21 s.*42 m ÷ 7 m\/s = 6 s/su);
  assert.equal(await app.ask('Now give the average during moving, without changing the recorded rest.'), true);
  assert.match(read(app), /60 m ÷ 12 s = 5 m\/s/u);
  assert.deepEqual(current(app).teachingSteps.legs.map(item => item.time), [6, 6, 9]);
  const single = openStudy('physics');
  const question = 'A cyclist log says it traveled 56 m over 14 seconds moving and ended at 18 seconds elapsed. The only stop was recorded as 5 s on the same clock. Can all the entries describe the same run?';
  assert.equal(await single.ask(question), false);
  assert.match(read(single), /14 s \+ 5 s = 19 s ≠ 18 s/u);
  assert.equal(await single.ask('Correction: 5 s was written down incorrectly; the actual stop lasted 4 s. What were the averages for the whole time and for moving time only?'), true);
  assert.match(read(single), /56 m ÷ 14 s = 4 m\/s.*56 m ÷ 18 s/su);
  assert.equal(await single.ask('What if the “4 s” entry meant the speed?'), false);
  assert.match(read(single), /Seconds measure duration/u);
  assert.equal(current(single).problem.text, question);
});

test('a learner can request both sources for a chronological chain without re-entering a passage', async () => {
  const app = openStudy('english');
  await expand(app, 'Read: “Dylan sent a note after Mia checked the list. Mia had opened a folder before checking the list.” Does the text show that Dylan sent a note because the list was wrong?');
  assert.match(read(app), /does not state a reason/u);
  assert.equal(await app.ask('Which happened first: opening the folder or sending the note?'), true);
  assert.match(read(app), /Earlier · Mia had opened a folder\. Later · Dylan sent a note/u);
  assert.equal(await app.ask('Show just the short wording that proves the order, if both sentences are needed.'), true);
  assert.match(read(app), /Source · Mia had opened a folder before checking the list\.\s+Source · Dylan sent a note after Mia checked the list\./su);
});
