import { refersToDiagram } from './figure-cues.mjs';
import { isMeasuredVertexLine } from '../skills/problem-scope.mjs';

const MAX_TSV_BYTES = 440_000;
const MAX_LINES = 240;
const MAX_WORDS = 3_200;
const MAX_CANDIDATES = 16;
const digits = '[1-9]\\d{0,2}';
const numbered = [
  new RegExp('^(?:question|q)\\.?\\s*(' + digits + ')(?:\\s*[.:)])?(?=\\s|$)', 'iu'),
  new RegExp('^第\\s*(' + digits + ')\\s*問(?:\\s*[.:)])?\\s*', 'u'),
  new RegExp('^(?:問|問題)\\s*(' + digits + ')(?:\\s*[.:)])?(?=\\s|$)', 'u'),
  new RegExp('^(' + digits + ')\\s*[.)](?=\\s|$)', 'u'),
];
const parenthetic = new RegExp('^\\(\\s*(' + digits + ')\\s*\\)(?=\\s|$)', 'u');
const sharedStem = /\b(?:for\s+(?:the\s+)?questions?\s+\d|(?:answer|following)\s+(?:the\s+)?questions?\s*(?:\d|below)|use\s+(?:this|the|these)\s+.+\s+(?:for|to answer)\s+(?:the\s+)?questions?)|(?:共通|以下の問い|(?:第\s*)?\d+\s*(?:[〜～~–-]|から)\s*(?:第\s*)?\d+\s*問)/iu;
const figureWords = /\b(?:diagram|figure|illustration|drawing|drawn|chart|plot shown|graph shown)\b|(?:下|右|左|上|次|この)\s*(?:の\s*)?図|図\s*(?:を|から|に)/iu;
const figureBelow = /(?:\b(?:triangle|figure|diagram)\b[^.!?]{0,45}\bbelow\b|(?:下|次)\s*(?:の\s*)?図)/iu;
const isolatedLabel = /^(?:[A-Za-z]|(?:diagram|figure|chart|table)\s*[A-Z0-9]|[-−]?\d+(?:[.,]\d+)?\s*(?:cm|mm|m|km|in|ft|deg|°))$/iu;

const precedingContext = /\b(?:read|use|refer to|study|consider)\s+(?:the|this)\s+(?:(?:following|above)\s+)?(?:passage|paragraph|information|scenario|table|diagram|figure|chart)\b|(?:次の文章|次の資料|次の表|下の図)/iu;
const priorContext = /\b(?:based on|using|from|see)\s+(?:what is\s+)?(?:the\s+)?(?:above|previous)\b|(?:上の文章|前の問|上の資料)/iu;

export function worksheetIssue(flag, status = 'manual') {
  return { status, candidates: [], suggestedId: null, flags: flag ? [flag] : [] };
}

export function questionsInCrop(layout, { x, y, width, height }) {
  return (layout?.candidates ?? []).filter(({ anchor }) => anchor &&
    anchor.x >= x && anchor.x < x + width && anchor.y >= y && anchor.y < y + height);
}

export function figureBelongsToCrop(layout, crop, regions) {
  if (!layout?.candidates.length) return true;
  const questions = questionsInCrop(layout, crop);
  if (questions.length !== 1) return false;
  const { left, top, right, bottom } = questions[0].band;
  return regions.filter(Boolean).every(([x, y, width, height]) =>
    crop.x + x * crop.width >= left - .004 && crop.x + (x + width) * crop.width <= right + .004 &&
    crop.y + y * crop.height >= top - .004 && crop.y + (y + height) * crop.height <= bottom + .004);
}

function numberOf(text, weak = false) {
  if (isMeasuredVertexLine(text)) return null;
  for (const pattern of weak ? [parenthetic] : numbered) {
    const match = pattern.exec(text);
    if (match) return { number: match[1], body: text.slice(match[0].length).trim() };
  }
  return null;
}

