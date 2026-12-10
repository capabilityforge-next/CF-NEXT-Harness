import { chartSourceChoices, pendingQuantitativeSource, quantitativeScope } from './quantitative-source.mjs';
import {
  choicePractice, clarify, isFoundation, NUMBER, numericPractice, parseNumber, showNumber,
  skill, source, supported, topic, unsupported, within,
} from './common.mjs';
import { readMeasurementTable, refersToReadings } from './science-readings.mjs';
import { inferenceInterest, scienceInference } from './science-inference.mjs';
import { notebookInterest, notebookLesson } from './science-notebook.mjs';
import { measurementInterest, measurementLesson } from './science-measurements.mjs';
import { attemptFeedback, block, clarifyBlock, verifiedBlocks } from '../i18n/lesson-blocks.mjs';
import { LEARNING_ATTEMPT, learnerAttempt, startsFreshMaterial } from './learner-attempt.mjs';
import { germinationLesson } from './germination-design.mjs';

const topics = [
  topic('evidence', '用数据说话', '看出图表实际说明什么，以及还不能下什么结论。', '豆苗实验记录。数据：A=4，B=7，C=5。哪组的记录最大？这些数据能当什么证据？'),
  topic('variables', '控制变量', '区分改变的条件、测量的结果和其他要保持相同的条件。', '想比较光照时间对豆苗生长的影响，应怎样控制变量？'),
  topic('genetics', '豌豆花色的概率', '在简化的单基因模型里，读四格图并解释概率。', '在豌豆花色的简化模型中，Bb × Bb 会得到怎样的花色概率？'),
];

export const science = skill('science', '科学', '实验、证据与简化模型', '控制变量与公平比较、数据读图，以及简化的豌豆花色概率', topics,
  ['evidence', 'genetics'], ['evidence-chart', 'variable-check', 'pea-probability']);

const plantExample = {
  labels: ['3 h', '6 h', '9 h'],
  values: [1.8, 3.1, 3.6],
  unit: 'cm',
};
const causalQuestion = /(?:证明|證明|证实|證實|判定|能(?:否|够|夠)?(?:说明|說明|确定|確定))[^。.!?]{0,75}(?:原因|因果|造成|导致|導致|引起)|\b(?:prove|establish|show|infer|conclude)\b[^.!?]{0,90}\b(?:causes?|caused|causal|led to|because of)\b/iu;
const peaVocabulary = /\b(?:pea (?:flower|trait)s?|offspring|phenotypes?|genotypes?|alleles?|Mendelian|Punnett|white[- ]flowered|purple[- ]flowered)\b/iu;
const plantGrowth = /\b(?:seedlings?|plants?|beans?)\b/iu;
const lightTreatment = /\b(?:sunlight|light (?:intensity|exposure|levels?|conditions?)|light|lighting)\b/iu;
const compareControls = /\b(?:fair (?:test|experiment|comparison)|which variables?|(?:what|which)[^.!?]{0,55}(?:keep|kept|stays?|hold|held) (?:the same|constant)|design (?:a|an|the) (?:fair )?experiment|compare|comparisons?)\b/iu;
const crossPattern = /(?<![A-Za-z])([A-Za-z]{2})\s*(?:×|\*|\bx\b|和|与|crossed with)\s*([A-Za-z]{2})(?![A-Za-z])/iu;

export function detectScience(text) {
  if (notebookInterest(text) || measurementInterest(text) || inferenceInterest(text)) return 'evidence';
  if (experimentCue.test(text) || paperDrop.test(text) || towelTrialCue.test(text) || rampRelease.test(text) || /\b(?:which variable is changed|factor to keep constant|(?:hold|keep) constant|wing widths?|fair (?:test|comparison))\b/iu.test(text)) return 'variables';
  if (plantGrowth.test(text) && lightTreatment.test(text) && compareControls.test(text)) return 'variables';
  if (/豌豆.*花色|单基因|隐性|显性|孟德尔|配子|基因型|四格|紫花|白花/iu.test(text) || peaVocabulary.test(text) || crossPattern.test(text) || namedParents.test(text) || identicalParents.test(text) || text.search(parentEdit) >= 0) return 'genetics';
  if (/控制变量|对照组|自变量|因变量|公平比较|实验设计|(?:水温.*(?:食盐|溶解)|食盐.*水温)|control variable|fair test/iu.test(text)) return 'variables';
  if (/证据|样本|读图/iu.test(text) || refersToReadings(text) || causalQuestion.test(text)) return 'evidence';
  return null;
}

function countFacts(labels, values, unit) {
  const maximum = Math.max(...values);
  const minimum = Math.min(...values);
  const showLabels = (value) => labels.filter((_, index) => values[index] === value).join('、');
  const suffix = unit ? ' ' + unit : '';
  if (maximum === minimum) return [`各组记录相同，都是 ${showNumber(maximum)}${suffix}。`];
  return [
    `${showLabels(maximum)}的观察值最大，为 ${showNumber(maximum)}${suffix}。`,
    `${showLabels(minimum)}的观察值最小，为 ${showNumber(minimum)}${suffix}。最大值和最小值相差 ${showNumber(maximum - minimum)}${suffix}。`,
  ];
}

const chartEvidence = source('science.evidence', '从同单位记录比较数值');
const differenceCopy = [
  'Difference between the recorded values · {high} − {low} = {delta}{unit}.',
  'Diferencia entre los valores registrados · {high} − {low} = {delta}{unit}.',
  '两项实测值之差 · {high} − {low} = {delta}{unit}。',
  '兩項實測值之差 · {high} − {low} = {delta}{unit}。',
  '記録値の差 · {high} − {low} = {delta}{unit}。',
  '기록값 차이 · {high} − {low} = {delta}{unit}.',
];
const barOrderCopy = [
  'The bar order follows the table. Compare the measured values on the same scale: {readings}.',
  'El orden de las barras sigue la tabla. Compara en la misma escala: {readings}.',
  '柱子的顺序来自表格。按同一刻度比较实测数：{readings}。',
  '長條的順序來自表格。按同一刻度比較實測數：{readings}。',
  '棒の順番は表に従っています。同じ目盛りで記録値を比較しましょう。{readings}',
  '막대 순서는 표를 따라요. 같은 눈금으로 기록값을 비교하세요. {readings}',
];
const differenceQuery = /^(?:what (?:is|was) (?:the )?|(?:show|calculate|find) (?:the )?)difference between (?:the )?(?:two )?(?:recorded |measured )?(?:values|readings)[.?!\s]*$/iu;
const barOrderClaim = /\b(?:bar|bars|columns?)\b.{0,58}\b(?:first|last|left|right|order|appeared?|appears?|shown)\b/iu;

