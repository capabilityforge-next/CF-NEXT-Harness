import { teachingStepLocale, teachingStepText } from '../i18n/teaching-steps.mjs';
import { element, showNumber, svgElement } from './drawing.mjs';
import { validateScene } from './schema.mjs';
import { geometryCopy, triangleReadingCopy, triangleValues } from '../i18n/geometry.mjs';
import { makeTriangleDrawing } from './triangle-drawing.mjs';
import { journeyCopy } from '../i18n/journey.mjs';

export const TEACHING_STEPS_VERSION = 1;
const STEP_MS = 1850;
const MOTION_MS = 820;
const zero = { time: 0, position: 0, displacement: 0, distance: 0 };

function hasKeys(value, keys) {
  if (!value || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return (prototype === Object.prototype || prototype === null)
    && Object.keys(value).every((key) => keys.includes(key));
}

function inRange(value, min, max) {
  return Number.isFinite(value) && value >= min && value <= max;
}

function speciesKey({ formula, side }) {
  return side + ':' + formula;
}

/** Validates a finite sequence of previously verified data. Each frame is rebuilt locally. */
export function validateTeachingSteps(input) {
  if (!input || typeof input.id !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9:._-]{0,119}$/u.test(input.id)
    || (input.version !== undefined && input.version !== TEACHING_STEPS_VERSION)) return null;
  const base = { version: TEACHING_STEPS_VERSION, id: input.id, kind: input.kind };
  const common = ['version', 'id', 'kind'];

  if (input.kind === 'triangle' && hasKeys(input, [...common, 'before', 'after'])) {
    const after = validateScene(input.after);
    const before = validateScene(input.before);
    if (after?.kind !== 'triangle' || (Object.hasOwn(input, 'before') &&
        (before?.kind !== 'triangle' || before.unit !== after.unit || before.points.join('') !== after.points.join('')
          || before.legs.filter((value, i) => value !== after.legs[i]).length !== 1))) return null;
    return { ...base, after, ...(before ? { before } : {}) };
  }

  if (input.kind === 'line' && hasKeys(input, [...common, 'before', 'after', 'x'])) {
    const before = validateScene(input.before);
    const after = validateScene(input.after);
    if (before?.kind !== 'line' || after?.kind !== 'line' || before.price || after.price
      || before.reference || after.reference || before.b !== after.b || before.m === after.m) return null;
    const x = input.x ?? after.focusX ?? before.focusX ?? 1;
    if (!inRange(x, -6, 6)) return null;
    return {
      ...base, x, before: { kind: 'line', m: before.m, b: before.b },
      after: { kind: 'line', m: after.m, b: after.b },
    };
  }

  if (input.kind === 'motion' && hasKeys(input, [...common, 'origin', 'legs'])) {
    const { origin, legs } = input;
    if (!inRange(origin, -1000, 1000) || !Array.isArray(legs) || legs.length < 1 || legs.length > 2
      || [...legs].some((leg) => !hasKeys(leg, ['velocity', 'time'])
        || !inRange(leg.velocity, -1000, 1000) || !inRange(leg.time, 0, 60))) return null;
    return { ...base, origin, legs: legs.map(({ velocity, time }) => ({ velocity, time })) };
  }

  if (input.kind === 'route-distance' && hasKeys(input, [...common, 'legs'])) {
    const { legs } = input;
    if (!Array.isArray(legs) || legs.length < 1 || legs.length > 6 || [...legs].some(leg =>
      !hasKeys(leg, ['distance', 'time', 'pause', 'exact', 'label']) || !inRange(leg.distance, 0, 1e5) ||
      (Object.hasOwn(leg, 'label') && (typeof leg.label !== 'string' || !/^(?:[A-Z]|[1-9]\d?)$/u.test(leg.label))) ||
      !inRange(leg.time, 1e-5, 14400) || typeof leg.exact !== 'boolean' || leg.pause !== (leg.distance === 0))) return null;
    const labels = legs.map(leg => leg.label).filter(Boolean);
    if (new Set(labels).size !== labels.length) return null;
    return { ...base, legs: legs.map(({ distance, time, pause, exact, label }) => ({ distance, time, pause, exact, ...(label ? { label } : {}) })) };
  }

  if (input.kind === 'evidence' && hasKeys(input, [...common, 'before', 'after'])) {
    const before = validateScene(input.before);
    const after = validateScene(input.after);
    if (before?.kind !== 'evidence' || after?.kind !== 'evidence' || before.unit !== after.unit ||
        before.labels.length !== after.labels.length || before.labels.some((label, i) => label !== after.labels[i]) ||
        before.values.filter((value, i) => value !== after.values[i]).length !== 1) return null;
    return { ...base, before, after };
  }

  if (input.kind === 'balance' && hasKeys(input, [...common, 'snapshots'])) {
    if (!Array.isArray(input.snapshots) || input.snapshots.length < 2 || input.snapshots.length > 8) return null;
    const snapshots = [...input.snapshots].map(validateScene);
    if (snapshots.some((scene) => scene?.kind !== 'balance')) return null;
    const first = snapshots[0];
    const identity = first.species.map(speciesKey);
    if (new Set(identity).size !== identity.length) return null;
    for (let index = 1; index < snapshots.length; index += 1) {
      const previous = snapshots[index - 1];
      const current = snapshots[index];
      if (current.abstract !== first.abstract || current.species.length !== identity.length
        || current.species.some((entry, position) => speciesKey(entry) !== identity[position])
        || JSON.stringify(current.locked) !== JSON.stringify(first.locked)
        || first.locked?.some(formula => current.species.find(term => term.formula === formula).coefficient !==
          first.species.find(term => term.formula === formula).coefficient)
        || current.species.every((entry, position) => entry.coefficient === previous.species[position].coefficient)) return null;
    }
    return { ...base, snapshots };
  }
  return null;
}