function makeRect(values, width, height) {
  if (values.some((value) => !/^\d+$/u.test(value))) return null;
  const [x, y, w, h] = values.map(Number);
  if (w <= 0 || h <= 0 || x + w > width || y + h > height) return null;
  return { x: x / width, y: y / height, right: (x + w) / width, bottom: (y + h) / height };
}

function bounds(items) {
  return {
    x: Math.min(...items.map(({ x }) => x)),
    y: Math.min(...items.map(({ y }) => y)),
    right: Math.max(...items.map(({ right }) => right)),
    bottom: Math.max(...items.map(({ bottom }) => bottom)),
  };
}

function unit(value) {
  return Math.max(0, Math.min(1, value));
}

function validConfidence(value) {
  return Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
}

function readRows(tsv, width, height) {
  const lines = new Map();
  let wordCount = 0;
  for (const entry of tsv.split(/\r?\n/u)) {
    const cells = entry.split('\t');
    const level = cells[0];
    if (!['4', '5'].includes(level) || cells.length < 11) continue;
    const id = cells.slice(1, 5).join(':');
    const rect = makeRect(cells.slice(6, 10), width, height);
    if (!rect) continue;
    if (level === '4' && !lines.has(id)) {
      lines.set(id, { rect, words: [] });
      if (lines.size > MAX_LINES) return null;
    }
    if (level !== '5') continue;
    if (++wordCount > MAX_WORDS) return null;
    const text = cells.slice(11).join('\t').normalize('NFKC').trim();
    const confidence = cells[10].trim() ? validConfidence(Number(cells[10])) : null;
    if (text) lines.get(id)?.words.push({ ...rect, text, confidence });
  }

  const rows = [];
  const nontext = [];
  for (const { rect, words } of lines.values()) {
    if (!words.length) {
      if (Math.max(rect.right - rect.x, rect.bottom - rect.y) >= .055) nontext.push(rect);
      continue;
    }
    words.sort((a, b) => a.x - b.x);
    let start = 0;
    for (let index = 1; index <= words.length; index++) {
      if (index < words.length) {
        // A recognizer may put two question starts on the same baseline and line.
        const gap = words[index].x - words[index - 1].right;
        if (gap < .075 || !numberOf(words.slice(index, index + 3).map((word) => word.text).join(' '))) continue;
      }
      const group = words.slice(start, index);
      const text = group.map((word) => word.text).join(' ');
      if (/[\p{L}\p{N}]/u.test(text)) rows.push({ ...bounds(group), text, words: group });
      start = index;
    }
  }
  if (rows.length > MAX_LINES) return null;
  return { rows, nontext };
}

function unrecognizedInk(ink, rows) {
  if (!ink || !Number.isInteger(ink.width) || !Number.isInteger(ink.height) ||
      ink.width < 1 || ink.width > 384 || ink.height < 1 || ink.height > 384 ||
      ink.cells?.length !== ink.width * ink.height) return [];
  const { width, height } = ink;
  const pixels = Uint8Array.from(ink.cells);
  for (const { words } of rows) {
    for (const word of words) {
      // A diagram misread as one oversized glyph is still useful layout ink.
      if (word.bottom - word.y > .055) continue;
      const x0 = Math.max(0, Math.floor(word.x * width) - 1);
      const x1 = Math.min(width, Math.ceil(word.right * width) + 1);
      const y0 = Math.max(0, Math.floor(word.y * height) - 1);
      const y1 = Math.min(height, Math.ceil(word.bottom * height) + 1);
      for (let y = y0; y < y1; y++) pixels.fill(0, y * width + x0, y * width + x1);
    }
  }

  const regions = [];
  for (let start = 0; start < pixels.length; start++) {
    if (!pixels[start]) continue;
    pixels[start] = 0;
    const stack = [start];
    let left = width;
    let top = height;
    let right = 0;
    let bottom = 0;
    let count = 0;
    while (stack.length) {
      const i = stack.pop();
      const x = i % width;
      const y = Math.floor(i / width);
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
      count++;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nextX = x + dx;
          const nextY = y + dy;
          if (nextX < 0 || nextX >= width || nextY < 0 || nextY >= height) continue;
          const next = nextY * width + nextX;
          if (!pixels[next]) continue;
          pixels[next] = 0;
          stack.push(next);
        }
      }
    }
    if (count >= 6 && (right - left >= 6 || bottom - top >= 6)) {
      const region = { x: left / width, y: top / height, right: (right + 1) / width, bottom: (bottom + 1) / height };
      // Word boxes leave strokes behind (common with Japanese). A scrap wholly inside an
      // ordinary-height text line is part of that line, not a figure.
      const inLine = rows.some((row) => row.bottom - row.y <= .055 &&
        region.x >= row.x && region.right <= row.right && region.y >= row.y && region.bottom <= row.bottom);
      if (!inLine) regions.push(region);
    }
  }
  return regions;
}

