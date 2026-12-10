// Independent oracle: recompute the answer from the English question only. Numbers are identified by unit, not by order.
// Per NIST SP 811 section 8.6.7: density is mass divided by volume.
export function solve(englishPrompt) {
  const found = unit => {
    const matches = [...englishPrompt.matchAll(new RegExp(`(\\d+(?:\\.\\d+)?) ${unit}(?![\\w/³])`, 'gu'))];
    if (matches.length !== 1) throw new Error(`the question should contain exactly one number in ${unit}: ${englishPrompt}`);
    return Number(matches[0][1]);
  };
  const grams = found('g');
  const cubicCentimetres = found('cm³');
  return grams / cubicCentimetres;
}
