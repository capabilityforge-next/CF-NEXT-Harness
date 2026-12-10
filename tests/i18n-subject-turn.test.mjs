import test from 'node:test';
import assert from 'node:assert/strict';
import { createHarness } from '../web/core/harness.mjs';
import { LOCALES, coreText, hasTranslation } from '../web/i18n/index.mjs';
import { learningExercise, learningTurn } from '../web/i18n/learning.mjs';

function useSubject(skill, preferences) {
  const values = new Map();
  const storage = {
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, value); },
    removeItem(key) { values.delete(key); },
  };
  const harness = createHarness({ storage });
  harness.setSkill(skill);
  if (preferences) harness.setProfile(skill, preferences);
  return { harness, storage };
}

function active(harness) {
  const state = harness.getState();
  return state.sessions.find(({ id }) => id === state.activeId);
}

function latest(harness) {
  return active(harness).messages.at(-1);
}

function verifyLocalized(message, evidence) {
  assert.ok(['verified', 'lesson'].includes(message?.source), message?.text);
  assert.equal(message.evidence[0].id, evidence);
  for (const { id } of LOCALES) {
    const localized = learningTurn(message, id);
    assert.equal(localized.hasLegacyProse, false, id + ' · ' + evidence + ' · ' + message.text);
    assert.equal(localized.parts.map((part) => part.text).join('\n\n'), localized.text);
    for (const { text, lang, runs } of localized.parts) {
      assert.ok([id, 'en', 'ja'].includes(lang), lang + ': ' + text);
      if (runs) assert.equal(runs.map((run) => run.text).join(''), text);
    }
  }
}

function verifyLocalizedClarification(text) {
  assert.ok(hasTranslation(text), text);
  for (const { id } of LOCALES) {
    const localized = coreText(text, {}, id);
    if (id === 'zh-Hans') assert.equal(localized, text, id);
    else assert.notEqual(localized, text, id);
  }
}

async function study({ harness }, question, evidence) {
  await harness.ask(question);
  const reply = latest(harness);
  verifyLocalized(reply, evidence);
  if (reply.phase === 'hint') {
    assert.equal(await harness.explain(), true);
    verifyLocalized(latest(harness), evidence);
  }
  return latest(harness);
}

test('science figures, causal explanations, and probability keep their real values in six languages', async () => {
  const learner = useSubject('science');
  const { harness, storage } = learner;
  await study(learner, '观察：上午 = 2 cm，下午 = 6 cm。比较记录。', 'science.evidence');
  const firstResult = learningTurn(latest(harness), 'es');
  const learnerLabels = firstResult.parts.flatMap(({ runs }) => runs ?? []).filter(({ learnerData }) => learnerData);
  assert.deepEqual(learnerLabels.map(({ text }) => text), ['下午', '上午']);
  assert.match(firstResult.text, /6 cm en 下午/u);
  assert.match(firstResult.text, /La diferencia entre los extremos es 4 cm/u);
  await study(learner, '把 下午 改为 2', 'science.evidence');
  assert.deepEqual(active(harness).scene.values, [2, 2]);
  assert.match(learningTurn(latest(harness), 'ko').text, /모든 그룹의 기록은 2 cm/u);
  const reopened = createHarness({ storage });
  assert.deepEqual(active(reopened).scene.values, [2, 2]);
  verifyLocalized(latest(reopened), 'science.evidence');

  const example = useSubject('science');
  await study(example, '解释观察和推断的区别', 'science.evidence');
  assert.deepEqual(active(example.harness).scene.labels, ['3 h', '6 h', '9 h']);
  assert.equal(active(example.harness).scene.unit, 'cm');

  for (const [prompt, grade] of [
    ['What is a control variable?', 7],
    ['解释光照时间实验如何控制变量', 9],
    ['解释不同纸巾吸水量的控制变量', 9],
    ['解释斜坡实验中如何控制变量', 9],
    ['解释遮阳影响水温的对照组', 11],
    ['想比较水温对食盐溶解所需时间，应怎样控制变量？', 9],
  ]) {
    const evidence = useSubject('science', { grade });
    await study(evidence, prompt, 'science.variables');
    if (prompt.includes('食盐')) {
      const followUp = await study(evidence, '搅拌方式也变了，差异还能归因给水温吗？', 'science.variables');
      assert.match(learningTurn(followUp, 'es').text, /método de agitación variaron/u);
    }
  }
  for (const [parents, white] of [['Bb × Bb', 1], ['Aa × aa', 2], ['bb × bb', 4], ['BB × bb', 0]]) {
    const reply = await study(useSubject('science'), '解释豌豆花色 ' + parents + ' 的概率', 'science.genetics');
    assert.ok(learningTurn(reply, 'en').text.includes('White flowers: ' + white + '/4.'));
  }
});