function readingLanes(anchors) {
  const sorted = [...anchors].sort((a, b) => a.row.x - b.row.x);
  const groups = [[sorted[0]]];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].row.x - sorted[i - 1].row.x >= .20) groups.push([]);
    groups.at(-1).push(sorted[i]);
  }
  return groups.map((group, index) => ({
    left: index === 0 ? 0 : Math.max(0, group[0].row.x - .035),
    right: groups[index + 1] ? groups[index + 1][0].row.x - .035 : 1,
    anchors: group.sort((a, b) => a.row.y - b.row.y),
  }));
}

const damagedNumber = /^(?:question\s+|q\.?\s*)([0-9][0-9a-z]{1,5})[.:)]\s+(?=\p{L})/iu;

// Offer a visibly provisional region. A gap in sequence alone cannot produce
// a question number, and a provisional region is never selected automatically.
function provisionalAnchors(rows, anchors, lineHeight) {
  const missing = [];
  for (const { anchors: column } of readingLanes(anchors)) {
    for (let i = 1; i < column.length; i++) {
      const previous = column[i - 1], next = column[i];
      const number = String(Number(previous.number) + 1);
      if (Number(next.number) !== Number(number) + 1 ||
          Math.abs(previous.row.x - next.row.x) > .025 ||
          anchors.some(anchor => anchor.number === number)) continue;
      const possible = rows.flatMap(row => {
        if (row.y < previous.row.bottom + lineHeight || row.bottom > next.row.y - lineHeight ||
            Math.abs(row.x - previous.row.x) > .025 || row.right - row.x < .12) return [];
        const mark = damagedNumber.exec(row.text);
        if (!mark || /^\d+$/u.test(mark[1]) || mark[1].replace(/\D/gu, '') !== number) return [];
        return [{ row, number, body: row.text.slice(mark[0].length), provisional: true }];
      });
      if (possible.length === 1) missing.push(possible[0]);
    }
  }
  return missing.filter(anchor => missing.filter(other => other.row === anchor.row || other.number === anchor.number).length === 1);
}

