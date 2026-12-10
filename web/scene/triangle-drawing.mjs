import { element, svgElement } from './drawing.mjs';
import { geometryCopy, triangleNumber, triangleValues } from '../i18n/geometry.mjs';

export function makeTriangleDrawing(document, maxima) {
  const node = svgElement(document, 'svg', {
    viewBox: '0 0 328 196', class: 'ed-triangle ed-steps__plot', 'aria-hidden': 'true',
  });
  const make = (tag, role) => {
    const shape = svgElement(document, tag, { class: 'ed-triangle__' + role });
    node.append(shape);
    return shape;
  };
  const ghost = make('polyline', 'previous');
  const outline = make('polyline', 'outline');
  const legA = make('line', 'leg');
  const legB = make('line', 'leg');
  const square = make('path', 'square');
  const labels = [0, 1, 2].map(() => make('text', 'point'));
  const values = [0, 1, 2].map(() => make('text', 'length'));
  const line = (target, from, to) => {
    ['x1', 'y1', 'x2', 'y2'].forEach((key, index) => target.setAttribute(key, [...from, ...to][index]));
  };
  const text = (target, [x, y], value, align = 'start') => {
    target.setAttribute('x', x);
    target.setAttribute('y', y);
    target.setAttribute('text-anchor', align);
    target.textContent = value;
  };
  const position = ([a, b]) => {
    const scale = Math.min(104 / maxima[0], 204 / maxima[1]);
    const left = 72, bottom = 148;
    // Maintain leg proportion while leaving room for vertex and edge labels.
    return [[left, bottom - a * scale], [left, bottom], [left + b * scale, bottom]];
  };
  const trace = ([a, b, c]) => [a, b, c, a].map((p) => p.join(',')).join(' ');
  return {
    node,
    setMaxima(next) { maxima = next; },
    draw(scene, { stage = 'all', before, intermediate = false } = {}) {
      const [a, b, c] = position(scene.legs);
      outline.setAttribute('points', trace([a, b, c]));
      ghost.toggleAttribute('hidden', !before);
      if (before) ghost.setAttribute('points', trace(position(before.legs)));
      line(legA, a, b);
      line(legB, b, c);
      const changed = (index) => before?.legs[index] !== scene.legs[index];
      legA.toggleAttribute('hidden', !(stage === 'stepSquares' || stage === 'stepChanged' && changed(0)));
      legB.toggleAttribute('hidden', !(stage === 'stepSquares' || stage === 'stepChanged' && changed(1)));
      const size = Math.min(14, (b[1] - a[1]) * .33, (c[0] - b[0]) * .33);
      square.setAttribute('d', `M${b[0]},${b[1] - size} h${size} v${size}`);
      square.toggleAttribute('data-active', stage === 'stepAngle');
      text(labels[0], [a[0] - 6, a[1] - 7], scene.points[0], 'end');
      text(labels[1], [b[0] - 7, b[1] + 15], scene.points[1], 'end');
      text(labels[2], [c[0] + 7, c[1] + 15], scene.points[2]);
      const v = triangleValues(scene);
      const approx = (n, index) => intermediate && changed(index) ? '≈' + Number(n.toFixed(2)) : triangleNumber(n);
      text(values[0], [b[0] - 11, (a[1] + b[1]) / 2 + 4], approx(scene.legs[0], 0), 'end');
      text(values[1], [(b[0] + c[0]) / 2, b[1] + 31], approx(scene.legs[1], 1), 'middle');
      text(values[2], [(a[0] + c[0]) / 2 + 12, (a[1] + c[1]) / 2 - 11],
        ['all', 'stepRoot'].includes(stage) ? v.shown.replace(/^= /u, '') : '?');
      node.dataset.right = v.right;
    },
  };
}

export function triangleView(root, _commit, _translate, locale) {
  const { ownerDocument: document } = root;
  const description = element(document, 'p', 'ed-scene__details');
  const figure = element(document, 'div', 'ed-triangle-live');
  const values = element(document, 'p', 'ed-triangle-live__readout');
  root.append(figure, values, description);
  let scene, drawing, maximums;
  function render() {
    if (!scene) return;
    const { unit, right, a, b, hyp, sides, shown } = triangleValues(scene);
    drawing.draw(scene);
    values.textContent = `${sides[0]} = ${a}${unit} · ${sides[1]} = ${b}${unit} · ${hyp} ${shown}${unit}`;
    description.textContent = geometryCopy('figure', locale(), { right });
  }
  return {
    update(next) {
      scene = next;
      if (!drawing) {
        maximums = next.legs;
        drawing = makeTriangleDrawing(document, maximums);
        figure.append(drawing.node);
      } else if (next.legs.some((length, i) => length > maximums[i])) {
        maximums = next.legs.map((length, i) => Math.max(length, maximums[i]));
        drawing.setMaxima(maximums);
      }
      render();
    },
    refreshLocale: render,
  };
}
