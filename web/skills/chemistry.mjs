import { sourceBoundary } from './source-boundary.mjs';
import { quantitativeScope } from './quantitative-source.mjs';
import { balanceCountScope, balanceSourceChoices } from './balance-count-scope.mjs';
import { readSpokenCount, spokenCountToken } from './count-words.mjs';
import { countAtoms } from '../scene/schema.mjs';
import { incompleteSceneNumber, readIntegerEdit, WHOLE_COEFFICIENT } from './number-edit.mjs';
import { attemptFeedback, block, clarifyBlock, verifiedBlocks } from '../i18n/lesson-blocks.mjs';
import { anchoredAttempt, LEARNING_ATTEMPT, learnerAttempt, startsFreshMaterial } from './learner-attempt.mjs';
import { clearQuestionLead, questionPlan } from './question-coverage.mjs';
import {
  clarify, isFoundation, NUMBER, numericPractice, parseNumber, skill, source, supported, topic, unsupported, within,
} from './common.mjs';

const topics = [
  topic('balance', '原子守恒与配平', '前后逐类数原子，比较调系数前后。', '给抽象粒子式 A2 + B2 → AB3 配平。为什么只能改系数？'),
  topic('atom-count', '系数与下标', '用粒子数和单个粒子里包含的原子数区分系数与下标。', '3CO₂ 里一共有多少个 C 原子和 O 原子？'),
];

export const chemistry = skill('chemistry', '化学', '从粒子计数理解守恒', '课本符号配平、系数与下标，支持最多四项的 A、B、D 抽象粒子式', topics,
  ['balance'], ['atom-count', 'coefficient-balance']);

