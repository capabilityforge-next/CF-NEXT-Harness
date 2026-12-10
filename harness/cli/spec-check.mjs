// Every requirement needs a case; rule requirements also need a source.
export function specProblems({ requirements, knowledge, cases }) {
  const problems = [];
  const ids = requirements.requirements.map(({ id }) => id);
  if (new Set(ids).size !== ids.length) problems.push('requirements.json has duplicate IDs');
  for (const { id, type } of requirements.requirements) {
    if (!cases.cases.some(entry => entry.requirements.includes(id))) problems.push(`${id} has no case`);
    if (type === 'rule' && !knowledge.rules.some(rule => rule.requirements.includes(id))) problems.push(`${id} has no source`);
  }
  for (const entry of [...cases.cases, ...knowledge.rules]) {
    for (const id of entry.requirements) if (!ids.includes(id)) problems.push(`${entry.id} refers to ${id}, which does not exist`);
  }
  for (const kind of ['solve', 'clarify', 'out-of-scope']) {
    if (!cases.cases.some(entry => entry.kind === kind)) problems.push(`cases.json has no ${kind} case`);
  }
  for (const entry of cases.cases) {
    if (entry.kind === 'solve' && !entry.answer) problems.push(`${entry.id} is missing a hand-worked answer`);
  }
  return problems;
}
