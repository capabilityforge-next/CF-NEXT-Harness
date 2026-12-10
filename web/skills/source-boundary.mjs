// Source qualifiers are evaluated on the original query, before a subject
// removes "in this source" to parse the requested number. A negative mention
// can rule a source out, but it can never positively select that source.
const object = '(?:equations?|reactions?|formulas?|charts?|graphs?|diagrams?|boards?|tables?|plots?|cases?|worksheets?|papers?|texts?|sources?|readings?|records?|data(?:sets?)?|measurements?|observations?|results?|answers?|solutions?|versions?|drafts?|attempts?|trials?|examples?|problems?|values?|one(?:s)?)';
const location = '(?:(?:the|my|our|your|this|that)\\s+)?(?:(?:currently|already|previously)\\s+)?(?:on[- ]screen|displayed|shown|saved|original|current|present|checked|approved|standard|accepted|earlier|previous|first|latest|given|recorded|observed|measured|uploaded|provided|visible|other|different|outside|printed|notebook|worksheet|actual)';
const negativeSource = new RegExp('(?:^|[^\\p{L}])(?<mark>not\\s+(?:using|from|according to|based on|about|reading|counting|the|this|that|my|our|your)\\s+|' +
  '(?:do not|don[’\\x27]t|never)\\s+(?:use|read|take|refer to|count (?:from|in)|go by|base (?:it|this|the answer) on)\\s+|' +
  'without\\s+(?:(?:taking|using|reading|referring to|counting (?:from|in)|basing (?:it|this|the answer) on)\\s+|(?=(?:the|this|that|my|our|your)\\s+))|' +
  '(?:instead of|rather than|except for|excluding|ignore|exclude|set aside|leave out)\\s+)' +
  '(?<target>[^,;.!?]{0,105}?(?:' + object + '\\b|(?:on|in) (?:the )?(?:screen|view|page|chart)|here\\b)' +
  '(?:\\s+(?:(?:on|in) (?:the )?(?:screen|view|page|chart)|we (?:can|could) see|that (?:is|was) (?:shown|displayed|visible)|(?:displayed|shown|saved|pictured|on[- ]screen)))?)', 'giu');
const directNegative = new RegExp('(?:^|[^\\p{L}])(?<mark>not\\s+)(?<target>' + location +
  '(?:(?:\\s+(?:version|one|formula|equation|graph|chart|table|board|values?|data|measurements?|attempt)\\b)|(?=\\s*[,;.!?)\\u3002\\uFF1F]|\\s*$)))', 'giu');