function canReadSmallChart(scene) {
  return scene?.kind === 'evidence' && scene.values.length === 2 && scene.unit !== '%';
}

const sourceMetric = /(?:\b(?:rates?|counts?|values?|proportions?|percentages?|difference|readings?|numbers?|higher|lower|more|larger|plot|chart|data|figures?|observations?|groups?|fractions?|denominators?|numerators?)\b|次[数數]|比例|百[分份]|发芽率|發芽率|数据|數據|记录|紀錄|哪(?:组|組)|图表|圖表|どちら|비율|tasa|recuento)/iu;
const currentChartSelection = /^(?:(?:use |using |on |from )?(?:the )?(?:current|saved|recorded|observed|displayed|shown) (?:chart|graph|data|table)|(?:请|請)?(?:用|按)?(?:当前|當前|目前|已保存的?)\s*(?:图表|圖表|图|圖|数据|數據)|gr[aá]fica actual|現在のグラフ|현재 그래프)[.!?。！？\s]*$/iu;
const chartSourceSelected = [
  'I’ll use the current chart. What count, rate, or comparison do you want to check?',
  'Usaré la gráfica actual. ¿Qué recuento, tasa o comparación quieres revisar?',
  '接下来用当前图表。你要核对哪个数量、比例或比较结果？',
  '接下來用目前圖表。你要核對哪個數量、比例或比較結果？',
  '現在のグラフを使います。確認したい件数や割合、比較を教えてください。',
  '현재 그래프를 사용할게요. 확인하려는 개수나 비율, 비교를 알려 주세요.',
];

function typedEvidence(text) {
  return /^(?:(?:new|actual|corrected) )?(?:observations?|data(?:set)?|measurements?|records?|recount)\s*[:：]|^(?:新(?:的)?|实测|實測)?(?:记录|紀錄|数据|數據|测量|測量)\s*[:：]/iu.test(text) && /\d/u.test(text);
}
export function scienceSourceIntent(text, scene, session, context = session?.context) {
  if (scene?.kind !== 'evidence' && (!session || context?.inference?.type !== 'rates') || startsFreshMaterial(text) || typedEvidence(text)) return null;
  const waiting = pendingQuantitativeSource(session, 'science');
  if (currentChartSelection.test(text)) return { type: 'science-source-selection', wholeTurn: true };
  const { unavailable, affirmative } = quantitativeScope(text, { domain: 'science', labels: [
    ...(scene?.labels ?? []), ...(context?.inference?.rows?.map(({ name }) => name).filter(Boolean) ?? []),
  ] });
  if (unavailable || waiting && sourceMetric.test(text) && affirmative !== 'current') {
    return { type: 'science-source-unavailable', wholeTurn: true };
  }
  return null;
}

export function scienceChartIntent(text, scene, { work = false } = {}) {
  if (!canReadSmallChart(scene)) return null;
  if (work) {
    const attempt = learnerAttempt(text);
    return attempt?.review && !attempt.unclear && barOrderClaim.test(attempt.body)
      ? { type: LEARNING_ATTEMPT, chart: true, attempt } : null;
  }
  return differenceQuery.test(text) ? { type: 'chart-difference' } : null;
}

function readSmallChart(scene, intent) {
  if (!canReadSmallChart(scene)) return clarifyBlock(block(barOrderCopy, { readings: '' }));
  const [first, second] = scene.values;
  const unit = scene.unit ? ' ' + scene.unit : '';
  const measured = block(barOrderCopy, { readings: scene.labels.map((name, i) => name + ' ' + showNumber(scene.values[i]) + unit).join(' · ') });
  const high = Math.max(first, second), low = Math.min(first, second);
  const difference = block(differenceCopy, { high: showNumber(high), low: showNumber(low), delta: showNumber(high - low), unit });
  if (intent.chart) return attemptFeedback(measured, measured, [difference], chartEvidence);
  return verifiedBlocks(measured, difference, [], {
    retainStudy: true, preservePlan: true, doNotRank: true, sources: [chartEvidence],
  });
}

function existingGroup(name, labels) {
  if (labels.includes(name)) return name;
  const simplify = (label) => label.replace(/^group\s+/iu, '').replace(/\s*(?:组|組)$/u, '');
  const matches = labels.filter((label) => simplify(label) === simplify(name));
  return matches.length === 1 ? matches[0] : null;
}

function evidenceDataset(text, priorScene, asksCause) {
  const { pairs, edits, units, malformed } = readMeasurementTable(text);
  if (malformed) return { clarification: '至少一组数值读不完整。请核对每组的记录，再用小数或整数重写。' };
  if (units.length > 1 || units.some((unit) => unit.length > 16)) return { clarification: '记录中的单位不一致或有缺失。请先统一成同一单位，再补齐各组数值。' };
  const [unitMatch] = units;
  const prior = priorScene?.kind === 'evidence' ? priorScene : null;
  const requestedData = /(?:=|(?:组|类)\s*(?:有|为)\s*\d)|(?:(?:数据|记录)\s*[:：]?\s*[-+]?\d)/u.test(text);
  if (pairs.length && edits.length) return { clarification: '请先写完整的新数据，再单独说明要修改哪一组。' };
  if (edits.length) {
    const resolvedEdits = edits.map(([label, value, unit]) => [prior && existingGroup(label, prior.labels), value, unit]);
    if (!prior || resolvedEdits.some(([label]) => !label) || new Set(resolvedEdits.map(([label]) => label)).size !== edits.length) {
      return { clarification: '请先给出各组原始记录，再用原组名修改。例如「把 B 组改为 7」。' };
    }
    if ((unitMatch && unitMatch !== prior.unit) || edits.some(([, , unit]) => unit && unit !== prior.unit)) {
      return { clarification: '更新一组数时请沿用原图的单位。需要换单位时，请换算并重新提供每组记录。' };
    }
    return { labels: prior.labels, values: prior.values.map((value, index) => {
      const edit = resolvedEdits.find(([label]) => label === prior.labels[index]);
      return edit ? edit[1] : value;
    }), unit: unitMatch ?? prior.unit, original: false };
  }
  if (pairs.length) {
    if (pairs.length < 2 || pairs.length > 8 || new Set(pairs.map(([label]) => label)).size !== pairs.length) {
      return { clarification: '请提供 2 到 8 个名称不同的组与同一单位的数值，例如「A组=4，B组=7」，后面可以加「单位：厘米」。' };
    }
    const inline = pairs.map(([, , valueUnit]) => valueUnit);
    const unit = unitMatch ?? inline.find(Boolean);
    if (unit && inline.some((valueUnit) => valueUnit ? valueUnit !== unit : !unitMatch)) {
      return { clarification: '记录中的单位不一致或有缺失。请先统一成同一单位，再补齐各组数值。' };
    }
    return { labels: pairs.map(([label]) => label), values: pairs.map(([, value]) => value), unit, original: false };
  }
  if (requestedData || /(?:把|将).*(?:改成|改为|设成|设为|变为)|\b(?:change|set|update|revise)\b.*\b(?:record|value|reading|observation)\b/iu.test(text)) {
    return { clarification: '请写清每组对应的一个数值，例如「数据：A组=4，B组=7，C组=5」。缺失的记录不会由本地课包补写。' };
  }
  if (prior && (asksCause || /证据|比较|因果|样本|是否|说明/iu.test(text) || refersToReadings(text))) return { ...prior, original: false };
  if (!asksCause && /(?:什么是|区别|举例|(?:读|看)图|例子|如何读图)|\b(?:what is|explain) (?:scientific |an )?(?:evidence|observation)|\b(?:give|show) (?:me )?(?:an|a simple) example\b/iu.test(text)) {
    return { ...plantExample, original: true };
  }
  return { clarification: '请写清每组对应的一个数值，例如「数据：A组=4，B组=7，C组=5」。缺失的记录不会由本地课包补写。' };
}

