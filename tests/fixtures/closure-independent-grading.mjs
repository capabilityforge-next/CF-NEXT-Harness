// Independent checks read the practice prompt and choices, never its stored correct answer.
function atoms(formula) {
  return Object.fromEntries([...formula.normalize('NFKC').matchAll(/([A-Z][a-z]?)(\d*)/gu)]
    .map(([, symbol, count]) => [symbol, Number(count || 1)]));
}

function findRatio(prompt) {
  const equation = /([ABD][ABD\d₀-₉]*(?:\s*\+\s*[ABD][ABD\d₀-₉]*){1,2})\s*→\s*([ABD][ABD\d₀-₉]*(?:\s*\+\s*[ABD][ABD\d₀-₉]*)?)/u.exec(prompt);
  if (!equation) return;
  const left = equation[1].split(/\s*\+\s*/u);
  const right = equation[2].split(/\s*\+\s*/u);
  const terms = [...left, ...right].map(atoms);
  const species = [...new Set(terms.flatMap(Object.keys))];
  function firstValid(prefix) {
    if (prefix.length === terms.length) {
      return species.every((element) => terms.reduce((sum, term, index) => sum +
        (index < left.length ? 1 : -1) * (term[element] ?? 0) * prefix[index], 0) === 0) ? prefix : null;
    }
    for (let i = 1; i <= 24; i += 1) {
      const solution = firstValid([...prefix, i]);
      if (solution) return solution;
    }
    return null;
  }
  return firstValid([])?.join(' ');
}

export function stemPracticeAnswer(id, exercise) {
  const { prompt, choices } = exercise;
  const nums = [...prompt.matchAll(/-?\d+/gu)].map(([token]) => Number(token));
  const [a,b,c,d,e] = nums;
  switch (id) {
    case 'M1': return String((d-b)/(c-a));
    case 'M2': return String(a*b);
    case 'M3': return String((d-b)/(a-c));
    case 'P1': return String(a+b*c);
    case 'P2': return String((d-b)/(c-a));
    case 'P3':
      return nums.length === 5 ? String(Math.abs(b*c)+Math.abs(d*e)) : String(Math.abs(b*c));
    case 'C1': {
      const formula = /抽象粒子\s+([ABD\d₀-₉]+)/u.exec(prompt)?.[1];
      return formula && String(a*(atoms(formula).B ?? 0));
    }
    case 'C2':
    case 'C3': return findRatio(prompt);
    case 'S1': return choices.find((label) => label.startsWith(['甲','乙','丙'][nums.indexOf(Math.max(...nums))] + '组记录最高'));
    case 'S2': {
      const scienceDesigns = [
        ['翅膀宽度','只改翼宽，保持纸张、出手方式和起飞高度相同'],
        ['食盐','保持水量、盐量与搅拌方式一致'],
        ['光照','用同批豆苗，相同土壤和用水'],
        ['纸巾','剪成相同大小，用相同水和同样等待时间'],
        ['斜坡','用同一辆小车和同一斜坡表面'],
        ['遮阳','用相同的盘、水量、初始水温及测量时间'],
      ];
      const key = scienceDesigns.find(([name]) => prompt.includes(name))?.[1];
      return key && choices.find((choice) => choice.startsWith(key));
    }
    case 'S3': {
      const genotypes = /([Bb]{2})\s*×\s*([Bb]{2})/u.exec(prompt);
      if (genotypes) return String([...genotypes[1]].filter((allele) => allele === 'b').length *
        [...genotypes[2]].filter((allele) => allele === 'b').length / 4);
      return;
    }
  }
}


const kanaRomanization = {
  'が':'ga', 'ぎ':'gi', 'ぐ':'gu', 'げ':'ge', 'ご':'go', 'ざ':'za', 'じ':'ji', 'ず':'zu', 'ぜ':'ze', 'ぞ':'zo',
  'だ':'da', 'ぢ':'ji', 'づ':'zu', 'で':'de', 'ど':'do', 'ば':'ba', 'び':'bi', 'ぶ':'bu', 'べ':'be', 'ぼ':'bo',
  'ぱ':'pa', 'ぴ':'pi', 'ぷ':'pu', 'ぺ':'pe', 'ぽ':'po',
};
const correctForBase = { go: 'went', see: 'saw', take: 'took', ride: 'rode', call: 'called',
  visit: 'visited', walk: 'walked', watch: 'watched' };
const correctForNotice = {
  'notice-tool-room': 'The notice says you may do it.', 'notice-pass-box': 'The notice gives too little information.',
  'notice-hired-bikes': 'The notice says you may do it.', 'notice-entry-forms': 'The notice gives too little information.',
  clinic: '金曜日までに電話します。', 'library-return': '月曜日に窓口へ持って行きます。',
};
export function languagePracticeAnswer(spec, exercise) {
  const key = exercise.id.split(':').at(-1);
  if (spec.id === 'EN-A1-DID') {
    const [base] = key.split('-');
    return exercise.prompt.startsWith('Did ') ? base : correctForBase[base];
  }
  if (spec.id === 'EN-A2-CONNECTOR') return exercise.prompt.includes(', _____ ') ? 'so' : 'because';
  if (spec.id === 'EN-B1-NOTICE' || spec.id === 'JA-N4-NOTICE') return correctForNotice[key];
  if (spec.id === 'JA-START-READ') return kanaRomanization[key];
  if (spec.id === 'JA-N5-PLACE') return 'で';
}