const deicticNegative = /(?:^|[^\p{L}])(?:not|rather than|instead of)\s+(?:what(?:ever)?(?:['’]s| (?:is|was))|what (?:you|we) (?:see|saw|showed|can see))\s*(?:(?:currently )?(?:on (?:the )?screen|shown|displayed|above|here|already)|(?=[,;.!?)]|$))/giu;
const eastNegative = /(?:而且)?(?:不是(?:要|在|问|問|用|按|根据|根據|以)?|不要(?:用|按|看|取|参考|參考|依据|依據|以)|不(?:用|按|取|看|依照|作为|作為|参考|參考|根据|根據|依据|依據)|非按|并非|並非|排除|别(?:用|按|看|拿)|別(?:用|按|看|拿)|而非)(?<target>[^，。！？；,;.!?]{0,37}?(?:题面|題面|现有|現有|当前|當前|屏幕|螢幕|显示|顯示|所示|原[题題式图圖]|已核|已确认|已確認|方程(?:式)?|反[应應]式|算式|试算|試算|图[表形]?|圖[表形]?|记录|紀錄|数据|數據|版本|答案|图上|圖上|这一条|這一條|那个|那個)(?:上的|的|里|裡|内|內)?)/gu;
const external = /\b(?:off[- ]?screen|unshown|unseen|unsupplied|unprovided|unavailable|not (?:yet )?(?:shared|visible|shown)|(?:the |this |that )?(?:record|dataset|equation|worksheet|plot|graph|table|chart|version) (?:that |which )?(?:(?:was|is|were|have been) )?not (?:yet )?(?:provided|recorded|saved|checked|confirmed)|(?:has not|hasn['’]t|haven['’]t|didn['’]t) (?:been )?(?:upload(?:ed)?|show(?:n)?|sav(?:ed|e)|provid(?:ed|e)|shar(?:ed|e)|giv(?:en|e)|sen(?:t|d))|outside (?:this|the) (?:page|chart|problem|lesson)|on my (?:paper|sheet|notebook)|(?:separate|different|other|another|new|third|unidentified|unrecorded|unverified|uncopied|hidden|private|external|printed[- ]out) (?:version|equation|reaction|formula|graph|plot|chart|table|sheet|source|draft|attempt|paper|copy|record|dataset|problem|case|answer|line|note|one))\b|(?:没|沒|未)(?:有)?(?:给|給|提供|上传|上傳|展示|显示|顯示|写给|寫給|交|记录|紀錄|看见|看見|贴|貼)(?:出|给|給|过|過|的)?|屏幕(?:上)?(?:以外|外的|外那|之外)|(?:画面|畫面|螢幕|屏幕)外|(?:纸|紙)(?:上|质|本).{0,8}(?:式|数据|數據|记录|紀錄|图|圖|版本)|(?:另[一个個份条條]|另一|别的|別的|外部|别处|別處)(?:的)?(?:反[应應]式|方程|式子|图表|圖表|记录|紀錄|数据|數據|版本|草稿|试算|試算|那条|那條)|見せていない|別の(?:資料|式|グラフ)|보이지 않는|다른 (?:자료|반응식|그래프)|\b(?:no (?:mostrado|visible|registrado)|otra (?:ecuaci[oó]n|tabla|gr[aá]fica|versi[oó]n))\b/iu;
const sourceAttachment = /\b(?:equation|reaction|formula|graph|chart|table|worksheet|record|source|data|solution|answer|version|draft|attempt|one)\s+(?:in|on|from|at)\s+(?:(?:my|our|their|your|the) )?(?:head|mind|desk|notebook|paper|worksheet|other (?:sheet|page|problem|thread)|book|folder|photo|image|teacher['’]s notes)\b|(?:脑海|腦海|心里|心裡|脑子|腦子|桌上|草稿纸|草稿紙|练习册|練習冊|我手机|我手機).{0,16}(?:式|版本|数据|數據|表|图|圖|答案)/iu;
const sourceNoun = '(?:equations?|formulas?|versions?|charts?|graphs?|datasets?|records?|worksheets?|drafts?|attempts?|tables?|sources?|readings?|one(?:s)?)';
const comparativeSource = new RegExp('(?:\\b(?:contrast|compare|comparison|compared)\\b[^.?!]{0,72}\\b' + sourceNoun +
  '\\b[^.?!]{0,52}\\b(?:with|to|against|versus|vs\\.?|and)\\b[^.?!]{0,45}\\b' + sourceNoun +
  '\\b|\\b(?:versus|vs\\.)\\s+(?:(?:the|this|that|my|our|another|a|an)\\s+)?(?:\\p{L}+\\s+){0,3}' + sourceNoun +
  '\\b|(?:对[比照]|對[比照]|比[较較])[^。！？]{0,32}(?:两种|兩種|两条|兩條|另[一份个個]|两份|兩份|(?:不同|外部)的?(?:版本|图[表形]|圖[表形]|式子|方程|资料|資料)))', 'iu');
const unknownSelectors = new RegExp('(?:\\b(?:in|on|from|for|under|according to|as in|based on|using|of)\\s+(?:an?\\s+|the\\s+|this\\s+|that\\s+|my\\s+|our\\s+|their\\s+|your\\s+|a\\s+different\\s+))' +
  '(?:[\\p{L}\\d][\\p{L}\\p{M}\\d’\\x27-]*\\s+){0,5}(?:version|draft|worksheet|source|table|sheet|notebook|record|dataset|paper|example)\\b|' +
  '(?:[在用按照依][^，。！？；,;.!?]{0,30}(?:旧|舊|新|另|别|別|网上|網上|校外|纸|紙|手写|手寫|练习册|練習冊)[^，。！？；,;.!?]{0,14}(?:版|试算|試算|纸|紙|反[应應]式|表|图|圖|本))','iu');

function takeNegations(value) {
  let removed = false;
  const text = [negativeSource, directNegative, deicticNegative, eastNegative].reduce((result, pattern) =>
    result.replace(pattern, match => {
      removed = true;
      return ' '.repeat(match.length);
    }), value);
  return { text, excluded: removed };
}

/** Assess constraints without granting any source. The subject must still resolve a proof. */
export function sourceBoundary(value, admittedPatterns = []) {
  const { text, excluded } = takeNegations(value);
  const headings = admittedPatterns.map(pattern => new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g'));
  const residual = headings.reduce((remaining, pattern) => remaining.replace(pattern, ' '), text);
  return {
    positive: text,
    excluded,
    unavailable: external.test(text) || sourceAttachment.test(text) || comparativeSource.test(text) || unknownSelectors.test(residual),
  };
}

export const unavailableSourceCopy = [
  'I don’t have the source you want me to use. Paste its relevant values or both sides of the equation. I won’t substitute the displayed or original source.',
  'No tengo la fuente que quieres usar. Pega los valores pertinentes o ambos lados de la ecuación. No usaré la fuente de pantalla ni la original en su lugar.',
  '我没有你指定的来源。请写出相关数值，或贴出该方程的左右两侧。我不会用当前图或原题的数据代算。',
  '我沒有你指定的來源。請寫出相關數值，或貼出該方程的左右兩側。我不會用目前的圖或原題的資料代算。',
  '指定した資料を確認できません。必要な数値か反応式の両辺を入力してください。画面の資料や元の問題の値で代用しません。',
  '지정한 자료가 없어요. 필요한 값이나 반응식 양쪽을 적어 주세요. 화면이나 원래 문제의 값으로 대신 계산하지 않아요.',
];
