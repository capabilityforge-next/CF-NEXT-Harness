import { access, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { digest, packDirectory, readJson } from './files.mjs';
import { specProblems } from './spec-check.mjs';
import { contract } from '../checks/contract.mjs';
import { openContext } from '../checks/context.mjs';
import { routing } from '../checks/routing.mjs';
import { clarify } from '../checks/clarify.mjs';
import { grading } from '../checks/grading.mjs';
import { noLeak } from '../checks/no-leak.mjs';
import { determinism } from '../checks/determinism.mjs';

const RUNTIME = { routing, clarify, grading, 'no-leak': noLeak, determinism };
export const CHECKS = ['contract', 'spec', ...Object.keys(RUNTIME)];

async function attempt(check) {
  try {
    const problems = await check();
    return { status: problems.length ? 'fail' : 'pass', problems };
  } catch (error) {
    return { status: 'fail', problems: [`检查本身出错: ${error.message}`] };
  }
}

export async function spec(directory) {
  const [requirements, knowledge, cases] = await Promise.all(
    ['requirements', 'knowledge', 'cases'].map(name => readJson(join(directory, name + '.json'))));
  return specProblems({ requirements, knowledge, cases });
}

export async function verify({ root, id, only, write = true }) {
  if (only && !CHECKS.includes(only)) throw new Error(`--only 可选: ${CHECKS.join(' | ')}`);
  const directory = packDirectory(root, id);
  await access(directory).catch(() => { throw new Error(`没有 packs/${id}。先运行 tutor init。`); });
  const results = {};
  const shape = await attempt(() => contract({ directory }));
  if (!only || only === 'contract') results.contract = shape;
  if (!only || only === 'spec') results.spec = await attempt(() => spec(directory));
  const wanted = Object.keys(RUNTIME).filter(name => !only || only === name);
  // 课包没填完时运行检查只会刷出噪音,先修格式。
  let context;
  let blocked = shape.status === 'pass' ? null : '先修好 contract 再运行';
  if (wanted.length && !blocked) {
    try {
      context = await openContext({ root, directory });
    } catch (error) {
      blocked = error.message;
    }
  }
  try {
    for (const name of wanted) {
      results[name] = context ? await attempt(() => RUNTIME[name](context)) : { status: 'blocked', problems: [blocked] };
    }
  } finally {
    await context?.close();
  }
  const passed = Object.values(results).every(({ status }) => status === 'pass');
  const report = { pack: id, passed, complete: !only, digest: await digest(directory).catch(() => null), checks: results };
  if (!write) return report;
  const qa = join(directory, 'qa', only ? 'subsets' : '.');
  await mkdir(qa, { recursive: true });
  await writeFile(join(qa, only ? only + '.json' : 'verification.json'), JSON.stringify(report, null, 2) + '\n');
  return report;
}
