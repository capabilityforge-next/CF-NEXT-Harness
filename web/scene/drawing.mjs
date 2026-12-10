const svgNamespace = 'http://www.w3.org/2000/svg';
const numberFormat = new Intl.NumberFormat('en', { useGrouping: false, maximumSignificantDigits: 7 });

export function showNumber(value) {
  const clean = value === 0 ? 0 : value;
  const text = clean !== 0 && Math.abs(clean) < 0.00001 ? clean.toExponential(3) : numberFormat.format(clean);
  return text.replaceAll('-', '−');
}

export function element(document, tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function svgElement(document, tag, attributes = {}) {
  const node = document.createElementNS(svgNamespace, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  return node;
}

export function createDataTable(document, label, headers = []) {
  const details = element(document, 'details', 'ed-scene__data');
  const summary = element(document, 'summary');
  details.append(summary);
  const table = element(document, 'table', 'ed-scene__table');
  const head = table.createTHead().insertRow();
  const body = table.createTBody();
  details.append(table);

  function columns(values) {
    head.replaceChildren(...values.map((value) => {
      const cell = element(document, 'th', null, value);
      cell.scope = 'col';
      return cell;
    }));
  }

  function rows(values) {
    body.replaceChildren(...values.map(([first, ...rest]) => {
      const row = element(document, 'tr');
      const heading = element(document, 'th', null, first);
      heading.scope = 'row';
      row.append(heading, ...rest.map((value) => element(document, 'td', null, value)));
      return row;
    }));
  }

  function current(values) {
    const row = table.tFoot?.rows[0] ?? table.createTFoot().insertRow();
    if (row.cells.length !== values.length) {
      const heading = element(document, 'th');
      heading.scope = 'row';
      row.replaceChildren(heading, ...values.slice(1).map(() => element(document, 'td')));
    }
    values.forEach((value, index) => { row.cells[index].textContent = value; });
  }

  function setLabel(value) {
    summary.textContent = value;
    table.setAttribute('aria-label', value);
  }

  setLabel(label);
  columns(headers);
  return { details, columns, rows, current, setLabel };
}

const plot = { left: 43, right: 322, top: 24, bottom: 157 };
const ticks = 6;

function setLine(node, x1, y1, x2, y2) {
  node.setAttribute('x1', x1);
  node.setAttribute('y1', y1);
  node.setAttribute('x2', x2);
  node.setAttribute('y2', y2);
}

function niceStep(value) {
  const power = 10 ** Math.floor(Math.log10(value));
  const unit = [1, 2, 2.5, 5, 10].find((step) => step * power >= value);
  return (unit ?? 10) * power;
}

function intervalTicks(low, high, maxLabels) {
  const step = niceStep((high - low) / maxLabels);
  const first = Math.ceil(low / step);
  const last = Math.floor(high / step);
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, index) => (first + index) * step);
}