function motionSteps(plan) {
  const start = { ...zero, position: plan.origin };
  const steps = [{ heading: 'motionStart', from: start, to: start }];
  for (const [index, { velocity, time }] of plan.legs.entries()) {
    const from = steps.at(-1).to;
    const delta = velocity * time;
    const to = {
      time: from.time + time,
      position: from.position + delta,
      displacement: from.displacement + delta,
      distance: from.distance + Math.abs(delta),
    };
    steps.push({ heading: 'motionLeg', from, to, number: index + 1, velocity, time });
  }
  const end = steps.at(-1).to;
  steps.push({ heading: 'motionTotal', from: end, to: end });
  return steps;
}

function routeSteps(plan) {
  const start = { time: 0, distance: 0, moving: 0 };
  const steps = [{ heading: 'routeStart', from: start, to: start }];
  for (const [index, leg] of plan.legs.entries()) {
    const from = steps.at(-1).to;
    const to = { time: from.time + leg.time, distance: from.distance + leg.distance,
      moving: from.moving + (leg.pause ? 0 : leg.time) };
    steps.push({ heading: leg.pause ? 'routePause' : 'routeLeg', from, to, number: leg.label ?? index + 1, ...leg });
  }
  const end = steps.at(-1).to;
  steps.push({ heading: 'routeTotal', from: end, to: end });
  return steps;
}

function balanceSteps(plan) {
  return plan.snapshots.map((to, index) => {
    const from = plan.snapshots[index - 1] ?? to;
    const changes = to.species.flatMap(({ formula, coefficient }, term) => {
      const previous = from.species[term].coefficient;
      return coefficient === previous ? [] : [{ formula, from: previous, to: coefficient }];
    });
    return { heading: index === 0 ? 'balanceBefore' : 'balanceChange', from, to, changes };
  });
}

export function buildTeachingSteps(input) {
  const plan = validateTeachingSteps(input);
  if (!plan) return null;
  if (plan.kind === 'motion') return { plan, steps: motionSteps(plan) };
  if (plan.kind === 'route-distance') return { plan, steps: routeSteps(plan) };
  if (plan.kind === 'balance') return { plan, steps: balanceSteps(plan) };
  if (plan.kind === 'evidence') {
    const { before, after } = plan;
    const index = before.values.findIndex((value, i) => value !== after.values[i]);
    return { plan, steps: [
      { heading: 'evidenceBefore', from: before, to: before, index },
      { heading: 'evidenceChange', from: before, to: after, index },
      { heading: 'evidenceCompare', from: after, to: after, index },
    ] };
  }
  if (plan.kind === 'triangle') {
    const { before, after } = plan;
    return { plan, steps: [
      { heading: 'stepAngle', from: before ?? after, to: before ?? after },
      ...(before ? [{ heading: 'stepChanged', from: before, to: after }] : []),
      { heading: 'stepSquares', from: after, to: after },
      { heading: 'stepRoot', from: after, to: after },
    ] };
  }
  const { before, after, x } = plan;
  return { plan, steps: [
    { heading: 'slopeBefore', from: before, to: before, x },
    { heading: 'slopePivot', from: before, to: after, x },
    { heading: 'slopeReadout', from: after, to: after, x },
  ] };
}

const subscript = '₀₁₂₃₄₅₆₇₈₉';

function formatFormula(formula) {
  return formula.replace(/\d/gu, (digit) => subscript[Number(digit)]);
}

function equation(scene) {
  const side = (name) => scene.species.filter((term) => term.side === name)
    .map(({ formula, coefficient }) => (coefficient === 1 ? '' : coefficient + ' ') + formatFormula(formula)).join(' + ');
  return side('reactant') + ' → ' + side('product');
}

function interpolate(start, end, fraction) {
  return fraction >= 1 ? end : start + (end - start) * fraction;
}

function motionAt({ from, to }, fraction) {
  return {
    time: interpolate(from.time, to.time, fraction),
    position: interpolate(from.position, to.position, fraction),
    displacement: interpolate(from.displacement, to.displacement, fraction),
    distance: interpolate(from.distance, to.distance, fraction),
  };
}

function lineAt({ from, to, x }, fraction) {
  const m = interpolate(from.m, to.m, fraction);
  return { m, b: to.b, x, y: m * x + to.b };
}

function triangleAt({ from, to }, fraction) {
  return { ...to, legs: to.legs.map((leg, index) => interpolate(from.legs[index], leg, fraction)) };
}