test('English A1–B1 teaching keeps passages, answers, and quoted evidence in English', async () => {
  for (const [cue, id] of [
    ['A1 library', 'library'], ['A1 station', 'station'], ['A1 running club', 'club'],
    ['A2 workshop', 'garden'], ['A2 cafe', 'cafe'], ['A2 bookshop', 'bookshop'],
    ['B1 repair shop', 'repair'], ['B1 parcel', 'parcel'], ['B1 noticeboard', 'community-board'],
  ]) {
    const learner = useSubject('english', { ageBand: 'adult' });
    const evidence = 'english.reading.' + id;
    const reply = await study(learner, 'Read a short passage: ' + cue, evidence);
    const example = learningTurn(reply, 'es');
    const originalPassage = reply.text.split('\n\n')[1];
    assert.ok(example.parts.some(({ text, lang }) => lang === 'en' && text === originalPassage));
    assert.ok(example.parts.some(({ runs }) => runs?.some(({ lang }) => lang === 'en')));
  }
  const connector = useSubject('english');
  const sentence = 'The shop closed early, so Mia walked home.';
  const joined = await study(connector, sentence, 'english.connectors');
  assert.ok(learningTurn(joined, 'ko').parts.some(({ text, lang }) => text === sentence && lang === 'en'));
  assert.equal(active(connector.harness).messages[0].text, sentence);
  await study(connector, 'Explain that because clause', 'english.connectors');

  const past = useSubject('english');
  await study(past, 'Did they see the film?', 'english.past');
  const negative = await study(past, 'Make that negative', 'english.past');
  assert.ok(learningTurn(negative, 'ja').parts.some(({ text, lang }) => text === 'They did not see the film.' && lang === 'en'));
  await study(useSubject('english'), 'Simple past read', 'english.past');
});

test('Japanese kana, N5 dialogues, N4 notices, and a live sentence edit keep target text', async () => {
  for (const query of ['平假名 き、さ、さかな', '平假名 は、へ、を', '平假名 きょう、きのう、あさ、えき、ほん、ねこ、ここ、みず', '平假名 くるま、さかな、さくら、いぬ']) {
    await study(useSubject('japanese'), query, 'japanese.kana');
  }
  for (const [cue, id, sentence] of [
    ['图书馆', 'library', 'きのう 図書館で 本を 読みました。'],
    ['お茶', 'tea', 'けさ うちで お茶を 飲みました。'],
    ['会います', 'station', 'あした 七時に 駅で 会います。'],
    ['友だち', 'park', '日曜日に 友だちと 公園へ 行きます。'],
    ['ノート', 'books', 'これは 私の ノートです。'],
    ['バス', 'bus', 'きょう バスで 店へ 行きます。'],
  ]) {
    const reading = await study(useSubject('japanese'), '读一条 N5 短句：' + cue, 'japanese.reading.' + id);
    assert.ok(learningTurn(reading, 'es').parts.some(({ text, lang }) => lang === 'ja' && text === sentence));
    await study(useSubject('japanese'), '助詞：「' + sentence + '」', 'japanese.particles.' + id);
  }
  for (const [cue, id] of [['诊所通知', 'clinic'], ['料理教室通知', 'course-room'], ['图书馆还书通知', 'library-return']]) {
    const notice = await study(useSubject('japanese'), '读一条 N4 日常通知：' + cue, 'japanese.reading.' + id);
    assert.ok(learningTurn(notice, 'en').parts.some(({ lang }) => lang === 'ja'));
  }

  const sentence = useSubject('japanese');
  await study(sentence, '助詞「で」：「毎朝 学校で 新聞を 読みます。」', 'japanese.particles.action-frame');
  const changed = await study(sentence, '把地点改成在家', 'japanese.particles.action-frame');
  const englishExplanation = learningTurn(changed, 'en');
  assert.ok(englishExplanation.parts.some(({ text, lang }) => lang === 'ja' && text === '毎朝 うちで 新聞を 読みます。'));
  assert.ok(englishExplanation.parts.flatMap(({ runs }) => runs ?? []).some(({ text, lang }) => lang === 'ja' && text === '新聞を'));
  await study(sentence, '「で」可以改成 に 吗？', 'japanese.particles.action-frame');

  const limited = useSubject('japanese');
  await limited.harness.ask('读一条 N2 短句');
  const clarification = latest(limited.harness);
  assert.equal(clarification.source, 'clarification');
  verifyLocalizedClarification(clarification.text);
});

