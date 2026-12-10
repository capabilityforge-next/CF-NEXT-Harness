import assert from 'node:assert/strict';
import test from 'node:test';
import { LOCALES } from '../web/i18n/index.mjs';
import { teachingStepText } from '../web/i18n/teaching-steps.mjs';
import { buildTeachingSteps, TEACHING_STEPS_VERSION, validateTeachingSteps } from '../web/scene/teaching-steps.mjs';
import { deriveLesson } from '../web/skills/index.mjs';

const lineInput = {
  id: 'different-slope:1', kind: 'line',
  before: { kind: 'line', m: 2, b: 1, focusX: 3 },
  after: { kind: 'line', m: -3, b: 1, focusX: 2 },
};

test('a slope sequence holds a real intercept while comparing the same focus x', () => {
  const before = deriveLesson({ skillId: 'math', text: '画 y=2x+1，x=2 时看一下。' });
  const after = deriveLesson({
    skillId: 'math', topicId: 'linear', text: '只把斜率改成 -3。', priorScene: before.scene, priorContext: before.context,
  });
  const source = { ...lineInput, before: before.scene, after: after.scene };
  const result = buildTeachingSteps(source);
  assert.equal(result.plan.version, TEACHING_STEPS_VERSION);
  assert.deepEqual(result.steps.map(({ from, to, x }) => [from.m, to.m, to.b, x, to.m * x + to.b]), [
    [2, 2, 1, 2, 5], [2, -3, 1, 2, -5], [-3, -3, 1, 2, -5],
  ]);
  assert.equal(source.before.focusX, 2);
  assert.deepEqual(validateTeachingSteps(validateTeachingSteps(source)), validateTeachingSteps(source));
});

test('one and two signed motion legs preserve elapsed time, position, displacement and traveled distance', () => {
  const lesson = deriveLesson({
    skillId: 'physics',
    text: '小车从 -2 米处出发。第一段以 -2 米/秒匀速运动 3 秒，第二段以 4 米/秒匀速运动 2 秒。求总位移和总路程。',
  });
  assert.ok(lesson.context?.twoLeg);
  const { origin, legs } = lesson.context.twoLeg;
  const result = buildTeachingSteps({ id: 'verified-two-leg', kind: 'motion', origin, legs });
  assert.deepEqual(result.steps.map(({ to }) => to), [
    { time: 0, position: -2, displacement: 0, distance: 0 },
    { time: 3, position: -8, displacement: -6, distance: 6 },
    { time: 5, position: 0, displacement: 2, distance: 14 },
    { time: 5, position: 0, displacement: 2, distance: 14 },
  ]);
  assert.deepEqual(buildTeachingSteps({
    id: 'rest', kind: 'motion', origin: 9, legs: [{ velocity: -4, time: 0 }],
  }).steps.at(-1).to, { time: 0, position: 9, displacement: 0, distance: 0 });
});

const baseSpecies = [
  { formula: 'A2', side: 'reactant', coefficient: 1 },
  { formula: 'B2', side: 'reactant', coefficient: 1 },
  { formula: 'AB3', side: 'product', coefficient: 1 },
];

function balanceSnapshot(coefficients = [1, 1, 1]) {
  return {
    kind: 'balance', abstract: true,
    species: baseSpecies.map((entry, index) => ({ ...entry, coefficient: coefficients[index] })),
  };
}

test('balance snapshots preserve formulas, rebuild atom counts and report all verified coefficient changes', () => {
  const snapshots = [[1, 1, 1], [1, 1, 2], [1, 3, 2]].map(balanceSnapshot);
  const result = buildTeachingSteps({ id: 'separate-counts', kind: 'balance', snapshots });
  assert.deepEqual(result.steps.map(({ changes }) => changes), [
    [], [{ formula: 'AB3', from: 1, to: 2 }], [{ formula: 'B2', from: 1, to: 3 }],
  ]);
  assert.deepEqual(result.steps.map(({ to }) => to.counts), [
    [{ element: 'A', reactant: 2, product: 1 }, { element: 'B', reactant: 2, product: 3 }],
    [{ element: 'A', reactant: 2, product: 2 }, { element: 'B', reactant: 2, product: 6 }],
    [{ element: 'A', reactant: 2, product: 2 }, { element: 'B', reactant: 6, product: 6 }],
  ]);
  const final = result.plan.snapshots.at(-1);
  assert.equal(final.abstract, true);
  assert.deepEqual(final.species.map(({ formula }) => formula), ['A2', 'B2', 'AB3']);
  assert.equal(Object.hasOwn(snapshots[0], 'counts'), false);
});

