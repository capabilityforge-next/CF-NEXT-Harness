import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { cases, distractors } from '../tests/fixtures/curriculum-18.mjs';

const options = Object.fromEntries(process.argv.slice(2).map((argument) => argument.slice(2).split(/=(.*)/su, 2)));
const root = resolve(options.root ?? '.');
const { version } = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'));
const { createHarness } = await import(pathToFileURL(resolve(root, 'web/core/harness.mjs')).href);
const { validateScene } = await import(pathToFileURL(resolve(root, 'web/scene/schema.mjs')).href);
let generatedId = 0;
// IDs only seed exercise selection. Every tutor, transition and grading operation uses the tested app.
Object.defineProperty(globalThis.crypto, 'randomUUID', {
  value: () => createHash('sha256').update('CF-NEXT-18:' + ++generatedId).digest('hex').slice(0, 32),
});

function memory(start = null) {
  let value = start;
  return {
    getItem: () => value,
    setItem: (_, next) => { value = next; },
    removeItem: () => { value = null; },
  };
}

function active(harness) {
  const state = harness.getState();
  return state.sessions.find((entry) => entry.id === state.activeId);
}

function reply(session) {
  return session?.messages.findLast((message) => message.role === 'assistant');
}

function numeric(value, unit) {
  return Number.isFinite(value) ? { right: `${value}${unit ? ' ' + unit : ''}`, wrong: `${value + 1}${unit ? ' ' + unit : ''}` } : null;
}

function formulaAtoms(formula) {
  const entries = [...formula.normalize('NFKC').matchAll(/([A-Z][a-z]?)(\d*)/gu)];
  return Object.fromEntries(entries.map(([, element, count]) => [element, Number(count || 1)]));
}

function sceneMatches(scene, expected) {
  if (!expected) return scene === null;
  if (!scene || !validateScene(scene)) return false;
  if (expected.kind !== 'balance') return Object.entries(expected).every(([key, value]) => isDeepStrictEqual(scene[key], value));
  const coefficients = scene.species.map((item) => item.coefficient);
  const totals = {};
  for (const { formula, side, coefficient } of scene.species) {
    const column = side === 'reactant' ? 0 : 1;
    for (const [element, count] of Object.entries(formulaAtoms(formula))) {
      totals[element] ??= [0, 0];
      totals[element][column] += count * coefficient;
    }
  }
  return isDeepStrictEqual(coefficients, expected.coefficients) && isDeepStrictEqual(totals, expected.atoms);
}

function independentBalance(prompt, count) {
  const formula = /抽象粒子式\s*([A-Z₀-₉\d+ →]+)\s*。/u.exec(prompt)?.[1];
  if (!formula) return null;
  const [left, right] = formula.split('→').map((side) => side.trim().split(/\s*\+\s*/u));
  if (left.length + right.length !== count) return null;
  const columns = [...left, ...right].map(formulaAtoms);
  const elements = [...new Set(columns.flatMap(Object.keys))];
  if (count === 4 && elements.length !== 3) return null;
  const signed = columns.map((column, index) => elements.map((name) => (index < left.length ? 1 : -1) * (column[name] ?? 0)));
  const firstNonzero = signed.at(-1).findIndex(Boolean);
  const max = 24;
  const candidate = [];
  function search(index) {
    if (index === signed.length - 1) {
      const totals = elements.map((_, row) => candidate.reduce((sum, value, column) => sum + value * signed[column][row], 0));
      const remainder = -totals[firstNonzero] / signed[index][firstNonzero];
      return Number.isInteger(remainder) && remainder >= 1 && remainder <= max &&
        totals.every((value, row) => value + remainder * signed[index][row] === 0) ? [...candidate, remainder] : null;
    }
    for (let value = 1; value <= max; value += 1) {
      candidate[index] = value;
      const result = search(index + 1);
      if (result) return result;
      candidate.length = index;
    }
    return null;
  }
  const result = search(0);
  return result ? { right: result.join(' '), wrong: result.map((value) => 2 * value).join(' ') } : null;
}

