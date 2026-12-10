// 数值题通用实现。只能导入本课包的 model.mjs 和 i18n.mjs,不用时间、随机源或网络。
import model from './model.mjs';
import copy from './i18n.mjs';

const NUMBER = '\\d+(?:\\.\\d+)?';
const LINK = '\\s*(?:是|为|為|=|:|改为|改為|改成|换成|換成|变为|變為|は|が|은|는|이|가|is|of|to|es de|es|de)?\\s*';
// 汉字单位后面只允许这些字;否则多半是另一个单位(克拉、米每秒)。
const AFTER_HAN_UNIT = '的时時和与與及、是而则則呢,';
// 沿用上一轮数值时,改动之外只能有这些词。多一个别的内容就重新问,错答比多问一句严重。
const FILLER = /^(?:[\s,.;:!?。、]|把|将|將|那么|那麼|那|如果|若|假如|现在|現在|改为|改為|改成|换成|換成|呢|吧|请|請|再|算|一下|求|是|多少|不变|不變|what if|what about|and|now|if|the|change|set|make|use|it|is|to|then|instead|please)*$/iu;
const plain = text => String(text).normalize('NFKC');
const escape = text => plain(text).replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
const show = value => String(Number(value.toPrecision(8)));
const fill = (row, values) => row.map(line => line.replace(/\{(first|second|result)\}/gu, (_, name) => values[name]));
const withUnit = (value, quantity) => `${show(value)} ${quantity.unit}`;

/** 返回 { value, spans }、{ wrongUnit: true }、{ invalid: true } 或 {}(没提到这个量)。 */
function read(text, quantity) {
  const pattern = new RegExp(`(?:${quantity.names.map(escape).join('|')})${LINK}(-?${NUMBER})\\s*`, 'giu');
  // 长的写法在前,避免「立方厘米」被更短的写法截断。
  const spellings = [quantity.unit, ...quantity.also ?? []].map(escape).sort((a, b) => b.length - a.length);
  const unit = new RegExp(`^(?:${spellings.join('|')})(?![a-z\\d/^·*])`, 'iu');
  const values = new Set();
  const spans = [];
  for (const match of text.matchAll(pattern)) {
    const start = match.index + match[0].length;
    const found = unit.exec(text.slice(start))?.[0];
    const next = found && text[start + found.length];
    if (!found || next && /\p{Script=Han}$/u.test(found) && /\p{Script=Han}/u.test(next) && !AFTER_HAN_UNIT.includes(next)) {
      return { wrongUnit: true };
    }
    values.add(Number(match[1]));
    spans.push([match.index, start + found.length]);
  }
  if (!spans.length) return {};
  const [value] = values;
  return values.size === 1 && value > 0 ? { value, spans } : { invalid: true };
}

/** 去掉读到的条件和课题词之后,剩下的是否只是改条件的套话。 */
function onlyEdits(text, spans) {
  let rest = text;
  for (const [start, end] of [...spans].sort((a, b) => b[0] - a[0])) rest = rest.slice(0, start) + ' ' + rest.slice(end);
  return FILLER.test(rest.replace(new RegExp(model.keywords.source, 'giu'), ' '));
}

function values(first, second) {
  const result = model.solve(first, second);
  return {
    first: withUnit(first, model.first), second: withUnit(second, model.second),
    result: withUnit(result, model.result), number: result,
  };
}

export default {
  detect: text => model.keywords.test(text),
  derive({ text, data }) {
    const source = plain(text);
    if (model.outOfScope.test(source)) return { support: 'clarify', ask: copy.outOfScope };
    const first = read(source, model.first);
    const second = read(source, model.second);
    if (first.wrongUnit || second.wrongUnit) return { support: 'clarify', ask: copy.askUnit };
    // 给了 0、负数或两个不同的值时直接问,不能退回上一轮的值。
    if (first.invalid) return { support: 'clarify', ask: copy.askFirst };
    if (second.invalid) return { support: 'clarify', ask: copy.askSecond };
    // 这句话里一个条件都没读到时,不能拿上一轮的数据再答一遍。
    if (first.value === undefined && second.value === undefined) {
      return { support: 'clarify', ask: model.keywords.test(source) ? copy.askFirst : copy.notUnderstood };
    }
    const reused = first.value === undefined && data?.first !== undefined ||
      second.value === undefined && data?.second !== undefined;
    if (reused && !onlyEdits(source, [...first.spans ?? [], ...second.spans ?? []])) {
      return { support: 'clarify', ask: copy.notUnderstood };
    }
    const known = { first: first.value ?? data?.first, second: second.value ?? data?.second };
    if (known.first === undefined) return { support: 'clarify', ask: copy.askFirst, data: known };
    if (known.second === undefined) return { support: 'clarify', ask: copy.askSecond, data: known };
    const filled = values(known.first, known.second);
    return { support: 'supported', hint: fill(copy.hint, filled), answer: [copy.method, fill(copy.working, filled)], data: known };
  },
  practice(random) {
    const given = model.practice(random);
    const filled = values(given.first, given.second);
    return {
      key: `${given.first}x${given.second}`,
      prompt: fill(copy.practicePrompt, filled), hint: fill(copy.hint, filled),
      explanation: fill(copy.practiceExplanation, filled), answer: show(filled.number),
      grading: { kind: 'number', value: filled.number, units: [model.result.unit, ...model.result.also ?? []] },
    };
  },
};
