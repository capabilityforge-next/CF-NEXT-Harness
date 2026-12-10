export const PICK_ONE_PROBLEM = '请先圈选或写出要解的那一道题，并保留它的完整条件。';
export const CHOOSE_LINE_TASK = '题面有两条一次式。请选一道题，或说明要比较这两条线的什么关系。';

const ordinals = '(?:\\d{1,3}|[a-z]|one|two|three|four|five|six|seven|eight|nine|ten|first|second|third)';
const itemStart = '(?:^|(?<=[\\n。！？?!;；])|(?<=\\.\\s))\\s*';
const header = new RegExp([
  '(?<![\\p{L}\\p{N}])(?:question|problem|exercise|pregunta|problema|ejercicio)\\s+' + ordinals + '\\s*[:.)-]',
  itemStart + '(?:Q\\s*\\d{1,3}(?=[:.)\\s]|$)|\\d{1,3}[.)](?!\\d)\\s+|\\([a-z]\\)\\s+)',
  itemStart + '第\\s*[一二三四五六七八九十0-9]{1,4}\\s*(?:题|題|問)\\s*[:.)、]?',
  itemStart + '(?:問(?:題)?\\s*\\d{1,3}|\\d{1,3}\\s*번\\s*(?:문항|문제))\\s*[:.)]',
].join('|'), 'giu');

// A vertex Q and its adjacent printed length can share an OCR text line.
// A punctuated number (Q15.) or a line containing an actual question still counts.
export function isMeasuredVertexLine(text) {
  return /^[ \t]*Q\.?[ \t]*[+-]?\d+(?:[.,]\d+)?[ \t]*(?:(?:mm|cm|m|km|in|ft)\b|°|毫米|厘米|公尺|米)(?:[ \t]+[A-Z])?[ \t]*(?:[\r\n]|$)/iu.test(text);
}

export function hasMultipleProblemHeadings(text) {
  const headings = [...text.matchAll(header)].filter(match => !isMeasuredVertexLine(text.slice(match.index).trimStart()));
  return headings.length > 1;
}
