import { block, clarifyBlock, verifiedBlocks } from '../i18n/lesson-blocks.mjs';
import { isShortWhy, source } from './common.mjs';

const headings = {
  changed: 'varied|changed|varied factor|manipulated(?: variable)?|altered|independent variable|variable cambiada|调整(?:因素)?|調整(?:因素)?|改[变變](?:因素)?|自[变變]量|変えた条件|바꾼 조건',
  held: 'held constant|kept the same|kept fixed|controlled(?: variables?)?|controls? held constant|same conditions|variables constantes|condiciones constantes|固定(?:条件|條件|因素)?|保持相同|控制[变變]量|そろえた条件|같게 한 조건',
  observed: 'actual (?:observations?|results?)|observations?|observed|measured results?|measurements?|findings|results?|observaciones|resultados|[实實]测|[实實]測|[观觀]测|[观觀]測|[结結]果|観察結果|관찰 결과',
  predicted: 'expected(?: result)?|predictions?|predicted|hypothes[ie]s|assumptions?|planned(?: result)?|hip[oó]tesis|predicci[oó]n|假[设設]|预测|預測|[计計][划畫]|仮説|予想|가설|예상',
};
const headingsByKind = Object.fromEntries(Object.entries(headings).map(([key, terms]) => [key, new RegExp('^(?:' + terms + ')$', 'iu')]));
const heading = new RegExp('(?:^|[\\n;；。!?]|\\.\\s+|,\\s+|实验记录\\s*[:：]\\s*|(?:experiment |lab )?(?:notes|log)\\s*[:：]\\s*)\\s*('
  + Object.values(headings).join('|') + ')\\s*[:：=]\\s*', 'giu');
const startQuestion = /(?:^|[\n;；。]|\.\s+)\s*(?=(?:can|could|does|do we|which|what|why|how|should|would)\s|[¿¡]|能否|是否|哪个|哪個|什么|什麼|どう|どの|왜|어떤)/iu;
const followupQuestion = /\b(?:control\w*|hold|held|kept|constant|changed|varied|evidence|observ\w*|measure\w*|repeat\w*|replicat\w*|confound\w*|caus\w*|prove|hypothes\w*|predict\w*|assum\w*|conclu\w*|only)\b|[对對]照|控制|相同|证据|證據|因果|观测|觀測|重复|重複|假[设設]|预测|預測|測定|仮説|対照|증거|통제|가설|\b(?:causa|hip[oó]tesis|evidencia|control|repetir|observa\p{L}*)\b/iu;
const hypothetical = /^(?:what if|if|suppose|imagine|would|could we assume|假[如设設]|如果|若|もし|만약|\b(?:si|supongamos|y si)\b)/iu;
const proposal = /\b(?:plan(?:ned)? to|will (?:be|hold|keep|change|use)|we expect|would be|should be|may |might |not yet|not recorded|unknown|if)\b|预[计測测]|預[計測]|假[设設]|尚未|未记|未記|もし|予定|아직|계획/iu;
const newExperiment = /^(?:new (?:dataset|question|experiment)|another (?:example|experiment)|different study|另[开開]|新(?:实验|實驗|题|題)|別の実験|다른 실험)/iu;

function readNotebook(text) {
  const found = [...text.matchAll(heading)];
  if (found.length < 2 || found.length > 6) return null;
  const fields = {};
  for (const [index, match] of found.entries()) {
    const kind = Object.keys(headingsByKind).find(key => headingsByKind[key].test(match[1]));
    const input = text.slice(match.index + match[0].length, found[index + 1]?.index);
    const question = startQuestion.exec(input);
    const value = (question ? input.slice(0, question.index) : input).replace(/[.;；。\s]+$/gu, '').trim();
    if (!value || value.includes('?') || value.length > 220 || fields[kind]) return { incomplete: true };
    fields[kind] = value;
  }
  if (!fields.changed && !fields.held) return null; // Ratios and raw observations have their own parser.
  if (fields.held && proposal.test(fields.held)) {
    fields.predicted = [fields.predicted, fields.held].filter(Boolean).join(' · ');
    delete fields.held;
  }
  if (fields.observed && proposal.test(fields.observed)) return { incomplete: true };
  return { fields };
}

export function notebookInterest(text) {
  return Boolean(readNotebook(text));
}

export function notebookFollowup(text, context) {
  if (!context?.notebook || newExperiment.test(text) || notebookInterest(text)) return null;
  return followupQuestion.test(text) || hypothetical.test(text) || isShortWhy(text)
    ? { type: 'science-notebook', fields: context.notebook } : null;
}

