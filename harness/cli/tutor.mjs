#!/usr/bin/env node
import { relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { packDirectory, REPOSITORY } from './files.mjs';
import { init } from './init.mjs';
import { register, unregister } from './register.mjs';
import { CHECKS, spec, verify } from './verify.mjs';

const USAGE = `Usage:
  tutor init <id> --subject <subject> [--template quantitative]
  tutor spec-check <id>
  tutor verify <id> [--only ${CHECKS.join('|')}]
  tutor register <id>
  tutor unregister <id>`;
const MARK = { pass: 'pass', fail: 'FAIL', blocked: 'skip' };

export async function main(argv, { root = REPOSITORY, print = console.log } = {}) {
  const [command, id, ...rest] = argv;
  const options = {};
  for (let index = 0; index < rest.length; index += 2) {
    const name = rest[index].replace(/^--/u, '');
    if (!['subject', 'template', 'only'].includes(name) || rest[index + 1] === undefined) throw new Error(USAGE);
    options[name] = rest[index + 1];
  }
  if (!['init', 'spec-check', 'verify', 'register', 'unregister'].includes(command) || !id) {
    print(USAGE);
    return 2;
  }
  if (command === 'init') {
    const target = await init({ root, id, ...options });
    print(`Created ${relative(root, target)}. Fill in the TODOs, then run: tutor verify ${id}`);
  } else if (command === 'spec-check') {
    const problems = await spec(packDirectory(root, id));
    print(problems.length ? problems.join('\n') : 'Requirements, sources and cases agree.');
    return problems.length ? 1 : 0;
  } else if (command === 'verify') {
    const report = await verify({ root, id, only: options.only });
    for (const [name, { status, problems }] of Object.entries(report.checks)) {
      print(`${MARK[status]}  ${name}`);
      for (const problem of problems.slice(0, 40)) print('      ' + problem);
      if (problems.length > 40) print(`      …and ${problems.length - 40} more; see the report under qa/`);
    }
    print(report.passed ? `\n${id} passed.` : `\n${id} did not pass.`);
    return report.passed ? 0 : 1;
  } else if (command === 'unregister') {
    await unregister({ root, id });
    print(`Removed ${id} from the app.`);
  } else {
    const meta = await register({ root, id });
    print(`Registered ${meta.skillId}/${meta.id}. Run npm test and try it in the workbench.`);
  }
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).then(code => { process.exitCode = code; }, error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