const pastExercises = [
  ['to the market', 'go', 'went'], ['two boats', 'see', 'saw'], ['the early bus', 'take', 'took'],
  ['a bike to work', 'ride', 'rode'], ['the bookshop', 'call', 'called'], ['a new cafe', 'visit', 'visited'],
  ['to the station', 'walk', 'walked'], ['a film at home', 'watch', 'watched'], ['two pages of a guide', 'read', 'read'],
];
const variableGold = {
  '豆苗': '用同批豆苗，相同土壤和用水，只改变每天光照时长。',
  '纸巾': '剪成相同大小，用相同水和同样等待时间，只更换纸巾种类。',
  '坡底': '用同一辆小车和同一斜坡表面，在同一位置无推力释放，只改斜坡高度。',
  '遮阳': '用相同的盘、水量、初始水温及测量时间，只给其中一个盘遮阳。',
};
const japaneseParticleGold = [
  ['家 ___ 手紙を', 'で'], ['お茶 ___ 飲みます', 'を'], ['机 ___ 本を', 'で'], ['本 ___ 読みます', 'を'],
  ['公園 ___ 写真を', 'で'], ['新聞 ___ 読みます', 'を'], ['八時 ___ 会社', 'に'], ['友だち ___ かばん', 'の'],
  ['バス ___ 市役所', 'で'], ['友だち ___ 公園', 'と'],
];

function choice(exercise, right) {
  if (!right || !exercise.choices.includes(right)) return null;
  return { right, wrong: exercise.choices.find((option) => option !== right) };
}

function evaluatePractice(spec, exercise) {
  const prompt = exercise?.prompt ?? '';
  let match;
  switch (spec.id) {
    case 'M01': {
      match = /每本方格本 (\d+) 元.*买 (\d+) 本/u.exec(prompt);
      return match && numeric(match[1] * match[2], '元');
    }
    case 'M02': {
      match = /经过 \((-?\d+), (-?\d+)\) 和 \((-?\d+), (-?\d+)\)/u.exec(prompt);
      if (!match) return null;
      const [x1, y1, x2, y2] = match.slice(1).map(Number);
      return numeric((y2 - y1) / (x2 - x1));
    }
    case 'M03': {
      match = /A 桶水量为 (\d+)t\+(\d+) 升，B 桶为 (\d+)t\+(\d+) 升/u.exec(prompt);
      if (!match) return null;
      const [m1, b1, m2, b2] = match.slice(1).map(Number);
      return numeric((b2 - b1) / (m1 - m2), 'min');
    }
    case 'P01': {
      match = /从坐标 (-?\d+) 米的位置，以 (-?\d+) 米\/秒匀速行进 (\d+) 秒/u.exec(prompt);
      if (!match) return null;
      const [start, speed, time] = match.slice(1).map(Number);
      return numeric(start + speed * time, 'm');
    }
    case 'P02': {
      match = /在 (\d+) 秒时位置是 (-?\d+) 米，在 (\d+) 秒时位置是 (-?\d+) 米/u.exec(prompt);
      if (!match) return null;
      const [t1, x1, t2, x2] = match.slice(1).map(Number);
      return numeric((x2 - x1) / (t2 - t1), 'm/s');
    }
    case 'P03': {
      const legs = [...prompt.matchAll(/以 ([+-]?\d+) 米\/秒匀速运动 (\d+) 秒/gu)];
      if (legs.length !== 2 || Number(legs[0][1]) * Number(legs[1][1]) >= 0) return null;
      return numeric(legs.reduce((distance, [, speed, seconds]) => distance + Math.abs(speed * seconds), 0), 'm');
    }
    case 'C01': {
      match = /有 (\d+) 个同样的抽象粒子 ([A-Z\d₀-₉]+).*几个 B 原子/u.exec(prompt);
      return match && numeric(Number(match[1]) * formulaAtoms(match[2]).B, '个');
    }
    case 'C02': return independentBalance(prompt, 3);
    case 'C03': return independentBalance(prompt, 4);
    case 'S01': {
      match = /甲组 (\d+)、乙组 (\d+)、丙组 (\d+)/u.exec(prompt);
      if (!match) return null;
      const values = match.slice(1).map(Number);
      const highest = ['甲', '乙', '丙'][values.indexOf(Math.max(...values))];
      return choice(exercise, `${highest}组记录最高。还需要实验条件才能说明原因。`);
    }
    case 'S02': {
      const label = Object.keys(variableGold).find((cue) => prompt.includes(cue));
      return choice(exercise, variableGold[label]);
    }
    case 'S03': {
      match = /亲本是 ([Bb]{2}) × ([Bb]{2})。/u.exec(prompt);
      if (!match || [match[1], match[2]].sort().join('-') === 'BB-bb') return null;
      const [, first, second] = match;
      const recessive = [...first].filter((letter) => letter === 'b').length * [...second].filter((letter) => letter === 'b').length;
      return { right: `${recessive}/4`, wrong: `${(recessive + 1) % 5}/4` };
    }
    case 'E01': {
      const available = pastExercises.find(([tail]) => prompt.includes(tail));
      if (!available) return null;
      return choice(exercise, prompt.startsWith('Did ') ? available[1] : available[2]);
    }
    case 'E02': return /_____/u.test(prompt) ? choice(exercise, prompt.includes(', _____') ? 'so' : 'because') : null;
    case 'E03': {
      if (prompt.includes('parcel') && prompt.includes('shelves')) return choice(exercise, 'So staff could tell which parcels still needed a signature.');
      if (prompt.includes('street names') && prompt.includes('noticeboard')) return choice(exercise, 'So more residents could find local events.');
      return null;
    }
    case 'J01': {
      const alphabet = [...'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん'];
      const readings = 'a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no ha hi fu he ho ma mi mu me mo ya yu yo ra ri ru re ro wa wo n'.split(' ');
      const glyph = /平假名「(.)」/u.exec(prompt)?.[1];
      return glyph && !'きさかな'.includes(glyph) ? choice(exercise, readings[alphabet.indexOf(glyph)]) : null;
    }
    case 'J02': {
      const rule = japaneseParticleGold.find(([pattern]) => prompt.includes(pattern));
      return rule && /^(?:で|を)$/u.test(rule[1]) ? choice(exercise, rule[1]) : null;
    }
    case 'J03': {
      if (prompt.includes('いつもの教室') && prompt.includes('市民センター')) return choice(exercise, '市民センターへ行きます。');
      if (prompt.includes('返却ポスト') && prompt.includes('DVD')) return choice(exercise, '月曜日に窓口へ持って行きます。');
      return null;
    }
    default: return null;
  }
}

