import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { LOCALES } from '../web/i18n/index.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';

const active = harness => harness.getState().sessions.find(session => session.id === harness.getState().activeId);
const reply = harness => active(harness).messages.at(-1);
const view = harness => learningTurn(reply(harness), 'en').text;

function workbook(skill) {
  const data = new Map();
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  const reopen = () => createHarness({ storage });
  const app = reopen();
  app.setSkill(skill);
  return { app, reopen };
}
function saved({ id, skillId, topicId, problem, scene, sceneVersion, sceneMessageId, teachingSteps, lastQuestion, context, stage, exercise }) {
  return { id, skillId, topicId, problem, scene, sceneVersion, sceneMessageId, teachingSteps, lastQuestion, context, stage, exercise };
}
async function teach(app, text) {
  assert.ok(await app.ask(text), text);
  if (active(app).stage === 'hint') assert.ok(await app.explain(), text);
  return saved(active(app));
}
function voice(harness, expected) {
  assert.equal(harness.getState().route, null);
  assert.match(view(harness), expected);
  for (const { id } of LOCALES) {
    assert.ok(learningTurn(reply(harness), id).text.length > 0, id);
    assert.doesNotMatch(learningTurn(reply(harness), id).text, /\{[a-z]+\}/iu, id);
  }
}

test('ordinary multi-element reports, complete trials, and Fe/O reads use their own scoped tally', async () => {
  const { app, reopen } = workbook('chemistry');
  const initial = await teach(app, 'Balance Fe + O₂ → Fe₂O₃ without changing the formulas.');
  for (const [q, series] of [
    ['After looking at the numbers in the formulas, I am getting two iron atoms on each side and three oxygen atoms on each side. Could you tell me where I went wrong?',
      /you wrote 2 Fe atoms.*total there is 4[\s\S]*O count: left 3×2=6, right 2×3=6/u],
    ['I see that for oxygen the left has 6 oxygen atoms but the right side gives 3 oxygen atoms. Is that the idea?',
      /Start on the right: you wrote 3 O atoms.*total there is 6/u],
    ['I tried these coefficients: 2 Fe + 2 O2 → Fe2O3. My oxygen counts look close but do not match. Which step did I get wrong?',
      /Start with O.*4 on the left and 3 on the right/u],
    ['What number of oxygen and iron atoms is on each side of the checked equation?',
      /O count: left 3×2=6, right 2×3=6[\s\S]*Fe count: left 4×1=4, right 2×2=4/u],
  ]) {
    const cold = reopen();
    assert.ok(await cold.ask(q), q);
    voice(cold, series);
    assert.deepEqual(saved(active(cold)), initial, q);
    assert.deepEqual(saved(active(reopen())), initial, q);
  }
  const cold = reopen();
  assert.equal(await cold.ask('I got four on one side of the equation. Could you tell me where I went wrong?'), false);
  assert.equal(reply(cold).source, 'clarification');
  assert.deepEqual(saved(active(cold)), initial);
  assert.ok(await cold.ask('New reaction: balance Mg + O2 → MgO.'));
  assert.notEqual(active(cold).id, initial.id);
  assert.deepEqual(saved(cold.getState().sessions.find(s => s.id === initial.id)), initial);
});

test('the visible balance step is revision-bound and does not replace the checked equation', async () => {
  const { app, reopen } = workbook('chemistry');
  const original = await teach(app, 'Balance Fe + O2 → Fe2O3.');
  const step = { planId: original.teachingSteps.id, index: 0 };
  const cold = reopen();
  assert.ok(await cold.ask('Where did the oxygen counts in this step come from?', { step }));
  voice(cold, /At the end of step 1.*Fe \+ O₂ → Fe₂O₃[\s\S]*O count: left 1×2=2, right 1×3=3/u);
  assert.equal(reply(cold).diagramReference, 'earlier');
  assert.deepEqual(saved(active(reopen())), original);
  const checked = reopen();
  assert.ok(await checked.ask('I got 6 oxygen atoms on the right in this step. Is that right?', { step }));
  voice(checked, /At the end of step 1[\s\S]*you wrote 6 O atoms.*total there is 3/u);
  assert.deepEqual(saved(active(reopen())), original);
  const wrongStep = reopen();
  assert.equal(await wrongStep.ask('Where do the oxygen counts in step 3 come from?', { step }), false);
  assert.deepEqual(saved(active(reopen())), original);
});

