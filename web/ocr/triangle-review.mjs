import { locateTriangleInk } from './right-triangle-ink.mjs';
import { parseDecimalNumber } from '../skills/common.mjs';
import { hasMultipleProblemHeadings } from '../skills/problem-scope.mjs';
import { hypotenuse } from '../i18n/geometry.mjs';
import { requestedSegments, segmentRole, segmentRolePattern } from './figure-cues.mjs';

export const TRIANGLE_CONFLICT = '题面给出的边长、角度或垂直关系和原图条件不一致，或尚未核对。请对照原图核对文字和直角标记。';

export function printedTriangleRequest(text, verifiedPoints = []) {
  const content = text.normalize('NFKC');
  const named = [...content.matchAll(/(?:\b[Tt]riangle\b|\b[Tt]riángulo\b|三角形|삼각형)\s*([A-Z]{3})(?![A-Za-z])/gu)];
  const sought = requestedSegments(content);
  if (named.length > 1 || sought.length !== 1 || sought[0].ambiguous || hasMultipleProblemHeadings(content)) return null;
  const points = named.length === 1 ? [...named[0][1]] : [...verifiedPoints];
  const target = [...sought[0].side];
  if (points.length !== 3 || points.some((point) => !/^[A-Z]$/u.test(point)) ||
      new Set(points).size !== 3 || new Set(target).size !== 2 || !target.every((letter) => points.includes(letter))) return null;
  return { points, target, ...(sought[0].role ? { role: sought[0].role } : {}) };
}

function normalized(box, width, height) {
  if (!box) return null;
  const { left, top, right, bottom } = box;
  return [left / width, top / height, (right - left + 1) / width, (bottom - top + 1) / height];
}

async function glyphImage(source, box, padding = 9) {
  const { left, top, right, bottom } = box;
  const width = right - left + 1, height = bottom - top + 1;
  const scale = Math.max(1, 57 / height);
  const tile = document.createElement('canvas');
  tile.width = Math.ceil(width * scale + padding * 2);
  tile.height = Math.ceil(height * scale + padding * 2);
  try {
    const ctx = tile.getContext('2d', { alpha: false });
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, tile.width, tile.height);
    ctx.drawImage(source, left, top, width, height, padding, padding, width * scale, height * scale);
    const blob = await new Promise((resolve) => tile.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Triangle evidence encoding failed');
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    tile.width = 0;
  }
}

function parseLengthLabel(value) {
  const match = /^(\d+(?:[.,]\d{1,2})?|[.,]\d{1,2})\s*(mm|cm|m|in|ft)?$/iu.exec(value?.trim() ?? '');
  const length = match && parseDecimalNumber(match[1]);
  if (!Number.isFinite(length) || length < .01) return null;
  return { length, unit: match[2]?.toLowerCase() ?? '' };
}

export function parseLeg(value) {
  const label = parseLengthLabel(value);
  return label && label.length <= 1000 ? label : null;
}

export function checkedHypotenusePrint(triangle, value) {
  if (triangle?.kind !== 'triangle' || typeof value !== 'string') return null;
  const reading = value.trim();
  if (reading.length > 16 || !parseLengthLabel(reading.normalize('NFKC'))) return null;
  return { side: triangle.points[0] + triangle.points[2], reading };
}

export function trianglePointReview(review, text) {
  if (review?.status !== 'marked') return [];
  const request = printedTriangleRequest(text);
  const points = review.points.map((point) => ({ ...point }));
  const missing = points.filter(({ value }) => !value);
  const known = points.filter(({ value }) => value).map(({ value }) => value);
  if (request && missing.length === 1 && missing[0].bounds && new Set(known).size === 2 &&
      known.every((value) => request.points.includes(value))) {
    missing[0].value = request.points.find((value) => !known.includes(value));
    missing[0].inferred = true;
  }
  return points;
}

const segment = String.raw`((?<![A-Za-z])[A-Z]{2}(?![A-Za-z]))`;
const assignedLength = new RegExp(segment + String.raw`\s*(?:\(\s*` + segmentRolePattern +
  String.raw`\s*\)\s*)?(?:=\s*|(?:(?:\s*(?:is|equals?|measures?|mide)\b)|(?:等[于於]|长为|長為))\s*(?=[+\-−.\d√(]))`, 'giu');
