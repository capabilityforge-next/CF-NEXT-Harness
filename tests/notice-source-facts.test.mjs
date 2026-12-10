import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';

function lab(skillId) {
  const local = new Map();
  const storage = { getItem: key => local.get(key) ?? null, setItem: (key, value) => local.set(key, value) };
  const reopen = () => createHarness({ storage });
  const app = reopen();
  app.setSkill(skillId);
  return { app, reopen };
}
const active = app => app.getState().sessions.find(session => session.id === app.getState().activeId);
const latest = app => active(app).messages.at(-1);
const words = (app, locale = 'en') => learningTurn(latest(app), locale).text;

test('two stated English notice facts receive distinct answers with verbatim evidence', async () => {
  const { app, reopen } = lab('english');
  const problem = 'Notice: “The garden workshop starts on Tuesday at 10:30 a.m. in Room Cedar. The workshop ends at 12:00 p.m.” What time does the garden workshop start? Where is it?';
  assert.equal(await app.ask(problem), true);
  assert.doesNotMatch(words(app), /10:30|Room Cedar/u);
  assert.equal(await app.explain(), true);
  assert.deepEqual(latest(app).coverage, { status: 'covered', answered: 2, total: 2 });
  assert.match(words(app), /Start time · 10:30 a\.m\.[\s\S]*Venue · Room Cedar/u);
  const id = active(app).id;
  const reopened = reopen();
  assert.equal(await reopened.ask('What time does it end?'), true);
  assert.match(words(reopened), /End time · 12:00 p\.m/u);
  assert.equal(active(reopened).id, id);
  assert.equal(active(reopened).problem.text, problem);
});

test('when an end time is absent, use the venue and name the open part', async () => {
  const { app, reopen } = lab('english');
  const original = 'Notice: The radio club meeting starts at 18:30 in Hall 5. What time does it end? Where is it?';
  assert.equal(await app.ask(original), true);
  assert.equal(await app.explain(), true);
  assert.deepEqual(latest(app).coverage, { status: 'partial', answered: 1, total: 2 });
  assert.notEqual(latest(app).source, 'verified');
  assert.match(words(app), /Venue · Hall 5[\s\S]*couldn’t confirm the end time/u);
  assert.doesNotMatch(words(app), /End time · 18:30/u);
  const at = reopen();
  assert.equal(await at.ask('Which line says that?'), true);
  assert.match(words(at), /Source · “The radio club meeting starts at 18:30 in Hall 5.”/u);
  assert.equal(active(at).problem.text, original);
});

test('a contradictory start time cannot cancel independently stated venue evidence', async () => {
  const { app } = lab('english');
  const original = 'Notice: The makers club begins at 09:30 in Hall Maple. The makers club begins at 10:30. When does the makers club begin? Where is the makers club?';
  assert.equal(await app.ask(original), true);
  assert.equal(await app.explain(), true);
  assert.match(words(app), /Venue · Hall Maple[\s\S]*competing details[\s\S]*09:30 \/ 10:30/u);
  assert.notEqual(latest(app).source, 'verified');
  assert.deepEqual(latest(app).coverage, { status: 'partial', answered: 1, total: 2 });
  await app.ask('When does the music club begin?');
  assert.match(words(app), /Which event from your notice/u);
  assert.equal(latest(app).source, 'clarification');
  assert.equal(active(app).problem.text, original);
});

test('a Japanese notice supports two separate questions and highlights the source in six interface languages', async () => {
  const { app, reopen } = lab('japanese');
  const notice = 'お知らせ：工作教室は金曜日の午前10時に始まります。会場は二階の会議室です。工作教室は何時に始まりますか。どこですか。';
  assert.equal(await app.ask(notice), true);
  assert.doesNotMatch(words(app), /午前10時|二階の会議室/u);
  assert.equal(await app.explain(), true);
  assert.deepEqual(latest(app).coverage, { status: 'covered', answered: 2, total: 2 });
  for (const locale of ['en', 'es', 'zh-Hans', 'zh-Hant', 'ja', 'ko']) {
    const message = learningTurn(latest(app), locale);
    assert.ok(message.parts.flatMap(part => part.runs ?? []).some(run => run.lang === 'ja' && run.text === '会場は二階の会議室です。'), locale);
  }
  const resumed = reopen();
  assert.equal(await resumed.ask('何曜日ですか？'), true);
  assert.match(words(resumed), /Day or date · 金曜日/u);
  assert.equal(active(resumed).problem.text, notice);
  assert.equal(active(resumed).id, active(app).id);
});

