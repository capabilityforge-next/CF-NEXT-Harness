// Conservative detector for a single, near-axis-aligned printed triangle with a square marker.
// Pixel lengths locate evidence only. Lengths used in the lesson are read from printed labels.
function componentsOf({ width, height, data }) {
  const total = width * height;
  if (width < 64 || height < 64 || total > 800_000 || data.length !== total * 4) return null;
  const labels = new Int32Array(total);
  for (let i = 0; i < total; i += 1) {
    const p = i * 4;
    if (data[p + 3] > 100 && data[p] * 3 + data[p + 1] * 6 + data[p + 2] < 1500) labels[i] = -1;
  }
  const queue = new Int32Array(total);
  const components = [];
  for (let seed = 0; seed < total; seed += 1) {
    if (labels[seed] !== -1) continue;
    const id = components.length + 1;
    if (id > 1800) return null;
    let left = width, right = 0, top = height, bottom = 0, tail = 1;
    labels[seed] = id;
    queue[0] = seed;
    for (let head = 0; head < tail; head += 1) {
      const i = queue[head], x = i % width, y = Math.floor(i / width);
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (x + dx < 0 || x + dx >= width || y + dy < 0 || y + dy >= height) continue;
          const next = i + dx + dy * width;
          if (labels[next] !== -1) continue;
          labels[next] = id;
          queue[tail++] = next;
        }
      }
    }
    components.push({ id, left, top, right, bottom, pixels: tail });
  }
  return { labels, components };
}

function inkAt(labels, width, height, id, x, y, radius) {
  const cx = Math.round(x), cy = Math.round(y);
  for (let row = Math.max(0, cy - radius); row <= Math.min(height - 1, cy + radius); row += 1) {
    for (let col = Math.max(0, cx - radius); col <= Math.min(width - 1, cx + radius); col += 1) {
      if (labels[row * width + col] === id) return true;
    }
  }
  return false;
}

function stroke(near, a, b, radius) {
  let hits = 0;
  for (let i = 1; i <= 24; i += 1) {
    const part = i / 25;
    if (near(a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part, radius)) hits += 1;
  }
  return hits / 24;
}

function outline(box, near) {
  const { left, right, top, bottom } = box;
  const span = Math.min(right - left, bottom - top);
  const tolerance = Math.max(2, Math.round(span * .026));
  for (const [x, otherX] of [[left, right], [right, left]]) {
    for (const [y, otherY] of [[top, bottom], [bottom, top]]) {
      const corner = [x, y], vertical = [x, otherY], horizontal = [otherX, y];
      if (stroke(near, corner, vertical, tolerance) < .84 || stroke(near, corner, horizontal, tolerance) < .84
          || stroke(near, vertical, horizontal, tolerance) < .84) continue;
      return { points: [vertical, corner, horizontal], signX: Math.sign(otherX - x), signY: Math.sign(otherY - y), span };
    }
  }
  return null;
}

function squareMark({ points, signX, signY, span }, near) {
  const [x, y] = points[1];
  const radius = Math.max(1, Math.min(3, Math.round(span * .009)));
  const at = (a, b) => [x + signX * a, y + signY * b];
  // Exclude the vertex strokes themselves. Look for both interior parallel edges of a square.
  for (let d = Math.max(8, Math.round(span * .046)); d <= span * .23; d += 1) {
    const middle = at(d, d);
    // A printed square encloses a light interior. Near a bold vertex, the
    // contours can fill both candidate arms, but they fill this gap as well.
    const interiorClear = [.50, .68].every(part => !near(...at(d * part, d * part), radius));
    if (!interiorClear || stroke(near, at(d, d * .45), middle, radius) < .85 ||
        stroke(near, at(d * .45, d), middle, radius) < .85) continue;
    const start = at(0, 0);
    return { left: Math.min(start[0], middle[0]), right: Math.max(start[0], middle[0]),
      top: Math.min(start[1], middle[1]), bottom: Math.max(start[1], middle[1]) };
  }
  return null;
}

function bounds(items) {
  if (!items.length) return null;
  return {
    left: Math.min(...items.map((p) => p.left)), right: Math.max(...items.map((p) => p.right)),
    top: Math.min(...items.map((p) => p.top)), bottom: Math.max(...items.map((p) => p.bottom)),
  };
}
const center = ({ left, right, top, bottom }) => [(left + right) / 2, (top + bottom) / 2];
const glyphHeight = (box) => box.bottom - box.top + 1;
const nearest = (items, distance) => items.reduce((best, item) =>
  !best || distance(item) < distance(best) ? item : best, null);

