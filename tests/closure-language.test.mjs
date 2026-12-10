import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { LOCALES, coreText, hasTranslation } from '../web/i18n/index.mjs';
import { learningExercise, learningTurn } from '../web/i18n/learning.mjs';

function learner(skill, level) {
  const records = new Map();
  const storage = {
    getItem: (key) => records.get(key) ?? null,
    setItem: (key, value) => records.set(key, value),
    removeItem: (key) => records.delete(key),
  };
  const harness = createHarness({ storage });
  harness.setSkill(skill);
  harness.setProfile(skill, { level, ageBand: 'adult' });
  return { harness, storage };
}

function current(harness) {
  const state = harness.getState();
  return state.sessions.find((session) => session.id === state.activeId);
}

function latest(harness) {
  return current(harness).messages.at(-1);
}

function render(harness, locale = 'en') {
  return learningTurn(latest(harness), locale);
}

function checkEveryLocale(harness, targetLanguage, target, from = 'verified') {
  assert.equal(latest(harness).source, from);
  for (const { id } of LOCALES) {
    const reply = render(harness, id);
    assert.equal(reply.hasLegacyProse, false, id);
    assert.ok(reply.parts.some(({ lang, text, runs }) =>
      lang === targetLanguage && text === target || runs?.some((run) => run.lang === targetLanguage && run.text === target)
    ), id + ': ' + target);
  }
}

async function follow(harness, sessionId, text, evidence) {
  assert.equal(await harness.ask(text), true, text);
  assert.equal(current(harness).id, sessionId);
  assert.equal(harness.getState().route, null);
  assert.equal(latest(harness).evidence[0].id, evidence);
}

const pastForms = {
  go: 'went', see: 'saw', take: 'took', ride: 'rode', call: 'called',
  visit: 'visited', walk: 'walked', watch: 'watched',
};

function independentTransfer(harness, expectedAnswer) {
  assert.equal(harness.startPractice(), true);
  const exercise = current(harness).exercise;
  const answer = expectedAnswer(exercise);
  assert.ok(exercise.choices.includes(answer), exercise.prompt);
  assert.equal(exercise.feedback, null);
  assert.deepEqual(exercise.attempts, []);
  for (const { id } of LOCALES) {
    const localized = learningExercise(exercise, id);
    assert.equal(localized.feedback, null, id);
    assert.equal(localized.choiceLabels.length, exercise.choices.length, id);
  }
  const attempt = harness.submitPractice(answer);
  assert.equal(attempt.correct, true);
  assert.equal(attempt.independent, true);
  for (const { id } of LOCALES) {
    const feedback = learningExercise(current(harness).exercise, id);
    assert.equal(feedback.feedbackLocale, id, id);
    assert.ok(feedback.feedback, id);
  }
  return exercise;
}

function localizedClarification(harness) {
  const reply = latest(harness);
  assert.equal(reply.source, 'clarification');
  assert.equal(reply.evidence, undefined);
  assert.ok(hasTranslation(reply.text), reply.text);
  for (const { id } of LOCALES) assert.ok(coreText(reply.text, {}, id).length > 0, id);
}

test('English A1 keeps the subject and verb in a quoted Did question, across two turns and local reopen', async () => {
  const { harness, storage } = learner('english', 'A1');
  const question = 'Give me a hint: “Did Ada saw two ducks?”';
  assert.equal(await harness.ask(question), true);
  assert.equal(current(harness).stage, 'hint');
  checkEveryLocale(harness, 'en', 'Did Ada saw two ducks?');
  assert.doesNotMatch(render(harness).text, /Ada see|Ada did not/u);
  assert.equal(await harness.explain(), true);
  checkEveryLocale(harness, 'en', 'Did Ada see two ducks?');
  const { id } = current(harness);
  await follow(harness, id, 'What is the negative form of my sentence?', 'english.past');
  checkEveryLocale(harness, 'en', 'Ada did not see two ducks.');
  await follow(harness, id, 'Why is “saw” wrong after did?', 'english.past');
  checkEveryLocale(harness, 'en', 'Ada saw two ducks.');
  assert.match(render(harness).text, /already marks the tense.*base form/u);

  const exercise = independentTransfer(harness, ({ id, prompt }) => {
    const [base] = id.split(':').at(-1).split('-');
    assert.notEqual(base, 'see');
    return prompt.startsWith('Did ') ? base : pastForms[base];
  });
  const resumed = createHarness({ storage });
  assert.equal(current(resumed).problem.text, question);
  assert.equal(current(resumed).exercise.id, exercise.id);
  await resumed.ask('Give me a hint: “Did Ada paint the mural?”');
  localizedClarification(resumed);
  assert.doesNotMatch(render(resumed).text, /ducks|went/u);
});

