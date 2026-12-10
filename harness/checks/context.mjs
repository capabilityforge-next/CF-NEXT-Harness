// Install the pack into a temporary copy of the app so that checks run against the real runtime.
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { installPack, readJson } from '../cli/files.mjs';

export async function openContext({ root, directory }) {
  const temporary = await mkdtemp(join(tmpdir(), 'tutor-verify-'));
  const close = () => rm(temporary, { recursive: true, force: true });
  try {
    const web = join(temporary, 'web');
    await cp(join(root, 'web'), web, {
      recursive: true, filter: source => !source.endsWith(sep + join('web', 'assets')),
    });
    const meta = await installPack(web, directory);
    const load = path => import(pathToFileURL(join(web, path)).href);
    const skills = await load('skills/index.mjs');
    const { createHarness } = await load('core/harness.mjs');
    const { seeded, normalizeText } = await load('skills/common.mjs');
    const rejected = skills.packs.rejected.find(({ id }) => id === meta.id);
    const pack = skills.packs.get(meta.skillId, meta.id);
    if (!pack) throw new Error(`the app refused to load the pack: ${rejected?.reason ?? 'not registered'}`);
    const open = () => {
      let saved = null;
      const harness = createHarness({ storage: {
        getItem: () => saved, setItem: (_, next) => { saved = next; }, removeItem: () => { saved = null; },
      } });
      harness.setSkill(meta.skillId);
      const session = () => {
        const state = harness.getState();
        return state.sessions.find(({ id }) => id === state.activeId);
      };
      return { harness, session, last: () => session()?.messages.at(-1) };
    };
    return {
      meta, pack, skills, open, close, seeded, normalizeText,
      model: (await load(`packs/${meta.id}/model.mjs`)).default,
      cases: (await readJson(join(directory, 'cases.json'))).cases,
      oracle: await import(pathToFileURL(join(directory, 'oracle.mjs')).href + '?v=' + Date.now()),
      derive: (text, data = null) => pack.derive({ text: normalizeText(text), data: data && structuredClone(data), settings: {} }),
    };
  } catch (error) {
    await close();
    throw error;
  }
}

export const SEEDS = Array.from({ length: 200 }, (_, index) => 'verify-' + index);
export const isRow = row => Array.isArray(row) && row.length === 6 && row.every(line => typeof line === 'string' && line);