export function coordinateDrawing(document, isMotion) {
  const svg = svgElement(document, 'svg', { viewBox: '0 0 340 194', 'aria-hidden': 'true', class: 'ed-scene__graph' });
  const background = svgElement(document, 'rect', {
    x: plot.left, y: plot.top, width: plot.right - plot.left, height: plot.bottom - plot.top, class: 'ed-scene__plot',
  });
  const xGrid = [];
  const yGrid = [];
  const xLabels = [];
  const yLabels = [];
  svg.append(background);
  for (let index = 0; index <= ticks; index += 1) {
    xGrid.push(svgElement(document, 'line', { class: 'ed-scene__grid' }));
    yGrid.push(svgElement(document, 'line', { class: 'ed-scene__grid' }));
    xLabels.push(svgElement(document, 'text', { 'text-anchor': 'middle', y: plot.bottom + 13 }));
    yLabels.push(svgElement(document, 'text', { 'text-anchor': 'end', 'dominant-baseline': 'middle', x: plot.left - 6 }));
  }
  const xAxis = svgElement(document, 'line', { class: 'ed-scene__axis' });
  const yAxis = svgElement(document, 'line', { class: 'ed-scene__axis' });
  const xTitle = svgElement(document, 'text', { 'text-anchor': 'end', class: 'ed-scene__axis-title', x: plot.right, y: 188 });
  const yTitle = svgElement(document, 'text', { class: 'ed-scene__axis-title', x: plot.left, y: 15 });
  const reference = svgElement(document, 'line', { class: 'ed-scene__reference' });
  const series = svgElement(document, 'line', { class: 'ed-scene__series' });
  const guide = svgElement(document, 'line', { class: 'ed-scene__guide' });
  const dot = svgElement(document, 'circle', { class: 'ed-scene__dot', r: 4 });
  const pointerArea = svgElement(document, 'rect', {
    x: plot.left, y: plot.top, width: plot.right - plot.left, height: plot.bottom - plot.top, class: 'ed-scene__drag',
  });
  svg.append(...xGrid, ...yGrid, xAxis, yAxis, ...xLabels, ...yLabels, xTitle, yTitle, reference, series, guide, dot, pointerArea);

  let xMin = isMotion ? 0 : -6;
  let xMax = isMotion ? 1.2 : 6;
  let yMax = 0;
  let yMin = 0;
  const px = (value) => plot.left + (value - xMin) / (xMax - xMin) * (plot.right - plot.left);
  const py = (value) => plot.top + (yMax - value) / (yMax - yMin) * (plot.bottom - plot.top);

  return {
    svg,
    pointerArea,
    setAxisTitles(x, y) {
      xTitle.textContent = x;
      yTitle.textContent = y;
    },
    setSeries({ xEnd, at, referenceAt, quantityLimit, interval }) {
      if (isMotion && xEnd > xMax) xMax = 6 * niceStep(xEnd / 6);
      if (!isMotion) {
        xMin = quantityLimit ? 0 : -6;
        xMax = quantityLimit ?? 6;
      }
      const pad = interval && ((interval.high - interval.low) / 6 || 0.5);
      if (interval) {
        xMin = interval.low - pad;
        xMax = interval.high + pad;
      }
      const start = interval?.low ?? xMin;
      const end = interval?.high ?? (isMotion ? xEnd : xMax);
      const endpoints = [at(start), at(end)];
      if (referenceAt) endpoints.push(referenceAt(start), referenceAt(end));
      if (interval) {
        const low = Math.min(...endpoints);
        const high = Math.max(...endpoints);
        const padY = (high - low) / 5 || Math.max(0.5, Math.abs(low) / 12);
        yMin = low - padY;
        yMax = high + padY;
      } else {
        const extent = Math.max(...endpoints.map(Math.abs), 3);
        if (extent > yMax) yMax = 3 * niceStep(extent / 3);
        yMin = quantityLimit ? 0 : -yMax;
      }
      const stepX = interval ? intervalTicks(xMin, xMax, 4) : null;
      const stepY = interval ? intervalTicks(yMin, yMax, 5).reverse() : null;
      const regularX = !stepX || new Set(stepX.map(showNumber)).size === stepX.length;
      const regularY = !stepY || new Set(stepY.map(showNumber)).size === stepY.length;
      for (let index = 0; index <= ticks; index += 1) {
        const x = stepX ? stepX[index] : xMin + index * (xMax - xMin) / ticks;
        const y = stepY ? stepY[index] : yMax - index * (yMax - yMin) / ticks;
        xGrid[index].toggleAttribute('hidden', x === undefined);
        yGrid[index].toggleAttribute('hidden', y === undefined);
        xLabels[index].toggleAttribute('hidden', !regularX || x === undefined);
        yLabels[index].toggleAttribute('hidden', !regularY || y === undefined);
        if (x !== undefined) {
          const xx = px(x);
          setLine(xGrid[index], xx, plot.top, xx, plot.bottom);
          xLabels[index].setAttribute('x', xx);
          xLabels[index].textContent = showNumber(x);
        }
        if (y !== undefined) {
          const yy = py(y);
          setLine(yGrid[index], plot.left, yy, plot.right, yy);
          yLabels[index].setAttribute('y', yy);
          yLabels[index].textContent = showNumber(y);
        }
      }
      setLine(xAxis, plot.left, py(0), plot.right, py(0));
      setLine(yAxis, px(0), plot.top, px(0), plot.bottom);
      xAxis.toggleAttribute('hidden', yMin > 0 || yMax < 0);
      yAxis.toggleAttribute('hidden', xMin > 0 || xMax < 0);
      setLine(series, px(start), py(at(start)), px(end), py(at(end)));
      reference.toggleAttribute('hidden', !referenceAt);
      if (referenceAt) setLine(reference, px(start), py(referenceAt(start)), px(end), py(referenceAt(end)));
      for (const interaction of [guide, dot, pointerArea]) interaction.toggleAttribute('hidden', Boolean(interval));
    },
    point: (x, y) => [px(x), py(y)],
    mark(x, y) {
      const xx = px(x);
      const yy = py(y);
      setLine(guide, xx, plot.bottom, xx, yy);
      dot.setAttribute('cx', xx);
      dot.setAttribute('cy', yy);
    },
    xFromPointer(event) {
      const matrix = svg.getScreenCTM();
      if (!matrix) return NaN;
      const point = svg.createSVGPoint();
      point.x = event.clientX;
      point.y = event.clientY;
      const x = point.matrixTransform(matrix.inverse()).x;
      return xMin + (x - plot.left) / (plot.right - plot.left) * (xMax - xMin);
    },
  };
}