test('count vs rate and explicit counterfactual ratios remain attached to observed rows across reopen', async () => {
  const { app, reopen } = workbook('science');
  const initial = await teach(app, 'Observations: Moss 7 out of 20 germinated; Cedar 12 out of 60 germinated. Which group had the higher rate?');
  assert.deepEqual(initial.scene.values, [35, 20]);
  for (const [q, series] of [
    ['Does Cedar do better because it recorded more sprouts?',
      /A count and a proportion can rank the groups differently[\s\S]*Moss · 7 \/ 20 = 35%[\s\S]*Cedar · 12 \/ 60 = 20%[\s\S]*Higher count: Cedar. Higher proportion: Moss/u],
    ['I used raw counts to compare, and that put Cedar ahead. Does that make sense?',
      /Check the two measurements separately[\s\S]*7 \/ 20 = 35%/u],
    ['Suppose Moss recorded 9 germinated seeds out of 50, which group would have the higher rate?',
      /Moss · 9 \/ 50 = 18% · Cedar · 12 \/ 60 = 20%[\s\S]*Higher rate under this assumption: Cedar[\s\S]*observed records/u],
    ['If Cedar had 9 successes out of 18 and Moss had 6 out of 20, what would each germination rate be?',
      /Cedar · 9 \/ 18 = 50% · Moss · 6 \/ 20 = 30%/u],
    ['What percentage would Moss have if it had 4 out of 10?',
      /Moss · 4 \/ 10 = 40%/u],
    ['What is the actual rate for Moss?', /Moss · 35%[\s\S]*Moss · 7 \/ 20 = 35%/u],
  ]) {
    const cold = reopen();
    assert.ok(await cold.ask(q), q);
    voice(cold, series);
    assert.deepEqual(saved(active(reopen())), initial, q);
  }
  const unanswered = reopen();
  await unanswered.ask('If Moss had 8 of 20, what would its rate be? And how tall are the seedlings?');
  assert.deepEqual(reply(unanswered).coverage, { status: 'partial', answered: 1, total: 2 });
  assert.match(view(unanswered), /40%[\s\S]*Still open.*how tall/iu);
  assert.deepEqual(saved(active(reopen())), initial);
  const fresh = reopen();
  assert.ok(await fresh.ask('New dataset: Observations: Oak 7 out of 10 germinated; Ash 4 out of 10 germinated. Which group had the higher rate?'));
  assert.ok(await fresh.explain());
  assert.deepEqual(active(fresh).scene.values, [70, 40]);
  assert.deepEqual(saved(fresh.getState().sessions.find(s => s.id === initial.id)), initial);
});

test('reading paraphrases use one actor, diagnose reversed cause and keep an ambiguous source unverified', async () => {
  const { app, reopen } = workbook('english');
  const initial = await teach(app, 'Read: “Alba took the subway because the shuttle service was suspended.” Why did Alba take the subway?');
  for (const [q, evidence] of [
    ['So does that mean she went by metro because the shuttle was out of service?',
      /same meaning[\s\S]*Alba took the subway because the shuttle service was suspended/u],
    ['I figured she traveled by subway because the shuttle stopped running. Did I get that backwards?',
      /same meaning[\s\S]*shuttle service was suspended/u],
    ['Can I say “The shuttle was out of service because she went by metro”?',
      /reverses the cause and the result[\s\S]*“the shuttle service was suspended” as the reason for “Alba took the subway”/u],
    ['What exactly made her do that?', /“Alba took the subway” is what happened.*“the shuttle service was suspended” is why/u],
  ]) {
    const cold = reopen();
    assert.ok(await cold.ask(q), q);
    voice(cold, evidence);
    assert.deepEqual(saved(active(reopen())), initial, q);
  }
  const ambiguous = workbook('english');
  const another = await teach(ambiguous.app, 'Read: “Paz walked home because the road was blocked. Ana took the tram.” Why did Paz walk home?');
  const cold = ambiguous.reopen();
  assert.equal(await cold.ask('So does that mean she walked home because the road was obstructed?'), false);
  assert.equal(reply(cold).source, 'clarification');
  voice(cold, /Who or what.*Paz walked home/u);
  assert.deepEqual(saved(active(ambiguous.reopen())), another);
});

