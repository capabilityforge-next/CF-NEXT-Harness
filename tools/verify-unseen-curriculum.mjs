import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { unseenCases, unseenControls } from '../tests/fixtures/curriculum-unseen-a.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((argument) => argument.slice(2).split(/=(.*)/su, 2)));
const root = resolve(args.root ?? '.');
const { version } = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'));
const { createHarness } = await import(pathToFileURL(resolve(root, 'web/core/harness.mjs')).href);
const { validateScene } = await import(pathToFileURL(resolve(root, 'web/scene/schema.mjs')).href);
let id = 0;
// Stable IDs control exercise sampling only. Lesson derivation and exercise grading use the evaluated application.
Object.defineProperty(globalThis.crypto, 'randomUUID', {
  value: () => createHash('sha256').update('CF-NEXT-unseen-A:' + ++id).digest('hex').slice(0, 32),
});

function memory() {
  let value;
  return { getItem: () => value, setItem: (_, next) => { value = next; } };
}

function state(harness) {
  const { activeId, sessions, route } = harness.getState();
  const session = sessions.find((entry) => entry.id === activeId);
  const reply = session?.messages.findLast((message) => message.role === 'assistant');
  return { session, reply, route };
}

function configured(spec) {
  const storage = memory();
  const harness = createHarness({ storage });
  harness.setSkill(spec.skill);
  if (spec.profile) harness.setProfile(spec.skill, spec.profile);
  return { storage, harness };
}

function atoms(formula) {
  const parts = [...formula.normalize('NFKC').matchAll(/([A-Z][a-z]?)(\d*)/gu)];
  return Object.fromEntries(parts.map(([, symbol, count]) => [symbol, Number(count || 1)]));
}

function balanceEvidence(scene) {
  const coefficients = scene.species.map((term) => term.coefficient);
  const totals = {};
  for (const term of scene.species) {
    const column = term.side === 'reactant' ? 0 : 1;
    for (const [name, count] of Object.entries(atoms(term.formula))) {
      totals[name] ??= [0, 0];
      totals[name][column] += count * term.coefficient;
    }
  }
  return { coefficients, totals };
}

function lessonMatches(result, standard) {
  const { session, reply } = result;
  const text = reply?.text ?? '';
  if (reply?.source !== 'verified' || !standard.checks.every((pattern) => pattern.test(text))) return false;
  const { scene } = session;
  const expected = standard.scene;
  if (!expected) return scene === null;
  if (!scene || !validateScene(scene) || scene.kind !== expected.kind) return false;
  if (scene.kind === 'balance') {
    const { coefficients, totals } = balanceEvidence(scene);
    return isDeepStrictEqual(coefficients, expected.coefficients) && isDeepStrictEqual(totals, expected.totals);
  }
  return Object.entries(expected).every(([key, value]) => key === 'observedTime'
    ? (scene.cursor ?? scene.time) === value : isDeepStrictEqual(scene[key], value));
}

function snapshots(frame) {
  const { session, reply, route } = frame;
  return { topic: session?.topicId, phase: reply?.phase, reply, scene: session?.scene ?? null, sceneVersion: session?.sceneVersion, route };
}

function conditionalNumericalAnswer(num, unit = '') {
  if (!Number.isFinite(num)) return null;
  return { correct: (String(num) + ' ' + unit).trim(), wrong: (String(num + 1) + ' ' + unit).trim() };
}

function choiceAnswer(exercise, target) {
  if (!target || !exercise.choices.includes(target)) return null;
  return { correct: target, wrong: exercise.choices.find((entry) => entry !== target) };
}

