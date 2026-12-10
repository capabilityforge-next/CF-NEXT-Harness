import { block, clarifyBlock, verifiedBlocks } from '../i18n/lesson-blocks.mjs';
import { isShortWhy, parseDecimalNumber, showNumber, source } from './common.mjs';

const units = 'mm|cm|mL|ml|mg|kg|g|m|s';
const quantityToken = '([+-]?(?:\\d+[.,\\d]*|[.,]\\d+))\\s*(' + units + ')(?![\\p{L}\\d/^%]|[.,][.,\\d])';
const amount = new RegExp('(?<![\\d.,+-])' + quantityToken, 'giu');
const assignment = new RegExp('(?:(?:' +
  'measurements?(?: today)?|actual (?:measured )?(?:values|observations|results)|observations?|measured|recorded|observaciones|[实實]测|測定結果|측정값' +
  ')\\s*:\\s*|^|[,;]\\s*|\\band\\s+)([\\p{L}][\\p{L}\\d -]{0,26}?)\\s*=\\s*' + quantityToken, 'giu');
const namedGrowth = new RegExp('(?:plants?|seedlings?|specimens?|samples?)\\s+in\\s+(?:the\\s+)?' +
  '([\\p{L}][\\p{L}\\d -]{0,26}?)\\s+grew\\s+' + quantityToken, 'giu');
const observationsLead = /^(?:today['’]s|this (?:morning|afternoon|run)['’]s)\s+(?:observations?|measurements?|results?)\s*(?::|(?:are|were|show)\b)\s*/iu;
const plannedLead = /^(?:the\s+)?(?:plan|forecast)\s+(?:lists?|shows?|gives?|records?)\s+(?:an?\s+)?(?:target|prediction)\s*/iu;
const separateTrial = /\b(?:(?:second|next|later|separate|different) (?:actual |measured )?(?:trial|run|measurement)|(?:trial|run) (?:two|2))\b/iu;
const explicitMeasurements = /\b(?:measurements? today|actual measurements?|actual (?:measured )?(?:values|observations|results))\b|[实實]测(?:数[据據]|值)|resultados medidos|実測値|실측값/iu;
const planned = /\b(?:planned(?: target)?|target|prediction|not(?: yet| been)? measured|not been measured|will measure|unmeasured|expected|tomorrow)\b|预测|預測|[尚还還]未测|未測定|예상|a[uú]n no medid/iu;
const real = /\b(?:actually measured|measured|observed|recorded)\b|[实實]测|實測|観測|실측|medimos/iu;
const add = /\b(?:add|record|include|we (?:have |now )?measured)\b|保存|加入|补记|補記|追加|추가/iu;
const hypothesis = /^(?:if|what if|suppose|imagine|assuming|would|could we assume)\b|^(?:如果|假[设設如]|若|もし|만약|si\b|supongamos)/iu;
const causation = /\b(?:caus\w*|prove[ds]?|confound\w*|controlled?|fair test|comparable|repeat\w*)\b|因果|控制|混[杂雜]|対照|因果|통제|causa|controlar/iu;
const compare = /\b(?:highest|largest|greater|smallest|lowest|larger|better|biggest|more|overtaken|higher|difference)\b|最[高大]|差多少|最高|크고|높|m[aá]s (?:alto|alto|bajo)/iu;
const otherFactor = /\b(?:light|lighting|sunlight) (?:was |were |is |are )?(?:uncontrolled|(?:not )?held constant|changed|also differed)|\b(?:closer|farther) to the window\b|光照.{0,8}(?:不同|无控制|未控制)|照明が違|빛의 양이 달랐/u;
const currentTopic = /\b(?:measurement|measured|evidence|observation|predict\w*|result|compare|difference|repeat|chart|planned|assum\w*|factor|light|temperature|overtaken)\b|[观觀]测|[实實]测|證據|证据|假[设設]|結果|測定|측정|resultado/iu;
const newRecord = /^(?:new (?:dataset|question|experiment)|another (?:example|experiment)|different study|另[开開]|新(?:实验|實驗|题|題)|別の実験|다른 실험)/iu;
const cleanUnit = unit => unit.toLowerCase() === 'ml' ? 'mL' : unit.toLowerCase();