test('a hypothetical point can use current or original algebra without changing the saved graph and previous plan', async () => {
  const { app, reopen } = workbook('math');
  const original = await teach(app, 'Find y for x=5 in y=3x-4.');
  assert.ok(await app.ask('Keep the intercept. Set the slope to 2 at x=5.'));
  const edited = saved(active(app));
  assert.notDeepEqual(edited.scene, original.scene);
  assert.deepEqual(edited.problem, original.problem);
  for (const [q, result] of [
    ['If x were 7, what would y be? Keep the current graph unchanged.', /at x=7, y=10.*saved graph and selected point have not changed/u],
    ['What would y be if x = -2? Leave the point where it is.', /at x=-2, y=-8.*saved graph/u],
    ['For the original equation, suppose x = 2.5, what would y be?', /at x=2.5, y=3.5[\s\S]*original equation/u],
  ]) {
    const cold = reopen();
    assert.ok(await cold.ask(q), q);
    voice(cold, result);
    assert.deepEqual(saved(active(reopen())), edited, q);
  }
  const cold = reopen();
  assert.equal(await cold.ask('New problem: find y at x=3.'), false);
  assert.deepEqual(saved(active(reopen())), edited);
  assert.ok(await cold.ask('What if x=−2/4?')); // The documented interactive cursor shorthand still works.
  assert.equal(active(cold).scene.focusX, -.5);
  assert.deepEqual(active(cold).problem, original.problem);
});

test('long trial narration, verbal formulas and Chinese framing get the same conservation proof', async () => {
  const { app, reopen } = workbook('chemistry');
  const initial = await teach(app, 'Balance Fe + O2 → Fe2O3.');
  for (const q of [
    'Here is where I got stuck. Taking the numbers in front as my working, I reached “2 Fe + 2 O2 → Fe2O3”, but when I drew the particles the picture didn’t seem to agree. Could you look at the first point where the two sides disagree?',
    'I ended up with 2Fe + 2O2 → Fe2O3 for the first pass, and I want to see the first mismatch rather than rewrite the exercise.',
    'My answer is two Fe plus two O2 gives Fe2O3. What did I overlook when counting both sides?',
    'For the coefficients, I used 2 for Fe, 2 for O2, and Fe2O3 had a 1. Which part fails?',
    '我试着写 2Fe + 2O2 → Fe2O3，左边和右边总觉得对不上，能指出哪个元素先不守恒吗？',
  ]) {
    const cold = reopen();
    assert.ok(await cold.ask(q), q);
    voice(cold, /Start with O.*4 on the left and 3 on the right/u);
    assert.equal(reply(cold).source, 'lesson', q);
    assert.deepEqual(saved(active(reopen())), initial, q);
  }
  const oral = reopen();
  assert.ok(await oral.ask('我数左边有四个铁原子，右边算成两个铁原子，这么看的问题在哪里？'));
  voice(oral, /Start on the right: you wrote 2 Fe atoms.*total there is 4/u);
  assert.deepEqual(saved(active(reopen())), initial);
  for (const q of [
    'This was only my earlier draft: 2Fe + 1..5O2 → Fe2O3. Which atom is off?',
    'I might use 2Fe + 2O2 → Fe2O3 or 4Fe + 3O2 → 2Fe2O3. Which one?',
    'This is my equation: Fe + O2 → Fe2O3. What is the boiling point?',
  ]) {
    const cold = reopen();
    assert.equal(await cold.ask(q), false, q);
    assert.equal(reply(cold).source, 'clarification');
    assert.deepEqual(saved(active(reopen())), initial, q);
  }
});