function ratioAnswer(prompt) {
  const match = /([A-Z][A-Z\d₀-₉]*(?:\s*\+\s*[A-Z][A-Z\d₀-₉]*)+)\s*→\s*([A-Z][A-Z\d₀-₉]*)/u.exec(prompt);
  if (!match) return null;
  const [lhs, rhs] = [match[1].split(/\s*\+\s*/u), [match[2]]];
  if (lhs.length !== 2) return null;
  const [first, second, product] = [...lhs, ...rhs].map(atoms);
  const types = [...new Set([...Object.keys(first), ...Object.keys(second), ...Object.keys(product)])];
  const balanced = (a, b, c) => types.every((name) => a * (first[name] ?? 0) + b * (second[name] ?? 0) === c * (product[name] ?? 0));
  for (let a = 1; a <= 24; a += 1) {
    for (let b = 1; b <= 24; b += 1) {
      for (let c = 1; c <= 24; c += 1) {
        if (balanced(a, b, c)) return { correct: `${a} ${b} ${c}`, wrong: `${a * 2} ${b * 2} ${c * 2}` };
      }
    }
  }
  return null;
}

const forms = [
  ['go', 'went'], ['see', 'saw'], ['take', 'took'], ['ride', 'rode'], ['call', 'called'], ['visit', 'visited'],
  ['walk', 'walked'], ['watch', 'watched'], ['play', 'played'], ['read', 'read'],
];
const kana = [...'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん'];
const romanization = 'a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no ha hi fu he ho ma mi mu me mo ya yu yo ra ri ru re ro wa wo n'.split(' ');

function independentPractice(spec, exercise) {
  if (!exercise?.prompt) return null;
  const { prompt } = exercise;
  switch (spec.id) {
    case 'U-M1': {
      const points = [...prompt.matchAll(/\((-?\d+),\s*(-?\d+)\)/gu)];
      if (points.length !== 2) return null;
      return conditionalNumericalAnswer((points[1][2] - points[0][2]) / (points[1][1] - points[0][1]));
    }
    case 'U-M2': {
      const rules = [...prompt.matchAll(/([-+]?\d+)\s*t\s*([+-]\d+)/gu)];
      if (rules.length !== 2) return null;
      return conditionalNumericalAnswer((rules[1][2] - rules[0][2]) / (rules[0][1] - rules[1][1]), 'min');
    }
    case 'U-P1': {
      const origin = /(-?\d+)\s*米(?:的|处)/u.exec(prompt)?.[1];
      const velocity = /(-?\d+)\s*米\s*\/\s*秒/u.exec(prompt)?.[1];
      const seconds = /(\d+)\s*秒[。？]/u.exec(prompt)?.[1];
      return conditionalNumericalAnswer(Number(origin) + Number(velocity) * Number(seconds), 'm');
    }
    case 'U-P2': {
      const pairs = [...prompt.matchAll(/(\d+)\s*秒时位置(?:是|为)\s*(-?\d+)\s*米/gu)];
      if (pairs.length !== 2) return null;
      return conditionalNumericalAnswer((pairs[1][2] - pairs[0][2]) / (pairs[1][1] - pairs[0][1]), 'm/s');
    }
    case 'U-C1': {
      const match = /(\d+)\s*个同样的抽象粒子\s*([A-Z\d₀-₉]+).*?([A-Z])\s*原子/u.exec(prompt);
      return match ? conditionalNumericalAnswer(Number(match[1]) * (atoms(match[2])[match[3]] ?? 0), '个') : null;
    }
    case 'U-C2': return ratioAnswer(prompt);
    case 'U-S1': {
      const groups = [...prompt.matchAll(/([甲乙丙])\s*组\s*(\d+)/gu)].sort((a, b) => Number(b[2]) - Number(a[2]));
      if (groups.length !== 3) return null;
      const target = exercise.choices.find((entry) => entry.startsWith(groups[0][1] + '组') && /需要|条件/u.test(entry));
      return choiceAnswer(exercise, target);
    }
    case 'U-S2': {
      const match = /([Bb]{2})\s*×\s*([Bb]{2})/u.exec(prompt);
      if (!match) return null;
      const [left, right] = match.slice(1).map((part) => [...part].filter((letter) => letter === 'b').length);
      return { correct: `${left * right}/4`, wrong: `${(left * right + 1) % 5}/4` };
    }
    case 'U-E1': {
      const pair = forms.find(([base, past]) => exercise.choices.includes(base) && exercise.choices.includes(past));
      return pair ? choiceAnswer(exercise, pair[/^Did\s/u.test(prompt) ? 0 : 1]) : null;
    }
    case 'U-E2': return choiceAnswer(exercise, /,\s*_{3,}/u.test(prompt) ? 'so' : 'because');
    case 'U-J1': {
      const glyph = /[「『]([\p{Script=Hiragana}])[」』]/u.exec(prompt)?.[1];
      return choiceAnswer(exercise, romanization[kana.indexOf(glyph)]);
    }
    case 'U-J2': {
      if (/(?:家|公園)\s*_{3,}\s*(?:手紙|写真)を/u.test(prompt)) return choiceAnswer(exercise, 'で');
      if (/(?:お茶|本)\s*_{3,}\s*(?:読み|飲み)/u.test(prompt)) return choiceAnswer(exercise, 'を');
      if (/\d+時|八時/u.test(prompt) && /時\s*_{3,}/u.test(prompt)) return choiceAnswer(exercise, 'に');
      if (/友だち\s*_{3,}\s*かばん/u.test(prompt)) return choiceAnswer(exercise, 'の');
      if (/バス\s*_{3,}/u.test(prompt)) return choiceAnswer(exercise, 'で');
      if (/友だち\s*_{3,}\s*公園/u.test(prompt)) return choiceAnswer(exercise, 'と');
      return null;
    }
    default: return null;
  }
}

