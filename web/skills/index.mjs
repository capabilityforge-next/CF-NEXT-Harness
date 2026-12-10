import { isShortWhy, normalizeText, parseNumber, seeded, supported, unsupported } from './common.mjs';
import { math, detectMath, deriveMath, practiceMath, mathScopeIssue } from './math.mjs';
import { physics, detectPhysics, derivePhysics, practicePhysics } from './physics.mjs';
import { chemistry, detectChemistry, deriveChemistry, practiceChemistry } from './chemistry.mjs';
import { science, detectScience, deriveScience, practiceScience } from './science.mjs';
import { english, detectEnglish, deriveEnglish, practiceEnglish } from './english.mjs';
import { japanese, detectJapanese, deriveJapanese, practiceJapanese } from './japanese.mjs';
import { triangleTopic } from './right-triangle.mjs';
import { hasMultipleProblemHeadings, PICK_ONE_PROBLEM } from './problem-scope.mjs';
import { solveNotice } from './notice-facts.mjs';
import { intervalPractice, solveInterval } from './affine-interval.mjs';
import { createPackSet, derivePack, practicePack } from '../packs/adapter.mjs';
import { PACKS } from '../packs/registry.mjs';

const builtIn = { math, physics, chemistry, science, english, japanese };
export const packs = createPackSet(PACKS, builtIn);

// Pack topics come after built-in ones, so the default topic topics[0] is unchanged.
export const SKILLS = Object.freeze(Object.fromEntries(Object.entries(builtIn).map(([id, entry]) => {
  const added = packs.topics(id);
  return [id, added.length ? Object.freeze({ ...entry, topics: Object.freeze([...entry.topics, ...added]) }) : entry];
})));

const handlers = {
  math: { detect: detectMath, derive: deriveMath, practice: practiceMath },
  physics: { detect: detectPhysics, derive: derivePhysics, practice: practicePhysics },
  chemistry: { detect: detectChemistry, derive: deriveChemistry, practice: practiceChemistry },
  science: { detect: detectScience, derive: deriveScience, practice: practiceScience },
  english: { detect: detectEnglish, derive: deriveEnglish, practice: practiceEnglish },
  japanese: { detect: detectJapanese, derive: deriveJapanese, practice: practiceJapanese },
};

const explainTurn = /^(?:请\s*)?(?:展开(?:讲解)?|看(?:完整)?讲解|讲解|继续(?:讲解|说)?|解释(?:一下)?|讲一下|为什么(?:呢)?|这(?:一)?步(?:是)?为什么|这(?:一)?步怎么(?:来|算)的|能(?:说|讲)简单一点吗|再(?:说|讲)(?:一次|简单一点)|show (?:the )?(?:solution|explanation)|explain)[?？。.!！\s]*$/iu;
const simpleTurn = /简单一点|simpler/u;
const sceneFollowUps = {
  math: { linear: '解释这张图的一次函数', proportion: '解释图里的正比例关系', intersection: '解释这一组直线的交点' },
  physics: { motion: '解释这个匀速运动的位置', velocity: '解释位置图上的速度', distance: '解释这里的位移和路程' },
  chemistry: { balance: '数一数当前原子，检查配平' },
  science: { evidence: '这组数据提供了什么证据？', genetics: '解释豌豆花色概率' },
};

