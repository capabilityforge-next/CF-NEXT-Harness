import assert from 'node:assert/strict';
import test from 'node:test';
import { validateScene } from '../web/scene/schema.mjs';
import { createPractice, deriveLesson, getSkill, gradePractice, matchTopic, packs, SKILLS } from '../web/skills/index.mjs';

const follow = (lesson, text, phase = 'followup') => deriveLesson({
  skillId: lesson.context.skillId, topicId: lesson.topicId, text, phase,
  priorScene: lesson.scene, priorContext: lesson.context,
});

test('all six original skills start supported, have practice and withhold solved output during hints', () => {
  const skills = ['math', 'physics', 'chemistry', 'science', 'english', 'japanese'];
  assert.deepEqual(Object.keys(SKILLS), skills);
  assert.equal(getSkill('__proto__'), null);
  assert.equal(getSkill('astronomy'), null);
  // Pack topics are reviewed separately by the pack checks in tests/tutor-cli.test.mjs.
  const builtIn = (skillId) => SKILLS[skillId].topics.filter(({ id }) => !packs.get(skillId, id));
  assert.equal(skills.flatMap(builtIn).length, 17);
  for (const skillId of skills) {
    const skill = getSkill(skillId);
    assert.ok(Object.isFrozen(skill));
    for (const { id: topicId, starter } of builtIn(skillId)) {
      assert.equal(matchTopic(skillId, starter), topicId);
      const lesson = deriveLesson({ skillId, topicId, text: starter });
      assert.equal(lesson.support, 'supported', starter);
      assert.ok(lesson.explanation);
      assert.ok(lesson.facts.length > 0);
      assert.ok(lesson.sources.every((source) => source.version === skill.knowledgeVersion
        && source.origin === 'CF NEXT 自编课包'));
      if (lesson.scene) assert.ok(validateScene(lesson.scene));
      const hint = deriveLesson({ skillId, topicId, text: starter, phase: 'hint' });
      assert.equal(hint.support, 'supported');
      assert.ok(hint.hint);
      assert.deepEqual(hint.facts, []);
      assert.equal(Object.hasOwn(hint, 'explanation'), false);
      assert.equal(Object.hasOwn(hint, 'scene'), false);
      const explained = follow(hint, '展开讲解', 'explain');
      assert.equal(explained.support, 'supported', starter);
      assert.deepEqual(explained.scene, lesson.scene);
      const exercise = createPractice({ skillId, topicId, seed: 'curriculum-audit', priorContext: lesson.context });
      assert.ok(exercise.prompt);
      assert.equal(gradePractice(exercise, exercise.answer).correct, true);
      assert.equal(gradePractice(exercise, '猜的').correct, false);
      assert.equal(gradePractice(exercise, '').correct, false);
    }
  }
});

test('math computes unseen fractions, reads a new focus and updates slope, timing and endpoints', () => {
  const lesson = deriveLesson({ skillId: 'math', text: '画 y=-3/2x+4，x=2 时看一下。' });
  assert.deepEqual(lesson.scene, { kind: 'line', m: -1.5, b: 4, focusX: 2 });
  assert.ok(lesson.facts.some((fact) => fact.includes('得 y=1')));
  const retimed = follow(lesson, '只改斜率到 -2？');
  assert.deepEqual(retimed.scene, { kind: 'line', m: -2, b: 4, focusX: 2 });
  const changed = follow(lesson, '把斜率改成 -2.5，保持截距不变。');
  assert.deepEqual(changed.scene, { kind: 'line', m: -2.5, b: 4, focusX: 2 });
  assert.ok(changed.facts.some((fact) => fact.includes('得 y=-1')));
  const animation = follow(changed, '用 4 秒显示标记从 x=-1 走到 x=4。');
  assert.deepEqual(animation.scene, {
    kind: 'line', m: -2.5, b: 4, focusX: 2, startX: -1, endX: 4, duration: 4,
  });
  assert.ok(validateScene(animation.scene));
  assert.deepEqual(follow(animation, '这一步为什么？').scene, animation.scene);
  assert.match(follow(animation, '能说简单一点吗？').explanation, /向右走一步/u);
});

test('math verifies two-point and intersection reasoning and rejects missing or conflicting conditions', () => {
  const slopes = deriveLesson({ skillId: 'math', topicId: 'linear', text: '已知过 (3,5) 和 (4,9)，求斜率。' });
  assert.deepEqual(slopes.scene, { kind: 'line', m: 4, b: -7 });
  assert.match(slopes.facts[0], /纵坐标变化为 4，横坐标变化为 1/u);
  const intersect = deriveLesson({ skillId: 'math', text: '已知 y=3x-1，y=x+4，两条线交于何处？' });
  assert.equal(intersect.topicId, 'intersection');
  assert.deepEqual(intersect.scene.reference, { m: 1, b: 4 });
  assert.match(intersect.facts.join(''), /\(2\.5, 6\.5\)/u);
  const parallel = deriveLesson({ skillId: 'math', text: 'y=4x-2，y=4x+7，交点在哪里？' });
  assert.match(parallel.facts.join(''), /平行，没有交点/u);
  for (const text of ['求这条直线的斜率', 'y=2x+', 'y=2x²+1', 'y=3x+1，斜率设为 2', '由 (2,1) 和 (2,5) 求斜率']) {
    assert.equal(deriveLesson({ skillId: 'math', topicId: 'linear', text }).support, 'clarify', text);
  }
  assert.equal(deriveLesson({ skillId: 'math', topicId: 'linear', text: '给我推荐一部科幻电影。' }).support, 'unsupported');
});

