import { sourceBoundary } from './source-boundary.mjs';

// A reference in a calculation must fill a known role. "In", "using" and
// similar phrases can select the current source, a named observation group
// or a mathematical operand; a noun inside some other artifact isn't proof.
const split = '(?=$|\\s*[.,;:!?，。？！；：、)]|\\s+(?:and|or|but|then|now|again|to|before|after|make|help|rather than|instead of|in|on|for|from|at|with|under|using|based on|according to|compared|did|does|has|had|have|were|was|is|are|which|what|how|would|could|showed?|recorded|germinated|sprouted)\\b)';
const scienceCurrent = '(?:(?:the|this) )?(?:(?:same|current|saved|recorded|measured|observed|actual|displayed|shown|confirmed|checked)\\s+(?:(?:study|evidence) )?(?:chart|graph|table|plot|records?|data(?:set)?|values?|observations?|measurements?)|(?:chart|graph|table|plot) (?:on (?:the )?screen|we (?:made|measured|recorded|(?:have|see) (?:right )?now))|(?:this|these) (?:chart|graph|table|plot|record|data|observations|measurements)|our (?:current |saved )?(?:chart|graph|table|plot))';
const lineCurrent = '(?:(?:the|this) )?(?:(?:same|current|saved|checked|displayed|shown)\\s+(?:line|graph|plot|diagram|equation|equations|figure|function|rule|pair of lines)|(?:line|graph|plot|diagram|equation|figure) (?:on (?:the )?screen|as shown|we made)|(?:this) (?:line|graph|plot|diagram|equation|function|rule|pair of lines))';
const equationCurrent = '(?:the )?(?:current|checked|saved|balanced|shown|displayed|same|this) (?:equation|reaction|formula|board|chart)|(?:my|our) (?:(?:saved|first|latest|previous) )?(?:attempt|trial|draft)|(?:this|the (?:current|selected|displayed)) (?:teaching )?(?:step|stage|frame)';
const equationOriginal = '(?:the )?(?:original|initial|given) (?:equation|reaction|problem|formula)';
const lineOriginal = '(?:the )?(?:original|initial) (?:line|lines|graph|equation|equations|problem|question|rule|function|pair of lines)';
const scopedObject = /^(?:(?:exactly |only |just )?(?:the |these |those |this |that |both |each |any |all |two |one |the other |another |an? |our )*(?:recorded |observed |measured |actual |same |equal |original |current |starting |raw |planted |germinated |sprouted |initial |known |reference |present |checked |different |higher |highest |lower |lowest |larger |largest |smaller |smallest |greater |greatest |least |germination |first |second |last |originally planted |left |right |reactant |product |hydrogen |oxygen |iron |carbon |nitrogen |representative |whole )*(?:counts?|totals?|numbers?|proportions?|rates?|percentages?|denominators?|divisors?|numerators?|fractions?|samples?|seeds?|seedlings?|sprouts?|observations?|readings?|measurements?|results?|values?|figures?|groups?|trays?|batches?|classes?|conditions?|levels?|cases?|scenario|hypothesis|assumption|range|positions?|terms?|steps?|sides?|products?|reactants?|formulas?|coefficients?|subscripts?|coordinates?|point|origin|intercept|slope|axes?|scale|calculation|equations?|lines?|pair of lines|method|trial|coefficient|comparison|units?|minutes?|seconds?|degrees?)|(?:my |our |the )?(?:numerator|denominator|bottom(?: number)?|top(?: number)?|substitution|calculation|work)|(?:the )?(?:left|right|middle|screen|graph|x-axis|y-axis)|(?:total|general|average|particular|addition)|(?:that|this|an|a|the same|the) (?:x|y|case|point|part|fraction|ratio|question|way|example)|(?:this|that|these|those|comparable|the same|observed|measured) (?:conditions|results|counts|values|observations)|one of the groups)(?=$|\s*[.,;:!?，。？！；：、)]|\s+(?:and|or|but|then|now|again|to|before|after|make|help|rather than|instead of|in|on|for|from|at|with|under|using|based on|according to|compared|did|does|has|had|have|were|was|is|are|which|what|how|would|could|showed?|recorded|germinated|sprouted|to|that|we|i|without|used|above|below|when|because|than|if)\b)/iu;
const numbers = /^(?:[xyzmb]\s*(?:=|were|was|is|(?:is )?equal to|equals?|to)?\s*)?[-+−–]?\s*(?:\d|[.,]\d)|^(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|half|quarter)(?:\b|[- ])/iu;
const relation = /\b(?<verb>according to|as (?:shown|written|recorded|reported|noted) (?:on|in|by)|(?:based|depending) on|going by|as per|drawn from|read from|taken from|(?:looking|look) at|(?:use|used|using|from|in|on|under|for|with|per))\s+(?=[\p{L}\d.+−–-])/giu;
const artifactRelation = /(?:[按依](?:照|据|據)?|根[据據]|(?:请|請)?用(?:于|於)?|在)\s*(?<object>[^：:，。;；！!？?、\n]{1,45})/gu;
const sourceInChinese = /^(?:(?:当前|當前|目前|已保存的?|屏幕上(?:的)?|螢幕上(?:的)?|本课(?:的)?|本課(?:的)?|这张|這張|实测(?:的)?|實測(?:的)?|已核[对對](?:的)?)\s*(?:图(?:表|形)?|圖(?:表|形)?|表格|数据|數據|记录|紀錄|直[线線]|方程(?:式)?|算式)|(?:原[题題式]|原本的|原来的|原來的)(?:数据|數據|记录|紀錄|直[线線]|图|圖|方程)?)$/u;
const visibleScienceChart = '(?:(?:现在|現在|眼前|此处|此處)(?:的)?\\s*)?(?:这张|這張)\\s*(?:图表|圖表|图|圖)';
const namedVisibleChart = new RegExp('^(?:在|按|看|从|從|回到)?\\s*' + visibleScienceChart +
  '(?:里|裡|中|上|内|內|里面|裡面|上面)?(?=[，。！？、\\s]|哪|什[么麼]|在|有|能|$)', 'u');