function evidenceAt({ from, to, index }, fraction) {
  const values = to.values.map((value, i) => interpolate(from.values[i], value, fraction));
  const maximum = Math.max(...values);
  return { values, index, value: values[index], label: to.labels[index], unit: to.unit,
    largest: to.labels.filter((_, i) => values[i] === maximum) };
}

const plot = { left: 50, right: 316, top: 20, bottom: 146 };

function segment(node, [x1, y1], [x2, y2]) {
  node.setAttribute('x1', x1);
  node.setAttribute('y1', y1);
  node.setAttribute('x2', x2);
  node.setAttribute('y2', y2);
}

function dot(node, [x, y]) {
  node.setAttribute('cx', x);
  node.setAttribute('cy', y);
}

function evenlySpaced(min, max) {
  return Array.from({ length: 5 }, (_, index) => min + (max - min) * index / 4);
}

function roundedTicks(min, max) {
  const spacing = (max - min) / 5;
  const power = 10 ** Math.floor(Math.log10(spacing));
  const step = power * [1, 2, 2.5, 5, 10].find((value) => value * power >= spacing);
  const low = Math.floor(min / step);
  const high = Math.ceil(max / step);
  return Array.from({ length: high - low + 1 }, (_, index) => (low + index) * step);
}

function createPlot(document, { xTicks, yTicks, centered }) {
  const [xMin, xMax] = [xTicks[0], xTicks.at(-1)];
  const [yMin, yMax] = [yTicks[0], yTicks.at(-1)];
  const svg = svgElement(document, 'svg', { viewBox: '0 0 328 180', class: 'ed-steps__plot', 'aria-hidden': 'true' });
  const px = (x) => plot.left + (x - xMin) / (xMax - xMin) * (plot.right - plot.left);
  const py = (y) => plot.bottom - (y - yMin) / (yMax - yMin) * (plot.bottom - plot.top);
  const point = (x, y) => [px(x), py(y)];
  const make = (tag, name, props = {}) => {
    const node = svgElement(document, tag, { ...props, class: 'ed-steps__' + name });
    svg.append(node);
    return node;
  };
  for (const x of xTicks) {
    segment(make('line', 'grid'), [px(x), plot.top], [px(x), plot.bottom]);
    make('text', 'tick', { x: px(x), y: plot.bottom + 13, 'text-anchor': 'middle' }).textContent = showNumber(x);
  }
  for (const y of yTicks) {
    segment(make('line', 'grid'), [plot.left, py(y)], [plot.right, py(y)]);
    make('text', 'tick', { x: plot.left - 6, y: py(y) + 3, 'text-anchor': 'end' }).textContent = showNumber(y);
  }
  const horizontal = centered ? py(0) : plot.bottom;
  segment(make('line', 'axis'), [plot.left, horizontal], [plot.right, horizontal]);
  segment(make('line', 'axis'), [px(0), plot.top], [px(0), plot.bottom]);
  const xTitle = make('text', 'axis-title', { x: plot.right, y: 176, 'text-anchor': 'end' });
  const yTitle = make('text', 'axis-title', { x: plot.left, y: 13 });
  return {
    svg, make, point, px, py,
    label(x, y) {
      xTitle.textContent = x;
      yTitle.textContent = y;
    },
  };
}

function lineArt(document, definition) {
  const { before, after, x } = definition.plan;
  const bound = Math.max(4, Math.ceil((Math.abs(x) + 0.5) / 2) * 2);
  const height = Math.max(2, Math.abs(before.b) + Math.max(Math.abs(before.m), Math.abs(after.m)) * bound);
  const extent = Math.ceil(height * 0.6) * 2;
  const graph = createPlot(document, { xTicks: evenlySpaced(-bound, bound), yTicks: evenlySpaced(-extent, extent), centered: true });
  const ghost = graph.make('line', 'reference');
  const current = graph.make('line', 'series');
  const guide = graph.make('line', 'guide');
  const pivot = graph.make('circle', 'pivot', { r: 4 });
  const earlier = graph.make('circle', 'original-dot', { r: 3.5 });
  const active = graph.make('circle', 'dot', { r: 4 });
  const point = graph.point;
  const endpoints = ({ m, b }) => [point(-bound, -m * bound + b), point(bound, m * bound + b)];
  segment(ghost, ...endpoints(before));
  dot(pivot, point(0, before.b));
  dot(earlier, point(x, before.m * x + before.b));
  return {
    node: graph.svg,
    label: (copy) => graph.label(copy('xAxis'), copy('yAxis')),
    draw(step, reading) {
      const comparing = step.heading !== 'slopeBefore';
      ghost.toggleAttribute('hidden', !comparing);
      const compareReadings = step.heading === 'slopeReadout';
      earlier.toggleAttribute('hidden', !compareReadings || reading.y === before.m * x + before.b);
      guide.toggleAttribute('hidden', !compareReadings);
      segment(current, ...endpoints(reading));
      dot(active, point(x, reading.y));
      segment(guide, [graph.px(x), plot.bottom], point(x, reading.y));
    },
  };
}

