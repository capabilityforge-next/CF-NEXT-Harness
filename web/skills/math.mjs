import { lineSourceChoices, pendingQuantitativeSource, quantitativeScope } from './quantitative-source.mjs';
import {
  clarify, DECIMAL_NUMBER as mathNumber, isFoundation, isShortWhy, NUMBER, normalizeText, numberAfter, numericPractice, parseDecimalNumber as parseMathNumber, parseNumber, showNumber,
  skill, source, supported, topic, unsupported, within,
} from './common.mjs';
import { practiceTriangle, triangleTopicId } from './right-triangle.mjs';
import { CHOOSE_LINE_TASK, hasMultipleProblemHeadings, PICK_ONE_PROBLEM } from './problem-scope.mjs';
import { questionIdentity } from './question-coverage.mjs';
import { attemptFeedback, block, clarifyBlock, verifiedBlocks } from '../i18n/lesson-blocks.mjs';
import { patchScene } from '../scene/schema.mjs';
import { LEARNING_ATTEMPT, learnerAttempt, startsFreshMaterial } from './learner-attempt.mjs';

const topics = [
  topic('linear', '一次函数', '从斜率、截距和坐标读懂一条直线。', '斜率是什么意思？用图讲讲 y=2x+1，并求 x=2 时 y 的值。'),
  topic('proportion', '正比例', '从单位用量或单价写出正比例关系。', '为什么 y=3x 是正比例，y=3x+2 不是？'),
  topic('intersection', '两条直线的交点', '比较两个一次关系，理解何时得到相同结果。', 'y=2x+1，y=x+3。两条线的交点为什么是共同解？'),
];

export const math = skill('math', '数学', '一次关系、坐标与比较', '一次函数、正比例及两条直线的交点', topics,
  ['line', 'triangle', 'line-interval'], ['linear-relation', 'proportion', 'intersection']);

const slopeLabel = '(?:斜率(?:\\s*m)?|\\bpendiente\\b|傾き(?:を)?|기울기(?:를|을)?|(?<![a-z])(?:slope|m)(?![a-z]))';
const interceptLabel = '(?:截距(?:\\s*b)?|\\b(?:intercepto|ordenada\\s+al\\s+origen)\\b|(?:y\\s*)?切片(?:を)?|(?:y\\s*)?절편(?:을|를)?|(?<![a-z])(?:intercept|b)(?![a-z]))';
const change = '(?:\\s*(?:改成|改为|改為|改到|设为|設為|变成|換成|换成|变为|等于|等於|为|為|是|取|到|changes? to|(?:equals|equal to|is|to|a)\\b)\\s*|\\s*[:=]\\s*|\\s+|(?=[+-]?\\d))';
const parameterCue = '\\s*(?:改|[设設]|[换換]|等[于於]|到|[变變]|[=:]|\\b(?:to|a)\\b)';
const slopeChange = new RegExp(slopeLabel + parameterCue, 'iu');
const interceptChange = new RegExp(interceptLabel + parameterCue, 'iu');
const terms = /斜率|截距|一次(?:函数|函數|关系|關係)|直[线線]|y\s*=\s*m\s*x|linear|slope|intercept|graph|\bpendiente\b|傾き|切片|기울기|절편/iu;
const wholeMathNumber = '(?![\\p{N}\\p{M}\\p{Script=Latin}\\p{Script=Cyrillic}]|\\.(?!\\s+(?!\\s*\\d)|$)|,\\s*[+-]?\\d|\\s*(?:[\\p{Sm}\\p{No}\\p{Script=Greek}*/%‰‱°·⋅]|-\\s*[\\d.]))';
const symbolicLine = /(?<![a-z])y\s*=\s*m\s*x\s*(?:\+\s*b)(?![\w²³^+-])/giu;
const equationMark = /(?<![a-z\d_])y\s*=/giu;
const intersectionIntent = /交[点點]|[交相]于何处|交於何處|相交|联立|聯立|共同解|교점|교차점|만나는 점|\bintersect\w*\b|\bintersecci[oó]n\b|\b(?:se cruzan|se cortan)\b|\b(?:two lines|both lines|the lines|they)\s+(?:cross|meet)\b|\b(?:at|for) (?:which|what) x\b[^.!?]{0,28}\b(?:equal|the same|agree)\b/iu;
const proportionIntent = /正比例|成正比|比例关系|比例關係|\bdirect proportion\b|\bproporcionalidad directa\b|정비례/iu;
const evaluationAsk = /\b(?:find|compute|calculate|evaluate|determine)\s+(?:the value of\s+)?y\b|\b(?:calcul[ae]|hall[ae]|determin[ae])\s+(?:el valor de\s+)?y\b|(?:求(?:出)?|计算|計算)\s*y\s*(?:值|的值)?|y\s*の値を(?:求め|計算)|y\s*(?:값|의 값)을\s*(?:구|계산)/giu;
const xValuePrefix = '(?<![a-z\\d_])x\\s*(?:=|等[于於]|[设設][为為]|(?:取|[为為]|是|\\bis\\b|\\bvale\\b)(?=\\s*[+\\-\\d.]))';
const focusCommand = '\\b(?:(?:change|set|move|adjust)\\s+(?:(?:the|only|just)\\s+){0,2}x(?:[- ](?:value|coordinate))?\\s+(?:to\\b|=)' +
  '|(?:cambia|ajusta|fija)\\s+(?:el valor de\\s+)?x\\s+a\\b)|(?:把|將|将)\\s*x\\s*(?:改成|改[为為]|设为|設為)';
const xAssignment = new RegExp(focusCommand + '|' + xValuePrefix, 'giu');
const explicitFocusEdit = new RegExp(focusCommand, 'iu');
export const asksLineFocusEdit = text => explicitFocusEdit.test(text);
const completeXValue = new RegExp('^\\s*(' + mathNumber + ')' + wholeMathNumber + '(?!,\\s*$)', 'iu');
const evaluationWithPriorX = /(?:求(?:出)?|计算|計算)\s*x\s*(?:=|等[于於]|取|[为為]|是)[^。!?！？;\n]{0,37}\by\b/iu;
const newLineTask = /\b(?:new|next|another|different)\s+(?:exercise|problem|question|line|equation|function)\b|\b(?:otro|otra|nuevo|nueva|siguiente)\s+(?:ejercicio|problema|pregunta|recta|ecuaci[oó]n|funci[oó]n)\b|\b(?:ejercicio|problema|pregunta|recta|ecuaci[oó]n|funci[oó]n)\s+(?:nuevo|nueva|diferente)\b|另(?:一[道個个]|做一題)|下一[题題道]|新(?:的)?[题題]|別の(?:問題|式|直線|関数)|新しい(?:問題|式|直線|関数)|(?:다른|새로운|다음)\s*(?:문제|식|직선|함수)/iu;
const equationTerms = new RegExp('^(' + mathNumber + '|[+-]?)\\*?x(' + mathNumber + ')?$', 'iu');
const expressionSymbol = /^(?:[\p{Sm}\p{No}\p{Script=Greek}%‰‱°·⋅]|!\s*(?=[+\-*/^=]))/u;
const gluedOperand = /^[\p{Script=Latin}\p{Script=Cyrillic}\p{N}\p{M}]/u;
const detachedOperand = /^[a-z](?=\s*(?:[\p{Sm}\-*/]\s*[\w.()]|\d|$))/iu;
const animationRange = new RegExp('(?:从|from)\\s*x\\s*=\\s*(' + mathNumber + ')\\s*(?:走|移动)?\\s*(?:到|至|to)\\s*x\\s*=\\s*(' + mathNumber + ')' + wholeMathNumber, 'iu');
const pointPattern = new RegExp('\\(\\s*(' + NUMBER + ')\\s*[,，]\\s*(' + NUMBER + ')\\s*\\)', 'gu');
const coordinateLike = /\(\s*[+-]?(?:\.?\d)[^()]{0,52}?,[^()]{0,52}?\)/gu;

const lineName = '(?:first|second|1st|2nd|第[一二12]条)';
const lineNoun = '(?:(?:straight )?line|equation)';
const numberedLine = '\\b' + lineNoun + '\\s+(?:(?:no\\.?|#)\\s*)?[12](?![\\p{N}\\p{L}_]|[.,]\\d)';
const lineParameter = '(?<![a-z0-9_])(?:(?:y[- ]?)?intercept|slope|[mb])(?![a-z0-9_])|截距|斜率';
const editValue = '(?:\\s*(?:from|从)\\s*(?<old>' + mathNumber + '))?\\s*(?:(?<direction>up|down)\\s+)?(?:to|=|改到|改成|改为|设到|设为|到)\\s*(?<value>'
  + mathNumber + ')' + wholeMathNumber;
const name = '(?<line>' + lineName + ')';
const numberName = '(?<line>' + numberedLine + ')';
const parameter = '(?<parameter>' + lineParameter + ')';
const lineEdits = [
  new RegExp(name + '\\s*(?:(?:straight )?line(?:[’\']s)?\\s+|(?:直线|线)?的\\s*)?' + parameter + editValue, 'giu'),
  new RegExp(parameter + '\\s+(?:of|on|for)\\s+(?:the\\s+)?' + name + '\\s+(?:line|equation)' + editValue, 'giu'),
  new RegExp(parameter + editValue + '\\s+(?:of|on|for)\\s+(?:the\\s+)?' + name + '\\s+(?:line|equation)', 'giu'),
  new RegExp(numberName + "(?:[’']s)?\\s+" + parameter + editValue, 'giu'),
  new RegExp(parameter + '\\s+(?:of|on|for)\\s+(?:the\\s+)?' + numberName + editValue, 'giu'),
  new RegExp(parameter + editValue + '\\s+(?:of|on|for)\\s+(?:the\\s+)?' + numberName, 'giu'),
];
const parameterEdit = /(?:\b(?:change|set|update|revise|replace|cambia(?:r)?|ajusta(?:r)?|fija(?:r)?|establece(?:r)?)\b|改(?:成|为|為|到)|[换換](?:成|到)|[设設](?:为|為|成)).{0,46}(?:斜率|截距|\bslope\b|\bintercept\b|\bpendiente\b|\bintercepto\b|ordenada)|(?:傾き|切片).{0,36}(?:変え|変更)|(?:기울기|절편).{0,36}(?:바꿔|바꾸|변경)/iu;
const namedLine = '(?:' + lineName + '\\s+' + lineNoun + '\\b|' + numberedLine + '|第[一二12]条(?:直线|线))';
const ordinalLine = new RegExp(namedLine, 'iu');
const editVerb = '(?:change|set|move|shift|update|adjust|alter|modify|revise|replace|fix|increase|decrease|double|halve|swap)';
const ordinalCommand = new RegExp('\\b' + editVerb + '\\b|[改设設调調]', 'iu');
const activeNamedEdit = new RegExp('(?:^|[.,;!?]\\s*|\\b(?:and|then)\\s+)' +
  '(?:(?:please|now|only|just|can you|could you)\\s+){0,3}' + editVerb + '\\s+(?:(?:only|just|the)\\s+){0,2}$', 'iu');
const localEditLead = /(?:^|[。！？，、,;]\s*)(?:(?:请|請|只|现在|現在)\s*){0,2}(?:把|將|将)?\s*$/u;
const additionalLineEdit = new RegExp('(?:^|[.,;!?]\\s*|\\b(?:and|then|also)\\s+)(?:(?:now|please|just)\\s+)?(?:' + editVerb +
  '|use\\s+(?:a|the)\\s+(?:new|different))\\b', 'iu');
const heldLine = new RegExp('\\b(?:keep|leave|maintain|retain)\\s+(?:the\\s+)?(?<kept>' + namedLine +
  ')|(?<unchanged>' + namedLine + ')\\s+(?:stays?|remains?|is)\\s+(?:unchanged|the same)', 'giu');
