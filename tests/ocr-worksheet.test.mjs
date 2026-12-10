import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detectWorksheet } from '../web/ocr/index.mjs';
import { figureBelongsToCrop, worksheetLayout } from '../web/ocr/page-layout.mjs';

const header = 'level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext';

function layout(rows, options = {}) {
  const lines = [header];
  for (const [i, row] of rows.entries()) {
    const words = row.words ?? row.text.split(' ').map((text, n) => ({ text, x: (row.x ?? 80) + 32 * n }));
    const x = Math.min(...words.map((word) => word.x));
    const right = Math.max(...words.map((word) => word.x + 27));
    lines.push([4, 1, 1, 1, i + 1, 0, x, row.y, right - x, 24, -1, ''].join('\t'));
    words.forEach((word, n) => lines.push([
      5, 1, 1, 1, i + 1, n + 1, word.x, row.y, 27, 24, word.confidence ?? row.confidence ?? 96, word.text,
    ].join('\t')));
  }
  return worksheetLayout({ tsv: lines.join('\n'), width: 1000, height: 1000, confidence: 95, ...options });
}

test('TSV coordinates produce distinct numbered blocks and suggest only the clear center', () => {
  const result = layout([
    { y: 100, text: 'Distance practice' },
    { y: 200, text: '17. Estimate each of these three values.' },
    { y: 238, x: 110, text: 'Show the steps that lead to your estimate.' },
    { y: 448, x: 110, text: '18. Choose an equivalent sum and explain your method now.' },
    { y: 490, x: 125, text: 'Then describe one way to check your answer.' },
    { y: 758, text: '19. Copy the value that is closest to one half.' },
  ]);
  assert.equal(result.status, 'candidates');
  assert.deepEqual(result.candidates.map(({ number }) => number), ['17', '18', '19']);
  const center = result.candidates[1];
  assert.equal(result.suggestedId, center.id);
  assert.deepEqual(result.flags, []);
  assert.ok(center.crop.y < .448 && center.crop.y + center.crop.height > .514);
  assert.ok(center.crop.y > .262 && center.crop.y + center.crop.height < .758);
  assert.deepEqual(Object.keys(center).sort(), ['anchor', 'band', 'confidence', 'crop', 'flags', 'id', 'number']);
  assert.ok(center.anchor.y > center.crop.y);
  assert.equal(center.confidence, 96);
});

test('two numbered columns remain separate if both headings are on one TSV line', () => {
  const result = layout([
    { y: 310, words: [
      { text: '11.', x: 72 }, { text: 'Find', x: 118 }, { text: 'the', x: 180 }, { text: 'product.', x: 228 },
      { text: '13.', x: 540 }, { text: 'Give', x: 584 }, { text: 'one', x: 638 }, { text: 'example.', x: 686 },
    ] },
    { y: 352, x: 110, text: 'Show each step.' },
    { y: 352, x: 580, text: 'Describe your answer.' },
    { y: 658, x: 72, text: '12. Write a simple equation.' },
    { y: 658, x: 540, text: '14. Which choice is reasonable?' },
  ]);
  assert.deepEqual(result.candidates.map(({ number }) => number), ['11', '12', '13', '14']);
  assert.equal(result.suggestedId, null);
  assert.ok(result.candidates.every((candidate) => candidate.flags.includes('columns')));
  for (const candidate of result.candidates.slice(0, 2)) assert.ok(candidate.crop.x + candidate.crop.width < .5);
  for (const candidate of result.candidates.slice(2)) assert.ok(candidate.crop.x > .5);
});

test('an aligned damaged question token can offer a checkable crop without guessing from a gap', () => {
  const rows = [
    { y: 170, text: 'Q26. Estimate the value and show the method.' },
    { y: 426, text: 'Q2z7. Triangle VTR is shown in the diagram below. Find VR.' },
    { y: 812, text: 'Q28. Make an equivalent fraction.' },
  ];
  const result = layout(rows);
  assert.equal(result.suggestedId, null);
  assert.deepEqual(result.candidates.map(question => question.number), ['26', '27', '28']);
  const provisional = result.candidates[1];
  assert.ok(provisional.flags.includes('check-number'));
  assert.ok(provisional.crop.y > .39 && provisional.crop.y + provisional.crop.height < .812);
  for (const variant of [
    { text: 'Another line with 27 used as data.' }, { text: 'Q2z6. Estimate the next value.' },
    { x: 535 }, { text: 'Q2z7. 2' },
  ]) {
    const guarded = layout([rows[0], { ...rows[1], ...variant }, rows[2]]);
    assert.ok(!guarded.candidates.some(question => question.number === '27'));
  }
  const repeated = layout([rows[0], rows[1], { ...rows[1], y: 552 }, rows[2]]);
  assert.ok(!repeated.candidates.some(question => question.number === '27'));
});