function motionArt(document, definition) {
  const finish = definition.steps.at(-1).to;
  const points = definition.steps.slice(0, -1).map(({ to }) => to);
  const distanceChart = definition.plan.kind === 'route-distance';
  const readingKey = distanceChart ? 'distance' : 'position';
  const positions = points.map(point => point[readingKey]);
  const minimum = Math.min(...positions);
  const maximum = Math.max(...positions);
  const padding = Math.max(1, (maximum - minimum) * 0.14);
  const graph = createPlot(document, {
    xTicks: roundedTicks(0, Math.max(1, finish.time)),
    yTicks: roundedTicks(distanceChart ? 0 : minimum - padding, maximum + padding),
  });
  const ghost = graph.make('polyline', 'reference');
  const current = graph.make('polyline', 'series');
  const guide = graph.make('line', 'guide');
  const active = graph.make('circle', 'dot', { r: 4 });
  const coord = (point) => graph.point(point.time, point[readingKey]).join(',');
  ghost.setAttribute('points', points.map(coord).join(' '));
  return {
    node: graph.svg,
    label: (copy) => graph.label(copy('timeAxis'), copy(distanceChart ? 'routeDistanceAxis' : 'positionAxis')),
    draw(_step, reading) {
      const travelled = points.filter(({ time }) => time < reading.time);
      current.setAttribute('points', [...travelled, reading].map(coord).join(' '));
      const at = graph.point(reading.time, reading[readingKey]);
      dot(active, at);
      segment(guide, [at[0], plot.bottom], at);
    },
  };
}

function atomBar(document, cell, name) {
  const count = element(document, 'span', 'ed-steps__count');
  const svg = svgElement(document, 'svg', { viewBox: '0 0 120 7', 'aria-hidden': 'true', focusable: 'false' });
  const track = svgElement(document, 'rect', { x: 0, y: 0, width: 120, height: 7, rx: 3, class: 'ed-steps__bar-track' });
  const bar = svgElement(document, 'rect', { x: 0, y: 0, height: 7, rx: 3, class: 'ed-steps__bar-' + name });
  svg.append(track, bar);
  cell.append(count, svg);
  return { count, bar };
}

function balanceArt(document, definition) {
  const table = element(document, 'table', 'ed-steps__atoms');
  const columns = ['element', 'reactants', 'products'];
  const headers = columns.map(() => element(document, 'th'));
  const heading = table.createTHead().insertRow();
  for (const header of headers) header.scope = 'col';
  heading.append(...headers);
  const body = table.createTBody();
  const rows = definition.steps[0].to.counts.map(({ element: symbol }) => {
    const row = body.insertRow();
    row.dataset.element = symbol;
    const name = element(document, 'th', '', symbol);
    name.scope = 'row';
    row.append(name);
    return {
      row,
      left: atomBar(document, row.insertCell(), 'left'),
      right: atomBar(document, row.insertCell(), 'right'),
    };
  });
  const maximum = Math.max(1, ...definition.steps.flatMap(({ to }) => to.counts.flatMap(({ reactant, product }) => [reactant, product])));
  function update(parts, count) {
    parts.count.textContent = showNumber(count);
    parts.bar.setAttribute('width', 120 * count / maximum);
  }
  return {
    node: table,
    label(copy) {
      columns.forEach((key, index) => { headers[index].textContent = copy(key); });
    },
    draw({ from, to }, frame) {
      rows.forEach(({ row, left, right }, index) => {
        const total = frame.counts[index];
        row.dataset.match = String(total.reactant === total.product);
        row.dataset.changed = String(from.counts[index].reactant !== to.counts[index].reactant ||
          from.counts[index].product !== to.counts[index].product);
        update(left, total.reactant);
        update(right, total.product);
      });
    },
  };
}

function evidenceArt(document, { plan }) {
  const table = element(document, 'table', 'ed-steps__atoms ed-steps__measurements');
  const headers = ['evidenceGroup', 'evidenceValue'].map(() => element(document, 'th'));
  for (const item of headers) item.scope = 'col';
  table.createTHead().insertRow().append(...headers);
  const body = table.createTBody();
  const rows = plan.after.labels.map((label) => {
    const row = body.insertRow();
    const name = element(document, 'th', '', label);
    name.scope = 'row';
    row.append(name);
    return { row, ...atomBar(document, row.insertCell(), 'left') };
  });
  const min = Math.min(0, ...plan.before.values, ...plan.after.values);
  const max = Math.max(0, ...plan.before.values, ...plan.after.values);
  const scaled = (value) => (value - min) / (max - min || 1) * 120;
  return {
    node: table,
    label(copy) {
      headers[0].textContent = copy('evidenceGroup');
      headers[1].textContent = copy('evidenceValue');
    },
    draw(step, frame, fraction) {
      const zero = scaled(0);
      rows.forEach(({ row, count, bar }, i) => {
        const value = frame.values[i];
        const moving = fraction > 0 && fraction < 1 && step.from.values[i] !== step.to.values[i];
        row.dataset.changed = String(i === step.index);
        count.textContent = (moving ? '≈' + showNumber(Number(value.toFixed(2))) : showNumber(value)) + (frame.unit ? ' ' + frame.unit : '');
        bar.setAttribute('x', Math.min(zero, scaled(value)));
        bar.setAttribute('width', Math.abs(scaled(value) - zero));
      });
    },
  };
}