test('physics preserves signed motion and separates displacement from distance', () => {
  const motion = deriveLesson({ skillId: 'physics', text: '小车由 7 米处出发，以 -2 米/秒匀速运动。4 秒后在哪？' });
  assert.deepEqual(motion.scene, { kind: 'motion', origin: 7, velocity: -2, time: 4 });
  assert.match(motion.facts.join(''), /x=-1 m/u);
  assert.match(motion.facts.join(''), /位移是 -8 m，路程是 8 m/u);
  const shift = follow(motion, '把起点设为 -3 米，看第 2 秒。');
  assert.deepEqual(shift.scene, { kind: 'motion', origin: -3, velocity: -2, time: 4, cursor: 2 });
  assert.match(shift.facts.join(''), /x=-7 m/u);
  const extrapolate = deriveLesson({ skillId: 'physics', topicId: 'velocity', text: '3 秒时在 9 米处，5 秒时在 1 米处，匀速运动。8 秒后在什么位置？' });
  assert.deepEqual(extrapolate.scene, { kind: 'motion', origin: 21, velocity: -4, time: 8 });
  assert.match(extrapolate.facts.join(''), /x=-11 m/u);
  assert.equal(deriveLesson({ skillId: 'physics', text: '3 秒时在 9 米处，5 秒时在 1 米处。求之后的位置？' }).support, 'clarify');
  assert.equal(deriveLesson({ skillId: 'physics', text: '从 1 米处出发，以 2 千米/小时匀速运动，3 秒后的位置？' }).support, 'clarify');
});

test('chemistry validates abstract and real formula diagrams, and does not fill unclear subscripts', () => {
  const abstract = deriveLesson({ skillId: 'chemistry', text: '为 A₂ + B₂ → A₃B₄ 配平' });
  const checked = validateScene(abstract.scene);
  assert.equal(checked.abstract, true);
  assert.deepEqual(checked.species.map(({ coefficient }) => coefficient), [3, 4, 2]);
  assert.deepEqual(checked.counts, [
    { element: 'A', reactant: 6, product: 6 }, { element: 'B', reactant: 8, product: 8 },
  ]);
  const edit = follow(abstract, '把 A3B4 的系数改成 3，核对原子数。');
  assert.match(edit.facts.join(''), /仍有原子种类的总数不同/u);
  assert.deepEqual(validateScene(edit.scene).counts, [
    { element: 'A', reactant: 6, product: 9 }, { element: 'B', reactant: 8, product: 12 },
  ]);
  const checkedKnown = deriveLesson({ skillId: 'chemistry', text: '核对 2H₂ + O₂ → 2H₂O 吗？' });
  assert.equal(validateScene(checkedKnown.scene).abstract, undefined);
  assert.match(checkedKnown.facts.join(''), /前后相同/u);
  assert.equal(deriveLesson({ skillId: 'chemistry', text: 'H₂ + O₂ → H?O 配平' }).support, 'clarify');
  assert.equal(deriveLesson({ skillId: 'chemistry', text: '有多少原子？' }).support, 'clarify');
  assert.equal(deriveLesson({ skillId: 'chemistry', topicId: 'balance', text: '请告诉我怎么制取未知实验中的产物' }).support, 'unsupported');
});

test('science uses one confirmed data set and explicitly separates evidence from causation', () => {
  const data = deriveLesson({ skillId: 'science', text: '三组豆苗记录为 A组=4，B组=7，C组=7。单位：株。' });
  assert.deepEqual(data.scene, { kind: 'evidence', labels: ['A组', 'B组', 'C组'], values: [4, 7, 7], unit: '株' });
  assert.match(data.facts.join(''), /B组、C组的观察值最大/u);
  assert.match(data.explanation, /无法排除/u);
  const update = follow(data, '把 C组 改成 2。');
  assert.deepEqual(update.scene.values, [4, 7, 2]);
  assert.match(update.facts.join(''), /C组的观察值最小/u);
  assert.equal(deriveLesson({ skillId: 'science', text: '数据：A组=4，B组=7，C组=?。' }).support, 'clarify');
  assert.equal(deriveLesson({ skillId: 'science', text: '数据：甲组=1m，乙组=100cm。' }).support, 'clarify');
  assert.equal(deriveLesson({ skillId: 'science', text: '甲组=50%，乙组=90%。' }).scene.unit, '%');
  const peas = deriveLesson({ skillId: 'science', text: '豌豆花色，Aa × aa 的后代一定是白花吗？' });
  assert.deepEqual(validateScene(peas.scene).parents, ['Aa', 'aa']);
  assert.match(peas.facts.join(''), /白花概率 2\/4/u);
  assert.match(follow(peas, '样本有四株时也一定吗？').facts.join(''), /不保证/u);
});

