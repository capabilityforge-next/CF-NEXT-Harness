// 每行六种语言,顺序:en, es, zh-Hans, zh-Hant, ja, ko。每条不换行。
// 占位符:{first} {second} {result}。提示行不能出现 {result}。
const todo = what => ['en', 'es', 'zh-Hans', 'zh-Hant', 'ja', 'ko'].map(locale => `TODO ${what} (${locale})`);

export default {
  title: todo('课题名'),
  description: todo('一句话范围'),
  hint: todo('不含答案的提示'),
  method: todo('关系式和为什么'),
  working: todo('代入 {first} {second} 得 {result}'),
  askFirst: todo('请给出量一和单位'),
  askSecond: todo('请给出量二和单位'),
  askUnit: todo('单位不符,请换算后重写'),
  outOfScope: todo('这个问法超出本课题'),
  notUnderstood: todo('没有读到本题的条件'),
  practicePrompt: todo('用 {first} 和 {second} 出题'),
  practiceExplanation: todo('讲解,可含 {result}'),
};
