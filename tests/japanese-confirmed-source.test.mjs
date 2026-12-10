import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { STORAGE_KEY } from '../web/core/state.mjs';
import { coreText, LOCALES } from '../web/i18n/index.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';

function memory() {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}

function current(storage) {
  const data = JSON.parse(storage.getItem(STORAGE_KEY));
  return { count: data.sessions.length, session: data.sessions.find(({ id }) => id === data.activeId) };
}
const confirmed = (storage) => structuredClone(current(storage).session.problem);
const last = (storage) => current(storage).session.messages.at(-1);

async function readPhoto(app, text) {
  app.setSkill('japanese');
  app.setProfile('japanese', { level: 'N5' });
  assert.equal(app.setDraft({ text }), true);
  assert.equal(await app.confirmDraft(text), true);
}

test('a grammar substep reads the confirmed Japanese OCR source without changing the reading session or source UUID', async () => {
  const storage = memory();
  let app = createHarness({ storage });
  const original = '体育館で走ります。';
  await readPhoto(app, original);
  const baseline = current(storage).session;
  const problem = confirmed(storage);
  assert.equal(baseline.topicId, 'reading');
  assert.equal(problem.text, original);
  assert.equal(problem.origin, 'image');

  for (const [question, target] of [
    ['把「体育館」換成「学校」，還能保留「で」嗎？', '学校'],
    ['What does で do in 「体育館で」?'],
    ['「体育館」を「公園」に変えても「で」は同じですか？', '公園'],
    ['Si cambio «体育館» por «教室», ¿todavía uso で?', '教室'],
    ['「体育館」을 「食堂」으로 바꾸면 「で」가 그대로인가요?', '食堂'],
  ]) {
    const sample = target ? target + 'で走ります。' : original;
    assert.equal(await app.ask(question), !target, question);
    if (target) {
      assert.equal(last(storage).source, 'clarification');
      assert.equal(last(storage).particleStudy, undefined);
      const plan = app.prepareJapanesePlaceExample();
      assert.ok(app.confirmJapanesePlaceExample(plan, target));
    }
    const { count, session } = current(storage);
    assert.equal(count, 1);
    assert.equal(session.id, baseline.id);
    assert.equal(session.topicId, 'reading');
    assert.deepEqual(confirmed(storage), problem);
    assert.equal(session.problemVersion, baseline.problemVersion);
    assert.deepEqual(session.context, baseline.context);
    const reply = last(storage);
    assert.equal(reply.source, 'verified', question);
    assert.equal(reply.evidence[0].id, 'japanese.particles.confirmed-original');
    assert.equal(reply.particleStudy.anchor.sentence, original);
    assert.equal(reply.particleStudy.samples[0].sentence, sample);
    for (const { id } of LOCALES) {
      const rendered = learningTurn(reply, id);
      assert.equal(rendered.parts[0].lang, id);
      assert.deepEqual(rendered.parts.filter(({ lang, text }) => lang === 'ja' && text === original), [{ text: original, lang: 'ja' }]);
      assert.ok(rendered.parts.some(({ lang, text }) => lang === 'ja' && text === sample));
      assert.doesNotMatch(rendered.text, /これは 私の ノートです|notebook/u);
    }
  }
  assert.equal(await app.ask('Can I change 「体育館」 to 「図書館」 and keep で? Just give me a hint.'), false);
  assert.equal(last(storage).source, 'clarification');
  assert.equal(last(storage).particleStudy, undefined);
  const unconfirmed = app.prepareJapanesePlaceExample();
  app = createHarness({ storage });
  assert.deepEqual(confirmed(storage), problem);
  assert.equal(await app.explain(), false);
  assert.equal(app.confirmJapanesePlaceExample(unconfirmed, '図書館'), false);
  assert.ok(app.confirmJapanesePlaceExample(app.prepareJapanesePlaceExample(), '図書館'));
  assert.match(learningTurn(last(storage), 'en').text, /図書館で走ります/u);
  assert.equal(current(storage).session.id, baseline.id);

  await app.openTopic('particles');
  assert.notEqual(current(storage).session.id, baseline.id);
  const saved = JSON.parse(storage.getItem(STORAGE_KEY)).sessions.find(({ id }) => id === baseline.id);
  assert.deepEqual(saved.problem, problem);
  assert.equal(app.openSession(baseline.id), true);
  assert.equal(current(storage).session.topicId, 'reading');
  await app.ask('新題：讀一條 N4 日常通知：圖書館還書通知');
  assert.notEqual(current(storage).session.id, baseline.id);
  assert.ok(app.openSession(baseline.id));
  assert.deepEqual(confirmed(storage), problem);
});

