import { quantitativeScope } from './quantitative-source.mjs';
import { readSpokenCount, spokenCountToken } from './count-words.mjs';
import { attemptFeedback, block, clarifyBlock, verifiedBlocks } from '../i18n/lesson-blocks.mjs';
import { isShortWhy, parseDecimalNumber, showNumber, source } from './common.mjs';
import { anchoredAttempt, LEARNING_ATTEMPT, startsFreshMaterial } from './learner-attempt.mjs';
import { questionPlan } from './question-coverage.mjs';
import { countSubquestions, isCountScenario, splitObservationQuestion, suppliedDenominator, typedCountObservations } from './count-observations.mjs';

const conclusion = /\b(?:caus(?:e[ds]?|al|ation)|prove[sd]?|evidence|conclu\p{L}*|enough|supports?|infer|claim|can we say|does this (?:show|mean)|why can['’]t)\b|归因|歸因|导致|導致|因果|证据|證據|证[实明]|證明|能(?:否|不?能)说明|継続|証拠|因果|인과|증거|\b(?:causa|demuestra|prueba|conclu\p{L}*)\b/iu;
const scope = /\b(?:always|every temperature|all \w+s|in general|above\b|beyond|extrapolat\w*|predict)\b|始终|始終|总是|總是|外推|任意|超过|超過|\b(?:siempre|a todas|predice)\b|いつも|予測|항상|예측/iu;
const data = /\b(?:stud(?:y|ies)|survey|experiment|observ(?:e|ed|ation|ational|ations)|reports?|correlation|association|compared|records?|recorded|measure(?:d|ments?)|groups?|trial|samples?)\b|观察|觀察|调查|調查|实验|實驗|记录|紀錄|观测|觀測|样本|樣本|実験|観察|測定|실험|관찰|표본|\b(?:encuesta|estudio|prueba|medici[oó]n|muestras?|grupos?)\b/iu;
const observational = /\b(?:survey(?:ed)?|observational|correlat\w*|associat\w*|self-report\w*|researcher[s]? (?:watched|observed))\b|调查|調查|相关[性]?|相關[性]?|観察研究|相関|상관|설문|\b(?:encuesta|observacional|correlaci[oó]n)\b/iu;
const singleCase = /\b(?:one|a single|only one|just one|1) (?:\w+ ){0,2}(?:plant|seedling|pot|participant|person|specimen|measurement|observation|trial)\b|每组一株|每組一株|只有一次|\buna sola (?:planta|medici[oó]n)\b|一回だけ|한 번만/iu;
const repetition = /\b(?:repeat\w*|replicat\w*|larger sample|sample size|independent samples|multiple trials|one more|add more|more \w+ per (?:group|condition))\b|重复|重複|增大样本|增加樣本|樣本量|样本量|再現|反復|반복|표본\s*수|\b(?:repeti\p{L}*|replic\p{L}*)\b/iu;
const control = /\b(?:control\w*|fair (?:test|comparison)|held constant|keep (?:\w+ ){0,3}the same|same conditions|baseline|random\w*|assigned|comparison group)\b|控制|对照|對照|随机|隨機|公平|保持.{0,20}(?:相同|不变|不變)|対照|比較|대조|통제|\b(?:control|mismas condiciones|comparaci[oó]n justa)\b/iu;
const changed = /\b(?:both|also|too|as well|at the same time|together|(?:more|less|different) (?:\w+ ){0,2}(?:and|plus) (?:more|less|different)|differ(?:s|ed|ent)?|changed)\b|同时|同時|也(?:变|變|不同)|(?:都|两项|兩項).{0,8}(?:不[同一]|改变|改變)|一緒に|동시에|\b(?:ambos|tambi[eé]n|al mismo tiempo)\b/iu;
const comparison = /\b(?:compared|compare|versus|whereas|against|than|two groups|one group (?:got|received)|the other group)\b|对比|對比|比較|比べ|비교|\b(?:comparad[oa]|mientras que|dos grupos)\b/iu;
const evidenceFollowup = /\b(?:same|then|if|what else|better|next|would|could|actually|stronger|prove|enough|valid|counts?|rate|percentage|denominator)\b|那|是否|如果|假如|还要|還要|还能|還能|同じ|なら|그럼|\b(?:si|entonces|basta)\b/iu;
const prospective = /\b(?:if|suppose|imagine|hypothetical|what would happen)\b|如果|假[如设設]|若|なら|もし|만약|\b(?:si|supongamos)\b/iu;
const fresh = /^(?:new (?:dataset|question|experiment)|another (?:example|experiment)|different study|另[开開]|新(?:实验|實驗|题|題)|別の実験|다른 실험)/iu;
const causes = /\b(?:caus\w*|led to|because of|responsible)\b|导致|導致|造成|归因|歸因|因果|原因|원인/iu;
const measurement = '(?<num>[+-]?(?:\\d+[.,\\d]*|[.,]\\d+))';
const quantityLiteral = '[+-]?(?:\\d+(?:[.,]\\d+)?|[.,]\\d+)';
const unitToken = '(mm|cm|mL|ml|g|kg|s|min|h|m|%|pts?|points?)';
const endReading = '(?![.,][\\d.,])(?=$|[\\u3002.;?!,]|\\s+(?:at\\b|and\\b|can\\b|does\\b|is\\b|was\\b|would\\b|which\\b|what\\b|why\\b|should\\b|prove\\b|si\\b|puede\\b|能否|是否|请|請))';
const amount = '(' + quantityLiteral + ')(?![\\d/^+-]|[.,][.,\\d]|,(?=\\s*(?:mm|cm|mL|m|kg|g|s|min|h|points?|%)(?![a-z])))';
const readPoint = new RegExp('(?<![\\d.,])' + measurement + '\\s*°\\s*(?<xUnit>[CF])\\b\\s*'
  + '(?:→|->|=|:\\s*|(?:,?\\s*)?(?:the\\s+)?(?:(?:reading|value|output|result|measurement|growth)\\s*(?:was|is|of|=|at|:)?|(?:was|were|gave|recorded|measured|yielded|shows?)|(?:读数|讀數|结果|結果|数值)(?:为|為|是|=)?)\\s*)'
  + '\\s*' + amount + '(?:\\s*' + unitToken + '(?![a-z0-9/^²³])|' + endReading + ')', 'giu');
const pairedSeries = new RegExp('(' + quantityLiteral + '(?:\\s*[/、]\\s*' + quantityLiteral + '){1,7})\\s*°\\s*([CF])\\b'
  + '\\s*(?:→|->|=|:|(?:,?\\s*)?(?:were|was|gave|recorded|readings?|values?|results?|outputs?|测得|測得|[读讀]数|[结結]果)\\s*[:：=]?)\\s*'
  + '(' + quantityLiteral + '(?:\\s*[/、]\\s*' + quantityLiteral + '){1,7})(?![\\d/]|[.,][.,\\d])(?:\\s*' + unitToken + '(?![a-z0-9/^²³])|' + endReading + ')', 'iu');
const temperature = /°\s*[CF]\b/giu;
const knownNumbers = /(?<![\d.,+/-])[+-]?(?:\d+[.,\d]*|[.,]\d+)/gu;
const routeMarkers = /\b(?:what|can|does|do|would|why|could|is (?:it|that|this)|should|which|compare|how)\b|[？?]|能否|是否|怎[么麼]|为什么|為什麼|なぜ|왜/iu;

const countsRow = /(?:^|[;,\n.]\s*|\band\s+)(?:(?:in|for)\s+)?(?:the\s+)?((?:control|treatment|treated|baseline|test|group|plot|batch|class)(?:\s+[\p{L}][\p{L}\d-]{0,13})?)\s*(?::|=|had|got|recorded|has|showed)?\s*(\d{1,6})\s*(?:(germinated seeds|successful trials|completed tasks|correct answers)\s+)?(?:\/|(?:out\s+)?of)\s*(\d{1,6})(?![\d/]|[.,][.,\d])(?=\s|[.;,!?]|$)/giu;
const getObserved = /^(?:(?:back to|return to|show|give) (?:me )?(?:the )?|(?:which|what)(?: (?:is|was))? (?:the )?)(?:actual|observed|measured|recorded|original)\b/iu;
const rateQuery = /\b(?:percent\w*|proportions?|rates?|fractions?|counts?|denominators?|number of)\b|比例|百分|率|tasa|proporci[oó]n|비율/iu;
const rateRecord = /\b(?:out of|seedlings?|seeds?|germinat\w*|sprout\w*|success(?:es|ful)?|trials?|observations?|records?|reports?|experiment|survey|samples?|(?:group|plot|batch|class) size)\b|萌[发發]|[发發]芽|分母|观察|觀察|観察|발아|germina\p{L}*|\bde cada\b/iu;
const compactCount = /(?:^|[;,\n.]\s*|\b(?:and|versus|vs\.?)\s+)(?:(?:actual |observed |measured )?(?:observations?|notes?|records?|results?|data)\s*:\s*)?(?:(?:in|for|the)\s+)?([\p{L}][\p{L}\d-]{0,23}(?:\s+[\p{L}][\p{L}\d-]{0,19}){0,2}?)\s*(?:[:=]\s*|(?:had|recorded|reported|showed|got)\s+|\s+)(\d{1,6})\s*(?:(sprouts?|sprouted|germinated(?: seeds)?|successful trials|successful|completed tasks|correct answers)\s+)?(?:\/|out\s+of|of|de)\s*(\d{1,6})(?![\p{N}/+-]|[.,][.,\d])(?:\s+(sprouted|germinated|successful))?(?=\s|[.;,!?]|$)/giu;
const sketchQuery = /\b(?:which|compare|more|greater|larger|higher|better)\b|哪[一组組]|相比|比較|어느|cu[aá]l|compar/iu;
const notesQueryBoundary = /(?:^|(?<=[.?!。;；])\s*)(?:[¿¡]?\s*(?:which|how |can |should |would |what |does |do we |why )|哪[一组組]|能否|是否|何が|어느)/iu;
const sameSize = /\b(?:same|equal|identical) (?:positive )?(?:(?:starting|sample|group) )?(?:number|sizes?|denominators?|totals?|samples?)\b|\b(?:group |sample )?sizes? (?:were|are|became|were made) (?:the )?(?:same|equal)\b|分母相同|总数相同|總數相同|同じ母数|분모(?:가)? 같|tamaños iguales|mismo denominador/iu;
const countEvent = value => /germinat|sprout/u.test(value) ? 'germinated' : value;
const countColumns = /\((?:tray|group|plot|cohort|sample|batch)\s*[/|]\s*(?:sprouted|germinated|succeeded|successes?|counted|completed)\s*[/|]\s*(?:started|planted|tested|total|group size|sample size)\)\s*:\s*/iu;
const countTableRow = /^([\p{L}][\p{L}\d -]{0,26})\s*\|\s*(\d{1,6})\s*\|\s*(\d{1,6})$/u;
const onlyCounts = /\b(?:only (?:the )?(?:[a-z]+ ){0,4}counts?|counts? alone|without (?:the |a )?(?:group sizes?|starting (?:numbers?|sizes?)|denominators?)|(?:starting numbers?|denominators?|group sizes?) (?:weren['’]t|were not|not recorded|are missing))\b|只有.{0,9}次数|只有.{0,9}次數|分母未知|分母が不明|분모를 모|solo.{0,9}recuentos/iu;
const sprouts = /(?:^|[.!;\n]\s*)([\p{L}][\p{L}\d -]{0,25}?)\s+(?:had|recorded|counted)\s+(\d{1,6})\s+(sprouts?|germinated seeds|successful trials?|successes?)(?=\s|[.;!?]|$)/giu;
const sampleSize = /^(?:the\s+)?([\p{L}][\p{L}\d -]{0,25}?)\s+(?:started with|planted|had a total of|had|total was)\s+(\d{1,6})\s+(?:seeds?|trials?|samples?|people)(?![\p{L}\d/^%]|[.,][.,\d])(?=$|[.;?!]|,\s)/iu;
const missingSize = /\b(?:how many|didn['’]t give|not recorded|unknown|wasn['’]t specified|missing|left out)\b/iu;
const universalRates = /\b(?:never (?:matters|affects|changes)|no effect|always the same|nothing affects|can(?:not|['’]t) ever)\b|永远.{0,5}(?:不影响|不会)|永遠.{0,5}(?:不影響|不會)|影響しない|영향이 없/iu;

function tableCounts(observations) {
  const header = countColumns.exec(observations);
  if (!header) return null;
  const after = observations.slice(header.index + header[0].length).trim().replace(/[.;\s]+$/u, '');
  const rows = after.split(/\s*[;\n]\s*/u).map(line => countTableRow.exec(line.trim()));
  if (rows.length !== 2 || rows.some(row => !row)) return [];
  return rows.map(([, name, numerator, denominator]) => ({ name: name.trim(), numerator: Number(numerator),
    denominator: Number(denominator), event: [] }));
}

function partialCounts(observations, known) {
  if (!known.length || !missingSize.test(observations)) return null;
  const incomplete = [...observations.matchAll(sprouts)].map(([, name, numerator, event]) => ({
    name: name.trim(), numerator: Number(numerator), event: [countEvent(event.toLowerCase())],
  })).find(row => known.every(item => item.name.toLowerCase() !== row.name.toLowerCase()));
  return incomplete && known.every(item => !item.event.length || item.event.includes(incomplete.event[0])) ? incomplete : null;
}
const caseCue = /\b(?:first|second|next|same|another|both|control|similar|unmeasured|confound\w*)\b|原来|原來|这组|這組|两组|兩組|仍然/iu;

const factors = [
  [/\b(?:light(?:ing)?|sunlight|brightness|shade)\b|光照|陽光|阳光|日光/iu, ['light', 'luz', '光照', '光照', '光', '빛']],
  [/\b(?:water(?:ing)?|moisture|rainfall)\b|浇水|澆水|用水|水分/iu, ['water', 'agua', '水分', '水分', '水分', '수분']],
  [/\b(?:temperature|warmth|warmer|colder|heated|°C\b)|温度|溫度|기온|温か/iu, ['temperature', 'temperatura', '温度', '溫度', '温度', '온도']],
  [/\b(?:fertili[sz]er|nutrient|compost)\b|肥料|施肥/iu, ['fertiliser', 'fertilizante', '肥料', '肥料', '肥料', '비료']],
  [/\bsoil\b|土壤/iu, ['soil', 'suelo', '土壤', '土壤', '土壌', '토양']],
  [/\b(?:seed (?:type|variety|source)|plant type|variety|species)\b|种类|種類|品种|品種/iu, ['type or variety', 'tipo o variedad', '品种', '品種', '品種', '종류·품종']],
  [/\b(?:size|width|height|area|volume)\b|大小|宽度|寬度/iu, ['size', 'tamaño', '大小', '大小', '大きさ', '크기']],
  [/\b(?:salt|salinity)\b|盐|鹽/iu, ['salt', 'sal', '盐', '鹽', '塩分', '염분']],
  [/\b(?:starting level|initial level|initial height|starting height|initial value|before the treatment)\b|初始值|起始值/iu, ['starting value', 'valor inicial', '起始值', '起始值', '初期値', '시작값']],
];
const factorIds = text => factors.flatMap(([pattern], index) => pattern.test(text) ? [index] : []);
const unique = values => [...new Set(values)];
const show = showNumber;

function readSeries(text) {
  const points = [...text.matchAll(readPoint)];
  const paired = pairedSeries.exec(text);
  const listed = value => value.split(/[/、]/u).map(number => parseDecimalNumber(number.trim()));
  const rows = points.length
    ? points.map(match => ({ x: parseDecimalNumber(match.groups.num), y: parseDecimalNumber(match[3]),
      xUnit: '°' + match.groups.xUnit.toUpperCase(), unit: match[4]?.trim(), raw: match[0] }))
    : paired ? listed(paired[1]).map((x, index) => ({ x, y: listed(paired[3])[index], xUnit: '°' + paired[2].toUpperCase(), unit: paired[4], raw: paired[0] }))
      : [];
  if (!rows.length) return null;
  const claimedUnits = new Set(rows.map(({ unit }) => unit?.toLowerCase() ?? ''));
  const xUnits = new Set(rows.map(({ xUnit }) => xUnit));
  const stripped = rows.reduce((left, { raw }) => left.replace(raw, ''), text);
  if (rows.length > 8 || paired && listed(paired[3]).length !== rows.length || claimedUnits.size !== 1 || xUnits.size !== 1
      || rows.some(({ x, y }) => !Number.isFinite(x) || !Number.isFinite(y)) || new Set(rows.map(({ x }) => x)).size !== rows.length
      || stripped.search(temperature) >= 0 || [...stripped.matchAll(knownNumbers)].some(([raw]) => /[.,]$/u.test(raw) && raw.includes(',,'))
      || /\b(?:different units|mixed units)\b/iu.test(stripped)) return [];
  return rows.sort((first, next) => first.x - next.x);
}

function readRates(text) {
  const start = notesQueryBoundary.exec(text);
  const separate = splitObservationQuestion(text);
  const observations = separate.question ? separate.observations : start?.index > 0 ? text.slice(0, start.index) : text;
  const query = separate.question || (start?.index > 0 ? text.slice(start.index).trim() : text);
  const typed = typedCountObservations(observations, query);
  if (typed?.issue || typed?.speculative?.length || typed?.rows?.length === 2) return { ...typed, query };
  const table = tableCounts(observations);
  const compact = rateRecord.test(observations) || rateQuery.test(text) && sketchQuery.test(text);
  const simple = [...observations.matchAll(countsRow)];
  const generic = compact ? [...observations.matchAll(compactCount)] : [];
  const usable = generic.length > simple.length ? generic : simple;
  const rows = table ?? usable.map(([, name, numerator, before, denominator, after]) => ({
    name: name.trim(), numerator: Number(numerator), denominator: Number(denominator),
    event: [before, after].filter(Boolean).map(item => countEvent(item.toLowerCase())),
  }));
  if (!rows.length) return table ? { rows: [], query } : typed?.rows?.length ? { ...typed, query } : null;
  const missing = rows.length === 1 ? partialCounts(observations, rows) : null;
  if (prospective.test(observations) || rows.length !== 2 && !missing || rows.some(({ numerator, denominator }) => denominator <= 0 || numerator > denominator) ||
    new Set(rows.map(({ name }) => name.toLowerCase())).size !== rows.length || new Set(rows.flatMap(({ event }) => event)).size > 1 ||
    [...observations.matchAll(/\d+[.,\d]*(?:\s+(?:sprouts?|sprouted|germinated(?: seeds)?|successful trials|successful|completed tasks|correct answers))?\s*(?:\/|out\s+of)\s*[.,\d]+/giu)].length > rows.length) return { rows: [], query };
  return { rows: missing ? [...rows, missing] : rows, query };
}

const expDesign = /\b(?:plants?|seedlings?|seeds?|pots?|trials?|groups?|classes|batches|plots|fertili[sz]er|temperature|hours of light|salt|comparison|observational)\b|组|組|[实實][验驗]|[对對]照|比较|測定|実験|실험|grupos?/iu;
const actualRecount = /^(?:(?:actual (?:recount|correction)|recount|correction)\s*:\s*|(?:actually|after recounting|after rechecking)\s*,\s*|(?:we|i)\s+(?:re-?counted|re-?measured|re-?checked)\s+(?:and (?:found|recorded)\s+)?)/iu;
function observationCorrection(text) {
  const prefix = actualRecount.exec(text);
  if (!prefix || prospective.test(text)) return null;
  const { observations, question } = splitObservationQuestion(text.slice(prefix[0].length));
  const parsed = typedCountObservations('Observations: ' + observations, question);
  return { parsed, question };
}

const dataChange = /^(?:please\s+)?(?:add|record|include)\s+(?:an |a |this |one more |another )?(?:new |measured )?(?:result|point|reading|measurement|observation)\b|^(?:再|请|請)?(?:加入|补记|補記|新增)\s*(?:观测|觀測|数据|數據|记录|紀錄)/iu;
const weakClaim = /\b(?:no (?:relationship|association)|without a control|no control|not assigned|not random\w*)\b|没有对照|沒有對照|未分组|未分組/iu;

export function inferenceInterest(text) {
  const hasData = data.test(text);
  const probe = scope.test(text) || conclusion.test(text) || repetition.test(text);
  return /\d/u.test(text) && text.search(temperature) >= 0 && probe ||
    (rateQuery.test(text) || rateRecord.test(text) && sketchQuery.test(text)) && readRates(text) !== null ||
    observational.test(text) && (probe || control.test(text)) ||
    hasData && expDesign.test(text) && probe &&
      (changed.test(text) && comparison.test(text) || singleCase.test(text) || weakClaim.test(text) ||
        comparison.test(text) && ((factors.some(([pattern]) => pattern.test(text)) && causes.test(text)) || repetition.test(text)));
}

export function inferenceFollowup(text, context, original) {
  const referencesEvidence = prospective.test(text) || /\b(?:same|these|those|that|the earlier)\s+(?:[a-z]+\s+){0,2}(?:observations?|measurements?|samples?|data|groups?|results?|denominator)\b|原记录|原紀錄|原实测|原實測|元の測定|원래 (?:자료|관측)/iu.test(text);
  if (!context?.inference && original && !fresh.test(text) && referencesEvidence && inferenceInterest(original)) {
    return { type: 'science-evidence-unresolved', issue: readRates(original)?.issue };
  }
  if (context?.inference?.type === 'rates' && !startsFreshMaterial(text)) {
    const assumed = suppliedRateScenario(text, context.inference.rows);
    if (assumed) return { type: 'rate-scenario', ...assumed, wholeTurn: true };
  }
  if (context?.inference?.type === 'rates' && actualRecount.test(text) && !prospective.test(text)) {
    return { type: 'science-inference', frame: context.inference, edits: true };
  }
  if (!context?.inference || fresh.test(text) || inferenceInterest(text) && !prospective.test(text) && !caseCue.test(text) && !dataChange.test(text)) return null;
  if (context.inference.type === 'rates' && (getObserved.test(text) || sameSize.test(text) || prospective.test(text) || suppliedDenominator(text) || sampleSize.test(text) ||
      onlyCounts.test(text) || universalRates.test(text))) {
    return { type: 'science-inference', frame: context.inference };
  }
  if (isShortWhy(text) || (conclusion.test(text) || scope.test(text) || rateQuery.test(text) || repetition.test(text)
      || control.test(text) || evidenceFollowup.test(text) && (changed.test(text) || factorIds(text).length)) &&
      (routeMarkers.test(text) || evidenceFollowup.test(text)) || dataChange.test(text) || text.search(readPoint) >= 0) {
    return { type: 'science-inference', frame: context.inference, edits: dataChange.test(text) && !prospective.test(text) };
  }
  return null;
}

const copy = {
  hint: ['Separate what you measured from what you are trying to explain. Which groups or observations can you compare directly?',
    'Separa lo medido de lo que quieres explicar. ¿Qué grupos u observaciones puedes comparar directamente?',
    '先把实际测到的现象与要解释的原因分开。哪些组或观测可以直接比较？', '先把實際測到的現象與要解釋的原因分開。哪些組或觀測可以直接比較？',
    '測った事実と説明したい理由を分けましょう。どの群や観測値を直接比べられますか。', '실제로 측정한 값과 설명하려는 이유를 나누세요. 어떤 집단이나 관측값을 바로 비교할 수 있나요?'],
  rising: ['The recorded values rise across the measured temperatures. That pattern is evidence for this range.',
    'Los valores registrados suben en las temperaturas medidas. Es evidencia para este intervalo.',
    '测到的这些温度上，记录值随温度升高而增大。证据只覆盖这段观测范围。', '測到的這些溫度上，紀錄值隨溫度升高而增大。證據只涵蓋這段觀測範圍。',
    '測定した温度の範囲では、温度が上がるほど記録値も増えています。', '측정한 온도 범위에서 온도가 높아질수록 기록값도 높아집니다.'],
  falling: ['The recorded values fall across the measured temperatures.', 'Los valores registrados bajan en las temperaturas medidas.',
    '在已测温度范围内，记录值逐项降低。', '在已測溫度範圍內，紀錄值逐項降低。', '測定した温度の範囲では、記録値が順に下がります。', '측정한 온도 범위에서는 기록값이 차례로 낮아집니다.'],
  mixed: ['The recorded values are not strictly increasing at every measured step.', 'Los valores registrados no aumentan en cada paso de la medición.',
    '并非每个相邻测点的记录值都严格增大。', '並非每個相鄰測點的紀錄值都嚴格增大。', '記録値はすべての測定点で厳密に増えているわけではありません。', '모든 인접 측정점에서 기록값이 꾸준히 증가하지는 않습니다.'],
  beyond: ['To test what happens outside the recorded range, measure there under comparable conditions and repeat. These points do not establish an all-range rule.',
    'Para comprobar lo que pasa fuera del intervalo, mide allí en condiciones comparables y repite. Estos puntos no fijan una regla universal.',
    '要判断测量范围外的情况，应在那个范围用相同方法测量并重复。现有数据不足以断言处处如此。',
    '要判斷測量範圍外的情況，應在那個範圍用相同方法測量並重複。現有資料不足以推論處處如此。',
    '測定範囲の外を確かめるには、同じ方法でその範囲を繰り返し測ります。この記録だけでは全範囲に当てはまりません。',
    '측정 범위 밖을 확인하려면 같은 방법으로 그 범위를 반복 측정하세요. 현재 기록만으로 전 범위의 규칙을 정할 수 없습니다.'],
  point: ['At {x} the recorded value is {y}.', 'A {x}, se registró {y}.', '在 {x}，记录值为 {y}。', '在 {x}，紀錄值為 {y}。',
    '{x} での記録値は {y} です。', '{x}의 기록값은 {y}입니다.'],
  assumedPoint: ['Suppose the value at {x} were {y}.', 'Supongamos que a {x} el valor fuera {y}.', '假设 {x} 的值是 {y}。',
    '假設 {x} 的值是 {y}。', '{x} での値が {y} と仮定します。', '{x}에서 값이 {y}라고 가정합니다.'],
  counter: ['{x2} has {y2}, below {y1} at {x1}. A higher recorded temperature with a lower outcome contradicts an always-increasing claim.',
    'A {x2} hay {y2}, por debajo de {y1} a {x1}. Una temperatura mayor con menor resultado contradice que siempre suba.',
    '{x2} 的值 {y2} 低于 {x1} 的 {y1}。温度更高但记录值更低，这个测点反驳「一直增大」。',
    '{x2} 的值 {y2} 低於 {x1} 的 {y1}。溫度更高但紀錄值更低，這個測點反駁「一直增大」。',
    '{x2} の {y2} は、{x1} の {y1} より低い値です。温度が高いのに結果が小さい点は「いつも増える」への反例です。',
    '{x2}의 {y2}는 {x1}의 {y1}보다 낮습니다. 더 높은 온도의 값이 낮으므로 항상 증가한다는 주장에 대한 반례입니다.'],
  scenario: ['That is a hypothetical measurement. The original chart still shows the recorded data.',
    'Esa medida es hipotética. La gráfica original conserva los datos registrados.', '这是设想中的测量，原图仍显示实际记录。',
    '這是設想中的測量，原圖仍顯示實際紀錄。', 'これは仮の測定です。元のグラフには記録された値が残ります。', '가정한 측정값입니다. 원래 그래프에는 실제 기록값이 남습니다.'],
  added: ['The new observation has been added. The earlier recorded values stay as given.',
    'Se añadió la nueva observación. Los valores anteriores se mantienen.', '已经加入新观测，之前的记录保持原样。',
    '已加入新觀測，先前的紀錄維持原樣。', '新しい観測値を追加しました。以前の記録はそのままです。', '새 관측값을 추가했습니다. 기존 기록값은 그대로입니다.'],
  compareRates: ['Compare fractions with their denominators. A higher count can come from a larger group.',
    'Compara las fracciones con sus denominadores. Un recuento mayor puede venir de un grupo más grande.',
    '比较比例时分母也要看。人数或粒数更多，可能只是因为整组更大。', '比較比例時分母也要看。人數或粒數更多，可能只是因為整組更大。',
    '割合を比べるには分母も見ます。件数が多いのは、母数が大きいからかもしれません。', '비율을 비교할 때는 분모도 보세요. 더 큰 집단이면 건수도 많아질 수 있습니다.'],
  measuredDifference: ['The absolute difference between these observed values is {difference}.',
    'La diferencia absoluta entre los valores observados es {difference}.', '这两个实测值相差 {difference}。',
    '這兩個實測值相差 {difference}。', '二つの記録値の差は {difference} です。', '두 관측값의 차이는 {difference}입니다.'],
  equalDenominator: ['With equal positive group sizes, counts and rates give the same ranking, including ties.',
    'Con tamaños positivos e iguales, los recuentos y las tasas dan el mismo orden, incluidos los empates.',
    '两组起始总数相同且大于零时，次数和比例的排序相同，平局也相同。',
    '兩組起始總數相同且大於零時，次數和比例的排序相同，平手也相同。',
    '正の母数が等しいときは、件数と割合の順位は同じです。同率も一致します。',
    '두 집단의 전체 수가 같은 양수라면 건수와 비율의 순위가 같습니다. 동률도 같아요.'],
  assumedRate: ['Keeping the observed counts, the hypothetical proportion is higher for {group}.', 'Con los recuentos observados, la proporción hipotética es mayor en {group}.',
    '保留实测次数时，假设中的比例是 {group} 较高。', '保留實測次數時，假設中的比例是 {group} 較高。',
    '実測件数を保つと、仮定で割合が高いのは {group} です。', '관측 건수를 그대로 쓰면 가정에서 비율이 더 높은 쪽은 {group}입니다.'],
  sizesMissing: ['Counts alone cannot determine which proportion is higher. A rate needs each count and the number originally tested in its group.',
    'Los recuentos por sí solos no indican qué proporción es mayor. Hace falta el número inicial de cada grupo.',
    '只知道次数无法判断哪组比例较高。还需要两组各自最初参与的总数。',
    '只知道次數無法判斷哪組比例較高。還需要兩組各自最初參與的總數。',
    '件数だけでは割合を比べられません。それぞれ最初に調べた総数が必要です。',
    '건수만으로 어느 쪽 비율이 높은지 알 수 없습니다. 각 집단에서 처음 조사한 전체 수가 필요합니다.'],
  limitedRates: ['Rates in these samples do not prove the factor has no effect in general. Compare independent groups under matched conditions and repeat.',
    'Las tasas de estas muestras no prueban que el factor nunca influya. Compara grupos independientes en condiciones equivalentes y repite.',
    '这几组的比例不能证明所问因素总是没有作用。需要在一致条件下用独立组重复比较。',
    '這幾組的比例不能證明所問因素總是沒有作用。需要在一致條件下用獨立組重複比較。',
    'この標本の割合だけでは要因が常に無関係とは言えません。条件をそろえ、独立の群で繰り返しましょう。',
    '이 표본의 비율만으로 요인이 항상 영향이 없다고 할 수 없습니다. 조건을 맞추고 독립 집단으로 반복 비교하세요.'],
  oneSize: ['{name} has {count} observed events. How many were originally tested in that group?',
    '{name} registró {count} eventos. ¿Cuántos se probaron al inicio en ese grupo?',
    '{name} 已观测到 {count} 次。请补这一组最初测试的总数。', '{name} 已觀測到 {count} 次。請補這一組最初測試的總數。',
    '{name} の観測件数は {count} です。最初に調べたのは全体でいくつですか。',
    '{name}에서 관측한 건수는 {count}입니다. 처음에 조사한 전체 수를 알려주세요.'],
  assumedTie: ['With equal group sizes and the same counts, the hypothetical proportions are tied.', 'Con el mismo tamaño y recuento, las proporciones hipotéticas son iguales.',
    '假设总数相等且实测次数不变，两组比例相同。', '假設總數相等且實測次數不變，兩組比例相同。',
    '母数が等しく件数も同じなので、仮定での割合は同じです。', '전체 수가 같고 건수도 같으므로 가정에서 비율은 같습니다.'],
  rateScope: ['Both counts must refer to the same outcome. To investigate a cause, check how the groups were formed and what else differed.',
    'Ambos recuentos deben medir el mismo resultado. Para investigar una causa, comprueba cómo se formaron los grupos y qué más cambió.',
    '两组要数同一个结果。若要查明原因，还要知道如何分组以及其他条件是否不同。', '兩組要數同一個結果。若要查明原因，還要知道如何分組以及其他條件是否不同。',
    '両群で同じ結果を数えます。原因を考えるには、群の分け方とほかの違いを確認します。', '두 집단에서 같은 결과를 세어야 합니다. 원인을 알아보려면 집단을 나눈 방법과 다른 차이를 확인하세요.'],
  rateResult: ['Higher count: {count}. Higher proportion: {rate}.', 'Mayor recuento: {count}. Mayor proporción: {rate}.',
    '数量较多：{count}。比例较高：{rate}。', '數量較多：{count}。比例較高：{rate}。', '件数が多いのは {count}。割合が高いのは {rate}。', '건수가 많은 쪽: {count}. 비율이 높은 쪽: {rate}.'],
  tie: ['tie', 'empate', '相同', '相同', '同じ', '같음'],
  observational: ['An association in an observation or survey does not establish which factor caused it. Other group differences, reverse direction or chance can also fit the record.',
    'Una asociación observada o encuestada no prueba qué la causó. Otras diferencias, causalidad inversa o el azar también pueden encajar.',
    '观察或调查发现关联，仍无法由此确定原因。其他组间差异、反向关系或偶然波动都可能解释记录。',
    '觀察或調查發現關聯，仍無法由此確定原因。其他組間差異、反向關係或偶然波動都可能解釋紀錄。',
    '観察や調査で関連が見えても原因は決まりません。群の違い、逆の因果、偶然でも説明できる場合があります。',
    '관찰이나 설문의 관련성만으로 원인을 정할 수 없습니다. 다른 집단 차이, 반대 방향의 인과, 우연도 가능한 설명입니다.'],
  confounded: ['If two conditions change together, the comparison cannot isolate just one as the cause.',
    'Si cambian dos condiciones a la vez, la comparación no permite atribuir el efecto a una sola.',
    '若两个条件同时改变，这项比较无法单独判断其中一个是不是原因。', '若兩個條件同時改變，這項比較無法單獨判斷其中一個是不是原因。',
    '条件が二つ同時に変わると、どちらか一つの効果をこの比較だけでは切り分けられません。', '두 조건이 함께 바뀌면 이 비교만으로 어느 하나의 효과인지 구분할 수 없습니다.'],
  nominated: ['Conditions to check in this case: {factors}. Which are equal, and which actually differ?',
    'Condiciones a revisar: {factors}. ¿Cuáles son iguales y cuáles realmente difieren?',
    '这道题要核对的条件有 {factors}。哪些相同，哪些确实不同？', '這道題要核對的條件有 {factors}。哪些相同，哪些確實不同？',
    'この例で確認する条件は {factors} です。どれが同じでどれが異なりますか。', '이 사례에서 확인할 조건은 {factors}입니다. 무엇이 같고 무엇이 다른가요?'],
  single: ['One independent sample per condition cannot show how much individuals vary. Repeating a reading on the same sample is not the same as adding independent samples.',
    'Una muestra por condición no muestra la variación entre individuos. Repetir la lectura en la misma muestra no añade muestras independientes.',
    '每种条件只有一个独立样本，无法看出个体之间波动多大。同一样本读多次不能代替更多独立样本。',
    '每種條件只有一個獨立樣本，無法看出個體之間波動多大。同一樣本讀多次不能代替更多獨立樣本。',
    '各条件に独立した試料が一つだと、個体差を見積もれません。同じ試料を測り直しても独立試料は増えません。',
    '조건별 독립 표본이 하나면 개체 차이를 알기 어렵습니다. 한 표본을 여러 번 재는 것은 독립 표본을 늘리는 것과 다릅니다.'],
  compare: ['Use a comparison group. Change the candidate factor while keeping other plausible influences and the measurement procedure comparable. Repeat with independent samples in each condition.',
    'Incluye un grupo de comparación. Cambia el factor candidato y mantén comparables las demás influencias y el procedimiento de medición. Repite con muestras independientes en cada condición.',
    '设置可比的对照。只改变待检验的一项，把其他可能的影响及测量方法保持可比，每种条件用多份独立样本重复。',
    '設置可比較的對照。只改變待檢驗的一項，把其他可能的影響及測量方法維持可比較，每種條件用多份獨立樣本重複。',
    '比較群を設け、調べる要因だけを変えます。他の条件や測定法をそろえ、各条件で独立した試料を使って繰り返します。',
    '비교 집단을 둡니다. 검증할 요인만 바꾸고 다른 영향과 측정법은 비슷하게 유지하세요. 조건마다 독립 표본으로 반복합니다.'],
  revised: ['Keeping the named extra factor the same would make the comparison more informative. To judge it, check the starting conditions, the shared measurement and the independent repeats.',
    'Mantener igual el factor adicional haría más informativa la comparación. Revisa las condiciones iniciales, la medida común y las repeticiones independientes.',
    '把你指出的另一项条件保持一致，会让比较更有说服力。再核对起始条件、相同测量方法和独立重复。',
    '把你指出的另一項條件維持一致，會讓比較更有說服力。再核對起始條件、相同測量方法和獨立重複。',
    '指摘した別の条件をそろえると、より意味のある比較になります。初期条件・共通の測定法・独立した反復も確認します。',
    '말한 추가 조건을 같게 두면 더 의미 있는 비교가 됩니다. 시작 조건, 같은 측정 방법, 독립 반복을 확인하세요.'],
  more: ['What was changed or assigned, what outcome did both groups measure, and how many independent samples were in each? Those details determine what the comparison can support.',
    '¿Qué se cambió o asignó, qué resultado midieron ambos grupos y cuántas muestras independientes hubo en cada uno? Eso determina qué respalda la comparación.',
    '请补上实际改变或分配的条件、两组测的同一结果，以及每组独立样本数。比较能支持什么取决于这些信息。',
    '請補上實際改變或分配的條件、兩組測的同一結果，以及每組獨立樣本數。比較能支持什麼取決於這些資訊。',
    '実際に変えた条件、両群で測った同じ結果、各群の独立試料数を示してください。それによって比較の意味が決まります。',
    '실제로 바꿨거나 배정한 조건, 두 집단에서 잰 같은 결과, 집단별 독립 표본 수를 알려주세요. 그래야 결론의 범위를 판단할 수 있습니다.'],
  verify: ['Provide one measured value per temperature, with the same outcome unit. Use an explicit “add observation” to change the original chart.',
    'Indica un valor por temperatura con la misma unidad de resultado. Usa «añadir observación» para cambiar la gráfica original.',
    '请在每个温度后写一个实测值，并统一结果单位。要修改原图，请明确写「新增观测」。',
    '請在每個溫度後寫一個實測值，並統一結果單位。要修改原圖，請明確寫「新增觀測」。',
    '温度ごとに同じ単位の実測値を一つ示してください。元の図を更新するには観測の追加を明示します。',
    '온도마다 같은 단위의 관측값 하나를 적으세요. 원래 그래프에 추가하려면 관측값 추가를 명시하세요.'],
  incomplete: ['For each of the two groups, give the number counted and the group size, using the same event. The count cannot exceed the group size.',
    'Indica para cada grupo el recuento y su tamaño, para el mismo evento. El recuento no puede superar el grupo.',
    '请给两组的发生次数和总数，核对是否在算同一事件。次数不能超过这一组总数。', '請給兩組的發生次數與總數，核對是否在算同一事件。次數不能超過這一組總數。',
    '同じ事象について、各群の件数と総数を示してください。件数は総数を超えません。', '같은 사건에 대해 두 집단의 발생 건수와 전체 수를 적으세요. 건수는 전체 수를 넘을 수 없습니다.'],
};

const rateCopy = {
  notation: ['For {name}, the two forms do not match: {first} and {second}. Check the actual number.',
    'En {name}, las dos anotaciones no coinciden: {first} y {second}. Comprueba el número real.',
    '{name} 的两种写法不一致：{first} 和 {second}。请核对实测数字。', '{name} 的兩種寫法不一致：{first} 和 {second}。請核對實測數字。',
    '{name} の {first} と {second} が一致しません。実際に数えた値を確認してください。', '{name}의 {first}와 {second}가 서로 다릅니다. 실제로 센 수를 확인하세요.'],
  rateConflict: ['For {name}, {first} does not give exactly {second}. Is the percentage rounded, or does one entry need correcting?',
    'En {name}, {first} no da exactamente {second}. ¿Está redondeado el porcentaje o hay que corregir un dato?',
    '{name} 的 {first} 不恰好等于 {second}。是百分比取整了，还是记录需要更正？',
    '{name} 的 {first} 不恰好等於 {second}。是百分比四捨五入了，還是紀錄需要更正？',
    '{name} の {first} は正確には {second} になりません。丸めた値なのか、記録を直すのか確かめてください。',
    '{name}의 {first}는 정확히 {second}가 아닙니다. 반올림인지, 기록을 바로잡아야 하는지 확인하세요.'],
  unmeasured: ['Predicted values stay outside the observed chart. Which group has a recorded count and verified starting size?',
    'Los valores previstos quedan fuera de la gráfica. ¿Qué grupo tiene recuento y tamaño inicial medidos?',
    '预测值不能放进实测图。哪一组同时有实测次数和总数？', '預測值不能放進實測圖。哪一組同時有實測次數和總數？',
    '予想値は実測の図に入れません。実測の件数と元の総数が分かるのはどの群ですか。',
    '예상값은 관측 그래프에 넣지 않아요. 실제 건수와 처음 전체 수를 아는 집단은 어디인가요?'],
  actual: ['From the measurements · {values}', 'A partir de las medidas · {values}', '按实测记录 · {values}', '按實測紀錄 · {values}',
    '実測から · {values}', '측정 기록에서 · {values}'],
  assumedCause: ['Equal starting totals would still leave the cause open. Which factor changed, and which conditions were held the same?',
    'Aunque los totales iniciales fueran iguales, la causa seguiría abierta. ¿Qué factor cambió y qué condiciones se mantuvieron?',
    '即使两组的起始总数相同，也无法仅靠次数判定原因。哪项因素变了？哪些条件保持相同？',
    '即使兩組的起始總數相同，也無法僅靠次數判定原因。哪項因素變了？哪些條件保持相同？',
    '母数をそろえても、件数だけでは原因は分かりません。何を変え、どの条件をそろえましたか。',
    '처음 전체 수가 같아도 건수만으로 원인은 알 수 없어요. 무엇을 바꾸고 어떤 조건을 같게 유지했나요?'],
  scopedMissing: ['In the assumption, {name} has no starting total. Its rate in that scenario cannot be calculated from the count alone.',
    'En el supuesto, falta el total inicial de {name}. Su recuento por sí solo no da la tasa.',
    '在这个假设里，{name} 缺起始总数，单靠次数算不出它的比例。', '在這個假設裡，{name} 缺起始總數，單靠次數算不出它的比例。',
    'この仮定では {name} の母数が不明です。件数だけでは割合は出ません。', '이 가정에서는 {name}의 처음 전체 수가 없어요. 건수만으로는 비율을 구할 수 없습니다.'],
  actualCorrection: ['For the confirmed recount, give the existing group name, its counted events and its starting total.',
    'Para el recuento confirmado, indica el grupo, los casos contados y su total inicial.',
    '如已重新点数，请写原组名、重数后的次数和该组起始总数。',
    '如已重新點數，請寫原組名、重數後的次數和該組起始總數。',
    '再集計を反映するには、元の群名、数えた件数、最初の総数を示してください。',
    '다시 센 결과를 반영하려면 기존 집단 이름, 건수, 처음 전체 수를 알려 주세요.'],
  assumptionRate: ['Starting-total assumption ({name}) · {values}. Higher rate · {winner}.',
    'Al cambiar solo el total inicial de {name}, las tasas serían {values}. Mayor tasa · {winner}.',
    '只改 {name} 的起始总数，比例为 {values}。较高者 · {winner}。',
    '只改 {name} 的起始總數，比例為 {values}。較高者 · {winner}。',
    '{name} の母数だけを変えると、割合は {values}。高い方 · {winner}。',
    '{name}의 처음 전체 수만 바꾸면 비율은 {values}입니다. 높은 쪽 · {winner}.'],
  askAssumption: ['For the assumption about {name}, confirm the new starting total and whether its counted events stay the same.',
    'Para el supuesto sobre {name}, confirma el total inicial nuevo y si se conserva el recuento.',
    '在关于 {name} 的假设中，请确认新的起始总数，以及实测次数是否保持不变。',
    '在關於 {name} 的假設中，請確認新的起始總數，以及實測次數是否保持不變。',
    '{name} の仮定では、新しい母数と、観測件数を保つかを示してください。',
    '{name}의 가정에서 새 전체 수와 관측 건수를 그대로 둘지 알려 주세요.'],
  higherCount: ['Higher count · {who}.', 'Mayor recuento · {who}.', '次数较多 · {who}。', '次數較多 · {who}。',
    '件数が多い方 · {who}。', '건수가 많은 쪽 · {who}.'],
  higherRate: ['Higher proportion · {who}.', 'Mayor proporción · {who}.', '比例较高 · {who}。', '比例較高 · {who}。',
    '割合が高い方 · {who}。', '비율이 높은 쪽 · {who}.'],
  held: ['The saved chart still shows the observed records.', 'La gráfica conserva las observaciones.',
    '已保存图仍显示实测记录。', '已儲存的圖仍顯示實測紀錄。', '保存した図は実測のままです。', '저장한 그래프에는 실제 관측값이 남아 있어요.'],
  classify: ['For the question “{ask}”, identify the group and whether you are asking about a count, a measured rate, or a new assumption.',
    'Para «{ask}», indica el grupo y si preguntas por un recuento, una tasa medida o un supuesto.',
    '关于「{ask}」，请指出哪一组，并选次数、实测比例或新假设。', '關於「{ask}」，請指出哪一組，並選次數、實測比例或新假設。',
    '「{ask}」では、どの群の件数・実測割合・新しい仮定のどれかを示してください。',
    '“{ask}”에서 어느 집단의 건수, 측정 비율, 또는 새 가정을 묻는지 알려주세요.'],
  countsNeeded: ['The recorded proportions are shown. To compare the actual counts you need the number counted in each group.',
    'Se muestran las proporciones registradas. Para comparar los recuentos hacen falta los casos contados de cada grupo.',
    '图显示记录的比例。要比较实际次数，还要给两组数到的次数。', '圖顯示紀錄的比例。要比較實際次數，還要給兩組數到的次數。',
    '図には記録された割合を示しています。件数を比べるには各群の件数が必要です。',
    '기록된 비율을 보여 드려요. 실제 건수를 비교하려면 각 집단에서 센 건수가 필요합니다.'],
  rateOnly: ['Higher recorded proportion · {name}.', 'Mayor proporción registrada · {name}.', '记录比例较高 · {name}。',
    '紀錄比例較高 · {name}。', '記録割合が高い方 · {name}。', '관측 비율이 높은 쪽 · {name}.'],
};

function typedRateClarification(issue) {
  if (!rateCopy[issue.issue]) return clarifyBlock(block(copy.incomplete));
  return clarifyBlock(block(rateCopy[issue.issue], { name: issue.name, first: issue.detail[0], second: issue.detail[1] }));
}

const groupKey = name => name.normalize('NFC').toLowerCase().trim();
const countAsk = /\b(?:more (?:actual |observed |recorded )?(?:sprouts?|shoots?|seedlings?|seeds?|germinations?|sprouting seeds?|germinated seeds?|successes|events|hits|counts?)|actual counts?|raw (?:counts?|numbers?)|counts?|more (?:people|cases)|number of (?:seeds? that (?:sprouted|germinated)|sprouts?|seedlings?|germinations?|successes|events|cases)|(?:germinated|sprouted|succeeded) more|larger number of (?:sprouts?|germinated seeds)|how many (?:seeds|sprouts|shoots|seedlings|germinations|successes|events|cases))\b|次[数數]|粒[数數]|(?:发芽|發芽).{0,10}[更多]|件数|건수/iu;
const explicitRateAsk = /\b(?:rates?|proportions?|percent(?:age)?s?|fractions?|shares?)\b|比例|比率|百分|发芽率|發芽率|割合|비율|tasa|proporci[oó]n|%/iu;
const denominatorAsk = /\b(?:starting totals?|denominators?|initial counts?|total (?:planted|tested)|how many [a-z]+ (?:were|got) (?:planted|tested)|number of [a-z]+ (?:planted|tested))\b|分母|起始.{0,5}[总總][数數]|播种.{0,5}[总總][数數]/iu;
const rateMissing = /\b(?:(?:[\p{L}\d-]{1,12}['’]s)\s+(?:starting\s+)?total|total for [\p{L}\d-]{1,24}|denominator|(?:starting|group|sample) (?:total|size|number|count)|total (?:planted|number|tested)|number (?:planted|tested|started))\b[^?!]{0,65}\b(?:not|never|unknown|missing|unmeasured|unrecorded|wasn['’]t|weren['’]t)\b|\b(?:missing|unknown|unrecorded|unmeasured|(?:hadn['’]t|didn['’]t|(?:had|did) not) (?:record(?:ed)?|measur(?:e|ed))|never (?:recorded|measured))\b[^?!]{0,45}\b(?:denominator|total|sample size|group size)\b|分母.{0,9}(?:未知|不[明详詳]|没|沒)|母数.{0,8}不明|분모.{0,8}(?:없|모르)/iu;
const remainingComparison = /\b(?:what|which) (?:(?:kind|type) of )?comparisons? (?:can|could|would|is)\b[^.!?]{0,45}\bstill\b|\bwhat (?:can|could|would)\b[^.!?]{0,45}\bstill\b[^.!?]{0,28}\bcompar\p{L}*\b|\bqu[eé] (?:a[uú]n )?(?:podemos|podr[ií]amos) comparar|还能比(?:较)?什[么麼]|還能比(?:較)?什[么麼]|まだ.{0,20}比較|(?:아직|여전히).{0,20}비교/iu;
const retainedCountsCopy = [
  'You can still compare the recorded counts · {values}. A missing starting total does not erase a counted event.',
  'Aún puedes comparar los recuentos registrados · {values}. La falta del total inicial no borra lo que ya se contó.',
  '仍可比较记录的次数 · {values}。缺少起始总数，不会抹掉已数到的事件。',
  '仍可比較紀錄的次數 · {values}。缺少起始總數，不會抹掉已數到的事件。',
  '記録した件数なら比較できます · {values}。母数が分からなくても、数えた件数は残ります。',
  '기록한 건수는 비교할 수 있어요 · {values}. 시작 총수가 없더라도 센 건수는 남아요.',
];
const missingCountsCopy = [
  'A count comparison needs the observed count for both groups. Check which count is missing.',
  'Para comparar recuentos hacen falta los casos observados en ambos grupos. Comprueba cuál falta.',
  '比较次数需要两组实际数到的结果。请核对还缺哪一组的次数。',
  '比較次數需要兩組實際數到的結果。請核對還缺哪一組的次數。',
  '件数を比べるには両方の群の観測件数が必要です。どちらが未記録か確かめましょう。',
  '건수를 비교하려면 두 집단의 관측 건수가 모두 필요해요. 어느 쪽이 빠졌는지 확인하세요.',
];
const knownRowRate = row => row.denominator ? row.numerator * 100 / row.denominator : row.rate;

function chartRates(rows) {
  if (rows.length !== 2) return undefined;
  const values = rows.map(knownRowRate);
  if (values.some(value => !Number.isFinite(value))) return undefined;
  return { kind: 'evidence', labels: rows.map(row => row.name), values, unit: '%' };
}

function namedGroups(text, rows) {
  const clean = groupKey(text);
  const fits = name => {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
    const boundary = /\p{Script=Han}/u.test(name) ? '\\d' : '\\p{Script=Latin}\\d';
    const near = new RegExp('(?<![' + boundary + '])' + escaped + '(?![' + boundary + '])', 'u');
    return near.test(clean);
  };
  return rows.filter(row => fits(groupKey(row.name)));
}

function matchNamedGroup(text, rows) {
  const exact = namedGroups(text, rows);
  if (exact.length) return exact.length === 1 ? exact[0] : null;
  // Allow the short label in “B's total” when exactly one recorded group ends in B.
  const target = /\b([\p{L}\d-]{1,12})['’]s\s+(?:(?:starting|recorded|measured)\s+)?(?:total|size|denominator|rate|proportion|count)\b|\b(?:total|size|denominator)\s+(?:for|of)\s+([\p{L}\d-]{1,12})\b/iu.exec(text);
  if (!target) return null;
  const key = groupKey(target[1] ?? target[2]);
  const short = rows.filter(row => groupKey(row.name).split(/\s+/u).at(-1) === key);
  return short.length === 1 ? short[0] : null;
}

function rankOf(rows, comparison) {
  return comparison === 0 ? copy.tie : Array(6).fill(rows[comparison > 0 ? 0 : 1].name);
}

const rateIdea = /\b(?:proportions?|percent(?:age)?s?|rate|rates|fraction)\b|比[例率]|百分|割合|비율|\b(?:tasas?|proporci[oó]n|porcentaje)\b/iu;
const countIdea = /\b(?:counts?|number of|sprouts?|sprouted|shoots?|seedlings?|germin\w*|seeds?|successes?|events?|cases?)\b|粒[数數]|[发發]芽|次数|次數|件数|発芽|건수|발아|recuentos?|germin\p{L}*/iu;

const pooling = /\b(?:combined|pooled|added[- ]together|sum of (?:both|the))\b.{0,32}\b(?:starting|total|tested|denominator|group sizes?)\b|\b(?:starting totals?|denominators?|group sizes?)\b.{0,24}\b(?:added together|combined|pooled)\b|(?:总|總)(?:分母|起始[数數]|起始[总總][数數])|合[计計].{0,8}分母/iu;
const poolingNegated = /\b(?:not|never|didn['’]t|rather|instead|sin|no)\b|没[有用]|沒[有用]|不[用是]|ではな|않/iu;
const ratesGroup = '(?<group>[\\p{L}][\\p{L}\\p{N} -]{0,31}?)';
const quotient = '(?<count>\\d{1,6})\\s*(?:/|÷|over|divided by|out of|de|entre)\\s*(?<total>\\d{1,6})(?:\\s*=\\s*(?<percent>\\d{1,4}(?:[.,]\\d{1,4})?)\\s*%)?';
const rateStep = [
  new RegExp('^(?:(?:step\\s+[1-6]\\s*[:.)]\\s*|(?:for|en)\\s+))?' + ratesGroup +
    '(?:\\s*[:=]\\s*|\\s*,?\\s+i\\s+(?:used|wrote)\\s+|\\s+)' + quotient + '$', 'iu'),
  new RegExp('^(?:(?:i (?:used|wrote|calculated)|us[eé]|calcul[eé])\\s+)?' +
    quotient + '\\s+(?:for|para)\\s+' + ratesGroup + '$', 'iu'),
];
const rateStepBreak = /[;\r\n；]+|\.(?!\d)(?=\s|$)/u;
const rankWord = /\b(?:more|larger|higher|highest|biggest|greater|better|best|ahead|wins?|outperforms?|outnumbers?)\b|[更最][高多大]|比較|高い|多い|높|mayor|m[aá]s (?:alta|alto|grande)/iu;
const scalarComparison = /\b\d+\s*(?:>|is (?:bigger|larger|greater|more) than|es mayor que)\s*\d+\b|\d+\s*[比大于於]\s*\d+/iu;
const percentClaim = /^(?:(?:i (?:got|calculated|wrote)|calcul[eé]|obtuve)\s+)?(?<percent>\d{1,3}(?:[.,]\d{1,4})?)\s*(?:%|percent|por ciento)\s+(?:for|in|para|en)\s+(?<group>[\p{L}\p{N} -]{1,33})$/iu;
const rawCount = '(?<count>\\d{1,6})(?![\\d%]|[.,](?=\\d))';

const rateCountLink = /[,;]\s*(?:so|then|therefore)\b|\b(?:because|since|therefore|so|hence|must mean)\b|因为|因為|所以|ため|ので|때문|따라서|\b(?:porque|as[ií] que|por eso)\b/iu;
const compareCountOrRate = /\b(?:means?|implies?|follows?|wins?|(?:do|did|does|performs?|performed) better|ahead)\b|\b(?:a |the )?(?:higher|greater|better|lower) (?:rate|proportion|percentage|chance|success rate)\b|[更最][高好]|比例|比率|割合|비율/iu;
const moreCount = /\b(?:more|most|higher|larger|greater|fewer|less)\s+(?:(?:observed|recorded|raw|total)\s+)?(?:sprouts?|shoots?|seedlings?|counts?|seeds?|cases?|events?|successes?|germinated)\b|\b(?:number|how many) of\b|(?:发芽|發芽|次数|次數).{0,12}[更多少]|[更多少].{0,12}(?:发芽|發芽|次数|次數)/iu;
const rateRankingQuestion = /^(?:(?:so|then|and)\s*[,;:]?\s+)*(?:(?:did|does|would|is|was|can|could|should)\s+|(?:i thought|i think|i assumed|i figured)\s+(?:that\s+)?)/iu;

function isCountRateClaim(text, rows) {
  return rows.length === 2 && !prospective.test(text) && !causes.test(text) &&
    (namedGroups(text, rows).length > 0 || /\b(?:the (?:first|second|larger|smaller) group|the one with|that group)\b/iu.test(text)) &&
    (rateIdea.test(text) || compareCountOrRate.test(text)) &&
    (rateCountLink.test(text) || moreCount.test(text)) &&
    (countIdea.test(text) || scalarComparison.test(text));
}

const hypotheticalRateLead = /^(?:(?:and|then|so)\s*[,;:]?\s+)*(?:(?:what if|if|suppose(?: that)?|imagine(?: that)?|let['’]s say|assume(?: that)?|hypothetic(?:al|ally)\b)[,:]?\s+|(?:如果|假[如设設]|若|もし|仮に|만약|supongamos(?: que)?|si)\s*)/iu;
const hypotheticalRateMid = /\b(?:if|supposing|assuming)\s+(?=[\p{L}\d])|(?:如果|假[如设設]|もし|仮に|만약)/iu;
const scenarioKeep = /(?:[.;!?。！？]\s*|,\s*|\band\s+)(?:please\s+)?(?:keep|leave|do not (?:change|update)|don['’]t (?:change|update))\s+(?:the\s+)?(?:observed |actual |original |saved |current )?(?:data|records?|graph|chart)(?:\s+(?:as is|the same|unchanged|alone))?[.!?]?\s*$/iu;
const scenarioPart = new RegExp('(?<![\\p{Script=Latin}\\d.,+/%-])(?<count>' + spokenCountToken + ')' +
  '(?![\\p{Script=Latin}\\d/+%-]|[.,](?=[\\d.,]))\\s*(?:(?:sprouts?|seeds? (?:sprouted|germinated)|germinated(?: seeds)?|' +
  'successful(?: trials)?|successes|events?|cases?|correct(?: answers)?|発芽|[发發]芽|발아)\\s*)?(?:/|÷|out\\s+of|divided\\s+by|over|of|de cada|de|entre)\\s*' +
  '(?<total>' + spokenCountToken + ')(?![\\p{Script=Latin}\\d/+%-]|[.,](?=[\\d.,]))', 'giu');
const scenarioCompare = /\b(?:which (?:one|group|plot|tray|batch|rate|is|would|has)|than|higher|greater|larger|better|compare|versus|win|overtake)\b|哪[个個组組]|相比|更[高大]|比較|どちら|어느|compar|cu[aá]l/iu;
const scenarioQuery = /\b(?:how (?:much|high)|which|what|would|could|calculate|give|find|compare)\b|[?？]|多少|何|얼마|cu[aá]nt[oa]/iu;
const unrelatedScenario = /\b(?:how (?:many|long|far|did)|what (?:caused|changed|kind|method)|why|temperature|growth|height|tall|bright(?:er|est|ness)?|mass|light level|chance of causation|also)\b|多[长長]|原因|なぜ|왜/iu;
const gErr = ['For this hypothetical rate, write the number that succeeded and the starting total, e.g. “8 out of 20”. For a comparison, name the group for each changed ratio. The measured chart stays as it is.',
  'Para la tasa hipotética, escribe los casos y el total inicial, p. ej. «8 de 20». Para comparar, indica el grupo de cada proporción modificada. La gráfica observada no cambia.',
  '请写出假设中成功次数和起始总数，例如「20 个里有 8 个」。要比较两组，请标明改用该比例的组。实测图不会改变。',
  '請寫出假設中成功次數和起始總數，例如「20 個裡有 8 個」。要比較兩組，請標明改用該比例的組。實測圖不會改變。',
  '仮定での件数と最初の総数（例：20 個中 8 個）を書いてください。比較するなら、変更する群も指定してください。記録したグラフは変更しません。',
  '가정한 성공 건수와 처음 전체 수(예: 20개 중 8개)를 적어 주세요. 비교하려면 바뀌는 집단도 알려 주세요. 관측 그래프는 바뀌지 않아요.'];

function scopedScenarioGroup(fragment, rows) {
  const names = namedGroups(fragment, rows);
  if (names.length === 1) return names[0];
  if (names.length > 1) return null;
  const ordered = /\b(?:the )?(first|second) (?:group|plot|tray|batch)\b/iu.exec(fragment)?.[1]?.toLowerCase();
  if (ordered) return rows[ordered === 'first' ? 0 : 1];
  const larger = /\b(?:the )?(larger|smaller) (?:group|plot|tray|batch)\b/iu.exec(fragment)?.[1]?.toLowerCase();
  if (larger && rows.length === 2 && rows.every(row => row.denominator) && rows[0].denominator !== rows[1].denominator) {
    return rows.find(row => row.denominator === Math[larger === 'larger' ? 'max' : 'min'](...rows.map(row => row.denominator)));
  }
  return null;
}

const fieldKinds = 'numerator|denominator|count|starting total';
const assignedRate = new RegExp("^(?<group>[\\p{L}\\d -]{1,34}?)(?:['’]s)?\\s+(?:(?:had|has|with)\\s+)?(?:a |the )?" +
  "(?<first>" + fieldKinds + ")(?:\\s+(?:were|was|is|of)|\\s*[:=])?\\s*(?<a>" + spokenCountToken + ")" +
  "\\s*(?:and|;)\\s*(?:its |a |the )?(?<second>" + fieldKinds + ")" +
  "(?:\\s+(?:were|was|is|of)|\\s*[:=])?\\s*(?<b>" + spokenCountToken + ")" +
  "\\s*[,.]\\s*(?<ask>(?:which|what|how|compare|calculate|find|give)\\b[^.?!]{3,130}[?!.]?)$", 'iu');

function namedScenarioComparator(text, rows) {
  const comparator = /\b(?:higher|greater|more|lower|less|larger|smaller|better)\s+(?:than|compared (?:to|with))\s+([^?.!,;]{1,70})/iu.exec(text)?.[1];
  return !comparator || namedGroups(comparator, rows).length === 1 ||
    /^(?:the )?other (?:group|tray|batch|plot)(?:['’]s (?:rate|percentage|proportion))?$/iu.test(comparator.trim());
}

function assignedRateScenario(text, rows) {
  const fields = assignedRate.exec(text)?.groups;
  if (!fields || !rateIdea.test(fields.ask) || questionPlan(fields.ask).units.length !== 1 ||
      unrelatedScenario.test(fields.ask) ||
      /\b(?:actually|actual|recorded|observed|measured|original|separately|as well)\b/iu.test(fields.ask)) return null;
  const owners = rows.filter(row => groupKey(row.name) === groupKey(fields.group));
  const numeratorFirst = /^(?:numerator|count)$/iu.test(fields.first);
  const numeratorSecond = /^(?:numerator|count)$/iu.test(fields.second);
  const comparing = scenarioCompare.test(fields.ask);
  const numerator = readSpokenCount(numeratorFirst ? fields.a : fields.b);
  const denominator = readSpokenCount(numeratorFirst ? fields.b : fields.a);
  if (owners.length !== 1 || !namedScenarioComparator(fields.ask, rows) || numeratorFirst === numeratorSecond || !Number.isInteger(numerator) ||
      !Number.isInteger(denominator) || denominator < 1 || numerator > denominator) return { rows: null, comparing };
  const [owner] = owners;
  const names = namedGroups(fields.ask, rows);
  if (!comparing && names.some(row => row !== owner) || comparing && rows.length !== 2) return { rows: null, comparing };
  const changed = { ...owner, numerator, denominator };
  const working = comparing ? rows.map(row => row === owner ? changed : row) : [changed];
  return working.every(row => Number.isInteger(row.numerator) && row.denominator > 0)
    ? { rows: working, comparing } : { rows: null, comparing };
}

function suppliedRateScenario(text, rows) {
  if (!Array.isArray(rows) || !rows.length || onlyCounts.test(text) || rateMissing.test(text) ||
      conclusion.test(text) || actualRecount.test(text)) return null;
  const query = text.trim().replace(scenarioKeep, '');
  const front = hypotheticalRateLead.exec(query);
  const middle = !front && hypotheticalRateMid.exec(query);
  if (!front && !middle) return null;
  const assumed = query.slice((front ?? middle).index + (front ?? middle)[0].length);
  const assigned = front && assignedRateScenario(assumed, rows);
  if (assigned) return assigned;
  const comparing = scenarioCompare.test(query);
  const patterns = [scenarioPart, ...easternRatio];
  const hits = patterns.flatMap(pattern => [...assumed.matchAll(pattern)]);
  const distinct = new Map(hits.map(hit => [hit.index + ':' + hit[0].length, hit]));
  const parsed = [...distinct.values()].sort((a, b) => a.index - b.index);
  if (!parsed.length) return null; // Let the existing denominator-only path resolve or ask.
  if (questionPlan(query).units.length > 1 || !scenarioQuery.test(query) || !rateIdea.test(query) && !scenarioCompare.test(query) && !/\b(?:what would that be|what do(?:es)? that (?:give|come to))\b/iu.test(query)) return null;
  const reject = { rows: null, comparing };
  if (!namedScenarioComparator(query, rows)) return reject;
  const prompt = patterns.reduce((body, pattern) => body.replace(pattern, ' '), assumed).replace(/^\s*(?:then|now)\s+/iu, '');
  if (parsed.length > 2 || unrelatedScenario.test(prompt) ||
      /\b(?:not|except|rather than|or|unless|only if)\b/iu.test(prompt) ||
      /\b(?:change|update|replace|edit)\s+(?:the\s+)?(?:chart|graph|data|records?)\b/iu.test(prompt)) return reject;
  const proposals = parsed.map((match, index) => {
    const antecedent = assumed.slice(index === 0 ? 0 : parsed[index - 1].index + parsed[index - 1][0].length, match.index);
    const following = assumed.slice(match.index + match[0].length, parsed[index + 1]?.index ?? assumed.length);
    const suffix = /^(?:\s+[\p{L}-]+){0,3}\s+(?:for|in|en|para)\s+([^,;?.!]{1,40})(?=$|[,;?.!]|\s+(?:and|as opposed|versus)\b)/iu.exec(following);
    const incoming = antecedent.split(/[,;.!?，；]\s*|\s+(?:and|versus)\s+/iu).at(-1);
    const fromLead = scopedScenarioGroup(incoming, rows) ??
      (middle && parsed.length === 1 && /\b(?:it|that (?:group|plot))\b/iu.test(incoming)
        ? scopedScenarioGroup(query.slice(0, middle.index), rows) : null);
    const fromTail = suffix && scopedScenarioGroup(suffix[1], rows);
    const owner = fromLead ?? fromTail;
    const numerator = readSpokenCount(match.groups.count), denominator = readSpokenCount(match.groups.total);
    return { owner, incoming, numerator, denominator,
      valid: Number.isInteger(numerator) && Number.isInteger(denominator) && denominator > 0 && numerator <= denominator && (!fromLead || !fromTail || fromLead === fromTail) };
  });
  if (proposals.some(item => !item.valid) || proposals.length > 1 &&
      new Set(proposals.map(item => item.owner).filter(Boolean)).size !== proposals.length ||
      comparing && proposals.some(item => !item.owner)) return reject;
  // Do not skip a second unparsed number (including a malformed ratio).
  const withoutLabels = rows.reduce((body, row) => body.replaceAll(new RegExp(groupKey(row.name).replace(/[.*+?^$\\{}()|[\]]/gu, '\\$&'), 'giu'), ''), prompt);
  if (/\d/u.test(withoutLabels)) return reject;
  if (!comparing) {
    return { rows: proposals.map(item => ({ name: item.owner?.name, numerator: item.numerator, denominator: item.denominator })), comparing };
  }
  const compared = rows.map(row => {
    const changed = proposals.find(item => item.owner === row);
    return changed ? { ...row, numerator: changed.numerator, denominator: changed.denominator } : row;
  });
  return compared.length === 2 && compared.every(row => Number.isInteger(row.numerator) && row.denominator > 0)
    ? { rows: compared, comparing } : reject;
}

// In a rate comparison, a newly introduced group is an operand, not a
// description of either observed row. Keep the premise and the benchmark
// separate before the recorded-read or learner-feedback routes can fire.
const introducedCohort = /\b(?:another|third|extra|additional|new|hypothetical|imaginary|imagined|invented|made[- ]up|pretend|possible|separate|one more)\s+(?:(?:test|trial|seed|germination|practice|hypothetical|extra|third)\s+){0,2}(?:groups?|trays?|plots?|beds?|batches?|samples?|cohorts?|classes?|teams?)\b|(?:另(?:外)?一(?:个|個|组|組)|第三(?:个|個|组|組)|额外|額外|新增|假[设設]的|虚构|虛構)(?:.{0,5})(?:组|組|托盘|托盤|样本|樣本)|(?:別|三つ目|仮定)の(?:グループ|群)|(?:세 번째|다른|가상의|추가) (?:집단|그룹)|\b(?:otro|tercer|nuevo|hipot[eé]tico) (?:grupo|lote|equipo)\b/iu;
const comparativeRate = /\b(?:compar(?:e|ed|ing|ison)|than|versus|vs\.?|beat|exceed\p{L}*|outpac\p{L}*|outperform\p{L}*|overtak\p{L}*|higher|lower|greater|smaller|larger|above|below|ahead|which (?:group|one|tray|plot|batch))\b|比|哪[个個组組]|更[高低大]|どちら|어느|compar|mayor|menor/iu;
const rateSubject = '[\\p{L}][\\p{L}\\d-]{0,28}(?:[ \\t]+[\\p{L}][\\p{L}\\d-]{0,20}){0,2}';
const rateNoun = '(?:(?:germination|sprouting|success|recorded|observed|measured)\\s+){0,2}(?:rates?|proportions?|percentages?)';
const rateOwners = [
  new RegExp("(?<![\\p{L}\\d])(?<owner>" + rateSubject + ")['’]s\\s+" + rateNoun + "\\b", 'giu'),
  new RegExp('\\b' + rateNoun + '\\s+(?:for|of)\\s+(?<owner>' + rateSubject + ')(?=\\s+(?:higher|lower|than|with|to|compare|exceed|top)\\b|[.,?!]|$)', 'giu'),
  new RegExp('\\b(?:than|exceed|compare (?:it|that) with)\\s+(?<owner>' + rateSubject + ")(?=['’]s(?:[.?!,]|\\s*$))", 'giu'),
  /(?:^|[。.!?；;,，])\s*(?<owner>[\p{L}\d]{1,14}(?:[组組]|(?:托|[试試]验)[盘盤]))(?:的)?(?:[发發]芽)?(?:率|比例)/gu,
];
const rateOwnerKey = value => groupKey(value)
  .replace(/^(?:(?:does|did|would|could|is|was|what|which|are|has|have|the|a|an|and|or|compare|with|than|against|versus|to|of|for)\s+)+/iu, '')
  .replace(/^(?:group|tray|bed|plot|pan|batch|cohort)\s+/iu, '')
  .replace(/\s+(?:group|tray|bed|plot|pan|batch|cohort)$|(?:[组組]|托[盘盤])$/iu, '');
const genericRateOwner = /^(?:our chart|this chart|it|its|(?:the )?(?:first|second|other|same|recorded|observed|measured|existing|saved|each|both|current|germination|sprouting|success|chart|group|tray|bed|plot|batch|pan|rate)(?: one)?|[这這那哪](?:[个個一两兩三些])?|[该該每各两兩])$/iu;
function namedRateOwners(query) {
  const owners = rateOwners.flatMap(pattern => [...query.matchAll(pattern)]
    .map(match => rateOwnerKey(match.groups.owner)));
  return [...new Set(owners.filter(owner => owner && !genericRateOwner.test(owner)))];
}

const scopeQuestion = /(?:^|[.,;?!。！？；，]\s*)(?:(?:so|and|then|now)\s+)*(?:would|could|can|does|did|is|are|which|what|how|compare)\b|[。，？；](?=\s*(?:它|其|这|這|能|可|哪))/giu;
const unmeasuredTotal = /\b(?:no|without (?:any|a|the)?|unknown) (?:starting |original )?(?:total|denominator|number (?:planted|tested)|group size)\b|\b(?:total|denominator|number (?:actually |originally )?(?:planted|tested)|number of seeds) (?:was |is |has been )?(?:(?:not|never) (?:given|provided|recorded|reported|specified|stated|known)|unknown|missing|unavailable)\b|\b(?:nobody|no one|i don['’]t know|i haven['’]t (?:given|said|recorded))[^.?!]{0,50}\b(?:how many|the total)\b|(?:不知道|没有|沒有|未[给給]|没[说說给給]|總數未知|总数未知).{0,18}(?:总数|總數|分母|多少|粒)|分母.{0,9}(?:未知|不明|没|沒)/iu;
const totalQuantity = /\b(?:how many|sowing quantity|starting total|sample size|number (?:of .*? )?(?:planted|tested|started))\b|(?:播种|播種|种下|種下|起始|一共|总共|總共).{0,14}(?:多少|[总總][数數])/iu;
const measurementGap = /\b(?:did(?: not|n['’]t)|never|no one|nobody|not|unknown|missing|unavailable|aren['’]t sure|not sure|couldn['’]t)\b|(?:没有|沒有|未|没|沒|不清楚|不暁得).{0,8}(?:[记記]|[录錄]|[数數]|量|测|測|知|说|說)|(?:不知道|不清楚)/iu;
function missingStartingTotal(text) {
  return rateMissing.test(text) || unmeasuredTotal.test(text) ||
    text.split(/[.!?。！？;；]+/u).some(clause => totalQuantity.test(clause) && measurementGap.test(clause));
}
const hypotheticalCount = new RegExp('(?:' + spokenCountToken + ')\\s+(?:sprouts?|sprouted|germinated|seedlings?|successes?|(?:seeds?|trials?)\\s+(?:sprout(?:ed)?|germinat(?:e|ed)|succeeded|were successful))\\b|(?:' + spokenCountToken + ')\\s*[粒颗顆个個]?\\s*(?:种子|種子)?\\s*[发發]芽|[发發]芽\\s*(?:了\\s*)?(?:' + spokenCountToken + ')\\s*[粒颗顆个個]', 'iu');
const premiseOwner = /^(?:(?:the|a|an) )?(?:(?:new|extra|additional|third|hypothetical|imaginary) )?(?:(?:group|tray|plot|bed|batch|cohort) (?:named |called )?)?(?<name>[\p{L}][\p{L}\d-]*(?:[ \t]+[\p{L}][\p{L}\d-]*){0,2}?)\s*(?:[:,]|(?:had|got|produced|recorded|showed|has|with)\b\s+)/iu;
const pairedOperand = new RegExp('^(?:(?:a|an|the) )?(?:(?:another|third|new|extra|additional|hypothetical) )?(?:group|tray|plot|bed|batch|cohort)\\s+' +
  '(?:named |called )?(?<name>[\\p{L}][\\p{L}\\d-]{0,25}(?: [\\p{L}\\d][\\p{L}\\d-]{0,19}){0,2}?)\\s*(?::\\s*|\\s+(?:had|has|got|recorded|produced)\\s+)' +
  '(?<count>' + spokenCountToken + ')(?:\\s+(?:sprouts?|seeds?\\s+(?:sprouted|germinated)|successes?))?\\s+(?:out of|of)\\s+' +
  '(?<total>' + spokenCountToken + ')(?:\\s+(?:seeds?|trials?|tested|planted|germinated|that were planted|seeds?\\s+(?:planted|tested|germinated)))?' +
  '[,.;]\\s*(?<comparison>(?:(?:would|could|does|is)\\s+(?:its|that group[’\\x27]s)\\s+(?:(?:germination|success|sprouting) )?(?:rate|proportion|percentage)\\s+(?:(?:be )?(?:higher|lower|greater|larger|smaller) than|exceed)|compare (?:its|that group[’\\x27]s) (?:(?:germination|success|sprouting) )?(?:rate|proportion|percentage) (?:with|to))\\s+[^.?!;]+)[.?!]?$', 'iu');

function additionalRateComparison(text, rows) {
  if (!Array.isArray(rows) || !rows.length || actualRecount.test(text) || startsFreshMaterial(text) ||
      !explicitRateAsk.test(text)) return null;
  const query = text.trim().replace(scenarioKeep, '');
  const cue = hypotheticalRateLead.exec(query) ??
    /^(?:(?:then )?(?:pretend|picture|consider|say|take|think of))\s+(?:that\s+)?/iu.exec(query) ?? hypotheticalRateMid.exec(query);
  const premise = cue ? query.slice(cue.index + cue[0].length) : query;
  const breakAt = [...premise.matchAll(scopeQuestion)].find(match => match.index > 0)?.index;
  const statement = breakAt === undefined ? premise : premise.slice(0, breakAt);
  const comparison = breakAt === undefined ? query : premise.slice(breakAt);
  if (!comparativeRate.test(comparison) && !(breakAt !== undefined && namedGroups(comparison, rows).length)) return null;

  // Identify what was counted separately from the chart row named as the benchmark.
  const owner = premiseOwner.exec(statement)?.groups.name;
  const savedOwners = namedGroups(statement, rows);
  const savedOwner = owner && savedOwners.some(row => rateOwnerKey(row.name) === rateOwnerKey(owner));
  const unrecordedOwner = owner && !savedOwner && !/^(?:i|we|you|they|he|she|it|the (?:first|second|other)|both|each)(?:\s|$)/iu.test(owner);
  const missing = missingStartingTotal(query);
  const independentCount = !savedOwner && hypotheticalCount.test(statement) && (unrecordedOwner || !savedOwners.length);
  const hasNewOwner = namedRateOwners(comparison).some(name => !rows.some(row => rateOwnerKey(row.name) === name));
  const introducesOperand = hasNewOwner || introducedCohort.test(query) || independentCount && Boolean(cue || missing);
  if (!introducesOperand) return null;
  const candidate = !missing && pairedOperand.exec(premise)?.groups;
  if (candidate) {
    const numerator = readSpokenCount(candidate.count);
    const denominator = readSpokenCount(candidate.total);
    const benchmark = candidate.comparison.replace(/^.*(?:\bthan|\bexceed|\bwith|\bto)\s+/iu, '')
      .replace(/^(?:the )?(?:recorded|observed|measured) (?:rate|proportion|percentage) (?:for|of)\s+/iu, '')
      .replace(/['’]s(?:\s+(?:(?:recorded|actual|observed|measured|germination) ){0,2}(?:rate|proportion|percentage))?$/iu, '')
      .trim();
    const recorded = rows.find(row => groupKey(row.name) === groupKey(benchmark));
    if (recorded && !namedGroups(candidate.name, rows).length &&
        [numerator, denominator, recorded.numerator, recorded.denominator].every(Number.isInteger) &&
        denominator > 0 && numerator >= 0 && numerator <= denominator && recorded.denominator > 0 &&
        recorded.numerator >= 0 && recorded.numerator <= recorded.denominator) {
      return { type: 'rate-scenario', rows: [{ name: candidate.name, numerator, denominator }, recorded], comparing: true, wholeTurn: true, explicitOperands: true };
    }
  }
  return { type: 'rate-operand-open', wholeTurn: true };
}

const needComparedOperand = [
  'The added group’s count alone does not tell us its rate. What was its starting total? Give both numbers for that same group (for example, “a new group named Pine had 8 out of 20”) and name the recorded group to compare. The chart stays unchanged.',
  'El recuento del grupo añadido no basta para calcular su tasa. ¿Cuál era su total inicial? Da ambos números de ese mismo grupo (por ejemplo, «Teal: 8 de 20») e indica el grupo registrado para comparar. La gráfica no cambia.',
  '只知道新增组发芽的数量，不能算出它的发芽率。这个假设组的起始总数是多少？请给出同一组的发芽数和总数（如「Teal 组 20 粒中 8 粒发芽」），并指明和哪组实测数据比较。实测图不变。',
  '只知道新增組發芽的數量，不能算出它的發芽率。這個假設組的起始總數是多少？請給出同一組的發芽數和總數（如「Teal 組 20 粒中 8 粒發芽」），並指明和哪組實測資料比較。實測圖不變。',
  '追加した群の件数だけでは割合は分かりません。その群の最初の総数はいくつですか。同じ群の件数と総数（例：Teal 群は20個中8個）と、比較する記録上の群を示してください。記録のグラフは変わりません。',
  '추가한 집단의 건수만으로는 비율을 알 수 없어요. 그 집단의 처음 전체 수는 얼마였나요? 같은 집단의 건수와 전체 수(예: Teal 집단 20개 중 8개), 그리고 비교할 기록의 집단을 알려 주세요. 기록 그래프는 그대로예요.',
];
const explicitActualView = /^(?:(?:back|return) to (?:the )?(?:current|recorded|observed|measured|actual) (?:chart|records?|data)|(?:use|using|from|on) (?:the )?(?:current|recorded|observed|measured|actual) (?:chart|records?|data)|(?:which|what|show|give|tell|compare)\b[^.!?]{0,44}\b(?:actual|recorded|observed|measured) (?:rates?|proportions?|percentages?|counts?)|(?:使用|按|用|回到)(?:当前|當前|实测|實測)(?:图|圖|表|数据|數據))/iu;

export function rateOperandIntent(text, context, session) {
  const frame = context?.inference;
  if (frame?.type !== 'rates' || startsFreshMaterial(text) || actualRecount.test(text)) return null;
  const comparison = additionalRateComparison(text, frame.rows);
  if (comparison) return comparison;
  if (!session?.problem?.confirmed || inferenceInterest(text) || suppliedRateScenario(text, frame.rows)) return null;

  const { affirmative, unavailable } = quantitativeScope(text, { domain: 'science', labels: frame.rows.map(row => row.name) });
  const recordedChart = affirmative === 'current' && /\bwhich\b|哪[个個组組]|cu[aá]l|どちら|어느/iu.test(text);
  const named = namedRateOwners(text);
  const recordedPair = /^(?:compare|which)\b/iu.test(text) && named.length === 2 &&
    named.every(name => frame.rows.some(row => rateOwnerKey(row.name) === name)) &&
    !prospective.test(text) && !/\d/u.test(text);
  if (!unavailable && (recordedChart || recordedPair) && comparativeRate.test(text) && questionPlan(text).units.length === 1) {
    return { type: 'science-inference', frame, chartRead: true };
  }
  if (explicitActualView.test(text)) return null;
  const prior = session.messages.findLast(message => message.role === 'assistant' && message.active !== false &&
    message.problemRevision === session.problem.revision &&
    (message.rateOperandPending || message.rateOperandResolved ||
      message.id === session.sceneMessageId || message.source === 'verified' || message.quantitativeSourceResolved));
  if (prior?.rateOperandPending?.sceneVersion === session.sceneVersion &&
      (explicitRateAsk.test(text) || comparativeRate.test(text) || hypotheticalRateLead.test(text))) {
    return { type: 'rate-operand-open', wholeTurn: true };
  }
  if (prior?.rateOperandResolved?.sceneVersion === session.sceneVersion &&
      comparativeRate.test(text) && /\b(?:it|its|that (?:group|tray|plot|batch))\b|^(?:它|該[组組]|该组|その群|그 집단)/iu.test(text)) {
    return { type: 'rate-operand-reference', wholeTurn: true };
  }
  return null;
}

const chooseRateOperand = [
  'Which group do you want to compare? Name the group from the example or say “current chart” to use the recorded rows.',
  '¿Qué grupo quieres comparar? Nombra el del ejemplo o indica «gráfica actual» para usar los datos registrados.',
  '你想比较哪一组？写出假设中的组名，或说「当前图表」来比较已有的实测组。',
  '你想比較哪一組？寫出假設中的組名，或說「目前圖表」來比較已有的實測組。',
  'どの群を比較しますか。例の群名を指定するか、記録値なら「現在のグラフ」と書いてください。',
  '어느 집단을 비교할까요? 예시의 집단 이름을 쓰거나, 기록값을 볼 때는 “현재 그래프”라고 해 주세요.',
];
const hypotheticalRateCopy = [
  'In the hypothetical case: {values}.', 'En el caso hipotético: {values}.',
  '只按假设计算：{values}。', '只按假設計算：{values}。',
  '仮定の場合：{values}。', '가정한 경우: {values}.',
];
const hypotheticalWinnerCopy = [
  'Higher rate under this assumption: {winner}. Unchanged groups use their recorded numbers.',
  'Mayor tasa en este supuesto: {winner}. Para los demás grupos se mantienen los datos registrados.',
  '假设下较高的比例：{winner}。未改动的组仍按实测数计算。',
  '假設下較高的比例：{winner}。未改動的組仍按實測數計算。',
  'この仮定で割合が高いのは {winner} です。変更していない群には記録値を使っています。',
  '이 가정에서 더 높은 비율: {winner}. 바뀌지 않은 집단에는 관측값을 사용했어요.',
];

function readRateScenario(intent) {
  const { rows, comparing } = intent;
  if (!rows) return { ...clarifyBlock(block(gErr)), preservePlan: true };
  const facts = [];
  if (comparing) facts.push(block(hypotheticalWinnerCopy.map((line, index) => line.replace('{winner}', rankOf(rows,
    rows[0].numerator * rows[1].denominator - rows[1].numerator * rows[0].denominator)[index]))));
  facts.push(block(rateCopy.held));
  return { ...attemptFeedback(block(copy.compareRates), block(hypotheticalRateCopy,
    { values: rows.map(row => (row.name ? row.name + ' · ' : '') + rateEquation(row)).join(' · ') }),
    facts, source('science.evidence.inference', '用假设的分子和分母计算，不修改实测数据')),
    branchScope: 'hypothesis', ...(intent.explicitOperands ? { rateOperandResolved: true } : {}) };
}


export function rateAttemptIntent(text, context) {
  const frame = context?.inference;
  if (frame?.type !== 'rates' || fresh.test(text) || actualRecount.test(text) || prospective.test(text) ||
      hypotheticalRateLead.test(text)) return null;
  const rows = frame.rows;
  const prose = spokenRateWork(text, rows);
  const exactMetric = body => rankedCount.test(body) && positiveRank.test(body) && namedGroups(body, rows).length > 0;
  const attempt = anchoredAttempt(text, body => isCountRateClaim(body, rows) || Boolean(prose) || exactMetric(body),
    { assertion: Boolean(prose) || isCountRateClaim(text, rows) || exactMetric(text), questionClaim: true });
  const scopedFallback = !attempt && !startsFreshMaterial(text) && !causes.test(text) &&
    activeRateDiscussion(text, rows) && (matchNamedGroup(text, rows) || bareRateReview.test(text));
  if (!attempt && !scopedFallback || attempt && causes.test(attempt.claim)) return null;
  if (scopedFallback) return { type: LEARNING_ATTEMPT, frame, attempt: { body: text, claim: text, unclear: true } };
  const candidate = matchNamedGroup(attempt.claim, rows);
  const cue = rateIdea.test(text) || pooling.test(attempt.body) || countIdea.test(attempt.body) ||
    isCountRateClaim(attempt.body, rows) || Boolean(prose);
  const arithmetic = /\d+\s*(?:\/|÷|=|>)|%|\bpercent\b|por ciento/iu.test(attempt.body);
  if (!cue && !arithmetic && !candidate) return null;
  return { type: LEARNING_ATTEMPT, frame, attempt, prose };
}


const rateLearnerStance = /\b(?:i|we)\s+(?:(?:would|should|have|had|then|first|just|also)\s+){0,3}(?:us(?:e|ed|ing)|count\w*|put|pick\w*|divid\w*|compar\w*|took|tak\w*|got|wrote|writ\w*|read|tri\w*|work\w*|treat\w*|start\w*)\b|\bmy (?:working|work|calculation|numerator|divisor|denominator|answer|fraction)\b|我(?:是|的|算|把|用|先|数|數|写|寫|拿|选|選|觉得|覺得)|[(（](?:我的|我)[)）]|(?:mi|mis) (?:c[aá]lculos?|respuesta)|제 (?:답|계산)|私の計算/iu;
const bareRateReview = /(?:^|\s)(?:right|correct|did i (?:read|calculate|count|divide|use|choose)|does that (?:mean|make sense|give)|is (?:that|this|my)|where (?:is|did)|which (?:part|step)|(?:can|could) you (?:check|show me|tell me)|how (?:should|do) (?:i|we))\b|对不对|對不對|对吗|對嗎|[哪那]一步|这样|這樣|算错|算錯|对吗|對嗎|合っていますか|맞나요/iu;
const seedStudy = /\b(?:germinat\p{L}*|sprout\p{L}*|seeds?|shoots?|seedlings?|plant(?:ed|ing)|numerator|divisor|denominator|starting total|of the [\p{L}\d]+ *(?:seeds|ones))\b|发芽|發芽|种下|種下|种了|種了|播种|播種|发了|發了|分[子母之]|種子|발아|발아율|germin\p{L}*/iu;
const ambiguousSpokenRate = /[?？][^\s]*.+$|\b(?:rather than|instead of|either|or|unless|i did not use|didn['’]t use|cannot tell)\b|或者|不确定|不確定|没有用|沒有用/iu;
const heardNumber = name => '(?<![\\p{Script=Latin}\\d.,+/%-])(?<' + name + '>' + spokenCountToken +
  ')(?![\\p{Script=Latin}\\d/+%]|[.,](?=[\\d.,]))';
const observedEvent = '(?:sprouts?|germinated(?: seeds)?|sprouted(?: seeds)?|seeds? (?:that )?(?:sprouted|germinated|came up)|ones? (?:that )?(?:sprouted|germinated|came up)|(?:that )?(?:came up|sprouted|germinated)|success(?:es|ful trials?)?|correct(?: answers)?|cases?|events?)';
const plantedEvent = '(?:seeds?(?: (?:originally )?(?:planted|tested|sown))?|ones? (?:we|i|they) (?:planted|started with|tested)|planted seeds?|seeds? (?:we|i|they) (?:planted|started with|tested)|total(?: seeds?)?|trials?|tested|starters?|planted|starting seeds?)';
const countedPrefix = '(?:the\\s+)?(?:(?:original|starting|group)(?: count| number| total| size)? (?:of\\s+)?|(?:total|all) (?:of\\s+)?)?';
const simpleRatio = new RegExp(heardNumber('count') + '(?:\\s+' + observedEvent + ')?\\s*(?:/|÷|out\\s+of\\b|over\\b|among\\b|divided\\s+by\\b|of\\b|de cada\\b|entre\\b)\\s*' +
  countedPrefix + heardNumber('total'), 'giu');
const spokenDivision = new RegExp(heardNumber('count') + '(?:\\s+' + observedEvent + ')?\\s+and\\s+(?:then\\s+)?' +
  '(?:divided|divide|dividing)\\s+(?:(?:it|that)\\s+)?(?:by|over)\\s+' + countedPrefix + heardNumber('total'), 'giu');
const dividedRatio = new RegExp('\\b(?:divid(?:e|ed|ing)|split(?:ting)?)\\s+(?:the\\s+)?' + heardNumber('count') +
  '(?:\\s+' + observedEvent + ')?\\s+(?:by|over)\\s+' + countedPrefix + heardNumber('total'), 'giu');
const easternRatio = [
  new RegExp(heardNumber('count') + '\\s*(?:[个個颗顆粒枚])?(?:\\s*(?:发芽|發芽|出芽|粒種子|粒种子|成功|的种子|的種子))?\\s*(?:除以|除|比上|/|÷)\\s*' +
    '(?:(?:[这這该該]组|[这這该該]組)?(?:原来|原來|起始|原先|实际|實際|种下|種下|播种|播種|分母|总共|總共|共有|有|总数|總數|的|为|為)\\s*){0,5}' + heardNumber('total'), 'giu'),
  new RegExp(heardNumber('total') + '\\s*(?:[个個颗顆粒枚])?\\s*(?:分之|个里|個裡|颗里|顆裡|粒里|粒裡|[个個颗顆粒枚]?(?:中|裡|里)|分の|중)\\s*' +
    '(?:(?:有|其中|发芽(?:了|的有)?|發芽(?:了|的有)?|成功的有)\\s*)?' + heardNumber('count'), 'giu'),
];
const spokenFields = {
  count: [
    new RegExp('\\b(?:numerator|(?:sprouted|germinated|success) count|number (?:that )?(?:sprouted|germinated|succeeded))\\s*(?:(?:of|as|is|was|of only)\\s*|[:=]\\s*)?' +
      heardNumber('count'), 'giu'),
    new RegExp(heardNumber('count') + '\\s+' + observedEvent + '\\b', 'giu'),
    new RegExp(heardNumber('count') + '\\s+(?:in|for|as) (?:my |the )?(?:numerator|top(?: number)?)\\b', 'giu'),
    new RegExp('(?:分子|发芽量|發芽量|[发發]芽(?:种子|種子)?|出芽|成功(?:的数量|的數量|次数|次數)?)\\s*(?:[是为為有了的]|的有|:|=|用的|算作|算成|算了){0,4}\\s*' +
      heardNumber('count'), 'giu'),
    new RegExp(heardNumber('count') + '\\s*(?:[个個颗顆粒枚])?\\s*(?:[发發]芽(?:的|了)?|出芽|成功了)', 'giu'),
  ],
  total: [
    new RegExp('\\b(?:denominator|divisor|starting (?:count|total|size|number)|group size|original (?:count|total))\\s*(?:(?:of|as|is|was)\\s*|[:=]\\s*)?' +
      heardNumber('total'), 'giu'),
    new RegExp('\\b(?:planted|tested|started with|sowed|had a total of)\\s+(?:exactly\\s+)?' + heardNumber('total') +
      '(?:\\s+' + plantedEvent + '\\b)?', 'giu'),
    new RegExp(heardNumber('total') + '\\s+(?:in|for|as) (?:my |the )?(?:denominator|divisor|bottom(?: number)?)\\b', 'giu'),
    new RegExp(heardNumber('total') + '\\s+' + '(?:planted seeds?|starting seeds?|seeds? (?:originally )?(?:planted|tested|sown)|seeds? (?:we|i|they) (?:planted|started with|tested))\\b', 'giu'),
    new RegExp('(?:分母|起始(?:的)?(?:总数|總數|數量|数量)?|总共|總共|种下|種下|种了|種了|播种|播種|原有|原先(?:有)?|本来(?:有)?|本來(?:有)?)\\s*(?:[是为為有了的]|[:=]|用的|算作|算成|算了){0,4}\\s*' +
      heardNumber('total'), 'giu'),
  ],
};

function scopedRateRow(fragment, rows) {
  const direct = matchNamedGroup(fragment, rows) ?? scopedScenarioGroup(fragment, rows);
  if (direct) return direct;
  // A short row suffix is valid only if it is unique in the saved observations.
  const short = [...fragment.matchAll(/(?:\b(?:group|tray|plot|batch|sample)\s+([A-Za-z0-9-]{1,15})\b|([A-Za-z0-9-]{1,15})(?:组|組))/giu)]
    .map(match => groupKey(match[1] ?? match[2]));
  const matches = rows.filter(row => short.includes(groupKey(row.name).split(/\s+/u).at(-1)));
  return matches.length === 1 ? matches[0] : null;
}

function activeRateDiscussion(text, rows) {
  return !actualRecount.test(text) && !hypotheticalRateLead.test(text) && !prospective.test(text) &&
    (seedStudy.test(text) || rateIdea.test(text) || countIdea.test(text) || Boolean(scopedRateRow(text, rows) && /除以|比上|分之|\bdivide\b|\bover\b|\d+\s*\//iu.test(text))) && (bareRateReview.test(text) ||
      rateLearnerStance.test(text) || Boolean(scopedRateRow(text, rows) && /\b(?:so|because|since)\b|所以|因为|因為/iu.test(text)));
}

function spokenRateWork(text, rows) {
  if (!rows.length || !activeRateDiscussion(text, rows) || ambiguousSpokenRate.test(text.trim().slice(0, -1))) return null;
  const pieces = text.split(/[.!?。！？;\n；]+(?!\d)/u).map(part => part.trim()).filter(Boolean);
  const all = [];
  for (const piece of pieces) {
    const row = scopedRateRow(piece, rows) ?? scopedRateRow(text, rows);
    if (!row) continue;
    const direct = [simpleRatio, spokenDivision, dividedRatio, ...easternRatio].flatMap(pattern => [...piece.matchAll(pattern)]);
    const reports = new Map();
    for (const read of direct) {
      const index = read.index, end = index + read[0].length;
      const count = readSpokenCount(read.groups.count), total = readSpokenCount(read.groups.total);
      if (!Number.isInteger(count) || !Number.isInteger(total) || !total) continue;
      reports.set(index + ':' + end, { row, count, total, index, end });
    }
    const unique = new Map([...reports.values()].map(step => [step.count + ':' + step.total, step]));
    if (unique.size > 1) return null;
    if (unique.size === 1) {
      all.push(unique.values().next().value);
      continue;
    }
    const fields = Object.fromEntries(Object.entries(spokenFields).map(([role, patterns]) => {
      const hits = new Set(patterns.flatMap(pattern => [...piece.matchAll(pattern)].map(hit => readSpokenCount(hit.groups[role]))).filter(Number.isInteger));
      return [role, hits.size === 1 ? hits.values().next().value : hits.size ? null : undefined];
    }));
    if (Object.values(fields).includes(null)) return null;
    if (fields.count !== undefined || fields.total > 0) all.push({ row, ...fields });
  }
  return all.length && rows.every(row => ['count', 'total'].every(role =>
    new Set(all.filter(step => step.row === row).map(step => step[role]).filter(Number.isInteger)).size <= 1)) ? all : null;
}

const spokenCheckCopy = [
  'The value you used matches its role in the record. Now use that group’s count divided by its own starting total.',
  'El valor que usaste coincide con su papel en el registro. Divide el recuento del grupo por su propio total inicial.',
  '你提到的这一步与实测记录相符。计算比例时，把这组的次数除以自己的起始总数。',
  '你提到的這一步與實測紀錄相符。計算比例時，把這組的次數除以自己的起始總數。',
  '挙げた値は記録の対応する値と一致します。割合はその群の件数を、その群の最初の総数で割ります。',
  '사용한 값이 기록에서 맡는 역할과 맞아요. 그 집단의 건수를 그 집단의 처음 전체 수로 나누세요.',
];
const heldRateEvidence = [
  'To compare the observed rates, use the groups’ own starting totals: {values}.',
  'Para comparar las tasas observadas, usa el total inicial de cada grupo: {values}.',
  '比较实测比例时，用各组各自的起始总数：{values}。',
  '比較實測比例時，用各組各自的起始總數：{values}。',
  '記録された割合は、群ごとに最初の総数を使って比べます。{values}',
  '관측 비율을 비교할 때는 집단마다 처음 전체 수를 사용하세요. {values}',
];

function rateEvidenceClarification(choose, rows) {
  if (!rows.every(row => Number.isInteger(row.numerator) && row.denominator > 0)) {
    return { ...clarifyBlock(choose), preservePlan: true };
  }
  const contrast = block(heldRateEvidence, { values: rows.map(row => row.name + ' · ' + rateEquation(row)).join(' / ') });
  return { ...clarifyBlock(block(choose.lines.map((line, i) => line + ' ' + contrast.lines[i]))), preservePlan: true };
}

const learnerRateCopy = {
  locate: [
    'For {groups}, which group did you mean and what did you divide by what?',
    'De {groups}, ¿qué grupo querías decir y qué dividiste entre qué?',
    '{groups} 中你说的是哪一组？计算时你用哪个数除以哪个数？',
    '{groups} 中你說的是哪一組？計算時你用哪個數除以哪個數？',
    '{groups} のどの群について、何を何で割りましたか。',
    '{groups} 중 어느 집단인가요? 어떤 수를 무엇으로 나눴나요?',
  ],
  count: [
    'Start with {group}’s numerator. You used {used}; the record shows {expected} counted events.',
    'Empieza por el numerador de {group}. Usaste {used}; el registro indica {expected} casos.',
    '先核对 {group} 的分子。你用了 {used}，记录中的实测次数是 {expected}。',
    '先核對 {group} 的分子。你用了 {used}，紀錄中的實測次數是 {expected}。',
    '{group} の分子を先に確認しましょう。入力は {used}、記録された件数は {expected} です。',
    '{group}의 분자부터 확인하세요. 쓴 값은 {used}이고 실제 관측 건수는 {expected}예요.',
  ],
  total: [
    'Start with {group}’s denominator. You used {used}; this group started with {expected}.',
    'Empieza por el denominador de {group}. Usaste {used}; el total inicial de ese grupo es {expected}.',
    '先核对 {group} 的分母。你用了 {used}，这组自己的起始总数是 {expected}。',
    '先核對 {group} 的分母。你用了 {used}，這組自己的起始總數是 {expected}。',
    '{group} の分母を先に確認しましょう。使った {used} ではなく、この群の最初の総数は {expected} です。',
    '{group}의 분모부터 확인하세요. 쓴 값은 {used}이고 이 집단의 처음 전체 수는 {expected}예요.',
  ],
  percent: [
    '{group}’s count and total match the record. Recheck the conversion to percent: {equation}.',
    'El recuento y el total de {group} coinciden con el registro. Revisa cómo pasas a porcentaje: {equation}.',
    '{group} 的次数和总数与记录相符。核对化成百分数的一步：{equation}。',
    '{group} 的次數和總數與紀錄相符。核對化成百分數的一步：{equation}。',
    '{group} の件数と総数は記録どおりです。百分率に直す計算を確認しましょう。{equation}',
    '{group}의 건수와 전체 수는 기록과 같아요. 백분율로 바꾸는 단계를 확인하세요. {equation}',
  ],
  pooled: [
    'The first step to change is the divisor. The combined total {total} describes both groups together. For each group, divide by its own starting total.',
    'Lo primero que debes cambiar es el divisor. El total {total} reúne los dos grupos. Usa el total inicial de cada grupo.',
    '先改除数。合计 {total} 是两组合在一起的总数。各组的比例要除以自己组的起始总数。',
    '先改除數。合計 {total} 是兩組合在一起的總數。各組的比例要除以自己組的起始總數。',
    '最初に割る数を見直しましょう。合計 {total} は二つの群を合わせた数です。各群の最初の総数で割ります。',
    '처음 고칠 단계는 나누는 수예요. {total}은 두 집단을 합친 값이에요. 각 집단의 처음 전체 수로 나누세요.',
  ],
  written: [
    'The written count and starting total match the record. Compare the proportions from the two quotients.',
    'El recuento y el total inicial escritos coinciden con el registro. Compara las proporciones a partir de los cocientes.',
    '你写出的次数和起始总数与记录相符。下一步比较各自算出的比例。',
    '你寫出的次數和起始總數與紀錄相符。下一步比較各自算出的比例。',
    '書いた件数と最初の総数は記録どおりです。次に割り算で出した割合を比べましょう。',
    '쓴 건수와 처음 전체 수가 기록과 같아요. 이제 각각의 몫으로 구한 비율을 비교하세요.',
  ],
  observed: [
    'Your counts are right: {pair}. For the proportion, use the starting total of each group. There were {totals}, respectively.',
    'Tus recuentos coinciden: {pair}. Para la proporción, usa el total inicial de cada grupo. Son {totals}, respectivamente.',
    '你的实测次数写对了：{pair}。求比例时要分别除以各组的起始总数，它们依次是 {totals}。',
    '你寫的實測次數正確：{pair}。求比例時要分別除以各組的起始總數，依次是 {totals}。',
    '記録件数は合っています。{pair}。割合を比べるときは、群ごとに最初の総数で割ります。順に {totals} です。',
    '쓴 관측 건수는 맞아요. {pair}. 비율은 집단별로 처음 전체 수를 나누어 구하세요. 처음 전체 수는 각각 {totals}예요.',
  ],
  readPercent: [
    'Check {group} against the recorded numbers: {equation}. You wrote {stated}%.',
    'Comprueba {group} con los datos registrados: {equation}. Escribiste {stated}%.',
    '对照 {group} 的实测数：{equation}。你写的是 {stated}%。',
    '對照 {group} 的實測數：{equation}。你寫的是 {stated}%。',
    '{group} の記録と比べましょう。{equation}。あなたの計算は {stated}% です。',
    '{group}의 기록과 비교하세요. {equation}. 쓴 값은 {stated}%예요.',
  ],
  compare: [
    'Check the two measurements separately. The count is how many happened. The proportion uses each group’s own starting total.',
    'Revisa por separado las dos medidas. El recuento indica cuántos hubo. La proporción usa el total inicial de cada grupo.',
    '分别核对两种量。次数是发生了多少次，比例还要用各组自己的起始总数。',
    '分別核對兩種量。次數是發生了多少次，比例還要用各組自己的起始總數。',
    '二つの測り方を分けましょう。件数は起きた回数、割合は各群の最初の総数で割った値です。',
    '두 측정값을 나눠 확인하세요. 건수는 일어난 횟수이고, 비율은 각 집단의 처음 전체 수로 나눈 값이에요.',
  ],
  revise: [
    'Check the denominator before choosing {group}. Divide each group’s count by its own starting total.',
    'Antes de elegir {group}, comprueba el denominador. Divide el recuento de cada grupo por su propio total inicial.',
    '先别只凭次数选 {group}。用每组发生的次数除以该组自己的起始总数。',
    '先別只憑次數選 {group}。用每組發生的次數除以該組自己的起始總數。',
    '{group} を選ぶ前に母数を確認しましょう。各群の件数をその群の最初の総数で割ります。',
    '{group}을 고르기 전에 분모를 확인하세요. 각 집단의 건수를 그 집단의 처음 전체 수로 나눠요.',
  ],
  agrees: [
    '{group} has the higher proportion here. Confirm it by dividing each count by its own starting total.',
    '{group} tiene la mayor proporción aquí. Confírmalo dividiendo cada recuento por su propio total inicial.',
    '这里 {group} 的比例确实较高。用各组自己的起始总数去除该组次数，就能核对这个选法。',
    '這裡 {group} 的比例確實較高。用各組自己的起始總數去除該組次數，就能核對這個選法。',
    'この記録では {group} の割合が高いです。各群の件数をその群の最初の総数で割って確かめましょう。',
    '여기서는 {group}의 비율이 더 높아요. 각 집단의 건수를 그 집단의 처음 전체 수로 나눠 확인하세요.',
  ],
};

function rateEquation(row) {
  const value = knownRowRate(row);
  const shown = show(value);
  const equal = Math.abs(Number(shown) - value) < 1e-12 ? '=' : '≈';
  return row.numerator + ' / ' + row.denominator + ' ' + equal + ' ' + shown + '%';
}

function rateEquations(rows) {
  return rows.map(row => block(Array(6).fill(row.name + ' · ' + rateEquation(row))));
}

function writtenRates(attempt, rows) {
  const fragments = attempt.body.split(rateStepBreak).map(step => step.trim()).filter(Boolean);
  const result = fragments.map(step => {
    const parsed = rateStep.map(pattern => pattern.exec(step)?.groups).find(Boolean);
    return parsed && { ...parsed, row: rows.find(row => groupKey(row.name) === groupKey(parsed.group)) };
  });
  return result.length && result.every(step => step?.row) ? result : null;
}

function rateCheckBlock(steps) {
  for (const { row, count, total, percent } of steps) {
    const group = row.name;
    if (count !== undefined && Number(count) !== row.numerator) return block(learnerRateCopy.count, { group, used: count, expected: row.numerator });
    if (total !== undefined && Number(total) !== row.denominator) return block(learnerRateCopy.total, { group, used: total, expected: row.denominator });
    if (percent === undefined) continue;
    const stated = parseDecimalNumber(percent), expected = knownRowRate(row);
    if (stated === undefined) return null;
    const place = percent.split(/[.,]/u)[1]?.length ?? 0;
    if (Math.abs(stated - expected) > .5 * 10 ** -place + 1e-9) {
      return block(learnerRateCopy.percent, { group, equation: rateEquation(row) });
    }
  }
  return block(steps.every(({ count, total }) => count !== undefined && total !== undefined) ? learnerRateCopy.written : spokenCheckCopy);
}

function attemptGroup(name, rows) {
  return rows.find(row => groupKey(row.name) === groupKey(name));
}

function recordedCountClaims(claim, rows) {
  const claims = [];
  for (const row of rows) {
    const name = row.name.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
    const bounded = '(?<![\\p{L}\\d])' + name + '(?![\\p{L}\\d])';
    const after = new RegExp(bounded + '\\s+(?:has|had|recorded|shows?|tiene|tuvo)\\s+' + rawCount +
      '(?:\\s+(?:sprouts?|sprouted|successes?|events?|cases?|germinated|seeds?\\s+(?:sprouted|germinated))\\b|(?=\\s*[,;.!]|\\s+and\\b|$))', 'giu');
    const before = new RegExp('(?<![\\d.,+\\-/])' + rawCount +
      '\\s+(?:sprouted|germinated|cases|successes|sprouts)(?:\\s+(?:occurred|were recorded))?\\s+(?:in|for)\\s+' + bounded, 'giu');
    for (const match of [...claim.matchAll(after), ...claim.matchAll(before)]) {
      claims.push({ row, count: Number(match.groups.count), index: match.index });
    }
  }
  return claims.sort((first, next) => first.index - next.index);
}

function checkNamedCountComparison(claim, rows) {
  if (poolingNegated.test(claim)) return null;
  const observations = recordedCountClaims(claim, rows);
  if (new Set(observations.map(step => step.row)).size !== rows.length) return null;
  if (rows.some(row => new Set(observations.filter(step => step.row === row).map(step => step.count)).size > 1)) return null;
  const wrong = observations.find(({ row, count }) => row.numerator !== count);
  if (wrong) return block(learnerRateCopy.count, { group: wrong.row.name, used: wrong.count, expected: wrong.row.numerator });
  return block(learnerRateCopy.observed, {
    pair: rows.map(row => row.name + ' ' + row.numerator).join(' · '),
    totals: rows.map(row => row.denominator).join(' / '),
  });
}

function checkNamedPercent(claim, rows) {
  const found = percentClaim.exec(claim)?.groups;
  const row = found && attemptGroup(found.group, rows);
  if (!row || parseDecimalNumber(found.percent) === undefined) return null;
  return block(learnerRateCopy.readPercent, { group: row.name, equation: rateEquation(row), stated: found.percent });
}

const groupRankClause = /(?:[;,，；]|\.(?=\s+\p{L})|\b(?:while|whereas|but|although|however|by contrast|because|since|so|therefore)\b|(?:但(?:是|是说|是說)?|不过|不過|而|因为|因為|所以)|\b(?:mientras que|aunque|pero|porque|por eso)\b)/iu;
const rankedCount = /\b(?:raw|observed|actual|recorded|germination|sprout|seedling|success) (?:counts?|numbers?)\b|\b(?:counts?|number of (?:seeds? that (?:sprouted|germinated)|sprouts?|seedlings?|successes?|events?))\b|\b(?:more|most|higher|greater|larger) (?:sprouts?|shoots?|seedlings?|successes?|germinated seeds?|seeds? (?:sprouted|germinated))\b|(?:实测|實測|原始|统计|統計)?(?:数量|數量|次数|次數)|(?:发芽|發芽)(?:的)?(?:粒[数數]|[种種]子(?:[数數]|多))|件数|건수|recuento|n[uú]mero absoluto/iu;
const positiveRank = /\b(?:more|most|higher|greater|largest?|larger|biggest|bigger|better|best|first|ahead|wins?|outperforms?)\b|(?:更[高好多大]|最[高好多大]|较[高好多大]|較[高好多大]|领先|領先|高于|高於|多于|多於|最高|最多)|より高|一番多|더 높|더 많|mayor|m[aá]s alt/iu;
const notPositiveRank = /\b(?:not|never|neither|lower|smaller|less|fewer|equal|same|ties?|no|menor|menos)\b|不是|并非|並非|[更较較]低|相同|低い|아니|낮/iu;
const rankingPronoun = /^(?:(?:then|therefore|i (?:think|said|thought)(?: that)?)\s+)?(?:it|that (?:one|group|plot|tray)|that group)\b|^(?:它|該組|该组|这组|這組)/iu;
const rankAgainst = /\b(?:than|versus|vs\.?|compared (?:to|with)|unlike|rather than)\b|(?:高[于於]|多[于於]|大[于於])/iu;
const detachedProof = /\b(?:misread|wrong group|not sure|instead|rather|or|what if)\b|不确定|不確定|或者|错认|錯認/iu;

function metricRankClaims(attempt, rows) {
  const clauses = attempt.body.split(groupRankClause).flatMap(part => part.split(/\s+\b(?:and|y)\b\s+/iu))
    .map(part => part.trim()).filter(Boolean);
  const result = { count: new Set(), rate: new Set() };
  let previous = null;
  for (const clause of clauses) {
    const count = rankedCount.test(clause), rate = rateIdea.test(clause);
    const content = clause.replace(rateRankingQuestion, '');
    const head = content.split(rankAgainst)[0];
    const rowsHere = namedGroups(head, rows);
    const owner = rowsHere.length === 1 ? rowsHere[0] : rowsHere.length === 0 && rankingPronoun.test(content) ? previous : null;
    previous = owner;
    // Group identity belongs to this individual comparative proposition, not
    // the first name in the complete answer. A mixed/negated clause does not
    // establish either winner.
    if (!owner || count === rate || !positiveRank.test(clause) || notPositiveRank.test(clause) ||
        detachedProof.test(clause) || !rankAgainst.test(clause) && namedGroups(clause, rows).length > 1) continue;
    result[count ? 'count' : 'rate'].add(owner);
  }
  const single = values => values.size === 1 ? values.values().next().value : null;
  return { count: single(result.count), rate: single(result.rate) };
}

const distinguishedMetricsCopy = [
  'That distinction is right: {count} has the higher count, and {rate} has the higher rate. Divide each count by its own group’s starting total.',
  'La distinción es correcta: {count} tiene el recuento mayor y {rate} tiene la tasa mayor. Divide cada recuento por el total inicial de su grupo.',
  '两个判断都对：{count} 的实测次数较多，{rate} 的比例较高。各组的次数要除以自己组的起始总数。',
  '兩個判斷都對：{count} 的實測次數較多，{rate} 的比例較高。各組的次數要除以自己組的起始總數。',
  '区別できています。件数が多いのは {count}、割合が高いのは {rate} です。群ごとに件数をその群の最初の総数で割ります。',
  '맞게 구분했어요. 건수는 {count}이 더 많고, 비율은 {rate}이 더 높아요. 각 집단의 건수를 그 집단의 처음 전체 수로 나눠요.',
];
const countRankingCopy = {
  correct: [
    '{group} has the higher count. A count and a proportion can rank the groups differently.',
    '{group} tiene el recuento mayor. La tasa puede ordenar los grupos de otra manera.',
    '{group} 的实测次数较多。次数排名与比例排名不一定相同。',
    '{group} 的實測次數較多。次數排名與比例排名不一定相同。',
    '件数が多いのは {group} です。件数と割合で順位が異なることがあります。',
    '건수는 {group}이 더 많아요. 건수와 비율의 순위는 다를 수 있어요.',
  ],
  fix: [
    'Check the count separately. The recorded totals below do not support {group} as the higher-count group.',
    'Comprueba el recuento por separado. Los datos no muestran el recuento más alto en {group}.',
    '先单独看实测次数。下面的记录不支持 {group} 的次数更多。',
    '先單獨看實測次數。下面的紀錄不支持 {group} 的次數更多。',
    'まず件数だけを確認しましょう。記録は {group} の件数が多いという判断を裏付けていません。',
    '건수를 따로 확인하세요. 아래 기록은 {group}의 건수가 더 많다는 판단을 뒷받침하지 않아요.',
  ],
};

function reasonedRateFollowup(attempt) {
  const reasoning = attempt.reason || attempt.claim;
  return Boolean((rankWord.test(attempt.body) || scalarComparison.test(reasoning)) &&
    (countIdea.test(reasoning) || scalarComparison.test(reasoning) || rateIdea.test(attempt.claim)));
}

function checkRateAttempt({ rows }, attempt, prose) {
  if (rows.length !== 2) return clarifyBlock(block(copy.sizesMissing));
  const choose = block(learnerRateCopy.locate, { groups: rows.map(row => row.name).join(' / ') });
  if (attempt.unclear) return rateEvidenceClarification(choose, rows);
  const missing = rows.find(row => !row.denominator || !Number.isInteger(row.numerator));
  if (missing) return clarifyBlock(Number.isInteger(missing.numerator)
    ? block(copy.oneSize, { name: missing.name, count: missing.numerator }) : block(rateCopy.countsNeeded));
  const [a, b] = rows;
  const checkedProse = !/\b(?:or|rather than|instead of|i did not use|didn['’]t use|not sure (?:if|whether))\b|不确定|不確定|或者|不是用|並沒有用/iu.test(attempt.body) ? prose : null;
  const steps = writtenRates(attempt, rows) ?? checkedProse;
  const countOrder = a.numerator - b.numerator;
  const rateOrder = a.numerator * b.denominator - b.numerator * a.denominator;
  const countRank = rankOf(rows, countOrder), rateRank = rankOf(rows, rateOrder);
  const ranks = copy.rateResult.map((line, i) => line.replace('{count}', countRank[i]).replace('{rate}', rateRank[i]));
  const spoken = steps && rateCheckBlock(steps);
  const stated = checkNamedPercent(attempt.claim, rows) ?? checkNamedCountComparison(attempt.claim, rows);
  const badArithmetic = spoken && ![learnerRateCopy.written[0], spokenCheckCopy[0]].includes(spoken.lines[0]);
  const badCount = stated && stated.lines[0].startsWith('Start with ');
  const claims = metricRankClaims(attempt, rows);
  const countWinner = countOrder > 0 ? a : countOrder < 0 ? b : null;
  const rateWinner = rateOrder > 0 ? a : rateOrder < 0 ? b : null;
  const understoodMetrics = [claims.count, claims.rate].some(Boolean);
  const guidance = reasonedRateFollowup(attempt);
  let diagnosis = badArithmetic ? spoken : badCount ? stated : null;
  const extra = [];

  if (!diagnosis && pooling.test(attempt.body) && !poolingNegated.test(attempt.body)) {
    diagnosis = block(learnerRateCopy.pooled, { total: a.denominator + b.denominator });
  }
  if (!diagnosis && claims.count && claims.rate && claims.count === countWinner && claims.rate === rateWinner) {
    diagnosis = block(distinguishedMetricsCopy, { count: claims.count.name, rate: claims.rate.name });
  } else if (!diagnosis && understoodMetrics) {
    if (claims.count && claims.count !== countWinner) extra.push(block(countRankingCopy.fix, { group: claims.count.name }));
    if (claims.rate) {
      // Only correct an explicit rate claim. Never use the owner of a count
      // clause as the operand of the rate comparison.
      extra.push(block(learnerRateCopy[claims.rate === rateWinner ? 'agrees' : 'revise'], { group: claims.rate.name }));
    }
    if (!extra.length && claims.count) extra.push(block(countRankingCopy.correct, { group: claims.count.name }));
    diagnosis = stated ?? spoken ?? extra.shift();
  }
  if (!diagnosis) diagnosis = stated ?? spoken ?? (guidance ? block(learnerRateCopy.compare) : null);
  if (!diagnosis) return rateEvidenceClarification(choose, rows);
  return attemptFeedback(block(copy.compareRates), diagnosis, [...extra.slice(0, 2), ...rateEquations(rows), block(ranks)],
    source('science.evidence.inference', '从观察和对照区分证据和原因'));
}

function rateList(rows) {
  return rows.map(row => row.name + ' · ' + show(knownRowRate(row)) + '%').join(' · ');
}

function hypotheticalDenominator(ask, rows) {
  const target = suppliedDenominator(ask, { assumption: true });
  const name = target?.name ?? matchNamedGroup(ask, rows)?.name;
  if (!name) return null;
  const all = /^(?:each(?: group)?|both(?: groups)?)$/iu.test(name);
  const changed = rows.filter(row => all || groupKey(row.name) === groupKey(name));
  if (!changed.length) return null;
  const keepsCount = /\b(?:(?:count(?:ed events)?|counted successes|counted outcomes|observed sprouts) (?:stays?|stayed|is|was|remains?|remained) (?:the )?same|same (?:observed |measured )?(?:count|counts|number of events)|keep (?:its|the) (?:observed |measured )?counts?|only (?:its|the) (?:denominator|starting total|group size))\b/iu.test(ask);
  if (target?.conflict) return { copy: block(rateCopy.notation, { name, first: target.conflict[0], second: target.conflict[1] }), handled: false };
  const conflictingCount = target && (/\d/u.test(target.remainder) ||
    /\b(?:chang(?:e[ds]?|ing)|gain(?:s|ed)?|los[et](?:s|ing)?|add(?:s|ed|ing)?|double[ds]?|fewer|instead|except)\b/iu.test(target.remainder));
  if (!keepsCount || !target || conflictingCount || rows.length !== 2 || rows.some(row => !row.denominator || row.numerator === undefined) ||
      target.denominator < Math.max(1, ...changed.map(row => row.numerator))) return { copy: block(rateCopy.askAssumption, { name }), handled: false };
  const assumed = rows.map(row => changed.includes(row) ? { ...row, denominator: target.denominator } : row);
  const [a, b] = assumed;
  const winner = rankOf(assumed, a.numerator * b.denominator - b.numerator * a.denominator);
  return { copy: block(rateCopy.assumptionRate.map((line, i) => line.replace('{winner}', winner[i])), { name, values: rateList(assumed) }), handled: true };
}

function observedSubquestion(ask, rows) {
  if (additionalRateComparison(ask, rows) || scope.test(ask) || conclusion.test(ask) || denominatorAsk.test(ask)) return null;
  const wantCount = countAsk.test(ask);
  const wantRate = explicitRateAsk.test(ask);
  if (!wantCount && !wantRate) return null;
  const named = matchNamedGroup(ask, rows);
  const expectsComparison = /\b(?:which (?:[a-z]+ ){0,2}(?:had|has|is|was)|(?:what|which) (?:count|percentage|proportion|rate) (?:is|was)|compare|more|higher|greater|largest?|bigger)\b|哪[组組]|哪一[组組]|更[高大多]|比较|比較|mayor|어느/iu.test(ask);
  const relevant = named && !expectsComparison ? [named] : rows;
  const [a, b] = rows;
  const details = [];
  let handled = true;
  if (wantCount) {
    if (relevant.some(row => row.numerator === undefined)) {
      handled = false;
      details.push(rateCopy.countsNeeded);
    } else {
      const counts = relevant.map(row => row.name + ' · ' + row.numerator).join(' · ');
      const countsRank = rankOf(rows, b ? a.numerator - b.numerator : 1);
      details.push(rateCopy.higherCount.map((line, i) =>
        (relevant.length === 2 ? line.replace('{who}', countsRank[i]) + ' ' : '') + counts));
    }
  }
  if (wantRate && relevant.every(row => Number.isFinite(knownRowRate(row)))) {
    const rates = rateList(relevant);
    const comparison = a.denominator && b?.denominator ? a.numerator * b.denominator - b.numerator * a.denominator
      : b ? knownRowRate(a) - knownRowRate(b) : 1;
    const ratesRank = rankOf(rows, comparison);
    details.push(rateCopy.higherRate.map((line, i) =>
      (relevant.length === 2 ? line.replace('{who}', ratesRank[i]) + ' ' : '') + rates));
  } else if (wantRate) {
    handled = false;
    details.push(copy.sizesMissing);
  }
  return { handled, count: wantCount, rate: wantRate, relevant, copy: block(rateCopy.actual.map((line, i) =>
    line.replace('{values}', details.map(detail => detail[i]).join(' ')))) };
}

const measuredCountsCopy = [
  'Recorded counts · {values}.', 'Recuentos registrados · {values}.',
  '实测次数 · {values}。', '實測次數 · {values}。',
  '記録件数 · {values}。', '기록한 건수 · {values}.',
];

function distinctRateAndCount(parts, rows, frame, fromRecord) {
  if (parts.length !== 2 || rows.length !== 2 || !rows.every(row => row.denominator && row.numerator !== undefined)) return null;
  const proofs = parts.map(({ text, scope: kind }) => kind === 'recorded' && !prospective.test(text) &&
    !rateMissing.test(text) ? observedSubquestion(text, rows) : null);
  if (proofs.some(proof => !proof?.handled || proof.relevant.length !== 2 || proof.count === proof.rate) ||
      proofs[0].count === proofs[1].count) return null;
  const [a,b] = rows;
  const count = rankOf(rows, a.numerator - b.numerator);
  const rate = rankOf(rows, a.numerator * b.denominator - b.numerator * a.denominator);
  const summary = block(copy.rateResult.map((line, i) => line.replace('{count}', count[i]).replace('{rate}', rate[i])));
  const counts = block(measuredCountsCopy, { values: rows.map(row => row.name + ' · ' + row.numerator).join(' / ') });
  // The two conclusions are distinct; the plotted proportions are not also
  // the counts. Keep exactly one set of per-row rate computations.
  const detailed = [counts, ...rateEquations(rows), block(copy.compareRates)];
  return { ...lesson(summary, detailed, frame, fromRecord ? chartRates(rows) : undefined),
    answeredParts: parts.map(({ text }) => ({ text, handled: true })),
    ...(!fromRecord && { preservePlan: true, retainStudy: true, doNotRank: true }),
  };
}

function subquestionRates(rows, causal, question, { fromRecord, hasGraph }) {
  const parts = questionPlan(question).units;
  // Explicit ratio premises are separately checkable by the core coverage
  // pass. Do not replace their proof with denominator-only guidance.
  if (!fromRecord && parts.length > 1 && parts.some(({ text }) => suppliedRateScenario(text, rows))) return null;
  const frame = { type: 'rates', rows, causal };
  const single = parts.length === 1 ? parts[0].text : undefined;
  const counterfactualTotal = single && isCountScenario(single) && !onlyCounts.test(single) &&
    !sameSize.test(single) && suppliedDenominator(single, { assumption: true });
  if (!question || single && !rateMissing.test(single) && !counterfactualTotal) return null;
  const separateMetrics = distinctRateAndCount(parts, rows, frame, fromRecord);
  if (separateMetrics) return separateMetrics;
  const report = parts.slice(0, 4).map(({ text, scope: kind }, index) => {
    const assumed = kind === 'hypothesis' || isCountScenario(text);
    if (assumed && conclusion.test(text)) {
      return { text, handled: false, copy: sameSize.test(text) ? block(rateCopy.assumedCause)
        : block(rateCopy.classify, { ask: text.slice(0, 140) }) };
    }
    const preceding = parts[index - 1];
    const inheritsMissing = preceding?.scope === 'hypothesis' && rateMissing.test(preceding.text) &&
      matchNamedGroup(preceding.text, rows) && remainingComparison.test(text) && !conclusion.test(text);
    if (inheritsMissing) return { text, ...compareRetainedCounts(rows) };
    if (rateMissing.test(text) || assumed && onlyCounts.test(text)) {
      const group = matchNamedGroup(text, rows);
      if (group && assumed && remainingComparison.test(text)) {
        const counts = compareRetainedCounts(rows);
        const limitation = block(rateCopy.scopedMissing, { name: group.name });
        return { text, handled: counts.handled,
          copy: block(limitation.lines.map((line, i) => line + ' ' + counts.copy.lines[i])) };
      }
      return { text, handled: Boolean(group) && assumed,
        copy: group && assumed ? block(rateCopy.scopedMissing, { name: group.name }) : block(copy.sizesMissing) };
    }
    if (assumed && sameSize.test(text)) {
      const outcome = ratesLesson(null, frame, causal, text, { nested: true, hasGraph });
      if (outcome.support === 'supported') {
        const blocks = outcome.studyBlocks.answer.map(item => item.lines);
        return { text, handled: true, copy: block(blocks.reduce((all, item) => all.map((line, i) => line + ' ' + item[i]))) };
      }
      return { text, handled: false, copy: outcome.studyBlocks.clarification[0] };
    }
    if (assumed) {
      const answer = hypotheticalDenominator(text, rows);
      if (answer) return { text, ...answer };
    } else if (!prospective.test(text)) {
      const answer = observedSubquestion(text, rows);
      if (answer) return { text, handled: answer.handled, copy: answer.copy };
    }
    return { text, handled: false, copy: block(rateCopy.classify, { ask: text.slice(0, 140) }) };
  });
  const grouped = report.map(({ copy: part }) => part);
  if (parts.length > 4) grouped.push(block(rateCopy.classify, { ask: parts.slice(4).map(({ text }) => text).join(' · ').slice(0, 140) }));
  if (!fromRecord && hasGraph) grouped.push(block(rateCopy.held));
  const [first, ...facts] = grouped;
  return { ...lesson(first, facts, frame, fromRecord ? chartRates(rows) : undefined), coaching: true,
    answeredParts: report.map(({ text, handled }) => ({ text, handled })),
    ...(!fromRecord ? { preservePlan: true, retainStudy: true, doNotRank: true } : {}) };
}

function compareRetainedCounts(rows) {
  if (rows.length !== 2 || rows.some(row => !Number.isInteger(row.numerator))) {
    return { handled: false, copy: block(missingCountsCopy) };
  }
  const values = rows.map(row => row.name + ' · ' + show(row.numerator)).join(' · ');
  return { handled: true, copy: block(retainedCountsCopy, { values }) };
}

function lesson(explanation, facts, frame, scene) {
  return verifiedBlocks(block(copy.hint), explanation, facts, {
    context: { inference: frame }, scene,
    sources: [source('science.evidence.inference', '从观察和对照区分证据和原因')],
  });
}

function seriesLesson(text, frame, parsed, causal) {
  if (parsed?.length === 0 || !parsed && dataChange.test(text)) return clarifyBlock(block(copy.verify));
  const original = frame?.series ?? [];
  const rows = parsed ?? original;
  const adding = dataChange.test(text) && !prospective.test(text);
  const hypothetical = original.length && parsed && prospective.test(text);
  if (original.length && parsed && !adding && !hypothetical && parsed.length !== original.length) return clarifyBlock(block(copy.verify));
  const temperatureKey = value => value.x + value.xUnit;
  if ((adding || hypothetical) && (!original.length || rows.length !== 1 || original.length === 8 ||
    rows[0].xUnit !== original[0].xUnit || (rows[0].unit ?? '').toLowerCase() !== (original[0].unit ?? '').toLowerCase() ||
    original.some(row => temperatureKey(row) === temperatureKey(rows[0])))) return clarifyBlock(block(copy.verify));
  const evaluation = adding || hypothetical ? [...original, ...rows].sort((a, b) => a.x - b.x) : rows;
  if (evaluation.length < 2) return clarifyBlock(block(copy.verify));
  const declining = evaluation.findIndex((row, index) => index > 0 && row.y < evaluation[index - 1].y);
  const falling = evaluation.slice(1).every((row, index) => row.y < evaluation[index].y);
  const rising = evaluation.slice(1).every((row, index) => row.y > evaluation[index].y);
  const x = row => show(row.x) + ' ' + row.xUnit;
  const y = row => show(row.y) + (row.unit ? ' ' + row.unit : '');
  const persisted = hypothetical ? original : evaluation;
  const summary = rising ? block(copy.rising) : block(falling ? copy.falling : copy.mixed);
  const checked = adding ? block(copy.added) : hypothetical ? block(copy.scenario) : summary;
  const facts = [];
  if (hypothetical || adding) facts.push(block(hypothetical ? copy.assumedPoint : copy.point, { x: x(rows[0]), y: y(rows[0]) }));
  if (evaluation.length === 2) facts.push(block(copy.measuredDifference, {
    difference: show(Math.abs(evaluation[1].y - evaluation[0].y)) + (evaluation[0].unit ? ' ' + evaluation[0].unit : ''),
  }));
  if (declining > 0) {
    const [first, second] = evaluation.slice(declining - 1, declining + 1);
    facts.push(block(copy.counter, { x1: x(first), x2: x(second), y1: y(first), y2: y(second) }));
  }
  if (causal) facts.push(block(copy.observational), block(copy.compare));
  if (!causal || scope.test(text)) facts.push(block(copy.beyond));
  const scene = { kind: 'evidence', labels: persisted.map(x), values: persisted.map(row => row.y),
    ...(persisted[0].unit ? { unit: persisted[0].unit } : {}) };
  return lesson(checked, facts, { type: 'series', series: persisted, causal }, scene);
}

function ratesLesson(parsed, frame, causal, text, { nested = false, hasGraph = false } = {}) {
  if (parsed?.length === 0) return clarifyBlock(block(copy.incomplete));
  const rows = parsed ?? frame.rows;
  const supplement = !parsed && suppliedDenominator(text);
  if (!nested && !supplement) {
    const multiple = subquestionRates(rows, causal, text, { fromRecord: Boolean(parsed), hasGraph });
    if (multiple) return multiple;
  }
  if (!parsed && getObserved.test(text) && rows.length === 2 &&
      rows.every(row => Number.isFinite(knownRowRate(row))) && countSubquestions(text).length === 1) {
    const reading = observedSubquestion(text, rows);
    if (reading?.handled && matchNamedGroup(text, rows)) return verifiedBlocks(block(copy.compareRates), reading.copy,
      rateEquations(rows).filter(item => item.lines[0].startsWith(matchNamedGroup(text, rows).name + ' · ')), {
        retainStudy: true, preservePlan: true, doNotRank: true,
        sources: [source('science.evidence.inference', '按已保存的实测数据读取比例')],
      });
    const observed = ratesLesson(rows, frame, causal, text, { nested: true, hasGraph });
    const { scene, ...withoutNewChart } = observed;
    return { ...withoutNewChart, preservePlan: true, retainStudy: true, doNotRank: true };
  }
  if (!parsed && onlyCounts.test(text)) {
    return { ...lesson(block(copy.sizesMissing), [], frame), preservePlan: true, coaching: true };
  }
  if (!parsed && universalRates.test(text)) {
    return { ...lesson(block(copy.limitedRates), [], frame), preservePlan: true, coaching: true };
  }
  if (!parsed && (prospective.test(text) || sameSize.test(text))) {
    if (sameSize.test(text) && conclusion.test(text)) return clarifyBlock(block(rateCopy.assumedCause));
    const contradiction = /\b(?:not|different|unequal|unless|except|doubled?|tripled?|fewer)\b|不相同|不一样|不一樣|不同/iu.test(text);
    if (!sameSize.test(text) || contradiction) return clarifyBlock(block(copy.incomplete));
    const [a, b] = rows;
    if (!b || rows.some(row => row.numerator === undefined)) return clarifyBlock(block(rateCopy.countsNeeded));
    const numbers = [...text.matchAll(knownNumbers)];
    if (numbers.length > 1 || numbers.length === 1 && (!/^\d+$/u.test(numbers[0][0]) ||
        Number(numbers[0][0]) < Math.max(1, a.numerator, b.numerator))) return clarifyBlock(block(copy.incomplete));
    const facts = [a.numerator === b.numerator ? block(copy.assumedTie) :
      block(copy.assumedRate, { group: a.numerator > b.numerator ? a.name : b.name })];
    return { ...lesson(block(copy.equalDenominator), [...facts, ...(hasGraph ? [block(rateCopy.held)] : [])], frame), preservePlan: true };
  }
  if (rows.length === 1) {
    const row = rows[0], knownRate = knownRowRate(row);
    const facts = Number.isFinite(knownRate) ? [block(rateCopy.actual, { values: row.name + ' · ' + show(knownRate) + '%' })] : [];
    return { ...lesson(block(copy.incomplete), facts, { type: 'rates', rows, causal }), coaching: true };
  }
  const missingIndex = rows.findIndex(row => knownRowRate(row) === undefined);
  if (missingIndex >= 0) {
    const missing = rows[missingIndex];
    const known = rows[1 - missingIndex];
    if (supplement?.conflict) return typedRateClarification({ issue: 'notation', name: supplement.name, detail: supplement.conflict });
    if (supplement && groupKey(supplement.name) === groupKey(missing.name) &&
        supplement.denominator >= Math.max(1, missing.numerator)) {
      return ratesLesson(rows.map((row, index) => index === missingIndex ? { ...row, denominator: supplement.denominator } : row),
        frame, causal, splitObservationQuestion(text).question || text);
    }
    const knownRate = knownRowRate(known);
    const detail = Number.isFinite(knownRate) ? [block(rateCopy.actual, { values: known.name + ' · ' + show(knownRate) + '%' })] : [];
    return { ...lesson(block(copy.oneSize, { name: missing.name, count: missing.numerator }), detail,
      { type: 'rates', rows, causal }), coaching: true };
  }
  if (supplement) return clarifyBlock(block(copy.incomplete));
  const graph = chartRates(rows);
  const [a, b] = rows;
  const values = rows.map(knownRowRate);
  if (rows.some(row => row.numerator === undefined)) {
    const rank = values[0] === values[1] ? copy.tie : Array(6).fill(values[0] > values[1] ? a.name : b.name);
    const asksCounts = countAsk.test(text);
    const main = block(rateCopy.rateOnly.map((line, i) => line.replace('{name}', rank[i])));
    const facts = [block(rateCopy.actual, { values: rows.map((row, i) => row.name + ' · ' + show(values[i]) + '%').join(' · ') })];
    if (asksCounts) facts.push(block(rateCopy.countsNeeded));
    return { ...lesson(main, facts, { type: 'rates', rows, causal }, graph), ...(asksCounts ? { coaching: true } : {}) };
  }
  const countDifference = a.numerator - b.numerator;
  const rateDifference = a.numerator * b.denominator - b.numerator * a.denominator;
  const result = copy.rateResult.map((line, index) => line.replace('{count}', countDifference ? (countDifference > 0 ? a.name : b.name) : copy.tie[index])
    .replace('{rate}', rateDifference ? (rateDifference > 0 ? a.name : b.name) : copy.tie[index]));
  const work = rateEquations(rows);
  return lesson(block(result), [block(copy.compareRates), ...work, ...(causal ? [block(copy.observational), block(copy.compare)] : [block(copy.rateScope)])],
    { type: 'rates', rows, causal }, graph);
}

export function scienceInference(text, intent, priorScene) {
  if (intent?.type === 'rate-operand-open') {
    return { ...clarifyBlock(block(needComparedOperand)), preservePlan: true, rateOperandPending: true };
  }
  if (intent?.type === 'rate-operand-reference') {
    return { ...clarifyBlock(block(chooseRateOperand)), preservePlan: true };
  }
  if (intent?.type === 'science-evidence-unresolved') {
    return intent.issue ? typedRateClarification(intent.issue) : clarifyBlock(block(copy.incomplete));
  }
  if (intent?.type === LEARNING_ATTEMPT) return checkRateAttempt(intent.frame, intent.attempt, intent.prose);
  if (intent?.type === 'rate-scenario') return readRateScenario(intent);
  const hasGraph = priorScene?.kind === 'evidence' && priorScene.unit === '%';
  const frame = intent?.type === 'science-inference' ? intent.frame : null;
  if (!frame && !inferenceInterest(text)) return null;
  if (frame?.type === 'rates') {
    if (intent.chartRead) {
      const result = ratesLesson(null, frame, Boolean(frame.causal), text, { hasGraph });
      return result.support === 'supported' ? { ...result, rateOperandResolved: true } : result;
    }
    const compared = additionalRateComparison(text, frame.rows);
    if (compared) return scienceInference(text, compared, priorScene);
    const assumed = suppliedRateScenario(text, frame.rows);
    if (assumed) return readRateScenario(assumed);
  }
  const causal = causes.test(text) || Boolean(frame?.causal);
  const series = readSeries(text);
  if (series || frame?.type === 'series') {
    if (frame?.type === 'series' && !series && text.search(temperature) >= 0 && !scope.test(text)) return clarifyBlock(block(copy.verify));
    return seriesLesson(text, frame, series, causal);
  }
  if (text.search(temperature) >= 0 && !comparison.test(text) && !control.test(text) && /\d/u.test(text)) return clarifyBlock(block(copy.verify));
  const correction = frame?.type === 'rates' && observationCorrection(text);
  if (correction) {
    const { parsed, question } = correction;
    if (parsed?.issue) return typedRateClarification(parsed.issue);
    const [row] = parsed?.rows ?? [];
    const index = row ? frame.rows.findIndex(previous => groupKey(previous.name) === groupKey(row.name)) : -1;
    const previous = frame.rows[index];
    if (parsed?.rows.length !== 1 || !previous || !row.denominator || row.numerator === undefined ||
        previous.event?.length && row.event.length && previous.event[0] !== row.event[0]) {
      return clarifyBlock(block(rateCopy.actualCorrection));
    }
    const checked = frame.rows.map((record, i) => i === index ? { ...row, name: record.name,
      event: row.event.length ? row.event : record.event ?? [] } : record);
    return ratesLesson(checked, frame, causal, question || 'Which count and rate are higher?', { hasGraph });
  }
  if (frame?.type === 'rates' && prospective.test(text) && rateMissing.test(text) && !/\d/u.test(text)) {
    return ratesLesson(null, frame, causal, text, { hasGraph });
  }
  const rates = readRates(text);
  if (rates?.issue) return typedRateClarification(rates.issue);
  if (rates?.speculative?.length && !rates.rows.length) return clarifyBlock(block(rateCopy.unmeasured));
  if (frame?.type === 'rates' && rates && !dataChange.test(text)) {
    return clarifyBlock(block(copy.incomplete));
  }
  if (rates || frame?.type === 'rates') {
    const result = ratesLesson(rates?.rows ?? null, frame, causal, rates?.query ?? text, { hasGraph });
    if (rates?.speculative?.length && result.support === 'supported') {
      return { ...result, coaching: true,
          studyBlocks: { ...result.studyBlocks, answer: [...result.studyBlocks.answer.slice(0, 5), block(rateCopy.unmeasured)] },
          facts: [...result.facts.slice(0, 4), rateCopy.unmeasured[2]],
        };
    }
    return result;
  }
  const names = unique([...(frame?.factors ?? []), ...factorIds(text)]);
  const observed = observational.test(text) || frame?.observed;
  const fewer = singleCase.test(text) || frame?.fewer;
  if (!observed && !fewer && !causal && !control.test(text) && !repetition.test(text)) return clarifyBlock(block(copy.more));
  const revised = frame && prospective.test(text) && control.test(text) && factorIds(text).length > 0;
  const main = revised ? copy.revised : observed ? copy.observational : fewer && (!causal || repetition.test(text)) ? copy.single : copy.confounded;
  const facts = [block(copy.compare), block(copy.more)];
  if (names.length) facts.unshift(block(copy.nominated.map((line, index) =>
    line.replace('{factors}', names.map(id => factors[id][1][index]).join(index === 4 || index === 2 || index === 3 ? '、' : ', ')))));
  if (fewer && main !== copy.single) facts.push(block(copy.single));
  if (weakClaim.test(text) && !observed && main !== copy.observational) facts.unshift(block(copy.observational));
  return lesson(block(main), facts, { type: 'design', factors: names, observed: Boolean(observed), fewer: Boolean(fewer), causal });
}
