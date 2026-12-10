// Each row has six languages, in the order en, es, zh-Hans, zh-Hant, ja, ko. No line breaks within an entry.
// Placeholders: {first} {second} {result}. The hint row must not contain {result}.
const todo = what => ['en', 'es', 'zh-Hans', 'zh-Hant', 'ja', 'ko'].map(locale => `TODO ${what} (${locale})`);

export default {
  title: todo('topic name'),
  description: todo('scope in one sentence'),
  hint: todo('a hint without the answer'),
  method: todo('the relation and why it holds'),
  working: todo('substituting {first} and {second} gives {result}'),
  askFirst: todo('ask for quantity one and its unit'),
  askSecond: todo('ask for quantity two and its unit'),
  askUnit: todo('wrong unit: ask the student to convert and rewrite'),
  outOfScope: todo('this question is outside the topic'),
  notUnderstood: todo('none of this topic's conditions were found'),
  practicePrompt: todo('a question using {first} and {second}'),
  practiceExplanation: todo('explanation, may include {result}'),
};
