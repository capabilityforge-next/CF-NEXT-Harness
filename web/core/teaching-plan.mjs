import { countAtoms, validateScene } from '../scene/schema.mjs';
import { validateTeachingSteps } from '../scene/teaching-steps.mjs';

function graphFrame(scene) {
  const { m, b, focusX } = scene;
  return { kind: 'line', m, b, ...(focusX === undefined ? {} : { focusX }) };
}

function balanceFrames(scene, previous, previousPlan) {
  const frame = (species) => validateScene({
    kind: 'balance', species, ...(scene.abstract ? { abstract: true } : {}),
    ...(scene.locked ? { locked: scene.locked } : {}),
  });
  const sameSpecies = previous?.kind === 'balance' && previous.abstract === scene.abstract
    && previous.species.length === scene.species.length && previous.species.every(({ formula, side }, index) =>
      formula === scene.species[index].formula && side === scene.species[index].side);
  const sameLocks = JSON.stringify(previous?.locked) === JSON.stringify(scene.locked) &&
    !scene.locked?.some(formula => previous?.species.find(term => term.formula === formula)?.coefficient !==
      scene.species.find(term => term.formula === formula).coefficient);
  if (sameSpecies && sameLocks && previous.species.some(({ coefficient }, index) => coefficient !== scene.species[index].coefficient)) {
    return [previous, scene];
  }
  if (sameSpecies && sameLocks && previousPlan?.kind === 'balance') return previousPlan.snapshots;
  const current = scene.species.map((term) => ({ ...term, coefficient: scene.locked?.includes(term.formula) ? term.coefficient : 1 }));
  const start = frame(current);
  if (!start) return [];
  const snapshots = [start];
  // First match an element that occurs in exactly one species on each side.
  const elements = [...scene.counts].sort((a, b) => b.reactant - a.reactant);
  const target = elements.find(({ element, reactant, product }) => {
    const initial = start.counts.find((entry) => entry.element === element);
    return reactant === product && initial.reactant !== initial.product && scene.species
      .filter(({ formula }) => countAtoms(formula, { abstract: scene.abstract }).has(element)).length === 2;
  });
  if (target) {
    scene.species.forEach((term, index) => {
      if (countAtoms(term.formula, { abstract: scene.abstract }).has(target.element)) current[index] = { ...term };
    });
    snapshots.push(frame(current));
  }
  for (const [index, term] of scene.species.entries()) {
    if (current[index].coefficient === term.coefficient) continue;
    current[index] = { ...term };
    snapshots.push(frame(current));
  }
  return snapshots;
}

/** Build scenario data from the same verified lesson that supplies the explanation and graph. */
function projectPlan(id, lesson, scene, previous, previousPlan) {
  if (lesson.support !== 'supported') return null;
  if (lesson.relativeMotion) return { id, kind: 'motion', origin: 0, legs: lesson.relativeMotion };
  if (lesson.routeDiagram) return { id, kind: 'route-distance', legs: lesson.routeDiagram };
  if (lesson.context?.twoLeg && lesson.sources?.some(({ id }) => id === 'physics.distance.segments')) {
    const { origin, legs } = lesson.context.twoLeg;
    return { id, kind: 'motion', origin, legs: legs.map(({ velocity, time }) => ({ velocity, time })) };
  }
  if (!scene) return null;
  switch (scene.kind) {
    case 'triangle': {
      const changed = previous?.kind === 'triangle' && previous.points.join('') === scene.points.join('')
        && previous.unit === scene.unit && previous.legs.some((leg, i) => leg !== scene.legs[i]);
      const before = changed ? previous : previousPlan?.kind === 'triangle' ? previousPlan.before : null;
      return { id, kind: 'triangle', after: scene, ...(before ? { before } : {}) };
    }
    case 'line': {
      if (scene.price || previous?.price || scene.reference) return null;
      if (previous?.kind !== 'line' || previous.b !== scene.b) return null;
      // A follow-up that changes only x can re-read the last slope comparison at that x.
      const before = previous.m === scene.m && previousPlan?.kind === 'line'
        && previousPlan.after.m === scene.m && previousPlan.after.b === scene.b
        ? previousPlan.before : previous;
      return {
        id, kind: 'line',
        before: graphFrame(before), after: graphFrame(scene), x: scene.focusX ?? previous.focusX ?? 1,
      };
    }
    case 'motion':
      return { id, kind: 'motion', origin: scene.origin, legs: [{ velocity: scene.velocity, time: scene.cursor ?? scene.time }] };
    case 'evidence': {
      if (previous?.kind !== 'evidence' || previous.unit !== scene.unit ||
          previous.labels.length !== scene.labels.length || previous.labels.some((label, i) => label !== scene.labels[i])) return null;
      if (previous.values.every((value, index) => value === scene.values[index])) {
        return previousPlan?.kind === 'evidence' && JSON.stringify(previousPlan.after) === JSON.stringify(scene)
          ? { ...previousPlan, id } : null;
      }
      return { id, kind: 'evidence', before: previous, after: scene };
    }
    case 'balance': {
      if (scene.species.length > 7) return null;
      const snapshots = balanceFrames(scene, previous, previousPlan);
      return snapshots.length > 1 && snapshots.every(Boolean) ? { id, kind: 'balance', snapshots } : null;
    }
    default:
      return null;
  }
}

export function teachingPlan(id, lesson, scene, previous, previousPlan) {
  return validateTeachingSteps(projectPlan(id, lesson, scene, previous, previousPlan));
}
