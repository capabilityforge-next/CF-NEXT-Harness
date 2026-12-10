import { coverageLabel } from './core/turn-coverage.mjs';
import { createHarness } from './core/harness.mjs';
import { japaneseOriginalMaterial } from './skills/japanese-supplied.mjs';
import { confirmedJapaneseSource } from './core/study-followup.mjs';
import { topicFor } from './core/state.mjs';
import { openLearningStorage, VIEW_KEY } from './durable-storage.mjs';
import { createOnlineFocusClient } from './engine/online-provider.mjs';
import { combineModelProviders, createModelSessionClient } from './engine/model-session-client.mjs';
import { bindModelSetup } from './model-setup.mjs';
import { coreText, getLocale, getLocaleInfo, LOCALES, setLocale, t, translateDocument, ui } from './i18n/index.mjs';
import { learningCoverage, learningEvidence, learningExercise, learningTopic, learningTurn } from './i18n/learning.mjs';
import { onlineCopy } from './i18n/online.mjs';
import { teachingStepText } from './i18n/teaching-steps.mjs';
import { worksheetCopy } from './i18n/worksheet.mjs';
import { journeyCopy } from './i18n/journey.mjs';
import { geometryCopy, triangleValues } from './i18n/geometry.mjs';
import * as imageIntake from './ocr/index.mjs';
import { refersToDiagram } from './ocr/figure-cues.mjs';
import { figureBelongsToCrop, questionsInCrop } from './ocr/page-layout.mjs';
import {
  checkedHypotenusePrint, matchesTriangleProblem, normalizePointLabel, studentTriangleProposal,
  trianglePointReview, triangleProposal, TRIANGLE_CONFLICT,
} from './ocr/triangle-review.mjs';
import { bindOnlineFocus } from './online-ui.mjs';
import { setPwaLocale, startPwa } from './pwa.mjs';
import { createSceneView } from './scene/index.mjs';
import { createTeachingSteps } from './scene/teaching-steps.mjs';
import { questionScopeIssue, SKILLS } from './skills/index.mjs';
import { confirmedJapaneseText, JAPANESE_PLACE_CONFIRMATION, japanesePlaceExampleOptions } from './skills/japanese-image-particles.mjs';
import { PICK_ONE_PROBLEM } from './skills/problem-scope.mjs';
import { CHOOSE_INTERSECTION } from './skills/math.mjs';
import { exampleControlKeys, exampleInteraction, isWorkedExample, recommendedExample } from './study-examples.mjs';

const byId = (id) => document.getElementById(id);
const skills = Object.values(SKILLS);
const skillOf = (id) => skills.find((skill) => skill.id === id) ?? skills[0];
const subjectName = (id) => t('subject.' + id);
const journey = (key, values) => journeyCopy(key, getLocale(), values);
const svgNamespace = 'http://www.w3.org/2000/svg';

const icons = {
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  book: 'M4 5h6a2 2 0 0 1 2 2v13a3 3 0 0 0-3-2H4zM20 5h-6a2 2 0 0 0-2 2v13a3 3 0 0 1 3-2h5z',
  camera: 'M5 7h3l1.5-2h5L16 7h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Zm7 3a3 3 0 1 0 .01 0Z',
  close: 'm6 6 12 12M18 6 6 18',
  device: 'M8 4h8a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm3 13h2',
  edit: 'm5 15-1 5 5-1L20 8l-4-4zM14 6l4 4',
  globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3a15 15 0 0 1 0 18m0-18a15 15 0 0 0 0 18',
  history: 'M3 12a9 9 0 1 0 2.63-6.37L3 8m0-5v5h5m4-1v5l3 2',
  image: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm-2 11 5-5 3 3 3-2 7 5M16 9h.01',
  plus: 'M12 5v14M5 12h14',
  practice: 'M5 4h14v16H5zM8 13l2 2 5-5',
  settings: 'M4 7h16M4 17h16M8 7v.01M16 17v.01M8 4v6m8 4v6',
};