test('a supplied English notice grounds the permission, its limits, and the meaning of even when', async () => {
  const learner = useSubject('english', { ageBand: 'adult' });
  const { harness, storage } = learner;
  const sign = 'You can return books through the outside slot even when the library is closed.';
  const evidence = 'english.reading.supplied-notice';
  const input = 'A library sign says: ‘' + sign + '’ The library is already closed. Can Maya return her book now? Which part of the sign supports your answer?';
  const yes = learningTurn(await study(learner, input, evidence), 'en');
  assert.match(yes.text, /^Yes\./u);
  assert.ok(yes.parts.some(({ text, lang }) => text === sign && lang === 'en'));
  assert.doesNotMatch(yes.text, /Mia goes|on Saturday/u);
  const unknown = await study(learner, 'Can she borrow a book through the slot now?', evidence);
  assert.match(learningTurn(unknown, 'en').text, /need more information/u);
  const reopened = { harness: createHarness({ storage }) };
  const condition = await study(reopened, 'What does ‘even when’ add to the sign?', evidence);
  assert.match(learningTurn(condition, 'en').text, /permission still applies/u);
  assert.ok(learningTurn(condition, 'ko').parts.flatMap(({ runs }) => runs ?? [])
    .some(({ text, lang }) => text === 'even when the library is closed' && lang === 'en'));

  const time = await study(useSubject('english'), 'A sign says ‘Members may enter using the side door after 8 p.m.’ A member arrives at 8:30 p.m. Can they enter? Where?', evidence);
  assert.match(learningTurn(time, 'en').text, /^Yes\./u);
  assert.match(learningTurn(time, 'en').text, /8:30 p\.m\.["”] is after [“"]8 p\.m\./u);
  assert.ok(learningTurn(time, 'ja').parts.flatMap(({ runs }) => runs ?? [])
    .some(({ text, lang }) => text === 'the side door' && lang === 'en'));
  const tooEarly = await study(useSubject('english'), 'A station sign says “Passengers may enter using the south door after 9 a.m.” A passenger arrives at 9 a.m. Can they enter? Where?', evidence);
  assert.match(learningTurn(tooEarly, 'en').text, /no clear permission/u);

  const other = useSubject('english');
  const different = await study(other, 'The center notice says: “You may collect keys from the front box even when the office is unattended.” Can Jo collect a key from the box right now?', evidence);
  assert.match(learningTurn(different, 'en').text, /^Yes\./u);
  await other.harness.ask('Passage:\nThe train opened its doors. Lina left before the music began.\nQuestion: Why did she leave?');
  assert.equal(latest(other.harness).source, 'clarification');
  assert.match(learningTurn(latest(other.harness), 'en').text, /Your passage is kept.*stated reason/u);
  assert.doesNotMatch(latest(other.harness).text, /Mia goes/u);
});

