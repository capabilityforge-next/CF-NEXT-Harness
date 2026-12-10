import { SKILLS, getSkill, findTopic } from '../skills/index.mjs';
import { validateScene } from '../scene/schema.mjs';
import { validateTeachingSteps } from '../scene/teaching-steps.mjs';
import { checkedHypotenusePrint } from '../ocr/triangle-review.mjs';
import { JAPANESE_PLACE_CONFIRMATION, SOURCE_MANUAL_EXAMPLE } from '../skills/japanese-image-particles.mjs';
import { plainObject, textValue } from './provider.mjs';

export const STORAGE_KEY = 'cfnext.harness.v1';
const AGES = ['unknown', 'child', 'teen', 'adult'];
const GOALS = ['', 'general', 'reading', 'school', 'exam', 'travel', 'work', 'conversation', 'grammar', 'other'];
const LANGUAGE_LEVELS = {
  english: ['', 'beginner', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'],
  japanese: ['', 'beginner', 'N5', 'N4', 'N3', 'N2', 'N1'],
};
const skills = Object.values(SKILLS);
let nextId = 0;

export function makeId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${++nextId}`;
}

export function topicFor(skillId, topicId) {
  const skill = getSkill(skillId);
  return skill ? findTopic(skill, topicId) : null;
}

export function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function normalizeProfile(skillId, patch) {
  const values = plainObject(patch) ? patch : {};
  const ageBand = AGES.includes(values.ageBand) ? values.ageBand : 'unknown';
  const goal = GOALS.includes(values.goal) ? values.goal : '';
  const levels = LANGUAGE_LEVELS[skillId];
  if (levels) {
    return { level: levels.includes(values.level) ? values.level : '', goal, ageBand };
  }
  const course = values.course === 'england-ks3' ? values.course : '';
  const grade = typeof values.grade === 'string' && /^\d{1,2}$/u.test(values.grade) ? Number(values.grade) : values.grade;
  const validGrade = Number.isInteger(grade) && grade >= 1 && grade <= 13;
  return { course, grade: validGrade ? grade : null, goal, ageBand };
}

function emptyData() {
  return {
    sessions: [],
    activeId: null,
    skillId: 'math',
    profiles: Object.fromEntries(skills.map(({ id }) => [id, normalizeProfile(id)])),
    practiceEvidence: [],
  };
}

function validSession(session) {
  return plainObject(session) && typeof session.id === 'string' && getSkill(session.skillId) &&
    typeof session.title === 'string' && Array.isArray(session.messages) &&
    Number.isFinite(session.updatedAt) && ['hint', 'explain', 'followup', null].includes(session.stage);
}

function restoreSession(session) {
  const skill = getSkill(session.skillId);
  const scene = validateScene(session.scene);
  const messages = session.messages
    .filter((entry) => plainObject(entry) && typeof entry.id === 'string' &&
      typeof entry.text === 'string' && ['user', 'assistant'].includes(entry.role))
    .map((entry) => {
      const { selectionPending, ...message } = entry;
      if (message.particleStudy?.relation === 'source-replacement' && message.action !== JAPANESE_PLACE_CONFIRMATION) {
        delete message.particleStudy;
        delete message.evidence;
        return { ...message, source: 'clarification', text: SOURCE_MANUAL_EXAMPLE };
      }
      if (message.role !== 'assistant' || message.onlineReceipt !== 'unconfirmed' || message.onlineFocus) delete message.onlineReceipt;
      if (selectionPending === true && message.role === 'assistant') message.fallback = 'interrupted';
      return message;
    });
  const anchors = messages.filter((entry) => entry.role === 'assistant' && entry.active !== false &&
    entry.phase !== 'hint' && entry.source !== 'clarification');
  const anchor = anchors.find((entry) => entry.id === session.sceneMessageId) ?? anchors.at(-1);
  const compatibleScene = scene && skill.sceneKinds.includes(scene.kind) ? scene : null;
  const triangle = skill.id === 'math' ? validateScene(session.problem?.triangle) : null;
  const problem = session.problem ? { ...session.problem } : null;
  if (problem && triangle?.kind === 'triangle' && problem.origin === 'image' && problem.confirmed === true) problem.triangle = triangle;
  else if (problem) delete problem.triangle;
  if (problem && (!problem.triangle || problem.diagramSource !== 'student-checked')) delete problem.diagramSource;
  if (problem?.hypotenusePrint) {
    const print = checkedHypotenusePrint(problem.triangle, problem.hypotenusePrint.reading);
    if (print && print.side === problem.hypotenusePrint.side) problem.hypotenusePrint = print;
    else delete problem.hypotenusePrint;
  }
  const plan = validateTeachingSteps(session.teachingSteps);
  return {
    ...session,
    messages,
    problem,
    topicId: topicFor(session.skillId, session.topicId)?.id ?? null,
    scene: compatibleScene,
    sceneMessageId: compatibleScene ? anchor?.id ?? null : null,
    teachingSteps: plan && anchors.some(({ id }) => id === plan.id) ? plan : null,
  };
}

function validRecord(entry, sessions) {
  return plainObject(entry) && typeof entry.exerciseId === 'string' &&
    sessions.some(({ id, skillId }) => id === entry.sessionId && skillId === entry.skillId) &&
    topicFor(entry.skillId, entry.topicId) && typeof entry.correct === 'boolean' &&
    typeof entry.independent === 'boolean' && Number.isFinite(entry.at);
}

export function readData(storage) {
  const data = emptyData();
  let snapshot;
  try {
    snapshot = storage?.getItem(STORAGE_KEY);
    if (snapshot === null || snapshot === undefined) return { data, error: null, snapshot };
    const value = JSON.parse(snapshot);
    if (!plainObject(value) || value.version !== 1) throw new Error('Unsupported state version');

    for (const { id } of skills) data.profiles[id] = normalizeProfile(id, value.profiles?.[id]);
    if (Array.isArray(value.sessions)) {
      data.sessions = value.sessions.filter(validSession).map(restoreSession);
    }
    if (Array.isArray(value.practiceEvidence)) {
      data.practiceEvidence = value.practiceEvidence.filter((entry) => validRecord(entry, data.sessions));
    }
    const active = data.sessions.find(({ id }) => id === value.activeId);
    const skill = getSkill(value.skillId);
    data.activeId = active?.id ?? null;
    data.skillId = active?.skillId ?? skill?.id ?? data.skillId;
    return { data, error: null, snapshot };
  } catch {
    return { data, error: '本机保存的学习记录暂时无法读取。', snapshot };
  }
}

export function writeData(storage, data) {
  try {
    if (!storage) return null;
    const snapshot = JSON.stringify({ version: 1, ...data });
    storage.setItem(STORAGE_KEY, snapshot);
    return snapshot;
  } catch {
    return null;
  }
}

export function storageMatches(storage, snapshot) {
  try {
    return snapshot === undefined || storage?.getItem(STORAGE_KEY) === snapshot;
  } catch {
    return false;
  }
}

export function removeData(storage) {
  try {
    if (!storage) return false;
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function makeSession(skillId, topicId) {
  const topic = topicFor(skillId, topicId);
  return {
    id: makeId(), skillId,
    topicId: topic?.id ?? null,
    title: topic?.title ?? '新学习',
    messages: [],
    scene: null,
    sceneVersion: 0,
    sceneMessageId: null,
    teachingSteps: null,
    exercise: null,
    problem: null,
    problemVersion: 0,
    lastQuestion: null,
    stage: null,
    context: null,
    updatedAt: Date.now(),
  };
}

export function publicSession(session) {
  const { practice, ...safeExercise } = session.exercise ?? {};
  const { context, ...visible } = session;
  const exercise = session.exercise ? safeExercise : null;
  if (exercise?.status === 'retry' && practice?.hint) exercise.hint = practice.hint;
  return { ...visible, exercise };
}

export function masteryFrom(records) {
  const mastery = {};
  for (const entry of records) {
    const byTopic = mastery[entry.skillId] ??= {};
    const totals = byTopic[entry.topicId] ??= {
      independent: 0, correct: 0, assisted: 0, lastPracticeAt: 0,
    };
    if (entry.independent) {
      totals.independent += 1;
      totals.correct += Number(entry.correct);
    } else {
      totals.assisted += Number(entry.correct);
    }
    totals.lastPracticeAt = Math.max(totals.lastPracticeAt, entry.at);
  }
  return mastery;
}