function asRow([, label, number, unit]) {
  return { label: label.trim(), value: parseDecimalNumber(number), unit: cleanUnit(unit) };
}

function readMeasurements(text) {
  const candidate = (explicitMeasurements.test(text) || observationsLead.test(text)) && planned.test(text) || text.search(namedGrowth) >= 0 && causation.test(text);
  if (!candidate) return null;
  const records = [], targets = [];
  const pieces = text.split(/[;\n。；]+|[.!?](?=\s|$)/u).map(part => part.trim()).filter(Boolean);
  for (const clause of pieces) {
    const body = clause.replace(observationsLead, '').replace(plannedLead, '');
    const entries = [...body.matchAll(assignment), ...body.matchAll(namedGrowth)];
    if (!entries.length) continue;
    const destination = planned.test(clause) ? targets : records;
    destination.push(...entries.map(asRow));
    if (body.replace(assignment, ' ').replace(namedGrowth, ' ').search(amount) >= 0) return { invalid: true };
  }
  if (records.length < 2 || records.length > 5 || [...records, ...targets].some(row =>
    !Number.isFinite(row.value) || row.unit !== records[0].unit || row.label.length > 24) ||
    new Set(records.map(row => row.label.toLowerCase())).size !== records.length) return { invalid: true };
  return { records, targets, confounded: otherFactor.test(text), causal: causation.test(text) };
}

export function measurementInterest(text) {
  return Boolean(readMeasurements(text));
}

export function measurementFollowup(text, context) {
  if (!context?.measurements || newRecord.test(text) || measurementInterest(text)) return null;
  if (!isShortWhy(text) && !currentTopic.test(text) && !causation.test(text) && !hypothesis.test(text) && !separateTrial.test(text)) return null;
  return { type: 'science-measurements', frame: context.measurements,
    edits: !hypothesis.test(text) && real.test(text) && add.test(text) && !planned.test(text) };
}