test('an unqualified Japanese time is kept as written, then a missing end stays open', async () => {
  const { app } = lab('japanese');
  const original = '案内：版画講座は木曜日の三時に始まります。場所は南の部屋です。版画講座は何時に終わりますか。版画講座は何時に始まりますか。';
  assert.equal(await app.ask(original), true);
  assert.equal(await app.explain(), true);
  assert.match(words(app), /Start time · 三時[\s\S]*couldn’t confirm the end time/u);
  assert.doesNotMatch(words(app), /03:00|15:00/u);
  assert.notEqual(latest(app).source, 'verified');
  assert.equal(active(app).problem.text, original);
});

test('two named events require a named or otherwise unique reference', async () => {
  const { app } = lab('english');
  const original = 'Notice: The film club starts at 16:00 in Hall West. The chess club starts at 17:30 in Hall Oak. Where is it?';
  assert.equal(await app.ask(original), false);
  assert.match(words(app), /Which event from your notice/u);
  assert.equal(await app.ask('Where is the chess club?'), true);
  assert.match(words(app), /Venue · Hall Oak/u);
  assert.doesNotMatch(words(app), /Hall West/u);
  assert.equal(active(app).problem.text, original);
});

test('a time bound and a separate sign-up location cannot be confused with stated event facts', async () => {
  const { app } = lab('english');
  const original = 'Notice: The metalwork club meets after 09:30 in Hall Ash. The metalwork club ends at noon. What time does it start? Where is it?';
  assert.equal(await app.ask(original), true);
  await app.explain();
  assert.match(words(app), /Venue · Hall Ash[\s\S]*couldn’t confirm the start time/u);
  assert.doesNotMatch(words(app), /Start time · 09:30/u);
  assert.notEqual(latest(app).source, 'verified');
  assert.equal(await app.ask('What time does it end?'), true);
  assert.match(words(app), /End time · noon/u);
  await app.ask('Where do I sign up?');
  assert.notEqual(latest(app).source, 'verified');
  assert.doesNotMatch(words(app), /Venue · Hall Ash/u);
  assert.equal(active(app).problem.text, original);
});

test('a pronoun in a second subquestion stays tied to the named first event, even when that event has no venue', async () => {
  const { app, reopen } = lab('english');
  const original = 'Notice: The allotment tour begins at 08:45. The choir rehearsal starts at 10:00 in Room Lime. What time does the allotment tour begin? Where is it?';
  assert.equal(await app.ask(original), true);
  await app.explain();
  assert.match(words(app), /Start time · 08:45[\s\S]*couldn’t confirm the venue/u);
  assert.doesNotMatch(words(app), /Room Lime/u);
  assert.deepEqual(latest(app).coverage, { status: 'partial', answered: 1, total: 2 });
  const checked = active(app);
  const cold = reopen();
  await cold.ask('Where is it?');
  assert.equal(latest(cold).source, 'clarification');
  assert.doesNotMatch(words(cold), /Room Lime/u);
  assert.equal(await cold.ask('Where is the choir rehearsal?'), true);
  assert.match(words(cold), /Venue · Room Lime/u);
  assert.equal(active(cold).id, checked.id);
  assert.deepEqual(active(cold).problem, checked.problem);
});

test('an event with an unparsed schedule cannot borrow another event’s venue', async () => {
  const { app } = lab('english');
  const original = 'Notice: The aquarium tour opens at dawn. The violin class starts at 09:00 in Studio Gray. When does the aquarium tour open? Where is it?';
  assert.equal(await app.ask(original), false);
  assert.equal(latest(app).source, 'clarification');
  assert.doesNotMatch(words(app), /Studio Gray/u);
  assert.equal(active(app).problem.text, original);
});

test('a question about another day cannot be parsed as a new reading or reuse the recorded venue', async () => {
  const { app, reopen } = lab('english');
  const original = 'Notice: The kite lesson starts on Wednesday at 15:30 in Hall Leaf. What time does it start?';
  assert.equal(await app.ask(original), true);
  await app.explain();
  const before = active(app);
  assert.equal(await app.ask('When does the kite lesson start on Friday?'), false);
  assert.equal(latest(app).source, 'clarification');
  assert.match(words(app), /couldn’t tie this event to Friday/u);
  assert.doesNotMatch(words(app), /15:30|Hall Leaf/u);
  const cold = reopen();
  assert.equal(active(cold).id, before.id);
  assert.deepEqual(active(cold).problem, before.problem);
  assert.equal(await cold.ask('Where is it on Wednesday?'), true);
  assert.match(words(cold), /Venue · Hall Leaf/u);
});