function readEvidence(text, priorScene) {
  if (!priorScene && detectScience(text) !== 'evidence') return unsupported();
  const asksCause = causalQuestion.test(text);
  if (priorScene && !asksCause && !/证据|比较|因果|样本|说明|组|值|单位/iu.test(text) && !refersToReadings(text) && !text.includes('=')) return unsupported();
  if (/标准差|显著性|置信区间|回归|双轴|折线拟合|方差|对数|\b(?:variance|standard deviation|regression|confidence interval|significance|logarithm)\b/iu.test(text)) return unsupported();
  const dataset = evidenceDataset(text, priorScene, asksCause);
  if (dataset.clarification) return clarify(dataset.clarification);
  const { labels, values, unit, original } = dataset;
  if (!values.every((value) => within(value, 0, 10_000))) return clarify('这张图只接受 0 到 10,000 之间的有穷数值。请核对负号、小数点或单位。');
  const scene = { kind: 'evidence', labels: [...labels], values: [...values], ...(unit ? { unit } : {}) };
  const facts = countFacts(labels, values, unit);
  if (original) facts.unshift('自编豆苗示例里，各组标签是每天光照时长，数值是一周内的增高量。');
  facts.push(asksCause
    ? '要检验这个因素，可只改变它，保持其他条件和测量方法一致，并用独立样本重复比较。'
    : '这些是这组记录中的差异。要解释原因，还需知道各组如何分配、哪些条件相同，以及差异能否重复观察到。');
  return supported({
    hint: '先看纵轴单位和各组的值。用「记录显示……」完整描述一项可读出的事实。',
    explanation: asksCause
      ? '仅凭这组读数还无法确定原因。不同组别可能还有其他条件同时变化。'
      : '观察写看到或测量到的东西。推断要把观察和可能的解释连起来。只看这张图，无法排除别的条件随组别同时改变。',
    facts, scene, sources: [source('science.evidence', '观察、比较、因果')],
  });
}

const rampRelease = /\b(?:release|starting|drop) height\b[^.!?]*\bramp\b|\bramp\b[^.!?]*\b(?:release|starting|drop) height\b|斜坡.*释放高度|释放高度.*斜坡/iu;

const variableCases = [
  {
    id: 'ramp-release', lessonOnly: true, cue: rampRelease,
    fact: '改变物体在斜坡上的释放高度。保持物体、斜坡表面、释放方式和测量方法相同。释放高度是这次要比较的因素。',
  },
  {
    id: 'ramp-wheels', lessonOnly: true,
    cue: /\b(?:wheels?|wheel types?)\b[^.!?]*\bramp\b|\bramp\b[^.!?]*\bwheels?\b|车轮.*斜坡|斜坡.*车轮/iu,
    fact: '比较不同车轮时可以保持斜坡倾角相同。坡度会改变小车下坡过程，影响试验结果。也可以保持每次起点、路面和车辆载重相同。',
  },
  {
    id: 'glider-wing', cue: /纸飞机|紙飛機|\bpaper (?:airplanes?|planes?|gliders?)\b/iu,
    prompt: '想比较纸飞机翅膀宽度对飞行距离的影响，哪种设计最公平？',
    answer: '只改翼宽，保持纸张、出手方式和起飞高度相同，测量飞行距离。',
    choices: ['只改翼宽，保持纸张、出手方式和起飞高度相同，测量飞行距离。', '换宽翼时也换成更厚的纸。', '其中一架从更高的位置放飞。'],
    fact: '改变翼宽，测量飞行距离。保持纸张类型、出手方式、起飞高度和室内条件一致。出手力度或气流的变化也能影响飞行距离。',
  },
  {
    id: 'salt-temperature', cue: /水温.*(?:食盐|溶解)|(?:食盐|溶解).*水温/iu,
    prompt: '想比较水温对一定量食盐溶解时间的影响，哪一种是公平的实验设计？',
    answer: '保持水量、盐量与搅拌方式一致，只改变水温。',
    choices: ['保持水量、盐量与搅拌方式一致，只改变水温。', '水温较高的一杯用更多水。', '只搅拌较冷的一杯，其余条件相同。'],
    fact: '只改变水温，测量食盐完全溶解的时间。保持水量、盐量、盐的颗粒大小和搅拌方式一致，两杯用同一标准判断何时完全溶解。',
    confounds: [
      { cue: /(?:用)?水量/u, factor: '水量' }, { cue: /(?:食)?盐量/u, factor: '盐量' },
      { cue: /搅拌/u, factor: '搅拌方式' }, { cue: /颗粒/u, factor: '盐粒大小' },
    ],
  },
  {
    id: 'light', cue: /光照|照明|光线/u,
    prompt: '想比较每天光照时间是否影响豆苗一周的增高量，下面哪个设计能较公平地比较？',
    answer: '用同批豆苗，相同土壤和用水，只改变每天光照时长。',
    choices: ['用同批豆苗，相同土壤和用水，只改变每天光照时长。', '同时改变每天光照时长和浇水量。', '只观察光照最多的一株，不记录它开始时的高度。'],
    fact: '改变每天光照时长，记录一周内的增高。保持品种、起始条件、土壤、用水及温度尽量一致。',
  },
  {
    id: 'towel', cue: /纸巾|紙巾|吸水|布料|棉布|\bpaper towels?\b/iu,
    prompt: '想比较两种纸巾吸水的多少，下面哪个设计符合只改变一种条件？',
    answer: '剪成相同大小，用相同水和同样等待时间，只更换纸巾种类。',
    choices: ['剪成相同大小，用相同水和同样等待时间，只更换纸巾种类。', '同时改变纸巾种类和切下的面积。', '给一种纸巾 10 秒，给另一种纸巾 60 秒。'],
    fact: '改变纸巾种类，记录每张吸收的水量。保持纸巾面积、水的条件、浸泡时间与测量方式一样。',
  },
  {
    id: 'ramp', cue: /斜坡|斜面|坡度|滚动|滚下/iu,
    prompt: '想比较斜坡高度对小车滚到坡底所需时间的影响，哪种方法控制了其他条件？',
    answer: '用同一辆小车和同一斜坡表面，在同一位置无推力释放，只改斜坡高度。',
    choices: ['用同一辆小车和同一斜坡表面，在同一位置无推力释放，只改斜坡高度。', '每提高斜坡时也换一辆更轻的小车。', '用不同的计时起点测每次滚下的时间。'],
    fact: '改变斜坡高度，测量同一段滚动的时间。保持小车、表面、沿斜坡的起止位置和释放方式一样。',
  },
  {
    id: 'shade', cue: /遮阳|阴影|地表|阳光/iu,
    prompt: '想比较遮阳是否影响两个盘里的水温变化，哪种方法最公平？',
    answer: '用相同的盘、水量、初始水温及测量时间，只给其中一个盘遮阳。',
    choices: ['用相同的盘、水量、初始水温及测量时间，只给其中一个盘遮阳。', '给遮阳的盘换成更大且有更多水的盘。', '把一个盘放到阳光下、另一个放到冰箱里。'],
    fact: '改变是否遮阳，记录同一段时间内的水温变化。保持容器、水量、初温和测温方法一致。',
  },
];

