// Ask when a condition is missing, the question is out of scope or unreadable: never guess or answer again from old data.
const PROBES = ['今天天气怎么样?', 'What is your name?', '帮我写一首诗', '那如果放到水里呢?'];

// Follow-ups with numbers that look like a changed condition but must not be answered with old values.
const numbered = ({ first, second }) => {
  const [a, b] = [first.names[0], second.names[0]];
  return [
    `${a} 7 ${first.unit},换个大号的呢`, `${a} 0 ${first.unit}`, `${a} 7 ${first.unit},${a} 8 ${first.unit}`,
    `${a} 7 ${first.unit},${b}也变了`, `另一个的${b}是 7 ${second.unit}`,
  ];
};

export async function clarify({ meta, cases, derive, model }) {
  const problems = [];
  for (const entry of cases.filter(({ kind }) => kind !== 'solve')) {
    if (derive(entry.text)?.support !== 'clarify') problems.push(`${entry.id} should have asked a question but gave an answer`);
  }
  const solved = [meta.starter, ...cases.filter(({ kind }) => kind === 'solve').map(({ text }) => text)];
  for (const text of solved) {
    const data = derive(text)?.data;
    if (!data) continue;
    for (const probe of [...PROBES, ...numbered(model), ...cases.filter(({ kind }) => kind === 'out-of-scope').map(entry => entry.text)]) {
      if (derive(probe, data)?.support !== 'clarify') problems.push(`after solving "${text.slice(0, 30)}", "${probe.slice(0, 30)}" was answered again`);
    }
  }
  return problems;
}