async function runCase(spec) {
  const { harness, storage } = configured(spec);
  const hintAccepted = await harness.ask(`${spec.ask}\nJust give me a hint.`);
  const hinted = state(harness);
  const hint = hinted.reply?.text ?? '';
  const explained = await harness.explain();
  const first = state(harness);
  const continued = await harness.ask(spec.follow);
  const follow = state(harness);
  const resumed = createHarness({ storage });
  const reopened = state(resumed);
  const selectedExercise = resumed.startPractice(spec.topic);
  const exercise = state(resumed).session?.exercise;
  const oracle = independentPractice(spec, exercise);
  const correctGrade = oracle ? resumed.submitPractice(oracle.correct) : null;
  // The independent attempt is verified without either seeing feedback or using a hint.
  const exerciseRetained = createHarness({ storage });
  const recorded = state(exerciseRetained).session?.exercise;

  const transfer = configured(spec).harness;
  const rehearse = await transfer.ask(`${spec.transfer}\nJust give me a hint.`);
  const freshExplained = await transfer.explain();
  const fresh = state(transfer);
  const verifiedInitial = explained && lessonMatches(first, spec.initial);
  const verifiedFollow = continued && lessonMatches(follow, spec.next);
  const needsGraphPatch = !isDeepStrictEqual(spec.initial.scene, spec.next.scene);
  const checks = {
    routed: hintAccepted && hinted.session?.topicId === spec.topic && !hinted.route,
    hint: hintAccepted && hinted.reply?.phase === 'hint' && !hinted.session?.scene && spec.hint.test(hint) && !spec.leap.test(hint),
    correctAndAligned: verifiedInitial,
    reviewedSources: explained && first.reply?.evidence?.some((entry) => entry.id.startsWith(spec.skill + '.') && /\d+\.\d+\.\d+/u.test(entry.version)),
    sameContextFollowUp: verifiedFollow && follow.session?.id === first.session?.id && follow.session?.topicId === spec.topic,
    sceneRevision: verifiedFollow && (!needsGraphPatch || follow.session.sceneVersion > first.session?.sceneVersion),
    saved: verifiedFollow && follow.session?.id === reopened.session?.id && isDeepStrictEqual(follow.session.scene, reopened.session.scene) &&
      follow.reply.text === reopened.reply?.text,
    independentOffer: selectedExercise && exercise?.status === 'open' && !exercise.hintUsed && !exercise.attempts.length && !Object.hasOwn(exercise, 'answer'),
    independentGrade: correctGrade?.correct && correctGrade.independent && recorded?.attempts?.[0]?.independent && recorded.attempts[0].correct,
    transfer: rehearse && freshExplained && lessonMatches(fresh, spec.newItem) && fresh.session?.topicId === spec.topic,
  };
  return {
    id: spec.id, skill: spec.skill, objective: spec.objective, ask: spec.ask, expected: spec.initial.gold,
    followUp: spec.follow, expectedFollowUp: spec.next.gold, transfer: spec.transfer, expectedTransfer: spec.newItem.gold,
    checks: Object.fromEntries(Object.entries(checks).map(([name, result]) => [name, Boolean(result)])), passed: Object.values(checks).every(Boolean),
    observed: { hint: snapshots(hinted), explain: snapshots(first), followUp: snapshots(follow), transfer: snapshots(fresh), exercise, oracle, correctGrade },
  };
}