const realEquations = [
  [['H2', 'O2'], ['H2O']],
  [['Mg', 'O2'], ['MgO']],
  [['C', 'O2'], ['CO2']],
  [['N2', 'H2'], ['NH3']],
  [['H2O2'], ['H2O', 'O2']],
  [['Na', 'Cl2'], ['NaCl']],
  [['Fe', 'O2'], ['Fe2O3']],
  [['Al', 'O2'], ['Al2O3']],
  [['CH4', 'O2'], ['CO2', 'H2O']],
  [['C2H6', 'O2'], ['CO2', 'H2O']],
  [['C3H8', 'O2'], ['CO2', 'H2O']],
];
const countOnly = ['H2', 'O2', 'H2O', 'CO2', 'O3', 'N2', 'NaCl', 'Fe2O3', 'CaCO3', 'MgO', 'Cl2', 'NH3', 'H2O2', 'C6H12O6', 'SO2'];
const captions = {
  balance: '同一种原子在反应前后总数相等。系数表示有多少个相同粒子。改变下标会改变化学式表示的粒子。',
  'atom-count': '先看一个粒子有几个这种原子。元素后没有下标时按 1 计，再乘粒子前面的系数。',
};
const subscripts = '₀₁₂₃₄₅₆₇₈₉';
const termPattern = '(?:[1-9]\\d?\\s*)?(?:[A-Z][a-z]?\\d*)+';
const sidePattern = termPattern + '(?:\\s*\\+\\s*' + termPattern + '){0,3}';
const equationPattern = new RegExp('(?<![A-Za-z0-9+()^.·])(' + sidePattern + ')\\s*→\\s*(' + sidePattern + ')(?![A-Za-z0-9+()^·]|\\.(?:[A-Z]|\\d))', 'u');
const equationReference = /\bwithout changing the equation\b|\b(?:same|given|original) (?:reaction|equation)\b|\b(?:product|reactant) side\b/iu;
const substitution = /\b(?:wrote|used|using|write|use)\s+([A-Z][A-Za-z0-9]*)\s+instead\b/gu;
const replacementWith = /\b(?:replace|replaces|replaced|substitute|substitutes|substituted)\s+([A-Z][A-Za-z0-9]*)\s+with\s+([A-Z][A-Za-z0-9]*)\b/gu;
const subscriptBalance = /(?:改|换|調整|调整).{0,32}下[标標].{0,45}(?:配平|系數|系数|守[恒恆])|(?:配平|系數|系数|守[恒恆]).{0,30}(?:改|换|调整|調整).{0,20}下[标標]|\b(?:chang(?:e|es|ing)|alter(?:ing)?|modify|adjust(?:ing)?)\b[^!?]{0,45}\bsubscripts?\b[^!?]{0,80}\b(?:coefficients?|balanc(?:e|ed|ing)|conservation)\b/iu;
const subscriptTarget = /\b[Ss]ubscripts?\s+(?:in|of|on|for)\s+[\x60"'“]?([A-Za-z0-9?]+)|\b([A-Z][A-Za-z0-9?]*)['’]s\s+subscripts?\b/gu;
const equationClarify = '只支持审定的基础反应式或 A、B、D 抽象式。请核对两边的化学式、下标和箭头。';
const coefficientClarify = WHOLE_COEFFICIENT;
const coefficientTarget = '[A-Z][A-Za-z0-9]+|[ABD]';
const coefficientVerb = '\\b(?:change|set|update|adjust|revise)\\s+(?:the\\s+)?';
const coefficientChanges = [
  new RegExp('(?<![A-Za-z0-9])(?<formula>' + coefficientTarget + ')\\s*(?:前面|前|的)?(?:的)?\\s*(?:系数|係數|系數)\\s*(?:改成|改[为為]|设为|設為|变为|變為|变成|變成|=)', 'gu'),
  new RegExp(coefficientVerb + 'coefficient\\s+(?:of|for|in front of)\\s+(?<formula>' + coefficientTarget + ')\\s*(?:to\\b|=)', 'giu'),
  new RegExp(coefficientVerb + '(?<formula>' + coefficientTarget + ')(?:[’\']s)?\\s+coefficient\\s*(?:to\\b|=)', 'giu'),
];
const coefficientEditIntent = /(?:系数|係數|系數)\s*(?:改成|改[为為]|设为|設為|变为|變為|变成|變成|=)|\b(?:change|set|update|adjust|revise)\s+(?:the\s+)?coefficients?\b\s*(?:=|(?:of|for|in front of|from|to)\b)|\b(?:change|set|update|adjust|revise)\s+(?:the\s+)?[A-Z][A-Za-z0-9]*(?:[’']s)?\s+coefficients?\b|^(?:please\s+)?(?:change|set|update|adjust|revise)\s+(?:the\s+)?coefficients?\b(?=\s*(?:[.,!?;]|$))/giu;



const fixedCoefficientHelp = '请写明哪些化学式的系数固定、固定为多少，再核对配平。';
const fixedCoefficientConflict = '这些固定系数下，两侧原子无法同时守恒。请核对哪些系数可以调整。';
const lockVerb = '(?:keep(?:ing)?|leave|fix(?:ing)?|lock(?:ing)?|hold(?:ing)?|maintain(?:ing)?|retain(?:ing)?|must not change|cannot change|do not change|don[’\\x27]t change)';
const lockSelectors = '(?:coefficient\\s+(?:of|for)\\s+)?(?<formula>[A-Z][A-Za-z0-9]*)(?:[’\\x27]s)?(?:\\s+coefficient)?';
const namedLock = new RegExp('\\b' + lockVerb + '\\s+(?:the\\s+)?' + lockSelectors
  + '(?<condition>\\s*=\\s*[^;]+|\\s+(?:at\\b[^;]*|fixed\\s+at\\b[^;]*|equal\\s+to\\b[^;]*|unchanged|constant|fixed|as written))?\\s*$', 'iu');
const groupedLock = new RegExp('\\b' + lockVerb + '\\s+(?:(?:both|all|the|each|every)\\s+)*(?<side>reactant|product)s?'
  + '(?:\\s+coefficients?)?(?:\\s+(?<condition>at\\b[^;]*|equal\\s+to\\b[^;]*|unchanged|constant|fixed|as written))?\\s*$', 'iu');
const fixedFormula = /\b(?:the\s+)?coefficient\s+(?:of|for)\s+(?<formula>[A-Z][A-Za-z0-9]*)\s+(?:must\s+(?:stay|remain)|(?:is\s+)?fixed(?:\s+at)?|stays|remains)\s+(?<condition>.+)$/iu;
const withFixedCue = /\b(?:with|using)\s+(?:a\s+)?(?:fixed\s+)?coefficient\s+of\s+/iu;
const withFixedAmount = /\b(?:with|using)\s+(?:a\s+)?(?:fixed\s+)?coefficient\s+of\s+(?<condition>[+-]?\d+(?:[.,]\d+)?)\s+(?:in front of|for|on)\s+(?<formula>[A-Z][A-Za-z0-9]*)\s*$/iu;
const onlyAdjust = '\\b(?:chang(?:e|ing)|adjust(?:ing)?|vary(?:ing)?)\\s+';
const onlyTerm = '(?:the\\s+)?coefficient\\s+(?:of|for)\\s+([A-Z][A-Za-z0-9]*)(?![A-Za-z0-9])';
const onlyCoefficient = [
  new RegExp('\\bonly\\s+' + onlyAdjust + onlyTerm, 'iu'),
  new RegExp(onlyAdjust + '\\bonly\\s+' + onlyTerm, 'iu'),
  new RegExp(onlyAdjust + onlyTerm + '\\s+only\\b', 'iu'),
  new RegExp('\\bonly\\s+' + onlyTerm + '\\s+(?:(?:may|can|should)\\s+|is allowed to\\s+)(?:change|vary|be (?:adjusted|changed))\\b', 'iu'),
];
const lockLead = new RegExp('\\b' + lockVerb + '\\s+(?:(?:the|both|all|each|every)\\s+)*(?:coefficients?|(?:reactants?|products?)(?!\\s+(?:formulas?|species|molecules?))|[A-Z][A-Za-z0-9]*(?:[’\\x27]s)?(?=\\s*=|\\s+(?:coefficients?|at|unchanged|constant|fixed)\\b))\\b', 'iu');
const unparsedLock = /\b(?:coefficients?|reactants?|products?)\b[^.!?;]{0,45}\b(?:must stay|must remain|must not change|may not change|cannot change|fixed|locked|remain unchanged)\b|\b(?:only|just)\b[^.!?;]{0,40}\b(?:change|adjust|vary)\b[^.!?;]{0,35}\b(?:product|reactant|water)\b|\b(?:mant[eé]n|fija|conserva|no cambies)\b[^.!?;]{0,60}\bcoeficientes?\b|(?:[系係]数|係數|系數)\s*(?:は|を|必须|必須|應|应)?\s*(?:固定|不[变變]|保[持留]|変更しない)|(?:固定|不改|保持|保留)\s*(?:(?:反[应應]物|生成物|[A-Z][A-Za-z0-9]*)\s*的?\s*)?(?:[系係]数|係數|系數)|(?:只改|[仅僅]修改)\s*(?:反[应應]物|生成物|[A-Z][A-Za-z0-9]*)\s*的?\s*(?:[系係]数|係數|系數)|계수[^.?!]{0,18}(?:고정|유지)/iu;

function isCoefficientConstraint(text) {
  return lockLead.test(text) || unparsedLock.test(text) || withFixedCue.test(text) || onlyCoefficient.some(pattern => pattern.test(text)) ||
    /\b(?:chang(?:e|ing)|adjust(?:ing)?|vary(?:ing)?)\b[^.!?;]{0,40}\bonly\s+(?:the\s+)?(?:product|reactant|water)\b|\bonly\s+(?:the\s+)?(?:product|reactant|water)\b[^.!?;]{0,45}\b(?:change|vary|adjust)\b/iu.test(text);
}

function lockValue(condition, fallback) {
  if (!condition || /^(?:unchanged|constant|fixed|as written)$/iu.test(condition.trim())) return fallback;
  const value = /^(?:(?:(?:fixed )?at|equal to)\s+|=\s*)?([1-9]\d?)$/iu.exec(condition.trim())?.[1];
  return value && within(Number(value), 1, 24) ? Number(value) : null;
}

function fixedCoefficients(text, species, prior) {
  if (isCoefficientConstraint(text) && incompleteSceneNumber(text)) return null;
  const fixed = new Map();
  const terms = new Map(species.map(item => [item.formula, item]));
  function add(item, value) {
    if (!item || value === null || (fixed.has(item.formula) && fixed.get(item.formula) !== value)) return false;
    fixed.set(item.formula, value);
    return true;
  }
  for (const formula of prior?.locked ?? []) {
    const before = prior.species.find(term => term.formula === formula);
    const after = terms.get(formula);
    // A new equation is a separate problem. A same-equation turn keeps its checked locks.
    if (after?.side === before?.side && !add(after, before.coefficient)) return null;
  }
  const clauses = text.split(/(?:[.!?;](?!\d)|[\n。！？；])|(?:,|\band\b)\s*(?=(?:keep|leave|fix|lock|hold|maintain|retain)\b)/iu);
  for (const clause of clauses.filter(isCoefficientConstraint)) {
    const only = onlyCoefficient.map(pattern => pattern.exec(clause)?.[1]).filter(Boolean);
    if (only.length) {
      if (only.some(formula => formula !== only[0]) || !terms.has(only[0])) return null;
      if (species.some(item => item.formula !== only[0] && !add(item, fixed.get(item.formula) ?? item.coefficient))) return null;
      // An unmatched lock in the same clause may carry an additional constraint.
      if (lockLead.test(clause)) return null;
      continue;
    }
    const group = groupedLock.exec(clause)?.groups;
    const named = (fixedFormula.exec(clause) ?? withFixedAmount.exec(clause) ?? namedLock.exec(clause))?.groups;
    const targets = group ? species.filter(item => item.side === group.side.toLowerCase())
      : named && terms.has(named.formula) ? [terms.get(named.formula)] : [];
    if (!targets.length || targets.some(item => !add(item,
      lockValue((group ?? named).condition, fixed.get(item.formula) ?? item.coefficient)))) return null;
  }
  return fixed;
}

function satisfyFixedCoefficients(species, minimum, fixed) {
  const factors = species.flatMap(({ formula }, index) =>
    fixed.has(formula) ? [fixed.get(formula) / minimum[index]] : []);
  const factor = factors[0] ?? 1;
  if (!Number.isInteger(factor) || factor < 1 || factors.some(value => value !== factor)) return null;
  const coefficients = minimum.map(value => value * factor);
  return coefficients.every(value => within(value, 1, 24)) ? coefficients : null;
}

export function detectChemistry(text) {
  if (/能量守恒|动量守恒|机械能|电荷守恒/u.test(text)) return null;
  if (isCoefficientConstraint(text) || equationReference.test(text) || subscriptBalance.test(text) || scalingCue.test(text) ||
      text.search(coefficientEditIntent) >= 0 || /→|->|⇒|配平|守恒|化学方程式|原子平衡|\bbalanc(?:e|ing|ed)\b[^.!?]*\bequation\b|\b(?:double|triple|halve|multiply|scale)\b[^.!?]*\bcoefficients?\b|\bremain(?:s)? balanced\b/iu.test(text)) return 'balance';
  if (/原子|系数|下标|化学式|分子|atom|subscript|coefficient/iu.test(text)) return 'atom-count';
  return null;
}

function readSpecies(raw, side) {
  const match = /^([1-9]\d?\s*)?([A-Z][A-Za-z0-9]*)$/u.exec(raw.trim());
  if (!match) return null;
  const formula = match[2];
  const coefficient = Number(match[1] || 1);
  const counts = countAtoms(formula) ?? countAtoms(formula, { abstract: true });
  return counts && within(coefficient, 1, 24) ? { formula, side, coefficient, counts } : null;
}

function abstractSpecies({ counts }) {
  return [...counts].every(([name, amount]) => ['A', 'B', 'D'].includes(name) && amount <= 9);
}

function educationalEquation(species) {
  if (species.every(abstractSpecies)) return true;
  const signature = (formulas) => [...formulas].sort().join('+');
  const reactant = signature(species.filter((item) => item.side === 'reactant').map((item) => item.formula));
  const product = signature(species.filter((item) => item.side === 'product').map((item) => item.formula));
  return realEquations.some(([left, right]) => signature(left) === reactant && signature(right) === product);
}

function speciesFor(text, { learnerTrial = false } = {}) {
  const matches = equationPattern.exec(text);
  if (!matches) return null;
  const before = text.slice(0, matches.index);
  const after = text.slice(matches.index + matches[0].length);
  if (/[+\-−–()^=·\d]\s*$/u.test(before) || /^\s*[+()^=·\d-]/u.test(after) ||
      /^\s*(?:[?…_]\s*(?:[?…_\d]|(?:or\s+)?[A-Z][A-Za-z0-9]+)|(?:or\b|\/)\s*[A-Z])/u.test(after) ||
      /^\s*\.\s*(?:\d+\s*)?(?:[A-Z][a-z]?\d*)+(?![A-Za-z0-9])/u.test(after)) return null;
  const species = [
    ...matches[1].split('+').map((term) => readSpecies(term, 'reactant')),
    ...matches[2].split('+').map((term) => readSpecies(term, 'product')),
  ];
  if (species.length > 4 || species.some((item) => !item)
      || new Set(species.map((item) => item.formula)).size !== species.length
      || (!learnerTrial && !educationalEquation(species))) return null;
  return species;
}

function columnCounts(species) {
  const elementNames = [...new Set(species.flatMap((item) => [...item.counts.keys()]))];
  const count = (side, element) => species
    .filter((item) => item.side === side)
    .reduce((sum, item) => sum + item.coefficient * (item.counts.get(element) ?? 0), 0);
  return elementNames.map((element) => ({ element, left: count('reactant', element), right: count('product', element) }));
}

function formatFormula(formula) {
  return formula.replace(/\d/gu, (digit) => subscripts[Number(digit)]);
}

function showEquation(species, format = formatFormula) {
  const side = (name) => species.filter((item) => item.side === name)
    .map(({ coefficient, formula }) => (coefficient === 1 ? '' : coefficient + ' ') + format(formula)).join(' + ');
  return side('reactant') + ' → ' + side('product');
}

function balancingCoefficients(species) {
  const elements = columnCounts(species).map((item) => item.element);
  const rows = elements.map((element) => species.map(({ side, counts }) => (side === 'reactant' ? 1 : -1) * (counts.get(element) ?? 0)));
  const matrix = rows.map((row) => [...row]);
  const pivots = [];
  for (let column = 0; column < species.length && pivots.length < matrix.length; column += 1) {
    const row = pivots.length;
    const pivot = matrix.findIndex((entry, index) => index >= row && Math.abs(entry[column]) > 1e-9);
    if (pivot < 0) continue;
    [matrix[row], matrix[pivot]] = [matrix[pivot], matrix[row]];
    const scale = matrix[row][column];
    matrix[row] = matrix[row].map((value) => value / scale);
    for (let index = 0; index < matrix.length; index += 1) {
      if (index !== row) {
        const factor = matrix[index][column];
        matrix[index] = matrix[index].map((value, position) => value - factor * matrix[row][position]);
      }
    }
    pivots.push(column);
  }
  if (pivots.length !== species.length - 1) return null;
  const freeColumn = species.findIndex((_, column) => !pivots.includes(column));
  const vector = species.map((_, column) => column === freeColumn ? 1 : -matrix[pivots.indexOf(column)][freeColumn]);
  for (let scale = 1; scale <= 24; scale += 1) {
    const coefficients = vector.map((value) => Math.round(value * scale));
    const integers = coefficients.every((value, column) => within(value, 1, 24) && Math.abs(value - vector[column] * scale) < 1e-9);
    if (integers && rows.every((row) => row.reduce((sum, value, index) => sum + value * coefficients[index], 0) === 0)) {
      return coefficients;
    }
  }
  return null;
}

function board(species, fixed) {
  return {
    kind: 'balance',
    ...(fixed?.size ? { locked: species.filter(({ formula }) => fixed.has(formula)).map(({ formula }) => formula) } : {}),
    ...(species.every(abstractSpecies) ? { abstract: true } : {}),
    species: species.map(({ formula, side, coefficient }) => ({ formula, side, coefficient })),
  };
}

function cleanPrior(priorScene) {
  if (priorScene?.kind !== 'balance' || !Array.isArray(priorScene.species)) return null;
  return speciesFor(showEquation(priorScene.species, (formula) => formula));
}

const atomClarify = '请用一个受支持的基础化学式或 A、B、D 抽象粒子，写清系数和下标。';
const separateQuantity = new RegExp('(?<![\\p{L}\\d./+-])(' + NUMBER + ')\\s+(?:molecules?|particles?|formula units?)\\b', 'giu');
const wordedQuantity = /\b([a-z]+)\s+(?:molecules?|particles?|formula units?)\s+of\b/giu;
const priorQuantity = /\b([1-9]\d?|one|two|three|four|five|six|seven|eight|nine|ten)\s+of\s+(?:these|those|the same)\s+(?:molecules?|particles?|formula units?)\b/giu;
const countWords = new Map('one two three four five six seven eight nine ten'.split(' ').map((word, index) => [word, index + 1]));
countWords.set('a', 1);
countWords.set('each', 1);
const reviewedAtomConcept = /(?:系数|下标).{0,12}(?:是什么意思|是什么|有什么|的区别)|^(?:what (?:is|are)|explain)\s+(?:a |the )?(?:chemical )?(?:coefficients?|subscripts?)/iu;

function atomLesson(text, priorContext) {
  if (/\b(?:moles?|grams?|kilograms?|milligrams?)\b|\d\s*(?:g|kg|mg|mol)\s+(?=[A-Z])|摩尔|千克/u.test(text)) return clarify(atomClarify);
  const tokens = [...text.matchAll(/(?<![A-Za-z\d+.\-/^])([1-9]\d?\s*)?([A-Z][A-Za-z\d]*)(?![A-Za-z\d+\-^])/gu)];
  const counted = tokens.filter((match) => {
    if (match[1]) return true;
    if (/^[ABD]$/u.test(match[2])) return false;
    return !/^[A-Z][a-z]?$/u.test(match[2]) ||
      !/^\s*(?:原子|元素|atoms?\b|element\b)/iu.test(text.slice(match.index + match[0].length));
  })
    .map((match) => ({ match, item: readSpecies(match[0], 'reactant') }))
    .filter(({ item }) => item && (abstractSpecies(item) || countOnly.includes(item.formula)));
  if (counted.length > 1) return clarify('请只给一个化学式和前面的系数，例如 3CO2，再说明要数哪种原子。');
  const quantities = [
    ...[...text.matchAll(separateQuantity)].map((match) => parseNumber(match[1])),
    ...[...text.matchAll(wordedQuantity)].map((match) => countWords.get(match[1].toLowerCase())),
    ...[...text.matchAll(priorQuantity)].map((match) => countWords.get(match[1].toLowerCase()) ?? parseNumber(match[1])),
  ];
  const [declared] = quantities;
  if (quantities.length && (!quantities.every((number) => number === declared) || !Number.isInteger(declared) || !within(declared, 1, 24))) {
    return clarify(atomClarify);
  }
  const [written] = counted;
  if (written && !written.match[1] && /[0-9][^\s]*\s*$/u.test(text.slice(0, written.match.index))) {
    return clarify(atomClarify);
  }
  if (written?.match[1] && quantities.length && written.item.coefficient !== declared) return clarify(atomClarify);
  if (!written && tokens.some(([, , formula]) => /\d|[A-Z].*[A-Z]/u.test(formula))) return clarify(atomClarify);
  const prior = priorContext?.atomTerm && readSpecies(priorContext.atomTerm, 'reactant');
  const referencesCurrent = prior && /\b(?:molecules?|particles?|atoms?|same formula)\b|粒子|分子|原子/u.test(text);
  const trialQuantity = prior && !written && (compareCue.test(text) || /\b(?:instead|change|set|different number)\b/iu.test(text));
  if (trialQuantity && declared === undefined) return clarify(atomClarify);
  let item = written?.item ?? (referencesCurrent ? prior : null);
  if (!item) {
    if (quantities.length || /\d|[()]|多少|几个|求|算出|\bhow many\b/iu.test(text)) return clarify(atomClarify);
    if (!reviewedAtomConcept.test(text)) return unsupported();
    item = readSpecies('3CO2', 'reactant');
  }
  if (declared !== undefined) item = { ...item, coefficient: declared };
  return supported({
    hint: '挑一种元素，分别找它的下标和整个粒子的系数。两种数字各在数什么？',
    explanation: captions['atom-count'],
    facts: [
      `${item.coefficient} 个 ${formatFormula(item.formula)} 粒子，按每个粒子的组成分别计数。`,
      ...[...item.counts].map(([element, quantity]) => `${element}：每个粒子有 ${quantity} 个；${item.coefficient} 个粒子共有 ${quantity * item.coefficient} 个。`),
    ],
    sources: [source('chemistry.atom-count', '从符号读出原子个数')],
    ...(trialQuantity ? { coaching: true, retainStudy: true, doNotRank: true, branchScope: 'hypothesis' } : {}),
    context: { atomTerm: `${item.coefficient}${item.formula}` },
  });
}

const smallestRatio = /最小正整数|最小(?:的)?整数|\b(?:smallest|lowest|minimum) (?:positive )?(?:whole[- ]number|integer)\b/iu;
const solveLanguage = /(?:^|[.!?:;\n])\s*(?:(?:please|can you|could you|help me(?: to)?)\s+)?(?:balance|re-?balance)\b|(?:请|重新|求|给).{0,52}配平/iu;
const checkLanguage = /核对|检查|平衡了吗|配平了吗|数一数|差多少|对不对|数一下|\b(?:check|count|how many|are there|remain balanced|balanced equation)\b/iu;
const reviewedBalanceConcept = /(?:系数|配平|原子守恒).{0,14}(?:是什么|是什么意思|的规则|举例)|^(?:explain|show)\s+(?:how|an example)\b.*\bbalance/iu;
const hypotheticalScale = /^(?:would\b|if\b|what if\b|suppose\b|imagine\b|assum(?:e|ing)\b)|如果|假[设設]|もし|\bsi\b/iu;
const scalingCue = /\b(?:doubl(?:e[ds]?|ing)|tripl(?:e[ds]?|ing)|halv(?:e[ds]?|ing)|multip(?:ly|lying|lied))\b[^!?]{0,100}\bcoefficients?\b|系数.{0,12}(?:翻倍|增加一倍|乘)|係數.{0,12}(?:翻倍|增加一倍|乘)/iu;
const singleScale = /\b(doubl(?:e[ds]?|ing)|tripl(?:e[ds]?|ing)|halv(?:e[ds]?|ing))\s+(?:(?:only|just)\s+)?(?:the\s+)?(?:coefficient\s+of\s+([A-Z][A-Za-z0-9]*)(?![A-Za-z0-9])|([A-Z][A-Za-z0-9]*)\s+coefficient\b)|\b(?:the\s+)?coefficient\s+of\s+([A-Z][A-Za-z0-9]*)\s+(?:were|was|is)\s+(doubled|tripled|halved)\b/iu;
const compareScaleCopy = {
  hint: ['Identify which coefficients change. Recount the affected atoms on both sides.',
    'Identifica los coeficientes que cambian. Vuelve a contar los átomos de ambos lados.',
    '先找出哪些系数变化，再分别数两边受影响的原子。', '先找出哪些係數變化，再分別數兩邊受影響的原子。',
    '変える係数を確認し、影響を受ける原子を両側で数え直しましょう。', '바뀌는 계수를 찾고 영향을 받는 원자를 양쪽에서 다시 세세요.'],
  balanced: ['That hypothetical equation is balanced. The saved equation stays as it was.',
    'La ecuación hipotética queda ajustada. La ecuación guardada se conserva.',
    '这个假设式仍满足原子守恒。原方程和图保持原样。', '這個假設式仍滿足原子守恆。原方程與圖維持原樣。',
    '仮の式も原子数がつり合います。保存した式と図はそのままです。', '가정한 식도 균형을 이룹니다. 저장된 식과 그림은 그대로입니다.'],
  unbalanced: ['That hypothetical equation is not balanced. The table and graph still show the saved equation.',
    'La ecuación hipotética no queda ajustada. La tabla y la gráfica conservan la ecuación guardada.',
    '这个假设式不守恒。图表继续显示保存的原方程。', '這個假設式不守恆。圖表繼續顯示儲存的原方程。',
    '仮の式では原子数がつり合いません。表と図は保存した元の式を表示しています。', '가정한 식은 균형이 맞지 않습니다. 표와 그래프는 저장된 원래 식을 보여 줍니다.'],
  counts: ['Hypothetical {symbol}: {left} on the left and {right} on the right.',
    'En el supuesto, {symbol}: {left} a la izquierda y {right} a la derecha.',
    '假设中 {symbol} 原子：左侧 {left} 个，右侧 {right} 个。', '假設中 {symbol} 原子：左側 {left} 個，右側 {right} 個。',
    '仮の式の {symbol} 原子は左に {left} 個、右に {right} 個です。', '가정한 식의 {symbol} 원자는 왼쪽 {left}개, 오른쪽 {right}개입니다.'],
  clarify: ['Name one formula and the coefficient change to compare, or specify the same multiplier for every coefficient. The saved equation is ready to review.',
    'Indica una fórmula y su cambio de coeficiente, o el mismo multiplicador para todos. La ecuación guardada sigue disponible.',
    '请写出要比较的单个化学式和系数改法，或明确把所有系数乘以同一个数。已保存的原方程可继续查看。',
    '請寫出要比較的單個化學式和係數改法，或明確把所有係數乘以同一個數。已儲存的原方程可繼續查看。',
    '係数を比べる化学式と変更内容、または全係数に掛ける同じ数を示してください。保存した元の式は確認できます。',
    '비교할 화학식과 계수 변경, 또는 전체 계수에 곱할 같은 수를 알려주세요. 저장한 원래 식은 계속 볼 수 있습니다.'],
};

function sameScale(text) {
  const verb = /\b(double|triple|halve)\s+(?:each|every|all(?: the)?)\s+coefficients?\b|(?:各|所有|每个)系数(?:都)?(?:乘以|扩大到)\s*|\b(?:multiply|scale)\s+(?:each|every|all(?: the)?)\s+coefficients?\s+by\s*/iu.exec(text);
  if (!verb) return /(?:各|所有|每个)系数(?:都)?(?:乘以|扩大到)|\b(?:double|triple|halve|multiply|scale)\b[^.!?]*\bcoefficients?\b/iu.test(text) ? null : undefined;
  const powers = { double: 2, triple: 3, halve: 0.5 };
  return verb[1] ? powers[verb[1].toLowerCase()] : readIntegerEdit(text.slice(verb.index + verb[0].length)) ?? null;
}

const atomNames = {
  O: /氧(?:原子|元素)|\boxygen\b/iu,
  Fe: /铁原子|鐵原子|\biron\b/iu,
  H: /氢原子|氫原子|\bhydrogen\b/iu,
  C: /碳原子|\bcarbon\b/iu,
  N: /氮原子|\bnitrogen\b/iu,
  Mg: /镁原子|鎂原子|\bmagnesium\b/iu,
  Al: /铝原子|鋁原子|\balumini?um\b/iu,
  S: /硫原子|\bsul(?:f|ph)ur\b/iu,
  Na: /钠原子|鈉原子|\bsodium\b/iu,
  Cl: /氯原子|\bchlorine\b/iu,
  Ca: /钙原子|鈣原子|\bcalcium\b/iu,
};
const explicitlyReadOriginal = /\b(?:original|initial|as (?:first )?balanced|before (?:the )?(?:change|edit))\b|原[式来來]|最初の式|元の式|식의 원래|ecuaci[oó]n original/iu;
const readingAtomTotal = /(?:原子|元素).{0,16}(?:各|总|總|多少|[计計]数)|(?:左右|前後).{0,14}原子|\b(?:how many|counts?|totals?|number|tally)\b[^.!?]{0,95}\b(?:atoms?|oxygen|iron|hydrogen|carbon|nitrogen|on each side)\b|\b(?:atoms?|oxygen|iron|hydrogen|carbon|nitrogen)\b[^.!?]{0,45}\b(?:counts?|totals?|on each side)\b/iu;

const readCurrentBalance = /\b(?:current|now|after (?:the )?(?:edit|change)|on the board)\b|现[在有]|現[在有]|変更後|현재|actual(?:mente)?/iu;
const readContextTail = /(?:\s*[,.]?\s+(?:(?:once|after) (?:it (?:is|was) )?balanc(?:ing|ed)|in (?:the )?(?:original |current |balanced |saved )*(?:equation|reaction)|after (?:the )?change|under (?:that|the|this) (?:hypothesis|assumption)|now|then|separately))+$/iu;
const side = '(?:(?:each(?: of the)?|both(?: of the)?|either(?: of the)?) (?:two )?sides?|the two sides|(?:the )?(?:reactant|product|left|right) side|(?:the )?(?:left|right|reactants|products)|(?:the )?left and (?:the )?right(?: sides?)?|(?:the )?reactants? and (?:the )?products?)';
const sideTarget = '(?:' + side + ')(?: of (?:the )?(?:(?:balanced|checked|same|current|original|saved) )?(?:equation|reaction))?';
const countLead = '(?:how many|(?:what (?:is|are|was|were) )?(?:the )?(?:total )?numbers? of|what (?:is|are) (?:the )?totals? (?:of|for)|(?:give|show|state|find|report|tell me)(?: me)? (?:the )?(?:totals? (?:numbers? of |of |for )?|numbers? of )?|(?:check|count) ?)';
const elementName = '[A-Za-z]{1,19}';
const elementJoin = '\\s*,\\s*(?:and\\s+)?|\\s+(?:and|&)\\s+';
const elementList = elementName + '(?:(?:' + elementJoin + ')' + elementName + '){0,2}';
const targetsAtoms = new RegExp('^(?:(?:can|could|would) you (?:please )?)?' + countLead +
  '\\s*(?:the\\s+)?(?:(?<names>' + elementList + ')\\s+)?atoms?' +
  '(?:\\s+(?:are there|were there|would there be|would be there|there are|is|are|was|were|would be|did (?:we|i|you) (?:have|count)))?' +
  '(?:\\s+in total)?(?:\\s+(?:(?:on|in|for|across)\\s+)?' + sideTarget + ')?$', 'iu');
const atomTotals = new RegExp('^(?:(?:what (?:is|are|was|were)|give|show|state|report|find|count|check|tell me) (?:me )?)?(?:the )?(?<names>' +
  elementList + ')(?:[ -]atom)? (?:totals?|counts?)(?:\\s+(?:on|in|for|across)\\s+' + sideTarget + ')?$', 'iu');
const countNoun = '(?:atom[ -])?(?:totals?|counts?)';
const leftAndRight = '(?:left|reactant)(?:-side|-)?\\s+and\\s+(?:right|product)(?:[ -]sides?(?![a-z]))?';
const sideFirstTotals = new RegExp('^(?:(?:give|show|list|state|report|tell me) (?:me )?|what (?:is|are|was|were) )(?:the )?(?:' +
  countNoun + '(?:\\s+(?:on|across|for)\\s+' + sideTarget + ')?|(?:' + leftAndRight + '|' + side + ')\\s+' + countNoun +
  ')\\s+(?:for|of)\\s+(?<names>' + elementList + ')(?:\\s+(?:separately|respectively))?$', 'iu');
const retainsFormulas = /^(?:(?:without (?:changing|altering|rewriting|adjusting)|(?:please )?(?:keep|preserve|leave))\s+(?:the\s+|any\s+|all\s+|each\s+)?(?:existing |original |chemical )?formulas?(?:\s+(?:the same|unchanged))?|(?:don['’]t|do not)\s+(?:change|alter)\s+(?:(?:the|any|each)\s+)?(?:chemical )?formulas?)\s*[,.;:!?]+\s*/iu;
const countsConserved = /^(?:explain how|show how)\s+(?:hydrogen|oxygen|carbon|nitrogen|iron|magnesium|sulfur|chlorine|calcium|[A-Z][a-z]?)\s+is conserved$/iu;
const formulaNumber = '(?:what (?:is|was)|which|give|show|state|report|tell me|find)';
const smallest = '(?:(?:smallest|least|minimal|minimum)\\s+)?(?:(?:positive|whole[- ]number|integer)\\s+){0,2}';
const askFormula = new RegExp('^(?:' + formulaNumber + '\\s+)?(?:the )?' + smallest +
  'coefficient\\s+(?:(?:goes|belongs|comes|would go)\\s+)?(?:of|for|in front of|before)\\s+(' + coefficientTarget + ')$', 'iu');
const possessiveCoefficient = new RegExp('^(?:(?:what is|give|show|report|find)\\s+)?(' + coefficientTarget +
  ')[’\\x27]s\\s+(?:' + smallest + ')?coefficient$', 'iu');
const coefficientRatio = /^(?:(?:what (?:is|are|was|were)|give|show|state|report|tell me|find)\s+)?(?:the )?(?:(?:smallest )?(?:whole-number |integer )?(?:coefficient )?ratio|(?:(?:all|each of) (?:the )?)?coefficients)$/iu;

const boardSubject = '(?:(?:balanc(?:e|ed|ing) |chemistry |chemical )?(?:equation|chart|diagram|figure|board|reaction|table)|balance)';
const visibleBoard = '(?:(?:already|currently)\\s+)?(?:(?:shown|displayed|visible)\\s+)?(?:on (?:(?:the|this|my) )?screen|in (?:the |this )?study view|right here|above)|(?:already|currently)\\s+(?:shown|displayed|visible)';
const boardAntecedent = new RegExp('\\b(?:(?:this|that|the)\\s+)?(?:same|original|existing|earlier|saved|checked|current|unchanged|previous(?:ly recorded)?)\\s+' +
  '(?:(?:same|original|saved|checked|current|unchanged)\\s+)?' + boardSubject + '\\b|\\b(?:this|that)\\s+' + boardSubject +
  '\\b|\\b' + boardSubject + '\\s+(?:' + visibleBoard + ')|\\b(?:already|currently) (?:shown|displayed|visible) ' + boardSubject +
  '\\b|(?:这|這|原|现有|現有|当前|當前|刚才|剛才|同一).{0,12}(?:化学式|化學式|方程|配平图|配平圖)|(?:この|その|同じ|元の).{0,8}(?:式|図)|(?:이|그|같은|원래)\\s*(?:반응식|그림|도표)', 'iu');
const refPrefix = /^(?:use|read|refer to|look at|start from|stay with|about|in|on|from|for|with|using|based on)\b/iu;
const noExtraInputs = /→|->|⇒|\d|\b(?:chang(?:e|ed|ing)|set|replace|update|new|different|edit)\b|[?？]/iu;
const sameBoard = '(?:the )?(?:same|saved|original|current|checked|balanced) ' + boardSubject;
const unchangedBoard = '(?:unchanged|as (?:shown|saved|it is|it was))';
const boardKeeper = new RegExp('^(?:(?:please )?(?:keep|retain|leave) ' + sameBoard + '(?: ' + unchangedBoard + ')?|' +
  sameBoard + ' (?:stays?|remains?|is) ' + unchangedBoard + ')$', 'iu');
function boundBalanceQuery(text) {
  const query = clearQuestionLead(text).replace(/^(?:without\s+(?:changing|altering|editing)|do not\s+(?:change|alter|edit))\s+(?:the\s+)?(?:(?:saved|original|current)\s+)?(?:equation|reaction|diagram|board|chart)\s*[,.;:]\s*/iu, '');
  const opening = /^[^.?;:!,，。]{3,108}[.;:!,，。]\s*/u.exec(query);
  const prefix = opening?.[0].trim().slice(0, -1);
  if (prefix && (boardKeeper.test(prefix) || refPrefix.test(prefix) && boardAntecedent.test(prefix) && !noExtraInputs.test(prefix))) {
    return clearQuestionLead(query.slice(opening[0].length));
  }
  return query;
}

const subscriptSubject = '(?:(?:any(?: of the)?|the) )?(?:formulas?(?: or subscripts)?|subscripts?)';
const readSubscripts = new RegExp(
  '^(?:(?:did|do|does) (?:we|you|the equation|balancing) (?:change|alter) ' + subscriptSubject +
  '|(?:did|do|does) ' + subscriptSubject + ' change|(?:were|have|had) ' + subscriptSubject +
  ' (?:been )?(?:changed|altered))(?: (?:(?:while|when|during|in|by) (?:balancing|the balancing|the balance)(?: (?:it|the equation|the reaction))?' +
  '|(?:while|when) (?:you|we) balanced (?:it|(?:this|that|the) (?:equation|reaction))|then|at all|as well))?$', 'iu');

function identifyElement(name) {
  return /^[A-Z][a-z]?$/u.test(name) ? name : Object.keys(atomNames).find(key => atomNames[key].test(name));
}

function checkedBalanceTarget(text, { prebound = false } = {}) {
  const base = clearQuestionLead((prebound ? text : boundBalanceQuery(text)).replace(retainsFormulas, ''))
    .replace(/[?!。！？.\s]+$/u, '');
  const query = (prebound ? base : base.replace(readContextTail, '').replace(
    /(^|\s)(?:original(?: unedited| unchanged)?|initial(?:ly checked)?|current)\s+(?=(?:[a-z]+ )?(?:atom[ -])?(?:counts?|totals?)\b)/giu, '$1')).trim()
    .replace(/^(?:tell me|show me|state|report|find out) (how many) /iu, '$1 ');
  if (readSubscripts.test(query)) return { subscripts: true };
  const selected = targetsAtoms.exec(query) ?? atomTotals.exec(query) ?? sideFirstTotals.exec(query);
  const formula = askFormula.exec(query) ?? possessiveCoefficient.exec(query);
  const minimal = /\b(?:smallest|least|minimal|minimum)\b/iu.test(query);
  if (formula) return { formula: formula[1], smallest: minimal };
  if (coefficientRatio.test(query)) return { ratio: true, smallest: minimal };
  if (selected) {
    const names = selected.groups.names?.split(new RegExp(elementJoin, 'iu'));
    return names ? { elements: names.map(name => ({ name, symbol: identifyElement(name) })) } : { total: true };
  }
  return countsConserved.test(query) ? {} : null;
}

const heldBoard = /^(?:(?:please|just)\s+)?(?:keep|leave|retain|preserve)\s+(?:the\s+)?(?:(?:saved|current|checked|original|balanced)\s+)?(?:equation|reaction|board|chart|diagram|graph|balance)(?:\s+and\s+(?:the\s+)?(?:equation|chart|diagram|graph|board))?\s+(?:unchanged|as (?:it is|saved)|as it was)[.,;。!\s]+/iu;
const deniesSavedEdit = /^(?:please\s+)?(?:do not|don[’']t|never)\s+(?:change|alter|edit|update)\s+(?:the\s+)?(?:(?:saved|current|checked|stored|original|balanced)\s+)?(?:equation|reaction|board|chart|diagram|graph|balance)(?:\s+and\s+(?:the\s+)?(?:equation|chart|diagram|graph|board))?[.,;。!\s]+/iu;
const heldOtherwise = /\b(?:keep|leave|retain|preserve)\b[^.?!]{1,52}\b(?:equation|diagram|chart|reaction|graph|balance|coefficients?)\b[^.?!]{0,24}\b(?:unchanged|as (?:it is|saved))\b|(?:保留|保持)[^。！？]{0,24}(?:原式|方程|图|圖)[^。！？]{0,12}(?:不变|不變)|元の式.{0,18}そのまま|원래 식.{0,22}그대로/iu;
const compareCue = /\b(?:what if|if|suppos(?:e|ing)|imagine|assum(?:e|ing)|hypothetic\p{L}*)\b|如果|假[设設]|仮に|만약|supongamos/iu;
const explicitNewProblem = /^\s*(?:new (?:question|problem|reaction)|another (?:question|reaction)|另[开開]|別の問題|새 문제|otra reacci[oó]n)\s*[:：.!。]/iu;
const balanceSymbol = /→|⟶|➝|⟹|->|⇒/gu;
const newBalancingCommand = /^(?:\s*(?:(?:please|can you|could you|help me(?: to)?)\s+)?(?:balance|re-?balance)(?:\s+(?:the (?:following|given) (?:equation|reaction)|this))?|(?:请|重新|求|給|给).{0,22}配平|(?:balancea|ajusta|配平|係数を合わせて|반응식을 맞춰))$/iu;
const reviewEquation = /\b(?:balanc(?:e[ds]?|ing)|conserv\w*|correct(?:ly)?|check|verify|mistake|wrong|right|match|equal(?:ly)?|add up)\b|配平了[吗嗎]|正确[吗嗎]|正確[吗嗎]|守[恒恆][吗嗎]|對嗎|对吗|合っていますか|つり合|맞나요|균형|(?:est[aá] bien|es correcto|comprueba)/iu;
const declaredEquation = /\b(?:my|our)\s+(?:proposed\s+)?(?:work|attempt|answer|solution|result|proposal|trial|equation|coefficients?|version)\b|\b(?:i|we)\s+(?:got|wrote|tried|used|put|found|propose[ds]?|entered|have|ended up with|came up with)\b|我的(?:解法|試算|试算|答案|式子|方程)|私の(?:答え|式|計算)|제\s*(?:풀이|답)|\b(?:mi (?:ecuaci[oó]n|intento|resultado|respuesta)|obtuve|escrib[ií])\b/iu;
const reviewInstruction = /^(?:and\s+)?(?:(?:can|could|would|will|do|does|did|is|are|have|has|why|where|which|what|how)\b|(?:please\s+)?(?:check|verify|explain|compare|look|count|tell me)\b|(?:帮我|幫我|请|請)?(?:核对|核對|检查|檢查)|(?:est[aá]|es|comprueba)|どう|どこ|どの|合って|正しい|[가나다라]요)/iu;
const unsettledEquation = /\b(?:do not|don['’]t|did not|didn['’]t|rather than|instead of|or if|except|replace|omit|discard|ignore)\b|不要|別の式|使用しない|쓰지 않/u;

function chemicalNotation(text) {
  return text.replace(/[₀-₉]/gu, digit => String(subscripts.indexOf(digit))).replace(balanceSymbol, '→').trim();
}

const workVoice = /(?:\b(?:i|we)\s+(?:had\s+|have\s+|then\s+|first\s+|also\s+){0,3}(?:got|put|used|tried|wrote|written|set|thought|started|proposed|chose|counted|found|ended up with|landed on|came up with|worked out|picked|calculated|made)\b|\b(?:my|our)\s+(?:draft|try|attempt|equation|coefficients?|answer|solution|work|result|calculation|proposal)\b|我(?:是|的|写|寫|先|算|把|配|试|試|用|觉得|覺得|数|數)|我的(?:答案|算式|配法)|算(?:出|成)|試しに|私の答え|제가|제 풀이|\b(?:mi (?:respuesta|ecuaci[oó]n|intento)|puse|escrib[ií])\b)/iu;
const termApproach = '(?:' + spokenCountToken + '\\s*)?[A-Z][a-z]?\\d*(?:[A-Z][a-z]?\\d*)*';

function proseEquation(text) {
  const join = new RegExp('(' + termApproach + ')(?:\\s+(?:plus|and|m[aá]s)\\s+|[加和与與])(?=(?:' +
    spokenCountToken + '\\s*)?[A-Z])', 'gu');
  const direction = new RegExp('(' + termApproach + ')(?:\\s+(?:gives?|made|makes?|yields?|forms?|produces?|becomes?|turned into|leads? to|se convierte en)\\s+|(?:生成了?|得到|變成|变成))(?=(?:' +
    spokenCountToken + '\\s*)?[A-Z])', 'gu');
  // Only normalize operators between complete formula tokens. Spans outside
  // chemical notation are deliberately left untouched.
  const normalized = text.replace(join, '$1 + ').replace(direction, '$1 → ');
  if (!normalized.includes('→')) return normalized;
  return normalized.replace(new RegExp('(?<=^|[:+→"“「]|\\s)(' + spokenCountToken + ')\\s+(?=[A-Z][a-z]?\\d*(?:[A-Z]|\\b|\\+|→))', 'gu'),
    function (match, number) {
      const count = readSpokenCount(number);
      return Number.isInteger(count) ? count + ' ' : match;
    });
}

const unrelatedTrialAsk = /\b(?:safe|dangerous|mix in|make at home|experiment|laborator\w*|combustion temperature|reacts? with|moles?|mass|grams?|heat|pressure|volume|yield|another reaction|new (?:problem|reaction)|what happens if|name (?:the|these) (?:compounds?|products?)|why does (?:it|this|iron) react)\b|实验|實驗|制取|製取|温度|溫度|用量|摩尔|莫耳|质量|質量/iu;
const trialAction = /\b(?:edit|update|replace|remove|switch|omit|discard|ignore|delete|set)\s+(?:(?:the|my|your|new|current|saved|checked)\s+){0,3}(?:chart|table|balance|reaction|equation|coefficients?)\b|改[掉动動]|修改|换一道|換一道|编辑|編輯/iu;
const competingTrial = /\b(?:or if|i did not (?:use|write|try)|i didn['’]t (?:use|write|try)|instead of (?:using|writing|choosing)|rather than (?:using|choosing)|either(?: one)?|another (?:equation|version))\b|不要用这条|不要用這條|或者另一|另一个式|另一個式/iu;
const trialFeedback = /\b(?:balance|count\w*|match\w*|conserv\w*|subscripts?|coefficients?|atoms?|elements?|particles?|species|numbers?|multipl\w*|left|right|(?:two |both )?sides?|differ\w*|mismatch\w*|excess|extra|surplus|shortage|uneven|unaccounted for|wrong|mistakes?|missing|messed up|where (?:did|do|should)|which (?:part|step|number)|can you (?:explain|check|tell|show)|look (?:at|over)|do (?:i|we) need|does (?:it|that|this) (?:work|follow)|am i (?:seeing|missing))\b|原子|没算|沒算|不[对對等]|[怎为何][么麼]|核[对對]|检查|檢查|对不对|對不對|配平|哪里|哪裡|少了|哪一[步边邊]|计数|計數|多出来|多出來|过量|過量|缺了|差几个|差幾個|つり合|確認|원자|맞나요|cuenta|ajust|balance/iu;
const safeNarrationStart = /^(?:(?:[\s”"'’»」』]*[.!?;。！？；,，:：]\s*)|(?:\s*[”"'’»」』]\s*)|(?:\s+(?=(?:and|because|so|since|but|which|while|when|where|could|should|can|is|does|will|would|i|we|for|as|para|porque|conserve|balance|hold|work|match)\b|[的因为因為所以请請])))/iu;

function writtenTrial(text, { bound = false, sourceText } = {}) {
  if (explicitNewProblem.test(text) || startsFreshMaterial(text)) return null;
  const raw = chemicalNotation(text);
  const normalized = proseEquation(raw);
  const arrows = normalized.split('→').length - 1;
  if (!arrows) return null;
  const matched = equationPattern.exec(normalized);
  const start = matched?.index;
  const end = matched && start + matched[0].length;
  const before = matched && normalized.slice(0, start);
  const after = matched && normalized.slice(end);
  const lead = before?.trim().replace(/[“”"'‘’«»「」『』:\s]+$/gu, '').trim() ?? '';
  const tail = after?.trim().replace(/^[”"'’»」』]+/u, '').trim().replace(/^[.!?。！？,;:，：；]+\s*/u, '').trim() ?? '';
  const declaration = declaredEquation.test(lead) || workVoice.test(lead);
  const strictReview = reviewEquation.test(tail) && (reviewInstruction.test(tail) || reviewInstruction.test(lead)) ||
    reviewEquation.test(lead) && reviewInstruction.test(lead);
  const review = Boolean(strictReview || bound && trialFeedback.test(tail));
  // A normal worksheet asks us to solve. It is not a learner's trial just
  // because its prompt contains words about coefficients or atom counts.
  if (!declaration && lead && newBalancingCommand.test(lead) || !bound && !declaration && !strictReview) return null;
  const result = { type: 'balance-trial', attempt: true, trial: null, sourceText };
  const actionText = tail.replace(/\b(?:do not|don['’]t|without)\s+(?:edit(?:ing)?|updat(?:e|ing)|replac(?:e|ing)|chang(?:e|ing))\s+(?:the\s+)?(?:(?:checked|saved|current)\s+)?(?:equation|chart|reaction|table)\b/giu, '');
  if (!matched || arrows !== 1 || incompleteSceneNumber(normalized) || trialAction.test(actionText) ||
      unrelatedTrialAsk.test(tail) && !trialFeedback.test(tail) || competingTrial.test(lead + ' ' + tail) || unsettledEquation.test(lead)) return result;
  const requests = tail ? questionPlan(tail).units : [];
  // Restrict the count proof to one declared equation. A verbal recount
  // may name a side, an element and the excess in separate clauses.
  if (requests.length > 4 || requests.some(({ text: item }) =>
      /[?？]/u.test(item) && (!trialFeedback.test(item) && !reviewEquation.test(item) || unrelatedTrialAsk.test(item)))) return result;

  // First use the strict raw notation path. Then, for a declared/checking
  // turn, permit an ordinary prose clause after a clean formula boundary.
  // We still validate each formula/coefficient, species and side below.
  const direct = speciesFor(normalized, { learnerTrial: bound });
  const boundary = !tail || safeNarrationStart.test(after);
  const framed = Boolean(declaration || review || bound && !lead);
  const trial = boundary && framed ? direct ?? (
    tail && (trialFeedback.test(tail) || review) && !/^[+()^=·\d_-]|^(?:or\b|\/)\s*[A-Z]/u.test(tail)
      ? speciesFor(normalized.slice(0, end), { learnerTrial: bound }) : null) : null;
  return { ...result, trial, query: tail };
}

function trialKey(species) {
  return ['reactant', 'product'].map(side => species.filter(term => term.side === side)
    .map(term => term.coefficient + ' ' + term.formula).sort().join('+')).join('→');
}

const mentionsBothSides = new RegExp('(?:' + leftAndRight + '|(?:both|each|the two) (?:of the )?(?:two )?sides?|reactants? and (?:the )?products?)\\b', 'iu');
const namesSide = /\b(?:on|in|for|across|from) (?:the )?(?:left|right|reactants?|products?)(?: sides?)?\b|\b(?:left|right)[ -](?:sides?|atom counts?|counts?|totals?)\b|\b(?:reactants|products)\b|左右|左[侧側边辺邊]|右[侧側边辺邊]|反[应應]物|生成物|兩側|两侧|両側|左辺|右辺|양쪽|왼쪽|오른쪽|\b(?:izquierda|derecha|reactivos|productos|ambos lados)\b/iu;
const atomTotalWords = /\batom[ -](?:totals|counts)\b|\b(?:totals|counts) for\b|原子(?:总数|總數)/iu;
const quantityNotSide = /\b(?:how many|what (?:is|was) the (?:count|number)|count|number of|tally)\b[^.!?]{0,90}\batoms?\b|原子.{0,14}(?:多少|[总總][数數]|[几幾]个)|(?:多少|[几幾](?:[个個颗顆粒枚])?).{0,12}原子|原子.{0,15}何個|원자.{0,15}몇|cu[aá]ntos?\s+[aá]tomos/iu;
const explicitCountProblem = /(?<![\p{L}\d.])(?:[1-9]\d?|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:molecules?|particles?|formula units?)\s+of\s+[A-Z][A-Za-z0-9]*\b/u;
const needAtomSide = [
  'Which side of this equation should I count: reactants, products, or both? The equation on screen stays available.',
  '¿Qué lado de esta ecuación quieres contar: reactivos, productos o ambos? La ecuación sigue a la vista.',
  '要数这条方程的哪一侧：反应物、生成物，还是两侧？原图可继续查看。',
  '要數這條方程的哪一側：反應物、生成物，還是兩側？原圖可繼續查看。',
  'どちら側を数えますか。反応物、生成物、または両方を指定してください。今の式はそのまま確認できます。',
  '이 반응식의 어느 쪽을 셀까요? 반응물, 생성물, 또는 양쪽을 골라 주세요. 식은 계속 볼 수 있어요.',
];
const needAtomTarget = [
  'Name the element to count and choose reactants, products, or both.',
  'Indica el elemento y elige reactivos, productos o ambos.',
  '请写明要数的元素，再选反应物、生成物，或两侧。', '請寫明要數的元素，再選反應物、生成物，或兩側。',
  '数える元素を挙げ、反応物、生成物、または両方を指定してください。',
  '셀 원소를 적고 반응물, 생성물, 또는 양쪽을 골라 주세요.',
];

function selectBalanceSide(value) {
  const text = value.replace(/[.!?。？！\s]+$/u, '').trim();
  if (/^(?:(?:the )?(?:left(?: side)?|reactants?|reactant side)|(?:lado de los )?reactivos|izquierda|左[侧側边邊辺]|反[应應]物|왼쪽|반응물)$/iu.test(text)) return 'reactant';
  if (/^(?:(?:the )?(?:right(?: side)?|products?|product side)|(?:lado de los )?productos|derecha|右[侧側边邊辺]|生成物|오른쪽|생성물)$/iu.test(text)) return 'product';
  if (/^(?:both(?: sides)?|each side|ambos(?: lados)?|兩側|两侧|左右|両方|両側|양쪽)$/iu.test(text)) return 'both';
  return null;
}

const counterInquiry = /\b(?:count(?:s|ed|ing)?|how many|number of|tall(?:y|ies)|totals?)\b|原子.{0,20}(?:多少|数|數)|(?:数|數).{0,18}原子|原子.{0,20}(?:何個|数え)|원자.{0,20}(?:몇|개수)|\b(?:cu[aá]ntos?|cuenta|recuento)\b/iu;
const trialReference = /\b(?:my|our|(?:the )?student['’]s?)\s+(?:(?:own|first|initial|original|earlier|previous|last|latest|proposed|unbalanced|uncorrected|pre[- ]correction)\s+){0,3}(?:work(?:ing)?|attempt|answer|solution|equation|reaction|trial|version|draft|calculation|try|coefficients?)\b|\b(?:the )?(?:(?:first|initial|earlier|previous|unbalanced|uncorrected|pre[- ]correction)\s+){0,2}(?:equation|reaction|work|calculation|formula|version|answer|line|coefficients?|one|draft|attempt)\s+(?:(?:that|which|as)\s+)?(?:i|we|(?:the )?(?:learner|student))\s+(?:(?:had|have|first|originally|initially|earlier|previously|actually|personally)\s+){0,4}(?:tried|wrote|written|used|put|worked out|came up with|picked|calculated|balanced|got|entered|proposed|attempted|started with|was trying|was working on|wrote down)\b|\bwhat\s+(?:i|we)\s+(?:(?:had|have|first|earlier|originally|initially|previously)\s+){0,4}(?:wrote|written|tried|used|got|entered|balanced|put down|came up with)\b|[试試]算|(?:我|自己|学生|學生)(?:们|們)?(?:自己|亲手|親手)?(?:最初|第一[次版]|一开始|一開始|先前|之前|原先|刚才|剛才|当时|當時|原来|原來)?(?:[试試]著?|试过|試過|写|寫|配|改|算|列|输|輸).{0,9}(?:的|过的|過的)?(?:方程|反应[式方]|反應[式方]|式子|算式|系[数數]|係數|答案|版本)|(?:改|订|訂)(?:过|過|正|完|好|之前|以前).{0,5}(?:前|以前|之前).{0,12}(?:我|自己).{0,8}(?:式|写|寫|算|配)|私の(?:最初の|前の)?(?:式|答え|計算)|제\s*(?:처음\s*|이전\s*)?(?:풀이|반응식)|\bmi (?:primera |anterior )?(?:ecuaci[oó]n|intento|respuesta)\b/iu;
const historicalEquation = /\bbefore (?:i|we|the student|the teacher) (?:fixed|corrected|revised|made (?:the|my|our) correction)\b|(?:改[正对對完好]|[纠糾]正|修正|更正|訂正|订正)(?:以|之)?前|\b(?:(?:an?|the|that) )?(?:earlier|previous|pre[- ]correction|unfixed|uncorrected|unbalanced|before[- ]correction) (?:equation|reaction|formula|version|line|draft|work|attempt)\b|\b(?:equation|reaction|formula|version|line|draft|what i wrote|work|attempt) (?:from )?before (?:it was |(?:i|we|you|the teacher) )?(?:the |our |my |its )?(?:fix(?:ed|ing)?|corr(?:ection|ected|ecting)|revision|revis(?:ed|ing))\b|(?:改[正对對完好]|[纠糾]正|修正|更正|修改|訂正|订正)(?:以|之)?前.{0,20}(?:的)?(?:方程|反[应應]式|式子|配平|算式|版本)|(?:(?:之前|原先|先前|刚才|剛才|上一次)的?)(?:那[个個条條道]|旧|舊|这[个個条條])?(?:方程|反[应應]式|式子|算式|版本)/iu;
const explicitOriginalReference = /\b(?:original|initial)(?:ly (?:checked|given|provided))?\s+(?:(?:balanced|checked|confirmed|provided|displayed)\s+){0,2}(?:problem|worksheet|prompt|exercise|given|equation|reaction|formulas?|chart|board|diagram)\b|\b(?:given|provided|as first balanced) (?:equation|reaction|formula)\b|原题|原題|题面|題面|原(?:来|來)的题|原(?:来|來)的題|(?:题|題)(?:目|面)(?:原先|原来|原來)?[给給]的(?:式|反应|反應)|(?:最初の|元の)問題|원래 문제/iu;
const explicitCurrentReference = /\b(?:current|saved|checked|standard|approved|accepted|corrected|balanced) (?:equation|reaction|formula|board|chart)\b|\b(?:equation|reaction|formula|board|chart) (?:on|shown on) (?:the )?(?:screen|board)\b|(?:当前|當前|现有|現有|标准|標準|核[对對]过|核[对對]過|改[正对對]后|改[正对對]後).{0,10}(?:方程|反[应應]式|式子|配平图|配平圖)/iu;
const firstTrialPointer = /\b(?:first|earliest|initial|original) (?:own )?(?:trial|try|draft|attempt|version|answer|equation|work)|\b(?:i|we) (?:had )?(?:first|initially|originally) (?:tried|wrote|used|entered)\b|最初|第一次|头一次|頭一次|第一[个個版份]|\bprimer[oa]\b/iu;
const lastTrialPointer = /\b(?:latest|most recent|last|newest) (?:trial|try|draft|attempt|version|answer|equation|work)|\b(?:i|we) (?:just|most recently|last) (?:tried|wrote|used|entered)\b|刚刚|剛剛|最后|最後|最新|\b[uú]ltim[oa]\b/iu;
const earlierTrialPointer = /\b(?:earlier|previous|prior|before|uncorrected|pre[- ]correction)\b|(?:之前|以前|前一[次版]|先前|原先|上一次|改[正对對完]前|改[正对對完]之前)|anterior/iu;

function balanceCountSource(text) {
  // A leading label introduces work in this turn; it is not a request to
  // retrieve a stored equation. Source references inside that work still bind.
  const referenceText = text.replace(/^(?:(?:my|our) (?:work(?:ing)?|calculation|attempt|answer|reasoning)|我的(?:解法|算式|计算|計算|答案|试算|試算)|私の(?:計算|答え)|제\s*(?:풀이|계산|답)|mi (?:c[aá]lculo|intento|respuesta))\s*[:：]\s*/iu, '');
  const currentPointer = /\b(?:same|this) (?:equation|reaction|board|chart|diagram)\b|\b(?:the )?(?:one|equation|reaction) (?:on (?:the )?screen|we can see|shown|displayed)\b|(?:当前|當前|屏幕上|螢幕上|图中|圖中).{0,10}(?:式|方程|图|圖|反[应應]式)|(?:这|這)条(?:方程|反[应應]式)/iu;
  const originalShortPointer = /\b(?:keep|using|use|from|in|check) (?:the )?original (?:(?:still )?balanced|balance|equation|reaction)\b/iu;
  const originalCountPointer = /\b(?:original|initial)(?:ly checked| unedited| unchanged)?\s+(?:(?:oxygen|iron|hydrogen|nitrogen|carbon|magnesium|aluminum|aluminium|calcium|sodium|chlorine|sulfur|[A-Z][a-z]?)\s+)?(?:atom[ -])?(?:counts?|totals?)\b/iu;
  const readText = referenceText.replace(retainsFormulas, '');
  const boundary = sourceBoundary(readText,
    [trialReference, explicitOriginalReference, originalCountPointer, originalShortPointer, explicitCurrentReference, currentPointer]);
  if (boundary.unavailable) return 'unavailable-source';
  const isTrial = trialReference.test(boundary.positive);
  const rest = isTrial ? boundary.positive.replace(new RegExp(trialReference.source, 'giu'), ' ') : boundary.positive;
  const isOriginal = explicitOriginalReference.test(rest) || originalCountPointer.test(rest) || originalShortPointer.test(rest);
  // “Original balanced chart” is one selector, not an independent mention
  // of the active board. Reject only distinct sources, never nested words.
  const currentText = isOriginal ? rest.replace(new RegExp(explicitOriginalReference.source, 'giu'), ' ')
     .replace(new RegExp(originalCountPointer.source, 'giu'), ' ')
    .replace(new RegExp(originalShortPointer.source, 'giu'), ' ') : rest;
  const isExplicitCurrent = explicitCurrentReference.test(currentText);
  const isCurrent = isExplicitCurrent || currentPointer.test(currentText);
  if (isTrial && (isOriginal || isCurrent)) return 'ambiguous';
  if (isTrial) return 'trial';
  if (isOriginal && isExplicitCurrent) return 'ambiguous';
  if (isOriginal) return 'original';
  if (historicalEquation.test(rest)) return 'unresolved-history';
  if (boundary.excluded && !isCurrent) return 'unavailable-source';
  if (!boundary.excluded && !isExplicitCurrent && explicitlyReadOriginal.test(rest)) {
    return /\bas (?:first )?balanced\b|\bbefore (?:the )?(?:change|edit)\b|(?:^|\s)(?:original|initial)(?:ly checked| unedited| unchanged)?\s+(?:atom[ -])?(?:counts?|totals?)\b|原式|最初の式|元の式|식의 원래|ecuaci[oó]n original/iu.test(rest)
      ? 'original' : 'unresolved-history';
  }
  return isCurrent ? 'current' : null;
}

const chooseBalance = [
  'Which equation should I use: the one on screen, the original, or your attempt?',
  '¿Qué ecuación quieres usar: la de la pantalla, la original o la de tu intento?',
  '要数哪条式子：当前图、原式，还是你的试算？', '要數哪條式子：目前的圖、原式，還是你的試算？',
  '画面の式、元の式、自分で試した式のどれを数えますか。', '화면의 식, 원래 식, 내가 적은 식 중 어느 쪽을 셀까요?',
];
const needTrial = [
  'Which equation did you try? Include both sides so we can count your atoms.',
  '¿Qué ecuación probaste? Escribe ambos lados para contar tus átomos.',
  '你试算的是哪条式子？写出左右两侧，就能按试算数原子。', '你試算的是哪條式子？寫出左右兩側，就能按試算數原子。',
  '試した式の左右を書いてください。その式で原子の数を確かめます。', '풀어 본 반응식의 양쪽을 적어 주세요. 그 식으로 원자 수를 셀 수 있어요.',
];
const needTrialSide = [
  'Which side of your attempt should I count: reactants, products, or both?',
  '¿Qué lado de tu intento quieres contar: reactivos, productos o ambos?',
  '要数试算的哪一侧：反应物、生成物，还是两侧？', '要數試算的哪一側：反應物、生成物，還是兩側？',
  '試算の反応物、生成物、両方のうち、どれを数えますか。', '풀어 본 식에서 반응물, 생성물, 양쪽 중 어느 쪽을 셀까요?',
];
const needElementOnly = [
  'Which element would you like to count on that side?',
  '¿Qué elemento quieres contar en ese lado?',
  '要数这一侧的哪种元素？', '要數這一側的哪種元素？',
  'その側のどの元素を数えますか。', '그쪽에서 어떤 원소를 셀까요?',
];

function mentionedCountElements(text, target, species) {
  if (target?.elements) return target.elements.map(({ symbol }) => symbol).filter(Boolean);
  const named = Object.keys(atomNames).filter(symbol => atomNames[symbol].test(text) || atomLanguage[symbol]?.test(text));
  const symbols = [...text.matchAll(/(?<![\p{L}\d])([A-Z][a-z]?)(?![\p{L}\d])/gu)]
    .map(([, symbol]) => symbol).filter(symbol => symbol !== 'I' && species.some(term => term.counts.has(symbol)));
  return [...new Set([...named, ...symbols])];
}

function countSide(text) {
  const left = /\breactant(?:s|[ -]side)\b|\bleft(?:[ -]side\b|\b)|\b(?:reactivos|izquierda)\b|反[应應]物|反应[前侧]|反應[前側]|左[侧側边辺邊]|반응물|왼쪽/iu.test(text);
  const right = /\bproduct(?:s|[ -]side)\b|\bright[ -]side\b|\bon the right\b|\b(?:productos|derecha)\b|生成物|[产產]物|右[侧側边辺邊]|생성물|오른쪽/iu.test(text);
  return mentionsBothSides.test(text) || /(?:兩|两)側|(?:兩|两)侧|両側|양쪽|ambos lados/iu.test(text)
    ? 'both' : left === right ? null : left ? 'reactant' : 'product';
}

function savedTrial(session, { query = '', id, unique = false } = {}) {
  const history = session.messages.filter(entry => entry.role === 'assistant' && entry.active !== false &&
    entry.problemRevision === session.problem.revision && Object.hasOwn(entry, 'balanceTrial'));
  const current = cleanPrior(session.scene);
  const valid = message => {
    const proof = message?.balanceTrial;
    const species = proof && typeof proof.equation === 'string' && speciesFor(chemicalNotation(proof.equation));
    if (!species || !current || balanceSignature(species) !== balanceSignature(current) ||
        JSON.stringify(columnCounts(species)) !== JSON.stringify(proof.totals)) return null;
    return { equation: proof.equation, species, id: message.id };
  };
  if (id) return valid(history.find(message => message.id === id));
  const first = firstTrialPointer.test(query), last = lastTrialPointer.test(query);
  if (first && last) return null;
  if (first) return valid(history[0]);
  if (last || !unique && !earlierTrialPointer.test(query)) return valid(history.at(-1));
  const candidates = history.map(valid);
  if (candidates.some(item => item === null)) return null;
  const choices = new Map(candidates.map(item => [trialKey(item.species), item]));
  // An earlier, unnamed attempt is only safe to resolve when there is just
  // one distinct proof for that trial in the same confirmed problem.
  return choices.size === 1 ? choices.values().next().value : null;
}

function pendingBalanceSource(session) {
  const last = session?.messages?.findLast(message => message.role === 'assistant' && message.active !== false);
  const pending = last?.source === 'clarification' ? last.balanceSourceBlocked : null;
  return Boolean(pending && session.problem?.confirmed && pending.problemRevision === session.problem.revision &&
    pending.sceneVersion === session.sceneVersion);
}

function blockedBalanceRead() {
  return { type: 'balance-count-prompt', copy: balanceSourceChoices, unresolvedSource: true, wholeTurn: true };
}

const countInquiryVerb = /\b(?:how many|what (?:is|was|are|were) the (?:right |correct )?(?:number|count|total)|counts?|tall(?:y|ies)|totals?|number of|conserv\w*)\b|原子.{0,20}(?:多少|数|數|[几幾])|(?:数|數|多少|[几幾]个|[几幾]個).{0,18}原子|原子.{0,20}(?:何個|数え)|원자.{0,20}(?:몇|개수)|\b(?:cu[aá]ntos?|cuenta|recuento)\b/iu;
const isAtomCountRead = value => !/→|->|⇒/u.test(value) &&
  (readingAtomTotal.test(value) || quantityNotSide.test(value) ||
    /\b(?:check|show|give|list|tally|count|explain)\b[^.!?]{0,80}\batoms?\b/iu.test(value) ||
    countInquiryVerb.test(value) &&
      (countWork.test(value) || /\b(?:oxygen|hydrogen|iron|carbon|nitrogen)\b/iu.test(value) ||
        namesSide.test(value) && /(?<!\p{L})[A-Z][a-z]?(?!\p{L})/u.test(value)));

// Non-count wrappers are enumerated, never stripped just because they
// contain a familiar source noun. The rest must match a single read in full.
const countPolite = /^(?:(?:can|could|would) you (?:please )?|please )?/iu;
const spokenCountQuestion = /^(?:(?:break down|go over|(?:walk|take|talk) (?:me )?through|explain|show (?:me )?) (?:the )?(?:(?<before>[a-z]+) (?:atom )?|(?:the )?(?:atom )?)(?:tally|count|total|recount)(?: (?:for|of) (?<after>[a-z]+))?(?: for me)?|where (?:did|does) (?:that|the) (?:number|count|tally) of (?<number>[a-z]+)(?: atoms?)? come from|puedes explicar el recuento de (?<es>ox[ií]geno|hidr[oó]geno|hierro|carbono|nitr[oó]geno))$/iu;
const narrowCountHint = new RegExp('^(?:what (?:is|was|are|were) (?:the )?(?:atom )?(?:count|tally|total) (?:of|for) (?<first>[a-z]+)|what (?:is|was|are|were) (?:the )?(?<noun>[a-z]+) (?:tall(?:y|ies)|counts?|totals?)|(?:count|tally|how many) (?:the )?(?<second>[a-z]+)(?: atoms?)?)(?:[ ,]+(?:on|in|for)\\s+' + side + ')?$', 'iu');
const countAfterSide = /\s+(?:now|on that side|on this side)$/iu;
const preciseAtomConcept = /^(?:(?:can|could|would) you )?(?:explain|show) how (?<element>[A-Za-z]{1,19}) is conserved$/iu;
const cnElement = '(?:[A-Z][a-z]?|[氢氫氧铁鐵碳氮镁鎂铝鋁硫钠鈉氯钙鈣])';
const cnSide = '(?:左[边邊侧側]|右[边邊侧側]|反[应應]物(?:一?[侧側]|一[边邊])?|[产產]物(?:一?[侧側]|一[边邊])?|生成物(?:一?[侧側]|一[边邊])?|左右(?:两侧|兩側|两边|兩邊)?|两侧|兩側|两边|兩邊)';
const localCountRequest = new RegExp('^(?:(?:请|請|请问|請問|告诉我|告訴我|麻烦|麻煩)?\\s*(?:[数數](?:一下|一[数數])?)?\\s*(?:(?<lead>' +
  cnSide + ')\\s*(?:各自|各)?\\s*(?:中|上|里|裡|的)?\\s*)?(?:(?:有|一共|共有|总共|總共|合计|合計)\\s*)?(?:(?:多少|[几幾])\\s*(?:[个個颗顆粒])?\\s*(?<before>' + cnElement +
  ')\\s*原子|(?<after>' + cnElement + ')\\s*原子\\s*(?:一共|共有|有|是|个数|個數|[总總][数數])?\\s*(?:多少|什[么麼]数量|什[么麼]數量|[几幾][个個颗顆粒]?))(?:\\s*(?:在|的)?\\s*(?<trail>' + cnSide +
  '))?|(?<jaSide>左辺|右辺|反応物側|生成物側|両側)(?:で|に|の)\\s*(?<ja>[A-Z][a-z]?|酸素|水素|鉄|炭素|窒素)\\s*(?:の)?原子(?:は|が)\\s*何個(?:ですか|ありますか)?|' +
  '(?<koSide>왼쪽|오른쪽|양쪽|반응물|생성물)(?:에서|에|의)\\s*(?<ko>[A-Z][a-z]?|산소|수소|철|탄소|질소)\\s*원자(?:는|가)?\\s*몇\\s*개(?:인가요|입니까|인가)?|' +
  'cu[aá]ntos? [aá]tomos (?:de )?(?<es>[A-Za-zÁÉÓáéó]{1,19})(?: hay)?(?: en (?:la |el |los )?(?<esSide>izquierda|derecha|lado de los (?:productos|reactivos)|productos|reactivos|ambos lados))?)$', 'iu');
const localSymbols = new Map([
  ['氢', 'H'], ['氫', 'H'], ['氧', 'O'], ['铁', 'Fe'], ['鐵', 'Fe'], ['碳', 'C'], ['氮', 'N'], ['镁', 'Mg'], ['鎂', 'Mg'],
  ['铝', 'Al'], ['鋁', 'Al'], ['硫', 'S'], ['钠', 'Na'], ['鈉', 'Na'], ['氯', 'Cl'], ['钙', 'Ca'], ['鈣', 'Ca'],
  ['酸素', 'O'], ['水素', 'H'], ['鉄', 'Fe'], ['炭素', 'C'], ['窒素', 'N'],
  ['산소', 'O'], ['수소', 'H'], ['철', 'Fe'], ['탄소', 'C'], ['질소', 'N'],
  ['oxígeno', 'O'], ['oxigeno', 'O'], ['hidrógeno', 'H'], ['hidrogeno', 'H'], ['hierro', 'Fe'], ['carbono', 'C'], ['nitrógeno', 'N'], ['nitrogeno', 'N'],
]);
const symbolForCount = name => localSymbols.get(name?.toLowerCase()) ?? (name ? identifyElement(name) : undefined);

function readAdmittedCountQuery(text) {
  const scope = balanceCountScope(text);
  if (!scope) return null;
  const query = clearQuestionLead(scope.query);
  const side = countSide(query);
  let target = checkedBalanceTarget(query.replace(/^what (?:total )?number of\b/iu, 'what is the number of')
    .replace(/\b(?:right|correct) (?=number of\b)/iu, '')
    .replace(/\bdid (?:we|i|you) have in total$/iu, 'are there in total').replace(countAfterSide, ''), { prebound: true });
  if (target?.formula || target?.ratio || target?.subscripts) return null;
  if (target) {
    const conceptual = preciseAtomConcept.exec(query);
    if (conceptual) target = { elements: [{ name: conceptual.groups.element, symbol: identifyElement(conceptual.groups.element) }] };
    return { ...scope, query, target, side: conceptual || /^(?:check|verify) (?:the )?.+ atoms?$/iu.test(query) ? 'both' : side, configured: Boolean(query) };
  }
  const local = localCountRequest.exec(query)?.groups;
  if (local) {
    const name = local.before ?? local.after ?? local.ja ?? local.ko ?? local.es;
    const selectors = [local.lead, local.trail].filter(Boolean);
    if (selectors.length > 1 && countSide(selectors[0]) !== countSide(selectors[1])) return null;
    return { ...scope, query, target: { elements: [{ name, symbol: symbolForCount(name) }] }, side, configured: true };
  }
  const spoken = spokenCountQuestion.exec(query.replace(countPolite, ''))?.groups ??
    narrowCountHint.exec(query.replace(countAfterSide, ''))?.groups;
  if (spoken) {
    const name = Object.values(spoken).find(Boolean);
    const symbol = symbolForCount(name);
    if (symbol) return { ...scope, query, side, target: { elements: [{ name, symbol }] }, configured: true, spoken: true };
  }
  return !query && scope.reference ? { ...scope, configured: false } : null;
}

function currentBalanceIsDefault(session, last, pending) {
  return Boolean(!pendingBalanceSource(session) && (pending?.reference === 'current' ||
    last?.problemRevision === session.problem?.revision &&
    (last.id === session.sceneMessageId || last.balanceCountProof?.reference === 'current' &&
      last.balanceCountProof.sceneVersion === session.sceneVersion &&
      last.balanceCountProof.evidenceId === session.sceneMessageId)));
}

function pendingCountTarget(session, last) {
  const recent = last?.source === 'clarification' ? last.balanceCountTarget : null;
  return recent?.problemRevision === session.problem.revision && recent.sceneVersion === session.sceneVersion &&
    ['current', 'original', 'trial'].includes(recent.reference) && Array.isArray(recent.elements) &&
    recent.elements.length <= 3 && recent.elements.every(name => /^[A-Z][a-z]?$/u.test(name)) &&
    (!recent.side || ['reactant', 'product', 'both'].includes(recent.side)) ? recent : null;
}

const showEquationSource = /^(?:(?:can|could|would) you )?(?:(?:show|read|give) (?:me )?|what (?:is|was) )(.+)$/iu;
const boardViewCopy = [
  'Equation on the current diagram', 'Ecuación del gráfico actual',
  '当前图上的方程', '目前圖上的方程', '現在の図の式', '현재 그림의 반응식',
];

export function balanceReadIntent(text, session) {
  const { scene, sceneVersion, problem, messages } = session;
  if (explicitNewProblem.test(text)) return null;
  const whole = chemicalNotation(text);
  const requestedView = showEquationSource.exec(whole)?.[1];
  const view = requestedView && balanceCountScope(requestedView);
  if (view && !view.query && ['original', 'current'].includes(view.reference) &&
      /(?:equation|reaction)\s*[.?!]*$/iu.test(requestedView)) {
    return { type: 'balance-equation-view', reference: view.reference, sourceText: problem.text };
  }
  if (whole.includes('→') || whole.search(coefficientEditIntent) >= 0 || compareCue.test(whole)) return null;
  const countParts = questionPlan(whole).units;
  const query = countParts[0].text;
  const rejectedRead = isAtomCountRead(whole);
  if (explicitCountProblem.test(query) && startsChemistryCountTask(query)) return null;
  const latest = messages.findLast(message => message.role === 'assistant' && message.active !== false);
  const pending = pendingCountTarget(session, latest);
  const scoped = readAdmittedCountQuery(query);
  const shortSide = selectBalanceSide(query.replace(/^(?:i mean|please count)\s+/iu, '')
    .replace(/^(?:(?:on|for|in)\s+|en (?:(?:los|el|la) )?)/iu, ''));
  const shortName = query.replace(/[.?!。！？]+$/u, '').trim();
  const shortElement = pending?.side && /^(?:[A-Za-z]{1,19}|[氢氫氧铁鐵碳氮镁鎂铝鋁硫钠鈉氯钙鈣])$/u.test(shortName)
    ? symbolForCount(shortName) : null;
  const explicit = scoped?.reference;
  if (!scoped && !shortSide && !shortElement) {
    if (!rejectedRead) return null;
    if (balanceCountScope(query)?.reference && /^(?:how many atoms of an unspecified element are there)$/iu.test(balanceCountScope(query).query)) {
      return { type: 'balance-count-prompt', copy: needAtomTarget, wholeTurn: true };
    }
    // A different, independently sourced branch may still be answered, but a
    // recorded clause without a complete parse must never default itself.
    if (countParts.length > 1 && amountsOutsideBalance.test(query) && !isAtomCountRead(query) && countParts.slice(1).every(({ text }) =>
      !isAtomCountRead(text) || readAdmittedCountQuery(text)?.reference)) return null;
    if (/^(?:check|verify|recheck) (?:the )?(?:same|current|saved|whole|entire) (?:equation|reaction|board)$/iu.test(query.replace(/[.!?]+$/u, '')) &&
        countParts.length > 1 && countParts.slice(1).every(({ text }) => Boolean(readAdmittedCountQuery(text)))) return null;
    // Conceptual checks with their own established grammar are not atom
    // counts. Everything else must supply a resolvable source and target.
    return blockedBalanceRead();
  }
  if (!scene || scene.kind !== 'balance') return explicit === 'trial'
    ? { type: 'balance-count-prompt', copy: needTrial } : { type: 'balance-source-needed' };

  const samePending = !explicit && pending && (shortSide || shortElement || scoped?.configured);
  const reference = explicit || (samePending ? pending.reference : null) ||
    (scoped?.configured && currentBalanceIsDefault(session, latest, pending) ? 'current' : null);
  if (!reference) return shortSide && !pendingBalanceSource(session) && !rejectedRead ? null : blockedBalanceRead();
  if (!explicit && countParts.length > 1 && countParts.slice(1).some(({ text }) =>
    !readAdmittedCountQuery(text)?.configured && !checkedBalanceTarget(text, { prebound: true })?.subscripts)) {
    return blockedBalanceRead();
  }
  const usesPending = Boolean(samePending);
  const trial = reference === 'trial' && savedTrial(session, usesPending ? { id: pending.trialId } : { query: scoped.label, unique: true });
  if (reference === 'trial' && !trial) return { type: 'balance-count-prompt', copy: needTrial, unresolvedSource: true, wholeTurn: true };
  const target = scoped?.target;
  const elements = shortElement ? [shortElement] : target?.elements?.map(({ symbol }) => symbol).filter(Boolean) ??
    (usesPending ? pending.elements : []);
  const side = shortSide || scoped?.side || (usesPending ? pending.side : null);
  const scope = { reference, elements, problemRevision: problem.revision, sceneVersion,
    ...(side && { side }), ...(trial && { trialId: trial.id }) };
  const proof = { reference, problemRevision: problem.revision, sceneVersion,
    evidenceId: reference === 'trial' ? trial?.id : reference === 'original' ? problem.id : session.sceneMessageId };
  const action = { reference, elements, side, target, sourceText: problem.text, trialEquation: trial?.equation,
    query: scoped?.query, requireBalanced: Boolean(scoped?.balanced), proof };
  if (target?.elements?.some(({ symbol }) => !symbol)) {
    const item = target.elements.find(({ symbol }) => !symbol);
    return { type: 'balance-count-prompt', copy: missingElementCopy, values: { name: item.name }, wholeTurn: true };
  }
  const sourceProof = recordedCountProof(action, scene, session.context);
  if (!proof.evidenceId || !sourceProof) return blockedBalanceRead();
  const missing = elements.find(symbol => !sourceProof.some(term => term.counts.has(symbol)));
  if (missing) return { type: 'balance-count-prompt', copy: missingElementCopy, values: { name: missing }, wholeTurn: true };
  const explicitPair = side === 'both' || reference === 'original' && !side &&
    (atomTotalWords.test(query) || /\b(?:totals?|counts?)\b/iu.test(query) && target?.elements?.length);
  if ((elements.length || target?.total) && (side || explicitPair)) {
    return { type: 'balance-scoped-count', ...action, side: side || 'both',
      // Keep the worked two-sided proof for the established English query
      // form. Side-only continuation and trial reads stay strictly scoped.
      detailed: Boolean(target && !scoped?.spoken && reference !== 'trial' && !usesPending &&
        (side === 'both' || explicitPair || implicitLegacyDetail(whole))) };
  }
  if (countParts.length > 1 && !explicit && !scoped?.configured) return blockedBalanceRead();
  const copy = elements.length ? reference === 'trial' ? needTrialSide : needAtomSide : side ? needElementOnly : needAtomTarget;
  return { type: 'balance-count-prompt', copy, target: scope, wholeTurn: true };
}

function implicitLegacyDetail(text) {
  return /^(?:without changing|without editing) (?:the )?(?:equation|reaction)[,;.:]/iu.test(text) || /\b(?:on|for|in) (?:the )?(?:product side|reactant side|right side|left side)\s+(?:in|of) (?:the )?current equation\b/iu.test(text);
}

export function startsChemistryCountTask(text) {
  return explicitNewProblem.test(text) || explicitCountProblem.test(text) && !boardAntecedent.test(text) && !balanceCountSource(text);
}

export function referencesBalance(text, scene) {
  if (scene?.kind !== 'balance' || /→|->|⇒/u.test(text) || explicitNewProblem.test(text)) return false;
  const query = text.replace(/[₀-₉]/gu, digit => String(subscripts.indexOf(digit)));
  return Boolean(naturalTrialCoefficient.test(query) || lockedProposal.test(query) || boardAntecedent.test(query) || heldOtherwise.test(query) || deniesSavedEdit.test(query) || compareCue.test(query) &&
    /(?:\bcoefficients?\b|系数|係數|係数|계수|coeficientes?)/iu.test(query) ||
    checkedBalanceTarget(query) || readingAtomTotal.test(query) &&
    (explicitlyReadOriginal.test(query) || readCurrentBalance.test(query) || equationReference.test(query) ||
       /\b(?:on|in) (?:each|both) sides?\b|两侧|兩側|両側|양쪽/iu.test(query)));
}

export function unresolvedBalanceFollowUp(text) {
  return !/→|->|⇒/u.test(text) && (Boolean(checkedBalanceTarget(text)) ||
    readingAtomTotal.test(text) && (explicitlyReadOriginal.test(text) || equationReference.test(text)) ||
    lockedProposal.test(text));
}

const scenarioSet = new RegExp(
  '\\b(?:chang(?:e|ed|ing)|set(?:ting)?|adjust(?:ed|ing)?)\\s+(?:(?:just|only)\\s+)?(?:the\\s+)?coefficient\\s+(?:of|for|in front of)\\s+(?<formula>' + coefficientTarget + ')\\s*(?:to\\b|=)' +
  '|(?<![A-Za-z0-9])(?<local>' + coefficientTarget + ')\\s*(?:的)?\\s*(?:系数|係數|系數)\\s*(?:改成|改[为為]|设为|設為|变为|變為|=)', 'giu');
const scenarioPassive = new RegExp('\\b(?:the\\s+)?coefficient\\s+(?:of|for)\\s+(?<formula>' + coefficientTarget +
  ')\\s+(?:(?:were|was|is)\\s+)?(?:changed|set)\\s+to\\b', 'giu');
const provenanceCheck = /^(?:(?:would|will|does|did|is)\s+(?:this|that|it)\s+)?(?:(?:would|will|does|did)\s+(?:the )?(?:saved|original|checked|stored|current)\s+(?:equation|diagram|chart|reaction|graph)(?:\s+itself)?\s+change|(?:change|update)\s+(?:the )?(?:saved|original|checked|stored|current)\s+(?:equation|diagram|chart|reaction|graph)|(?:will|would|does)\s+the\s+equation\s+itself\s+change)[.?゜]*$/iu;
const formulaScenario = new RegExp('\\bcoefficient\\s+(?:of|for|in front of)\\s+(?<formula>' + coefficientTarget +
  ')\\s+(?:were|was|is|became|becomes|equals)\\s+(?=[+-]?\\d)', 'giu');
const naturalTrialCoefficient = /^(?:(?:what )?if|suppose(?: that)?|imagine(?: that)?)\s+(?:i|we|you)\s+(?:put|use|write)\s+(?<count>[1-9]\d?)\s+(?:in front of|before)\s+(?<formula>[A-Z][A-Za-z0-9]*)\s*(?:while (?:(?:leaving|keeping) (?:the )?other coefficients? (?:alone|unchanged)|everything else stays the same))?[.?!\s]*$/iu;
const lockedProposal = /^(?:can|could|may)\s+(?:i|we|you)\s+(?:put|use|write)\s+(?<count>[1-9]\d?)\s+(?:in front of|before)\s+(?<formula>[A-Z][A-Za-z0-9]*)\s+without\s+(?:dropping|removing|changing|breaking)\s+(?:that|the|this)\s+(?:constraint|lock|requirement)[.?!\s]*$/iu;
const roleScenario = /\b(?:(?:chang(?:e|ed|ing)|set(?:ting)?)\s+(?:(?:just|only)\s+)?(?:the\s+)?(?<changed>product|reactant)(?:[’']s)?\s+coefficient\s*(?:to\b|=)|(?:the\s+)?(?<passive>product|reactant)(?:[’']s)?\s+coefficient\s*(?:(?:were|was|is)\b(?:\s+(?:set|changed)\s+to\b)?|=))/giu;
const introductoryScenario = /^in (?:a|this|that) hypothetical(?: (?:scenario|example|case))?(?:\s*[,;:]\s*|\s+)|^hypothetically\s*[,;:]?\s*/iu;
const scenarioQuestion = /^(?:would|does|is|do|check|what|how|are|can|will|still)\b|^(?:是否|能否|还能|還能|守[恒恆]吗|両側|나요|¿)/iu;
const concernsAtoms = /\b(?:atoms?|conserv\p{L}*|balanc\p{L}*|count|total)\b|原子|守[恒恆]|配平|つり合|원자|균형/iu;

function hypotheticalCoefficients(input, species) {
  const kept = boundBalanceQuery(input).replace(heldBoard, '').replace(deniesSavedEdit, '');
  const text = kept.replace(introductoryScenario, '');
  if (text === kept && !hypotheticalScale.test(text) && !/\bif\b/iu.test(text)) return null;
  const proposals = [...text.matchAll(scenarioSet), ...text.matchAll(scenarioPassive), ...text.matchAll(formulaScenario), ...text.matchAll(roleScenario)];
  const natural = naturalTrialCoefficient.exec(kept)?.groups;
  if (!natural && !scalingCue.test(text) && !proposals.length && !/(?:coefficient|系数|係數|系數|係数|계수)/iu.test(text)) return null;
  const failure = () => clarifyBlock(block(compareScaleCopy.clarify));
  if (!species || /\b(?:except|or|also|neither|apart from|do not|don['’]t)\b|除了|另外|不要|或者/iu.test(text)) return failure();

  let comparison;
  if (natural && !proposals.length) {
    if (!species.some(item => item.formula === natural.formula) || !within(Number(natural.count), 1, 24)) return failure();
    comparison = species.map(item => item.formula === natural.formula ? { ...item, coefficient: Number(natural.count) } : item);
  } else if (proposals.length === 1) {
    const [proposal] = proposals;
    const side = proposal.groups.changed ?? proposal.groups.passive;
    const entries = side ? species.filter(item => item.side === side.toLowerCase()) : [];
    const formula = proposal.groups.formula ?? proposal.groups.local ?? (entries.length === 1 ? entries[0].formula : undefined);
    const tail = text.slice(proposal.index + proposal[0].length);
    const number = /^\s*([1-9]\d?)\b/u.exec(tail);
    if (!number || !within(Number(number[1]), 1, 24) || !species.some(item => item.formula === formula)) return failure();
    const remainder = tail.slice(number[0].length).trim();
    const query = remainder.replace(/^[\s.?!。！？;,，]+/u, '').trim();
    if (remainder && !/^[.?!。！？;,，]/u.test(remainder) ||
        query && !provenanceCheck.test(query) && (!scenarioQuestion.test(query) || !concernsAtoms.test(query) ||
          /\d|\b(?:change|set|replace|re-?balance|boil|melting|rate|temperature)\b|[换換改]|[调調]整/iu.test(query))) return failure();
    comparison = species.map(item => item.formula === formula ? { ...item, coefficient: Number(number[1]) } : item);
  } else if (!proposals.length && scalingCue.test(text)) {
    const changed = singleScale.exec(text);
    const target = changed && (changed[2] ?? changed[3] ?? changed[4]);
    const verb = changed && (changed[1] ?? changed[5]).toLowerCase();
    const scale = changed ? verb.startsWith('doubl') ? 2 : verb.startsWith('tripl') ? 3 : .5 : sameScale(text);
    if (!Number.isFinite(scale) || target && species.filter(item => item.formula === target).length !== 1 ||
        (text.match(/\bcoefficients?\b/giu) ?? []).length > 1) return failure();
    comparison = species.map(item => ({ ...item, coefficient: !target || item.formula === target ? item.coefficient * scale : item.coefficient }));
  } else return failure();

  if (comparison.some(({ coefficient }) => !Number.isInteger(coefficient) || !within(coefficient, 1, 24))) return failure();
  const tally = columnCounts(comparison);
  const balanced = tally.every(({ left, right }) => left === right);
  const facts = [block(Array(6).fill(showEquation(comparison))), ...tally.map(({ element, left, right }) =>
    block(compareScaleCopy.counts, { symbol: element, left, right }))];
  return verifiedBlocks(block(compareScaleCopy.hint), block(balanced ? compareScaleCopy.balanced : compareScaleCopy.unbalanced), facts,
    { sources: [source('chemistry.balance.compare', '比较假设系数的原子计数')], preservePlan: true,
      branchScope: 'hypothesis', scenarioBalance: board(comparison), coaching: true });
}

const originalCounts = {
  hint: ['Use the saved original equation. Multiply each subscript by its original coefficient.',
    'Usa la ecuación original guardada. Multiplica cada subíndice por su coeficiente original.',
    '查看保存的原式，用原系数乘各元素的下标。', '查看儲存的原式，用原係數乘各元素的下標。',
    '保存した元の式を使い、下付きの数に元の係数を掛けます。', '저장한 원래 식에서 아래 첨자에 원래 계수를 곱하세요.'],
  counts: ['Original equation · {symbol} atoms: {left} on the left and {right} on the right.',
    'Ecuación original · átomos de {symbol}: {left} a la izquierda y {right} a la derecha.',
    '原方程 · {symbol} 原子：左侧 {left} 个，右侧 {right} 个。', '原方程 · {symbol} 原子：左側 {left} 個，右側 {right} 個。',
    '元の式 · {symbol} 原子は左に {left} 個、右に {right} 個です。', '원래 식 · {symbol} 원자는 왼쪽 {left}개, 오른쪽 {right}개입니다.'],
  missing: ['Point to the original equation and name the element to count. You can also ask for all the elements.',
    'Señala la ecuación original y el elemento que quieres contar. También puedes pedir todos los elementos.',
    '请指出原方程和要数的元素，也可以要求数所有元素。', '請指出原方程和要數的元素，也可以要求數所有元素。',
    '元の式と数える元素を指定してください。すべての元素も指定できます。', '원래 식과 셀 원소를 알려 주세요. 모든 원소를 지정할 수도 있어요.'],
};

function originalBalanceFor(previous, sourceText, settings) {
  if (cleanPrior(previous?.originalBalance)) return previous.originalBalance;
  if (typeof sourceText !== 'string' || !/→|->|⇒/u.test(sourceText)) return undefined;
  const unit = questionPlan(sourceText).units[0];
  if (unit.scope !== 'recorded' || !/→|->|⇒/u.test(unit.text)) return undefined;
  const lesson = deriveChemistry({ topicId: 'balance', text: unit.text, settings });
  return cleanPrior(lesson.scene) ? lesson.scene : undefined;
}

function originalBalanceLesson(text, previous, originalBoard) {
  const species = cleanPrior(originalBoard);
  if (!species) return clarifyBlock(block(originalCounts.missing));
  const atoms = columnCounts(species);
  const explicitElements = checkedBalanceTarget(text)?.elements;
  if (!explicitElements && /\batom (?:counts?|totals?)\s+(?:for|of)\b/iu.test(text)) {
    return clarifyBlock(block(originalCounts.missing));
  }
  const missing = explicitElements && absentElement(explicitElements, atoms);
  if (missing) return clarifyBlock(block(missingElementCopy, { name: missing.name }));
  const symbol = /(?:^|\s)([A-Z][a-z]?)\s*(?:原子|atoms?\b)/u.exec(text)?.[1];
  const selected = explicitElements ? Array.from(new Set(explicitElements.map(item => item.symbol)))
    : symbol ? [symbol] : Object.keys(atomNames).filter(key => atomNames[key].test(text));
  const all = /\b(?:each|every|all) (?:element|kind of atom)|\batoms? (?:are|were) on each side\b|[各每]种|[各每]種/iu.test(text);
  const wanted = selected.length ? atoms.filter(({ element }) => selected.includes(element)) : all ? atoms : [];
  if (!wanted.length || selected.length && wanted.length !== selected.length) return clarifyBlock(block(originalCounts.missing));
  const [first, ...rest] = wanted.map(({ element, left, right }) => block(originalCounts.counts, { symbol: element, left, right }));
  return verifiedBlocks(block(originalCounts.hint), first, [block(Array(6).fill(showEquation(species))), ...rest], {
    context: { ...previous, originalBalance: originalBoard }, preservePlan: true,
    sources: [source('chemistry.balance', '每种原子的计数与最小正整数配平')], branchScope: 'recorded',
  });
}

const amountsOutsideBalance = /\b(?:limiting (?:reagent|reactant)|theoretical (?:mass|yield)|(?:percent|percentage) yield|molar mass|how many (?:grams|moles)|grams? of|moles? of|g\s*\/\s*mol)\b|限制反应物|限[量制](?:反应物|反應物|试剂|試劑)|[产產][率量]|物[质質]的量|モル質量|理論収量|한계\s*반응물|이론\s*수율|rendimiento te[oó]rico|reactivo limitante/iu;

export function balanceQuestionNeedsWhole(units) {
  if (units.length < 2 || units[0].scope !== 'recorded' || !/→|->|⇒/u.test(units[0].text)) return false;
  return units.some(({ text }) => amountsOutsideBalance.test(text)) ||
    units.slice(1).every(({ scope, text }) => scope !== 'hypothesis' && isCoefficientConstraint(text));
}

const atomDetailCopy = [
  '{symbol} count: left {left}, right {right}.', 'Recuento de {symbol}: izquierda {left}, derecha {right}.',
  '{symbol} 原子计数：左侧 {left}，右侧 {right}。', '{symbol} 原子計數：左側 {left}，右側 {right}。',
  '{symbol} 原子の計算：左辺 {left}、右辺 {right}。', '{symbol} 원자 수: 왼쪽 {left}, 오른쪽 {right}.',
];
const missingElementCopy = [
  'I can’t find {name} in this equation. Check the requested element against the formula on either side.',
  'No encuentro {name} en esta ecuación. Comprueba el elemento indicado en las fórmulas de ambos lados.',
  '此方程里未找到 {name}。请对照两侧化学式核对要数的元素。', '此方程裡未找到 {name}。請對照兩側化學式核對要數的元素。',
  'この式には {name} が見つかりません。左右の化学式で数えたい元素を確認してください。',
  '이 반응식에서 {name}을 찾을 수 없어요. 양쪽 화학식을 보고 셀 원소를 확인해 주세요.',
];

function absentElement(elements, tally) {
  return elements.find(({ symbol }) => !tally.some(({ element }) => symbol === element));
}

const ratioCopy = [
  'Coefficients from left to right · {values}.', 'Coeficientes de izquierda a derecha · {values}.',
  '从左到右的系数 · {values}。', '從左到右的係數 · {values}。',
  '左からの係数 · {values}。', '왼쪽부터 계수 · {values}.',
];
const specificCoefficientCopy = [
  'In the checked equation, the coefficient in front of {formula} is {value}.',
  'En la ecuación comprobada, el coeficiente de {formula} es {value}.',
  '在已核对的方程里，{formula} 的系数是 {value}。', '在已核對的方程裡，{formula} 的係數是 {value}。',
  '確認した式で {formula} の係数は {value} です。', '확인한 반응식에서 {formula} 앞의 계수는 {value}입니다.',
];
const minimumCoefficientCopy = [
  'In the smallest whole-number balance, the coefficient in front of {formula} is {value}.',
  'En el ajuste con los enteros más pequeños, el coeficiente de {formula} es {value}.',
  '按最小整数配平，{formula} 的系数是 {value}。', '按最小整數配平，{formula} 的係數是 {value}。',
  '最小の整数比でつり合わせると、{formula} の係数は {value} です。', '가장 작은 정수비로 맞추면 {formula}의 계수는 {value}입니다.',
];
const savedEquationCopy = [
  'The saved equation and diagram stay as shown. Only the hypothetical coefficients differ.',
  'La ecuación guardada y su gráfica siguen como están. Solo difieren los coeficientes del supuesto.',
  '保存的方程和图保持原样。系数的变化只用于这个假设。', '儲存的方程與圖維持原樣。係數的變化只用於這個假設。',
  '保存した元の式と図はそのままです。係数の変更は仮定の中だけです。', '저장한 식과 그림은 그대로예요. 계수 변경은 가정 속에서만 적용해요.',
];

const preservedFormulasCopy = [
  'The subscripts match the original formulas. Balancing changes the coefficients in front of those formulas.',
  'Los subíndices coinciden con las fórmulas originales. El ajuste cambia los coeficientes delante de las fórmulas.',
  '下标与原式一致。配平调整的是化学式前面的系数。', '下標與原式一致。配平調整的是化學式前面的係數。',
  '下付きの数は元の化学式と同じです。式をつり合わせるときは化学式の前の係数を変えます。',
  '아래 첨자는 원래 화학식과 같아요. 반응식을 맞출 때는 식 앞의 계수를 바꿉니다.',
];
const boundQuestionHelp = [
  'I’ve kept this equation and diagram. Name the element to count, the coefficient to check, or the original formula whose subscript you want to compare.',
  'Conservo la ecuación y la gráfica. Indica el elemento, el coeficiente o la fórmula original cuyo subíndice quieres comparar.',
  '已保留此方程与图。请写明要数的元素、要核的系数，或要对照下标的原化学式。',
  '已保留此方程與圖。請寫明要數的元素、要核的係數，或要對照下標的原化學式。',
  '式と図は保持しています。数える元素、確認する係数、または下付きの数を比較する元の化学式を示してください。',
  '반응식과 그림을 유지했어요. 셀 원소, 확인할 계수, 또는 아래 첨자를 비교할 원래 화학식을 알려 주세요.',
];
const checkWholeBoard = /^(?:check|verify|recheck|count)\s+(?:(?:the )?(?:same|current|original|balanced|saved|given)\s+)?(?:equation|reaction|all (?:the )?(?:atom counts|atoms|elements)|(?:atom )?conservation|balance)(?:\s+(?:on (?:each|both) sides?|again))?[.?!]*$/iu;
const localWholeBoard = /^(?:(?:请|請)?(?:再)?(?:核[对對]|[检檢]查)(?:一下)?(?:现在|現在|当前|當前)是否配平|(?:请|請)?(?:再)?(?:核[对對]|[检檢]查)(?:一下)?(?:当前|當前|同一[条條]|[这這][条條])?(?:反[应應]式|方程(?:式)?|配平)|(?:当前|當前)?(?:反[应應]式|方程(?:式)?)(?:已[经經])?(?:配平了[吗嗎]|是否配平))$/u;
const askWholeBoard = /^(?:is (?:this|the current equation|it) (?:still )?balanced|does (?:this|the current equation|it) (?:still )?(?:balance|conserve (?:all )?(?:the )?atoms))$/iu;
function closedWholeBoard(text) {
  return [text, balanceCountScope(text)?.query].filter(Boolean)
    .some(query => [checkWholeBoard, localWholeBoard, askWholeBoard].some(pattern =>
      pattern.test(clearQuestionLead(query).replace(/[.?!。！？]+$/u, ''))));
}
const confirmOriginalFormulas = [
  'Point to the original formulas if you want to compare their subscripts. The saved balance is still here.',
  'Señala las fórmulas originales si quieres comparar los subíndices. El ajuste guardado sigue disponible.',
  '想对照下标时，请指出原式的化学式。已核对的配平仍在本课。', '想對照下標時，請指出原式的化學式。已核對的配平仍在本課。',
  '下付きの数を比べるには元の化学式を指定してください。保存した式は確認できます。',
  '아래 첨자를 비교하려면 원래 화학식을 알려 주세요. 저장한 반응식은 여기서 계속 확인할 수 있어요.',
];

const allAtomsCopy = [
  'Counting all elements together · {left} atoms on the left and {right} on the right.',
  'Sumando todos los elementos · {left} átomos a la izquierda y {right} a la derecha.',
  '合计所有元素 · 左侧 {left} 个原子，右侧 {right} 个原子。', '合計所有元素 · 左側 {left} 個原子，右側 {right} 個原子。',
  '全元素を合計 · 左 {left} 個、右 {right} 個。', '모든 원소를 합치면 왼쪽 {left}개, 오른쪽 {right}개입니다.',
];

function checkedBalanceAnswer(text, selectedBoard, context, admittedCount) {
  const chosen = admittedCount ?? checkedBalanceTarget(text);
  if (!chosen || !admittedCount && !chosen.formula && !chosen.ratio && !chosen.subscripts) return null;
  const species = cleanPrior(selectedBoard);
  if (!species) return null;
  const tally = columnCounts(species);
  if (/\b(?:the|this) balanced equation\b|已配平的(?:方程|反[应應]式)/iu.test(text) &&
      tally.some(({ left, right }) => left !== right)) {
    return clarifyBlock(block([
      'The current equation is unbalanced. Ask for the original balanced counts or the current counts.',
      'La ecuación actual está desajustada. Pide el recuento del ajuste original o el recuento actual.',
      '当前方程尚未配平。可问原来配平时的原子数，或当前图的原子数。',
      '目前方程尚未配平。可問原先配平時的原子數，或目前圖的原子數。',
      '現在の式はつり合っていません。元のつり合った式か、現在の式の原子数かを指定してください。',
      '현재 반응식은 맞춰지지 않았어요. 처음에 맞춘 식이나 현재 식의 원자 수를 물어보세요.',
    ]));
  }
  const facts = [];
  let part;
  if (chosen.subscripts) {
    const original = cleanPrior(context?.originalBalance);
    if (!original || balanceSignature(original) !== balanceSignature(species)) {
      return clarifyBlock(block(confirmOriginalFormulas));
    }
    part = block(preservedFormulasCopy);
  } else if (chosen.formula) {
    const rows = species.filter(term => term.formula === chosen.formula);
    if (rows.length !== 1) return clarifyBlock(block(originalCounts.missing));
    const [term] = rows;
    const resolved = chosen.smallest ? balancingCoefficients(species) : null;
    if (chosen.smallest && (!resolved || selectedBoard.locked?.length && resolved.some((value, index) =>
        selectedBoard.locked.includes(species[index].formula) && value !== species[index].coefficient))) {
      return clarifyBlock(block(compareScaleCopy.clarify));
    }
    part = block(chosen.smallest ? minimumCoefficientCopy : specificCoefficientCopy,
      { formula: formatFormula(term.formula), value: resolved ? resolved[species.indexOf(term)] : term.coefficient });
  } else if (chosen.ratio) {
    const values = chosen.smallest ? balancingCoefficients(species) : species.map(term => term.coefficient);
    if (!values || chosen.smallest && values.some((value, index) => value !== species[index].coefficient)) return null;
    part = block(ratioCopy, { values: values.join(' : ') });
  } else if (chosen.total) {
    part = block(allAtomsCopy, { left: tally.reduce((total, row) => total + row.left, 0),
      right: tally.reduce((total, row) => total + row.right, 0) });
  } else if (chosen.elements) {
    const missing = absentElement(chosen.elements, tally);
    if (missing) return clarifyBlock(block(missingElementCopy, { name: missing.name }));
    const symbols = new Set(chosen.elements.map(item => item.symbol));
    const [first, ...others] = Array.from(symbols, symbol =>
      block(atomDetailCopy, requestedAtomDetail(text, species, tally, symbol)));
    part = first;
    facts.push(...others);
  } else {
    const detail = requestedAtomDetail(text, species, tally);
    if (!detail) return clarifyBlock(block(originalCounts.missing));
    part = block(atomDetailCopy, detail);
  }
  return verifiedBlocks(block(originalCounts.hint), part, facts, {
    branchScope: 'recorded', preservePlan: true, context,
    sources: [source('chemistry.balance', '每种原子的计数与最小正整数配平')],
  });
}

function readOriginalBalance(text, context, original) {
  const target = checkedBalanceTarget(text);
  const exact = target?.formula || target?.ratio || target?.total || target?.subscripts
    ? checkedBalanceAnswer(text, original, context) : null;
  if (exact?.support === 'supported') {
    return verifiedBlocks(block(originalCounts.hint), block(originalEquationCopy), exact.studyBlocks.answer, {
      branchScope: 'recorded', preservePlan: true, context, sources: exact.sources,
    });
  }
  return exact;
}

const originalEquationCopy = [
  'Using the saved original equation.', 'Con la ecuación original guardada.',
  '按保存的原式计算。', '按儲存的原式計算。', '保存した元の式で計算します。', '저장한 원래 식을 사용해요.',
];

function chemistrySourceRead(text) {
  return readingAtomTotal.test(text) || quantityNotSide.test(text) || counterInquiry.test(text) ||
    /(?:\b(?:coefficient|ratio|subscript|conserv\w*|balanced?|how many|what number)\b|原子|配平|守[恒恆]|[系係][数數]|下[标標]|원자|계수|つり合|係数|[aá]tomos?|coeficientes?)/iu.test(text);
}

function unavailableCountSource() {
  return { ...clarifyBlock(block(balanceSourceChoices)), preservePlan: true, balanceSourceBlocked: true };
}

export function balanceBranch(unit, checkedBoard, context, settings, scenario, { newBoard = false, boundSource } = {}) {
  if (!checkedBoard?.species) return null;
  const text = chemicalNotation(unit.text);
  const requested = balanceCountSource(text);
  // An unresolved secondary branch must stay open. Do not turn its read
  // into a current-board answer or mask the coverage question with a number.
  if (chemistrySourceRead(text) && requested === 'unavailable-source') return null;
  if (chemistrySourceRead(text) && ['trial', 'ambiguous', 'unresolved-history'].includes(requested)) {
    return { ...clarifyBlock(block(requested === 'trial' ? needTrial : chooseBalance)), preservePlan: true };
  }
  if (unit.scope === 'hypothesis') return deriveChemistry({
    topicId: 'balance', text, priorScene: checkedBoard, priorContext: context, settings,
  });
  if (unit.scope !== 'recorded') return null;
  if (scenario && provenanceCheck.test(clearQuestionLead(text))) {
    return verifiedBlocks(block(compareScaleCopy.hint), block(savedEquationCopy), [],
      { branchScope: 'recorded', preservePlan: true });
  }
  if (scenario && /^(?:would|does) (?:that|it|this)\s+(?:still\s+)?(?:remain balanced|conserve (?:all )?(?:the )?atoms(?: on (?:each|both) sides?)?|balance)[.?!]*$/iu
      .test(clearQuestionLead(text))) {
    const checked = scenario.counts.every(({ reactant, product }) => reactant === product);
    return verifiedBlocks(block(compareScaleCopy.hint), block(checked ? compareScaleCopy.balanced : compareScaleCopy.unbalanced), [],
      { branchScope: 'recorded', preservePlan: true });
  }
  if (isAtomCountRead(text)) {
    const read = readAdmittedCountQuery(text);
    const reference = read?.reference ?? (newBoard ? 'current' : boundSource === 'current' || boundSource === 'original' ? boundSource : null);
    if (!read?.configured || !reference || reference === 'trial') return null;
    const target = read.target;
    const missing = target?.elements?.find(({ symbol }) => !symbol);
    if (missing) return clarifyBlock(block(missingElementCopy, { name: missing.name }));
    const side = read.side ?? (reference === 'original' && /\b(?:totals?|counts?)\b/iu.test(text) ? 'both' : null);
    if (!side) return null;
    return scopedAtomCount({ reference, target, side, query: read.query, requireBalanced: read.balanced,
      elements: target?.elements?.map(({ symbol }) => symbol), detailed: !read.spoken }, checkedBoard, context, settings);
  }
  if (requested === 'original' && referencesBalance(text, checkedBoard) && !checkedBalanceTarget(text)?.subscripts) {
    return readOriginalBalance(text, context, context?.originalBalance);
  }
  return checkedBalanceAnswer(text, checkedBoard, context);
}

function readCoefficientChanges(text) {
  const requests = coefficientChanges.flatMap((pattern) => [...text.matchAll(pattern)]);
  if (requests.length !== [...text.matchAll(coefficientEditIntent)].length) return null;
  const changes = new Map();
  for (const request of requests) {
    const { formula } = request.groups;
    const tail = text.slice(request.index + request[0].length);
    const coefficient = readIntegerEdit(tail);
    if (!within(coefficient, 1, 24) || changes.has(formula)) return null;
    changes.set(formula, coefficient);
  }
  return changes;
}

function requestedAtomDetail(text, current, tally, requested) {
  const symbol = /(?:^|\s)([A-Z][a-z]?)\s*(?:原子|atoms?\b)/u.exec(text)?.[1];
  const named = /(?:atoms?|count|原子|is conserved)/iu.test(text)
    ? Object.keys(atomNames).filter(key => atomNames[key].test(text)) : [];
  const element = requested ?? symbol ?? (named.length === 1 ? named[0] : undefined);
  const counts = tally.find((entry) => entry.element === element);
  if (!counts) return null;
  const contributions = (side) => current.filter((term) => term.side === side && term.counts.has(element)).map((term) =>
    `${term.coefficient}×${term.counts.get(element)}`).join(' + ') || '0';
  return { symbol: element, left: contributions('reactant') + '=' + counts.left,
    right: contributions('product') + '=' + counts.right };
}

const countWork = /(?<!\p{L})(?:count(?:ed|s)?|atoms?|subscripts?|coefficients?|coeficientes?|[aá]tomos?|sub[ií]ndices?)(?!\p{L})|原子|下[标標]|下付き|원자|아래\s*첨자/iu;
const formulasMentioned = (species, text) => species.filter(({ formula }) =>
  new RegExp('(?<![A-Za-z\\d])' + formula.replace(/[()]/gu, '\\$&') + '(?![A-Za-z\\d])', 'u').test(text));

const formulaAliases = {
  Fe: ['metallic iron', 'iron', '铁', '鐵'], O2: ['oxygen gas', 'oxygen molecules', 'dioxygen', '氧气', '氧氣'],
  Fe2O3: ['iron\\s*\\(III\\)\\s*oxide', 'ferric oxide', '三氧化二铁', '三氧化二鐵'],
};
const escapeFormula = formula => formula.replace(/[.*+?^$\x24{}()|[\]\\]/gu, '\\$&');

function proseCoefficientTrial(text, species) {
  if (!species?.length || !workVoice.test(text) || competingTrial.test(text) || trialAction.test(text) ||
      unrelatedTrialAsk.test(text) || !/(?:\bcoefficients?\b|\bin front of\b|系[数數]|係[数數]|前面|前边|前邊)/iu.test(text)) return null;
  const found = new Map();
  const number = '(?<value>' + spokenCountToken + ')(?![\\p{Script=Latin}\\d/+-]|[.,](?=[.,\\d]))';
  for (const term of species) {
    const name = '(?<![\\p{Script=Latin}\\d])(?:' + [escapeFormula(term.formula), ...(formulaAliases[term.formula] ?? [])].join('|') + ')(?![\\p{Script=Latin}\\d])';
    const patterns = [
      new RegExp('(?:\\b(?:coefficients? (?:of|as)|us(?:ed|ing)|put|kept|set|left|wrote)\\s+(?:a\\s+)?|(?:用|把|写|寫|改成|取))' +
        number + '\\s*(?:(?:in front of|before|for|on|next to|as (?:the )?coefficient (?:of|for))\\s+)?' + name, 'giu'),
      new RegExp(name + '(?:[’\\x27]s)?\\s*(?:(?:coefficient(?: was| is| of)?|(?:前(?:面|边|邊)?(?:的系数|的係數)?)(?:是|为|為|用|填|留|写|寫)?|=|:|stayed at|had a|with (?:a |the )?coefficient of)\\s*)' + number, 'giu'),
      new RegExp('(?:[,，;；]|\\band\\b)\\s*(?:and\\s+)?' + number +
        '\\s*(?:for|before|in front of|on)\\s+' + name, 'giu'),
      new RegExp('(?:\\b(?:for|before|in front of)\\s+|(?:给|給))' + name +
        '\\s*(?:[,，:=]?\\s*(?:(?:i\\s+)?(?:use|used|kept|left|wrote|put|choose|chose)\\s+(?:a\\s+)?|(?:用|填|取|写|寫|留)))?' +
        number, 'giu'),
    ];
    const values = new Set(patterns.flatMap(pattern => [...text.matchAll(pattern)].map(match => readSpokenCount(match.groups.value))));
    if (values.size > 1 || [...values].some(value => !Number.isInteger(value) || !within(value, 1, 24))) return null;
    if (values.size === 1) found.set(term.formula, values.values().next().value);
  }
  return found.size === species.length ? species.map(term => ({ ...term, coefficient: found.get(term.formula) })) : null;
}

export function balanceAttemptIntent(text, problem, checkedScene, session) {
  if (startsFreshMaterial(text) || startsChemistryCountTask(text)) return null;
  const presentedTrial = /→|⟶|➝|⟹|->|⇒/u.test(text) || workVoice.test(text) && proseEquation(chemicalNotation(text)).includes('→');
  if (presentedTrial) return writtenTrial(text, { bound: problem?.confirmed, sourceText: problem?.text });
  if (checkedScene?.kind !== 'balance' || questionPlan(text).units[0].scope === 'hypothesis' || /^(?:do|did) (?:the|we|you)\s+/iu.test(text) && !/\bi\b/iu.test(text)) return null;
  const normalized = chemicalNotation(text);
  const claimedSource = balanceCountSource(normalized);
  const known = cleanPrior(checkedScene);
  const sourceInquiry = (Boolean(claimedSource) || isAtomCountRead(normalized)) && /\b(?:how many|what (?:was|is|were|are) the (?:number|count|total)|give|tell me|show|count)\b|(?:多少|几[个個]|[几幾]颗|[数數]一[数數]|请[数數]|請[数數]|原子.{0,5}[总總][数數])/iu.test(normalized);
  if (sourceInquiry && (!known || narratedAtomSteps(normalized, columnCounts(known)).steps?.length === 0) &&
      !/\b(?:coefficient|in front of)\b|系[数數]|係[数數]/iu.test(normalized)) return null;
  const coefficients = proseCoefficientTrial(normalized, known);
  if (coefficients) {
    if (pendingBalanceSource(session)) return blockedBalanceRead();
    return { type: 'balance-trial', attempt: true, trial: coefficients, sourceText: problem.text };
  }
  const attempt = anchoredAttempt(normalized, body => describesAtomWork(body, known),
    { equation: true, assertion: workVoice.test(normalized), questionClaim: true });
  if (!attempt) return null;
  const domain = terseTally.test(attempt.claim) || countWork.test(normalized) ||
    Object.values(atomNames).some(pattern => pattern.test(attempt.claim)) ||
    known?.some(term => formulasMentioned([term], attempt.body).length) ||
    describesAtomWork(attempt.body, known);
  if (!domain) return null;
  const labels = known?.flatMap(item => [item.formula, ...item.counts.keys()]) ?? [];
  if (claimedSource === 'unavailable-source' || quantitativeScope(attempt.body, { domain: 'balance', labels }).unavailable ||
      pendingBalanceSource(session) &&
      (!claimedSource || !balanceCountScope(normalized)?.reference)) return blockedBalanceRead();
  return { type: LEARNING_ATTEMPT, attempt, sourceText: problem.text, claimedSource, ...(claimedSource === 'trial' && {
    trialWork: true,
    trialEquation: session && savedTrial(session, { query: normalized })?.equation,
  }) };
}

export function atomCountAttemptIntent(text, context) {
  const attempt = learnerAttempt(text);
  return context?.atomTerm && attempt && (countWork.test(attempt.body) || /\b(?:oxygen|carbon|hydrogen)\b/iu.test(attempt.body))
    ? { type: LEARNING_ATTEMPT, attempt, atomCount: true } : null;
}

const atomAttemptCopy = {
  element: [
    'Name one element: {elements}. Give the total you counted on the left or right side.',
    '¿Qué elemento contaste: {elements}? Da tu total a la izquierda o a la derecha.',
    '你数的是 {elements} 中的哪一种？写下你算出的左侧或右侧总数。',
    '你數的是 {elements} 中的哪一種？寫下你算出的左側或右側總數。',
    '{elements} のどの元素を数えましたか。左辺か右辺で求めた合計を書いてください。',
    '{elements} 중 무엇을 셌나요? 왼쪽 또는 오른쪽의 합계를 적어 주세요.',
  ],
  mismatch: [
    'Start on the {side}: you wrote {given} {symbol} atoms. For the equation being checked, the total there is {actual}. Check the coefficient of each term first.',
    'Empieza en la {side}: escribiste {given} átomos de {symbol}. En la ecuación que revisamos, hay {actual}. Revisa primero el coeficiente de cada término.',
    '先看{side}：你写了 {given} 个 {symbol} 原子。这条待核方程该侧共有 {actual} 个。先逐项看前面的系数。',
    '先看{side}：你寫了 {given} 個 {symbol} 原子。這條待核方程該側共有 {actual} 個。先逐項看前面的係數。',
    '{side}から確認しましょう。{symbol} 原子を {given} 個と書きましたが、確認する式では {actual} 個です。まず各項の係数を見ます。',
    '{side}부터 확인하세요. {symbol} 원자를 {given}개라고 썼지만 이 식에서는 {actual}개예요. 각 항의 계수를 먼저 보세요.',
  ],
  proposal: [
    'Your draft uses {used} in front of {formula}. Recount that draft separately. The checked equation uses {saved}.',
    'Tu borrador usa {used} antes de {formula}. Vuelve a contar ese borrador por separado. La ecuación comprobada usa {saved}.',
    '你的算式在 {formula} 前用了 {used}。先单独核对这份尝试。已核对方程用的是 {saved}。',
    '你的算式在 {formula} 前用了 {used}。先單獨核對這份嘗試。已核對方程用的是 {saved}。',
    '自分の式では {formula} の前が {used} です。この案を別に数え直しましょう。確認済みの式は {saved} です。',
    '풀이에서는 {formula} 앞에 {used}을 썼어요. 그 식을 따로 세어 보세요. 확인된 식의 계수는 {saved}예요.',
  ],
  fixed: [
    'First check the fixed coefficient in front of {formula}. The problem gives {saved}; your step uses {used}.',
    'Primero revisa el coeficiente fijo de {formula}. El problema da {saved}; tu paso usa {used}.',
    '先检查 {formula} 前的固定系数。题目给的是 {saved}，你这一步用了 {used}。',
    '先檢查 {formula} 前的固定係數。題目給的是 {saved}，你這一步用了 {used}。',
    '{formula} の前の固定係数を確認しましょう。問題では {saved}、この段階では {used} になっています。',
    '{formula} 앞의 고정 계수부터 확인하세요. 문제의 고정값은 {saved}, 풀이에 쓴 값은 {used}입니다.',
  ],
  compare: [
    'The two totals in your draft differ, so that draft does not conserve {symbol}. Compare both sides after multiplying each formula by its coefficient.',
    'Los totales de tu borrador son distintos, así que el borrador no conserva {symbol}. Compara ambos lados tras aplicar los coeficientes.',
    '你的尝试中两侧 {symbol} 原子总数不同。先逐项乘系数，再比较两边。',
    '你的嘗試中兩側 {symbol} 原子總數不同。先逐項乘係數，再比較兩邊。',
    'この案では左右の {symbol} 原子の数が異なります。式ごとに係数を掛け、左右を比べましょう。',
    '이 풀이에서는 양쪽 {symbol} 원자 수가 달라요. 식마다 계수를 곱한 뒤 양쪽을 비교하세요.',
  ],
  perTerm: [
    '{formula} has {per} {symbol} atoms per particle. Its coefficient is {coeff}, so that term contributes {actual}.',
    '{formula} tiene {per} átomos de {symbol} por partícula. Su coeficiente es {coeff}; ese término aporta {actual}.',
    '{formula} 每个粒子有 {per} 个 {symbol} 原子。系数是 {coeff}，这一项贡献 {actual} 个。',
    '{formula} 每個粒子有 {per} 個 {symbol} 原子。係數是 {coeff}，這一項貢獻 {actual} 個。',
    '{formula} 1 粒子には {symbol} 原子が {per} 個あります。係数は {coeff} なので、この項は {actual} 個です。',
    '{formula} 한 입자 안에 {symbol} 원자가 {per}개 있어요. 계수가 {coeff}라서 이 항에는 {actual}개예요.',
  ],
  choose: [
    'Name one element from this equation first. Then recount that element on both sides.',
    'Elige primero un elemento de la ecuación. Después vuelve a contarlo a ambos lados.',
    '先选这个式子中的一种元素，再分别数它在两边共有多少个原子。',
    '先選這個式子中的一種元素，再分別數它在兩邊共有多少個原子。',
    'まず式にある元素を一つ選び、その元素の原子を左右それぞれで数えましょう。',
    '식에 있는 원소 하나를 먼저 골라 양쪽의 원자 수를 세어 보세요.',
  ],
  step: [
    'A subscript counts atoms in one particle. For each formula, multiply that count by its coefficient, then add the contributions on each side.',
    'El subíndice cuenta los átomos de una partícula. En cada fórmula, multiplícalo por el coeficiente, y suma los resultados de cada lado.',
    '下标是在数一个粒子里的原子。每项先做「系数 × 每个粒子中的原子数」，再把同一边各项相加。',
    '下標是在數一個粒子裡的原子。每項先做「係數 × 每個粒子中的原子數」，再把同一邊各項相加。',
    '下付きの数は粒子一つに含まれる原子の数です。化学式ごとに係数を掛け、左右それぞれで足します。',
    '아래 첨자는 입자 하나에 들어 있는 원자 수예요. 식마다 계수를 곱하고 같은 쪽의 값을 더하세요.',
  ],
};

const atomLanguage = {
  O: /\box[ií]geno\b|酸素|산소/iu, H: /\bhidr[oó]geno\b|水素|수소/iu,
  N: /\bnitr[oó]geno\b|窒素|질소/iu, C: /\bcarbono\b|炭素|탄소/iu,
  Fe: /\bhierro\b|鉄|철/iu, Mg: /\bmagnesio\b|マグネシウム|마그네슘/iu,
};

const sidesCopy = { left: ['left', 'izquierda', '左侧', '左側', '左辺', '왼쪽'],
  right: ['right', 'derecha', '右侧', '右側', '右辺', '오른쪽'] };
const sideWords = '(?<side>left|right|reactants?|products?|izquierda|derecha|左[侧側辺]|右[侧側辺]|왼쪽|오른쪽)';
const terseTally = new RegExp('^([A-Z][a-z]?)\\s*[:,]\\s*' + sideWords, 'u');
const amountWord = '(?<amount>\\d{1,4})(?![\\d+/%]|[.,](?=[\\d.,+/%]))';
const tallyWords = '(?:(?:[A-Za-z]{1,18}\\s+)?atoms?\\s+|[aá]tomos?\\s+(?:de\\s+[\\p{L}]{1,18}\\s+)?|(?:[A-Z][a-z]?\\s+))?';
const writtenTally = [
  new RegExp('(?<![\\p{L}\\d.,+\\-/])' + amountWord + '\\s+' + tallyWords +
    '(?:on|in|for|en)\\s+(?:the |la )?' + sideWords + '(?!\\p{L})', 'giu'),
  new RegExp('(?<![\\p{L}\\d])' + sideWords + '(?:\\s+side)?\\s*(?:=\\s*|:\\s*|[, ]+i\\s+(?:wrote|counted|got|had|calculated)\\s+)' + amountWord, 'giu'),
  new RegExp('(?:^|[.;,]\\s*|\\b(?:for|on|in)\\s+)(?:the\\s+)?' + sideWords +
    '(?:\\s+side)?\\s+i\\s+(?:counted|got|found|wrote)\\s+' + amountWord, 'giu'),
];
const tallyBothSides = new RegExp('(?<![\\p{L}\\d.,+\\-/])' + amountWord + '\\s+' + tallyWords +
  '(?:on|in|en)\\s+(?:both sides|each side|ambos lados)\\b', 'giu');
const coefficientAttempt = /\b(?:i|yo)\s+(?:put|used|wrote|set|puse)\s+(?<amount>\d{1,3})(?![\d.,+/%])\s+(?:in front of|before|as (?:the )?coefficient (?:of|for))\s+(?<formula>[A-Z][A-Za-z0-9()]{0,31})(?![A-Za-z0-9()])/giu;
const mentionsCoefficientAttempt = /\b(?:put|used|wrote|set|puse)\b[^.?!]{0,100}\b(?:in front of|as (?:the )?coefficient)\b/iu;
const coefficientLabels = /\b(?:in front of|before(?=\s+[A-Z0-9])|as (?:the )?coefficient (?:of|for))\b/giu;
const ambiguousTally = /\b(?:didn['’]t|not|never|instead|rather|unless|if|hypothetical|maybe|might|no)\b|假[设設如]|如果|不是|[没沒]有|ではな|않/iu;
const subscriptThought = /\b(?:subscripts?|small (?:number|digit)|lower number)\b|下[标標]|下付き|아래\s*첨자|sub[ií]ndice/iu;

const equationWorkCopy = {
  choose: [
    'Write the entire left and right sides of your attempt, using the formulas in the saved question.',
    'Escribe los dos lados completos de tu intento con las fórmulas del enunciado guardado.',
    '请写出试算的完整左右两侧，沿用原题的化学式。', '請寫出試算的完整左右兩側，沿用原題的化學式。',
    '元の問題の化学式を使って、試した式の左辺と右辺を全部書いてください。',
    '저장된 문제의 화학식을 사용해서 풀어 본 식의 양쪽을 모두 적어 주세요。',
  ],
  formulaChanged: [
    'Compare “{written}” with the problem’s formula “{given}”. Keep each formula on its original side and change the number in front.',
    'Compara «{written}» con «{given}» del enunciado. Conserva cada fórmula en su lado y cambia el número que va delante.',
    '把「{written}」与原题的「{given}」对照。化学式留在原来的一侧，只调整前面的系数。',
    '把「{written}」與原題的「{given}」對照。化學式留在原來的一側，只調整前面的係數。',
    '「{written}」と問題の「{given}」を見比べましょう。化学式は同じ辺に残し、前の係数を変えます。',
    '“{written}”과 문제에 나온 “{given}”을 비교하세요. 화학식은 원래 편에 두고 앞의 계수를 바꾸세요.',
  ],
  differs: [
    'Start with {element}. Your written equation has {left} on the left and {right} on the right. Match these totals by changing coefficients.',
    'Empieza por {element}. En tu ecuación hay {left} a la izquierda y {right} a la derecha. Iguala ambos recuentos ajustando los coeficientes.',
    '先核 {element}。你的试算左侧有 {left} 个，右侧有 {right} 个。调整系数让两边一样多。',
    '先核 {element}。你的試算左側有 {left} 個，右側有 {right} 個。調整係數讓兩邊一樣多。',
    '{element} から確認しましょう。書いた式は左辺が {left} 個、右辺が {right} 個です。係数で数をそろえましょう。',
    '{element}부터 보세요. 적은 식은 왼쪽에 {left}개, 오른쪽에 {right}개예요. 계수로 두 수를 맞춰 보세요.',
  ],
  equal: [
    'Each element has the same number of atoms on both sides of your equation.',
    'Cada elemento tiene el mismo número de átomos a ambos lados de tu ecuación.',
    '你的试算中，每种元素的原子在两侧都一样多。', '你的試算中，每種元素的原子在兩側都一樣多。',
    'あなたの式では、どの元素も左辺と右辺で原子の数が等しくなっています。',
    '적은 식에서 각 원소의 원자 수가 양쪽에서 같아요.',
  ],
  separate: [
    'Your attempt · {equation}', 'Tu intento · {equation}', '你的试算 · {equation}', '你的試算 · {equation}',
    'あなたの式 · {equation}', '내가 적은 식 · {equation}',
  ],
  difference: [
    'For {formula}, use {checked} to match the checked equation.',
    'Para {formula}, usa {checked} para llegar a la ecuación comprobada.',
    '与已核方程对照：{formula} 前用 {checked}。', '與已核方程對照：{formula} 前用 {checked}。',
    '確認済みの式では {formula} の係数は {checked} です。',
    '확인한 식에서 {formula}의 계수는 {checked}예요.',
  ],
};
const trialExcessCopy = [
  'In this attempt, the {side} side has {difference} more {element} atoms.',
  'En este intento, el lado {side} tiene {difference} átomos más de {element}.',
  '这份试算的{side}多了 {difference} 个 {element} 原子。',
  '這份試算的{side}多了 {difference} 個 {element} 原子。',
  'この試行では{side}の {element} 原子が {difference} 個多いです。',
  '이 풀이에서는 {side}에 {element} 원자가 {difference}개 더 있어요.',
];

function checkEquationAttempt(written, selectedBoard, query = '') {
  const choice = block(equationWorkCopy.choose);
  const verified = cleanPrior(selectedBoard);
  if (!written || selectedBoard && !verified || !verified && !educationalEquation(written)) return clarifyBlock(choice);
  if (verified && balanceSignature(written) !== balanceSignature(verified)) {
    const formulas = items => ['reactant', 'product'].map(side =>
      items.filter(term => term.side === side).map(term => formatFormula(term.formula)).join(' + ')).join(' → ');
    return clarifyBlock(block(equationWorkCopy.formulaChanged, { written: formulas(written), given: formulas(verified) }));
  }
  const reference = source('chemistry.balance', '按已核对的化学式检查原子数');
  const tally = columnCounts(written);
  const checkedTrial = (diagnosis, facts) => ({
    ...attemptFeedback(choice, diagnosis, facts, reference), balanceTrialKey: trialKey(written),
    balanceTrial: { equation: showEquation(written), totals: tally },
  });
  const shown = block(equationWorkCopy.separate, { equation: showEquation(written) });
  const fixedError = written.find(term => selectedBoard?.locked?.includes(term.formula) &&
    verified.find(item => item.formula === term.formula).coefficient !== term.coefficient);
  if (fixedError) {
    const saved = verified.find(item => item.formula === fixedError.formula).coefficient;
    return checkedTrial(block(atomAttemptCopy.fixed, { formula: formatFormula(fixedError.formula), saved, used: fixedError.coefficient }), [shown]);
  }
  const requested = /\b(?:excess|extra|surplus|short(?:age)?|more atoms|missing atoms)\b|多出来|多出來|过量|過量|缺了|差几个|差幾個/iu.test(query);
  const namedInCheck = requested ? mentionedCountElements(query, null, written) : [];
  const first = tally.find(row => row.left !== row.right && namedInCheck.includes(row.element)) ??
    tally.find(row => row.left !== row.right);
  const readout = tally.map(({ element }) => block(atomDetailCopy, requestedAtomDetail('', written, tally, element)));
  const checkedBalance = verified && columnCounts(verified).every(row => row.left === row.right);
  const fix = first && checkedBalance && verified.filter(term => term.counts.has(first.element) &&
    written.find(item => item.formula === term.formula).coefficient !== term.coefficient);
  const guidance = fix?.length === 1
    ? block(equationWorkCopy.difference, { formula: formatFormula(fix[0].formula), checked: fix[0].coefficient })
    : block(atomAttemptCopy.step);
  const diagnosis = first ? block(equationWorkCopy.differs, first) : block(equationWorkCopy.equal);
  const excess = first && requested ? block(trialExcessCopy.map((line, index) =>
    line.replace('{side}', sidesCopy[first.left > first.right ? 'left' : 'right'][index])),
    { element: first.element, difference: Math.abs(first.left - first.right) }) : null;
  return checkedTrial(diagnosis, [shown, excess, ...readout, ...(first ? [guidance] : [])].filter(Boolean));
}

// Every full learner equation must prove the coefficients that learner actually wrote.
export function checkBalanceTrialReply(lesson, intent) {
  if (intent?.type !== 'balance-trial') return lesson;
  if (lesson?.support !== 'supported') return lesson;
  if (!intent.trial || lesson.balanceTrialKey !== trialKey(intent.trial)) {
    return { ...clarifyBlock(block(equationWorkCopy.choose)), preservePlan: true };
  }
  return { ...lesson, retainStudy: true, preservePlan: true, scene: null, doNotRank: true, coaching: true };
}

const sideTally = {
  reactant: ['Reactants · {symbol}: {sum} atoms', 'Reactivos · {symbol}: {sum} átomos', '反应物 · {symbol}：{sum} 个原子',
    '反應物 · {symbol}：{sum} 個原子', '反応物 · {symbol} 原子：{sum} 個', '반응물 · {symbol} 원자: {sum}개'],
  product: ['Products · {symbol}: {sum} atoms', 'Productos · {symbol}: {sum} átomos', '生成物 · {symbol}：{sum} 个原子',
    '生成物 · {symbol}：{sum} 個原子', '生成物 · {symbol} 原子：{sum} 個', '생성물 · {symbol} 원자: {sum}개'],
};

function recordedCountProof(intent, displayed, context, settings) {
  if (intent.reference === 'trial') {
    return intent.proof?.reference === 'trial' && intent.proof.evidenceId ? speciesFor(chemicalNotation(intent.trialEquation ?? ''), { learnerTrial: true }) : null;
  }
  if (intent.reference !== 'current' && intent.reference !== 'original') return null;
  const original = intent.reference === 'original';
  const selected = original ? originalBalanceFor(context, intent.sourceText, settings) : displayed;
  return cleanPrior(selected);
}

const notBalancedCopy = [
  'The current equation is unbalanced. Ask for the original balanced counts or the current counts.',
  'La ecuación actual está desajustada. Pide el recuento del ajuste original o el recuento actual.',
  '当前方程尚未配平。可问原来配平时的原子数，或当前图的原子数。',
  '目前方程尚未配平。可問原先配平時的原子數，或目前圖的原子數。',
  '現在の式はつり合っていません。元のつり合った式か、現在の式の原子数かを指定してください。',
  '현재 반응식은 맞춰지지 않았어요. 처음에 맞춘 식이나 현재 식의 원자 수를 물어보세요.',
];

function scopedAtomCount(intent, scene, context, settings) {
  const { reference, side } = intent;
  const species = recordedCountProof(intent, scene, context, settings);
  if (!species) return unavailableCountSource();
  if (!side || !['reactant', 'product', 'both'].includes(side)) return { ...clarifyBlock(block(needAtomSide)), preservePlan: true };
  const rows = columnCounts(species);
  if (intent.requireBalanced && rows.some(({ left, right }) => left !== right)) {
    return { ...clarifyBlock(block(notBalancedCopy)), preservePlan: true };
  }
  const original = reference === 'original';
  const trial = reference === 'trial';
  const status = { retainStudy: true, preservePlan: true, doNotRank: true,
    balanceCountReference: reference, balanceCountProof: intent.proof, branchScope: 'recorded' };
  if (intent.detailed) {
    const equation = board(species);
    const detailed = original && !intent.target?.total ? originalBalanceLesson(intent.query, context, equation)
      : checkedBalanceAnswer(intent.query, equation, context, intent.target);
    if (detailed?.support === 'supported') return { ...detailed, ...status };
  }
  const found = intent.target?.total ? [{
    symbol: '∑', left: rows.reduce((n, row) => n + row.left, 0), right: rows.reduce((n, row) => n + row.right, 0),
  }] : intent.elements?.map(symbol => requestedAtomDetail('', species, rows, symbol));
  if (!found?.length || found.some(item => !item)) return { ...clarifyBlock(block(needAtomTarget)), preservePlan: true };
  const facts = intent.target?.total && side === 'both' ? [block(allAtomsCopy, found[0])] :
    found.map(tally => side === 'both' ? block(atomDetailCopy, tally)
      : block(sideTally[side], { symbol: tally.symbol, sum: tally[side === 'reactant' ? 'left' : 'right'] }));
  const [first, ...others] = original ? [block(originalEquationCopy), ...facts] : facts;
  if (trial) {
    return {
      ...attemptFeedback(block(originalCounts.hint), first,
        [block(equationWorkCopy.separate, { equation: intent.trialEquation }), ...others],
        source('chemistry.balance', '按学生的试算逐项计数')),
      ...status,
    };
  }
  return verifiedBlocks(block(originalCounts.hint), first, others, {
    ...status, sources: [source('chemistry.balance', '按选定的方程一侧逐项计数')],
  });
}

const atomProduct = [
  '{coefficient} particles × {subscript} {element} atoms in each = {total} {element} atoms. The coefficient counts particles. The subscript counts atoms per particle.',
  '{coefficient} partículas × {subscript} átomos de {element} en cada una = {total} átomos de {element}. El coeficiente cuenta partículas; el subíndice, átomos por partícula.',
  '{coefficient} 个粒子 × 每个 {subscript} 个 {element} 原子 = {total} 个。系数数粒子，下标数每个粒子里的原子。',
  '{coefficient} 個粒子 × 每個 {subscript} 個 {element} 原子 = {total} 個。係數數粒子，下標數每個粒子裡的原子。',
  '粒子 {coefficient} 個 × 1 個あたりの {element} 原子 {subscript} 個 = {total} 個です。係数は粒子の数、下付きの数字は粒子 1 個の中の原子数です。',
  '입자 {coefficient}개 × 입자 하나의 {element} 원자 {subscript}개 = {total}개예요. 계수는 입자 수이고 아래 첨자는 입자 하나의 원자 수예요.',
];

function checkAtomProduct(attempt, context) {
  const term = context?.atomTerm && readSpecies(context.atomTerm, 'reactant');
  const choice = block(atomAttemptCopy.element, { elements: [...(term?.counts.keys() ?? [])].join(' / ') });
  if (!term || attempt.unclear || ambiguousTally.test(attempt.claim)) return clarifyBlock(choice);
  const target = Object.keys(atomNames).filter(symbol => atomNames[symbol].test(attempt.claim) || atomLanguage[symbol]?.test(attempt.claim));
  if (target.length !== 1 || !term.counts.has(target[0])) return clarifyBlock(choice);
  const [element] = target;
  const subscript = term.counts.get(element);
  const multiply = block(atomProduct, { coefficient: term.coefficient, subscript, element, total: term.coefficient * subscript });
  return attemptFeedback(choice, multiply, [], source('chemistry.atom-count', '从符号读出原子个数'));
}

function atomAttemptSteps(text) {
  const reads = [...writtenTally.flatMap(pattern => [...text.matchAll(pattern)]), ...text.matchAll(tallyBothSides)]
    .sort((a, b) => a.index - b.index);
  const options = new Map();
  for (const { groups } of reads) {
    const amount = Number(groups.amount);
    const sides = !groups.side ? ['left', 'right'] : [/^(?:left|reactants?|izquierda|左|왼)/iu.test(groups.side) ? 'left' : 'right'];
    for (const side of sides) {
      if (options.has(side) && options.get(side) !== amount) return null;
      options.set(side, amount);
    }
  }
  return [...options].map(([side, amount]) => ({ side, amount }));
}


const narratedSide = "(?<side>(?:each|both)\\s+(?:of\\s+(?:the\\s+)?)?(?:two\\s+)?sides?|(?:left|right)(?:[- ](?:hand[- ]?)?sides?)?|reactants?(?:'|’)?(?:\\s+side)?|products?(?:'|’)?(?:\\s+side)?|ambos lados|izquierda|derecha|reactivos|productos|左右|两侧|兩側|左[侧側边邊]|右[侧側边邊]|反[应應]物|生成物|両側|左辺|右辺|양쪽|왼쪽|오른쪽)";
const aliasSide = value => /^(?:each|both|ambos)|左右|两侧|兩側|両側|양쪽/iu.test(value) ? ['left', 'right']
  : /^(?:left|reactant|izquierda|reactivos|左|反[应應]物|왼쪽)/iu.test(value) ? ['left'] : ['right'];
const tallyAmount = '(?<total>' + spokenCountToken + ')(?![\\p{Script=Latin}\\d/+%-]|[.,](?=[.,\\d]))';
const tallyLead = "(?:(?:i|we|we've|i've|i’m|i'm)\\s+)?(?:count(?:ed|ing)?|get|got|have|has|had|see|saw|found|read|wrote|calculated|worked out|ended up with|am getting|is giving|gives?|adds up to|comes to|is|are|was|were|shows?|[数數]|有|是|数えた|있\\S*)";
const boundedGlyph = value => '(?<![\\p{Script=Latin}\\d])(?:' + value + ')(?![\\p{Script=Latin}\\d])';

function atomWords(symbol) {
  const parts = [symbol];
  for (const dictionary of [atomNames, atomLanguage]) {
    if (dictionary[symbol]) parts.push(dictionary[symbol].source);
  }
  return '(?:' + parts.join('|') + ')';
}

function describesAtomWork(text, species) {
  if (!species?.length) return false;
  const refersToSide = namesSide.test(text) || /\b(?:each|both|one|either) (?:of the )?sides?\b/iu.test(text);
  const number = new RegExp('(?<![\\p{Script=Latin}])' + spokenCountToken + '(?![\\p{Script=Latin}])', 'iu').test(text);
  const target = columnCounts(species).some(({ element }) => new RegExp(boundedGlyph(atomWords(element)), 'iu').test(text));
  const explicitEquation = /\b(?:side|count|sum|total) of (?:the|this|that|my) (?:checked |current )?(?:reaction|equation)\b/iu.test(text);
  return number && (target && (countWork.test(text) || refersToSide) || explicitEquation && refersToSide);
}

function narratedAtomSteps(text, tally) {
  const readings = [];
  const notSameClaim = /\b(?:another|different|next|new) (?:equation|reaction|pair)|\b(?:suppose|if|never|not|no|rather|instead|except|or)\b|并非|並非|ではなく/iu;
  const add = (element, total, sides, position) => {
    const amount = readSpokenCount(total);
    if (!Number.isInteger(amount)) return;
    for (const side of sides) readings.push({ element, side, amount, position });
  };
  const mentioned = [];
  const sideHits = [...text.matchAll(new RegExp(boundedGlyph(narratedSide), 'giu'))];
  for (const { element } of tally) {
    const target = boundedGlyph(atomWords(element));
    const quantity = '(?:' + tallyAmount + '\\s*(?:[个個颗顆粒枚]\\s*)?(?:(?:(?:atoms?|[aá]tomos?)\\s+(?:of|de)|for)\\s+)?' + target +
      '(?:\\s*(?:atoms?|原子|元素|[aá]tomos?))?|'
      + target + '(?:\\s+(?:atoms?|count|total)|(?:原子|元素))?\\s*(?:=|:|was|is|comes to|adds up to)\\s*' +
      tallyAmount.replace('<total>', '<reversed>') + ')';
    const quantityHits = [...text.matchAll(new RegExp(quantity, 'giu'))];
    const patterns = [
      new RegExp(quantity + '\\s*(?:(?:in total|in all)\\s+)?(?:(?:on|in|for|en|at)\\s+(?:the\\s+)?)?' + boundedGlyph(narratedSide), 'giu'),
      new RegExp(boundedGlyph(narratedSide) + '\\s*(?:(?:of (?:the|this|that) (?:reaction|equation)|side)\\s*)?[,＝=:]?\\s*(?:' +
        tallyLead + '\\s*(?:only|just|exactly|supposedly)?\\s*|(?:我|算|数|數|得到|算出|数出|數出|以为|以為|一共|只有|共有|共|有|是|了|成|为|為|写|寫|了){1,8})?' + quantity, 'giu'),
    ];
    for (const pattern of patterns) for (const hit of text.matchAll(pattern)) {
      add(element, hit.groups.total ?? hit.groups.reversed, aliasSide(hit.groups.side), hit.index);
    }
    if (quantityHits.length) mentioned.push({ element, hits: quantityHits });
  }
  // Allow a common side only when it is the sole explicit side and all
  // quantities clearly belong to the same clause.
  if (sideHits.length === 1 && !notSameClaim.test(text) && !/[.!?;。！？；](?=\s+\p{L})/u.test(text)) {
    const [side] = sideHits;
    for (const { element, hits } of mentioned) for (const hit of hits) {
      add(element, hit.groups.total ?? hit.groups.reversed, aliasSide(side.groups.side), hit.index);
    }
  }
  // Ellipsis ('O: 4 on the left and 3 on the right') is checked only when
  // exactly one element can own the unlabelled numbers.
  const named = tally.filter(({ element }) => new RegExp(boundedGlyph(atomWords(element)), 'iu').test(text));
  if (named.length === 1) {
    const plain = atomAttemptSteps(text);
    if (!plain) return { conflict: true };
    for (const { side, amount } of plain) readings.push({ element: named[0].element, side, amount, position: text.length });
  }
  const steps = new Map();
  for (const read of readings.sort((a, b) => a.position - b.position)) {
    const key = read.element + ':' + read.side;
    if (steps.has(key) && steps.get(key).amount !== read.amount) return { conflict: true };
    if (!steps.has(key)) steps.set(key, read);
  }
  return { steps: [...steps.values()], unbound: mentioned.some(({ element }) => ![...steps.values()].some(step => step.element === element)) };
}


const balanceStepCopy = [
  'At the end of step {step} · {equation}. This is the selected step, not a change to the checked equation.',
  'Al final del paso {step} · {equation}. Es el paso seleccionado; la ecuación comprobada no cambia.',
  '第 {step} 步结束时 · {equation}。这只是所选步骤，已核方程不变。',
  '第 {step} 步結束時 · {equation}。這只是所選步驟，已核方程不變。',
  'ステップ {step} の終了時 · {equation}。選んだ手順の表示で、確認した式は変わりません。',
  '{step}단계가 끝날 때 · {equation}. 선택한 단계의 표시이며 확인한 반응식은 그대로예요.',
];

const stepCountSource = /(?:[ ,]+)(?:from|in|on|at) (?:(?:this|the (?:current|selected|displayed|shown)) (?:(?:teaching|calculation) )?(?:step|stage|frame)|(?:step|stage) (?<step>\d+))(?=(?: come from)?$)/iu;
const countDerivation = /^(?:where (?:did|do|does)|how (?:did|do|does)) (?:the )?(?<name>[a-z]+) (?:atom )?(?:counts?|tall(?:y|ies)|totals?) come from$/iu;

export function readBalanceStep(frame, text) {
  const species = cleanPrior(frame.to);
  if (!species) return { ...clarifyBlock(block(needAtomTarget)), preservePlan: true };
  const query = clearQuestionLead(chemicalNotation(text)).replace(/[.?!。！？]+$/u, '');
  const qualifier = stepCountSource.exec(query);
  if (!qualifier || qualifier.groups.step && Number(qualifier.groups.step) !== frame.number) return unavailableCountSource();
  const remainder = query.slice(0, qualifier.index) + query.slice(qualifier.index + qualifier[0].length);
  const parsed = readAdmittedCountQuery(remainder);
  const explainedName = countDerivation.exec(remainder)?.groups.name;
  if (!explainedName && (!parsed?.configured || parsed.label)) return unavailableCountSource();
  const tally = columnCounts(species);
  const named = explainedName ? [identifyElement(explainedName)] : parsed.target?.elements?.map(({ symbol }) => symbol) ?? [];
  if (named.some(symbol => !tally.some(row => row.element === symbol))) return { ...clarifyBlock(block(needAtomTarget)), preservePlan: true };
  const affected = new Set(species.filter(({ formula }) => frame.changes?.some(change => change.formula === formula))
    .flatMap(({ counts }) => [...counts.keys()]));
  const symbols = named.length ? named : affected.size ? [...affected] : tally.map(row => row.element);
  const displayed = symbols.slice(0, 4).map(symbol => block(atomDetailCopy, requestedAtomDetail('', species, tally, symbol)));
  const atStep = block(balanceStepCopy, { step: frame.number, equation: showEquation(species) });
  return verifiedBlocks(atStep, atStep, [...displayed, block(atomAttemptCopy.step)], {
    retainStudy: true, preservePlan: true, doNotRank: true, sources: [source('chemistry.balance', '读取所选步骤的计数，并保留整条已核方程')],
  });
}

const matchingTally = [
  'The stated totals match those sides of the equation. Multiply each coefficient by the atoms in one particle, then add the parts on each side.',
  'Los totales indicados coinciden. Multiplica el coeficiente por los átomos de una partícula y suma los aportes de cada lado.',
  '你报出的总数与对应一侧相符。用系数乘每个粒子中的原子数，再把同侧各项相加。',
  '你報出的總數與對應一側相符。用係數乘每個粒子中的原子數，再把同側各項相加。',
  '示した合計は該当する辺と合っています。係数に粒子一つの原子数を掛け、同じ辺の結果を足します。',
  '적은 합계는 해당 변과 일치해요. 계수에 입자 하나의 원자 수를 곱하고 같은 쪽끼리 더하세요.',
];
const bindReportedTally = [
  'Which total did you count for {elements}, and on which side? The checked equation has not changed.',
  '¿Qué total obtuviste para {elements}, y en qué lado? La ecuación comprobada no cambió.',
  '你在左侧或右侧数得多少个 {elements} 原子？已核对的方程式不变。',
  '你在左側或右側數得多少個 {elements} 原子？已核對的方程式不變。',
  '{elements} の合計は何個で、どちらの辺ですか。確認した式は変わっていません。',
  '{elements}의 합계는 몇 개이고 어느 쪽인가요? 확인한 식은 그대로예요.',
];

function checkAtomAttempt(attempt, selectedBoard) {
  let species = cleanPrior(selectedBoard);
  if (!species) return clarifyBlock(block(atomAttemptCopy.choose));
  const recorded = columnCounts(species);
  const choose = block(atomAttemptCopy.element, { elements: recorded.map(({ element }) => element).join(' / ') });
  if (attempt.unclear || ambiguousTally.test(attempt.claim) || incompleteSceneNumber(attempt.claim)) return clarifyBlock(choose);
  const coefficients = [...attempt.claim.matchAll(coefficientAttempt)];
  let preface, draft = false, affected;
  if (coefficients.length || mentionsCoefficientAttempt.test(attempt.body)) {
    const proposed = coefficients[0]?.groups;
    const candidates = proposed ? species.filter(({ formula }) => formula === proposed.formula) : [];
    if (coefficients.length !== 1 || (attempt.claim.match(coefficientLabels) ?? []).length !== 1 ||
        candidates.length !== 1 || !within(Number(proposed?.amount), 1, 24)) {
      return clarify(WHOLE_COEFFICIENT);
    }
    const [term] = candidates;
    affected = term;
    const used = Number(proposed.amount);
    if (selectedBoard.locked?.includes(term.formula) && used !== term.coefficient) {
      return attemptFeedback(choose, block(atomAttemptCopy.fixed,
        { formula: formatFormula(term.formula), saved: term.coefficient, used }), [],
        source('chemistry.balance', '按已核对的系数检查原子数'));
    }
    draft = true;
    preface = block(atomAttemptCopy.proposal, { formula: formatFormula(term.formula), saved: term.coefficient, used });
    species = species.map(item => item === term ? { ...term, coefficient: used } : item);
  }
  const tally = columnCounts(species);
  const direct = [...attempt.claim.matchAll(/(?<![A-Za-z])([A-Z][a-z]?)\s*(?:atoms?\b|原子|원자|\bon\s|\bin\s)/gu)]
    .map(match => match[1]);
  const shorthand = terseTally.exec(attempt.claim)?.[1];
  const names = Object.keys(atomNames).filter(symbol => atomNames[symbol].test(attempt.claim) || atomLanguage[symbol]?.test(attempt.claim));
  const choices = new Set([...direct, ...names, ...(shorthand ? [shorthand] : [])]);
  const terms = formulasMentioned(species, attempt.body);
  const narrated = narratedAtomSteps(attempt.claim, tally);
  if (narrated.conflict) return { ...clarifyBlock(choose), preservePlan: true };
  for (const { element } of narrated.steps) choices.add(element);
  // Use each stated element and side, not a guess from the turn's keywords.
  // The saved tally is derived from the checked species, including coefficients.
  if (!draft && narrated.steps.length && choices.size > 1) {
    const unverified = [...choices].filter(element => !tally.some(row => row.element === element));
    if (unverified.length) return clarifyBlock(block(missingElementCopy, { name: unverified[0] }));
    const wrong = narrated.steps.find(step => step.amount !== tally.find(row => row.element === step.element)[step.side]);
    const elements = [...new Set(narrated.steps.map(step => step.element))];
    if (!wrong && (narrated.unbound || choices.size !== elements.length)) {
      return { ...clarifyBlock(block(bindReportedTally, { elements: [...choices].filter(symbol => !elements.includes(symbol)).join(' / ') ||
        [...choices].join(' / ') })), preservePlan: true };
    }
    const facts = elements.slice(0, 4).map(element => block(atomDetailCopy, requestedAtomDetail('', species, tally, element)));
    const diagnosis = wrong ? block(atomAttemptCopy.mismatch.map((line, i) => line.replace('{side}', sidesCopy[wrong.side][i])),
      { given: wrong.amount, actual: tally.find(row => row.element === wrong.element)[wrong.side], symbol: wrong.element }) : block(matchingTally);
    return attemptFeedback(choose, diagnosis, facts, source('chemistry.balance', '按叙述指定的原子和方向检查系数及下标'));
  }
  if (!choices.size) {
    for (const term of terms.length ? terms : affected ? [affected] : []) {
      if (term.counts.size === 1) choices.add(term.counts.keys().next().value);
    }
  }
  if (choices.size !== 1) return clarifyBlock(choose);
  const [symbol] = choices;
  const total = tally.find(row => row.element === symbol);
  if (!total) return clarifyBlock(block(missingElementCopy, { name: symbol }));
  const steps = narrated.steps.filter(step => step.element === symbol);
  if (!steps.length) steps.push(...(atomAttemptSteps(attempt.claim) ?? []));
  if (!steps) return clarifyBlock(choose);
  const incorrect = steps.find(step => step.amount !== total[step.side]);
  const detail = block(atomDetailCopy, requestedAtomDetail('', species, tally, symbol));
  const term = terms.length === 1 && terms[0].counts.has(symbol) ? terms[0] : undefined;
  const perTerm = term && subscriptThought.test(attempt.body) ? block(atomAttemptCopy.perTerm, {
    formula: formatFormula(term.formula), per: term.counts.get(symbol), coeff: term.coefficient,
    actual: term.counts.get(symbol) * term.coefficient, symbol,
  }) : null;
  const next = block(atomAttemptCopy.step);
  let diagnosis;
  if (incorrect) diagnosis = block(atomAttemptCopy.mismatch.map((line, i) => line.replace('{side}', sidesCopy[incorrect.side][i])),
    { given: incorrect.amount, actual: total[incorrect.side], symbol });
  else if (draft && total.left !== total.right) diagnosis = block(atomAttemptCopy.compare, { symbol });
  else if (perTerm) diagnosis = perTerm;
  else if (steps.length) diagnosis = block(matchingTally);
  else if (draft && preface || subscriptThought.test(attempt.body)) diagnosis = next;
  else return { ...clarifyBlock(block(bindReportedTally, { elements: symbol })), preservePlan: true };
  const facts = [preface, perTerm !== diagnosis && perTerm, detail, diagnosis !== next && next].filter(Boolean);
  return attemptFeedback(block(atomAttemptCopy.choose), diagnosis, facts, source('chemistry.balance', '按已核对的系数检查原子数'));
}
export function deriveChemistry({ topicId, text, priorScene, priorContext, settings, intent }) {
  const normalized = chemicalNotation(text);
  const numericRead = topicId === 'balance' && isAtomCountRead(normalized) && !compareCue.test(normalized) &&
    normalized.search(coefficientEditIntent) < 0 && sameScale(normalized) === undefined && !isCoefficientConstraint(normalized);
  if (intent?.type === 'balance-equation-view') {
    const historical = intent.reference === 'original';
    const board = historical ? originalBalanceFor(priorContext, intent.sourceText, settings) : priorScene;
    const terms = cleanPrior(board);
    if (!terms) return unavailableCountSource();
    return verifiedBlocks(block(originalCounts.hint), block(historical ? originalEquationCopy : boardViewCopy),
      [block(Array(6).fill(showEquation(terms)))], {
        retainStudy: true, preservePlan: true, doNotRank: true,
        sources: [source('chemistry.balance', '读取指定版本的已记录方程')],
      });
  }
  if (intent?.type === 'balance-count-prompt') return {
    ...clarifyBlock(block(intent.copy, intent.values)), preservePlan: true,
    balanceCountTarget: intent.target, balanceSourceBlocked: intent.unresolvedSource,
  };
  if (intent?.type === 'balance-scoped-count') return scopedAtomCount(intent, priorScene, priorContext, settings);
  if (numericRead && !['balance-trial', LEARNING_ATTEMPT].includes(intent?.type)) {
    // Pure skill integrations can pass an already admitted board directly
    // (the harness issues a tagged intent instead). Still require a full read.
    if (!intent && cleanPrior(priorScene) &&
        /^(?:without changing|without editing) (?:the )?(?:equation|reaction)[,;.:]/iu.test(normalized)) {
      const read = readAdmittedCountQuery(normalized);
      if (read?.side && !read.reference && read.target?.elements?.every(({ symbol }) => symbol)) {
        const answer = scopedAtomCount({ reference: 'current', query: read.query, side: read.side,
          target: read.target, elements: read.target.elements.map(({ symbol }) => symbol), detailed: true }, priorScene, priorContext, settings);
        if (answer?.support === 'supported') {
          return { ...answer, scene: priorScene, context: priorContext, facts: [answer.explanation, ...answer.facts] };
        }
        return answer;
      }
    }
    return unavailableCountSource();
  }
  if (!normalized.includes('→') && topicId === 'balance' && chemistrySourceRead(normalized)) {
    const selectedSource = balanceCountSource(normalized);
    if (selectedSource === 'unavailable-source') return unavailableCountSource();
    if (selectedSource === 'ambiguous' || selectedSource === 'unresolved-history') {
      return { ...clarifyBlock(block(chooseBalance)), preservePlan: true };
    }
    if (selectedSource === 'trial' && !intent?.trialWork &&
        !['balance-scoped-count', 'balance-count-prompt', 'balance-trial'].includes(intent?.type)) {
      return { ...clarifyBlock(block(needTrial)), preservePlan: true };
    }
  }
  if (/实验步骤|怎么制取|制备|合成条件|工业生产|做实验|燃烧装置|温度条件|压力条件|反应机理|能量守恒|动量守恒|机械能|电荷守恒|\b(?:synthesi[sz]e|manufacture|experimental procedure|reaction conditions|industrial production)\b/iu.test(normalized)) {
    return unsupported();
  }
  if (amountsOutsideBalance.test(normalized)) {
    return clarifyBlock(block([
      'This local check covers coefficients and atom counts. Reactant quantities, limiting reactants and yield need a separate calculation.',
      'Aquí se comprueban coeficientes y átomos. Para cantidades, reactivo limitante y rendimiento hace falta otro cálculo.',
      '本机可以核对方程式的系数和原子数。反应物用量、限制反应物和产量需另算，这里暂不能核验。',
      '本機可核對係數和原子數。反應物用量、限量試劑和產量須另算，目前無法核驗。',
      '端末内では係数と原子の数を確認できます。反応物の量、限界反応物、収量は別に計算してください。',
      '기기에서 계수와 원자 수를 확인할 수 있어요. 반응물의 양, 한계 반응물, 수율은 따로 계산해야 해요.',
    ]));
  }
  const reported = intent?.type === 'balance-trial' ? intent
    : !intent && topicId === 'balance' ? writtenTrial(text) : null;
  if (reported) {
    const original = !priorScene && reported.sourceText && speciesFor(chemicalNotation(reported.sourceText));
    const fixed = original && fixedCoefficients(chemicalNotation(reported.sourceText), original);
    const current = priorScene ?? (original && fixed !== null ? board(original, fixed) : null);
    if (reported.sourceText && !current) return clarifyBlock(block(equationWorkCopy.choose));
    const result = checkBalanceTrialReply(checkEquationAttempt(reported.trial, current, reported.query), reported);
    return priorScene || reported.sourceText || result.support !== 'supported' ? result
      : { ...result, retainStudy: false };
  }
  if (intent?.type === LEARNING_ATTEMPT) {
    if (intent.atomCount) return checkAtomProduct(intent.attempt, priorContext);
    const past = intent.claimedSource === 'original';
    if (['ambiguous', 'unresolved-history'].includes(intent.claimedSource)) return { ...clarifyBlock(block(chooseBalance)), preservePlan: true };
    if (intent.step && (past || intent.trialWork)) {
      return { ...clarifyBlock(block(chooseBalance)), preservePlan: true };
    }
    const trial = intent.trialWork && intent.trialEquation && speciesFor(chemicalNotation(intent.trialEquation));
    if (intent.trialWork && !trial) return { ...clarifyBlock(block(needTrial)), preservePlan: true };
    const selected = trial ? board(trial, new Map()) : past ? originalBalanceFor(priorContext, intent.sourceText, settings) :
      intent.step?.to ?? priorScene;
    const result = checkAtomAttempt(intent.attempt, selected);
    if (intent.step && result.studyBlocks?.answer) {
      const copy = block(balanceStepCopy, { step: intent.step.number, equation: showEquation(cleanPrior(selected)) });
      return { ...result, explanation: copy.lines[2], facts: [result.explanation, ...result.facts],
        studyBlocks: { ...result.studyBlocks, answer: [copy, ...result.studyBlocks.answer.slice(0, 5)] } };
    }
    return result;
  }
  if (intent?.type === 'balance-source-needed') return clarify(equationClarify);
  const lockedRead = intent?.type === 'balance-reference' && lockedProposal.exec(normalized)?.groups;
  if (lockedRead) {
    const term = priorScene?.species?.find(item => item.formula === lockedRead.formula);
    if (!term || !priorScene.locked?.includes(term.formula) || !within(Number(lockedRead.count), 1, 24)) return clarify(fixedCoefficientHelp);
    const values = { formula: formatFormula(term.formula), saved: term.coefficient, used: lockedRead.count };
    const explain = block(Number(lockedRead.count) === term.coefficient ? specificCoefficientCopy : atomAttemptCopy.fixed,
      { ...values, value: term.coefficient });
    return attemptFeedback(explain, explain, [], source('chemistry.balance', '核对题面固定的系数'));
  }
  if (intent?.type === 'balance-reference' && referencesBalance(normalized, priorScene)) {
    const chosenSource = balanceCountSource(normalized);
    const anchored = { ...priorContext, originalBalance: originalBalanceFor(priorContext, intent.sourceText, settings) };
    if (chosenSource === 'original' && !checkedBalanceTarget(normalized)?.subscripts) {
      return readOriginalBalance(normalized, anchored, anchored.originalBalance);
    }
    const read = checkedBalanceAnswer(normalized, priorScene, anchored);
    if (read) return read;
  }
  if (topicId === 'atom-count' && !normalized.includes('→')) return atomLesson(normalized, priorContext);

  const explicit = normalized.includes('→');
  if (explicit && normalized.indexOf('→') !== normalized.lastIndexOf('→')) return clarify('请一次确认一条完整的左右粒子式。');
  let species = explicit ? speciesFor(normalized) : cleanPrior(priorScene);
  if (explicit && !species) return clarify(equationClarify);
  // An explicitly original reference uses only the admitted original
  // equation, including when there is a later current-board edit.
  const scenarioSource = !explicit && balanceCountSource(normalized) === 'original'
    ? cleanPrior(originalBalanceFor(priorContext, intent?.sourceText, settings)) : species;
  const hypothetical = hypotheticalCoefficients(normalized, scenarioSource);
  if (hypothetical) return hypothetical;
  const subscriptEdit = subscriptBalance.test(normalized);
  if (subscriptEdit) {
    if (!species) return clarify('先写出反应前后的完整粒子式，例如 A2 + B2 → AB3，再区分要改的系数和下标。');
    const targets = [...normalized.matchAll(subscriptTarget)].map(([, literal, possessive]) => possessive ?? literal.replace(/\?$/u, ''));
    if (targets.some((formula) => !species.some((term) => term.formula === formula))) return clarify(equationClarify);
  }
  const coefficientUpdates = readCoefficientChanges(normalized);
  if (!coefficientUpdates) return clarify(coefficientClarify);
  const scale = sameScale(normalized);
  const alternatives = !explicit && equationReference.test(normalized) ? [
    ...[...normalized.matchAll(substitution)].map(([, to]) => ({ to })),
    ...[...normalized.matchAll(replacementWith)].map(([, from, to]) => ({ from, to })),
  ] : [];
  const [alternate] = alternatives;
  if (alternatives.length > 1 || alternate && (!readSpecies(alternate.to, 'product') ||
      alternate.from && !species?.some((term) => term.formula === alternate.from))) {
    return clarify(equationClarify);
  }
  if (!explicit && species && !coefficientUpdates.size && scale === undefined &&
      !alternate && !subscriptEdit && !isCoefficientConstraint(normalized) && !closedWholeBoard(normalized)) {
    if (intent?.type === 'balance-reference' && !isAtomCountRead(normalized)) {
      return { ...clarifyBlock(block(boundQuestionHelp)), preservePlan: true };
    }
    return unavailableCountSource();
  }
  if (!species && (isCoefficientConstraint(normalized) || scale !== undefined || coefficientUpdates.size || /\d|\+|(?:求|帮我|请)配平(?!的规则)/u.test(normalized))) {
    return clarify('先写出反应前后的完整粒子式，例如 A2 + B2 → AB3，再区分要改的系数和下标。');
  }
  if (!species && !reviewedBalanceConcept.test(normalized)) {
    return detectChemistry(normalized) ? clarify('先写出反应前后的完整粒子式，例如 A2 + B2 → AB3，再区分要改的系数和下标。') : unsupported();
  }
  if (!explicit && species && !coefficientUpdates.size && scale === undefined && !checkLanguage.test(normalized) && !detectChemistry(normalized) && !/^(?:再)?数(?:一下|一数)?|前后|差多少/u.test(normalized)) return unsupported();
  species ??= speciesFor('A2 + B2 → AB3');
  const sameEquation = priorScene?.kind === 'balance' && species.length === priorScene.species.length &&
    species.every(item => priorScene.species.some(before => before.formula === item.formula && before.side === item.side));
  const fixed = fixedCoefficients(normalized, species, sameEquation ? priorScene : null);
  if (fixed === null) return clarify(fixedCoefficientHelp);
  const solving = !alternate && (smallestRatio.test(normalized) || solveLanguage.test(normalized) || explicit && !checkLanguage.test(normalized));
  const requestedCheck = !solving || scale !== undefined;
  let current = species.map(item => fixed.has(item.formula) ? { ...item, coefficient: fixed.get(item.formula) } : item);
  if (scale !== undefined) {
    if (coefficientUpdates.size || !within(scale, 0.5, 24) || !current.every((item) =>
      Number.isInteger(item.coefficient * scale) && within(item.coefficient * scale, 1, 24))) {
      return clarify(coefficientClarify);
    }
    current = current.map((item) => ({ ...item, coefficient: item.coefficient * scale }));
  } else if (coefficientUpdates.size) {
    if ([...coefficientUpdates.keys()].some((formula) => !current.some((item) => item.formula === formula))) {
      return clarify(coefficientClarify);
    }
    current = current.map((item) => ({ ...item, coefficient: coefficientUpdates.get(item.formula) ?? item.coefficient }));
  } else if (!requestedCheck) {
    const balanced = balancingCoefficients(current);
    if (!balanced) return clarify('这个式子在本地支持的范围内没有唯一的正整数配平比例，请检查两边粒子。');
    const constrained = satisfyFixedCoefficients(current, balanced, fixed);
    if (!constrained || (smallestRatio.test(normalized) && constrained.some((value, index) => value !== balanced[index]))) {
      return clarify(fixedCoefficientConflict);
    }
    current = current.map((item, index) => ({ ...item, coefficient: constrained[index] }));
  }
  if (current.some(({ formula, coefficient }) => fixed.has(formula) && coefficient !== fixed.get(formula))) {
    return clarify(fixedCoefficientHelp);
  }
  const tally = columnCounts(current);
  const advanced = species.length === 4;
  const finishedSolving = !requestedCheck && !coefficientUpdates.size;
  const detail = requestedAtomDetail(normalized, current, tally);
  const differentSpecies = alternate && (alternate.from ? alternate.from !== alternate.to :
    !current.some((item) => item.formula === alternate.to));

  const balanced = tally.every(({ left, right }) => left === right);
  const facts = [
    showEquation(current) + (balanced ? '，每种原子的总数前后相同。' : '，仍有原子种类的总数不同。'),
    ...tally.map(({ element, left, right }) => `${element} 原子：左侧 ${left} 个，右侧 ${right} 个。`),
    ...(detail ? [block(atomDetailCopy, detail).lines[2]] : advanced && finishedSolving ? [balanceRelations(species, tally)] : []),
    ...(subscriptEdit ? ['下标描述一个粒子的组成，改下标会改变粒子。要配平这条反应，保留原化学式，只改它们前面的系数。'] : []),
    ...(differentSpecies ? [`${formatFormula(alternate.to)} 会改变原反应采用的粒子。保持原化学式，只改它们前面的系数来配平。`] : []),
    ...(scale > 1 && balanced ? ['两侧各类原子的总数同倍增加，方程式仍旧守恒。最小系数可约去共同因数。'] : []),
  ];
  return supported({
    facts, scene: board(current, fixed),
    hint: fixed.size ? '先保持题目指定的系数，再检查两侧每种原子能否同时守恒。'
      : advanced
      ? '先给四项的前置系数各取一个名字，逐种列出前后相等的守恒关系，再找能同时满足它们的最小整数比例。'
      : '选一种原子，逐边计算「下标×系数」后相加。只改该粒子的前置系数，再看其他原子会不会跟着变化。',
    explanation: fixed.size || isFoundation(settings)
      ? captions.balance
      : '配平给出最小的正整数计量比。逐种元素核对反应前后的原子总数，保持粒子式的下标不变。',
    sources: [source('chemistry.balance', '每种原子的计数与最小正整数配平')],
    context: { balanceTerms: species.length, balanceSignature: balanceSignature(species),
      originalBalance: sameEquation ? originalBalanceFor(priorContext, intent?.sourceText, settings) : board(current, fixed) },
  });
}

function balanceRelations(species, tally) {
  const entries = species.map((term, index) => ({ ...term, coefficientName: 'abcd'[index] }));
  const column = (element, side) => entries.filter((term) => term.side === side && term.counts.has(element)).map((term) => {
    const count = term.counts.get(element);
    return (count === 1 ? '' : count) + term.coefficientName;
  }).join(' + ') || '0';
  const relations = tally.map(({ element }) => `${element}：${column(element, 'reactant')} = ${column(element, 'product')}`);
  return `从左到右设系数为 a、b、c、d。守恒关系是 ${relations.join('；')}。`;
}

function balanceSignature(species) {
  return ['reactant', 'product'].map((side) => species.filter((term) => term.side === side)
    .map(({ formula }) => formula).sort().join('+')).join('→');
}

function symbol(name, count) {
  return name + (count === 1 ? '' : count);
}

function practiceEquations(advanced) {
  const candidates = [];
  const aCounts = advanced ? [2, 3, 4] : [1, 2, 3, 4, 5, 6];
  const bCounts = advanced ? [1, 2, 3] : [1, 2, 3, 4, 5, 6, 7];
  for (const a of aCounts) {
    for (const b of bCounts) {
      if (advanced) {
        for (const endB of [1, 2, 3]) {
          const species = speciesFor(`${symbol('A', a)}B + ${symbol('B', b)}D → A${symbol('B', endB)} + D2`);
          const solution = balancingCoefficients(species);
          if (solution) candidates.push({ key: `four-${a}-${b}-${endB}`, species, solution });
        }
      } else {
        const formula = symbol('A', a) + symbol('B', b);
        const species = speciesFor(`A2 + B2 → ${formula}`);
        candidates.push({ key: formula, species, solution: balancingCoefficients(species) });
      }
    }
  }
  return candidates;
}

const threeTerms = practiceEquations(false);
const fourTerms = practiceEquations(true);

export function practiceChemistry(topicId, random, { settings, priorContext } = {}) {
  if (topicId === 'atom-count') {
    const count = random(2, 8);
    const a = random(1, 4);
    const b = random(2, 7);
    const formula = symbol('A', a) + symbol('B', b);
    return numericPractice(`${count}-${formula}`,
      `桌面上有 ${count} 个同样的抽象粒子 ${formatFormula(formula)}。其中合计有几个 B 原子？`,
      count * b, `每个粒子有 ${b} 个 B 原子，粒子有 ${count} 个，把两者相乘。`, { units: ['个'] });
  }
  const advanced = priorContext?.balanceTerms === 4 || !priorContext && settings?.grade >= 9;
  const pool = (advanced ? fourTerms : threeTerms).filter(({ species }) => balanceSignature(species) !== priorContext?.balanceSignature);
  const { key, species, solution } = pool[random(0, pool.length - 1)];
  const equation = showEquation(species);
  return {
    key, prompt: `只改前面的系数，配平抽象粒子式 ${equation}。从左到右填${advanced ? '四' : '三'}个最小正整数，用空格隔开。`,
    answer: solution.join(' '), explanation: `逐种原子令左右两边计数相同，得到比例 ${solution.join('、')}；用这一组系数再核对两侧原子。`,
    grading: { kind: 'integers', values: solution },
  };
}