test('only closed, bounded, internally consistent plans reach the viewer', () => {
  const motion = { id: 'motion', kind: 'motion', origin: 0, legs: [{ velocity: 2, time: 3 }] };
  const balance = { id: 'balance', kind: 'balance', snapshots: [balanceSnapshot(), balanceSnapshot([1, 1, 2])] };
  for (const invalid of [
    null, {},
    { ...lineInput, id: 'untrusted <svg>' },
    { ...lineInput, version: 12 },
    { ...lineInput, after: { ...lineInput.after, b: 2 } },
    { ...lineInput, after: lineInput.before },
    { ...lineInput, x: 7 },
    { ...lineInput, before: { ...lineInput.before, reference: { m: 3, b: 1 } } },
    { ...lineInput, script: '<script>block</script>' },
    { ...motion, legs: [] },
    { ...motion, legs: [{ velocity: Infinity, time: 3 }] },
    { ...motion, legs: [{ velocity: 1010, time: 3 }] },
    { ...motion, legs: [{ velocity: -3, time: 61 }] },
    { ...motion, legs: [{ velocity: -3, time: -1 }] },
    { ...motion, legs: Array.from({ length: 3 }, () => motion.legs[0]) },
    { ...motion, legs: [{ velocity: 2, time: 3, distance: 6 }] },
    { ...balance, snapshots: [balanceSnapshot(), balanceSnapshot()] },
    { ...balance, snapshots: [{ ...balanceSnapshot(), counts: [{ element: 'A', reactant: 5, product: 2 }] }, balance.snapshots[1]] },
    { ...balance, snapshots: [balanceSnapshot(), { ...balance.snapshots[1], species: [...balance.snapshots[1].species].reverse() }] },
    { ...balance, snapshots: [balanceSnapshot(), { ...balance.snapshots[1], species: [{ ...baseSpecies[0], formula: 'XSS' }, ...baseSpecies.slice(1)] }] },
    { ...balance, snapshots: [balanceSnapshot(), { ...balance.snapshots[1], species: [{ ...baseSpecies[0], coefficient: 25 }, ...baseSpecies.slice(1)] }] },
    { ...balance, snapshots: [...Array(9)].map(() => balanceSnapshot()) },
  ]) assert.equal(validateTeachingSteps(invalid), null, JSON.stringify(invalid));
});

test('all six interface languages have concrete control, context, axis and readout copy', () => {
  const slots = {
    current: 2, total: 4, number: 2, slope: 2, intercept: 1, before: 5, after: -5, x: 2,
    origin: -2, velocity: 4, duration: 2, from: -8, to: 0, formula: 'A₂B', elements: 'A',
  };
  const keys = [
    'views', 'liveView', 'stepsView', 'controls', 'progress', 'next', 'previous', 'play', 'pause', 'repeat', 'slopeTitle', 'slopeBefore',
    'slopeBeforeText', 'slopePivot', 'slopePivotText', 'slopeReadout', 'slopeReadoutText',
    'slope', 'intercept', 'motionTitle', 'motionStart', 'motionStartText', 'motionLeg', 'motionLegText',
    'motionTotal', 'motionTotalText', 'time', 'position', 'displacement', 'distance',
    'xAxis', 'yAxis', 'timeAxis', 'positionAxis', 'reactants', 'products', 'element',
    'balanceTitle', 'balanceBefore', 'balanceBeforeText', 'balanceChange', 'balanceChangeText',
    'balanceMatched', 'balanced', 'unbalanced',
  ];
  assert.equal(LOCALES.length, 6);
  for (const { id } of LOCALES) {
    for (const key of keys) {
      const present = teachingStepText(key, slots, id);
      assert.notEqual(present, key, id);
      assert.doesNotMatch(present, /scene\.|\{\w+\}/u, id);
    }
  }
  assert.match(teachingStepText('balanceChangeText', slots, 'ko'), /A₂B/u);
});
