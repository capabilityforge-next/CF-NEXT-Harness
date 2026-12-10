import {
  clarify, isFoundation, NUMBER, numberAfter, numericPractice, parseDecimalNumber, parseNumber, showNumber,
  skill, source, supported, topic, unsupported, within,
} from './common.mjs';
import { checkRouteWork, motionGroupTopic, motionRouteLesson, routeInterest, routePractice } from './motion-route.mjs';
import { attemptFeedback, block, clarifyBlock, verifiedBlocks } from '../i18n/lesson-blocks.mjs';
import { clearQuestionLead } from './question-coverage.mjs';
import { LEARNING_ATTEMPT, learnerAttempt } from './learner-attempt.mjs';

const topics = [
  topic('motion', '一维匀速', '观察物体在同一直线上的位置怎样随时间变化。', '小车从 3 米处出发，以 -2 米/秒匀速运动，4 秒后在什么位置？'),
  topic('velocity', '位置图的斜率', '用两个时刻的位置求匀速运动的速度。', '小车做匀速运动。2 秒时在 3 米处，6 秒时在 11 米处，速度是多少？'),
  topic('distance', '位移和路程', '比较带方向的位移和实际走过的长度，进阶可看两段匀速。', '小车从原点以 -3 米/秒匀速运动 4 秒，为什么位移为负而路程不为负？'),
];

export const physics = skill('physics', '物理', '一维运动、方向与量纲', '同一直线上的匀速位置与速度，及单段或两段匀速的位移和路程', topics,
  ['motion'], ['uniform-motion', 'position-slope', 'distance-displacement']);

