import test from 'node:test';
import assert from 'node:assert/strict';
import {createHarness} from '../web/core/harness.mjs';
import {learningTurn} from '../web/i18n/learning.mjs';
import {LOCALES} from '../web/i18n/index.mjs';

const active = app => app.getState().sessions.find(session => session.id === app.getState().activeId);
const reply = app => active(app).messages.at(-1);
const shown = app => learningTurn(reply(app), 'en').text;
const proof = ({ id, problem, scene, sceneVersion, sceneMessageId, teachingSteps }) =>
  ({ id, problem, scene, sceneVersion, sceneMessageId, teachingSteps });
async function teach(skill, text) {
  const store = new Map();
  const storage = {getItem: key => store.get(key) ?? null, setItem: (key,value) => store.set(key,value)};
  const reopen = () => createHarness({storage});
  const app = reopen();
  app.setSkill(skill);
  assert.ok(await app.ask(text));
  if (active(app).stage === 'hint') assert.ok(await app.explain());
  return {app,reopen};
}
function notProven(app, forbidden, anchor) {
  const response = reply(app);
  assert.equal(response.source,'clarification');
  assert.equal(response.evidence,undefined);
  assert.ok(!response.coverage || response.coverage.answered===0);
  assert.doesNotMatch(shown(app),forbidden);
  assert.deepEqual(proof(active(app)),anchor);
  assert.equal(app.getState().route,null);
  for (const {id} of LOCALES) assert.ok(learningTurn(response,id).text.length > 0,id);
}

test('science cannot borrow actual rates for an outside source, including durable scope and additive clauses', async () => {
  const {app,reopen} = await teach('science',
    'Observations: Oak 7 out of 10 germinated; Ash 12 out of 40 germinated. Which group has the higher germination rate?');
  const anchor=proof(active(app));
  const forbidden=/70%|30%|Oak ·|Ash ·/u;
  for (const [first,q] of [
    ['The class handout has its own figures.','Which group had the higher germination rate in the class handout?'],
    ['The field card reports other values.','What is the field card germination rate?'],
    ['The note outside the class has columns for both groups.','Which group had the higher rate on that note?'],
    ['Our sample strip has different measurements.','What does the sample strip report for the germination rate?'],
    ['The blue slip describes a different cohort.','What is the germination rate of the blue slip?'],
    ['记录还有一份不同的课外卡片。','按校刊附页，哪组发芽率更高？'],
    ['This printout has its own data.','Which group has higher germination? Use the figures from that printout.'],
    ['The class table uses other figures.','Using the current chart, which group had a higher rate? Which group did the spreadsheet list as having more sprouts?'],
    ['The extra report has different data.','For Oak, I counted seven and divided by ten according to the extra report. Does that make sense?'],
    ['The extra report has different data.','According to the report, if Oak had 2 out of 5, which group would have the higher rate?'],
  ]) {
    const warm=reopen(); await warm.ask(first);
    const cold=reopen(); assert.equal(await cold.ask(q),false,q);
    notProven(cold,forbidden,anchor);
    assert.match(shown(cold),/current chart/u);
  }
  await reopen().ask('Okay.');
  const bare=reopen();
  assert.equal(await bare.ask('Which group had the higher rate?'),false);
  notProven(bare,forbidden,anchor);
  const confirmed=reopen();
  assert.equal(await confirmed.ask('Current chart'),false);
  assert.match(shown(confirmed),/use the current chart/u);
  assert.ok(await reopen().ask('Which group had the higher count, and which observed rate is higher?'));
  assert.match(shown(reopen()),/Higher count[^.\n]*Ash[\s\S]*Higher (?:proportion|rate)[^.\n]*Oak/u);
  assert.deepEqual(proof(active(reopen())),anchor);
  assert.ok(await reopen().ask('Suppose Oak had 2 out of 5, which group would have the higher rate?'));
  assert.match(shown(reopen()),/Oak · 2 \/ 5 = 40%[\s\S]*Ash · 12 \/ 40 = 30%/u);
  assert.deepEqual(proof(active(reopen())),anchor);
});

