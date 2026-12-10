import { clearQuestionLead, coordinatedOutputs, questionIdentity, questionPlan } from './question-coverage.mjs';
import { excludesRecordedStopTime, recordedTimingPlan } from './recorded-timing.mjs';

const quantityHead = /^(?:(?:can|could|would) you\s+(?:please\s+)?)?(?:(?:what|which) (?:is|are|was|were)|(?:give|state|show|report|list|find|calculate|determine|compute|get|work out)(?: (?:me|us))?|tell (?:me|us))\s+(?:both\s+)?/iu;
const determiner = /^(?:the|that|this|its|their|our|his|her|el|la)\s+/iu;
const routeNoun = '(?:trip|route|journey|run|ride|walk|outing|itinerary)';
const whole = '(?:whole|full|entire|complete)[- ]' + routeNoun;
const recordQualifier = '(?:(?:(?:already|originally|previously)\\s+)?(?:recorded|saved|observed|measured|described)|same|exact|given|earlier|original|whole|full|entire|complete|current|actual)';
const reference = '(?:(?:the|this|that|our|its|their)\\s+)?(?:' + recordQualifier + '\\s+){0,4}' + routeNoun +
  '(?:\\s+(?:as (?:it was )?(?:recorded|described|shown|measured)|(?:you|we|they) (?:already )?recorded|(?:already|previously) (?:described|recorded)|(?:recorded|shown|described) above|on record))?';
const measurements = '(?:the|these|those|this|that|our)\\s+(?:' + recordQualifier + '\\s+){0,3}(?:record|log|data|readings|measurements)';
const subjectLead = new RegExp('^(?:(?:for|on|in|looking at) ' + reference +
  '|with ' + reference + ' in mind)[,:]\\s*', 'iu');
const entireInterval = '(?:from (?:the )?(?:start to (?:the )?finish|departure to arrival|leaving to arriving)|' +
  'for all (?:the )?(?:legs|stages|segments) (?:together|combined)|including (?:all|every) (?:the )?(?:phases?|legs|segments)|' +
  'overall|in (?:total|all)|altogether)';
const wholeSuffix = new RegExp('\\s+(?:(?:for|of|over|across|during|in|on|from|throughout|based on|using) ' + reference +
  '|(?:from|in|on|based on|using) ' + measurements + '|(?:over|during) (?:that|the same|all that) time|over it|' + entireInterval + ')$', 'iu');
const fullAverage = new RegExp('^(?:(?:overall|' + whole + ')\\s+){0,2}(?:average|mean)\\s+(?:travel\\s+)?(speed|velocity)$', 'iu');
const routePossessive = new RegExp('^' + reference + "['’]s\\s+", 'iu');
const movingAverage = /^(?:(?:moving-only|moving|motion-only)\s+(?:average|mean)\s+speed|(?:average|mean)(?:\s+speed)?\s+(?:(?:only\s+)?(?:while|when|during)\s+(?:it (?:is|was) )?(?:moving|rolling|in motion)(?: only)?|(?:excluding|without) (?:all |the )?(?:the )?(?:stops?|pauses?|waiting|stopped time)))$/iu;
const countedLegs = '(?:both|two|three|four|five|six|[1-6])';
const movingPortion = '(?:(?:actually )?moving (?:legs?|segments?|stages?|sections?|intervals?|portions?|parts?)|' +
  '(?:legs?|segments?|stages?|sections?|intervals?|portions?|parts?) (?:in motion|(?:when|where) (?:it|they|we|the \\p{L}+) ' +
  '(?:(?:was|were|is|are) (?:actually )?(?:moving|in motion)|moves?|moved)))';
const legSelection = '(?:(?:only|just) )?(?:(?:the|those|these|its|their) )?(?:(?<count>' + countedLegs + ') )?' +
  movingPortion + '(?: (?:only|combined|together))?';
const movingFrame = new RegExp('^(?:(?:for|across|over|using|counting|considering|look at) |' +
  '(?:(?:only|just) )?(?:use|count|consider) |look (?:just|only) at |(?:i|we) (?:only|just) mean )' +
  legSelection + '\\s*[,;:.]\\s*', 'iu');
const movingTail = new RegExp('(?:,\\s*|\\s+)(?:(?:for|across|over|using|counting|considering) |' +
  '(?:only|just) using )?' + legSelection + '$', 'iu');
const movingModifier = new RegExp('^(?:(?:using|counting|considering) )' + legSelection + '$', 'iu');
const unchangedSource = /[,.]?\s*(?:keeping|without changing) (?:the )?(?:measured data|observed data|recorded (?:data|rest|route|times|measurements)|same (?:data|times))(?: unchanged)?$/iu;
const movingCount = { both: 2, two: 2, three: 3, four: 4, five: 5, six: 6 };
const readSelector = /\b(?:only|just|except|without|excluding|omit\w*|ignor\w*|subset|(?:first|second|third|last) (?:leg|stage|segment)|(?:before|after) (?:the |that )?(?:stop|pause|wait|break))\b|只算|仅算|僅算|不[含算]|除[外く]|제외/iu;
const unqualifiedElapsed = /^(?:elapsed )?(?:time|duration)$/iu;
const elapsedOutsideMoving = /\b(?:whole|full|entire|overall|total|stopp\w*|pause|rest|wait)\b|全程|总|總/iu;
const averageScope = /\b(?:original|initial|recorded before)\b|原[题題来來]|最初|원래/u;
const currentScope = /\b(?:current|updated|after (?:the )?(?:edit|correction)|now)\b|现[在行]|現[在行]|현재/iu;