function svgNode(tag, attributes = {}) {
  const node = document.createElementNS(svgNamespace, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
}

function icon(name) {
  const node = svgNode('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false', fill: 'none' });
  node.append(svgNode('path', { d: icons[name], stroke: 'currentColor', 'stroke-width': 1.65, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  return node;
}

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
}

function setText(node, value) {
  if (node.textContent !== value) node.textContent = value;
}

function button(text, className = 'quiet') {
  const node = element('button', className, text);
  node.type = 'button';
  return node;
}

const subjectSymbols = { math: 'ƒ', physics: '↦', chemistry: '∴', science: '◇', english: 'Aa', japanese: 'あ' };

const unsentKey = 'cfnext.tab-unsent.v1';
const studySaveReceipt = byId('study-save-receipt');
let unsent = null;
let studyProblem = null;
let pwaStatus = null;
try {
  const draft = JSON.parse(sessionStorage.getItem(unsentKey) ?? 'null');
  if (typeof draft?.text === 'string' && draft.text.trim() && draft.text.length <= 1600) unsent = draft;
} catch {}

const storage = await openLearningStorage((status, detail) => {
  document.documentElement.dataset.studyStorage = status;
  renderStudyReceipt();
  renderDevice();
  if (detail) {
    studyProblem = status;
    recoverUnsent(detail);
    renderStudyStorage();
  }
});
const modelSession = createModelSessionClient();
const onlineProvider = combineModelProviders(modelSession, createOnlineFocusClient());
const harness = createHarness({ storage, onlineProvider });
const onlineFocus = bindOnlineFocus(harness, onlineProvider);
const modelSetup = bindModelSetup(modelSession, storage, onlineFocus.refresh);
const wide = matchMedia('(min-width: 1050px)');
const composer = byId('composer');
const question = byId('question');
const scenePanel = byId('visual-panel');
const settings = byId('settings-dialog');
const historyDialog = byId('history-dialog');
const imageDialog = byId('image-dialog');
const routeDialog = byId('route-dialog');
const confirmDialog = byId('confirm-dialog');
const exerciseForm = byId('exercise-form');
let state = harness.getState();
let showHome = true;
let lessonPositions = {};
let routeDraft = null;
try {
  const view = JSON.parse(storage.getItem(VIEW_KEY));
  showHome = view?.view !== 'study';
  if (view?.locale) setLocale(view.locale);
  const held = view?.routeDraft;
  if (held?.sessionId && held.sessionId === state.activeId && held.skillId === state.skillId &&
      typeof held.text === 'string' && held.text.trim() && held.text.length <= 1600) {
    routeDraft = { sessionId: held.sessionId, skillId: held.skillId, text: held.text };
  }
  if (view?.positions && typeof view.positions === 'object' && !Array.isArray(view.positions)) lessonPositions = view.positions;
} catch {}
if (document.documentElement.dataset.studyStorage === 'recovered' && state.activeId) showHome = false;
let visibleSession = null;
let homeSkill = null;
let exerciseId = null;
let exerciseLocale = null;
let sceneKey = null;
let visualView = 'live';
let teachingAnchor = null;
let visualChoices = { live: false, steps: false };
let routeKey = null;
let historyKey = null;
let confirmation = null;
let installStatus = null;
const retainedCrops = new Map();
const maxRetainedCrops = 4;
let printFormCrop = null;
let printFeedback = null;
function rememberUnsent(draft) {
  unsent = draft;
  try {
    if (draft) sessionStorage.setItem(unsentKey, JSON.stringify(draft));
    else sessionStorage.removeItem(unsentKey);
  } catch {}
}

function recoverUnsent(detail, retainExisting = false) {
  try {
    const attempted = JSON.parse(detail.attempted ?? 'null');
    const baseline = JSON.parse(detail.base ?? 'null');
    const session = attempted?.sessions.find(({ id }) => id === attempted.activeId);
    const previous = new Set(baseline?.sessions.find(({ id }) => id === session?.id)?.messages.map(({ id }) => id));
    const request = session?.messages.findLast(item => item.role === 'user' && item.text && !item.action &&
      !item.exampleControl && ['text', 'image'].includes(item.input) && !previous.has(item.id));
    const next = request ? { text: request.text, session: session.id, input: request.input }
      : question.value.trim() ? { text: question.value.trim(), session: state.activeId, input: 'text' } : null;
    if (!next) return false;
    if (retainExisting && unsent) return next.text === unsent.text && next.session === unsent.session && next.input === unsent.input;
    rememberUnsent(next);
    return true;
  } catch { return false; }
}

function renderStudyReceipt() {
  const receipt = studySaveReceipt;
  const status = document.documentElement.dataset.studyStorage;
  const label = status === 'checkpoint' ? 'saveRecoverable' : status === 'saving' ? 'savingProgress'
    : status === 'recovered' ? 'saveRecovered' : status === 'saved' ? 'saveCurrent' : null;
  // Fallback browser storage may be ready before the first save.
  const browserSaved = status === 'browser' && receipt.dataset.touched === 'true';
  receipt.hidden = !label && !browserSaved;
  if (receipt.hidden) return;
  if (status !== 'recovered') receipt.dataset.touched = 'true';
  setText(receipt, journey(label ?? 'saveCurrent'));
}

const interruptedStudy = storage.interruptedStudy();
let fromInterrupted = interruptedStudy ? recoverUnsent(interruptedStudy, true) : false;

function renderStudyStorage() {
  const panel = byId('study-storage-notice');
  panel.hidden = !studyProblem && !unsent;
  if (panel.hidden) return;
  setText(byId('study-storage-message'), journey(studyProblem === 'conflict' ? 'savedElsewhere'
    : studyProblem ? 'saveNeedsReview' : unsent.input === 'image' ? 'reviewUnsavedPhoto' : 'reviewUnsaved'));
  byId('study-storage-draft-label').hidden = !unsent;
  byId('study-storage-draft').value = unsent?.text ?? '';
  byId('study-storage-reload').hidden = !studyProblem;
  byId('study-storage-restore').hidden = Boolean(studyProblem || !unsent || unsent.input === 'image' || unsent.session !== state.activeId);
  byId('study-storage-dismiss').hidden = Boolean(studyProblem || !unsent);
}

byId('study-storage-reload').addEventListener('click', () => location.reload());
byId('study-storage-restore').addEventListener('click', () => {
  if (studyProblem || !unsent || unsent.session !== state.activeId || unsent.input !== 'text') return;
  resetQuestion(unsent.text);
  if (fromInterrupted) storage.discardInterruptedStudy();
  fromInterrupted = false;
  rememberUnsent(null);
  renderStudyStorage();
  question.focus();
});
byId('study-storage-dismiss').addEventListener('click', () => {
  if (fromInterrupted) storage.discardInterruptedStudy();
  fromInterrupted = false;
  rememberUnsent(null);
  renderStudyStorage();
});
function describeOcrLanguage() {
  const option = byId('ocr-language').selectedOptions[0];
  setText(byId('ocr-language-description'), journey('ocrLanguageChoice', {
    reading: option?.textContent ?? '', interface: getLocaleInfo().label,
  }));
}
const messageNodes = new Map();
const messagePresentation = new WeakMap();

function displayTitle(session, skill = skillOf(session.skillId)) {
  const topic = topicFor(skill.id, session.topicId);
  return session.title === topic?.title
    ? learningTopic(skill, topic, getLocale()).title
    : session.title === '新学习' ? ui('新学习') : session.title;
}

function persistView() {
  try {
    storage.setItem(VIEW_KEY, JSON.stringify({
      view: showHome ? 'home' : 'study', positions: lessonPositions, locale: getLocale(),
      ...(routeDraft ? { routeDraft } : {}),
    }));
  } catch {}
}

function keepView(isHome) {
  showHome = isHome;
  persistView();
}

function rememberPosition(step, progress = 1) {
  const session = activeSession();
  const plan = session?.teachingSteps;
  if (showHome || !plan || plan.id !== teachingAnchor || !Number.isSafeInteger(step)) return;
  lessonPositions = Object.fromEntries(Object.entries(lessonPositions)
    .filter(([id]) => id !== session.id && state.sessions.some((item) => item.id === id)).slice(-19));
  lessonPositions[session.id] = { planId: plan.id, step, view: visualView, progress: Number(progress.toFixed(3)) };
  persistView();
}

function activeSession() {
  return state.sessions.find((session) => session.id === state.activeId);
}

const sceneView = createSceneView(byId('scene'), {
  translate: t,
  onChange(scene) {
    const active = activeSession();
    if (!showHome && active?.scene) harness.updateScene(scene, active.sceneVersion);
  },
});
const teachingPlayer = createTeachingSteps(byId('teaching-player'), { locale: getLocale(), onPosition: rememberPosition });

function orderedSessions() {
  return [...state.sessions].sort((a, b) => b.updatedAt - a.updatedAt)
    .filter(({ messages, exercise, topicId, scene }) => messages.length || exercise || topicId || scene);
}

function announce(text) {
  setText(byId('announce'), text);
}

function setNotice(text = '') {
  const notice = byId('global-notice');
  setText(notice, text);
  notice.hidden = !text;
}

function safeAction(operation) {
  Promise.resolve().then(operation).catch(() => {
    setNotice(ui('这一步未完成。请再试一次，或从本学科的课题开始。'));
  });
}

function beginFresh() {
  keepView(false);
  resetQuestion();
  harness.newSession(state.skillId);
  window.scrollTo(0, 0);
}

function openSaved(id) {
  const selected = state.sessions.find((session) => session.id === id);
  if (!selected) return;
  keepView(false);
  resetQuestion();
  harness.openSession(id);
  render(harness.getState());
  if (historyDialog.open) historyDialog.close();
  resumeLesson(selected);
}

function resumeLesson(session, { focus = true } = {}) {
  if (!session?.exercise) {
    const place = lessonPositions[session?.id];
    const resumeSteps = Boolean(place?.planId === session?.teachingSteps?.id && place?.view === 'steps' && visualChoices.steps);
    const anchor = byId(resumeSteps ? 'visual-steps' : 'study-title');
    if (resumeSteps) byId('visual-panel').scrollIntoView({ block: 'start' });
    else window.scrollTo(0, 0);
    if (focus) anchor.focus({ preventScroll: true });
    return;
  }
  const anchor = byId(session.exercise.status === 'correct' ? 'practice-complete-title' : 'exercise-title');
  anchor.scrollIntoView({ block: 'center' });
  if (focus) anchor.focus({ preventScroll: true });
}

function returnHome({ focus = false } = {}) {
  if (!showHome) resetQuestion();
  keepView(true);
  render(harness.getState());
  window.scrollTo(0, 0);
  if (focus) byId('home-heading').focus({ preventScroll: true });
}

const nav = byId('subjects');
for (const skill of skills) {
  const tab = button('', 'subject');
  tab.dataset.subject = skill.id;
  const glyph = element('span', 'subject-symbol', subjectSymbols[skill.id]);
  glyph.setAttribute('aria-hidden', 'true');
  tab.append(glyph, element('span', 'subject-label', subjectName(skill.id)));
  tab.addEventListener('click', () => {
    if (state.skillId === skill.id) return;
    keepView(true);
    resetQuestion();
    harness.setSkill(skill.id);
  });
  nav.append(tab);
}

function launchTopic(id) {
  safeAction(async () => {
    keepView(false);
    resetQuestion();
    const opening = harness.openTopic(id);
    render(harness.getState());
    window.scrollTo(0, 0);
    byId('study-title').focus({ preventScroll: true });
    await opening;
  });
}

function mostRecentLesson() {
  return orderedSessions().find(({ messages, exercise, scene }) => messages.length || exercise || scene);
}

function renderHome(skill) {
  const locale = getLocale();
  const profile = state.profiles[skill.id];
  const exampleTopic = recommendedExample(skill, profile);
  const homeKey = skill.id + ':' + locale + ':' + exampleTopic.id;
  if (homeSkill !== homeKey) {
    const name = subjectName(skill.id);
    setText(byId('welcome-subject'), ui('正在学习 · {skill}', { skill: name }));
    byId('home-example').dataset.subject = skill.id;
    setText(byId('topics-heading'), ui('{skill}课题', { skill: name }));
    setText(byId('coverage'), learningCoverage(skill, locale));
    byId('topic-list').replaceChildren(...skill.topics.map((topic) => {
      const display = learningTopic(skill, topic, locale);
      const card = button('', 'topic-card');
      card.dataset.topic = topic.id;
      const arrow = icon('arrow');
      arrow.classList.add('card-arrow');
      card.append(element('span', 'topic-title', display.title), arrow, element('span', 'topic-description', display.description));
      card.addEventListener('click', () => launchTopic(topic.id));
      return card;
    }));
    const example = button('', 'example-choice');
    const display = learningTopic(skill, exampleTopic, locale);
    const info = element('span', 'example-info');
    info.append(element('span', 'example-label', journey('tryExample')),
      element('strong', 'example-title', display.title));
    const symbol = element('span', 'example-symbol', subjectSymbols[skill.id]);
    symbol.setAttribute('aria-hidden', 'true');
    example.append(symbol, info, icon('arrow'));
    example.addEventListener('click', () => launchTopic(exampleTopic.id));
    byId('home-example').replaceChildren(example);
    homeSkill = homeKey;
  }

  const age = { child: '儿童', teen: '青少年', adult: '成人' }[profile?.ageBand];
  const level = profile?.grade ? t('gradeNumber', { grade: profile.grade }) :
    profile?.level === 'beginner' ? ui('零基础') : profile?.level;
  const selected = [level, age && ui(age)].filter(Boolean).join(' · ');
  setText(byId('profile-shortcut-label'), selected || journey('chooseLevel'));
  byId('profile-shortcut').setAttribute('aria-label', [journey('chooseLevel'), selected].filter(Boolean).join(' · '));
  const recent = mostRecentLesson();
  const list = byId('resume-list');
  list.hidden = !recent;
  if (recent) {
    byId('continue-start').dataset.session = recent.id;
    const point = recent.exercise?.status === 'correct' ? '已完成练习' : recent.exercise ?
      '继续练习' : recent.stage === 'hint' ? '已看提示' : '回到课题';
    setText(byId('resume-title'), displayTitle(recent));
    const place = lessonPositions[recent.id];
    const atStep = !recent.exercise && place?.planId === recent.teachingSteps?.id && place?.view === 'steps';
    setText(byId('resume-context'), subjectName(recent.skillId) + ' · ' +
      (atStep ? journey('resumeAtStep', { step: place.step + 1 }) : ui(point)));
  }
}

function sourceLabel(message) {
  if (message.role === 'user') return exampleControlKeys.includes(message.exampleControl?.key)
    ? journey('exampleTurn') : ui(message.input === 'library' ? '课题' : '你的问题');
  const selection = message.onlineFocus;
  if (selection) {
    // Older records carry no label. Fall back to the stored provider id.
    const provider = typeof selection.label === 'string' && selection.label ? selection.label : String(selection.providerId ?? '');
    return onlineCopy(selection.mode === 'contract' ? 'appliedContract' : 'source', getLocale(), { provider });
  }
  if (message.source === 'clarification') return ui('需要核对');
  if (message.source === 'model') return ui('本地模型整理 · 已核资料');
  if (message.source === 'practice') return ui('练习反馈');
  if (message.phase === 'hint') return ui('先想一步 · 提示');
  const coverage = coverageLabel(message.coverage?.status, getLocale());
  if (coverage) return coverage;
  if (message.photoPrint) return geometryText('printConfirmed');
  return ui(message.source === 'verified' ? '本地核验' : '课题讲解');
}

function buildMessage(message) {
  const entry = element('article', 'thread-entry');
  entry.dataset.role = message.role;
  if (message.action === 'explain') entry.dataset.explainAction = '';
  entry.dataset.message = message.id;
  entry.tabIndex = -1;
  const labelRow = element('header', 'entry-labelling');
  labelRow.append(element('span', 'entry-label'), element('span', 'entry-extra'));
  const text = element('div', 'entry-text');
  text.dir = 'auto';
  entry.append(labelRow, text);
  return entry;
}

function refreshMessage(entry, message, session) {
  const locale = getLocale();
  const signature = JSON.stringify([locale, message.text, message.source, message.active, message.fallback, message.onlineFocus, message.coverage]);
  if (messagePresentation.get(entry) === signature) return;
  messagePresentation.set(entry, signature);
  entry.dataset.active = String(message.active !== false);
  entry.dataset.coverage = message.coverage?.status ?? '';
  setText(entry.querySelector('.entry-label'), sourceLabel(message));
  setText(entry.querySelector('.entry-extra'), message.active === false ? ui('已更正') : '');
  const text = entry.querySelector('.entry-text');
  if (message.role === 'user') {
    const reveal = message.action === 'explain' || (message.input === 'text' && message.phase === 'explain' && message.text === '展开讲解');
    text.removeAttribute('lang');
    if (session.skillId === 'japanese' && message.input === 'image' && message.text === confirmedJapaneseText(session.problem)) {
      text.lang = 'ja';
    }
    const change = message.exampleControl;
    const guided = exampleControlKeys.includes(change?.key) && Number.isFinite(change.target)
      ? journey(change.key, { value: new Intl.NumberFormat(locale).format(change.target) }) : null;
    if (message.action === JAPANESE_PLACE_CONFIRMATION) {
      const place = element('span', '', message.text);
      place.lang = 'ja';
      text.replaceChildren(journey('showJapanesePlaceExample') + ' ', place);
    } else {
      setText(text, guided ?? (reveal ? ui('展开讲解') : message.input === 'library' ? displayTitle(session) : message.text));
    }
  } else {
    const display = message.source === 'clarification' && !message.studyBlocks && !message.coverageNotes?.length
      ? coreText(message.text)
      : null;
    const value = display ?? message.text;
    const parts = (display === null ? learningTurn(message, locale)?.parts : null) ?? [{
      text: value, lang: value === message.text && /\p{Script=Han}/u.test(value) ? 'zh-Hans' : locale,
    }];
    const highlightsSource = message.evidence?.some(point => point.id.endsWith('.reading.notice-facts'));
    text.removeAttribute('lang');
    text.replaceChildren(...parts.map((part) => {
      const paragraph = element('p', '', part.runs?.length ? undefined : part.text);
      if (part.lang) paragraph.lang = part.lang;
      if (part.coverageStart) paragraph.dataset.coverageStart = '';
      for (const run of part.runs ?? []) {
        const inline = element(run.learnerData ? 'bdi' : 'span', highlightsSource && run.learnerData ? 'notice-evidence' : '', run.text);
        if (run.lang) inline.lang = run.lang;
        paragraph.append(inline);
      }
      return paragraph;
    }));
  }
  entry.querySelector('.entry-evidence')?.remove();
  if (message.evidence?.length) {
    const evidence = element('details', 'entry-evidence');
    const entries = element('ul');
    entries.append(...message.evidence.map((point) => {
      const display = learningEvidence(point, locale);
      const node = element('li', '', display.title);
      if (display.displayLocale) node.lang = display.displayLocale;
      return node;
    }));
    evidence.append(element('summary', '', ui('课包依据')), entries);
    entry.append(evidence);
  }
  entry.querySelector('.entry-fallback')?.remove();
  if (message.fallback && message.fallback !== 'mock') {
    entry.append(element('p', 'helper entry-fallback', t('noProviderSwitch')));
  }
}

function renderMessages(session) {
  const ids = new Set(session.messages.map(({ id }) => id));
  let newReply = null;
  for (const [id, item] of messageNodes) {
    if (ids.has(id)) continue;
    item.remove();
    messageNodes.delete(id);
  }
  const current = byId('current-turn');
  const archived = byId('past-turn-list');
  const lastQuestion = session.messages.findLastIndex(({ role }) => role === 'user');
  const cutoff = lastQuestion < 0 ? 0 : lastQuestion;
  const earlier = session.messages.slice(0, cutoff).filter(({ role }) => role === 'assistant').length;
  byId('past-turns').hidden = cutoff === 0;
  setText(byId('past-turn-heading'), t('earlierTurns', { count: earlier }));
  for (const [index, item] of session.messages.entries()) {
    let node = messageNodes.get(item.id);
    if (!node) {
      node = buildMessage(item);
      messageNodes.set(item.id, node);
      if (item.role === 'assistant') newReply = item;
    }
    const location = index < cutoff ? archived : current;
    if (node.parentNode !== location) location.append(node);
    refreshMessage(node, item, session);
  }
  const receiptAnchor = current.querySelector('[data-role="assistant"] .entry-labelling') ?? byId('study-language').parentElement;
  if (studySaveReceipt.parentElement !== receiptAnchor) receiptAnchor.append(studySaveReceipt);
  return newReply;
}

function placeScene() {
  const inStudy = byId('study').dataset.example === 'true';
  const destination = byId(wide.matches && !scenePanel.hidden ? 'scene-wide' : inStudy ? 'scene-first' : 'scene-narrow');
  if (scenePanel.parentNode !== destination) destination.append(scenePanel);
}

function showVisualView() {
  const { live, steps } = visualChoices;
  const showSteps = steps && (!live || visualView === 'steps');
  byId('visual-views').hidden = !(live && steps);
  byId('scene').hidden = !live || showSteps;
  byId('teaching-player').hidden = !showSteps;
  byId('visual-live').setAttribute('aria-pressed', String(live && !showSteps));
  byId('visual-steps').setAttribute('aria-pressed', String(showSteps));
  if (!showSteps) teachingPlayer.pause();
  else sceneView.pause();
}

for (const view of ['live', 'steps']) {
  byId('visual-' + view).addEventListener('click', () => {
    visualView = view;
    showVisualView();
    rememberPosition(teachingPlayer.position, teachingPlayer.progress);
  });
}

function renderScene(session) {
  const replies = session?.messages.filter(({ role }) => role === 'assistant') ?? [];
  const last = replies.at(-1);
  const lastRoute = last?.source === 'clarification' && session?.teachingSteps?.kind === 'route-distance';
  const plan = last?.id === session?.teachingSteps?.id || last?.geometry?.reference === 'original' || last?.diagramReference === 'earlier' || lastRoute
    ? session?.teachingSteps : null;
  const hasSteps = Boolean(plan && teachingPlayer.update(plan, last?.routeDenominator));
  if (!hasSteps) teachingPlayer.update(null);
  if (plan?.id !== teachingAnchor) {
    teachingAnchor = plan?.id ?? null;
    const saved = lessonPositions[session?.id];
    if (hasSteps && saved?.planId === teachingAnchor && teachingPlayer.restorePosition(saved.step, saved.progress ?? 1)) {
      visualView = saved.view === 'steps' ? 'steps' : 'live';
    } else if (plan?.kind === 'line' && session.scene) {
      // New readings start on the current line. The step view is available to compare with the older slope.
      visualView = 'live';
    }
  }
  visualChoices = { live: Boolean(session?.scene), steps: hasSteps };
  const owner = session?.sceneMessageId ?? replies.findLast(({ active, source, phase }) =>
    active !== false && source !== 'clarification' && phase !== 'hint')?.id;
  const turn = replies.findIndex(({ id }) => id === owner) + 1;
  const matches = last?.id === owner || (hasSteps && !session?.scene && !lastRoute);
  setText(byId('visual-reference'), matches || !turn ? t('latestDiagram') : t('earlierDiagram', { count: turn }));
  scenePanel.hidden = !visualChoices.live && !visualChoices.steps;
  const action = exampleInteraction(session);
  const guide = byId('visual-guide');
  guide.hidden = !action;
  if (action) {
    const next = byId('example-change');
    setText(next.querySelector('span'), journey(action.key, { value: new Intl.NumberFormat(getLocale()).format(action.target) }));
    next.disabled = Boolean(state.pending);
    setText(byId('visual-guide-copy'), journey('oneChange'));
  }
  placeScene();
  showVisualView();

  const nextKey = session ? session.id + ':' + session.sceneVersion : '';
  if (sceneKey === nextKey) return;
  sceneKey = nextKey;
  sceneView.update(session?.scene ?? null);
}

function focusCurrentReply() {
  const reply = byId('current-turn').querySelector('[data-role="assistant"]');
  if (!reply) return;
  reply.focus({ preventScroll: true });
  if (!wide.matches) reply.scrollIntoView({ block: 'start' });
}

function renderExercise(exercise, topicTitle) {
  byId('exercise-panel').hidden = !exercise;
  byId('practice-complete').hidden = exercise?.status !== 'correct';
  if (!exercise) {
    exerciseId = null;
    return;
  }
  const locale = getLocale();
  const display = learningExercise(exercise, locale);
  const newExercise = exerciseId !== exercise.id;
  const presentationChanged = newExercise || exerciseLocale !== locale;
  if (presentationChanged) {
    const previous = newExercise ? null : exerciseForm.querySelector('input[name="choice"]:checked')?.value;
    exerciseId = exercise.id;
    exerciseLocale = locale;
    if (newExercise) exerciseForm.reset();
    const choices = exercise.choices ?? [];
    byId('exercise-choices').hidden = !choices.length;
    byId('exercise-answer-label').hidden = Boolean(choices.length);
    byId('exercise-answer').disabled = Boolean(choices.length);
    byId('exercise-choice-items').replaceChildren(...choices.map((choice, index) => {
      const label = element('label', 'choice');
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'choice';
      input.value = choice;
      input.checked = choice === previous;
      const choiceText = element('span', '', display.choiceLabels?.[index] ?? choice);
      if (display.choiceLocales?.[index]) choiceText.lang = display.choiceLocales[index];
      label.append(input, choiceText);
      return label;
    }));
  }
  const prompt = byId('exercise-prompt');
  if (presentationChanged) {
    prompt.lang = display.promptLocale ?? locale;
    prompt.replaceChildren();
    for (const [index, part] of (display.promptParts ?? [{ text: display.prompt ?? '' }]).entries()) {
      if (index) prompt.append('\n\n');
      const span = element('span', '', part.text);
      if (part.lang) span.lang = part.lang;
      prompt.append(span);
    }
  }
  const lang = state.skillId === 'english' ? 'en' : state.skillId === 'japanese' ? 'ja' : '';
  if (lang) byId('exercise-answer').lang = lang;
  else byId('exercise-answer').removeAttribute('lang');
  exerciseForm.hidden = exercise.status === 'correct';
  setText(byId('submit-exercise'), ui(exercise.status === 'retry' ? '再试一次' : '提交答案'));
  byId('exercise-hint').hidden = exercise.hintUsed === true || display.retryGuided === true;
  const feedback = byId('exercise-feedback');
  feedback.lang = display.feedbackLocale ?? locale;
  feedback.dataset.state = exercise.status === 'retry' ? 'retry' : exercise.status === 'correct' ? 'correct' : 'hint';
  setText(feedback, display.feedback ?? '');
  setText(byId('practice-learned'), journey('completedTopic', { topic: topicTitle }));
}

function renderStudy(session, skill) {
  const changedSession = visibleSession !== session.id;
  if (changedSession) {
    sceneKey = null;
    visualView = 'live';
    teachingAnchor = null;
    sceneView.update(null);
    teachingPlayer.update(null);
    messageNodes.clear();
    byId('current-turn').replaceChildren();
    byId('past-turn-list').replaceChildren();
    byId('past-turns').open = false;
    byId('worksheet-reference').open = false;
    visibleSession = session.id;
  }
  const topic = topicFor(skill.id, session.topicId);
  setText(byId('study-kicker'), subjectName(skill.id));
  setText(byId('study-title'), displayTitle(session, skill) || ui('新课题'));
  renderWorksheetReference(session);
  const original = confirmedJapaneseSource(session);
  byId('source-place-actions').hidden = !(original && japanesePlaceExampleOptions(session.problem));
  const latest = session.messages.findLast(({ role }) => role === 'assistant');
  byId('study-language').hidden = !learningTurn(latest, getLocale())?.hasLegacyProse;
  byId('edit-problem').hidden = !session.problem;
  const needsDetails = latest?.source === 'clarification' && latest.tryAgain !== true || latest?.coverage?.status === 'partial';
  byId('explain').hidden = session.stage !== 'hint' || needsDetails;
  const blocking = state.pending && state.pending.type !== 'online-focus';
  const lineEditActions = byId('line-edit-actions');
  lineEditActions.hidden = !(session.scene?.kind === 'line' && !session.scene.reference &&
    latest?.source === 'clarification' && latest.lineEditChoices === true);
  lineEditActions.setAttribute('aria-label', journey('lineEditGroup'));
  for (const option of lineEditActions.querySelectorAll('button')) option.disabled = Boolean(blocking);
  const intersectionPicker = byId('comparison-source-actions');
  intersectionPicker.hidden = !(session.topicId === 'intersection' && session.scene?.reference &&
    latest?.source === 'clarification' && latest.text.startsWith(CHOOSE_INTERSECTION));
  intersectionPicker.setAttribute('aria-label', journey('chooseIntersectionSource'));
  for (const choice of intersectionPicker.querySelectorAll('button')) choice.disabled = Boolean(blocking);
  byId('explain').disabled = Boolean(blocking);
  const practice = byId('new-exercise');
  const followUp = byId('next-ask');
  practice.hidden = !topic || session.stage === 'hint' || Boolean(session.exercise);
  practice.disabled = Boolean(blocking);
  practice.classList.toggle('primary', !needsDetails);
  practice.classList.toggle('quiet', needsDetails);
  followUp.classList.toggle('primary', needsDetails);
  followUp.classList.toggle('quiet', !needsDetails);
  setText(byId('next-ask-label'), journey(needsDetails ? 'addDetails' : 'askFollow'));
  const first = needsDetails ? followUp : practice;
  if (first !== first.parentElement.firstElementChild) first.parentElement.prepend(first);
  byId('study').dataset.phase = session.stage ?? 'practice';
  byId('study').dataset.example = String(isWorkedExample(session));
  byId('study').dataset.subject = skill.id;
  const reply = renderMessages(session);
  if (reply && !changedSession) {
    const replyCount = session.messages.filter(({ role }) => role === 'assistant').length;
    announce(t('replyReady', { count: replyCount, source: sourceLabel(reply) }));
  }
  renderScene(session);
  renderExercise(session.exercise, displayTitle(session, skill));
}

for (const [id, key] of [
  ['comparison-read-original', 'chooseOriginalIntersection'],
  ['comparison-read-current', 'chooseCurrentIntersection'],
]) {
  byId(id).addEventListener('click', () => {
    if (byId('comparison-source-actions').hidden) return;
    safeAction(async () => {
      if (await harness.ask(journey(key))) requestAnimationFrame(focusCurrentReply);
    });
  });
}

function renderHistory() {
  const ordered = orderedSessions();
  const nextKey = getLocale() + '|' + ordered.map(({ id, title, updatedAt }) => id + title + updatedAt).join('|');
  if (historyKey === nextKey) return;
  historyKey = nextKey;
  const list = byId('history-list');
  if (!ordered.length) {
    const empty = element('div', 'history-empty');
    const start = button(journey('startLearning'), 'primary');
    start.addEventListener('click', () => {
      byId('history-dialog').close();
      returnHome();
      focusQuestion();
    });
    const mark = icon('history');
    mark.classList.add('history-empty-mark');
    empty.append(mark, element('h3', '', journey('historyEmptyTitle')),
      element('p', 'helper', journey('historyEmptyBody')), start);
    list.replaceChildren(empty);
    return;
  }
  const dateFormat = new Intl.DateTimeFormat(getLocale(), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  list.replaceChildren(...ordered.map((session) => {
    const title = displayTitle(session);
    const entry = element('article', 'history-entry');
    const timestamp = element('time', '', dateFormat.format(session.updatedAt));
    timestamp.dateTime = new Date(session.updatedAt).toISOString();
    const meta = element('p', 'history-meta');
    meta.append(subjectName(session.skillId) + ' · ', timestamp);
    const actions = element('div', 'form-actions');
    const resume = button(ui('继续学习'), 'secondary');
    resume.dataset.session = session.id;
    resume.append(element('span', 'sr-only', ' ' + subjectName(session.skillId) + ' ' + title));
    const remove = button(ui('删除'), 'quiet danger');
    remove.setAttribute('aria-label', t('historyDeleteNamed', { title }));
    resume.addEventListener('click', () => openSaved(session.id));
    remove.addEventListener('click', () => requestConfirmation(
      ui('删除这段学习记录？'),
      t('deleteDetails', { title }),
      ui('删除记录'),
      () => {
        if (state.activeId === session.id) keepView(true);
        if (harness.deleteSession(session.id)) {
          retainedCrops.delete(session.id);
          delete lessonPositions[session.id];
          persistView();
        }
        byId('history-heading').setAttribute('tabindex', '-1');
        byId('history-heading').focus({ preventScroll: true });
      },
    ));
    actions.append(resume, remove);
    entry.append(element('h3', '', title), meta, actions);
    return entry;
  }));
}

function renderRoute(route) {
  if (!route) {
    routeKey = null;
    if (routeDialog.open) routeDialog.close();
    return;
  }
  const key = getLocale() + ':' + route.fromSkillId + ':' + route.text;
  if (routeKey === key && routeDialog.open) return;
  routeKey = key;
  const activeId = route.fromSkillId || state.skillId;
  const original = skillOf(activeId);
  const ids = [...new Set([route.suggestedSkillId, ...(route.candidateSkillIds ?? [])])].filter((id) => skills.some((skill) => skill.id === id) && id !== activeId);
  setText(byId('route-description'), route.message ? coreText(route.message) : ui('请选择一门学科。转科时只携带这一条问题。'));
  setText(byId('route-text'), route.text);
  const alternatives = ids.map((id) => {
    const action = button(t('changeToSubject', { subject: subjectName(id) }), 'primary');
    action.dataset.subject = id;
    action.addEventListener('click', () => safeAction(() => confirmRouteChoice(id)));
    return action;
  });
  const stay = button(t('stayWithSubject', { subject: subjectName(original.id) }), 'secondary');
  stay.addEventListener('click', () => safeAction(() => confirmRouteChoice(original.id)));
  const cancel = button(ui('返回'), 'quiet');
  cancel.addEventListener('click', cancelRoute);
  byId('route-options').replaceChildren(...alternatives, stay, cancel);
  if (!routeDialog.open) routeDialog.showModal();
}

function render(nextState) {
  if (state?.activeId !== nextState.activeId) queueMicrotask(renderStudyStorage);
  state = nextState;
  onlineFocus.render(state);
  const skill = skillOf(state.skillId);
  const session = activeSession();
  const isHome = showHome || !session;
  const textFocused = document.activeElement === question;
  byId('main').dataset.subject = skill.id;
  for (const node of nav.children) node.setAttribute('aria-pressed', String(node.dataset.subject === skill.id));
  byId('home').hidden = !isHome;
  byId('study').hidden = isHome;
  const destination = byId(isHome ? 'home-compose' : 'study-compose');
  if (composer.parentNode !== destination) {
    destination.append(composer);
    if (textFocused) question.focus({ preventScroll: true });
  }
  question.placeholder = t(isHome ? 'preview.' + skill.id + '.placeholder' : 'followUpPlaceholder');
  setText(byId('composer-label'), ui(isHome ? '输入学习问题' : '继续提问'));
  setText(byId('send-label'), ui(isHome ? '开始学习' : '发送追问'));
  if (isHome) {
    teachingPlayer.pause();
    sceneView.pause();
    renderHome(skill);
  }
  else renderStudy(session, skill);
  const pending = Boolean(state.pending);
  const localPending = pending && state.pending.type !== 'online-focus';
  const turnStatus = byId('turn-status');
  turnStatus.hidden = !localPending;
  setText(turnStatus, localPending ? t('workingLocal') : '');
  byId('cancel-turn').hidden = !pending;
  byId('send-question').disabled = localPending;
  byId('quick-practice').disabled = localPending;
  setNotice(state.error ? coreText(state.error) : '');
  if (historyDialog.open) renderHistory();
  if (settings.open) {
    renderProgress(skill);
    renderDevice();
  }
  renderRoute(state.route);
}

harness.subscribe(render);
wide.addEventListener('change', placeScene);

const levelOptions = {
  english: [['', '不确定'], ['beginner', '零基础'], ...['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((level) => [level, level])],
  japanese: [['', '不确定'], ['beginner', '零基础'], ...['N5', 'N4', 'N3', 'N2', 'N1'].map((level) => [level, level])],
};
const goalLabels = {
  '': '未指定', general: '日常学习', reading: '阅读理解', school: '课内复习', exam: '备考',
  travel: '旅行交流', work: '工作场景', conversation: '日常会话', grammar: '语法练习', other: '其他',
};

function renderProgress(skill) {
  const statistics = Object.values(state.mastery[skill.id] ?? {});
  const total = statistics.reduce((sum, point) => sum + point.independent, 0);
  const correct = statistics.reduce((sum, point) => sum + point.correct, 0);
  const node = byId('progress-summary');
  setText(node, total ? t('progress', { subject: subjectName(skill.id), total, correct }) : '');
  node.hidden = !total;
}

function fillSelect(select, items, value = '') {
  select.replaceChildren(...items.map(([choice, label]) => new Option(label, choice)));
  select.value = value;
}

function loadSettings() {
  const skill = skillOf(state.skillId);
  const profile = state.profiles[skill.id] ?? {};
  const levels = levelOptions[skill.id];
  const stem = !levels;
  setText(byId('profile-heading'), t('subjectPreferences', { subject: subjectName(skill.id) }));
  byId('course-field').hidden = !stem;
  byId('grade-field').hidden = !stem;
  byId('level-field').hidden = stem;
  byId('age-band').value = profile.ageBand || 'unknown';
  const goals = Object.entries(goalLabels).filter(([id]) =>
    stem ? ['', 'general', 'school', 'exam', 'other'].includes(id) : true);
  fillSelect(byId('goal'), goals.map(([id, label]) => [id, ui(label)]), profile.goal ?? '');
  if (stem) {
    byId('course').value = profile.course ?? '';
    fillSelect(byId('grade'), [['', ui('未指定')], ...Array.from({ length: 13 }, (_, i) => [String(i + 1), t('gradeNumber', { grade: i + 1 })])], String(profile.grade ?? ''));
    setText(byId('profile-note'), ui('年级用于选择解释的起点。练习记录独立保存。'));
  } else {
    setText(byId('level-heading'), ui(skill.id === 'english' ? 'CEFR 学习水平' : 'JLPT 学习目标'));
    fillSelect(byId('level'), levels.map(([id, label]) => [id, ui(label)]), profile.level ?? '');
    setText(byId('profile-note'), learningCoverage(skill, getLocale()));
  }
}

function renderDevice() {
  if (!pwaStatus) return;
  const status = pwaStatus;
  const banner = byId('offline-banner');
  banner.hidden = status.online && !status.updateReady;
  setText(banner, status.online ? t('pwa.updateReady') : journey('offlineLocal'));
  setText(byId('device-details'), t(status.ready ? 'pwa.ready' : status.supported ? 'pwa.firstLoad' : 'pwa.notSupported'));
  byId('install-app').hidden = !status.canPromptInstall || status.standalone;
  setText(byId('install-guide'), t(status.standalone ? 'pwa.installed' : 'installGuide.' + status.platform));
  const checked = status.ready ? 'ready' : status.supported ? 'pending' : 'unavailable';
  const panel = (name, availability, message) => {
    const node = byId('readiness-' + name);
    node.dataset.availability = availability;
    setText(node, journey(message ?? (availability === 'ready' ? 'ready' : availability === 'pending' ? 'needsFirstRead' : 'notReady')));
  };
  const shell = status.shell ?? checked;
  const lessons = status.courses ?? checked;
  setText(byId('composer-availability'), journey(shell === 'ready' && lessons === 'ready' ? 'offlineKeyOptional' : 'localKeyOptional'));
  panel('install', status.standalone ? 'ready' : 'pending', status.standalone ? 'installed' : 'browserMode');
  panel('shell', shell);
  panel('lessons', lessons);
  for (const lang of ['eng', 'jpn']) {
    const availability = status.ocr?.[lang] ?? (status.supported ? 'pending' : 'unavailable');
    panel(lang, availability, availability === 'pending' ? 'ocrFirstUse' : undefined);
  }
  const saved = Boolean(mostRecentLesson());
  const writes = document.documentElement.dataset.studyStorage;
  const storageFailed = ['failed', 'unavailable', 'conflict'].includes(writes);
  const writing = writes === 'saving' || writes === 'checkpoint';
  panel('progress', storageFailed ? 'unavailable' : saved && !writing ? 'ready' : 'pending',
    storageFailed ? 'saveUnavailable' : saved ? (writing ? 'savingProgress' : 'saveCurrent') : 'noProgress');
  const notice = byId('device-notice');
  const message = !status.online ? 'pwa.offline' : status.updateReady ? 'pwa.updateReady' : installStatus;
  notice.hidden = !message;
  if (message) setText(notice, t(message));

  byId('ios-storage-note').hidden = status.platform !== 'ios';
}

function openSettings(deviceSection = false) {
  loadSettings();
  renderProgress(skillOf(state.skillId));
  renderDevice();
  settings.dataset.section = deviceSection ? 'device' : 'all';
  setText(byId('settings-heading'), deviceSection ? journey('deviceEntry') : ui('学习设置'));
  if (!settings.open) settings.showModal();
  void pwa.refreshReadiness?.();
  if (deviceSection) {
    byId('device-heading').focus({ preventScroll: true });
    byId('device-settings').scrollIntoView({ block: 'start' });
  }
  void onlineFocus.refresh();
}

byId('profile-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const saved = harness.setProfile(state.skillId, {
    course: byId('course').value,
    grade: byId('grade').value,
    level: byId('level').value,
    goal: byId('goal').value,
    ageBand: byId('age-band').value,
  });
  if (!saved) return;
  settings.close();
  announce(ui('已保存学科偏好'));
});

function requestConfirmation(title, details, acceptLabel, action) {
  confirmation = action;
  setText(byId('confirm-heading'), title);
  setText(byId('confirm-description'), details);
  setText(byId('accept-confirm'), acceptLabel);
  confirmDialog.showModal();
}

byId('accept-confirm').addEventListener('click', () => {
  const action = confirmation;
  confirmation = null;
  confirmDialog.close();
  action?.();
});

confirmDialog.addEventListener('close', () => {
  if (!confirmDialog.open) confirmation = null;
});
byId('clear-data').addEventListener('click', () => requestConfirmation(
  ui('清除本机学习数据？'),
  ui('会从当前浏览器删除全部对话、图板、学科偏好和练习进度。'),
  ui('清除学习数据'),
  () => safeAction(async () => {
    keepView(true);
    resetQuestion();
    if (harness.clear()) {
      await storage.whenSaved();
      if (storage.studyConflict()) return;
      fromInterrupted = false;
      retainedCrops.clear();
      rememberUnsent(null);
      renderStudyStorage();
      modelSetup.clear();
      lessonPositions = {};
      persistView();
      settings.close();
      announce(ui('已清除本机学习数据'));
    }
  }),
));

byId('reset-progress').addEventListener('click', () => {
  const skill = skillOf(state.skillId);
  const subject = subjectName(skill.id);
  requestConfirmation(t('resetTitle', { subject }), ui('会清除本科基于独立练习积累的进度。你仍可从学习记录打开原课题。'), ui('重置进度'), () => {
    if (harness.resetProgress(skill.id)) announce(t('progressReset', { subject }));
  });
});

function openHistory() {
  renderHistory();
  if (!historyDialog.open) historyDialog.showModal();
}

for (const control of document.querySelectorAll('[data-close]')) {
  control.addEventListener('click', () => control.closest('dialog').close());
}
const placeDialog = byId('source-place-dialog');
const placeChoice = byId('source-place-choice');
const placeConfirm = byId('source-place-confirm');
let placePlan = null;
byId('source-place-keep').addEventListener('click', () => {
  harness.cancelJapanesePlaceExample();
  const source = byId('worksheet-reference');
  source.open = true;
  byId('worksheet-reference-heading').focus({ preventScroll: true });
  source.scrollIntoView({ block: 'nearest' });
});
byId('source-place-open').addEventListener('click', () => {
  placePlan = harness.prepareJapanesePlaceExample();
  if (!placePlan) return;
  setText(byId('source-place-original'), placePlan.original);
  const blank = element('option', '', journey('chooseJapaneseExamplePlace'));
  blank.value = '';
  placeChoice.replaceChildren(blank, ...placePlan.choices.map(value => {
    const option = element('option', '', value);
    option.value = value;
    option.lang = 'ja';
    return option;
  }));
  placeChoice.value = '';
  placeConfirm.disabled = true;
  placeDialog.showModal();
  placeChoice.focus();
});
placeChoice.addEventListener('change', () => { placeConfirm.disabled = !placeChoice.value; });
placeDialog.addEventListener('close', () => {
  if (placeDialog.open) return;
  placePlan = null;
  placeChoice.value = '';
  placeConfirm.disabled = true;
  harness.cancelJapanesePlaceExample();
});
byId('source-place-form').addEventListener('submit', event => event.preventDefault());
placeConfirm.addEventListener('click', () => {
  if (!placeDialog.open || !placePlan || !placeChoice.value) return;
  const shown = harness.confirmJapanesePlaceExample(placePlan, placeChoice.value);
  placeDialog.close();
  if (shown) requestAnimationFrame(focusCurrentReply);
  else announce(journey('japaneseExampleExpired'));
});
byId('settings-button').addEventListener('click', () => openSettings());
byId('profile-shortcut').addEventListener('click', () => {
  openSettings();
  byId(byId('level-field').hidden ? 'grade' : 'level').focus({ preventScroll: true });
});
byId('device-button').addEventListener('click', () => openSettings(true));
byId('history-button').addEventListener('click', openHistory);
byId('continue-start').addEventListener('click', () => {
  const recent = mostRecentLesson();
  if (recent) openSaved(recent.id);
});
byId('scan-start').addEventListener('click', () => byId('scan-dialog').showModal());
for (const [id, field] of [['scan-camera', 'camera-file'], ['scan-album', 'image-file']]) {
  byId(id).addEventListener('click', () => {
    byId('scan-dialog').close();
    byId(field).click();
  });
}
byId('scan-manual').addEventListener('click', () => {
  byId('scan-dialog').close();
  focusQuestion();
});
byId('home-button').addEventListener('click', () => returnHome({ focus: true }));
byId('new-topic').addEventListener('click', () => {
  returnHome();
  question.focus({ preventScroll: true });
});
function focusQuestion() {
  question.focus({ preventScroll: true });
  question.scrollIntoView({ block: 'nearest' });
}
for (const option of byId('line-edit-actions').querySelectorAll('[data-line-slot]')) {
  option.addEventListener('click', () => {
    const existing = question.value.trim();
    if (!existing || /^[mbx]\s*=$/u.test(existing)) {
      resetQuestion(option.dataset.lineSlot + ' = ');
    } else {
      setNotice(journey('lineEditDraft'));
    }
    focusQuestion();
  });
}
for (const id of ['next-ask', 'ask-start']) byId(id).addEventListener('click', focusQuestion);
byId('browse-button').addEventListener('click', () => {
  byId('topics').focus({ preventScroll: true });
  byId('topics').scrollIntoView({ block: 'start' });
});
byId('cancel-turn').addEventListener('click', () => harness.cancelPending());
byId('explain').addEventListener('click', () => safeAction(async () => {
  interruptOnlineFocus();
  await harness.explain();
  focusCurrentReply();
}));
byId('exercise-hint').addEventListener('click', () => harness.showPracticeHint());

function startPractice(fromHome = false) {
  interruptOnlineFocus();
  if (fromHome) beginFresh();
  if (!harness.startPractice()) return;
  const title = byId('exercise-title');
  title.focus({ preventScroll: true });
  title.scrollIntoView({ block: 'nearest' });
}

byId('quick-practice').addEventListener('click', () => startPractice(true));
byId('new-exercise').addEventListener('click', () => startPractice());
byId('example-change').addEventListener('click', () => safeAction(async () => {
  interruptOnlineFocus();
  if (visualView === 'steps') visualView = 'live';
  await harness.tryExample();
}));
byId('practice-again').addEventListener('click', () => startPractice());
byId('practice-home').addEventListener('click', () => returnHome({ focus: true }));
exerciseForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const values = new FormData(exerciseForm);
  const text = (values.get('choice') || values.get('answer') || '').trim();
  if (!text) {
    const feedback = byId('exercise-feedback');
    feedback.dataset.state = 'hint';
    feedback.lang = getLocale();
    setText(feedback, ui(byId('exercise-choices').hidden ? '请先写下你的答案。' : '请先选择一个答案。'));
    const input = exerciseForm.querySelector(byId('exercise-choices').hidden ? '#exercise-answer' : 'input[type="radio"]');
    input?.focus();
    return;
  }
  const result = harness.submitPractice(text, values.get('reason'));
  if (result?.correct) resumeLesson(activeSession());
});