function triangleArt(document, definition) {
  const { before, after } = definition.plan;
  const art = makeTriangleDrawing(document, after.legs.map((leg, i) => Math.max(leg, before?.legs[i] ?? leg)));
  return {
    node: art.node, label() {},
    draw(step, scene, fraction) {
      art.draw(scene, { stage: step.heading, before: step.heading === 'stepChanged' ? before : undefined,
        intermediate: fraction > 0 && fraction < 1 });
    },
  };
}

const artwork = { line: lineArt, motion: motionArt, 'route-distance': motionArt, balance: balanceArt, evidence: evidenceArt, triangle: triangleArt };
const titles = { line: 'slopeTitle', motion: 'motionTitle', 'route-distance': 'routeTitle', balance: 'balanceTitle', evidence: 'evidenceTitle' };

function contextText(definition, step, copy) {
  if (definition.plan.kind === 'line') {
    const { before, after, x } = definition.plan;
    const intercept = showNumber(after.b);
    if (step.heading === 'slopeBefore') return [copy('slopeBeforeText', { slope: showNumber(before.m), intercept })];
    if (step.heading === 'slopePivot') return [copy('slopePivotText', { before: showNumber(before.m), after: showNumber(after.m), intercept })];
    return [copy('slopeReadoutText', {
      x: showNumber(x), before: showNumber(before.m * x + before.b), after: showNumber(after.m * x + after.b),
    })];
  }
  if (definition.plan.kind === 'motion') {
    if (step.heading === 'motionStart') return [copy('motionStartText', { origin: showNumber(definition.plan.origin) })];
    if (step.heading === 'motionTotal') return [copy('motionTotalText')];
    return [copy('motionLegText', {
      velocity: showNumber(step.velocity), duration: showNumber(step.time),
      from: showNumber(step.from.position), to: showNumber(step.to.position),
    })];
  }
  if (definition.plan.kind === 'route-distance') {
    return [copy(step.heading + 'Text', { d: showNumber(step.distance), t: showNumber(step.time) })];
  }
  if (definition.plan.kind === 'evidence') {
    if (step.heading === 'evidenceBefore') return [copy('evidenceBeforeText')];
    if (step.heading === 'evidenceChange') return [copy('evidenceChangeText', { label: step.to.labels[step.index] })];
    return [copy('evidenceCompareText', { groups: evidenceAt(step, 1).largest.join(copy('separator')) })];
  }
  if (!step.changes.length) return [copy('balanceBeforeText')];
  const changed = step.changes.map(({ formula, from, to }) => copy('balanceChangeText', { formula: formatFormula(formula), from, to }));
  const nowEqual = step.to.counts.filter(({ reactant, product }, index) =>
    reactant === product && step.from.counts[index].reactant !== step.from.counts[index].product);
  if (nowEqual.length) changed.push(copy('balanceMatched', { elements: nowEqual.map(({ element }) => element).join(copy('separator')) }));
  return changed;
}

function valuePairs(kind, reading, copy, approximate = new Set(), reveal = true) {
  const show = (key) => approximate.has(key) ? '≈' + showNumber(Number(reading[key].toFixed(2))) : showNumber(reading[key]);
  if (kind === 'line') return [
    [copy('slope'), show('m')], [copy('intercept'), show('b')],
    ['x', show('x')], ['y', show('y')],
  ];
  if (kind === 'motion') return [
    [copy('time'), show('time') + ' s'], [copy('position'), show('position') + ' m'],
    [copy('displacement'), show('displacement') + ' m'], [copy('distance'), show('distance') + ' m'],
  ];
  if (kind === 'route-distance') return [
    [copy('time'), show('time') + ' s'], [copy('distance'), show('distance') + ' m'],
    [copy('routeMovingTime'), show('moving') + ' s'],
  ];
  if (kind === 'triangle') {
    const { sides, a, b, unit, hyp, right, shown } = triangleValues(reading);
    const leg = (value, i) => (approximate.has(i) ? '≈' + Number(Number(value).toFixed(2)) : value) + unit;
    return [
      [sides[0], leg(a, 0)], [sides[1], leg(b, 1)],
      ['∠' + right, '90°'], [hyp, reveal ? shown.replace(/^= /u, '') + unit : '?'],
  ];
  }
  if (kind === 'evidence') {
    return [[reading.label, show('value') + (reading.unit ? ' ' + reading.unit : '')]];
  }
  return [];
}

const readFrame = { line: lineAt, motion: motionAt, 'route-distance': (step, fraction) => fraction < 1 ? step.from : step.to, triangle: triangleAt, evidence: evidenceAt,
  balance: (step, fraction) => fraction < 0.5 ? step.from : step.to };

function changingReadings(kind, step, fraction) {
  if (fraction <= 0 || fraction >= 1) return new Set();
  if (kind === 'triangle') return new Set([0, 1].filter((i) => step.from.legs[i] !== step.to.legs[i]));
  if (kind === 'line') return new Set(step.from.m !== step.to.m && step.x !== 0 ? ['m', 'y']
    : step.from.m !== step.to.m ? ['m'] : []);
  if (kind === 'evidence') return new Set(step.from.values[step.index] === step.to.values[step.index] ? [] : ['value']);
  return new Set(['time', 'position', 'displacement', 'distance'].filter((key) => step.from[key] !== step.to[key]));
}

