import assert from 'node:assert/strict';
import test from 'node:test';
import { triangleIntent } from '../web/skills/right-triangle.mjs';

const lmo = { points: ['L', 'M', 'O'], legs: [7, 24], unit: 'cm' };
const nop = { points: ['N', 'O', 'P'], legs: [7, 24], unit: 'cm' };
const side = (text, scene = lmo) => {
  const intent = triangleIntent(text, scene);
  assert.equal(intent?.type, 'photo-detail', text);
  return intent.side;
};

test('a printed-value question about the hypotenuse resolves in any letter case', () => {
  for (const text of [
    '原图在 LO 旁印了什么数值？',
    '原图在 lo 旁印了什么数值？',
    '原图在 oL 旁印了什么数值？',
    '原图线段 lo 旁印了什么数值？',
    'What number is printed beside lo in the original photo?',
    'What number is printed beside lo in the original image?',
    'What number is printed beside the hypotenuse in the original image?',
  ]) assert.equal(side(text), 'LO', text);
});

test('a lower-case neighbouring side is never answered with the hypotenuse print', () => {
  for (const text of [
    '原图在 lm 旁印了什么数值？',
    '原图在 mL 旁印了什么数值？',
    '原图在靠近斜边的 lm 旁印了什么数值？',
    '原图在 lm 旁（靠近斜边）印了什么数值？',
    '原图在靠近斜边的 mL 旁印了什么数值？',
    '原图在靠近斜边的 LM 旁印了什么数值？',
    '原图在靠近斜边的线段 lm 旁印了什么数值？',
    'What number is printed beside lm near the hypotenuse in the original image?',
    'What number is printed beside mo near the hypotenuse in the original photo?',
  ]) assert.equal(side(text), null, text);
});

test('short words that spell a side of the figure are not read as side names', () => {
  // ON is a side of triangle NOP and "on" is an ordinary word: the printed hypotenuse NP must still resolve.
  assert.equal(side('What number is printed on the diagonal NP in the original photo?', nop), 'NP');
  assert.equal(side('What number is printed on the hypotenuse np in the original photo?', nop), 'NP');
  // A real lower-case neighbouring side of the same figure still asks for a check.
  assert.equal(side('原图在 no 旁印了什么数值？', nop), null);
});

test('a symbol or another request in the same sentence is not answered with the printed value', () => {
  assert.equal(side('Which symbol was printed beside LO in the original image?'), null);
  assert.equal(side('What number is printed beside lo in the original photo? And what is the angle?'), null);
});
