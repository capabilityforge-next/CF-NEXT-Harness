import { questionIdentity } from './question-coverage.mjs';
import { countToken, readCount } from './count-words.mjs';

const timingViews = {
  elapsed: { time: 'elapsed', rate: 'elapsed-speed' },
  moving: { time: 'moving', rate: 'moving-speed' },
  stopped: { time: 'stopped', rate: 'stopped-speed' },
};

const discourse = /^(?:(?:那[么麼]|另外|然后|然後|接着|接著|并(?:且)?|並(?:且)?|同[时時]|再|[顺順]便|先|回到|[请請](?:[问問])?|能不能|(?:可不可以)|[告請请]?[訴诉]我|[幫帮]我|我想[問问]|[給给]出|算(?:一下)?|[计計]算|[读讀]一下|核[对對])\s*){1,7}/u;
const sameRecording = /^(?:沿用|按(?:照)?|[根依]据|用)?(?:[这這](?:一)?趟|[这這](?:一)?段路|图中的行程|圖中的行程|[刚剛]才的行程)(?:行程|[记記][录錄])?的?/u;
const selectors = /^(?:(?:如果|若|要是))?((?:光|只|[仅僅])(?:把|看|算|取|用|[计計](?:入)?|[统統][计計])|(?:按(?:照)?|[计計]算|[统統][计計]|用))/u;
const elapsed = /^(?:含(?:上|有)?(?:中途的?)?(?:停留|等待|等候|休息)|全程|整趟(?:路程|行程|[过過]程)?|整(?:个|個)?段(?:路程|行程|[过過]程)|整个[过過]程|整個[过過]程|[从從](?:起步|[出發发]|[起终終][点點]|[开開]始|[头頭])到(?:抵[达達]|[达達]|到[达達]|[终終][点點]|[结結]束|尾))的?/u;
const moving = /^(?:(?:它|車輛|车辆|小[车車]|車子?|车子?)?(?:[实實][际際](?:有)?|真正)?(?:(?:正在|有在|在)?(?:走[动動]|移[动動]|[运運][动動]|行[进進驶駛])|(?:正在|有在|在)走)(?:的)?(?:[时時][间間]|[时時]段|[阶階]段|路段|[区區][间間]|部分|[时時]候)?)/u;
const stopped = /^(?:(?:它|車輛|车辆|小[车車]|車子?|车子?)?(?:中[途间間]|原地)?(?:[处處][于於])?(?:停(?:着|著)(?:等(?:待|候)?)?|停(?:下(?:来|來)?|留|止|住|等|[车車])?|等待|等候|排[队隊]|休息|[静靜]止)(?:[状狀][态態])?(?:的)?(?:[时時][间間]|[时時]段|[阶階]段|路段|[区區][间間]|部分|[时時]候)?)/u;
const stoppedWords = stopped.source.slice(1);
const countStop = new RegExp('^(?:连|連|把|[将將])?' + stoppedWords +
  '(?:的)?(?:那(?:一)?[会會][儿兒]|也|都|同[样樣]|再|重新)*' +
  '(?:算(?:上|进去|進去|在[内內]|回去|回[来來])|[计計]入|加(?:入|上|回去|回[来來]))$', 'u');
const includeStop = new RegExp('^(?:[计計]入|算上|加上|包括)' + stoppedWords + '$', 'u');
const chinesePauseOmission = '(?:(?:[这這]次|[两兩]项都)?(?:不要[计計]入|不[计計](?:入)?|不算|[别別]算上|排除|去掉|扣掉)' + stoppedWords +
  '|(?:把|[将將])' + stoppedWords + '(?:全部|都|也)?(?:去掉|扣掉|排除))';
