const topics = Object.freeze({
  math: 'linear', physics: 'motion', chemistry: 'balance', science: 'evidence',
  english: 'connectors', japanese: 'kana',
});
const levels = {
  english: { A1: 'past', A2: 'connectors', B1: 'reading' },
  japanese: { beginner: 'kana', N5: 'particles', N4: 'reading' },
};

export function recommendedExample(skill, profile) {
  const target = levels[skill.id]?.[profile?.level] ?? topics[skill.id];
  return skill.topics.find(({ id }) => id === target);
}

export function isWorkedExample(session) {
  return !session?.problem && session?.messages.find(({ role, active }) => role === 'user' && active !== false)?.input === 'library';
}

// The button asks the same scoped question a learner could type. Course validation,
// step construction, scene updates, and persistence all stay on the same path.
export function exampleInteraction(session) {
  if (!isWorkedExample(session) || session.stage === 'hint') return null;
  const scene = session.scene;
  if (!scene || session.topicId !== topics[session.skillId]) return null;
  if (scene.kind === 'line' && !scene.reference && !scene.price) {
    const target = scene.m === -1 ? 2 : -1;
    const x = scene.focusX ?? 0;
    return { key: 'exampleSlope', target, prompt: 'Set the slope to ' + target + ', at x=' + x + '.' };
  }
  if (scene.kind === 'motion') {
    const target = scene.time === 2 ? 4 : 2;
    return { key: 'exampleTime', target, prompt: 'Keep the velocity. Set t to ' + target + ' s.' };
  }
  if (scene.kind === 'balance' && scene.abstract && scene.species[0]?.formula === 'A2') {
    const target = scene.species[0].coefficient === 1 ? 2 : 1;
    return { key: 'exampleCoefficient', target, prompt: 'Change the coefficient of A2 to ' + target + '.' };
  }
  if (scene.kind === 'evidence' && scene.labels.join('|') === 'A|B|C') {
    const target = scene.values[0] === 8 ? 4 : 8;
    return { key: 'exampleReading', target, prompt: 'Change A to ' + target + (scene.unit ? ' ' + scene.unit : '') + '. Which group has the largest recorded value?' };
  }
  return null;
}

export const exampleControlKeys = Object.freeze(['exampleSlope', 'exampleTime', 'exampleCoefficient', 'exampleReading']);