const copy = {
  hint: ['Mark measurements separately from predictions. Compare values only when the quantity and unit match.',
    'Separa las medidas de las predicciones. Compara valores solo si miden lo mismo y tienen la misma unidad.',
    '先区分实测和预测。只比较同一量、同一单位的读数。', '先區分實測和預測。只比較同一量、同一單位的讀數。',
    '実測と予想を分け、量と単位が同じ値を比べます。', '측정과 예상을 나누고 같은 물리량과 단위의 값만 비교하세요.'],
  high: ['Highest measured value · {label}: {value} {unit}.', 'Mayor valor medido · {label}: {value} {unit}.',
    '实测最高 · {label}：{value} {unit}。', '實測最高 · {label}：{value} {unit}。',
    '実測の最大値 · {label}：{value} {unit}。', '가장 큰 측정값 · {label}: {value} {unit}.'],
  gap: ['Measured difference between {large} and {small} · {value} {unit}.',
    'Diferencia medida entre {large} y {small} · {value} {unit}.', '{large} 与 {small} 的实测差 · {value} {unit}。',
    '{large} 與 {small} 的實測差 · {value} {unit}。', '{large} と {small} の実測差 · {value} {unit}。',
    '{large}과(와) {small}의 측정 차이 · {value} {unit}.'],
  future: ['Planned values stay out of the observed chart until they have been measured.',
    'Los valores previstos quedan fuera de la gráfica de observaciones hasta medirlos.',
    '计划值要实际测到，才会加入观测图。', '計畫值要實際測到，才會加入觀測圖。',
    '予定値は実測するまで観測グラフに入れません。', '예정 값은 실제로 측정하기 전까지 관측 그래프에 넣지 않습니다.'],
  causality: ['These measurements alone cannot establish the cause. For a repeat, keep light, the starting material, duration and measurement method comparable; change only the factor being tested.',
    'Estas medidas no establecen la causa. En una repetición iguala la luz, el material inicial, la duración y el método de medida. Cambia solo el factor en prueba.',
    '单靠这些记录不能归因。复测时对齐光照、起始材料、用时和测量方法，只改变要检验的因素。',
    '單靠這些紀錄不能歸因。複測時對齊光照、起始材料、用時和測量方法，只改變要檢驗的因素。',
    'この記録だけでは原因は決まりません。光、出発材料、期間、測り方をそろえ、調べたい条件だけを変えて繰り返します。',
    '이 기록만으로 원인을 정할 수 없습니다. 반복할 때 빛, 시작 재료, 기간과 측정 방법을 맞추고 조사할 요인만 바꾸세요.'],
  light: ['Light was also different, so these observations cannot separate its effect from the tested factor.',
    'También cambió la luz. Las observaciones no separan su efecto del factor en prueba.',
    '光照也不同，这份观测无法把它与被检验因素的作用分开。', '光照也不同，這份觀測無法把它與被檢驗因素的作用分開。',
    '光の条件も違ったため、光の影響と調べたい要因の影響を分けられません。', '빛 조건도 달라서 빛과 조사한 요인의 효과를 구분할 수 없습니다.'],
  projected: ['If measured later, {name}: {n} {unit} would be {relation} the current maximum of {value} {unit}. The chart still shows only observations.',
    'Si se mide después, {name}: {n} {unit} quedaría {relation} del máximo actual de {value} {unit}. La gráfica conserva las observaciones.',
    '若以后实测到 {name} 为 {n} {unit}，将{relation}现有最高值 {value} {unit}。图仍只显示实测结果。',
    '若以後實測到 {name} 為 {n} {unit}，將{relation}現有最高值 {value} {unit}。圖仍只顯示實測結果。',
    'あとで {name} が {n} {unit} と測れれば、現在の最大値 {value} {unit} を{relation}。図には実測だけが残ります。',
    '나중에 {name}이(가) {n} {unit}로 측정되면 현재 최댓값 {value} {unit}보다 {relation}. 그래프에는 실측값만 남습니다.'],
  relations: [['above', 'por encima', '高于', '高於', '上回ります', '높습니다'],
    ['below', 'por debajo', '低于', '低於', '下回ります', '낮습니다'], ['equal to', 'a la altura', '等于', '等於', '上回らず同じです', '같습니다']],
  secondTrial: ['Give {names}’s measurement from that same trial in {unit} before comparing. The earlier chart still belongs to the original trial.',
    'Indica la medida de {names} en ese mismo ensayo en {unit} antes de comparar. La gráfica corresponde al ensayo original.',
    '比较前，请补 {names} 在同一次试验的实测值（{unit}）。原图仍属于第一次试验。',
    '比較前，請補 {names} 在同一次試驗的實測值（{unit}）。原圖仍屬於第一次試驗。',
    '比較する前に、同じ試行で測った {names} の値を {unit} で示してください。元の図は最初の試行の記録です。',
    '비교하기 전에 같은 실험에서 잰 {names}의 값을 {unit} 단위로 알려 주세요. 기존 그래프는 첫 실험의 기록입니다.'],
  check: ['Give one measured value with its group and the existing unit. If it is a target or guess, say so.',
    'Indica un valor medido con su grupo y la unidad usada. Si es una meta o una suposición, indícalo.',
    '请给一条实测值并注明组名与原单位。若是目标或猜测，请明确写出。', '請給一條實測值並註明組名與原單位。若是目標或猜測，請明確寫出。',
    '実測値を、群名と元の単位つきで一つ示してください。目標や仮定なら、そのことを書きます。', '실측값을 집단과 기존 단위를 붙여 하나 알려주세요. 목표나 추측이면 구분해 주세요.'],
};

function result(frame, explanation, facts = [], update = true) {
  const scene = { kind: 'evidence', labels: frame.records.map(row => row.label),
    values: frame.records.map(row => row.value), unit: frame.records[0].unit };
  return verifiedBlocks(block(copy.hint), explanation, facts, {
    context: { measurements: frame }, ...(update ? { scene } : { preservePlan: true }),
    sources: [source('science.evidence.measured-and-planned', '分开实测、假设与可能的原因')],
  });
}

