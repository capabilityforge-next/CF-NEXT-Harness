// Lesson pack adapter (pack API v1). Packs return only six-language text rows; the internal explanation format is built here.
// Row order: en, es, zh-Hans, zh-Hant, ja, ko. v1 does not support diagrams or multiple choice.
import { block, clarifyBlock, verifiedBlocks } from '../i18n/lesson-blocks.mjs';

export const PACK_API = 1;
const HANS = 2;
const ORIGIN = 'CF NEXT 自编课包';
const DATA_LIMIT = 4_000;
const FAILED = [
  'This lesson pack could not check that. Please restate the conditions.',
  'Este paquete no pudo comprobarlo. Vuelve a escribir las condiciones.',
  '这个课包暂时无法核对。请重新写出题目条件。',
  '這個課包暫時無法核對。請重新寫出題目條件。',
  'この教材では確認できませんでした。条件を書き直してください。',
  '이 학습 팩에서 확인하지 못했어요. 조건을 다시 적어 주세요.',
];

const isRow = value => Array.isArray(value) && value.length === 6 && value.every(line =>
  typeof line === 'string' && line.trim() === line && line.length > 0 && line.length <= 700 && !line.includes('\n'));
const isName = value => typeof value === 'string' && /^[a-z][a-z0-9-]{1,39}$/u.test(value);

function problemWith(pack, skills, taken) {
  if (pack?.api !== PACK_API) return 'api';
  if (!Object.hasOwn(skills, pack.skillId)) return 'skillId';
  if (!isName(pack.id) || taken.has(pack.skillId + ':' + pack.id)) return 'id';
  if (typeof pack.version !== 'string' || !pack.version) return 'version';
  if (!isRow(pack.title) || !isRow(pack.description)) return 'title';
  if (typeof pack.starter !== 'string' || !pack.starter.trim()) return 'starter';
  return ['detect', 'derive', 'practice'].find(name => typeof pack[name] !== 'function') ?? null;
}

function savedData(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const json = JSON.stringify(data);
  return json.length <= DATA_LIMIT ? JSON.parse(json) : null;
}

function validGrading(grading) {
  if (grading === undefined) return true;
  if (grading?.kind === 'number') return Number.isFinite(grading.value);
  return grading?.kind === 'integers' && Array.isArray(grading.values) && grading.values.every(Number.isInteger);
}

// Student answers are NFKC-normalised and lowercased before grading (³ becomes 3), so units must be normalised the same way.
function normalGrading(grading) {
  return grading.units
    ? { ...grading, units: grading.units.map(unit => unit.normalize('NFKC').toLocaleLowerCase('und')) }
    : grading;
}

const failed = () => clarifyBlock(block(FAILED));

export function derivePack(pack, { text, priorContext, settings }) {
  try {
    const result = pack.derive({ text, data: savedData(priorContext?.pack), settings: { ...settings } });
    const data = savedData(result?.data);
    const context = data ? { context: { pack: data } } : {};
    if (result?.support === 'clarify' && isRow(result.ask)) return { ...clarifyBlock(block(result.ask)), ...context };
    const answer = result?.answer;
    if (result?.support !== 'supported' || !isRow(result.hint) || !Array.isArray(answer) ||
        answer.length < 1 || answer.length > 6 || !answer.every(isRow)) return failed();
    const [first, ...rest] = answer.map(row => block(row));
    return verifiedBlocks(block(result.hint), first, rest, {
      ...context, doNotRank: true,
      sources: [
        { id: pack.skillId + '.' + pack.id, title: pack.title[HANS], version: pack.version, origin: ORIGIN },
        ...(pack.references ?? []).map(({ title, version }, index) =>
          ({ id: `${pack.skillId}.${pack.id}.ref${index + 1}`, title, version, origin: '参考资料' })),
      ],
    });
  } catch {
    return failed();
  }
}

export function practicePack(pack, random, { settings }) {
  try {
    const item = pack.practice(random, { settings: { ...settings } });
    if (typeof item?.key !== 'string' || !/^[^:\s]{1,80}$/u.test(item.key) || !isRow(item.prompt) ||
        !isRow(item.hint) || !isRow(item.explanation) || typeof item.answer !== 'string' || !item.answer ||
        !validGrading(item.grading)) return null;
    return {
      key: item.key, answer: item.answer, ...(item.grading ? { grading: normalGrading(item.grading) } : {}),
      prompt: item.prompt[HANS], hint: item.hint[HANS], explanation: item.explanation[HANS],
      copy: { prompt: [...item.prompt], hint: [...item.hint], explanation: [...item.explanation] },
    };
  } catch {
    return null;
  }
}

/** Invalid packs are skipped and recorded without affecting other topics. */
export function createPackSet(list, skills) {
  const byKey = new Map();
  const rejected = [];
  const taken = new Set(Object.values(skills).flatMap(skill =>
    [...skill.topics.map(({ id }) => skill.id + ':' + id), skill.id + ':right-triangle']));
  for (const pack of list) {
    const reason = problemWith(pack, skills, taken);
    if (reason) {
      rejected.push({ id: pack?.id ?? null, reason });
      continue;
    }
    taken.add(pack.skillId + ':' + pack.id);
    byKey.set(pack.skillId + ':' + pack.id, pack);
  }
  const all = [...byKey.values()];
  return Object.freeze({
    rejected: Object.freeze(rejected),
    get: (skillId, topicId) => byKey.get(skillId + ':' + topicId) ?? null,
    topics: skillId => all.filter(pack => pack.skillId === skillId).map(pack => Object.freeze({
      id: pack.id, title: pack.title[HANS], description: pack.description[HANS], starter: pack.starter,
    })),
    detect(skillId, text) {
      return all.find(pack => {
        if (pack.skillId !== skillId) return false;
        try {
          return pack.detect(text) === true;
        } catch {
          return false;
        }
      })?.id ?? null;
    },
  });
}
