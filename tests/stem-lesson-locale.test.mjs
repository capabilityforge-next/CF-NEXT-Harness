import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const build = process.env.CF_NEXT_STEM_LOCALE_ROOT
  ?? fileURLToPath(new URL('..', import.meta.url));
const fromBuild = (file) => import(pathToFileURL(resolve(build, file)).href);
const [{ createHarness }, { learningTurn }, { coreText, hasTranslation }, { SKILLS }] = await Promise.all([
  fromBuild('web/core/harness.mjs'), fromBuild('web/i18n/learning.mjs'),
  fromBuild('web/i18n/index.mjs'), fromBuild('web/skills/index.mjs'),
]);

const locales = ['en', 'es', 'zh-Hant', 'ja', 'ko'];

function harnessFor(skill, grade = 9) {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
  const harness = createHarness({ storage });
  assert.equal(harness.setSkill(skill), true);
  assert.equal(harness.setProfile(skill, { grade }), true);
  return harness;
}

function active(harness) {
  const state = harness.getState();
  return state.sessions.find(({ id }) => id === state.activeId);
}

function latest(harness) {
  return active(harness).messages.findLast(({ role }) => role === 'assistant');
}

function verifyPresentation(answer, { tokens = [], paragraphs = 1 } = {}) {
  assert.ok(answer);
  assert.notEqual(answer.source, 'clarification', answer.text);
  const results = new Map();
  for (const locale of locales) {
    const view = learningTurn(answer, locale);
    assert.equal(view.hasLegacyProse, false, locale + ': ' + answer.text);
    assert.equal(view.displayLocale, locale);
    assert.ok(view.parts.length >= paragraphs, locale + ': ' + view.text);
    assert.ok(view.parts.every(({ lang, text }) => lang === locale && text.trim()));
    assert.notEqual(view.text, answer.text, locale);
    for (const token of tokens) {
      assert.ok(view.text.includes(token), locale + ' missing ' + token + ': ' + view.text);
    }
    results.set(locale, view.text);
  }
  assert.equal(new Set(results.values()).size, locales.length);
  return results;
}

async function ask(harness, text) {
  assert.equal(await harness.ask(text), true, text);
  return latest(harness);
}

async function reveal(harness) {
  assert.equal(await harness.explain(), true);
  return latest(harness);
}

test('every built-in math, physics and chemistry lesson opens with complete five-language prose at two grades', async () => {
  for (const skill of ['math', 'physics', 'chemistry']) {
    for (const grade of [7, 10]) {
      const harness = harnessFor(skill, grade);
      for (const { id } of SKILLS[skill].topics) {
        assert.equal(await harness.openTopic(id), true, skill + ':' + id);
        verifyPresentation(latest(harness), { paragraphs: 2 });
      }
    }
  }
});

test('math points, fractional slope, animation and parallel cases keep their checked values in five locales', async () => {
  const harness = harnessFor('math');
  const draft = await ask(harness, '只给提示：由 (1, 6) 和 (5, -4) 求斜率。');
  assert.equal(draft.phase, 'hint');
  verifyPresentation(draft);
  const solution = await reveal(harness);
  assert.equal(active(harness).scene.m, -2.5);
  assert.equal(active(harness).scene.b, 8.5);
  verifyPresentation(solution, { tokens: ['-10', '4', '2.5', 'y=8.5'], paragraphs: 3 });
  const changed = await ask(harness, '用 3.5 秒显示标记从 x=-3 走到 x=5。');
  assert.equal(active(harness).scene.duration, 3.5);
  verifyPresentation(changed, { tokens: ['x=-3', 'x=5', '3.5'] });
  await ask(harness, '只给提示：y=-2x+3，y=-2x-1，交点在哪里？');
  const parallel = await reveal(harness);
  assert.match(verifyPresentation(parallel).get('en'), /parallel.*never meet/u);
});