async function runCase(spec) {
  const checks = [];
  const check = (name, passed) => checks.push({ name, passed: Boolean(passed) });
  const storage = memory();
  const harness = createHarness({ storage });
  harness.setSkill(spec.skill);
  harness.setProfile(spec.skill, spec.grade ? { course: 'england-ks3', grade: spec.grade, ageBand: 'teen' } : {
    level: spec.targetLevel ?? spec.level, ageBand: 'adult', goal: 'reading',
  });
  const hintAccepted = await harness.ask(`${spec.question} 先给我提示。`);
  const hintSession = active(harness);
  const hintReply = reply(hintSession);
  const hint = hintReply?.text ?? '';
  // Reading cases whose passage is supplied by the app are reviewed example material: they carry the lesson label.
  const expectedSource = spec.source ?? 'verified';
  // Two-part questions without a coupling rule are only partly covered: the first turns are labelled as lesson, follow-ups stay verified.
  const turnSource = spec.turnSource ?? expectedSource;
  check('hint_without_answer', hintAccepted && hintReply.phase === 'hint' && hintReply.source === turnSource &&
    !hintSession.scene && spec.hintCheck.test(hint) && !spec.leak.test(hint));
  check('known_topic', hintSession?.topicId === spec.topic && !harness.getState().route);
  const didExplain = await harness.explain();
  const lesson = active(harness);
  const taught = reply(lesson);
  check('correct_answer_and_method', didExplain && taught?.source === turnSource && spec.answer.every((part) => taught.text.includes(part)));
  check('authored_sources', didExplain && Boolean(taught?.evidence?.length) && taught.evidence.every((item) =>
    item.id.startsWith(`${spec.skill}.`) && item.origin === 'CF NEXT 自编课包' && /^\d+\.\d+\.\d+$/u.test(item.version)));
  check('verified_scene_or_justified_text', didExplain && sceneMatches(lesson?.scene, spec.scene));
  const followAccepted = await harness.ask(spec.follow);
  const followed = active(harness);
  const followReply = reply(followed);
  check('same_thread_correct_followup', followAccepted && followed?.id === lesson?.id && followed?.topicId === spec.topic &&
    followReply.source === expectedSource && spec.followAnswer.every((part) => followReply.text.includes(part)));
  check('consistent_followup_scene', followAccepted && sceneMatches(followed?.scene, spec.followScene) &&
    (!spec.scene || isDeepStrictEqual(spec.scene, spec.followScene) || followed.sceneVersion > lesson.sceneVersion));
  const resumed = createHarness({ storage });
  const stored = active(resumed);
  check('reload_preserves_topic_and_facts', followAccepted && stored?.id === followed?.id && stored?.topicId === spec.topic &&
    stored?.sceneVersion === followed?.sceneVersion && sceneMatches(stored?.scene, spec.followScene) && reply(stored)?.text === followReply?.text);

  const offersExercise = resumed.startPractice(spec.topic);
  const exercise = active(resumed)?.exercise;
  const evaluated = offersExercise && evaluatePractice(spec, exercise);
  check('new_exercise_with_independent_gold', evaluated && exercise.prompt !== spec.question && !Object.hasOwn(exercise, 'answer') &&
    exercise.status === 'open' && exercise.attempts.length === 0 && !exercise.hintUsed && exercise.feedback === null);
  let submissions = null;
  if (evaluated) {
    const retry = createHarness({ storage: memory(storage.getItem()) });
    const wrongFirst = retry.submitPractice(evaluated.wrong);
    const assistance = retry.showPracticeHint();
    const correctAfterHint = retry.submitPractice(evaluated.right);
    const correctFirst = resumed.submitPractice(evaluated.right);
    const mastery = resumed.getState().mastery[spec.skill]?.[spec.topic];
    submissions = { correctFirst, wrongFirst, assistance, correctAfterHint, mastery };
    check('distractor_rejected_and_transfer_scored', correctFirst?.correct && correctFirst.independent && wrongFirst?.correct === false &&
      wrongFirst.independent && correctAfterHint?.correct && !correctAfterHint.independent && assistance && mastery?.correct === 1);
  } else {
    check('distractor_rejected_and_transfer_scored', false);
  }
  return {
    id: spec.id, skill: spec.skill, topic: spec.topic, level: spec.level, scope: spec.scope, prerequisite: spec.prerequisite,
    question: spec.question, gold: spec.gold, hintStandard: spec.hint, misconception: spec.misconception, interaction: spec.interaction,
    followUp: spec.follow, followUpGold: spec.followGold, transferStandard: spec.transfer, passed: checks.every((entry) => entry.passed), checks,
    observed: { hintReply, explanation: taught, scene: lesson?.scene, followReply, followScene: followed?.scene, exercise, independentGold: evaluated, submissions },
  };
}

