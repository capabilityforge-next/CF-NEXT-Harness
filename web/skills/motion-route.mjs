import { isShortWhy, normalizeText, numericPractice, parseDecimalNumber, showNumber, source } from './common.mjs';
import { englishCountWords, readCount } from './count-words.mjs';
import { clearQuestionLead, questionPlan } from './question-coverage.mjs';
import { recordedTimingPlan, returnsToWholeTiming } from './recorded-timing.mjs';
import { block, checkedRequests, clarifyBlock, verifiedBlocks } from '../i18n/lesson-blocks.mjs';
import { differentRouteActor, recordedStopRequest, routeActor, routeMetricRequests, routeStopStatement, sameRouteActor } from './route-requests.mjs';

const speedQuestion = /\b(?:average (?:speeds?|pace)|average (?:only )?(?:while|when) (?:moving|rolling)|(?:(?:moving|rolling)(?:-only)?|overall|(?:whole|full)[- ](?:route|trip)) average|on average (?:how fast|what speed)|how fast.{0,24}on average|how fast on average (?:during|while))\b|rapidez media|平均速率|平均の速さ|平均速さ|평균\s*속력/iu;
const motionQuestion = /\b(?:total distance|how much distance (?:is|was|would be) travell?ed|(?:distance|how far) (?:did|does|travelled|traveled)|total (?:elapsed )?time|total duration|how long (?:did|does))\b|distancia total|tiempo total|总路程|總路程|全程.{0,5}路程|总时[间长]|總時[間長]|合計.{0,6}(?:距離|時間)|총\s*(?:거리|시간)/iu;
const otherMetric = /\b(?:average velocity|displacement|final position|acceleration|instanta?neous|maximum speed|graph at)\b|desplazamiento|aceleraci[oó]n|位移|加速度|瞬时|瞬時|终点坐标|終點座標|変位|변위|가속도/iu;
const restrictedScope = /\b(?:only|exclud\w*|omit\w*|ignore|without|while|during|before|after|except)\b|只算|仅算|僅算|除外|除く|빼고|제외|\b(?:solo|sin|durante)\b/iu;
const movingTime = '(?:rolling|moving|travell?ing|walking|running|cycling|in motion|driving|swimming)';
const namedMotionOnly = new RegExp('\\b(?:only (?:the )?(?:time|seconds|minutes)[^.!?]{0,55}|(?:while|when)\\s+(?:[a-z]+\\s+){0,5})'
  + movingTime + '\\b', 'iu');
const groupStatistic = /\b(?:average|mean)\b[^.!?]{0,65}\b(?:individual|group statistic|group mean|two (?:riders|cyclists|runners)|(?:riders|cyclists|runners)['’]?)\b|\b(?:group statistic|group mean|two (?:riders|cyclists|runners|cars)|individual)\b[^.!?]{0,80}\b(?:average|mean|successive intervals?)\b|(?:各人|两个人|兩個人|群[体體])[^。!?]{0,20}(?:平均|速率)/iu;
const groupHelp = [
  'Separate people’s logs from stages of one trip. Specify each person’s distance and time. A mean of individual speeds gives each person equal weight; pooling distance and time instead weights people by duration.',
  'Separa los registros de distintas personas de los tramos de un viaje. Indica la distancia y el tiempo de cada persona. La media de rapideces da el mismo peso a cada persona; reunir distancias y tiempos pondera por duración.',
  '不同人的记录应与一次行程的分段区分。请分别给每人的路程和用时。个人速率的算术平均让每个人等权；合计路程除以合计用时则按用时加权。',
  '不同人的紀錄應與一次行程的分段區分。請分別給每人的路程和用時。個人速率的算術平均讓每個人等權；合計路程除以合計用時則按用時加權。',
  '別々の人の記録と、同じ行程の複数区間を区別します。各人の距離と時間を示してください。各人の速さを平均すると重みは同じで、合計距離を合計時間で割ると時間で重み付けされます。',
  '사람별 기록과 한 사람의 여러 구간을 구분하세요. 각자의 거리와 시간을 알려주세요. 각자 속력의 평균은 사람마다 비중이 같고, 거리 합을 시간 합으로 나누면 시간에 따라 비중이 달라집니다.',
];

export function motionGroupTopic(text) {
  return groupStatistic.test(text) || /\b(?:two|different|separate)\s+(?:riders|cyclists|runners|drivers|walkers)\b/iu.test(text) &&
    /\b(?:different paths|same rider|one rider|successive intervals?|individual|group)\b/iu.test(text) &&
    /\b(?:logs|intervals?|average|mean|divide)\b/iu.test(text);
}
const movingOnly = /\b(?:moving-only|(?:moving|motion|travell?ing)\s+(?:time\s+)?only)\b|\b(?:only (?:while |when )?(?:moving|rolling|in motion|travell?ing)|(?:while|when) rolling|time in motion(?: but not standing(?: still)?)?|during motion alone|only (?:the )?(?:time (?:spent )?(?:moving|riding|cycling|running|walking)|(?:moving|riding|cycling|running|walking) time)|(?:while|during|when) (?:it (?:is |was )?)?(?:moving|in motion)|(?:exclud(?:e|es|ing)|without|ignore) (?:the )?(?:stop|rest|pause|wait|stationary))|solo (?:en movimiento|mientras)|sin (?:la |las )?(?:parada|pausa)|(?:只|仅|僅)(?:算|看)?(?:移[动動]|[运運]动|運動)|不(?:算|含)[停休]|移動中(?:だけ|のみ)|休憩を除|움직일 때만|정차\s*제외/iu;
const fullTrip = /\b(?:full|whole|entire|overall|end.to.end|elapsed|total)\b|\binclud(?:e|ing) (?:the )?(?:stop|pause|rest|wait)|en total|viaje completo|incluy(?:e|endo)|全程|[总總]共|合計|全体|休憩を含|전체|정차\s*포함/iu;
const sameRoute = /\b(?:speeds?|distance|time|whole|trip|journey|leg|segment|pause|break|rest|wait|lap|stop|part|stretch|section|stint|parking|moving|overall|total|average|denominator)\b|\b(?:and|what about|how about)\b|路程|[时時][间間]|时长|時長|全程|[停休][留息]|第[一二三四五六\d]段|[还還]有|平均|区間|休憩|구간|거리|rapidez|distancia|pausa|tramo/iu;
const newRoute = /^(?:a new |new (?:problem|question)|another (?:example|question|problem)|start (?:a )?new|另[开開]|另一(?:道|題|题)|新题|新題|別の問題|새 문제)/iu;
const variableRate = /\b(?:initial (?:speed|velocity)|(?:speeds? up|slows? down)|accelerat(?:es?|ed|ing|ion)|(?:variable|non[- ]?constant) (?:speed|velocity)|not (?:a )?constant (?:speed|velocity)|(?:increases?|decreases?) (?:gradually|continuously)|unknown stop)\b|初[始]?速|加速|[减減]速|变速|變速|速さが変化|속도가 변/iu;
const restWord = /\b(?:stops?|stopped|paus(?:e|es|ed)|rests?|rested|waits?|waited|stationary|(?:stands?|stays?|remains?|stood|stayed|remained|standing|staying) still|at rest|parked|(?:a|the) (?:short )?break)\b|\b(?:para|parado|detenid[oa]|se detiene|descansa|espera)\b|[停休](?:下|车|車|留|顿|頓|息)|静止|停止|止ま|休憩|멈추|기다|정차/iu;
const locomotion = /\b(?:mov(?:e[ds]?|ing)|travell?e?d?s?|covers?|covered|walks?|walked|runs?|ran|rides?|rode|drives?|drove|rolls?|rolled|cycles?|cycled|swims?|swam|carr(?:y|ies|ied)|go(?:es|ing)?|went|distance|leg|segment|stage|laps?|journey|trip|speed)\b|\b(?:recorre|camina|viaja|tramo|rapidez|distancia)\b|行[驶駛走]|移[动動]|[运運][动動]|路程|第.{1,2}段|区間|進み|走り|移動|이동|구간/iu;
const legSeparator = /[。；;\n]+|\.(?=\s|$)|(?:\s*[,，、]\s*)?(?:\b(?:and\s+)?(?:then|followed by|afterwards|after that|and\s+finally|luego|despu[eé]s|a continuaci[oó]n)\b|之后|之後|随后|隨後|接着|接著|然后|然後|再(?:以|行|停|走|用)|その後|続いて|그런 다음|이어서)\s*|,?\s+\band\s+(?=another\s+\d|in the next\b|(?:(?:it|he|she)\s+)?(?:paus(?:e[ds]?|ing)|stop(?:s|ped)?|rest(?:s|ed)?|wait(?:s|ed)?|stands? still|stays? still|remains? still)\b)|[,，]\s+(?=(?:(?:and|it|he|she)\s+){0,2}(?:(?:stop(?:s|ped)?|wait(?:s|ed)?|paus(?:e[ds]?|ing)|rest(?:s|ed)?|go(?:es|ing)|travell?(?:s|ed|ing)?|cover(?:s|ed|ing)?|mov(?:es?|ed|ing)|roll(?:s|ed|ing)?|stands?|stays? still|remains? still|first|second|third|finally)\b|(?:a\s+)?[.\d][\d.]*\s+(?:s|sec(?:ond)?s?|min(?:utes?)?)\s+(?:at|pause|stop)\b))|(?<=\s)(?=(?:first|second|third|fourth|fifth|sixth)\s+(?:leg|segment|stage)\b|第[一二三四五六\d]段)/iu;
const stageName = /^(?:(?:the\s+)?(?:first|second|third|fourth|fifth|sixth)(?:\s+(?:leg|stage|segment))?\s*[:,]?|(?:(?:move|moving|rest|stop|pause)\s+)?(?:leg|stage|segment|tramo)\s*[1-6]\s*[:)]|(?:(?:final|last|first|second)\s+)?(?:rest|stop|pause)\s+(?:leg|stage|segment)\s*[:)]|第[一二三四五六1-6]段\s*[:：]?)/iu;
const stoppedStage = /^(?:(?:(?:final|last|first|second)\s+)?(?:rest|stop|pause)\s+(?:leg|stage|segment)|(?:leg|stage|segment)\s*[1-6]\s*(?:is|was|:)\s*(?:rest|stop|pause))\b/iu;
const questionStart = /\b(?:what (?:is|are|was|were|would|about)|how (?:much|many|far|long|fast)|(?:can|could) (?:we |you |one )?(?:(?:find|calculate|determine|work out)\b|(?:the )?(?:total distance|displacement) (?:be|still be)\b)|(?:is|was) (?:the )?total distance (?:known|determined|[a-z-]+ to determine)|is it possible to (?:find|calculate|determine)|find|calculate|(?:give|report|state|show|list|compute) (?:me )?(?:the|both|two|total|signed|net)|tell me|work out|compare|determine|cu[aá]l|cu[aá]nt[oa]|calcula)\b|(?:求(?:出)?|问|問|算|计算|計算)(?=(?:这|這|它|全程|总|總|平均|仅|僅|只))|求め|얼마|구하/iu;
const questionCue = /\b(?:average|overall)\b|平均|media/u;
const convertedDistance = /\d\s*(?:km|cm|mm|kilomet(?:er|re)s?|centimet(?:er|re)s?|公里|千米|厘米|公分|毫米|分|min(?:ute)?s?|hours?|hrs?|\bh\b|小时|小時|分钟|分鐘)\b/iu;
const multiCue = /\b(?:first|second|next|last|final|lasts?|then|afterwards|followed by|pauses?|rests?|stops?|waits?|legs?|segments?|stages?|parts|intervals?|while moving|laps?|stays? still|remains? still)\b|第.{1,2}段|分段|全程|[停休][留息]|然后|然後|再以|\b(?:luego|despu[eé]s|primero|segundo|pausa|tramos?)\b|その後|休憩|区間|정차|구간/iu;
const worksheetHeading = /^(?:(?:question|problem|q)\s*\d{1,3}[A-Z]?[.):]?(?=\s|$)|\d{1,3}[.)](?=\s))\s*/iu;
const oppositeDirection = { east: 'west', west: 'east', north: 'south', south: 'north', right: 'left', left: 'right' };
const directions = Object.keys(oppositeDirection).join('|');
const givenAxis = new RegExp('^(?:(?:take|choose|use|treat|define|set|let|with)\\s+(?:the\\s+)?(?:direction\\s+)?(' +
  directions + ')(?:ward)?(?:\\s+direction)?(?:\\s+(?:as|to be|be|for))?\\s+(?:the\\s+)?(?:positive(?:\\s+x)?(?:\\s+(?:direction|axis))?|\\+x)|(?:the\\s+)?positive\\s+(?:x\\s+)?(?:direction|axis)\\s+(?:is|points)\\s+(' +
  directions + ')|(' + directions + ')(?:ward)?\\s+is\\s+(?:the\\s+)?(?:positive(?:\\s+x)?(?:\\s+direction)?|\\+x))$', 'iu');
const movementDirection = new RegExp('\\b(?:mov(?:e[ds]?|ing)|go(?:es|ing)?|went|travell?(?:ed|s|ing)?|walk(?:s|ed|ing)?|run(?:s|ning)?|ran|roll(?:s|ed|ing)?|head(?:s|ed|ing)?)\\s+' +
  '(?:(?:directly|due|to|toward|towards|back)\\s+){0,2}(' + directions + ')(?:ward|bound)?\\b', 'giu');
const missingStageValue = /\b(speed|velocity|distance|duration|time)\b[^.!?]{0,42}\b(?:was|is)\s+(?:(?:never|not)\s+(?:recorded|measured|known|given|written down)|unrecorded|unknown|missing)\b/iu;

const distanceUnit = 'kilomet(?:er|re)s?|centimet(?:er|re)s?|millimet(?:er|re)s?|met(?:er|re)s?|km|cm|mm|m|千米|公里|公[尺里分]|[厘毫]?米|キロメートル|センチメートル|メートル|킬로미터|센티미터|미터';
const timeUnit = 'seconds?|secs?|segundos?|minutes?|mins?|minutos?|hours?|hrs?|horas?|s|min|h|秒間?|分[钟鐘]?|小[时時]|時間|시간|분|초';
const measure = new RegExp('(?<![A-Za-z\\p{N}.,+/-])([+-]?(?:\\d+[.,\\d]*|[.,]\\d+)|' + englishCountWords + '(?=\\s))\\s*('
  + '(?:' + distanceUnit + ')\\s*(?:/|每|per\\s+)\\s*(?:' + timeUnit + ')|(?:' + distanceUnit + ')|(?:' + timeUnit + ')'
  + ')(?![A-Za-z\\d/^²³])', 'giu');
const groupRecord = new RegExp('\\b([A-Z][A-Za-z]{1,20})\\s+(?:go(?:es)?|travels?|covers?|rides?|runs?|walks?)\\s+'
  + '([\\d.,]+\\s*(?:' + distanceUnit + '))\\s+(?:in|over|during|for)\\s+([\\d.,]+\\s*(?:' + timeUnit + '))(?![A-Za-z\\d/^²³])', 'gu');
const checkpointRecord = new RegExp('(?<![\\d.,+-])([\\d.,]+\\s*(?:' + distanceUnit + '))\\s+at\\s+'
  + '([\\d.,]+\\s*(?:' + timeUnit + '))(?![A-Za-z\\d/^²³])', 'giu');
const cumulativeLog = /\b(?:total[- ]distance counter|cumulative (?:travel|travelled|traveled )?distance|distance counter|odometer)\b/iu;
const namedTrailClock = /\b(?:time|clock|elapsed|stop durations?|stops?)\b/iu;
const counterClaim = /(?:^|[.;]\s+)(?:a|the|my)\s+(?:classmate|student|partner|friend|teacher)\s+(?:says|said|claims|thinks)\b/iu;
const checkedFollowup = /(?:^|[.;!?]\s+)(?:does|is|can|could|should)\b[^.?]*\?\s*$/iu;
const segmentNoun = '(?:section|segment|stage|leg|part|interval|stretch)';
const printedLabel = '(?:[A-Z]|[1-9]\\d?)';
const spelledLabel = 'one|two|three|four|five|six';
const markedSegment = new RegExp('(?:^|[.;；。:\\n])\\s*(?:(move|moving|rolling|rest|stop|pause|wait)\\s+)?' +
  segmentNoun + '\\s+(' + printedLabel + '|' + spelledLabel + ')\\s*[:：)]\\s*', 'giu');
const bareSegment = new RegExp('(?:^|[.;；。:\\n])\\s*(' + printedLabel + ')\\s*[:：)]\\s*', 'gu');
const numberedEvent = /(?:^|[.;；。:\n])\s*(first|second|third|fourth|fifth|sixth)\s+(?:event|entry|stage|leg|segment|period)\s*[:：)]\s*/giu;
const unnamedStop = /(?:^|[.;；。:\n])\s*(?:(?:first|last|final)\s+)?(rest|stop|pause|wait)(?:\s+(?:section|segment|leg|stage|interval))?\s*[:：)]\s*/giu;
const tripLog = /\b(?:route|trip|run|motion|trolley|cart|walking|riding)\b[^.!?]{0,25}\b(?:log|record|itinerary)\b|\b(?:log|itinerary|record)\b[^.!?]{0,25}\b(?:for|of|run|trip|route)\b/iu;
const writtenOrder = /\b((?:(?:actual|true)\s+)?(?:travel|trip|route|chronological|actual|true|reported|stage|leg|segment|copied|transcribed|printed|worksheet|recording|recorded|display|displayed|listing|table|file)\s+)?order(?:\s+of\s+(?:travel|the\s+(?:trip|route)))?\s*(?::|=|(?:was|is)\s+)\s*([^.!?;\n]{3,115})/giu;
const displayOrder = /^(?:reported|copied|transcribed|printed|worksheet|recording|recorded|display|displayed|listing|table|file)$/iu;
const orderAmbiguity = /\b(?:out of (?:order|sequence)|copied in (?:a )?different order|shuffled|unsorted)\b/iu;

const lengthUnits = {
  m: /^(?:m|met(?:er|re)s?|米|公尺|メートル|미터)$/iu,
  km: /^(?:km|kilomet(?:er|re)s?|千米|公里|キロメートル|킬로미터)$/iu,
  cm: /^(?:cm|centimet(?:er|re)s?|厘米|公分|センチメートル|센티미터)$/iu,
  mm: /^(?:mm|millimet(?:er|re)s?|毫米)$/iu,
};
const durationUnits = {
  s: /^(?:s|seconds?|secs?|segundos?|秒間?|초)$/iu,
  min: /^(?:min|mins?|minutes?|minutos?|分[钟鐘]?|분)$/iu,
  h: /^(?:h|hrs?|hours?|horas?|小[时時]|時間|시간)$/iu,
};
const factor = { m: 1, km: 1000, cm: .01, mm: .001, s: 1, min: 60, h: 3600 };
const asUnit = (value, units) => Object.keys(units).find(key => units[key].test(value));
const finite = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;

function quantities(clause) {
  const tokens = [...clause.matchAll(measure)].map(({ 0: raw, 1: number, 2: label, index }) => {
    const divide = label.trim().split(/\s*(?:\/|每|per\s+)\s*/iu);
    const left = asUnit(divide[0], lengthUnits);
    const right = asUnit(divide.at(-1), durationUnits);
    const kind = divide.length > 1 ? 'speed' : left ? 'distance' : 'time';
    const unit = divide.length > 1 ? left + '/' + right : left ?? right;
    const amount = /^\d|^[+.,-]/u.test(number) ? parseDecimalNumber(number) : readCount(number);
    const scaled = amount === undefined ? NaN : (kind === 'speed' ? amount * factor[left] / factor[right] : amount * factor[unit]);
    return { kind, unit, amount, value: scaled, raw, index };
  });
  const readings = [];
  for (const token of tokens) {
    const previous = readings.at(-1);
    const right = token.index + token.raw.length;
    const close = /^\s*\)/u.exec(clause.slice(right));
    if (previous && close && /^\s*\(\s*$/u.test(clause.slice(previous.index + previous.raw.length, token.index))) {
      const same = previous.kind === token.kind && matchesReading(previous.value, token.value);
      readings[readings.length - 1] = { ...previous, raw: clause.slice(previous.index, right + close[0].length),
        ...(same ? {} : { value: NaN, conflict: [previous.raw, token.raw] }) };
    } else {
      readings.push(token);
    }
  }
  return readings;
}

const limit = { distance: 1e5, time: 14400, speed: 1000 };
const baseUnits = { distance: 'm', time: 's', speed: 'm/s' };
const validReading = (entry, kind) => entry?.kind === kind && typeof entry.unit === 'string' &&
  Number.isFinite(entry.amount) && finite(entry.value, 0, limit[kind]);
const matchesReading = (first, second) => Math.abs(first - second) < 1e-9 * Math.max(1, Math.abs(first), Math.abs(second));

function baseLeg(givens, pause) {
  const distance = givens.distance?.value;
  const time = givens.time?.value;
  const speed = givens.speed?.value;
  if (pause) {
    if (speed !== undefined && speed !== 0 || distance !== undefined && distance !== 0) return null;
    return time > 0 ? { distance: 0, time, exact: true, pause: true } : null;
  }
  if (distance !== undefined && time !== undefined) {
    if (speed !== undefined && !matchesReading(distance, speed * time)) return null;
    return time > 0 ? { distance, time, exact: speed !== undefined, pause: distance === 0 } : null;
  }
  if (speed !== undefined && time > 0) return { distance: speed * time, time, exact: true, pause: speed === 0 };
  if (distance !== undefined && speed > 0 && distance > 0) return { distance, time: distance / speed, exact: true, pause: false };
  return null;
}

export function routeReadings(model) {
  return (Array.isArray(model?.givens) && model.givens.length >= 1 && model.givens.length <= 6)
    ? model.givens.map(({ pause, ...givens }) => {
      if (typeof pause !== 'boolean' || Object.entries(givens).some(([kind, entry]) =>
        !Object.hasOwn(limit, kind) || !validReading(entry, kind))) return null;
      const leg = baseLeg(givens, pause);
      return finite(leg?.distance, 0, limit.distance) && finite(leg?.time, 1e-5, limit.time) ? leg : null;
    }) : [];
}

export function routeSums(legs) {
  return {
    distance: legs.reduce((sum, leg) => sum + leg.distance, 0),
    elapsed: legs.reduce((sum, leg) => sum + leg.time, 0),
    moving: legs.reduce((sum, leg) => sum + (leg.pause ? 0 : leg.time), 0),
  };
}

export function routeInterest(text) {
  if (!/\d/u.test(text) && !quantities(text).length) return false;
  const { query, givens } = splitInput(text);
  const routeMetrics = routeExplanation(query);
  const timedStages = routeMetrics && ['distance', 'displacement', 'distance-and-displacement'].includes(routeMetrics.kind)
    ? givens.split(legSeparator).filter(clause => quantities(clause).some(item => item.kind === 'time')).length : 0;
  const hasLegsForOtherQuestion = otherMetric.test(query) && multiCue.test(givens) &&
    !/\b(?:north|south|east|west|leftward|rightward|direction|signed)\b|方向|向左|向右|향하여/iu.test(givens) &&
    givens.split(legSeparator).filter(clause => {
      const measures = quantities(clause);
      return locomotion.test(clause) && measures.some(item => item.kind === 'distance') && measures.some(item => item.kind === 'time');
    }).length >= 2;
  return timedStages >= 2 || hasLegsForOtherQuestion || Boolean(routeMetricRequests(query, { single: true })) && timedMotionLegs(givens) ||
    cumulativeLog.test(text) && namedTrailClock.test(text) ||
    /\belapsed\b/iu.test(text) && /\bmoving\b/iu.test(text) && /\b(?:clock|log|same (?:trip|run)|overlap)\b/iu.test(text) && quantities(text).length >= 3 ||
    naturalClockCue(text) ||
    speedQuestion.test(text) || (motionQuestion.test(text) || Boolean(routeExplanation(query))) && (convertedDistance.test(text) ||
    [...text.matchAll(markedSegment)].length >= 2 || multiCue.test(text) &&
    /\b(?:paus\w*|wait\w*|rests?|stops?|then)\b|[停休][留息]|然后|然後/iu.test(text));
}

function timedMotionLegs(givens) {
  return givens.split(legSeparator).filter(section => quantities(section).some(entry => entry.kind === 'time')).length >= 2;
}

function splitInput(text) {
  const match = questionStart.exec(text);
  if (match && match.index > 0) return { givens: text.slice(0, match.index), query: text.slice(match.index) };
  const check = checkedFollowup.exec(text);
  if (check?.index > 0 && (speedQuestion.test(check[0]) || cumulativeLog.test(text) || naturalClockCue(text) ||
      /\b(?:entries|same (?:run|trip)|timing|clock)\b/iu.test(check[0]) && namedTrailClock.test(text) && quantities(text).length >= 3)) {
    const claim = cumulativeLog.test(text) ? counterClaim.exec(text) : null;
    const boundary = claim?.index || check.index;
    return { givens: text.slice(0, boundary), query: text.slice(boundary).replace(/^[.;!?]\s*/u, '') };
  }
  const final = /(?:^|\n|(?<=[.。;；])\s*)([^.。;；\n]{3,120})[.。]?\s*$/u.exec(text);
  if (final?.index > 0 && !quantities(final[1]).length && (speedQuestion.test(final[1]) || motionQuestion.test(final[1]) || routeExplanation(final[1]))) {
    return { givens: text.slice(0, final.index), query: final[1] };
  }
  return { givens: text, query: '' };
}