const copy = {
  hint: ['Circle the changed factor. Underline what was measured. Put assumptions in a separate line.',
    'Rodea el factor que cambió. Subraya lo medido. Pon las suposiciones en otra línea.',
    '圈出改变的因素，划出实测结果，把假设另记一行。', '圈出改變的因素，劃出實測結果，把假設另記一行。',
    '変えた要因を囲み、実測に下線を引きます。仮説は別の行に書きましょう。', '바꾼 요인을 표시하고 관측한 값에 밑줄을 긋고, 가정은 따로 적으세요.'],
  changed: ['Changed factor(s) in the notes · {value}', 'Factores cambiados según las notas · {value}',
    '笔记记录的改变因素 · {value}', '筆記紀錄的改變因素 · {value}', '記録で変えた条件 · {value}', '기록에서 바꾼 조건 · {value}'],
  held: ['Recorded controls · {value}', 'Controles registrados · {value}', '记录中保持一致的条件 · {value}',
    '紀錄中維持一致的條件 · {value}', '記録でそろえた条件 · {value}', '기록에서 같게 유지한 조건 · {value}'],
  observed: ['Recorded outcome · {value}', 'Resultado observado · {value}', '实测结果 · {value}', '實測結果 · {value}',
    '観測結果 · {value}', '관찰한 결과 · {value}'],
  predicted: ['Prediction or planned condition · {value}', 'Predicción o condición prevista · {value}',
    '预测或计划条件 · {value}', '預測或計畫條件 · {value}', '予想または計画段階の条件 · {value}', '예상 또는 계획한 조건 · {value}'],
  gap: ['The notes do not establish a cause. To test one factor, change it alone, match the other conditions, and repeat with independent samples.',
    'Las notas no establecen una causa. Cambia solo un factor, iguala las otras condiciones y repite con muestras independientes.',
    '这份记录还不能确定原因。要检验某个因素，应只改变它、对齐其他条件，并用独立样本重复。',
    '這份紀錄還不能確定原因。要檢驗某個因素，應只改變它、對齊其他條件，並用獨立樣本重複。',
    'この記録では原因は決まりません。一つの要因だけを変え、ほかをそろえて、別々の試料で繰り返します。',
    '이 기록만으로 원인을 정할 수 없습니다. 한 조건만 바꾸고 나머지를 맞춰 독립 표본으로 반복하세요.'],
  missing: ['A prediction cannot supply a missing observation. Which outcome was measured, and what was its value or result?',
    'Una predicción no completa una observación que falta. ¿Qué resultado se midió y qué valor se obtuvo?',
    '预测不能补上缺失观测。实际测了什么，记录到的值或结果是什么？', '預測不能補上缺失觀測。實際測了什麼，紀錄到的值或結果是什麼？',
    '予想では観測の欠けを補えません。何を測り、どんな値や結果が得られましたか。', '예상으로 빠진 관측을 채울 수 없습니다. 무엇을 재었고 결과는 무엇이었나요?'],
  assumed: ['Treat your added condition as a proposal. If it is actually held equal, it helps control that comparison. It cannot certify the old result.',
    'Trata esa condición como una propuesta. Si se iguala de verdad, ayuda a controlar esa comparación. No verifica el resultado anterior.',
    '把你补的条件当作新方案。如果下一次确实保持一致，它有助于控制比较；这不能给旧结果补证据。',
    '把你補的條件當作新方案。如果下一次確實維持一致，它有助於控制比較；這不能給舊結果補證據。',
    '追加条件は次の試験の案です。実際にそろえれば比較に役立ちますが、前の試験の証拠は増えません。',
    '추가 조건은 다음 실험의 계획이에요. 실제로 맞추면 비교에 도움이 되지만, 이전 실험의 증거가 되지는 않습니다.'],
  specify: ['Separate one actual observation and its measured result from any prediction. Which condition was actually kept equal?',
    'Separa una observación real y su resultado medido de la predicción. ¿Qué condición se mantuvo igual de verdad?',
    '请把一项实际测量及结果与预测分开。哪项条件实际保持一致？', '請把一項實際測量及結果與預測分開。哪項條件實際維持一致？',
    '観測した結果と予想を分けてください。実際にそろえた条件はどれですか。', '관찰 결과와 예상을 나누세요. 실제로 어떤 조건을 같게 했나요?'],
};

export function notebookLesson(text, intent) {
  const previous = intent?.type === 'science-notebook' ? intent.fields : null;
  const record = previous ? { fields: previous } : readNotebook(text);
  if (!record) return null;
  if (record.incomplete) return clarifyBlock(block(copy.specify));
  const { fields } = record;
  const feedback = previous && hypothetical.test(text) ? copy.assumed : fields.observed ? copy.gap : copy.missing;
  const facts = ['observed', 'changed', 'held', 'predicted'].filter(kind => fields[kind])
    .map(kind => block(copy[kind], { value: fields[kind] }));
  return verifiedBlocks(block(copy.hint), block(feedback), facts, {
    coaching: true, context: { notebook: fields },
    sources: [source('science.evidence.notebook', '实验笔记、对照与缺少的证据')],
  });
}
