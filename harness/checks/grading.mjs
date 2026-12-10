// Examples must match hand-worked answers; variants from many seeds are recomputed by the independent oracle.
import { isRow, SEEDS } from './context.mjs';

const close = (a, b) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a));
const shows = (line, answer) => new RegExp(`(?<![\\d.])${answer.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')}(?![\\d])`, 'u').test(line);

export async function grading({ meta, pack, skills, cases, derive, oracle, seeded }) {
  const problems = [];
  for (const entry of [...cases.filter(({ kind }) => kind === 'solve'), { id: 'starter', text: meta.starter }]) {
    const result = derive(entry.text);
    if (result?.support !== 'supported') {
      problems.push(`${entry.id} was not solved`);
      continue;
    }
    if (!entry.answer) continue;
    for (let locale = 0; locale < 6; locale += 1) {
      if (!result.answer.some(row => shows(row[locale] ?? '', entry.answer))) {
        problems.push(`${entry.id}: the explanation in language ${locale + 1} lacks the hand-worked answer ${entry.answer}`);
        break;
      }
    }
  }
  const keys = new Set();
  for (const seed of SEEDS) {
    const item = pack.practice(seeded(seed), { settings: {} });
    const fail = message => problems.push(`seed ${seed}: ${message}`);
    if (!isRow(item?.prompt) || !isRow(item.hint) || !isRow(item.explanation)) fail('practice is missing a six-language row');
    else if ([...item.prompt, ...item.hint, ...item.explanation, item.key, item.answer].some(line => /NaN|undefined|Infinity|\{\w+\}/u.test(line))) {
      fail(`practice text contains an uncomputed value: ${item.prompt[0]}`);
    } else {
      keys.add(item.key);
      const expected = oracle.solve(item.prompt[0]);
      const value = item.grading?.value;
      if (!close(expected, value)) fail(`independent oracle got ${expected}, the pack got ${value} (question: ${item.prompt[0]})`);
      if (!close(Number(item.answer), value)) fail('answer and grading.value disagree');
      if (!close(Math.round(value * 1000) / 1000, value)) fail(`answer ${value} has more than three decimal places, so students cannot enter it exactly`);
      const exercise = skills.createPractice({ skillId: meta.skillId, topicId: meta.id, seed });
      if (!exercise) fail('the app rejected this exercise');
      else {
        const unit = item.grading.units?.[0] ?? '';
        const right = String(exercise.grading.value);
        if (!skills.gradePractice(exercise, `${right} ${unit}`).correct) fail(`correct answer ${right} ${unit} was marked wrong`);
        if (skills.gradePractice(exercise, String(exercise.grading.value + 1)).correct) fail('a wrong answer was marked correct');
      }
    }
    if (problems.length >= 8) break;
  }
  if (!problems.length && keys.size < 10) problems.push(`200 seeds produced only ${keys.size} different questions; at least 10 are required`);
  return problems;
}
