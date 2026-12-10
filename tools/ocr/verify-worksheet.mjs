import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBrowser } from '../chromium.mjs';
import { createAppServer } from '../serve.mjs';
import { makeWorksheetFixture } from './worksheet-fixtures.mjs';

const workspace = fileURLToPath(new URL('../../', import.meta.url));
const out = process.env.CF_NEXT_OCR_WORKSHEET_EVIDENCE ?? join(workspace, 'artifacts', 'ocr-worksheet');
const fixtures = [
  {
    kind: 'plain', language: 'eng', wanted: ['1', '2', '3'], target: '2',
    manualPixels: [80, 540, 820, 682], samePage: 'Number-pattern problem',
    excluded: 'The questions above and below',
  },
  {
    kind: 'geometry', language: 'eng', wanted: ['4', '5', '6'], target: '5',
    manualPixels: [82, 512, 572, 945], samePage: 'Question 5 plus the labeled triangle in Diagram B',
    excluded: 'Rectangle from Q4, unlabeled drawing to the right, and Q6',
  },
  {
    kind: 'columns', language: 'eng', wanted: ['7', '8', '9', '10'], target: '9',
    manualPixels: [668, 215, 1045, 342], samePage: 'Right-column question 9',
    excluded: 'Left column and its overlapping row position',
  },
  {
    kind: 'japanese', language: 'jpn', wanted: ['1', '2', '3'], target: '2',
    manualPixels: [80, 540, 670, 683], samePage: 'Horizontal Japanese subtraction problem',
    excluded: 'Questions above and below',
  },
];

async function capture(spec, makeFixture) {
  const { detectWorksheet, recognizeImage } = await import('/ocr/index.mjs');
  const { file, png, width, height } = await makeFixture(spec.kind);
  const [x1, y1, x2, y2] = spec.manualPixels;
  const chosenCrop = { x: x1 / width, y: y1 / height, width: (x2 - x1) / width, height: (y2 - y1) / height };
  const stages = new Set();
  const start = performance.now();
  const layout = await detectWorksheet(file, {
    language: spec.language,
    onProgress: ({ stage }) => { if (stage) stages.add(stage); },
  });
  const layoutMs = Math.round(performance.now() - start);
  const target = layout.candidates.find(({ number }) => number === spec.target);
  const usingCandidate = Boolean(target && spec.kind !== 'geometry');
  const readback = await recognizeImage(file, {
    language: spec.language,
    crop: usingCandidate ? target.crop : chosenCrop,
  });
  return { png, layout, layoutMs, stages: [...stages], readback, chosenCrop, usedCandidateForReadback: usingCandidate };
}

await mkdir(out, { recursive: true });
const server = await createAppServer();
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
const browser = await openBrowser({ workspace, width: 390, height: 844 });
const results = [];
try {
  // Independent of the application's visuals. This matches the runtime origin and loads its bundled Worker.
  await browser.call('Page.navigate', { url: origin + '/ocr/assets.json' });
  await browser.waitFor((expected) => location.origin === expected && document.readyState === 'complete', [origin]);
  for (const spec of fixtures) {
    const { png, ...result } = await browser.evaluate('(' + capture.toString() + ')(' +
      JSON.stringify(spec) + ',(' + makeWorksheetFixture.toString() + '))');
    const photo = 'worksheet-' + spec.kind + '.png';
    await writeFile(join(out, photo), Buffer.from(png, 'base64'));
    assert.equal(result.layout.status, 'candidates', spec.kind);
    assert.deepEqual(result.layout.candidates.map(({ number }) => number), spec.wanted, spec.kind);
    assert.ok(result.stages.includes('prepare') && result.stages.includes('recognize'), spec.kind);
    const target = result.layout.candidates.find(({ number }) => number === spec.target);
    assert.equal(result.readback.status, 'confirm', spec.kind);
    assert.match(result.readback.text, new RegExp('^' + spec.target + '\\s*\\.'), spec.kind);
    assert.equal(result.readback.text.trim().split('\n').filter((line) => /^\d+\./u.test(line)).length, 1, spec.kind);

    if (spec.kind === 'geometry' || spec.kind === 'columns') {
      assert.equal(result.layout.suggestedId, null);
      assert.ok(target.flags.includes(spec.kind === 'geometry' ? 'nearby-figure' : 'columns'));
    } else {
      assert.equal(result.layout.suggestedId, target.id);
    }
    if (spec.kind === 'geometry') {
      assert.ok(target.crop.y + target.crop.height < 654 / 1240, 'Only the question text has a candidate crop');
      assert.ok(result.chosenCrop.x + result.chosenCrop.width < 591 / 960, 'Visual selection leaves out the adjacent figure');
      assert.match(result.readback.text, /Diagram B/u);
    }
    if (spec.kind === 'columns') {
      assert.ok(target.crop.x > .5);
      assert.doesNotMatch(result.readback.text, /half of 26/u);
    }
    for (const candidate of result.layout.candidates) {
      assert.deepEqual(Object.keys(candidate).sort(), ['anchor', 'band', 'confidence', 'crop', 'flags', 'id', 'number']);
      // Boxes are geometry only: no recognised text may travel with a candidate.
      for (const [name, keys] of [['anchor', ['x', 'y']], ['band', ['bottom', 'left', 'right', 'top']]]) {
        assert.deepEqual(Object.keys(candidate[name]).sort(), keys);
        assert.ok(Object.values(candidate[name]).every(Number.isFinite));
      }
    }
    results.push({ photo, kind: spec.kind, language: spec.language, intendedQuestion: spec.target,
      intendedContents: spec.samePage, intentionallyOutside: spec.excluded, ...result });
    process.stdout.write('PASS ' + spec.kind + ' (' + result.layoutMs + ' ms)\n');
  }
  const outside = browser.events.requests.filter(({ origin: host, method }) => host !== origin || method !== 'GET');
  assert.deepEqual(outside, []);
  assert.deepEqual(browser.events.errors, []);
  const { product } = await browser.browserCall('Browser.getVersion');
  await writeFile(join(out, 'results.json'), JSON.stringify({
    browser: product,
    environment: 'Desktop Chromium with a 390 CSS px viewport; same-origin bundled OCR',
    testData: 'Original synthetic worksheets',
    externalRequests: outside.length,
    notes: 'Readback returns a draft requiring confirmation. Worksheet boxes are based on numbered OCR rows. The geometry crop was chosen manually and no figure relations are inferred.',
    results,
  }, null, 2) + '\n');
} finally {
  await browser.close();
  await new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); });
}