async function runControl(spec) {
  const { harness } = configured(spec);
  let accepted;
  let pending = null;
  if (spec.correction) {
    harness.setDraft({ text: spec.text, warnings: ['Synthetic ambiguous character'] });
    pending = Boolean(harness.getState().draft) && !state(harness).session?.scene;
    accepted = await harness.confirmDraft();
  } else {
    accepted = await harness.ask(spec.text);
  }
  const result = state(harness);
  const deliberateStop = !accepted && !result.session?.scene && (result.reply?.source === 'clarification' || result.route != null);
  let correction = null;
  if (spec.correction && deliberateStop) {
    const edit = harness.editProblem();
    const confirmed = await harness.confirmDraft(spec.correction);
    const explained = await harness.explain();
    correction = edit && confirmed && explained && state(harness).session?.problem?.text === spec.correction &&
      isDeepStrictEqual(state(harness).session?.scene?.species.map((term) => term.coefficient), spec.coefficients);
  }
  return { id: spec.id, input: spec.text, passed: Boolean(deliberateStop && (spec.correction ? pending && correction : true)), result: snapshots(result), correction };
}

const cases = [];
for (const spec of unseenCases) cases.push(await runCase(spec));
const controls = [];
for (const spec of unseenControls) controls.push(await runControl(spec));
const checkValues = cases.flatMap((entry) => Object.values(entry.checks));
const report = {
  version, timestamp: new Date().toISOString(), sourceArchiveSHA256: args['archive-sha'] ?? null,
  fixtureSHA256: createHash('sha256').update(await readFile(new URL('../tests/fixtures/curriculum-unseen-a.mjs', import.meta.url))).digest('hex'),
  methodology: 'Original authored natural-language inputs. Actual local harness. Twelve initial cases, twelve contextual turns and twelve fresh transfer inputs. No API or student data.',
  casesPassed: cases.filter((entry) => entry.passed).length, casesTotal: cases.length,
  checksPassed: checkValues.filter(Boolean).length, checksTotal: checkValues.length,
  controlsPassed: controls.filter((entry) => entry.passed).length, controlsTotal: controls.length, cases, controls,
};
if (args.output) await writeFile(resolve(args.output), JSON.stringify(report, null, 2) + '\n');
console.log(`${report.casesPassed}/${report.casesTotal} cases, ${report.checksPassed}/${report.checksTotal} checks, ${report.controlsPassed}/${report.controlsTotal} controls`);
for (const entry of cases.filter((value) => !value.passed)) console.log(entry.id, Object.entries(entry.checks).filter(([, passed]) => !passed).map(([key]) => key).join(', '));
for (const entry of controls.filter((value) => !value.passed)) console.log('CONTROL', entry.id);
if (!args.record && report.casesPassed + report.controlsPassed !== report.casesTotal + report.controlsTotal) process.exitCode = 1;