const englishFields = [
  ['elapsed', /^(?:(?:total\s+(?:(?:journey|route|running|travel|trip|elapsed)\s+)?)|elapsed\s+|(?:whole|full|entire)[- ](?:trip|route|journey)[- ])(?:time|duration)$|^(?:trip|journey|route)[- ](?:duration|time)$/iu],
  ['moving', /^(?:moving[- ](?:time|duration)|time (?:spent )?(?:moving|in motion)|time (?:while moving|excluding (?:the )?(?:stop|pause|wait)))$/iu],
  ['stopped', /^(?:stop(?:ped)?[- ](?:time|duration)|(?:wait(?:ing)?|pause|rest)[- ](?:time|duration)|time (?:spent )?(?:stopped|waiting|at rest))$/iu],
  ['distance', /^(?:(?:total|overall|whole-trip) )?(?:distance(?: (?:travelled|traveled|covered))?|path length(?: (?:travelled|traveled|covered))?|length (?:travelled|traveled|covered|of the (?:path|route|trip)))$/iu],
  ['displacement', /^(?:(?:total|net|signed|overall|x[- ])\s*){0,2}(?:displacement(?: with (?:its|a|the) sign)?|net change in (?:its |their )?position)$/iu],
  ['stop-window', /^(?:(?:say|explain|tell me|show)\s+)?(?:(?:when) (?:it|they|the \w+) stopp(?:ed|es)|(?:what times?|which intervals?) (?:was|were) (?:it|they) (?:stopped|stationary))$/iu],
];
const directTimes = [
  ['elapsed', /^(?:how long (?:was|is) (?:the|this|that) (?:whole |full |entire |same )?(?:trip|journey|route|run)|how long (?:did|would|will) (?:the (?:whole |full |entire )?(?:trip|journey|route|run)|it) (?:take|last)(?: (?:in total|overall))?|how much (?:total )?time (?:elapsed|did (?:it|they|we) take)(?: (?:in total|overall))?)$/iu],
  ['moving', /^(?:how (?:much time|many seconds) (?:did (?:it|he|she|they|we) spend|(?:was|were) spent) (?:moving|in motion)|how long (?:did (?:it|he|she|they|we) (?:move|keep moving)|was (?:it|he|she) moving|were (?:they|we) moving))$/iu],
  ['stopped', /^(?:how long (?:was|is|did) (?:the|that) (?:stop|pause|wait|rest)(?: (?:last|take))?|how (?:much time|many seconds) (?:was|were) spent (?:waiting|stopped))$/iu],
  ['elapsed', /^(?:how (?:many seconds|much time) (?:did (?:it|they|the (?:whole |full |entire )?(?:trip|ride|route|journey)) take|was (?:used|spent)|(?:passed|elapsed)|was there)|what total time did (?:it|they|you|we) (?:take|use))$/iu],
  ['elapsed', /^(?:how (?:many seconds|much time) (?:went by|passed|elapsed)|time from (?:start to finish|leaving to (?:arrival|coming back)|departure to arrival))$/iu],
];
const localFields = [
  ['elapsed', /^(?:(?:el )?tiempo total|duraci[oó]n total|[总總]用[时時]|[总總]时[间长]|總時[間長]|全程[总總]?(?:用[时時]|[时時][间間])|(?:全行程|全体)の?時間|(?:전체|총)\s*(?:소요\s*)?시간)$/iu],
  ['moving', /^(?:tiempo en movimiento|[移运運][动動](?:用时|用時|时间|時間)|移動時間|이동\s*시간)$/iu],
  ['stopped', /^(?:tiempo de parada|[停休][留息](?:用时|用時|时间|時間)|停止時間|정차\s*시간)$/iu],
  ['distance', /^(?:distancia total|[总總]路程|全程路程|(?:総移動距離|道のりの合計)|총\s*(?:이동\s*)?거리)$/iu],
  ['elapsed-speed', /^(?:rapidez media(?:(?: de todo el | del )(?:viaje|recorrido)(?: completo)?)?|(?:全程|[总總]体)?平均速率|全行程の平均の速さ|전체\s*평균\s*속력)$/iu],
  ['moving-speed', /^(?:rapidez media en movimiento|(?:只算|仅算|僅算)移动(?:时的)?平均速率|移動中(?:だけ|のみ)の平均の速さ|이동\s*중\s*평균\s*속력)$/iu],
  ['elapsed-velocity', /^(?:velocidad media(?: de todo el (?:viaje|recorrido))?|(?:全程|[总總]体)?平均速度|全行程の平均速度|전체\s*평균\s*속도)$/iu],
];