test('spoken and mixed-language rate work checks the actual numerator and denominator rather than a keyword', async () => {
  const { app, reopen } = workbook('science');
  const initial = await teach(app, 'Observations: Cedar 12 out of 25 germinated; Alder 10 out of 18 germinated. Which has the higher germination rate?');
  for (const [q, answer] of [
    ['For Cedar, I took twelve that came up and divided by twenty-five, the number planted. Have I counted the right things?',
      /The written count and starting total match the record/u],
    ['For Cedar, I took thirteen that came up and divided by twenty-five, the number planted. Have I counted the right things?',
      /Cedar’s numerator.*You used 13.*record shows 12/u],
    ['My working for Alder: I put eleven in the numerator and eighteen in the denominator. Did I read the chart right?',
      /Alder’s numerator.*You used 11.*record shows 10/u],
    ['For Cedar, I divided twelve sprouted seeds by the starting total of twenty seeds. Would that give the rate?',
      /Cedar’s denominator.*You used 20.*started with 25/u],
    ['我用 Cedar 组十三粒发芽的除以二十五粒。这样算对吗？',
      /Cedar’s numerator.*You used 13.*record shows 12/u],
    ['Cedar组我用十二除以二十五，先这样算？', /The written count and starting total match the record/u],
    ['If Cedar had sixteen out of forty, would that be higher than Alder?',
      /Cedar · 16 \/ 40 = 40%[\s\S]*Higher rate under this assumption: Alder/u],
  ]) {
    const cold = reopen();
    assert.ok(await cold.ask(q), q);
    voice(cold, answer);
    assert.deepEqual(saved(active(reopen())), initial, q);
  }
  const cold = reopen();
  assert.equal(await cold.ask('I just copied the bit with the first larger number. Does that seem right for the germination rate?'), false);
  assert.equal(reply(cold).source, 'clarification');
  voice(cold, /Cedar · 12 \/ 25 = 48%[\s\S]*Alder · 10 \/ 18 ≈ 55\.555556%/u);
  assert.deepEqual(saved(active(reopen())), initial);
});

test('unmarked English clauses, nominal states and a split causal question stay with the exact passage', async () => {
  const { app, reopen } = workbook('english');
  const initial = await teach(app, 'Read: “Mae stayed at the café because the library was closed.” Why did Mae stay at the café?');
  for (const [q, answer] of [
    ['She stayed at the café since the library was not open.', /same meaning[\s\S]*library was closed/u],
    ['Then the library wasn’t open; that’s why she stayed at the café.', /same meaning[\s\S]*library was closed/u],
    ['So she stayed at the café. Did that make the library close?', /reverses the cause and the result[\s\S]*library was closed/u],
    ['She stayed at the café, so the library was shut. Is that how it goes?', /reverses the cause and the result/u],
  ]) {
    const cold = reopen();
    assert.ok(await cold.ask(q), q);
    voice(cold, answer);
    assert.deepEqual(saved(active(reopen())), initial);
  }
  const uncertain = reopen();
  assert.equal(await uncertain.ask('The library being shut was a result of her study session at the café. Am I reading that right?'), false);
  assert.equal(reply(uncertain).source, 'clarification');
  voice(uncertain, /“Mae stayed at the café” is what happened; “the library was closed” is why/u);
  const bike = workbook('english');
  const bikeSource = await teach(bike.app, 'Read: “Iona cycled home because the bus broke down.” Why did Iona cycle home?');
  const next = bike.reopen();
  assert.ok(await next.ask('She rode a bicycle home owing to the bus breakdown. Does this follow?'));
  voice(next, /same meaning[\s\S]*Iona cycled home because the bus broke down/u);
  assert.deepEqual(saved(active(bike.reopen())), bikeSource);
});

test('comparison propositions bind their stated groups independently of ordering and punctuation', async () => {
  const { app, reopen } = workbook('science');
  const initial = await teach(app, 'Observations: Sage 18 out of 60 germinated; Alder 12 out of 20 germinated. Which has the higher proportion?');
  for (const answer of [
    'Sage has more sprouts, but Alder has the higher germination percentage. Am I reading the chart correctly?',
    'I think Alder had the better germination rate and Sage had the higher raw count. Does that make sense?',
    'Although more seeds germinated in Sage, the higher proportion is Alder’s. Is that right?',
    'The recorded count was higher for Sage. The percentage is higher for Alder. Can you check my reasoning?',
  ]) {
    const cold = reopen();
    assert.ok(await cold.ask(answer), answer);
    voice(cold, /That distinction is right: Sage has the higher count, and Alder has the higher rate/u);
    assert.doesNotMatch(view(cold), /before choosing Sage/u);
    assert.deepEqual(saved(active(reopen())), initial, answer);
  }
  const wrong = reopen();
  assert.ok(await wrong.ask('I think Sage has more sprouts, so it has the higher proportion. What did I miss?'));
  voice(wrong, /Check the denominator before choosing Sage[\s\S]*18 \/ 60 = 30%[\s\S]*12 \/ 20 = 60%/u);
  const neutral = reopen();
  assert.ok(await neutral.ask('Sage has the bigger raw count, so that must be the bigger number. Does that make sense?'));
  assert.doesNotMatch(view(neutral), /before choosing Sage/u);
  assert.match(view(neutral), /Higher count: Sage. Higher proportion: Alder/u);
  const noCorm = reopen();
  assert.equal(await noCorm.ask('Suppose Sage had 15 out of 20 germinate. Would that be higher than Hemlock?'), false);
  assert.equal(reply(noCorm).source, 'clarification');
  assert.deepEqual(saved(active(reopen())), initial);
});