function showQuestionRequired() {
  byId('question-error').hidden = false;
  question.setAttribute('aria-invalid', 'true');
  question.focus({ preventScroll: true });
}

composer.addEventListener('submit', (event) => {
  event.preventDefault();
  if (imageDialog.open) return;
  const text = question.value.trim();
  if (!text) {
    showQuestionRequired();
    return;
  }
  if (storage.studyConflict()) {
    rememberUnsent({ text, session: state.activeId, input: 'text' });
    renderStudyStorage();
    byId('study-storage-notice').scrollIntoView({ block: 'nearest' });
    return;
  }
  if (state.pending) return;
  interruptOnlineFocus();
  const scopeIssue = questionScopeIssue(state.skillId, text);
  if (scopeIssue) {
    setNotice(coreText(scopeIssue));
    byId('global-notice').scrollIntoView({ block: 'nearest' });
    return;
  }
  const step = !showHome && visualChoices.steps && visualView === 'steps' && teachingAnchor
    ? { planId: teachingAnchor, index: teachingPlayer.position } : undefined;
  if (showHome) beginFresh();
  resetQuestion();
  safeAction(async () => {
    await harness.ask(text, { step });
    const route = state.route;
    if (route && route.fromSkillId === state.skillId && state.activeId) {
      routeDraft = { sessionId: state.activeId, skillId: state.skillId, text: route.text };
      persistView();
    }
    if (!routeDialog.open) focusCurrentReply();
  });
});
function clearQuestionError() {
  byId('question-error').hidden = true;
  question.removeAttribute('aria-invalid');
  question.setCustomValidity('');
}