const elapsedModifier = /^(?:including|with) (?:the |all )?(?:recorded )?(?:stops?|pauses?|breaks?|waiting|stopped time)$/iu;
const elapsedFields = new Set(['elapsed', 'elapsed-speed', 'elapsed-velocity', 'distance', 'displacement']);
const distanceVerb = '(?:go|gone|move|moved|travell?(?:ed)?|walk|walked|drive|driven|ride|ridden|roll|rolled|run|ran)';
const howFar = '(?:how far (?:did|does|had|has|would) )';
const namedActor = '(?:(?:the|that|this) (?<actor>\\p{L}+(?: \\p{L}+){0,2}?))';
const directDistance = new RegExp('^(?:' + howFar + '(?:it|he|she|they|we|you|' + namedActor + ') ' + distanceVerb +
  '|how much (?:ground|distance) (?:did|does) (?:it|they|we) cover)$', 'iu');
const namedDistance = new RegExp('\\b' + howFar + namedActor + ' ' + distanceVerb + '\\b', 'giu');
const directMean = new RegExp('^(?:how fast (?:(?:was|did|would) (?:it|he|she|they|we) (?:(?:go|move|travel|walk|ride) )?)?on average|' +
  'how fast was (?:the )?' + whole + '|(?:overall|whole-trip) speed|(?:average|mean) pace|speed (?:on average|averaged))$', 'iu');
