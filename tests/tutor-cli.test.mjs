import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { main } from '../harness/cli/tutor.mjs';
import { verify } from '../harness/cli/verify.mjs';
import { APP_FILES, installPack, PACK_FILES } from '../harness/cli/files.mjs';

const repository = fileURLToPath(new URL('../', import.meta.url));
const fixture = join(repository, 'tests/fixtures/packs/pressure');
let root;
before(async () => {
  root = await mkdtemp(join(tmpdir(), 'tutor-cli-'));
  await cp(join(repository, 'web'), join(root, 'web'), {
    recursive: true, filter: source => !source.endsWith(sep + join('web', 'assets')),
  });
});
after(() => rm(root, { recursive: true, force: true }));

const quiet = { print: () => {} };
const run = (...argv) => main(argv, { root, ...quiet });

/** Create a pack from the numeric template and fill in fixture content. lesson.mjs stays as in the template. */
async function filled(id = 'pressure') {
  const directory = join(root, 'packs', id);
  await rm(directory, { recursive: true, force: true });
  await run('init', id, '--subject', 'physics');
  for (const name of PACK_FILES.filter(name => name !== 'lesson.mjs')) await cp(join(fixture, name), join(directory, name));
  const meta = join(directory, 'pack.json');
  await writeFile(meta, (await readFile(meta, 'utf8')).replace('"pressure"', JSON.stringify(id)));
  return directory;
}

async function change(directory, name, from, to) {
  const path = join(directory, name);
  const source = await readFile(path, 'utf8');
  assert.ok(source.includes(from), `${from} not found in ${name}`);
  await writeFile(path, source.replace(from, to));
}

const statuses = report => Object.fromEntries(Object.entries(report.checks).map(([name, { status }]) => [name, status]));
const problems = (report, name) => report.checks[name].problems.join('\n');

test('an untouched template lists what is missing and cannot be registered', async () => {
  await run('init', 'blank', '--subject', 'math');
  const report = await verify({ root, id: 'blank' });
  assert.equal(report.passed, false);
  assert.match(problems(report, 'contract'), /pack\.json:\d+ not filled in[\s\S]*oracle\.mjs:\d+ not filled in/u);
  assert.equal(report.checks.grading.status, 'blocked');
  await assert.rejects(run('register', 'blank'), /Not all checks passed/u);
  await assert.rejects(run('init', 'blank', '--subject', 'math'), /already exists/u);
  await assert.rejects(run('init', '../escape', '--subject', 'math'), /A pack ID/u);
  await assert.rejects(run('verify', 'absent'), /packs\/absent does not exist/u);
  assert.equal((await readdir(join(root, 'packs'))).includes('absent'), false);
});

test('a filled template passes every check', async () => {
  await filled();
  const report = await verify({ root, id: 'pressure' });
  assert.deepEqual(report.checks.contract.problems, []);
  assert.deepEqual(Object.values(report.checks).flatMap(check => check.problems), []);
  assert.equal(report.passed, true);
  assert.equal(await run('spec-check', 'pressure'), 0);
});

test('each seeded mistake is caught by its check', async () => {
  const mistakes = [
    ['grading', 'model.mjs', 'solve: (force, area) => force / area,', 'solve: (force, area) => force * area,', /independent oracle/u],
    ['no-leak', 'lesson.mjs', 'hint: fill(copy.hint, filled), answer:', 'hint: fill(copy.working, filled), answer:', /leaks the answer/u],
    ['clarify', 'lesson.mjs', 'if (reused && !onlyEdits(', 'if (false && !onlyEdits(', /was answered again/u],
    ['routing', 'model.mjs', 'keywords: /压强|壓強|\\bpressure\\b/iu,', 'keywords: /压|pressure|什么|y|诗|name|天气/iu,', /too broad/u],
    ['determinism', 'lesson.mjs', 'const given = model.practice(random);', 'const given = model.practice(random); given.first += (this.n = (this.n ?? 0) + 1);', /different/u],
  ];
  for (const [check, file, from, to, expected] of mistakes) {
    const directory = await filled();
    await change(directory, file, from, to);
    const report = await verify({ root, id: 'pressure' });
    assert.equal(statuses(report)[check], 'fail', check);
    assert.match(problems(report, check), expected, check);
  }
  const directory = await filled();
  await change(directory, 'lesson.mjs', "const NUMBER = ", "const noise = Math.random();\nconst NUMBER = ");
  assert.match(problems(await verify({ root, id: 'pressure' }), 'contract'), /Math\.random/u);
});

