import assert from 'node:assert/strict';
import test from 'node:test';
import { locateTriangleInk } from '../web/ocr/right-triangle-ink.mjs';

function diagram({ radius, square = false, mirror = false }) {
  const width = 240, height = 220;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  const vertex = [175, 180];
  const top = [175, 39], left = [52, 180];
  const paths = [[vertex, top], [vertex, left], [top, left]];
  if (square) paths.push([[175, 159], [154, 159]], [[154, 159], [154, 180]]);
  for (const [[x1, y1], [x2, y2]] of paths) {
    const dx = x2 - x1, dy = y2 - y1;
    for (let y = Math.min(y1, y2) - radius; y <= Math.max(y1, y2) + radius; y += 1) {
      for (let x = Math.min(x1, x2) - radius; x <= Math.max(x1, x2) + radius; x += 1) {
        const fraction = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx ** 2 + dy ** 2)));
        if ((x - x1 - fraction * dx) ** 2 + (y - y1 - fraction * dy) ** 2 > radius ** 2) continue;
        const col = mirror ? width - x - 1 : x;
        const offset = (y * width + col) * 4;
        data.fill(0, offset, offset + 3);
      }
    }
  }
  return { width, height, data };
}

test('a bold triangular vertex never supplies the interior ink of a right-angle square', () => {
  for (const mirror of [false, true]) for (const radius of [3, 5, 7, 9]) {
    const plain = locateTriangleInk(diagram({ radius, mirror }));
    assert.ok(['no-mark', 'outline'].includes(plain.status), JSON.stringify({ mirror, radius, status: plain.status }));
    assert.ok(!plain.mark);
  }
});

test('an enclosed printed square still becomes a proposal on both sides of the crop', () => {
  for (const mirror of [false, true]) {
    const checked = locateTriangleInk(diagram({ radius: 3, mirror, square: true }));
    assert.equal(checked.status, 'marked');
    assert.ok(checked.mark);
  }
});

test('long connected sides can offer manual corners when a label touches a tip without suggesting an angle', () => {
  for (const square of [true, false]) {
    const source = diagram({ radius: 3, square });
    for (let y = 23; y <= 41; y++) for (let x = 178; x <= 194; x++) {
      if (x === 178 || y === 23 || y === 40 || x === 194) {
        const p = (y * source.width + x) * 4;
        source.data.fill(0, p, p + 3);
      }
    }
    const result = locateTriangleInk(source);
    assert.equal(result.status, 'outline');
    assert.equal(result.vertices?.length, 3);
    assert.equal(result.mark, undefined);
    assert.equal(result.legBoxes, undefined);
  }
});