const uniform = /[匀勻]速|恒定速度|速度(?:恒定|保持不变)|constant velocity|constant speed|uniform (?:motion|velocity)|velocidad constante|等速(?:直線)?運動|등속\s*운동/iu;
const nonuniform = /(?:非|不|不是)[匀勻]速|\b(?:non[- ]?uniform|(?:not|never)\s+(?:(?:have|at|a|move|moving)\s+){0,3}(?:uniform|constant (?:velocity|speed)))\b|no (?:es )?(?:de )?velocidad constante|等速(?:直線)?運動(?:では(?:ありません|ない)|でない)|등속\s*운동이\s*아니/iu;
const initialRate = /\b(?:initial|starting)\s+(?:speed|velocity)\b|\bstart(?:s|ed)?\s+(?:out\s+)?at\s*[-+]?(?:\d|\.\d)\s*m\s*\/\s*s\b|(?:初始|起始)(?:速度|速率)|初速度|초기\s*속[도력]/iu;
const varyingRate = [
  /\b(?:accelerat\p{L}*|decelerat\p{L}*|slows?\s+down|speeds?\s+up)\b/iu,
  /\b(?:speed|velocity)\s+(?:(?:is|was)\s+(?:not|never)\s+|(?:isn|wasn)['’]t\s+)(?:always\s+)?(?:constant|steady|the same)\b/iu,
  /\b(?:speed|velocity)\s+(?:(?:does|did)\s+not\s+(?:remain|stay)\s+constant|(?:varies|varied|changes|changed)\s+(?:during|over|throughout)|is\s+variable)\b/iu,
  /\b(?:velocidad|rapidez)\s+(?:(?:no (?:es|era|se mantiene))\s+constante|varía|es variable)\b/iu,
  /(?:速度|速率)\s*(?:(?:并|並)?(?:不是|不再|非|不)(?:一直|保持|为|為)?(?:匀速|勻速|恒定|恆定|固定)|随时间变化|隨時間變化)/u,
  /(?:速さ|速度)(?:は|が)?\s*(?:一定では(?:ない|ありません)|一定でない|変化する|変化します)|속[도력](?:이|가|는|은)?\s*일정하지\s*않/u,
];
const varyingRateHelp = '速度不是恒定的。请给出各段恒定速度及用时，或各段的路程。';
const velocityWord = /速度|velocity|speed|m\s*\/\s*s|(?:公尺|米)\s*(?:\/|每)\s*秒/iu;
const motionWord = /运动|小车|起点|初始位置|位置|秒后|时刻|motion|origin|position|\bposici[oó]n (?:inicial|final)\b/iu;
const numberBoundary = '(?![\\d./^⁰¹²³⁴⁵⁶⁷⁸⁹₀-₉]|[eE][+-]?\\d)';
const mUnit = '(?:(?:公尺|米)(?!\\s*(?:\\/|每)\\s*秒)|m(?![\\w]|\\s*[/^]))';
const secUnit = '(?:秒|s(?![a-z]))';
const velocityUnit = '(?:(?:公尺|米|m)\\s*(?:\\/|每)\\s*(?:秒|s))';
const setting = '\\s*(?:改成|改[为為]|[设設][为為]|[设設]成|[换換]成|[变變]成|[变變][为為]|等[于於]|[为為]|是|在|(?:a|en)\\b|to|of|is|=|:)?\\s*';
const accelerationUnit = /(?:m\s*\/\s*s|(?:公尺|米)\s*(?:\/|每)\s*秒)\s*(?:\^|\*{2}|[²³23]|平方)/iu;
const partialUnits = /(?:\d|[+\-])\s*(?:km|cm|mm|ms|minutes?|hours?|mins?|hrs?|千米|公里|厘米|毫米|分钟|小时|mph|feet|ft)(?![a-z])/iu;
const snapshot = new RegExp('(' + NUMBER + ')\\s*' + secUnit + '\\s*(?:时|的时候|,)?\\s*(?:在|位置(?:为|是|在)?|处于|at)\\s*(' + NUMBER + ')\\s*' + mUnit, 'giu');
const englishSeconds = 's(?:ec(?:ond)?s?)?\\b';
const englishMeters = '(?:m|met(?:er|re)s?)\\b(?!\\s*[/^])';
const movingInEnglish = /\b(?:moves?|travels?|rolls?|walks?|drives?|goes?)\b/iu;
const constantQuantity = /\bconstant(?:\s+(?:speed|velocity)\s+(?:of|is))?\s+(?=[+\-]?[\d.])/iu;
const bearings = 'left|right|east|west|north|south';
const headingWords = '(?:moves?|moving|travels?|traveled|travelling|traveling|rolls?|rolling|goes?|going|heading)';
const bearingStarts = new RegExp('\\b' + headingWords + '\\s+(?:due\\s+|(?:to|towards?)\\s+(?:the\\s+)?)?(' + bearings + ')\\b', 'giu');
const bearingAfterSpeed = new RegExp('(?:' + velocityUnit + ')\\s+(?:due\\s+)?(' + bearings + ')\\b(?!\\s+(?:is|as)\\s+positive)', 'giu');
const signedHeading = new RegExp('\\b' + headingWords + '\\s+in (?:the )?(positive|negative)(?:\\s+x)?\\s+direction\\b', 'giu');
const towardSignedEnd = new RegExp('\\b' + headingWords + '\\s+(?:towards?|to)\\s+(?:the\\s+)?(positive|negative)\\s+end\\b', 'giu');
const axis = new RegExp('\\b(?:take|taking|choose|choosing|use|using|with|consider|let)\\s+(?:the\\s+)?(' + bearings + ')\\s+(?:(?:as|be) (?:the )?)?positive\\b|\\b('
  + bearings + ')\\s+is(?: the)? positive\\b', 'giu');
const motionDirection = '速率只有大小。请说明物体实际朝哪边运动，或直接给出带正负号的速度。仅指定坐标正方向还不能算出位置。';
const motionConflict = '这段话里的位置、速度或时间有多个读法。请只写一组条件，或分开写清每个数值对应的量。';
const opposingHeading = { left: 'right', right: 'left', east: 'west', west: 'east', north: 'south', south: 'north' };
const reversing = /\b(?:reverse|flip)\s+(?:the|its)\s+direction\b|\b(?:move|go)\s+in\s+the\s+opposite\s+direction\b/iu;
const sameDirection = /\b(?:in (?:the )?same direction|keep(?:ing)? (?:the )?same direction)\b/iu;
const reviewedMotionConcept = /^(?:解释|为什么|(?:什么(?:叫|是))|怎么区分|.*(?:有什么区别|是什么意思))|^(?:explain|what (?:is|are)|what is the difference)\b/iu;
const limitedMotionScope = /\b(?:while|during|after|before)\s+(?:(?:it|they|the (?:cart|car|scooter|robot|object))\s+(?:(?:was|is|were|are)\s+)?|the )?(?:moving|travell?ing|stopping|stopped|resting|moves?|stops?|pause)\b|\b(?:moving|travell?ing|stopped|resting)\s+(?:time\s+)?only\b|\b(?:the (?:first|second|last|moving|stopped|entire) (?:leg|stage|segment|interval|phase|trip)|(?:including|excluding) (?:the )?(?:stop|rest|pause))\b|(?:仅|只)(?:看|算)?(?:运动|移[动動]|停下|休息)(?:的|[时時])|(?:前|后一|後一|第[一二])段|(?:solo|solamente) (?:mientras|durante)|(?:durante|mientras) (?:estaba |está )?(?:se mueve|en movimiento|detenido)/iu;
const englishTime = '(?:t(?:ime)?\\s*=\\s*)?';
const englishPosition = '(?:(?:[a-z]+\\s+){0,7}(?:was|is)\\s+(?:located\\s+)?(?:at\\s+)?(?:x\\s*=\\s*)?|(?:x|position)\\s*=\\s*)';
const englishSnapshot = new RegExp('\\bat\\s+' + englishTime + '(' + NUMBER + ')' + numberBoundary
  + '\\s*' + englishSeconds + '\\s*,?\\s*' + englishPosition + '(' + NUMBER + ')' + numberBoundary
  + '\\s*' + englishMeters, 'giu');
const englishObservation = '(?:\\bposition at\\b|\\blook at\\b|\\bwhat about at\\b|\\bjump to\\b|\\b(?:check|read) (?:the )?(?:same |current )?graph at\\b|\\bshow (?:me )?(?:where it (?:was|is) at|the position at)\\b)'
  + '\\s*(?:exactly\\s*)?' + englishTime;
const originLabels = '(?:起点|初始位置|出发位置|起始位置|\\b(?:initial|starting) (?:position|coordinate)\\b|(?<![a-z0-9])(?:x0|x₀|origin)(?![a-z0-9]))';
const velocityLabels = '(?:速度(?!大小)|(?<![a-z0-9])(?:v|velocity)(?![a-z0-9]))';
const speedLabels = '(?:速度大小|速率|\\bspeed\\b)';
const naturalRate = '\\bat(?:\\s+(?:a|an))?(?:\\s+constant)?';
const timeLabels = '(?:[运運][动動][时時][长長]|物理[时時][间間]|(?<!动画)(?<!動畫)(?<!播放)[时時][间間]|[时時]刻|(?<!animation )(?<!playback )(?<![a-z0-9])(?:t|time|duration|tiempo(?: transcurrido)?|duraci[oó]n)(?![a-z0-9]))';
const timeUnit = '(?:秒|' + englishSeconds + ')';
const explicitSeconds = new RegExp('(?<![\\p{L}\\p{N}_.])(' + NUMBER + ')' + numberBoundary
  + '\\s*(?:' + timeUnit + '|segundos?\\b|秒間|초)', 'giu');
// The numeric parser cannot assign a time role to a quantity written in words.
const writtenSeconds = [
  /\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|(?:thir|four|fif|six|seven|eigh|nine)teen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|half (?:a|one)|a quarter of a|a couple of|a few|several)(?:\s+|[-‑])(?:seconds?|secs?|s)\b/iu,
  /\b(?:cero|un[oa]?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|diecis[eé]is|diecisiete|dieciocho|diecinueve|veinte|treinta|medio|unos)\s+segundos?\b/iu,
  /[零〇一二两兩三四五六七八九十百千万萬半]+\s*秒/u,
  /(?:영|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열|반)\s*초(?![등기])/u,
];
const timeEdit = [
  /^(?:(?:please|now)\b[,\s]*){0,2}(?:(?:keep|maintain)\b[^.!?]{1,65}[.;]\s*)?(?:set|change|adjust|update|shorten|extend|increase|decrease)\s+(?:(?:the|its)\s+)?(?:(?:total|travel|motion|elapsed)\s+)?(?:t|time|duration)\b/iu,
  /^(?:cambia|ajusta|pon|establece)\s+(?:(?:el|la)\s+)?(?:t|tiempo(?: transcurrido)?|duraci[oó]n)\b/iu,
  /^(?:请|請)?\s*(?:把|将|將)?\s*(?:(?:运动|運動|总|總|总运动|總運動)\s*)?(?:时间|時間|时长|時長)\s*(?:改|设|設|换|換|调|調)/u,
];
const observationAtStart = '\\bat\\b\\s+(?=(?:t(?:ime)?\\s*=|[+\\-]?\\d+(?:\\.\\d+)?\\s*' + englishSeconds + '\\s*,\\s*(?:where|what)))'
  + englishTime;
const observeTime = englishObservation + '|' + observationAtStart;
const timeObservation = new RegExp('(?:' + observeTime + ')\\s*' + NUMBER + numberBoundary + '\\s*' + englishSeconds, 'iu');
const positionLabel = '\\b(?:x\\s*=|(?:position|coordinate)\\s*(?:=|is\\b|was\\b))\\s*';
const labelledPosition = new RegExp(positionLabel + '(?:at\\s+)?(?=[+-]?(?:\\d|[.,])|[+-])', 'iu');
const explicitCoordinate = /\bx\s*=\s*(?=[^\s?])/iu;
const reportTime = '\\b(?:t|time)\\s*=\\s*(' + NUMBER + ')' + numberBoundary + '\\s*' + englishSeconds;
const reportPosition = positionLabel + '(' + NUMBER + ')' + numberBoundary + '\\s*' + englishMeters;
const labelledTimePosition = new RegExp(reportTime + '\\s*(?:[,;]\\s*|and\\s+)?' + reportPosition, 'giu');
const labelledPositionTime = new RegExp(reportPosition + '\\s*(?:[,;]\\s*|(?:at|and)\\s+)?' + reportTime, 'giu');
const explicitPositions = new RegExp('(?<![\\p{L}\\p{N}./+-])(' + NUMBER + ')' + numberBoundary +
  '\\s*(?:' + englishMeters + '|' + mUnit + ')', 'giu');
const comparesObservation = /\b(?:agree|match|fit|consistent|compatible|both (?:be|right|correct|hold)|same (?:motion|position|line|reading|time))\b|coincid\p{L}*|一致|同[时時]成立|両[方立]|合っています|일치|둘 다/iu;
const hasPositionClaim = text => explicitCoordinate.test(text) || labelledPosition.test(text);
const explicitExerciseMotion = /\b(?:worksheet|my (?:problem|diagram|data)|this (?:exercise|problem|diagram))\b|(?:这道|這道|原)(?:题|題)|この問題|이 문제/iu;
const missingMotionTerms = /\b(?:not (?:recorded|given|known|provided|stated)|missing|unknown|left blank)\b|(?:未知|没有记录|沒有記錄|未給|未给|缺[少失]|不明|모르)/iu;
const clockHelp = '请写清是改总运动时长，还是查看某一时刻，并用秒给出一个完整数值。';
const intervalHelp = '请指出要算哪一段，给出这段的路程和用时，或每个阶段的恒定速率及持续时间。只算运动部分时，停留时间不计入。';
const unresolvedMotion = '这道运动题还没有核对过。请说明要算的量，并给出对应阶段的数值和单位。原题保留。';

export function motionIntervalFollowUp(text) {
  return !/\d/u.test(text) && limitedMotionScope.test(text);
}

export function motionTimeAction(text) {
  if (timeEdit.some(pattern => pattern.test(text))) return 'duration';
  const normalized = normalizeMotionNumbers(text);
  if (normalized !== null && (timeObservation.test(normalized) || reportedPositions(normalized).length === 1 ||
      hasPositionClaim(normalized) && (comparesObservation.test(normalized) || [...normalized.matchAll(explicitSeconds)].length))) {
    return 'observation';
  }
  return null;
}

export function motionDistanceRead(text, sourceText) {
  const question = clearQuestionLead(text);
  if (/\d|\b(?:if|instead|new|different|another|other|earlier|previous|original|suppose|assuming|back|returns?|turns?|reverses?|second segment|used to)\b|如果|假设|仮に|만약/iu.test(question)) return false;
  const actor = /^how far (?:did|does|has|is|was) (?:the |this |that |a |an )?([a-z-]+(?: [a-z-]+){0,3}?) (?=travel\w*|move\w*|roll\w*|go\b|from\b)/iu.exec(question)?.[1];
  if (actor && !/^(?:it|they|he|she)$/iu.test(actor) && typeof sourceText === 'string' &&
      !new RegExp('\\b' + actor + '\\b', 'iu').test(sourceText)) return false;
  return /^(?:how far (?:did|does|has|is|was)\b[^?!]{0,100}\b(?:travel\w*|move\w*|roll\w*|go|from (?:where it started|(?:its |the )?start(?:ing (?:point|position))?))\b|how far from (?:where it started|(?:its |the )?start(?:ing (?:point|position))?)\b|what (?:is|was) (?:its |the )?distance (?:travel\w*|covered|from (?:its |the )?start)\b)/iu.test(question) ||
    /^(?:[从從]起[点點](?:到现在|到現在)?|这段|這段).{0,16}(?:路程|走了多[远遠])|^(?:cu[aá]nto se (?:movi[oó]|desplaz[oó])|qu[eé] distancia recorri[oó])|^(?:出発点から.{0,18}(?:どれだけ|道のり)|출발점에서.{0,18}(?:얼마나|이동 거리))/iu.test(question);
}

const readTravelHint = [
  'Subtract the starting position from the observed position. The sign gives the direction.',
  'Resta la posición inicial a la observada. El signo indica la dirección.',
  '用观察到的位置减起点。位移的正负号给出方向。', '用觀察到的位置減起點。位移的正負號給出方向。',
  '観測位置から出発位置を引きます。符号が向きを表します。', '관측 위치에서 출발 위치를 빼세요. 부호가 방향을 알려 줍니다.',
];
const readTravelFacts = [
  'In {time} s it traveled {distance} m. The displacement is {position} − ({origin}) = {delta} m{direction}.',
  'En {time} s recorrió {distance} m. El desplazamiento es {position} − ({origin}) = {delta} m{direction}.',
  '{time} 秒内走了 {distance} m。位移为 {position} −（{origin}）= {delta} m{direction}。',
  '{time} 秒內走了 {distance} m。位移為 {position} −（{origin}）= {delta} m{direction}。',
  '{time} 秒間の道のりは {distance} m です。変位は {position} −（{origin}）= {delta} m{direction}。',
  '{time}초 동안 이동한 거리는 {distance} m예요. 변위는 {position} − ({origin}) = {delta} m{direction}.',
];
const motionOrientation = {
  '-1': [' in the negative x direction', ', en la dirección negativa de x', '，沿 x 轴负方向', '，沿 x 軸負方向', 'で、x 軸の負の向きです', '로 x축 음의 방향이에요'],
  0: [', so there is no change in position or direction of displacement', ', por lo que la posición no cambia y el desplazamiento no tiene dirección',
    '，位置未变，没有位移方向', '，位置未變，沒有位移方向', 'で、位置は変わらず、変位の向きはありません', '로 위치가 바뀌지 않아 변위 방향이 없어요'],
  1: [' in the positive x direction', ', en la dirección positiva de x', '，沿 x 轴正方向', '，沿 x 軸正方向', 'で、x 軸の正の向きです', '로 x축 양의 방향이에요'],
};

function readCheckedTravel(scene, context, topicId) {
  const time = scene.cursor ?? scene.time;
  const displacement = scene.velocity * time;
  const shown = { time: showNumber(time), distance: showNumber(Math.abs(displacement)), delta: showNumber(displacement),
    origin: showNumber(scene.origin), position: showNumber(scene.origin + displacement) };
  const direction = motionOrientation[Math.sign(displacement)];
  return verifiedBlocks(block(readTravelHint), block(readTravelFacts.map((line, i) => line.replace('{direction}', direction[i])), shown), [],
    { preservePlan: true, doNotRank: true, context,
      sources: [source('physics.' + topicId, topics.find(entry => entry.id === topicId).title)] });
}
const mismatchedUnits = [
  [originLabels, `${secUnit}|${velocityUnit}`],
  [velocityLabels, `${mUnit}|${secUnit}`],
  [speedLabels, `${mUnit}|${secUnit}`],
  [timeLabels, `${mUnit}|${velocityUnit}`],
].map(([label, unit]) => new RegExp(label + setting + NUMBER + numberBoundary + '\\s*(?:' + unit + ')', 'iu'));

const legNumber = new Map([['一', 0], ['1', 0], ['first', 0], ['二', 1], ['2', 1], ['second', 1]]);
const legCue = /第[一二三四五六七八九十\d]+段|两段匀速|分段匀速|\b(?:first|second|third|fourth) (?:leg|segment)\b/iu;
const legStart = /第([一二三四五六七八九十\d]+)段|\b(first|second|third|fourth) (?:leg|segment)\b/giu;
const legTerms = new RegExp('^\\s*以\\s*(' + NUMBER + ')' + numberBoundary + '\\s*' + velocityUnit
  + '\\s*匀速(?:运动|行进|行驶)(?:了|持续)?\\s*(' + NUMBER + ')' + numberBoundary + '\\s*' + secUnit, 'iu');
const legEdit = new RegExp('^\\s*(速度|时长|持续时间)' + setting + '(' + NUMBER + ')' + numberBoundary, 'iu');
const sign = '(?=[+-])';
const englishLegTerms = new RegExp('^\\s*(?:it\\s+)?(?:moves?|travels?|rolls?) at (?:constant velocity )?(' + sign + NUMBER + ')'
  + numberBoundary + '\\s*' + velocityUnit + '\\s+for\\s+(' + NUMBER + ')' + numberBoundary + '\\s*' + englishSeconds, 'iu');
const englishLegEdit = new RegExp('^\\s+(velocity|duration)' + setting + '(' + NUMBER + ')' + numberBoundary, 'iu');
const verificationOfLegs = /位移|路程|终点|掉头|再算|同方向|反方向|方向|第一段|第二段|\b(?:displacement|total distance|final position)\b/iu;
const distanceQuestion = /路程|\bdistance travell?ed\b|\btotal distance\b|\bhow far\b[^.!?]*\b(?:move[ds]?|travels?|travell?ed|roll(?:s|ed)?|walk(?:s|ed)?|run|ran|gone|go)\b/iu;
const positionOrDisplacement = /位移|(?:终点|最终|最后)(?:的)?位置|\b(?:displacement|(?:final|ending) (?:position|coordinate)|where (?:does|did|will|is))\b/iu;
const crossingQuestion = /\b(?:when (?:does|did|will|would|can)|(?:at )?what time|how (?:much time|long)(?! after))\b[^!?]*\b(?:cross\w*|reach\w*|pass\w*)\b|(?:什[么麼]时[候间間]|多[长長]时间|几点|哪[个個]时刻|多少秒).{0,24}(?:到达|經過|经过|穿过|通过)|(?:到达|經過|经过|穿过|通过).{0,22}(?:需要多久|需要多少秒|的时刻|的时间)/iu;
const crossingPosition = '(?:(?<![a-z0-9])x\\s*=|坐标\\s*(?:为|是|=)|\\b(?:position|coordinate)\\s*(?:of|=))';
const missingCrossing = '请确认要经过的坐标，以及同一段匀速运动的起点、带方向的速度和运动时长。';

const spanishTimeEdit = /^\s*(?:cambia|ajusta|pon|establece)\s+(?:el\s+)?(?:t|tiempo(?: transcurrido)?)\s*(?:a\b|en\b|=)\s*(?=[+\-.,\d])/iu;

export function detectPhysics(text) {
  if (routeInterest(text) || motionGroupTopic(text)) return 'distance';
  if (crossingQuestion.test(text) && /原点|原點|\borigin\b|\bx\s*=/iu.test(text)) return 'motion';
  if (legCue.test(text) || distanceQuestion.test(text) || /位移|displacement/iu.test(text)) return 'distance';
  if (/位置图.*斜率|求(?:它的)?速度|速度是多少|哪个更快|slope of|\b(?:calculate|find) (?:the |its )?velocity\b|\bwhat (?:is|was) (?:the |its )?velocity\b/iu.test(text)) return 'velocity';
  if (uniform.test(text) || spanishTimeEdit.test(text) || motionWord.test(text) || velocityWord.test(text) || text.search(bearingStarts) >= 0 || reversing.test(text)) return 'motion';
  return null;
}

// Commas between adjacent digits are decimal marks for supported metre/second quantities.
const decimalToken = /[+-]?\d+(?:[.,]\d+)+/gu;
const brokenDecimalComma = /[\d+-],(?:\s*[+\-.\d]|\s*(?:(?:m|s)\b|公尺|米|秒|$))/iu;

function normalizeMotionNumbers(text) {
  let ambiguous = false;
  const normalized = text.replace(decimalToken, (token) => {
    if (!token.includes(',')) return token;
    if (!/^[+-]?\d+,\d+$/u.test(token) || parseDecimalNumber(token) === undefined) {
      ambiguous = true;
      return token;
    }
    return token.replace(',', '.');
  });
  return ambiguous || brokenDecimalComma.test(normalized) ? null : normalized;
}

function measure(text, prefixes, unit) {
  // A labelled quantity with a broken numeric token cannot quietly reuse the old value.
  const labelled = new RegExp('(?:' + prefixes + ')(?=\\s*(?:[+-]?(?:\\d|[.,]\\d)|[+-](?:\\s|$)))', 'giu');
  const wholeToken = '(?![\\d/^%‰°₀-₉⁰¹²³⁴⁵⁶⁷⁸⁹]|[eE][+-]?\\d|\\.(?!\\s+(?!\\s*\\d)|$))';
  const literal = new RegExp('^\\s*(' + NUMBER + ')' + wholeToken + '(?=\\s|[!?;,:。]|\\.|$|' + unit + ')', 'iu');
  const malformed = [...text.matchAll(labelled)].some((match) => {
    const token = literal.exec(text.slice(match.index + match[0].length))?.[1];
    return parseNumber(token) === undefined;
  });
  if (malformed) return null;
  return numberAfter(text, prefixes, '(?:\\s*' + unit + ')?');
}

function scalarDistanceLesson(text) {
  const requested = text.replace(/\b(?:not|rather than)\s+(?:the\s+)?displacement\b|而非位移|不(?:是|求|用)位移/giu, '');
  if (!distanceQuestion.test(text) || positionOrDisplacement.test(requested)) return null;
  const speedUnit = '\\s*' + velocityUnit + '(?![\\w/^])';
  const statedSpeed = numberAfter(text, speedLabels + setting, speedUnit);
  const travelRate = numberAfter(text, naturalRate, speedUnit);
  const scalar = statedSpeed ?? (Number.isFinite(travelRate) ? Math.abs(travelRate) : travelRate);
  if (scalar === undefined && statedSpeed !== null) return null;
  const velocity = measure(text, velocityLabels + setting, velocityUnit);
  const namedTime = measure(text, timeLabels + setting, timeUnit);
  const elapsed = numberAfter(text, '\\bfor\\s+|(?:匀速)?运动(?:了|持续)?\\s*|移动(?:了|持续)?\\s*', '\\s*(?:' + englishSeconds + '|' + secUnit + ')');
  const time = namedTime ?? elapsed;
  if ([scalar, statedSpeed, travelRate, velocity, namedTime, elapsed].includes(null) || scalar < 0 ||
      velocity !== undefined && Math.abs(velocity) !== scalar ||
      Number.isFinite(statedSpeed) && Number.isFinite(travelRate) && Math.abs(travelRate) !== statedSpeed ||
      namedTime !== undefined && elapsed !== undefined && namedTime !== elapsed ||
      /(?:掉头|折返|中途|然后|随后)|\b(?:then|reverses?|turns? (?:around|back)|returns?)\b/iu.test(text)) return clarify(motionConflict);
  const describesRateThroughout = Number.isFinite(elapsed) && (Number.isFinite(statedSpeed) || Number.isFinite(travelRate)) &&
    !/\b(?:up to|at (?:least|most)|minimum|maximum|peak|reaches?)\b/iu.test(text);
  if ((!uniform.test(text) && !describesRateThroughout) || !within(time, 0, 10000)) {
    return clarify('请确认整段运动的速率恒定，并给出速率（米/秒）和持续时间（秒）。');
  }
  return supported({
    hint: '先看每秒走多远，再看一共走了多少秒。',
    explanation: '速率表示单位时间内走过的长度。整段速率恒定时，路程等于速率乘时间，只需要速率大小和经过的时间。',
    facts: [`路程 = ${showNumber(scalar)} m/s × ${showNumber(time)} s = ${showNumber(scalar * time)} m。`],
    sources: [source('physics.distance', '由恒定速率和时间求路程')],
    context: { scalarDistance: { speed: scalar, time } },
  });
}

const scalarCalculationCopy = [
  'Use speed × time. The seconds cancel: {speed} m/s × {time} s = {distance} m.',
  'Multiplica rapidez por tiempo. Se cancelan los segundos: {speed} m/s × {time} s = {distance} m.',
  '用速率乘用时。秒相消：{speed} m/s × {time} s = {distance} m。',
  '用速率乘用時。秒相消：{speed} m/s × {time} s = {distance} m。',
  '速さに時間を掛けます。秒が約分され、{speed} m/s × {time} s = {distance} m です。',
  '속력에 시간을 곱하세요. 초가 약분되어 {speed} m/s × {time} s = {distance} m예요.',
];
const positionCalculationCopy = [
  'First find the displacement: {speed} m/s × {time} s = {shift} m. For position, add it to the start: {origin} + ({shift}) = {position} m.',
  'Primero halla el desplazamiento: {speed} m/s × {time} s = {shift} m. Súmalo a la posición inicial: {origin} + ({shift}) = {position} m.',
  '先求位移：{speed} m/s × {time} s = {shift} m。求位置还要加起点：{origin} +（{shift}）= {position} m。',
  '先求位移：{speed} m/s × {time} s = {shift} m。求位置還要加起點：{origin} +（{shift}）= {position} m。',
  '変位を先に求めます。{speed} m/s × {time} s = {shift} m。出発位置に足すと {origin} + ({shift}) = {position} m です。',
  '먼저 변위를 구하세요. {speed} m/s × {time} s = {shift} m예요. 출발 위치에 더하면 {origin} + ({shift}) = {position} m예요.',
];
const chooseMotionWork = [
  'Which step should I check? Write the quantity, your calculation, and its unit.',
  '¿Qué paso quieres revisar? Escribe la magnitud, el cálculo y su unidad.',
  '要核对哪一步？请写出所求量、算式和单位。', '要核對哪一步？請寫出所求量、算式和單位。',
  'どの式を確認しますか。求めたい量、計算、単位を書いてください。', '어느 단계를 확인할까요? 구하려는 양, 계산식, 단위를 적어 주세요.',
];
const askScalarUnits = /^why (?:do (?:the )?seconds cancel|(?:does|do) (?:the )?units? cancel|multiply (?:the )?(?:speed|rate) by (?:the )?time)(?: when .{1,64})?$/iu;
const askScalarTime = new RegExp('^(?:at|with|keeping|using) (?:the )?same (?:speed|rate)(?:,| )\\s*' +
  'how far (?:would|will|does|did) (?:it|the same (?:object|vehicle)) (?:travel|move|roll|go) (?:in|for) (' + NUMBER +
  ')\\s*' + englishSeconds + '$', 'iu');

function scalarReadFact({ speed, time }) {
  return block(scalarCalculationCopy, { speed: showNumber(speed), time: showNumber(time), distance: showNumber(speed * time) });
}

export function scalarMotionFollowUp(text, context) {
  const checked = context?.scalarDistance;
  if (!checked) return null;
  const query = clearQuestionLead(text).replace(/[?!.。\s]+$/u, '');
  if (askScalarUnits.test(query)) return { type: 'scalar-units' };
  const match = askScalarTime.exec(query);
  return match ? { type: 'scalar-time', time: parseNumber(match[1]) } : null;
}

export function physicsAttemptIntent(text, scene, context) {
  const attempt = learnerAttempt(text);
  if (!attempt || !/\b(?:distance|position|travel|seconds|time|duration|speed|displacement|divided|multiplied)\b|位移|路程|位置|時間|[时時]间/iu.test(attempt.body)) return null;
  return context?.scalarDistance || scene?.kind === 'motion' || context?.trip
    ? { type: LEARNING_ATTEMPT, attempt } : null;
}

function checkPhysicsWork({ attempt }, scene, context, topicId) {
  const choose = block(chooseMotionWork);
  if (attempt.unclear || /\b(?:suppose|imagine|if|another)\b|假[设設]|如果/iu.test(attempt.claim)) return clarifyBlock(choose);
  const evidence = source('physics.' + topicId, '用已核速度、位置和时间核对算式');
  if (context?.scalarDistance) return attemptFeedback(choose, scalarReadFact(context.scalarDistance), [], evidence);
  if (context?.trip) {
    const comparison = checkRouteWork(attempt, context.trip);
    return comparison ? attemptFeedback(choose, comparison, [], evidence) : clarifyBlock(choose);
  }
  if (scene?.kind !== 'motion' || !/\b(?:position|displacement|start)\b|位移|位置/u.test(attempt.claim)) return clarifyBlock(choose);
  const time = scene.cursor ?? scene.time;
  const shift = scene.velocity * time;
  return attemptFeedback(choose, block(positionCalculationCopy, {
    speed: showNumber(scene.velocity), time: showNumber(time), shift: showNumber(shift),
    origin: showNumber(scene.origin), position: showNumber(scene.origin + shift),
  }), [], evidence);
}

function crossingLesson(text, prior, priorAxis, topicId) {
  const bareZero = /(?<![a-z\d])x\s*=\s*[+-]?0(?:\.0+)?[.!?。？\s]*$/iu.test(text);
  const report = measure(text, crossingPosition, mUnit);
  const named = report === undefined && bareZero ? 0 : report;
  const originTarget = /(?:cross\w*|reach\w*|pass\w*)\s+(?:through\s+)?(?:the\s+)?origin\b|(?:到达|穿过|经过|經過|通过)\s*原[点點]/iu.test(text);
  if (named === null || named === undefined && (!originTarget || /\bx\s*=/iu.test(text)) ||
      originTarget && named !== undefined && named !== 0 ||
      /(?:改变|改为|改成|不同速度)|\b(?:if|instead|change|new|different)\b/iu.test(text)) return clarify(missingCrossing);
  const target = named ?? 0;
  const parsed = prior ?? deriveParameters({ text, prior: undefined, priorAxis: undefined, topicId }).parameters;
  if (!parsed) return clarify(missingCrossing);
  // If the learner also gives conditions, verify them rather than replacing a plotted trajectory silently.
  if (prior && new RegExp(originLabels + setting + NUMBER + '|' + velocityLabels + setting + NUMBER +
      '|' + timeLabels + setting + NUMBER + '|\\bfor\\s+' + NUMBER, 'iu').test(text)) {
    const specified = deriveParameters({ text, prior: undefined, priorAxis: undefined, topicId }).parameters;
    if (!specified || ['origin', 'velocity', 'time'].some((key) => specified[key] !== prior[key])) return clarify(missingCrossing);
  }
  const { origin, velocity, time, duration } = parsed;
  const at = velocity === 0 ? Infinity : (target - origin) / velocity;
  const reached = within(at, 0, time);
  const scene = reached && within(origin, -1000, 1000) && within(velocity, -1000, 1000) && within(time, 0, 60)
    ? { kind: 'motion', origin, velocity, time, cursor: at, ...(within(duration, 0.25, 20) ? { duration } : {}) }
    : undefined;
  let fact;
  if (velocity === 0 && target === origin) {
    fact = `速度为 0，物体始终位于 x=${showNumber(target)} m。`;
  } else if (!reached) {
    fact = `从 t=0 到 t=${showNumber(time)} s，物体没有到达 x=${showNumber(target)} m。`;
  } else {
    fact = `令 x=${showNumber(target)} m，得到 t=(${showNumber(target)} − (${showNumber(origin)}))/(${showNumber(velocity)})=${showNumber(at)} s。`;
  }
  return supported({
    hint: '把目标位置代入匀速位置式，再用它与起点的位置差求时间。',
    explanation: '速度不为零时，令 x 等于目标位置，用 t=(x−x₀)/v 求出时刻，再核对它是否在这段运动的时间内。',
    facts: [fact], scene,
    sources: [source('physics.' + topicId, '用匀速位置关系求到达时刻')],
    context: { motionAxis: parsed.motionAxis ?? priorAxis },
  });
}

function timedPositions(text) {
  const matches = [...text.matchAll(snapshot), ...text.matchAll(englishSnapshot)].map((match) => ({
    time: parseNumber(match[1]), origin: parseNumber(match[2]),
  }));
  return matches.sort((first, second) => first.time - second.time);
}

function reportedPositions(text) {
  const observations = [
    ...timedPositions(text),
    ...[...text.matchAll(labelledTimePosition)].map(([, time, position]) =>
      ({ time: parseNumber(time), origin: parseNumber(position) })),
    ...[...text.matchAll(labelledPositionTime)].map(([, position, time]) =>
      ({ time: parseNumber(time), origin: parseNumber(position) })),
  ];
  return [...new Map(observations.map(point => [String(point.time) + ':' + point.origin, point])).values()];
}

const positionReview = {
  incomplete: [
    'Give one time in seconds and its position in metres. I can compare that pair with the saved graph.',
    'Indica un instante en segundos y su posición en metros. Así puedo comparar el par con la gráfica guardada.',
    '请给出一个时刻（秒）和这个时刻的位置（米），再与已保存的图比较。',
    '請給出一個時刻（秒）和這個時刻的位置（公尺），再與已儲存的圖比較。',
    '時刻（秒）を1つと、そのときの位置（メートル）を書いてください。保存したグラフと比べられます。',
    '시각(초) 하나와 그때의 위치(미터)를 알려 주세요. 저장된 그래프와 비교할 수 있어요.',
  ],
  outside: [
    '{time} s is outside the checked time interval (0 to {end} s). Check the time before comparing positions.',
    '{time} s queda fuera del intervalo comprobado (de 0 a {end} s). Revisa el instante antes de comparar posiciones.',
    '{time} 秒超出已核对的 0 到 {end} 秒。请先核对时刻，再比较位置。',
    '{time} 秒超出已核對的 0 到 {end} 秒。請先核對時刻，再比較位置。',
    '{time} 秒は確認済みの区間（0 から {end} 秒）外です。位置を比べる前に時刻を確認してください。',
    '{time}초는 확인된 0~{end}초 구간 밖이에요. 위치를 비교하기 전에 시각을 확인해 주세요.',
  ],
  conflict: [
    'At {time} s the saved graph gives {expected} m, but the new reading says {reported} m. Those cannot both be the position of the same object at that time. Check the original reading or the units.',
    'A los {time} s, la gráfica guardada indica {expected} m y la nueva lectura, {reported} m. Un mismo objeto no puede estar en ambas posiciones a la vez. Revisa la lectura original o las unidades.',
    '在 {time} 秒，已保存的图显示 {expected} 米，新读数是 {reported} 米。同一物体在这一时刻不能同时处于两处。请核对原读数或单位。',
    '在 {time} 秒，已儲存的圖顯示 {expected} 公尺，新讀數是 {reported} 公尺。同一物體在這一時刻不能同時處於兩處。請核對原讀數或單位。',
    '{time} 秒で保存したグラフは {expected} m、新しい読み取りは {reported} m です。同じ物体は同じ時刻に両方の位置にはいられません。元の値や単位を確認してください。',
    '{time}초에서 저장된 그래프의 위치는 {expected} m이고 새 판독값은 {reported} m예요. 같은 물체가 그 시각에 두 위치에 동시에 있을 수 없어요. 원래 판독값이나 단위를 확인해 주세요.',
  ],
  compare: [
    'Read the position on the saved line at the given time and compare it with the stated measurement.',
    'Lee la posición en la recta guardada en ese instante y compárala con la medida indicada.',
    '在已保存的直线上读出该时刻的位置，再与给定的测量值比较。',
    '在已儲存的直線上讀出該時刻的位置，再與給定的測量值比較。',
    '指定された時刻の位置を保存した直線から読み、示された測定値と比べます。',
    '주어진 시각에서 저장된 직선의 위치를 읽고 측정값과 비교해 보세요.',
  ],
  match: [
    'At {time} s the saved graph gives {expected} m. The stated position matches that value.',
    'A los {time} s, la gráfica guardada indica {expected} m. La posición indicada coincide con ese valor.',
    '在 {time} 秒，已保存的图显示 {expected} 米，与给定位置一致。',
    '在 {time} 秒，已儲存的圖顯示 {expected} 公尺，與給定位置一致。',
    '{time} 秒で保存したグラフは {expected} m を示し、示された位置と一致します。',
    '{time}초에서 저장된 그래프는 {expected} m를 나타내며, 주어진 위치와 일치해요.',
  ],
};

function checkReportedPosition(text, prior, timeAction, topicId) {
  const positions = [...text.matchAll(explicitPositions)].map(([, value]) => parseNumber(value));
  if (!positions.length && !hasPositionClaim(text)) return null;
  const alternatives = topic => ({ ...clarifyBlock(block(positionReview[topic])), preservePlan: true });
  // A coordinate written in a question is evidence to account for before changing
  // the cursor. A time-only read does not contain that extra claim.
  const points = reportedPositions(text);
  const [point] = points;
  if (timeAction !== 'observation' || points.length !== 1 || !Number.isFinite(point.time) ||
      !Number.isFinite(point.origin) ||
      [...text.matchAll(explicitSeconds)].some(([, value]) => parseNumber(value) !== point.time)) {
    return alternatives('incomplete');
  }
  const shown = { time: showNumber(point.time), end: showNumber(prior.time) };
  if (!within(point.time, 0, prior.time)) {
    return { ...clarifyBlock(block(positionReview.outside, shown)), preservePlan: true };
  }
  const expected = prior.origin + prior.velocity * point.time;
  shown.expected = showNumber(expected);
  shown.reported = showNumber(point.origin);
  if (Math.abs(expected - point.origin) > 1e-10 * Math.max(1, Math.abs(expected), Math.abs(point.origin))) {
    return { ...clarifyBlock(block(positionReview.conflict, shown)), preservePlan: true };
  }
  if (!comparesObservation.test(text) || positions.some(value => value !== point.origin)) return alternatives('incomplete');
  const comparison = block(positionReview.compare);
  return verifiedBlocks(comparison, comparison, [block(positionReview.match, shown)], {
    preservePlan: true, retainStudy: true, doNotRank: true,
    sources: [source('physics.' + topicId, topics.find(entry => entry.id === topicId).title)],
  });
}

function deriveParameters({ text, prior, priorAxis, topicId, timeAction }) {
  const points = timedPositions(text);
  if (points.length && (points.length !== 2 || points.some((point) => point.time === undefined || point.origin === undefined))) {
    return { clarification: '需要两个不同且不小于零的时刻。' };
  }
  const elapsed = [...text.matchAll(new RegExp('(' + NUMBER + ')' + numberBoundary + '\\s*' + secUnit + '\\s*(?:后|later|之后)', 'giu'))].map((match) => parseNumber(match[1]));
  const englishAfter = numberAfter(text, '\\bafter\\s+', '\\s*' + englishSeconds);
  if (englishAfter !== undefined) elapsed.push(englishAfter);
  const elapsedTime = elapsed.length > 1 && !elapsed.every((time) => time === elapsed[0]) ? null : elapsed[0];
  if (points.length) {
    const [first, second] = points;
    if (!uniform.test(text)) return { clarification: '两点能确定这段平均速度。要用同一速度推算其他时刻，请确认是否是匀速运动。' };
    if (second.time <= first.time || first.time < 0) return { clarification: '需要两个不同且不小于零的时刻。' };
    const velocity = (second.origin - first.origin) / (second.time - first.time);
    const origin = first.origin - velocity * first.time;
    if (elapsedTime === null || elapsedTime < 0) return { clarification: '请给出一个非负数作为要查看的时刻。' };
    return { parameters: { origin, velocity, time: elapsedTime ?? second.time, points } };
  }
  const origin = /(?:从|以)原点(?=出发|开始|以|[。,，])|以原点为起点|from (?:the )?origin/iu.test(text)
    ? 0
    : undefined;
  // Natural positions and labelled quantities have separate parsers to avoid taking any bare number as the origin.
  const namedOrigin = measure(text, originLabels + setting, mUnit);
  const fromPosition = numberAfter(text, '(?:从|由|\\b(?:starts?|started|starting|begins?|began|beginning)\\s+(?:at|from)(?:\\s+x\\s*=)?)',
    '\\s*' + mUnit + '\\s*(?:处)?');
  const explicitVelocity = measure(text, velocityLabels + setting, velocityUnit);
  const scalarSpeed = measure(text, speedLabels + setting, velocityUnit);
  const naturalEnglish = numberAfter(text, naturalRate, '\\s*' + velocityUnit);
  const englishSigned = new RegExp(naturalRate + '\\s*[+-](?:\\d|\\.)', 'iu').test(text);
  const naturalChinese = numberAfter(text, '(?:以|用)', '\\s*' + velocityUnit);
  const newVelocity = [explicitVelocity, scalarSpeed, naturalEnglish, naturalChinese].find((value) => value !== undefined);
  if ([explicitVelocity, scalarSpeed, naturalEnglish, naturalChinese].includes(null) || scalarSpeed < 0 ||
      Number.isFinite(explicitVelocity) && Number.isFinite(scalarSpeed) && Math.abs(Math.abs(explicitVelocity) - scalarSpeed) > 1e-10) {
    return { clarification: motionConflict };
  }
  const directions = [...new Set([...text.matchAll(bearingStarts), ...text.matchAll(bearingAfterSpeed), ...text.matchAll(signedHeading), ...text.matchAll(towardSignedEnd)]
    .map((match) => match[1].toLowerCase()))];
  const namedAxes = [...new Set([...text.matchAll(axis)].map((match) => (match[1] ?? match[2]).toLowerCase()))];
  const [directed] = directions;
  const [selectedAxis] = namedAxes;
  const oldAxis = Object.hasOwn(opposingHeading, priorAxis ?? '') ? priorAxis : undefined;
  const positive = selectedAxis ?? oldAxis ?? (['left', 'right'].includes(directed) ? 'right' : undefined);
  if (directions.length > 1 || namedAxes.length > 1 || prior && selectedAxis && oldAxis && selectedAxis !== oldAxis) {
    return { clarification: motionConflict };
  }
  const flip = reversing.test(text);
  const measuredVelocity = newVelocity ?? (directed && Number.isFinite(prior?.velocity) &&
    /\b(?:same|unchanged) (?:speed|magnitude)\b/iu.test(text) ? Math.abs(prior.velocity) : undefined);
  const hasScalar = explicitVelocity === undefined && (Number.isFinite(scalarSpeed) || Number.isFinite(naturalEnglish) && !englishSigned);
  const keepDirection = prior?.velocity !== 0 && Number.isFinite(prior?.velocity) && sameDirection.test(text);
  if (hasScalar && !directed && !keepDirection && !flip) return { clarification: motionDirection };
  let namedVelocity = measuredVelocity;
  if (flip) {
    if (!prior?.velocity || directed || measuredVelocity !== undefined) return { clarification: motionConflict };
    namedVelocity = -prior.velocity;
  } else if (directed && Number.isFinite(measuredVelocity)) {
    const direction = directed === 'positive' ? 1 : directed === 'negative' ? -1
      : directed === positive ? 1 : opposingHeading[positive] === directed ? -1 : undefined;
    if (direction === undefined) return { clarification: motionDirection };
    if ((Number.isFinite(explicitVelocity) || englishSigned) && measuredVelocity !== 0 && Math.sign(measuredVelocity) !== direction) {
      return { clarification: motionConflict };
    }
    namedVelocity = direction * Math.abs(measuredVelocity);
  } else if (Number.isFinite(measuredVelocity) && keepDirection) {
    if ((Number.isFinite(explicitVelocity) || englishSigned) && measuredVelocity !== 0 && Math.sign(measuredVelocity) !== Math.sign(prior.velocity)) {
      return { clarification: motionConflict };
    }
    namedVelocity = Math.sign(prior.velocity) * Math.abs(measuredVelocity);
  }
  const namedTime = measure(text, timeLabels + setting, timeUnit);
  const movingFor = numberAfter(text, '(?:匀速)?运动(?:了|持续)?\\s*|移动(?:了|持续)?\\s*', '\\s*' + secUnit)
    ?? (movingInEnglish.test(text) || uniform.test(text) ? numberAfter(text, '\\bfor\\s+' + englishTime, '\\s*' + englishSeconds) : undefined);
  const cursor = numberAfter(text, '(?:第|看看|看|到|滑到|跳到)(?:\\s*第)?\\s*', '\\s*' + secUnit + '(?:时|的位置)?')
    ?? numberAfter(text, '(?:' + observeTime + ')', '\\s*' + englishSeconds);
  const playback = numberAfter(text, '(?:动画|播放)(?:时长|时间)?' + setting);
  if (timeAction === 'duration' && (!Number.isFinite(namedTime) || !Number.isFinite(
      numberAfter(text, timeLabels + setting, '\\s*' + timeUnit)))) return { clarification: clockHelp };
  if (timeAction === 'observation' && !Number.isFinite(cursor)) return { clarification: clockHelp };
  const position = [origin, namedOrigin, fromPosition].find((value) => value !== undefined);
  const positionConflict = [origin, namedOrigin, fromPosition].some((value) => value !== undefined && value !== position);
  const keepObservation = prior && namedTime !== undefined && (namedTime === cursor ||
    namedTime === prior.cursor && /\bkeep(?:ing)? (?:the )?(?:t|time)\b/iu.test(text));
  // Every seconds value in a same-motion question must have a role. In particular,
  // an unparsed comparison must not fall through to the previously checked duration.
  if (prior) {
    const interpreted = [namedTime, elapsedTime, movingFor, cursor, playback].filter(Number.isFinite);
    if ([...text.matchAll(explicitSeconds)].some(([, seconds]) => !interpreted.includes(parseNumber(seconds)))) {
      return { clarification: clockHelp };
    }
  }
  const times = [keepObservation ? undefined : namedTime, elapsedTime, movingFor].filter((value) => value !== undefined);
  const time = times[0];
  const conflictingTime = times.some((value) => value !== time);
  if ([position, namedVelocity, explicitVelocity, time, cursor, playback].includes(null) || positionConflict || conflictingTime) {
    return { clarification: '这段话里的位置、速度或时间有多个读法。请只写一组条件，或分开写清每个数值对应的量。' };
  }

  if (playback !== undefined && !within(playback, 0.25, 20)) return { clarification: '实际播放时间可设为 0.25 到 20 秒。' };
  if (time < 0 || cursor < 0) return { clarification: '这里用从出发时刻起算的时间，请给出零或正数。' };
  if (/(?:起点|速度|时间)(?:改|设成|换成|变成|变为)/u.test(text)
      && [position, namedVelocity, time, playback].every((value) => value === undefined)) {
    return { clarification: '请用数字写明要改的量，例如「把速度改成 -2 米/秒」。' };
  }

  const usingNumbers = [position, namedVelocity, time, cursor, playback].some((value) => value !== undefined);
  if (!usingNumbers && limitedMotionScope.test(text)) {
    return { clarification: intervalHelp };
  }
  const explicitProblem = /\d/u.test(text) || /(?:多少|几(?:秒|米)|哪里|在哪|求(?:位置|路程|速度)|calculate|find)/iu.test(text);
  if (!prior && (usingNumbers || explicitProblem)) {
    const constantMotion = uniform.test(text) || constantQuantity.test(text) || Number.isFinite(movingFor);
    if (position === undefined || namedVelocity === undefined || time === undefined || !constantMotion) {
      return { clarification: '请写清是否匀速、起点位置（米）、带方向的速度（米/秒）和经过的时间（秒）。也可给两个时刻的位置，说明匀速并求速度。' };
    }
  }

  if (!usingNumbers && !detectPhysics(text)) return {};
  if (!prior && !usingNumbers && (!reviewedMotionConcept.test(text) || /\b(?:this|that|same) (?:ride|trip|cart|car|motion|journey|graph)\b|(?:这次|这段|同一张)\s*(?:运动|路程|图)/iu.test(text))) {
    return { clarification: '请写清是否匀速、起点位置（米）、带方向的速度（米/秒）和经过的时间（秒）。也可给两个时刻的位置，说明匀速并求速度。' };
  }
  const base = prior ?? (topicId === 'distance'
    ? { origin: 0, velocity: -3, time: 4 }
    : { origin: 3, velocity: -2, time: 4 });
  const newTime = time ?? (timeAction !== 'observation' && cursor !== undefined && cursor > base.time ? cursor : base.time);
  const selected = cursor ?? (time === undefined ? base.cursor : undefined);
  if (selected !== undefined && selected > newTime) return { clarification: '查看的时刻超过了运动结束时间。请明确想延长运动还是改看更早的时刻。' };
  return { parameters: {
    origin: position ?? base.origin, velocity: namedVelocity ?? base.velocity, time: newTime,
    cursor: selected, duration: playback ?? base.duration, directed: directed ? { positive, explicit: Boolean(selectedAxis || oldAxis) } : undefined, motionAxis: positive,
  } };
}

function readTwoLegs(text, priorContext) {
  const previous = Array.isArray(priorContext?.twoLeg?.legs) ? priorContext.twoLeg : null;
  const marks = [...text.matchAll(legStart)];
  const clauses = marks.map((mark, index) => ({
    index: legNumber.get((mark[1] ?? mark[2]).toLowerCase()),
    text: text.slice(mark.index + mark[0].length, marks[index + 1]?.index),
  }));
  if (clauses.some(({ index }) => index === undefined)) return null;
  const full = clauses.map((clause) => legTerms.exec(clause.text) ?? englishLegTerms.exec(clause.text));
  let origin = previous?.origin;
  let legs;
  if (clauses.length === 2 && new Set(clauses.map((clause) => clause.index)).size === 2 && full.every(Boolean)) {
    const initial = text.slice(0, marks[0].index);
    const chineseOrigin = numberAfter(initial, '(?:从|由|起点(?:在|为|是)?|初始位置(?:在|为|是)?)', '\\s*' + mUnit);
    const englishOrigin = numberAfter(initial, '\\b(?:starts?|begins?) at\\s+(?:x\\s*=\\s*)?|(?<![a-z0-9])(?:x0|x₀)\\s*=\\s*', '\\s*' + englishMeters);
    if (chineseOrigin === null || englishOrigin === null ||
      (chineseOrigin !== undefined && englishOrigin !== undefined && chineseOrigin !== englishOrigin)) return null;
    const statedOrigin = chineseOrigin ?? englishOrigin;
    const startsAtZero = /从原点/u.test(initial);
    if (startsAtZero && statedOrigin !== undefined && statedOrigin !== 0) return null;
    origin = startsAtZero ? 0 : statedOrigin;
    legs = [];
    for (const [offset, clause] of clauses.entries()) {
      legs[clause.index] = { velocity: parseNumber(full[offset][1]), time: parseNumber(full[offset][2]) };
    }
  } else if (previous && clauses.length === 1) {
    const [clause] = clauses;
    const edit = legEdit.exec(clause.text) ?? englishLegEdit.exec(clause.text);
    if (!edit) return null;
    const quantity = /^(?:速度|velocity)$/iu.test(edit[1]) ? 'velocity' : 'time';
    const suffix = quantity === 'velocity' ? velocityUnit : secUnit;
    if (!new RegExp('^\\s*' + suffix, 'iu').test(clause.text.slice(edit[0].length))) return null;
    legs = previous.legs.map((leg, index) => index === clause.index ? { ...leg, [quantity]: parseNumber(edit[2]) } : leg);
  } else if (previous && clauses.length === 0 && verificationOfLegs.test(text)) {
    legs = previous.legs;
  }
  if (!within(origin, -1000, 1000) || !Array.isArray(legs) || legs.length !== 2 ||
      !legs.every((leg) => within(leg.velocity, -1000, 1000) && within(leg.time, 0, 60))) return null;
  return { origin, legs };
}

function twoLegLesson(text, priorContext) {
  const model = readTwoLegs(text, priorContext);
  if (!model) return clarify('请写清起点、第一段和第二段各自的带方向匀速速度（米/秒）及持续时间（秒）。追问可明确改某一段的速度或时长。');
  const displacements = model.legs.map(({ velocity, time }) => velocity * time);
  const displacement = displacements[0] + displacements[1];
  const distance = Math.abs(displacements[0]) + Math.abs(displacements[1]);
  return supported({
    hint: '每一段先算带方向的位移。分别比较「带符号相加」和「先取每段的长度再相加」。',
    explanation: '分段匀速时，每段位移 = 该段速度 × 该段用时。总位移要带符号相加；总路程要先分别取绝对值再相加。',
    facts: [
      `第一段位移 ${showNumber(displacements[0])} m，第二段位移 ${showNumber(displacements[1])} m。`,
      `总位移 ${showNumber(displacement)} m，总路程 ${showNumber(distance)} m。终点坐标 ${showNumber(model.origin + displacement)} m。`,
      ...(displacements[0] * displacements[1] < 0 ? ['车改变了方向。每段长度都计入总路程，位移的正负号表示方向。'] : []),
    ],
    sources: [source('physics.distance.segments', '从两段匀速区分总位移和总路程')],
    context: { twoLeg: model },
  });
}

const compass = 'north|south|east|west';
const compassName = { north: '北', south: '南', east: '东', west: '西' };
const opposite = { north: 'south', south: 'north', east: 'west', west: 'east' };
const directedLeg = new RegExp('(?<![\\p{N}./+-])(?<length>' + NUMBER + ')' + numberBoundary + '\\s*' + englishMeters +
  '\\s+(?<direction>' + compass + ')\\b', 'gidu');
const bearingLeadLeg = new RegExp('\\b(?<direction>' + compass + ')\\s+(?:for\\s+)?(?:(?:another|a further)\\s+)?(?<length>' +
  NUMBER + ')' + numberBoundary + '\\s*' + englishMeters, 'gidu');
const adoptPositive = new RegExp('\\b(' + compass + ')\\s+(?:as|is|be|to be)\\s+(?:the\\s+)?positive\\b', 'giu');
const directedEdit = new RegExp('\\b(' + compass + ')bound\\s+leg\\s+(?:is|was|equals|to|=)\\s*(' + NUMBER + ')' + numberBoundary + '\\s*' + englishMeters, 'giu');
const asksTimedRoute = /\b(?:time|duration|rapidit\p{L}*|speeds?|velocity|average|seconds?|minutes?|m\s*\/\s*s)\b|秒|用时|用時|快慢|速率|速度/iu;
const compassHypothesis = /\b(?:if|suppose|supposing|assuming|assume|imagine)\b/iu;
const coordinateCondition = '(?:if|assuming|supposing)\\s+(?:' + compass + ')\\s+(?:is|were)\\s+(?:the\\s+)?positive(?:\\s+direction)?(?:\\s+instead)?';
const coordinateTotal = '(?:total\\s+)?(?:(?:signed\\s+)?displacement|distance(?:\\s+travell?ed)?)';
const coordinateTotals = '(?:the\\s+)?' + coordinateTotal + '(?:\\s+and\\s+(?:the\\s+)?' + coordinateTotal + ')?';
const coordinateResult = '(?:what\\s+(?:(?:are|is)\\s+' + coordinateTotals + '|(?:would|will)\\s+' + coordinateTotals +
  '\\s+be)|how\\s+would\\s+' + coordinateTotals + '\\s+change|(?:find|calculate)\\s+(?:' + coordinateTotals + '|both))';
const readDirected = new RegExp('^' + coordinateResult + '(?:\\s+now)?[?.!\\s]*$', 'iu');
const alternateProof = condition => new RegExp('^(?:' + condition + '\\s*[,;]\\s*' + coordinateResult +
  '|' + coordinateResult + '\\s+' + condition + ')[?.!\\s]*$', 'iu');
const readAlternateAxis = alternateProof(coordinateCondition);
const readAlternateLeg = alternateProof('(?:if|assuming)\\s+(?:the\\s+)?(?:' + compass +
  ')bound\\s+leg\\s+(?:is|was|equals)\\s*' + NUMBER + numberBoundary + '\\s*' + englishMeters + '(?:\\s+instead)?');
const chooseDirectedAxis = new RegExp('^(?:(?:take|choose|use|treat|set|consider)\\s+(?:the\\s+)?(?:' + compass +
  ')\\s+(?:(?:as|to be)\\s+)?(?:the\\s+)?positive(?:\\s+direction)?(?:\\s+instead)?|' +
  '(?:' + compass + ')\\s+is\\s+(?:the\\s+)?positive(?:\\s+direction)?)(?:[.,;]\\s*|\\s+and\\s+|$)', 'iu');
const directedScopeHelp = [
  'I can recheck the two saved legs. Keep their lengths, and ask for distance or displacement. To try a different axis, name just its positive direction.',
  'Puedo revisar los dos tramos guardados. Mantén sus longitudes y pide la distancia o el desplazamiento. Para probar otro eje, indica solo su sentido positivo.',
  '可以复核已存的两段。保留各段长度，问总路程或位移。若要比较另一条坐标轴，只说明哪个方向取正。',
  '可以複核已存的兩段。保留各段長度，問總路程或位移。若要比較另一條座標軸，只說明哪個方向取正。',
  '保存された2区間を見直せます。長さを保ったまま、道のりや変位を質問してください。別の軸を試す場合は、正の向きだけを指定してください。',
  '저장한 두 구간을 다시 확인할 수 있어요. 길이를 그대로 두고 이동 거리나 변위를 물어보세요. 기준을 바꾸려면 양의 방향만 지정해 주세요.',
];

function compassAxes(text) {
  return new Set([...text.matchAll(axis), ...text.matchAll(adoptPositive)]
    .map(match => (match[1] ?? match[2]).toLowerCase()).filter(direction => Object.hasOwn(compassName, direction)));
}

export function directedAxisFollowUp(text) {
  return !/\d|\b(?:another trip|new trip)\b/iu.test(text) && !asksTimedRoute.test(text) &&
    (compassAxes(text).size > 0 || readDirected.test(clearQuestionLead(text)));
}

function directedDistance(text, prior) {
  const options = [...text.matchAll(directedLeg), ...text.matchAll(bearingLeadLeg)].sort((a, b) => a.index - b.index);
  const edits = [...text.matchAll(directedEdit)];
  const orientations = compassAxes(text);
  const asksPosition = /\b(?:distance|displacement|ride|trip)\b/iu.test(text);
  if (asksTimedRoute.test(text) || !options.length && !edits.length && !(prior && (asksPosition || orientations.size))) return null;
  const [chosenAxis] = orientations;
  const positive = chosenAxis ?? prior?.positive;
  const check = clearQuestionLead(text);
  const hypothesis = compassHypothesis.test(check);
  const alternateAxis = hypothesis && Boolean(prior && chosenAxis && !options.length && !edits.length && readAlternateAxis.test(check));
  const alternateLeg = hypothesis && Boolean(prior && !chosenAxis && !options.length && edits.length === 1 && readAlternateLeg.test(check));
  if (hypothesis && !alternateAxis && !alternateLeg) return clarifyBlock(block(directedScopeHelp));
  if (prior && !options.length && !edits.length && !hypothesis) {
    const command = chooseDirectedAxis.exec(check);
    const rest = command ? clearQuestionLead(check.slice(command[0].length)) : check;
    if (rest && !readDirected.test(rest) || chosenAxis && !command) return clarifyBlock(block(directedScopeHelp));
  }
  let legs = options.map(({ groups }) => ({ metres: parseNumber(groups.length), direction: groups.direction.toLowerCase() }));
  if (!options.length && prior) legs = prior.legs;
  if (edits.length === 1 && prior && !options.length) {
    const [, direction, length] = edits[0];
    const match = direction.toLowerCase();
    if (legs.filter((leg) => leg.direction === match).length !== 1) legs = [];
    else legs = legs.map((leg) => leg.direction === match ? { ...leg, metres: parseNumber(length) } : leg);
  }
  const numericStarts = new Set(options.map(({ indices }) => indices.groups.length[0]));
  const leftover = text.replace(directedLeg, '').replace(bearingLeadLeg, '').replace(directedEdit, '');
  if (!positive || orientations.size > 1 || options.length !== numericStarts.size || /\d/u.test(leftover) ||
      legs.length !== 2 || options.length && edits.length || edits.length > 1 || legs.some((leg) =>
    !within(leg.metres, 0, 10_000) || leg.direction !== positive && leg.direction !== opposite[positive])) {
    return clarify('请给出同一直线上的两段长度（米）和方向，并明确哪个方向为正。');
  }
  const lengths = legs.map((leg) => leg.metres);
  const signed = legs.map((leg) => (leg.direction === positive ? 1 : -1) * leg.metres);
  const displacement = signed[0] + signed[1];
  const distance = lengths[0] + lengths[1];
  if (hypothesis) {
    const explanation = block(alternateAxis ? [
      'In this hypothetical axis, the two leg lengths stay the same.',
      'Con este eje hipotético, se mantienen las longitudes de los dos tramos.',
      '按这个假设的正方向，两段长度保持不变。',
      '按這個假設的正方向，兩段長度保持不變。',
      '軸をこの向きと仮定しても、各区間の長さは同じです。',
      '이 방향을 양으로 가정해도 두 구간의 길이는 그대로예요.',
    ] : [
      'The hypothetical leg length applies only to this calculation. The recorded lengths stay as saved.',
      'La longitud hipotética del tramo solo se usa en este cálculo. Se conservan las longitudes registradas.',
      '假设长度仅用于这次计算。实测长度保留原记录。',
      '假設長度僅用於這次計算。實測長度保留原紀錄。',
      '仮定した区間の長さはこの計算だけに使います。記録した長さはそのままです。',
      '구간의 가정한 길이는 이 계산에만 써요. 기록한 길이는 그대로예요.',
    ]);
    const totals = block([
      'Total displacement is {shift} m. Total distance is {length} m.',
      'El desplazamiento total es {shift} m. La distancia total es {length} m.',
      '总位移 {signed} m，总路程 {length} m。',
      '總位移 {signed} m，總路程 {length} m。',
      '総変位は {signed} m、道のりは {length} m です。',
      '총 변위는 {signed} m이고, 총 이동 거리는 {length} m예요.',
    ], { shift: showNumber(displacement).replace('-', '−'), signed: showNumber(displacement), length: showNumber(distance) });
    return verifiedBlocks(explanation, explanation, [totals], { branchScope: 'hypothesis', coaching: true, retainStudy: true,
      preservePlan: true, doNotRank: true, context: { directedTrip: prior },
      sources: [source('physics.distance.directions', '在同一路线比较假设和实测')] });
  }
  const facts = [
    `取${compassName[positive]}向为正。两段位移是 ${showNumber(signed[0])} m、${showNumber(signed[1])} m。`,
    `总位移 ${showNumber(displacement)} m，总路程 ${showNumber(distance)} m。`,
  ];
  if (displacement === 0) facts.push('总位移为零只说明起点和终点相同。没有移动时路程也是零，往返时仍累计走过的长度。');
  return supported({
    hint: '比较两段的方向。分别想想什么时候要保留正负号，什么时候只计算各段的长度。',
    explanation: '沿直线运动时，位移按方向带正负号相加。路程把每段实际走过的长度相加。',
    facts,
    sources: [source('physics.distance.directions', '由两段长度和方向区分位移与路程')],
    context: { directedTrip: { positive, legs } },
  });
}

export function derivePhysics({ topicId, text: question, priorScene, priorContext, settings, intent }) {
  if (intent?.type === LEARNING_ATTEMPT) return checkPhysicsWork(intent, priorScene, priorContext, topicId);
  if (['scalar-units', 'scalar-time'].includes(intent?.type) && priorContext?.scalarDistance) {
    const checked = priorContext.scalarDistance;
    const trial = intent.type === 'scalar-time';
    const time = trial ? intent.time : checked.time;
    if (!within(time, 0, 10_000)) return clarifyBlock(block(chooseMotionWork));
    const calculation = scalarReadFact({ speed: checked.speed, time });
    return verifiedBlocks(calculation, calculation, [], {
      coaching: trial, retainStudy: true, preservePlan: true, doNotRank: true, ...(trial && { branchScope: 'hypothesis' }),
      sources: [source('physics.distance', '由恒定速率和时间求路程')],
    });
  }
  if (topicId === 'distance') {
    const routeText = normalizeMotionNumbers(question);
    const directed = routeText === null ? null : directedDistance(routeText, priorContext?.directedTrip);
    if (directed?.support === 'supported') return directed;
    const route = motionRouteLesson(question, priorContext, intent);
    if (directed && route?.coverage?.status !== 'partial') return directed;
    if (route) return route;
  }
  const text = normalizeMotionNumbers(question);
  if (text === null) return clarify(motionConflict);
  if (intent?.type === 'motion-interval') return clarify(intervalHelp);
  if (intent?.type === 'unresolved-motion') return clarify(unresolvedMotion);
  if (writtenSeconds.some(pattern => pattern.test(text))) return clarify(clockHelp);
  if (nonuniform.test(text) || varyingRate.some(pattern => pattern.test(text)) ||
      topicId === 'distance' && initialRate.test(text) && !uniform.test(text)) return clarify(varyingRateHelp);
  if (/加速度|加速|减速|变速|自由落体|静摩擦|受力|抛物线|acceleration|free fall|friction/iu.test(text)
      || partialUnits.test(text) || accelerationUnit.test(text) || mismatchedUnits.some((pattern) => pattern.test(text))) {
    return clarify('本地只核验用米、秒和米/秒表示的一维匀速题。请确认匀速条件、正方向和单位。');
  }
  if (topicId === 'distance' && (legCue.test(text) || priorContext?.twoLeg && verificationOfLegs.test(text))) {
    return twoLegLesson(text, priorContext);
  }
  if (topicId === 'distance') {
    const distance = scalarDistanceLesson(text);
    if (distance) return distance;
  }
  const prior = priorScene?.kind === 'motion' && [priorScene.origin, priorScene.velocity, priorScene.time].every(Number.isFinite)
    ? priorScene : undefined;
  if (prior && intent?.type === 'motion-distance-read' && motionDistanceRead(text, intent.sourceText)) {
    return readCheckedTravel(prior, priorContext, topicId);
  }
  if (crossingQuestion.test(text)) return crossingLesson(text, prior, priorContext?.motionAxis, topicId);
  const timeAction = intent?.type === 'motion-time' ? intent.action : prior ? motionTimeAction(text) : null;
  if (prior && timeAction) {
    const review = checkReportedPosition(text, prior, timeAction, topicId);
    if (review) return review;
  }
  const { clarification, parameters } = deriveParameters({ text, prior, priorAxis: priorContext?.motionAxis, topicId, timeAction });
  if (clarification) return clarify(clarification);
  if (!parameters) return unsupported();

  const { origin, velocity, time, duration, cursor, points, directed, motionAxis } = parameters;
  const usesExample = !prior && !points && !/\d|从原点/u.test(text);
  if (usesExample && (explicitExerciseMotion.test(text) || missingMotionTerms.test(text))) return clarify(unresolvedMotion);
  const at = cursor ?? time;
  const displacement = velocity * at;
  const position = origin + displacement;
  const facts = [
    `起点 x₀=${showNumber(origin)} m，速度 v=${showNumber(velocity)} m/s；${showNumber(at)} s 后的位置 x=${showNumber(position)} m。`,
    `同一段时间的位移是 ${showNumber(displacement)} m，路程是 ${showNumber(Math.abs(displacement))} m。`,
  ];
  if (usesExample) facts.unshift('以下图形使用自编匀速示例。');
  if (directed?.positive === 'left' || directed?.positive === 'right') {
    facts.unshift(directed.positive === 'right'
      ? directed.explicit ? '取向右为正，向左运动时速度为负。' : '按通常约定取向右为正，向左运动时速度为负。'
      : '取向左为正，向右运动时速度为负。');
  } else if (Object.hasOwn(compassName, directed?.positive ?? '')) {
    const positive = compassName[directed.positive];
    const negative = compassName[opposingHeading[directed.positive]];
    facts.unshift('取' + positive + '向为正。向' + negative + '运动时速度为负。');
  }
  if (points) {
    const [first, second] = points;
    facts.unshift(`用位置变化 ${showNumber(second.origin - first.origin)} m 除以时间差 ${showNumber(second.time - first.time)} s，速度是 ${showNumber(velocity)} m/s。`);
  }

  const scene = within(origin, -1000, 1000) && within(velocity, -1000, 1000) && within(time, 0, 60)
    ? { kind: 'motion', origin, velocity, time,
      ...(within(cursor, 0, time) ? { cursor } : {}),
      ...(within(duration, 0.25, 20) ? { duration } : {}) }
    : undefined;
  if (!scene) facts.push('这组数值超过当前图板范围，文字计算仍可核对。');
  const explanation = {
    motion: isFoundation(settings)
      ? '先确定哪个方向为正。每过一秒，位置按同样的量变化。把这段变化加到起点上。'
      : '在选定正方向的一维坐标上，恒定速度给出位移 Δx=vt，位置为 x=x₀+vt。负速度表示朝负方向运动。',
    velocity: '位置—时间图的斜率等于单位时间的位置变化。取两个不同时刻，用位置差除以时间差。只知道两点时需要匀速假设才能外推。',
    distance: '位移是终点位置减起点位置，可以为负。路程是实际经过的长度。在一次匀速且不掉头的运动中，路程等于位移的绝对值。',
  };
  const hint = {
    motion: directed
      ? '先确定速度的方向和正负号。用带符号的速度乘时间求位移，再和起点位置合起来。'
      : '第一步先找起点和正方向，再看每秒位置往哪一边变化。',
    velocity: '先选两个不同时刻，比较横轴的时间差和纵轴的位置差。',
    distance: '分别回答「终点相对起点在哪边」和「车一共走了多长」。',
  };
  return supported({ facts, scene, hint: hint[topicId], explanation: explanation[topicId], exampleMaterial: usesExample,
    sources: [source('physics.' + topicId, topics.find((entry) => entry.id === topicId).title)],
    context: motionAxis ? { motionAxis } : undefined,
  });
}

export function practicePhysics(topicId, random, { settings, priorContext } = {}) {
  if (topicId === 'distance' && priorContext?.trip) return routePractice(random);
  const origin = random(-8, 9);
  const speed = random(2, 7) * (random(0, 1) ? -1 : 1);
  const time = random(3, 11);
  if (topicId === 'velocity') {
    const startTime = random(1, 3);
    return numericPractice(`${startTime}-${time}-${origin}-${speed}`,
      `一台小车沿直线匀速运动。在 ${startTime} 秒时位置是 ${origin} 米，在 ${startTime + time} 秒时位置是 ${origin + speed * time} 米。按所给坐标求带符号的速度。`,
      speed, `用末位置减去起始所给位置，再除以时间差 ${time} 秒。`, { units: ['米/秒', 'm/s', '米每秒'] });
  }
  if (topicId === 'distance' && (priorContext?.twoLeg || (!priorContext && settings?.grade >= 9))) {
    const otherSpeed = (speed < 0 ? 1 : -1) * random(2, 7);
    const otherTime = random(2, 9);
    const distance = Math.abs(speed * time) + Math.abs(otherSpeed * otherTime);
    return numericPractice(`segments-${origin}-${speed}-${time}-${otherSpeed}-${otherTime}`,
      `搬运车在直轨的 ${origin} 米处起步。第一段以 ${speed} 米/秒匀速运动 ${time} 秒，第二段以 ${otherSpeed} 米/秒匀速运动 ${otherTime} 秒。总路程是多少米？`,
      distance, '分别算两段路程，也就是每段速度的绝对值乘该段用时，最后把两个长度相加。', { units: ['米', 'm'] });
  }
  if (topicId === 'distance') {
    return numericPractice(`${origin}-${speed}-${time}`,
      `一台巡检车从坐标 ${origin} 米处起步，以 ${speed} 米/秒的恒定速度走了 ${time} 秒。它经过的路程是多少米？`,
      Math.abs(speed * time), '用速度的绝对值乘运动时间。起点坐标与运动方向都不改变这段路程。', { units: ['米', 'm'] });
  }
  return numericPractice(`${origin}-${speed}-${time}`,
    `轨道上有一个机器人，从坐标 ${origin} 米的位置，以 ${speed} 米/秒匀速行进 ${time} 秒。此时的位置坐标是多少米？`,
    origin + speed * time, '先算带方向的位移，再加起点坐标。速度为负时，位置坐标往小处走。', { units: ['米', 'm'] });
}