function clearRouteDraft() {
  byId('question-recovered').hidden = true;
  if (!routeDraft) return;
  routeDraft = null;
  persistView();
}

function resetQuestion(value = '') {
  if (!value) clearRouteDraft();
  question.value = value;
  clearQuestionError();
}

question.addEventListener('input', () => {
  if (routeDraft && question.value !== routeDraft.text) clearRouteDraft();
  clearQuestionError();
});
question.addEventListener('keydown', (event) => {
  if (!event.isComposing && event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
    event.preventDefault();
    composer.requestSubmit();
  }
});

function confirmRouteChoice(skillId) {
  clearRouteDraft();
  return harness.confirmRoute(skillId);
}

function cancelRoute() {
  const text = state.route?.text;
  harness.cancelRoute();
  if (text && !question.value) resetQuestion(text);
  question.focus({ preventScroll: true });
}

routeDialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  cancelRoute();
});
routeDialog.querySelector('[data-route-cancel]').addEventListener('click', cancelRoute);

const extracted = byId('extracted-text');
const cropVisual = byId('crop-visual');
const cropBox = byId('crop-box');
const imagePreview = byId('image-preview');
const startOcr = byId('start-ocr');
const defaultCrop = { x: 0, y: 0, width: 1, height: 1 };
const intake = {
  file: null, url: null, selection: null, controller: null, drag: null,
  crop: { ...defaultCrop }, detectedText: '', ocrTried: false, manuallyEdited: false, heldDrafts: [],
  warnings: [], correction: false, committed: false,
  layout: null, finding: null, candidateId: null, confirmedRegion: false,
  revision: 0, proof: null, checkedRevision: null, changed: false, numberMissing: false,
  student: null, studentDeclined: false, reviewing: false,
};
const cropFields = [
  ['x', byId('crop-left')],
  ['y', byId('crop-top')],
  ['width', byId('crop-width')],
  ['height', byId('crop-height')],
];
const stageLabels = {
  prepare: '正在裁切题图', engine: '正在加载本地识别引擎', language: '正在加载本地语言包',
  initialize: '正在准备识别', recognize: '正在识别选区',
};