const experimentCue = /\b(?:plants?|pots?|groups?)\s+[A-Za-z0-9-]+\s+(?:(?:is|was)\s+)?(?:kept at|held at|gets|receives|received|at)\s*[+-]?[\d.]/iu;
const treatment = '(°\\s*[CF]|degrees?\\s+(?:Celsius|Fahrenheit)|(?:hours?|h)\\s+of\\s+light|mL\\s+of\\s+water)';
const observationRow = new RegExp('\\b((?:plant|pot|group)\\s+[A-Za-z0-9-]{1,12})\\s+(?:(?:is|was)\\s+)?(?:kept at|held at|gets|receives|received|at)\\s*('
  + NUMBER + ')\\s*' + treatment + '\\s*(?:,?\\s*and\\s+|,\\s*)(?:its height\\s+)?(?:grows?|grew|gained|increased)(?:\\s+by)?\\s*(' + NUMBER
  + ')\\s*(mm|cm|m|millimet(?:ers?|res?)|centimet(?:ers?|res?)|met(?:ers?|res?))\\b', 'giu');
const experimentFactors = {
  温度: /\btemperature\b/iu,
  光照: /\b(?:light|lighting|hours of light)\b/iu,
  浇水量: /\b(?:water|watering)\b/iu,
  土壤: /\bsoil\b/iu,
  观察时长: /\b(?:duration|week|observation period|time period)\b/iu,
  品种: /\b(?:variety|species|plant type|kind of plant)\b/iu,
  初始高度: /\b(?:starting|initial) (?:height|size)\b/iu,
};
const missingExperiment = '请写清你要改变的条件和要测量的结果。现有示例可比较光照、纸巾、斜坡、遮阳或溶解时的水温。';

function observationUnit(value) {
  if (/^(?:°|degrees?)/iu.test(value)) return /[cC](?:elsius)?$/iu.test(value) ? ['温度', '°C'] : ['温度', '°F'];
  if (/light$/iu.test(value)) return ['光照', 'h'];
  return ['浇水量', 'mL'];
}

function readExperiment(text) {
  const matches = [...text.matchAll(observationRow)];
  if (matches.length !== 2) return null;
  const records = matches.map(([, group, condition, unit, growth, length]) => ({
    group, condition: parseNumber(condition), treatment: observationUnit(unit), growth: parseNumber(growth), length: length.toLowerCase(),
  }));
  const [first, second] = records;
  const [factor, unit] = first.treatment;
  if (second.treatment[0] !== factor || second.treatment[1] !== unit || first.length !== second.length || first.group.toLowerCase() === second.group.toLowerCase() ||
      !records.every((entry) => Number.isFinite(entry.condition) && within(entry.growth, 0, 10_000)) || first.condition === second.condition) return null;
  const sameConditions = [...text.matchAll(/\b(?:same|equal|identical|matched)\s+([^.!?]{1,110})/giu)].map((match) => match[1]).join(' ');
  const controls = Object.entries(experimentFactors).filter(([, cue]) => cue.test(sameConditions)).map(([key]) => key);
  if (controls.includes(factor)) return null;
  return { factor, unit, controls, records };
}