const contractions = /\bwhat['’]s\b/giu;
const namedPossessive = /^(?<owner>\p{L}+(?:[- ]\p{L}+){0,2})['’]s\s+(?<quantity>.+)$/iu;
const namedTopic = /^(?:(?:as )?for|about|regarding)\s+(?:the\s+)?(?<owner>\p{L}+(?:[- ]\p{L}+){0,2}),\s*(?<quantity>.+)$/iu;
const namedModifier = /^(?<quantity>.+?)\s+(?:for|of)\s+(?:the\s+)?(?<owner>\p{L}+(?:[- ]\p{L}+){0,2})$/iu;
const restrictedOwner = /^(?:(?:only|just|specifically)\s+)|\s+(?:only|alone)$/giu;
const routeActorLead = /^(?:[A-Z][A-Za-z]*\d{1,3}[.)]\s*)?(?:(?:the|an?)\s+)?(?<actor>\p{L}+(?:[- ]\p{L}+){0,3}?)\s+(?:(?:first|initially|then)\s+)?(?:mov(?:es?|ed)|travell?(?:s|ed)|walk(?:s|ed)?|run(?:s)?|ran|go(?:es)?|went|rides?|rode|roll(?:s|ed)?|cycles?|cycled|cover(?:s|ed)?|drove|drives?|swims?|swam)\b/iu;

export function routeActor(source) {
  const match = routeActorLead.exec(source.trim());
  const actor = match?.groups.actor.toLowerCase();
  return actor && !/^(?:it|he|she|they|we|you|i)$/u.test(actor) ? actor : undefined;
}

export function sameRouteActor(reference, actor) {
  const owner = reference?.toLowerCase().trim();
  const commonRole = /^(?:traveller|traveler|walker|jumper|rider|cyclist|runner|skater|motorist|driver|cart|bike|car|robot|van|scooter|trolley|truck|courier)$/u;
  return Boolean(actor && owner && (owner === actor || commonRole.test(owner) && actor.endsWith(' ' + owner)));
}

function prospectiveQuestion(value) {
  return value.replace(/^(what|which) (?:would|will) (.+?) (?:be|have been)(?=$|\s+(?:for|during|over|across|in|with|from|under)\b)/iu, '$1 is $2');
}

function requestedOwner(value) {
  const cleaned = prospectiveQuestion(questionIdentity(value).replace(contractions, 'what is'));
  const leading = namedTopic.exec(cleaned);
  if (leading) return phraseMetric(leading.groups.quantity) ? leading.groups : null;
  const expression = cleaned.replace(quantityHead, '')
    .replace(/^(?:is|are|was|were|does|did|would)\s+/iu, '').replace(determiner, '');
  if (routePossessive.test(expression) || phraseMetric(expression)) return null;
  const possessive = namedPossessive.exec(expression);
  if (possessive) return phraseMetric(possessive.groups.quantity) ? possessive.groups : null;
  const trailing = namedModifier.exec(expression.replace(/\s+(?:only|alone)$/iu, ''));
  return trailing && phraseMetric(trailing.groups.quantity) ? trailing.groups : null;
}

// A coordinate-free statement of missing source data belongs to the premise, not the list of outputs.
const measurementName = '(?:(?:recorded|measured|known|observed|available)\\s+)?(?:trips?|routes?|route records?|trip records?|measurements?|data|distances?(?: or (?:elapsed )?times?)?|(?:elapsed )?times?(?: or distances?)?)';
const ownerName = '\\p{L}+(?:[- ]\\p{L}+){0,2}';
const missingFor = new RegExp('^(?:(?:there\\s+(?:is|was|are|were)|(?:i|we)\\s+(?:have|had))\\s+)?no\\s+' + measurementName +
  '\\s+(?:(?:is|was|were|are)\\s+recorded\\s+)?for\\s+(?:the\\s+)?(?<who>' + ownerName + ')$', 'iu');
const independentActor = '(?:(?:is|was)\\s+(?:(?:a\\s+)?different|another|someone)\\s+\\p{L}+(?:\\s+\\p{L}+)?\\s+and\\s+)?';
const ownerMissing = new RegExp('^(?:the\\s+)?(?<who>' + ownerName + ')\\s+' + independentActor + '(?:has|had|gave|provided)\\s+no\\s+' + measurementName +
  '(?:\\s+(?:on record|recorded|available))?$', 'iu');
const noteBoundary = /[.?!;](?=\s+\p{L})|,\s+(?=(?:and|because|since)\b)/giu;

function separateMissingRecord(text) {
  for (const boundary of [...text.matchAll(noteBoundary)].reverse()) {
    const pos = boundary.index + boundary[0].length;
    const note = text.slice(pos).trim().replace(/^(?:and|because|since)\s+/iu, '').replace(/[.!]+\s*$/u, '');
    const actor = (missingFor.exec(note) ?? ownerMissing.exec(note))?.groups.who;
    if (actor) return { text: text.slice(0, pos).trim(), missingActor: actor.trim().toLowerCase() };
  }
  return { text, missingActor: null };
}

/** A named actor must come from the saved problem before its recorded route is reused. */
export function differentRouteActor(query, source) {
  const recorded = ' ' + source.toLowerCase().replace(/[^\p{L}]+/gu, ' ').trim() + ' ';
  return [...query.matchAll(namedDistance)].some(match => !recorded.includes(' ' + match.groups.actor.toLowerCase() + ' '));
}

function phraseMetric(value) {
  const bare = prospectiveQuestion(questionIdentity(value).replace(contractions, 'what is'))
    .replace(quantityHead, '').replace(determiner, '').replace(routePossessive, '')
    .replace(/\s+did (?:you|we) (?:get|calculate|find|obtain)(?=$|\s)/iu, '')
    .replace(/\s+(?:in (?:seconds|met(?:er|re)s|m)|en (?:segundos|metros))$/iu, '');
  const words = bare
    .replace(wholeSuffix, '').replace(/^(?:original|current|recorded)\s+|\s+(?:now|as recorded)$/giu, '');
  const split = /[,\s]+(?=(?:including|with) )/iu.exec(words);
  if (split && elapsedModifier.test(words.slice(split.index + split[0].length))) {
    const metric = phraseMetric(words.slice(0, split.index));
    return elapsedFields.has(metric) ? metric : undefined;
  }
  if (/^(?:how fast (?:was|were|is) (?:it|he|she|they) (?:just as|when) (?:it|he|she|they) (?:started|first began moving)|(?:instantaneous|instant) speed (?:at (?:the )?(?:start|finish)|just as (?:it|he|she|they) started))$/iu.test(words)) {
    return 'instantaneous-speed';
  }
  if (/^(?:(?:the )?(?:maximum|top|greatest|minimum|peak) (?:travel )?(?:speed|velocity)|(?:highest|lowest) speed (?:during|along) the trip)$/iu.test(words)) return 'extreme-speed';
  if (/^(?:(?:the )?(?:amount|volume|mass|quantity) of )?fuel (?:used|consumed|consumption)$/iu.test(words)) return 'fuel-use';
  const time = directTimes.find(([, pattern]) => pattern.test(words) || pattern.test(bare));
  if (time) return time[0];
  if (words === 'how long' && wholeSuffix.test(bare)) return 'elapsed';
  if (directDistance.test(words)) return 'distance';
  if (directMean.test(words)) return 'elapsed-speed';
  const full = fullAverage.exec(words);
  if (full) return 'elapsed-' + full[1].toLowerCase();
  if (movingAverage.test(words)) return 'moving-speed';
  if (/^(?:can|could) (?:i|we|you) (?:find|calculate|determine) (?:the )?(?:whole[- ]trip|overall|full[- ]trip) average(?: speed)?$/iu.test(words)) return 'elapsed-speed';
  return [...englishFields, ...localFields].find(([, pattern]) => pattern.test(words))?.[0];
}

function selection(match) {
  const count = match.groups.count?.toLowerCase();
  return { moving: true, ...(count ? { movingLegs: movingCount[count] ?? Number(count) } : {}) };
}

function routePhrase(text, inherited) {
  const current = questionIdentity(text);
  const match = movingTail.exec(current);
  const scope = match ? selection(match) : inherited;
  const phrase = match ? current.slice(0, match.index) : current;
  let metric = phraseMetric(phrase);
  if (!scope) return { metric };
  // A selection of moving legs does not imply the whole recorded interval.
  if (metric === 'elapsed-speed' && !elapsedOutsideMoving.test(phrase)) metric = 'moving-speed';
  else if (metric === 'elapsed' && unqualifiedElapsed.test(phrase.replace(quantityHead, '').replace(determiner, ''))) metric = 'moving';
  else if (!['moving-speed', 'moving', 'distance', 'displacement'].includes(metric)) metric = undefined;
  return { metric, ...scope };
}

const zhScopeTime = '(?:停留|休息|等待|等候|停[车車]|排[队隊])';
const zhMotion = '(?:[移運运][动動]|行[驶駛]|行[进進])';
const zhCount = '[一二两兩三四五六1-6]';
const zhNumbers = { 一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6 };
const zhScopeIntro = /^(?:[请請]|麻[烦煩])?(?:如果|要是|若(?:是)?)?(?:[这這]次|本次)?\s*/u;
const zhIncludeStops = new RegExp('^(?:把|[将將])?' + zhScopeTime + '(?:的)?(?:[时時][间間]|[时時][长長]|[几幾]分[钟鐘])?' +
  '(?:也|都)?(?:(?:要|需要)?算(?:上|入|在[内內]|进去|進去|到[里裡]面)?|[计計]入|包括)$|' +
  '^(?:算上|[计計]入|包括|算[进進]|加上)' + zhScopeTime + '(?:的?[时時][间間])?$', 'u');
const zhExcludeStops = new RegExp('^(?:(?:不(?:算|[计計](?:入)?|含|包括)|扣除|除去)' + zhScopeTime +
  '(?:的?[时時][间間])?|' + zhScopeTime + '(?:的?[时時][间間])?不(?:算|[计計](?:入)?))$', 'u');
const zhMovingSelection = '^(?:只|[仅僅])(?:算|[计計](?:入)?|看|用|考[虑慮])(?:' +
  '(?:(?<before>' + zhCount + ')(?:个|個)?段)?' + zhMotion + '(?:[时時](?:段)?|(?:的)?(?:区|區)?段|的)?|' +
  '(?:[车車]子?|它|他|[车車][轮輪]|[轮輪]子)?(?:真正在|正在|[实實][际際]在|在)?' +
  '(?:[动動]|走|跑|[骑騎]|[转轉](?:[动動])?)(?:着|著|起来|起來)?的?(?:那|[这這])?' +
  '(?:(?<after>' + zhCount + ')(?:个|個)?段|[几幾]段|[时時]候|[时時]段|[时時][间間]|部分|[区區]段|一会儿|一會兒))';
const zhSelectMoving = new RegExp(zhMovingSelection + '$', 'u');
const zhFieldMoving = new RegExp(zhMovingSelection + '的?', 'u');
const zhClauseLead = /^(?:(?:那[么麼]|那(?=[这這])|[现現]在|然后|然後|接着|接著|另外|[还還]有|再|也|[顺順]便)\s*){1,4}/u;
const zhRequestLead = /^(?:(?:能不能|可不可以|可以(?=[请請帮幫告給给算])|能(?=[请請帮幫告給给算])|分[别別]|[请請](?:[问問])?|麻[烦煩]|[帮幫]我|告[诉訴]我|[給给]我|[給给]出|[讲講]一下|算(?:一下|一算)?|[计計]算(?:一下)?|求(?:出)?|[顺順]便|再|也|我?想(?:知道|[问問]))\s*){1,8}/u;
const zhAnchor = /^(?:[这這那](?:一)?(?:趟|次|段)(?:行程|路程|旅程|路)?的?|(?:[刚剛]才|同一次)的?(?:行程|路程|旅程)的?)/u;
const zhWhole = /^(?:全程|整(?:[个個]行程|趟(?:行程)?|段行程)|[从從](?:出[发發]到[达達]|[头頭]到尾|起[点點]到[终終][点點]|[开開]始到[结結]束))/u;
const zhElapsed = new RegExp('(?:' + zhWhole.source + ')的?(?:[总總])?|^(?:(?:一|[总總])共|[总總共])', 'u');
const zhMoving = new RegExp('^' + zhMotion + '(?:[时時](?:段|(?![间間长長]))的?|(?:的)?(?:区|區)?段的?)?', 'u');
const zhStopped = new RegExp('^' + zhScopeTime + '的?', 'u');
const zhAskEnd = /(?:各自?|分[别別]|又)?(?:有|是|[为為])?(?:多少(?:秒|分[钟鐘]|米|公尺)?|多[长長](?:[时時][间間])?|多久|多快|多大)(?:呢|呀|啊|了|来着|來著)?$/u;
const zhTimeQuestion = /^(?:(?:用|花|耗|[费費])(?:了)?(?:多久|多少(?:[时時][间間]|秒|分[钟鐘])?|多[长長](?:[时時][间間])?)|(?:走了?|跑了?)(?:多久|多少秒))(?:呢|呀|啊|了|来着|來著)?$/u;
const zhTimeField = /^(?:用[时時]|所用[时時][间間]|[时時][间間]|[时時][长長]|耗[时時]|[经經][过過][时時][间間])$/u;
const zhSpeed = /^(?:平均速率|均速|平均(?:下来|下來|起来|起來)?(?:有|是)?多快)$/u;
const zhExpected = /^(?:[请請]|麻[烦煩])?(?:(?:[给給](?:我|出)?|列出)(?<count>[一二两兩三四五六1-6])(?:个|個)?(?:[结結]果|答案)|分[别別](?:算(?:一下)?|[给給]出)(?:[结結]果|答案))$/u;
const zhCourtesy = /^(?:麻[烦煩](?:了)?|拜托|拜託|[谢謝]{2}(?:你)?|多[谢謝]|可以[吗嗎]|[请請])$/u;
const zhRecordAside = /^(?:(?:按|用|[参參]考|根据|根據)?(?:已有|已[记記][录錄])的?(?:[数數]据|資料|[记記][录錄])|(?:按(?:照)?|用|以)[这這那](?:趟|次)(?:行程)?(?:[来來])?算)$/u;
const zhUnspecifiedScope = /^(?:按(?:照)?|用|以)(?:[这這那](?:个|個|次)|[刚剛]才(?:[说說]|[选選])的|[图圖][里裡上]([选選]|[标標])的|上面(?:[选選]的)?)(?:[时時]段|[时時][间間]|口[径徑]|范[围圍])(?:算|[计計]算)?$/u;
const zhHeading = /^(?:(?:[计計]算|[计計][时時])?(?:口[径徑]|范[围圍])|想[问問]的|[问問][题題])$/u;

function movingLegCount(match) {
  const count = match.groups.before ?? match.groups.after;
  return count ? zhNumbers[count] ?? Number(count) : null;
}

function chineseScope(text) {
  const phrase = text.replace(zhScopeIntro, '');
  const framed = phrase.replace(/^(?:按(?:照)?|用|以|先(?:看|算))/u, '').replace(/(?:[来來])?算$/u, '');
  if (zhWhole.exec(framed)?.[0] === framed || zhIncludeStops.test(phrase)) return { basis: 'elapsed' };
  if (zhExcludeStops.test(phrase)) return { basis: 'moving' };
  const match = zhSelectMoving.exec(phrase);
  if (!match) return null;
  const count = movingLegCount(match);
  return { basis: 'moving', ...(count && { movingLegs: count }) };
}

function chineseRouteField(text, common) {
  let phrase = text.replace(zhRequestLead, '');
  const anchor = zhAnchor.exec(phrase);
  if (anchor) phrase = phrase.slice(anchor[0].length);
  const elapsed = zhElapsed.exec(phrase);
  const moving = zhFieldMoving.exec(phrase);
  const field = elapsed ?? moving ?? zhMoving.exec(phrase) ?? zhStopped.exec(phrase);
  const declared = elapsed ? 'elapsed' : field && (zhStopped.test(field[0]) ? 'stopped' : 'moving');
  if (field) phrase = phrase.slice(field[0].length);
  const body = phrase.replace(zhAskEnd, '');
  // “Total” can refer to the selected section. “Whole trip” cannot.
  const explicitBasis = !elapsed || zhWhole.test(elapsed[0]);
  if (common && (declared && explicitBasis && common.basis !== declared ||
      moving && common.movingLegs && movingLegCount(moving) && common.movingLegs !== movingLegCount(moving))) return {};
  const basis = common?.basis ?? declared;
  const movingLegs = common?.movingLegs ?? (moving ? movingLegCount(moving) : null);
  let metric;
  if ((basis || anchor) && (zhTimeQuestion.test(phrase) || zhTimeField.test(body))) metric = basis ?? 'elapsed';
  else if ((zhSpeed.test(body) || zhSpeed.test(phrase)) && basis !== 'stopped') metric = (basis ?? 'elapsed') + '-speed';
  else if (/^平均速度$/u.test(body) && basis !== 'moving' && basis !== 'stopped') metric = 'elapsed-velocity';
  else if (/^路程$/u.test(body) && basis !== 'stopped') metric = 'distance';
  else if (/^(?:[带帶]符[号號]|[净淨])?位移$/u.test(body) && basis !== 'stopped') metric = 'displacement';
  return { metric, ...(declared && explicitBasis && { explicitBasis: declared }), ...(movingLegs && { movingLegs }) };
}

/** A parenthetical must be understood. Unrecognized instructions or measurements remain unresolved. */
function chineseFragments(query) {
  const consumed = query.replace(/\(([^()]*)\)/gu, (original, aside) => {
    const note = aside.trim();
    if (zhCourtesy.test(note) || zhRecordAside.test(note)) return '';
    return chineseScope(note) ? ';' + note + ';' : original;
  });
  return /[()]/u.test(consumed) ? null : consumed.split(/[?,.!;:，。！？；：、]+/u)
    .map(fragment => fragment.trim().replace(zhClauseLead, '')).filter(Boolean);
}

/** Consume a recorded-time selector and each requested quantity independently. */
function chineseRouteRequests(query) {
  if (!/(?:速率|均速|平均|[时時][间間]|用[时時]|多少秒|多久|路程|位移)/u.test(query) ||
      /[A-Za-z\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(query)) return null;
  const fragments = chineseFragments(query);
  if (!fragments) return { requests: [], original: false };
  let common = null;
  let unresolvedScope = false;
  let expected = null;
  const parts = [];
  for (const fragment of fragments) {
    if (zhCourtesy.test(fragment) || zhHeading.test(fragment) || zhRecordAside.test(fragment)) continue;
    if (zhUnspecifiedScope.test(fragment)) {
      unresolvedScope = true;
      continue;
    }
    const count = zhExpected.exec(fragment);
    if (count) {
      const value = count.groups.count;
      if (value) {
        const size = zhNumbers[value] ?? Number(value);
        if (expected !== null && expected !== size) return { requests: [], original: false };
        expected = size;
      }
      continue;
    }
    const scope = chineseScope(fragment);
    if (scope) {
      if (common && (scope.basis !== common.basis ||
          scope.movingLegs && common.movingLegs && scope.movingLegs !== common.movingLegs)) return { requests: [], original: false };
      common = { ...common, ...scope };
      continue;
    }
    parts.push(...fragment.split(/以及|还有|還有|和|與|与/u));
  }
  const requests = parts.map((text, id) => ({ id, text, ...chineseRouteField(text, common) }));
  if (!requests.length || expected !== null && requests.length !== expected || requests.some(({ metric }) => !metric)) {
    return common || expected !== null || unresolvedScope ? { requests: [], original: false } : null;
  }
  if (unresolvedScope) {
    const canCompare = !common && requests.some(({ metric }) => metric === 'elapsed-speed') &&
      requests.every(({ metric, explicitBasis }) => !explicitBasis && ['elapsed-speed', 'elapsed'].includes(metric));
    if (!canCompare) return { requests: [], original: false };
  }
  return { requests, original: false, ...(unresolvedScope && { scopeOptions: true }) };
}

const openQuestionLead = /^(?:(?:what|which|why|where|how|when|can|could|does|did|is|was|were|would|explain)\b|(?:qué|cuál|por qué|dónde|cómo)\b|(?:请问|請問|为什么|為什麼|怎么|怎麼)|どうして|なぜ|왜)/iu;
const scopeInstruction = /^(?:can|could|would) (?:you|we) (?:please )?(?:apply|use|count|include|exclude|consider|skip|omit|ignore|remove|switch|change)\b/iu;
const routeMeasureWords = /\b(?:time|seconds?|duration|speed|pace|rate|mean|average|how long|denominator|distance|displacement)\b|tiempo|duraci[oó]n|rapidez|velocidad|distancia|用[时時]|时间|時間|速率|速度|路程|位移|速さ|所要|거리|시간|속도|속력/iu;

// An unconsumed phrase could qualify other numbers. Only a clearly separate,
// non-route question can remain open without changing the meaning of a rate.
export function independentOpenRouteQuestion(value) {
  const question = questionIdentity(value);
  return openQuestionLead.test(question) && !/[.,:;?!。？！；，]/u.test(question) &&
    !scopeInstruction.test(question) && !routeMeasureWords.test(question) && !hasRouteReadLimit(question) && !excludesRecordedStopTime(question);
}

const statedRecordedDistance = /\b(?:recorded|original|actual|saved|whole|entire) (?:trip|route|journey)\b|原[题題]的[总總]路程|全程路程/iu;

/** Whole-route readouts only. Stage-specific, hypothetical and edit requests use their own solver. */
export function routeMetricRequests(query, { single = false } = {}) {
  if (excludesRecordedStopTime(query)) {
    const timing = recordedTimingPlan(query, undefined, { single });
    if (timing) return timing;
  }
  const statement = separateMissingRecord(query);
  const phrase = prospectiveQuestion(questionIdentity(clearQuestionLead(statement.text)).replace(contractions, 'what is').replace(subjectLead, ''))
    .replace(unchangedSource, '');
  const local = chineseRouteRequests(phrase);
  if (local) return local.requests.length > 1 || single && local.requests.length ? local : null;
  const frame = movingFrame.exec(phrase);
  const trailing = !frame && movingTail.exec(phrase);
  const inherited = frame ? selection(frame) : trailing ? selection(trailing) : null;
  const read = (frame ? phrase.slice(frame[0].length) : trailing ? phrase.slice(0, trailing.index) : phrase)
    .replace(/\b(?:together with|alongside)\b/giu, 'and');
  if (/\b(?:with and without|including and excluding)\b|(?:whole|full)[- ](?:trip|route) and moving-only average/iu.test(read)) return null;
  const planned = questionPlan(read);
  if (planned.alternate || planned.units.some(unit => unit.scope !== 'recorded')) return null;
  const phrases = planned.units.flatMap(unit => {
    const head = clearQuestionLead(unit.text).replace(subjectLead, '');
    for (const lang of ['en', 'es', 'zh', 'ja', 'ko']) {
      const outputs = coordinatedOutputs(head, lang);
      if (outputs) return outputs;
    }
    return [head];
  });
  const original = averageScope.test(query.toLowerCase());
  const ambiguous = original && currentScope.test(query);
  const addressed = [];
  for (const phrase of phrases) {
    const previous = addressed.at(-1);
    if (previous && movingModifier.test(questionIdentity(phrase))) {
      addressed[addressed.length - 1] = previous + ' ' + phrase;
    } else if (previous && elapsedFields.has(phraseMetric(previous)) && elapsedModifier.test(questionIdentity(phrase))) {
      addressed[addressed.length - 1] = previous + ', ' + phrase;
    } else addressed.push(phrase);
  }
  const requests = addressed.map((text, id) => {
    const explicit = requestedOwner(text);
    const owner = explicit?.owner.replace(restrictedOwner, '').trim();
    return { id, text, ...routePhrase(explicit?.quantity ?? text, inherited),
      ...(owner && { owner, deniedRecord: owner.toLowerCase() === statement.missingActor }) };
  });
  if ((!single && requests.length < 2) || !requests.some(request => request.metric || request.owner)) return null;
  const scopeOpen = ambiguous || requests.some(({ metric, owner, text }) => !metric && !owner && !independentOpenRouteQuestion(text));
  return {
    original,
    requests: scopeOpen ? requests.map(request => {
      const independentDistance = !ambiguous && request.metric === 'distance' && statedRecordedDistance.test(request.text);
      return independentDistance ? request : { ...request, metric: undefined, owner: undefined };
    }) : requests,
    ...(scopeOpen && { scopeOpen: true }),
  };
}

export function hasRouteReadLimit(text) {
  return readSelector.test(text);
}

const nonStop = /\b(?:(?:(?:did|does|do|has|have|had) not|(?:didn|doesn|don|hasn|haven|hadn)['’]t|never)\s+(?:stop(?:ped|ping)?|paus(?:e|ed|ing)|wait(?:ed|ing)?|rest(?:ed|ing)?|(?:take|took|taken) (?:a|any) break)|(?:without|no)\s+(?:any\s+)?(?:stopping|waiting|pausing|resting|stops?|pauses?|breaks?|rest|a stop|a pause)|(?:no|zero)\s+stopp(?:ed|ing) time|(?:no (?:se )?detiene|sin (?:detenerse|parar|pausas?|paradas?)))\b|(?:没有|沒有|未曾?|不曾|并未|並未|不)(?:停留|停下|停[车車]|停顿|停頓|休息)|(?:止まらず|止まりません|停止せず|休憩なし)|(?:멈추지 않|정차 없이|쉬지 않)/giu;
const allRoute = /\b(?:never|throughout|entire (?:trip|route)|whole (?:trip|route)|at no point|at any point)\b|全程|整个行程|整個行程|全行程|전체/iu;
const boundedNegation = /\b(?:except|until|unless|other than|but|only (?:on|in|during))\b|除了|除非|直到|ただし|まで|제외/iu;

export function routeStopStatement(clause) {
  const found = [...clause.matchAll(nonStop)];
  return found.length ? {
    rest: clause.replace(nonStop, ' '),
    excludesStop: true,
    throughout: allRoute.test(clause) && !/\b(?:before|after|during (?:the )?(?:first|second)|first|second|last|between)\b/iu.test(clause),
    qualified: boundedNegation.test(clause),
  } : { rest: clause };
}

export function asksToAddStop(text) {
  const question = questionIdentity(text);
  const ask = /(?:^|[.!?,;]\s*)\s*(?:is|are|am|does|do|did)\b|\b(?:could|can|may|would|should|possible|fit)\b|能否|可不可以|(?:可以|能).{0,12}[吗嗎]|可能|가능/iu;
  const stop = /\b(?:stops?|pause[ds]?|waiting|rest|breaks?|stoppage)\b|停留|停[车車]|休[息憩]|정차/iu;
  const include = /\b(?:add(?:ed|ing)?|extra|additional|another|also|positive|non[- ]?zero|includ(?:e|ed|ing)|count(?:ed|ing)?|fit|insert|go into|put (?:it|that|this) into|factor into|belong in|treat.{0,30}as part of)\b|\bwithout changing\b|再加|额外|額外|非零|计入|計入|追加|추가/iu;
  return ask.test(question) && stop.test(question) && include.test(question);
}

const absentEvent = /\b(?:stops?|rest|pause|break)\b[^.!?]{0,54}\b(?:(?:never|did not|didn['’]t)\s+(?:happen|take place|occur)(?:ed)?|(?:unrecorded|unobserved)|(?:was|were) (?:not|never) (?:recorded|observed|taken|part of)|(?:wasn|weren)['’]t (?:recorded|observed|taken|part of))\b|没有发生|沒有發生|実際にはなかった|기록에 없/u;
const absentModifier = /\b(?:a|the|any) (?:nonexistent|unrecorded|unobserved|make-believe) (?:\S+ ){0,3}(?:stops?|rest|pause|break)\b/iu;
const absenceOfEvent = /\b(?:there (?:was|were) no (?:actual |recorded )?(?:stops?|pauses?|breaks?)|nothing ever stopped|no (?:stop|pause) took place)\b/iu;
const changesScenario = /^(?:what if|if|imagine|suppose|assum(?:e|ing)|hypothetically|in (?:a|this|that) hypothetical)\b|^(?:假设|假設|设想|設想|如果|もし|仮に|만약)/iu;

/** A question about counting a stop has a scope of its own. Never infer one from an old total. */
export function recordedStopRequest(text) {
  const query = questionIdentity(text);
  if (changesScenario.test(query) || !asksToAddStop(query)) return null;
  const excluded = routeStopStatement(query).excludesStop || absentEvent.test(query.toLowerCase()) ||
    absentModifier.test(query) || absenceOfEvent.test(query);
  const proposed = /\b(?:add(?:ed|ing)?|extra|additional|another|non[- ]?zero|fit|insert)\b|再加|额外|額外|追加|추가/iu.test(query);
  return { excluded, proposed };
}