test('first-turn compound count/rate advice reports separate proved goals, not two copies of the same ratio', async () => {
  const { app, reopen } = workbook('science');
  const original = 'Observations: Birch 8 out of 10 germinated; Ash 12 out of 40 germinated. Which produced more seedlings, and which has the higher percentage?';
  assert.ok(await app.ask(original));
  assert.ok(await app.explain());
  const checked = active(app);
  assert.deepEqual(checked.scene.values, [80,30]);
  assert.deepEqual(reply(app).coverage, { status: 'covered', answered: 2, total: 2 });
  voice(app, /Higher count: Ash. Higher proportion: Birch.[\s\S]*Recorded counts · Birch · 8 \/ Ash · 12[\s\S]*Birch · 8 \/ 10 = 80%[\s\S]*Ash · 12 \/ 40 = 30%/u);
  assert.equal([...view(app).matchAll(/Birch · 8 \/ 10 = 80%/gu)].length, 1);
  assert.deepEqual(saved(active(reopen())), saved(checked));

  const rates = workbook('science');
  const noCounts = 'Actual proportions: Bench C 43%, Bench D 25%. Which rate is higher, and which produced more seedlings?';
  assert.ok(await rates.app.ask(noCounts));
  assert.ok(await rates.app.explain());
  assert.deepEqual(reply(rates.app).coverage, { status: 'partial', answered: 1, total: 2 });
  voice(rates.app, /Higher proportion · Bench C[\s\S]*need the number counted in each group/u);
  assert.deepEqual(active(rates.reopen()).scene.values, [43,25]);
});

test('a declared trial can ask for the side and size of an excess without rewriting the board', async () => {
  const { app, reopen } = workbook('chemistry');
  const initial = await teach(app, 'Balance Fe + O2 → Fe2O3.');
  const cold = reopen();
  assert.ok(await cold.ask('After the first pass in my notebook, the coefficients I got were “4 Fe + 4 O2 ⟶ 2 Fe2O3”. The pictures of the atoms look uneven. Where is the excess, and by how many oxygen atoms?'));
  voice(cold, /Start with O.*8 on the left and 6 on the right[\s\S]*left side has 2 more O atoms/u);
  assert.deepEqual(saved(active(reopen())), initial);
  const shorter = reopen();
  assert.ok(await shorter.ask('I wrote 2 Fe + 2 O2 → Fe2O3. Can you tell which element is short, and on which side?'));
  voice(shorter, /Start with O.*4 on the left and 3 on the right[\s\S]*left side has 1 more O atoms/u);
  assert.deepEqual(saved(active(reopen())), initial);
});