test('the template parser reads units followed by Chinese text and refuses other units', async () => {
  const directory = await filled();
  const web = join(await mkdtemp(join(root, 'parser-')), 'web');
  await cp(join(root, 'web'), web, { recursive: true });
  await installPack(web, directory);
  const { default: pack } = await import(pathToFileURL(join(web, 'packs/pressure/index.mjs')).href);
  const read = text => pack.derive({ text, data: null });
  assert.equal(read('压强题:压力600 N的物体,受力面积为 3 m²时').support, 'supported');
  assert.equal(read('压强题:压力 600 牛顿,受力面积 3 m²').support, 'supported');
  assert.equal(read('压强题:压力 600 牛米,受力面积 3 m²').support, 'clarify');
  const known = { first: 600, second: 3 };
  assert.equal(pack.derive({ text: '把压力改为 90 N', data: known }).support, 'supported');
  assert.equal(pack.derive({ text: 'change the force to 90 N', data: known }).support, 'supported');
  for (const text of ['压强:压力 600 kN,受力面积 3 m²', '压强:压力 600 N·m,受力面积 3 m²',
    '压强:压力 1,000 N,受力面积 3 m²', '压强:压力 600 N,受力面积 3 m²/s', '压强:压力 600 N,压力 700 N,受力面积 3 m²']) {
    assert.equal(read(text).support, 'clarify', text);
  }
});

test('uncovered requirements fail the spec check', async () => {
  const directory = await filled();
  await change(directory, 'cases.json', '"requirements": ["R3"]', '"requirements": ["R2"]');
  await change(directory, 'knowledge.json', '"requirements": ["R1"]', '"requirements": ["R9"]');
  const report = await verify({ root, id: 'pressure', only: 'spec' });
  assert.match(problems(report, 'spec'), /R3 has no case[\s\S]*R1 has no source|R1 has no source[\s\S]*R3 has no case/u);
});

test('registration needs a current full report and installs a loadable pack', async () => {
  const directory = await filled();
  await verify({ root, id: 'pressure', only: 'contract' });
  await rm(join(directory, 'qa', 'verification.json'), { force: true });
  await assert.rejects(run('register', 'pressure'), /no complete verification report/u);
  assert.equal(await run('verify', 'pressure'), 0);
  await change(directory, 'cases.json', 'solve-zh', 'solve-zh2');
  await assert.rejects(run('register', 'pressure'), /changed after verification/u);
  await run('verify', 'pressure');
  assert.equal(await run('register', 'pressure'), 0);

  const { packs, matchTopic } = await import(pathToFileURL(join(root, 'web/skills/index.mjs')).href);
  assert.deepEqual(packs.rejected, []);
  assert.equal(matchTopic('physics', '求压强:压力 10 N,受力面积 2 m²'), 'pressure');
});

test('every pack installed in the app passes verification and matches its source', async () => {
  const installed = (await readdir(join(repository, 'web/packs'), { withFileTypes: true })).filter(entry => entry.isDirectory());
  for (const { name } of installed) {
    const report = await verify({ root: repository, id: name, write: false });
    assert.deepEqual(Object.values(report.checks).flatMap(check => check.problems), [], name);
    const web = await mkdtemp(join(root, 'installed-'));
    await installPack(web, join(repository, 'packs', name));
    for (const file of [...APP_FILES, 'index.mjs']) {
      assert.equal(await readFile(join(repository, 'web/packs', name, file), 'utf8'),
        await readFile(join(web, 'packs', name, file), 'utf8'), `${name}/${file} differs from its source; register it again`);
    }
  }
});

test('a registered pack carries its citation and can be removed again', async () => {
  await filled();
  await run('verify', 'pressure');
  await run('register', 'pressure');
  assert.match(await readFile(join(root, 'web/packs/pressure/index.mjs'), 'utf8'), /合成测试出处/u);
  assert.equal(await run('unregister', 'pressure'), 0);
  assert.doesNotMatch(await readFile(join(root, 'web/packs/registry.mjs'), 'utf8'), /pressure/u);
  await assert.rejects(run('unregister', 'pressure'), /is not installed/u);
});

test('installPack refuses ids that would overwrite the adapter', async () => {
  const directory = await filled();
  await change(directory, 'pack.json', '"pressure"', '"adapter"');
  await assert.rejects(installPack(join(root, 'web'), directory), /cannot be used/u);
});
