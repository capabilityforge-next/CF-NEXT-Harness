import test from 'node:test';
import assert from 'node:assert/strict';
import { createHarness } from '../web/core/harness.mjs';
import { isExplicitRevealRequest, isHintRequest } from '../web/core/tutor.mjs';
import { LOCALES, coreText, hasTranslation } from '../web/i18n/index.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';

function createLearner(skill, level) {
  const values = new Map();
  const storage = {
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, value); },
    removeItem(key) { values.delete(key); },
  };
  const harness = createHarness({ storage });
  harness.setSkill(skill);
  harness.setProfile(skill, { level, ageBand: 'adult' });
  return { harness, storage };
}

function active(harness) {
  const state = harness.getState();
  return state.sessions.find(({ id }) => id === state.activeId);
}

function latest(harness) {
  return active(harness).messages.at(-1);
}

const original = 'The ferry stopped running, so we took a bus.';
const rewritten = [
  'We took a bus because the ferry stopped running.',
  'Because the ferry stopped running, we took a bus.',
];
const hintRequests = [
  ['en', 'Now try this new sentence without showing me the answer first: ‘' + original + '’', 'Show me the answer.'],
  ['es', 'Prueba esta oración nueva sin mostrarme la respuesta primero: «' + original + '»', 'Muéstrame la respuesta.'],
  ['zh-Hans', '这道新句先别给出答案：「' + original + '」', '显示答案。'],
  ['zh-Hant', '這個新句子先別顯示解答：「' + original + '」', '顯示解答。'],
  ['ja', '次の文は答えを先に見せないでください。「' + original + '」', '答えを見せてください。'],
  ['ko', '정답을 먼저 보여 주지 마세요. ‘' + original + '’', '정답을 보여 주세요.'],
];

test('explicit no-spoiler requests anchor on the supplied English in all six locales', async () => {
  for (const [locale, question, reveal] of hintRequests) {
    const { harness } = createLearner('english', 'A2');
    await harness.ask('Compare because and so.');
    assert.equal(await harness.explain(), true);
    assert.equal(isHintRequest(question), true, locale);
    assert.equal(isExplicitRevealRequest(question), false, locale);
    assert.equal(await harness.ask(question), true, locale);
    assert.equal(active(harness).stage, 'hint', locale);
    assert.equal(active(harness).problem.text, question, locale);
    assert.ok(active(harness).messages.some((message) => message.role === 'user' && message.text === question), locale);
    const hint = learningTurn(latest(harness), locale);
    assert.equal(hint.hasLegacyProse, false, locale);
    assert.deepEqual(hint.parts.map(({ lang }) => lang), ['en', locale], locale);
    assert.equal(hint.parts[0].text, original, locale);
    for (const answer of rewritten) assert.equal(hint.text.includes(answer), false, locale);
    assert.doesNotMatch(hint.text, /\bAri\b/u, locale);
    assert.equal(isExplicitRevealRequest(reveal), true, locale);
    assert.equal(await harness.ask(reveal), true, locale);
    const explanation = learningTurn(latest(harness), locale);
    assert.equal(explanation.phase, 'explain', locale);
    assert.equal(explanation.hasLegacyProse, false, locale);
    for (const answer of rewritten) {
      assert.ok(explanation.parts.some(({ text, lang }) => text === answer && lang === 'en'), locale);
    }
  }
});

test('a saved hint keeps rewrites gated and a transfer answer is scored independently', async () => {
  const { harness, storage } = createLearner('english', 'A2');
  const [, question] = hintRequests[0];
  await harness.ask(question);
  const reopened = createHarness({ storage });
  await reopened.ask('Why?');
  assert.equal(active(reopened).problem.text, question);
  assert.equal(active(reopened).stage, 'hint');
  assert.equal(isExplicitRevealRequest('Why?'), false);
  for (const { role, text } of active(reopened).messages) {
    if (role === 'assistant') for (const answer of rewritten) assert.equal(text.includes(answer), false);
  }

  assert.equal(reopened.startPractice(), true);
  const exercise = active(reopened).exercise;
  assert.doesNotMatch(exercise.prompt, /ferry|we took a bus/iu);
  const expected = /-(so|because)$/u.exec(exercise.id)?.[1];
  assert.ok(expected && exercise.choices.includes(expected));
  const result = reopened.submitPractice(expected, 'I separated the cause and the result.');
  assert.equal(result.correct, true);
  assert.equal(result.independent, true);
  assert.equal(active(reopened).stage, 'hint');
  assert.equal(await reopened.explain(), true);
  for (const answer of rewritten) assert.ok(latest(reopened).text.includes(answer));
});