test('present-form choices follow the given subject and preserve the task sentence', async () => {
  const learner = useSubject('english');
  const evidence = 'english.past.present-agreement';
  const initial = await study(learner, 'Choose the correct sentence: ‘She walk to work every day’ or ‘She walks to work every day’. Why?', evidence);
  assert.match(learningTurn(initial, 'en').text, /add -s.*She walks/su);
  const pluralSubject = await study(learner, 'What if the subject is ‘they’?', evidence);
  assert.match(learningTurn(pluralSubject, 'en').text, /They walk to work every day/u);
  const singularSubject = await study(learner, 'What if the subject is ‘my sister’?', evidence);
  assert.match(learningTurn(singularSubject, 'en').text, /My sister walks to work every day/u);
  const singular = await study(useSubject('english'), 'Choose read or reads: Ben (read/reads) the news at breakfast every day.', 'english.past.present-agreement');
  assert.ok(learningTurn(singular, 'es').parts.some(({ text, lang }) => text === 'Ben reads the news at breakfast every day.' && lang === 'en'));
  const plural = await study(useSubject('english'), 'Choose the correct verb: They (study/studies) here every week.', 'english.past.present-agreement');
  assert.match(learningTurn(plural, 'en').text, /They study here every week/u);
  const irregular = await study(useSubject('english'), 'Fill in the blank: Kara (have/has) a lesson every morning.', 'english.past.present-agreement');
  assert.match(learningTurn(irregular, 'ko').text, /Kara has a lesson every morning/u);
});

test('Japanese cloze and romaji follow-ups stay in the selected skill and solve the original text', async () => {
  const grammar = useSubject('japanese');
  const place = await study(grammar, 'Choose に or で for the blank and explain: 図書館（　）勉強します。', 'japanese.particles.place-cloze');
  assert.ok(learningTurn(place, 'es').parts.some(({ text, lang }) => text === '図書館で勉強します。' && lang === 'ja'));
  const go = await study(grammar, 'What about 図書館（　）行きます。 Which of the same two particles fits if the library is the destination?', 'japanese.particles.place-cloze');
  assert.ok(learningTurn(go, 'ko').parts.some(({ text, lang }) => text === '図書館に行きます。' && lang === 'ja'));
  const roles = await study(grammar, 'Why is the same place marked differently?', 'japanese.particles.place-cloze');
  assert.match(learningTurn(roles, 'en').text, /where an activity happens.*destination of a movement/u);
  assert.ok(!grammar.harness.getState().route);
  const park = await study(grammar, 'Choose between に and で: 公園（　）遊びます。', 'japanese.particles.place-cloze');
  assert.ok(learningTurn(park, 'es').parts.some(({ text, lang }) => text === '公園で遊びます。' && lang === 'ja'));

  await grammar.harness.ask('Choose に or へ: 学校（　）行きます。');
  assert.equal(latest(grammar.harness).source, 'clarification');
  assert.match(coreText(latest(grammar.harness).text), /choices do not identify a single answer/u);

  const copy = useSubject('japanese');
  await copy.harness.ask('Read this: 図書館に鳥が飛んでいきました。 What does it mean?');
  assert.equal(latest(copy.harness).source, 'clarification');
  assert.doesNotMatch(latest(copy.harness).text, /きのう/u);

  const kana = useSubject('japanese');
  const first = await study(kana, 'What does ねこ say in romaji and what does it mean? Read it one kana at a time.', 'japanese.kana');
  assert.match(learningTurn(first, 'en').text, /ね → ne, こ → ko/u);
  const edited = await study(kana, 'Change just the first kana to た. How would you read the new word?', 'japanese.kana');
  assert.match(learningTurn(edited, 'en').text, /たこ.*tako/u);
  const reversed = await study(kana, 'How would you write ‘neko’ back in hiragana?', 'japanese.kana');
  assert.match(learningTurn(reversed, 'es').text, /neko es ねこ/u);
  assert.ok(!kana.harness.getState().route);
  const another = await study(useSubject('japanese'), 'How would you write ‘sora’ in hiragana?', 'japanese.kana');
  assert.match(learningTurn(another, 'en').text, /sora is そら/u);
});