function showOcrProgress(text = '') {
  const progress = byId('ocr-progress');
  setText(progress, text);
  progress.hidden = !text;
}

function writeOcrWarnings(warnings = [], { replacesReview = false } = {}) {
  intake.warnings = warnings;
  byId('image-hint').hidden = replacesReview;
  const list = byId('ocr-warnings');
  list.replaceChildren(...warnings.map((warning) => element('li', '', coreText(warning))));
  list.hidden = !warnings.length;
}

function worksheetText(key, values) { return worksheetCopy(key, getLocale(), values); }
function geometryText(key, values) { return geometryCopy(key, getLocale(), values); }
function diagramElements() { return [...document.querySelectorAll('[data-diagram-fact]')]; }
const readFacts = () => Object.fromEntries(diagramElements().map((field) => [field.dataset.diagramFact, field.value.trim()]));
const setFacts = (facts = {}) => {
  for (const field of diagramElements()) field.value = facts[field.dataset.diagramFact] ?? '';
};
const proofForCrop = () => intake.proof?.revision === intake.revision ? intake.proof.result : null;
const selectedFigureFlags = () => intake.layout?.candidates.find(({ id }) => id === intake.candidateId)?.flags ?? [];
const localFigureStatuses = new Set(['marked', 'no-mark', 'outline', 'clipped', 'multiple']);
const recognizedFigure = () => refersToDiagram(extracted.value) || selectedFigureFlags().includes('figure-question') ||
  localFigureStatuses.has(proofForCrop()?.status);
const needsDiagram = () => byId('worksheet-needs-diagram').checked || recognizedFigure();
const triangleCase = () => intake.file && state.skillId === 'math' && needsDiagram();
const legFields = [byId('triangle-leg-one'), byId('triangle-leg-two')];
const studentLabels = [...document.querySelectorAll('[data-triangle-label]')];
const studentLengths = [...document.querySelectorAll('[data-triangle-leg]')];
const cornerButtons = [...document.querySelectorAll('[data-triangle-corner]')];
const cornerChoices = [...document.querySelectorAll('[data-triangle-option]')];
const targetSide = byId('triangle-student-target');
const inputValues = (fields) => fields.map(({ value }) => value);
const anotherQuestionInCrop = () => questionsInCrop(intake.layout, intake.crop).length > 1;

function anchoredQuestion() {
  const questions = questionsInCrop(intake.layout, intake.crop);
  return questions.length === 1 ? questions[0] : null;
}

function matchingCropQuestion(first, second) {
  return first === second || Boolean(first && second && first.number === second.number &&
    Math.abs(first.anchor.x - second.anchor.x) < .02 && Math.abs(first.anchor.y - second.anchor.y) < .02);
}

function printedQuestionNumber(text) {
  return /^(?:q(?:uestion)?\.?\s*|第\s*|(?:問題|問)\s*)([1-9]\d{0,2})(?=\s|[题題問.:),：]|$)/iu.exec(text.trim())?.[1];
}

function checkedWorksheetScope(text) {
  if (anotherQuestionInCrop()) return PICK_ONE_PROBLEM;
  const number = intake.confirmedRegion ? anchoredQuestion()?.number : null;
  const typedNumber = printedQuestionNumber(text);
  if (number && typedNumber && number !== typedNumber) return worksheetText('differentPrintedNumber', { number });
  return questionScopeIssue(state.skillId, text);
}

function keepTypedDraft() {
  if (!intake.manuallyEdited || !extracted.value.trim()) return;
  const item = anchoredQuestion();
  const question = item ? { number: item.number, anchor: { ...item.anchor } } : null;
  const previous = intake.heldDrafts.findIndex(draft => matchingCropQuestion(draft.question, question));
  if (previous >= 0) intake.heldDrafts.splice(previous, 1);
  intake.heldDrafts.push({ text: extracted.value, question });
  if (intake.heldDrafts.length > 17) intake.heldDrafts.shift();
}

function reviewDraftState() {
  const current = anchoredQuestion();
  const draft = intake.heldDrafts.find(item => matchingCropQuestion(item.question, current)) ??
    intake.heldDrafts.find(item => !item.question && current && printedQuestionNumber(item.text) === current.number) ??
    intake.heldDrafts.at(-1);
  if (!draft) return null;
  const number = draft.question?.number ?? printedQuestionNumber(draft.text);
  if (draft.question && !matchingCropQuestion(draft.question, current) ||
      number && current && number !== current.number) return { draft, key: 'draftOtherQuestion', number };
  if (anotherQuestionInCrop() || cropPercentDraft().pending ||
      (intake.layout ? !intake.confirmedRegion : !intake.reviewing)) return { draft, key: 'draftCheckCrop' };
  return { draft, key: 'draftCompare', canUse: true };
}

function renderPhotoEvidence(figureChecked) {
  const panel = byId('photo-evidence');
  panel.hidden = !intake.file;
  const draftPanel = byId('photo-draft-recovery');
  const pendingDraft = intake.file ? reviewDraftState() : null;
  draftPanel.hidden = !pendingDraft;
  byId('photo-draft-restore').disabled = !pendingDraft?.canUse;
  setText(byId('photo-draft-text'), pendingDraft?.draft.text ?? '');
  setText(byId('photo-draft-status'), pendingDraft ? worksheetText(pendingDraft.key, pendingDraft) : '');
  const suggestion = byId('ocr-source-preview');
  suggestion.hidden = !intake.manuallyEdited || !intake.detectedText || intake.detectedText === extracted.value;
  setText(byId('ocr-source-text'), suggestion.hidden ? '' : intake.detectedText);
  if (!intake.file) return;
  const item = anchoredQuestion();
  const cropChecked = intake.confirmedRegion && !cropPercentDraft().pending && !anotherQuestionInCrop();
  const number = item?.number;
  const status = (id, key, values = {}, checked = false) => {
    const node = byId('evidence-' + id);
    setText(node, worksheetText(key, values));
    node.dataset.checked = String(checked);
  };
  status('question', number ? cropChecked ? 'numberChecked' : 'numberSuggested' : 'numberUnknown', { number }, cropChecked && Boolean(number));
  status('crop', anotherQuestionInCrop() ? 'cropMixed' : cropChecked ? 'cropChecked' : 'cropPending', {}, cropChecked);
  status('text', extracted.value.trim() ? intake.manuallyEdited ? 'textTyped' : 'textOcr'
    : intake.ocrTried ? 'textOcrEmpty' : 'textPending');
  const proof = proofForCrop();
  const figure = figureChecked ? 'figureChecked' : !needsDiagram() ? 'figureNone'
    : triangleCase() && (intake.studentDeclined || ['no-mark', 'outline', 'absent', 'clipped'].includes(proof?.status)) ? 'figureMissing'
      : proof?.status === 'marked' ? 'figureMark' : 'figurePending';
  status('figure', figure, {}, figureChecked);
}

byId('photo-draft-restore').addEventListener('click', () => {
  const pending = reviewDraftState();
  if (!pending?.canUse) return;
  if (intake.manuallyEdited && extracted.value.trim()) keepTypedDraft();
  extracted.value = pending.draft.text;
  intake.heldDrafts = intake.heldDrafts.filter(draft => draft !== pending.draft);
  extracted.dispatchEvent(new Event('input', { bubbles: true }));
  extracted.focus({ preventScroll: true });
  extracted.scrollIntoView({ block: 'nearest' });
});

function figureInQuestion(proof) {
  return figureBelongsToCrop(intake.layout, intake.crop, [
    proof.outline, proof.mark, ...(proof.points ?? []).map(({ bounds }) => bounds), ...(proof.legs ?? []).map(({ bounds }) => bounds),
  ]);
}

function showWorksheetIssue(message = '') {
  const target = byId('worksheet-review-issue');
  setText(target, message ? coreText(message) : '');
  target.hidden = !message;
}

function drawWorksheetCrop(canvas, highlight = false, region = intake.crop) {
  if (!intake.file || !imagePreview.naturalWidth) return false;
  const { x, y, width, height } = region;
  const sourceWidth = imagePreview.naturalWidth, sourceHeight = imagePreview.naturalHeight;
  const areaWidth = sourceWidth * width, areaHeight = sourceHeight * height;
  const scale = Math.min(1, 580 / Math.max(areaWidth, areaHeight));
  canvas.width = Math.max(1, Math.round(areaWidth * scale));
  canvas.height = Math.max(1, Math.round(areaHeight * scale));
  const ctx = canvas.getContext('2d');
  ctx.drawImage(imagePreview, x * sourceWidth, y * sourceHeight, areaWidth, areaHeight, 0, 0, canvas.width, canvas.height);
  const proof = highlight && proofForCrop();
  if (proof?.status === 'marked' && triangleCase()) {
    for (const [index, box] of [proof.mark, ...proof.points.map(({ bounds }) => bounds), ...proof.legs.map(({ bounds }) => bounds)].entries()) {
      if (!box) continue;
      const [x, y, w, h] = box.map((part, i) => part * (i % 2 ? canvas.height : canvas.width));
      ctx.lineWidth = 2;
      ctx.strokeStyle = index === 0 ? '#0b6d62' : '#214d9c';
      ctx.strokeRect(x - 3, y - 3, w + 6, h + 6);
    }
  }
  return true;
}

function currentCrop(session) {
  const item = retainedCrops.get(session?.id);
  return item?.revision === session?.problem?.revision ? item : null;
}

function showPhotoReference(session) {
  return session?.problem?.origin === 'image' || Boolean(session?.problem?.diagramFacts);
}

function retainCrop(session, canvas) {
  if (!session?.problem) return;
  retainedCrops.delete(session.id);
  retainedCrops.set(session.id, { canvas, revision: session.problem.revision });
  if (retainedCrops.size > maxRetainedCrops) retainedCrops.delete(retainedCrops.keys().next().value);
}

function renderPrintForm(triangle, crop) {
  const form = byId('worksheet-print-form');
  const input = byId('worksheet-print-reading');
  const enabled = triangle && crop ? crop : null;
  if (enabled !== printFormCrop) {
    input.value = '';
    printFeedback = null;
    printFormCrop = enabled;
  }
  form.hidden = !enabled;
  if (!enabled) return;
  setText(byId('worksheet-print-label'), geometryText('printField', { side: triangle.points[0] + triangle.points[2] }));
  setText(byId('worksheet-print-help'), geometryText('printHelp'));
  setText(byId('worksheet-print-confirm'), geometryText('printConfirm'));
  const status = byId('worksheet-print-status');
  status.hidden = !printFeedback;
  setText(status, printFeedback ? geometryText(printFeedback) : '');
  if (printFeedback === 'printInvalid') input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
}

