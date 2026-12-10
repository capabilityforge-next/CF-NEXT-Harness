import { NUMBER, parseNumber, showNumber, source } from './common.mjs';
import { countToken, readCount } from './count-words.mjs';
import { learnerAttempt } from './learner-attempt.mjs';
import { attemptFeedback, block, verifiedBlocks } from '../i18n/lesson-blocks.mjs';

const vessel = '(tray|pot|batch|group)';
const assignment = new RegExp('\\b(?:(one|the other|another)(?: ' + vessel + ')?|(?:the )?' + vessel +
  ' ([A-Z][A-Z0-9]{0,4})) (?:got|received|was given|gets|receives) (' + NUMBER +
  ')\\s*mL (?:of water )?(?:each|per|a) day (under (?:the |a |an )?(?:grow |desk )?lamp|in (?:the |a |an )?full (?:sun|sunlight)|(?:on|in) (?:the |a |an )?(?:shaded|dark) (?:shelf|place|room))\\s*(?=[.!;,]|$)', 'giu');
const germinated = new RegExp('(?:^|[;.:]\\s*)(?<count>' + countToken + ')\\s+(?:out )?of\\s+(?<total>' + countToken +
  ')(?<event> seeds (?:sprouted|germinated))? in (?:(?:the )?(?<order>first|second)(?: ' + vessel +
  ')?|(?:the )?' + vessel + ' (?<label>[A-Z][A-Z0-9]{0,4}))(?=\\s*[;.?!]|\\s*$)', 'giu');