test('historical student trials never borrow accepted-original or current-board atom counts', async () => {
  const { app, reopen } = workbook('chemistry');
  await teach(app, 'Balance H2 + O2 → H2O.');
  let cold = reopen();
  for (const unsupported of [
    'How many oxygen atoms were on the right in the version I originally tried?',
    '我改好之前自己写的那个反应式，产物一侧有多少氧原子？',
    'How many O atoms were on the product side in the equation before it was corrected?',
  ]) {
    assert.equal(await cold.ask(unsupported), false, unsupported);
    assert.equal(reply(cold).source, 'clarification');
    assert.doesNotMatch(view(cold), /Product(?:s| side) · O: 2/u);
    cold = reopen();
  }
  assert.ok(await cold.ask('I tried 2 H2 + 2 O2 → H2O. Which element is off?'));
  assert.equal(reply(cold).source, 'lesson');
  assert.ok(await cold.ask('Set the coefficient of H2O to 3.'));
  const anchor = saved(active(cold));
  for (const [question, evidence, provenance] of [
    ['For the equation I tried before correcting it, what was the number of oxygen atoms on the product side?', /Products · O: (?:1×1=)?1 atom/u, 'trial'],
    ['In what I wrote before I fixed the reaction, count the oxygen atoms on the left.', /Reactants · O: (?:2×2=)?4 atoms/u, 'trial'],
    ['我改好之前自己写的那个反应式，产物一侧有多少氧原子？', /Products · O: (?:1×1=)?1 atom/u, 'trial'],
    ['原题给的方程里，右边氧原子是什么数量？', /Products · O: (?:2×1=)?2 atoms/u, 'original'],
    ['How many oxygen atoms are on the product side of the currently checked equation?', /Products · O: 3×1=3 atoms/u],
  ]) {
    cold = reopen();
    assert.equal(await cold.ask(question), true, question);
    voice(cold, evidence);
    if (provenance === 'trial') {
      assert.equal(reply(cold).balanceCountReference, 'trial');
      assert.equal(reply(cold).source, 'lesson');
      assert.match(view(cold), /Your attempt · 2 H₂ \+ 2 O₂ → H₂O/u);
    } else assert.equal(reply(cold).source, 'verified');
    assert.deepEqual(saved(active(reopen())), anchor, question);
  }
  cold = reopen();
  assert.equal(await cold.ask('In the equation I previously tried, how many oxygen atoms were there?'), false);
  assert.ok(await reopen().ask('Products.'));
  assert.match(view(reopen()), /Products · O: (?:1×1=)?1 atom/u);
  cold = reopen();
  assert.ok(await cold.ask('I then wrote H2 + O2 → H2O. Which side has too many atoms?'));
  cold = reopen();
  assert.equal(await cold.ask('What was the number of oxygen atoms in the equation I tried before correcting, on the left?'), false);
  assert.equal(reply(cold).source, 'clarification');
  assert.ok(await cold.ask('For my first attempt, count the oxygen atoms on the reactant side.'));
  assert.equal(reply(cold).balanceCountReference, 'trial');
  assert.match(view(cold), /Reactants · O: (?:2×2=)?4 atoms/u);
});

test('source exclusion or an outside equation leaves chemistry numbers unverified', async () => {
  const { app, reopen } = workbook('chemistry');
  await teach(app, 'Balance H2 + O2 → H2O.');
  assert.ok(await app.ask('I tried 2 H2 + 2 O2 → H2O. Which element is off?'));
  assert.ok(await app.ask('Set the coefficient of H2O to 3.'));
  const anchor = saved(active(app));
  for (const q of [
    'In the equation from my notebook, not the reaction shown on the screen, how many oxygen atoms are on the product side?',
    'I am asking about a different version. How many oxygen atoms are on the right? Do not use the saved equation.',
    'How many oxygen atoms are on the product side in the equation in my head?',
    'How many oxygen atoms on the left? Not from my latest attempt.',
    'How many oxygen atoms are on the product side in that unshown draft rather than the original problem?',
    'Compare the oxygen count on the product side of the saved equation with the version on my worksheet.',
    '不是用屏幕上的反应式。请问我没上传的那个版本里，产物侧有多少氧原子？',
    '排除原题给的方程，另一份手写式子右边有几个氧原子？',
    '请不要用我的试算，氧原子右边有多少？',
  ]) {
    const cold = reopen();
    assert.equal(await cold.ask(q), false, q);
    assert.equal(reply(cold).source, 'clarification', q);
    voice(cold, /don’t have the source|Which equation/u);
    assert.doesNotMatch(view(cold), /Products · O:|O count:/u);
    assert.deepEqual(saved(active(reopen())), anchor, q);
  }
  for (const [q, count] of [
    ['Using the original problem, not the current equation, how many oxygen atoms are on the product side?', 2],
    ['Using the checked equation, rather than my attempt, how many oxygen atoms are on the product side?', 3],
    ['Using my latest attempt, not the checked equation, how many oxygen atoms are on the product side?', 1],
    ['用原题给的反应式，不用当前方程，产物侧有多少氧原子？', 2],
  ]) {
    const cold = reopen();
    assert.ok(await cold.ask(q), q);
    voice(cold, new RegExp('Products · O: ' + count + '×1=' + count + ' atoms', 'u'));
    assert.deepEqual(saved(active(reopen())), anchor, q);
  }
});