function renderWorksheetReference(session) {
  const section = byId('worksheet-reference');
  const hasPhoto = showPhotoReference(session);
  const original = session?.skillId === 'japanese'
    ? confirmedJapaneseSource(session) ?? japaneseOriginalMaterial(session?.problem?.text) : null;
  const retained = hasPhoto && currentCrop(session);
  const confirmedText = hasPhoto && !original && session.problem.confirmed ? session.problem.text : '';
  section.hidden = !hasPhoto && !original;
  const referenceLabel = retained ? 'seeOriginal' : hasPhoto ? 'viewSavedPhotoDetails' : 'viewSourceText';
  setText(byId('worksheet-reference-heading'), journey(referenceLabel));
  byId('confirmed-japanese-source').hidden = !original;
  setText(byId('confirmed-japanese-text'), original ?? '');
  byId('confirmed-worksheet-source').hidden = !confirmedText;
  setText(byId('confirmed-worksheet-text'), confirmedText);
  const canvas = byId('worksheet-reference-canvas');
  canvas.hidden = !retained;
  if (retained) {
    if (canvas.width !== retained.canvas.width || canvas.height !== retained.canvas.height) {
      canvas.width = retained.canvas.width;
      canvas.height = retained.canvas.height;
    }
    canvas.getContext('2d').drawImage(retained.canvas, 0, 0);
  } else if (canvas.width) {
    canvas.width = 0;
  }
  const reviewedByStudent = session?.problem?.diagramSource === 'student-checked';
  const source = byId('worksheet-reference-source');
  source.hidden = !reviewedByStudent;
  setText(source, reviewedByStudent ? geometryText('studentSource') : '');
  byId('reference-reimport').hidden = !hasPhoto || Boolean(retained);
  byId('worksheet-reference-status').hidden = !hasPhoto;
  const triangle = hasPhoto ? session.problem.triangle : null;
  renderPrintForm(triangle, retained);
  const facts = session?.problem?.diagramFacts;
  const factList = byId('worksheet-reference-facts');
  factList.hidden = !facts && !triangle;
  factList.replaceChildren();
  if (!hasPhoto) return;
  setText(byId('worksheet-reference-status'), retained
    ? worksheetText('sourceAvailability')
    : journey('sourceReleased'));
  if (facts) factList.append(...diagramElements().flatMap(({ dataset: { diagramFact } }) => [
    element('dt', '', worksheetText(diagramFact)), element('dd', '', facts[diagramFact] || worksheetText('factsUnknown')),
  ]));
  if (triangle) {
    const v = triangleValues(triangle);
    for (const [i, side] of v.sides.entries()) factList.append(
      element('dt', '', geometryText('leg', { side })),
      element('dd', '', triangle.legs[i] + v.unit),
    );
    const print = session.problem.hypotenusePrint;
    if (print) factList.append(
      element('dt', '', geometryText('printConfirmed') + ' · ' + print.side),
      element('dd', '', print.reading),
    );
  }
}

function pickWorksheet(item) {
  if (intake.candidateId === item.id) return;
  updateCrop(item.crop, { candidateId: item.id });
}

function cropPercentDraft() {
  const actual = cropFields.map(([name, field]) => ({
    old: Number((intake.crop[name] * 100).toFixed(1)), value: field.valueAsNumber, valid: field.validity.valid,
  }));
  const pending = Boolean(intake.file && actual.some(({ old, value }) => old !== value));
  const [x, y, width, height] = actual.map(({ value }) => value);
  const valid = actual.every(({ value, valid }) => valid && Number.isFinite(value)) && x + width <= 100.05 && y + height <= 100.05;
  return { pending, crop: valid ? { x: x / 100, y: y / 100, width: Math.min(width, 100 - x) / 100,
    height: Math.min(height, 100 - y) / 100 } : null };
}

function syncCropControls() {
  const { pending, crop } = cropPercentDraft();
  byId('apply-crop').disabled = !pending || !crop;
  const notice = byId('crop-number-status');
  notice.hidden = !pending;
  setText(notice, pending ? worksheetText(crop ? 'applyCropFirst' : 'cropNumberInvalid') : '');
  byId('worksheet-verify-region').disabled = pending;
  startOcr.disabled = !intake.file || pending || Boolean(intake.controller || intake.finding) ||
    Boolean(intake.layout && !intake.confirmedRegion);
  return pending;
}

function refreshWorksheetReview({ draw = false } = {}) {
  const layout = intake.layout;
  const working = Boolean(intake.finding);
  const context = layout?.flags ?? [];
  byId('worksheet-panel').hidden = !intake.file;
  byId('crop-fallbacks').hidden = !intake.file;
  byId('worksheet-heading').hidden = !layout?.candidates.length;
  byId('worksheet-find').disabled = working || Boolean(intake.controller);
  const status = byId('worksheet-status');
  status.hidden = !working && !layout;
  const multiple = context.some((flag) => ['columns', 'shared-stem', 'ambiguous-order', 'nearby-figure'].includes(flag));
  const provisional = selectedFigureFlags().includes('check-number');
  setText(status, intake.numberMissing && !working ? geometryText('numberMissing')
    : worksheetText(working ? 'locate' : provisional ? 'provisionalCheck'
      : !layout?.candidates.length ? 'uncertain' : multiple ? 'multiple' : 'pick'));
  byId('worksheet-candidates').replaceChildren(...(layout?.candidates ?? []).map((item) => {
    const label = item.flags.includes('check-number') ? 'provisional' : item.id === layout.suggestedId ? 'suggested' : 'candidate';
    const option = button(worksheetText(label, { number: item.number }), 'secondary');
    option.dataset.worksheetCandidate = item.id;
    if (label === 'provisional') option.dataset.provisional = 'true';
    option.setAttribute('aria-pressed', String(item.id === intake.candidateId));
    option.addEventListener('click', () => {
      pickWorksheet(item);
      byId('worksheet-verify-region').focus();
    });
    return option;
  }));
  byId('worksheet-verification').hidden = !layout;
  byId('worksheet-verify-region').checked = intake.confirmedRegion;
  const printed = anchoredQuestion()?.number;
  setText(byId('worksheet-region-caption'), worksheetText(printed ? 'regionNumber' : 'regionChecked', { number: printed }));
  syncCropControls();
  byId('worksheet-crop-note').hidden = !intake.changed;
  setText(byId('worksheet-crop-note'), worksheetText('newCropReview'));
  refreshWorksheetDiagram(draw);
}

function refreshWorksheetDiagram(draw) {
  const reviewing = intake.file && intake.reviewing;
  byId('image-column').hidden = !intake.file || intake.correction || Boolean(reviewing);
  byId('photo-steps').hidden = !intake.file;
  byId('photo-select-step').setAttribute('aria-current', reviewing ? 'false' : 'step');
  byId('photo-review-step').setAttribute('aria-current', reviewing ? 'step' : 'false');
  byId('photo-review-actions').hidden = !reviewing || Boolean(triangleCase());
  imageDialog.dataset.reviewing = String(Boolean(reviewing));
  byId('worksheet-diagram').hidden = !intake.file && !intake.correction;
  byId('worksheet-diagram-switch').hidden = recognizedFigure();
  const selected = byId('worksheet-selected');
  selected.hidden = !intake.file || !(reviewing || intake.layout || needsDiagram());
  if (draw && !selected.hidden) drawWorksheetCrop(byId('worksheet-selected-canvas'), true);
  renderTriangleReview(triangleCase());
}

function reviewTriangleCrop() {
  if (anotherQuestionInCrop() || questionScopeIssue(state.skillId, extracted.value)) return { status: 'multiple' };
  const proof = proofForCrop();
  if (!proof || intake.controller || intake.finding) {
    return { status: selectedFigureFlags().includes('figure-check-crop') ? 'includeFigure' : 'checkCrop' };
  }
  if (proof.status === 'absent') return { status: 'includeFigure' };
  if (proof.outline && !figureInQuestion(proof)) return { status: 'figureOwnership' };
  if (intake.studentDeclined) return { status: intake.studentDeclined === 'noSquare' ? 'noSquareHelp' : 'studentRetake' };
  const guide = proof.vertices?.length === 3 ? proof : null;
  if (guide && intake.student) {
    if (intake.student.corner === null) return { guide, status: '' };
    const proposal = studentTriangleProposal({
      points: inputValues(studentLabels), lengths: inputValues(studentLengths), target: targetSide.value,
    }, extracted.value, readFacts());
    return { guide, source: 'student-checked', scene: proposal.scene, status: proposal.issue ?? 'studentReady' };
  }
  if (proof.status === 'marked') {
    const proposal = triangleProposal(proof, extracted.value, inputValues(legFields), readFacts());
    return { guide, scene: proposal.scene, status: proposal.issue ?? 'review' };
  }
  return { guide, status: guide && proof.status === 'outline' ? 'checkVisibleSquare' :
    ({ 'no-mark': 'noMark', clipped: 'clipped', multiple: 'multiple' })[proof.status] ?? 'unreadable' };
}

function triangleStatusMessage(key) {
  if (key === 'conflict') return coreText(TRIANGLE_CONFLICT);
  return ['noSquareHelp', 'checkVisibleSquare'].includes(key) ? journey(key) : geometryText(key);
}

function renderLegEvidence(input, reading, side) {
  const sample = byId(input.id + '-sample');
  const visible = Boolean(reading?.bounds && (reading.separator || !reading.value));
  sample.hidden = !visible;
  if (!visible) {
    input.removeAttribute('aria-describedby');
    if (sample.dataset.crop) {
      sample.width = 0;
      delete sample.dataset.crop;
    }
    return;
  }
  sample.setAttribute('aria-label', geometryText('enlargedLabel', { side }));
  input.setAttribute('aria-describedby', 'triangle-leg-cue');
  const stamp = [intake.revision, ...reading.bounds].join(',');
  if (sample.dataset.crop === stamp) return;
  const [x, y, width, height] = reading.bounds;
  const left = Math.max(0, x - width * .08);
  const top = Math.max(0, y - height * .32);
  const right = Math.min(1, x + width * 1.08);
  const bottom = Math.min(1, y + height * 1.42);
  const crop = intake.crop;
  drawWorksheetCrop(sample, false, {
    x: crop.x + left * crop.width, y: crop.y + top * crop.height,
    width: (right - left) * crop.width, height: (bottom - top) * crop.height,
  });
  sample.dataset.crop = stamp;
}

function drawStudentGuide({ outline, vertices }) {
  const [x, y, width, height] = outline;
  const left = Math.max(0, x - width * .24), top = Math.max(0, y - height * .14);
  const right = Math.min(1, x + width * 1.24), bottom = Math.min(1, y + height * 1.24);
  const crop = intake.crop;
  drawWorksheetCrop(byId('triangle-student-canvas'), false, {
    x: crop.x + crop.width * left, y: crop.y + crop.height * top,
    width: crop.width * (right - left), height: crop.height * (bottom - top),
  });
  for (const [i, [px, py]] of vertices.entries()) {
    cornerButtons[i].style.setProperty('--corner-x', 100 * (px - left) / (right - left) + '%');
    cornerButtons[i].style.setProperty('--corner-y', 100 * (py - top) / (bottom - top) + '%');
  }
}

function renderStudentReview({ guide, scene }) {
  const visible = Boolean(guide && intake.student);
  const action = byId('triangle-student-open');
  action.hidden = !guide || visible || Boolean(scene);
  action.setAttribute('aria-expanded', String(visible));
  byId('triangle-student').hidden = !visible;
  if (!visible) return;
  const { corner } = intake.student;
  for (const [i, control] of cornerButtons.entries()) {
    control.setAttribute('aria-pressed', String(i === corner));
    const label = geometryText('studentCornerButton', { point: i + 1 });
    control.setAttribute('aria-label', label);
    setText(cornerChoices[i], journey('cornerChoice', { point: i + 1 }));
    cornerChoices[i].setAttribute('aria-label', label);
    cornerChoices[i].setAttribute('aria-pressed', String(i === corner));
  }
  byId('triangle-student-readings').hidden = corner === null;
  if (corner === null) return;
  const other = [0, 1, 2].filter((index) => index !== corner);
  setText(byId('triangle-student-label-one-caption'), geometryText('studentVertexLabel', { point: other[0] + 1 }));
  setText(byId('triangle-student-label-two-caption'), geometryText('studentVertexLabel', { point: other[1] + 1 }));
  const [first, right, last] = inputValues(studentLabels).map(normalizePointLabel);
  setText(byId('triangle-student-leg-one-name'), geometryText('leg', { side: (first || '?') + (right || '?') }));
  setText(byId('triangle-student-leg-two-name'), geometryText('leg', { side: (right || '?') + (last || '?') }));
  const allNamed = [first, right, last].every((part) => /^[A-Z]$/u.test(part)) && new Set([first, right, last]).size === 3;
  const sides = allNamed ? [first + right, right + last, first + last] : [];
  const previous = [...targetSide.options].slice(1).map(({ value }) => value).join(',');
  if (!targetSide.options.length || previous !== sides.join(',')) {
    targetSide.replaceChildren(...['', ...sides].map((side) => {
      const option = element('option', '', side || geometryText('studentTarget'));
      option.value = side;
      return option;
    }));
  } else {
    setText(targetSide.options[0], geometryText('studentTarget'));
  }
  targetSide.disabled = !allNamed;
}

