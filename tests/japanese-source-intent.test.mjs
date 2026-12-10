import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { STORAGE_KEY } from '../web/core/state.mjs';
import { coreText, LOCALES } from '../web/i18n/index.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';

async function fixture(original) {
  const memory = new Map();
  const storage = { getItem: key => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value) };
  const app = createHarness({ storage });
  app.setSkill('japanese');
  assert.ok(app.setDraft({ text: original }));
  assert.ok(await app.confirmDraft(original));
  const read = () => {
    const value = JSON.parse(storage.getItem(STORAGE_KEY));
    return { sessions: value.sessions, active: value.sessions.find(({ id }) => id === value.activeId) };
  };
  const { id, problem } = read().active;
  const current = () => {
    const data = read();
    assert.equal(data.sessions.length, 1);
    assert.equal(data.active.id, id);
    assert.equal(data.active.topicId, 'reading');
    assert.deepEqual(data.active.problem, problem);
    return data.active;
  };
  return { app, storage, read, current, id, problem };
}

function assertRole(message, original) {
  assert.equal(message.source, 'verified');
  assert.equal(message.particleStudy.relation, 'source-role');
  assert.deepEqual(message.particleStudy.samples, [message.particleStudy.anchor]);
  assert.equal(message.particleStudy.anchor.sentence, original);
  for (const { id } of LOCALES) {
    const shown = learningTurn(message, id);
    assert.equal(shown.parts[0].lang, id);
    assert.deepEqual(shown.parts.slice(1), [{ text: original, lang: 'ja' }]);
  }
}

test('negative, preservation, and clearly chosen original questions explain the original', async () => {
  const original = '会社で運動します。';
  const { app, current, storage } = await fixture(original);
  for (const question of [
    '不要把「會社」換成「教室」，我只想問「で」的意思。',
    '不要把会社换成教室，我只想问で的意思。',
    'Do not change 「会社」 to 「体育館」. What does で mean?',
    'Please don’t replace 「会社」 with 「学校」, but what does で do?',
    '「会社」を「教室」に変えないでください。助詞での役割は？',
    '「会社」を「体育館」に変える必要はありません。助詞での役割は？',
    '「会社」を変える必要はありません。での意味は？',
    '場所はそのままで、助詞での役割は？',
    'Keep the original place. What does で mean?',
    '「教室」ではなく「会社」です。助詞での役割は？',
  ]) {
    assert.equal(await app.ask(question), true, question);
    assertRole(current().messages.at(-1), original);
    assert.equal(current().messages.at(-2).text, question);
  }
  const reopened = createHarness({ storage });
  assert.equal(await reopened.ask('「会社」から「食堂」に替える必要はありません。助詞での役割は？'), true);
  assertRole(current().messages.at(-1), original);
});

test('excluded or off-source objects and conflicting edits keep the source and ask for clarification', async () => {
  const { app, current, storage } = await fixture('教室で練習します。');
  const verified = current();
  for (const [question, outside] of [
    ['「教室」ではなく「体育館」です。助詞での役割は？', true],
    ['不是「教室」，而是「體育館」。助詞「で」是什麼意思？', true],
    ['Not about 「教室」, but about 「食堂」. What does で do?', true],
    ['「教室で」が原文です。体育館で の「で」の役割は？', true],
    ['「教室で」が原文ですが、問うのは「空港で」の「で」です。', true],
    ['The original says 「教室で」. What does で mean in 空港で?', true],
    ['Do not change 「教室」 to 「体育館」. What does で mean in 「学校で」?', true],
    ['不要把「教室」換成「體育館」，但請把「教室」換成「學校」，我想問「で」的意思。', false],
    ['Keep the original place. Change 「教室」 to 「会社」 and keep で.', false],
  ]) {
    assert.equal(await app.ask(question), false, question);
    const now = current();
    const reply = now.messages.at(-1);
    assert.equal(reply.source, 'clarification');
    assert.equal(reply.particleStudy, undefined);
    assert.deepEqual(now.context, verified.context);
    assert.equal(now.lastQuestion, verified.lastQuestion);
    if (outside) assert.match(coreText(reply.text, {}, 'en'), /doesn’t match the confirmed sentence/u, question);
  }
  const reopened = createHarness({ storage });
  assert.equal(await reopened.ask('「教室で」の「で」は何の役割ですか？'), true);
  assertRole(current().messages.at(-1), '教室で練習します。');
});

test('spelling variants leave the original in place and require an explicit example selection', async () => {
  const original = '昨日、図書館で勉強します。';
  const { app, current, read, id, problem, storage } = await fixture(original);
  for (const [question, place] of [
    ['把「圖書館」換成「體育館」，還能保留「で」嗎？', '体育館'],
    ['把「图书馆」换成「公园」，还能用「で」吗？', '公園'],
    ['Change 「圖書館」 to 「學校」 and keep で. What does it do?', '学校'],
  ]) {
    assert.equal(await app.ask(question), false, question);
    const now = current();
    assert.equal(now.messages.at(-2).text, question);
    assert.equal(now.messages.at(-1).source, 'clarification');
    assert.equal(now.messages.at(-1).particleStudy, undefined);
    assert.ok(app.confirmJapanesePlaceExample(app.prepareJapanesePlaceExample(), place));
    const reply = current().messages.at(-1);
    assert.equal(reply.particleStudy.relation, 'source-replacement');
    assert.equal(reply.particleStudy.anchor.sentence, original);
    assert.equal(reply.particleStudy.samples[0].sentence, '昨日、' + place + 'で勉強します。');
  }
  assert.equal(await app.ask('把「圖書館」換成「太空站」，還能用「で」嗎？'), false);
  assert.equal(current().messages.at(-1).source, 'clarification');
  const reopened = createHarness({ storage });
  assert.equal(await reopened.ask('「圖書館で」の「で」は何を表しますか？'), true);
  assertRole(current().messages.at(-1), original);
  await reopened.ask('新題：讀一條 N4 日常通知：圖書館還書通知');
  assert.notEqual(read().active.id, id);
  assert.deepEqual(read().sessions.find(session => session.id === id).problem, problem);
  assert.ok(reopened.openSession(id));
  assert.deepEqual(read().active.problem, problem);

  const raw = await fixture('圖書館で勉強します。');
  assert.equal(await raw.app.ask('把「圖書館」換成「學校」，還能用「で」嗎？'), false);
  assert.equal(raw.current().messages.at(-1).source, 'clarification');
  assert.equal(raw.current().problem.text, '圖書館で勉強します。');
});