test('requests about one connector form give the matching rewrite in the remembered sentence', async () => {
  const { harness } = createLearner('english', 'A2');
  const phrase = '“The match stopped because the field was flooded.” Which clause gives the cause? Give me a hint.';
  await harness.ask(phrase);
  await harness.explain();
  const id = active(harness).id;
  const forms = [
    ['Rewrite my sentence with so and keep the same cause and result.',
      'The field was flooded, so the match stopped.', 'Because the field was flooded, the match stopped.'],
    ['Can the because clause go first? Explain the comma.',
      'Because the field was flooded, the match stopped.', 'The field was flooded, so the match stopped.'],
  ];
  for (const [question, expected, other] of forms) {
    assert.equal(await harness.ask(question), true);
    assert.equal(active(harness).id, id);
    for (const { id: locale } of LOCALES) {
      const reply = learningTurn(latest(harness), locale);
      assert.equal(reply.hasLegacyProse, false, locale);
      assert.ok(reply.parts.some(({ lang, text }) => lang === 'en' && text === expected), locale);
      assert.ok(!reply.text.includes(other), locale);
    }
  }
});

test('Japanese N5 keeps the edited action and an existence contrast in one particle lesson', async () => {
  const { harness, storage } = createLearner('japanese', 'N5');
  const originalJapanese = '昨日、駅で新聞を読みました';
  const editedJapanese = '昨日、公園で新聞を読みました';
  const contrastQuestion = '「駅にいます」のにとどう違いますか';
  assert.equal(await harness.ask(originalJapanese), true);
  assert.equal(await harness.explain(), true);
  assert.equal(active(harness).topicId, 'particles');
  await harness.ask('公園に変えてください。');
  assert.ok(learningTurn(latest(harness), 'en').parts.some(({ text, lang }) => text === editedJapanese && lang === 'ja'));
  const reopened = createHarness({ storage });
  assert.equal(await reopened.ask(contrastQuestion), true);
  assert.equal(reopened.getState().sessions.length, 1);
  assert.equal(active(reopened).topicId, 'particles');
  const message = latest(reopened);
  assert.equal(message.evidence[0].id, 'japanese.particles.place-contrast');
  assert.equal(active(reopened).messages.at(-2).text, contrastQuestion);

  for (const { id } of LOCALES) {
    const compared = learningTurn(message, id);
    assert.equal(compared.hasLegacyProse, false, id);
    assert.deepEqual(compared.parts.slice(1), [
      { text: editedJapanese, lang: 'ja' },
      { text: '駅にいます', lang: 'ja' },
    ], id);
    assert.deepEqual(compared.parts[0].runs.filter(({ lang }) => lang === 'ja').map(({ text }) => text), ['公園で', '駅に', 'います'], id);
    assert.doesNotMatch(compared.text, /ノート|notebook/iu, id);
  }
  assert.match(learningTurn(message, 'en').text, /where an action happens.*where a person or an animal is/u);
  await reopened.ask('How is 「学校にあります」 different?');
  assert.equal(latest(reopened).evidence[0].id, 'japanese.particles.place-contrast');
  assert.match(learningTurn(latest(reopened), 'en').text, /where an object is/u);

  await reopened.ask('「学校に行きます」のにとどう違いますか');
  const destination = latest(reopened);
  assert.equal(destination.source, 'verified');
  assert.equal(active(reopened).topicId, 'particles');
  assert.match(learningTurn(destination, 'en').text, /学校に.*destination/u);
  assert.match(learningTurn(destination, 'en').text, /公園で.*where the activity happens/u);
  await reopened.ask(contrastQuestion);
  assert.ok(learningTurn(latest(reopened), 'en').parts.some(({ text, lang }) => text === editedJapanese && lang === 'ja'));
});

test('Japanese reading labels are localized while hiragana remains tagged as Japanese', async () => {
  const { harness } = createLearner('japanese', 'N5');
  await harness.ask('读一条 N5 短句：図書館');
  assert.equal(await harness.explain(), true);
  const labels = {
    en: 'Reading: ', es: 'Lectura: ', 'zh-Hans': '读法 ', 'zh-Hant': '讀法　', ja: '読み方　', ko: '읽기: ',
  };
  const pronunciation = 'きのう としょかんで ほんを よみました。';
  const source = 'きのう 図書館で 本を 読みました。';
  for (const { id } of LOCALES) {
    const localized = learningTurn(latest(harness), id);
    assert.equal(localized.hasLegacyProse, false, id);
    assert.ok(localized.parts.some(({ text, lang }) => text === source && lang === 'ja'), id);
    const reading = localized.parts.find(({ text }) => text.endsWith(pronunciation));
    assert.equal(reading?.text, labels[id] + pronunciation, id);
    assert.equal(reading?.lang, id, id);
    assert.deepEqual(
      reading.runs.filter(({ lang }) => lang === 'ja').map(({ text }) => text),
      [pronunciation],
      id,
    );
  }
});
