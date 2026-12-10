// All files present and matching the schemas, nothing left unfilled, and code uses only what is allowed.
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
      problems.push(`missing ${name}`);
      continue;
    }
    source.split('\n').forEach((line, index) => {
      if (line.includes('TODO')) problems.push(`${name}:${index + 1} not filled in: ${line.trim().slice(0, 80)}`);
    });
    if (name.endsWith('.json')) {
      try {
        const schema = await readJson(join(KITS, 'schemas', name.replace('.json', '.schema.json')));
        problems.push(...validate(JSON.parse(source), schema).map(problem => `${name}: ${problem}`));
      } catch (error) {
        problems.push(`${name} is not valid JSON: ${error.message}`);
      }
      continue;
    }
    // The static scan only catches slips; it is not a sandbox. Packs still need human review.
    for (const [, specifier] of source.matchAll(/^\s*(?:import|export)\b[^'"\n]*?from\s*['"]([^'"]+)['"]|^\s*import\s*['"]/gmu)) {
      if (!IMPORTS[name].includes(specifier)) problems.push(`${name} may not import ${specifier ?? '(side-effect import)'}`);
    }
    const banned = BANNED.exec(source.replace(/\/\/.*$/gmu, ''));
    if (banned) problems.push(`${name} may not use ${banned[0]}`);
  }
  return problems;
}