function balanceSummary(step, copy) {
  const differences = step.to.counts.filter(({ reactant, product }) => reactant !== product).map(({ element }) => element);
  return differences.length ? copy('unbalanced', { elements: differences.join(copy('separator')) }) : copy('balanced');
}

/** Mounts one step viewer. It never mutates the verified lesson scene. */
export function createTeachingSteps(host, { locale = 'en', reducedMotion, onPosition = () => {} } = {}) {
  const document = host.ownerDocument;
  const browser = document.defaultView;
  const preference = browser.matchMedia('(prefers-reduced-motion: reduce)');
  let language = teachingStepLocale(locale);
  const copy = (key, values) => teachingStepText(key, values, language);
  const geometry = (key, values) => geometryCopy(key, language, values);
  const card = element(document, 'section', 'ed-steps');
  const top = element(document, 'header', 'ed-steps__header');
  const title = element(document, 'h3', 'ed-steps__title');
  const count = element(document, 'span', 'ed-steps__progress');
  top.append(title, count);
  const heading = element(document, 'h4', 'ed-steps__stage');
  const description = element(document, 'div', 'ed-steps__description');
  const formula = element(document, 'p', 'ed-steps__equation');
  const figure = element(document, 'div', 'ed-steps__figure');
  const overview = element(document, 'section', 'ed-steps__overview');
  const overviewTitle = element(document, 'h4');
  const overviewValues = element(document, 'p');
  const overviewDetail = element(document, 'p', 'ed-steps__answer-scope');
  overview.append(overviewTitle, overviewValues, overviewDetail);
  const stepReadings = element(document, 'p', 'ed-steps__step-readings');
  const facts = element(document, 'dl', 'ed-steps__readings');
  const factNodes = Array.from({ length: 4 }, () => {
    const row = element(document, 'div');
    const label = element(document, 'dt');
    const value = element(document, 'dd');
    row.append(label, value);
    facts.append(row);
    return { row, label, value };
  });
  const status = element(document, 'p', 'ed-steps__balance-status');
  const change = element(document, 'p', 'ed-steps__change');
  const currentValue = element(document, 'span');
  const targetValue = element(document, 'span');
  change.append(currentValue, targetValue);
  const announcement = element(document, 'p', 'ed-steps__sr-only');
  announcement.setAttribute('role', 'status');
  announcement.setAttribute('aria-atomic', 'true');
  const controls = element(document, 'div', 'ed-steps__controls');
  controls.setAttribute('role', 'group');
  const buttons = {};
  for (const action of ['previous', 'play', 'next', 'repeat']) {
    const button = element(document, 'button');
    button.type = 'button';
    button.dataset.action = action;
    controls.append(button);
    buttons[action] = button;
  }
  card.append(top, overview, heading, description, formula, figure, change, stepReadings, facts, status, controls, announcement);
  card.hidden = true;
  host.append(card);

  let definition;
  let answerBasis;
  let signature = '';
  let drawing;
  let index = 0;
  let elapsed = MOTION_MS;
  let running = false;
  let lastFrame = 0;
  let scheduled = null;

  const reduced = () => reducedMotion ?? preference.matches;
  const currentStep = () => definition?.steps[index];

  function syncControls() {
    card.dataset.playing = String(running);
    card.dataset.motion = reduced() ? 'reduced' : 'animated';
    controls.setAttribute('aria-label', copy('controls'));
    for (const [action, button] of Object.entries(buttons)) {
      const label = copy(action === 'play' && running ? 'pause' : action);
      button.textContent = label;
      button.setAttribute('aria-label', label);
    }
    buttons.previous.setAttribute('aria-disabled', String(index === 0));
    buttons.next.setAttribute('aria-disabled', String(index === definition.steps.length - 1));
  }

  function renderFrame(fraction) {
    const step = currentStep();
    const { kind } = definition.plan;
    const reading = readFrame[kind]?.(step, fraction);
    card.dataset.progress = String(Number(fraction.toFixed(3)));
    drawing.draw(step, reading, fraction);
    if (kind === 'balance') {
      formula.textContent = equation(reading);
      status.textContent = balanceSummary({ to: reading }, copy);
      change.hidden = (fraction >= 1 && !reduced()) || !step.changes.length;
      if (!change.hidden) {
        const coefficients = (scene) => step.to.species.flatMap(({ formula: chemical, coefficient }, term) =>
          coefficient === step.from.species[term].coefficient ? [] :
            [formatFormula(chemical) + ' · ' + scene.species[term].coefficient]).join(copy('separator'));
        currentValue.textContent = journeyCopy('currentValue', language, { value: coefficients(reading) });
        targetValue.textContent = journeyCopy('targetValue', language, { value: coefficients(step.to) });
      }
      return;
    }
    const reveal = step.heading === 'stepRoot';
    const pairs = valuePairs(kind, reading, copy, changingReadings(kind, step, fraction), reveal);
    factNodes.forEach((nodes, position) => {
      nodes.row.hidden = position >= pairs.length;
      if (nodes.row.hidden) return;
      const [label, value] = pairs[position];
      if (nodes.label.textContent !== label) nodes.label.textContent = label;
      if (nodes.value.textContent !== value) nodes.value.textContent = value;
    });
    const from = readFrame[kind] ? valuePairs(kind, readFrame[kind](step, 0), copy, new Set(), reveal) : [];
    const to = readFrame[kind] ? valuePairs(kind, readFrame[kind](step, 1), copy, new Set(), reveal) : [];
    const moved = from.findIndex((pair, i) => pair[1] !== to[i][1]);
    // Reduced motion never plays the transition, so its before/after reading must stay visible at rest.
    change.hidden = (fraction >= 1 && !reduced()) || moved < 0;
    if (!change.hidden) {
      const current = journeyCopy('currentValue', language, { value: pairs[moved].join(' · ') });
      const target = journeyCopy('targetValue', language, { value: to[moved].join(' · ') });
      if (currentValue.textContent !== current) currentValue.textContent = current;
      if (targetValue.textContent !== target) targetValue.textContent = target;
    }
  }

  function renderOverview() {
    const { plan, steps } = definition;
    const route = plan.kind === 'route-distance';
    overview.classList.toggle('ed-steps__route-summary', route);
    stepReadings.hidden = !route;
    overview.hidden = !['line', 'motion', 'route-distance'].includes(plan.kind);
    if (overview.hidden) return;
    if (plan.kind === 'line') {
      const { before, after, x } = plan;
      overviewTitle.textContent = copy('slopeSummary');
      overviewValues.textContent = copy('slopeSummaryValues', { from: showNumber(before.m), to: showNumber(after.m), b: showNumber(after.b) });
      overviewDetail.hidden = false;
      overviewDetail.textContent = copy('slopeSummaryOutput', {
        x: showNumber(x), before: showNumber(before.m * x + before.b), after: showNumber(after.m * x + after.b),
      });
      return;
    }
    const { time, distance, moving, position, displacement } = steps.at(-1).to;
    overviewTitle.textContent = copy('routeSummary');
    overviewDetail.hidden = !route || !answerBasis;
    if (!route) {
      overviewValues.textContent = copy('motionSummary', {
        time: showNumber(time), position: showNumber(position), displacement: showNumber(displacement), distance: showNumber(distance),
      });
      return;
    }
    overviewValues.textContent = copy('routeSummaryText', {
      elapsed: showNumber(time), total: showNumber(distance), moving: showNumber(moving),
    }).replace(/(?<=\d) (?=[ms]\b)/gu, '\u00a0');
    stepReadings.textContent = copy('routeStepReadings');
    if (!overviewDetail.hidden) {
      const [label, duration] = {
        elapsed: ['routeAnswerElapsed', time],
        moving: ['routeAnswerMoving', moving],
        stopped: ['routeAnswerStopped', time - moving],
      }[answerBasis];
      overviewDetail.textContent = copy(label, { time: showNumber(duration) });
    }
  }

  function updateAnnouncement() {
    const step = currentStep();
    const { kind } = definition.plan;
    const fraction = reduced() ? 1 : Math.min(1, elapsed / MOTION_MS);
    const reading = readFrame[kind]?.(step, fraction);
    const values = kind !== 'balance' && reading
      ? valuePairs(kind, reading, copy, changingReadings(kind, step, fraction), step.heading === 'stepRoot')
        .map(([label, value]) => label + ' ' + value) : [status.textContent];
    const details = ['balance', 'triangle', 'route-distance'].includes(kind) ? [...description.children].map(({ textContent }) => textContent) : [];
    if (kind === 'route-distance') details.push(stepReadings.textContent);
    const movement = change.hidden ? [] : [currentValue.textContent, targetValue.textContent];
    announcement.textContent = [count.textContent, heading.textContent, ...details, ...values, ...movement]
      .filter(Boolean).join('. ');
  }

  function renderStep({ announce = false } = {}) {
    if (!definition) return;
    const step = currentStep();
    const { kind } = definition.plan;
    card.lang = language;
    card.dataset.step = String(index + 1);
    title.textContent = kind === 'triangle' ? geometry('title') : copy(titles[kind]);
    count.textContent = copy('progress', { current: index + 1, total: definition.steps.length });
    heading.textContent = kind === 'triangle' ? geometry(step.heading) : copy(step.heading, { number: step.number });
    const descriptions = kind === 'triangle' ? {
      stepAngle: () => [geometry('figure', triangleValues(step.to))],
      stepChanged: () => triangleReadingCopy(language, step.to, 'explain', step.from).slice(0, 1),
      stepSquares: () => triangleReadingCopy(language, step.to, 'explain').slice(1, 2),
      stepRoot: () => triangleReadingCopy(language, step.to, 'explain').slice(2),
    }[step.heading]() : contextText(definition, step, copy);
    description.replaceChildren(...descriptions.map((text) => element(document, 'p', '', text)));
    formula.hidden = status.hidden = kind !== 'balance';
    facts.hidden = kind === 'balance' || kind === 'evidence';
    if (kind === 'route-distance') facts.setAttribute('aria-label', copy('routeStepReadings'));
    else facts.removeAttribute('aria-label');
    renderOverview();
    drawing.label(copy);
    syncControls();
    renderFrame(reduced() ? 1 : Math.min(1, elapsed / MOTION_MS));
    if (announce) updateAnnouncement();
  }

  function cancelSchedule() {
    if (!scheduled) return;
    if (scheduled.animation) browser.cancelAnimationFrame(scheduled.id);
    else browser.clearTimeout(scheduled.id);
    scheduled = null;
  }

  function pause() {
    cancelSchedule();
    if (!running) return;
    running = false;
    if (definition) {
      syncControls();
      updateAnnouncement();
      onPosition(index, reduced() ? 1 : Math.min(1, elapsed / MOTION_MS));
    }
  }

  function select(next, animated = false, remember = true) {
    index = next;
    elapsed = animated ? 0 : MOTION_MS;
    renderStep({ announce: true });
    if (remember) onPosition(index, animated && !reduced() ? 0 : 1);
  }

  function schedule() {
    if (!running) return;
    if (reduced()) {
      const wait = Math.max(1, STEP_MS - elapsed);
      scheduled = { animation: false, id: browser.setTimeout(() => tick(browser.performance.now()), wait) };
    } else {
      scheduled = { animation: true, id: browser.requestAnimationFrame(tick) };
    }
  }

  function tick(now) {
    scheduled = null;
    if (!running) return;
    const prior = elapsed;
    elapsed += Math.max(0, now - lastFrame);
    lastFrame = now;
    if (!reduced() && prior < MOTION_MS) renderFrame(Math.min(1, elapsed / MOTION_MS));
    if (elapsed >= STEP_MS) {
      if (index === definition.steps.length - 1) {
        pause();
        return;
      }
      select(index + 1, true);
    }
    schedule();
  }

  function play() {
    if (!definition || running) return;
    if (index === definition.steps.length - 1 && elapsed >= MOTION_MS) select(0, true);
    running = true;
    lastFrame = browser.performance.now();
    syncControls();
    schedule();
  }

  function jump(next) {
    if (!definition || next < 0 || next >= definition.steps.length || next === index) return;
    pause();
    select(next);
  }

  buttons.previous.addEventListener('click', () => jump(index - 1));
  buttons.next.addEventListener('click', () => jump(index + 1));
  buttons.play.addEventListener('click', () => { if (running) pause(); else play(); });
  buttons.repeat.addEventListener('click', () => {
    if (!definition) return;
    pause();
    select(0, true);
    play();
  });
  controls.addEventListener('keydown', (event) => {
    if (event.altKey || event.metaKey || event.ctrlKey || !definition) return;
    const positions = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: definition.steps.length - 1 };
    if (!Object.hasOwn(positions, event.key)) return;
    event.preventDefault();
    jump(positions[event.key]);
  });

  function preferenceChanged() {
    if (typeof reducedMotion === 'boolean') return;
    pause();
    if (definition) {
      elapsed = MOTION_MS;
      renderStep({ announce: true });
    }
  }
  function visibilityChanged() {
    if (document.hidden) pause();
  }
  preference.addEventListener('change', preferenceChanged);
  document.addEventListener('visibilitychange', visibilityChanged);

  return {
    update(input, routeDenominator = null) {
      if (input === null) {
        pause();
        definition = undefined;
        answerBasis = undefined;
        drawing = undefined;
        signature = '';
        figure.replaceChildren();
        card.hidden = true;
        return true;
      }
      const next = buildTeachingSteps(input);
      if (!next) return false;
      const { id, ...picture } = next.plan;
      const key = JSON.stringify(picture);
      const routeLegs = next.plan.kind === 'route-distance' &&
        next.plan.legs.map(({ distance, time, pause, label }) => [distance, time, pause, label ?? null]);
      answerBasis = routeLegs && ['elapsed', 'moving', 'stopped'].includes(routeDenominator?.basis) &&
        JSON.stringify(routeDenominator.legs) === JSON.stringify(routeLegs) ? routeDenominator.basis : undefined;
      if (key === signature) {
        renderOverview();
        return true;
      }
      pause();
      const sameKind = definition?.plan.kind === next.plan.kind;
      definition = next;
      signature = key;
      card.dataset.kind = next.plan.kind;
      card.hidden = false;
      drawing = artwork[next.plan.kind](document, next);
      if (sameKind && figure.firstElementChild) {
        figure.firstElementChild.replaceChildren(...drawing.node.childNodes);
      } else {
        figure.replaceChildren(drawing.node);
      }
      announcement.textContent = '';
      select(0, false, false);
      return true;
    },
    restorePosition(step, progress = 1) {
      if (!definition || !Number.isSafeInteger(step) || step < 0 || step >= definition.steps.length ||
          !inRange(progress, 0, 1)) return false;
      pause();
      index = step;
      elapsed = (reduced() ? 1 : progress) * MOTION_MS;
      renderStep({ announce: true });
      return true;
    },
    get position() { return index; },
    get progress() { return reduced() ? 1 : Math.min(1, elapsed / MOTION_MS); },
    setLocale(next) {
      const selected = teachingStepLocale(next);
      if (selected === language) return;
      language = selected;
      renderStep({ announce: true });
    },
    pause,
    dispose() {
      pause();
      preference.removeEventListener('change', preferenceChanged);
      document.removeEventListener('visibilitychange', visibilityChanged);
      card.remove();
    },
  };
}