test('adult language tracks deliver original short texts and carry context without a grade', () => {
  const level = { ageBand: 'adult', level: 'A2', grade: null };
  const reading = deriveLesson({ skillId: 'english', text: '读一篇 A2 短文，找出原因的依据。', settings: level });
  assert.match(reading.facts[0], /The garden workshop/);
  assert.match(follow(reading, '为什么把活动改到室内？').facts.join(''), /rain was expected/);
  const pair = deriveLesson({ skillId: 'english', text: '改写：“The train was slow, so Mira missed the meeting.”' });
  assert.match(pair.facts.join(''), /Mira missed the meeting because the train was slow\./);
  assert.match(deriveLesson({ skillId: 'english', text: 'go 的过去式？' }).facts.join(''), /went/);
  assert.equal(deriveLesson({ skillId: 'english', text: '读一篇 C1 短文。' }).support, 'clarify');
  const particles = deriveLesson({
    skillId: 'japanese', text: getSkill('japanese').topics[1].starter,
    settings: { ageBand: 'adult', level: 'N5', grade: null },
  });
  assert.match(particles.facts.join(''), /図書館で/u);
  assert.match(follow(particles, '可以改成に吗？').facts.join(''), /发生地点/u);
  const changed = follow(particles, '地点换成家怎么说？');
  assert.match(changed.facts.join(''), /うちで 本を/u);
  assert.match(follow(changed, '这一步为什么？').facts.join(''), /うちで 本を/u);
  assert.match(follow(changed, '把地点改成公园。').facts.join(''), /公園で 本を/u);
  assert.equal(follow(changed, '推荐东京的旅店').support, 'unsupported');
  assert.equal(deriveLesson({ skillId: 'japanese', text: '做 N2 短句训练。' }).support, 'clarify');
});

test('independent practice excludes taught and recent items, and grades equivalent values only', () => {
  const lesson = deriveLesson({ skillId: 'english', text: '图书馆短文找证据。' });
  const args = { skillId: 'english', topicId: 'reading', seed: 'independent', priorContext: lesson.context };
  const first = createPractice(args);
  assert.notEqual(first.id, 'english:reading:library');
  assert.deepEqual(first, createPractice(args));
  const second = createPractice({ ...args, excludedIds: [first.id] });
  assert.notEqual(second.id, first.id);
  assert.equal(createPractice({ ...args, excludedIds: [first.id, second.id] }), null);
  const probability = createPractice({ skillId: 'science', topicId: 'genetics', seed: 'equivalence' });
  assert.equal(gradePractice(probability, String(Number(probability.answer) * 100) + '％').correct, true);
  assert.equal(gradePractice(probability, String(Number(probability.answer) * 4) + '/4').correct, true);
  assert.equal(gradePractice(probability, '0/0').correct, false);
  const coefficient = createPractice({ skillId: 'chemistry', topicId: 'balance', seed: 'ratio' });
  assert.equal(gradePractice(coefficient, coefficient.answer.replaceAll(' ', '、')).correct, true);
  assert.equal(gradePractice(coefficient, coefficient.answer.split(' ').map((value) => String(2 * Number(value))).join(' ')).correct, false);
  const velocity = createPractice({ skillId: 'physics', topicId: 'velocity', seed: 'units' });
  assert.equal(gradePractice(velocity, velocity.answer + ' m/s').correct, true);
  assert.equal(gradePractice(velocity, velocity.answer + ' m').correct, false);
  assert.doesNotMatch(gradePractice(velocity, '25').feedback, /[-\d]/u);
});

test('sentence punctuation leaves a verified math edit but malformed numbers are refused', () => {
  const line = deriveLesson({ skillId: 'math', text: 'Find y at x = 4 for y = 2x + 1.' });
  const edit = follow(line, 'Keep b = 1. Set slope to -0.5 and x = 4.');
  assert.deepEqual(edit.scene, { kind: 'line', m: -0.5, b: 1, focusX: 4 });
  assert.match(edit.facts.join(''), /y=-1/u);
  for (const invalid of ['Set slope to -0.5.x.', 'Set slope to -0.5.2.', 'Set slope to 4. 5.']) {
    assert.equal(follow(line, invalid).support, 'clarify', invalid);
  }
});