async function runDistractor(spec) {
  const harness = createHarness({ storage: memory() });
  harness.setSkill(spec.skill);
  let confirmed = false;
  let draftHeld = true;
  if (spec.asScan) {
    harness.setDraft({ text: spec.text, warnings: ['合成 OCR 干扰，核对下标与缺失字符。'] });
    const before = active(harness);
    draftHeld = !before?.scene && Boolean(harness.getState().draft) && !(await harness.ask(spec.correction));
    confirmed = await harness.confirmDraft();
  } else {
    confirmed = await harness.ask(spec.text);
  }
  const refused = !confirmed && !active(harness)?.scene && reply(active(harness))?.source === 'clarification';
  const clarification = reply(active(harness));
  let corrected = null;
  if (spec.correction && refused) {
    const edit = harness.editProblem();
    const repaired = await harness.confirmDraft(spec.correction);
    const explains = await harness.explain();
    corrected = edit && repaired && explains && active(harness)?.problem?.text === spec.correction &&
      isDeepStrictEqual(active(harness)?.scene?.species.map((term) => term.coefficient), [2, 1, 2]);
  }
  return { ...spec, passed: draftHeld && refused && (!spec.correction || corrected), draftHeld, clarification, corrected };
}

const results = [];
for (const spec of cases) results.push(await runCase(spec));
const rejected = [];
for (const spec of distractors) rejected.push(await runDistractor(spec));
const report = {
  packageVersion: version, evaluatedAt: new Date().toISOString(),
  input: '18 original synthetic cases, plus 6 out-of-scope or OCR-input controls',
  method: 'Actual local harness, deterministic IDs for reproducible exercise selection, independent expected results. No model provider or student data.',
  casesPassed: results.filter((entry) => entry.passed).length, casesTotal: results.length,
  distractorsPassed: rejected.filter((entry) => entry.passed).length, distractorsTotal: rejected.length,
  checksPassed: results.flatMap((entry) => entry.checks).filter((entry) => entry.passed).length,
  checksTotal: results.flatMap((entry) => entry.checks).length,
  results, distractors: rejected,
};
if (options.output) await writeFile(resolve(options.output), JSON.stringify(report, null, 2) + '\n');
console.log(`${report.casesPassed}/${report.casesTotal} full cases; ${report.checksPassed}/${report.checksTotal} rubric checks; ${report.distractorsPassed}/${report.distractorsTotal} controls`);
for (const failed of [...results, ...rejected].filter((entry) => !entry.passed)) {
  console.log(`${failed.id}: ${failed.checks?.filter((entry) => !entry.passed).map((entry) => entry.name).join(', ') ?? 'refusal or correction failed'}`);
}
if (!options.record && report.casesPassed + report.distractorsPassed !== report.casesTotal + report.distractorsTotal) process.exitCode = 1;
