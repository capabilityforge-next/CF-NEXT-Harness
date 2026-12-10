/** Build the local-only website files. The destination must be a new directory. */
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import packageInfo from '../package.json' with { type: 'json' };
import { collectShell } from './shell.mjs';

const args = process.argv.slice(2);
if (args.length !== 1 || args[0].startsWith('-')) {
  throw new Error('Usage: node tools/export-static.mjs <new output directory in the same workspace>');
}
const output = resolve(args[0]);
const root = fileURLToPath(new URL('../web/', import.meta.url));
const { files, revision, worker } = await collectShell(root);
const assetBase = '/assets/ocr/';
const assets = JSON.parse(files.get('/ocr/assets.json')).sources.flatMap(({ files }) => files);
for (const { path, bytes, sha256 } of assets) {
  if (!/^(?:licenses\/)?[a-z0-9][a-z0-9._-]*$/iu.test(path)) {
    throw new Error('Invalid OCR asset path.');
  }
  const url = assetBase + path;
  const contents = await readFile(join(root, url));
  if (contents.length !== bytes || createHash('sha256').update(contents).digest('hex') !== sha256) {
    throw new Error('OCR asset failed its integrity check: ' + path);
  }
  files.set(url, contents);
}

const identity = { app: 'cf-next-harness', version: packageInfo.version, revision, mode: 'static' };
files.delete('/'); // The static host serves index.html for the root URL.
files.set('/sw.js', worker);
files.set('/.well-known/cf-next-harness', JSON.stringify(identity) + '\n');
files.set('/LICENSE', await readFile(new URL('../LICENSE', import.meta.url)));
files.set('/NOTICE', await readFile(new URL('../NOTICE', import.meta.url)));
files.set('/THIRD-PARTY.md', await readFile(new URL('../docs/DEPENDENCIES.md', import.meta.url)));

await mkdir(output); // Refuse to overwrite or merge versions in an existing directory.
for (const [url, content] of files) {
  const target = join(output, url);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, content, { flag: 'wx' });
}
console.log(JSON.stringify({ ...identity, files: files.size, output }));
