import assert from 'node:assert/strict';
import test from 'node:test';
import { createHarness } from '../web/core/harness.mjs';
import { learningTurn } from '../web/i18n/learning.mjs';

const original = 'A cart rolls 56 m in 14 s, waits for 9 s, and then travels 12 m in 6 s. Find the whole-trip average speed.';
const active = app => app.getState().sessions.find(session => session.id === app.getState().activeId);
const latest = app => active(app).messages.at(-1);
const retained = app => {
  const { id, problem, teachingSteps } = active(app);
  return { id, problem, teachingSteps };
};

async function savedRoute() {
  const data = new Map();
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  const open = () => createHarness({ storage });
  const app = open();
  app.setSkill('physics');
  assert.equal(await app.ask(original), true);
  assert.equal(await app.explain(), true);
  return { app, open };
}

test('Chinese clauses retain a whole-route selector and independently produce elapsed time and rate', async () => {
  const { app, open } = await savedRoute();
  const source = retained(app);
  await app.ask('那这趟行程的平均速率是多少？');
  assert.equal(latest(app).source, 'verified');
  assert.match(learningTurn(latest(app), 'zh-Hans').text, /全程.+68 m ÷ 29 s/);
  for (const [prompt, language] of [
    ['把等候时间也算进去，这段路用了多久？请给两个结果，再算一下平均速率。谢谢。', 'zh-Hans'],
    ['总共用了多少秒？顺便给出这趟的平均速率。', 'zh-Hans'],
    ['把等待時間也計入。這趟一共用了多少秒？麻煩分別告訴我平均速率。', 'zh-Hant'],
  ]) {
    assert.equal(await app.ask(prompt), true, prompt);
    const reply = latest(app);
    assert.equal(reply.source, 'verified', prompt);
    assert.deepEqual(reply.coverage, { status: 'covered', answered: 2, total: 2 }, prompt);
    const text = learningTurn(reply, language).text;
    assert.match(text, /29 s.+20 s.+9 s/, prompt);
    assert.match(text, /68 m ÷ 29 s/, prompt);
  }
  assert.deepEqual(retained(open()), source);
});

test('a Chinese moving scope selects measured time without removing the stop from the diagram', async () => {
  const { app, open } = await savedRoute();
  const source = retained(app);
  for (const prompt of [
    '只算车轮在转的两段。请问平均速率是多少？',
    '要是只算两段运动，不含停留，移动时间和平均速率各是多少？',
    '只算移動時段，這趟的平均速率是多少？',
  ]) {
    assert.equal(await app.ask(prompt), true, prompt);
    assert.equal(latest(app).source, 'verified', prompt);
    const rendered = learningTurn(latest(app), 'zh-Hans').text;
    assert.match(rendered, /68 m ÷ 20 s = 3\.4 m\/s/, prompt);
    assert.doesNotMatch(rendered, /68 m ÷ 29 s/, prompt);
  }
  for (const prompt of [
    '只算車輪在轉的三段。平均速率是多少？',
    '只算进站前的最后一小段，平均速率是多少？',
    '把停留也计入，不算停留。求这趟的平均速率。',
    '把等待时间也算进去。请给两个结果，再算一下平均速率。',
    '如果末段时间没测，只算运动段的平均速率是多少？',
  ]) {
    assert.equal(await app.ask(prompt), false, prompt);
    assert.equal(latest(app).source, 'clarification', prompt);
    assert.doesNotMatch(learningTurn(latest(app), 'zh-Hans').text, /68 m ÷/, prompt);
  }
  assert.deepEqual(retained(open()), source);
});

test('scope headings, punctuation, and verified parentheticals compose a whole current turn', async () => {
  const { app, open } = await savedRoute();
  const source = retained(app);
  for (const [prompt, lang, duration, rate] of [
    ['我想问全程平均速率是多少呢？接着，从头到尾用了多久？谢谢。', 'zh-Hans', '29 s', '68 m ÷ 29 s'],
    ['按这趟算（等待也算在内）：一共用了多少秒？能不能帮我算平均速率？', 'zh-Hans', '29 s', '68 m ÷ 29 s'],
    ['計時口徑：算上停留（用已有資料）。這趟用了多久？再給出平均速率。', 'zh-Hant', '29 s', '68 m ÷ 29 s'],
    ['口径：只看车子在跑的时候。用时有多久？平均下来有多快？', 'zh-Hans', '20 s', '68 m ÷ 20 s = 3.4 m/s'],
  ]) {
    assert.equal(await app.ask(prompt), true, prompt);
    assert.equal(latest(app).source, 'verified', prompt);
    assert.deepEqual(latest(app).coverage, { status:'covered', answered:2, total:2 }, prompt);
    const display = learningTurn(latest(app), lang).text.split('\n\n');
    assert.ok(display.some(line => line.includes(duration) && !line.includes('÷')), prompt);
    assert.ok(display.some(line => line.includes(rate)), prompt);
  }
  assert.deepEqual(retained(open()), source);
});

test('an explicit but unbound time reference can show two recorded options without an endorsed answer', async () => {
  const { app, open } = await savedRoute();
  const source = retained(app);
  assert.equal(await app.ask('按刚才选的范围算：这趟用了多久？平均速率又是多少？'), false);
  assert.equal(latest(app).source, 'clarification');
  const options = learningTurn(latest(app), 'zh-Hans').text;
  assert.match(options, /请确认[\s\S]*全程.{0,3}68 m ÷ 29 s[\s\S]*68 m ÷ 20 s = 3\.4 m\/s/u);
  for (const prompt of [
    '全程（如果末段的时间没有测到）用了多久？平均速率又是多少？',
    '把休息时间也算上（不含停留）：一共用了多久？平均速率是多少？',
    '按刚才选的范围算（把停留时间改成两倍）：这趟用了多久？平均速率是多少？',
    '只算车轮转动的三段：平均速率是多少？',
  ]) {
    assert.equal(await app.ask(prompt), false, prompt);
    assert.equal(latest(app).source, 'clarification', prompt);
    assert.doesNotMatch(learningTurn(latest(app), 'zh-Hans').text, /68 m ÷/u, prompt);
  }
  assert.deepEqual(retained(open()), source);
});
