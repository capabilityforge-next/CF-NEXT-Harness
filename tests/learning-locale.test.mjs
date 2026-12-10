import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { learningCoverage, learningEvidence, learningExercise, learningTopic, learningTurn } from '../web/i18n/learning.mjs';
import { SKILLS, createPractice, gradePractice, packs } from '../web/skills/index.mjs';
import { LOCALES } from '../web/i18n/index.mjs';

const locales = LOCALES.map(({ id }) => id);

test('every built-in topic has six display presentations and an untouched lesson starter', () => {
  for (const skill of Object.values(SKILLS)) {
    assert.equal(new Set(locales.map((locale) => learningCoverage(skill, locale))).size, locales.length, skill.id);
    for (const topic of skill.topics) {
      for (const locale of locales) {
        const display = learningTopic(skill, topic, locale);
        assert.equal(display.id, topic.id);
        assert.equal(display.starter, topic.starter);
        assert.equal(display.displayLocale, locale, skill.id + ':' + topic.id);
        assert.ok(display.title && display.description);
      }
    }
  }
});

const levels = {
  math: [{ grade: 7 }, { grade: 9 }],
  physics: [{ grade: 7 }, { grade: 9 }],
  chemistry: [{ grade: 7 }, { grade: 9 }],
  science: [{ grade: 7 }, { grade: 9 }],
  english: [{ level: 'A1' }, { level: 'A2' }, { level: 'B1' }],
  japanese: [{ level: 'beginner' }, { level: 'N5' }, { level: 'N4' }],
};

function practiceVariants() {
  const results = new Map();
  for (const skill of Object.values(SKILLS)) {
    // Pack practice translations travel with session.exercise.copy and are covered by the pack tests.
    for (const topic of skill.topics.filter(({ id }) => !packs.get(skill.id, id))) {
      for (const settings of levels[skill.id]) {
        for (let index = 0; index < 50; index += 1) {
          const exercise = createPractice({
            skillId: skill.id, topicId: topic.id, settings,
            seed: 'localized-curriculum-' + index, attempt: index,
          });
          assert.ok(exercise?.prompt, skill.id + ':' + topic.id);
          results.set(exercise.id, exercise);
        }
      }
    }
  }
  return results;
}

test('generated practice localizes prompts, hints, retries and correct feedback while grading uses original values', () => {
  const variants = practiceVariants();
  for (const id of [
    'english:reading:repair', 'english:reading:parcel', 'english:reading:community-board',
    'japanese:reading:clinic', 'japanese:reading:course-room', 'japanese:reading:library-return',
    'science:variables:salt-temperature',
  ]) assert.ok(variants.has(id), id);
  assert.ok([...variants.keys()].some((id) => id.startsWith('physics:distance:segments-')));
  assert.ok([...variants.keys()].some((id) => id.startsWith('chemistry:balance:four-')));
  for (const exercise of variants.values()) {
    const base = { id: exercise.id, prompt: exercise.prompt, choices: exercise.choices ?? [] };
    const grade = gradePractice(exercise, exercise.answer);
    assert.equal(grade.correct, true, exercise.id);
    const retry = gradePractice(exercise, 'incorrect-test-response');
    assert.equal(retry.correct, false, exercise.id);
    for (const locale of locales) {
      const open = learningExercise({ ...base, status: 'open', hintUsed: false }, locale);
      assert.deepEqual(open.choices, base.choices);
      assert.ok(open.promptParts.every(({ text, lang }) => text.trim() && lang), exercise.id);
      assert.ok([locale, 'en', 'ja'].includes(open.promptLocale), exercise.id + '/' + locale);
      assert.equal(open.choiceLabels.length, base.choices.length);
      if (exercise.skillId === 'science' && base.choices.length > 0) {
        assert.equal(open.choiceLocales.every((language) => language === locale), true);
        for (const [index, value] of base.choices.entries()) {
          assert.ok(open.choiceLabels[index]);
          assert.equal(gradePractice(exercise, value).correct, value === exercise.answer);
        }
      }
      const hint = learningExercise({ ...base, status: 'open', hintUsed: true, feedback: exercise.hint }, locale);
      assert.equal(hint.feedbackLocale, locale, exercise.id);
      if (locale === 'zh-Hans') assert.equal(hint.feedback, exercise.hint, exercise.id);
      else assert.notEqual(hint.feedback, exercise.hint, exercise.id);
      const retryDisplay = learningExercise({
        ...base, status: 'retry', hintUsed: true, feedback: retry.feedback, attempts: [{ feedback: retry.feedback }],
      }, locale);
      assert.equal(retryDisplay.feedbackLocale, locale, exercise.id);
      assert.notEqual(retryDisplay.feedback, hint.feedback, exercise.id);
      const correct = learningExercise({ ...base, status: 'correct', feedback: grade.feedback }, locale);
      assert.equal(correct.feedbackLocale, locale, exercise.id);
      if (locale === 'zh-Hans') assert.equal(correct.feedback, grade.feedback, exercise.id);
      else assert.notEqual(correct.feedback, grade.feedback, exercise.id);
      if (exercise.skillId === 'chemistry') {
        const formula = /[A-Z][A-Z0-9₀-₉ +→]*[₀-₉][A-Z0-9₀-₉ +→]*/u.exec(exercise.prompt)?.[0];
        assert.ok(formula && open.prompt.includes(formula), exercise.id + ' formula changed');
      }
    }
  }
});