const practiceHints = {
  math: {
    linear: '比较两点的横、纵坐标变化。问自己题目要的是哪个量除以哪个量。',
    proportion: '先找单份的价格，再想总价是否还有额外的固定费用。',
    intersection: '在同一个时刻令两种水量的表达式相等，比较两边的初始量和变化率。',
    'right-triangle': '分别平方两条直角边并相加，再找平方等于这个和的正数。',
  },
  physics: {
    motion: '找出起点，写下运动方向。算出的位移要与起点合起来。',
    velocity: '比较两个时刻的位置差和时间差。按同一顺序相减以保留方向。',
    distance: '路程表示长度。把方向和单位时间经过的长度分开想。',
  },
  chemistry: {
    balance: '从一类原子开始，核对左右两边的计数。调整数字后检查另一类原子是否也守恒。',
    'atom-count': '先只看一个粒子的下标，再考虑这样的粒子有几份。',
  },
  science: {
    evidence: '找出图表给出的观察值。再问哪些选项为现象加了题面未给的原因。',
    variables: '从每种设计中找出改变的条件，比较还有谁也跟着变了。',
    genetics: '每个亲本各传下一份，画四格标出组合。看题目问的是哪一种花色。',
  },
  english: {
    reading: '先圈出问题问的是时间、地点还是原因，再回原文找那类信息。',
    connectors: '给两个分句分别加上「原因」「结果」标签，再看空格后出现的是哪一类。',
    past: '看看句中是否已有 did，再决定该填动词原形还是过去式。',
  },
  japanese: {
    kana: '想想这个平假名属于哪一行。比较相似字形的笔画位置。',
    particles: '先找动词，再判断空格左边的名词是在说时间、地点、方式、对象还是归属。',
    reading: '圈出问句的关键词，在原句中找与动词有关的词组。',
  },
};

export function getSkill(id) {
  return Object.hasOwn(SKILLS, id) ? SKILLS[id] : null;
}

export function matchTopic(skillId, text) {
  if (!getSkill(skillId)) return null;
  const question = normalizeText(text).slice(0, 1600);
  return handlers[skillId].detect(question) ?? packs.detect(skillId, question);
}

export function questionScopeIssue(skillId, text) {
  const question = normalizeText(text);
  if (hasMultipleProblemHeadings(question)) return PICK_ONE_PROBLEM;
  return skillId === 'math' && !packs.detect(skillId, question) ? mathScopeIssue(question) : null;
}

export function findTopic(skill, topicId) {
  if (skill.id === 'math' && topicId === triangleTopic.id) return triangleTopic;
  return skill.topics.find((entry) => entry.id === topicId) ?? null;
}

function useContext(context, skillId, topicId) {
  return context?.skillId === skillId && context.topicId === topicId ? context : null;
}

export function deriveLesson({
  skillId, topicId, text, priorScene, priorContext, phase = 'explain', settings = {}, intent, structured,
} = {}) {
  const skill = getSkill(skillId);
  if (!skill || topicId && !findTopic(skill, topicId)) {
    return { ...unsupported(), topicId: null, title: '', clarification: '请选择一个已开启的学科和课题。' };
  }

  const question = normalizeText(text);
  const inferred = topicId ?? matchTopic(skillId, question) ?? priorContext?.topicId;
  const topic = findTopic(skill, inferred) ?? skill.topics[0];
  const last = useContext(priorContext, skillId, topic.id);
  const followUp = explainTurn.test(question) || isShortWhy(question);
  const withoutAnswer = ['hint', 'challenge', 'practice'].includes(phase);
  const base = { topicId: topic.id, title: topic.title };
  if (question.length > 1600) {
    return { ...base, support: 'clarify', facts: [], clarification: '请保留当前要讨论的一道题或一段短材料，再继续。' };
  }
  const scopeIssue = questionScopeIssue(skillId, question);
  if (scopeIssue) return { ...base, support: 'clarify', facts: [], clarification: scopeIssue };
  if (followUp && !last && !priorScene && !intent) {
    return { ...base, support: 'clarify', facts: [], clarification: '请先给出要解释的题面，或选择一个课题开始。' };
  }

  let effective = question || topic.starter;
  if (followUp && !intent) {
    const current = priorScene && last?.presentation !== 'hint' && sceneFollowUps[skillId]?.[topic.id];
    effective = current || last?.question || topic.starter;
  }
  const currentSettings = simpleTurn.test(question) ? { ...settings, grade: 7, practiceScaffold: 'support' } : settings;
  const pack = packs.get(skillId, topic.id);
  const lesson = pack ? derivePack(pack, { text: normalizeText(effective), priorContext: last, settings: currentSettings })
    : structured?.kind === 'notice' ? solveNotice(structured, last)
    : structured?.kind === 'interval' ? solveInterval(structured) : handlers[skillId].derive({
    topicId: topic.id, text: normalizeText(effective), settings: currentSettings,
    priorContext: last, priorScene, phase, intent,
  });
  if (lesson.support !== 'supported') return { ...base, ...lesson };
  const context = {
    ...(withoutAnswer && structured?.updated ? last : lesson.context), skillId, topicId: topic.id,
    question: followUp ? last?.question ?? effective : effective,
    presentation: withoutAnswer ? 'hint' : 'explain',
  };
  if (withoutAnswer) {
    return { ...base, ...supported({ hint: lesson.hint, sources: lesson.sources, context,
      ...(lesson.coaching ? { coaching: true } : {}),
      ...(lesson.doNotRank ? { doNotRank: true } : {}),
      ...(lesson.requestCoverage ? { requestCoverage: true } : {}),
      ...(lesson.balanceTrialKey ? { balanceTrialKey: lesson.balanceTrialKey } : {}),
      ...(lesson.exampleMaterial ? { exampleMaterial: true } : {}),
      ...(lesson.particleStudy ? { particleStudy: lesson.particleStudy } : {}),
      ...(lesson.studyBlocks ? { studyBlocks: lesson.studyBlocks } : {}) }) };
  }
  return { ...base, ...lesson, context };
}

