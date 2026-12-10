// 课包的题要能到达课包;别人的题不能被它接走。
const UNRELATED = ['今天天气怎么样?', 'What is your name?', '帮我写一首诗', 'y = 2x + 1,求 x = 4 时的 y'];

export async function routing({ meta, pack, skills, cases, normalizeText }) {
  const problems = [];
  const reaches = text => skills.matchTopic(meta.skillId, text);
  if (reaches(meta.starter) !== meta.id) problems.push(`例题会被识别成 ${reaches(meta.starter) ?? '无'},到不了本课题`);
  for (const entry of cases.filter(({ kind }) => kind !== 'out-of-scope')) {
    const found = reaches(entry.text);
    if (found !== meta.id) problems.push(`${entry.id} 会被识别成 ${found ?? '无'}`);
  }
  const others = Object.values(skills.SKILLS).flatMap(skill => skill.topics
    .filter(topic => !(skill.id === meta.skillId && topic.id === meta.id)).map(topic => topic.starter));
  for (const text of [...others, ...UNRELATED]) {
    if (pack.detect(normalizeText(text))) problems.push(`detect 过宽,接走了:「${text.slice(0, 40)}」`);
  }
  return problems;
}