const visibleChartNoun = new RegExp('^' + visibleScienceChart + '$', 'u');
const localRoles = /^(?:哪[里裡儿兒]|[+\-−]?\d|[xymb]\s*[=是为為]|[零一二两兩三四五六七八九十百]|相同(?:条件|條件)|同样(?:的条件|的條件)|同樣(?:的條件)?|这种假[设設]|這種假設|同一个比例|同一個比例|分[子母]|多数|多數|这种情况下|這種情況下)/u;
const localFence = /(?:[？?。]+$|[，,:：；;]|(?=哪(?:一?[组組]|个|個|种|種)|哪[边邊]|什[么麼]|怎[么麼]|多少|能不能|有多少|谁|誰|哪[里裡儿兒]|那个组|那個組|这两组|這兩組|算出|再算|求出)|(?=\by\b))/u;
const statement = /^(?<object>(?:the|that|this|my|our|their|another|an|a)\s+[\p{L}\p{M}\d’'\x2d ]{1,66}?)\s+(?:has|had|uses?|used|differs?|differs? from|shows?|showed|contains?|reports?|say[ s]?|said|gave|gives?|lists?|listed|records?|recorded|has been|is|was|wasn’t)\b/iu;
const askLead = /^(?:[¿¡]?(?:which|what|where|when|why|can|could|do|did|does|is|are|if|unless|assuming|suppose|imagine|check|count|find|tell|show|explain|compute|compare|read|look|give|calculate|using|use|on|from|in|for|with|at|under)\b|请|請|是|哪|什[么麼]|怎[么麼]|如果|假[设設]|用|按|在|能否|能不能|能[够夠]|有人|どこ|もし|가정|어떻)/iu;
const preface = /^(?<head>[^.!?。！？]{2,118})[.!。]\s*(?=(?:[¿¡]?\s*)?(?:which|what|where|when|why|can|could|do|did|does|is|are|count|find|tell|show|give|calculate|compute|compare|explain)\b|哪|什[么麼]|怎[么麼]|能否)/iu;
const olderChartRecord = /^(?:the )?(?:original|earlier|previous|initial|older)\s+(?:chart|graph|plot|table|data(?:set)?|records?|results?|observations?|measurements?|values?|figures?|(?:germination )?rates?|(?:raw )?counts?|percentage|proportion)\b/iu;
const chartGenitive = /\bof\s+(?=(?:the|this|that|these|those|my|our|their|your|each|both|all)\s)/giu;
const directRateObject = /^(?:what (?:is|are|was|were)|what['’]s|give (?:me )?|show (?:me )?|report|tell me|find)\s+(?:the )?(?<object>[^,;.!?]{0,72}?\b(?:counts?|totals?|numbers?|rates?|proportions?|percentages?|fractions?|values?|denominators?|numerators?))(?=$|[.?!]|\s+(?:for|on|in|at|from|of|then|again|now)\b)/iu;
const reportSubject = /^(?:what|which)(?:\s+(?:group|plot|tray|batch|sample|count|rate|value|record|proportion|percentage|result|number)s?)?\s+(?:does|did|will|can|could)\s+(?<object>[^,;.!?]{1,52}?)\s+(?:record|show|report|say|present|list|display|give)\b/iu;
const relationMightBeSpanish = /\b(?:seg[uú]n|usando|a partir de|en)\s+(?=(?:el|la|los|las|mi|mis|nuestro[sa]?|este|esta|ese|esa|otr[oa])\s)/giu;
const spanishSource = /^(?:(?:la|el|esta|este) )?(?:gr[aá]fica|tabla|registro|recta|ecuaci[oó]n|datos) (?:actual(?:es)?|guardad[oa]s?|registrad[oa]s?|mostrad[oa]s?|original(?:es)?)(?=$|[.,;!?]|\s+(?:cu[aá]l|qu[eé]|c[oó]mo|hay|est[aá])\b)/iu;
const spanishRole = /^(?:el|la|los|las|mi|mis|sus|un|una|este|esta|ese|esa) (?:grupo|numerador|denominador|origen|eje|caso|figura|pregunta|fracci[oó]n|resultado|valores|datos|c[aá]lculo|raz[oó]n|mismos datos|punto)(?=$|[.,;!?]|\s+(?:de|que|por|y|o|cu[aá]l|qu[eé]|c[oó]mo|hay|est[aá])\b)/iu;

const esc = value => value.replace(/[.*+?^$\x24{}()|[\]\\]/gu, '\\$&');
const compile = (expression, flags = 'iu') => new RegExp('^(?:' + expression + ')' + split, flags);
const science = compile(scienceCurrent), line = compile(lineCurrent), originalLine = compile(lineOriginal);
const balance = compile(equationCurrent), originalBalance = compile(equationOriginal);
const scienceExplicit = new RegExp('(?:^|\\b(?:use|used|using|read|in|on|from|with|based on|according to)\\s+)(' + scienceCurrent + ')' + split, 'iu');
const lineExplicit = new RegExp('(?:^|\\b(?:use|used|using|read|in|on|from|with|based on|according to)\\s+)(' + lineCurrent + '|' + lineOriginal + ')' + split, 'iu');
const eastExplicit = /(?:^|[，。！？；])\s*(?:(?:[按用在]|(?:根[据據]))\s*)?((?:当前|當前|目前|实测|實測|已保存的?|本课(?:的)?|本課(?:的)?|原[题題式])(?:图(?:表|形)?|圖(?:表|形)?|方程(?:式)?|直[线線]|数据|數據|记录|紀錄)?)(?:[，：:；;]|\s+(?=[xyz]))/u;

function englishObject(remaining, domain, known) {
  if ((domain === 'science' ? science : domain === 'balance' ? balance : line).test(remaining)) return 'current';
  if (domain === 'line' && originalLine.test(remaining) || domain === 'balance' && originalBalance.test(remaining)) return 'original';
  const elementOperand = domain === 'balance' &&
    /^(?:(?:the )?(?:oxygen|hydrogen|iron|nitrogen|carbon|magnesium|aluminum|aluminium|chlorine|sodium|calcium|sulfur))(?:$|[.,;!?]|\s+(?:atoms?|the (?:left|right|reactant|product)|on|in|and|then)\b)/iu.test(remaining);
  if (elementOperand || known?.test(remaining) || scopedObject.test(remaining) || numbers.test(remaining)) return 'operand';
  return null;
}

function unboundStatement(part, domain, known) {
  const nominal = statement.exec(part)?.groups.object;
  return Boolean(nominal && !englishObject(nominal, domain, known));
}

/** Validate all material source/operand slots, then leave arithmetic to the skill. */
export function quantitativeScope(value, { domain, labels = [] } = {}) {
  const text = value.trim().replace(/[\u2018\u2019]/gu, "'").replace(/\u00a0/gu, ' ');
  const knownNames = [...new Set(labels.map(label => label.trim()).filter(Boolean))].sort((a, b) => b.length - a.length);
  const groupMetric = domain === 'science'
    ? '(?:\\x27s\\s+(?:(?:recorded|observed|measured|germination|sprouting)\\s+){0,2}(?:rates?|counts?|proportions?|percentages?))?' : '';
  const known = knownNames.length ? compile('(?:(?:the )?(?:group|plot|class|tray|pot|batch|sample) )?(?:' +
    knownNames.map(esc).join('|') + ')(?: (?:group|plot|class|tray|pot|batch|sample))?' + groupMetric) : null;
  const family = domain === 'science' ? [scienceCurrent] : domain === 'balance' ? [equationCurrent, equationOriginal] : [lineCurrent, lineOriginal];
  const keepers = family.map(words => new RegExp(words, 'iu'));
  const boundary = sourceBoundary(text, keepers);
  const selected = (domain === 'science' ? scienceExplicit : domain === 'line' ? lineExplicit : null)?.exec(boundary.positive)?.[1];
  const east = eastExplicit.exec(boundary.positive)?.[1];
  let affirmative = selected ? domain === 'line' && originalLine.test(selected) ? 'original' : 'current'
    : east && sourceInChinese.test(east) ? /^原/u.test(east) ? domain === 'line' ? 'original' : null : 'current' : null;
  if (domain === 'science' && namedVisibleChart.test(boundary.positive)) affirmative ??= 'current';
  if (boundary.unavailable || boundary.excluded && !affirmative) return { unavailable: true };
  const material = boundary.positive;
  const relations = [...material.matchAll(relation)];
  if (domain === 'science') relations.push(...material.matchAll(chartGenitive));
  for (const match of relations) {
    const verb = match.groups?.verb.toLowerCase() ?? 'of';
    const after = material.slice(match.index + match[0].length);
    // 'from ... to ...', 'for ...' and 'with ...' can denote measured
    // ranges, named groups or given operands; all use the same object check.
    if (domain === 'science' && olderChartRecord.test(after) && !/^(?:the )?(?:original|initial)\s+(?:count|number|total) of seeds\b/iu.test(after)) {
      return { unavailable: true };
    }
    const resolved = englishObject(after, domain, known);
    if (resolved === 'current' || resolved === 'original') {
      if (!affirmative) affirmative = resolved;
    } else if (!resolved) {
      const sentenceRole = domain === 'balance' && /^(?:front of|the left of|the right of)\s+/iu.test(after) && known?.test(after.replace(/^(?:front of|the left of|the right of)\s+/iu, '')) ||
        /^(?:a|an|the|some) (?:fair|controlled|new|larger|observational) (?:test|experiment|study|survey|sample)(?:\b|$)/iu.test(after) ||
        /^(?:a|an|the) (?:result|answer|reason|claim|conclusion|example)(?:\b|$)/iu.test(after) ||
        /^that\s+(?:case|plot|group|x|point|reading|assumption)\b/iu.test(after);
      if (!sentenceRole) return { unavailable: true };
    }
    // Match slot subjects independently: an arbitrary adjective before a
    // current-looking noun is not admitted by a partial regex match.
    if (verb === 'according to' && resolved === 'operand' && !/^(?:the )?(?:recorded|measured|observed|actual|given)\b/iu.test(after)) {
      return { unavailable: true };
    }
  }
  for (const match of material.matchAll(relationMightBeSpanish)) {
    const after = material.slice(match.index + match[0].length);
    if (spanishSource.test(after)) affirmative ??= /^(?:la|el)?\s*.+ original/iu.test(after) ? 'original' : 'current';
    else if (!spanishRole.test(after) && !known?.test(after)) return { unavailable: true };
  }
  for (const match of material.matchAll(artifactRelation)) {
    const captured = match.groups.object;
    const first = captured.split(localFence, 1)[0].trim();
    // Chinese follows the noun with 里/上/中; explicit named group and
    // number phrases are operands, not permission to use external rows.
    const noun = first.replace(/(?:里面|裡面|之中|上面|中|里|裡|内|內|上)$/u,'').trim();
    if (!noun || localRoles.test(first) || localRoles.test(noun) || knownNames.some(label => noun.toLowerCase().startsWith(label.toLowerCase())) ||
        /^(?:这|這|那|该|該)?(?:组|組|条件|條件|图中|圖中|式中|表中|分母|分子|超出范围时|超出範圍時)$/u.test(noun)) continue;
    if (sourceInChinese.test(noun) || domain === 'science' && visibleChartNoun.test(noun)) {
      if (/^原/u.test(noun) && domain !== 'line') return { unavailable: true };
      affirmative ??= /^原/u.test(noun) ? 'original' : 'current';
    } else if (/[中里裡内內上]$/u.test(first) || /(?:[，,:：；;]|(?:哪|什么|什麼|求|多少))/u.test(captured.slice(first.length)) ||
        /^(?:[按依]|根[据據])/u.test(match[0])) return { unavailable: true };
  }
  if (domain === 'science') {
    for (const part of material.split(/[.,:;!?]+\s*/u)) {
      const target = directRateObject.exec(part.trim())?.groups.object ?? reportSubject.exec(part.trim())?.groups.object;
      if (target && (olderChartRecord.test(target) || !englishObject(target, domain, known))) return { unavailable: true };
    }
  }
  const lead = preface.exec(material)?.groups.head;
  if (lead && unboundStatement(lead, domain, known) || !askLead.test(material) &&
      !/\d/u.test(material) && unboundStatement(material, domain, known)) return { unavailable: true };
  return { unavailable: false, affirmative };
}

export function pendingQuantitativeSource(session, domain) {
  if (!session?.problem?.confirmed) return false;
  for (let i = session.messages.length - 1; i >= 0; i -= 1) {
    const message = session.messages[i];
    if (message.role !== 'assistant' || message.active === false || message.problemRevision !== session.problem.revision) continue;
    const receipt = message.quantitativeSourceResolved;
    if (message.id === session.sceneMessageId || receipt?.domain === domain && receipt.sceneVersion === session.sceneVersion) return false;
    const pending = message.quantitativeSourceBlocked;
    if (pending?.domain === domain && pending.sceneVersion === session.sceneVersion) return true;
  }
  return false;
}

export const chartSourceChoices = [
  'I don’t have the source for this calculation. Say “current chart” to use the records here, or paste the numbers from the source you mean.',
  'No puedo identificar la fuente. Indica «gráfica actual» para usar estos registros, o pega los datos de la fuente que quieres usar.',
  '这次计算的来源还不明确。要用本课的数据，请说「当前图表」；要用其他记录，请贴出相应数值。',
  '這次計算的來源還不明確。要用本課的資料，請說「目前圖表」；要用其他紀錄，請貼出相應數值。',
  'この計算に使う資料を確認できません。「現在のグラフ」を指定するか、使いたい資料の数値を入力してください。',
  '이 계산에 쓸 자료를 확인할 수 없어요. “현재 그래프”라고 하거나, 계산할 자료의 값을 적어 주세요.',
];
export const lineSourceChoices = [
  'I don’t have the source for this line. Say “current graph” or “original equation”, or paste the equation for the line you mean.',
  'No puedo identificar la recta. Indica «gráfica actual» o «ecuación original», o pega la ecuación correspondiente.',
  '要用哪条直线还不明确。请说「当前图」或「原题方程」，也可以贴出你所指的方程。',
  '要用哪條直線還不明確。請說「目前圖」或「原題方程」，也可以貼上你所指的方程。',
  'どの直線を使うか確認できません。「現在のグラフ」か「元の式」を指定するか、使いたい式を入力してください。',
  '어떤 직선인지 확인할 수 없어요. “현재 그래프”나 “원래 식”을 지정하거나, 사용할 식을 적어 주세요.',
];