function measureOutcome(frame) {
  const values = frame.records.map(row => row.value);
  const maximum = Math.max(...values), minimum = Math.min(...values);
  const names = value => frame.records.filter(row => row.value === value).map(row => row.label).join(' / ');
  return { high: block(copy.high, { label: names(maximum), value: showNumber(maximum), unit: frame.records[0].unit }),
    maximum, gap: block(copy.gap, { large: names(maximum), small: names(minimum), value: showNumber(maximum - minimum), unit: frame.records[0].unit }) };
}

export function measurementLesson(text, intent) {
  const previous = intent?.type === 'science-measurements' ? intent.frame : null;
  let frame = previous ?? readMeasurements(text);
  if (!frame) return null;
  if (frame.invalid) return clarifyBlock(block(copy.check));
  const observed = measureOutcome(frame);
  if (previous && hypothesis.test(text)) {
    const additions = [...text.matchAll(amount)];
    const target = frame.targets.find(item => text.toLowerCase().split(/[^\p{L}\d-]+/u).includes(item.label.toLowerCase().split(/\s+/u).at(-1)));
    if (target && additions.length === 1 && compare.test(text) && cleanUnit(additions[0][2]) === target.unit) {
      const value = parseDecimalNumber(additions[0][1]);
      if (!Number.isFinite(value)) return clarifyBlock(block(copy.check));
      const relation = copy.relations[value === observed.maximum ? 2 : value > observed.maximum ? 0 : 1];
      const detail = block(copy.projected.map((line, i) => line.replace('{relation}', relation[i])),
        { name: target.label, n: showNumber(value), value: showNumber(observed.maximum), unit: target.unit });
      return result(frame, detail, [observed.high], false);
    }
    return result(frame, block(copy.future), [...(causation.test(text) ? [block(copy.causality)] : []), observed.high], false);
  }
  if (previous && separateTrial.test(text)) {
    const tokens = [...text.matchAll(amount)];
    if (tokens.length !== 1 || cleanUnit(tokens[0][2]) !== frame.records[0].unit) return clarifyBlock(block(copy.check));
    const given = frame.records.find(row => text.slice(0, tokens[0].index).trim().toLowerCase()
      .replace(/\s*(?:=|was|is|measured|recorded|at)\s*$/u, '').endsWith(row.label.toLowerCase()));
    if (!given) return clarifyBlock(block(copy.check));
    const names = frame.records.filter(row => row !== given).map(row => row.label).join(' / ');
    return clarifyBlock(block(copy.secondTrial, { names, unit: given.unit }));
  }
  if (previous && intent.edits) {
    const match = /\b(?:measured|recorded)\s+/iu.exec(text);
    const proposal = match ? [...text.slice(match.index + match[0].length).matchAll(assignment)] : [];
    const tokens = [...text.matchAll(amount)];
    if (proposal.length !== 1 || tokens.length !== 1 || /\d/u.test(text.replace(amount, ' '))) return clarifyBlock(block(copy.check));
    const row = asRow(proposal[0]);
    if (!Number.isFinite(row.value) || row.unit !== frame.records[0].unit || frame.records.length >= 5 ||
        frame.records.some(entry => entry.label.toLowerCase() === row.label.toLowerCase())) return clarifyBlock(block(copy.check));
    frame = { ...frame, records: [...frame.records, row],
      targets: frame.targets.filter(entry => entry.label.toLowerCase() !== row.label.toLowerCase()) };
  } else if (previous && !causation.test(text) && !compare.test(text) && !isShortWhy(text)) return clarifyBlock(block(copy.check));
  const values = measureOutcome(frame);
  const explanation = frame.causal ? values.gap : values.high;
  const notes = frame.causal ? [...(frame.confounded ? [block(copy.light)] : []), block(copy.causality)] : [];
  return result(frame, explanation, [...notes, ...(frame.targets.length ? [block(copy.future)] : [])]);
}
