// The pack's questions must reach it, and it must not take over anyone else's.
const UNRELATED = ['今天天气怎么样?', 'What is your name?', '帮我写一首诗', 'y = 2x + 1,求 x = 4 时的 y'];

export async function routing({ meta, pack, skills, cases, normalizeText }) {
  const problems = [];
  const reaches = text => skills.matchTopic(meta.skillId, text);
  if (reaches(meta.starter) !== meta.id) problems.push(`the starter is recognised as ${reaches(meta.starter) ?? 'nothing'} and does not reach this topic`);
  for (const entry of cases.filter(({ kind }) => kind !== 'out-of-scope')) {
    const found = reaches(entry.text);
    if (found !== meta.id) problems.push(`${entry.id} would be recognised as ${found ?? 'nothing'}`);
  }
  const others = Object.values(skills.SKILLS).flatMap(skill => skill.topics
    .filter(topic => !(skill.id === meta.skillId && topic.id === meta.id)).map(topic => topic.starter));
  for (const text of [...others, ...UNRELATED]) {
    if (pack.detect(normalizeText(text))) problems.push(`detect is too broad; it claimed "${text.slice(0, 40)}"`);
  }
  return problems;
}
