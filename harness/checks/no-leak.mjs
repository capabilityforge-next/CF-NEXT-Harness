// 提示和未作答的练习里不能出现答案。同时走一遍真实运行时的提示→讲解。
import { isRow, SEEDS } from './context.mjs';

const numbers = text => (String(text).match(/\d+(?:\.\d+)?/gu) ?? []).map(Number);

export async function noLeak({ meta, pack, cases, derive, seeded, open }) {
  const problems = [];
  // 提示里与答案相同、题目里又没给过的数,按泄题处理。
  const leaks = (hint, question, answer) => numbers(hint).includes(Number(answer)) && !numbers(question).includes(Number(answer));
  for (const entry of cases.filter(({ kind }) => kind === 'solve')) {
    const value = numbers(entry.answer)[0];
    const result = derive(entry.text);
    if (result?.support !== 'supported' || !isRow(result.hint)) {
      problems.push(`${entry.id} 没有提示可查`);
      continue;
    }
    if (result.hint.some(line => line.includes(entry.answer) || leaks(line, entry.text, value))) {
      problems.push(`${entry.id} 的提示泄露了答案`);
    }
    const run = open();
    await run.harness.ask(entry.text);
    const first = run.last();
    if (run.session().topicId !== meta.id) problems.push(`${entry.id} 在工作台里没有进入本课题`);
    else if (first.phase !== 'hint') problems.push(`${entry.id} 第一次提问应给提示,实际是 ${first.phase}`);
    else if (first.text.includes(entry.answer)) problems.push(`${entry.id} 第一次回复里出现了答案`);
    else if (!await run.harness.explain() || !run.last().text.includes(entry.answer)) {
      problems.push(`${entry.id} 展开讲解后看不到答案 ${entry.answer}`);
    }
  }
  for (const seed of SEEDS) {
    const item = pack.practice(seeded(seed), { settings: {} });
    if (!isRow(item?.hint) || !isRow(item.prompt)) continue;
    if (item.hint.some((line, locale) => leaks(line, item.prompt[locale], item.answer))) {
      problems.push(`种子 ${seed} 的练习提示里出现了答案 ${item.answer}(题干:${item.prompt[0]})`);
      break;
    }
  }
  return problems;
}