function faintSeparator({ width, data }, letters, bodyHeight, baseline) {
  const sorted = [...letters].sort((a, b) => a.left - b.left);
  return sorted.slice(1).some((letter, index) => {
    // Ignore the antialiased edge of the adjacent, already detected characters.
    const left = sorted[index].right + 2;
    const right = letter.left - 1;
    if (right - left < 2 || right - left > bodyHeight * .55) return false;
    let dots = 0;
    for (let y = Math.max(0, baseline - Math.round(bodyHeight * .29)); y <= baseline; y++) {
      for (let x = left; x < right; x++) {
        const pixel = 4 * (y * width + x);
        const light = data[pixel] * 3 + data[pixel + 1] * 6 + data[pixel + 2];
        if (light >= 1500 && light <= 2250 && ++dots >= 2) return true;
      }
    }
    return false;
  });
}

function estimateLabels({ span, points, signX, signY }, all, outlineId, image) {
  const glyphs = all.filter((item) => item.id !== outlineId && item.pixels > 5 &&
    glyphHeight(item) >= 4 && glyphHeight(item) <= span * .18 && item.right - item.left < span * .24);
  const pointsBoxes = points.map(([x, y]) => {
    const distance = (item) => {
      const [cx, cy] = center(item);
      return Math.hypot(cx - x, cy - y);
    };
    const box = nearest(glyphs, distance);
    return box && distance(box) <= span * .263 ? bounds([box]) : null;
  });
  const [upper, rightAt, other] = points;
  const legBoxes = [0, 1].map((axis) => {
    const normal = axis === 0 ? 0 : 1;
    const along = 1 - normal;
    const end = axis === 0 ? upper : other;
    const sign = axis === 0 ? signX : signY;
    const mid = (end[along] + rightAt[along]) / 2;
    const distanceFromLeg = item => (rightAt[normal] - center(item)[normal]) * sign;
    const nearMidpoint = (item, reach) => {
      const pos = center(item);
      const outside = distanceFromLeg(item);
      return outside > 3 && outside < span * reach && Math.abs(pos[along] - mid) < Math.abs(end[along] - rightAt[along]) * .26;
    };
    const distance = (item) => {
      const pos = center(item);
      return Math.hypot(pos[along] - mid, (pos[normal] - rightAt[normal]) * .52);
    };
    const seed = nearest(glyphs.filter(item => nearMidpoint(item, .55)), distance);
    if (!seed) return null;
    // Join neighbouring digits or unit glyphs on the same printed baseline.
    // A label's leading digits can be farther out than its nearest character.
    const eligible = glyphs.filter(item => nearMidpoint(item, .9));
    const chosen = new Set([seed]);
    const height = glyphHeight(seed);
    for (let pass = 0; pass < 4; pass += 1) {
      const line = bounds([...chosen]);
      for (const item of eligible) {
        const gap = Math.max(item.left - line.right, line.left - item.right, 0);
        if (Math.abs(item.bottom - seed.bottom) <= height * .38 && gap <= height * 1.15 &&
            glyphHeight(item) >= height * .45 && glyphHeight(item) <= height * 1.58) chosen.add(item);
      }
    }
    const letters = [...chosen];
    const body = bounds(letters);
    const bodyHeight = Math.max(...letters.map(glyphHeight));
    if (body.right - body.left > bodyHeight * 13) return null;
    const baseline = Math.max(...letters.map(item => item.bottom));
    // Keep small ink close to the baseline between digits (or as a leading dot).
    // It is a cue for review, never a source for a guessed decimal position.
    const separators = all.filter(item => item.id !== outlineId && !chosen.has(item) && item.pixels >= 2 &&
      glyphHeight(item) <= bodyHeight * .44 && item.right - item.left + 1 <= bodyHeight * .38 &&
      item.left >= body.left - bodyHeight * .48 && item.right < body.right &&
      Math.abs(item.bottom - baseline) <= bodyHeight * .30 &&
      letters.every(letter => item.right < letter.left || item.left > letter.right));
    return {
      ...bounds([...letters, ...separators]),
      separatorInk: separators.length > 0 || faintSeparator(image, letters, bodyHeight, baseline),
    };
  });
  return { pointBoxes: pointsBoxes, legBoxes };
}

