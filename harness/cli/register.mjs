import { access, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { digest, installPack, PACK_ID, packDirectory, readJson, writeRegistry } from './files.mjs';

export async function register({ root, id }) {
  const directory = packDirectory(root, id);
  const report = await readJson(join(directory, 'qa', 'verification.json')).catch(() => null);
  if (!report) throw new Error('还没有完整的验证报告,请先运行 verify。');
  if (!report.complete || !report.passed) throw new Error('验证没有全部通过,不能注册。');
  if (report.digest !== await digest(directory)) throw new Error('课包在验证后改过,请重新运行 verify。');
  const meta = await readJson(join(directory, 'pack.json'));
  if (meta.id !== id) throw new Error('pack.json 的 id 要和目录名一致。');
  await installPack(join(root, 'web'), directory);
  return meta;
}

/** 只从应用里撤下,packs/ 下的源文件保留。 */
export async function unregister({ root, id }) {
  const target = join(root, 'web', 'packs', id);
  if (!PACK_ID.test(id) || !await access(target).then(() => true, () => false)) throw new Error(`应用里没有装 ${id}。`);
  await rm(target, { recursive: true });
  await writeRegistry(join(root, 'web'));
}
