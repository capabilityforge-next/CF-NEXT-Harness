import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const directory = fileURLToPath(new URL('../../web/assets/ocr/', import.meta.url));
const scratch = fileURLToPath(new URL('./.tmp/', import.meta.url));
const manifest = JSON.parse(await readFile(new URL('../../web/ocr/assets.json', import.meta.url), 'utf8'));
const options = process.argv.slice(2);
if (options.length > 1 || (options.length === 1 && !['--verify', '--restore'].includes(options[0]))) {
  throw new Error('Usage: node tools/ocr/prepare-assets.mjs [--verify|--restore]');
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

const files = manifest.sources.flatMap((source) => source.files);
const damaged = new Set();
for (const file of files) {
  try {
    if (sha256(await readFile(join(directory, file.path))) !== file.sha256) damaged.add(file.path);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    damaged.add(file.path);
  }
}

if (damaged.size && options[0] !== '--restore') {
  throw new Error(`Missing or mismatched OCR files: ${[...damaged].join(', ')}. Restore from the pinned sources with --restore.`);
}

if (damaged.size) {
  await mkdir(scratch, { recursive: true });
  const temporary = await mkdtemp(join(scratch, 'restore-'));
  const downloaded = [];
  try {
    for (const source of manifest.sources) {
      const toRestore = source.files.filter((file) => damaged.has(file.path));
      if (!toRestore.length) continue;
      const file = join(temporary, 'source');
      await exec('curl', ['--fail', '--silent', '--show-error', '--location', '--proto', '=https',
        '--proto-redir', '=https', '--retry', '2', '--max-time', '60', source.url, '--output', file]);
      const bytes = await readFile(file);
      if (source.sha512 && createHash('sha512').update(bytes).digest('base64') !== source.sha512) {
        throw new Error(`Source archive digest mismatch for ${source.name}`);
      }
      for (const asset of toRestore) {
        const data = asset.member ? (await exec('tar', ['-xOzf', file, asset.member], {
          encoding: 'buffer', maxBuffer: 16 * 1024 * 1024,
        })).stdout : bytes;
        if (sha256(data) !== asset.sha256) throw new Error(`Digest mismatch for ${asset.path}`);
        const staged = join(temporary, asset.path);
        await mkdir(dirname(staged), { recursive: true });
        await writeFile(staged, data);
        downloaded.push({ staged, destination: join(directory, asset.path) });
      }
    }
    for (const { staged, destination } of downloaded) {
      await mkdir(dirname(destination), { recursive: true });
      await rename(staged, destination);
    }
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
}

console.log(`OCR asset SHA-256 verified (${files.length} files).`);