function experimentLesson(text, previous) {
  const hasNewInput = experimentCue.test(text) || text.search(observationRow) >= 0;
  const frame = hasNewInput ? readExperiment(text) : previous;
  if (!frame) return hasNewInput ? clarify(missingExperiment) : null;
  const { factor, unit, controls, records } = frame;
  const [first, second] = records;
  const repeat = /\b(?:repeat|replicate|replication|keep (?:the )?same|keep (?:it )?constant)\b/iu.test(text);
  const changed = !repeat && !hasNewInput && /\b(?:also|too|as well|instead|differ(?:s|ed|ent)?|more|less)\b/iu.test(text)
    ? Object.keys(experimentFactors).find((key) => key !== factor && experimentFactors[key].test(text)) : undefined;
  if (!hasNewInput && !changed && !repeat && !/\b(?:evidence|conclude|comparison|growth|measure|variable|fair|result)\b/iu.test(text)) return null;
  let facts;
  if (changed) {
    facts = [`若${changed}也不同，${factor}和${changed}都随组别改变。这次增高差异无法分开两者的影响。`];
  } else if (repeat) {
    const comparable = [...new Set([...controls, '品种', '初始高度', '观察时长'])].filter((key) => key !== factor);
    facts = [`重复时只改变${factor}。保持${comparable.join('、')}相同。`, '每种条件分配多份独立样本，并用同一方法测量生长。'];
  } else {
    const larger = first.growth > second.growth ? first : second;
    const smaller = larger === first ? second : first;
    facts = [
      `改变的条件是${factor}，测量的是植物增高量。${controls.length ? `题面给出的相同条件有${controls.join('、')}。` : ''}`,
      `${first.group}在 ${showNumber(first.condition)} ${unit} 下增高 ${showNumber(first.growth)} ${first.length}。${second.group}在 ${showNumber(second.condition)} ${unit} 下增高 ${showNumber(second.growth)} ${second.length}。`,
      larger.growth === smaller.growth ? '两项观察记录的增高量相同。'
        : `${larger.group}比${smaller.group}多长 ${showNumber(larger.growth - smaller.growth)} ${larger.length}。`,
      (records.every(({ group }) => /^(?:plant|pot) /iu.test(group)) ? '每个条件只有一个样本记录。' : '') +
        '这两条记录只说明这次比较。要判断结果是否稳定或哪种条件普遍更合适，需要重复测量更多独立样本。',
    ];
  }
  return supported({
    hint: '先找每组唯一改变的条件和记录的结果。比较两个值，再想想一次比较能说明多大范围。',
    explanation: '自变量是实验者主动改变的条件，因变量是测量的结果。控制变量让其他条件尽量相同。对照组给出可解释的比较基准。',
    facts,
    sources: [source('science.variables', '从明确条件和实际记录判断公平比较')],
    context: { experiment: frame },
  });
}

const paperDrop = /\bpaper\s+helicopters?\b|纸直升机|紙直升機/iu;
const bladeGroups = /\b(short(?:er)?|long(?:er)?)\s+(?:and|vs\.?|versus)\s+(short(?:er)?|long(?:er)?)\s+(?:rotor\s+)?blades?\b/iu;
const seconds = 's(?:ec(?:ond)?s?)?\\b';
const fallRecords = new RegExp('\\b(?:average\\s+)?fall times?\\s*(?:of|are|were|=|:)\\s*(' + NUMBER + ')(?:\\s*' + seconds
  + ')?\\s*(?:,\\s*(?:and\\s+)?|\\s+and\\s+)(' + NUMBER + ')\\s*' + seconds, 'iu');
const bladeName = { short: '短叶组', long: '长叶组' };

function bladeDropLesson(text, previous) {
  const newTest = paperDrop.test(text);
  const groups = bladeGroups.exec(text)?.slice(1).map((group) => group.toLowerCase().startsWith('short') ? 'short' : 'long');
  const timeMatch = fallRecords.exec(text);
  const timings = timeMatch?.slice(1).map(parseNumber);
  const anotherTime = timeMatch && new RegExp('^\\s*(?:,\\s*(?:and\\s+)?|and\\s+)(' + NUMBER + ')\\s*' + seconds, 'iu')
    .test(text.slice(timeMatch.index + timeMatch[0].length));
  const canCompare = groups && timings && groups[0] !== groups[1] && timings.every((time) => within(time, 0.01, 600));
  if (newTest && (!canCompare || anotherTime || /\b(?:mixed up|unlabelled|unlabeled|unknown order|not in order|(?:order|labels?|matching|pairing)[^.!?]{0,45}(?:unknown|unclear|uncertain|not given))\b/iu.test(text))) return clarify(missingExperiment);
  const confirmed = newTest ? { groups, timings, sameHeight: /\b(?:the )?same (?:drop |release )?height\b/iu.test(text) } : previous;
  if (!confirmed) return null;
  const [a, b] = confirmed.timings;
  const [groupA, groupB] = confirmed.groups.map((group) => bladeName[group]);
  const paperChanged = !newTest && /\b(?:heavier|lighter|thicker|different)\s+paper\b|\bpaper (?:weight|stock)\b[^.!?]*\b(?:differs?|changes?)\b/iu.test(text);
  const repeat = !newTest && /\b(?:repeat|replicate|what would you control|isolate|keep (?:the )?same)\b/iu.test(text);
  if (!newTest && !paperChanged && !repeat && !/\b(?:blade length|fall times?|results?)\b/iu.test(text)) return null;
  const rows = `按题面顺序，${groupA}平均下落 ${showNumber(a)} s，${groupB}平均下落 ${showNumber(b)} s。`;
  let facts;
  if (paperChanged) {
    facts = ['如果纸张也不同，叶片长度和纸张都会影响比较。两条平均时间仍是观测结果，单凭差异无法分开叶片和纸张的影响。', rows];
  } else if (repeat) {
    facts = ['只改变叶片长度。保持纸张种类、放手高度、放手方式、其余尺寸及测试环境一致。两组都要做独立重复，并用同一方法计时。'];
  } else {
    facts = [
      '改变的是叶片长度，测量的是平均下落时间。' + (confirmed.sameHeight ? '题面给出的放手高度相同。' : ''),
      rows,
      a === b ? '这两组的平均下落时间相同。' : `这次测试里，${a > b ? groupA : groupB}的平均下落时间多 ${showNumber(Math.abs(a - b))} s。`,
      '结果描述的是这次测试。要确认差异是否稳定，需要在相同条件下重复比较。',
    ];
  }
  return supported({
    hint: '找出两组有意改变的条件，再找记录的时间。对照组别顺序比较两个值。',
    explanation: '自变量是实验者主动改变的条件，因变量是测量的结果。控制变量让其他条件尽量相同。对照组给出可解释的比较基准。',
    facts,
    sources: [source('science.variables', '比较纸质模型的下落时间与条件')],
    context: { dropTrial: confirmed },
  });
}

const towelTrialCue = /\bpaper towels?\b|纸巾|紙巾/iu;
const absorbedVolume = new RegExp('\\b((?:(?:towel|type|sample)\\s+)?[A-Za-z0-9][A-Za-z0-9-]{0,14})\\s+(?:absorbs?|absorbed|soaks? up|soaked up)\\s*('
  + NUMBER + ')\\s*(mL|millilit(?:ers?|res?)|L|lit(?:ers?|res?))\\b', 'giu');