export function createPractice({
  skillId, topicId, seed, attempt = 0, settings = {}, priorContext, excludedIds = [],
} = {}) {
  const skill = getSkill(skillId);
  if (!skill) return null;
  const topic = topicId ? findTopic(skill, topicId) : skill.topics[0];
  if (!topic) return null;
  const last = useContext(priorContext, skillId, topic.id);
  const excluded = new Set(excludedIds);
  const random = seeded([skillId, topic.id, seed, attempt].join('/'));
  const pack = packs.get(skillId, topic.id);
  for (let retry = 0; retry < 256; retry += 1) {
    const generated = pack ? practicePack(pack, random, { settings })
      : skillId === 'math' && topic.id === 'linear' && last?.intervalTransfer
      ? intervalPractice(random) : handlers[skillId].practice(topic.id, random, { settings, priorContext: last });
    if (!generated) return null;
    const { key, ...exercise } = generated;
    const id = [skillId, topic.id, key].join(':');
    if (!excluded.has(id)) return { id, skillId, topicId: topic.id, ...exercise, hint: exercise.hint ?? practiceHints[skillId]?.[topic.id] };
  }
  return null;
}

function normalAnswer(value) {
  return normalizeText(typeof value === 'number' ? String(value) : value)
    .normalize('NFKC').toLocaleLowerCase('und').replace(/[\s\u3000]+/gu, ' ').replace(/[.、。!?]+$/u, '').trim();
}

function checkNumber(value, grading) {
  const answer = value.replace(/^(?:[txysv]|答案)\s*=\s*/u, '');
  const enteredUnit = grading.units?.find((unit) => answer.endsWith(unit));
  const sanitized = enteredUnit ? answer.slice(0, -enteredUnit.length).trim() : answer;
  const asPercent = grading.percent && sanitized.endsWith('%');
  const numeric = parseNumber(asPercent ? sanitized.slice(0, -1).trim() : sanitized);
  if (numeric === undefined) return false;
  const computed = asPercent ? numeric / 100 : numeric;
  return Math.abs(computed - grading.value) <= 1e-9 * Math.max(1, Math.abs(grading.value));
}

export function gradePractice(exercise, answer) {
  const candidate = normalAnswer(answer);
  if (!exercise || !candidate) return { correct: false, feedback: '先提交你的独立答案。' };
  const { grading } = exercise;
  let correct = candidate === normalAnswer(exercise.answer);
  if (grading?.kind === 'number') correct = checkNumber(candidate, grading);
  if (grading?.kind === 'integers') {
    const parts = candidate.split(/[\s,、，;；]+/u);
    correct = parts.length === grading.values.length
      && parts.every((part, index) => /^[1-9]\d*$/u.test(part) && Number(part) === grading.values[index]);
  }
  return {
    correct,
    feedback: correct ? '正确。' + exercise.explanation : '这次的答案与题目条件不符。可以重读条件，再提交一次。',
  };
}