test('shared stems and detached text leave numbered regions for manual review', () => {
  const result = layout([
    { y: 115, text: 'Read the following passage.' },
    { y: 174, text: 'The room was quiet after the clocks stopped.' },
    { y: 432, text: '31. What made the room different today?' },
    { y: 475, x: 90, text: 'Give a reason for your choice.' },
    { y: 610, x: 90, text: 'This separated detail might be for another item.' },
    { y: 770, text: '32. Which clock would still be useful?' },
  ]);
  assert.deepEqual(result.candidates.map(({ number }) => number), ['31', '32']);
  assert.equal(result.suggestedId, null);
  assert.ok(result.flags.includes('shared-stem'));
  assert.ok(result.candidates[0].flags.includes('partial'));
  assert.ok(result.candidates[0].crop.y + result.candidates[0].crop.height < .610);
});

test('raw nontext ink adds uncertainty without enlarging the numbered crop', () => {
  const rows = [
    { y: 440, x: 240, text: '43. Give the answer in written form.' },
    { y: 482, x: 255, text: 'Explain your result in one line.' },
    { y: 770, x: 240, text: '44. Estimate the total shown here.' },
  ];
  const ink = { width: 100, height: 100, cells: new Uint8Array(10_000) };
  for (let i = 0; i < 18; i++) ink.cells[(57 + i) * ink.width + 65 + i] = 1;
  const plain = layout(rows);
  assert.equal(plain.suggestedId, plain.candidates[0].id);
  const result = layout(rows, { ink });
  assert.equal(result.suggestedId, null);
  assert.deepEqual(result.candidates[0].crop, plain.candidates[0].crop);
  assert.ok(result.candidates[0].flags.includes('nearby-figure'));
});

test('stroke scraps inside a text line are not treated as a figure', () => {
  // The first line has a wide gap between word boxes (x 267..340) with a stroke left in it.
  const rows = [
    { y: 440, words: [{ text: '43.', x: 240 }, { text: 'Give', x: 340 }, { text: 'one', x: 372 }, { text: 'answer', x: 404 }] },
    { y: 482, x: 255, text: 'Explain your result in one line.' },
    { y: 770, x: 240, text: '44. Estimate the total shown here.' },
  ];
  const ink = { width: 200, height: 200, cells: new Uint8Array(40_000) };
  for (let x = 57; x < 65; x++) ink.cells[90 * ink.width + x] = 1;
  const result = layout(rows, { ink });
  assert.ok(!result.candidates[0].flags.includes('nearby-figure'));
  // The same stroke below the line is still unexplained ink.
  const below = { width: 200, height: 200, cells: new Uint8Array(40_000) };
  for (let x = 57; x < 65; x++) below.cells[120 * below.width + x] = 1;
  assert.ok(layout(rows, { ink: below }).candidates[0].flags.includes('nearby-figure'));
});

test('a figure in a neighboring lane cannot be attached by excluding its question heading', () => {
  const result = layout([
    { y: 400, x: 80, text: '62. Find the length ST.' },
    { y: 110, x: 590, text: '81. Look at the example.' },
    { y: 830, x: 590, text: '82. Write the number.' },
  ]);
  const crop = { x: .04, y: .38, width: .92, height: .35 };
  assert.ok(result.candidates.find(({ number }) => number === '62').flags.includes('figure-check-crop'));
  assert.equal(figureBelongsToCrop(result, crop, [[.64, .04, .24, .62]]), false);
  assert.equal(figureBelongsToCrop(result, crop, [[.13, .24, .23, .39]]), true);
});

test('low-confidence markers, a clipped end and skipped numbering suppress the suggestion', () => {
  const result = layout([
    { y: 425, text: '36. Give a written method.', confidence: 57 },
    { y: 970, text: '38. Complete the rest of the number,' },
  ]);
  assert.equal(result.suggestedId, null);
  assert.ok(result.candidates[0].flags.includes('low-confidence'));
  assert.ok(result.candidates[1].flags.includes('partial'));
  assert.ok(result.flags.includes('ambiguous-order'));
});

test('Japanese labels work, while parenthetical numbering is tentative and decimal starts are not numbered items', () => {
  const labeled = layout([{ y: 455, text: '第21問 次の数を書きます。' }, { y: 747, text: '第22問 答えを説明します。' }]);
  assert.deepEqual(labeled.candidates.map(({ number }) => number), ['21', '22']);
  const weak = layout([{ y: 450, text: '（21） 次の数を書きます。' }, { y: 722, text: '（22） 答えを説明します。' }]);
  assert.equal(weak.status, 'candidates');
  assert.equal(weak.suggestedId, null);
  assert.ok(weak.flags.includes('ambiguous-order'));
  assert.equal(layout([{ y: 480, text: '8.5 cm on this side.' }]).status, 'manual');
});

test('large or unbounded pages, unsupported OCR and cancellation leave manual control', async () => {
  assert.deepEqual(worksheetLayout({ tsv: 'A'.repeat(500_000), width: 1000, height: 1000 }).flags, ['too-complex']);
  assert.equal(layout([{ y: 440, text: 'A clean line with no question number' }]).status, 'manual');
  const image = new Blob(['synthetic unsupported image type']);
  assert.deepEqual((await detectWorksheet(image, { language: 'chi_sim' })).flags, ['unsupported-language']);
  assert.deepEqual((await detectWorksheet(image)).flags, ['unreadable']);
  const controller = new AbortController();
  controller.abort();
  assert.deepEqual(await detectWorksheet(image, { signal: controller.signal }), {
    status: 'cancelled', candidates: [], suggestedId: null, flags: [],
  });
});