test('notice, agreement, and destination practice transfer to a different item and persist correct first attempts', async () => {
  const setups = [
    ['english', 'A sign says ‘Members may enter using the side door after 8 p.m.’ A member arrives at 8:30 p.m. Can they enter? Where?', 'english.reading.supplied-notice', /^english:reading:notice-/u, 'en'],
    ['english', 'Choose read or reads: Ben (read/reads) the news at breakfast every day.', 'english.past.present-agreement', /^english:past:present-/u, 'en'],
    ['japanese', 'Choose に or で: 図書館（　）行きます。', 'japanese.particles.place-cloze', /^japanese:particles:.*-destination$/u, 'ja'],
  ];
  for (const [skill, input, source, exerciseId, language] of setups) {
    const learner = useSubject(skill);
    await study(learner, input, source);
    assert.equal(learner.harness.startPractice(), true);
    const exercise = active(learner.harness).exercise;
    assert.match(exercise.id, exerciseId);
    assert.notEqual(exercise.prompt, input);
    const id = exercise.id.split(':').at(-1);
    const permissions = {
      'notice-tool-room': 'The notice says you may do it.',
      'notice-hired-bikes': 'The notice says you may do it.',
      'notice-pass-box': 'The notice gives too little information.',
      'notice-entry-forms': 'The notice gives too little information.',
    };
    const forms = {
      'present-carry': 'carries', 'present-have': 'have', 'present-watch': 'watches',
      'present-study': 'studies', 'present-go': 'go',
    };
    const answer = skill === 'japanese' ? 'に' : permissions[id] ?? forms[id];
    assert.ok(exercise.choices.includes(answer));
    const grade = learner.harness.submitPractice(answer, 'Compared the changed condition.');
    assert.deepEqual([grade.correct, grade.independent], [true, true]);
    const reopened = createHarness({ storage: learner.storage });
    const saved = active(reopened).exercise;
    assert.equal(saved.status, 'correct');
    for (const { id } of LOCALES) {
      const localized = learningExercise(saved, id);
      assert.equal(localized.feedbackLocale, id);
      assert.ok(localized.promptLocale === language || localized.promptParts.some(({ lang }) => lang === language));
      assert.ok(localized.choiceLocales.every((locale) => locale === language));
    }
  }
});

test('one explicit time clue selects a known verb form and carries a routine across subject edits', async () => {
  const learner = useSubject('english', { ageBand: 'adult' });
  const pastSource = 'english.past.time-choice';
  const presentSource = 'english.past.present-agreement';
  const original = 'Choose go or went: ‘I (go/went) to the cinema yesterday.’ Which word in the sentence helps you decide?';
  const past = await study(learner, original, pastSource);
  assert.ok(learningTurn(past, 'es').parts.some(({ text, lang }) => text === 'I went to the cinema yesterday.' && lang === 'en'));
  assert.ok(learningTurn(past, 'ko').parts.some(({ runs }) => runs?.some(({ text, lang }) => text === 'yesterday' && lang === 'en')));
  assert.equal(active(learner.harness).messages[0].text, original);

  const habit = await study(learner, "Replace yesterday with every Saturday. Which form fits if it's my current routine?", presentSource);
  assert.ok(learningTurn(habit, 'en').parts.some(({ text }) => text === 'I go to the cinema every Saturday.'));
  const reopened = createHarness({ storage: learner.storage });
  const anotherPerson = await study({ harness: reopened }, 'And if the subject is my brother, in the same routine?', presentSource);
  assert.ok(learningTurn(anotherPerson, 'zh-Hant').parts.some(({ text, lang }) => text === 'My brother goes to the cinema every Saturday.' && lang === 'en'));
  const transfer = await study({ harness: reopened }, 'Choose eat or ate: ‘I (eat/ate) lunch an hour ago.’', pastSource);
  assert.ok(learningTurn(transfer, 'ja').parts.some(({ text, lang }) => text === 'I ate lunch an hour ago.' && lang === 'en'));
  assert.equal(reopened.getState().route, null);

  const variant = useSubject('english');
  await study(variant, 'Choose write or wrote: “Lena (write/wrote) a note last Friday.”', pastSource);
  const newRoutine = await study(variant, 'Replace last Friday with every weekend.', presentSource);
  assert.match(learningTurn(newRoutine, 'en').text, /Lena writes a note every weekend\./u);
  await variant.harness.ask('Replace every weekend with tomorrow.');
  const clarification = latest(variant.harness);
  assert.equal(clarification.source, 'clarification');
  verifyLocalizedClarification(clarification.text);
  const ambiguous = useSubject('english');
  await ambiguous.harness.ask('Choose go or went: “I (go/went) to the cinema yesterday and every Saturday.”');
  assert.equal(latest(ambiguous.harness).source, 'clarification');
});