const absorbConditions = {
  面积: /\b(?:area|size|larger|smaller|large|small)\b/iu,
  浸泡时间: /\b(?:soaking time|longer|shorter|duration)\b/iu,
  水量: /\b(?:amount of water|water volume|more water|less water)\b/iu,
};

function absorptionLesson(text, previous) {
  const newTrial = towelTrialCue.test(text);
  const observations = [...text.matchAll(absorbedVolume)];
  const hasMeasurement = newTrial && (observations.length > 0 || /\b(?:absorbs?|absorbed|soaks? up|soaked up)\s*[+-]?[\d.]/iu.test(text));
  let trial = previous;
  if (hasMeasurement) {
    const rows = observations.map(([, label, value, unit]) => ({ label, volume: parseNumber(value), unit: /^m/iu.test(unit) ? 'mL' : 'L' }));
    if (rows.length !== 2 || rows[0].unit !== rows[1].unit || rows[0].label.toLowerCase() === rows[1].label.toLowerCase() ||
        rows.some(({ volume }) => !within(volume, 0, 10_000))) return clarify(missingExperiment);
    trial = rows;
  } else if (!previous || newTrial && /\b(?:different|another|new)\s+(?:test|trial|experiment)\b/iu.test(text)) return null;
  const [first, second] = trial;
  const repeat = !hasMeasurement && /\b(?:repeat|replicate|hold constant|keep (?:the )?same)\b/iu.test(text);
  const extra = !hasMeasurement && !repeat && /\b(?:also|twice|as well|more|less|differs?|larger|smaller|longer|shorter)\b/iu.test(text)
    ? Object.keys(absorbConditions).find((condition) => absorbConditions[condition].test(text)) : undefined;
  if (!hasMeasurement && !extra && !repeat && !/\b(?:observed|volume|absorbed|conclude|difference|result)\b/iu.test(text)) return null;
  const rowsFact = `记录中，${first.label} 吸收 ${showNumber(first.volume)} ${first.unit}，${second.label} 吸收 ${showNumber(second.volume)} ${second.unit}。`;
  let facts;
  if (repeat) {
    facts = ['只改变纸巾种类。保持每片面积、水量、浸泡时间和测量方法相同。每种纸巾都使用多个独立样本。'];
  } else if (extra) {
    facts = [`如果${extra}也改变，纸巾种类和${extra}都会影响比较。已有数值仍是这次的观测，无法仅凭它们区分两种因素的作用。`, rowsFact];
  } else {
    const [high, low] = first.volume >= second.volume ? trial : [...trial].reverse();
    facts = [
      '比较的因素是纸巾种类，测量的是吸收的水量。', rowsFact,
      first.volume === second.volume ? '这两片纸巾记录的吸水量相同。' :
        `这次测试里，${high.label} 比 ${low.label} 多吸收 ${showNumber(high.volume - low.volume)} ${high.unit}。`,
      '数值说明这次记录的差异。要判断其他条件下的表现，需要在控制条件下重复比较。',
    ];
  }
  return supported({
    hint: '先找变动的纸巾条件和两次测量的单位。再比较实际记录的吸水量。',
    explanation: '自变量是实验者主动改变的条件，因变量是测量的结果。控制变量让其他条件尽量相同。对照组给出可解释的比较基准。',
    facts,
    sources: [source('science.variables', '从记录的体积比较纸巾吸水量')],
    context: { towelTrial: trial },
  });
}

function showVariables(text, priorContext, settings) {
  const plantLight = plantGrowth.test(text) && lightTreatment.test(text) && compareControls.test(text);
  const direct = variableCases.find((entry) => entry.cue.test(text) || entry.id === 'light' && plantLight);
  if (!direct || direct.id === 'towel') {
    const towel = absorptionLesson(text, priorContext?.towelTrial);
    if (towel) return towel;
  }
  if (!direct || experimentCue.test(text) && (!plantLight || text.search(observationRow) >= 0)) {
    const paper = bladeDropLesson(text, priorContext?.dropTrial);
    if (paper) return paper;
    const measured = experimentLesson(text, priorContext?.experiment);
    if (measured) return measured;
  }
  const previous = variableCases.find((entry) => entry.id === priorContext?.exampleId);
  const addedPlantCondition = (direct?.id === 'light' || previous?.id === 'light') &&
    /\b(?:more|less|different|changed) (?:water|soil|temperature|fertilizer)\s*(?:as well|too)\b|\b(?:also|simultaneously)[^.!?]{0,30}\b(?:water|soil|temperature|fertilizer)\b/iu.test(text);
  const confounded = addedPlantCondition || /还能.*(?:归给|归因)|(?:也|同时).{0,8}(?:不同|改变|变了)|(?:差异|结果).{0,8}(?:归给|归因)/u.test(text);
  if (!direct && !(previous && confounded) && !/控制变量|对照组|自变量|因变量|公平|区别|什么|control variable|fair test/iu.test(text)) return unsupported();
  const caseInfo = direct ?? previous;
  const otherFactor = caseInfo?.confounds?.find((entry) => entry.cue.test(text))?.factor;
  // An unrelated design should not inherit a previous worked example.
  if (!direct && previous && !confounded && /(?:想|要)(?:比较|研究|探究)/u.test(text)) {
    return clarify('请确认你问的是之前的实验，还是新的设计。新设计请写清要改变和要测量的条件。');
  }
  if (!caseInfo && /怎么做|怎样设计|(?:想|要)(?:比较|研究|探究)|会不会/u.test(text)) {
    return clarify(missingExperiment);
  }
  const plantLightFact = plantLight && direct?.id === 'light'
    ? /\b(?:intensit(?:y|ies)|brightness|light levels?)\b/iu.test(text)
      ? '只改变光照强度，用同一时间内的增高量作比较。保持每天光照时长、品种、起始条件、土壤、用水及温度一致。'
      : /\b(?:hours?|duration|time|longer|shorter)\b/iu.test(text)
        ? caseInfo.fact
        : '先选一种可测的光照条件，例如每天光照时长。用同一时间内的增高量作比较，保持光照强度、品种、起始条件、土壤、用水及温度一致。'
    : undefined;
  return supported({
    hint: '先圈出打算改变的一项，写下要测的结果。列举两项其他可能改变结果的条件。',
    explanation: isFoundation(settings)
      ? '先挑一件你想改变的事，再想要观察什么。把可能影响观察的其他条件保持一样，比较才公平。'
      : '自变量是实验者主动改变的条件，因变量是测量的结果。控制变量让其他条件尽量相同。对照组给出可解释的比较基准。',
    facts: [
      plantLightFact ?? caseInfo?.fact ?? '把比较限定在一个改变的条件。用相同的方法重复测量并记录差异。',
      ...(confounded ? [otherFactor
        ? `${otherFactor}和水温同时变化。即使测出溶解时间不同，也无法仅凭这组比较把差异归给水温。`
        : '同时改变两个条件，单凭这一组结果无法判断是哪个条件造成的差异。'] : []),
    ],
    sources: [source('science.variables', '自由变化的一项与应保持一致的条件')],
    context: caseInfo ? { exampleId: caseInfo.id } : undefined,
  });
}

