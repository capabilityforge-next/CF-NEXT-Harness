export const baseHiragana = Object.freeze([...'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん']);
export const baseRomanizations = Object.freeze('a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no ha hi fu he ho ma mi mu me mo ya yu yo ra ri ru re ro wa wo n'.split(' '));

const rows = [
  ['かきくけこ', 'がぎぐげご', 'ga gi gu ge go', 'dakuten'],
  ['さしすせそ', 'ざじずぜぞ', 'za ji zu ze zo', 'dakuten'],
  ['たちつてと', 'だぢづでど', 'da ji zu de do', 'dakuten'],
  ['はひふへほ', 'ばびぶべぼ', 'ba bi bu be bo', 'dakuten'],
  ['はひふへほ', 'ぱぴぷぺぽ', 'pa pi pu pe po', 'handakuten'],
];

const readings = new Map(baseHiragana.map((kana, index) => [kana, baseRomanizations[index]]));
const voicing = new Map();
for (const [bases, letters, roman, mark] of rows) {
  const values = roman.split(' ');
  [...letters].forEach((kana, index) => {
    readings.set(kana, values[index]);
    voicing.set(kana, { base: bases[index], mark });
  });
}
export const markedHiragana = Object.freeze([...voicing.keys()]);
export const fullRomanizations = Object.freeze([...new Set(readings.values())]);

export function kanaRomaji(kana) {
  return readings.get(kana);
}

export function kanaVoicing(kana) {
  return voicing.get(kana);
}