// Locate three selectable corners for manual review, including mildly tilted print.
// This does not look for a right angle or authorize any measurements.
function guideCorners(box, labels, width, near) {
  function walk(visit) {
    for (let y = box.top; y <= box.bottom; y++) {
      for (let x = box.left; x <= box.right; x++) {
        if (labels[y * width + x] === box.id) visit(x, y);
      }
    }
  }
  function farthest(score) {
    let best = [], maximum = -Infinity;
    walk((x, y) => {
      const value = score(x, y);
      if (value > maximum) { best = [x, y]; maximum = value; }
    });
    return best;
  }
  const awayFrom = ([px, py]) => (x, y) => (x - px) ** 2 + (y - py) ** 2;
  const seed = farthest(awayFrom(center(box)));
  const b = farthest(awayFrom(seed));
  const a = farthest(awayFrom(b));
  const line = (x, y) => Math.abs((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]));
  const c = farthest(line);
  const span = Math.min(box.right - box.left, box.bottom - box.top);
  const tolerance = Math.max(2, Math.round(span * .027));
  const sides = [[a, b], [b, c], [c, a]];
  if (line(...c) <= Math.hypot(b[0] - a[0], b[1] - a[1]) * span * .25 ||
      sides.some(([from, to]) => stroke(near, from, to, tolerance) < .88)) return null;

  // Require the connected figure ink to mostly follow these three sides.
  const distanceChecks = sides.map(([[x1, y1], [x2, y2]]) => {
    const dx = x2 - x1, dy = y2 - y1, squared = dx ** 2 + dy ** 2;
    return (x, y) => {
      const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / squared));
      return (x - x1 - t * dx) ** 2 + (y - y1 - t * dy) ** 2 <= (tolerance * 1.6) ** 2;
    };
  });
  let edgeInk = 0;
  walk((x, y) => { if (distanceChecks.some((close) => close(x, y))) edgeInk++; });
  return edgeInk >= box.pixels * .86 ? [a, b, c].sort(([ax, ay], [bx, by]) => ax - bx || ay - by) : null;
}

function mainAxisStroke(box, isInk, vertical) {
  const [from, to, low, high] = vertical
    ? [box.left, box.right, box.top, box.bottom] : [box.top, box.bottom, box.left, box.right];
  let best = null;
  const strokes = [];
  for (let axis = from; axis <= to; axis++) {
    let start = low;
    for (let used = low; used <= high + 1; used++) {
      const ink = used <= high && (vertical ? isInk(axis, used) : isInk(used, axis));
      if (ink) continue;
      const seen = used - start;
      if (seen >= (high - low + 1) * .78) {
        const run = { axis, start, end: used - 1, seen };
        strokes.push(run);
        if (!best || seen > best.seen) best = run;
      }
      start = used + 1;
    }
  }
  if (!best) return null;
  const rail = strokes.filter(({ axis }) => Math.abs(axis - best.axis) <= Math.max(3, Math.round(best.seen * .025)));
  return rail[Math.floor(rail.length / 2)];
}

function axisGuide(box, labels, width, near) {
  const isInk = (x, y) => labels[y * width + x] === box.id;
  const vertical = mainAxisStroke(box, isInk, true);
  const horizontal = mainAxisStroke(box, isInk, false);
  if (!vertical || !horizontal) return null;
  const corner = [vertical.axis, horizontal.axis];
  const far = (leg, value) => Math.abs(value - leg.start) > Math.abs(value - leg.end) ? leg.start : leg.end;
  const ends = [[vertical.axis, far(vertical, horizontal.axis)], [far(horizontal, vertical.axis), horizontal.axis]];
  const nearEnd = (leg, value) => Math.min(Math.abs(value - leg.start), Math.abs(value - leg.end));
  const tolerance = Math.max(2, Math.round(Math.min(vertical.seen, horizontal.seen) * .025));
  if (nearEnd(vertical, horizontal.axis) > tolerance || nearEnd(horizontal, vertical.axis) > tolerance ||
      !ends.every(end => stroke(near, corner, end, tolerance) >= .92) ||
      stroke(near, ends[0], ends[1], tolerance) < .92) return null;
  return [ends[0], corner, ends[1]];
}

export function locateTriangleInk(image) {
  const { width, height } = image;
  const found = componentsOf(image);
  if (!found) return { status: 'unreadable' };
  const large = found.components.filter(({ left, right, top, bottom, pixels }) =>
    right - left >= width * .18 && bottom - top >= height * .20 && pixels >= 75);
  if (large.some(({ left, right, top, bottom }) =>
    left <= 3 || top <= 3 || right >= width - 4 || bottom >= height - 4)) return { status: 'clipped' };
  if (large.length > 1) return { status: 'multiple' };
  if (!large.length) return { status: 'absent' };
  const box = large[0];
  const near = (x, y, radius) => inkAt(found.labels, width, height, box.id, x, y, radius);
  const geometry = outline(box, near);
  const vertices = guideCorners(box, found.labels, width, near);
  if (!geometry) {
    // A touching glyph can skew the bounding box. Give the review form a
    // placement guide only. This path supplies neither a mark nor readings.
    return { status: 'outline', outline: bounds([box]), vertices: vertices ?? axisGuide(box, found.labels, width, near) };
  }
  const mark = squareMark(geometry, near);
  const glyphs = estimateLabels(geometry, found.components, box.id, image);
  return { status: mark ? 'marked' : 'no-mark', outline: bounds([box]), vertices, mark, ...glyphs };
}