const excludeStop = new RegExp('^' + chinesePauseOmission + '$', 'u');
const viewTail = /^(?:的)?(?:口[径徑]|[时時]段|[时時][间間]|部分)?(?:[来來]算|算|放[进進]分母|[计計]入分母)?$/u;
const knownAside = /^(?:好(?:的|吧)?|[请請]|[谢謝][谢謝]|[请請][问問]|按[图圖]|(?:按(?:照)?|照)原[记記][录錄]|按已有[记記][录錄]|用已有[数數]据|用已有資料)$/u;
const overview = /^(?:(?:合[计計]|合起[来來]|累[计計]|一共|[总總]共|共有|共|[总總][计計]|[分]别|分別)\s*){1,3}/u;
const durationWords = '(?:[总總])?(?:[时時][长長]|(?:所)?用[时時](?:[间間])?|[时時][间間])';
const durationQuestion = '(?:多少(?:[时時][间間]|秒(?:[钟鐘])?)?|多久|多[长長](?:[时時][间間])?|[几幾]秒(?:[钟鐘])?)';
const tripTotal = /^(?:一共|[总總](?:共|[计計]|[时時][长長]|用[时時]))/u;
const timeAsk = new RegExp('^(?:' + durationWords + '(?:(?:有|是|[为為]|分[别別])?' + durationQuestion + ')?|' +
  '(?:用|花|[费費]|耗|[过過]|[经經][过過]|持[续續])(?:了)?' + durationQuestion + '|(?:了|有|是)?' + durationQuestion +
  ')(?:呢|呀|啊)?$', 'u');
const speedAsk = /^(?:(?:平均速率|均速|平均速度大小)(?:(?:又|分[别別])?(?:有|是|[为為])?(?:多少|多快|多大))?|平均(?:[下起][来來])?(?:每秒|秒速)(?:(?:往|向)前)?(?:走(?:了)?|跑(?:了)?|行[进進]|移[动動]|有)?(?:多少|[几幾])(?:米|公尺)|平均(?:[下起][来來])?(?:有|是)?多快)(?:呢|呀|啊)?$/u;
const instantaneous = /^(?:(?:[刚剛])?(?:起步|出[發发]|停[车車]|[转轉]身)时(?:的)?|(?:[刚剛])?(?:起步|出[發发]|停[车車]|[转轉]身)那(?:一)?(?:刻|瞬(?:[间間])?))(?:的)?(?:瞬[时時])?(?:(?:速度|速率)(?:是|有)?多少|有多快|多快)(?:呢)?$/u;
const premiseChange = /[0-9]|\b(?:km\/h|m\/s)\b|不知道|未知|不明|[没沒]有?[记記][录錄测測]|未[测測記记]|缺[少失]|[改變变替换換]成|改[为為]|不再|本[来來]就|根本|[额額]外|另一个|另一個|不同|除非|假[设設]|假如|不[应该給给]|只取第/u;

function scopeReadout(text) {
  if (countStop.test(text) || includeStop.test(text)) return { scope: 'elapsed', rest: '' };
  if (excludeStop.test(text)) return { scope: 'moving', rest: '' };
  const leading = selectors.exec(text);
  const framed = leading ? text.slice(leading[0].length) : text;
  const body = framed.replace(/^(?:[当當]|在)(?=(?:它|车辆|車輛|小[车車]|[处處][于於]|停住|[静靜]止))/u, '')
    .replace(/^(?:[这這]些|那些|[这這][几幾]个|[这這][几幾]段)(?=[移运運][动動]|走[动動]|停留|[静靜]止)/u, '');
  const candidates = [['elapsed', elapsed], ['stopped', stopped], ['moving', moving]];
  for (const [scope, pattern] of candidates) {
    const found = pattern.exec(body);
    if (!found) continue;
    const rest = body.slice(found[0].length).replace(/^(?:[时時]|的[时時])(?=[用花持幾几]|呢|$)/u, '');
    if (!leading && timeAsk.test(rest)) return { scope, rest };
    if (viewTail.test(rest)) return { scope, rest: '' };
    // The caller still has to consume the full remaining quantity phrase.
    return { scope, rest };
  }
  return null;
}

function splitReadout(text) {
  const expanded = text.replace(/\(([^()]*)\)/gu, (original, part) => {
    if (knownAside.test(part.trim())) return '';
    return scopeReadout(part.trim())?.rest === '' ? '；' + part + '；' : original;
  });
  if (/[()]/u.test(expanded)) return [];
  return expanded.split(/[，、。；：！？,.!?:;\n]+|以及|[还還]有|和|與|与/u).map(clause => clause.trim()).filter(Boolean);
}

