import { access, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { digest, installPack, PACK_ID, packDirectory, readJson, writeRegistry } from './files.mjs';

export async function register({ root, id }) {
  const directory = packDirectory(root, id);
  const report = await readJson(join(directory, 'qa', 'verification.json')).catch(() => null);
  if (!report) throw new Error('There is no complete verification report yet. Run verify first.');
  if (!report.complete || !report.passed) throw new Error('Not all checks passed, so the pack cannot be registered.');
  if (report.digest !== await digest(directory)) throw new Error('The pack changed after verification. Run verify again.');
  const meta = await readJson(join(directory, 'pack.json'));
  if (meta.id !== id) throw new Error('The id in pack.json must match the directory name.');
  await installPack(join(root, 'web'), directory);
  return meta;
}

/** Remove from the app only; the source under packs/ is kept. */
export async function unregister({ root, id }) {
  const target = join(root, 'web', 'packs', id);
  if (!PACK_ID.test(id) || !await access(target).then(() => true, () => false)) throw new Error(`${id} is not installed in the app.`);
  await rm(target, { recursive: true });
  await writeRegistry(join(root, 'web'));
}