test('a two-segment answer recomputes either numeric leg and refuses ambiguous or extra legs', () => {
  const stem = '小车从 -2 米处出发。第一段以 -2 米/秒匀速运动 3 秒，第二段以 4 米/秒匀速运动 2 秒。';
  const studied = deriveLesson({ skillId: 'physics', text: stem + '求总位移和总路程。' });
  assert.match(studied.facts.join(''), /总位移 2 m，总路程 14 m。终点坐标 0 m/u);
  assert.match(follow(studied, '第一段持续时间改为 4 秒。').facts.join(''), /总位移 0 m，总路程 16 m/u);
  assert.equal(follow(studied, '第一段速度改为 4 米/秒²。').support, 'clarify');
  assert.equal(deriveLesson({ skillId: 'physics', text: stem + '第三段以 9 米/秒匀速运动 3 秒。求总位移。' }).support, 'clarify');
  assert.equal(deriveLesson({ skillId: 'physics', text: stem.replace('匀速运动', '非匀速运动') + '求总路程。' }).support, 'clarify');
});

test('reviewed four-term balancing creates a different four-term conservation exercise', () => {
  const lesson = deriveLesson({ skillId: 'chemistry', text: '抽象粒子式 A₃B + BD → AB₂ + D₂ 配平。' });
  assert.ok(lesson.facts.some((fact) => fact.includes('3a = c')));
  assert.ok(lesson.facts.some((fact) => fact.includes('A₃B')));
  const exercise = createPractice({ skillId: 'chemistry', topicId: 'balance', seed: 'four-terms', priorContext: lesson.context });
  assert.equal(exercise.answer.split(' ').length, 4);
  assert.doesNotMatch(exercise.prompt, /A₃B \+ BD → AB₂ \+ D₂/u);
  assert.equal(gradePractice(exercise, exercise.answer).correct, true);
  assert.equal(gradePractice(exercise, exercise.answer.split(' ').map((value) => Number(value) * 2).join(' ')).correct, false);
  const atomCount = deriveLesson({ skillId: 'chemistry', text: '3A₂B 有几个 B 原子？' });
  assert.match(atomCount.facts.join(''), /B：每个粒子有 1 个；3 个粒子共有 3 个/u);
});

test('evidence edits retain the original unit and fair-test follow-up identifies the right confound', () => {
  const lesson = deriveLesson({ skillId: 'science', text: '数据：甲组=2，乙组=4。单位：厘米。' });
  assert.deepEqual(follow(lesson, '把 甲组 的记录改为 3。').scene.values, [3, 4]);
  assert.equal(follow(lesson, '把 甲组 的记录改为 3 m。').support, 'clarify');
  assert.equal(follow(lesson, '把 甲组 改为 3。单位：米。').support, 'clarify');
  const variables = deriveLesson({ skillId: 'science', text: '比较水温对食盐完全溶解的时间，怎样控制变量？' });
  assert.match(follow(variables, '如果盐量也不同，还能把差异归给水温吗？').facts.join(''), /盐量和水温同时变化/u);
  assert.equal(follow(variables, '想研究风向对干燥速度的影响，怎样控制变量？').support, 'clarify');
});

test('library starters respect adult reading levels, and typed sentences stay grounded', () => {
  for (const [skillId, level, unreviewed, expected] of [
    ['english', 'B1', 'C2', /repair shop/u], ['japanese', 'N4', 'N1', /土曜日の午後/u],
  ]) {
    const starter = getSkill(skillId).topics.find(({ id }) => id === 'reading').starter;
    const lesson = deriveLesson({ skillId, text: starter, settings: { ageBand: 'adult', level } });
    assert.match(lesson.facts.join(''), expected);
    assert.equal(deriveLesson({ skillId, text: starter, settings: { ageBand: 'adult', level: unreviewed } }).support, 'clarify');
    assert.equal(createPractice({ skillId, topicId: 'reading', settings: { level: unreviewed } }), null);
  }
  const englishCase = deriveLesson({ skillId: 'english', text: '一般过去时：“Did Rowan see two boats last week?”' });
  assert.match(follow(englishCase, 'Make it negative.').facts.join(''), /Rowan did not see two boats last week/u);
  assert.equal(deriveLesson({ skillId: 'english', text: '一般过去时：“Did the two pupils synthesize these examples?”' }).support, 'clarify');
  const japaneseCase = deriveLesson({ skillId: 'japanese', text: '「昨日、会社で手紙を書きました。」里的助词分别做什么？' });
  assert.match(japaneseCase.facts.join(''), /昨日、会社で手紙を書きました/u);
  assert.match(follow(japaneseCase, '地点改成学校。').facts.join(''), /昨日、学校で手紙を書きました/u);
  assert.equal(deriveLesson({ skillId: 'japanese', text: '「駅には誰もいませんでした。」的助词分别做什么？' }).support, 'clarify');
});