test('algebra only uses an admitted current or original line, not an unprovided classroom source or selected-step imitation', async () => {
  const {app,reopen}=await teach('math','Find y for x=5 in y=3x-4.');
  assert.ok(await app.ask('Keep the intercept. Set the slope to 2 at x=5.'));
  const anchor=proof(active(app));
  const forbidden=/y\s*=\s*(?:6|11|10)|x=7,/u;
  for (const [first,q] of [
    ['The handout has a different line.','What is y at x=5 in the class handout?'],
    ['The bus-stop board has a different function.','Using the function on the bus-stop board, what would y be if x=7?'],
    ['A practice card uses another slope.','My work: I got y=6 at x=5 from that practice card. Can you check my work?'],
    ['Our instructor posted different values.','At x=5, what is y on the current graph from the posted page?'],
    ['表格另有一条直线。','按外页记录的式子，求 x=5 时的 y。'],
  ]) {
    const warm=reopen(); await warm.ask(first);
    const cold=reopen();
    assert.equal(await cold.ask(q),false,q);
    notProven(cold,forbidden,anchor);
    assert.match(shown(cold),/current graph/u);
  }
  await reopen().ask('Okay.');
  const bare=reopen();
  assert.equal(await bare.ask('What is y at x=5?'),false);
  notProven(bare,forbidden,anchor);
  const checked=reopen();
  assert.ok(await checked.ask('Current graph: If x were 7, what would y be? Keep the current graph unchanged.'));
  assert.match(shown(checked),/at x=7, y=10/u);
  assert.deepEqual(proof(active(reopen())),anchor);
  assert.ok(await reopen().ask('Original equation: What would y be if x=5? Leave the point where it is.'));
  assert.match(shown(reopen()),/at x=5, y=11[\s\S]*original equation/u);
  assert.deepEqual(proof(active(reopen())),anchor);
});

test('an earlier chart is not silently replaced by a corrected chart; an original algebra attempt uses the original equation', async () => {
  const science = await teach('science',
    'Observations: Oak 7 out of 10 germinated; Ash 12 out of 40 germinated. Which group has the higher germination rate?');
  assert.ok(await science.app.ask('Actual recount: Oak 2 out of 10 germinated. Which group has the higher rate?'));
  const corrected=proof(active(science.app));
  assert.deepEqual(corrected.scene.values,[20,30]);
  const cold=science.reopen();
  assert.equal(await cold.ask('What was the original germination rate for Oak?'),false);
  notProven(cold,/20%|30%|Oak ·/u,corrected);

  const math=await teach('math','Find y for x=5 in y=3x-4.');
  assert.ok(await math.app.ask('Keep the intercept. Set the slope to 2 at x=5.'));
  const anchor=proof(active(math.app));
  const reviewing=math.reopen();
  assert.ok(await reviewing.ask('My work: I used the original equation and got y=11 at x=5. Is that right?'));
  assert.equal(reply(reviewing).source,'lesson');
  assert.match(shown(reviewing),/3 × \(5\) = 15.*y = 11/u);
  assert.doesNotMatch(shown(reviewing),/2 × \(5\) = 10/u);
  assert.deepEqual(proof(active(math.reopen())),anchor);
});

test('chemistry reasoning about a reported total does not grade it against a different sheet', async () => {
  const {app,reopen}=await teach('chemistry','Balance H2 + O2 → H2O.');
  const anchor=proof(active(app));
  const cold=reopen();
  assert.equal(await cold.ask('I counted 3 oxygen atoms on the right in my lab card. Is that right?'),false);
  notProven(cold,/Products ·|O count:|total there|×/u,anchor);
  assert.match(shown(cold),/paste both sides/u);
  assert.ok(await reopen().ask('Current equation: How many oxygen atoms are on the product side?'));
  assert.match(shown(reopen()),/Products · O: 2×1=2 atoms/u);
  assert.deepEqual(proof(active(reopen())),anchor);
});
