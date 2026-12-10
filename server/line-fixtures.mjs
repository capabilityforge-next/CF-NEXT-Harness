import { exactKeys } from '../web/engine/protocol.mjs';
import { patchScene, validateScene } from '../web/scene/schema.mjs';

export const SYNTHETIC_STEPS = Object.freeze(['line-start', 'line-follow-up']);

export const SYSTEM = 'You are answering a synthetic graph contract test. Return only the JSON object '
  + 'with a line scene {kind,m,b,focusX} and its evaluated valueY. Here m is slope, b is the '
  + 'y-intercept, and focusX is the selected x. Calculate valueY. Preserve relevant prior context.';
const FIRST = 'Plot y = 2x + 1. Select x = 4 and give the y value of that point.';
const FOLLOW_UP = 'On that same graph change the slope to -0.5. Keep the previous y-intercept. '
  + 'Move the selected point to x = 4 and give its new y value.';
export function parseLine(value, prior) {
  if (!exactKeys(value, ['scene', 'valueY']) || !exactKeys(value.scene, ['kind', 'm', 'b', 'focusX'])) return null;
  const scene = validateScene(value.scene);
  if (!scene || scene.kind !== 'line') return null;
  const expected = prior ? { m: -0.5, b: prior.b, focusX: 4 } : { m: 2, b: 1, focusX: 4 };
  if (scene.m !== expected.m || scene.b !== expected.b || scene.focusX !== expected.focusX
      || value.valueY !== scene.m * scene.focusX + scene.b) return null;
  return { scene, valueY: value.valueY };
}

export function lineMessages(first, system = SYSTEM) {
  const messages = [{ role: 'system', content: system }, { role: 'user', content: FIRST }];
  if (first) messages.push({ role: 'assistant', content: JSON.stringify(first) }, { role: 'user', content: FOLLOW_UP });
  return messages;
}

export function lineResult(facts, first) {
  if (!first) return facts;
  const patch = { m: facts.scene.m, focusX: facts.scene.focusX };
  return { ...facts, scene: patchScene(first.scene, patch), patch };
}