function normalizeParents(parents) {
  if (parents.length !== 2 || !parents.every((value) => typeof value === 'string' && /^[A-Za-z]{2}$/u.test(value))) return null;
  const gene = parents[0][0].toLowerCase();
  if (![...parents.join('')].every((character) => gene === character.toLowerCase())) return null;
  return parents.map((parent) => [...parent].sort().join(''));
}

function inheritance(parents) {
  return [...parents[0]].flatMap((first) => [...parents[1]].map((second) => [first, second].sort().join('')));
}

function crossKey(parents) {
  return parents.map((parent) => parent.replace(/[A-Z]/gu, 'B').replace(/[a-z]/gu, 'b')).sort().join('-');
}

const allele = '[`“"\']?([A-Za-z]{2})(?![A-Za-z])[`”"\']?';
const namedParents = new RegExp('\\bone parent\\s+(?:is|has (?:the )?genotype)\\s+' + allele
  + '\\s*[,;]?\\s*(?:and|while)\\s+(?:the other|one|the second)(?:\\s+parent)?\\s+(?:is|has (?:the )?genotype)\\s+' + allele, 'iu');
const identicalParents = new RegExp('\\bboth parents\\s+(?:are|have (?:the )?genotype)\\s+' + allele, 'iu');
const parentEdit = new RegExp('\\b(?:change|set|switch|replace)\\s+(?:the\\s+)?(first|second|other)\\s+parent(?:[’\']s genotype)?\\s+(?:to|=)\\s*' + allele, 'giu');
const keepParent = new RegExp('\\bkeep\\s+(?:the\\s+)?(first|second)\\s+parent(?:\\s+(?:as|at))?\\s+' + allele, 'iu');
const geneticQuery = /概率|显性|隐性|比例|白花|紫花|基因|亲本|有几|四格|符合|样本|豌豆|发生|一定|意味着|\b(?:recessive|dominant|offspring|seedlings?|probability|phenotype|genotype)\b/iu;
const intendedFlower = /豌豆.*花色|紫花|白花|\b(?:flowers?|white[- ]flowered|purple[- ]flowered)\b/iu;
const traitContext = /豌豆.*性状|\bpea trait\b|\b(?:dominant|recessive) trait\b/iu;
const missingParents = '请写清两个亲本在同一个基因上的两份记录，如 Bb × Bb。';

function confirmedCross(text, previous) {
  const formal = crossPattern.exec(text);
  const named = namedParents.exec(text);
  const both = identicalParents.exec(text);
  const edits = [...text.matchAll(parentEdit)];
  const kept = keepParent.exec(text);
  if (kept && (!previous || normalizeParents([kept[2], kept[2]])?.[0] !== previous[kept[1].toLowerCase() === 'first' ? 0 : 1])) return null;
  const input = formal?.slice(1, 3) ?? named?.slice(1, 3) ?? (both ? [both[1], both[1]] : null);
  if (Number(Boolean(formal)) + Number(Boolean(named)) + Number(Boolean(both)) > 1 || input && edits.length || edits.length > 1) return null;
  if (input) return normalizeParents(input);
  if (edits.length === 1 && previous) {
    const [, position, value] = edits[0];
    const index = position.toLowerCase() === 'first' ? 0 : 1;
    if (kept && index === (kept[1].toLowerCase() === 'first' ? 0 : 1)) return null;
    return normalizeParents(previous.map((parent, offset) => offset === index ? value : parent));
  }
  if (/×|(?:亲本|交配|杂交).*(?:换成|改成)|\b(?:change|set|switch|replace)\b[^.!?]*\bparent\b|\bparents?\s+(?:is|are|has genotype)\b/iu.test(text)) return null;
  return previous;
}

function showGenetics(text, priorScene, priorContext) {
  if (/人类|人种|血型|遗传病|动物繁殖|基因编辑|病毒|细菌|半显性|共显性|性连锁|基因型频率|连锁|种子颜色|豆荚颜色|\b(?:human|blood (?:type|group)|eye colou?r|sex-linked|codominance|incomplete dominance)\b/iu.test(text)) return unsupported();
  if (/白花(?:为|是)显性|显性(?:为|是)白花|[A-Z]\s*表示白花|[a-z]\s*表示紫花/u.test(text)) {
    return clarify('当前课包的例子采用显性紫花、隐性白花。请确认是否采用同一个模型或明确题目的假设。');
  }
  const recorded = Array.isArray(priorContext?.parents) ? normalizeParents(priorContext.parents) : null;
  const previous = recorded ?? (priorScene?.kind === 'genetics' && Array.isArray(priorScene.parents) ? normalizeParents(priorScene.parents) : null);
  const asksModel = geneticQuery.test(text) || peaVocabulary.test(text) || detectScience(text) === 'genetics' ||
    /\bguarantee\b.*\b(?:one|two|three|four|\d+)\b/iu.test(text) || text.search(parentEdit) >= 0;
  if (!asksModel) return unsupported();
  const parents = confirmedCross(text, previous);
  if (!parents) return clarify(missingParents);
  const isFlower = intendedFlower.test(text) || priorContext?.phenotype === 'flower' && !traitContext.test(text);
  const isTrait = !isFlower;
  const cells = inheritance(parents);
  const recessiveCount = cells.filter((child) => child === child.toLowerCase()).length;
  const upper = parents[0][0].toUpperCase();
  const lower = upper.toLowerCase();
  const counts = new Map();
  for (const child of cells) counts.set(child, (counts.get(child) ?? 0) + 1);
  const frequencies = [...counts].map(([child, count]) => child + ' ' + count + '/4').join('，');
  const learned = Array.isArray(priorContext?.usedCrosses) ? priorContext.usedCrosses : [];
  const currentKey = crossKey(parents);
  const possibleOutcomes = recessiveCount === 0
    ? '该组合在题设的简化模型下白花概率为零，不会出现白花。'
    : recessiveCount === 4 ? '该组合在题设的简化模型下四格都是白花。' : '';
  return supported({
    hint: '给每个亲本写出可能传下的一份记录，从两边各取一份。等机会的组合一共有几种？',
    explanation: isTrait
      ? `完全显性的简化模型中，${upper} 是显性等位基因，${lower} 是隐性等位基因。每个亲本等机会传下一份。两个都是隐性等位基因时才表现隐性性状。`
      : `在这个简化模型里，${upper} 表示显性紫花，${lower} 表示隐性白花。每个亲本等机会传下一份记录，两边组合独立；只要有一个显性记录，按题设就开紫花。`,
    facts: isTrait ? [
      `四个等机会的组合：${cells.join('、')}。显性性状概率 ${4 - recessiveCount}/4，隐性性状概率 ${recessiveCount}/4（${recessiveCount * 25}%）。`,
      '概率描述每个后代。在有两种表型可能时，四个子代也可能出现与四格比例不同的组合。',
    ] : [
      `四格中基因型的比例为 ${frequencies}。紫花概率 ${4 - recessiveCount}/4，白花概率 ${recessiveCount}/4。`,
      '这些是单株后代的模型概率。如果两种表型都可能，四格不保证四株样本恰好按比例开花。' + possibleOutcomes,
    ],
    scene: isTrait ? undefined : { kind: 'genetics', parents },
    sources: [source('science.genetics', '豌豆的单基因完全显性模型')],
    context: { exampleId: parents.join('-'), parents, phenotype: isTrait ? 'trait' : 'flower', usedCrosses: [...new Set([...learned, currentKey])].slice(-4) },
  });
}