test('English timestamp order and requested observation preserve signed motion and refuse mixed dimensions', () => {
  const lesson = deriveLesson({ skillId: 'physics', text: 'Uniform motion. At 9 seconds position = -6 meters; at 1 second the cart was at x=10 m. Find the velocity.' });
  assert.equal(lesson.topicId, 'velocity');
  assert.deepEqual(lesson.scene, { kind: 'motion', origin: 12, velocity: -2, time: 9 });
  assert.deepEqual(follow(lesson, 'Look at 5 seconds.').scene, { kind: 'motion', origin: 12, velocity: -2, time: 9, cursor: 5 });
  assert.equal(follow(lesson, 'Set the time to 10 m.').support, 'clarify');
  assert.equal(follow(lesson, 'At 2 seconds the cart is at x=1 m.').support, 'clarify');
  assert.equal(deriveLesson({ skillId: 'physics', text: 'The lift does not have constant velocity: x₀=8 m, v=2 m/s, t=6 s.' }).support, 'clarify');
});

test('science edits keep the same evidence unit and distinguish sample counts from a pea cross', () => {
  const data = deriveLesson({ skillId: 'science', text: 'Data: North=3, South=8. Unit: centimeters.' });
  assert.equal(data.scene.unit, 'centimeters');
  assert.deepEqual(follow(data, '把 South 改为 1').scene.values, [3, 1]);
  assert.deepEqual(follow(data, 'Update the reading for North to 10 centimeters.').scene.values, [10, 8]);
  assert.equal(follow(data, 'Change North to 2 metres.').support, 'clarify');
  const genetics = deriveLesson({ skillId: 'science', text: 'Consider pea flower color: Ll × ll.' });
  assert.match(follow(genetics, 'Does this guarantee two white-flowered seedlings in every four?').facts.join(''), /不保证/u);
  assert.equal(follow(genetics, 'Can the same Punnett model predict human eye colour?').support, 'unsupported');
});

test('native-language requests preserve a just-entered target sentence without teaching from instruction words', () => {
  const past = deriveLesson({ skillId: 'english', text: 'Simple past: “Did Sam watch a show on Monday?”' });
  assert.match(follow(past, 'Rewrite that as a negative statement.').facts.join(''), /Sam did not watch a show on Monday\./u);
  const conjunction = deriveLesson({ skillId: 'english', text: '“Because the gate was shut, Omar walked to the other entrance.” Use so.' });
  assert.match(conjunction.facts.join(''), /The gate was shut, so Omar walked to the other entrance\./u);
  const kana = deriveLesson({ skillId: 'japanese', text: 'ひらがな「も」「の」の読み方を教えてください。' });
  assert.match(kana.facts.join(''), /も → mo.*の → no/u);
  assert.equal(kana.facts.length, 2);
  const action = deriveLesson({ skillId: 'japanese', text: '「今日、公園で写真を撮ります。」の助詞は何ですか。' });
  assert.match(follow(action, '場所を学校に変更します。').facts.join(''), /今日、学校で写真を撮ります/u);
  assert.equal(follow(action, '場所を「知らない町」に変える。').support, 'clarify');
});

test('a named comparison edit changes only its own line and checks the supplied old value', () => {
  const lesson = deriveLesson({ skillId: 'math', text: 'Where do y=3x-2 and y=-x+6 intersect?' });
  const compare = follow(lesson, 'Could x = 1 be the intersection? Explain.');
  assert.match(compare.facts.join(''), /得 y=1.*第二条线 y=5.*不同/u);
  const edit = follow(compare, 'Set the y-intercept of the second line from 6 to 10. Where is the new intersection?');
  assert.deepEqual(edit.scene.reference, { m: -1, b: 10 });
  assert.equal(edit.scene.b, -2);
  assert.match(edit.facts.join(''), /\(3, 7\)/u);
  assert.equal(follow(edit, 'Change the second intercept from 99 to 2.').support, 'clarify');
  assert.equal(follow(edit, 'Change the second intercept by an unknown amount. Show x=1.').support, 'clarify');
  assert.equal(deriveLesson({ skillId: 'math', text: 'Where do these lines intersect?' }).support, 'clarify');
});

test('ordinary constant-motion wording keeps a time window, and distances without timing use text only', () => {
  const motion = deriveLesson({ skillId: 'physics', text: 'A toy starts at x = 3 m and moves at a constant -2 m/s. What is its position at t = 5 s?' });
  assert.match(motion.facts.join(''), /x=-7 m/u);
  const next = follow(motion, 'What is the position at t=3 s on the same graph?');
  assert.deepEqual(next.scene, { kind: 'motion', origin: 3, velocity: -2, time: 5, cursor: 3 });
  const speed = follow(next, 'Keep t=3 s and set speed to 4 m/s in the same direction.');
  assert.deepEqual(speed.scene, { kind: 'motion', origin: 3, velocity: -4, time: 5, cursor: 3 });
  const trip = deriveLesson({ skillId: 'physics', text: 'Walk 10 m north and 22 m south. Calculate distance and displacement, taking north as positive.' });
  assert.match(trip.facts.join(''), /总位移 -12 m，总路程 32 m/u);
  assert.equal(trip.scene, undefined);
  assert.match(follow(trip, 'If the southbound leg is 10 m instead, find both.').facts.join(''), /总位移 0 m，总路程 20 m/u);
  assert.equal(deriveLesson({ skillId: 'physics', text: 'What was the displacement on this ride?' }).support, 'clarify');
});