const trailingRole = new RegExp('\\s*\\(\\s*' + segmentRolePattern + '\\s*\\)\\s*$', 'iu');
const perpendicularToken = /[⊥⟂]|\bperpendicular(?:es)?\b|垂直|수직/giu;
const perpendicularPairs = [
  segment + String.raw`\s*[⊥⟂]\s*` + segment,
  segment + String.raw`\s+(?:(?:is|are)\s+perpendicular\s+to|(?:es|son)\s+perpendicular(?:es)?\s+a)\s+` + segment,
  segment + String.raw`\s*(?:垂直(?:于|於)?|수직(?:인|인\s*변)?(?:\s*관계)?(?:와|과)?)\s*` + segment,
  segment + String.raw`\s*(?:は|が)\s*` + segment + String.raw`\s*に垂直(?!では|でない|でなく)`,
  segment + String.raw`\s*(?:는|은|이|가)\s*` + segment + String.raw`\s*(?:와|과|에)\s*수직(?!이\s*아니)`,
  segment + String.raw`\s+(?:and|y)\s+` + segment + String.raw`\s+(?:are perpendicular|son perpendiculares)\b`,
].map(expression => new RegExp(expression, 'giu'));

const rightAngleAt = [
  /(?:\bright[- ]angle(?:\s+(?:square|mark))?\s+(?:is\s+)?at|\b[áa]ngulo recto\s+(?:est[áa]\s+)?en|直角(?:标记|標記)?(?:在|位[于於]))\s*([A-Z])(?![A-Za-z])/giu,
  /\bangle\s+(?:at\s+)?([A-Z])\s+is\s+(?:a\s+)?right angle\b/giu,
];