const clockField = {
  elapsed: 'elapsed(?: time)?|total (?:elapsed )?time|clock(?: time)?|time on the clock|total duration|whole.trip time|tiempo total|总用时|總用時|总时长|總時長|全程用时|全程用時',
  moving: 'moving(?: time)?|time (?:spent )?moving|in motion|movement time|tiempo en movimiento|移动用时|移動用時|移动时间|移動時間',
  waiting: 'stop(?:ped|s)?(?: time)?|waiting(?: time)?|stationary(?: time)?|rest(?:ing)?(?: time)?|pauses?(?: time)?|tiempo de parada|停留用时|停留用時|停留时间|停留時間',
  distance: 'total distance|distance(?: travelled| traveled)?|distancia total|路程|总路程|總路程',
};
const clockFields = Object.entries(clockField);
const clockPattern = new RegExp('(?<![\\p{L}])(' + Object.values(clockField).join('|') +
  ')(?![\\p{L}])\\s*(?:[:=：]|(?:is|was|shows|reads|recorded)\\b)\\s*', 'giu');
const clockCue = /\b(?:odometer|clock|logged|ride log|trip log|time log|timing record|moving time|elapsed (?:time|duration))\b|registro|用时记录|用時紀錄|计时|計時/iu;

function parseClock(givens, query) {
  const fromLog = naturalClock(givens, query);
  if (fromLog) return fromLog;
  const fields = [...givens.matchAll(clockPattern)];
  if (!query || !clockCue.test(givens) || fields.length < 2) return compactClock(givens, query);
  const clock = {};
  const tokens = quantities(givens);
  const extras = givens.replace(measure, ' ');
  if (/\d/u.test(extras) || fields.length !== tokens.length) return { problem: 'quantity' };
  for (const item of fields) {
    const [name] = clockFields.find(([, forms]) => new RegExp('^(?:' + forms + ')$', 'iu').test(item[1]));
    const rest = givens.slice(item.index + item[0].length);
    const entry = quantities(rest)[0];
    if (clock[name] || !entry || !rest.startsWith(entry.raw) ||
        !validReading(entry, name === 'distance' ? 'distance' : 'time')) return { problem: 'quantity' };
    clock[name] = entry;
  }
  return { clock, query };
}

function measured(kind, value) {
  return { kind, unit: baseUnits[kind], amount: value, value };
}

function compactClock(givens, query) {
  const separate = /\b(?:non[- ]overlapping|separate|disjoint|consecutive)\s+(?:recorded\s+)?(?:stops?|pauses?|breaks?)\s+(?:of|lasting|recorded as)\s+([^.;]+)(?:[.;]|$)/iu.exec(givens);
  const single = /\b(?:one|only)\s+(?:stop|pause|break)\s+(?:(?:was|is)\s+)?(?:recorded as|lasted|of)\s+([^.;]+)(?:[.;]|$)/iu.exec(givens);
  const stopped = separate ?? single;
  if (!query || !stopped || !/\b(?:log|clock|timer|recorded|same (?:period|trip))\b/iu.test(givens)) return null;
  const fields = quantities(givens);
  const stops = quantities(stopped[1]);
  const durations = (tail) => fields.filter(field => field.kind === 'time' &&
    new RegExp('^\\s+(?:' + tail + ')\\b', 'iu').test(givens.slice(field.index + field.raw.length)));
  const [elapsed, extraElapsed] = durations('elapsed|total');
  const [moving, extraMoving] = durations('moving|in motion');
  const [distance, extraDistance] = fields.filter(field => field.kind === 'distance');
  if (!elapsed || !moving || !distance || extraElapsed || extraMoving || extraDistance ||
      fields.length !== stops.length + 3 || stops.length < (separate ? 2 : 1) || stops.length > (separate ? 6 : 1) ||
      !fields.every(field => validReading(field, field.kind)) || !stops.every(field => field.kind === 'time' && field.value > 0) ||
      /\d/u.test(givens.replace(measure, ' '))) return { problem: 'quantity' };
  return { clock: { elapsed, moving, distance, stops, waiting: measured('time', stops.reduce((sum, stop) => sum + stop.value, 0)) }, query };
}

const elapsedWords = /\b(?:elapsed|start[- ]to[- ]finish|total (?:clock|time|duration)|elapsed time|finish clock|whole[- ]trip time)\b/iu;
const naturalClockCue = text => elapsedWords.test(text) && /\b(?:mov(?:e[ds]?|ing|ement)|time in motion)\b/iu.test(text) &&
  /\b(?:log|clock|logged|run|timer|overlap)\b/iu.test(text) && /\b(?:paus(?:e[ds]?|ing)|stop(?:ped|s)?|rest(?:ed|s)?|wait(?:ed|ing|s)?)\b/iu.test(text);
const clockLead = {
  elapsed: /\b(?:start[- ]to[- ]finish(?: [\w-]+){0,3}|elapsed (?:reading|time)|finish clock|total time|whole[- ]trip time)\s*(?::|=|of|was|is|reads?|shows?|took)?\s*$/iu,
  moving: /\b(?:movement|mov(?:e[ds]?|ing)(?: time)?|time in motion|time moving)\s*(?::|=|for|of|was|is|reads?|shows?|took)?\s*$/iu,
  waiting: /\b(?:paus(?:e[ds]?|ing)|stop(?:ped|s)?|rest(?:ed|s)?|wait(?:ed|ing|s)?)(?: (?:duration|time))?\s*(?::|=|for|of|was|is|lasted|recorded as)?\s*$/iu,
  distance: /\b(?:distance(?: (?:travelled|traveled))?|travelled|traveled|covered|went)\s*(?::|=|of|was|is)?\s*$/iu,
};
const clockTrail = { elapsed: /^\s*(?:elapsed|start.to.finish|total time)\b/iu, moving: /^\s*(?:moving|in motion)\b/iu,
  waiting: /^\s*(?:at rest|stationary|stopped|waiting|of rest)\b/iu, distance: /^\s*(?:covered|total distance)\b/iu };

function naturalClock(givens, query) {
  if (!query || !naturalClockCue(givens)) return null;
  const readings = quantities(givens);
  if (readings.length < 4) return null;
  const clock = {};
  const duplicate = readings.find(entry => entry.conflict);
  if (duplicate) return { problem: 'notation', readings: duplicate.conflict };
  for (const [index, entry] of readings.entries()) {
    const before = givens.slice(index ? readings[index - 1].index + readings[index - 1].raw.length : 0, entry.index);
    const end = entry.index + entry.raw.length;
    const after = givens.slice(end, readings[index + 1]?.index);
    const names = Object.keys(clockLead).filter(name => clockLead[name].test(before) || clockTrail[name].test(after));
    if (names.length !== 1) return null;
    const [name] = names;
    if (clock[name] || !validReading(entry, name === 'distance' ? 'distance' : 'time')) return { problem: 'quantity' };
    clock[name] = entry;
  }
  if (Object.keys(clock).length !== 4 || /\d/u.test(givens.replace(measure, ' '))) return { problem: 'quantity' };
  return { clock: { ...clock, ...(/\b(?:one|only)\s+(?:stop|pause|rest)\b/iu.test(givens) ? { stops: [clock.waiting] } : {}) }, query };
}

function segmentLayout(text) {
  const statements = [...text.matchAll(writtenOrder)];
  const declarations = statements.filter(statement => !displayOrder.test(statement[1]?.trim() ?? ''));
  const selectedOrder = declarations.length === 1 && declarations[0][2].split(/\s*(?:(?:,\s*)?\b(?:and then|then|followed by)\b|,\s*and\b|,|→|->|>)\s*/iu)
    .map(label => label.trim().replace(/^(?:section|segment|stage|leg|part|interval)\s+/iu, '').toUpperCase());
  if (declarations.length > 1 || declarations.length && (!selectedOrder?.length ||
      selectedOrder.some(label => !/^(?:[A-Z]|[1-9]\d?)$/u.test(label)))) return { problem: 'order' };
  for (const statement of statements) text = text.replace(statement[0], ' ');
  const marked = [...text.matchAll(markedSegment)];
  const bare = [...text.matchAll(bareSegment)];
  const orderedEvents = [...text.matchAll(numberedEvent)];
  const stops = [...text.matchAll(unnamedStop)];
  const matches = [...marked.map(match => ({ match, label: String(readCount(match[2]) ?? match[2]), mode: match[1] })),
    ...orderedEvents.map(match => ({ match, label: String(ordinal[match[1].toLowerCase()] + 1), ordinal: true })),
    ...(marked.length || bare.length >= 2 || tripLog.test(text) ? bare.map(match => ({ match, label: match[1] })) : []),
    ...(marked.length || bare.length >= 2 && tripLog.test(text) ? stops.map(match => ({ match, label: null, mode: match[1] })) : [])]
    .sort((a, b) => a.match.index - b.match.index);
  if (!matches.length || matches.length === 1 && /^\d+$/u.test(matches[0].label)) return selectedOrder || statements.length > 0 || orderAmbiguity.test(text) ? { problem: 'order' } : null;
  const labels = matches.map(entry => entry.label?.toUpperCase() ?? null);
  const named = labels.filter(Boolean);
  if (labels.length < 2 || labels.length > 6 || new Set(named).size !== named.length ||
      quantities(text.slice(0, matches[0].match.index)).length) return { problem: 'labels' };
  const sections = matches.map(({ match, mode }, index) => ({
    body: text.slice(match.index + match[0].length, matches[index + 1]?.match.index).trim(),
    pause: /^(?:rest|stop|pause|wait)$/iu.test(mode ?? ''), moving: /^(?:move|moving|rolling)$/iu.test(mode ?? ''),
  }));
  if (selectedOrder) {
    if (selectedOrder.length !== labels.length || new Set(selectedOrder).size !== labels.length ||
        selectedOrder.some(label => !named.includes(label))) return { problem: 'order' };
    return { labels: selectedOrder, sections: selectedOrder.map(label => sections[labels.indexOf(label)]) };
  }
  if (orderedEvents.length) {
    const sorted = Array.from({ length: labels.length }, (_, index) => String(index + 1));
    if (orderedEvents.length !== labels.length || sorted.some(label => !named.includes(label))) return { problem: 'order' };
    return { labels: sorted, sections: sorted.map(label => sections[labels.indexOf(label)]) };
  }
  if (statements.length || orderAmbiguity.test(text)) return { problem: 'order' };
  return { sections, labels };
}

function parseTrip(text) {
  const { givens, query } = splitInput(text.replace(worksheetHeading, ''));
  if (differentRouteActor(query, givens)) return { problem: 'actor' };
  const actor = routeActor(givens);
  if (cumulativeLog.test(givens) && query && !otherMetric.test(query)) {
    const checkpoints = [...givens.matchAll(checkpointRecord)].map(([raw, distance, time]) => {
      const [d, t] = quantities(distance + ' ' + time);
      return { raw, d: validReading(d, 'distance') ? d.value : NaN, t: validReading(t, 'time') ? t.value : NaN };
    });
    const rest = checkpoints.reduce((left, item) => left.replace(item.raw, ''), givens);
    if (checkpoints.length < 2 || checkpoints.length > 7 || /\d/u.test(rest) ||
        checkpoints[0].d !== 0 || checkpoints[0].t !== 0 || checkpoints.some(({ d, t }, index) => !Number.isFinite(d) ||
          !Number.isFinite(t) || index > 0 && (d < checkpoints[index - 1].d || t <= checkpoints[index - 1].t))) {
      return { problem: 'quantity' };
    }
    const legGivens = checkpoints.slice(1).map(({ d, t }, index) => {
      const previous = checkpoints[index];
      return { pause: d === previous.d, distance: measured('distance', d - previous.d), time: measured('time', t - previous.t) };
    });
    return { model: { givens: legGivens, checkpointLog: true, ...(actor && { actor }) }, query };
  }
  const clock = parseClock(givens, query);
  if (clock) return clock.clock && actor ? { ...clock, clock: { ...clock.clock, actor } } : clock;
  const layout = segmentLayout(givens);
  if (layout?.problem) return layout;
  const flattened = givens.trim().replace(/^[¿¡]/u, '');
  const clauses = layout?.sections ?? flattened.split(legSeparator).map(part => part.trim().replace(/^[,，、.:：]+|[,，、.:：]+$/gu, '').trim())
    .filter(Boolean).map(clause => ({ clause, body: clause.replace(stageName, '').trim() }));
  if (clauses.length > 6 || !query) return { problem: 'scope' };
  if (variableRate.test(givens) && quantities(givens).some(({ kind }) => kind === 'speed')) return { problem: 'varying' };
  const drafts = [];
  const signs = [];
  const headings = [];
  let positiveAxis;
  let noStopEvidence = false;
  let noStopEntireTrip = false;
  for (const section of clauses) {
    const clause = section.clause ?? '';
    const body = section.body.replace(/^(?:(?:and\s+)?(?:another|a further|in the next|a|an)\s+|and\s+)(?=[.\d])/iu, '');
    const directionDeclaration = givenAxis.exec(body);
    if (directionDeclaration && !layout) {
      const direction = directionDeclaration.slice(1).find(Boolean).toLowerCase();
      if (drafts.length || positiveAxis && positiveAxis !== direction) return { problem: 'direction' };
      positiveAxis = direction;
      continue;
    }
    const tokens = quantities(body);
    const withoutValues = body.replace(measure, ' ');
    const duplicate = tokens.find(item => item.conflict);
    if (duplicate) return { problem: 'notation', readings: duplicate.conflict };
    if (tokens.some(({ value }) => !Number.isFinite(value)) || /\d/u.test(withoutValues)) return { problem: 'quantity' };
    const missingClaim = !layout && !tokens.length && missingStageValue.exec(body);
    if (missingClaim) {
      const name = missingClaim[1].toLowerCase();
      const indexName = /\b(first|second|third|fourth|fifth|sixth) (?:leg|segment|stage)\b/iu.exec(clause)?.[1].toLowerCase();
      const stage = drafts[indexName ? ordinal[indexName] : drafts.length - 1];
      const field = { velocity: 'speed', duration: 'time' }[name] ?? name;
      if (!stage || stage[field]) return { problem: 'quantity' };
      continue;
    }
    const stop = routeStopStatement(body);
    const pause = restWord.test(stop.rest) || stoppedStage.test(clause) || Boolean(section.pause);
    if (stop.excludesStop) {
      if (pause || stop.qualified || tokens.length && tokens.every(item => item.kind === 'time') && !locomotion.test(stop.rest)) {
        return { problem: 'stopConflict' };
      }
      noStopEvidence = true;
      noStopEntireTrip ||= stop.throughout;
      if (!tokens.length && !layout) continue;
    }
    if (!layout && !tokens.length && !pause && !locomotion.test(body)) continue;
    if (!layout && !tokens.length && !pause && !stageName.test(clause) &&
        !/\b(?:moves?|travell?e?d?|walks?|runs?|goes?)\b|[运運]动|行[驶駛走]/iu.test(body)) continue;
    if (/\b(?:until|remaining|per lap|round trip|repeats?)\b|直到|剩[下余餘]|每圈/iu.test(body)) return { problem: 'scope' };
    if (section.moving && pause) return { problem: 'labels' };
    if (!layout && !pause && !locomotion.test(body) && !stageName.test(clause) && !/^(?:[+.\d-]|(?:for|at)\s+[+.\d-])/iu.test(body) &&
        tokens[0]?.index !== 0) return { problem: 'quantity' };
    const speed = tokens.find(item => item.kind === 'speed');
    const velocityGiven = /\bvelocity\b/iu.test(body);
    const signed = Boolean(speed && (/^\s*[+-]/u.test(speed.raw) && (positiveAxis || velocityGiven) ||
      velocityGiven && positiveAxis));
    const namedDirections = [...new Set([...body.matchAll(movementDirection)].map(match => match[1].toLowerCase()))];
    const [heading] = namedDirections;
    const signFromHeading = !positiveAxis || !heading ? null
      : heading === positiveAxis ? 1 : heading === oppositeDirection[positiveAxis] ? -1 : null;
    const sign = signed ? Math.sign(speed.value) : signFromHeading;
    if (namedDirections.length > 1 || positiveAxis && heading && signFromHeading === null ||
        sign && signFromHeading && sign !== signFromHeading) return { problem: 'direction' };
    const magnitudes = tokens.map(token => token === speed && signed
      ? { ...token, amount: Math.abs(token.amount), value: Math.abs(token.value) } : token);
    if (magnitudes.some(token => !validReading(token, token.kind)) || new Set(tokens.map(item => item.kind)).size !== tokens.length) {
      return { problem: 'quantity' };
    }
    drafts.push({ pause, ...Object.fromEntries(magnitudes.map(item => [item.kind, item])) });
    signs.push(pause ? 0 : sign);
    headings.push(heading ?? null);
  }
  if (!drafts.length) return { problem: 'scope' };
  const containsStop = drafts.some(entry => entry.pause || entry.distance?.value === 0 || entry.speed?.value === 0);
  if (containsStop && noStopEntireTrip) return { problem: 'stopConflict' };
  const moving = drafts.flatMap((entry, index) => entry.pause || entry.distance?.value === 0 || entry.speed?.value === 0 ? [] : [index]);
  const requested = routeMetricRequests(query, { single: true });
  const firstHeading = headings[moving[0]];
  const needsAxis = requested?.requests.some(({ metric }) => ['displacement', 'elapsed-velocity'].includes(metric));
  const chooseAxis = needsAxis && !positiveAxis && firstHeading && moving.every(index => {
    const quantities = drafts[index];
    const count = [quantities.distance, quantities.speed, quantities.time].filter(Boolean).length;
    return count >= 2 && [firstHeading, oppositeDirection[firstHeading]].includes(headings[index]) && signs[index] === null;
  });
  if (chooseAxis) {
    positiveAxis = firstHeading;
    for (const index of moving) signs[index] = headings[index] === positiveAxis ? 1 : -1;
  }
  const model = { givens: drafts, ...(layout ? { labels: layout.labels } : {}),
    ...(actor ? { actor } : {}),
    ...(noStopEvidence && !containsStop ? { noStops: true } : {}),
    ...(positiveAxis ? { positiveAxis } : {}),
    ...(chooseAxis ? { inferredAxis: true } : {}),
    ...(signs.some(sign => sign === 1 || sign === -1) ? { signs } : {}),
    ...(headings.some(Boolean) ? { headings } : {}) };
  const supportedQuestion = requested || routeExplanation(query) ||
    !otherMetric.test(query) && (speedQuestion.test(query) || motionQuestion.test(query));
  return supportedQuestion ? { model, query } : { model, query, problem: 'scope' };
}

const ordinal = { 'first': 0, 'second': 1, 'third': 2, 'fourth': 3, 'fifth': 4, 'sixth': 5,
  '一': 0, '二': 1, '三': 2, '四': 3, '五': 4, '六': 5, '1': 0, '2': 1, '3': 2, '4': 3, '5': 4, '6': 5 };
const headingIndex = '(?:first|second|third|fourth|fifth|sixth|initial|final|last|[1-6])';
const movementLabel = '(?:leg|segment|stage|section|phase|part|interval|stretch|movement)';
const headingVerb = '(?:goes?|went|going|heads?|headed|heading|moves?|moved|moving|travels?|traveled|travelled|travell?ing|rolls?|rolled|rolling|walks?|walked|walking)';
const headingSubject = '(?:(?:it|he|she|they|we|(?:the )?(?<actor>(?!(?:was|is|were|are)\\b)[a-z]+(?: [a-z]+){0,2}))\\s+(?=' + headingVerb + '\\b))?';
const headingLeg = new RegExp('^(?:(?:the|(?:for|on|during)(?: the)?)\\s+)?(?:(?<word>' + headingIndex +
  ')\\s+(?<moving>moving\\s+|travel\\s+|motion\\s+)?(?<labelKind>' + movementLabel + ')|' + movementLabel +
  '\\s+(?<label>[1-6]|[A-Z]))\\s*' + headingSubject + '(?:(?:was|is|' + headingVerb + ')\\s+|:\\s*){0,2}' +
  '(?:(?:direction(?: is| was)?|due|to(?: the)?|towards?(?: the)?|in the)\\s+){0,2}(?<direction>' + directions + ')(?:ward|bound)?(?:\\s+direction)?$', 'iu');
const directionFirst = new RegExp('^(?:' + headingSubject + '(?:' + headingVerb + '|was\\s+moving)\\s+)?' +
  '(?:due\\s+|towards?(?: the)?\\s+)?(?<direction>' + directions + ')(?:ward|bound)?\\s+' +
  '(?:on|in|during|for)\\s+(?:the\\s+)?(?<word>' + headingIndex + ')\\s+' +
  '(?<moving>moving\\s+|travel\\s+|motion\\s+)?(?<labelKind>' + movementLabel + ')$', 'iu');
const directionEllipsis = new RegExp('^(?:the\\s+)?(?<word>' + headingIndex +
  ')\\s+(?:(?:was|went|moved|headed)\\s+)?(?:(?:due|to(?: the)?|towards?(?: the)?)\\s+)?' +
  '(?<direction>' + directions + ')(?:ward|bound)?$', 'iu');
const topicHeading = new RegExp('(^|[;.,。；]\\s*)(?:for|on|during)\\s+((?:the\\s+)?' + headingIndex +
  '\\s+(?:(?:moving|travel|motion)\\s+)?' + movementLabel + ')\\s*,\\s*(?:(?:it|he|she|they)\\s+)?', 'giu');
const betweenDirections = /[.;。；]|\s*\band\s+(?=(?:the\s+)?(?:first|second|third|final|last|leg|segment|stage|take|use|choose|it|he|she|they|went|moved|headed)\b)|,\s*/iu;

const positiveInThisRead = /\s+for (?:this|that|the (?:same|recorded)) (?:trip|route|journey|ride)$|\s+for (?:the |this )?(?:signed (?:answer|displacement)|displacement|axis|coordinate system|sign convention)$/iu;
const changesRecord = /\d|\b(?:change|replace|remove|extra|add(?:ing)?|new (?:trip|route|distance)|different (?:trip|route|runner|cart)|now travels|instead of)\b/iu;

