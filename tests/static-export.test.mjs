import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import packageInfo from '../package.json' with { type: 'json' };

test('the static export installs the same verified shell and OCR assets without model endpoints', async (t) => {
  const temp = await mkdtemp(join(tmpdir(), 'cfnext-static-'));
  t.after(() => rm(temp, { force: true, recursive: true }));
  const output = join(temp, 'site');
  const run = promisify(execFile);
  const exporter = fileURLToPath(new URL('../tools/export-static.mjs', import.meta.url));
  const command = () => run(process.execPath, [exporter, output]);
  const { stdout } = await command();
  const identity = JSON.parse(await readFile(join(output, '.well-known/cf-next-harness'), 'utf8'));
  assert.deepEqual(identity, {
    app: 'cf-next-harness', version: packageInfo.version,
    revision: JSON.parse(stdout).revision, mode: 'static',
  });
  const workerSource = await readFile(join(output, 'sw.js'), 'utf8');
  const shell = JSON.parse(workerSource.split('\n', 1)[0].slice('self.CF_NEXT_SHELL = '.length, -1));
  assert.equal(shell.revision, identity.revision);
  for (const [url, integrity] of Object.entries({ ...shell.shell, ...shell.ocr })) {
    const bytes = await readFile(join(output, url === '/' ? 'index.html' : url));
    assert.equal('sha256-' + createHash('sha256').update(bytes).digest('base64'), integrity, url);
  }
  await access(join(output, 'LICENSE'));
  await access(join(output, 'NOTICE'));
  await access(join(output, 'assets/ocr/licenses/tessdata_fast-LICENSE.txt'));
  await assert.rejects(access(join(output, 'api')), { code: 'ENOENT' });
  await assert.rejects(command(), /EEXIST/u);
  assert.equal(await readFile(join(output, 'sw.js'), 'utf8'), workerSource);
});
