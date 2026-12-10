// 每条要求都要有用例;rule 类要求还要有来源。
export function specProblems({ requirements, knowledge, cases }) {
  const problems = [];
  const ids = requirements.requirements.map(({ id }) => id);
  if (new Set(ids).size !== ids.length) problems.push('requirements.json 里有重复的编号');
  for (const { id, type } of requirements.requirements) {
    if (!cases.cases.some(entry => entry.requirements.includes(id))) problems.push(`${id} 没有对应的用例`);
    if (type === 'rule' && !knowledge.rules.some(rule => rule.requirements.includes(id))) problems.push(`${id} 没有来源`);
  }
  for (const entry of [...cases.cases, ...knowledge.rules]) {
    for (const id of entry.requirements) if (!ids.includes(id)) problems.push(`${entry.id} 引用了不存在的 ${id}`);
  }
  for (const kind of ['solve', 'clarify', 'out-of-scope']) {
    if (!cases.cases.some(entry => entry.kind === kind)) problems.push(`cases.json 缺少 ${kind} 用例`);
  }
  for (const entry of cases.cases) {
    if (entry.kind === 'solve' && !entry.answer) problems.push(`${entry.id} 缺少手算的 answer`);
  }
  return problems;
}