const negativeRightAngle = /\bright[- ]angle(?:\s+(?:square|mark))?\s+(?:(?:is\s+)?not|isn['’]t)\s+at\b|直角(?:标记|標記)?不在/u;

function perpendicularityAgrees(part, right, lengths, pair) {
  const count = [...part.matchAll(perpendicularToken)].length;
  if (!count) return true;
  const relations = perpendicularPairs.flatMap(pattern => [...part.matchAll(pattern)]);
  if (relations.length !== count || /\b(?:not true|not the case|not perpendicular)\b|(?:並非|并非|不)垂直|수직이\s*아니/iu.test(part)) return false;
  return relations.every(([, first, second]) => {
    const sideA = pair(first), sideB = pair(second);
    return sideA !== sideB && lengths.has(sideA) && lengths.has(sideB) && sideA.includes(right) && sideB.includes(right);
  });
}

export function triangleConditionsAgree(scene, text, notes = {}) {
  const [a, right, b] = scene.points;
  const pair = (label) => [...label.toUpperCase()].sort().join('');
  const lengths = new Map([
    [pair(a + right), scene.legs[0]], [pair(right + b), scene.legs[1]], [pair(a + b), hypotenuse(scene)],
  ]);
  const parts = [text, notes?.angles, notes?.rightAngle, notes?.equalSides]
    .filter((part) => typeof part === 'string').map((part) => part.trim().normalize('NFKC'));
  for (const content of parts) {
    if (negativeRightAngle.test(content) || !perpendicularityAgrees(content, right, lengths, pair) ||
        rightAngleAt.some(pattern => [...content.matchAll(pattern)].some(([, vertex]) => vertex.toUpperCase() !== right))) {
      return false;
    }
    for (const field of content.matchAll(assignedLength)) {
      const side = pair(field[1]);
      const length = lengths.get(side);
      if (length === undefined) continue;
      const tail = content.slice(field.index + field[0].length);
      const [expression] = tail.split(/(?=[;\r\n!?。；])|\.(?=[ \t]*(?:[\r\n]|$)|[ \t]+[\p{L}¿¡∠])|,\s*(?=(?:[A-Z]{2})\s*=|∠)|\s+(?:and|y)\s+(?=[A-Z]{2}\s*=|∠)/iu);
      const suffix = trailingRole.exec(expression);
      const role = side === pair(a + b) ? 'hypotenuse' : 'leg';
      if ([field[2], suffix?.[1]].map(segmentRole).some(value => value && value !== role)) return false;
      const numeric = suffix ? expression.slice(0, suffix.index) : expression;
      const namedSide = numeric.trim();
      const sideLength = /^[A-Z]{2}$/iu.test(namedSide) ? lengths.get(pair(namedSide)) : undefined;
      const stated = sideLength === undefined ? parseLengthLabel(numeric) : { length: sideLength };
      if (!stated || Math.abs(stated.length - length) > 8 * Number.EPSILON * length ||
        stated.unit && stated.unit !== scene.unit) return false;
    }
  }
  const angles = parts.flatMap((part) => [...part.matchAll(
    /(?:∠\s*|\bangle\s+(?:at\s+)?)([A-Z]{1,3})\s*(?:=|is\b|measures\b)\s*([+\-−]?\d+(?:[.,]\d+)?)\s*(?:°|degrees?\b|grados?\b|度|도)/giu,
  )]);
  const atFirst = Math.atan2(scene.legs[1], scene.legs[0]) * 180 / Math.PI;
  return angles.every(([, name, value]) => {
    const labels = [...name.toUpperCase()];
    if (labels.some((point) => !scene.points.includes(point)) || ![1, 3].includes(labels.length)
      || new Set(labels).size !== labels.length) return true;
    const vertex = labels[Math.floor(labels.length / 2)];
    const angle = parseDecimalNumber(value);
    if (vertex === right) return angle === 90;
    if (!(angle > 0 && angle < 90)) return false;
    const precision = value.split(/[.,]/u)[1]?.length ?? 0;
    const expected = vertex === a ? atFirst : 90 - atFirst;
    // Labels on printed diagrams can be rounded to their stated precision.
    return Math.abs(angle - expected) <= 0.5 * 10 ** -precision + 1e-10;
  });
}

export function matchesTriangleProblem(scene, text, notes) {
  const request = scene?.kind === 'triangle' && printedTriangleRequest(text, scene.points);
  return Boolean(request && scene.points.every((point) => request.points.includes(point)) &&
    request.role !== 'leg' && request.target.includes(scene.points[0]) && request.target.includes(scene.points[2]) &&
    triangleConditionsAgree(scene, text, notes));
}

function triangleFromReadings(points, text, enteredLengths, notes, selectedSide) {
  const request = printedTriangleRequest(text, points);
  const [first, , last] = points;
  if (!request || points.some((point) => !request.points.includes(point)) || new Set(points).size !== 3
      || request.role === 'leg' || !request.target.includes(first) || !request.target.includes(last)
      || (selectedSide !== undefined && selectedSide !== first + last && selectedSide !== last + first)) return { issue: 'scope' };
  const parsed = enteredLengths.map(parseLeg);
  if (parsed.length !== 2 || parsed.some((entry) => !entry) || parsed[0].unit !== parsed[1].unit) return { issue: 'lengths' };
  const scene = {
    kind: 'triangle', points, legs: parsed.map(({ length }) => length), unit: parsed[0].unit,
  };
  return triangleConditionsAgree(scene, text, notes) ? { scene } : { issue: 'conflict' };
}

export function triangleProposal(review, text, enteredLengths, notes) {
  if (review?.status !== 'marked') return { issue: 'lengths' };
  const points = trianglePointReview(review, text).map(({ value }) => value);
  return triangleFromReadings(points, text, enteredLengths ?? review.legs.map(({ value }) => value), notes);
}

export function studentTriangleProposal({ points, lengths, target }, text, notes) {
  const labels = points.map(normalizePointLabel);
  if (labels.some((label) => !/^[A-Z]$/u.test(label)) || new Set(labels).size !== 3) return { issue: 'studentLabels' };
  if (!target) return { issue: 'studentTarget' };
  return triangleFromReadings(labels, text, lengths, notes, target);
}

export const normalizePointLabel = (value) => value.normalize('NFKC').trim().toUpperCase();

export function proposedTriangle(review, text, enteredLengths) {
  return triangleProposal(review, text, enteredLengths).scene ?? null;
}

/** Reads bounded glyph regions from the same reviewed local crop as the text. */
export async function reviewTriangle(encoded, read, signal, printedText = '') {
  const bitmap = await createImageBitmap(new Blob([encoded], { type: 'image/png' }));
  const raster = document.createElement('canvas');
  try {
    const scale = Math.min(1, 800 / Math.max(bitmap.width, bitmap.height));
    raster.width = Math.round(bitmap.width * scale);
    raster.height = Math.round(bitmap.height * scale);
    const ctx = raster.getContext('2d', { alpha: false, willReadFrequently: true });
    ctx.drawImage(bitmap, 0, 0, raster.width, raster.height);
    signal.throwIfAborted();
    const { width, height } = raster;
    const ink = locateTriangleInk(ctx.getImageData(0, 0, width, height));
    const result = {
      status: ink.status, mark: normalized(ink.mark, width, height), outline: normalized(ink.outline, width, height),
      vertices: ink.vertices?.map(([x, y]) => [x / width, y / height]) ?? null,
    };
    if (ink.status !== 'marked') return result;

    async function readBox(box, alphabet, segmentation, convert, { compareDecimal = false } = {}) {
      const bounds = normalized(box, width, height);
      if (!box) return { bounds, value: '' };
      const nativeBox = {
        left: Math.floor(box.left * bitmap.width / width), top: Math.floor(box.top * bitmap.height / height),
        right: Math.ceil((box.right + 1) * bitmap.width / width) - 1,
        bottom: Math.ceil((box.bottom + 1) * bitmap.height / height) - 1,
      };
      if (nativeBox.right - nativeBox.left < 2) return { bounds, value: '' };
      const readings = [];
      let confidence = 0;
      for (const [mode, padding] of [[segmentation, 9], ['13', 16]]) {
        signal.throwIfAborted();
        const tile = await glyphImage(bitmap, nativeBox, padding);
        const result = await read(tile, { alphabet, segmentation: mode });
        confidence = Math.max(confidence, result.confidence ?? 0);
        const value = result.confidence >= 65 ? convert(result.text.trim()) : '';
        if (value) {
          if (!compareDecimal) return { bounds, value, confidence: result.confidence };
          readings.push(value);
        }
      }
      const [first, second] = readings;
      if (!compareDecimal || !first) return { bounds, value: '', confidence, separator: Boolean(box.separatorInk) };
      const firstLength = parseLeg(first);
      const secondLength = parseLeg(second);
      const wholeCropCouldReadDecimal = readings.some(value => {
        const plain = value.replace(/\s/gu, '').toLowerCase();
        return [...printedText.matchAll(/(?<![\d.,])(?:\d+[.,]\d{1,2}|[.,]\d{1,2})\s*(?:mm|cm|m|in|ft)\b/giu)]
          .some(([token]) => token.replace(/[\s.,]/gu, '').toLowerCase() === plain);
      });
      const hasSeparator = /[.,]/u.test(first);
      const decimalRisk = box.separatorInk || readings.some(value => /[.,]/u.test(value)) || wholeCropCouldReadDecimal;
      const agrees = secondLength && firstLength.length === secondLength.length && firstLength.unit === secondLength.unit;
      const evidence = { bounds, value: '', confidence, separator: Boolean(decimalRisk) };
      if (decimalRisk && (!hasSeparator || !agrees || !/[.,]/u.test(second))) return evidence;
      if (second && !agrees) return evidence;
      return { ...evidence, value: first };
    }

    result.points = [];
    for (const box of ink.pointBoxes) {
      result.points.push(await readBox(box, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '10', (text) => /^[A-Z]$/u.test(text) ? text : ''));
    }
    result.legs = [];
    for (const box of ink.legBoxes) {
      result.legs.push(await readBox(box, '0123456789.cmift,', '7', text => {
        const literal = text.replace(/(?<=\d)\s*([.,])\s*(?=\d)/gu, '$1');
        return parseLeg(literal) ? literal : '';
      }, { compareDecimal: true }));
    }
    return result;
  } finally {
    bitmap.close();
    raster.width = 0;
  }
}
