const small = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const atoms = [...small, ...tens.filter(Boolean), 'hundred', 'thousand'];
const unitWord = '(?:' + atoms.join('|') + ')';

// Longest complete number first. A malformed sequence of number words stays one invalid token.
export const englishCountWords = unitWord + '(?:[ -]+(?:(?:and[ -]+)?' + unitWord + '))*';
export const countToken = '(?:\\d+|' + englishCountWords + ')';

function belowHundred(words) {
  if (!words.length || words.length > 2) return undefined;
  if (words.length === 1 && small.includes(words[0])) return small.indexOf(words[0]);
  const digit = tens.indexOf(words[0]);
  const ones = words.length === 2 ? small.indexOf(words[1]) : 0;
  return digit >= 2 && (words.length === 1 || ones > 0 && ones < 10) ? digit * 10 + ones : undefined;
}

function belowThousand(words) {
  const index = words.indexOf('hundred');
  if (index < 0) return belowHundred(words);
  const prefix = words.length >= 2 ? small.indexOf(words[0]) : -1;
  if (index !== 1 || prefix < 1 || prefix > 9) return undefined;
  const rest = words.slice(words[2] === 'and' ? 3 : 2);
  if (!rest.length) return words.length === 2 ? prefix * 100 : undefined;
  const suffix = belowHundred(rest);
  return suffix > 0 ? prefix * 100 + suffix : undefined;
}

export function readCount(value) {
  if (typeof value !== 'string') return undefined;
  const text = value.trim().toLowerCase();
  if (/^\d{1,6}$/u.test(text)) return Number(text);
  const words = text.split(/[ -]+/u);
  const index = words.indexOf('thousand');
  if (index < 0) return belowThousand(words);
  const prefix = belowThousand(words.slice(0, index));
  if (!(prefix > 0)) return undefined;
  if (index === words.length - 1) return prefix * 1_000;
  const suffix = belowThousand(words.slice(index + (words[index + 1] === 'and' ? 2 : 1)));
  return suffix > 0 ? prefix * 1_000 + suffix : undefined;
}

// Oral arithmetic can use a spoken cardinal instead of changing the record.
// Limit Chinese readings to unambiguous standard place-value forms.
const hanDigits = '零一二三四五六七八九';
const hanValue = new Map([...hanDigits].map((letter, value) => [letter, value]));
const hanPlace = new Map([['千', 1000], ['百', 100], ['十', 10]]);
const hanCount = '[零〇一二两兩三四五六七八九十百千]{1,8}';
export const spokenCountToken = '(?:' + countToken + '|' + hanCount + ')';

export function readSpokenCount(value) {
  const text = value?.trim().replaceAll('〇', '零').replace(/[两兩]/gu, '二');
  if (!new RegExp('^' + hanCount + '$', 'u').test(text ?? '')) return readCount(text);
  if (text.length === 1 && hanValue.has(text)) return hanValue.get(text);
  let sum = 0, digit, last = 10_000, skip = false;
  for (const [index, letter] of [...text].entries()) {
    if (letter === '零') {
      if (digit !== undefined || !sum || skip || index === text.length - 1) return undefined;
      skip = true;
    } else if (hanValue.has(letter)) {
      if (digit !== undefined) return undefined;
      digit = hanValue.get(letter);
    } else {
      const place = hanPlace.get(letter);
      if (place >= last || digit === undefined && (index !== 0 || place !== 10) ||
          skip && place >= last / 10 || !skip && sum && place < last / 10) return undefined;
      sum += (digit ?? 1) * place;
      last = place;
      digit = undefined;
      skip = false;
    }
  }
  if (digit !== undefined && (last > 10 && !skip || skip && last === 10)) return undefined;
  return sum + (digit ?? 0);
}