test('physics hint, timed position graph, and later velocity change preserve units, signs and readings', async () => {
  const harness = harnessFor('physics');
  const draft = await ask(harness, '只给提示：1 秒时在 12 米处，4 秒时在 0 米处，匀速运动。求速度和 5 秒后的位置。');
  verifyPresentation(draft);
  const solution = await reveal(harness);
  assert.deepEqual(
    [active(harness).scene.origin, active(harness).scene.velocity, active(harness).scene.time],
    [16, -4, 5],
  );
  verifyPresentation(solution, {
    tokens: ['x₀=16 m', 'v=-4 m/s', '5 s', 'x=-4 m', '-20 m', '20 m', '-12 m', '3 s'],
    paragraphs: 4,
  });
  const changed = await ask(harness, '把速度改成 1.5 米/秒，看第 2 秒。');
  const scene = active(harness).scene;
  assert.deepEqual([scene.origin, scene.velocity, scene.cursor, scene.time], [16, 1.5, 2, 5]);
  verifyPresentation(changed, { tokens: ['x₀=16 m', 'v=1.5 m/s', '2 s', 'x=19 m', '3 m'] });
});

test('cardinal travel and a separately named positive axis preserve the signed result across five locales', async () => {
  const harness = harnessFor('physics');
  await ask(harness, 'A cart starts at 10 m. It travels north at a constant speed of 3 m/s for 2 s. Use south as positive. Where does it end?');
  const answer = await reveal(harness);
  assert.deepEqual(active(harness).scene, { kind: 'motion', origin: 10, velocity: -3, time: 2 });
  assert.match(verifyPresentation(answer, { tokens: ['-3 m/s', 'x=4 m'] }).get('en'), /Take south as positive.*north/u);
  const incomplete = harnessFor('physics');
  assert.equal(await incomplete.ask('Let south be positive. A cart starts at 10 m and travels at a constant speed of 3 m/s for 2 s. Where does it end?'), false);
  const clarification = latest(incomplete);
  assert.equal(clarification.source, 'clarification');
  assert.equal(active(incomplete).scene, null);
  assert.match(coreText(clarification.text, {}, 'en'), /direction/u);
});

test('two-leg physics preserves separate displacements and path lengths with either direction first', async () => {
  const directions = [[-3, 4], [3, -4], [3, 4]];
  for (const [firstVelocity, secondVelocity] of directions) {
    const harness = harnessFor('physics');
    const first = firstVelocity * 3;
    const second = secondVelocity * 2;
    const stem = `小车从 4 米处出发。第一段以 ${firstVelocity} 米/秒匀速运动 3 秒，第二段以 ${secondVelocity} 米/秒匀速运动 2 秒。`;
    const hint = await ask(harness, '只给提示：' + stem + '求总位移和总路程。');
    verifyPresentation(hint);
    const answer = await reveal(harness);
    verifyPresentation(answer, {
      tokens: [first, second, first + second, Math.abs(first) + Math.abs(second), 4 + first + second].map((n) => n + ' m'),
      paragraphs: 3,
    });
    const follow = await ask(harness, '第一段持续时间改为 5 秒。');
    const changed = firstVelocity * 5;
    verifyPresentation(follow, {
      tokens: [changed, second, changed + second, Math.abs(changed) + Math.abs(second), 4 + changed + second].map((n) => n + ' m'),
    });
  }
});

test('chemistry atom counts keep exact element symbols, formulas, per-particle and total counts', async () => {
  for (const { formula, count, atom, perParticle } of [
    { formula: 'CaCO₃', count: 4, atom: 'O', perParticle: 3 },
    { formula: 'C₆H₁₂O₆', count: 2, atom: 'H', perParticle: 12 },
    { formula: 'A₂B₃', count: 5, atom: 'B', perParticle: 3 },
  ]) {
    const harness = harnessFor('chemistry');
    const draft = await ask(harness, `只给提示：${count}${formula} 一共有几个 ${atom} 原子？`);
    verifyPresentation(draft);
    const answer = await reveal(harness);
    const localized = verifyPresentation(answer, {
      tokens: [formula, atom, String(perParticle), String(count * perParticle)], paragraphs: 4,
    });
    assert.match(localized.get('en'), new RegExp(`\\b${atom}: ${perParticle} .* per particle.*${count * perParticle} .* in total`, 'u'));
  }
});

