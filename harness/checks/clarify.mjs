// 缺条件、超范围、看不懂时提问,不猜,也不拿旧数据重答。
const PROBES = ['今天天气怎么样?', 'What is your name?', '帮我写一首诗', '那如果放到水里呢?'];

// 带数值、看似改条件,但不能沿用旧数值作答的追问。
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
    if (derive(entry.text)?.support !== 'clarify') problems.push(`${entry.id} 应该提问,却给出了回答`);
  }
  const solved = [meta.starter, ...cases.filter(({ kind }) => kind === 'solve').map(({ text }) => text)];
  for (const text of solved) {
    const data = derive(text)?.data;
    if (!data) continue;
    for (const probe of [...PROBES, ...numbered(model), ...cases.filter(({ kind }) => kind === 'out-of-scope').map(entry => entry.text)]) {
      if (derive(probe, data)?.support !== 'clarify') problems.push(`解完「${text.slice(0, 30)}」后,「${probe.slice(0, 30)}」又被作答`);
    }
  }
  return problems;
}