function chineseTiming(text, single) {
  if (!/\p{Script=Han}/u.test(text) || /[A-Za-z\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(text)) return null;
  const fragments = splitReadout(text);
  if (!fragments.length || fragments.length > 10) return null;
  let shared;
  let wholeReference = false;
  const fields = [];
  for (const fragment of fragments) {
    if (knownAside.test(fragment)) continue;
    const question = fragment.replace(discourse, '');
    const reference = sameRecording.exec(question);
    const segment = shared && /^(?:[这這那](?:一)?段|[这這那]段期[间間])的?/u.exec(question);
    const prefix = reference ?? segment;
    const words = prefix ? question.slice(prefix[0].length) : question;
    wholeReference ||= Boolean(reference) || tripTotal.test(words);
    const phrase = words.replace(overview, '');
    if (instantaneous.test(phrase)) {
      fields.push({ quantity: 'instantaneous', text: fragment });
      continue;
    }
    const tail = /(?:\s*|^)(?:只在|在|限于|限於)(?:[这這]些|那些|[这這][几幾]个|[这這][几幾]段)(?:移[动動]|[运運][动動]|停留|[静靜]止)(?:的)?(?:[阶階]段|[时時]段|部分|路段|[区區][间間])(?:之中|[里裡]|[内內])?$/u.exec(phrase);
    const field = tail ? phrase.slice(0, tail.index).trim() : phrase;
    const scoped = scopeReadout(field);
    const tailScope = tail && scopeReadout(tail[0].trim().replace(/^(?:只在|在|限于|限於)/u, ''))?.scope;
    if (tailScope && scoped?.scope && tailScope !== scoped.scope) return null;
    if (scoped?.rest === '') {
      if (shared && shared !== scoped.scope) return null;
      shared = scoped.scope;
      continue;
    }
    const amount = (scoped?.rest ?? field).replace(overview, '');
    const quantity = timeAsk.test(amount) ? 'time' : speedAsk.test(amount) ? 'rate' : null;
    if (!quantity) return null;
    fields.push({ scope: scoped?.scope ?? tailScope, quantity, text: fragment });
  }
  return compile(fields, shared ?? (wholeReference ? 'elapsed' : undefined), single);
}

function compile(fields, shared, single) {
  if (!fields.length || fields.length > 6 || !shared && !fields.some(field => field.scope)) return null;
  const needsScope = !shared && fields.some(field => field.scope && field.scope !== 'elapsed');
  const requests = fields.map(({ scope, quantity, text }, id) => {
    const view = scope ?? shared ?? (needsScope ? undefined : 'elapsed');
    return { id, text, metric: quantity === 'instantaneous' ? 'instantaneous-speed' : timingViews[view]?.[quantity] };
  });
  const stoppedRate = requests.some(item => item.metric === 'stopped-speed');
  return (single || requests.length > 1 || stoppedRate) && requests.some(item => item.metric !== 'instantaneous-speed')
    ? { requests, original: false, timedViews: true }
    : null;
}

const englishVehicle = '(?:it|he|she|they|that|this|the (?:vehicle|object))';
const englishMotion = '(?:actually\\s+)?(?:moving|in motion|travell?ing|in movement|rolling)';
const englishStill = '(?:stopped|stationary|motionless|at rest|at a standstill|stand(?:ing)? still|not moving|parked|idle)';
const englishIntervals = '(?:periods?|portions?|sections?|intervals?|segments?|stages?|phases?|parts?|spans?|stretch(?:es)?|legs?)';
const englishSubjectTime = '(?:(?:time|seconds|' + englishIntervals + ') )?' +
  '(?:(?:when|while|where|in which) (?:' + englishVehicle + ' (?:(?:was|were|is|are|stayed|remained) )?)?|spent )';
const englishMovingView = new RegExp('^(?:(?:moving|motion|movement) (?:time|' + englishIntervals + ')|(?:time|' +
  englishIntervals + ') (?:in motion|spent moving)|' +
  englishSubjectTime + '(?:' + englishMotion + '|moved|rolled|travelled|traveled))$', 'iu');
const englishStoppedView = new RegExp('^(?:stops?|(?:recorded )?(?:stationary|stopped|paused|waiting|resting) (?:time|' +
  englishIntervals + ')|' + englishSubjectTime + englishStill +
  '|(?:time|' + englishIntervals + ') (?:at rest|at a standstill|spent (?:stopped|waiting)))$', 'iu');
const englishJourney = '(?:trip|ride|run|journey|route|outing)';
const savedJourneyReference = new RegExp('\\s+(?:for|of|from|in|over|based on)\\s+(?:(?:the|this|that)\\s+)?' +
  '(?:same|recorded|saved|given|current)\\s+' + englishJourney + '$', 'iu');
const englishWholeView = new RegExp('^(?:(?:whole|entire|full|complete) ' + englishJourney + '|(?:all|every) (?:(?:of )?the )?' + englishIntervals +
  '|from (?:the )?(?:start|departure|beginning) to (?:the )?(?:finish|arrival|end))$', 'iu');
const englishTimeSpan = '(?:time|seconds|' + englishIntervals + ')';
const englishStopLabel = '(?:(?:stop(?:ped|ping)?|stationary|wait(?:ing)?|rest(?:ing)?|pause[ds]?|break|standstill|stoppage|parked|idle) ' + englishTimeSpan +
  '|stops?|waits?|waiting|rests?|breaks?|pauses?|' + englishTimeSpan + ' ' +
  '(?:(?:(?:that |when |while )?' + englishVehicle + ' )?(?:(?:spent |was |were )?' + englishStill +
  '|waiting|waited)))';
const includeEnglishStops = new RegExp('^(?:includ(?:e|ing)|add in) (?:all |the )?' + englishStopLabel +
  '(?: too| as well| in (?:the )?(?:total|whole trip|elapsed time))?$|^count(?:ing)? (?:all |the )?' + englishStopLabel +
  '(?: too| as well| in (?:the )?(?:total|whole trip|elapsed time))$' +
  '|^with (?:the |all )?' + englishStopLabel + ' (?:included|counted)$', 'iu');
const restoreEnglishStops = new RegExp('^(?:(?:put|add|count|factor) (?:all |the )?(?:recorded )?' + englishStopLabel +
  ' back (?:in|into (?:the )?(?:trip|total|denominator|elapsed time))(?: this time)?|(?:includ(?:e|ing)|count(?:ing)?) (?:all |the )?(?:recorded )?' +
  englishStopLabel + ' again)$', 'iu');
const pauseTime = '(?:all |the |any )?(?:recorded )?' + englishStopLabel;
const denominatorSlot = '(?:both|(?:either |both |the |that )?(?:readings?|results?|numbers?|calculations?|answers?|figures?|clock|denominator|time|total))';
const englishPauseOmission = '(?:(?:exclud(?:e|ing)|ignor(?:e|ing)|skip(?:ping)?|omit(?:ting)?|without|(?:don[’\\x27]t|do not) (?:count|include)|deduct|subtract) ' +
  pauseTime + '(?: from ' + denominatorSlot + ')?|(?:leav(?:e|ing)|tak(?:e|ing)|keep(?:ing)?) ' + pauseTime +
  ' (?:out(?: of ' + denominatorSlot + ')?|outside ' + denominatorSlot + ')|no ' + englishStopLabel +
  '(?: (?:counted|included)| in ' + denominatorSlot + ')|with ' + pauseTime + ' (?:omitted|excluded|left out)|' +
  pauseTime + ' (?:should |must )?(?:contribute nothing|does not count)(?: (?:to|in) ' + denominatorSlot + ')?)';
const excludeEnglishStops = new RegExp('^' + englishPauseOmission + '$', 'iu');
const embeddedPauseOmission = new RegExp('\\b' + englishPauseOmission + '\\b', 'iu');
// Binding a partial answer to the prior whole trip is unsafe if a pause
// exclusion is expressed but has no fully understood timing selector.
const possibleOmission = /\b(?:(?:omit|exclude|ignore|skip|without)\w*\b[^.!?]{0,28}\b(?:pause[ds]?|stops?|waiting|stationary|rest(?:ing)?|stoppage|standstill)|(?:paused?|resting|waiting|stationary|stoppage|standstill)[^.!?]{0,28}\b(?:omitted|excluded|left out|outside|does not count))\b|\b(?:sin(?: contar)?|exclu(?:ye|ir|yendo))\s+(?:(?:el tiempo de|las?|los?)\s+){0,2}(?:pausa[ds]?|paradas?|esperas?|descansos?)\b|(?:停止|停車|休憩)(?:時間)?を(?:除|含め[なず])|(?:정차|정지|휴식)(?:한)?(?:\s*시간)?(?:을|를|는)?\s*(?:빼|제외|없이)/iu;
const embeddedChineseOmission = new RegExp(chinesePauseOmission, 'u');

export function excludesRecordedStopTime(text) {
  return embeddedPauseOmission.test(text) || embeddedChineseOmission.test(text) || possibleOmission.test(text);
}
const englishStarter = /^(?:(?:please|next|now|also|then|and|(?:can|could|would) you|moreover|in addition)\s+){1,5}/iu;
const englishViewIntro = /^(?:(?:during|in|for|over|across|throughout|within|(?:(?:only|just) )?(?:use|count|includ(?:e|ing)|consider)|(?:restrict|limit) (?:it|this|the calculation) to|(?:i|we) (?:only |just )?mean|focus (?:only )?on|look (?:only )?at)\s+)?(?:(?:only|just|the|those|these|all|same|recorded)\s+){0,5}/iu;
const englishReadLead = /^(?:what(?:['’]s|\s+(?:was|were|is|are))|(?:give|tell|show|calculate|report|find)(?:\s+me)?(?:\s+both)?)\s+/iu;
const englishDeterminer = /^(?:the|this|that|its|their|his|her|our)\s+/iu;
const englishReadTail = /\s+(?:in total|in all|altogether|all told|(?:was|were) there)$/iu;
const pairedReadTail = /\s+(?:both together|together|side by side|as a pair|respectively)(?:\s+please)?$/iu;
const englishDurationLead = /^how (?:long|much time|many seconds)$/iu;
const englishStopSubject = '(?:pause|stop|standstill|break|wait|rest|waiting time)';
const subjectDeterminer = '(?:(?:this|the|that|its|their) )?';
const englishDurationSubject = '(?:(?:(?:this|the|that) )?(?:(?:whole|full|entire|complete) )?' + englishJourney +
  '|' + subjectDeterminer + '(?:time|moving time|period|interval|' + englishStopSubject + '|whole thing)|' + englishVehicle + '|there)';
const englishDurationVerb = '(?:last|take|spend|pass|elapse|spent|stay|stayed|remain|remained|be|moving|going|in motion|' +
  'stopped|stationary|motionless|at rest|at a standstill|going on|go on|go for|last for|stay for|wait|wait for|recorded|measured|counted|for)';
const englishDurationClause = new RegExp('^how (?:long|much time|many seconds) (?:was|were|did|does)(?: ' +
  '(?<subject>' + englishDurationSubject + '))?(?: (?<action>' + englishDurationVerb + '(?: ' +
  englishDurationVerb + '){0,2}))?$', 'iu');
const stoppedDurationSubject = new RegExp('^' + subjectDeterminer + englishStopSubject + '$', 'iu');
const englishDurationNoun = /^(?:total |recorded |combined |actual )?(?:time|duration|(?:trip|route|journey|outing|elapsed|moving|movement|in-motion|stationary|stopped|waiting) (?:time|duration)|time (?:that passed|(?:spent )?(?:moving|in motion|stopped|waiting|at rest)))$/iu;
const englishDurationValue = /^(?:what (?:did|does) (?<noun>.+) (?:add up to|come to|amount to|work out to|total)|how (?:long|much|many seconds) (?:was|is|were) (?<duration>.+))$/iu;
const durationQuestionInformedByNoun = /^(?:how much|what) (?<duration>.+) (?:(?:is|was|are|were) (?:that|there|it)|(?:did|does) (?:that|it|this) (?:add up to|come to|amount to|work out to|take|give(?: us)?|make|mean)|(?:did|do) (?:we|you) (?:get|count|measure|find|calculate|use)|(?:was|were|is) (?:used|spent|counted|measured|recorded))$/iu;
const explicitJourneyDuration = new RegExp('\\b(?:' + englishJourney + ') (?:last|take|go on)\\b', 'iu');
const englishSpeedQuestion = /^(?:average|mean)\s+(?:(?:travel|travelling|traveling)\s+)?(?:speed|rate)(?:\s+was\s+(?:what|how much))?$/iu;
const englishSpeedClause = new RegExp('^(?:how fast (?:was|were|did) ' + englishVehicle +
  '(?: (?:going|moving|travell?ing|go|move|travel))? on average|what speed did ' + englishVehicle + ' average)$', 'iu');
const unsafeEnglishPremise = /\b(?:imagine|change[ds]?|replac\w*|unknown|missing|never|unrecorded|unmeasured|no longer|another (?:trip|route))\b/iu;

const scopeCondition = /^(?:(?:if|assuming) (?:we|you|i) (?:are |were to )?|let['’]s )/iu;
const returnVerb = '(?:(?:back|(?:go(?:ing)?|switch(?:ing)?|turn(?:ing)?) back|return(?:ing)?|revert(?:ing)?)(?: (?:our|the|this) (?:calculation|view|answer|readout))?)';
const conversationalReturn = '(?:(?:can|could|shall) we |(?:i|we) (?:want|need) to )?';
const returnToReadout = new RegExp('^' + conversationalReturn + returnVerb + '(?: to(?:\\s+|$)|$)', 'iu');
const restoredReadoutFrame = /^(?:(?:the|that|this) (?:(?:same|previous|earlier|original|recorded|first) )?(?:one|view|reading|scope|calculation|figure|graph|numbers|result|method|way|route|trip|log)|(?:again )?(?:includ(?:e|ing)|count(?:ing)?|use|using|read(?:ing)?)|)$/iu;
const sharedViewReference = new RegExp('\\s+(?:then|there|(?:for|over|in|during|across|throughout|within) ' +
  '(?:(?:it|them|those|these)|(?:this|that|these|those|the same)(?: (?:same|recorded)){0,2} ' +
  '(?:time|times|state|scope|view|selection|' + englishIntervals +
  ')(?: of (?:the|this|that) (?:trip|journey|route|recording))?))$', 'iu');
const scopedDirective = /^(?:(?:can|could|shall) we |(?:i|we) (?:want|need) to )?(?:(?:count|use|consider|take|keep|include|look at|focus on|work with|go by|base (?:this|it|the calculation) on)(?: (?:only|just))?|(?:limit|restrict) (?:this|it|the calculation) to)(?: (?:only|just|the|those|these|same|recorded|time|seconds|parts|intervals|periods|segments|stages|portions|spans|stretches|legs)){0,5}$/iu;

function resolveViewReference(phrase, view) {
  const requested = sharedViewReference.exec(phrase);
  if (!requested || !view) return { phrase };
  return { phrase: phrase.slice(0, requested.index).trim(), view };
}

function englishQuantity(phrase, referenceView) {
  // A reference to the same recorded journey supplies the source, not an
  // elapsed-time denominator. Explicit "whole" qualifiers keep their scope.
  const words = phrase.replace(/^what\s+(?=(?:time|duration|average|mean)\b)/iu, '')
    .replace(/\s+should (?:i|we) (?:count|use|record)$/iu, '')
    .replace(englishReadLead, '').replace(englishDeterminer, '').replace(pairedReadTail, '')
    .replace(englishReadTail, '').replace(savedJourneyReference, '').trim();
  const duration = words.replace(/\b(?:actually|exactly|altogether)\s+/giu, '');
  const queriedDuration = (durationQuestionInformedByNoun.exec(duration) ?? englishDurationValue.exec(duration))?.groups;
  const possibleNoun = (queriedDuration?.noun ?? queriedDuration?.duration ?? duration.replace(/^how much\s+/iu, ''))
    .replace(englishDeterminer, '');
  const noun = resolveViewReference(possibleNoun, referenceView);
  if (englishDurationNoun.test(noun.phrase)) return { quantity: 'time', words: noun.phrase, view: noun.view };
  const clause = englishDurationClause.exec(duration)?.groups;
  if (clause || englishDurationLead.test(duration)) {
    return { quantity: 'time', words: duration, stopped: stoppedDurationSubject.test(clause?.subject ?? '') };
  }
  if (englishSpeedQuestion.test(words) || englishSpeedClause.test(words) || /^how fast on average$/iu.test(words)) return { quantity: 'rate', words };
  return null;
}

function englishScope(phrase) {
  const direction = phrase.replace(scopeCondition, '');
  const resumed = returnToReadout.test(direction);
  const selection = resumed ? direction.replace(returnToReadout, '').replace(/^(?:reading|using)\s+/iu, '')
    .replace(/^count(?:ing)?\s+/iu, 'including ') : direction;
  const wholeSelection = selection.replace(/^(?:use|count|include)\s+/iu, '');
  if (restoreEnglishStops.test(selection) || includeEnglishStops.test(selection) || englishWholeView.test(wholeSelection)) return 'elapsed';
  if (excludeEnglishStops.test(selection)) return 'moving';
  const stopDirective = /^(?<mode>includ(?:e|ing)|exclud(?:e|ing)|without) (?<slice>.+)$/iu.exec(selection);
  if (stopDirective && englishStoppedView.test(stopDirective.groups.slice.replace(englishViewIntro, ''))) {
    if (/^(?:exclud|without)/iu.test(stopDirective.groups.mode)) return 'moving';
    return /^(?:only|just)\b/iu.test(stopDirective.groups.slice) ? 'stopped' : 'elapsed';
  }
  const candidate = selection.replace(/^(?:what|how) about\s+/iu, '').replace(englishViewIntro, '')
    .replace(/\s+(?:only|just|again|this time)$/iu, '');
  if (englishMovingView.test(candidate)) return 'moving';
  if (/^count(?:ing)? (?:all |the )?stops?$/iu.test(selection)) return null;
  if (englishStoppedView.test(candidate)) return 'stopped';
  if (englishWholeView.test(candidate)) return 'elapsed';
  return null;
}

function englishTiming(text, single, countedView = null) {
  if (!/\b(?:time|duration|average|mean|how long|how many seconds)\b/iu.test(text) || unsafeEnglishPremise.test(text)) return null;
  const parts = text.split(/[?,.!;:]+|\s+and\s+/iu).map(part => part.trim().replace(englishStarter, '')).filter(Boolean);
  if (parts.length > 10) return null;
  const fields = [];
  const standalone = new Set(parts.flatMap(part => {
    const view = englishScope(part);
    return view && !englishQuantity(part) ? [view] : [];
  }));
  if (countedView) standalone.add('moving');
  if (standalone.size > 1) return null;
  let [shared] = standalone;
  let needsExplicitReturnScope = false;
  for (const raw of parts) {
    if (/^(?:okay|ok|all right|now|then|please)$/iu.test(raw)) continue;
    const part = raw.replace(pairedReadTail, '');
    const unit = englishScope(part);
    if (unit && !englishQuantity(part)) {
      if (shared && shared !== unit) return null;
      shared = unit;
      continue;
    }
    const trailing = /\s+(?=(?:including|counting|excluding|without|with|over|during|in|for|across|throughout|within|from|while|when|where)\b)/giu;
    let scope;
    let field = part;
    for (const separator of part.matchAll(trailing)) {
      scope = englishScope(part.slice(separator.index).trim());
      if (scope) {
        field = part.slice(0, separator.index).trim();
        break;
      }
    }
    const instruction = field.replace(scopeCondition, '');
    const resume = returnToReadout.test(instruction) && restoredReadoutFrame.test(instruction.replace(returnToReadout, ''));
    if (scope && (scopedDirective.test(instruction) || resume)) {
      if (shared && shared !== scope) return null;
      shared = scope;
      continue;
    }
    if (resume) {
      needsExplicitReturnScope = true;
      continue;
    }
    const referenceView = scope ?? fields.at(-1)?.scope ?? shared;
    const reference = resolveViewReference(field, referenceView);
    scope ??= reference.view;
    const metric = englishQuantity(reference.phrase, referenceView);
    if (!metric) return null;
    const { quantity, words, stopped: stopsNamed, view: nounScope } = metric;
    scope ??= nounScope;
    const title = words.replace(/^(?:total|recorded|combined|actual)\s+/iu, '');
    const titleScope = /^(?:(?:moving|movement|in-motion) (?:time|duration)|time (?:spent )?(?:moving|in motion))$/iu.test(title) ? 'moving'
      : stopsNamed || /^(?:(?:stationary|stopped|waiting) (?:time|duration)|time (?:spent )?(?:stopped|waiting|at rest))$/iu.test(title) ? 'stopped'
      : /\b(?:time spent|how (?:long|much time|many seconds))\b[\s\S]*\b(?:moving|in motion)$/iu.test(title) ? 'moving'
      : /\bhow (?:long|much time|many seconds)\b[\s\S]*(?:stopped|stationary|motionless|at rest|at a standstill)$/iu.test(title) ? 'stopped'
      : !shared && !scope && (/^elapsed (?:time|duration)$/iu.test(title) || /\btotal (?:time|duration)\b/iu.test(words) ||
          explicitJourneyDuration.test(words)) ? 'elapsed' : null;
    if (scope && titleScope && scope !== titleScope) return null;
    fields.push({ text: part, scope: scope ?? titleScope, quantity });
  }
  if (needsExplicitReturnScope && !shared) return null;
  const plan = compile(fields, shared, single);
  if (!countedView || !plan) return plan;
  if (plan.requests.some(({ metric }) => !['moving', 'moving-speed'].includes(metric))) return null;
  return { ...plan, requests: plan.requests.map(request => ({ ...request, movingLegs: countedView })) };
}

/** A bare switch selects the recorded whole trip, without supplying a new premise. */
export function returnsToWholeTiming(query) {
  const text = questionIdentity(query);
  if (!text || premiseChange.test(text)) return false;
  if (/\p{Script=Han}/u.test(text)) {
    const selector = text.replace(/^好(?:的|吧)?[，,]\s*/u, '').replace(discourse, '');
    const scope = scopeReadout(selector);
    return (/(?:回到|算回|加回|再算|重新算)/u.test(text) && scope?.scope === 'elapsed' && scope.rest === '') ||
      /^(?:全程|整趟)(?:再算(?:一次)?|重新算(?:一次)?)$/u.test(selector);
  }
  const selector = text.replace(/^(?:okay|ok|all right|now|then|please)[,.]\s*/iu, '').replace(englishStarter, '').replace(scopeCondition, '');
  return restoreEnglishStops.test(selector) || (returnToReadout.test(selector) || /\bagain$/iu.test(selector)) &&
    englishScope(selector) === 'elapsed';
}

/** Only recorded, read-only requests whose parts can each be named. */
const selectMovingCount = new RegExp('^(?:(?:only|just) (?:count|use|consider)|(?:count|use|consider|counting|using|considering|taking) (?:only|just)) ' +
  '(?:the |those |these )?(?<count>' + countToken + ') (?:recorded )?moving ' + englishIntervals + '[.,;:]\\s*(?<rest>.+)$', 'iu');
export function recordedTimingPlan(query, actor, { single = false } = {}) {
  const text = questionIdentity(query);
  if (!text) return null;
  const selected = selectMovingCount.exec(text)?.groups;
  if (selected) {
    const count = readCount(selected.count);
    return count >= 1 && count <= 6 ? englishTiming(selected.rest, single, count) : null;
  }
  if (premiseChange.test(text)) return null;
  if (/\p{Script=Han}/u.test(text)) return chineseTiming(text, single);
  const knownActor = typeof actor === 'string' && /^[a-z]+(?:[ -][a-z]+){0,4}$/iu.test(actor);
  // The source can name the vehicle. Use only its exact recorded name as a pronoun.
  const relative = knownActor ? text.replace(new RegExp('\\b(?:the\\s+)?' + actor + '\\b', 'giu'), 'it') : text;
  return englishTiming(relative, single);
}
