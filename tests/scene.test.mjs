import test from 'node:test';
import assert from 'node:assert/strict';
import { patchScene, validateScene } from '../web/scene/index.mjs';
import { countAtoms } from '../web/scene/schema.mjs';

const initial = { kind: 'line', m: 2, b: 1, reference: { m: 1, b: 1 } };

test('a line follow-up preserves the intercept and reference while adding a replay', () => {
  const line = patchScene(initial, { m: -0.5, startX: 0, endX: 4, duration: 4, focusX: 4 });
  assert.deepEqual(line, { ...initial, m: -0.5, focusX: 4, startX: 0, endX: 4, duration: 4 });
  assert.equal(line.m * line.focusX + line.b, -1);
  assert.equal(initial.m, 2);
  assert.notEqual(line.reference, initial.reference);
  assert.equal(patchScene(line, { kind: 'motion' }), null);
  assert.equal(patchScene(line, { startX: 4 }), null);
});

test('scene validators accept closed, finite wire data and reject executable or out-of-scope fields', () => {
  for (const changes of [
    { m: '2' }, { b: Infinity }, { m: 101 }, { focusX: 6.1 }, { duration: 0.1 },
    { reference: { m: 2, b: 0, stroke: 'url(https://example.test/x)' } },
    { html: '<svg onload="alert(1)"/>' }, { script: 'alert(1)' },
    JSON.parse('{"__proto__":{"x":1}}'),
  ]) {
    assert.equal(patchScene(initial, changes), null);
  }
  assert.equal(validateScene({ ...initial, kind: { toString: null } }), null);
  assert.equal(validateScene({ ...initial, kind: 'constructor' }), null);
  assert.equal(validateScene(null), null);
});

test('motion keeps physical end time separate from the saved observation cursor', () => {
  const motion = { kind: 'motion', origin: 2, velocity: -1, time: 5 };
  assert.deepEqual(patchScene(motion, { cursor: 3 }), { ...motion, cursor: 3 });
  assert.equal(patchScene(motion, { cursor: 6 }), null);
  assert.equal(validateScene({ ...motion, time: 61 }), null);
  assert.deepEqual(validateScene({ ...motion, time: 0, cursor: 0 }), { ...motion, time: 0, cursor: 0 });
});

test('unit-price graphs keep an integer count, a recognized currency and a bounded axis', () => {
  const price = { currency: '€', quantityLimit: 12 };
  const line = { kind: 'line', m: 2.5, b: 0, focusX: 8, price };
  assert.deepEqual(validateScene(line), line);
  assert.deepEqual(patchScene(line, { focusX: 7 }), { ...line, focusX: 7 });
  for (const changes of [
    { focusX: 13 }, { focusX: 1.5 }, { b: 3 }, { duration: 1 }, { price: { ...price, quantityLimit: 42 } },
    { price: { ...price, currency: '<svg>' } }, { price: { ...price, script: 'location.href="https://example.test"' } },
  ]) assert.equal(patchScene(line, changes), null);
});

test('atom counts are calculated with the formula and coefficient as separate factors', () => {
  assert.deepEqual(Object.fromEntries(countAtoms('Ca(OH)2')), { Ca: 1, O: 2, H: 2 });
  assert.deepEqual(Object.fromEntries(countAtoms('Al2(SO4)3')), { Al: 2, S: 3, O: 12 });
  for (const malformed of ['Xx2', 'H0', 'H99', 'H2O()', 'Ca(OH2', 'H2O(aq)', '<H>', '((((H))))']) {
    assert.equal(countAtoms(malformed), null);
  }
  const before = validateScene({
    kind: 'balance',
    species: [
      { formula: 'H2O2', side: 'reactant', coefficient: 1 },
      { formula: 'H2O', side: 'product', coefficient: 1 },
      { formula: 'O2', side: 'product', coefficient: 1 },
    ],
  });
  assert.deepEqual(before.counts, [
    { element: 'H', reactant: 2, product: 2 },
    { element: 'O', reactant: 2, product: 3 },
  ]);
  const species = before.species.map((entry, index) => ({ ...entry, coefficient: index === 2 ? 1 : 2 }));
  const after = patchScene(before, { species });
  assert.deepEqual(after.counts, [
    { element: 'H', reactant: 4, product: 4 },
    { element: 'O', reactant: 4, product: 4 },
  ]);
  assert.equal(patchScene(before, { species, counts: before.counts }), null);
  assert.equal(validateScene({ ...before, counts: [before.counts[0], before.counts[0]] }), null);
  assert.equal(before.species[0].coefficient, 1);
});

test('abstract formulas require explicit scope and do not accept a mixture of real and placeholder symbols', () => {
  const species = [
    { formula: 'A2', side: 'reactant', coefficient: 1 },
    { formula: 'B2', side: 'reactant', coefficient: 1 },
    { formula: 'AB3', side: 'product', coefficient: 1 },
  ];
  assert.equal(validateScene({ kind: 'balance', species }), null);
  assert.equal(countAtoms('NaA', { abstract: true }), null);
  const lesson = validateScene({ kind: 'balance', species, abstract: true });
  assert.equal(lesson.abstract, true);
  assert.deepEqual(lesson.counts, [{ element: 'A', reactant: 2, product: 1 }, { element: 'B', reactant: 2, product: 3 }]);
});

test('science evidence and single-gene scenes have bounded data contracts', () => {
  const evidence = { kind: 'evidence', labels: ['早晨', '下午'], values: [-2, 8], unit: '°C' };
  assert.deepEqual(validateScene(evidence), evidence);
  assert.equal(patchScene(evidence, { values: [3] }), null);
  assert.equal(patchScene(evidence, { labels: ['早晨', '\u202E下午'] }), null);
  assert.deepEqual(validateScene({ kind: 'genetics', parents: ['bB', 'bb'] }), { kind: 'genetics', parents: ['Bb', 'bb'] });
  assert.equal(validateScene({ kind: 'genetics', parents: ['Bb', 'Cc'] }), null);
});
