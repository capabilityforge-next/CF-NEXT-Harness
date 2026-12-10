// 文件齐全、符合 schema、没有未填项、代码只用允许的东西。
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { KITS, PACK_FILES, readJson } from '../cli/files.mjs';
import { validate } from '../cli/schema.mjs';

const IMPORTS = { 'lesson.mjs': ['./model.mjs', './i18n.mjs'], 'model.mjs': [], 'i18n.mjs': [], 'oracle.mjs': [] };
const BANNED = /\b(?:Math\.random|Date\b|fetch\s*\(|XMLHttpRequest|WebSocket|localStorage|sessionStorage|indexedDB|globalThis|process\.|eval\s*\(|Function\s*\(|import\s*\()/u;

export async function contract({ directory }) {
  const problems = [];
  for (const name of PACK_FILES) {
    let source;
    try {
      source = await readFile(join(directory, name), 'utf8');
    } catch {
      problems.push(`缺少 ${name}`);
      continue;
    }
    source.split('\n').forEach((line, index) => {
      if (line.includes('TODO')) problems.push(`${name}:${index + 1} 未填写: ${line.trim().slice(0, 80)}`);
    });
    if (name.endsWith('.json')) {
      try {
        const schema = await readJson(join(KITS, 'schemas', name.replace('.json', '.schema.json')));
        problems.push(...validate(JSON.parse(source), schema).map(problem => `${name}: ${problem}`));
      } catch (error) {
        problems.push(`${name} 不是合法 JSON: ${error.message}`);
      }
      continue;
    }
    // 静态扫描只防手误,不是沙箱。课包仍须人工审过。
    for (const [, specifier] of source.matchAll(/^\s*(?:import|export)\b[^'"\n]*?from\s*['"]([^'"]+)['"]|^\s*import\s*['"]/gmu)) {
      if (!IMPORTS[name].includes(specifier)) problems.push(`${name} 不允许导入 ${specifier ?? '(副作用导入)'}`);
    }
    const banned = BANNED.exec(source.replace(/\/\/.*$/gmu, ''));
    if (banned) problems.push(`${name} 不允许使用 ${banned[0]}`);
  }
  return problems;
}