const secondLine = /\b(?:second|2nd)\b|第[二2]条|(?:line|equation)\s+(?:(?:no\.?|#)\s*)?2$/iu;
const heldSlopes = /\b(?:keep|leave|maintain|retain)\s+(?:both|the two)\s+slopes\b|\b(?:both|the two) slopes\s+(?:stay|remain|are)\s+(?:unchanged|the same)\b/iu;
const heldBoth = /\b(?:keep|leave|maintain|retain)\s+(?:both|the two)\s+(?:lines|equations)\s+(?:unchanged|the same)\b/iu;
const lineEditHelp = '请指定第一条或第二条直线，写明斜率 m 或截距 b 的一个新值。已核对的图保持原样。';
const newIntersectionHelp = '要算假设下的新交点，需要知道哪条直线的斜率或截距变成多少。当前图保留已经核对的两条线。';
const hypotheticalIntersectionHelp = '假设没有写入当前图。可以另开一道题，写出假设下的两条完整一次式，再比较交点。';
const originalLineHelp = '请核对原题是否写了两条完整的一次式。图上保留当前两条直线。';
export const CHOOSE_INTERSECTION = '请选择原题的交点、当前图的交点，或提供一个要修改的线和数值。';
const originalLineExplanation = '按已保存的原题两条直线求交点。屏幕上的图继续显示当前的两条直线。';
const coefficientFocus = /\b(?:slope|intercept|coefficient|pendiente|intercepto|[mb])\b|斜率|截距|傾き|切片|기울기|절편/iu;
const lineMention = /\blines?\b|\bequations?\b|直[线線]|直線|직선|rectas?/iu;
const requestsComparisonEdit = text => ordinalCommand.test(text) &&
  (coefficientFocus.test(text) || lineMention.test(text));
const unprovidedValue = /\b(?:without|unknown|unspecified|missing|not (?:given|known|provided|specified)|no new|do not (?:give|provide|specify)|don['’]t (?:give|provide|specify)|isn['’]t (?:known|given))\b|未给|未給|未知|没给|沒有給|不知|不明|未指定|모르|미정|desconocid\p{L}*|sin (?:dar|saber|indicar)/iu;
const compareHypothesis = /\b(?:if|suppos\p{L}*|imagin\p{L}*|assum\p{L}*|hypothetic\p{L}*|si|supongamos)\b|假设|假設|如果|仮に|もし|만약/iu;
const originalLineRead = /\b(?:original|initial)\s+(?:intersection|question|problem|equations?|lines?|graph)\b|\b(?:intersecci[oó]n|rectas?) (?:original(?:es)?|inicial(?:es)?)\b|原[题題图圖式]|最初の(?:式|図|交点)|元の(?:図|交点)|원래\s*(?:교점|그림)/iu;
const earlierLineRead = /\bbefore\s+(?:(?:(?:that|the|this|my|your|our)\s+)(?:last |latest |previous )?(?:change|edit|update)|(?:we|you|i)\s+changed)\b|\b(?:earlier|previous|older|prior)\s+(?:answer|result|intersection|equations?|lines?|graph|version)\b|修改前|改動前|変更前|변경 전|antes (?:del cambio|de modificar)/iu;
const checkedLineRead = /\b(?:current|checked|saved) (?:intersection|lines?|equations?|graph)\b|\b(?:graph|equations?|lines?) (?:as shown|on screen)\b|\b(?:intersecci[oó]n|rectas?) (?:actual(?:es)?|comprobada)\b|当前|當前|現在の(?:交点|図)|현재\s*(?:교점|그림)/iu;
const bothLineReads = /\b(?:original|initial)\s+(?:and|versus|vs\.?|or)\s+(?:the\s+)?(?:current|updated|new)\b|\b(?:current|updated|new)\s+(?:and|versus|vs\.?|or)\s+(?:the\s+)?(?:original|initial)\b/iu;
const preserveCurrentFigure = /(?:[.;!?,]\s*|\band\s+)(?:please\s+)?(?:keep|leave|retain|preserve|do not change)\s+(?:the\s+)?(?:(?:current|checked|existing|saved|displayed|updated)\s+){0,2}(?:graph|diagram|figure|plot|chart)(?:\s+(?:unchanged|the same|visible|in view|on (?:the )?screen|(?:just\s+)?as\s+(?:it (?:is|was)|shown|saved)))?[.!?\s]*$/iu;
const undecidedComparison = /\b(?:which|whichever)\s+(?:(?:saved|earlier|previous|checked)\s+)?(?:version|turn|reply|result|answer)\b|(?:哪一[次轮輪版]|哪[一個个]版本|どの版|어느 버전)/iu;
const originalIntersectionShortcut = /^(?:original intersection|initial intersection|intersecci[oó]n original|原[题題](?:的)?交[点點]|(?:最初の|元の)交点|원래 교점)$/iu;
const currentIntersectionRequests = [
  /^(?:what|where) is (?:the |their )?(?:(?:current|checked|saved) )?(?:intersection(?: point)?|point of intersection)(?: (?:now|here))?$/iu,
  /^(?:what|where) is (?:the |their )?current intersection(?: point)? (?:of|for|between) (?:the |these |both )?(?:two )?lines(?: (?:that are |as )?(?:now |currently )?(?:shown|displayed|plotted)(?: (?:on|in) (?:the |this )?(?:graph|chart|figure|diagram|screen))?)?(?: now)?$/iu,
  /^where do (?:(?:the |these |both )?(?:two )?lines|they) (?:intersect|cross|meet)(?: (?:now|here))?$/iu,
  /^(?:(?:read|show|find|explain)(?: me)? (?:this |the )?)?(?:current |checked )?intersection$/iu,
  new RegExp('^(?:could|can|is) x\\s*=\\s*' + mathNumber + '\\s+(?:be )?(?:the |their )?intersection(?:[.?!]\\s*explain)?$', 'iu'),
  /^(?:[请請]?解释这一组直线的交点|[请請]?(?:求|算|查)?(?:[读取讀取])?(?:(?:当前|當前|图上|圖上)(?:的)?)?交[点點](?:是(?:多少|哪里|哪裡)|在哪里|在哪裡)?|这两条直线相交在哪里|這兩條直線相交在哪裡)$/u,
  /^(?:cu[aá]l es la intersecci[oó]n(?: actual)?|d[oó]nde se (?:cruzan|cortan) (?:estas|las dos) rectas(?: ahora)?|intersecci[oó]n actual)$/iu,
  /^(?:現在の|今の)?交点(?:はどこ(?:ですか)?|を求めてください)?$/u,
  /^(?:현재 )?교점(?:은 (?:어디(?:인가요)?|무엇인가요)|을 구해 주세요)?$/u,
];

function comparisonReadSource(text) {
  const question = questionIdentity(text.replace(preserveCurrentFigure, ''));
  const original = originalLineRead.test(question);
  if (bothLineReads.test(question) || undecidedComparison.test(question) || original && checkedLineRead.test(question)) return null;
  if (originalIntersectionShortcut.test(question)) return 'original';
  if (original && intersectionIntent.test(question) && /\b(?:what|where|give|read|show|find|calculate)\b|问|問|求|何|どこ|어디|cu[aá]l/iu.test(question)) return 'original';
  return currentIntersectionRequests.some(pattern => pattern.test(question)) ? 'current' : null;
}
function unconfirmedComparison(text) {
  return coefficientFocus.test(text) && unprovidedValue.test(text) ||
    compareHypothesis.test(text) && (coefficientFocus.test(text) || lineMention.test(text) ||
      intersectionIntent.test(text) || /\bparallel\b|平行|평행|paralel\p{L}*/iu.test(text));
}
const reviewedLineConcept = /(?:斜率|截距|正比例|交点).{0,12}(?:是什么意思|是什么|有什么|例子)|^(?:what (?:is|are)|explain)\s+(?:the (?:concept|meaning) of\s+)?(?:slope|intercepts?|direct proportion)|(?:举|给)(?:一)?(?:个)?例子|\bshow (?:me )?an example\b/iu;
const earlier = /\b(?:earlier|previous(?:ly)?|before|last (?:example|calculation))\b|之前|刚才|剛才|先前|前一[轮輪]/iu;
const signQuestion = /\b(?:why|mean(?:s)?|imply|sign)\b|为什么|為什麼|意味|代表/iu;
const slopeSign = /\bnegative\b[^.!?]{0,60}\bslope\b|\bslope\b[^.!?]{0,60}\bnegative\b|[负負](?:的)?斜率|斜率[^。！？]{0,20}[负負]/iu;
const outputSign = /\b(?:output|y(?:-value)?)\b|函数值|函數值|[纵縱]坐[标標]/iu;
const currentSignQuestions = [
  /^why is (?:the (?:result|output|y(?:-value)?)|y|it) (negative|positive)(?: now| here)?$/iu,
  /^por qu[eé] (?:el resultado|y) (?:es|sale) (negativ[oa]|positiv[oa])(?: ahora| aqu[ií])?$/iu,
  /^[为為]什[么麼]\s*(?:现在|現在|这[里裡裏]|這[里裡裏])?\s*(?:结果|結果|函[数數]值|y)\s*(?:是|为|為)([负負正])[数數]?$/iu,
  /^(?:今|ここでは)?\s*(?:結果|y)\s*が?([負正])(?:の値)?になるのはなぜ$/iu,
  /^(?:왜 )?(?:지금 )?(?:결과|y)값?이? (음수|양수)인가요$/iu,
];
const negativeSigns = new Set(['negative', 'negativo', 'negativa', '负', '負', '음수']);

function currentSign(text) {
  const question = text.trim().replace(/^[¿]+|[?!？。！]+$/gu, '');
  for (const pattern of currentSignQuestions) {
    const sign = pattern.exec(question)?.[1];
    if (sign) return negativeSigns.has(sign.toLowerCase()) ? -1 : 1;
  }
  return null;
}
const earlierExampleClarification = '请告诉我你指的是哪一轮，并给出当时的直线和 x 值。';

function mathNumberAfter(text, prefix) {
  const pattern = new RegExp('(?:' + prefix + ')\\s*(' + mathNumber + ')' + wholeMathNumber, 'giu');
  const values = [...text.matchAll(pattern)].map((match) => parseMathNumber(match[1]));
  if (values.length === 0) return undefined;
  return values.every((value) => value !== undefined && value === values[0]) ? values[0] : null;
}

function asksToEvaluateLine(text) {
  return text.search(evaluationAsk) >= 0 || evaluationWithPriorX.test(text);
}

function lineFocus(text) {
  const values = [...text.matchAll(xAssignment)].map((marker) => {
    const token = completeXValue.exec(text.slice(marker.index + marker[0].length))?.[1];
    return parseMathNumber(token);
  });
  if (!values.length) return undefined;
  return values.every((value) => Number.isFinite(value) && value === values[0]) ? values[0] : null;
}

function isSingleSavedLine(text, scene) {
  return scene?.kind === 'line' && !scene.reference && !scene.price &&
    text.search(equationMark) < 0 && text.search(coordinateLike) < 0 &&
    !newLineTask.test(text) && !hasMultipleProblemHeadings(text);
}

const slotName = '(?<field>(?:(?:the|la) )?x(?:[- ]value)?|(?:el valor de )?x|(?:la )?pendiente|(?:el )?(?:intercepto|corte con el eje y)|(?:la )?ordenada al origen|(?:the )?(?:slope|(?:y[- ]|vertical )?intercept|coefficient of x)|(?:[纵縱]截距|截距|斜率)|[mb])';
const lineWords = '(?:straight line|line|graph|equation|recta|gr[aá]fica|ecuaci[oó]n)';
const sameLinePrefix = new RegExp('^(?:(?:on|for|with|using) (?:the same|this|the current)|(?:en|con|para) (?:la misma|esta|la actual)) ' +
  lineWords + '\\b\\s*[,;:]?\\s*|^(?:当前这条|目前這條|在同一[条條])直[线線]\\s*[，、,]?\\s*|^同じ(?:直線|グラフ)で\\s*[、,]?\\s*|^같은\\s*(?:직선|그래프)에서\\s*,?\\s*', 'iu');
const sameLineSuffix = new RegExp('^(?:in|on|with|en|con) (?:the same|this|la misma|esta) ' + lineWords + '\\b', 'iu');
const slotLead = /^(?:(?:now|please|ahora|por favor|y ahora)\b[\s,]*|[¿¡]\s*){0,4}/iu;
const slotVerb = '(?:change|set|move|adjust|use|take|put|let|replace|update|cambia|cambiar|ajusta|fija|toma|tomar|pon|ponemos|poner|usa|usar|sustituye|reemplaza|modifica|establece)';
const slotConnector = '(?:equal to|igual a|equals|vale|is|becomes|be|sea|es|por|en|a|to|at|as|como|de|=)';
const commandSlot = new RegExp('^(?:' + slotVerb + '\\s+|(?:para|for|con|with)\\s+)?(?:(?:solo|s[oó]lo|only|just)\\s+)?' +
  slotName + '\\s*(?:ahora\\s+|now\\s+)?' + slotConnector + '(?![\\p{L}_])\\s*', 'iu');
// "Read the graph at x=2": a reading request names the x to look at without a change verb.
const readSlot = /^(?:(?:read|check|evaluate|show|see)\s+(?:(?:the|this|that)\s+)?(?:(?:graph|line|value|y|it)\s+)?(?:at|for|when|with)|look at(?:\s+(?:the\s+)?(?:graph|line))?(?:\s+(?:at|when|for))?)\s+(?<field>x)\s*(?:=|is|equals|is equal to)\s*/iu;
const readSlotZh = /^(?:(?:现在|現在)\s*)?(?:[请請])?(?:读一下|讀一下|读出|讀出|读|讀|看一下|看看|查看|看)\s*(?:(?:这条|這條|当前|當前)?(?:图|圖|直[线線])\s*)?(?:在|当|當)?\s*(?<field>x)\s*(?:=|等[于於]|是)\s*/iu;
const readSuffixZh = /^(?:[处處时時](?:的)?|的)\s*(?:图像|圖像|图|圖|直[线線]|值)?\s*/u;
const heldSlot = new RegExp('^(?:deja|mant[eé]n|keep|leave|hold)\\s+' + slotName +
  '\\s*(?:igual a|equal to|en|at|as|=)\\s*', 'iu');
const regionalSlots = [
  { lead: /^(?:把|将|將|[请請])?\s*(?<field>x|斜率|(?:[纵縱])?截距)\s*(?:改成|改为|改為|改到|调到|調到|設為|设为|换成|換成|=)\s*/iu },
  { lead: /^(?<field>x|傾き|切片)\s*(?:を|は)\s*/iu, tail: /^に\s*(?:変更(?:して(?:ください)?|する)|変え(?:て(?:ください)?|る)|設定(?:して(?:ください)?|する)|して(?:ください)?|する)/u },
  { lead: /^(?<field>x|기울기|절편)\s*(?:를|을|은|는)\s*/iu, tail: /^(?:으)?로\s*(?:바꿔(?:\s*(?:주세요|줘|줘요))?|바꾸세요|변경해(?:\s*주세요)?|설정해(?:\s*주세요)?)/u },
];
const coordinateRead = /^(?:(?:at|for|when|en|para|con|查看|在|当|當|只看|仅看|(?:only|just) look at|look only at)\s*)?(?<field>x)\s*(?:=|等[于於]|是|vale|is equal to|equals|is)\s*/iu;
const coordinateSuffix = /^(?:(?:のとき(?:の)?|일\s*때|时|時|에서)\s*[、,，]?\s*|(?:的)\s*(?=y\b))/u;
const keepOther = /^(?:without changing (?:the )?(?<en>y[- ]?intercept|intercept|slope|x)|sin cambiar (?:la |el )?(?<es>pendiente|intercepto|x))\b/iu;
const keepRule = /^(?:without changing the (?:equation|formula|coefficients)|sin cambiar (?:la (?:f[oó]rmula|ecuaci[oó]n)|los coeficientes))\b/iu;
const currentInput = /^(?:with the current x|using (?:the )?(?:same|current) x|con (?:la )?(?:misma x|x actual))\s*[,;]\s*/iu;
const conjunction = /^(?:[.,;!?。；！？、，]\s*)+(?:(?:and|then|luego|y(?=\s+\p{Script=Latin}{2}))\s+)?|^(?:and|then|luego|y(?=\s+\p{Script=Latin}{2}))\s+/iu;
const yCommand = '(?:(?:what (?:is|was|would be)|find|calculate|give|tell me|compute|evaluate) (?:the value of )?y|(?:calcul[ae]|indic[ae]|hall[ae]|dime|determin[ae]) (?:el valor de )?y|(?:cu[aá]nto vale y|cu[aá]l es el valor de y|qu[eé] (?:sale|da|resulta))|what will (?:the value of )?y be)';
const yLocation = '(?:now|here|ahora|aqu[ií]|(?:at|for|using) (?:that(?: same)? x|the (?:same|current|original) (?:value of )?x|the x (?:already shown|shown here|on the graph))|(?:con|para) (?:la )?(?:misma x|x actual))';
const readY = new RegExp('^' + yCommand + '(?: ' + yLocation + ')?$', 'iu');
const readRegionalY = /^(?:(?:[请請])?(?:求|算|计算|計算)\s*y(?:的值)?|(?:现在|現在)?y\s*(?:的值)?\s*(?:是多少|等[于於]多少)|y\s*(?:の値\s*)?(?:は(?:いくつ(?:ですか)?|何(?:ですか)?)?|を(?:求めて(?:ください)?|計算して(?:ください)?))|y\s*(?:(?:(?:값)?(?:은|는|이))?\s*얼마(?:예요|인가요)?|값을\s*구해(?:\s*주세요)?))$/iu;
const keyForSlot = field => /(?:\bm\b|pendiente|slope|coefficient of x|斜率|傾き|기울기)/iu.test(field) ? 'm'
  : /(?:\bb\b|intercept|ordenada|corte|截距|切片|절편)/iu.test(field) ? 'b' : 'focusX';
const explicitNewLine = /^(?:(?:a )?(?:new|another|next)\s+(?:problem|question|exercise|line|equation)|(?:otro|otra|nuevo|nueva)\s+(?:problema|pregunta|ejercicio|recta|ecuaci[oó]n)|(?:新[题題]|另[一壹]道[题題])|(?:別の|新しい)(?:問題|式)|(?:새로운|다른)\s*(?:문제|식))\s*[:：,.，。—-]\s*/iu;

const independentEquations = /^(?:(?:please )?(?:just|only) (?:give me )?(?:a )?hint\s*[:,.]\s*|只[给給](?:一个|一個)?提示\s*[:：]\s*)?(?:(?:for|given|using) the equations?\s+|(?:for|given)\s+)?y\s*=/iu;
const sameLineReference = /\b(?:same|current|saved|this|that) (?:line|graph|equation|function|problem)\b|\b(?:misma|actual) (?:recta|gr[aá]fica|ecuaci[oó]n)\b|[这這]条直[线線]|[这這]條直[线線]|[当當]前|同じ(?:直線|グラフ)|같은\s*(?:직선|그래프)/iu;

export function beginsNewLineTask(input) {
  const text = normalizeText(input);
  if (!explicitNewLine.test(text) && (!independentEquations.test(text) || sameLineReference.test(text) ||
      !intersectionIntent.test(text))) return false;
  const { lines, malformed } = getEquations(text);
  return !malformed && lines.length > 0;
}

export function refersToSavedLine(value) {
  const text = normalizeText(value);
  return terms.test(text) || sameLineReference.test(text) ||
    /\b(?:x|y|m|b|line|coefficient|ordenada|intercepto)\b|直[线線]|縱[軸截]|절편/iu.test(text);
}

export const LINE_VALUE_REQUIRED = '这次的条件还没确认。请问一个量，或选一个变量并写下完整的新值。';

function scalarSlot(text, { lead, tail }) {
  const start = lead.exec(text);
  if (!start) return null;
  const number = completeXValue.exec(text.slice(start[0].length));
  if (!number) return { invalid: true };
  let rest = text.slice(start[0].length + number[0].length).trimStart();
  if (tail) {
    const suffix = tail.exec(rest);
    if (!suffix) return { invalid: true };
    rest = rest.slice(suffix[0].length);
  }
  return { key: keyForSlot(start.groups.field), value: parseMathNumber(number[1]), rest: rest.trim() };
}

// The text left after a kept field (“Keep the intercept and set …”) starts with a space: trim before looking for “and”.
const withoutJoin = text => text.trim().replace(conjunction, '').trim();

const bareSlot = slotName.replace('(?<field>', '(?:');
const fixedFields = [
  new RegExp('^(?:keep|leave|hold|deja|mant[eé]n)\\s+(?<fields>' + bareSlot +
    '(?:\\s+(?:and|y)\\s+' + bareSlot + ')?)\\s*(?:unchanged|fixed|the same|sin cambios)?' +
    '(?=$|[.,:;!?。；！？、，]|\\s+(?:and|then|y|luego)\\s)', 'iu'),
  /^(?:保持(?:原)?(?<fields>[纵縱]?截距|斜率|x)(?:不[变變])?|(?<reversed>[纵縱]?截距|斜率|x)保持不[变變])(?=$|[.,:;!?。；！？、，])/iu,
];
const animationDuration = new RegExp('^动画(?:时长|时间)?(?:改成|改为|设为|设成|为|=|:)\\s*(' + mathNumber + ')\\s*(?:秒|s)$', 'iu');
const animationRead = new RegExp('^用\\s*(' + mathNumber + ')\\s*秒(?:播放|显示|演示)(?:标记)?从\\s*x\\s*=\\s*(' +
  mathNumber + ')\\s*(?:走|移动)?到\\s*x\\s*=\\s*(' + mathNumber + ')$', 'iu');
const yCommandStart = new RegExp('^' + yCommand + '\\s+(?=(?:at|for|when|en|para|con)\\s)', 'iu');
const originalLineIntro = /^(?:using|from|in|for) (?:the )?(?:original|initial) (?:problem|question|equation|line)[,:]\s*|^(?:按|根据|根據)(?:原[题題]|原式)[，,：:]\s*/iu;
const plainLineRead = /^(?:(?:explain|show(?: me)?|what (?:is|are)|how do i read) (?:the |this )?(?:slope and intercept|slope|(?:y[- ]?)?intercept|graph|equation|line|formula|solution)(?: (?:of|for|on) (?:this|the current) (?:line|graph|equation))?|解释这张图的一次函数|解释图里的正比例关系|[解释釋]+(?:当前|目前)?(?:图|圖|直[线線])|[讲講]解|继续讲解|show the solution|explain)$/iu;
const cleanRead = text => text.replace(/^[¿¡]\s*|[.?!。！？]+$/gu, '').trim();

function lineHolds(text) {
  const numeric = scalarSlot(text, { lead: heldSlot });
  if (numeric) return numeric.invalid ? null : { holds: [numeric], rest: withoutJoin(numeric.rest) };
  for (const pattern of fixedFields) {
    const match = pattern.exec(text);
    if (!match) continue;
    const names = (match.groups.fields ?? match.groups.reversed).split(/\s+(?:and|y)\s+/iu);
    return { holds: names.map(name => ({ key: keyForSlot(name) })), rest: withoutJoin(text.slice(match[0].length)) };
  }
  return { holds: [], rest: text };
}

function readLinePoint(text) {
  const query = cleanRead(text.replace(slotLead, ''));
  if (readY.test(query) || readRegionalY.test(query)) return { focus: undefined };
  const prefix = yCommandStart.exec(query);
  if (prefix) {
    const at = scalarSlot(query.slice(prefix[0].length), { lead: coordinateRead });
    if (at && !at.invalid && !at.rest && Number.isFinite(at.value)) return { focus: at.value };
  }
  const localized = /^(?:求(?:出)?|计算|計算)\s*(?=x\s*=)/u.exec(query);
  if (localized) {
    const at = scalarSlot(query.slice(localized[0].length), { lead: coordinateRead });
    if (at && !at.invalid && /^[时時](?:的)?\s*y\s*(?:的?值)?$/iu.test(at.rest)) return { focus: at.value };
  }
  const at = scalarSlot(query, { lead: coordinateRead });
  if (at && !at.invalid && at.rest && Number.isFinite(at.value)) {
    const ask = cleanRead(withoutJoin(at.rest.replace(coordinateSuffix, '')));
    if (readY.test(ask) || readRegionalY.test(ask)) return { focus: at.value };
  }
  return null;
}

function lineSlotFollowUp(value, scene) {
  let text = normalizeText(value).replace(slotLead, '');
  text = text.replace(sameLinePrefix, '').replace(slotLead, '');
  const currentX = currentInput.test(text);
  text = text.replace(currentInput, '');
  const leadProbe = scalarSlot(text, { lead: coordinateRead });
  const frontReading = leadProbe && !leadProbe.invalid && /^에서\s*/u.exec(leadProbe.rest);
  if (frontReading) text = leadProbe.rest.slice(frontReading[0].length);
  const condition = /^(?:y\s+si|what if|if)\s+/iu.exec(text);
  if (condition) text = text.slice(condition[0].length);
  text = text.replace(/^(?:qu[eé] valor (?:da|sale) al|qu[eé] (?:sale|da) al)\s+(?=(?:tomar|poner|usar)\s+x\b)/iu, '');
  const leading = lineHolds(text);
  if (!leading) return null;
  text = leading.rest;

  const assignment = scalarSlot(text, { lead: commandSlot }) ?? scalarSlot(text, { lead: readSlot }) ?? scalarSlot(text, { lead: readSlotZh }) ?? regionalSlots.map(pattern => scalarSlot(text, pattern)).find(Boolean);
  if (!assignment || assignment.invalid || !Number.isFinite(assignment.value)) return null;
  const { key, value: number } = assignment;
  if (condition && key !== 'focusX' || currentX && key === 'focusX') return null;

  let tail = withoutJoin(assignment.rest);
  tail = withoutJoin(tail.replace(sameLineSuffix, ''));
  const holdsRule = keepRule.test(tail);
  if (holdsRule) tail = withoutJoin(tail.replace(keepRule, ''));
  const keptField = keepOther.exec(tail);
  if (keptField) tail = withoutJoin(tail.slice(keptField[0].length));
  const trailing = lineHolds(tail);
  if (!trailing) return null;
  tail = trailing.rest;
  const probe = frontReading ? leadProbe : key === 'focusX' ? null : scalarSlot(tail, { lead: coordinateRead });
  if (probe && !frontReading) tail = withoutJoin((probe.rest ?? '').replace(coordinateSuffix, ''));
  if (key === 'focusX') tail = withoutJoin(tail.replace(coordinateSuffix, ''));
  if (key === 'focusX') tail = withoutJoin(tail.replace(readSuffixZh, ''));
  // "Set slope to 1.5, x = 4. Keep the intercept.": a hold that follows the x reading.
  const afterRead = lineHolds(tail);
  if (!afterRead) return null;
  tail = afterRead.rest;
  const holds = [...leading.holds, ...trailing.holds, ...afterRead.holds];
  if (keptField) holds.push({ key: keyForSlot(keptField.groups.en ?? keptField.groups.es) });
  const duration = animationDuration.exec(cleanRead(tail));
  const read = duration ? '' : cleanRead(tail);
  const requestedPoint = read && readLinePoint(read);
  const focus = probe?.value ?? requestedPoint?.focus;
  if (probe?.invalid || frontReading && key === 'focusX' || holdsRule && key !== 'focusX' ||
      read && !requestedPoint ||
      probe && requestedPoint?.focus !== undefined && probe.value !== requestedPoint.focus ||
      key === 'focusX' && focus !== undefined && focus !== number ||
      holds.some(hold => hold.key === key || hold.value !== undefined && hold.value !== scene[hold.key] ||
        focus !== undefined && hold.key === 'focusX' && focus !== scene.focusX)) return null;
  if ((currentX || key !== 'focusX' && focus === undefined && Boolean(read)) && !Number.isFinite(scene.focusX)) return null;
  return { [key]: number, ...(focus !== undefined ? { focusX: focus } : {}),
    ...(duration ? { duration: parseMathNumber(duration[1]) } : {}) };
}

export function isLineEvaluationFollowUp(value, scene) {
  if (!isSingleSavedLine(normalizeText(value), scene)) return false;
  return Boolean(lineSlotFollowUp(value, scene) ?? readLinePoint(value));
}

const comparisonFrame = /^(?:(?:on|with|using|for|in) (?:this|the same|the current) (?:pair of lines|two lines|graph|diagram)|on the graph we made|(?:只|先)?把)$/iu;
const heldComparisonLine = '(?:(?:the )?(?:first|second) (?:line|equation)|line [12])';
const comparisonHold = new RegExp('^(?:(?:keep|leave) (?:both slopes|' + heldComparisonLine +
  ')(?: unchanged| the same)?(?: and (?:(?:keep|leave) )?' + heldComparisonLine + '(?: unchanged| the same)?)?' +
  '|另[一1]条(?:线)?保持不变)$', 'iu');
const comparisonQuestion = /^(?:(?:where|what) is (?:the |their )?updated intersection(?: point)?|(?:现在)?还有交点吗)$/iu;

function comparisonRemainder(rest) {
  return rest.split(/[.,?!;。！？；，]+|\band\s+(?=(?:where|what|leave|keep)\b)/iu)
    .map(part => part.trim().replace(/^and\s+|\s+and$/giu, '').trim()).filter(Boolean)
    .every(part => comparisonFrame.test(part) || comparisonHold.test(part) ||
      comparisonQuestion.test(part) || currentIntersectionRequests.some(pattern => pattern.test(part)));
}

const keepPoint = /(?:[.,;!?。！？]\s*|\b(?:and|but)\s+|\s+)(?:please\s+)?(?:(?:without|do not|don['’]t)\s+(?:chang(?:e|ing)|mov(?:e|ing)|updat(?:e|ing)|adjust(?:ing)?)|(?:keep|leave|retain))\s+(?:the\s+)?(?:(?:current|saved|existing|plotted|marked)\s+)?(?:point|graph|plot|chart|diagram|marker|focus)(?:\s+(?:unchanged|where it is|the same|as it is|in place|alone))?\s*[.!?。！？]*$/iu;
const onlyConditional = /^(?:(?:and|so|then)\s*[:,]?\s+)*(?:what if|if|suppos(?:e|ing)(?: that)?|imagine(?: that)?|assum(?:e|ing)(?: that)?|hypothetically|si|supongamos(?: que)?|如果|假[设設]|仮に|もし|만약)\s*[:,]?\s*/iu;
const hypotheticalX = /(?<![\p{L}\d_])x\s*(?:were set to|were equal to|was equal to|were|was|is equal to|equals?|is|vale|sea|fuera|=|等[于於]|[为為]|是|取|が|は|은|는)\s*/iu;
const showHypotheticalY = /^(?:(?:then|so|and)\s+)?(?:(?:what (?:would|will|is) (?:the (?:value of )?)?y(?: (?:be|equal|come out to))?|how much (?:would|is) y(?: be)?|what (?:would|will) (?:the )?(?:point|value of y) be|(?:can you )?(?:show|calculate|find|give|compute|evaluate) (?:me )?(?:the value of )?y|y\s*=\s*\?|(?:cu[aá]nto valdr[ií]a|cu[aá]nto vale|calcula) y|y\s*(?:的[值数數])?(?:是)?(?:多少|いくつ(?:ですか)?|何(?:ですか)?|얼마(?:예요|인가요)?)))(?: (?:then|here|there|for that x|at that (?:point|x)|using (?:the )?(?:same|saved|current) (?:line|equation|rule)))?$/iu;
const afterAssumedX = /^(?:(?:であれば|なら|の場合|のとき|时|時|的话|的話|이면|일 때)\s*)?[,.!?;，。！？；、]?\s*/u;
const oneLineFrame = /^(?:(?:on|for|using|with) (?:the )?(?:same|current|saved|original) (?:line|graph|equation|rule)[,; ]+|(?:for (?:a|this) (?:hypothetical|imagined) (?:point|read(?:out)?)|just as (?:a|one) (?:test|check))[,;: ]+)/iu;

function lineHypothesis(text, scene, sourceText) {
  const hold = preserveCurrentFigure.test(text) || keepPoint.test(text);
  let read = cleanRead(text.replace(preserveCurrentFigure, '').replace(keepPoint, '').replace(oneLineFrame, ''));
  const prefix = onlyConditional.exec(read);
  const inline = /(?:\s+(?:if|assuming|supposing|when|at|for)\s+|(?:如果|假設|假设))(?=[^?]{0,32}\bx\b)/iu.exec(read);
  if (!hold && !prefix && !inline) return null;
  if (!hold && !prefix && inline && !/\b(?:if|assuming|supposing)\b|如果|假[设設]/iu.test(inline[0])) return null;
  if (prefix) read = read.slice(prefix[0].length);
  const yBefore = !prefix && inline ? cleanRead(read.slice(0, inline.index)) : '';
  const preface = inline && !prefix ? read.slice(inline.index + inline[0].length) : read;
  const at = hypotheticalX.exec(preface);
  if (!at || at.index && !/^(?:(?:i|we) (?:try|take|use|choose|plug in|put)|just|temporarily) ?$/iu.test(preface.slice(0, at.index).trim())) return null;
  const remainder = preface.slice(at.index + at[0].length);
  const match = completeXValue.exec(remainder);
  const x = match && parseMathNumber(match[1]);
  const after = match && cleanRead(remainder.slice(match[0].length).replace(afterAssumedX, ''));
  // A bare “what if x=…” has historically moved the cursor. Keep that
  // interaction unless the learner explicitly requests an answer or no edit.
  const asksY = showHypotheticalY.test(yBefore) && !after || !yBefore && showHypotheticalY.test(after ?? '');
  if (!asksY && !(hold && !yBefore && !after && Number.isFinite(x))) return null;
  if (scene.reference || scene.price || !Number.isFinite(x)) return { type: 'line-hypothesis-review' };
  const useOriginal = originalLineRead.test(text);
  if (useOriginal && checkedLineRead.test(text.replace(preserveCurrentFigure, '').replace(keepPoint, ''))) return { type: 'line-hypothesis-review' };
  return { type: 'line-hypothesis', x, sourceText, useOriginal };
}

const canonicalLineHeader = /^(?:(?:use|using|on|from|for) (?:the )?)?(?<ref>current graph|current line|current equation|original equation|original line|(?:当前|當前|目前)图|(?:当前|當前|目前)圖|原[题題]方程)\s*[:：,.。]\s*/iu;
const canonicalLineField = new RegExp('^(?:x|m|b|slope|y[- ]intercept)\\s*=\\s*(?:' + mathNumber + ')$', 'iu');
const canonicalLineOnly = /^(?:(?:use|using|on|from|for) (?:the )?)?(current graph|current line|current equation|(?:当前|當前|目前)[图圖])\s*[.?!。！？]?$/iu;
const numberedLineRelation = new RegExp('\\b(?:on|for|of|in|at|to)\\s+(?:the\\s+)?' + numberedLine, 'giu');
export function lineSourceAdmission(value, scene, session) {
  if (scene?.kind !== 'line' || scene.price || beginsNewLineTask(value) || startsFreshMaterial(value)) return null;
  if (canonicalLineOnly.test(value.trim())) return { type: 'line-source-selection' };
  const scope = quantitativeScope(value, { domain: 'line' });
  const { affirmative } = scope;
  // With two checked lines, “line 1” and “line 2” name a line, not a data source: “set b on line 2 to 1” or “if line 1
  // had no new intercept” must not be refused as an unknown source. Judge the rest of the sentence on its own so any
  // other source reference is still refused.
  let unavailable = scope.unavailable;
  const edited = unavailable && scene.reference ? readLineEdits(value) : null;
  if (edited && !edited.invalid) {
    const remainder = edited.patch ? edited.rest : value.replace(numberedLineRelation, ' ');
    unavailable = quantitativeScope(remainder, { domain: 'line' }).unavailable;
  }
  const waiting = pendingQuantitativeSource(session, 'line');
  // The single-field form is also the literal command in the chart controls.
  // Its confirmation is a direct edit of this graph, not a guess at a source.
  const exactField = !scene.reference && canonicalLineField.test(cleanRead(value));
  if (unavailable || waiting && refersToSavedLine(value) && !affirmative && !exactField && !canonicalLineHeader.test(value)) {
    return { type: 'line-source-unavailable' };
  }
  return null;
}

// In a saved price story whose line passes through the origin, “total price” is the y of that line. Only then is the
// noun read as y; a line with a fixed fee, or a story that is not about prices, keeps asking.
const totalPriceWord = /[总總][价價]格?/gu;
const priceStory = /[元¥￥]|[单單][价價]|[价價]格|[总總][价價]/u;
function totalPriceAsY(text, scene, sourceText) {
  const pricedOriginLine = !scene.reference && scene.b === 0 && priceStory.test(sourceText ?? '');
  return pricedOriginLine ? text.replace(totalPriceWord, 'y') : text;
}

export function lineTurnFor(value, scene, sourceText, session) {
  if (scene?.kind !== 'line' || scene.price || beginsNewLineTask(value) || startsFreshMaterial(value)) return null;
  const asked = normalizeText(value);
  const raw = totalPriceAsY(asked, scene, sourceText);
  const decision = lineSourceAdmission(raw, scene, session);
  if (decision) return decision;
  const explicit = canonicalLineHeader.exec(raw);
  const text = explicit ? (/^(?:original|原)/iu.test(explicit.groups.ref) ? 'Using the original equation, ' : '') +
    raw.slice(explicit[0].length) : raw;
  const hypothetical = lineHypothesis(text, scene, sourceText);
  if (hypothetical) return hypothetical;
  // The operation keeps the learner's own words: the answer is verified against what was actually asked.
  const base = { question: raw === asked ? text : asked, before: scene };
  if (scene.reference) {
    const { patch, rest } = readLineEdits(text);
    const target = patch?.second ? scene.reference : scene;
    if (patch?.active && comparisonRemainder(rest) &&
        (patch.previous === undefined || Math.abs(target[patch.key] - patch.previous) < 1e-10) &&
        !unconfirmedComparison(text)) {
      const change = patch.second ? { reference: { ...target, [patch.key]: patch.next } } : { [patch.key]: patch.next };
      const after = patchScene(scene, change);
      if (after) return { type: 'edit', lineOperation: { ...base, change, after } };
    }
    const read = comparisonReadSource(text);
    const historical = questionIdentity(text.replace(preserveCurrentFigure, ''));
    const originalOnly = originalIntersectionShortcut.test(historical) ||
      /^(?:(?:using|from) (?:the )?original equations?[, ]+)?(?:what|where) (?:was|is) (?:the |their )?intersection(?: point)?(?: in the original (?:question|problem|equations?)| before (?:that (?:change|edit)|the edit|the change))(?: before (?:that (?:change|edit)|the edit|the change))?$/iu.test(historical);
    if (read === 'current' || read === 'original' && originalOnly) return { type: 'line-comparison', sourceText };
    return { type: 'line-comparison-review', editRequest: requestsComparisonEdit(text), unconfirmed: unconfirmedComparison(text) };
  }
  const bare = cleanRead(text);
  const parameters = /^(?:(?:what (?:is|was|are|were)|give|read|show|tell me) )?(?:(?:the |its )?(?<names>(?:slope|m|y[- ]intercept|b)(?: and (?:the )?(?:slope|m|y[- ]intercept|b))?))(?: (?:in|on|of|for) (?:the )?(?<which>original|current) (?:line|graph|equation|problem|question))?$/iu.exec(bare);
  if (parameters) return { type: 'line-parameter-read', names: parameters.groups.names, original: parameters.groups.which?.toLowerCase() === 'original', sourceText };
  if (isShortWhy(text) || plainLineRead.test(bare) || currentSign(text) !== null ||
      (/^(?:why|为什么|為什麼)\b/iu.test(bare) && earlier.test(bare) && slopeSign.test(bare) && outputSign.test(bare) &&
        !/[.?!;。！？；]/u.test(bare) && !parameterEdit.test(bare) &&
        /^(?:why (?:didn['’]t|did not) the earlier negative slope (?:mean a negative output|give a positive output))$/iu.test(bare))) {
    return { type: 'line-context-read' };
  }
  const originalPrefix = originalLineIntro.exec(bare);
  if (originalPrefix) {
    const read = readLinePoint(bare.slice(originalPrefix[0].length));
    if (read) return { type: 'line-original', sourceText, read };
  }
  if (isSingleSavedLine(text, scene)) {
    const command = lineSlotFollowUp(text, scene);
    const view = readLinePoint(text);
    const animation = animationRead.exec(bare);
    const change = command ?? (animation ? {
      duration: parseMathNumber(animation[1]), startX: parseMathNumber(animation[2]), endX: parseMathNumber(animation[3]),
    } : view?.focus === undefined ? null : { focusX: view.focus });
    if (change && Object.values(change).every(Number.isFinite)) {
      const after = patchScene(scene, change);
      if (after) return { type: command || animation ? 'edit' : 'line-evaluation', lineOperation: { ...base, change, after } };
    }
    if (view && view.focus === undefined && Number.isFinite(scene.focusX)) return { type: 'line-evaluation' };
  }
  // Only fully understood reads may use the existing numbers. All other wording
  // stays with the lesson and offers a single explicit numeric edit.
  return { type: 'line-edit-clarify' };
}

function readLineEdits(text) {
  const matches = lineEdits.flatMap((pattern) => [...text.matchAll(pattern)]);
  if (!matches.length) return { patch: null, rest: text };
  if (matches.length !== 1) return { invalid: true };
  const [{ groups, index, 0: instruction }] = matches;
  const { line, parameter, old, value, direction } = groups;
  const previous = old === undefined ? undefined : parseMathNumber(old);
  const next = parseMathNumber(value);
  if (next === undefined || (old !== undefined && previous === undefined)) return { invalid: true };
  const second = secondLine.test(line);
  const key = /^(?:m|slope|斜率)$/iu.test(parameter) ? 'm' : 'b';
  if (direction && (previous === undefined || (direction.toLowerCase() === 'up' ? next <= previous : next >= previous)) ||
      heldBoth.test(text) || key === 'm' && heldSlopes.test(text) ||
      [...text.matchAll(heldLine)].some(({ groups: held }) => secondLine.test(held.kept ?? held.unchanged) === second)) {
    return { invalid: true };
  }
  const before = text.slice(0, index);
  const command = activeNamedEdit.exec(before);
  const local = /第[一二12]条/u.test(line) && localEditLead.test(before) && /改|设|設/u.test(instruction);
  return {
    patch: { second, key, previous, next, active: Boolean(command || local) },
    rest: (command ? before.slice(0, command.index) : before) + ' ' + text.slice(index + instruction.length),
  };
}

const purchaseWords = new Map('one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ').map((word, index) => [word, index + 1]));
const purchaseCount = '(?<![\\p{L}\\d./+-])(' + NUMBER + '|' + [...purchaseWords.keys()].join('|') + ')';
const priceAmount = '([$€£])\\s*(\\d+(?:\\.\\d{1,2})?)(?![\\d/]|\\.\\d|[eE][+-]?\\d)';
const packPrice = new RegExp(purchaseCount + '\\s+(?:(?:identical|matching|same)\\s+)?([a-z][a-z-]{0,23})\\s+(?:costs?|are|is)\\s+' + priceAmount, 'giu');
const itemAmount = new RegExp(purchaseCount + '\\s+([a-z][a-z-]{0,23})\\b', 'giu');
const unitPrice = new RegExp('\\b(?:price|cost|rate)\\s+(?:per|for each)\\s+([a-z][a-z-]{0,23})\\s+(?:changes? to|is now|is|becomes|to|=)\\s*' + priceAmount, 'giu');
const currentUnitPrice = new RegExp('\\b(?:unit\\s+)?(?:price|cost|rate)\\s+(?:changes? to|is now|is|becomes|to|=)\\s*' +
  priceAmount + '\\s+(?:each|per\\s+(?:item|unit))\\b', 'giu');
const keptQuantity = new RegExp('\\bkeep\\s+' + purchaseCount + '\\s+(?:as\\s+)?the\\s+quantity\\b', 'giu');
const proportionalPrice = /(?:same|that|this|fixed) (?:unit )?(?:price|rate|cost)|(?:price|cost) (?:per|for each)\b|proportional relationship|same relationship/iu;
const conflictingPrice = /\b(?:shipping|tax|discount|deposit|fixed fee|service charge|price tiers?)\b/iu;
const missingRate = '请确认同一商品的件数、总价和货币单位。请注明每件价格相同，或单独说明新的单价。';
const writtenCurrency = /(?<![\p{L}\d.,+\/$€£-])(\d+(?:\.\d{1,2})?)\s+(dollars?|euros?|pounds?(?: sterling)?)\b/giu;
const canonicalPrice = (text) => text.replace(writtenCurrency, (_, value, currency) =>
  ({ d: '$', e: '€', p: '£' })[currency.toLowerCase()[0]] + value);
const asksUnitRate = /^(?:what is (?:the )?(?:cost|price|rate) (?:per|for each) (?<item>[a-z-]{1,24})|what is (?:the )?unit (?:rate|price))$/iu;
const asksPackDivision = /^why (?:(?:do (?:i|we) (?:need to )?|should (?:i|we) ))?divide (?:first|(?:(?:the )?(?<currency>[$€£])?(?<price>\d+(?:\.\d{1,2})?) )?by (?<count>[\da-z]{1,16})(?: first)?)$/iu;

const purchaseCopy = [
  'The pack costs {price} for {count} items. Divide to get one item: {price} ÷ {count} = {rate}. Then multiply the unit price by the number you want.',
  'El lote de {count} unidades cuesta {price}. Divide para hallar el precio por unidad: {price} ÷ {count} = {rate}. Multiplica ese precio por la cantidad pedida.',
  '{count} 件一共 {price}。先除以件数求单价：{price} ÷ {count} = {rate}。再用单价乘所需件数。',
  '{count} 件一共 {price}。先除以件數求單價：{price} ÷ {count} = {rate}。再用單價乘所需件數。',
  '{count} 個で {price} です。1 個の値段は {price} ÷ {count} = {rate}。これを買う個数に掛けます。',
  '{count}개가 {price}예요. 낱개 가격은 {price} ÷ {count} = {rate}예요. 낱개 가격에 필요한 개수를 곱하세요.',
];

function purchaseGuide(purchase) {
  return block(purchaseCopy, {
    price: purchase.currency + showNumber(purchase.pack.price),
    count: purchase.pack.count,
    rate: purchase.currency + showNumber(purchase.pack.price / purchase.pack.count),
  });
}

export function purchaseFollowUp(value, context) {
  if (!context?.purchase || newLineTask.test(value)) return null;
  const text = canonicalPrice(value);
  const request = cleanRead(text);
  return asksUnitRate.test(request) || asksPackDivision.test(request) || proportionalPrice.test(text) ||
    text.search(unitPrice) >= 0 || text.search(currentUnitPrice) >= 0 ? { type: 'purchase-read' } : null;
}

export function mathAttemptIntent(text, scene, context, sourceText) {
  const attempt = learnerAttempt(text);
  if (!attempt || scene?.kind !== 'line' && !context?.purchase) return null;
  if (!/\d|slope|intercept|unit (?:price|rate)|point|intersection|斜率|截距|交[点點]|傾き|기울기|pendiente/iu.test(attempt.body)) return null;
  const fromOriginal = scene?.kind === 'line' && quantitativeScope(text, { domain: 'line' }).affirmative === 'original';
  return { type: LEARNING_ATTEMPT, attempt, ...(fromOriginal && { original: true, sourceText }) };
}

const originalParameters = [
  'Original line · {parameters}', 'Recta original · {parameters}',
  '原题直线 · {parameters}', '原題直線 · {parameters}', '元の直線 · {parameters}', '원래 직선 · {parameters}',
];
const currentParameters = [
  'Current line · {parameters}', 'Recta actual · {parameters}',
  '当前直线 · {parameters}', '當前直線 · {parameters}', '現在の直線 · {parameters}', '현재 직선 · {parameters}',
];
const lineWorkCopy = {
  choose: [
    'Write the exact substitution or algebra step you want to check.',
    'Escribe la sustitución o el paso algebraico exacto que quieres comprobar.',
    '请写下要核对的代入式或等式。', '請寫下要核對的代入式或等式。',
    '確認したい代入や式変形を書いてください。', '확인하고 싶은 대입식이나 등식 변형을 적어 주세요.',
  ],
  point: [
    'Substitute x = {x}. Carry the sign of m through the multiplication: {m} × ({x}) = {product}. Then add b = {b}: y = {y}.',
    'Sustituye x = {x}. Conserva el signo de m al multiplicar: {m} × ({x}) = {product}. Suma b = {b}: y = {y}.',
    '代入 x = {x}。乘法保留 m 的符号：{m} × ({x}) = {product}。再加 b = {b}，得到 y = {y}。',
    '代入 x = {x}。乘法保留 m 的符號：{m} × ({x}) = {product}。再加 b = {b}，得到 y = {y}。',
    'x = {x} を代入します。m の符号を付けたまま {m} × ({x}) = {product} と計算し、b = {b} を足すと y = {y} です。',
    'x = {x}를 대입하세요. m의 부호를 써서 {m} × ({x}) = {product}를 구하고 b = {b}를 더하면 y = {y}예요.',
  ],
  pair: [
    'The intercepts differ by {b}. The slopes also differ by {m}. Set the two y values equal: {m}x = {b}. Divide by {m} to get x = {x}.',
    'La diferencia de las ordenadas es {b}. La de las pendientes es {m}. Iguala los valores de y: {m}x = {b}. Divide entre {m}: x = {x}.',
    '两条线的截距相差 {b}，斜率也相差 {m}。令两条线的 y 相等，得到 {m}x = {b}。除以 {m}，所以 x = {x}。',
    '兩條線的截距相差 {b}，斜率也相差 {m}。令兩條線的 y 相等，得到 {m}x = {b}。除以 {m}，所以 x = {x}。',
    '切片の差は {b}、傾きの差は {m} です。y が等しいとき {m}x = {b} なので、{m} で割ると x = {x} になります。',
    '절편의 차는 {b}, 기울기의 차는 {m}예요. 같은 y 값에서 {m}x = {b}이므로 {m}으로 나누면 x = {x}예요.',
  ],
};

function checkMathWork({ attempt, original, sourceText }, scene, context, topicId) {
  if (original) {
    const parsed = getEquations(normalizeText(sourceText));
    const lines = parsed.malformed ? [] : parsed.lines;
    if (!lines.length || lines.length !== (scene?.reference ? 2 : 1)) {
      return { ...clarifyBlock(block(lineSourceChoices)), preservePlan: true };
    }
    scene = { kind: 'line', ...lines[0], ...(lines[1] ? { reference: lines[1] } : {
      focusX: lineFocus(attempt.claim) ?? lineFocus(sourceText),
    }) };
  }
  const choose = block(lineWorkCopy.choose);
  if (attempt.unclear || /\b(?:assume|hypothetical|if|assuming|another|different)\b|假设|假設|如果/iu.test(attempt.claim)) return clarifyBlock(choose);
  const purchase = context?.purchase;
  if (topicId === 'proportion' && purchase?.pack && purchase.pack.price / purchase.pack.count === purchase.rate) {
    return attemptFeedback(choose, purchaseGuide(purchase), [], source('math.proportion', '按固定单价计算总价'));
  }
  if (scene?.kind !== 'line' || scene.price) return clarifyBlock(choose);
  const m = scene.m, b = scene.b;
  const evidence = source('math.' + topicId, original ? '按原题中保存的直线核对代入' : '按当前直线的已核条件核对代入');
  if (scene.reference) {
    if (scene.reference.m === m) return clarifyBlock(choose);
    const slopeDifference = m - scene.reference.m, interceptDifference = scene.reference.b - b;
    return attemptFeedback(choose, block(lineWorkCopy.pair, { m: showNumber(slopeDifference), b: showNumber(interceptDifference),
      x: showNumber(interceptDifference / slopeDifference) }), [], evidence);
  }
  const x = scene.focusX;
  const ownFocus = lineFocus(attempt.claim);
  if (!Number.isFinite(x) || ownFocus !== undefined && ownFocus !== x) return clarifyBlock(choose);
  return attemptFeedback(choose, block(lineWorkCopy.point, { m: showNumber(m), b: showNumber(b), x: showNumber(x),
    product: showNumber(m * x), y: showNumber(m * x + b) }), [], evidence);
}

function readLineParameters(intent, scene) {
  const { names, original, sourceText } = intent;
  const parsed = original ? getEquations(normalizeText(sourceText)) : null;
  const line = original ? !parsed.malformed && parsed.lines.length === 1 && parsed.lines[0] : scene;
  if (!line || line.reference || line.price) return lineEditClarification(scene);
  const wants = ['m', 'b'].filter(key => (key === 'm' ? /\b(?:slope|m)\b/iu : /\b(?:intercept|b)\b/iu).test(names));
  const text = block(original ? originalParameters : currentParameters,
    { parameters: wants.map(key => key + ' = ' + showNumber(line[key])).join(' · ') });
  return verifiedBlocks(text, text, [], {
    retainStudy: true, preservePlan: true, doNotRank: true, sources: [source('math.linear', '读已确认的一次式参数')],
  });
}

function itemKey(value) {
  return value.toLowerCase().replace(/ies$/u, 'y').replace(/(?:ches|shes|xes|zes)$/u, (end) => end.slice(0, -2)).replace(/s$/u, '');
}

function purchaseNumber(value) {
  return purchaseWords.get(value.toLowerCase()) ?? parseNumber(value);
}

function purchaseLesson(text, previous) {
  text = canonicalPrice(text);
  const unitRequest = cleanRead(text);
  const division = asksPackDivision.exec(unitRequest)?.groups;
  const unit = asksUnitRate.exec(unitRequest)?.groups;
  if (previous?.pack && (division || unit)) {
    const price = previous.pack.price / previous.pack.count;
    if (price !== previous.rate || division?.price && Number(division.price) !== previous.pack.price ||
        division?.count && purchaseNumber(division.count) !== previous.pack.count ||
        division?.currency && division.currency !== previous.currency ||
        unit?.item && ![previous.item, 'item', 'unit'].includes(itemKey(unit.item))) return clarify(missingRate);
    const guide = purchaseGuide(previous);
    return verifiedBlocks(guide, guide, [], {
      retainStudy: true, preservePlan: true, doNotRank: true, sources: [source('math.proportion', '按固定单价计算总价')],
    });
  }
  const packs = [...text.matchAll(packPrice)];
  const changedPrices = [
    ...[...text.matchAll(unitPrice)].map(([, name, currency, amount]) => ({ item: itemKey(name), currency, amount })),
    ...[...text.matchAll(currentUnitPrice)].map(([, currency, amount]) => ({ currency, amount })),
  ];
  if (!packs.length && !changedPrices.length && !previous) return null;
  if (!packs.length && !changedPrices.length &&
      !/\b(?:costs?|price|rate|how much|same (?:graph|relationship)|total|pay)\b/iu.test(text)) return null;
  if (packs.length > 1 || changedPrices.length > 1 || packs.length && changedPrices.length || conflictingPrice.test(text)) {
    return clarify(missingRate);
  }
  const pack = packs[0];
  const changed = changedPrices[0];
  if (!pack && !previous) return clarify(missingRate);
  const item = pack ? itemKey(pack[2]) : previous.item;
  const currency = pack ? pack[3] : previous.currency;
  if (changed && (changed.currency !== currency || changed.item && changed.item !== item)) return clarify(missingRate);
  const knownCount = pack && purchaseNumber(pack[1]);
  const knownPrice = pack && parseNumber(pack[4]);
  const rate = pack ? knownPrice / knownCount : changed ? parseNumber(changed.amount) : previous.rate;
  if (pack && (!proportionalPrice.test(text) || !Number.isInteger(knownCount) || !within(knownCount, 1, 1000))
      || !within(rate, 0.01, 10000) || Math.abs(rate * 100 - Math.round(rate * 100)) > 1e-7) {
    return clarify(missingRate);
  }
  const request = text.replace(packPrice, '').replace(unitPrice, '').replace(currentUnitPrice, '');
  const retained = [...request.matchAll(keptQuantity)].map(([, count]) => purchaseNumber(count));
  if (retained.some((count) => count !== previous?.quantity)) return clarify(missingRate);
  const requestedCounts = new Set([
    ...retained, ...[...request.matchAll(itemAmount)].filter(([, , noun]) => itemKey(noun) === item)
      .map(([, count]) => purchaseNumber(count)),
  ]);
  const [first] = requestedCounts;
  const quantity = first ?? (!pack && changed ? previous.quantity : undefined);
  if (requestedCounts.has(undefined) || requestedCounts.size > 1 || !Number.isInteger(quantity) || !within(quantity, 1, 1000) ||
      [...text.matchAll(/[$€£]/gu)].length > Number(Boolean(pack)) + Number(Boolean(changed))) return clarify(missingRate);
  const total = rate * quantity;
  const extent = Math.max(quantity, knownCount || 0, previous?.quantityLimit || 0);
  const quantityLimit = Math.min(30, 6 * Math.ceil(extent / 6));
  const graph = quantity <= quantityLimit && within(rate, 0, 100)
    ? { kind: 'line', m: rate, b: 0, focusX: quantity, price: { currency, quantityLimit } } : undefined;
  return supported({
    hint: '先用已知总价除以已知件数，找到每件单价。再想要买多少件。',
    explanation: '单价不变且没有固定费用时，总价等于每件单价乘以数量。正比例图经过原点。',
    facts: [
      ...(pack ? [`已知 ${showNumber(knownCount)} 件共 ${currency}${showNumber(knownPrice)}。每件单价是 ${currency}${showNumber(knownPrice)} ÷ ${showNumber(knownCount)} = ${currency}${showNumber(rate)}。`] : []),
      `每件单价 ${currency}${showNumber(rate)}，数量 ${quantity}，总价 ${currency}${showNumber(total)}。`,
    ],
    scene: graph,
    sources: [source('math.proportion', '按固定单价计算总价')],
    context: { purchase: { item, currency, rate, quantity, quantityLimit,
      ...(pack ? { pack: { count: knownCount, price: knownPrice } } : previous?.pack ? { pack: previous.pack } : {}),
    } },
  });
}

export function detectMath(text) {
  if (currentSign(text) !== null) return 'linear';
  if (intersectionIntent.test(text)) return 'intersection';
  if (proportionIntent.test(text)
      || [packPrice, unitPrice, currentUnitPrice].some((pattern) => canonicalPrice(text).search(pattern) >= 0)) return 'proportion';
  if (terms.test(text) || /(?<![a-z\d])y\s*=/iu.test(text) ||
      asksToEvaluateLine(text) && text.search(xAssignment) >= 0) return 'linear';
  return null;
}

const probabilityTask = /\b(?:(?:what (?:is|are)|find|calculate|compute|determine|work out)\s+(?:the\s+)?(?:probabilit(?:y|ies)|odds|chance)|without replacement|probabilidad de que|(?:qu[eé]|cu[aá]l(?: es)?|calcula|halla|encuentra|determina)\s+(?:la\s+)?probabilidad|sin reposición)\b|(?:不放回|[概機机]率(?:为多少|為多少|是多少)|求[概機机]率|確率を求|戻さず|비복원|확률을 구)/iu;
const localProbability = '本机数学课包还不能核对这类概率题。可打开比例或直线的例题练习。';

export function mathScopeIssue(text) {
  const recognized = detectMath(text) || /\b(?:alleles?|genotyp\p{L}*|phenotyp\p{L}*|punnett|inheritance)\b|遗传|遺傳|遺伝|유전/iu.test(text);
  return lineTaskIssue(text) ?? (probabilityTask.test(text) && !recognized ? localProbability : null);
}

function lineTaskIssue(text) {
  const equations = [...text.replace(symbolicLine, '').matchAll(equationMark)].length;
  if (equations < 2) return null;
  if (equations > 2 || [...text.matchAll(evaluationAsk)].length > 1) return PICK_ONE_PROBLEM;
  return intersectionIntent.test(text) || proportionIntent.test(text) ? null : CHOOSE_LINE_TASK;
}

export function getEquations(text) {
  const numerical = text.replace(symbolicLine, '');
  const starts = [...numerical.matchAll(equationMark)];
  const lines = starts.map((match) => {
    const after = numerical.slice(match.index + match[0].length).trimStart();
    const candidate = /^(?:[+\-×*.\d/\sx^²³⁰⁴⁵⁶⁷⁸⁹₀-₉()]|(?<=\d),(?=\d))+/iu.exec(after)?.[0];
    if (!candidate) return undefined;
    const tail = after.slice(candidate.length);
    // Reject trailing mathematical notation as a whole instead of solving just the parsed prefix.
    if (expressionSymbol.test(tail.trimStart()) || detachedOperand.test(tail.trimStart()) ||
        !/\s$/u.test(candidate) && gluedOperand.test(tail) || /^,\s*[+-]?\d/u.test(tail)) return undefined;
    const expression = candidate.trim().replace(/\.$/u, '').replace(/\s+/gu, '').replace(/×/gu, '*');
    const matchTerms = equationTerms.exec(expression);
    if (!matchTerms) {
      const constant = parseMathNumber(expression);
      return constant === undefined ? undefined : { m: 0, b: constant };
    }
    const [, coefficient, constant] = matchTerms;
    if (constant && !/^[+-]/u.test(constant)) return undefined;
    const m = coefficient === '-' ? -1 : coefficient === '+' || coefficient === '' ? 1 : parseMathNumber(coefficient);
    const b = constant ? parseMathNumber(constant) : 0;
    return m === undefined || b === undefined ? undefined : { m, b };
  });
  return { lines: lines.filter(Boolean), malformed: lines.some((line) => !line) };
}

function describeLine({ m, b }) {
  const direction = m > 0 ? '上升' : m < 0 ? '下降' : '保持不变';
  return `x 每增加 1，y ${direction}${m === 0 ? '' : ' ' + showNumber(Math.abs(m))}；x=0 时 y=${showNumber(b)}。`;
}

function lineFacts(line, focusX, reference, checkIntersection, windowNote = true) {
  const facts = [describeLine(line)];
  if (focusX !== undefined) {
    facts.push(`当 x=${showNumber(focusX)} 时，把它代入 y=mx+b，得 y=${showNumber(line.m * focusX + line.b)}。`);
    if (reference && checkIntersection) {
      const firstY = line.m * focusX + line.b;
      const secondY = reference.m * focusX + reference.b;
      facts.push(`在 x=${showNumber(focusX)} 时，第二条线 y=${showNumber(secondY)}。${Math.abs(firstY - secondY) < 1e-10 ? '两条线的 y 相同。' : '两条线的 y 不同，这个 x 不是交点的横坐标。'}`);
    }
  }
  if (reference && checkIntersection) {
    const slopeDifference = line.m - reference.m;
    const offsetDifference = reference.b - line.b;
    if (Math.abs(slopeDifference) < 1e-10) {
      facts.push(Math.abs(offsetDifference) < 1e-10 ? '两条直线重合，每个点都是共同解。' : '两条直线斜率相同、截距不同，它们平行，没有交点。');
    } else {
      const at = offsetDifference / slopeDifference;
      facts.push(`令两个 y 相等，解得 x=${showNumber(at)}。代回其中任意一式，交点为 (${showNumber(at)}, ${showNumber(line.m * at + line.b)})。`);
      if (windowNote && !within(at, -6, 6)) facts.push('交点的 x 在当前图窗范围以外。');
    }
  }
  return facts;
}

function originalIntersection(text) {
  if (typeof text !== 'string' || lineTaskIssue(text) || hasMultipleProblemHeadings(text) ||
      domainGivens.some(pattern => pattern.test(text))) return clarify(originalLineHelp);
  const { lines, malformed } = getEquations(text);
  if (malformed || lines.length !== 2) return clarify(originalLineHelp);
  return supported({
    hint: '找两条规则给出相同 y 的时刻，把同一个 x 代入两边比较。',
    explanation: originalLineExplanation,
    facts: lineFacts(lines[0], undefined, lines[1], true, false),
    preservePlan: true,
    doNotRank: true,
    sources: [source('math.intersection', topics.find(entry => entry.id === 'intersection').title)],
  });
}

function earlierSlopeLesson(priorContext) {
  const sample = priorContext?.negativeSlopeExample;
  if (!sample || ![sample.m, sample.b, sample.x].every(Number.isFinite) || sample.m >= 0) {
    return clarify(earlierExampleClarification);
  }
  const { m, b, x } = sample;
  const values = [m, b, x, m * x + b].map(showNumber);
  const [slope, intercept, position, output] = values;
  return supported({
    hint: '回到那一轮，分别找出斜率、截距和代入的 x，再比较它们各自说明什么。',
    explanation: '负斜率表示 x 增大时 y 会下降。某一点的 y 值由 mx 和截距 b 相加得到，所以可以为正、为零或为负。',
    facts: ['那一轮的 m=' + slope + '，b=' + intercept + '，x=' + position + '，所以 y=' + output + '。'],
    sources: [source('math.linear', '区分斜率的符号和某一点的函数值')],
    context: { negativeSlopeExample: sample },
  });
}

export function lineEditClarification(scene) {
  if (scene?.reference) return { ...clarify(CHOOSE_INTERSECTION), preservePlan: true };
  return { ...clarify(LINE_VALUE_REQUIRED), preservePlan: true, lineEditChoices: true };
}

function recordNegativeSlope(scene, priorContext, topicId) {
  const previous = priorContext?.negativeSlopeExample;
  if (topicId !== 'linear' || scene.m >= 0 || !Number.isFinite(scene.focusX)) return previous;
  const next = { m: scene.m, b: scene.b, x: scene.focusX };
  return previous && ['m', 'b', 'x'].some(key => next[key] !== previous[key]) ? { ambiguous: true } : next;
}

export function lineOperationFacts(scene, change) {
  const facts = lineFacts(scene, scene.focusX, scene.reference, Boolean(scene.reference));
  if (change?.startX !== undefined) {
    facts.push('图上标记从 x=' + showNumber(scene.startX) + ' 移到 x=' + showNumber(scene.endX) +
      '，播放时长 ' + showNumber(scene.duration) + ' 秒。');
  }
  return facts;
}

function applyLineOperation(intent, before, priorContext, topicId) {
  const operation = intent.lineOperation;
  const scene = operation?.after ?? before;
  if (scene?.kind !== 'line' || operation && operation.before !== before) return lineEditClarification(before);
  const facts = lineOperationFacts(scene, operation?.change);
  let explanation = '沿用同一个一次式，把这次的 x 值代入。';
  if (scene.reference) {
    explanation = '交点的横坐标代入两个表达式后纵坐标相同。先令表达式相等，再用所得 x 求 y，最后代回两个式子复核。';
  } else if (scene.m !== before.m) {
    explanation = '斜率改变每步的高度变化。截距保持不变，两条线仍在同一点穿过 y 轴。';
  } else if (scene.b !== before.b) {
    explanation = '截距改变 x=0 的起始高度。斜率保持不变，每步的高度变化相同。';
  }
  const negativeSlopeExample = recordNegativeSlope(scene, priorContext, topicId);
  return supported({
    hint: '先把题目给出的 x 值代入式子。先算含 x 的乘法，再加上常数项。',
    explanation, facts, scene,
    sources: [source('math.' + topicId, topics.find(entry => entry.id === topicId).title)],
    context: negativeSlopeExample ? { negativeSlopeExample } : undefined,
    ...(operation && { lineProof: operation }),
  });
}

const originalPointCopy = [
  'Original problem · at x={x}, y={y}. The current graph keeps its confirmed values.',
  'Enunciado original · con x={x}, y={y}. La gráfica actual conserva sus valores confirmados.',
  '原题 · x={x} 时 y={y}。当前图仍使用你确认过的值。',
  '原題 · x={x} 時 y={y}。目前的圖仍使用你確認過的值。',
  '元の問題 · x={x} のとき y={y}。現在のグラフは確認済みの値のままです。',
  '원래 문제 · x={x}에서 y={y}예요. 현재 그래프는 확인한 값을 유지해요.',
];

function originalLinePoint(intent, priorContext) {
  const original = normalizeText(intent.sourceText);
  const { lines, malformed } = getEquations(original);
  const focus = intent.read.focus ?? lineFocus(original);
  if (malformed || lines.length !== 1 || !Number.isFinite(focus)) {
    return { ...clarify('请给出一个明确的 x 值，例如 x=1.5。'), preservePlan: true };
  }
  const { m, b } = lines[0];
  const answer = block(originalPointCopy, { x: showNumber(focus), y: showNumber(m * focus + b) });
  return supported({
    facts: [answer.lines[2]], studyBlocks: { answer: [answer] },
    sources: [source('math.linear', '核对已保存的原题')], context: priorContext,
    retainStudy: true, preservePlan: true,
  });
}

const hypotheticalPointCopy = [
  'For this hypothetical point only: at x={x}, y={y}. The saved graph and selected point have not changed.',
  'Solo para este punto hipotético: con x={x}, y={y}. La gráfica y el punto guardados no cambian.',
  '只计算这个假设点：x={x} 时，y={y}。保存的图和当前选点都没有修改。',
  '只計算這個假設點：x={x} 時，y={y}。儲存的圖和目前選點都沒有修改。',
  'この仮の点だけを計算すると、x={x} のとき y={y} です。保存したグラフと選んだ点はそのままです。',
  '이 가정의 점만 계산하면 x={x}에서 y={y}예요. 저장한 그래프와 선택한 점은 그대로예요.',
];
const savedEquationCopy = [
  'Substitute in {scope} equation: {equation}.',
  'Sustituye en la ecuación {scope}: {equation}.',
  '代入{scope}方程：{equation}。', '代入{scope}方程：{equation}。',
  '{scope}式に代入：{equation}。', '{scope} 식에 대입: {equation}.',
];

function hypotheticalLineRead(intent, scene) {
  let equation = scene;
  if (intent.useOriginal) {
    const { lines, malformed } = getEquations(normalizeText(intent.sourceText));
    if (malformed || lines.length !== 1) return lineEditClarification(scene);
    [equation] = lines;
  }
  if (!equation || !Number.isFinite(equation.m) || !Number.isFinite(equation.b)) return lineEditClarification(scene);
  const x = intent.x, y = equation.m * x + equation.b;
  if (!Number.isFinite(y)) return lineEditClarification(scene);
  const scope = intent.useOriginal ? ['the original', 'original', '原题的', '原題的', '元の', '원래'] :
    ['the current', 'actual', '当前的', '目前的', '現在の', '현재'];
  const method = block(savedEquationCopy.map((line, index) => line.replace('{scope}', scope[index])),
    { equation: 'y = ' + showNumber(equation.m) + ' × (' + showNumber(x) + ') ' +
        (equation.b < 0 ? '− ' : '+ ') + showNumber(Math.abs(equation.b)) + ' = ' + showNumber(y) });
  return verifiedBlocks(method, block(hypotheticalPointCopy, { x: showNumber(x), y: showNumber(y) }), [method],
    { retainStudy: true, preservePlan: true, doNotRank: true, sources: [source('math.linear', '按已核方程代入假设横坐标')] });
}

const lineDomainHelp = '这题限制了 x 的取值。当前图无法核对带定义域的一次式，请先按题面确认 x 是否在允许范围内。';
const rangeBound = '(?:[-+−±]?(?:\\d+(?:[.,]\\d+)?(?:/\\d+)?|[.,]\\d+|∞)|'
  + '(?:(?:negative|positive|menos|m[aá]s)\\s+)?(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|cero|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\\b)';
const pairedBounds = [
  'from\\s+' + rangeBound + '\\s+(?:to|through|up to)\\s+' + rangeBound,
  'between\\s+' + rangeBound + '\\s+and\\s+' + rangeBound,
  '(?:desde|de)\\s+' + rangeBound + '\\s+(?:hasta|a)\\s+' + rangeBound,
  'entre\\s+' + rangeBound + '\\s+y\\s+' + rangeBound,
  '(?:in|on|inside|within|en)\\s*' + '(?:the interval\\s*|el intervalo\\s*)?[\\[(]\\s*' + rangeBound,
];
// Read a pair of bounds attached to x even when there are qualifiers such as
// "can only be" in between. A single x assignment or an animation isn't a domain.
const proseDomain = new RegExp('\\bx\\s+(?:(?![xy]\\b)[\\p{L}][\\p{L}\\p{M}’\\x27-]*\\s+){0,6}(?:'
  + pairedBounds.join('|') + ')', 'iu');
const domainGivens = [
  /\b(?:domain|piecewise|dominio|(?:restricted|limited) to|(?:on|within) (?:the )?interval)\b|定义域|定義域|有效范围|有效範圍|定義される範囲|정의역/iu,
  /(?<![\p{L}\p{N}_])x\s*(?:[<>≤≥≦≧≠∈∉]|!=|\\(?:leq?|geq?|in|neq)\b)|(?:\d|\))\s*[<>≤≥≦≧]\s*x(?![\p{L}\p{N}_])/iu,
  /\bx\s+(?:(?:is|must be|should be|has to be|is restricted to|es|sea|debe ser)\s+)?(?:greater than|less than|at least|at most|between|mayor(?: o igual)? (?:que|a)|menor(?: o igual)? (?:que|a)|entre)\b/iu,
  proseDomain,
  /\b(?:defined|valid)\s+(?:only\s+)?(?:for|when|if)\s+x\b[^;.!?\n]{0,36}(?:\d|∞)/iu,
  /\b(?:only|solely)\s+(?:over|on)\s*[\[(]\s*[-−+\d∞]/iu,
  /(?<![\p{L}\p{N}_])x\s*(?:(?:的?取值|的?[范範]围)|(?:只能|只可)(?:取)?)?\s*(?:[从從]|由)\s*[-−+]?\d+(?:[.,]\d+)?\s*(?:到|至)\s*[-−+]?\d/iu,
  /(?<![\p{L}\p{N}_])x\s*(?:(?:只能|只可|只允许|只允許)\s*)?在\s*[-−+]?\d+(?:[.,]\d+)?\s*(?:和|与|與|到|至)\s*[-−+]?\d+(?:[.,]\d+)?\s*(?:之[间間]|[范範]围|範圍)/iu,
  /\bx\s*(?:は|が|는|은|가)?\s*[-−+]?\d+(?:[.,]\d+)?\s*(?:から|부터)\s*[-−+]?\d+(?:[.,]\d+)?\s*(?:まで|까지)/iu,
  /\bx\s+(?:must be\s+(?:positive|negative|nonzero)|(?:cannot|must not)\s+(?:be|equal)\b)|\b(?:only|for)\s+(?:positive|negative|nonzero)\s+x\b/iu,
  /(?<![\p{L}\p{N}_])x\s*(?:只(?:能|可)?取|须|須|介[于於]|至少|至多|大[于於]|小[于於]|不[大小][于於]|[限変變])[^\n]{0,36}(?:\d|∞)|\bx\s*(?:は|が|는|은|가)?\s*[+-]?\d+(?:[.,]\d+)?\s*(?:以上|以下|未満|より大|より小|이상|이하|초과|미만)/iu,
];

const lineSourceSelected = [
  'I’ll use the current graph. What point or value do you want to check?',
  'Usaré la gráfica actual. ¿Qué punto o valor quieres comprobar?',
  '接下来用当前图。你要核对哪个点或数值？',
  '接下來用目前圖。你要核對哪個點或數值？',
  '現在のグラフを使います。確認したい点や値を教えてください。',
  '현재 그래프를 사용할게요. 확인할 점이나 값을 알려 주세요.',
];

export function deriveMath({ topicId, text, priorScene, priorContext, settings, phase, intent }) {
  const decision = intent?.type === 'line-source-unavailable' || intent?.type === 'line-source-selection' ? intent
    : lineSourceAdmission(text, priorScene);
  if (decision?.type === 'line-source-unavailable') {
    return { ...clarifyBlock(block(lineSourceChoices)), preservePlan: true, quantitativeSourceBlocked: 'line', lineEditChoices: Boolean(!priorScene?.reference) };
  }
  if (decision?.type === 'line-source-selection') return { ...clarifyBlock(block(lineSourceSelected)), preservePlan: true, quantitativeSourceResolved: 'line' };
  if (intent?.type === LEARNING_ATTEMPT) return checkMathWork(intent, priorScene, priorContext, topicId);
  if (domainGivens.some(pattern => pattern.test(text))) return clarify(lineDomainHelp);
  if (/\bx\s*[-–‑]?\s*intercept\b|[xX]\s*(?:轴|軸)?\s*截距|\b(?:intercepto|corte)\s+(?:(?:con|en)\s+)?(?:el\s+)?(?:eje\s+)?x\b|x\s*切片|x\s*절편/iu.test(text)) {
    return clarify('x 轴截距是 y 为 0 时的 x。请给出完整一次式，或给出两个不同横坐标的点。');
  }
  if (intent?.type === 'line-edit-clarify' || intent?.type === 'line-hypothesis-review') return lineEditClarification(priorScene);
  if (intent?.type === 'line-hypothesis') return hypotheticalLineRead(intent, priorScene);
  // An edit that names no usable line (“line B”) is told how to name one, and a hypothesis without a new value is told
  // what to give; only a read that names no source is asked which intersection is meant.
  if (intent?.type === 'line-comparison-review') {
    if (intent.editRequest) return { ...clarify(lineEditHelp), preservePlan: true };
    if (intent.unconfirmed) {
      return { ...clarify(unprovidedValue.test(text) || !/\d/u.test(text.replace(new RegExp(numberedLine, 'giu'), ''))
        ? newIntersectionHelp : hypotheticalIntersectionHelp), preservePlan: true };
    }
    return { ...clarify(CHOOSE_INTERSECTION), preservePlan: true };
  }
  if (intent?.type === 'line-original') return originalLinePoint(intent, priorContext);
  if (intent?.type === 'line-parameter-read') return readLineParameters(intent, priorScene);
  if (intent?.lineOperation || intent?.type === 'line-evaluation') return applyLineOperation(intent, priorScene, priorContext, topicId);
  const requestedSign = currentSign(text);
  if (topicId === 'linear' && requestedSign !== null) {
    const line = phase === 'followup' && priorScene?.kind === 'line' && !priorScene.reference ? priorScene : null;
    const focus = line?.focusX;
    if (!Number.isFinite(focus)) return clarify('请先指出你看的 x 值，再根据同一条直线解释结果的符号。');
    const y = line.m * focus + line.b;
    if (Math.sign(y) !== requestedSign) {
      return clarify('当前图在这个 x 的读数与提问里的符号不同。请核对要看的点。');
    }
    return supported({
      explanation: '先用当前点的 x 算 mx，再加上截距 b。这个和决定点在 x 轴上方还是下方。斜率描述整条线随 x 增大时的变化。',
      facts: lineFacts(line, focus),
      scene: line,
      sources: [source('math.linear', '区分斜率的符号和当前点的函数值')],
      context: priorContext,
    });
  }
  if (topicId === 'linear' && earlier.test(text) && signQuestion.test(text) && slopeSign.test(text) && outputSign.test(text) &&
      !parameterEdit.test(text)) return earlierSlopeLesson(priorContext);
  if (topicId === 'proportion') {
    const purchase = purchaseLesson(text, priorContext?.purchase);
    if (purchase) return purchase;
  }
  const { lines, malformed } = getEquations(text);
  if (malformed || lines.length > 2 || /不等式|面积|区间|二次函数|抛物线|derivative|integral/iu.test(text)) {
    return clarify('本地计算支持数字系数的一次式 y=mx+b，可用分数。请只给一到两条一次式，图示问题请同时写出所需条件。');
  }
  if (topicId === 'intersection' && !lines.length && priorScene?.reference && unconfirmedComparison(text)) {
    return clarify(unprovidedValue.test(text) || !/\d/u.test(text.replace(new RegExp(numberedLine, 'giu'), ''))
      ? newIntersectionHelp : hypotheticalIntersectionHelp);
  }

  const { invalid, patch, rest } = readLineEdits(text);
  // With two checked lines, reading a result requires a known source. An
  // unresolved request must not become a fresh verification of the active graph.
  if (topicId === 'intersection' && !lines.length && priorScene?.reference && !invalid && !patch) {
    const chosen = comparisonReadSource(text);
    if (chosen === 'original') return originalIntersection(intent?.sourceText);
    if (chosen !== 'current' && !requestsComparisonEdit(text)) return clarify(CHOOSE_INTERSECTION);
  }
  if (invalid || priorScene?.reference && !lines.length &&
      (patch && (!patch.active || additionalLineEdit.test(rest)) ||
        !patch && (requestsComparisonEdit(text) || ordinalLine.test(text) && parameterEdit.test(text)))) {
    return clarify(lineEditHelp);
  }
  const m = mathNumberAfter(rest, slopeLabel + change);
  const b = mathNumberAfter(rest, interceptLabel + change);
  const rawRange = animationRange.exec(text);
  const otherText = rawRange ? text.replace(rawRange[0], '') : text;
  const startX = rawRange && parseMathNumber(rawRange[1]);
  const endX = rawRange && parseMathNumber(rawRange[2]);
  const focus = lineFocus(otherText);
  if (focus === null) return clarify('请给出一个明确的 x 值，例如 x=1.5。');
  const explicitDuration = numberAfter(text, '(?:动画|播放)(?:时长|时间)?\\s*(?:改成|改为|设为|设成|用|为|=|:)');
  const narrativeDuration = numberAfter(text, '(?:用|在)', '\\s*(?:秒|s)\\s*(?:播放|显示|演示|完成)');
  const duration = explicitDuration ?? narrativeDuration;
  const points = [...text.matchAll(pointPattern)].map((match) => [parseNumber(match[1]), parseNumber(match[2])]);
  const malformedPoint = [...text.matchAll(coordinateLike)].length !== points.length;
  const requestedEdit = m !== undefined || b !== undefined || focus !== undefined || duration !== undefined || Boolean(rawRange) || Boolean(patch);
  const prior = priorScene?.kind === 'line' && within(priorScene.m, -100, 100) && within(priorScene.b, -100, 100) ? priorScene : undefined;
  const concept = detectMath(text);
  if (!concept && !requestedEdit && points.length === 0 && !malformedPoint) return unsupported();
  if ([m, b, focus, duration].some((value) => value === null)
      || (slopeChange.test(rest) && m === undefined && lines.length === 0)
      || (interceptChange.test(rest) && b === undefined && lines.length === 0)
      || (!patch && m === undefined && b === undefined && parameterEdit.test(text))
      || (duration !== undefined && !within(duration, 0.25, 20))
      || (explicitDuration !== undefined && narrativeDuration !== undefined && explicitDuration !== narrativeDuration)
      || (rawRange && (!within(startX, -6, 6) || !within(endX, -6, 6) || startX === endX))) {
    return clarify('请给出明确的数字和每个参数的用途。动画时长可设在 0.25 到 20 秒之间。');
  }

  // Explicit equations start a new comparison. A parameter-only turn retains the current figure.
  const newCoefficients = m !== undefined && (b !== undefined || topicId === 'proportion') && !prior;
  if (malformedPoint || points.length && (points.length !== 2 || points.some((point) => point.includes(undefined))
      || points[0][0] === points[1][0] || lines.length || m !== undefined || b !== undefined || patch)) {
    return clarify('由坐标求这条一次式时，请给出两个有效、横坐标不同的点，并先确认要以这两个点为准。');
  }
  let pointLine;
  if (points.length === 2) {
    const [[x1, y1], [x2, y2]] = points;
    const slope = (y2 - y1) / (x2 - x1);
    pointLine = { m: slope, b: y1 - slope * x1 };
  }
  let line = lines[0] ?? pointLine ?? (newCoefficients ? { m, b: b ?? 0 } : prior);
  let reference = lines[1] ?? (lines.length === 0 ? prior?.reference : undefined);
  if (!line && requestedEdit) return clarify('先给出直线的完整一次式，例如 y=2x+1，再修改斜率，或给出想查看的 x。');
  if (!line && /(?:这条|该|上面|其中|图中|求|算出).{0,10}(?:斜率|截距|交点)|(?:斜率|截距|交点).{0,5}(?:多少|是几|是多少)/u.test(text)) {
    return clarify('要计算这一条线，请输入数字系数的完整一次式，或给出两个横坐标不同的坐标点。');
  }
  if (patch) {
    const target = patch.second ? reference : line;
    if (!target || lines.length || m !== undefined || b !== undefined ||
        patch.previous !== undefined && Math.abs(target[patch.key] - patch.previous) > 1e-10) {
      return clarify('你给的方程与文字参数不同。请确认要按哪个方程画图，或先输入方程，再单独修改参数。');
    }
    if (patch.second) reference = { ...target, [patch.key]: patch.next };
    else line = { ...target, [patch.key]: patch.next };
  }
  const usesExample = !line;
  if (!line) {
    if (!reviewedLineConcept.test(text)) {
      return clarify('要计算这一条线，请输入数字系数的完整一次式，或给出两个横坐标不同的坐标点。');
    }
    line = topicId === 'proportion' ? { m: 3, b: 0 } : { m: 2, b: 1 };
    if (topicId === 'intersection') reference = { m: 1, b: 3 };
  } else if (topicId === 'intersection' && !reference && intersectionIntent.test(text)) {
    return clarify('求交点需要两条直线，请同时输入两个 y 值的表达式。');
  }

  if (lines[0] && ((m !== undefined && m !== lines[0].m) || (b !== undefined && b !== lines[0].b))) {
    return clarify('你给的方程与文字参数不同。请确认要按哪个方程画图，或先输入方程，再单独修改参数。');
  }
  const coefficients = { m: m ?? line.m, b: b ?? line.b };
  const focusX = focus ?? (lines.length === 0 ? prior?.focusX : undefined);
  const playback = duration ?? prior?.duration;
  const scene = within(coefficients.m, -100, 100) && within(coefficients.b, -100, 100)
    && (!reference || (within(reference.m, -100, 100) && within(reference.b, -100, 100)))
    ? { kind: 'line', ...coefficients,
      ...(within(focusX, -6, 6) ? { focusX } : {}),
      ...(reference ? { reference: { m: reference.m, b: reference.b } } : {}),
      ...(rawRange ? { startX, endX } : lines.length === 0
        ? Object.fromEntries(['startX', 'endX'].filter((key) => within(prior?.[key], -6, 6)).map((key) => [key, prior[key]])) : {}),
      ...(within(playback, 0.25, 20) ? { duration: playback } : {}) }
    : undefined;

  const hints = {
    linear: pointLine
      ? '用同一顺序求两点的横坐标差和纵坐标差。想想该用哪个差除以哪个，再代入一个点找截距。'
      : focusX !== undefined
        ? '先把题目给出的 x 值代入式子。先算含 x 的乘法，再加上常数项。'
        : '分别把 x=0 和 x=1 代入，在式子里找出起始值和一步的变化量。',
    proportion: '先把 x 翻倍，看看 y 是否也翻倍。再代入 x=0，检查起始值。',
    intersection: '找两条规则给出相同 y 的时刻，把同一个 x 代入两边比较。',
  };
  const explanations = {
    linear: isFoundation(settings)
      ? '把 x 看成向右走的步数。每向右走一步，斜率告诉你高度怎么变。截距说明从什么高度开始。'
      : '式中 m 是变化量 Δy/Δx，b 是 x=0 时的函数值。两点的 x 不同就可用纵坐标差除以横坐标差算斜率。',
    proportion: '当 y=kx 且 k≠0 时，非零 x 对应的 y/x 都等于 k，图像经过原点。额外的固定起点会改变这个比值。',
    intersection: '交点的横坐标代入两个表达式后纵坐标相同。先令表达式相等，再用所得 x 求 y，最后代回两个式子复核。',
  };
  const facts = lineFacts(coefficients, focusX, reference, topicId === 'intersection');
  if (usesExample) facts.unshift('以下图形使用自编示例。');
  if (pointLine) {
    const [[x1, y1], [x2, y2]] = points;
    facts.unshift('纵坐标变化为 ' + showNumber(y2 - y1) + '，横坐标变化为 ' + showNumber(x2 - x1) + '，两者相除得斜率。');
  }
  if (scene && rawRange) {
    facts.push('图上标记从 x=' + showNumber(startX) + ' 移到 x=' + showNumber(endX)
      + (within(playback, 0.25, 20) ? '，播放时长 ' + showNumber(playback) + ' 秒。' : '。'));
  }
  if (topicId === 'proportion') {
    const proportion = ({ m, b }) => b === 0 && m !== 0;
    facts.push(proportion(coefficients)
      ? '第一条线经过原点，非零 x 的 y/x 都等于斜率。'
      : '按比例系数须非零的一般课本定义，第一条线不表示正比例关系。');
    if (reference) {
      facts.push(proportion(reference)
        ? '第二条线也符合正比例关系。'
        : '第二条线不是正比例关系。');
    }
  }

  if (!scene || focus !== undefined && !within(focus, -6, 6)) facts.push('数值可以计算，当前图窗无法显示该状态。');
  const previousNegative = priorContext?.negativeSlopeExample;
  const verifiedNegative = topicId === 'linear' && !usesExample && coefficients.m < 0 && Number.isFinite(focusX) &&
    !['hint', 'challenge', 'practice'].includes(phase)
    ? { ...coefficients, x: focusX }
    : undefined;
  const negativeSlopeExample = verifiedNegative && previousNegative &&
      ['m', 'b', 'x'].some((key) => verifiedNegative[key] !== previousNegative[key])
    ? { ambiguous: true }
    : verifiedNegative ?? previousNegative;
  let explanation = explanations[topicId];
  if (phase === 'followup' && topicId === 'linear' && prior && scene &&
      !prior.reference && !scene.reference && !lines.length && !pointLine) {
    if (prior.m !== scene.m && prior.b === scene.b) {
      explanation = '斜率改变每步的高度变化。截距保持不变，两条线仍在同一点穿过 y 轴。';
    } else if (prior.m === scene.m && prior.b !== scene.b) {
      explanation = '截距改变 x=0 的起始高度。斜率保持不变，每步的高度变化相同。';
    } else if (prior.m === scene.m && prior.b === scene.b && Number.isFinite(focus)) {
      explanation = '沿用同一个一次式，把这次的 x 值代入。';
    }
  }
  return supported({
    hint: hints[topicId], explanation, facts, scene, exampleMaterial: usesExample,
    sources: [source('math.' + topicId, topics.find((entry) => entry.id === topicId).title)],
    context: negativeSlopeExample ? { negativeSlopeExample } : undefined,
  });
}

export function practiceMath(topicId, random, options = {}) {
  if (topicId === triangleTopicId) return practiceTriangle(random, options);
  if (topicId === 'proportion') {
    const rate = random(2, 14);
    const notebooks = random(2, 12);
    return numericPractice(`${rate}-${notebooks}`, `每本方格本 ${rate} 元，没有固定费用。买 ${notebooks} 本总共多少钱？填写数值即可。`,
      rate * notebooks, `每本单价相同，总价等于 ${rate} 乘以 ${notebooks}。`, { units: ['元'] });
  }
  if (topicId === 'intersection') {
    const secondSlope = random(1, 5);
    const firstSlope = secondSlope + random(1, 4);
    const equalAt = random(3, 12);
    const firstStart = random(0, 5);
    const secondStart = firstStart + (firstSlope - secondSlope) * equalAt;
    return numericPractice(`${firstSlope}-${secondSlope}-${equalAt}-${firstStart}`,
      `计时开始后，A 桶水量为 ${firstSlope}t+${firstStart} 升，B 桶为 ${secondSlope}t+${secondStart} 升。t 以分钟计。经过几分钟时两桶水量相同？`,
      equalAt, `让两个表达式相等。移项后得到 ${firstSlope - secondSlope}t=${secondStart - firstStart}，再除以 t 的系数。`, { units: ['分钟', 'min'] });
  }
  const m = random(1, 5) * (random(0, 1) ? -1 : 1);
  const b = random(-5, 5);
  const first = random(-5, 1);
  const second = first + random(2, 5);
  const y1 = m * first + b;
  const y2 = m * second + b;
  return numericPractice(`${m}-${b}-${first}-${second}`,
    `展台上的一条直线经过 (${first}, ${y1}) 和 (${second}, ${y2})。求斜率。必要时可填写分数。`, m,
    `两点的纵坐标变化是 ${y2 - y1}，横坐标变化是 ${second - first}。用纵坐标变化除以横坐标变化。`);
}
