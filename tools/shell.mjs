import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join, posix } from 'node:path';

const SHELL_EXTENSION = /\.(?:[cm]?js|css|html|webmanifest|svg|png|jpg|webp|json|txt)$/i;

function integrity(bytes) {
  return 'sha256-' + createHash('sha256').update(bytes).digest('base64');
}

function revision(value) {
  return createHash('sha256').update(value).digest('hex').slice(0, 16);
}

export async function collectShell(root) {
  const paths = [];
  async function walk(directory, prefix) {
    const entries = await readdir(directory, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.') || !/^[A-Za-z\d._-]+$/.test(entry.name)) continue;
      const path = posix.join(prefix, entry.name);
      if (path === '/assets' || path === '/api' || path === '/sw.js') continue;
      if (entry.isDirectory()) {
        await walk(join(directory, entry.name), path);
      } else if (entry.isFile() && SHELL_EXTENSION.test(entry.name)) {
        paths.push(path);
      }
    }
  }

  await walk(root, '/');
  if (!paths.includes('/index.html')) throw new Error('CF NEXT workbench entry point not found.');
  paths.sort();
  const files = new Map(await Promise.all(paths.map(async (path) => [
    path, await readFile(join(root, path)),
  ])));
  files.set('/', files.get('/index.html'));
  const shell = Object.fromEntries([...files].map(([path, bytes]) => [path, integrity(bytes)]));
  const ocr = {};
  const ocrManifest = files.get('/ocr/assets.json');
  if (ocrManifest) {
    for (const { files: assets } of JSON.parse(ocrManifest).sources) {
      for (const { path, sha256 } of assets) {
        if (!/^[a-z0-9.-]+\.(?:js|wasm|traineddata)$/.test(path)) continue;
        ocr['/assets/ocr/' + path] = 'sha256-' + Buffer.from(sha256, 'hex').toString('base64');
      }
    }
  }
  const source = await readFile(join(root, 'sw.js'), 'utf8');
  const manifest = {
    revision: revision(JSON.stringify([shell, source])),
    shell, ocr, ocrRevision: revision(JSON.stringify(ocr)),
  };
  return {
    files, revision: manifest.revision,
    worker: 'self.CF_NEXT_SHELL = ' + JSON.stringify(manifest) + ';\n' + source,
  };
}