function candidateFor(anchor, next, lane, rows, nontext, pageConfidence, lineHeight, numberedRows, shared, stableColumn) {
  const head = anchor.row;
  const limit = next?.row.y ?? 1;
  const flags = new Set(anchor.provisional ? ['check-number'] : []);
  const selected = [head];
  const maxGap = Math.max(.024, Math.min(.051, lineHeight * 2.05));
  let last = head;
  let separated = false;
  const following = rows.filter((row) => row !== head && !numberedRows.has(row) &&
    row.y >= head.y - .005 && row.y < limit && row.x >= lane.left && row.x < lane.right);
  for (const row of following) {
    if (sharedStem.test(row.text)) {
      flags.add('shared-stem');
      separated = true;
      continue;
    }
    if (isolatedLabel.test(row.text)) continue;
    if (separated || row.right > lane.right || row.bottom > limit ||
        row.y - last.bottom > maxGap || Math.abs(row.x - head.x) > .14) {
      flags.add('partial');
      separated = true;
      continue;
    }
    selected.push(row);
    last = row;
  }
  const area = bounds(selected);
  const shapes = nontext.filter((shape) => shape.y < limit - .009 && shape.bottom > head.y - .035 &&
    shape.x < lane.right && shape.right > lane.left);
  if (head.right > lane.right || area.x <= .012 || area.y <= .014 || area.bottom >= .981 ||
      area.right >= .985 || area.bottom - area.y > .42 ||
      [...(anchor.body + selected.slice(1).map((row) => row.text).join('')).matchAll(/[\p{L}\p{N}]/gu)].length < 3 ||
      /(?:\bcontinued\b|[-‐–,])\s*$/iu.test(last.text)) flags.add('partial');
  if (shared || selected.some((row) => priorContext.test(row.text))) flags.add('shared-stem');
  const expectedFigure = selected.some((row) => refersToDiagram(row.text) || figureWords.test(row.text));
  if (expectedFigure) flags.add('figure-question');
  if (expectedFigure || shapes.length) {
    flags.add('nearby-figure');
  }
  const confidences = selected.flatMap(({ words }) => words.map(({ confidence }) => confidence).filter((value) => value !== null));
  const confidence = confidences.length
    ? Math.round(confidences.reduce((sum, value) => sum + value, 0) / confidences.length) : null;
  const weakWords = confidences.filter((value) => value < 60).length;
  if (pageConfidence === null || pageConfidence < 72 || confidence === null || confidence < 75 ||
      (head.words[0]?.confidence ?? 0) < 70 || weakWords > confidences.length * .20) flags.add('low-confidence');

  // Attach a single sizeable below-text figure only inside one question's numbered band.
  // The crop still requires explicit review; neighbouring/shared graphics remain manual.
  const eligibleShape = next && expectedFigure && !flags.has('shared-stem')
    ? shapes.filter((shape) => shape.y > area.bottom + .01 && shape.bottom < limit - .055 &&
      shape.x > lane.left + .04 && shape.right < lane.right - .04 &&
      shape.right - shape.x >= .10 && shape.bottom - shape.y >= .075)
    : [];
  const attached = eligibleShape.length === 1 ? eligibleShape[0] : null;
  // Thin strokes can vanish in the layout thumbnail. A consecutive single-column
  // band with an explicit “below” cue can still be offered as a review candidate.
  const figureBand = !attached && stableColumn && next && !flags.has('shared-stem')
    && Number(next.number) === Number(anchor.number) + 1
    && limit - area.bottom > .16 && limit - head.y < .74
    && selected.some((row) => figureBelow.test(row.text));
  if (expectedFigure && !attached && !figureBand) flags.add('figure-check-crop');
  const x = unit(Math.max(lane.left, Math.min(area.x - .017, attached ? attached.x - .08 : figureBand ? lane.left + .015 : 1)));
  const y = unit(area.y - .013);
  const right = unit(Math.min(lane.right, Math.max(area.right + .017, attached ? attached.right + .08 : figureBand ? lane.right - .015 : 0)));
  const figureBottom = attached ? attached.bottom + .055 : figureBand ? limit - .022 : 0;
  const bottom = unit(Math.max(y, Math.min(limit - (next ? .006 : 0), Math.max(area.bottom + .015, figureBottom))));
  const crop = { x, y, width: right - x, height: bottom - y };
  const band = { left: lane.left, right: lane.right, top: y, bottom: limit };
  return { number: anchor.number, crop, anchor: { x: head.x, y: head.y }, band, confidence, flags: [...flags] };
}