test('chemistry distinguishes particle amounts from formula subscripts and solving from checking', () => {
  const molecules = deriveLesson({ skillId: 'chemistry', text: 'Count the hydrogen atoms in three molecules of NH₃.' });
  assert.match(molecules.facts.join(''), /H：每个粒子有 3 个；3 个粒子共有 9 个/u);
  assert.match(follow(molecules, 'How many H atoms now with 4 molecules?').facts.join(''), /H：每个粒子有 3 个；4 个粒子共有 12 个/u);
  assert.equal(follow(molecules, 'Count atoms in an unknown formula XY₂.').support, 'clarify');
  for (const input of ['Count atoms in 0 CO₂ particles.', 'Count atoms in 0.5 CO₂ particles.', 'Count atoms in 3 moles of CO₂.']) {
    assert.equal(deriveLesson({ skillId: 'chemistry', text: input }).support, 'clarify', input);
  }
  const balance = deriveLesson({ skillId: 'chemistry', text: 'Balance Al + O₂ → Al₂O₃ and check the oxygen atoms.' });
  assert.deepEqual(balance.scene.species.map(({ coefficient }) => coefficient), [4, 3, 2]);
  assert.match(balance.facts.join(''), /O 原子计数：左侧 3×2=6，右侧 2×3=6/u);
  assert.deepEqual(follow(balance, 'Double every coefficient. Are the atoms still balanced?').scene.species.map(({ coefficient }) => coefficient), [8, 6, 4]);
  assert.equal(follow(balance, 'Multiply all coefficients by 2.5.').support, 'clarify');
});

test('named Mendelian parents and contextual changes compute the given trait without substituting flowers', () => {
  const study = deriveLesson({ skillId: 'science', text: 'For a pea trait, one parent has genotype Rr and the other has genotype rr. What is the recessive fraction?' });
  assert.match(study.facts.join(''), /隐性性状概率 2\/4（50%）/u);
  assert.equal(study.scene, undefined);
  assert.match(follow(study, 'Change the first parent to rr. What fraction is recessive?').facts.join(''), /隐性性状概率 4\/4（100%）/u);
  assert.equal(follow(study, 'Keep the first parent RR. Change the second parent to Rr.').support, 'clarify');
  assert.equal(deriveLesson({ skillId: 'science', text: 'One parent is Rr. What is the chance of a recessive pea trait?' }).support, 'clarify');
  assert.equal(deriveLesson({ skillId: 'science', text: 'Which group is the highest in this chart?' }).support, 'clarify');
});

test('a fair-test frame identifies the changed factor, carries observations and avoids guessing missing records', () => {
  const paragraph = 'Both pots get the same soil and water. Pot Alder receives 2 hours of light and grows 5 cm. Pot Ash receives 6 hours of light and grows 9 cm.';
  const trial = deriveLesson({ skillId: 'science', text: paragraph + ' Which variable is changed and what can we conclude?' });
  assert.equal(trial.topicId, 'variables');
  assert.match(trial.facts.join(' '), /条件是光照.*Pot Ash比Pot Alder多长 4 cm/u);
  assert.match(trial.facts.join(' '), /只有一个样本记录.*重复测量/u);
  assert.equal(trial.scene, undefined);
  const confound = follow(trial, 'What if the water amount differs too?');
  assert.match(confound.facts.join(' '), /光照和浇水量都随组别改变/u);
  assert.match(follow(confound, 'What should I keep the same when I repeat?').facts.join(' '), /只改变光照.*浇水量.*土壤.*独立样本/u);
  assert.equal(deriveLesson({ skillId: 'science', text: 'Both pots get the same light. ' + paragraph }).support, 'clarify');
  assert.equal(deriveLesson({ skillId: 'science', text: 'Plant A is kept at 18 °C and grows 4 cm. Which variable is changed?' }).support, 'clarify');
  const transfer = deriveLesson({ skillId: 'science', text: 'Paper gliders have different wing widths. What is a factor to keep constant?' });
  assert.match(transfer.facts.join(' '), /纸张类型.*出手方式.*气流/u);
});