test('English A2 treats a before-clause request as a focused revision and refuses an intensifier', async () => {
  const { harness } = learner('english', 'A2');
  const original = 'Because the path was icy, Maya walked slowly.';
  await harness.ask('Give me a hint before I rewrite: “' + original + '”');
  checkEveryLocale(harness, 'en', original);
  const first = 'The path was icy, so Maya walked slowly.';
  const second = 'Maya walked slowly because the path was icy.';
  assert.ok(!render(harness).text.includes(first) && !render(harness).text.includes(second));
  await harness.explain();
  checkEveryLocale(harness, 'en', first);
  const { id } = current(harness);
  await follow(harness, id, 'Rewrite my sentence with so and keep the same cause and result.', 'english.connectors');
  assert.ok(!render(harness).text.includes(original));
  checkEveryLocale(harness, 'en', first);
  await follow(harness, id, 'Can I put the because clause first? What happens to the comma?', 'english.connectors');
  checkEveryLocale(harness, 'en', original);
  assert.match(render(harness).text, /end of the reason clause/u);
  assert.ok(!render(harness).text.includes(first) && !render(harness).text.includes(second));
  independentTransfer(harness, ({ prompt }) => prompt.includes(', _____ ') ? 'so' : 'because');
  await harness.ask('Can you explain why I work so hard every day?');
  localizedClarification(harness);
  assert.equal(current(harness).id, id);
  await harness.ask('So when should I leave?');
  localizedClarification(harness);
  await follow(harness, id, '“The bell rang twice so we checked the door.” Use because.', 'english.connectors');
  checkEveryLocale(harness, 'en', 'We checked the door because the bell rang twice.');
});

test('English B1 separates explicit permission from falling outside the supplied notice', async () => {
  const { harness } = learner('english', 'B1');
  const notice = 'You may return keys through the side slot even when the office is closed.';
  await harness.ask('Notice: “' + notice + '” May Ren return keys through the side slot now?');
  checkEveryLocale(harness, 'en', notice);
  assert.equal(current(harness).stage, 'hint');
  assert.doesNotMatch(render(harness).text, /Yes\./u);
  await harness.explain();
  assert.match(render(harness).text, /^Yes\./u);
  const { id } = current(harness);
  await follow(harness, id, 'What does “even when” add?', 'english.reading.supplied-notice');
  checkEveryLocale(harness, 'en', 'even when the office is closed');
  assert.match(render(harness).text, /permission still applies/u);
  await follow(harness, id, 'Can Ren collect keys through the side slot now?', 'english.reading.supplied-notice');
  checkEveryLocale(harness, 'en', notice);
  assert.match(render(harness).text, /need more information/u);
  const answers = {
    'notice-tool-room': 'The notice says you may do it.', 'notice-pass-box': 'The notice gives too little information.',
    'notice-hired-bikes': 'The notice says you may do it.', 'notice-entry-forms': 'The notice gives too little information.',
  };
  independentTransfer(harness, ({ id, prompt }) => {
    assert.ok(!prompt.includes('return keys'));
    return answers[id.split(':').at(-1)];
  });
});

test('Japanese beginner splits marked kana, changes one character and compares positions', async () => {
  const { harness } = learner('japanese', 'beginner');
  await harness.ask('Read the hiragana 「ぶた」 one kana at a time.');
  assert.doesNotMatch(render(harness).text, /buta|ぶ → bu/u);
  await harness.explain();
  checkEveryLocale(harness, 'ja', 'ぶ');
  assert.match(render(harness).text, /ぶ → bu, た → ta/u);
  const { id } = current(harness);
  await follow(harness, id, 'Change the first kana to 「ふ」.', 'japanese.kana');
  checkEveryLocale(harness, 'ja', 'ふた');
  assert.match(render(harness).text, /ふ → fu, た → ta/u);
  await follow(harness, id, 'Which kana stayed the same?', 'japanese.kana');
  checkEveryLocale(harness, 'ja', 'た');
  assert.match(render(harness).text, /ぶた.*ふた.*same positions.*た/u);
  await harness.ask('Can you score my pronunciation for this hiragana?');
  localizedClarification(harness);
});

