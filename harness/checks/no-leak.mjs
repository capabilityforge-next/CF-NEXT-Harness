// Hints and unanswered practice must not contain the answer. Also walks hint → explanation in the real runtime.
import { isRow, SEEDS } from './context.mjs';

const numbers = text => (String(text).match(/\d+(?:\.\d+)?/gu) ?? []).map(Number);

export async function noLeak({ meta, pack, cases, derive, seeded, open }) {
  const problems = [];
  // A number in the hint that equals the answer and is not in the question counts as a leak.
  const leaks = (hint, question, answer) => numbers(hint).includes(Number(answer)) && !numbers(question).includes(Number(answer));
  for (const entry of cases.filter(({ kind }) => kind === 'solve')) {
    const value = numbers(entry.answer)[0];
    const result = derive(entry.text);
    if (result?.support !== 'supported' || !isRow(result.hint)) {
      problems.push(`${entry.id} has no hint to check`);
      continue;
    }
    if (result.hint.some(line => line.includes(entry.answer) || leaks(line, entry.text, value))) {
      problems.push(`${entry.id}: the hint leaks the answer`);
    }
    const run = open();
    await run.harness.ask(entry.text);
    const first = run.last();
    if (run.session().topicId !== meta.id) problems.push(`${entry.id} did not enter this topic in the workbench`);
    else if (first.phase !== 'hint') problems.push(`${entry.id}: the first question should get a hint, but got ${first.phase}`);
    else if (first.text.includes(entry.answer)) problems.push(`${entry.id}: the first reply contains the answer`);
    else if (!await run.harness.explain() || !run.last().text.includes(entry.answer)) {
      problems.push(`${entry.id}: the expanded explanation does not show the answer ${entry.answer}`);
    }
  }
  for (const seed of SEEDS) {
    const item = pack.practice(seeded(seed), { settings: {} });
    if (!isRow(item?.hint) || !isRow(item.prompt)) continue;
    if (item.hint.some((line, locale) => leaks(line, item.prompt[locale], item.answer))) {
      problems.push(`seed ${seed}: the practice hint contains the answer ${item.answer} (question: ${item.prompt[0]})`);
      break;
    }
  }
  return problems;
}