test('target-language passages and answer values remain original across locale changes', () => {
  for (const [skillId, level, language] of [
    ['english', 'A1', 'en'], ['english', 'B1', 'en'], ['japanese', 'N5', 'ja'], ['japanese', 'N4', 'ja'],
  ]) {
    const exercise = createPractice({ skillId, topicId: 'reading', settings: { level }, seed: level });
    const [passage, question] = exercise.prompt.split('\n\n');
    for (const locale of ['es', 'zh-Hans', 'zh-Hant']) {
      const display = learningExercise(exercise, locale);
      assert.deepEqual(display.promptParts[0], { text: passage, lang: language });
      assert.deepEqual(display.choiceLabels, exercise.choices);
      assert.ok(display.choiceLocales.every((value) => value === language));
      if (level === 'B1' || level === 'N4') assert.deepEqual(display.promptParts[1], { text: question, lang: language });
      else assert.equal(display.promptParts[1].lang, locale);
    }
  }
});

test('legacy chemical notation still displays and unrecognized exercise material is kept as is', () => {
  const legacy = {
    id: 'chemistry:balance:AB3',
    prompt: '只改前面的系数，配平抽象粒子式 A2 + B2 → AB3。从左到右填三个最小正整数，用空格隔开。',
    status: 'correct', feedback: '正确。令左右两边 A 和 B 分别相等，得到比例 1、3、2；用这一组系数再核对两侧原子。',
    choices: [],
  };
  assert.match(learningExercise(legacy, 'en').prompt, /A2 \+ B2 → AB3/u);
  assert.match(learningExercise(legacy, 'en').feedback, /1 : 3 : 2/u);
  const original = { ...legacy, prompt: 'Original text outside the reviewed exercise.' };
  const outside = learningExercise(original, 'es');
  assert.equal(outside.prompt, original.prompt);
  assert.equal(outside.feedback, original.feedback);
});

test('math explanation languages follow the interface while the original scene and learner turn are kept', async () => {
  const harness = createHarness({ storage: null });
  assert.equal(await harness.openTopic('linear'), true);
  const question = 'Change slope to -3, x=2';
  assert.equal(await harness.ask(question), true);
  const session = harness.getState().sessions[0];
  assert.equal(session.scene.m, -3);
  assert.equal(session.scene.b, 1);
  assert.equal(session.scene.focusX, 2);
  const [learner, answer] = session.messages.slice(-2);
  for (const locale of locales) {
    const display = learningTurn(answer, locale);
    assert.equal(display.displayLocale, locale);
    assert.equal(display.hasLegacyProse, false);
    assert.ok(display.parts.every(({ lang }) => lang === locale));
    assert.match(display.text, /x=2.*y=-5/u);
    assert.equal(learningTurn(learner, locale).text, question);
    const source = learningEvidence(answer.evidence[0], locale);
    assert.equal(source.displayLocale, locale);
    assert.equal(source.id, 'math.linear');
  }
});

test('original prose has an explicit language when an authored presentation is unavailable', () => {
  const text = '這段來源原文需要保留';
  const lesson = { role: 'assistant', source: 'verified', text, evidence: [{ id: 'math.linear' }] };
  const display = learningTurn(lesson, 'es');
  assert.equal(display.text, text);
  assert.equal(display.displayLocale, 'zh-Hans');
  assert.equal(display.hasLegacyProse, true);
  const external = { role: 'assistant', source: 'remote', text: 'Unknown presentation response' };
  assert.deepEqual(learningTurn(external, 'es'), external);
});