test('chemistry four-term conservation equations and a follow-up coefficient check retain reviewed tallies', async () => {
  const harness = harnessFor('chemistry', 10);
  const draft = await ask(harness, '只给提示：给抽象粒子式 A₃B + BD → AB₂ + D₂ 配平。');
  verifyPresentation(draft);
  const answer = await reveal(harness);
  assert.deepEqual(active(harness).scene.species.map(({ coefficient }) => coefficient), [2, 10, 6, 5]);
  verifyPresentation(answer, {
    tokens: ['2 A₃B + 10 BD → 6 AB₂ + 5 D₂', '3a = c', 'a + b = 2c', 'b = 2d'],
    paragraphs: 6,
  });
  const changed = await ask(harness, '把 AB₂ 的系数改成 7，核对原子数。');
  assert.deepEqual(active(harness).scene.species.map(({ coefficient }) => coefficient), [2, 10, 7, 5]);
  const localized = verifyPresentation(changed, { tokens: ['2 A₃B + 10 BD → 7 AB₂ + 5 D₂'] });
  assert.match(localized.get('en'), /A.*6.*7/u);
  assert.match(localized.get('en'), /B.*12.*14/u);
  assert.match(localized.get('en'), /D.*10.*10/u);
});

test('unseen one-dimensional problems keep independently computed results through five-language presentation', async () => {
  let state = 7391;
  function pick(limit) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return (state >>> 8) % limit;
  }
  for (let trial = 0; trial < 12; trial += 1) {
    const origin = pick(21) - 10;
    const velocity = (pick(13) - 6) / 2;
    const time = pick(10) + 1;
    const harness = harnessFor('physics');
    await ask(harness, `只给提示：小车从 ${origin} 米处出发，以 ${velocity} 米/秒匀速运动。${time} 秒后在哪？`);
    const answer = await reveal(harness);
    const delta = velocity * time;
    assert.deepEqual([active(harness).scene.origin, active(harness).scene.velocity, active(harness).scene.time], [origin, velocity, time]);
    verifyPresentation(answer, {
      tokens: [`x₀=${origin} m`, `v=${velocity} m/s`, `${time} s`, `x=${origin + delta} m`, `${delta} m`, `${Math.abs(delta)} m`],
    });
  }
});

test('positive, negative and zero-slope line variants retain the independently calculated y-value', async () => {
  for (let trial = 0; trial < 10; trial += 1) {
    const slope = (trial * 7 % 11 - 5) / 2;
    const intercept = trial * 5 % 13 - 6;
    const x = trial * 3 % 11 - 5;
    const equation = `y=${slope}x${intercept < 0 ? '' : '+'}${intercept}`;
    const expected = slope * x + intercept;
    const harness = harnessFor('math');
    await ask(harness, `只给提示：画 ${equation}，x=${x} 时看一下。`);
    const answer = await reveal(harness);
    assert.deepEqual([active(harness).scene.m, active(harness).scene.b, active(harness).scene.focusX], [slope, intercept, x]);
    verifyPresentation(answer, { tokens: [`x=${x}`, `y=${expected}`] });
  }
});

test('new abstract stoichiometric cases keep independent integer ratios and total counts in five languages', async () => {
  const subscripts = '₀₁₂₃₄₅₆₇₈₉';
  for (let trial = 0; trial < 10; trial += 1) {
    const a = trial * 7 % 5 + 1;
    const b = trial * 3 % 7 + 1;
    const count = a % 2 === 0 && b % 2 === 0 ? 1 : 2;
    const coefficientA = a * count / 2;
    const coefficientB = b * count / 2;
    const compound = `A${a === 1 ? '' : subscripts[a]}B${b === 1 ? '' : subscripts[b]}`;
    const term = (coefficient, formula) => coefficient === 1 ? formula : coefficient + ' ' + formula;
    const balanced = `${term(coefficientA, 'A₂')} + ${term(coefficientB, 'B₂')} → ${term(count, compound)}`;
    const harness = harnessFor('chemistry');
    await ask(harness, `只给提示：给抽象粒子式 A₂ + B₂ → ${compound} 配平。`);
    const answer = await reveal(harness);
    assert.deepEqual(
      active(harness).scene.species.map(({ coefficient }) => coefficient),
      [coefficientA, coefficientB, count],
    );
    assert.deepEqual(active(harness).scene.counts, [
      { element: 'A', reactant: a * count, product: a * count },
      { element: 'B', reactant: b * count, product: b * count },
    ]);
    verifyPresentation(answer, { tokens: [balanced], paragraphs: 4 });
  }
});