/** Add only directional information to already measured legs, then check the requested outputs. */
function directionSupplement(text, model) {
  if (conditional.test(text) || model.checkpointLog || !new RegExp('\\b(?:' + directions + ')\\b', 'iu').test(text)) return null;
  const { givens, query } = splitInput(text);
  const chunks = givens.replace(/\s+(?:and(?:\s+then)?|then|now)\s+$/iu, '').replace(topicHeading, '$1$2 ').split(betweenDirections)
    .map(part => part.trim().replace(/^(?:then|and(?: then)?|given that|to clarify|for the (?:same|recorded) trip)\s+/iu, '')).filter(Boolean);
  const declarations = [];
  let lastExplicitHeading;
  for (const chunk of chunks) {
    const axis = givenAxis.exec(chunk.replace(positiveInThisRead, ''));
    const full = (headingLeg.exec(chunk) ?? directionFirst.exec(chunk))?.groups;
    const elliptical = lastExplicitHeading && !axis && !full ? directionEllipsis.exec(chunk)?.groups : null;
    const heading = full ?? (elliptical ? { ...lastExplicitHeading, ...elliptical, label: undefined } : undefined);
    declarations.push({ axis, heading, chunk });
    if (full) lastExplicitHeading = full;
    else if (!elliptical) lastExplicitHeading = undefined;
  }
  if (!declarations.some(item => item.heading)) return null;
  const plan = routeMetricRequests(query, { single: true });
  if (!plan || plan.original || !plan.requests.some(request => request.metric === 'displacement' || request.metric === 'elapsed-velocity')) return null;
  const legs = routeReadings(model);
  const moving = legs.flatMap((leg, index) => leg && !leg.pause ? [index] : []);
  const supplied = declarations.flatMap(item => item.heading ? [item.heading] : []);
  const movingLegOrdinals = !model.labels?.some(Boolean) && moving.length < legs.length &&
    supplied.length === moving.length && supplied.every(item => !item.label && /^leg$/iu.test(item.labelKind));
  const axes = [...new Set(declarations.flatMap(item => item.axis ? [item.axis.slice(1).find(Boolean).toLowerCase()] : []))];
  const axis = axes[0] ?? model.positiveAxis;
  const headings = [...(model.headings ?? model.givens.map(() => null))];
  if (supplied.some(item => item.actor && !sameRouteActor(item.actor, model.actor))) return { problem: 'actor' };
  const unresolvedDirections = { problem: 'direction', plan };
  const unread = declarations.filter(item => !item.axis && !item.heading);
  if (unread.length) {
    // Only the saved magnitudes can be read when the directional declarations are incomplete.
    if (unread.some(({ chunk }) => changesRecord.test(chunk) || quantities(chunk).length)) return { problem: 'direction' };
    return unresolvedDirections;
  }
  if (!axis || axes.length > 1 || model.positiveAxis && model.positiveAxis !== axis) return unresolvedDirections;
  for (const { heading } of declarations) {
    if (!heading) continue;
    const { word, moving: relative, label, labelKind, direction: stated } = heading;
    const direction = stated.toLowerCase();
    const walkIndex = ['last', 'final'].includes(word?.toLowerCase()) ? -1 : word?.toLowerCase() === 'initial' ? 0 : ordinal[word?.toLowerCase()];
    const part = label && model.labels?.some(Boolean) ? knownIndex(model, label) :
      label && /^[1-6]$/u.test(label) ? Number(label) - 1 :
        relative || movingLegOrdinals || /^movement$/iu.test(labelKind) ? moving.at(walkIndex ?? model.givens.length) :
          walkIndex === -1 ? model.givens.length - 1 : walkIndex;
    if (!moving.includes(part) || ![axis, oppositeDirection[axis]].includes(direction) ||
        headings[part] && headings[part] !== direction) return unresolvedDirections;
    headings[part] = direction;
  }
  const signs = legs.map((leg, index) => leg?.pause ? 0
    : headings[index] === axis ? 1 : headings[index] === oppositeDirection[axis] ? -1 : model.signs?.[index] ?? null);
  if (moving.some(index => ![1, -1].includes(signs[index]))) return unresolvedDirections;
  return { model: { ...model, positiveAxis: axis, headings, signs }, plan };
}
const changeLeg = /^(?:please\s+)?(?:change|set|adjust|update|cambia|ajusta)\s+(?:(?:the|el|la)\s+)?(?:(first|second|third|fourth|fifth|sixth)\s+(?:leg|segment|stage)(?:['’]s)?|(?:leg|segment|stage|tramo)\s*([1-6])|(pause|rest|wait|stop|pausa))\s+(?:(?:the\s+)?(time|duration|distance|speed|tiempo|duraci[oó]n|distancia|rapidez)\s+)?(?:to\s+|a\s+|=\s*)/iu;
const changeChinese = /^(?:请|請)?\s*(?:把|将|將)\s*(?:第([一二三四五六1-6])段|([停休][留息]))\s*(?:的)?\s*([时時][间間]|时长|時長|路程|速率|速度)?\s*(?:改[为為成]|[设設][为為成]|[调調]到)\s*/u;
const correction = /^(?:the\s+)?(first|second|third|fourth|fifth|sixth|last|final)\s+(?:leg|segment|stage)\s+(?:was|is|covered|went)\s+(?:only\s+)?/iu;
const editsAround = /\b(?:do not|don't|without|instead of|actually|rather|not|no quiero|no cambies|or|except|unless|hypothetically)\b|不要|不改|别改|別改|改口|或是|じゃなく|変えない|바꾸지/iu;
const movingWord = /\b(?:stopped|rest(?:ed)?|stationary|waiting|the stop|the pause|the rest)\b|停留|休息|休憩|parada|정차/iu;
const legNoun = '(?:(?:moving|travel|riding|driving|running|walking) )?(?:leg|segment|stage|stretch|section|stint|part|interval)';
const restNoun = '(?:pause|rest|wait|stop|break|parking(?: (?:stop|time|break))?)';
const namedLegUpdate = new RegExp('^(?:please\\s+)?(?:change|set|adjust|update|correct|make)\\s+(?:the\\s+)?'
  + '(?:(first|second|third|fourth|fifth|sixth|last|final)\\s+' + legNoun + '(?:[\'’]s)?|(' + restNoun + '))'
  + '\\s*(?:(time|duration|distance|speed|length)\\s*)?(?:to\\s+|=\\s*|of\\s+)', 'iu');
const statedLegUpdate = new RegExp('^(?:actually[, ]+|now\\s+)?(?:the\\s+)?'
  + '(?:(first|second|third|fourth|fifth|sixth|last|final)\\s+' + legNoun + '(?:[\'’]s)?|(' + restNoun + '))'
  + '\\s+(?:(time|duration|distance|speed|length)\\s+)?(?:is|was|last(?:ed|s)|took|takes|covered|covers|went|goes|measures|measured|was recorded as)\\s+(?:for\\s+)?', 'iu');
const statedNumberedLeg = /^(?:the\s+)?(?:leg|segment|stage|interval|tramo)\s+([1-6])\s+(time|duration|distance|speed|length)\s+(?:is|was)\s+/iu;
const measuredStage = '(?<stage>first|second|third|fourth|fifth|sixth|last|final)';
const reportedSpeed = '(?:was just measured as |was (?:recorded as )?|is (?:now )?)';
const fillSpeed = new RegExp('^(?:(?:for|during|in|on)\\s+)?(?:the\\s+)?' + measuredStage +
  '(?:\\s+(?<heading>' + directions + ')(?:ward|bound))?\\s+' + legNoun +
  '(?:[’\']s)?\\s*[,;]?\\s*(?:the\\s+)?speed\\s+' + reportedSpeed, 'iu');
const fillSpeedByField = new RegExp('^(?:the\\s+)?(?:(?<heading>' + directions + ')(?:ward|bound)\\s+)?' +
  '(?:(?:constant|steady)\\s+)?speed\\s+(?:for|during|in|on|of)\\s+(?:the\\s+)?' + measuredStage + '\\s+' +
  legNoun + '\\s+' + reportedSpeed, 'iu');
const fillSpeedDirection = new RegExp('^\\s+(?:towards?\\s+|to the\\s+)?(' + directions + ')(?:ward|bound)?\\b', 'iu');
const refersToRoute = /\b(?:the|this|that|same|original|recorded|actual|current)\s+(?:[\w-]+\s+){0,2}(?:route|trip|run|timeline|pause|wait|stop|rest|leg|stage|segment|section|duration|time)\b|原行程|这[一趟段]|這[一趟段]|原来|原來|前の区間|元の行程|그 구간|원래 구간|este (?:tramo|viaje)|la pausa/iu;
const skipStop = new RegExp('^(?:(what if|suppose|if)\\s+(?:(?:we|you|they|it|he|she)\\s+)?)?'
  + '(?:skip(?:s|ped)?|remove|omit|leave out|drop|ignore)\\s+(?:the\\s+)?' + restNoun + '\\b', 'iu');
const correctionForbidden = /\b(?:if|suppose|maybe|about|around|at least|at most|up to|or|rather than|not|don['’]t|except|unless|perhaps)\b|可能|大[约約]|或者|不要|でなく|않고/iu;
const editQuery = /^(?:then\s+|and\s+|now\s+)*(?:what\b|how\b|find\b|calculate\b|give\b|use (?:it|that) to (?:find|calculate)\b|can\b|does\b|which\b|would\b|will\b|cu[aá]nt|cu[aá]l|[¿¡]|求|算|[问問]|多少|なぜ|どう|얼마|구하)/iu;
const roundingQuestion = /\b(?:why|what about|how about)\b|为什|為什|왜|なぜ/iu;
const conditional = /\b(?:if|suppose|assuming|imagine|hypothetical(?:ly)?)\b|如果|假[如设設]|もし|なら|만약|\b(?:si|supongamos)\b/iu;
const unknownTime = /\b(?:unknown|missing|unrecorded|not (?:given|recorded|known)|don['’]t know|left blank|only know)\b|不[知详詳]|[没沒](?:有)?[给給]|缺[少失]|不明|わからな|모르|\b(?:desconocid[oa]|no sabemos)\b/iu;
const counterMoving = /\b(?:the )?(?:counter|odometer) was (?:increasing|rising)\b/iu;
const counterGraph = /\b(?:flat (?:part|segment|line)|when (?:is|was) (?:the )?(?:distance )?graph flat|which (?:part|interval) is flat)\b/iu;
const asksTogether = /\b(?:and|also|both|with and without)\b|和|與|と|및|[?？].+[?？]/iu;
const clockEdit = new RegExp('^(?:(?:please\\s+)?(?:change|set|correct|update)\\s+|(?:actually[, ]+|now\\s+))?(?:the\\s+)?(' +
  Object.values(clockField).join('|') + ')\\s*(?:is\\b|was\\b|to\\b|reads\\b|shows\\b|[:=])\\s*', 'iu');
const replaceStop = /^(?:the\s+)?(first|second|third|fourth|fifth|sixth)\s+(?:stop|pause|break)\s+(?:is|was|lasted)\s+/iu;
const replaceRecordedStop = /^correction:\s*([^.;]+?)\s+(?:was|is)\s+(?:written down|recorded)\s+(?:incorrectly|wrongly)\s*;\s*(?:the\s+)?actual\s+(?:stop|pause|break)\s+lasted\s+/iu;
const timeAsSpeed = /\b(?:meant|was|is)\b[^.?!]{0,45}\b(?:speed|velocity)\b/iu;
const counterEdit = /^(?:the\s+)?(?:counter|odometer|checkpoint)\s+(?:timestamp|time)\s+/iu;
const counterReport = /\b(?:classmate|student|partner|friend|teacher)\b.+\b(?:elapsed|moving|moved)\b/iu;
const timeComparison = /\b(?:clock|stopwatch|timer)\b[^.?!]{0,80}\b\d+\b[^?]{0,80}\b(?:could|fit|overlaps?|conflict|possible)\b/iu;
const motionOnlyWords = text => movingOnly.test(text) || /\b(?:just|only) (?:the )?moving time\b/iu.test(text);
const labelRef = new RegExp('\\b' + segmentNoun + '\\s+(' + printedLabel + ')\\b', 'giu');
const labelField = 'time|duration|distance|length|(?:steady |constant )?(?:speed|pace)|rate';
const orderedLabelEdit = new RegExp('^(?:please\\s+)?(?:(?:change|set|update|correct)\\s+)?(?:the\\s+)?' +
  segmentNoun + '\\s+(' + printedLabel + ')(?:[\'’]s)?\\s*' +
  '(?:(' + labelField + ')\\s*)?(?:(?:is|was|lasted|took|covered|measures|to|remains)\\s+|[:=]\\s*)', 'iu');
const beforeLabelEdit = new RegExp('^(?:please\\s+)?(?:(?:change|set|update|correct)\\s+)?(?:the\\s+)?(' + labelField + ')' +
  '\\s+(?:for|in|of)\\s+(?:the\\s+)?' + segmentNoun + '\\s+(' + printedLabel + ')\\s*(?:(?:is|was|to|equals)\\s+|[:=]\\s*)', 'iu');
const directLabelEdit = new RegExp('^(?:correction\\s*:\\s*|actually,\\s*)?(' + printedLabel + ')\\s*(?:(?:' + labelField + ')\\s*)?(?:(?:lasted|took|covered)\\s+|[:=]\\s*)', 'iu');
const keptClock = /^\s*[,;.]\s*(?:the\s+)?(?:moving time and (?:the )?(?:finish clock|elapsed time|total time)|(?:finish clock|elapsed time|total time) and (?:the )?moving time|other (?:readings|times|entries))\s+(?:are|remain|stay)\s+unchanged[.。]\s*/iu;

function knownIndex(model, label) {
  const canonical = label.toUpperCase();
  return model.labels ? model.labels.indexOf(canonical) : ordinal[label.toLowerCase()] ?? -1;
}

function editLabel(text, model) {
  if (!model.labels) return null;
  const ordered = orderedLabelEdit.exec(text);
  const before = beforeLabelEdit.exec(text);
  const direct = directLabelEdit.exec(text);
  const match = ordered ?? before ?? direct;
  if (!match) return null;
  const label = (before ? match[2] : match[1]).toUpperCase();
  const fields = before ? match[1] : ordered ? match[2] : null;
  const index = knownIndex(model, label);
  if (index < 0) return { problem: 'named', labels: model.labels };
  const suffix = text.slice(match[0].length);
  const prior = model.givens[index];
  const update = splitUpdateTail(suffix) ?? distanceWithHeldTime(suffix, prior, model, label);
  const requested = fields ? /time|duration/iu.test(fields) ? 'time' : /distance|length/iu.test(fields) ? 'distance' : 'speed'
    : /\b(?:lasted|took)\s*$/iu.test(match[0]) ? 'time' : /\bcovered\s*$/iu.test(match[0]) ? 'distance' : update?.entry.kind;
  if (!update || correctionForbidden.test(suffix) || requested !== update.entry.kind || prior.pause && requested !== 'time') {
    return { problem: prior.pause && update?.entry.kind === 'speed' ? 'timeUnit' : 'named', labels: [label] };
  }
  const givens = model.givens.map((leg, i) => i === index ? { ...leg, [requested]: update.entry } : leg);
  return { model: { ...model, givens }, query: update.query || 'average speed overall', changed: index + 1 };
}

function distanceWithHeldTime(suffix, prior, model, label) {
  const [distance, duration] = quantities(suffix);
  if (!prior?.distance || prior.pause || prior.speed || !validReading(distance, 'distance') ||
      !validReading(duration, 'time') || !suffix.startsWith(distance.raw) || !matchesReading(duration.value, prior.time?.value)) return null;
  const between = suffix.slice(distance.raw.length, duration.index);
  if (!/^\s+(?:in|over)\s+(?:the\s+)?(?:same|unchanged)\s+$/iu.test(between)) return null;
  const rest = suffix.slice(duration.index + duration.raw.length);
  const keep = /^\s*[.;]\s*([A-Z0-9]{1,2}(?:\s*(?:,|and)\s*[A-Z0-9]{1,2})*)\s+(?:are|remain|stay) unchanged[.]\s*/iu.exec(rest);
  if (!keep) return null;
  const unchanged = keep[1].split(/\s*(?:,|\band\b)\s*/iu).map(item => item.toUpperCase());
  if (unchanged.some(item => item === label || !model.labels.includes(item))) return null;
  return splitUpdateTail(distance.raw + '. ' + rest.slice(keep[0].length));
}

function splitUpdateTail(value) {
  const [entry] = quantities(value);
  if (!entry || !value.startsWith(entry.raw) || !validReading(entry, entry.kind)) return null;
  const tail = value.slice(entry.raw.length).replace(/^(?:\s+and\s+(?:was|stayed|is) constant)\b/iu, whole => entry.kind === 'speed' ? '' : whole)
    .replace(keptClock, '. ');
  const query = tail.trim().replace(/^[.,;?。；，？]\s*/u, '').trim()
    .replace(/\s+without changing (?:either|the other|any other) (?:moving |travel )?(?:legs?|intervals?|parts?|segments?)(?=[.?!]|$)/iu, '');
  if (/^[.,;?。；，？]{2}/u.test(tail.trim()) || query && (!editQuery.test(query) || otherMetric.test(query) || /\d/u.test(query)) ||
      !query && tail.trim() && !/^[.?。？]$/u.test(tail.trim())) return null;
  return { entry, query };
}

function fillMissingSpeed(text, model) {
  const match = fillSpeed.exec(text) ?? fillSpeedByField.exec(text);
  if (!match) return null;
  const stage = match.groups.stage.toLowerCase();
  const index = stage === 'last' || stage === 'final' ? model.givens.length - 1 : ordinal[stage];
  const leg = model.givens[index];
  if (!leg?.time || leg.pause || leg.speed || leg.distance) return null;
  const suffix = text.slice(match[0].length);
  const entry = quantities(suffix)[0];
  if (!validReading(entry, 'speed') || entry.index !== 0 || /^[+-]/u.test(entry.raw)) return { problem: 'edit' };
  const direction = fillSpeedDirection.exec(suffix.slice(entry.raw.length));
  const named = [match.groups.heading, direction?.[1]].filter(Boolean).map(value => value.toLowerCase());
  if (named.some(value => value !== model.headings?.[index])) return { problem: 'direction' };
  const update = splitUpdateTail(entry.raw + suffix.slice(entry.raw.length + (direction?.[0].length ?? 0)));
  if (!update) return { problem: 'edit' };
  return { model: { ...model, givens: model.givens.map((prior, i) => i === index ? { ...prior, speed: entry } : prior) },
    query: update.query || 'What is the total distance?', changed: index + 1 };
}

function editNamedLeg(text, model) {
  const skipped = skipStop.exec(text);
  const numbered = statedNumberedLeg.exec(text);
  const named = namedLegUpdate.exec(text) ?? statedLegUpdate.exec(text) ??
    (numbered ? [numbered[0], numbered[1], null, numbered[2]] : null);
  if (!skipped && !named) return null;
  if (model.checkpointLog) return { problem: 'edit' };
  const stops = model.givens.flatMap((leg, index) => leg.pause ? [index] : []);
  if (skipped) {
    const suffix = text.slice(skipped[0].length).trim();
    const extra = suffix.replace(/^[.,;?。；，]\s*/u, '');
    if (stops.length !== 1 || model.givens.length < 2 || extra && (!editQuery.test(extra) || /\d/u.test(extra) || otherMetric.test(extra))) {
      return { problem: 'edit' };
    }
    const givens = model.givens.filter((_, index) => index !== stops[0]);
    const segments = Object.fromEntries(['labels', 'signs', 'headings'].filter(field => model[field]).map(field =>
      [field, model[field].filter((_, index) => index !== stops[0])]));
    return { model: { ...model, givens, ...segments }, query: extra || 'average speed overall',
      hypothetical: Boolean(skipped[1]) || suffix.startsWith('?'), skipped: true };
  }
  const [, ordinalName, stop, field] = named;
  const index = stop ? stops.length === 1 ? stops[0] : -1
    : ['last', 'final'].includes(ordinalName.toLowerCase()) ? model.givens.length - 1 : ordinal[ordinalName.toLowerCase()];
  const previous = model.givens[index];
  const suffix = text.slice(named[0].length);
  // A distance plus an independently stated unchanged duration uses the existing two-field check.
  if (!splitUpdateTail(suffix) && correction.test(text)) return null;
  const update = splitUpdateTail(suffix);
  const kind = field ? ({ length: 'distance', duration: 'time' }[field.toLowerCase()] ?? field.toLowerCase()) : update?.entry.kind;
  if (!previous || !update || correctionForbidden.test(suffix) || kind !== update.entry.kind || previous.pause && kind !== 'time') {
    return { problem: 'edit' };
  }
  const givens = model.givens.map((leg, i) => i === index ? { ...leg, [kind]: update.entry } : leg);
  return { model: { ...model, givens }, query: update.query || 'average speed overall', changed: index + 1 };
}

function editTrip(text, model) {
  const english = changeLeg.exec(text);
  const chinese = changeChinese.exec(text);
  if (!english && !chinese) return null;
  if (model.checkpointLog || editsAround.test(text)) return { problem: 'edit' };
  const match = english ?? chinese;
  const indexHint = english ? match[1] ?? match[2] : match[1];
  const pauses = model.givens.flatMap((leg, index) => leg.pause ? [index] : []);
  const index = indexHint ? ordinal[indexHint.toLowerCase()] : pauses.length === 1 ? pauses[0] : -1;
  const old = model.givens[index];
  const field = english ? match[4] : match[3];
  const suffix = text.slice(match[0].length);
  const [entry, another] = quantities(suffix);
  if (!old || !entry || another || !suffix.startsWith(entry.raw) || !validReading(entry, entry.kind)) return { problem: 'edit' };
  const query = suffix.slice(entry.raw.length).trim().replace(/^[.,;。；，]\s*|^and\s+(?:then\s+)?/iu, '');
  const claims = query.replace(/^(?:then|接着|接著)\s*/iu, '');
  if (claims && !speedQuestion.test(claims) && !motionQuestion.test(claims) && !sameRoute.test(claims) ||
      otherMetric.test(claims) || /\d/u.test(claims)) return { problem: 'edit' };
  const namedKind = !field ? 'time' : /time|duration|tiempo|duraci|[时時][间間长長]/iu.test(field) ? 'time'
    : /distance|distancia|路程/iu.test(field) ? 'distance' : 'speed';
  if (namedKind !== entry.kind || old.pause && entry.kind !== 'time' ||
      Object.keys(old).length > 3 ||
      !old[entry.kind] && Object.keys(old).length >= 3) return { problem: 'edit' };
  const givens = model.givens.map((leg, i) => i === index ? { ...leg, [entry.kind]: entry } : leg);
  return { model: { ...model, givens }, query: query || 'average speed overall', changed: index + 1 };
}

function correctLeg(text, model) {
  const match = correction.exec(text);
  if (!match) return null;
  if (model.checkpointLog) return { problem: 'edit' };
  const name = match[1].toLowerCase();
  const index = ['last', 'final'].includes(name) ? model.givens.length - 1 : ordinal[name];
  const entry = model.givens[index];
  const { givens, query } = splitInput(text.slice(match[0].length));
  const [distance, duration, ...other] = quantities(givens);
  if (!entry?.distance || entry.speed || !validReading(distance, 'distance') || !validReading(duration, 'time') ||
      other.length || duration.value !== entry.time?.value ||
      givens.replace(measure, ' ').replace(/\b(?:but|and|still|took|lasted|in)\b|[. ,]/giu, '') ||
      otherMetric.test(query) || editsAround.test(query)) return { problem: 'edit' };
  const edited = model.givens.map((leg, i) => i === index ? { ...leg, distance } : leg);
  return { model: { ...model, givens: edited }, query: query || 'average speed overall', changed: index + 1 };
}

const savedOriginalRoute = /\b(?:original|before (?:the )?(?:edit|change)|initially recorded|first recorded)\b|原始|改动前|改動前|元の記録|변경 전|registro original/iu;
const timeFactorWords = 'twice|two|three|four|five|six|seven|eight|nine|ten|(?:[2-9]|10)';
const namedPause = '(?:wait|stop|rest|pause|break|stationary period)(?:\\s+(?:duration|time))?';
const passivePauseScale = new RegExp('\\b(?:the|that)\\s+' + namedPause + '\\s+(?:(?:had\\s+)?(?:lasted|took)|(?:were|was|is))\\s+' +
  '(?<factor>' + timeFactorWords + ')\\s*(?:times(?: (?:as long|longer|the recorded time))?|as long)\\b', 'iu');
const verbalPauseScale = new RegExp('\\b(?<verb>doubl(?:e|ed|ing)|tripl(?:e|ed|ing))\\s+(?:(?:just|only)\\s+)?(?:the\\s+)?' +
  '(?:duration\\s+of\\s+(?:the\\s+)?)?' + namedPause + '\\b', 'iu');
const multipliedPause = new RegExp('\\b(?:the|that)\\s+' + namedPause + '\\s+(?:(?:were|was|is)\\s+)?' +
  '(?<verb>doubled|tripled)\\b', 'iu');

function scaledPause(text, model) {
  const scale = passivePauseScale.exec(text) ?? verbalPauseScale.exec(text) ?? multipliedPause.exec(text);
  if (!scale || !conditional.test(text)) return null;
  const requestsAlternative = /\b(?:or|except|also|another|rather than)\b|或者|另外|除了/iu.test(text);
  const asksForLonger = /\btimes longer\b/iu.test(scale[0]);
  const afterScale = text.slice(scale.index + scale[0].length);
  const secondEdit = /(?:^|[,.;]|\b(?:and|then)\s+)\s*(?:(?:we|you|they)\s+)?(?:double|triple|change|set|multiply|increase|decrease)\b|\b(?:if|unless|provided that)\b/iu.test(afterScale);
  const pauses = model.givens.flatMap((leg, index) => leg.pause ? [index] : []);
  if (requestsAlternative || asksForLonger || pauses.length !== 1 || model.checkpointLog || secondEdit) {
    return { problem: 'scalePause' };
  }
  const index = pauses[0];
  const original = model.givens[index].time;
  const { factor, verb } = scale.groups;
  const multiplier = verb ? (/^doubl/iu.test(verb) ? 2 : 3) : factor.toLowerCase() === 'twice' ? 2 : readCount(factor);
  if (!validReading(original, 'time') || !finite(multiplier, 2, 10) ||
      !finite(original.value * multiplier, 1e-5, limit.time) || quantities(text).length) return { problem: 'scalePause' };

  const tail = afterScale.replace(/^[,;?.\s]+/u, '');
  let query = tail.replace(/\s*(?:keep|leave)\s+(?:the\s+)?(?:observed|recorded|actual|original)\b[^.?!]*[.?!]?\s*$/iu, '').trim();
  if (!query && scale.index > 0 && speedQuestion.test(text.slice(0, scale.index))) query = text.slice(0, scale.index).replace(/\s+if\s*$/iu, '');
  if (query && !speedQuestion.test(query) && !motionQuestion.test(query) &&
      !/^(?:what changes|would (?:it|that|this) change|how (?:would|does) (?:it|that|this) change)/iu.test(query)) return { problem: 'scalePause' };
  const isOpen = !query || !speedQuestion.test(query) && !motionQuestion.test(query);
  if (isOpen) query = 'whole-trip and moving-only average speed';
  const time = measured('time', original.value * multiplier);
  const givens = model.givens.map((leg, n) => n === index ? { ...leg, time } : leg);
  return { model: { ...model, givens }, query, hypothetical: true,
    scenarioPause: { before: original.value, after: time.value, multiplier } };
}

const denominatorAsk = /^(?:(?:what|which) (?:time|duration|denominator)(?: did (?:you|we) (?:use|count|take|divide by)| (?:did|does) (?:that|this) calculation (?:use|count)| was used)(?: (?:in (?:that|the|your) (?:answer|calculation|denominator)|there|here))?|(?:qu[eé]|cu[aá]l) (?:tiempo|duraci[oó]n) (?:usaste|contaste)|(?:分母|[时時][间間]|[用計计][时時])(?:用的|用[了的]|[计計]了)?(?:是)?多少|分母の時間は何秒|어떤 시간을 사용했나요)[.?!。？!\s]*$/iu;
const displayedCalculation = '(?:(?:the|your|our|that|this) (?:(?:last|previous|recent|most recent|above) )?' +
  '(?:(?:speed|rate) )?(?:answer|calculation|equation|formula|result|division|average)|(?:the )?(?:one|calculation|result) (?:just )?(?:above|shown))';
const recentDenominatorLead = new RegExp('^(?:for|in|with) ' + displayedCalculation + '[,:]?\\s+', 'iu');
const recentDenominatorTail = new RegExp('\\s+(?:(?:for|in|from) ' + displayedCalculation + '|there|here|above|just now|last time)$', 'iu');
const pastTimeNumber = '(?:how many seconds|(?:what|which) (?:number|time|duration|value))';
const usedDenominator = '(?:(?:the|your|our|that) )?denominator';
const previousDenominatorForms = new RegExp('^(?:(?:what|which) (?:did (?:you|we) (?:just )?(?:use|put|take|count)|was (?:just )?used)' +
  ' (?:as|in|for) ' + usedDenominator + '|' + pastTimeNumber + ' (?:(?:did (?:you|we) (?:just )?(?:use|put|take|count)' +
  ' (?:as|in|for))|(?:went|go) (?:in|into)|(?:was|were) (?:used|counted) (?:as|in|for)|(?:was|were) in) ' + usedDenominator +
  '|(?:what|which) (?:was|is) ' + usedDenominator + ' (?:that )?(?:you|we) (?:just )?used|(?:what|which) ' +
  usedDenominator + ' did (?:you|we) (?:just )?use)$', 'iu');
const denominatorLegs = '(?:legs?|segments?|intervals?|stages?|parts?|sections?|stretches?|periods?|durations?)';
const historicalDenominator = '(?:the|that|your|our) (?:last |previous )?denominator';
const countedLegsAsk = new RegExp('^(?:which|what) (?:recorded )?' + denominatorLegs +
  '(?: of (?:the |that |this )?(?:trip|route|graph))? (?:(?:did (?:you|we) (?:actually |just )?(?:count|add|add up|include|sum|use|leave out) (?:in|into|for|to))|' +
  '(?:actually )?(?:went into|made up|were (?:included|counted|used) in|counted toward|were part of)) ' + historicalDenominator + '$', 'iu');
const dividedTimeLegsAsk = new RegExp('^(?:which|what) (?:recorded )?' + denominatorLegs +
  ' (?:did )?(?:the |that )?time (?:(?:you|we) divided by|used as (?:the |that )?denominator)(?: (?:actually )?(?:count|include|cover)| (?:counted|included|covered))?$', 'iu');
const denominatorConstituents = new RegExp('^what (?:actually )?(?:went into|made up|was (?:counted|included) in) ' +
  historicalDenominator + '$', 'iu');
const denominatorReplyOwner = new RegExp(' of ' + displayedCalculation + '$', 'iu');
const chineseLegsAsk = /^(?:[刚剛]才|上(?:一)?[轮輪次回条條个個]|[这這那]一[轮輪])(?:的)?(?:答案|算式|回[答覆复])?(?:的|[里裡])?[，,]?\s*(?:分母|除以的[时時][间間])(?:[里裡]|中)?(?:[实實][际際]|具体|具體)?(?:[计計]入了?|算了?|用(?:了|到)?|包括了?|包含了?|有)哪(?:[几幾]|些)(?:个|個)?(?:段|路段|[阶階]段|[区區][间間])$/u;

function asksPreviousDenominatorLegs(value) {
  const text = clearQuestionLead(value).replace(/[.?!。？!\s]+$/u, '');
  const focus = text.replace(recentDenominatorLead, '').replace(recentDenominatorTail, '')
    .replace(denominatorReplyOwner, '');
  return countedLegsAsk.test(focus) || dividedTimeLegsAsk.test(focus) || denominatorConstituents.test(focus) || chineseLegsAsk.test(text);
}
const stopEffectAsk = /^(?:(?:how (?:does|did|would)|why (?:does|did|would)) (?:the |that )?(?:stops?|stop time|stop duration|pause|rest|wait|stopped time) (?:affect|change|alter|matter for|influence) (?:the |its )?(?:(?:average )?speed|the average)(?: (?:while|when|during) (?:it (?:was|is) )?(?:moving|in motion|rolling)| in motion)?|(?:what (?:effect|difference) (?:does|would)) (?:the |that )?(?:stops?|pause|rest|wait) have on (?:the |its )?(?:average )?speed (?:while|when) moving|(?:停留|停[车車]|休息)(?:[时時][间間])?怎[么麼]影响(?:只算|移[动動]时的|移[动動]時的)?(?:平均)?速率)[.?!。？!\s]*$/iu;
const movingDuration = /^(?:moving[- ](?:time|duration)|time (?:spent )?(?:moving|in motion)|time (?:while moving|excluding (?:the )?(?:stop|pause|wait)))$/iu;
const elapsedDuration = /^(?:(?:total )?elapsed[- ](?:time|duration)|(?:whole|full)[- ](?:trip|route)[- ](?:time|duration)|total (?:trip |travel )?time)$/iu;
const stoppedDuration = /^(?:(?:stop|pause|wait|stopped)[- ](?:time|duration)|time (?:spent )?(?:stopped|waiting|at rest)|(?:the )?(?:stop|pause|wait))$/iu;

function durationBasis(words) {
  const name = words.trim().replace(/^(?:the|our|that)\s+/iu, '');
  if (movingDuration.test(name)) return 'moving';
  if (elapsedDuration.test(name)) return 'elapsed';
  if (stoppedDuration.test(name)) return 'stopped';
  return null;
}

const directDuration = /^(?:(?:what|which) (?:is|was|are|were)|(?:give|find|show|calculate|state)(?: me)?)\s+(?<terms>[^,;.!?]+)$/iu;
const timeSpent = /^how (?:many seconds (?:were spent|were used|did (?:we|they) spend)|long (?:were (?:we|they)|was (?:it|the object)|did (?:we|they) spend))\s+(?<action>(?:moving|standing still|stopped|waiting|at rest|in motion|in total|on the whole trip))$/iu;
const wholeDistance = /^(?:(?:(?:what|which) (?:is|was)|(?:give|find|show|calculate|state)(?: me)?)\s+(?:(?:the|its|their|his|her)\s+)?(?:total|whole-trip)\s+distance(?:\s+(?:travell?ed|covered))?|how far (?:did|does) (?:it|he|she|they|we|the [a-z]+) (?:travel|go|move|run|drive|walk|roll) in total|(?:求|[计計]算)?[总總]路程(?:是?多少)?|(?:cu[aá]l (?:es|fue)|calcula) (?:la )?distancia total|(?:総移動距離|道のりの合計)(?:はいくら(?:ですか)?)?|총 (?:이동 )?거리(?:는 얼마인가요)?)$/iu;
const distanceTerm = '(?:total|whole-trip) distance(?: (?:travell?ed|covered))?';
const displacementTerm = '(?:(?:total|signed|net|overall) )?displacement';
const scaleRequest = '(?:(?:what|which) (?:is|are|was|were)|(?:give|find|show|calculate|state|determine|work out)(?: me)?)\\s+';
const motionDeterminer = '(?:(?:the|its|their|his|her) )?';
const displacementOnly = new RegExp('^' + scaleRequest + motionDeterminer + displacementTerm + '(?: (?:in total|overall|for the (?:whole )?trip))?$', 'iu');
const distanceAndDisplacement = new RegExp('^' + scaleRequest + '(?:both )?' + motionDeterminer + '(?:' + distanceTerm +
  ' and ' + motionDeterminer + displacementTerm + '|' + displacementTerm + ' and ' + motionDeterminer + distanceTerm + ')$', 'iu');
const possibleDistance = /^(?:can|could|is it possible to) (?:(?:i|we|you|one) )?(?:(?:find|calculate|determine|work out) (?:the )?total distance|(?:the )?total distance (?:be|still be) (?:calculated|determined|known|found))(?:\s*,?\s*(?:and )?why)?$/iu;
const denominatorOf = /^(?:how many seconds(?: (?:actually|exactly|really))? (?:went into|go into|were (?:used|counted) in|are in|were in)|(?:what|which) (?:time|duration) (?:did (?:you|we) (?:use|count)|was used) (?:for|in))\s+(?:the|that|our)\s+(?<measure>[a-z -]{2,49}?)\s+denominator$/iu;
const stopLength = /^how long (?:was|is|did) (?:the |that )?(?:stop|wait|pause|rest)(?: (?:last|take))?$/iu;
const denominatorReference = /\bdenominators?\b|分母|분모/iu;
const singleSpeedRead = /^(?:how fast|(?:(?:what (?:is|was)|give|show|find|calculate|report|state) (?:the |its |that )?)?(?:average|mean|moving-only average|whole-trip average|overall average) speed)$/iu;
const boundedInterval = /(?:(?:just |only )?(?:during|in|on) (?:the )?(?:(?:first|second|third|fourth|fifth|sixth|final|last) (?:leg|stage|segment)|(?:leg|stage|segment|section|interval) (?:[A-Z]|[1-6]))|(?:before|after) (?:the )?(?:(?:first|second|last) )?(?:stop|pause|rest|wait))$/iu;
const measuredMotionChoice = /^(?:what (?:is|would be) (?:the )?average(?: speed)? if (?:i|we|you) (?:count|include|use|consider) only (?:the )?time (?:that )?(?:it|he|she|they|we|the \p{L}+) (?:was|were|is|are) (?:rolling|moving|travell?ing|walking|running|cycling|in motion|driving|swimming)|considering only the periods when the (?:counter|odometer) was (?:increasing|rising), what was the average(?: speed)?)$/iu;
const retainedDataSuffix = /[,.]?\s*(?:keeping|without changing) (?:the )?(?:measured data|observed data|recorded (?:data|rest|route|times|measurements)|same (?:data|times))(?: unchanged)?$/iu;

function narrowRouteRead(query, { selected, partial, askMoving, unitRequests, plainTotal, model }) {
  const text = clearQuestionLead(query).replace(/[.?!。？!\s]+$/u, '').replace(retainedDataSuffix, '');
  const bounds = boundedInterval.exec(text);
  if (bounds && (selected || partial) && singleSpeedRead.test(text.slice(0, bounds.index).trim())) return 'interval-speed';
  if (askMoving && measuredMotionChoice.test(text)) {
    return !counterMoving.test(text) || model.checkpointLog ? 'moving-speed' : null;
  }
  if (unitRequests.length === 1 && !plainTotal) {
    const bare = text.replace(/\s+in\s+(?:m|km|cm)\s*\/\s*(?:s|h)$/iu, '');
    const { requests } = routeMetricRequests(bare, { single: true }) ?? {};
    if (requests?.length === 1 && requests[0].metric === (askMoving ? 'moving-speed' : 'elapsed-speed') &&
        !requests[0].owner && !requests[0].movingLegs) return requests[0].metric;
  }
  if (isShortWhy(text)) return 'route-explanation';
  return null;
}

function routeExplanation(text) {
  const read = clearQuestionLead(text).replace(/[.?!。？!\s]+$/u, '').replace(/\s+now$/iu, '');
  if (stopEffectAsk.test(read)) return { kind: 'stop-effect' };
  const denominatorRead = read.replace(recentDenominatorLead, '').replace(recentDenominatorTail, '');
  if (denominatorAsk.test(denominatorRead) || previousDenominatorForms.test(denominatorRead)) return { kind: 'previous' };
  const request = denominatorOf.exec(read);
  if (request) {
    const basis = durationBasis(request.groups.measure);
    return basis === 'moving' || basis === 'elapsed' ? { kind: 'duration', bases: [basis], denominator: true } : { kind: 'unresolved' };
  }
  if (stopLength.test(read)) return { kind: 'duration', bases: ['stopped'] };
  if (wholeDistance.test(read) || possibleDistance.test(read)) return { kind: 'distance' };
  if (distanceAndDisplacement.test(read)) return { kind: 'distance-and-displacement' };
  if (displacementOnly.test(read)) return { kind: 'displacement' };
  const spent = timeSpent.exec(read)?.groups.action.toLowerCase();
  if (spent) {
    const basis = ['in total', 'on the whole trip'].includes(spent) ? 'elapsed'
      : ['moving', 'in motion'].includes(spent) ? 'moving' : 'stopped';
    return { kind: 'duration', bases: [basis] };
  }
  const direct = directDuration.exec(read);
  if (direct) {
    const terms = direct.groups.terms.split(/\s+and\s+/iu);
    const bases = terms.map(durationBasis);
    if (bases.length <= 3 && bases.every(Boolean) && new Set(bases).size === bases.length) return { kind: 'duration', bases };
  }
  // A question about an unidentified denominator must not fall back to the whole-trip average.
  return denominatorReference.test(read) ? { kind: 'unresolved' } : null;
}

export function routeBranch(unit, context) {
  const saved = context?.trip ?? context?.tripDraft?.model;
  if (!saved) return null;
  const text = clearQuestionLead(unit.text);
  if (unit.scope === 'recorded') {
    const stopRead = recordedStopRequest(text);
    if (stopRead) return countedStopLesson(stopRead, saved);
  }
  if (unit.scope === 'hypothesis') {
    // A question about excluding recorded stop time only changes the denominator.
    const calculated = motionRouteLesson(text, context, { type: 'route', model: saved });
    return calculated?.branchScope === 'hypothesis' || calculated?.support === 'clarify' ? calculated : null;
  }
  const plan = unit.scope === 'recorded' && !quantities(text).length && routeMetricRequests(text);
  if (plan) {
    const model = plan.original ? context.originalTrip : saved;
    if (!model) return clarifyBlock(block(copy.scope));
    return { ...routeMetricLesson(text, plan, model, context, { originalRead: plan.original }), branchScope: 'recorded' };
  }
  const read = unit.scope === 'recorded' && routeExplanation(text);
  if (read) return routeCalculationRead(text, read, saved, context);
  const item = unit.scope === 'recorded' && !quantities(text).length && routeMetricRequests(text, { single: true });
  if (item) {
    const model = item.original ? context.originalTrip : saved;
    return model ? { ...routeMetricLesson(text, item, model, context, { originalRead: item.original }), branchScope: 'recorded' } : null;
  }
  if (unit.scope === 'recorded' && (speedQuestion.test(text) || motionQuestion.test(text)) &&
      !conditional.test(text) && !quantities(text).length && !/\b(?:why|cause|measure again)\b/iu.test(text)) {
    const originalRead = savedOriginalRoute.test(text);
    const model = originalRead ? context.originalTrip : saved;
    if (!model) return null;
    const calculated = motionRouteLesson(text, context, { type: 'route', model, originalRead });
    return calculated?.support === 'supported' ? { ...calculated, branchScope: 'recorded' } : calculated;
  }
  return null;
}


function originalRouteModel(context, original) {
  if (context?.originalTrip) return context.originalTrip;
  if (!original) return null;
  const { text, scope } = questionPlan(original).units[0];
  return scope === 'recorded' && routeInterest(text) ? parseTrip(text).model ?? null : null;
}

export function routeTimingFollowup(text, context, previousAnswer, problemRevision) {
  const previous = previousAnswer?.problemRevision === problemRevision ? previousAnswer : null;
  if (asksPreviousDenominatorLegs(text)) {
    return { type: 'route', model: context?.trip, timedQuestion: normalizeText(text), denominatorLegs: true,
      previousAnswer: previous };
  }
  const model = context?.trip ?? context?.tripDraft?.model;
  const renewWhole = previous?.routeDenominator?.basis === 'moving' && returnsToWholeTiming(text) &&
    denominatorFromReply(previous, context?.trip);
  const timedPlan = renewWhole ? { requests: ['elapsed', 'elapsed-speed'].map((metric, id) => ({ id, text, metric })),
    original: false, timedViews: true } : model && recordedTimingPlan(text, model.actor);
  return timedPlan ? { type: 'route', model, timedPlan, timedQuestion: normalizeText(text) } : null;
}

export function routeFollowup(text, context, original) {
  if (newRoute.test(text)) return null;
  const model = context?.trip ?? context?.tripDraft?.model;
  const clock = context?.tripClock ?? context?.tripDraft?.clock;
  const priorRoute = original && routeInterest(original);
  if ((model || clock || priorRoute) && original && differentRouteActor(text, original)) return { type: 'route', unresolved: 'actor' };
  if (new RegExp('\\b(?:' + directions + ')\\b', 'iu').test(text)) {
    const saved = model ?? (priorRoute ? parseTrip(original).model : null);
    const oriented = saved && directionSupplement(text, saved);
    if (oriented) return { type: 'route', model: saved, oriented };
  }
  const stopRead = recordedStopRequest(text);
  if (stopRead) {
    const parsed = !model && !clock && priorRoute ? parseTrip(original) : null;
    if (model || clock || parsed?.model || parsed?.clock) return { type: 'route',
      model: model ?? parsed?.model, clock: clock ?? parsed?.clock, stopRead };
  }
  if ((model || clock) && !quantities(text).length && routeMetricRequests(text, { single: true })) {
    return { type: 'route', model, clock, originalModel: originalRouteModel(context, original),
      actor: model?.actor ?? clock?.actor ?? routeActor(original ?? '') };
  }
  if (model && !conditional.test(text) && routeExplanation(text)) return { type: 'route', model };
  if (model && savedOriginalRoute.test(text) && !conditional.test(text) &&
      (speedQuestion.test(text) || motionQuestion.test(text)) && !quantities(text).length) {
    const recorded = originalRouteModel(context, original);
    return recorded ? { type: 'route', model: recorded, originalRead: true } : { type: 'route', unresolved: 'scope' };
  }
  if (conditional.test(text) && (model || clock || priorRoute && (refersToRoute.test(text) || sameRoute.test(text)))) {
    if (model || clock) return { type: 'route', model, clock, originalModel: originalRouteModel(context, original) };
    const parsed = parseTrip(original);
    return parsed.model || parsed.clock
      ? { type: 'route', model: parsed.model, clock: parsed.clock }
      : { type: 'route', unresolved: parsed.problem || 'hypothesis' };
  }
  if (!isShortWhy(text) && !sameRoute.test(text) && !clockEdit.test(text) && !counterEdit.test(text) && !timeComparison.test(text) &&
      !changeLeg.test(text) && !changeChinese.test(text) && !orderedLabelEdit.test(text) && !beforeLabelEdit.test(text) &&
      !directLabelEdit.test(text)) return null;
  if (!conditional.test(text) && routeInterest(text) && quantities(splitInput(text).givens).length >= 2 && multiCue.test(text) &&
      !changeLeg.test(text) && !changeChinese.test(text)) {
    const parsed = parseTrip(text);
    if (parsed.model?.givens.length >= 2 || parsed.clock) return null;
  }
  if (model || clock) return { type: 'route', model, clock, originalModel: originalRouteModel(context, original) };
  if (!priorRoute) return null;
  const first = parseTrip(original);
  if (first.model || first.clock) return { type: 'route', model: first.model, clock: first.clock };
  return { type: 'route', unresolved: first.problem || 'hypothesis' };
}

function routeResult(text, model) {
  if (!model) return parseTrip(text);
  const scaled = scaledPause(text, model);
  if (scaled) return scaled;
  if (model.checkpointLog && counterEdit.test(text)) return editCheckpoint(text, model);
  if (timeComparison.test(text)) {
    const found = quantities(text);
    if (found.length !== 1 || !validReading(found[0], 'time') || /\d/u.test(text.replace(measure, ' '))) return { problem: 'quantity' };
    return { model, query: text, comparison: found[0].value };
  }
  const edit = fillMissingSpeed(text, model) ?? editLabel(text, model) ?? editNamedLeg(text, model) ?? editTrip(text, model) ?? correctLeg(text, model);
  if (edit) return edit;
  const imagined = /^(?:what if|if|suppose|imagine|assuming)\s+(?:that\s+)?/iu.exec(text);
  if (imagined) {
    const scenario = text.slice(imagined[0].length)
      .replace(/\bhad\s+(?=lasted|taken|covered)/iu, '')
      .replace(/\s+instead(?=[?.;,])/iu, '')
      .replace(/\s+Keep (?:the )?(?:observed|actual|original|recorded) (?:trip|route|values|data)(?: and (?:diagram|figure|chart))? unchanged[.!?]?\s*$/iu, '')
      .replace(/[?]\s*$/u, '');
    const changed = editLabel(scenario, model) ?? editNamedLeg(scenario, model);
    if (changed?.model) return { ...changed, hypothetical: true };
    if (changed?.problem === 'timeUnit') return changed;
  }
  const selectTime = /\bif (?:i|we|you) (?:count|include|use|consider) only\b|\bif (?:i|we|you) (?:leave out|exclude|omit) (?:the )?(?:wait|pause|rest|stop) (?:only )?from (?:the )?calculation\b/iu.test(text)
    && (motionOnlyWords(text) || namedMotionOnly.test(text) || model.checkpointLog && counterMoving.test(text));
  const chartScope = counterGraph.test(text) && motionOnlyWords(text) && !/\d/u.test(text);
  if (unknownTime.test(text) || conditional.test(text) && !selectTime && !chartScope) return { problem: 'hypothesis' };
  if (otherMetric.test(text)) return { problem: 'scope' };
  if (/^(?:why\b|¿por qu[eé])[^!?]*\b(?:simple|plain|ordinary|arithmetic)\s+(?:mean|average)\b/iu.test(text)) return { model, query: 'why' };
  const withoutOrdinal = text.replace(labelRef, ' ').replace(/\btramo\s+[1-6](?![\d.,])|第[1-6]段/giu, '');
  if (/\d/u.test(withoutOrdinal) || quantities(withoutOrdinal).length) return { problem: 'edit' };
  if (!speedQuestion.test(text) && !motionQuestion.test(text) && !motionOnlyWords(text) &&
      !/\b(?:stop|pause|rest|duration|time|speed|fast|distance|average|after|before|denominator)\b/iu.test(text) &&
      !roundingQuestion.test(text) && !isShortWhy(text)) return { problem: 'scope' };
  return { model, query: text };
}

function editCheckpoint(text, model) {
  const start = text.slice(counterEdit.exec(text)[0].length);
  const [before, after] = quantities(start);
  if (!validReading(before, 'time') || !validReading(after, 'time') || !start.startsWith(before.raw)) return { problem: 'edit' };
  const boundary = /^\s+(?:is|was)\s+(?:actually\s+)?/iu.exec(start.slice(before.raw.length));
  if (!boundary) return { problem: 'edit' };
  const newPosition = start.slice(before.raw.length + boundary[0].length);
  const query = newPosition.slice(after.raw.length).replace(/^[.。]\s*/u, '');
  if (!newPosition.startsWith(after.raw) || /\d/u.test(query) || correctionForbidden.test(query) ||
      query && !/^(?:all other checkpoints (?:are|stay) unchanged[.?!]\s*|what|give|find|calculate|how)/iu.test(query)) return { problem: 'edit' };
  const times = [0];
  for (const entry of routeReadings(model)) times.push(times.at(-1) + entry.time);
  const index = times.findIndex(time => matchesReading(time, before.value));
  if (index < 1 || index >= times.length - 1 || after.value <= times[index - 1] || after.value >= times[index + 1]) return { problem: 'edit' };
  const givens = model.givens.map((entry, i) => i === index - 1 ? { ...entry, time: measured('time', after.value - times[index - 1]) }
    : i === index ? { ...entry, time: measured('time', times[index + 1] - after.value) } : entry);
  return { model: { ...model, givens }, query: 'whole-trip and moving-only average speed', checkpoint: true };
}

const copy = {
  direction: [
    'Check the direction of each leg on one axis, and say which way is positive. Use the direction already recorded when adding a missing speed.',
    'Revisa el sentido de cada tramo en un solo eje e indica cuál es positivo. Al añadir una rapidez, usa el sentido que ya figura.',
    '请核对各段在同一轴上的方向，并说明哪边为正。补充速率时沿用题中记录的方向。',
    '請核對各段在同一軸上的方向，並說明哪邊為正。補充速率時沿用題中記錄的方向。',
    '各区間を同じ軸で見て、どちらが正かを確認してください。速さを補うときは記録された向きを使います。',
    '각 구간의 방향을 같은 축에서 확인하고 어느 쪽이 양인지 알려 주세요. 속력을 보충할 때는 이미 기록된 방향을 사용해 주세요.',
  ],
  hint: ['Label each leg with its distance and time. A pause adds time, with zero distance. Choose which time belongs in the denominator.',
    'Anota la distancia y el tiempo de cada tramo. Una pausa aporta tiempo y cero distancia. Elige qué tiempo va en el denominador.',
    '逐段标出路程和用时。停留增加用时，路程为零。先决定分母的时间包括哪些段。',
    '逐段標出路程和用時。停留增加用時，路程為零。先決定分母的時間包括哪些段。',
    '区間ごとの距離と時間を書きましょう。停止中は時間だけが増え、距離は 0 です。どの区間の時間を分母に入れるか選びます。',
    '구간별 거리와 시간을 적으세요. 정지 구간에는 시간만 더하고 거리는 0입니다. 분모에 넣을 시간을 고르세요.'],
  why: ['Average speed is total distance divided by the time covered by the question. Equal durations give the leg speeds equal weight. Longer legs in time carry more weight.',
    'La rapidez media es la distancia total dividida por el tiempo que abarca la pregunta. Igual duración da igual peso. Los tramos que duran más pesan más.',
    '平均速率是所问范围内的总路程除以用时。用时相同的阶段权重相同，用时较长的阶段权重更大。',
    '平均速率是所問範圍內的總路程除以用時。用時相同的區間權重相同，用時較長的區間權重更大。',
    '平均の速さは、求める範囲の合計距離を合計時間で割ります。同じ長さの時間は同じ重みで、時間が長いほど重みが大きくなります。',
    '평균 속력은 질문이 정한 범위의 총거리를 총시간으로 나눈 값입니다. 시간이 같은 구간은 비중이 같고, 더 오래 걸린 구간의 비중은 더 큽니다.'],
  interval: ['Selected interval · {d} m ÷ {t} s {equal} {v} m/s.',
    'Intervalo elegido · {d} m ÷ {t} s {equal} {v} m/s.', '所问范围 · {d} m ÷ {t} s {equal} {v} m/s。',
    '所問範圍 · {d} m ÷ {t} s {equal} {v} m/s。', '指定区間 · {d} m ÷ {t} s {equal} {v} m/s。',
    '선택한 구간 · {d} m ÷ {t} s {equal} {v} m/s.'],
  elapsed: ['Whole trip · {d} m ÷ {t} s {equal} {v} m/s (all recorded stops included).',
    'Viaje completo · {d} m ÷ {t} s {equal} {v} m/s (incluye las paradas registradas).',
    '全程 · {d} m ÷ {t} s {equal} {v} m/s（计入题面列出的停留）。',
    '全程 · {d} m ÷ {t} s {equal} {v} m/s（計入題面列出的停留）。',
    '全行程 · {d} m ÷ {t} s {equal} {v} m/s（記載された停止時間を含む）。',
    '전체 · {d} m ÷ {t} s {equal} {v} m/s (기록된 정차 포함).'],
  moving: ['Moving only · {d} m ÷ {t} s {equal} {v} m/s (recorded stops excluded).',
    'Solo en movimiento · {d} m ÷ {t} s {equal} {v} m/s (excluye las paradas registradas).',
    '只算在动的段 · {d} m ÷ {t} s {equal} {v} m/s（扣除题面列出的停留）。',
    '只算移動的區間 · {d} m ÷ {t} s {equal} {v} m/s（扣除題面列出的停留）。',
    '移動区間のみ · {d} m ÷ {t} s {equal} {v} m/s（記載された停止を除く）。',
    '움직인 구간만 · {d} m ÷ {t} s {equal} {v} m/s (기록된 정차 제외).'],
  stopped: [
    'Stopped only · {d} m ÷ {t} s {equal} {v} m/s. The route records no distance during the stops.',
    'Solo las paradas · {d} m ÷ {t} s {equal} {v} m/s. El recorrido no registra distancia durante las paradas.',
    '只算停留 · {d} m ÷ {t} s {equal} {v} m/s。实测停留时没有走过新的路程。',
    '只算停留 · {d} m ÷ {t} s {equal} {v} m/s。實測停留時沒有走過新的路程。',
    '停止区間のみ · {d} m ÷ {t} s {equal} {v} m/s。記録では停止中の道のりは増えていません。',
    '정차 구간만 · {d} m ÷ {t} s {equal} {v} m/s. 기록에서 정차할 때는 이동 거리가 늘지 않았어요.',
  ],
  noMoving: ['There is no moving interval. Its average speed is undefined because the moving time is zero.',
    'No hay ningún tramo en movimiento. Su rapidez media no se define porque ese tiempo es cero.',
    '没有移动段。移动用时为零，不能除以零来计算移动段平均速率。',
    '沒有移動區間。移動用時為零，不能除以零來計算移動區間平均速率。',
    '移動区間がなく時間は 0 です。0 では割れないので移動区間の平均の速さは定義できません。',
    '움직인 구간이 없어서 시간이 0입니다. 0으로 나눌 수 없으므로 그 구간의 평균 속력은 정의되지 않습니다.'],
  speedUnits: ['Choose m/s, km/h or cm/s for the average speed.',
    'Elige m/s, km/h o cm/s para la rapidez media.', '请选 m/s、km/h 或 cm/s 表示平均速率。',
    '請選 m/s、km/h 或 cm/s 表示平均速率。', '平均の速さは m/s、km/h、cm/s から選んでください。',
    '평균 속력의 단위는 m/s, km/h, cm/s 중에서 골라 주세요.'],
  stoppedBetween: ['Stopped from {ranges} of elapsed time. Distance stays level during those intervals.',
    'Estuvo detenido de {ranges} del tiempo transcurrido. La distancia permanece igual durante esos intervalos.',
    '按全程计时，停留区间为 {ranges}，这段时间路程不增加。',
    '按全程計時，停留區間為 {ranges}，這段時間路程不增加。',
    '全体の経過時間のうち {ranges} に停止しました。その間、距離は増えません。',
    '경과 시간 중 {ranges}에 멈춰 있었어요. 그동안 거리는 늘지 않아요.'],
  stopSpan: ['Stop · 0 m in {t} s', 'Parada · 0 m en {t} s', '停留 · {t} s，路程 0 m',
    '停留 · {t} s，路程 0 m', '停止 · {t} s、距離 0 m', '정차 · {t} s 동안 0 m'],
  leg: ['Leg {n} · {d} m in {t} s', 'Tramo {n} · {d} m en {t} s', '第 {n} 段 · {t} s 内走了 {d} m',
    '第 {n} 段 · {t} s 內走了 {d} m', '区間 {n} · {t} s で {d} m', '구간 {n} · {t} s 동안 {d} m'],
  changed: ['Updated leg {n}. The other legs stay as given.', 'Se actualizó el tramo {n}. Los demás tramos se mantienen.',
    '已更新第 {n} 段，其余各段保持原条件。', '已更新第 {n} 段，其餘各段維持原條件。', '区間 {n} を更新しました。他の区間はそのままです。', '구간 {n}만 수정했습니다. 나머지 조건은 그대로입니다.'],
  missing: ['Check leg {n}. Give its distance and duration, or its distance or duration with a constant speed. For a stop, give its duration.',
    'Revisa el tramo {n}. Indica distancia y duración, o una de ellas con rapidez constante. Para una parada, indica cuánto duró.',
    '请核对第 {n} 段。给路程与用时，或给匀速及路程／用时中的一项。停留段只需给时长。',
    '請核對第 {n} 段。給路程與用時，或給等速速率及路程／用時中的一項。停留區間只需給時長。',
    '区間 {n} を確認してください。距離と時間、または一定の速さと距離か時間を示してください。停止は時間だけで足ります。',
    '구간 {n}을 확인하세요. 거리와 시간, 또는 일정한 속력과 거리·시간 중 하나를 알려주세요. 정지 구간은 시간만 필요합니다.'],
  labels: ['Give each leg a distinct label, or list the legs once in travel order. Then give one reading for each quantity.',
    'Pon una etiqueta distinta en cada tramo o enuméralos una vez en orden. Da una medida por magnitud.',
    '每段请用不同标记，或按实际行程顺序各列一次。每个量只写一个读数。', '每段請用不同標記，或按實際行程順序各列一次。每個量只寫一個讀數。',
    '区間ごとに別の記号を付けるか、移動順に一度ずつ書きます。各量の値は一つにします。', '구간마다 다른 표기를 쓰거나 이동 순서대로 한 번씩 적으세요. 물리량마다 읽은 값은 하나입니다.'],
  order: ['Which leg happened first, next and last? Give each recorded leg once in chronological order to draw its timeline.',
    '¿Qué tramo fue primero, cuál siguió y cuál fue el último? Enuméralos en orden para dibujar el recorrido.',
    '请按实际发生先后把各段列一次。确定顺序后才能画时间图。', '請按實際發生先後把各段列一次。確定順序後才能畫時間圖。',
    'どの区間が最初で、次にどの区間でしたか。図にするには各区間を実際の順に示してください。', '실제 이동에서 어느 구간이 먼저인지 알려주세요. 각 구간을 실제 순서대로 한 번씩 적어야 시간 그래프를 그릴 수 있어요.'],
  named: ['Check the named leg: {legs}. Give one value with units for the distance, duration or steady speed you want to use.',
    'Revisa el tramo indicado: {legs}. Da una sola distancia, duración o rapidez constante, con su unidad.',
    '请核对要处理的段 {legs}。从路程、用时或恒定速率中选一项，给完整数值和单位。',
    '請核對要處理的段 {legs}。從路程、用時或恆定速率中選一項，給完整數值和單位。',
    '区間 {legs} を確認してください。距離・時間・一定の速さのいずれか一つを単位付きで示します。', '구간 {legs}을 확인하세요. 거리, 시간, 일정한 속력 중 하나의 값과 단위를 알려주세요.'],
  notation: ['These two notations disagree: {first} and {second}. Which reading belongs to the record?',
    'Estas dos anotaciones no coinciden: {first} y {second}. ¿Cuál es la medida real?',
    '这两个写法不一致：{first} 和 {second}。请核对记录的实际读数。',
    '這兩個寫法不一致：{first} 和 {second}。請核對紀錄的實際讀數。',
    '{first} と {second} の表記が一致しません。どちらが記録値でしょうか。', '{first}와 {second}가 서로 다른 값입니다. 어느 값이 실제 기록인지 확인해 주세요.'],
  quantity: ['Check the numbers, their units and which leg they belong to. Each quantity needs one complete value.',
    'Revisa los números, las unidades y sus tramos. Cada magnitud necesita un valor completo.',
    '请核对数字、单位和对应的路段。每个量只需一个完整数值。', '請核對數字、單位和對應的路段。每個量只需要一個完整數值。',
    '数値、単位、対応する区間を確認してください。各量に完全な数値を一つ書きます。', '숫자, 단위, 해당 구간을 확인하세요. 물리량마다 완전한 값 하나가 필요합니다.'],
  scope: ['I can check distance, elapsed time and average speed for the recorded legs. Which of those do you want? For a differing quantity, give its own conditions.',
    'Puedo comprobar la distancia, el tiempo transcurrido y la rapidez media de los tramos. ¿Cuál buscas? Si buscas otra magnitud, indica sus condiciones.',
    '这些路段可核对路程、用时和平均速率。请选择要算的量。其他量需要相应条件。',
    '這些路段可核對路程、用時和平均速率。請選擇要算的量。其他量需要相應條件。',
    '記録された区間の距離・時間・平均の速さを確認できます。どれを求めますか。別の量には、その条件を書いてください。',
    '기록된 구간의 거리, 시간, 평균 속력을 확인할 수 있습니다. 원하는 양을 골라 주세요. 다른 양이라면 해당 조건이 필요합니다.'],
  varying: ['A starting speed alone does not determine distance when the speed changes. Give the recorded distance, or a constant speed and duration for each part.',
    'La rapidez inicial no basta si cambia la rapidez. Indica la distancia medida o la rapidez constante y la duración de cada parte.',
    '速率变化时，只知道初速算不出路程。请给每段的实测路程，或各段的恒定速率及用时。',
    '速率改變時，只知道初速算不出路程。請給各段的實測路程，或各段的恆定速率及用時。',
    '速さが変化する場合、初めの速さだけでは距離は求まりません。各区間の実測距離か、一定の速さと時間を示してください。',
    '속력이 바뀌면 처음 속력만으로 거리를 구할 수 없습니다. 각 구간의 실제 거리나 일정한 속력과 시간을 알려주세요.'],
  edit: ['Keep this trip as saved. To update it, name one leg, one quantity to change and a complete value with its unit.',
    'Conservo el viaje. Para cambiarlo, indica un tramo, una magnitud y un valor completo con unidad.',
    '当前路线保持原样。要改题，请说明哪一段、只改哪一个量，以及完整数值和单位。',
    '目前路線維持原樣。要改題，請說明哪一段、只改哪一個量，以及完整數值和單位。',
    '保存済みの行程を保持します。変更する区間、変更する量一つ、単位付きの値を指定してください。',
    '저장된 이동 조건을 유지합니다. 바꿀 구간과 물리량 하나, 단위를 포함한 값 하나를 알려주세요.'],
  noRouteBase: ['For that assumption, first confirm the original route. Give each leg’s distance and time in order, including the stop.',
    'Para ese supuesto, confirma primero el recorrido original. Indica en orden la distancia y el tiempo de cada tramo, incluida la parada.',
    '要算这个假设，请先核对原行程。按实际先后给出各段的路程和用时，包括停留。',
    '要算這個假設，請先核對原行程。按實際先後給出各段的路程和用時，包括停留。',
    'この仮定を計算する前に、元の行程を確かめます。停止を含め、各区間の距離と時間を順番に示してください。',
    '가정값을 계산하기 전에 원래 이동 기록을 확인하세요. 정차를 포함해 각 구간의 거리와 시간을 이동 순서대로 알려 주세요.'],
  scalePause: ['Name the stop you are changing and its new duration. The recorded trips and chart are still available.',
    'Indica qué parada cambia y su nueva duración. Los datos y la gráfica del viaje siguen disponibles.',
    '请指定改变哪一次停留及新的时长。原行程记录和图仍可查看。',
    '請指定改變哪一次停留及新的時長。原行程紀錄和圖仍可查看。',
    'どの停止を何秒にするか指定してください。元の記録と図は確認できます。',
    '어느 정차를 몇 초로 바꿀지 알려 주세요. 원래 기록과 그래프는 그대로입니다.'],
  pauseComparison: ['Under the assumption, the stop is {times} × {old} s = {value} s.',
    'En el supuesto, la parada dura {times} × {old} s = {value} s.',
    '按假设，停留是 {times} × {old} s = {value} s。', '按假設，停留是 {times} × {old} s = {value} s。',
    '仮定では停止は {times} × {old} s = {value} s です。',
    '가정에서 정차는 {times} × {old} s = {value} s입니다.'],
  originalRead: ['Original logged trip. The current view keeps the saved diagram.',
    'Viaje según el registro original. La vista conserva la gráfica guardada.',
    '按最初记录计算。当前视图保留已保存的图。', '按最初紀錄計算。當前畫面保留已儲存的圖。',
    '最初の記録で計算します。画面は保存済みの図のままです。',
    '처음 기록으로 계산해요. 화면은 저장한 그래프를 그대로 보여 줍니다.'],
  hypothesis: ['For your changed conditions, the earlier average does not establish a new answer. If a leg time is unknown, give its duration or a distance and constant speed for that leg. The saved trip stays available.',
    'Con las condiciones nuevas, la media anterior no da una respuesta nueva. Si falta el tiempo de un tramo, indica su duración o su distancia y rapidez constante. El viaje guardado sigue disponible.',
    '在新假设下，不能用原来的平均速率定值。若某段用时未知，请给出该段用时，或给该段的路程和恒定速率。原行程保持可查。',
    '在新假設下，不能用原來的平均速率定值。若某段用時未知，請給出該段用時，或給該段的路程和恆定速率。原行程仍可查看。',
    '条件を変えた場合、前の平均だけでは答えは決まりません。区間の時間が不明なら、その時間か、距離と一定の速さを示してください。元の行程は確認できます。',
    '조건이 바뀌면 앞의 평균으로 새 답을 정할 수 없습니다. 구간 시간이 없다면 시간이나 거리와 일정한 속력을 알려주세요. 저장한 이동 기록은 그대로입니다.'],
  stopConflict: [
    'Check the stop in the original: do the conditions say it never stopped, or is there a recorded stop and duration?',
    'Comprueba la parada en el enunciado. ¿Indica que no se detuvo o registra una parada y su duración?',
    '请核对原题的停留条件：全程没有停留，还是题面记录了停留和时长？',
    '請核對原題的停留條件：全程沒有停留，還是題面記錄了停留和時長？',
    '元の問題を確認してください。停止しなかったのか、記録された停止とその時間があるのかを示してください。',
    '원문의 정차 조건을 확인하세요. 멈추지 않았는지, 기록된 정차와 시간이 있는지 알려 주세요.',
  ],
  stopMissing: ['How long was the stop in leg {n}? The whole-trip average must include that time.',
    '¿Cuánto duró la parada del tramo {n}? La media total debe incluirla.', '第 {n} 段停了多久？全程平均要计入这段时间。',
    '第 {n} 段停了多久？全程平均要計入這段時間。', '区間 {n} では何秒止まりましたか。全行程の平均には停止時間も入れます。',
    '{n}구간에서 얼마나 멈췄나요? 전체 평균에는 정차 시간도 포함합니다.'],
  distanceMissing: ['Give the distance or constant speed for leg {n}. Its time is recorded as {t} s.',
    'Indica la distancia o rapidez constante del tramo {n}. Su tiempo anotado es de {t} s.',
    '请核对第 {n} 段。已有用时 {t} s，请给这一段的路程或恒定速率。', '請核對第 {n} 段。已有用時 {t} s，請給這一段的路程或恆定速率。',
    '区間 {n} の時間は {t} s です。距離か一定の速さを教えてください。', '{n}구간의 시간은 {t} s입니다. 거리나 일정한 속력을 알려주세요.'],
  timeMissing: ['Give the duration or constant speed for leg {n}. Its distance is recorded as {d} m.',
    'Indica la duración o rapidez constante del tramo {n}. Su distancia anotada es de {d} m.',
    '第 {n} 段已有路程 {d} m，请给这一段的用时或恒定速率。', '第 {n} 段已有路程 {d} m，請給這一段的用時或恆定速率。',
    '区間 {n} の距離は {d} m です。時間か一定の速さを教えてください。', '{n}구간의 거리는 {d} m입니다. 시간이나 일정한 속력을 알려주세요.'],
  conflict: ['Leg {n} has conflicting readings. Check its stated stop or the distance, duration and speed against each other before using the trip total.',
    'Las medidas del tramo {n} no concuerdan. Comprueba si se detuvo o coteja la distancia, la duración y la rapidez.',
    '第 {n} 段的条件相冲突。请核对是否真的停留，或者这一段的路程、用时和速率是否一致。',
    '第 {n} 段的條件相衝突。請核對是否真的停留，或者這一段的路程、用時和速率是否一致。',
    '区間 {n} の数値が矛盾しています。停止の記載か、距離・時間・速さを照らし合わせてください。',
    '{n}구간의 기록이 서로 맞지 않습니다. 정지 여부 또는 거리, 시간, 속력을 서로 대조하세요.'],
  skipped: ['Recomputed the trip with the named stop removed. The moving legs keep their distances and times.',
    'Se recalcula el viaje sin la parada indicada. Se mantienen las distancias y tiempos de los tramos en movimiento.',
    '去掉这次停留后重新计算。各移动段的路程和用时保留。', '去掉這次停留後重新計算。各移動區間的路程和用時保留。',
    '指定の停止区間を外して計算しました。移動区間の距離と時間はそのままです。',
    '지정한 정차 구간을 빼고 다시 계산했습니다. 이동 구간의 거리와 시간은 그대로입니다.'],
  conditionalStop: ['If you remove the recorded stop, use only the moving time in the denominator. This is a separate calculation for that assumption.',
    'Si quitas la parada registrada, usa solo el tiempo en movimiento en el denominador. Es un cálculo aparte para ese supuesto.',
    '如果去掉停留，分母只用移动用时。这是该假设下的另算。', '如果去掉停留，分母只用移動用時。這是該假設下的另算。',
    '停止を除くと仮定すると、分母は移動時間だけです。この仮定での別計算です。',
    '정차를 제외한다고 가정하면 분모는 이동 시간뿐입니다. 이 가정에 해당하는 별도의 계산입니다.'],
  totals: ['Recorded total · {d} m over {t} s.', 'Total registrado · {d} m en {t} s.', '所问总计 · {t} s、{d} m。',
    '所問總計 · {t} s、{d} m。', '指定範囲の合計 · {t} s で {d} m。', '요청 구간의 합계 · {t} s 동안 {d} m.'],
  clockConflict: ['The reported elapsed time conflicts with time moving plus time stopped. Check the clock or whether the two durations are for the same trip.',
    'El tiempo total anotado no concuerda con la suma del tiempo en marcha y de parada. Comprueba el reloj y que ambos intervalos sean del mismo viaje.',
    '记录的总用时与移动时间加停留时间不符。请核对计时器，或确认两类用时是否属于同一次行程。',
    '紀錄的總用時與移動時間加停留時間不符。請核對計時器，或確認兩類用時是否屬於同一次行程。',
    '記録された全時間と、移動時間と停止時間の合計が合いません。時計の記録と、同じ行程の値かを確認してください。',
    '기록된 전체 시간과 이동 시간 및 정차 시간의 합이 맞지 않습니다. 시계 기록과 같은 이동의 기록인지 확인하세요.'],
  clockHint: ['First separate total distance, time moving, and time stopped. Use the clock reading as a cross-check on the time total.',
    'Separa la distancia total, el tiempo en marcha y el tiempo de parada. Contrasta la suma con el reloj.',
    '先分清总路程、移动用时和停留用时，再用计时器记录核对总用时。',
    '先分清總路程、移動用時和停留用時，再用計時器紀錄核對總用時。',
    '合計距離・移動時間・停止時間を分け、時計の記録と照合しましょう。',
    '총거리, 이동 시간, 정차 시간을 나누고 시계 기록과 대조하세요.'],
  clockDistance: ['Give the total distance from this trip; the clock alone cannot determine speed.',
    'Indica la distancia de este viaje. El tiempo por sí solo no determina la rapidez.', '请给同一趟的总路程，单靠计时无法求速率。',
    '請給同一趟的總路程，單靠計時無法求速率。', 'この行程の合計距離を示してください。時間だけでは速さは求められません。',
    '같은 이동에서 잰 총거리를 알려주세요. 시간만으로 속력을 구할 수 없습니다.'],
  clockElapsed: ['Give the elapsed time for the whole trip, or give both time moving and time stopped.',
    'Indica el tiempo total, o da el tiempo en marcha y el tiempo de parada.', '请给全程总用时，或同时给移动用时和停留用时。',
    '請給全程總用時，或同時給移動用時和停留用時。', '全時間を示すか、移動時間と停止時間を両方示してください。',
    '전체 시간이나 이동 시간과 정차 시간 둘 다 알려주세요.'],
  clockMoving: ['Give the moving time, or give elapsed time and all the stopped time.',
    'Indica el tiempo en marcha, o bien el tiempo total y todo el tiempo de parada.', '请给移动用时，或给总用时和全部停留用时。',
    '請給移動用時，或給總用時和全部停留用時。', '移動時間を示すか、全時間とすべての停止時間を示してください。',
    '이동 시간이나 전체 시간과 모든 정차 시간을 알려주세요.'],
};

const counterTimes = ['The readings show {elapsed} s elapsed, including {moving} s moving. A flat segment is time without added distance.',
  'Las lecturas indican {elapsed} s totales, con {moving} s en marcha. Un tramo horizontal suma tiempo y no distancia.',
  '读数显示全程 {elapsed} s，其中移动 {moving} s。平段在增加用时，路程不增加。',
  '讀數顯示全程 {elapsed} s，其中移動 {moving} s。水平段在增加用時，路程不增加。',
  '全時間は {elapsed} s、そのうち移動は {moving} s です。水平区間は時間だけが進み、距離は増えません。',
  '전체 {elapsed} s 중 이동 시간은 {moving} s입니다. 평평한 부분에서는 시간만 지나고 거리는 늘지 않습니다.'];
const keepCounter = ['The flat segment stays in the original graph. Changing the denominator selects a time range for calculation.',
  'El tramo horizontal se mantiene en la gráfica original. Cambiar el denominador selecciona un intervalo para calcular.',
  '原图仍保留停留的平段。换分母只是换计算所用的时间范围。', '原圖仍保留停留的水平段。換分母只是換計算所用的時間範圍。',
  '元のグラフの水平区間は残ります。分母を変えるのは計算に使う時間を選ぶためです。',
  '원래 그래프의 평평한 부분은 남습니다. 분모를 바꾸면 계산에 사용할 시간 범위만 고릅니다.'];
const timeUnitHelp = ['Seconds measure duration. Speed needs a distance per unit of time, such as m/s.',
  'Los segundos miden duración. La rapidez requiere distancia por unidad de tiempo, como m/s.',
  '秒是时间单位。速率要用路程除以时间的单位，例如 m/s。', '秒是時間單位。速率要用路程除以時間的單位，例如 m/s。',
  '秒は時間の単位です。速さは m/s など、時間あたりの距離で示します。', '초는 시간 단위예요. 속력은 m/s처럼 시간당 거리로 표시해야 합니다.'];
const scenarioLabel = ['For that assumption only. The saved timeline still shows the earlier recorded legs.',
  'Solo para ese supuesto. La gráfica guardada conserva los tramos registrados.',
  '只按这项假设另算，保存的时间图仍显示原记录。', '只按這項假設另算，保存的時間圖仍顯示原紀錄。',
  'この仮定に限った計算です。保存した図は元の記録を示しています。', '이 가정에서만 계산한 값입니다. 저장된 시간 그래프는 원래 기록을 보여 줘요.'];
const partialDistance = ['The known distances total {d} m. The durations already recorded add to {t} s; another time is still needed.',
  'Las distancias conocidas suman {d} m. Los tiempos anotados suman {t} s; todavía falta otro tramo.',
  '已知路程合计 {d} m，已知时长合计 {t} s。总用时仍缺一段。',
  '已知路程合計 {d} m，已知時長合計 {t} s。總用時仍缺一段。',
  '分かっている距離は合計 {d} m、記録された時間は小計 {t} s です。まだ時間が足りません。',
  '알려진 거리는 총 {d} m이고 기록된 시간의 합은 {t} s입니다. 아직 필요한 시간이 있습니다.'];

const assumedElapsed = [
  'Hypothetical whole trip · {d} m ÷ {t} s {equal} {v} m/s, including the assumed stop time.',
  'Viaje completo en el supuesto · {d} m ÷ {t} s {equal} {v} m/s, incluyendo la duración supuesta de la parada.',
  '假设下的全程 · {d} m ÷ {t} s {equal} {v} m/s，计入假设的停留时间。',
  '假設下的全程 · {d} m ÷ {t} s {equal} {v} m/s，計入假設的停留時間。',
  '仮定の全行程 · {d} m ÷ {t} s {equal} {v} m/s。仮定した停止時間を含みます。',
  '가정한 전체 경로 · {d} m ÷ {t} s {equal} {v} m/s. 가정한 정차 시간을 포함해요.',
];

function avgLine(key, distance, time, hypothetical = false) {
  const value = showNumber(distance / time);
  const equal = matchesReading(Number(value) * time, distance) ? '=' : '≈';
  return block(hypothetical && key === 'elapsed' ? assumedElapsed : copy[key],
    { d: showNumber(distance), t: showNumber(time), v: value, equal });
}

const chooseRecordedScope = [
  'Which recorded time should I use for your question? Here are the two averages for comparison.',
  '¿Qué tiempo registrado quieres usar? Aquí están las dos rapideces medias para comparar.',
  '请确认你指的是全程，还是只算所有运动段。先对照这两种已记录的口径。',
  '請確認你指的是全程，還是只算所有移動區間。先對照這兩種已記錄的口徑。',
  '全行程か移動区間のみかを指定してください。記録から出した二つの値を比べられます。',
  '전체 시간과 이동 시간 중 어느 쪽인지 알려주세요. 기록에서 구한 두 값을 비교할 수 있어요.',
];

function clarifyRecordedScope(known) {
  const lead = block(chooseRecordedScope);
  const { distance, elapsed, moving } = known;
  if (!Number.isFinite(distance) || !Number.isFinite(elapsed) || !Number.isFinite(moving) || elapsed <= 0 || moving <= 0) {
    return { ...clarifyBlock(block(copy.scope)), preservePlan: true, requestCoverage: true };
  }
  const options = [lead, avgLine('elapsed', distance, elapsed), avgLine('moving', distance, moving)];
  return { ...clarifyBlock(lead), clarification: options.map(option => option.lines[2]).join('\n\n'),
    studyBlocks: { clarification: options }, preservePlan: true, requestCoverage: true };
}

function routeDraft(copy, draft) {
  return { ...clarifyBlock(copy), ...(draft ? { routeDraft: draft } : {}) };
}

function clockLesson(text, original, query = text, edit = false) {
  let clock = original;
  const readings = edit ? quantities(text) : [];
  if (edit && conditional.test(text) && (timeAsSpeed.test(text) && readings.some(entry => validReading(entry, 'time')) ||
      /\b(?:length|duration|time) of (?:the )?(?:pause|rest|stop)\b/iu.test(text) && readings.some(entry => validReading(entry, 'speed')))) {
    return clarifyBlock(block(timeUnitHelp));
  }
  if (edit && !conditional.test(text)) {
    const update = clockEdit.exec(text);
    const stop = Array.isArray(clock.stops) && replaceStop.exec(text);
    const written = clock.stops?.length === 1 && replaceRecordedStop.exec(text);
    if (written) {
      const [previous] = quantities(written[1]);
      const replacement = splitUpdateTail(text.slice(written[0].length));
      if (!validReading(previous, 'time') || previous.raw !== written[1] || previous.value !== clock.waiting.value ||
          !validReading(replacement?.entry, 'time') || replacement.entry.value <= 0) return clarifyBlock(block(copy.edit));
      clock = { ...clock, stops: [replacement.entry], waiting: replacement.entry };
      query = replacement.query || 'whole-trip and moving-only average speed';
    } else if (stop) {
      const i = ordinal[stop[1].toLowerCase()];
      const suffix = text.slice(stop[0].length);
      const correction = /^(.+?),\s*not\s+(\d+(?:[.,]\d+)?)(?:\s+(\p{L}+))?\.\s*(?:Keep the other entries\.\s*)?/iu.exec(suffix);
      const old = clock.stops[i];
      const dressed = correction && old ? quantities(correction[2] + ' ' + (correction[3] ?? old.unit))[0] : null;
      if (correction && (!validReading(dressed, 'time') || dressed.value !== old?.value)) return clarifyBlock(block(copy.edit));
      const entry = correction ? quantities(correction[1])[0] : splitUpdateTail(suffix)?.entry;
      if (!old || !validReading(entry, 'time') || entry.value <= 0 || correction && entry.raw !== correction[1]) return clarifyBlock(block(copy.edit));
      const stops = clock.stops.map((previous, index) => index === i ? entry : previous);
      clock = { ...clock, stops, waiting: measured('time', stops.reduce((sum, item) => sum + item.value, 0)) };
      query = 'whole-trip and moving-only average speed';
    } else if (update) {
      const [name] = clockFields.find(([, forms]) => new RegExp('^(?:' + forms + ')$', 'iu').test(update[1]));
      const record = splitUpdateTail(text.slice(update[0].length));
      if (!record || record.entry.kind !== (name === 'distance' ? 'distance' : 'time')) return clarifyBlock(block(copy.edit));
      clock = { ...clock, [name]: record.entry,
        ...(name === 'waiting' && clock.stops?.length === 1 ? { stops: [record.entry] } : {}) };
      query = record.query || 'average speed overall';
    } else if (/\d/u.test(text) || unknownTime.test(text)) return clarifyBlock(block(copy.clockHint));
  }
  const candidates = routeMetricRequests(query, { single: true });
  const requestPlan = candidates;
  if (conditional.test(text) || !requestPlan && otherMetric.test(query) || unknownTime.test(query)) return clarifyBlock(block(copy.hypothesis));
  const distance = clock.distance?.value, waiting = clock.waiting?.value;
  const recordedElapsed = clock.elapsed?.value, recordedMoving = clock.moving?.value;
  const partition = recordedMoving !== undefined && waiting !== undefined ? recordedMoving + waiting : undefined;
  const elapsed = recordedElapsed ?? partition;
  const moving = recordedMoving ?? (elapsed !== undefined && waiting !== undefined ? elapsed - waiting : undefined);
  if (recordedElapsed !== undefined && (partition !== undefined && !matchesReading(recordedElapsed, partition) ||
      recordedMoving > recordedElapsed || waiting > recordedElapsed) || elapsed === 0 || moving === 0 && distance > 0) {
    const equation = partition !== undefined && recordedElapsed !== undefined
      ? ' ' + showNumber(recordedMoving) + ' s + ' + showNumber(waiting) + ' s = ' + showNumber(partition) + ' s ≠ ' + showNumber(recordedElapsed) + ' s.' : '';
    return clarifyBlock(block(copy.clockConflict.map(line => line + equation)));
  }
  if (requestPlan?.scopeOptions) return clarifyRecordedScope({ distance, elapsed, moving });
  if (requestPlan) {
    const { requests } = requestPlan;
    const recorded = requestPlan.original ? requests.map(request => ({ ...request, metric: undefined })) : requests;
    const proofs = routeMetricProofs(recorded, { distance, elapsed, moving,
      stopped: waiting ?? (elapsed !== undefined && moving !== undefined ? elapsed - moving : undefined) },
    null, [], clock.actor);
    return checkedRouteRequests(text, clock, {
      hint: block(copy.clockHint), requests, proofs,
      describeOpen: request => block(routeRequestCopy.unresolved, { field: request.text }),
      details: { context: { tripClock: clock }, sources: [source('physics.distance.route-clock', '分清计时器、移动与停留')] },
    }, clock === original ? 'current' : 'confirmed-clock', original);
  }
  const both = /\b(?:two averages|both averages)\b/iu.test(query) ||
    /\b(?:both|and)\b/iu.test(query) && /\bmoving\b/iu.test(query) && /\b(?:overall|whole[- ](?:trip|time)|elapsed)\b/iu.test(query);
  const movingScope = motionOnlyWords(query) || namedMotionOnly.test(query) || both;
  const duration = movingScope ? moving : elapsed;
  if (distance === undefined) return routeDraft(block(copy.clockDistance), { clock });
  if (duration === undefined || both && elapsed === undefined) {
    return routeDraft(block(movingScope && !both ? copy.clockMoving : copy.clockElapsed), { clock });
  }
  if (!speedQuestion.test(query) && !motionQuestion.test(query) && !isShortWhy(query) && !movingScope) return clarifyBlock(block(copy.scope));
  const answer = speedQuestion.test(query) || isShortWhy(query) || movingScope
    ? (movingScope && !duration ? block(copy.noMoving) : avgLine(movingScope ? 'moving' : 'elapsed', distance, duration))
    : block(copy.totals, { d: showNumber(distance), t: showNumber(duration) });
  const facts = [block(copy.why)];
  if (both) facts.unshift(avgLine('elapsed', distance, elapsed));
  if (partition !== undefined) facts.push(block(Array(6).fill(showNumber(recordedMoving) + ' s + ' + showNumber(waiting) + ' s = ' + showNumber(partition) + ' s')));
  return verifiedBlocks(block(copy.clockHint), answer, facts, {
    context: { tripClock: clock }, sources: [source('physics.distance.route-clock', '分清计时器、移动与停留')],
  });
}

function describeLeg(leg, index, givens, label) {
  const d = showNumber(leg.distance), t = showNumber(leg.time);
  const speed = givens.speed?.value;
  const values = Object.values(givens).filter(entry => entry?.kind && entry.unit !== baseUnits[entry.kind]);
  const isExact = number => Number(showNumber(number)) === number;
  const conversions = values.map(entry => `${showNumber(entry.amount)} ${entry.unit} ${isExact(entry.value) ? '=' : '≈'} ${showNumber(entry.value)} ${baseUnits[entry.kind]}`);
  const sign = isExact(speed) && isExact(leg.time) && isExact(leg.distance) ? '=' : '≈';
  const derivation = leg.pause ? '' : speed !== undefined && !givens.distance ? `${showNumber(speed)} m/s × ${t} s ${sign} ${d} m`
    : speed !== undefined && !givens.time ? `${d} m ÷ ${showNumber(speed)} m/s ${sign} ${t} s` : '';
  const extras = [...conversions, derivation].filter(Boolean).join(' · ');
  return block((leg.pause && !label ? copy.stopSpan : copy.leg).map(line => line + (extras ? ' · ' + extras : '') + '.'), { n: label ?? index + 1, d, t });
}

function incompleteLeg(model, legs, index, query) {
  const { pause, distance, speed, time } = model.givens[index];
  const n = model.labels?.[index] ?? index + 1;
  const conflict = pause && (speed?.value > 0 || distance?.value > 0) ||
    time?.value === 0 || distance && speed && time && !matchesReading(distance.value, speed.value * time.value);
  const why = conflict ? block(copy.conflict, { n }) : pause ? block(copy.stopMissing, { n })
    : time && !distance ? block(copy.distanceMissing, { n, t: showNumber(time.value) })
    : distance && !time ? block(copy.timeMissing, { n, d: showNumber(distance.value) }) : block(copy.missing, { n });
  const knownMotion = legs.every((leg, i) => leg || model.givens[i].pause) && legs.filter(Boolean);
  const moving = knownMotion && routeSums(knownMotion);
  const extra = !conflict && moving?.moving && model.givens.every((entry, i) => legs[i] || entry.pause && !entry.speed && !entry.distance)
    ? avgLine('moving', moving.distance, moving.moving) : null;
  const fullAndMoving = fullTrip.test(query) && asksTogether.test(query);
  if (extra && speedQuestion.test(query) && (motionOnlyWords(query) || namedMotionOnly.test(query)) && !fullAndMoving) {
    return verifiedBlocks(block(copy.hint), extra, [why], {
      context: { tripDraft: { model } }, preservePlan: true,
      sources: [source('physics.distance.route-average', '分段路程与平均速率')],
    });
  }
  const distances = legs.map((leg, i) => leg?.distance ?? model.givens[i].distance?.value);
  const subtotal = !conflict && !extra && distance && !time && distances.every(Number.isFinite) && legs.some(Boolean)
    ? block(partialDistance, { d: showNumber(distances.reduce((sum, value) => sum + value, 0)), t: showNumber(routeSums(legs.filter(Boolean)).elapsed) })
    : null;
  const detail = extra ?? subtotal;
  return routeDraft(detail ? block(why.lines.map((line, i) => line + ' ' + detail.lines[i])) : why, conflict ? null : { model });
}

function groupCalculation(text, previous) {
  const matches = [...text.matchAll(groupRecord)];
  const rows = matches.length ? matches.map(([, name, distance, duration]) => {
    const [d, t] = quantities(distance + ' ' + duration);
    return validReading(d, 'distance') && validReading(t, 'time') && t.value > 0
      ? { name, distance: d.value, time: t.value } : null;
  }) : previous;
  if (!rows || rows.length !== 2 || rows.some(row => !row) || rows[0].name === rows[1].name || !matches.length && /\d/u.test(text)) {
    return clarifyBlock(block(groupHelp));
  }
  const mean = rows.reduce((sum, row) => sum + row.distance / row.time, 0) / rows.length;
  const pooled = rows.reduce((sum, row) => sum + row.distance, 0) / rows.reduce((sum, row) => sum + row.time, 0);
  const average = block([
    'Mean of the individuals’ speeds: {mean} m/s. Pooled distance ÷ pooled time: {pooled} m/s. Both are group statistics.',
    'Media de rapideces individuales: {mean} m/s. Distancia total ÷ tiempo total: {pooled} m/s. Ambos son datos del grupo.',
    '个人速率的算术平均：{mean} m/s。合计路程 ÷ 合计用时：{pooled} m/s。两者都是群体统计量。',
    '個人速率的算術平均：{mean} m/s。合計路程 ÷ 合計用時：{pooled} m/s。兩者都是群體統計量。',
    '各人の速さの算術平均は {mean} m/s、合計距離 ÷ 合計時間は {pooled} m/s です。どちらも集団の統計です。',
    '개인 속력의 산술 평균은 {mean} m/s, 거리 합 ÷ 시간 합은 {pooled} m/s입니다. 둘 다 집단의 통계량입니다.',
  ], { mean: showNumber(mean), pooled: showNumber(pooled) });
  const perPerson = rows.map(({ name, distance, time }) => {
    const value = showNumber(distance / time);
    const sign = matchesReading(Number(value) * time, distance) ? '=' : '≈';
    return block(Array(6).fill(name + ' · ' + showNumber(distance) + ' m ÷ ' + showNumber(time) + ' s ' + sign + ' ' + value + ' m/s'));
  });
  const distinct = groupHelp.map(line => line.split(/(?<=\. |。)/u)[0].trim());
  return verifiedBlocks(block(copy.hint), block(distinct), [average, ...perPerson],
    { context: { groupLog: rows }, sources: [source('physics.distance.group-average', '区分个人行程与群体平均')] });
}

const routeReadCopy = {
  displacement: [
    'Signed displacement: {sum} = {d} m. Each term uses its direction. Read relative position with the start at zero.',
    'Desplazamiento con signo: {sum} = {d} m. Cada término conserva su sentido. Para leer la posición relativa, toma el punto de partida como cero.',
    '带符号的位移：{sum} = {d} 米。每一段都保留方向；读相对位置时，以起点为零。',
    '帶符號的位移：{sum} = {d} 公尺。每一段都保留方向；讀相對位置時，以起點為零。',
    '符号付きの変位：{sum} = {d} m。各項は向きに応じて符号を付けます。相対位置は出発点をゼロとして読みます。',
    '부호를 포함한 변위: {sum} = {d} m예요. 각 항은 방향으로 부호를 정해요. 상대 위치는 출발점을 0으로 놓고 읽어요.',
  ],
  moving: [
    'That calculation used {t} s of moving time. The denominator excludes {stop} s stopped.',
    'Ese cálculo usó {t} s en movimiento. El denominador deja fuera {stop} s de parada.',
    '刚才用移动的 {t} s 作分母，停留的 {stop} s 未计入。',
    '剛才用移動的 {t} s 作分母，停留的 {stop} s 未計入。',
    '先ほどの分母は移動中の {t} 秒です。停止中の {stop} 秒は除きました。',
    '방금 계산은 움직인 {t}초를 사용했어요. 멈춘 {stop}초는 분모에서 뺐어요.',
  ],
  elapsed: [
    'That calculation used {t} s for the whole trip, including {stop} s stopped.',
    'Ese cálculo usó los {t} s de todo el recorrido, con {stop} s de parada.',
    '刚才用全程的 {t} s 作分母，其中包含停留的 {stop} s。',
    '剛才用全程的 {t} s 作分母，其中包含停留的 {stop} s。',
    '先ほどは全行程の {t} 秒を使い、停止中の {stop} 秒も含めました。',
    '방금 계산은 정차한 {stop}초를 포함한 전체 {t}초를 사용했어요.',
  ],
  stopped: [
    'The stopped-only calculation used {stop} s in the denominator.',
    'El cálculo de las paradas usó {stop} s en el denominador.',
    '刚才只算停留时，用停留的 {stop} s 作分母。',
    '剛才只算停留時，用停留的 {stop} s 作分母。',
    '停止区間のみの計算では {stop} 秒を分母にしました。',
    '정차 구간만 계산할 때는 정차한 {stop}초를 분모로 썼어요.',
  ],
  readBoth: [
    'Check which calculation you mean. Moving time is {m} s. Whole-trip time is {t} s.',
    'Indica a qué cálculo te refieres. En movimiento son {m} s. El recorrido completo dura {t} s.',
    '请确认是哪一种算法。移动用时 {m} s，全程用时 {t} s。',
    '請確認是哪一種算法。移動用時 {m} s，全程用時 {t} s。',
    'どちらの計算か確認しましょう。移動時間は {m} 秒、全行程は {t} 秒です。',
    '어느 계산인지 확인해 주세요. 이동은 {m}초, 전체는 {t}초입니다.',
  ],
  distance: [
    'Add the distance of each leg: {sum} = {d} m total.',
    'Suma las distancias de los tramos: {sum} = {d} m en total.',
    '把每段路程相加。总路程是 {sum} = {d} m。',
    '把每段路程相加。總路程是 {sum} = {d} m。',
    '各区間の距離を足すと、合計は {sum} = {d} m です。',
    '각 구간의 거리를 더하면 총 거리는 {sum} = {d} m예요.',
  ],
  movingTime: [
    'Adding the moving legs gives {m} s of moving time.',
    'La suma de los tramos en marcha da {m} s.',
    '各移动路段的用时相加，移动时间是 {m} s。',
    '各移動路段的用時相加，移動時間是 {m} s。',
    '移動した区間の時間を足すと、移動時間は {m} 秒です。',
    '이동한 구간의 시간을 더하면 이동 시간은 {m}초예요.',
  ],
  elapsedTime: [
    'The whole trip took {t} s: {m} s moving plus {stop} s stopped.',
    'El recorrido duró {t} s: {m} s en marcha más {stop} s de parada.',
    '全程用时 {t} s，由移动的 {m} s 和停留的 {stop} s 相加得到。',
    '全程用時 {t} s，由移動的 {m} s 和停留的 {stop} s 相加得到。',
    '全行程は {t} 秒です。移動の {m} 秒と停止の {stop} 秒を足します。',
    '전체는 {t}초예요. 이동한 {m}초와 멈춘 {stop}초를 더한 값이에요。',
  ],
  stoppedTime: [
    'The recorded stops total {stop} s.',
    'Las paradas registradas suman {stop} s.',
    '题面记录的停留时间合计 {stop} s。',
    '題面記錄的停留時間合計 {stop} s。',
    '記録された停止時間は合計 {stop} 秒です。',
    '기록된 정차 시간은 합쳐서 {stop}초예요.',
  ],
  movingDenominator: [
    'The moving-only denominator is {m} s. It counts the moving legs and leaves out {stop} s stopped.',
    'El denominador en movimiento es {m} s. Suma los tramos en marcha y deja fuera {stop} s de parada.',
    '只算移动时，分母为 {m} s。它只加各移动路段的用时，不计停留的 {stop} s。',
    '只算移動時，分母為 {m} s。它只加各移動路段的用時，不計停留的 {stop} s。',
    '移動だけを考える場合、分母は {m} 秒です。移動区間を足し、停止の {stop} 秒は除きます。',
    '이동만 계산할 때 분모는 {m}초예요. 이동 구간만 더하고 멈춘 {stop}초는 뺍니다.',
  ],
  effect: [
    'A stop adds time to the whole trip without adding distance. The moving-only average uses the same moving time and distance.',
    'La parada añade tiempo al recorrido completo sin añadir distancia. La media en movimiento usa el mismo tiempo en marcha y la misma distancia.',
    '停留只增加全程用时。只算移动时，使用的路程和移动用时都不变。',
    '停留只增加全程用時。只算移動時，使用的路程和移動用時都不變。',
    '停止は全行程の時間だけを増やします。移動中の平均では、距離と移動時間は同じです。',
    '정차하면 거리는 그대로이고 전체 시간만 늘어요. 이동 구간 평균에 쓰는 거리와 이동 시간은 같아요.',
  ],
};

const routeRequestCopy = {
  recordedDistance: [
    'The recorded distance is {d} m.', 'La distancia registrada es {d} m.',
    '记录的总路程是 {d} m。', '記錄的總路程是 {d} m。',
    '記録された合計距離は {d} m です。', '기록된 이동 거리는 {d} m예요.',
  ],
  noRecordedStop: [
    'The recorded route has no stop interval.', 'El recorrido registrado no tiene ningún tramo de parada.',
    '本次记录没有停留时段。', '本次記錄沒有停留時段。',
    'この行程の記録に停止区間はありません。', '기록된 이동에는 정차 구간이 없어요.',
  ],
  elapsedOnly: [
    'The recorded durations add up to {t} s for the whole trip.',
    'Las duraciones registradas suman {t} s en todo el recorrido.',
    '各段记录的用时相加，全程共 {t} s。',
    '各段記錄的用時相加，全程共 {t} s。',
    '記録された各区間の時間を足すと、全行程で {t} 秒です。',
    '기록된 각 구간의 시간을 더하면 전체 {t}초예요.',
  ],
  unresolved: [
    'Still open · “{field}”. Specify the quantity and which part of the trip it refers to.',
    'Queda por resolver · «{field}». Indica la magnitud y el tramo al que se refiere.',
    '尚缺 ·「{field}」。请指出要核对的量，以及它对应的行程范围。',
    '尚缺·「{field}」。請指出要核對的量，以及它對應的行程範圍。',
    '未確認 ·「{field}」。求める量と、行程のどの範囲かを示してください。',
    '아직 확인할 항목 · “{field}”. 어떤 양과 이동 구간을 확인할지 알려 주세요.',
  ],
  measure: [
    'Still open · “{field}”. Check the distance and duration of leg {leg}, or give its constant speed and one of those values.',
    'Queda por resolver · «{field}». Comprueba la distancia y el tiempo del tramo {leg}, o da su rapidez constante y uno de esos datos.',
    '尚缺 ·「{field}」。请核对第 {leg} 段的距离和用时，或给出该段恒定速率及其中一个量。',
    '尚缺·「{field}」。請核對第 {leg} 段的距離和用時，或給出該段恆定速率及其中一個量。',
    '未確認 ·「{field}」。区間 {leg} の距離と時間、または一定の速さとどちらか一方を確認してください。',
    '아직 확인할 항목 · “{field}”. {leg}번째 구간의 거리와 시간, 또는 일정한 속력과 두 값 중 하나를 확인하세요.',
  ],
  velocity: [
    'Whole-trip average velocity · displacement {d} m ÷ {t} s {relation} {v} m/s, in the stated sign convention.',
    'Velocidad media · desplazamiento {d} m ÷ {t} s {relation} {v} m/s, con los signos del enunciado.',
    '全程平均速度 · 位移 {d} m ÷ {t} s {relation} {v} m/s，沿用题面的方向符号。',
    '全程平均速度 · 位移 {d} m ÷ {t} s {relation} {v} m/s，沿用題面的方向符號。',
    '全行程の平均速度 · 変位 {d} m ÷ {t} s {relation} {v} m/s。符号は問題文の向きに従います。',
    '전체 평균 속도 · 변위 {d} m ÷ {t} s {relation} {v} m/s. 부호는 문제에 주어진 방향을 따라요.',
  ],
  noStop: [
    'The recorded route says there was no stop. A positive stop would change that condition. If you want to explore it separately, give the duration and where it happens.',
    'El recorrido registrado dice que no hubo paradas. Una parada de duración positiva cambiaría esa condición. Si quieres estudiarla aparte, indica cuánto dura y dónde ocurre.',
    '题面记录的是没有停留。加入非零停留会改变条件。要单独比较假设，请给出停留时长和位置。',
    '題面記錄的是沒有停留。加入非零停留會改變條件。要單獨比較假設，請給出停留時長和位置。',
    '元の記録には停止がありません。停止時間を加えると条件が変わります。別の仮定として考える場合は時間と場所を示してください。',
    '기록에는 정차가 없어요. 정차를 추가하면 조건이 달라져요. 별도로 비교하려면 멈춘 시간과 위치를 알려 주세요.',
  ],
  countedRecordedStop: [
    'Use the recorded stop in whole-trip time. Leave it out when calculating the average for moving time only.',
    'Incluye la parada registrada en el tiempo total. Exclúyela al calcular el promedio solo en movimiento.',
    '全程用时要计入实测的停留。只求移动过程的平均速率时，再排除停留。',
    '全程用時要計入實測的停留。只求移動過程的平均速率時，再排除停留。',
    '全行程の時間には記録された停止を含めます。移動中だけの平均には含めません。',
    '전체 시간에는 기록된 정차를 넣어요. 이동 시간만으로 평균을 구할 때는 정차를 빼요.',
  ],
  unmeasuredStop: [
    'Check the original record for a stop before counting it. If this is a separate assumption, say where it happens and how long it lasts.',
    'Antes de contar una parada, comprueba que figure en el registro. Si es una hipótesis, indica dónde y cuánto dura.',
    '请先核对原记录里是否有这段停留。若要另算假设，请给出停留位置和时长。',
    '請先核對原紀錄裡是否有這段停留。若要另算假設，請給出停留位置和時長。',
    '停止を数える前に、元の記録で確認してください。別の仮定なら、停止した場所と時間を示してください。',
    '정차를 더하기 전에 원래 기록을 확인해 주세요. 가정이라면 위치와 시간을 알려 주세요.',
  ],
  unboundActor: [
    'Still open for {who}. This trip does not supply their measurements. Give their distance and elapsed time to calculate their average speed.',
    'Falta comprobar el dato de {who}. Este recorrido no aporta sus mediciones. Para calcular su rapidez media, indica su propia distancia y duración.',
    '{who} 的这一项仍待核对。这趟行程没有给出该对象的数据。要算其均速，请给出该对象自己的路程和用时。',
    '{who} 的這一項仍待核對。這趟行程沒有提供該對象的資料。要算其均速，請給出該對象自己的路程和用時。',
    '{who} の項目は未確認です。この行程にはその人の測定値がありません。平均の速さを求めるには、その人の距離と時間を示してください。',
    '{who}의 항목은 아직 확인할 수 없어요. 이 기록에는 그 사람의 측정값이 없어요. 평균 속력을 구하려면 그 사람의 거리와 시간을 알려 주세요.',
  ],
  contradictedActor: [
    'The saved trip has measurements for {who}, while your note says they are missing. Which record should I use?',
    'El recorrido guardado tiene medidas de {who}, aunque tu nota dice que faltan. ¿Qué registro debo usar?',
    '已保存的行程有 {who} 的数据，但你说这份记录缺数据。请确认要使用哪一份记录。',
    '已儲存的行程有 {who} 的資料，但你說這份紀錄缺少資料。請確認要使用哪一份紀錄。',
    '保存された行程には {who} の測定値がありますが、今回の記述では不足しています。どちらの記録を使いますか。',
    '저장한 이동에는 {who}의 측정값이 있는데, 이번 질문에서는 없다고 했어요. 어느 기록을 사용해야 하나요?',
  ],
};

function recordedQuantities(model, legs) {
  const pieces = model.givens.map((given, index) => {
    if (legs[index]) return legs[index];
    const distance = given.distance?.value, time = given.time?.value, speed = given.speed?.value;
    if (time === 0 || given.pause && (distance > 0 || speed > 0) ||
        distance !== undefined && time !== undefined && speed !== undefined) return null;
    const pause = given.pause || distance === 0 || speed === 0 ? true : distance > 0 || speed > 0 ? false : undefined;
    return { distance: given.pause ? 0 : distance, time, pause };
  });
  if (!pieces.length || pieces.some(part => !part)) return null;
  const completeSum = values => values.every(Number.isFinite) ? values.reduce((sum, value) => sum + value, 0) : undefined;
  return {
    distance: completeSum(pieces.map(part => part.distance)),
    elapsed: completeSum(pieces.map(part => part.time)),
    moving: completeSum(pieces.map(part => part.pause === undefined ? undefined : part.pause ? 0 : part.time)),
    stopped: completeSum(pieces.map(part => part.pause === undefined ? undefined : part.pause ? part.time : 0)),
    displacement: completeSum(pieces.map((part, index) =>
      part.distance === 0 ? 0 : [1, -1].includes(model.signs?.[index]) ? part.distance * model.signs[index] : undefined)),
    pieces,
  };
}

const averageAttempt = /\b(?:whole(?:[- ]trip)?|full(?:[- ]trip)?|overall|elapsed|including (?:the )?(?:stop|pause|wait))\b[^.!?]{0,36}\b(?:average|speed|denominator)\b/iu;
const durationAttempt = /\b(?:used|divided by|with|over|was)\s+(\d+(?:\.\d+)?)\s*(?:s|seconds?)\b/giu;
const routeAttemptCopy = [
  '{used} s counts movement alone. The whole trip also includes {stationary} s stopped, so its denominator is {moving} + {stationary} = {elapsed} s.',
  '{used} s solo cuenta el movimiento. El viaje completo incluye {stationary} s de parada, así que el divisor es {moving} + {stationary} = {elapsed} s.',
  '{used} s 是移动用时。全程还有 {stationary} s 的停留，所以分母用 {moving} + {stationary} = {elapsed} s。',
  '{used} s 是移動用時。全程還有 {stationary} s 的停留，所以分母用 {moving} + {stationary} = {elapsed} s。',
  '{used} 秒は移動中だけの時間です。全体には停止の {stationary} 秒も入り、分母は {moving} + {stationary} = {elapsed} 秒になります。',
  '{used}초는 움직인 시간이에요. 전체에는 정차 {stationary}초도 들어가므로 분모는 {moving} + {stationary} = {elapsed}초예요.',
];
export function checkRouteWork(attempt, model) {
  if (!averageAttempt.test(attempt.claim) || /\b(?:excluding|without|instead|not|only)\b/iu.test(attempt.claim)) return null;
  const times = [...attempt.claim.matchAll(durationAttempt)].map(match => Number(match[1]));
  const measured = recordedQuantities(model, routeReadings(model));
  if (times.length !== 1 || !Number.isFinite(measured?.moving) || !(measured.stopped > 0) ||
      measured.moving !== times[0]) return null;
  return block(routeAttemptCopy, { used: showNumber(times[0]), moving: showNumber(measured.moving),
    stationary: showNumber(measured.stopped), elapsed: showNumber(measured.elapsed) });
}

function countedStopLesson(request, model, clockStop) {
  const elapsedStop = model ? recordedQuantities(model, routeReadings(model))?.stopped : clockStop;
  const copyKey = request.excluded && elapsedStop > 0 ? 'stopConflict'
    : model?.noStops || elapsedStop === 0 || request.excluded && elapsedStop === undefined ? 'noStop'
      : elapsedStop > 0 && !request.proposed ? 'countedRecordedStop' : 'unmeasuredStop';
  const words = block(copyKey === 'stopConflict' ? copy.stopConflict : routeRequestCopy[copyKey]);
  return { ...clarifyBlock(words), preservePlan: true, requestCoverage: true };
}

const noStoppedRate = [
  'There is no measured stop interval with positive duration. An average over 0 s is undefined.',
  'No hay una parada medida con duración positiva. No se define una media sobre 0 s.',
  '记录里没有用时大于零的停留段。时间为 0 s 时，停留段平均速率无定义。',
  '紀錄裡沒有用時大於零的停留區間。時間為 0 s 時，停留區間的平均速率無定義。',
  '長さが正の停止区間は記録されていません。0 秒間の平均の速さは定義できません。',
  '시간이 0초보다 긴 정차 구간이 기록되지 않았어요. 0초 구간에서는 평균 속력을 정의할 수 없어요.',
];
const needsInstantaneous = [
  'For “{field}”, I need a reading at that instant or a stated constant speed for its leg. The recorded distance and duration determine a leg average.',
  'Para «{field}» hace falta una medida en ese instante o una rapidez constante indicada para ese tramo. La distancia y el tiempo registrados dan la media del tramo.',
  '「{field}」需要该时刻的读数，或题面已给的该段匀速条件。分段路程与用时能够确定该段平均速率。',
  '「{field}」需要該時刻的讀數，或題面已給的該段等速條件。分段路程與用時能確定該段平均速率。',
  '「{field}」にはその瞬間の測定値か、その区間で速さが一定という条件が必要です。区間の道のりと時間からは平均の速さが求まります。',
  '“{field}”에는 그 순간의 측정값이나 그 구간에서 속력이 일정하다는 조건이 필요해요. 구간 거리와 시간으로는 평균 속력을 구할 수 있어요.',
];

const directionLabels = {
  east: ['east', 'este', '向东', '向東', '東向き', '동쪽'],
  west: ['west', 'oeste', '向西', '向西', '西向き', '서쪽'],
  north: ['north', 'norte', '向北', '向北', '北向き', '북쪽'],
  south: ['south', 'sur', '向南', '向南', '南向き', '남쪽'],
  left: ['left', 'izquierda', '向左', '向左', '左向き', '왼쪽'],
  right: ['right', 'derecha', '向右', '向右', '右向き', '오른쪽'],
};
const choiceOfAxis = [
  'Take {direction} as positive for this calculation.', 'Toma {direction} como sentido positivo para este cálculo.',
  '这次计算取{direction}为正。', '這次計算取{direction}為正。',
  'この計算では{direction}を正にとります。', '이 계산에서는 {direction}을 양의 방향으로 잡아요.',
];

function routeMetricProofs(requests, known, model = null, legs = [], actor = model?.actor) {
  const proofs = new Map();
  const { distance, elapsed, moving, stopped, displacement } = known;
  const out = { t: showNumber(elapsed), m: showNumber(moving), stop: showNumber(stopped) };
  for (const request of requests) {
    const metric = request.metric;
    const stopRead = recordedStopRequest(request.text);
    if (request.owner) {
      const ownData = sameRouteActor(request.owner, actor);
      if (!ownData || request.deniedRecord) {
        proofs.set(request.id, { missing: block(routeRequestCopy[ownData ? 'contradictedActor' : 'unboundActor'], { who: request.owner }) });
        continue;
      }
    }
    if (request.movingLegs && (!known.pieces?.every(part => typeof part.pause === 'boolean') ||
        known.pieces.filter(part => !part.pause).length !== request.movingLegs)) {
      proofs.set(request.id, { missing: block(movingSelectionOpen, { count: request.movingLegs }) });
      continue;
    }
    if (metric === 'instantaneous-speed' || metric === 'stopped-speed' && stopped === 0) {
      proofs.set(request.id, { missing: block(metric === 'instantaneous-speed' ? needsInstantaneous : noStoppedRate,
        { field: request.text }) });
      continue;
    }
    let answer;
    if (metric === 'stopped-speed' && stopped > 0) answer = avgLine('stopped', 0, stopped);
    if (metric === 'elapsed' && elapsed !== undefined) answer = block(
      moving !== undefined && stopped !== undefined ? routeReadCopy.elapsedTime : routeRequestCopy.elapsedOnly, out);
    if (metric === 'moving' && moving !== undefined) answer = block(routeReadCopy.movingTime, out);
    if (metric === 'stopped' && stopped !== undefined) answer = block(routeReadCopy.stoppedTime, out);
    if (metric === 'distance' && distance !== undefined) {
      answer = known.pieces
        ? block(routeReadCopy.distance, { sum: known.pieces.map(part => showNumber(part.distance)).join(' + '), d: showNumber(distance) })
        : block(routeRequestCopy.recordedDistance, { d: showNumber(distance) });
    }
    if (metric === 'elapsed-speed' && distance !== undefined && elapsed > 0) answer = avgLine('elapsed', distance, elapsed);
    if (metric === 'moving-speed' && distance !== undefined && moving !== undefined) {
      answer = moving ? avgLine('moving', distance, moving) : block(copy.noMoving);
    }
    if (metric === 'elapsed-velocity' && displacement !== undefined && elapsed > 0) {
      const ratio = displacement / elapsed;
      const v = showNumber(ratio);
      answer = block(routeRequestCopy.velocity, { d: showNumber(displacement), t: showNumber(elapsed), v,
        relation: Number(v) === ratio ? '=' : '≈' });
    }
    if (metric === 'displacement' && displacement !== undefined) {
      const parts = known.pieces.map((part, index) => part.distance === 0 ? 0 : model.signs[index] * part.distance);
      const sum = parts.map((value, index) => index ? (value < 0 ? ' − ' : ' + ') + showNumber(Math.abs(value)) : showNumber(value)).join('');
      answer = block(routeReadCopy.displacement, { d: showNumber(displacement), sum });
    }
    if (answer && ['displacement', 'elapsed-velocity'].includes(metric) && model?.inferredAxis && directionLabels[model.positiveAxis]) {
      const axis = block(choiceOfAxis.map((line, i) => line.replace('{direction}', directionLabels[model.positiveAxis][i])));
      answer = block(answer.lines.map((line, i) => axis.lines[i] + ' ' + line));
    }
    if (metric === 'stop-window' && legs.length && legs.every(Boolean)) {
      let start = 0;
      const ranges = legs.flatMap(leg => {
        const from = start;
        start += leg.time;
        return leg.pause ? [showNumber(from) + '–' + showNumber(start) + ' s'] : [];
      });
      answer = ranges.length ? block(copy.stoppedBetween, { ranges: ranges.join(' · ') }) : block(routeRequestCopy.noRecordedStop);
    }
    if (answer) {
      const values = { elapsed: [elapsed], moving: [moving], stopped: [stopped], distance: [distance],
        displacement: [displacement], 'elapsed-speed': [distance, elapsed], 'moving-speed': [distance, moving],
        'elapsed-velocity': [displacement, elapsed], 'stop-window': [elapsed], 'stopped-speed': [0, stopped] }[metric];
      proofs.set(request.id, { metric, values, answer });
    }
    else if (stopRead) {
      const guard = countedStopLesson(stopRead, model, known.stopped);
      proofs.set(request.id, { missing: guard.studyBlocks.clarification[0] });
    }
    else if (['elapsed-velocity', 'displacement'].includes(metric) && displacement === undefined && distance !== undefined) {
      proofs.set(request.id, { missing: block(copy.direction) });
    } else if (metric && model) {
      const n = legs.findIndex(leg => !leg);
      if (n >= 0) {
        const gap = incompleteLeg(model, legs, n, request.text)?.studyBlocks?.clarification?.[0];
        proofs.set(request.id, { missing: gap ?? block(routeRequestCopy.measure,
          { field: request.text, leg: model.labels?.[n] ?? String(n + 1) }) });
      }
    } else if (!model && metric) {
      const missing = metric.includes('speed') && distance === undefined || metric === 'distance'
        ? copy.clockDistance : metric === 'elapsed' || metric === 'elapsed-speed' ? copy.clockElapsed
          : metric === 'moving' || metric === 'moving-speed' ? copy.clockMoving : null;
      if (missing) proofs.set(request.id, { missing: block(missing) });
    }
  }
  return proofs;
}

const routeActorCopy = [
  'Which recorded trip do you mean? Give the distance and duration for the person or object you named. The previous trip is still saved.',
  '¿A qué recorrido registrado te refieres? Indica la distancia y el tiempo de la persona u objeto mencionado. El recorrido anterior sigue guardado.',
  '你问的是哪一趟行程？请给出所问对象的路程和用时。上一趟的记录仍在。',
  '你問的是哪一趟行程？請給出所問對象的路程和用時。上一趟的紀錄仍在。',
  'どの行程を指しますか。名前を挙げた対象の距離と時間を示してください。前の記録は残っています。',
  '어떤 이동을 말하나요? 언급한 사람이나 물체의 거리와 시간을 알려 주세요. 이전 이동 기록은 그대로예요.',
];

const hypotheticalIntro = /^(?:what if|if|suppose|imagine|assum(?:e|ing))\s+(?:that\s+)?/iu;
const pausePlace = '(?:between (?:the |its |those |these |both )?(?:two )?(?:moving |travel )?(?:legs|segments|stages|phases|parts)|' +
  '(?:after|before) (?:finishing |starting |beginning )?(?:the )?(?:first|second|third|last|final) (?:moving )?(?:leg|segment|stage)|at the (?:start|end)|halfway)';
const pauseDuration = '(?:(?:for |of |lasting )?@duration@(?: ' + pausePlace + ')?|' + pausePlace + ' for @duration@)';
const singleAddedPause = new RegExp('^(?:(?:it|he|she|they|we|the (?:same )?(?:traveller|traveler|walker|rider|cyclist|runner|motorist|driver|cart|car|robot))\\s+(?:had\\s+)?(?:also\\s+)?)?' +
  '(?:(?:stopped|stops?|paused?|waited|waits?|sta(?:ys?|yed) still)\\s+' + pauseDuration +
  '|(?:take|took|takes|taken|had|add(?:ed|s)?|insert(?:ed|s)?)\\s+(?:(?:an?|another)\\s+)?' +
  '(?:(?:extra|additional)\\s+)?(?:stop|pause|wait|break)\\s+' + pauseDuration +
  '|there\\s+(?:were|was|had been)\\s+(?:an?\\s+)?(?:(?:extra|additional)\\s+)?(?:stop|pause|wait|break)\\s+' + pauseDuration + ')$', 'iu');

function pausePremise(phrase, actor) {
  const words = phrase.trim().replace(/^((?:it|he|she|they|we))['’]d\b/iu, '$1 had');
  const named = /^(?:the\s+)?(?<actor>\p{L}+(?:[- ]\p{L}+){0,2}?)(?=\s+(?:had\b|waited\b|stopped\b|paused\b))/iu.exec(words);
  return named && sameRouteActor(named.groups.actor, actor) ? words.slice(named[0].length).trim().replace(/^had\s+/iu, '') : words;
}

function hypotheticalAddedStop(text, model, actor = model.actor) {
  const given = clearQuestionLead(text);
  const intro = hypotheticalIntro.exec(given);
  const trailingCondition = !intro && /^(?<query>(?:what|how)\b.+?)\s+(?:if|assuming)\s+(?<givens>.+)$/iu.exec(given)?.groups;
  if (!intro && !trailingCondition) return null;
  const known = recordedQuantities(model, routeReadings(model));
  if (known?.stopped !== 0) return null;
  const { givens, query } = trailingCondition || splitInput(given.slice(intro[0].length));
  const premise = pausePremise(givens, actor);
  const times = quantities(premise);
  if (times.length !== 1 || !validReading(times[0], 'time') || times[0].value <= 0 ||
      !singleAddedPause.test(premise.replace(times[0].raw, '@duration@').replace(/[,;:.?!\s]+$/u, ''))) return null;
  const request = query.replace(/\b(?:then|under that assumption|in that case)\b(?=[.?!\s]*$)/iu, '')
    .replace(/\b(?:new|hypothetical|counterfactual)\s+(?=(?:(?:overall|whole-trip) )?(?:average|mean|total|elapsed)\b)/giu, '');
  const plan = routeMetricRequests(request, { single: true });
  if (!plan || plan.original || !plan.requests.some(request => ['elapsed', 'elapsed-speed', 'moving-speed', 'stopped'].includes(request.metric))) return null;
  const time = times[0].value;
  const assumed = { ...known, elapsed: known.elapsed === undefined ? undefined : known.elapsed + time, stopped: time };
  const proofs = routeMetricProofs(plan.requests, assumed, null, [], actor);
  const onlyThere = block(scenarioLabel);
  for (const target of plan.requests) {
    const resolved = proofs.get(target.id);
    if (!resolved?.answer) continue;
    if (target.metric === 'elapsed-speed') resolved.answer = avgLine('elapsed', assumed.distance, assumed.elapsed, true);
  }
  const first = [...proofs.values()].find(entry => entry.answer);
  if (first) first.answer = { ...first.answer, lines: first.answer.lines.map((line, index) => onlyThere.lines[index] + '\n' + line) };
  return checkedRequests({ hint: block(copy.hint), requests: plan.requests, proofs,
    describeOpen: request => block(routeRequestCopy.unresolved, { field: request.text }),
    details: { coaching: true, branchScope: 'hypothesis', retainStudy: true, preservePlan: true,
      sources: [source('physics.distance.route-average', '按明确假设另算停留，保留实测时间')] } });
}

const movingSelectionOpen = [
  'I cannot match {count} moving legs to the saved times. Name the legs you want or ask for all movement with stops excluded.',
  'No puedo identificar {count} tramos en movimiento con los tiempos guardados. Indica los tramos o pide todo el movimiento sin las paradas.',
  '无法用保存的用时确定这 {count} 个运动段。请指出具体哪几段，或指定只算所有运动段。',
  '無法用儲存的用時確認這 {count} 個移動區間。請指出是哪幾段，或指定只算所有移動區間。',
  '記録から移動区間 {count} つを特定できません。区間を指定するか、停止を除く全区間を指定してください。',
  '저장된 시간으로는 이동 구간 {count}개를 확인할 수 없어요. 구간을 지정하거나 정차를 뺀 모든 이동을 요청해 주세요.',
];

function routeProof(question, record, requested, proven, reference = 'current', previousRecord) {
  return { question, record, reference, requested, proven, previousRecord };
}

function checkedRouteRequests(question, record, options, reference, previousRecord) {
  const lesson = checkedRequests(options);
  const { requests, proofs } = options;
  const proven = requests.flatMap(request => {
    const proof = proofs.get(request.id);
    return proof?.answer ? [{ id: request.id, ...proof }] : [];
  }).slice(0, 6);
  return { ...lesson, routeProof: routeProof(question, record, requests.map(({ id, metric }) => ({ id, metric })), proven, reference, previousRecord) };
}

function routeMetricLesson(question, plan, model, context, { originalRead = false, keepDiagram = false,
  unresolvedDirections = false, actor = model.actor } = {}) {
  const legs = routeReadings(model);
  const known = recordedQuantities(model, legs);
  if (!known) return clarifyBlock(block(copy.conflict, { n: legs.findIndex(leg => !leg) + 1 || 1 }));
  if (plan.scopeOptions) return context?.trip === model ? clarifyRecordedScope(known) : clarifyBlock(block(copy.scope));
  const { requests } = plan;
  const proofs = routeMetricProofs(requests, unresolvedDirections ? { ...known, displacement: undefined } : known, model, legs, actor);
  const elapsedAsked = requests.some(request => request.metric === 'elapsed-speed' && proofs.get(request.id)?.answer);
  const movingAsked = requests.some(request => request.metric === 'moving-speed' && proofs.get(request.id)?.answer);
  const basis = elapsedAsked && movingAsked ? 'both' : elapsedAsked ? 'elapsed' : movingAsked ? 'moving' : context?.routeTimeBasis;
  const shownRates = plan.timedViews ? ['elapsed', 'moving', 'stopped'].filter(view => known[view] > 0 &&
    requests.some(request => request.metric === view + '-speed' && proofs.get(request.id)?.answer)) : [];
  const timedBasis = shownRates.length > 1 ? 'both' : shownRates[0] ?? null;
  const timedContextChanged = plan.timedViews && timedBasis !== (context?.routeTimeBasis ?? null);
  const incomplete = legs.some(leg => !leg);
  const anchored = plan.timedViews || originalRead || keepDiagram || context?.trip === model;
  return checkedRouteRequests(question, model, {
    hint: block(copy.hint), requests, proofs, describeOpen: request => plan.scopeOpen ? block(copy.scope)
      : block(routeRequestCopy.unresolved, { field: request.text }),
    details: {
      context: plan.timedViews ? { ...context, routeTimeBasis: timedBasis }
        : originalRead ? context : incomplete ? { ...context, tripDraft: { model } }
          : { trip: model, originalTrip: context?.originalTrip ?? model, routeTimeBasis: basis },
      retainStudy: plan.timedViews ? !timedContextChanged
        : anchored && !keepDiagram && (originalRead || basis === context?.routeTimeBasis),
      preservePlan: anchored || incomplete,
      ...(anchored || incomplete ? {} : routeVisual(model, legs)),
      ...(!originalRead && !incomplete ? { routeAverageRecord: model } : {}),
      sources: [source('physics.distance.route-average', '复核同一路线的已知量')],
    },
  }, originalRead ? 'original' : keepDiagram ? 'confirmed-directions' : 'current');
}

function routeVisual(model, legs) {
  if (legs.length === 2 && legs.every((leg, index) => leg.time <= 60 &&
      (leg.distance === 0 || model.signs?.[index] === 1 || model.signs?.[index] === -1))) {
    return { relativeMotion: legs.map((leg, index) => ({
      velocity: leg.distance === 0 ? 0 : model.signs[index] * leg.distance / leg.time, time: leg.time,
    })) };
  }
  return { routeDiagram: legs.map((leg, i) => model.labels?.[i] ? { ...leg, label: model.labels[i] } : leg) };
}

const denominatorBases = ['elapsed', 'moving', 'stopped'];

function routeLegFacts(model) {
  const legs = routeReadings(model);
  return legs.length && legs.every(Boolean) ? legs.map(({ distance, time, pause }, index) =>
    [distance, time, pause, model.labels?.[index] ?? null]) : null;
}

function measuredDenominator(legs, basis) {
  const included = [], excluded = [];
  let start = 0;
  for (const [index, [distance, time, pause, label]] of legs.entries()) {
    const belongs = basis === 'elapsed' || pause === (basis === 'stopped');
    const term = { distance, time, label: label ?? String(index + 1), from: start, to: start + time };
    (belongs ? included : excluded).push(term);
    start = term.to;
  }
  const denominator = included.reduce((total, leg) => total + leg.time, 0);
  if (!denominator) return null;
  const distance = included.reduce((total, leg) => total + leg.distance, 0);
  return { included, excluded, denominator, equation: avgLine(basis, distance, denominator) };
}

// Capture one actually displayed, locally computed rate alongside its reply.
export function displayedRouteDenominator(lesson, blocks, currentTrip) {
  if (!lesson.routeAverageRecord || !currentTrip || lesson.branchScope === 'hypothesis' ||
      lesson.coverage?.status === 'comparison') return null;
  const legs = routeLegFacts(lesson.routeAverageRecord);
  if (!legs || JSON.stringify(legs) !== JSON.stringify(routeLegFacts(currentTrip))) return null;
  const shown = denominatorBases.filter(basis => {
    const calculation = measuredDenominator(legs, basis);
    return calculation && blocks.includes(calculation.equation.lines[2]);
  });
  return shown.length === 1 ? { basis: shown[0], legs } : null;
}

const traceMissing = [
  'The previous reply has no single recorded average to trace. Ask for the whole trip, moving time only, or stops only first.',
  'La respuesta anterior no tiene una sola rapidez media registrada que pueda desglosar. Pide primero el viaje completo, solo el movimiento o solo las paradas.',
  '上一条回答没有一个可追溯的实测速率算式。先问全程、仅运动或仅停留。',
  '上一條回答沒有一個可追溯的實測速率算式。先問全程、僅移動或僅停留。',
  '直前の回答から一つの計算を特定できません。全行程、移動のみ、停止のみのいずれかを指定してください。',
  '바로 전 답변에서 한 가지 평균 속력 계산을 확인할 수 없어요. 먼저 전체, 이동만, 정차만 중 하나를 골라 물어보세요。',
];
const traceIncluded = [
  'The denominator counted stages {legs}. The total time was {time}.',
  'El denominador incluyó los tramos {legs}. El tiempo total fue {time}.',
  '分母计入 {legs}，用时合计 {time}。',
  '分母計入 {legs}，用時合計 {time}。',
  '分母には {legs} の区間を入れました。合計時間は {time} です。',
  '분모에 {legs} 구간을 포함했어요. 합계 시간은 {time}예요.',
];
const traceExcluded = [
  'Stages {legs} were excluded from that denominator.',
  'Los tramos {legs} quedaron fuera de ese denominador.',
  '这次分母未计入 {legs}。',
  '這次分母未計入 {legs}。',
  '{legs} の区間は今回の分母から除きました。',
  '{legs} 구간은 이번 분모에서 뺐어요.',
];

function denominatorFromReply(previousAnswer, model) {
  const trace = previousAnswer?.routeDenominator;
  const legs = routeLegFacts(model);
  const found = trace && legs && denominatorBases.includes(trace.basis) &&
    JSON.stringify(trace.legs) === JSON.stringify(legs) && measuredDenominator(legs, trace.basis);
  return found && previousAnswer.text.split(/\n\n/u).includes(found.equation.lines[2]) ? found : null;
}

function previousRouteDenominator(question, { model, previousAnswer }, context) {
  const found = denominatorFromReply(previousAnswer, model);
  if (!found) return { ...clarifyBlock(block(traceMissing)), preservePlan: true };
  const name = items => items.map(({ label, from, to }) =>
    label + ' (' + showNumber(from) + '–' + showNumber(to) + ' s)').join(' · ');
  const seconds = time => showNumber(time) + ' s';
  const { included, excluded, denominator, equation } = found;
  const sum = included.map(({ time }) => seconds(time)).join(' + ');
  const time = included.length > 1 ? sum + ' = ' + seconds(denominator) : seconds(denominator);
  const line = block(traceIncluded, { legs: name(included), time });
  const rest = excluded.length ? [equation, block(traceExcluded, { legs: name(excluded) })] : [equation];
  const metric = { id: 0, metric: 'denominator-legs' };
  return verifiedBlocks(block(copy.hint), line, rest, {
    context, retainStudy: true, preservePlan: true, doNotRank: true, routeAverageRecord: model,
    routeProof: routeProof(question, model, [metric], [{ ...metric, values: [denominator], answer: line }]),
    sources: [source('physics.distance.route-average', '复核上一条算式的分母')],
  });
}

function routeCalculationRead(question, request, model, context) {
  const legs = routeReadings(model);
  if (!legs.length) return clarifyBlock(block(copy.scope));
  const missing = legs.findIndex(leg => !leg);
  const incomplete = missing >= 0;
  const active = model === context?.trip || incomplete && model === context?.tripDraft?.model;
  const nextContext = active ? context : incomplete ? { tripDraft: { model } } : { trip: model, originalTrip: model };
  const details = { context: nextContext, doNotRank: true, branchScope: 'recorded',
    ...(active || incomplete ? { preservePlan: true } : routeVisual(model, legs)),
    ...(active ? { retainStudy: true } : {}),
    sources: [source('physics.distance.route-average', '复核同一路线的已知量')],
  };
  const explained = (parts, metrics) => {
    const requested = metrics.map((metric, id) => ({ id, metric }));
    const proven = parts.map((answer, id) => ({ ...requested[id], answer }));
    return verifiedBlocks(block(copy.hint), parts[0], parts.slice(1),
      { ...details, routeProof: routeProof(question, model, requested, proven) });
  };
  if (['distance', 'displacement', 'distance-and-displacement'].includes(request.kind)) {
    const distances = legs.map((leg, index) => {
      if (leg) return leg.distance;
      const { pause, distance, time, speed } = model.givens[index];
      if (time || speed?.value > 0) return undefined;
      if (pause && (!distance || distance.value === 0)) return 0;
      return !pause && validReading(distance, 'distance') && !speed ? distance.value : undefined;
    });
    if (distances.some(d => !Number.isFinite(d))) return incompleteLeg(model, legs, missing, '');
    const total = distances.reduce((sum, d) => sum + d, 0);
    const distanceAnswer = block(routeReadCopy.distance, { sum: distances.map(showNumber).join(' + '), d: showNumber(total) });
    if (request.kind === 'distance') return explained([distanceAnswer], ['distance']);
    if (distances.some((distance, index) => distance > 0 && ![1, -1].includes(model.signs?.[index]))) {
      const why = block(copy.direction);
      if (request.kind === 'displacement') return routeDraft(why, { model });
      return verifiedBlocks(block(copy.hint), distanceAnswer, [why], { ...details, coaching: true,
        coverage: { status: 'partial', answered: 1, total: 2 } });
    }
    const signed = distances.map((distance, index) => distance === 0 ? 0 : model.signs[index] * distance);
    const sum = signed.map((value, index) => index === 0 ? showNumber(value)
      : (value < 0 ? ' − ' : ' + ') + showNumber(Math.abs(value))).join('');
    const displacement = block(routeReadCopy.displacement, { sum, d: showNumber(signed.reduce((total, value) => total + value, 0)) });
    return request.kind === 'displacement' ? explained([displacement], ['displacement'])
      : explained([distanceAnswer, displacement], ['distance', 'displacement']);
  }
  if (incomplete) return incompleteLeg(model, legs, missing, '');
  const { distance, elapsed, moving } = routeSums(legs);
  const display = { t: showNumber(elapsed), m: showNumber(moving), stop: showNumber(elapsed - moving) };
  if (request.kind === 'duration') {
    const durationCopy = {
      moving: request.denominator ? routeReadCopy.movingDenominator : routeReadCopy.movingTime,
      elapsed: routeReadCopy.elapsedTime, stopped: routeReadCopy.stoppedTime,
    };
    return explained(request.bases.map(basis => block(durationCopy[basis], display)), request.bases);
  }
  if (request.kind === 'stop-effect') {
    return explained([block(routeReadCopy.effect), moving ? avgLine('moving', distance, moving) : block(copy.noMoving),
      avgLine('elapsed', distance, elapsed)], ['stop-effect', 'moving-speed', 'elapsed-speed']);
  }
  const scope = request.kind === 'previous' && context?.routeTimeBasis;
  if (scope === 'stopped' && elapsed > moving) return explained([block(routeReadCopy.stopped, display)], ['stopped']);
  if (scope !== 'moving' && scope !== 'elapsed') return clarifyBlock(block(routeReadCopy.readBoth, display));
  return explained([block(routeReadCopy[scope], { ...display, t: scope === 'moving' ? display.m : display.t })], [scope]);
}

export function motionRouteLesson(text, context, intent) {
  if (intent?.denominatorLegs && intent.timedQuestion === text) return previousRouteDenominator(text, intent, context);
  if (intent?.timedQuestion === text) return routeMetricLesson(text, intent.timedPlan, intent.model, context);
  if (motionGroupTopic(text)) return groupCalculation(text, context?.groupLog);
  if (!intent && (context?.trip || context?.tripClock) && !quantities(text).length) {
    // The initial clause may only name an unresolved scope. Use the full consumed
    // turn to give comparison options from the same preserved record.
    const comparison = routeMetricRequests(text, { single: true });
    if (comparison?.scopeOptions) return context.trip ? routeMetricLesson(text, comparison, context.trip, context)
      : clockLesson(text, context.tripClock);
  }
  if (intent?.type !== 'route' && !routeInterest(text) && !context?.trip) return null;
  if (!intent && !routeInterest(text)) return clarifyBlock(block(copy.scope));
  if (intent?.unresolved === 'actor') return { ...clarifyBlock(block(routeActorCopy)), preservePlan: true };
  const stopRead = intent?.stopRead ?? (questionPlan(text).units.length === 1 ? recordedStopRequest(text) : null);
  if (stopRead && (intent?.model || intent?.clock)) return countedStopLesson(stopRead, intent.model, intent.clock?.waiting?.value);
  if (intent?.oriented) {
    const { plan, model, problem } = intent.oriented;
    if (problem === 'actor') return { ...clarifyBlock(block(routeActorCopy)), preservePlan: true };
    if (problem && !plan) return { ...clarifyBlock(block(copy.direction)), preservePlan: true };
    return problem ? routeMetricLesson(text, plan, intent.model, context, { unresolvedDirections: true })
      : routeMetricLesson(text, plan, model, context, { keepDiagram: true });
  }
  const presumedStop = intent?.model && hypotheticalAddedStop(text, intent.model, intent.model.actor ?? intent.actor);
  if (presumedStop) return presumedStop;
  if (intent?.unresolved || !intent?.model && !intent?.clock && conditional.test(text) && refersToRoute.test(text) &&
      quantities(splitInput(text).givens).length < 2) {
    return clarifyBlock(block(intent?.unresolved === 'order' || intent?.unresolved === 'labels'
      ? copy[intent.unresolved] : copy.noRouteBase));
  }
  if (intent?.clock) return clockLesson(text, intent.clock, text, true);
  const recorded = intent?.model && !quantities(text).length && routeMetricRequests(text);
  if (recorded) {
    const model = recorded.original ? intent.originalModel ?? context?.originalTrip : intent.model;
    return model ? routeMetricLesson(text, recorded, model, context, { originalRead: recorded.original, actor: model.actor ?? intent.actor })
      : clarifyBlock(block(copy.scope));
  }
  const single = intent?.model && !quantities(text).length ? routeMetricRequests(text, { single: true }) : null;
  const read = intent?.model && !savedOriginalRoute.test(text) && !conditional.test(text) && routeExplanation(text);
  if (read && (read.kind === 'previous' || !single?.requests.some(request => request.owner))) {
    return routeCalculationRead(text, read, intent.model, context);
  }
  if (single) {
    const model = single.original ? intent.originalModel ?? context?.originalTrip : intent.model;
    if (model) return routeMetricLesson(text, single, model, context, { originalRead: single.original, actor: model.actor ?? intent.actor });
  }
  const result = routeResult(text, intent?.model);
  if (result.problem === 'actor') return clarifyBlock(block(routeActorCopy));
  if (result.problem === 'timeUnit') return clarifyBlock(block(timeUnitHelp));
  if (result.problem === 'named') return clarifyBlock(block(copy.named, { legs: result.labels.filter(Boolean).join(' / ') }));
  if (result.problem === 'notation') return clarifyBlock(block(copy.notation, { first: result.readings[0], second: result.readings[1] }));
  if (result.problem) return result.problem === 'scope' && result.model
    ? routeDraft(block(copy.scope), { model: result.model }) : clarifyBlock(block(copy[result.problem]));
  if (result.clock) return clockLesson(text, result.clock, result.query);
  const { model, query, changed, hypothetical, skipped, checkpoint, comparison, scenarioPause } = result;
  if (!hypothetical && changed && model.noStops && model.givens.some(given =>
    given.pause || given.distance?.value === 0 || given.speed?.value === 0)) {
    return { ...clarifyBlock(block(routeRequestCopy.noStop)), preservePlan: true };
  }
  const typed = !hypothetical && !changed && !checkpoint ? routeMetricRequests(query, { single: true }) : null;
  if (typed?.requests.length > 1 || typed?.requests.some(request => request.owner)) {
    return routeMetricLesson(text, typed, model, context, { originalRead: intent?.originalRead });
  }
  const metricRead = (!intent?.model || changed && !hypothetical) && routeExplanation(query);
  if (metricRead) {
    const lesson = routeCalculationRead(text, metricRead, model, context);
    if (!changed || lesson.support !== 'supported') return lesson;
    return { ...lesson,
      ...(lesson.routeProof ? { routeProof: { ...lesson.routeProof, reference: 'confirmed-route-edit', previousRecord: intent.model } } : {}),
      context: { ...lesson.context, originalTrip: context?.originalTrip ?? intent.originalModel ?? intent.model },
    };
  }
  const legs = routeReadings(model);
  const missing = legs.findIndex(leg => !leg);
  if (!legs.length) return clarifyBlock(block(copy.missing, { n: 1 }));
  if (missing >= 0) return hypothetical ? clarifyBlock(block(copy.hypothesis)) : incompleteLeg(model, legs, missing, query);
  const { distance, elapsed, moving } = routeSums(legs);
  if (!Number.isFinite(elapsed) || elapsed <= 0) return clarifyBlock(block(copy.quantity));
  if (comparison !== undefined && !matchesReading(elapsed, comparison)) return clarifyBlock(block(copy.clockConflict.map(line => line + ' ' +
    showNumber(elapsed) + ' s ≠ ' + showNumber(comparison) + ' s.')));
  const askMoving = motionOnlyWords(query) || namedMotionOnly.test(query) ||
    model.checkpointLog && counterMoving.test(query);
  const askBoth = askMoving && fullTrip.test(query) && asksTogether.test(query);
  const readings = (askMoving ? [moving ? avgLine('moving', distance, moving) : block(copy.noMoving)] : []);
  if (!askMoving || askBoth) readings.push(avgLine(skipped ? 'moving' : 'elapsed', distance, elapsed, hypothetical));
  if (/\b(?:including and excluding|with and without)\b/iu.test(query) && !askMoving) {
    readings.push(moving ? avgLine('moving', distance, moving) : block(copy.noMoving));
  }
  const refs = [...new Set([...query.matchAll(labelRef)].map(match => match[1].toUpperCase()))];
  if (refs.length > 1) return clarifyBlock(block(copy.named, { legs: refs.join(' / ') }));
  const leg = /(?:\b(?:during |in |for )?(?:the )?(first|second|third|fourth|fifth|sixth) (?:leg|stage|segment)|\btramo\s*([1-6])|第([一二三四五六1-6])段)/iu.exec(query);
  const index = refs.length ? knownIndex(model, refs[0]) : leg ? ordinal[(leg[1] ?? leg[2] ?? leg[3]).toLowerCase()] : -1;
  const selected = Boolean(leg || refs.length);
  if (selected && !legs[index]) return refs.length ? clarifyBlock(block(copy.named, { legs: model.labels?.filter(Boolean).join(' / ') || refs[0] }))
    : clarifyBlock(block(copy.quantity));
  const side = /\b(before|after) (?:the )?(?:(first|second|last) )?(?:stop|pause|rest|wait)\b|(?:停留|休息)(前|[后後])/iu.exec(query);
  if (!side && /\b(?:before|after)\b[^!?]{0,36}\b(?:leg|stage|segment)\b/iu.test(query)) return clarifyBlock(block(copy.scope));
  const stops = legs.flatMap((entry, i) => entry.pause ? [i] : []);
  const boundary = side?.[2] === 'first' ? stops[0] : side?.[2] === 'second' ? stops[1] : side?.[2] === 'last'
    ? stops.at(-1) : stops.length === 1 ? stops[0] : undefined;
  const beforeStop = side?.[1] === 'before' || side?.[3] === '前';
  const subset = side && boundary !== undefined ? (beforeStop ? legs.slice(0, boundary) : legs.slice(boundary + 1)) : null;
  if (side && !subset?.length || !selected && !side && /\b(?:before|after|during)\b[^!?]*\b(?:leg|segment|stage|lap|minutes?|seconds?)\b/iu.test(query)) {
    return clarifyBlock(block(copy.scope));
  }
  if (!selected && !side && !askMoving && restrictedScope.test(query) &&
      !/\b(?:with and without|including and excluding)\b/iu.test(query)) return clarifyBlock(block(copy.scope));
  const partial = subset && routeSums(subset);
  const plainTotal = !speedQuestion.test(query) && motionQuestion.test(query);
  const scope = selected ? { distance: legs[index].distance, elapsed: legs[index].time } : partial ??
    { distance, elapsed: askMoving && !askBoth ? moving : elapsed };
  const parts = plainTotal ? [block(copy.totals, { d: showNumber(scope.distance), t: showNumber(scope.elapsed) })]
    : selected ? [describeLeg(legs[index], index, model.givens[index], model.labels?.[index]),
    avgLine('interval', legs[index].distance, legs[index].time)]
    : partial ? [avgLine('interval', partial.distance, partial.elapsed)] : readings;
  if (stops.length && /\b(?:when|what times?|which interval)\b[^?]{0,65}\b(?:pause|stop|rest|wait)\b/iu.test(query)) {
    let time = 0;
    const ranges = legs.flatMap(leg => {
      const start = time;
      time += leg.time;
      return leg.pause ? [showNumber(start) + '–' + showNumber(time) + ' s'] : [];
    });
    parts.push(block(copy.stoppedBetween, { ranges: ranges.join(' · ') }));
  }
  const why = isShortWhy(query) || /\bwhy\b|为什么|為什麼|por qu[eé]|なぜ|왜/iu.test(query);
  const checkReport = model.checkpointLog && (counterReport.test(query) || checkpoint);
  const counterRange = model.checkpointLog && counterGraph.test(query) && askMoving;
  const explanation = skipped ? block(hypothetical ? copy.conditionalStop : copy.skipped)
    : hypothetical ? block(scenarioLabel) : intent?.originalRead ? block(copy.originalRead) : changed ? block(copy.changed, { n: model.labels?.[changed - 1] ?? changed }) : checkReport
      ? block(counterTimes, { elapsed: showNumber(elapsed), moving: showNumber(moving) })
      : counterRange ? block(keepCounter) : why ? block(copy.why) : parts.shift();
  const unitRequests = [...query.matchAll(/(?:\bin\s+|\bi meant\s+|用|以)(km\s*\/\s*h|cm\s*\/\s*s|m\s*\/\s*s|mph|mi\s*\/\s*h|ft\s*\/\s*s|knots?)(?=$|[\s?!,.;，。；])/giu)]
    .map(match => match[1].replace(/\s/gu, '').toLowerCase());
  const conversions = { 'm/s': 1, 'km/h': 3.6, 'cm/s': 100 };
  if (unitRequests.some(unit => !Object.hasOwn(conversions, unit)) || unitRequests.length && plainTotal) {
    return clarifyBlock(block(copy.speedUnits));
  }
  const activeRates = selected || partial || !askMoving ? [scope.distance / scope.elapsed]
    : [...(moving ? [distance / moving] : []), ...(askBoth ? [distance / elapsed] : [])];
  const displayed = [...new Set(unitRequests)].filter(unit => unit !== 'm/s').flatMap(unit =>
    activeRates.map(rate => {
      const original = showNumber(rate), alternate = showNumber(rate * conversions[unit]);
      const sign = matchesReading(Number(original) * conversions[unit], Number(alternate)) ? '=' : '≈';
      return original + ' m/s ' + sign + ' ' + alternate + ' ' + unit;
    }));
  const conversion = displayed.length ? block(Array(6).fill(displayed.join(' · '))) : null;
  if (conversion) parts.unshift(conversion);
  if (changed && !selected && !speedQuestion.test(query) && !motionQuestion.test(query) && movingWord.test(query)) {
    parts.unshift(describeLeg(legs[changed - 1], changed - 1, model.givens[changed - 1], model.labels?.[changed - 1]));
  }
  if (scenarioPause) {
    parts.unshift(block(copy.pauseComparison, {
      times: showNumber(scenarioPause.multiplier), old: showNumber(scenarioPause.before), value: showNumber(scenarioPause.after),
    }));
    if (askMoving) parts.push(block(routeReadCopy.effect));
  }
  const details = scenarioPause ? [] : legs.map((entry, i) => describeLeg(entry, i, model.givens[i], model.labels?.[i]));
  const pauseIntervals = [];
  if (checkReport || counterGraph.test(query) || /\b(?:when (?:it )?stopp|when did .*stop|when (?:it )?was stationary)\w*/iu.test(query)) {
    let time = 0;
    for (const entry of legs) {
      if (entry.pause) pauseIntervals.push(showNumber(time) + '–' + showNumber(time + entry.time) + ' s');
      time += entry.time;
    }
  }
  const pauseCopy = ['Stopped during: ', 'Paradas: ', '停留时段：', '停留區間：', '停止区間：', '정차 구간: '];
  const paused = pauseIntervals.length ? [block(pauseCopy.map(label => label + pauseIntervals.join(' · ')))] : [];
  const remaining = [...parts, ...paused, ...details, block(copy.why)].filter(part => part.lines[2] !== explanation.lines[2]).slice(0, 5);
  const readsRecordedRoute = Boolean(intent?.model && model === intent.model && model === context?.trip);
  const narrowlyRead = !changed && !hypothetical && narrowRouteRead(query, { selected, partial, askMoving, unitRequests, plainTotal, model });
  return verifiedBlocks(block(copy.hint), explanation, remaining, {
    context: { trip: hypothetical || intent?.originalRead ? context?.trip ?? intent?.model : model,
      originalTrip: context?.originalTrip ?? intent?.originalModel ??
        (intent?.originalRead || !intent?.model ? model : undefined),
      routeTimeBasis: hypothetical || intent?.originalRead ? context?.routeTimeBasis :
        selected || plainTotal || partial || skipped ? undefined :
          askBoth || /\b(?:with and without|including and excluding)\b/iu.test(query) ? 'both' : askMoving ? 'moving' : 'elapsed' },
    ...(hypothetical || intent?.originalRead || readsRecordedRoute ? { preservePlan: true, ...(hypothetical ? { coaching: true, branchScope: 'hypothesis' } : {}) }
      : routeVisual(model, legs)),
    ...(narrowlyRead ? { routeProof: routeProof(text, model, [{ id: 0, metric: narrowlyRead }],
      [{ id: 0, metric: narrowlyRead, answer: conversion ?? explanation }]) } : {}),
    ...(changed || skipped || checkpoint ? { routeSourceEdit: true } : {}),
    ...(!hypothetical && !intent?.originalRead && !selected && !partial && !skipped && !plainTotal ? { routeAverageRecord: model } : {}),
    sources: [source('physics.distance.route-average', '分段路程与平均速率')],
  });
}

const practicePrompt = [
  'A cart travels {d1} m in {t1} s, stops for {pause} s, then travels {d2} m in {t2} s. What is its average speed for the whole trip in m/s?',
  'Un carro recorre {d1} m en {t1} s, se detiene {pause} s y recorre {d2} m en {t2} s. ¿Cuál es su rapidez media de todo el viaje en m/s?',
  '小车在 {t1} s 内行进 {d1} m，停留 {pause} s，再在 {t2} s 内行进 {d2} m。全程平均速率是多少 m/s？',
  '小車在 {t1} s 內行進 {d1} m，停留 {pause} s，再在 {t2} s 內行進 {d2} m。全程平均速率是多少 m/s？',
  '台車は {t1} s で {d1} m 進み、{pause} s 止まった後、{t2} s で {d2} m 進みます。全行程の平均の速さは何 m/s ですか。',
  '수레는 {t1} s 동안 {d1} m 이동해 {pause} s 멈췄다가 {t2} s 동안 {d2} m를 더 이동했습니다. 전체 평균 속력은 몇 m/s인가요?',
];
const practiceFeedback = [
  'Add the distances and all three durations. The pause adds time only.',
  'Suma las distancias y los tres tiempos. Durante la parada solo se suma tiempo.',
  '把两段路程相加，除以包括停留在内的三段用时之和。',
  '把兩段路程相加，除以包括停留在內的三段用時之和。',
  '移動距離を足し、停止を含む三つの時間の合計で割ります。',
  '두 이동 거리를 더해 정차를 포함한 세 구간의 시간 합으로 나눕니다.',
];

export function routePracticeCopy(d1, t1, pause, d2, t2) {
  const equation = '(' + d1 + ' + ' + d2 + ') m ÷ (' + t1 + ' + ' + pause + ' + ' + t2 + ') s = '
    + showNumber((Number(d1) + Number(d2)) / (Number(t1) + Number(pause) + Number(t2))) + ' m/s';
  return { prompt: block(practicePrompt, { d1, t1, pause, d2, t2 }).lines, hint: copy.hint,
    feedback: practiceFeedback.map(line => line + ' ' + equation) };
}

export function routePractice(random) {
  const t1 = random(3, 7), pause = random(2, 6), t2 = random(3, 9), speed = random(2, 6);
  const d1 = t1 * random(1, speed);
  const d2 = (t1 + pause + t2) * speed - d1;
  const practice = routePracticeCopy(d1, t1, pause, d2, t2);
  return numericPractice('avg-route-' + [d1, t1, pause, d2, t2].join('-'), practice.prompt[2], speed, practice.feedback[2],
    { units: ['m/s', '米/秒', '米每秒'] });
}
