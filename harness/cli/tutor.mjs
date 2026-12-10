#!/usr/bin/env node
import { relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { packDirectory, REPOSITORY } from './files.mjs';
import { init } from './init.mjs';
import { register, unregister } from './register.mjs';
import { CHECKS, spec, verify } from './verify.mjs';

const USAGE = `用法:
  tutor init <id> --subject <学科> [--template quantitative]
  tutor spec-check <id>
  tutor verify <id> [--only ${CHECKS.join('|')}]
  tutor register <id>
  tutor unregister <id>`;
const MARK = { pass: '通过', fail: '失败', blocked: '未运行' };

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
    print(`已创建 ${relative(root, target)}。填完 TODO 后运行: tutor verify ${id}`);
  } else if (command === 'spec-check') {
    const problems = await spec(packDirectory(root, id));
    print(problems.length ? problems.join('\n') : '要求、来源和用例对得上。');
    return problems.length ? 1 : 0;
  } else if (command === 'verify') {
    const report = await verify({ root, id, only: options.only });
    for (const [name, { status, problems }] of Object.entries(report.checks)) {
      print(`${MARK[status]}  ${name}`);
      for (const problem of problems.slice(0, 40)) print('      ' + problem);
      if (problems.length > 40) print(`      ……另有 ${problems.length - 40} 条,见 qa/ 下的报告`);
    }
    print(report.passed ? `\n${id} 通过。` : `\n${id} 未通过。`);
    return report.passed ? 0 : 1;
  } else if (command === 'unregister') {
    await unregister({ root, id });
    print(`已从应用撤下 ${id}。`);
  } else {
    const meta = await register({ root, id });
    print(`已注册 ${meta.skillId}/${meta.id}。请运行 npm test,并在工作台里走一遍。`);
  }
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).then(code => { process.exitCode = code; }, error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
