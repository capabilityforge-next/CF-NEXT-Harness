import { access, cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { KITS, PACK_FILES, packDirectory } from './files.mjs';

const SKILLS = ['math', 'physics', 'chemistry', 'science', 'english', 'japanese'];

export async function init({ root, id, subject, template = 'quantitative' }) {
  if (!SKILLS.includes(subject)) throw new Error(`Choose a subject with --subject: ${SKILLS.join(' | ')}`);
  if (template !== 'quantitative') throw new Error('Only the quantitative template exists so far.');
  const target = packDirectory(root, id);
  if (await access(target).then(() => true, () => false)) throw new Error(`packs/${id} already exists; not overwriting it.`);
  await mkdir(target, { recursive: true });
  for (const name of PACK_FILES) await cp(join(KITS, 'templates', template, name), join(target, name));
  const meta = join(target, 'pack.json');
  await writeFile(meta, (await readFile(meta, 'utf8')).replace('__ID__', id).replace('__SKILL__', subject));
  return target;
}