test('Japanese N5 routes a natural particle question in each interface language', async () => {
  const sentence = '図書館で本を読みます。';
  const queries = [
    'What does で do in 「' + sentence + '」?',
    'Explain the particle で in 「' + sentence + '」',
    '¿Qué función tiene で en «' + sentence + '»?',
    '「' + sentence + '」里的「で」有什么作用？',
    '「' + sentence + '」裡的「で」有什麼作用？',
    '「' + sentence + '」の「で」はどんな働きですか。',
    '「' + sentence + '」에서 「で」는 어떤 역할인가요?',
  ];
  for (const question of queries) {
    const { harness } = learner('japanese', 'N5');
    assert.equal(await harness.ask(question), true, question);
    assert.equal(current(harness).topicId, 'particles', question);
    if (current(harness).stage === 'hint') assert.equal(await harness.explain(), true, question);
    checkEveryLocale(harness, 'ja', sentence);
    checkEveryLocale(harness, 'ja', '図書館で');
    assert.match(render(harness).text, /where the action happens/u);
  }
});

test('Japanese N5 corrected import preserves the selected sentence, supports two edits and guards absent particles', async () => {
  const { harness, storage } = learner('japanese', 'N5');
  const sentence = '学校で手紙を書きます';
  const question = 'What does で do in 「' + sentence + '」?';
  assert.equal(harness.setDraft({ text: 'What does で do in 「学校て手紙を書きます」?' }), true);
  assert.equal(await harness.confirmDraft(question), true);
  assert.equal(current(harness).problem.text, question);
  checkEveryLocale(harness, 'ja', sentence);
  await harness.explain();
  const { id } = current(harness);
  await follow(harness, id, 'Change the place to 公園.', 'japanese.particles.action-frame');
  const edited = '公園で手紙を書きます';
  checkEveryLocale(harness, 'ja', edited);
  await follow(harness, id, 'How is 「学校にいます」 different?', 'japanese.particles.place-contrast');
  checkEveryLocale(harness, 'ja', edited);
  assert.match(render(harness).text, /where an action happens.*where a person or an animal is/u);
  independentTransfer(harness, ({ prompt }) => {
    assert.ok(!prompt.includes('学校') && !prompt.includes(edited));
    return 'で';
  });

  const resumed = createHarness({ storage });
  await resumed.ask('What does に do in 「' + sentence + '」?');
  localizedClarification(resumed);
  assert.match(coreText(latest(resumed).text, {}, 'en'), /particle does not appear/u);
  await follow(resumed, id, 'How is 「駅にいます」 different?', 'japanese.particles.place-contrast');
  checkEveryLocale(resumed, 'ja', edited);
});

test('Japanese N4 answers the actual question using the correct section of the reviewed notice', async () => {
  const { harness } = learner('japanese', 'N4');
  await harness.ask('Show me the N4 cooking class notice. Give me a hint first.');
  assert.equal(current(harness).stage, 'hint');
  assert.match(render(harness).text, /Check whether.*morning or afternoon/u);
  await harness.explain();
  checkEveryLocale(harness, 'ja', '市民センターへ行きます。', 'lesson');
  const { id } = current(harness);
  const evidence = 'japanese.reading.course-room';
  await follow(harness, id, 'Does the class time change?', evidence);
  checkEveryLocale(harness, 'ja', '時間はどちらも予定どおりです', 'lesson');
  assert.match(render(harness).text, /both classes.*as scheduled/u);

  const prompts = ['Where does the morning class meet?', '¿Dónde se reúne la clase de la mañana?',
    '上午班在哪里上课？', '上午班在哪裡上課？', '午前のクラスはどこで行いますか。', '오전 수업은 어디에서 하나요?'];
  for (const query of prompts) {
    await follow(harness, id, query, evidence);
    checkEveryLocale(harness, 'ja', 'いつもの教室で行います。', 'lesson');
    assert.match(render(harness).text, /usual classroom/u);
    assert.doesNotMatch(render(harness).text, /Answer: 市民センターへ行きます/u);
  }
  await follow(harness, id, 'Where does the afternoon class meet?', evidence);
  checkEveryLocale(harness, 'ja', '市民センターへ行きます。', 'lesson');
  for (const unknown of ['Who teaches the morning class?', 'Where does the teacher park before the morning class?']) {
    await harness.ask(unknown);
    localizedClarification(harness);
  }
  const answers = { clinic: '金曜日までに電話します。', 'library-return': '月曜日に窓口へ持って行きます。' };
  independentTransfer(harness, ({ id, prompt }) => {
    assert.ok(!prompt.includes('料理教室'));
    return answers[id.split(':').at(-1)];
  });
});