test('line and rate readouts also refuse to borrow a saved plot after an unresolved source constraint', async () => {
  const line = workbook('math');
  const first = await teach(line.app, 'Find y for x=5 in y=3x-4.');
  for (const q of [
    'What is y if x = 5 on another graph, not the current one?',
    'For the equation in my notebook, not the original equation, find y when x=4.',
  ]) {
    const cold = line.reopen();
    assert.equal(await cold.ask(q), false, q);
    voice(cold, /don’t have the source/u);
    assert.doesNotMatch(view(cold), /y\s*=/u);
    assert.deepEqual(saved(active(line.reopen())), first);
  }

  const science = workbook('science');
  const original = await teach(science.app, 'Observations: Sage 18 out of 60 germinated; Alder 12 out of 20 germinated. Which has the higher proportion?');
  for (const q of [
    'Which group has the higher percentage in my other notebook, not the saved chart?',
    'Which recorded rate is higher? Do not use the observed values.',
    '我未提供的另一份图表里，哪个比例更高？别用当前图。',
  ]) {
    const cold = science.reopen();
    assert.equal(await cold.ask(q), false, q);
    voice(cold, /don’t have the source/u);
    assert.doesNotMatch(view(cold), /Sage|Alder|30%|60%/u);
    assert.deepEqual(saved(active(science.reopen())), original, q);
  }
});

test('clarifying a denied source cannot redirect the next cold follow-up to the displayed equation', async () => {
  const { app, reopen } = workbook('chemistry');
  const initial = await teach(app, 'Balance H2 + O2 → H2O.');
  assert.equal(await app.ask('How many oxygen atoms on the right in the version on my desk, not the one shown?'), false);
  assert.equal(reply(app).source, 'clarification');
  for (const text of ['Products.', 'What is the atom count for oxygen on that side?', 'My work: O: right = 3.']) {
    const cold = reopen();
    assert.equal(await cold.ask(text), false, text);
    voice(cold, /don’t have the source/u);
    assert.doesNotMatch(view(cold), /Products · O:|O count:/u);
    assert.deepEqual(saved(active(reopen())), initial);
  }
  const accepted = reopen();
  assert.ok(await accepted.ask('Use the checked equation. How many oxygen atoms are on the product side?'));
  assert.equal(reply(accepted).source, 'verified');
  voice(accepted, /(?:Products · O: 2×1=2 atoms|O count: left 1×2=2, right 2×1=2)/u);
  assert.deepEqual(saved(active(reopen())), initial);
});

