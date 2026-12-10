// Same input and seed, same result; the pack does not modify the data passed in.
import { SEEDS } from './context.mjs';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export async function determinism({ meta, pack, cases, derive, seeded }) {
  const problems = [];
  for (const seed of SEEDS.slice(0, 50)) {
    if (!same(pack.practice(seeded(seed), { settings: {} }), pack.practice(seeded(seed), { settings: {} }))) {
      problems.push(`seed ${seed} generated two different questions`);
      break;
    }
  }
  for (const text of [meta.starter, ...cases.map(entry => entry.text)]) {
    if (!same(derive(text), derive(text))) problems.push(`"${text.slice(0, 30)}" was answered differently the second time`);
    const data = derive(meta.starter)?.data;
    if (!data) continue;
    const frozen = structuredClone(data);
    pack.derive({ text, data: frozen, settings: {} });
    if (!same(frozen, data)) problems.push(`derive modified the data passed in (${text.slice(0, 30)})`);
  }
  return problems;
}