test('unit-price language preserves the item and currency while carrying quantity across updates', () => {
  const original = deriveLesson({ skillId: 'math', text: 'Three identical notebooks cost £7.50. What would four notebooks cost at that rate?' });
  assert.equal(original.topicId, 'proportion');
  assert.deepEqual(original.scene, { kind: 'line', m: 2.5, b: 0, focusX: 4, price: { currency: '£', quantityLimit: 6 } });
  assert.match(original.facts.join(' '), /£7\.5 ÷ 3 = £2\.5.*总价 £10/u);
  const change = follow(original, 'The price per notebook changes to £3. What is the new total?');
  assert.deepEqual(change.scene, { ...original.scene, m: 3 });
  assert.match(change.facts.join(' '), /总价 £12/u);
  assert.equal(follow(original, 'The price per notebook changes to $3.').support, 'clarify');
  assert.equal(follow(original, 'How much would six wallets cost?').support, 'clarify');
  assert.equal(deriveLesson({ skillId: 'math', text: 'Six pens cost £9 plus a deposit. How much do ten pens cost at that rate?' }).support, 'clarify');
  const larger = deriveLesson({ skillId: 'math', text: 'Two identical postcards cost €9. At the same rate, how much do nine postcards cost? Plot it.' });
  assert.deepEqual(larger.scene, { kind: 'line', m: 4.5, b: 0, focusX: 9, price: { currency: '€', quantityLimit: 12 } });
  const fewer = follow(larger, 'How much for five postcards on the same graph?');
  assert.deepEqual(fewer.scene, { ...larger.scene, focusX: 5 });
  const newPrice = follow(fewer, 'The price is now €2.50 each. Keep five as the quantity.');
  assert.deepEqual(newPrice.scene, { ...fewer.scene, m: 2.5 });
  assert.match(newPrice.facts.join(' '), /总价 €12\.5/u);
  assert.equal(follow(fewer, 'The price is now €2.50 each. Keep seven as the quantity.').support, 'clarify');
});

test('signed velocity uses the stated direction convention, and reversal retains the origin and viewing time', () => {
  const first = deriveLesson({ skillId: 'physics', text: 'A trolley begins at x=3 m and travels right at a constant speed of 2 m/s. Taking left as positive, find position after 2 s.' });
  assert.deepEqual(first.scene, { kind: 'motion', origin: 3, velocity: -2, time: 2 });
  assert.match(first.facts.join(' '), /向左为正.*x=-1 m/u);
  const reversed = follow(first, 'Keep the time and reverse the direction.');
  assert.deepEqual(reversed.scene, { kind: 'motion', origin: 3, velocity: 2, time: 2 });
  assert.match(reversed.facts.join(' '), /x=7 m/u);
  assert.equal(follow(first, 'Reverse the direction and set velocity to 2 m/s.').support, 'clarify');
  const against = deriveLesson({ skillId: 'physics', text: 'A cart starts at x=3 m and travels left at constant velocity v=2 m/s. Take right as positive and find its position after 2 s.' });
  assert.equal(against.support, 'clarify');
});

test('sentence punctuation ends a formula and no alternate species can silently replace a balanced reaction', () => {
  const lesson = deriveLesson({ skillId: 'chemistry', text: 'Balance N₂ + H₂ → NH₃.' });
  assert.deepEqual(lesson.scene.species.map(({ coefficient }) => coefficient), [1, 3, 2]);
  const productCount = follow(lesson, 'Without changing the equation, how many N atoms are on the product side?');
  assert.match(productCount.facts.join(' '), /N 原子计数：左侧 1×2=2，右侧 2×1=2/u);
  const alternate = follow(productCount, 'A student used NH₂ instead. Does it represent the same reaction?');
  assert.deepEqual(alternate.scene, productCount.scene);
  assert.match(alternate.facts.join(' '), /NH₂ 会改变原反应采用的粒子/u);
  assert.equal(deriveLesson({ skillId: 'chemistry', text: 'Balance Na + Cl₂ → NaCl.H₂O.' }).support, 'clarify');
  assert.equal(deriveLesson({ skillId: 'chemistry', text: 'Balance Na + Cl₂ → NaCl. H₂O.' }).support, 'clarify');
  assert.equal(deriveLesson({ skillId: 'chemistry', text: 'A student used NH₂. How many atoms in this sheet?' }).support, 'clarify');
});

test('paper drop comparison preserves category order, rejects ambiguous matching and keeps the recorded averages', () => {
  const prompt = 'We dropped paper helicopters with long and short blades from the same height. Average fall times were 2.4 s and 2.8 s.';
  const first = deriveLesson({ skillId: 'science', text: prompt + ' What did the test measure?' });
  assert.match(first.facts.join(' '), /长叶组平均下落 2.4 s，短叶组平均下落 2.8 s.*短叶组的平均下落时间多 0.4 s/u);
  assert.equal(first.scene, undefined);
  const altered = follow(first, 'What if one used thicker paper?');
  assert.match(altered.facts.join(' '), /无法分开.*2.4 s.*2.8 s/u);
  assert.match(follow(altered, 'How would you replicate this fairly?').facts.join(' '), /纸张种类、放手高度.*独立重复/u);
  assert.equal(deriveLesson({ skillId: 'science', text: prompt + ' The order of the times is unknown. Which was longer?' }).support, 'clarify');
  assert.equal(deriveLesson({ skillId: 'science', text: prompt.replace('2.8 s.', '2.8 s and 3.1 s.') }).support, 'clarify');
});

