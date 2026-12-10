import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { STORAGE_KEY } from '../web/core/state.mjs';
import { JAPANESE_PLACE_CONFIRMATION } from '../web/skills/japanese-image-particles.mjs';

async function fixture(original) {
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const tutor = createHarness({ storage });
  tutor.setSkill('japanese');
  tutor.setDraft({ text: original });
  assert.ok(await tutor.confirmDraft(original));
  const snapshot = () => JSON.parse(storage.getItem(STORAGE_KEY));
  const active = () => snapshot().sessions.find(({ id }) => id === snapshot().activeId);
  return { tutor, storage, active, snapshot };
}

test('free text never generates a replacement for affirmative, withdrawn, or ambiguous commands', async () => {
  const original = '教室で練習します。';
  const { tutor, active, storage } = await fixture(original);
  const { id, problem } = active();
  for (const question of [
    'Please change 「教室」 to 「食堂」. What does で mean?',
    'No quiero cambiar 「教室」 por 「体育館」. ¿Qué indica で?',
    'Prefiero no cambiar «教室» por «会社». ¿Qué papel tiene で?',
    '「教室」を「図書館」に変えてください。今の変更はキャンセルします。助詞「で」の役割は？',
    '「教室」を「公園」に変えて。やっぱり今のは取り消します。助詞での役割は？',
    'Change 「教室」 to 「学校」. Actually, leave it as it is. What does で mean?',
    'Change 「教室」 to 「会社」 or maybe 「公園」. What does で mean?',
    '把「教室」換成「體育館」，還能用「で」嗎？',
    '「教室」ではなく「体育館」です。助詞での役割は？',
    'Do not change 「教室」 to 「学校」. What does で mean?',
  ]) {
    await tutor.ask(question);
    const now = active();
    assert.equal(now.id, id, question);
    assert.deepEqual(now.problem, problem, question);
    const response = now.messages.at(-1);
    assert.ok(response.source === 'clarification' || response.particleStudy?.relation === 'source-role', question);
    assert.ok(!response.particleStudy?.samples.some(({ sentence }) => sentence !== original), question);
    assert.ok(!now.messages.some(message => message.particleStudy?.relation === 'source-replacement'), question);
  }
  const restored = createHarness({ storage });
  assert.equal(await restored.explain(), false);
  assert.equal(active().id, id);
  assert.deepEqual(active().problem, problem);
});

test('the explicit generator is one shot, tied to the current original, and unwritten before confirmation', async () => {
  const original = '食堂で勉強します。';
  const { tutor, storage, active } = await fixture(original);
  const { id, problem } = active();
  const unchanged = storage.getItem(STORAGE_KEY);
  const cancel = tutor.prepareJapanesePlaceExample();
  assert.equal(cancel.original, original);
  assert.equal(cancel.place, '食堂');
  assert.ok(cancel.choices.includes('体育館'));
  assert.ok(!cancel.choices.includes('食堂'));
  assert.equal(storage.getItem(STORAGE_KEY), unchanged);
  tutor.cancelJapanesePlaceExample();
  assert.equal(tutor.confirmJapanesePlaceExample(cancel, '体育館'), false);
  assert.equal(storage.getItem(STORAGE_KEY), unchanged);

  const abandoned = tutor.prepareJapanesePlaceExample();
  const reopened = createHarness({ storage });
  assert.equal(reopened.confirmJapanesePlaceExample(abandoned, '体育館'), false);
  const unsafe = reopened.prepareJapanesePlaceExample();
  assert.equal(reopened.confirmJapanesePlaceExample(unsafe, '偽の地点'), false);
  assert.equal(reopened.confirmJapanesePlaceExample(unsafe, '体育館'), false);
  assert.equal(storage.getItem(STORAGE_KEY), unchanged);

  const stale = reopened.prepareJapanesePlaceExample();
  reopened.newSession('japanese', 'reading');
  assert.ok(reopened.openSession(id));
  assert.equal(reopened.confirmJapanesePlaceExample(stale, '体育館'), false);

  const allowed = reopened.prepareJapanesePlaceExample();
  assert.equal(reopened.confirmJapanesePlaceExample(allowed, '体育館'), true);
  assert.equal(reopened.confirmJapanesePlaceExample(allowed, '体育館'), false);
  assert.deepEqual(active().problem, problem);
  const response = active().messages.at(-1);
  assert.equal(response.action, JAPANESE_PLACE_CONFIRMATION);
  assert.equal(response.source, 'verified');
  assert.equal(response.particleStudy.samples[0].sentence, '体育館で勉強します。');
  const cold = createHarness({ storage });
  assert.equal(cold.getState().sessions.find(({ id: candidate }) => candidate === id).messages.at(-1).source, 'verified');

  const beforeCorrection = cold.prepareJapanesePlaceExample();
  assert.ok(cold.editProblem());
  assert.ok(await cold.confirmDraft('教室で勉強します。'));
  assert.equal(cold.confirmJapanesePlaceExample(beforeCorrection, '体育館'), false);
  assert.equal(active().problem.text, '教室で勉強します。');
});

test('prior free-text generated examples reopen as guidance, with the original intact', async () => {
  const { tutor, storage, active, snapshot } = await fixture('食堂で勉強します。');
  assert.ok(tutor.confirmJapanesePlaceExample(tutor.prepareJapanesePlaceExample(), '体育館'));
  const legacy = snapshot();
  const row = legacy.sessions.find(({ id }) => id === legacy.activeId);
  const original = active().problem;
  delete row.messages.at(-1).action;
  storage.setItem(STORAGE_KEY, JSON.stringify(legacy));
  const reopened = createHarness({ storage });
  const restored = reopened.getState().sessions.find(({ id }) => id === legacy.activeId);
  assert.deepEqual(restored.problem, original);
  assert.equal(restored.messages.at(-1).source, 'clarification');
  assert.equal(restored.messages.at(-1).particleStudy, undefined);
  assert.doesNotMatch(restored.messages.at(-1).text, /体育館/u);
});