const asksCause = /\b(?:show|prove|claim|conclude)\b[^.!?]{0,65}\b(?:cause[ds]?|causation|led to|because)\b/iu;
const asksFair = /\b(?:fair (?:test|comparison|experiment)|(?:keep|stay|held|hold) (?:the same|constant))\b/iu;
const asksTemperature = /\btemperature\b/iu;
const unrecorded = /\b(?:never checked|unmeasured|not measured|wasn['’]t measured|went unrecorded|not recorded|unknown|no record)\b/iu;
const startsNew = /^(?:new|another|different) (?:question|experiment|study|test)\b/iu;
const topicSource = source('science.variables.germination', '区分萌发记录与变动的实验条件');

function germinationDesign(text) {
  const queryStart = /\b(?:does (?:this|that)|can (?:we|i)|what (?:could|should)|how (?:could|should|can)|suggest a (?:fair|controlled))\b/iu.exec(text);
  if (!queryStart || !/\b(?:seeds?|germinates?|germination|sprouted)\b/iu.test(text)) return null;
  const recorded = text.slice(0, queryStart.index);
  if (/\b(?:assume|imagine|suppose|perhaps|might|or|no|not|more than|less than)\b/iu.test(recorded)) return null;
  const conditions = [...recorded.matchAll(assignment)].map(([, relative, firstNoun, namedNoun, label, water, light]) => ({
    key: label?.toUpperCase() ?? (relative?.toLowerCase() === 'one' ? '1' : '2'),
    kind: (firstNoun ?? namedNoun)?.toLowerCase(), water: parseNumber(water),
    light: /\b(?:shaded|dark)\b/iu.test(light) ? 'low' : 'bright', lightText: light,
  }));
  if (conditions.length !== 2 || conditions[0].key === conditions[1].key ||
      (conditions[0].key === '2' && conditions[1].key === '1') ||
      conditions.some(item => !Number.isFinite(item.water) || item.water < 0 || item.water > 10000) ||
      (conditions[0].kind && conditions[1].kind && conditions[0].kind !== conditions[1].kind)) return null;
  const observations = [...recorded.matchAll(germinated)].map(({ groups, 0: raw }) => ({
    key: groups.label?.toUpperCase() ?? conditions[groups.order?.toLowerCase() === 'first' ? 0 : 1]?.key,
    count: readCount(groups.count), total: readCount(groups.total), event: Boolean(groups.event), linked: raw.startsWith(';'),
  }));
  if (observations.length !== 2 || !observations[0].event || !observations[1].event && !observations[1].linked ||
      new Set(observations.map(item => item.key)).size !== 2 ||
      observations.some(item => !conditions.some(condition => condition.key === item.key) ||
        !Number.isInteger(item.count) || !Number.isInteger(item.total) || item.total <= 0 || item.count > item.total)) return null;
  return {
    rows: conditions.map(condition => ({ ...condition, ...observations.find(item => item.key === condition.key) })),
    sameWater: conditions[0].water === conditions[1].water, sameLight: conditions[0].light === conditions[1].light,
  };
}

const copy = {
  hint: ['Compare the two groups. Circle every condition that changed before you decide whether the records isolate one cause.',
    'Compara ambos grupos. Marca cada condición que cambió antes de decidir si los datos aíslan una causa.',
    '比较两组。先圈出所有改变的条件，再判断是否能单独确定一个原因。', '比較兩組。先圈出所有改變的條件，再判斷是否能單獨確定一個原因。',
    '二つの組を比べましょう。変えた条件を全部確認してから、一つの原因を切り分けられるか考えます。',
    '두 집단을 비교해 보세요. 한 가지 원인을 가려낼 수 있는지 판단하기 전에 달라진 조건을 모두 짚어 보세요.'],
  both: ['Water and light both differed between groups. The germination difference cannot identify the effect of water alone.',
    'Entre los grupos cambiaron el agua y la luz. La diferencia de germinación no permite aislar el efecto del agua.',
    '两组的浇水量和光照都不同。发芽率的差异不能单独归因于浇水量。', '兩組的澆水量和光照都不同。發芽率的差異不能單獨歸因於澆水量。',
    '水の量と光の条件が両方違います。発芽率の差から、水の量だけの効果は判断できません。',
    '두 집단의 물 양과 빛 조건이 모두 달랐어요. 발아율 차이로 물의 효과만 가려낼 수 없어요.'],
  uncertain: ['These are two observed groups. To attribute a difference to water, check how the groups were assigned and whether the other growing conditions were controlled.',
    'Son observaciones de dos grupos. Para atribuir una diferencia al agua, comprueba cómo se asignaron los grupos y si se controlaron las demás condiciones.',
    '这里是两组观测记录。要把差异归因于水，需要核对分组方式和其他生长条件。', '這裡是兩組觀測紀錄。要把差異歸因於水，需要核對分組方式和其他生長條件。',
    '二つの組の観察結果です。差を水の量に結びつけるなら、組の分け方とほかの栽培条件を確認しましょう。',
    '두 집단에서 관찰한 결과예요. 차이를 물에 돌리려면 집단을 나눈 방법과 다른 생육 조건을 확인해야 해요.'],
  fair: ['Change only the water amount. Use the same seed type, light, temperature, growing medium and observation period. Give each amount several separate trays and use the same counting method.',
    'Cambia solo la cantidad de agua. Mantén el tipo de semilla, la luz, la temperatura, el sustrato y el tiempo. Usa varias bandejas por cantidad y cuenta del mismo modo.',
    '只改变浇水量。种子品种、光照、温度、培养介质和观测时长保持一致。每个水量用多个独立的盘，并用同一方法计数。',
    '只改變澆水量。種子品種、光照、溫度、培養介質和觀測時長保持一致。每個水量用多個獨立的盤，並用同一方法計數。',
    '水の量だけを変えます。種の種類、光、温度、培地、観察期間をそろえ、量ごとに複数の容器を使って同じ方法で数えます。',
    '물의 양만 바꿉니다. 씨앗 종류, 빛, 온도, 배지, 관찰 기간을 맞추고 물 양마다 여러 용기를 써서 같은 방법으로 세세요.'],
  equal: ['Yes, each group started with {number} seeds. Equal starting totals make the proportions comparable. Check which growing conditions differed.',
    'Sí, cada grupo empezó con {number} semillas. Con el mismo total inicial puedes comparar las proporciones. Revisa qué condiciones de cultivo cambiaron.',
    '两组的起始数确实都是 {number}。两组的比例可以直接比较。再核对哪些生长条件不同。',
    '兩組的起始數確實都是 {number}。兩組的比例可以直接比較。再核對哪些生長條件不同。',
    'どちらの組も最初は {number} 粒です。割合を比較できます。次に、栽培条件の違いを確かめましょう。',
    '두 집단 모두 처음에 씨앗이 {number}개였어요. 비율을 비교할 수 있어요. 어떤 생육 조건이 달랐는지 살펴보세요.'],
  temperature: ['If temperature was unrecorded, you cannot check that it was comparable. Measure it in each group before attributing the difference to the water.',
    'Sin un registro de temperatura, no puedes comprobar que fuera comparable. Mídela en ambos grupos antes de atribuir la diferencia al agua.',
    '没有温度记录，就无法确认两组温度相当。先测两组的温度，再考虑能否把差异归因于浇水量。',
    '沒有溫度紀錄，就無法確認兩組溫度相當。先測兩組的溫度，再考慮能否把差異歸因於澆水量。',
    '温度の記録がなければ、各組の温度が同じ程度だったか確かめられません。水の効果を結論づける前に各組を測りましょう。',
    '온도 기록이 없으면 두 집단의 온도가 비슷했는지 알 수 없어요. 차이를 물에 돌리기 전에 각 집단의 온도를 재세요.'],
  readings: ['Observed · {label}: {n}/{total} sprouted ({rate}%), {water} mL/day · {light}',
    'Observado · {label}: germinaron {n}/{total} ({rate} %), {water} mL/día · {light}',
    '观测 · {label}：{n}/{total} 发芽（{rate}%），每日 {water} mL · {light}',
    '觀測 · {label}：{n}/{total} 發芽（{rate}%），每日 {water} mL · {light}',
    '観察 · {label}：{n}/{total} が発芽（{rate}%）、1 日 {water} mL · {light}',
    '관찰 · {label}: {n}/{total} 발아({rate}%), 하루 {water} mL · {light}'],
};

const equivalentTotals = new RegExp('\\b(?:both|each)\\b[^.!?]{0,35}?(?<count>' + countToken + ')\\s+seeds?\\b', 'iu');
const claimOfWaterAlone = /\b(?:water|watering)\b[^.!?]{0,32}\b(?:only|sole)\b[^.!?]{0,24}\bcause\b/iu;

export function germinationIntent(text, context) {
  const record = context?.germination;
  if (!record || startsNew.test(text) || germinationDesign(text)) return null;
  const attempt = learnerAttempt(text);
  const number = readCount(equivalentTotals.exec(attempt?.body ?? '')?.groups?.count);
  if (attempt?.review && !attempt.unclear && claimOfWaterAlone.test(attempt.body) &&
      record.rows.every(row => row.total === number)) return { type: 'germination', mode: 'attempt', record };
  if (!attempt && asksTemperature.test(text) && unrecorded.test(text) && asksCause.test(text)) {
    return { type: 'germination', mode: 'temperature', record };
  }
  if (!attempt && asksFair.test(text) && /\b(?:water|watering|germination|seeds|conditions)\b/iu.test(text)) {
    return { type: 'germination', mode: 'fair', record };
  }
  return null;
}

export function germinationLesson(text, intent) {
  const record = intent?.record ?? germinationDesign(text);
  if (!record || !intent && !asksCause.test(text) && !asksFair.test(text)) return null;
  const hint = block(copy.hint);
  const diagnosis = block(!record.sameWater && !record.sameLight ? copy.both : copy.uncertain);
  const readings = record.rows.map(row => block(copy.readings, {
    label: row.key, n: row.count, total: row.total, rate: showNumber(100 * row.count / row.total),
    water: showNumber(row.water), light: row.lightText,
  }, [{ text: row.lightText, lang: 'en' }]));
  if (intent?.mode === 'attempt') {
    return attemptFeedback(hint, block(copy.equal, { number: record.rows[0].total }), [diagnosis, ...readings], topicSource);
  }
  const details = { sources: [topicSource], context: { germination: record } };
  if (intent?.mode === 'temperature') {
    return verifiedBlocks(hint, block(copy.temperature), [diagnosis], { ...details, retainStudy: true, coaching: true });
  }
  if (intent?.mode === 'fair') return verifiedBlocks(hint, block(copy.fair), [diagnosis], details);
  return verifiedBlocks(hint, diagnosis, [...readings, ...(asksFair.test(text) ? [block(copy.fair)] : [])], {
    ...details,
    scene: { kind: 'evidence', labels: record.rows.map(row => row.key),
      values: record.rows.map(row => Number(showNumber(100 * row.count / row.total))), unit: '%' },
  });
}