test('missing, ambiguous, or unsupported terms stay in their confirmed-source conversation', async () => {
  for (const [original, questions] of [
    ['食堂で勉強します。', [
      '換地點還能保留 で 嗎？',
      '把「公園」換成「学校」，還能保留「で」嗎？',
      '把「食堂」換成「学校」或「公園」，還能保留「で」嗎？',
      '把「食堂」換成「空港」，還能保留「で」嗎？',
      '把「食堂」換成「学校」，可以改成「に」嗎？',
      '把「食堂」換成「学校」，再把「学校」改成「公園」，還能保留「で」嗎？',
      'Change 「食堂」 to 「学校」 and use the verb 「行きます」. Do I still use で?',
    ]],
    ['食堂で働きます。', ['把「食堂」換成「学校」，還能保留「で」嗎？']],
    ['食堂で勉強します。公園で走ります。', ['把「食堂」換成「学校」，還能保留「で」嗎？']],
  ]) {
    const storage = memory();
    const app = createHarness({ storage });
    await readPhoto(app, original);
    const { id } = current(storage).session;
    const problem = confirmed(storage);
    for (const prompt of questions) {
      assert.equal(await app.ask(prompt), false, prompt);
      const { count, session } = current(storage);
      assert.equal(count, 1, prompt);
      assert.equal(session.id, id);
      assert.equal(session.topicId, 'reading');
      assert.deepEqual(confirmed(storage), problem);
      const reply = last(storage);
      assert.equal(reply.source, 'clarification');
      for (const { id: lang } of LOCALES) {
        const displayed = coreText(reply.text, {}, lang);
        assert.ok(lang === 'zh-Hans' || displayed !== reply.text, lang);
        if (['en', 'es', 'ko'].includes(lang)) assert.doesNotMatch(displayed, /\p{Script=Han}/u, lang);
      }
    }
    assert.doesNotMatch(storage.getItem(STORAGE_KEY), /data:image\/|blob:/u);
  }
});

test('an OCR reading about opening or closing study materials grounds action-place で in the original', async () => {
  for (const [original, ask, subject] of [
    ['朝、教室でノートを開きます。', '原句「教室で」的「で」表示什麼？', '教室で'],
    ['午後、会議室で資料を閉じました。', 'What does the particle in 「会議室で」 mean?', '会議室で'],
  ]) {
    const storage = memory();
    let app = createHarness({ storage });
    await readPhoto(app, original);
    const { id, problem } = current(storage).session;
    assert.equal(await app.ask(ask), true);
    const answer = last(storage);
    assert.equal(answer.particleStudy.anchor.phrase, subject);
    assert.equal(answer.particleStudy.anchor.sentence, original);
    for (const { id: locale } of LOCALES) {
      const display = learningTurn(answer, locale);
      assert.ok(display.parts.some(part => part.lang === 'ja' && part.text === original));
    }
    app = createHarness({ storage });
    assert.equal(current(storage).session.id, id);
    assert.deepEqual(confirmed(storage), problem);
    assert.equal(await app.ask('What does で do in 「空港で」?'), false);
    assert.deepEqual(confirmed(storage), problem);
  }

  const storage = memory();
  const app = createHarness({ storage });
  await readPhoto(app, 'ハサミで紙を切ります。');
  assert.equal(await app.ask('原句「ハサミで」的「で」表示什麼？'), false);
  assert.equal(last(storage).source, 'clarification');
  assert.match(coreText(last(storage).text, {}, 'en'), /pattern is outside/u);
  assert.doesNotMatch(coreText(last(storage).text, {}, 'en'), /proposed place/u);
  assert.deepEqual(confirmed(storage).text, 'ハサミで紙を切ります。');
});
