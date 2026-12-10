// 独立判分:只根据英文题干复算答案。按单位认数,不靠出现顺序。
// 依据 NIST SP 811 第 8.6.7 节:密度是质量除以体积。
export function solve(englishPrompt) {
  const found = unit => {
    const matches = [...englishPrompt.matchAll(new RegExp(`(\\d+(?:\\.\\d+)?) ${unit}(?![\\w/³])`, 'gu'))];
    if (matches.length !== 1) throw new Error(`题干里应恰好有一个以 ${unit} 为单位的数: ${englishPrompt}`);
    return Number(matches[0][1]);
  };
  const grams = found('g');
  const cubicCentimetres = found('cm³');
  return grams / cubicCentimetres;
}
