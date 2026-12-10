import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { classifyOcrResult, recognizeImage } from '../web/ocr/index.mjs';
import { cropPixels, imageDimensions, IMAGE_LIMITS, inspectImage, prepareImage } from '../web/ocr/image.mjs';

const pngHeader = (width, height) => {
  const bytes = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 0, 0, 0, 0, 0);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes;
};

test('reads supported image headers before decoding', () => {
  const jpeg = Uint8Array.of(255, 216, 255, 224, 0, 4, 0, 0, 255, 194, 0, 8, 8, 0, 250, 1, 244, 0);
  const webp = Uint8Array.of(82, 73, 70, 70, 0, 0, 0, 22, 87, 69, 66, 80, 86, 80, 56, 88, 10, 0, 0, 0, 0, 0, 0, 0, 127, 0, 0, 63, 0, 0);
  assert.deepEqual(imageDimensions(pngHeader(500, 250)), { width: 500, height: 250, type: 'image/png' });
  assert.deepEqual(imageDimensions(jpeg), { width: 500, height: 250, type: 'image/jpeg' });
  assert.deepEqual(imageDimensions(webp), { width: 128, height: 64, type: 'image/webp' });
  webp[20] = 0x02;
  assert.equal(imageDimensions(webp), null);
  assert.equal(imageDimensions(jpeg.subarray(0, 14)), null);
  assert.equal(imageDimensions(new Uint8Array()), null);
});

test('rejects over-budget and unsupported decode before touching browser APIs', async () => {
  const signal = new AbortController().signal;
  await assert.rejects(prepareImage(new Blob([pngHeader(4096, 4096)]), undefined, signal), /1600 万/);
  await assert.rejects(prepareImage(new Blob([pngHeader(5, 5)]), undefined, signal), /太小/);
  await assert.rejects(prepareImage(new Blob([new Uint8Array(IMAGE_LIMITS.fileBytes + 1)]), undefined, signal), /12 MiB/);
  const result = await recognizeImage(new Blob(['synthetic wrong file type']));
  assert.equal(result.status, 'manual');
  assert.equal(result.text, '');
});

test('a truncated PNG with readable dimensions cannot reach a question preview', async () => {
  const bytes = await readFile(new URL('./fixtures/cfnext-printed-line.png', import.meta.url));
  assert.equal((await inspectImage(new Blob([bytes]))).type, 'image/png');
  const truncated = bytes.subarray(0, bytes.length - 12);
  assert.equal(imageDimensions(truncated).type, 'image/png');
  await assert.rejects(inspectImage(new Blob([truncated])), /无法打开题图/);
});

test('normalized crops can reach the edge and cannot escape it', () => {
  assert.deepEqual(cropPixels({ x: .25, y: .5, width: .75, height: .5 }, 240, 120), { x: 60, y: 60, width: 180, height: 60 });
  assert.throws(() => cropPixels({ x: .25, y: .5, width: .8, height: .5 }, 240, 120), /超出/);
  assert.throws(() => cropPixels({ x: 0, y: 0, width: 0, height: 1 }, 240, 120), /过小/);
});

test('recognition never authorizes intake and low-confidence output is withheld', () => {
  const result = classifyOcrResult({ text: ' y = x − 5 ', confidence: 99 });
  assert.equal(result.status, 'confirm');
  assert.equal(result.text, 'y = x − 5');
  assert.match(result.warnings[0], /负号.*上下标.*图形/);
  assert.equal(classifyOcrResult({ text: 'y = x − 5', confidence: 43 }).text, '');
  assert.equal(classifyOcrResult({ text: ' ', confidence: 99 }).status, 'manual');
  assert.equal(classifyOcrResult({ text: 'A'.repeat(2001), confidence: 99 }).status, 'manual');
});

test('unsupported language and early cancel never start worker', async () => {
  const file = new Blob([pngHeader(500, 250)]);
  const unsupported = await recognizeImage(file, { language: 'chi_sim' });
  assert.equal(unsupported.status, 'manual');
  const controller = new AbortController();
  controller.abort();
  const cancelled = await recognizeImage(file, { signal: controller.signal });
  assert.deepEqual(cancelled, { status: 'cancelled', text: '', warnings: [] });
});