export function worksheetLayout({ tsv, confidence, width, height, ink } = {}) {
  if (typeof tsv !== 'string' || !tsv.trim() || !Number.isInteger(width) || !Number.isInteger(height) || width < 12 || height < 12) {
    return worksheetIssue('unreadable');
  }
  if (tsv.length > MAX_TSV_BYTES) return worksheetIssue('too-complex');
  const layout = readRows(tsv, width, height);
  if (!layout) return worksheetIssue('too-complex');
  const rows = layout.rows.sort((a, b) => a.y - b.y || a.x - b.x);
  let anchors = rows.map((row) => ({ row, ...numberOf(row.text) })).filter(({ number }) => number);
  const weak = anchors.length === 0;
  if (weak) anchors = rows.map((row) => ({ row, ...numberOf(row.text, true) })).filter(({ number }) => number);
  if (anchors.length < (weak ? 2 : 1)) return worksheetIssue('unreadable');
  if (anchors.length > MAX_CANDIDATES) return worksheetIssue('too-complex');

  const heightSamples = rows.map((row) => row.bottom - row.y).sort((a, b) => a - b);
  const lineHeight = heightSamples[Math.floor(heightSamples.length / 2)];
  if (!weak && anchors.length < MAX_CANDIDATES) {
    anchors.push(...provisionalAnchors(rows, anchors, lineHeight).slice(0, MAX_CANDIDATES - anchors.length));
  }
  const lanes = readingLanes(anchors);
  if (lanes.length > 3) return worksheetIssue('too-complex');
  const overlappingStarts = lanes.some(({ anchors }) => anchors.some((anchor, index) =>
    index > 0 && anchor.row.y - anchors[index - 1].row.y < lineHeight * 1.12));
  if (overlappingStarts && lanes.length === 1) return worksheetIssue('ambiguous-order');
  const layoutFlags = new Set();
  if (lanes.length > 1) layoutFlags.add('columns');
  if (weak || overlappingStarts || lanes.some(({ anchors }) => anchors.some((anchor, index) =>
    index > 0 && (Number(anchor.number) !== Number(anchors[index - 1].number) + 1 ||
      Math.abs(anchor.row.x - anchors[index - 1].row.x) > .055)))) layoutFlags.add('ambiguous-order');
  const shared = rows.some((row) => sharedStem.test(row.text) ||
    (row.bottom < Math.min(...anchors.map(anchor => anchor.row.y)) && precedingContext.test(row.text)));
  const detectedShapes = [...layout.nontext, ...unrecognizedInk(ink, rows)];
  const numberedRows = new Set(anchors.map(({ row }) => row));
  const candidates = lanes.flatMap((lane) => lane.anchors.map((anchor, index) =>
    candidateFor(anchor, lane.anchors[index + 1], lane, rows, detectedShapes,
      validConfidence(confidence), lineHeight, numberedRows, shared, lanes.length === 1 && !layoutFlags.has('ambiguous-order'))))
    .filter(({ crop }) => crop.width * width >= 12 && crop.height * height >= 12)
    .map((candidate, index) => ({
      id: 'q-' + (index + 1),
      ...candidate,
      flags: [...new Set([...layoutFlags, ...candidate.flags])],
    }));
  if (!candidates.length) return worksheetIssue('unreadable');
  const flags = [...new Set(candidates.flatMap((candidate) => candidate.flags))];
  const ranked = candidates.map(({ id, crop }) => ({
    id,
    centerY: Math.abs(crop.y + crop.height / 2 - .5),
    centerX: Math.abs(crop.x + crop.width / 2 - .5),
  })).sort((a, b) => (a.centerY + a.centerX * .25) - (b.centerY + b.centerX * .25));
  const [nearest, runnerUp] = ranked;
  const suggestedId = flags.length === 0 && nearest.centerY <= .21 &&
    nearest.centerX <= .26 && (!runnerUp || runnerUp.centerY - nearest.centerY >= .065)
    ? nearest.id : null;
  return { status: 'candidates', candidates, suggestedId, flags };
}


