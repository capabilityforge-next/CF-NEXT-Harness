// 课包目录的读写与装载。CLI 和检查项共用。
import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const KITS = fileURLToPath(new URL('../kits/', import.meta.url));
export const REPOSITORY = fileURLToPath(new URL('../../', import.meta.url));
export const DATA_FILES = ['pack.json', 'requirements.json', 'knowledge.json', 'cases.json'];
/** 装进应用的文件;oracle.mjs 只用于检查。 */
export const APP_FILES = ['lesson.mjs', 'model.mjs', 'i18n.mjs'];
export const PACK_FILES = [...DATA_FILES, ...APP_FILES, 'oracle.mjs'];
export const PACK_ID = /^[a-z][a-z0-9-]{1,39}$/u;

export function packDirectory(root, id) {
  if (!PACK_ID.test(id ?? '')) throw new Error('课包 ID 只能用小写字母、数字和连字符,2 到 40 个字符。');
  return join(root, 'packs', id);
}

export async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}

/** 课包内容指纹。改过任何文件,旧报告就作废。 */
export async function digest(directory) {
  const hash = createHash('sha256');
  for (const name of PACK_FILES) hash.update(name).update('\0').update(await readFile(join(directory, name))).update('\0');
  return hash.digest('hex').slice(0, 16);
}

export async function writeRegistry(web) {
  const entries = await readdir(join(web, 'packs'), { withFileTypes: true });
  const ids = entries.filter(entry => entry.isDirectory()).map(({ name }) => name).sort();
  const names = ids.map((_, index) => `pack${index}`);
  await writeFile(join(web, 'packs', 'registry.mjs'), [
    '// 由 `tutor register` 生成,请勿手改。内置课题优先于课包识别。',
    ...ids.map((id, index) => `import ${names[index]} from './${id}/index.mjs';`),
    `export const PACKS = Object.freeze([${names.join(', ')}]);`, '',
  ].join('\n'));
}

/** 把课包复制到某个 web 目录并重写注册表。 */
export async function installPack(web, directory) {
  const meta = await readJson(join(directory, 'pack.json'));
  if (!PACK_ID.test(meta.id) || ['adapter', 'registry'].includes(meta.id)) throw new Error('pack.json 的 id 不可用。');
  const target = join(web, 'packs', meta.id);
  const { rules } = await readJson(join(directory, 'knowledge.json'));
  const references = [...new Map(rules.map(({ cite, version }) => [cite, { title: cite, version }])).values()].slice(0, 3);
  await rm(target, { recursive: true, force: true });
  await mkdir(target, { recursive: true });
  for (const name of APP_FILES) await cp(join(directory, name), join(target, name));
  await writeFile(join(target, 'index.mjs'), [
    '// 由 `tutor register` 生成,请改 packs/ 下的源文件。',
    "import lesson from './lesson.mjs';",
    "import copy from './i18n.mjs';",
    'export default {',
    `  api: 1, id: ${JSON.stringify(meta.id)}, skillId: ${JSON.stringify(meta.skillId)},`,
    `  version: ${JSON.stringify(meta.version)}, starter: ${JSON.stringify(meta.starter)},`,
    `  references: ${JSON.stringify(references)},`,
    '  title: copy.title, description: copy.description,',
    '  detect: lesson.detect, derive: lesson.derive, practice: lesson.practice,',
    '};', '',
  ].join('\n'));
  await writeRegistry(web);
  return meta;
}