test('chemistry count verification needs a positively selected source or a clean, immediately preceding board', async () => {
  const { app, reopen } = workbook('chemistry');
  const original = await teach(app, 'Balance H2 + O2 → H2O.');
  assert.ok(await app.ask('How many oxygen atoms are on the left?'));
  assert.equal(reply(app).source, 'verified');
  assert.match(view(app), /Reactants · O: 1×2=2 atoms/u);
  assert.ok(await app.ask('I tried 2 H2 + 2 O2 → H2O. Which element is off?'));
  assert.ok(await app.ask('Set the coefficient of H2O to 3.'));
  const board = saved(active(app));
  assert.deepEqual(board.problem, original.problem);
  const denied = [
    ['The handout and the saved equation are different.', 'For the lab handout, how many H atoms are on the product side?'],
    ['That other copy has different coefficients.', 'How many hydrogen atoms are on the product side of the archived entry named Echo?'],
    ['校刊附录和刚才核对的那一条不一样。', '按校刊附录那道题，生成物一侧有多少氢原子？'],
    ['The class notes and this equation disagree.', 'How many oxygen atoms are on the right?'],
    ['The alternate copy doesn’t have the same coefficients.', 'Show hydrogen atoms in the products of the copy in my binder.'],
    ['The blue card has its own equation.', 'Use the current equation from the blue card. What is the count of hydrogen on the product side?'],
    ['Our teacher wrote a revised solution.', 'How many O atoms are on the left in my saved attempt as printed in the magazine?'],
    ['I’m asking about the other example.', 'Could you pull it up? Tell me how many oxygen atoms are on the left.'],
    ['I’m asking about the other example.', 'How many H atoms are on the right? Which side has more? Use the equation our study group prepared.'],
    ['我桌上的卡片另有一个答案。', '用当前方程，卡片里左边有几个氧原子？'],
  ];
  for (const [setup, q] of denied) {
    const warm = reopen();
    assert.equal(await warm.ask(setup), false, setup);
    assert.deepEqual(saved(active(warm)), board, setup);
    const cold = reopen();
    assert.equal(await cold.ask(q), false, q);
    assert.equal(reply(cold).source, 'clarification', q);
    assert.equal(reply(cold).evidence, undefined, q);
    assert.equal(reply(cold).balanceCountProof, undefined, q);
    assert.ok(!reply(cold).coverage || reply(cold).coverage.answered === 0, q);
    assert.doesNotMatch(view(cold), /[×=]|Products ·|Reactants ·|O count:|H count:/u, q);
    assert.deepEqual(saved(active(reopen())), board, q);
  }
  const missing = reopen();
  assert.equal(await missing.ask('Products.'), false);
  assert.equal(reply(missing).source, 'clarification');
  assert.equal(await reopen().ask('Current equation'), false);
  assert.match(view(reopen()), /Name the element to count/u);
  assert.ok(await reopen().ask('How many hydrogen atoms are on the product side?'));
  assert.equal(reply(reopen()).source, 'verified');
  assert.deepEqual(reply(reopen()).balanceCountProof, {
    reference: 'current', problemRevision: board.problem.revision, sceneVersion: board.sceneVersion, evidenceId: board.sceneMessageId,
  });
  voice(reopen(), /Products · H: 3×2=6 atoms/u);
  for (const [q, number, state] of [
    ['Original equation: How many hydrogen atoms are on the product side?', '2×2=4', 'verified'],
    ['My saved attempt: How many hydrogen atoms are on the product side?', '1×2=2', 'lesson'],
    ['按当前方程，生成物侧有多少氢原子？', '3×2=6', 'verified'],
  ]) {
    const cold = reopen();
    assert.ok(await cold.ask(q), q);
    assert.equal(reply(cold).source, state, q);
    assert.equal(reply(cold).balanceCountProof.problemRevision, board.problem.revision);
    assert.ok(reply(cold).balanceCountProof.evidenceId);
    assert.match(view(cold), new RegExp('Products · H: ' + number + ' atoms', 'u'), q);
    assert.deepEqual(saved(active(reopen())), board);
  }
  const cold = reopen();
  assert.ok(await cold.ask('Using the checked equation, count oxygen atoms on the reactant side. How many hydrogen atoms are on the product side in the handout?'));
  assert.deepEqual(reply(cold).coverage, { status: 'partial', answered: 1, total: 2 });
  assert.notEqual(reply(cold).source, 'verified');
  voice(cold, /Reactants · O: 1×2=2 atoms[\s\S]*Still open/u);
  assert.doesNotMatch(view(cold), /Products · H:|H count:/u);
});

test('a selected teaching frame is not proof of an outside equation, even if the step is named', async () => {
  const { app, reopen } = workbook('chemistry');
  const original = await teach(app, 'Balance Fe + O2 → Fe2O3.');
  const step = { planId: original.teachingSteps.id, index: 0 };
  for (const q of [
    'How many oxygen atoms are on the left on this step in the class handout?',
    'Where did the oxygen counts in the class handout in this step come from?',
    'How many iron atoms are on the right in the annual, in this step?',
  ]) {
    const cold = reopen();
    assert.equal(await cold.ask(q, { step }), false, q);
    assert.equal(reply(cold).source, 'clarification');
    assert.equal(reply(cold).evidence, undefined);
    assert.doesNotMatch(view(cold), /At the end of step|×|Fe count:/u, q);
  }
  const control = reopen();
  assert.ok(await control.ask('Where did the oxygen counts in this step come from?', { step }));
  assert.match(view(control), /At the end of step 1[\s\S]*O count: left 1×2=2, right 1×3=3/u);
  assert.deepEqual(saved(active(reopen())), original);
});
