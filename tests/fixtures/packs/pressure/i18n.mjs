// Synthetic test text, distinguished only by language tags; not real translations.
const row = text => ['en', 'es', 'zh', 'zt', 'ja', 'ko'].map(tag => `[${tag}] ${text}`);

export default {
  title: row('Pressure'),
  description: row('Force on an area'),
  hint: row('Which quantity is shared over which?'),
  method: row('p = F / S'),
  working: row('{first} / {second} = {result}'),
  askFirst: row('Give the force in N'),
  askSecond: row('Give the area in m²'),
  askUnit: row('Convert to N and m² first'),
  outOfScope: row('Liquid pressure is outside this lesson'),
  notUnderstood: row('No force or area found'),
  practicePrompt: row('A force of {first} acts on {second}. Pressure?'),
  practiceExplanation: row('Divide force by area to get {result}'),
};
