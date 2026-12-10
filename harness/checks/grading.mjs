// 例题对照手算答案;大量种子的变式用独立判分复算。
import { isRow, SEEDS } from './context.mjs';

const close = (a, b) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a));
const shows = (line, answer) => new RegExp(`(?<![\\d.])${answer.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')}(?![\\d])`, 'u').test(line);

export async function grading({ meta, pack, skills, cases, derive, oracle, seeded }) {
  const problems = [];
  for (const entry of [...cases.filter(({ kind }) => kind === 'solve'), { id: '例题', text: meta.starter }]) {
    const result = derive(entry.text);
    if (result?.support !== 'supported') {
      problems.push(`${entry.id} 没有解出`);
      continue;
    }
    if (!entry.answer) continue;
    for (let locale = 0; locale < 6; locale += 1) {
      if (!result.answer.some(row => shows(row[locale] ?? '', entry.answer))) {
        problems.push(`${entry.id} 第 ${locale + 1} 种语言的讲解里没有手算答案 ${entry.answer}`);
        break;
      }
    }
  }
  const keys = new Set();
  for (const seed of SEEDS) {
    const item = pack.practice(seeded(seed), { settings: {} });
    const fail = message => problems.push(`种子 ${seed}: ${message}`);
    if (!isRow(item?.prompt) || !isRow(item.hint) || !isRow(item.explanation)) fail('练习缺少六语行');
    else if ([...item.prompt, ...item.hint, ...item.explanation, item.key, item.answer].some(line => /NaN|undefined|Infinity|\{\w+\}/u.test(line))) {
      fail(`练习文字里有未算出的值: ${item.prompt[0]}`);
    } else {
      keys.add(item.key);
      const expected = oracle.solve(item.prompt[0]);
      const value = item.grading?.value;
      if (!close(expected, value)) fail(`独立判分得 ${expected},课包得 ${value}(题干:${item.prompt[0]})`);
      if (!close(Number(item.answer), value)) fail('answer 与 grading.value 不一致');
      if (!close(Math.round(value * 1000) / 1000, value)) fail(`答案 ${value} 超过三位小数,学生无法精确填写`);
      const exercise = skills.createPractice({ skillId: meta.skillId, topicId: meta.id, seed });
      if (!exercise) fail('应用拒收这道练习');
      else {
        const unit = item.grading.units?.[0] ?? '';
        const right = String(exercise.grading.value);
        if (!skills.gradePractice(exercise, `${right} ${unit}`).correct) fail(`正确答案 ${right} ${unit} 被判错`);
        if (skills.gradePractice(exercise, String(exercise.grading.value + 1)).correct) fail('错误答案被判对');
      }
    }
    if (problems.length >= 8) break;
  }
  if (!problems.length && keys.size < 10) problems.push(`200 个种子只生成了 ${keys.size} 道不同的题,至少要 10 道`);
  return problems;
}