function renderTriangleReview(visible) {
  byId('triangle-review').hidden = !visible;
  const review = visible ? reviewTriangleCrop() : {};
  const pendingCrop = cropPercentDraft().pending;
  const checked = Boolean(review.scene && intake.checkedRevision === intake.revision &&
    (!intake.layout || intake.confirmedRegion) && !pendingCrop);
  const confirm = byId('image-confirm');
  const text = extracted.value.trim();
  const scope = intake.file && text && checkedWorksheetScope(text);
  const waiting = !text || Boolean(intake.file && (pendingCrop || intake.controller || intake.finding ||
    (intake.layout && !intake.confirmedRegion)));
  confirm.hidden = Boolean(scope || waiting || (visible && !checked));
  renderPhotoEvidence(checked);
  if (scope) showWorksheetIssue(scope);
  setText(confirm, visible ? geometryText(review.source ? 'studentStart' : 'continue')
    : needsDiagram() ? worksheetText('referenceOnly') : intake.reviewing ? journey('beginLesson') : ui('确认题面并继续'));
  const markCandidate = proofForCrop()?.status === 'marked';
  byId('triangle-no-square').hidden = !visible || !(review.guide || markCandidate) || Boolean(intake.studentDeclined);
  byId('worksheet-facts').hidden = !needsDiagram() || Boolean(visible && (
    review.guide || intake.studentDeclined || ['marked', 'no-mark', 'outline'].includes(proofForCrop()?.status)));
  renderStudentReview(review);
  const status = byId('triangle-status');
  const conflict = byId('triangle-text-conflict');
  const atText = visible && review.status === 'conflict';
  if (atText && status.parentElement !== conflict) conflict.prepend(status);
  if (!atText && status.parentElement === conflict) byId('triangle-heading').after(status);
  conflict.hidden = !atText;
  extracted.setAttribute('aria-describedby', atText ? 'worksheet-review-issue triangle-status' : 'worksheet-review-issue');
  if (!visible) return;
  status.hidden = !review.status;
  setText(status, triangleStatusMessage(review.status));
  const proof = proofForCrop();
  const marked = proof?.status === 'marked' && !intake.student && !intake.studentDeclined &&
    review.status !== 'figureOwnership';
  setText(byId('triangle-heading'), marked || intake.student ? geometryText('title') : worksheetText('diagramTitle'));
  const points = marked ? trianglePointReview(proof, extracted.value) : [];
  const statuses = marked ? [geometryText('mark'), ...points.map(({ value, inferred }) =>
    value ? geometryText(inferred ? 'inferred' : 'recognized', { value }) : geometryText('labelUnknown'))] : [];
  const [first = '?', right = '?', last = '?'] = points.map(({ value }) => value || '?');
  const readings = marked ? proof.legs : [];
  const zoomed = readings.filter(reading => reading.bounds && (reading.separator || !reading.value));
  const cue = byId('triangle-leg-cue');
  cue.hidden = !zoomed.length;
  setText(cue, geometryText(zoomed.some(reading => !reading.value) ? 'readLength' : 'checkDecimal'));
  for (const [index, side] of [first + right, right + last].entries()) {
    const input = legFields[index];
    const reading = readings[index];
    setText(byId(input.id + '-label'), geometryText('leg', { side }));
    renderLegEvidence(input, reading, side);
    if (marked) {
      const { value } = reading;
      statuses.push(geometryText('leg', { side }) + ' · ' +
        (value ? geometryText('recognized', { value }) : geometryText('labelUnknown')));
    }
  }
  byId('triangle-evidence').replaceChildren(...statuses.map((entry) => element('li', '', entry)));
  byId('triangle-lengths').hidden = !marked;
  byId('triangle-verify-wrap').hidden = !review.scene;
  byId('triangle-verify').checked = checked;
  setText(byId('triangle-verify-caption'), geometryText(review.source ? 'studentVerify' : 'verify'));
}

function clearStudentReadings() {
  for (const field of [...studentLabels, ...studentLengths]) field.value = '';
  targetSide.replaceChildren();
  targetSide.disabled = true;
}

function clearStudentReview() {
  intake.student = null;
  intake.studentDeclined = false;
  clearStudentReadings();
  byId('triangle-student-canvas').width = 0;
}

function stopWorksheetFinding() {
  intake.finding?.abort();
  intake.finding = null;
}

async function findWorksheet() {
  if (!intake.file || intake.finding || intake.controller || typeof imageIntake.detectWorksheet !== 'function') return;
  const controller = new AbortController();
  intake.finding = controller;
  intake.confirmedRegion = false;
  refreshWorksheetReview();
  let result;
  try {
    result = await imageIntake.detectWorksheet(intake.file, { language: byId('ocr-language').value, signal: controller.signal });
  } catch {
    result = { status: 'manual', candidates: [], flags: [] };
  }
  void pwa.refreshReadiness?.();
  if (intake.finding !== controller || controller.signal.aborted || !imageDialog.open) return;
  intake.finding = null;
  if (result.status === 'cancelled') {
    refreshWorksheetReview();
    return;
  }
  intake.layout = result;
  const number = byId('worksheet-number').value.trim();
  const matches = result.candidates.filter((item) => String(item.number) === number);
  const suggested = number
    ? (matches.length === 1 ? matches[0] : null)
    : (!extracted.value.trim() && result.candidates.find(({ id }) => id === result.suggestedId));
  intake.numberMissing = Boolean(number && !suggested);
  if (suggested) pickWorksheet(suggested);
  refreshWorksheetReview({ draw: true });
}

function stopOcr() {
  intake.controller?.abort();
  intake.controller = null;
  startOcr.disabled = !intake.file;
  showOcrProgress();
}

function cleanImage() {
  stopOcr();
  stopWorksheetFinding();
  if (intake.url) URL.revokeObjectURL(intake.url);
  imagePreview.onload = null;
  imagePreview.onerror = null;
  imagePreview.removeAttribute('src');
  intake.url = null;
  intake.file = null;
  intake.preview = null;
  intake.selection = null;
  showPhotoLoadIssue();
  byId('photo-reimport-notice').hidden = true;
  intake.drag = null;
  intake.layout = null;
  intake.candidateId = null;
  intake.confirmedRegion = false;
  intake.numberMissing = intake.changed = intake.reviewing = false;
  byId('worksheet-number').value = '';
  resetCropProof();
  byId('worksheet-needs-diagram').checked = false;
  setFacts();
  byId('worksheet-selected-canvas').width = 0;
  intake.detectedText = '';
  intake.ocrTried = intake.manuallyEdited = false;
  intake.heldDrafts = [];
  setText(byId('photo-draft-text'), '');
  byId('photo-draft-recovery').querySelector('details').open = false;
  byId('crop-stage').hidden = true;
  byId('crop-detail').hidden = true;
  byId('crop-detail').open = false;
  startOcr.disabled = true;
  writeOcrWarnings();
  extracted.value = '';
  extracted.setCustomValidity('');
  showWorksheetIssue();
  if (intake.correction && !intake.committed) harness.cancelDraft();
  intake.correction = false;
  intake.committed = false;
  refreshWorksheetReview();
}

function resetCropProof() {
  intake.revision += 1;
  intake.proof = null;
  intake.checkedRevision = null;
  byId('triangle-verify').checked = false;
  clearStudentReview();
  for (const field of legFields) {
    field.value = '';
    renderLegEvidence(field, null);
  }
}

function updateCrop(next, { invalidate = true, candidateId = null } = {}) {
  const { x, y, width, height } = next;
  const same = candidateId === intake.candidateId && Object.keys(next).every((key) => next[key] === intake.crop[key]);
  if (!same && invalidate) {
    stopOcr();
    stopWorksheetFinding();
    intake.confirmedRegion = false;
    intake.reviewing = false;
    if (!candidateId) intake.numberMissing = false;
    keepTypedDraft();
    intake.changed ||= Boolean(extracted.value || needsDiagram() || Object.values(readFacts()).some(Boolean));
    intake.detectedText = '';
    intake.ocrTried = intake.manuallyEdited = false;
    extracted.value = '';
    extracted.setCustomValidity('');
    showWorksheetIssue();
    byId('worksheet-needs-diagram').checked = false;
    setFacts();
    resetCropProof();
    writeOcrWarnings();
  }
  intake.candidateId = candidateId;
  intake.crop = next;
  cropBox.style.left = x * 100 + '%';
  cropBox.style.top = y * 100 + '%';
  cropBox.style.width = width * 100 + '%';
  cropBox.style.height = height * 100 + '%';
  for (const [name, field] of cropFields) field.value = Number((next[name] * 100).toFixed(1));
  refreshWorksheetReview({ draw: !same });
}

function cropFrame(title, correction = false) {
  cleanImage();
  intake.correction = correction;
  refreshWorksheetReview();
  setText(byId('image-heading'), ui(title));
  setText(byId('image-hint'), ui(correction
    ? '核对所有条件。确认更正后，将从新题面重新开始。'
    : '请核对负号、上下标、分数、单位与图轴。图形关系需要用文字补全。'));
  if (!imageDialog.open) imageDialog.showModal();
}

const photoOpenError = '浏览器无法打开题图，可以直接填写题面。';

function showPhotoLoadIssue(message = '') {
  byId('photo-load-issue').hidden = !message;
  setText(byId('photo-load-message'), message ? coreText(message) : '');
}

byId('photo-load-album').addEventListener('click', () => byId('image-file').click());
byId('photo-load-manual').addEventListener('click', () => {
  extracted.focus({ preventScroll: true });
  extracted.scrollIntoView({ block: 'nearest' });
});

async function selectFile(file, { fromReference = false } = {}) {
  const replaceOpenReview = imageDialog.open && !intake.correction;
  const notice = byId('photo-reimport-notice');
  const rechecking = fromReference || (replaceOpenReview && !notice.hidden);
  const prepareReview = () => {
    cropFrame('核对题图');
    notice.hidden = !rechecking;
  };
  if (!replaceOpenReview) prepareReview();
  showPhotoLoadIssue();
  const selection = Symbol('photo selection');
  intake.selection = selection;
  const isCurrent = () => imageDialog.open && intake.selection === selection;
  let url;
  try {
    const dimensions = await imageIntake.inspectImage(file);
    if (!isCurrent()) return;
    url = URL.createObjectURL(file.slice(0, file.size, dimensions.type));
    const preview = new Image();
    preview.src = url;
    await preview.decode();
  } catch (error) {
    if (isCurrent()) showPhotoLoadIssue(url ? photoOpenError : error.message || photoOpenError);
    if (url) URL.revokeObjectURL(url);
    return;
  }
  if (!isCurrent()) {
    if (url) URL.revokeObjectURL(url);
    return;
  }

  if (replaceOpenReview) prepareReview();
  byId('ocr-language').value = state.skillId === 'japanese' ? 'jpn' : 'eng';
  describeOcrLanguage();
  updateCrop({ ...defaultCrop }, { invalidate: false });
  intake.file = file;
  intake.url = url;
  intake.preview = selection;
  imagePreview.onload = () => {
    if (!imageDialog.open || intake.preview !== selection) return;
    byId('crop-stage').hidden = false;
    byId('crop-detail').hidden = false;
    refreshWorksheetReview({ draw: true });
    if (imagePreview.naturalHeight >= 640 && imagePreview.naturalHeight >= 0.9 * imagePreview.naturalWidth) safeAction(findWorksheet);
  };
  imagePreview.src = url;
}

function coord(value) { return Math.min(1, Math.max(0, value)); }

function pointerPosition(event) {
  const bounds = imagePreview.getBoundingClientRect();
  return { x: coord((event.clientX - bounds.left) / bounds.width), y: coord((event.clientY - bounds.top) / bounds.height) };
}

cropVisual.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || !intake.file) return;
  intake.drag = { ...pointerPosition(event), id: event.pointerId };
  cropVisual.setPointerCapture(event.pointerId);
});
function drawPointerSelection(event) {
  if (event.pointerId !== intake.drag?.id) return;
  const end = pointerPosition(event);
  const width = Math.abs(intake.drag.x - end.x);
  const height = Math.abs(intake.drag.y - end.y);
  if (width < 0.05 || height < 0.05) return;
  updateCrop({ x: Math.min(intake.drag.x, end.x), y: Math.min(intake.drag.y, end.y), width, height });
}

cropVisual.addEventListener('pointermove', drawPointerSelection);
cropVisual.addEventListener('pointerup', (event) => {
  drawPointerSelection(event);
  intake.drag = null;
});
for (const type of ['pointercancel', 'lostpointercapture']) {
  cropVisual.addEventListener(type, () => { intake.drag = null; });
}
cropVisual.addEventListener('keydown', (event) => {
  const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (!intake.file || !Object.hasOwn(directions, event.key)) return;
  event.preventDefault();
  const [dx, dy] = directions[event.key].map((step) => step * .025);
  const box = { ...intake.crop };
  if (event.shiftKey) {
    box.width = Math.max(.05, Math.min(1 - box.x, box.width + dx));
    box.height = Math.max(.05, Math.min(1 - box.y, box.height + dy));
  } else {
    box.x = Math.max(0, Math.min(1 - box.width, box.x + dx));
    box.y = Math.max(0, Math.min(1 - box.height, box.y + dy));
  }
  updateCrop(box);
});

function reviewCropFields() {
  syncCropControls();
  renderTriangleReview(triangleCase());
}
for (const [, field] of cropFields) {
  field.addEventListener('input', reviewCropFields);
  field.addEventListener('change', reviewCropFields);
}
byId('apply-crop').addEventListener('click', () => {
  const { pending, crop } = cropPercentDraft();
  if (!pending || !crop) return;
  updateCrop(crop);
  (intake.layout ? byId('worksheet-verify-region') : startOcr).focus();
});
byId('reset-crop').addEventListener('click', () => updateCrop({ ...defaultCrop }));

async function loadOcrDraft() {
  if (syncCropControls() || !intake.file || intake.controller || intake.finding || (intake.layout && !intake.confirmedRegion)) return;
  showPhotoLoadIssue();
  showWorksheetIssue();
  const controller = new AbortController();
  const revision = intake.revision;
  intake.controller = controller;
  startOcr.disabled = true;
  refreshWorksheetDiagram(false);
  showOcrProgress(ui('正在准备本地识别…'));
  const result = await imageIntake.recognizeImage(intake.file, {
    language: byId('ocr-language').value,
    crop: intake.crop,
    diagram: state.skillId === 'math',
    signal: controller.signal,
    onProgress({ stage }) {
      if (intake.controller !== controller || controller.signal.aborted) return;
      showOcrProgress(ui(stageLabels[stage] ?? '正在本地识别') + '…');
    },
  });
  void pwa.refreshReadiness?.();
  if (intake.controller !== controller || controller.signal.aborted || !imageDialog.open || revision !== intake.revision) return;
  intake.controller = null;
  intake.changed = false;
  intake.ocrTried = true;
  intake.reviewing = result.status === 'confirm' || result.status === 'manual';
  intake.proof = result.triangle ? { revision, result: result.triangle } : null;
  intake.checkedRevision = null;
  clearStudentReview();
  const readings = result.triangle?.legs ?? [];
  for (const [index, field] of legFields.entries()) field.value = readings[index]?.value ?? '';
  startOcr.disabled = false;
  if (result.status === 'confirm') {
    const warnings = [...result.warnings];
    if (result.text.length > extracted.maxLength) {
      intake.detectedText = '';
      if (!intake.manuallyEdited) extracted.value = '';
      warnings.push('识别文字超出长度限制。请重新圈选一道完整题目，或手动录入。');
    } else {
      intake.detectedText = result.text;
      if (!intake.manuallyEdited) extracted.value = result.text;
    }
    writeOcrWarnings(warnings, { replacesReview: true });
    showOcrProgress(ui('识别完成。请对照题图核对题面。'));
  } else {
    if (!intake.manuallyEdited) extracted.value = '';
    intake.detectedText = '';
    writeOcrWarnings(result.warnings);
    showOcrProgress(result.status === 'manual' ? ui('请填写能确认的题面。') : '');
  }
  refreshWorksheetReview({ draw: true });
  if (intake.reviewing) {
    byId('photo-review-step').tabIndex = -1;
    byId('photo-review-step').focus({ preventScroll: true });
    imageDialog.scrollTop = 0;
  }
}