test('a concept example and a range limit still give transparent localized guidance', async () => {
  const harness = harnessFor('physics', 7);
  const example = await ask(harness, '解释位置图斜率。');
  assert.match(verifyPresentation(example).get('en'), /example written for this lesson/u);
  await ask(harness, '只给提示：小车从 3 米处出发，以 -2 米/秒匀速运动。70 秒后在哪？');
  const calculation = await reveal(harness);
  assert.equal(active(harness).scene, null);
  const localized = verifyPresentation(calculation, { tokens: ['70 s', 'x=-137 m', '-140 m', '140 m'] });
  assert.match(localized.get('en'), /beyond the current graph range/u);
});

test('every source-backed STEM clarification has five presentation versions', async () => {
  for (const module of ['math', 'physics', 'chemistry', 'index']) {
    const source = await readFile(resolve(build, 'web/skills', module + '.mjs'), 'utf8');
    const issueStrings = [...source.matchAll(/(?:return clarify\(|clarification: )'([^']+)'/gu)].map((item) => item[1]);
    assert.ok(issueStrings.length > 0, module);
    for (const issue of issueStrings) {
      assert.ok(hasTranslation(issue), module + ': ' + issue);
      const variants = locales.map((locale) => coreText(issue, {}, locale));
      assert.equal(new Set(variants).size, locales.length);
      assert.ok(variants.every((variant) => variant && variant !== issue));
    }
  }
});

test('source evidence gates localization and keeps learner text, unsupported copy, and unknown model text intact', () => {
  const lookup = '选一种原子，逐边计算「下标×系数」后相加。只改该粒子的前置系数，再看其他原子会不会跟着变化。';
  const learner = { role: 'user', source: 'verified', text: lookup, evidence: [{ id: 'chemistry.balance' }] };
  assert.deepEqual(learningTurn(learner, 'es'), learner);
  const unknown = { role: 'assistant', source: 'model', text: lookup, evidence: [{ id: 'outsider' }] };
  assert.equal(learningTurn(unknown, 'es').text, lookup);
  const free = { role: 'assistant', source: 'model', text: '请发送一段用户原文。', evidence: [{ id: 'chemistry.balance' }] };
  assert.equal(learningTurn(free, 'es').text, free.text);
});

test('newly checked comparison, measured travel, conservation and trait results localize in all five languages', async () => {
  const comparison = harnessFor('math');
  await ask(comparison, 'Just give me a hint. Where do y=3x-2 and y=-x+6 intersect?');
  await reveal(comparison);
  verifyPresentation(await ask(comparison, 'Could x=1 be their intersection?'), { tokens: ['x=1', 'y=1', 'y=5', '(2, 4)'] });

  const trip = harnessFor('physics');
  await ask(trip, 'Just give me a hint. Walk 10 m north and 22 m south. Find distance and displacement, taking north as positive.');
  verifyPresentation(await reveal(trip), { tokens: ['-12 m', '32 m'] });
  verifyPresentation(await ask(trip, 'If the southbound leg is 10 m instead, what is the displacement?'), { tokens: ['0 m', '20 m'] });

  const chemistry = harnessFor('chemistry');
  await ask(chemistry, 'Just give me a hint. Balance Al + O₂ → Al₂O₃ and check the oxygen atoms.');
  verifyPresentation(await reveal(chemistry), { tokens: ['3×2=6', '2×3=6', 'Al₂O₃'] });
  verifyPresentation(await ask(chemistry, 'Double every coefficient. Are the atoms still balanced?'), { tokens: ['8 Al + 6 O₂ → 4 Al₂O₃'] });

  const science = harnessFor('science');
  await ask(science, 'Just give me a hint. For a pea trait, one parent has genotype Rr and one is rr. What fraction shows the recessive trait?');
  verifyPresentation(await reveal(science), { tokens: ['Rr', 'rr', '2/4', '50%'] });
});

test('an independently specified fair test localizes measured values, confound and repeat across five languages', async () => {
  const science = harnessFor('science');
  const hint = await ask(science, 'Just give me a hint. Both pots get the same soil and water. Pot Alder receives 2 hours of light and grows 5 cm. Pot Ash receives 6 hours of light and grows 9 cm. Which variable is changed?');
  verifyPresentation(hint);
  const result = verifyPresentation(await reveal(science), { tokens: ['Pot Alder', 'Pot Ash', '2 h', '6 h', '4 cm'], paragraphs: 5 });
  assert.match(result.get('en'), /one recorded sample per condition/u);
  assert.match(verifyPresentation(await ask(science, 'What if the water amount differs too?')).get('en'), /both light and amount of water vary/u);
  assert.match(verifyPresentation(await ask(science, 'What should I keep the same when I repeat?')).get('en'), /independent samples/u);
});

test('price, velocity direction, reaction identity and paper trial localize checked values in all five languages', async () => {
  const math = harnessFor('math');
  const priceHint = await ask(math, 'Just give me a hint. Three matching notebooks cost £7.50. What would four notebooks cost at that rate?');
  verifyPresentation(priceHint);
  verifyPresentation(await reveal(math), { tokens: ['£7.5', '£2.5', '£10'] });
  verifyPresentation(await ask(math, 'The price per notebook changes to £3. What is the total now?'), { tokens: ['£3', '£12'] });

  const physics = harnessFor('physics');
  const motionHint = await ask(physics, 'Just give me a hint. A trolley begins at x=3 m and travels right at a constant speed of 2 m/s. Taking left as positive, find position after 2 s.');
  verifyPresentation(motionHint);
  verifyPresentation(await reveal(physics), { tokens: ['v=-2 m/s', 'x=-1 m'] });
  verifyPresentation(await ask(physics, 'Reverse the direction.'), { tokens: ['v=2 m/s', 'x=7 m'] });

  const chemistry = harnessFor('chemistry');
  await ask(chemistry, 'Just give me a hint. Balance N₂ + H₂ → NH₃.');
  verifyPresentation(await reveal(chemistry), { tokens: ['N₂ + 3 H₂ → 2 NH₃'] });
  verifyPresentation(await ask(chemistry, 'Without changing the equation, how many N atoms are on the product side?'), { tokens: ['2×1=2'] });
  verifyPresentation(await ask(chemistry, 'A student used NH₂ instead. Does it represent the same reaction?'), { tokens: ['NH₂', 'NH₃'] });

  const science = harnessFor('science');
  const comparison = 'We dropped paper helicopters with long and short blades from the same height. Average fall times were 2.4 s and 2.8 s.';
  verifyPresentation(await ask(science, 'Just give me a hint. ' + comparison));
  verifyPresentation(await reveal(science), { tokens: ['2.4 s', '2.8 s', '0.4 s'] });
  verifyPresentation(await ask(science, 'What if one used thicker paper?'), { tokens: ['2.4 s', '2.8 s'] });
  verifyPresentation(await ask(science, 'How would you replicate this fairly?'));
});

test('motion uncertainty, hydrogen conservation and measured absorption work in all five languages', async () => {
  const physics = harnessFor('physics');
  assert.equal(await physics.ask('A cart starts at 8 m. It moves at a constant speed of 1.25 m/s for 4 s. North is positive. Find its position.'), false);
  const warning = latest(physics);
  assert.equal(warning.source, 'clarification');
  assert.equal(active(physics).scene, null);
  assert.ok(hasTranslation(warning.text));
  assert.equal(new Set(locales.map((locale) => coreText(warning.text, {}, locale))).size, 5);
  assert.match(coreText(warning.text, {}, 'en'), /direction/iu);
  assert.ok(locales.every((locale) => !/13 m|3 m/u.test(coreText(warning.text, {}, locale))));

  const chemistry = harnessFor('chemistry');
  await ask(chemistry, 'Just give me a hint. Balance CH₄ + O₂ → CO₂ + H₂O with the smallest integers. Explain how hydrogen is conserved.');
  verifyPresentation(await reveal(chemistry), { tokens: ['CH₄ + 2 O₂ → CO₂ + 2 H₂O', '2×2=4'] });
  verifyPresentation(await ask(chemistry, 'Someone replaces H₂O with H₂O₂. Is it the same reaction?'), { tokens: ['H₂O₂', 'CH₄ + 2 O₂ → CO₂ + 2 H₂O'] });

  const science = harnessFor('science');
  const question = 'Compare two brands of paper towel using the same amount of water and soaking time. Sample R absorbed 12.5 mL, and Sample Q absorbed 7.5 mL.';
  verifyPresentation(await ask(science, 'Just give me a hint. ' + question));
  verifyPresentation(await reveal(science), { tokens: ['Sample R', 'Sample Q', '12.5 mL', '7.5 mL', '5 mL'] });
  verifyPresentation(await ask(science, 'What if R received more water as well?'), { tokens: ['12.5 mL', '7.5 mL'] });
  verifyPresentation(await ask(science, 'What should stay the same in a repeat?'));
});