test('a positive axis alone cannot turn scalar speed into signed velocity', () => {
  const questions = [
    'A cart starts at 8 m. It moves at a constant speed of 1.25 m/s for 4 s. North is positive. Find its position.',
    'Initial position is 8 m. Treat right as positive. The cart moves at a constant 2 m/s for 2 s. Where does it end?',
    '物体的初始位置是 8 米，速率 2 米/秒，匀速运动 3 秒。向右为正，末位置是多少？',
  ];
  for (const text of questions) {
    const answer = deriveLesson({ skillId: 'physics', text });
    assert.equal(answer.support, 'clarify', text);
    assert.match(answer.clarification, /实际朝哪边运动/u);
    assert.equal(answer.scene, undefined);
  }
  const travel = deriveLesson({ skillId: 'physics', text: 'Initial position is 8 m. A cart travels south at a constant speed of 1.25 m/s for 4 s. North is positive. What is the final position?' });
  assert.deepEqual(travel.scene, { kind: 'motion', origin: 8, velocity: -1.25, time: 4 });
  assert.match(travel.facts.join(' '), /x=3 m/u);
  const contradictory = deriveLesson({ skillId: 'physics', text: 'A cart starts at 8 m. It moves west with v=2 m/s for 4 s in uniform motion. East is positive. Where is it?' });
  assert.equal(contradictory.support, 'clarify');
  const signed = deriveLesson({ skillId: 'physics', text: 'Starting at x=-2 m, a constant velocity of +1.25 m/s for 4 seconds gives what position? North is positive.' });
  assert.match(signed.facts.join(' '), /x=3 m/u);
  assert.equal(follow(travel, 'Set the speed to 3 m/s.').support, 'clarify');
});

test('negative-end language and an explicit same-speed change preserve time and coordinate origin', () => {
  const original = deriveLesson({ skillId: 'physics', text: 'A cart’s initial position is 9 m. It travels toward the negative end at a constant speed of 0.75 m/s for 4 s. Find its position.' });
  assert.deepEqual(original.scene, { kind: 'motion', origin: 9, velocity: -0.75, time: 4 });
  const inspected = follow(original, 'What is the position at t=2 seconds on that graph?');
  assert.deepEqual(inspected.scene, { kind: 'motion', origin: 9, velocity: -0.75, time: 4, cursor: 2 });
  const changed = follow(inspected, 'Keep t=2 seconds. It now travels in the positive direction at the same speed. Where is it?');
  assert.deepEqual(changed.scene, { kind: 'motion', origin: 9, velocity: 0.75, time: 4, cursor: 2 });
  assert.match(changed.facts.join(' '), /x=10.5 m/u);
});

test('four-term textbook equations conserve all elements and a proposed replacement changes the species', () => {
  const lesson = deriveLesson({ skillId: 'chemistry', text: 'Balance O₂ + CH₄ → H₂O + CO₂ with the smallest integers. Explain how hydrogen is conserved.' });
  assert.deepEqual(lesson.scene.species.map(({ coefficient }) => coefficient), [2, 1, 2, 1]);
  assert.deepEqual(validateScene(lesson.scene).counts, [
    { element: 'C', reactant: 1, product: 1 }, { element: 'H', reactant: 4, product: 4 }, { element: 'O', reactant: 4, product: 4 },
  ]);
  assert.match(lesson.facts.join(' '), /H 原子计数：左侧 1×4=4，右侧 2×2=4/u);
  const changed = follow(lesson, 'Someone replaces H₂O with CO₂. Is it the same reaction?');
  assert.deepEqual(changed.scene, lesson.scene);
  assert.match(changed.facts.join(' '), /CO₂ 会改变原反应采用的粒子/u);
  assert.equal(follow(lesson, 'Someone replaces H₂O₂ with H₂O. Is it the same reaction?').support, 'clarify');
  assert.equal(deriveLesson({ skillId: 'chemistry', text: 'Balance CH₄ + O₂ → CO₂ + H₂O₂.' }).support, 'clarify');
});

test('measured paper towel comparisons preserve labels and units and refuse mislabeled measurements', () => {
  const prompt = 'Compare two brands of paper towel using the same amount of water and soaking time. Sample R absorbed 12.5 mL, and Sample Q absorbed 7.5 mL.';
  const lesson = deriveLesson({ skillId: 'science', text: prompt });
  assert.match(lesson.facts.join(' '), /Sample R 吸收 12.5 mL.*Sample Q 吸收 7.5 mL.*Sample R 比 Sample Q 多吸收 5 mL/u);
  assert.equal(lesson.scene, undefined);
  assert.match(follow(lesson, 'What if R received more water as well?').facts.join(' '), /纸巾种类和水量.*区分两种因素/u);
  assert.match(follow(lesson, 'What should stay the same in a repeat?').facts.join(' '), /每片面积、水量、浸泡时间和测量方法/u);
  assert.equal(deriveLesson({ skillId: 'science', text: prompt.replace('7.5 mL', '0.0075 L') }).support, 'clarify');
  assert.equal(deriveLesson({ skillId: 'science', text: prompt.replace('Sample Q', 'Sample R') }).support, 'clarify');
  assert.equal(deriveLesson({ skillId: 'science', text: 'A paper towel trial. A absorbs 9 mL. Which towel absorbed more?' }).support, 'clarify');
});
