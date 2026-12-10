import { intervalCoordinate } from './interval-values.mjs';

const kinds = {
  line: ['m', 'b', 'focusX', 'startX', 'endX', 'duration', 'reference', 'price'],
  'line-interval': ['m', 'b', 'low', 'high', 'left', 'right'],
  motion: ['origin', 'velocity', 'time', 'cursor', 'duration'],
  balance: ['species', 'counts', 'abstract', 'locked'],
  evidence: ['labels', 'values', 'unit'],
  genetics: ['parents'],
  triangle: ['points', 'legs', 'unit'],
};

const elements = new Set((
  'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'
).split(' '));

const abstractElements = new Set(['A', 'B', 'D']);

function record(value) {
  if (!value || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function keysAre(value, allowed) {
  return record(value) && Object.keys(value).every((key) => allowed.includes(key));
}

function bounded(value, min, max) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function numberOrMissing(input, key, min, max) {
  return !Object.hasOwn(input, key) || bounded(input[key], min, max);
}

function textLabel(value, max) {
  return typeof value === 'string' && value.length <= max && value.trim().length > 0
    && !/[\u0000-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/u.test(value);
}

/** Parses neutral lesson formulas with bounded parentheses and counts. */
export function countAtoms(formula, { abstract = false } = {}) {
  const allowedElements = abstract ? abstractElements : elements;
  if (typeof formula !== 'string' || formula.length < 1 || formula.length > 32) return null;
  const tokens = formula.match(/[A-Z][a-z]?|[1-9][0-9]?|[()]/g);
  if (!tokens || tokens.join('') !== formula) return null;

  const groups = [new Map()];
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    const group = groups.at(-1);
    if (token === '(') {
      if (groups.length === 4) return null;
      groups.push(new Map());
      continue;
    }

    const multiplicity = Number(tokens[index + 1]) || 1;
    if (multiplicity < 1 || multiplicity > 24) return null;
    if (token === ')') {
      if (groups.length === 1 || group.size === 0) return null;
      groups.pop();
      const parent = groups.at(-1);
      for (const [symbol, quantity] of group) {
        parent.set(symbol, (parent.get(symbol) ?? 0) + quantity * multiplicity);
      }
    } else {
      if (!allowedElements.has(token)) return null;
      group.set(token, (group.get(token) ?? 0) + multiplicity);
    }
    if (/^\d/.test(tokens[index + 1] ?? '')) index += 1;
  }
  if (groups.length !== 1 || [...groups[0].values()].reduce((total, count) => total + count, 0) > 128) return null;
  return groups[0];
}

function line(input) {
  const { m, b, reference, focusX, startX, endX, duration, price } = input;
  if (!bounded(m, -100, 100) || !bounded(b, -100, 100)) return null;
  if (Object.hasOwn(input, 'price') && (!keysAre(price, ['currency', 'quantityLimit'])
    || !['$', '€', '£'].includes(price.currency) || ![6, 12, 18, 24, 30].includes(price.quantityLimit)
    || m <= 0 || b !== 0 || !Number.isInteger(focusX) || !bounded(focusX, 0, price.quantityLimit)
    || ['reference', 'startX', 'endX', 'duration'].some((key) => Object.hasOwn(input, key)))) return null;
  if (!price && ['focusX', 'startX', 'endX'].some((key) => !numberOrMissing(input, key, -6, 6))) return null;
  if (Object.hasOwn(input, 'reference') && (!keysAre(reference, ['m', 'b'])
    || !bounded(reference.m, -100, 100) || !bounded(reference.b, -100, 100))) return null;
  if (duration !== undefined && (startX ?? 0) === (endX ?? 4)) return null;

  const scene = { kind: 'line', m, b };
  if (focusX !== undefined) scene.focusX = focusX;
  if (startX !== undefined) scene.startX = startX;
  if (endX !== undefined) scene.endX = endX;
  if (duration !== undefined) scene.duration = duration;
  if (reference) scene.reference = { m: reference.m, b: reference.b };
  if (price) scene.price = { currency: price.currency, quantityLimit: price.quantityLimit };
  return scene;
}

function lineInterval({ m, b, low, high, left, right }) {
  if (![m, b, low, high].every(value => bounded(value, -100, 100) && intervalCoordinate(value)) ||
      typeof left !== 'boolean' || typeof right !== 'boolean' || low > high ||
      (low === high && !(left && right))) return null;
  return { kind: 'line-interval', m, b, low, high, left, right };
}

function motion(input) {
  const { origin, velocity, time, cursor, duration } = input;
  if (!bounded(origin, -1000, 1000) || !bounded(velocity, -1000, 1000) || !bounded(time, 0, 60)
    || !numberOrMissing(input, 'cursor', 0, time)) return null;
  const scene = { kind: 'motion', origin, velocity, time };
  if (cursor !== undefined) scene.cursor = cursor;
  if (duration !== undefined) scene.duration = duration;
  return scene;
}

function balance(input) {
  if (!Array.isArray(input.species) || input.species.length < 2 || input.species.length > 8) return null;
  if (Object.hasOwn(input, 'abstract') && typeof input.abstract !== 'boolean') return null;
  const symbols = new Map();
  const sides = new Set();
  const species = [];
  for (const entry of input.species) {
    if (!keysAre(entry, ['formula', 'side', 'coefficient'])) return null;
    const { formula, side, coefficient } = entry;
    if (side !== 'reactant' && side !== 'product') return null;
    if (!Number.isInteger(coefficient) || !bounded(coefficient, 1, 24)) return null;
    const atoms = countAtoms(formula, { abstract: input.abstract });
    if (!atoms) return null;
    for (const [element, quantity] of atoms) {
      if (!symbols.has(element)) symbols.set(element, { element, reactant: 0, product: 0 });
      symbols.get(element)[side] += quantity * coefficient;
    }
    species.push({ formula, side, coefficient });
    sides.add(side);
  }
  if (sides.size !== 2 || symbols.size > 10) return null;

  const counts = [...symbols.values()].sort((a, b) => a.element.localeCompare(b.element, 'en'));
  if (Object.hasOwn(input, 'counts')) {
    if (!Array.isArray(input.counts) || input.counts.length !== counts.length) return null;
    const matches = new Set();
    for (const entry of input.counts) {
      const expected = symbols.get(entry?.element);
      if (!keysAre(entry, ['element', 'reactant', 'product']) || !expected || matches.has(entry.element)
        || entry.reactant !== expected.reactant || entry.product !== expected.product) return null;
      matches.add(entry.element);
    }
  }
  const scene = { kind: 'balance', species, counts };
  if (input.abstract) scene.abstract = true;
  if (Object.hasOwn(input, 'locked')) {
    const locked = input.locked;
    if (!Array.isArray(locked) || !locked.length || locked.length > species.length || new Set(locked).size !== locked.length ||
        locked.some(formula => species.filter(term => term.formula === formula).length !== 1)) return null;
    scene.locked = species.filter(({ formula }) => locked.includes(formula)).map(({ formula }) => formula);
  }
  return scene;
}

function evidence(input) {
  const { labels, values, unit } = input;
  if (!Array.isArray(labels) || !Array.isArray(values) || labels.length < 2 || labels.length > 12
    || labels.length !== values.length) return null;
  const cleaned = [];
  for (let index = 0; index < labels.length; index += 1) {
    if (!textLabel(labels[index], 36) || !bounded(values[index], -1e6, 1e6)) return null;
    cleaned.push(labels[index].trim());
  }
  if (Object.hasOwn(input, 'unit') && !textLabel(unit, 16)) return null;
  const scene = { kind: 'evidence', labels: cleaned, values: [...values] };
  if (unit !== undefined) scene.unit = unit.trim();
  return scene;
}

function genetics(input) {
  const { parents } = input;
  if (!Array.isArray(parents) || parents.length !== 2) return null;
  for (const parent of parents) {
    if (typeof parent !== 'string' || !/^[A-Za-z]{2}$/.test(parent)) return null;
  }
  if (new Set(parents.join('').toUpperCase()).size !== 1) return null;
  return { kind: 'genetics', parents: parents.map((parent) => [...parent].sort().join('')) };
}

function triangle(input) {
  const { points, legs, unit } = input;
  if (!Array.isArray(points) || points.length !== 3 || [...points].some((point) => typeof point !== 'string' || !/^[A-Z]$/u.test(point))
    || new Set(points).size !== 3 || !Array.isArray(legs) || legs.length !== 2 || [...legs].some((leg) => !bounded(leg, .01, 1000))
    || !['', 'mm', 'cm', 'm', 'in', 'ft'].includes(unit)) return null;
  return { kind: 'triangle', points: [...points], legs: [...legs], unit };
}

const validators = { line, 'line-interval': lineInterval, motion, balance, evidence, genetics, triangle };

/** Returns only the accepted version of a closed, finite scene. No strings are executable. */
export function validateScene(input) {
  if (!record(input) || typeof input.kind !== 'string' || !Object.hasOwn(validators, input.kind)) return null;
  if (!keysAre(input, ['kind', ...kinds[input.kind]]) || !numberOrMissing(input, 'duration', 0.25, 20)) return null;
  return validators[input.kind](input);
}

/** Applies a same-kind partial update, leaving the previous scene intact when invalid. */
export function patchScene(current, changes) {
  const scene = validateScene(current);
  if (!scene || !keysAre(changes, ['kind', ...kinds[scene.kind]])) return null;
  if (Object.hasOwn(changes, 'kind') && changes.kind !== scene.kind) return null;
  if (scene.kind === 'line-interval' && Object.keys(changes).some(key => key !== 'kind')) return null;
  if (scene.kind === 'balance' && Object.hasOwn(changes, 'species') && !Object.hasOwn(changes, 'counts')) {
    delete scene.counts;
  }
  const next = validateScene({ ...scene, ...changes });
  if (scene.kind === 'balance' && scene.locked) {
    if (!next || JSON.stringify(next.locked) !== JSON.stringify(scene.locked)) return null;
    for (const formula of scene.locked) {
      const previous = scene.species.find(item => item.formula === formula);
      const updated = next.species.find(item => item.formula === formula);
      if (updated?.coefficient !== previous.coefficient || updated?.side !== previous.side) return null;
    }
  }
  return next;
}