export function deriveScience({ topicId, text, priorScene, priorContext, settings, intent }) {
  // This typed path already proves the comparison's operands (or safely
  // requests a missing one), before generic source or coverage partitions.
  if (['rate-operand-open', 'rate-operand-reference'].includes(intent?.type) || intent?.type === 'rate-scenario' && intent.rows?.length === 2 && intent.explicitOperands) {
    return scienceInference(text, intent, priorScene);
  }
  const readSource = intent?.type === 'science-source-unavailable' || intent?.type === 'science-source-selection' ? intent
    : scienceSourceIntent(text, priorScene, undefined, priorContext);
  if (readSource?.type === 'science-source-unavailable') {
    return { ...clarifyBlock(block(chartSourceChoices)), preservePlan: true, quantitativeSourceBlocked: 'science' };
  }
  if (readSource?.type === 'science-source-selection') {
    return { ...clarifyBlock(block(chartSourceSelected)), preservePlan: true, quantitativeSourceResolved: 'science' };
  }
  if (intent?.chart || intent?.type === 'chart-difference') return readSmallChart(priorScene, intent);
  const controlled = germinationLesson(text, intent?.type === 'germination' ? intent : null);
  if (controlled) return controlled;
  const inference = notebookLesson(text, intent) ?? measurementLesson(text, intent) ?? scienceInference(text, intent, priorScene);
  if (inference) {
    if (inference.support === 'supported' && intent?.type === 'science-inference' && !intent.edits && inference.scene?.kind === 'evidence' &&
        priorScene?.kind === 'evidence' && JSON.stringify(inference.scene.labels) === JSON.stringify(priorScene.labels) &&
        JSON.stringify(inference.scene.values) === JSON.stringify(priorScene.values) && inference.scene.unit === priorScene.unit) {
      return { ...inference, scene: undefined, preservePlan: true, retainStudy: true, doNotRank: true };
    }
    return inference;
  }
  if (topicId === 'genetics') return showGenetics(text, priorScene, priorContext);
  if (topicId === 'variables') return showVariables(text, priorContext, settings);
  return readEvidence(text, priorScene);
}

export function practiceScience(topicId, random, { priorContext } = {}) {
  if (topicId === 'variables') {
    const pool = variableCases.filter((entry) => !entry.lessonOnly && entry.id !== priorContext?.exampleId);
    const practice = pool[random(0, pool.length - 1)];
    return choicePractice(practice.id, practice.prompt, practice.choices, practice.answer,
      practice.fact + ' 各组仍可重复观测以比较读数波动。', random);
  }
  if (topicId === 'genetics') {
    const possibilities = [['BB', 'BB'], ['BB', 'Bb'], ['BB', 'bb'], ['Bb', 'Bb'], ['Bb', 'bb'], ['bb', 'bb']];
    const recent = priorContext?.usedCrosses ?? (priorContext?.exampleId ? [crossKey(priorContext.exampleId.split('-'))] : []);
    const pool = possibilities.filter((parents) => !recent.includes(crossKey(parents)));
    const parents = pool[random(0, pool.length - 1)];
    const cells = inheritance(parents);
    const count = cells.filter((child) => child === 'bb').length;
    return numericPractice(parents.join('-'),
      `只考虑豌豆花色的完全显性简化模型，B 表示显性紫花，b 表示隐性白花。亲本是 ${parents.join(' × ')}。一株后代是白花的概率是多少？可填分数、小数或百分数。`,
      count / 4, `每个亲本各传一份记录。四个等概率格只有 bb 对应白花，共有 ${count} 格。`, { percent: true });
  }
  const first = random(2, 8);
  const other = first + random(1, 5);
  const highest = other + random(1, 5);
  const values = [first, other, highest];
  for (let index = values.length - 1; index > 0; index -= 1) {
    const next = random(0, index);
    [values[index], values[next]] = [values[next], values[index]];
  }
  const labels = ['甲', '乙', '丙'];
  const winner = labels[values.indexOf(highest)];
  const answer = winner + '组记录最高。还需要实验条件才能说明原因。';
  return choicePractice(values.join('-'), `三组种子的发芽数分别为 甲组 ${values[0]}、乙组 ${values[1]}、丙组 ${values[2]}。只根据这些记录，哪句话可以成立？`,
    [answer, '甲组发芽数最大，所以一定是因为用水最多。', '这次结果证明改用任意种子都能重复这个结果。'],
    answer, `比较三个数字可确认 ${winner} 组最大。题面只给出观察结果，未给出改变了什么条件或是否重复。`, random);
}
