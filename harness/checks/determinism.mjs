// 同样的输入和种子,结果相同;课包不改传入的数据。
import { SEEDS } from './context.mjs';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export async function determinism({ meta, pack, cases, derive, seeded }) {
  const problems = [];
  for (const seed of SEEDS.slice(0, 50)) {
    if (!same(pack.practice(seeded(seed), { settings: {} }), pack.practice(seeded(seed), { settings: {} }))) {
      problems.push(`种子 ${seed} 两次生成的题不同`);
      break;
    }
  }
  for (const text of [meta.starter, ...cases.map(entry => entry.text)]) {
    if (!same(derive(text), derive(text))) problems.push(`「${text.slice(0, 30)}」两次回答不同`);
    const data = derive(meta.starter)?.data;
    if (!data) continue;
    const frozen = structuredClone(data);
    pack.derive({ text, data: frozen, settings: {} });
    if (!same(frozen, data)) problems.push(`derive 改写了传入的 data(${text.slice(0, 30)})`);
  }
  return problems;
}
