export function solve(englishPrompt) {
  const [force, area] = englishPrompt.replace(/^\[en\]/u, '').match(/\d+(?:\.\d+)?/gu).map(Number);
  return force / area;
}