test('seasonal time cues stay in the learner sentence and ambiguous cloze prompts remain localized', async () => {
  const learner = useSubject('english');
  const answer = await study(learner, 'Choose made or make: “Last autumn, they (made/make) a kite.” Which words guide you?', 'english.past.time-choice');
  assert.ok(learningTurn(answer, 'ja').parts.some(({ text, lang }) => text === 'Last autumn, they made a kite.' && lang === 'en'));
  const incomplete = useSubject('english');
  await incomplete.harness.ask('Choose made or make: “The box that Kim liked (made/make) noises.”');
  const clarification = latest(incomplete.harness);
  assert.equal(clarification.source, 'clarification');
  verifyLocalizedClarification(clarification.text);
});

test('Japanese reading explains final ん and preserves it through a named kana replacement', async () => {
  const learner = useSubject('japanese');
  const evidence = 'japanese.kana';
  const original = 'Read ほん in romaji and explain how its last kana sounds in this word. What does ほん mean when talking about a textbook?';
  const first = await study(learner, original, evidence);
  const english = learningTurn(first, 'en').text;
  assert.match(english, /ほん → hon.*“book”/u);
  assert.match(english, /ほ → ho, ん → n/u);
  assert.match(english, /moraic nasal that takes one beat/u);
  assert.equal(active(learner.harness).messages[0].text, original);
  assert.ok(learningTurn(first, 'es').parts.some(({ runs }) => runs?.some(({ text, lang }) => text === 'ん' && lang === 'ja')));

  const edit = await study(learner, 'Change ほ to せ, keeping the final kana. How do I read it?', evidence);
  assert.match(learningTurn(edit, 'ko').text, /せん.*sen/u);
  const reopened = createHarness({ storage: learner.storage });
  const preserved = await study({ harness: reopened }, 'Which kana stayed the same in both words?', evidence);
  const spanish = learningTurn(preserved, 'es');
  assert.ok(spanish.parts.flatMap(({ runs }) => runs ?? []).some(({ text, lang }) => text === 'ん' && lang === 'ja'));
  assert.ok(spanish.text.includes('ほん') && spanish.text.includes('せん'));
  const transfer = await study({ harness: reopened }, 'Read もん in romaji.', evidence);
  assert.match(learningTurn(transfer, 'en').text, /もん.*mon/u);
  assert.equal(reopened.getState().route, null);

  const ambiguous = useSubject('japanese');
  await study(ambiguous, 'Read ほほ in romaji.', evidence);
  await ambiguous.harness.ask('Change ほ to せ.');
  assert.equal(latest(ambiguous.harness).source, 'clarification');
});

test('sentence-leading time clues stay in place and keep an English cloze out of unrelated reading', async () => {
  const learner = useSubject('english');
  const pastSource = 'english.past.time-choice';
  const presentSource = 'english.past.present-agreement';
  const prompt = 'Choose took or take: ‘Yesterday, Nina (took/take) a bus.’ Which part of the sentence tells you which form to use?';
  const past = await study(learner, prompt, pastSource);
  const spanish = learningTurn(past, 'es');
  assert.ok(spanish.parts.some(({ text, lang }) => text === 'Yesterday, Nina took a bus.' && lang === 'en'));
  assert.ok(spanish.parts.some(({ runs }) => runs?.some(({ text, lang }) => text === 'Yesterday' && lang === 'en')));
  assert.doesNotMatch(spanish.text, /Omar|meet at the station/u);
  assert.equal(active(learner.harness).messages[0].text, prompt);

  const routine = await study(learner, 'Replace Yesterday with Every Monday. Should it be take or takes if Nina is still the subject?', presentSource);
  assert.ok(learningTurn(routine, 'ja').parts.some(({ text, lang }) => text === 'Every Monday, Nina takes a bus.' && lang === 'en'));
  const reopened = createHarness({ storage: learner.storage });
  const subject = await study({ harness: reopened }, 'Now change the subject to they. Keep Every Monday.', presentSource);
  assert.ok(learningTurn(subject, 'ko').parts.some(({ text, lang }) => text === 'Every Monday, they take a bus.' && lang === 'en'));
  const transfer = await study({ harness: reopened }, 'Choose drink or drank: ‘Last night, I (drink/drank) water.’', pastSource);
  assert.ok(learningTurn(transfer, 'zh-Hant').parts.some(({ text, lang }) => text === 'Last night, I drank water.' && lang === 'en'));
  assert.equal(reopened.getState().route, null);

  const variant = await study(useSubject('english'), 'Pick the correct form: “Every Thursday, my sister (go/goes) to the market.”', presentSource);
  assert.match(learningTurn(variant, 'en').text, /Every Thursday, my sister goes to the market\./u);
  const outside = useSubject('english');
  await outside.harness.ask('Choose drink or drank: “When the station closed, I (drink/drank) water.”');
  assert.equal(latest(outside.harness).source, 'clarification');
  await outside.harness.ask('What time did Maya get to the station?');
  assert.equal(latest(outside.harness).source, 'clarification');
  assert.match(coreText(latest(outside.harness).text), /^Paste the English passage/u);
});