startOcr.addEventListener('click', () => safeAction(loadOcrDraft));
byId('ocr-language').addEventListener('change', describeOcrLanguage);
byId('worksheet-find').addEventListener('click', () => safeAction(findWorksheet));
byId('worksheet-number').addEventListener('keydown', (event) => {
  if (event.key !== 'Enter') return;
  event.preventDefault();
  safeAction(findWorksheet);
});
byId('worksheet-retake').addEventListener('click', () => byId('camera-file').click());
byId('worksheet-retake-figure').addEventListener('click', () => byId('camera-file').click());
function adjustPhotoSelection() {
  intake.reviewing = false;
  refreshWorksheetReview({ draw: true });
  byId('crop-detail').open = true;
  cropVisual.focus({ preventScroll: true });
  cropVisual.scrollIntoView({ block: 'start' });
}
byId('worksheet-expand-figure').addEventListener('click', adjustPhotoSelection);
byId('review-recrop').addEventListener('click', adjustPhotoSelection);
byId('triangle-original-jump').addEventListener('click', () => {
  const original = byId('worksheet-selected');
  if (original.hidden) return;
  original.tabIndex = -1;
  original.focus({ preventScroll: true });
  original.scrollIntoView({ block: 'nearest' });
});
byId('worksheet-verify-region').addEventListener('change', ({ target }) => {
  intake.confirmedRegion = target.checked && !cropPercentDraft().pending;
  refreshWorksheetReview();
});
byId('worksheet-needs-diagram').addEventListener('change', () => refreshWorksheetReview({ draw: true }));
byId('triangle-student-open').addEventListener('click', () => {
  const { guide } = reviewTriangleCrop();
  if (!guide) return;
  intake.student = { corner: null };
  intake.checkedRevision = null;
  drawStudentGuide(guide);
  renderTriangleReview(true);
  cornerButtons[0].focus();
});
function pickCorner(index) {
  if (!intake.student || intake.student.corner === index || !reviewTriangleCrop().guide) return;
  clearStudentReadings();
  intake.student.corner = index;
  intake.checkedRevision = null;
  renderTriangleReview(true);
}
for (const [i, control] of cornerButtons.entries()) {
  control.addEventListener('click', () => pickCorner(i));
  cornerChoices[i].addEventListener('click', () => pickCorner(i));
}
function rejectStudentMark(reason) {
  clearStudentReview();
  intake.studentDeclined = reason;
  intake.checkedRevision = null;
  renderTriangleReview(true);
  byId('worksheet-expand-figure').focus();
}
byId('triangle-student-cannot-read').addEventListener('click', () => rejectStudentMark('unreadable'));
byId('triangle-no-square').addEventListener('click', () => rejectStudentMark('noSquare'));
byId('triangle-verify').addEventListener('change', ({ target }) => {
  intake.checkedRevision = target.checked && reviewTriangleCrop().scene ? intake.revision : null;
  renderTriangleReview(triangleCase());
});
for (const field of [...legFields, ...studentLabels, ...studentLengths, ...diagramElements()]) field.addEventListener('input', resetTriangleVerification);
targetSide.addEventListener('change', resetTriangleVerification);
function resetTriangleVerification() {
  intake.checkedRevision = null;
  renderTriangleReview(triangleCase());
}
byId('camera-button').addEventListener('click', () => byId('camera-file').click());
byId('image-button').addEventListener('click', () => byId('image-file').click());
byId('reference-reimport').addEventListener('click', () => byId('reference-file').click());
byId('worksheet-print-reading').addEventListener('input', () => {
  printFeedback = null;
  renderPrintForm(activeSession()?.problem?.triangle, printFormCrop);
});
byId('worksheet-print-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const session = activeSession();
  const crop = currentCrop(session);
  const problem = session?.problem;
  if (!crop || crop !== printFormCrop || !problem?.triangle) return;
  const input = byId('worksheet-print-reading');
  const button = byId('worksheet-print-confirm');
  const value = input.value;
  if (button.disabled) return;
  if (!checkedHypotenusePrint(problem.triangle, value)) {
    printFeedback = 'printInvalid';
    renderPrintForm(problem.triangle, crop);
    input.focus();
    return;
  }
  button.disabled = true;
  safeAction(async () => {
    try {
      const accepted = harness.confirmHypotenusePrint(value, problem);
      await storage.whenSaved();
      if (printFormCrop !== crop) return;
      printFeedback = accepted && !storage.studyConflict() ? 'printConfirmed' : 'printSaveFailed';
      if (printFeedback === 'printConfirmed' && input.value === value) input.value = '';
      renderPrintForm(problem.triangle, crop);
    } finally {
      button.disabled = false;
    }
  });
});
byId('reference-file').addEventListener('change', ({ target }) => {
  const file = target.files?.[0];
  const session = activeSession();
  target.value = '';
  if (!file || !showPhotoReference(session)) return;
  safeAction(() => {
    const active = activeSession();
    if (active?.id !== session.id || active.problem?.revision !== session.problem.revision) return;
    byId('worksheet-reference').open = false;
    return selectFile(file, { fromReference: true });
  });
});
for (const id of ['camera-file', 'image-file']) byId(id).addEventListener('change', (event) => {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (file) safeAction(() => selectFile(file));
});
question.addEventListener('paste', (event) => {
  const file = Array.from(event.clipboardData?.files ?? []).find(({ type }) => type.startsWith('image/'));
  if (file) {
    event.preventDefault();
    safeAction(() => selectFile(file));
  }
});

byId('edit-problem').addEventListener('click', () => {
  const previous = activeSession()?.problem;
  const current = previous?.text;
  if (!current) return;
  cropFrame('纠正题面', true);
  if (!harness.editProblem()) {
    imageDialog.close();
    return;
  }
  extracted.value = current;
  if (previous.diagramFacts) {
    byId('worksheet-needs-diagram').checked = true;
    setFacts(previous.diagramFacts);
  }
  refreshWorksheetReview();
  extracted.focus();
});
imageDialog.addEventListener('close', () => {
  if (!imageDialog.open) cleanImage();
});
extracted.addEventListener('input', () => {
  intake.manuallyEdited = Boolean(extracted.value.trim());
  extracted.setCustomValidity('');
  showWorksheetIssue();
  intake.checkedRevision = null;
  refreshWorksheetDiagram(byId('worksheet-selected').hidden);
});

byId('confirm-image').addEventListener('submit', (event) => {
  event.preventDefault();
  const text = extracted.value.trim();
  if (!text || text.length > extracted.maxLength) {
    extracted.setCustomValidity(ui('请填写一道完整题目，包括已知条件和所求内容。'));
    extracted.reportValidity();
    return;
  }
  if (cropPercentDraft().pending) {
    syncCropControls();
    byId('crop-detail').open = true;
    const pendingField = cropFields.find(([name, field]) =>
      field.valueAsNumber !== Number((intake.crop[name] * 100).toFixed(1)));
    pendingField?.[1].focus();
    return;
  }
  if (intake.finding || intake.layout && !intake.confirmedRegion) {
    const status = byId('worksheet-status');
    status.hidden = false;
    setText(status, worksheetText('regionNeeded'));
    byId(intake.finding ? 'worksheet-find' : 'worksheet-verify-region').focus();
    return;
  }
  const scopeIssue = checkedWorksheetScope(text);
  if (scopeIssue) {
    showWorksheetIssue(scopeIssue);
    extracted.focus();
    return;
  }
  const diagram = needsDiagram();
  const facts = diagram ? readFacts() : undefined;
  const originalTriangle = intake.correction ? activeSession()?.problem?.triangle : null;
  if (originalTriangle && !matchesTriangleProblem(originalTriangle, text, facts)) {
    showWorksheetIssue(TRIANGLE_CONFLICT);
    extracted.focus();
    return;
  }
  let triangle, diagramSource;
  if (triangleCase()) {
    const review = reviewTriangleCrop();
    triangle = review.scene;
    diagramSource = review.source;
    if (!triangle || intake.checkedRevision !== intake.revision) {
      const status = byId('triangle-status');
      setText(status, triangleStatusMessage(triangle ? 'verifyFirst' : review.status || 'studentHelp'));
      status.hidden = false;
      status.tabIndex = -1;
      status.focus();
      return;
    }
    facts.points = triangle.points.join(', ');
    facts.rightAngle = '∠' + triangle.points.join('') + ' = 90°';
  }
  let original;
  if (intake.file) {
    const canvas = document.createElement('canvas');
    if (drawWorksheetCrop(canvas)) original = canvas;
  } else if (intake.correction) {
    original = currentCrop(activeSession())?.canvas;
  }
  const editing = intake.correction;
  if (!editing) {
    if (showHome) beginFresh();
    harness.setDraft({ text, warnings: intake.warnings });
  }
  const target = activeSession();
  intake.committed = true;
  imageDialog.close();
  safeAction(async () => {
    await harness.confirmDraft(text, { diagramFacts: facts, triangle, diagramSource });
    const active = activeSession();
    const revised = active?.id === target?.id && active?.problem?.confirmed &&
      active.problem.revision > (target?.problem?.revision ?? 0);
    if (original && revised && showPhotoReference(active)) {
      retainCrop(active, original);
      renderWorksheetReference(active);
    }
    if (!routeDialog.open) focusCurrentReply();
  });
});

question.addEventListener('invalid', event => {
  if (!question.value.trim()) {
    event.preventDefault();
    showQuestionRequired();
  }
});
extracted.addEventListener('invalid', () => {
  extracted.setCustomValidity(extracted.value.trim() ? '' : ui('请填写一道完整题目，包括已知条件和所求内容。'));
});

const languageDialog = byId('language-dialog');
for (const { id: locale, label } of LOCALES) {
  const choice = button(label, 'language-choice secondary');
  choice.lang = locale;
  choice.dataset.locale = locale;
  choice.addEventListener('click', () => {
    setLocale(locale);
    persistView();
    question.setCustomValidity('');
    extracted.setCustomValidity('');
    presentLocale();
    languageDialog.close();
  });
  byId('language-list').append(choice);
}
byId('language-button').addEventListener('click', () => {
  languageDialog.querySelector('button[autofocus]')?.removeAttribute('autofocus');
  languageDialog.querySelector('[aria-pressed="true"]')?.setAttribute('autofocus', '');
  languageDialog.showModal();
});

function presentLocale() {
  announce('');
  const locale = getLocale();
  document.documentElement.lang = locale;
  document.title = t('brand');
  setText(byId('brand-descriptor'), t('brand').replace(/^CF NEXT\s*/u, ''));
  translateDocument(document);
  describeOcrLanguage();
  onlineFocus.relabel();
  modelSetup.relabel();
  renderStudyReceipt();
  renderStudyStorage();
  for (const node of document.querySelectorAll('[data-worksheet]')) setText(node, worksheetText(node.dataset.worksheet));
  for (const node of document.querySelectorAll('[data-geometry]')) setText(node, geometryText(node.dataset.geometry));
  for (const node of document.querySelectorAll('[data-journey]')) setText(node, journey(node.dataset.journey));
  for (const node of document.querySelectorAll('[data-worksheet-aria]')) node.setAttribute('aria-label', worksheetText(node.dataset.worksheetAria));
  refreshWorksheetReview();
  const figureText = (key) => teachingStepText(key, {}, locale);
  byId('visual-views').setAttribute('aria-label', figureText('views'));
  setText(byId('visual-live'), figureText('liveView'));
  setText(byId('visual-steps'), figureText('stepsView'));
  teachingPlayer.setLocale(locale);
  setPwaLocale(locale);
  setText(byId('language-indicator'), getLocaleInfo(locale).indicator);
  for (const choice of byId('language-list').children) choice.setAttribute('aria-pressed', String(choice.dataset.locale === locale));
  for (const item of nav.children) setText(item.querySelector('.subject-label'), subjectName(item.dataset.subject));
  render(state);
  sceneView.refreshLocale?.();
  renderDevice();
}

for (const node of document.querySelectorAll('[data-icon]')) node.prepend(icon(node.dataset.icon));
for (const node of document.querySelectorAll('[data-icon-after]')) node.append(icon(node.dataset.iconAfter));

const pwa = startPwa((status) => {
  pwaStatus = status;
  renderDevice();
});
byId('install-app').addEventListener('click', () => safeAction(async () => {
  const result = await pwa.install();
  installStatus = result === 'dismissed' ? 'pwa.installDismissed' : null;
  renderDevice();
}));

presentLocale();
if (routeDraft) {
  resetQuestion(routeDraft.text);
  byId('question-recovered').hidden = false;
  requestAnimationFrame(() => question.scrollIntoView({ block: 'nearest' }));
} else if (!showHome) requestAnimationFrame(() => resumeLesson(activeSession(), { focus: false }));
void onlineFocus.refresh();

function interruptOnlineFocus() {
  if (state.pending?.type === 'online-focus') harness.cancelPending();
}