test('a membership and ticket notice names the missing condition without asserting admission', async () => {
  const { harness } = useSubject('english');
  await harness.ask('A notice says: ‘The hall is open only to members with tickets.’ Lee has a ticket. Can Lee enter the hall?');
  const clarification = latest(harness);
  assert.equal(clarification.source, 'clarification');
  assert.match(coreText(clarification.text), /membership.*ticket.*confirm whether the person is also a member/u);
  verifyLocalizedClarification(clarification.text);
});

test('Japanese dakuten and handakuten use their own readings, keep ん, and have independent practice', async () => {
  const learner = useSubject('japanese');
  const evidence = 'japanese.kana';
  const prompt = 'Read でん in romaji. Which hiragana is the final nasal sound?';
  const first = await study(learner, prompt, evidence);
  const english = learningTurn(first, 'en').text;
  assert.match(english, /でん.*den/u);
  assert.match(english, /で → de, ん → n/u);
  assert.match(english, /dakuten.*「て」.*「で」.*de/u);
  const edited = await study(learner, 'If the first kana changes to ぺ, how do we read the result?', evidence);
  const spanish = learningTurn(edited, 'es');
  assert.match(spanish.text, /ぺん.*pen/u);
  assert.match(spanish.text, /handakuten.*「へ」.*「ぺ」.*pe/u);
  assert.ok(spanish.parts.some(({ runs }) => runs?.some(({ text, lang }) => text === 'ぺ' && lang === 'ja')));
  const reopened = createHarness({ storage: learner.storage });
  const final = learningTurn(await study({ harness: reopened }, 'Which kana is unchanged in both readings?', evidence), 'ko');
  assert.ok(final.parts.some(({ runs }) => runs?.some(({ text, lang }) => text === 'ん' && lang === 'ja')));
  await study({ harness: reopened }, 'Read まん in romaji.', evidence);
  assert.match(learningTurn(latest(reopened), 'en').text, /まん.*man/u);
  assert.equal(reopened.getState().route, null);

  const variant = useSubject('japanese');
  await study(variant, 'Read ばん in romaji.', evidence);
  const named = await study(variant, 'Replace ば with ぱ, keeping the final kana.', evidence);
  assert.match(learningTurn(named, 'en').text, /ぱん.*pan/u);
  assert.equal(variant.harness.startPractice(), true);
  const exercise = active(variant.harness).exercise;
  assert.match(exercise.id, /^japanese:kana:[がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ]$/u);
  assert.equal(new Set(exercise.choices).size, 3);
  assert.equal(learningExercise(exercise, 'es').choiceLocales.every((lang) => lang === 'ja-Latn'), true);
  const alternateSpelling = await study(useSubject('japanese'), 'Read ぢ and づ in romaji.', evidence);
  assert.match(learningTurn(alternateSpelling, 'en').text, /ぢ → ji/u);
  assert.match(learningTurn(alternateSpelling, 'en').text, /づ → zu/u);
  const ambiguous = useSubject('japanese');
  await ambiguous.harness.ask('How would you write “ji” in hiragana?');
  assert.equal(latest(ambiguous.harness).source, 'clarification');
  assert.match(coreText(latest(ambiguous.harness).text), /more than one hiragana/u);
});
