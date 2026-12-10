import { getLocale, t } from '../i18n/index.mjs';
import { triangleView } from './triangle-drawing.mjs';
import { patchScene, validateScene } from './schema.mjs';
import { coordinateDrawing, createDataTable, element, showNumber, svgElement } from './drawing.mjs';
import { intervalLabel, intervalOutput } from './interval-values.mjs';
import { drawTimeline } from './timeline.mjs';

export { patchScene, validateScene };

function equation(m, b) {
  if (!m) return `y = ${showNumber(b)}`;
  const term = m === 1 ? 'x' : m === -1 ? '−x' : `${showNumber(m)}x`;
  if (!b) return `y = ${term}`;
  return `y = ${term} ${b > 0 ? '+' : '−'} ${showNumber(Math.abs(b))}`;
}

function positionModel(scene) {
  if (scene.kind === 'motion') {
    return {
      min: 0, max: scene.time, value: scene.cursor ?? scene.time, step: 0.5, label: 'scene.timeline.time',
      playForMs: scene.time ? 1000 * (scene.duration ?? Math.min(Math.max(scene.time, 0.5), 20)) : 0,
      xAt: (t) => t,
      fromX: (x) => x,
    };
  }
  if (scene.price) {
    return {
      min: 0, max: scene.price.quantityLimit, value: scene.focusX, step: 1, discrete: true,
      label: 'scene.timeline.quantity', xAt: (value) => value, fromX: (value) => value,
    };
  }
  const start = scene.startX ?? 0;
  const end = scene.endX ?? 4;
  const x = scene.focusX ?? start;
  const duration = scene.duration;
  if (duration && x >= Math.min(start, end) && x <= Math.max(start, end)) {
    return {
      min: 0, max: duration, value: (x - start) / (end - start) * duration, step: 0.5, label: 'scene.timeline.progress',
      playForMs: duration * 1000,
      xAt(t) {
        if (t === 0) return start;
        if (t === duration) return end;
        return start + (end - start) * (t / duration);
      },
      fromX: (value) => (value - start) / (end - start) * duration,
    };
  }
  return { min: -6, max: 6, value: x, step: 0.5, label: 'scene.timeline.coordinate', xAt: (value) => value, fromX: (value) => value };
}

function graphView(root, commit, translate, kind) {
  const document = root.ownerDocument;
  const isMotion = kind === 'motion';
  const caption = element(document, 'div', 'ed-scene__caption');
  const primary = element(document, 'p', 'ed-scene__equation');
  const compare = element(document, 'p', 'ed-scene__compare');
  caption.append(primary, compare);
  const graph = element(document, 'figure', 'ed-scene__figure');
  const drawing = coordinateDrawing(document, isMotion);
  graph.append(drawing.svg);
  const readout = element(document, 'output', 'ed-scene__readout');
  readout.setAttribute('aria-live', 'off');
  const data = createDataTable(document, translate('scene.readings'));
  root.append(caption, graph, readout);

  let scene;
  let model;
  let at;
  let referenceAt;
  function row(x, current = false) {
    const coordinate = showNumber(x);
    const label = current ? translate('scene.current', { coordinate }) : coordinate;
    if (isMotion) {
      const displacement = scene.velocity * x;
      return [label, showNumber(at(x)), showNumber(displacement), showNumber(Math.abs(displacement))];
    }
    const values = [label, (scene.price?.currency ?? '') + showNumber(at(x))];
    if (referenceAt) values.push(showNumber(referenceAt(x)));
    return values;
  }

  const timeline = drawTimeline(root, {
    translate,
    render(position) {
      const x = model.xAt(position);
      const y = at(x);
      const metrics = [];
      drawing.mark(x, y);
      if (isMotion) {
        metrics.push(
          `${showNumber(x)} s`,
          translate('scene.position', { value: showNumber(y) }),
          translate('scene.displacement', { value: showNumber(scene.velocity * x) }),
          translate('scene.distance', { value: showNumber(Math.abs(scene.velocity * x)) }),
        );
      } else if (scene.price) {
        metrics.push(
          translate('scene.quantityValue', { value: showNumber(x) }),
          translate('scene.costValue', { currency: scene.price.currency, value: showNumber(y) }),
        );
      } else {
        if (model.playForMs) metrics.push(`${showNumber(position)} s`);
        metrics.push(`x = ${showNumber(x)}`, `y = ${showNumber(y)}`);
        if (referenceAt) metrics.push(translate('scene.referenceValue', { value: showNumber(referenceAt(x)) }));
      }
      const message = metrics.join(' · ');
      readout.textContent = message;
      data.current(row(x, true));
      return message;
    },
    commit(position) {
      const changes = isMotion ? { cursor: position } : { focusX: model.xAt(position) };
      const next = patchScene(scene, changes);
      if (next) {
        scene = next;
        commit(next, readout.textContent);
      }
    },
  });
  timeline.bindGraphPointer(drawing.pointerArea, (event) => model.fromX(drawing.xFromPointer(event)));
  root.append(data.details);

  function localize() {
    const [xAxis, yAxis] = isMotion ? ['time', 'position'] : scene.price ? ['quantity', 'cost'] : ['x', 'y'];
    const costFields = { currency: scene.price?.currency };
    drawing.setAxisTitles(translate('scene.axis.' + xAxis), translate('scene.axis.' + yAxis, costFields));
    primary.textContent = isMotion
      ? translate('scene.motionEquation', { origin: showNumber(scene.origin), velocity: showNumber(scene.velocity) })
      : scene.price ? translate('scene.priceEquation', { ...costFields, rate: showNumber(scene.m) })
      : equation(scene.m, scene.b);
    compare.hidden = !referenceAt;
    if (referenceAt) {
      compare.textContent = translate('scene.referenceLine', { equation: equation(scene.reference.m, scene.reference.b) });
    }
    data.setLabel(translate('scene.readings'));
    const columns = isMotion
      ? ['t (s)', ...['position', 'displacement', 'distance'].map((label) => translate('scene.axis.' + label))]
      : scene.price ? [translate('scene.axis.quantity'), translate('scene.axis.cost', costFields)]
      : ['x', 'y'];
    if (referenceAt) columns.push(translate('scene.referenceY'));
    data.columns(columns);
  }

  return {
    update(next) {
      scene = next;
      model = positionModel(scene);
      at = isMotion ? (t) => scene.origin + scene.velocity * t : (x) => scene.m * x + scene.b;
      referenceAt = scene.reference ? (x) => scene.reference.m * x + scene.reference.b : null;
      const quantityLimit = scene.price?.quantityLimit;
      drawing.setSeries({ xEnd: scene.time, at, referenceAt, quantityLimit });
      localize();
      const samples = isMotion
        ? [...new Set([0, scene.time / 2, scene.time])]
        : quantityLimit ? [0, quantityLimit / 2, quantityLimit]
        : model.playForMs ? [model.xAt(model.min), model.xAt(model.max / 2), model.xAt(model.max)] : [-2, 0, 2];
      data.rows(samples.map((x) => row(x)));
      timeline.configure(model);
    },
    refreshLocale() {
      localize();
      timeline.refreshLocale();
    },
    pause: timeline.pause,
    destroy: timeline.destroy,
  };
}

function intervalView(root, _commit, translate) {
  const document = root.ownerDocument;
  const drawing = coordinateDrawing(document, false);
  const figure = element(document, 'figure', 'ed-scene__figure');
  const primary = element(document, 'p', 'ed-scene__equation');
  const controls = element(document, 'div', 'ed-scene__buttons ed-scene__endpoint-buttons');
  const status = element(document, 'output', 'ed-scene__readout');
  const data = createDataTable(document, translate('scene.readings'));
  const markers = ['left', 'right'].map(side => ({
    side, button: element(document, 'button'),
    ring: svgElement(document, 'circle', { r: 9, class: 'ed-scene__endpoint-ring' }),
    dot: svgElement(document, 'circle', { r: 4.8, class: 'ed-scene__endpoint' }),
  }));
  let scene;
  let selected = 'left';
  for (const marker of markers) {
    marker.button.type = 'button';
    marker.button.dataset.endpoint = marker.side;
    marker.button.addEventListener('click', () => { selected = marker.side; renderReadout(); });
    controls.append(marker.button);
    drawing.svg.append(marker.ring, marker.dot);
  }
  figure.append(drawing.svg);
  status.setAttribute('aria-live', 'polite');
  root.append(primary, figure, controls, status, data.details);

  function endpoints() {
    return markers.map((marker, index) => {
      const x = index === 0 ? scene.low : scene.high;
      const y = intervalOutput(scene, x);
      const bounded = scene[marker.side];
      const label = scene.low === scene.high ? 'only' : marker.side;
      return { ...marker, x, y, bounded, label };
    });
  }

  function renderReadout() {
    for (const marker of markers) {
      const active = selected === marker.side;
      marker.button.setAttribute('aria-pressed', String(active));
      marker.ring.toggleAttribute('hidden', !active);
    }
    const point = endpoints().find(({ side }) => side === selected);
    status.textContent = translate('scene.interval.' + (point.bounded ? 'included' : 'excluded'),
      { x: intervalLabel(point.x), y: point.y.label });
  }

  function localize() {
    drawing.setAxisTitles(translate('scene.axis.x'), translate('scene.axis.y'));
    primary.textContent = equation(scene.m, scene.b);
    data.setLabel(translate('scene.readings'));
    data.columns(['x', 'y', translate('scene.interval.status')]);
    const rows = endpoints().filter(point => point.side === 'left' || scene.low !== scene.high);
    for (const point of rows) point.button.textContent = translate('scene.interval.' + point.label, { value: intervalLabel(point.x) });
    data.rows(rows.map(point => [intervalLabel(point.x), point.y.label,
      translate('scene.interval.' + (point.bounded ? 'closed' : 'open'))]));
    renderReadout();
  }

  return {
    update(next) {
      scene = next;
      if (scene.low === scene.high) selected = 'left';
      drawing.setSeries({ at: x => intervalOutput(scene, x).value, interval: scene });
      for (const point of endpoints()) {
        const [cx, cy] = drawing.point(point.x, point.y.value);
        for (const mark of [point.ring, point.dot]) {
          mark.setAttribute('cx', cx);
          mark.setAttribute('cy', cy);
        }
        const hide = point.side === 'right' && scene.low === scene.high;
        point.button.hidden = hide;
        point.dot.toggleAttribute('hidden', hide);
        point.dot.toggleAttribute('data-included', point.bounded);
      }
      localize();
    },
    refreshLocale: localize,
  };
}

function formulaText(formula) {
  return formula.replace(/\d/g, (digit) => '₀₁₂₃₄₅₆₇₈₉'[Number(digit)]);
}

function meter(document, tone, withZero = false) {
  const svg = svgElement(document, 'svg', {
    viewBox: '0 0 100 10', preserveAspectRatio: 'none', 'aria-hidden': 'true', class: 'ed-scene__meter',
  });
  const fill = svgElement(document, 'rect', { y: 0, height: 10, rx: 0.8, class: 'ed-scene__meter-' + tone });
  const marker = withZero ? svgElement(document, 'line', { y1: 0, y2: 10, class: 'ed-scene__meter-zero' }) : null;
  svg.append(svgElement(document, 'rect', { width: 100, height: 10, rx: 0.8, class: 'ed-scene__meter-track' }), fill);
  if (marker) svg.append(marker);
  return {
    svg,
    set(start, end) {
      fill.setAttribute('x', Math.min(start, end));
      fill.setAttribute('width', Math.abs(end - start));
      if (marker) {
        marker.setAttribute('x1', start);
        marker.setAttribute('x2', start);
      }
    },
  };
}

function meterRow(document, symbol) {
  const row = element(document, 'div', 'ed-scene__count-row');
  row.append(element(document, 'strong', 'ed-scene__count-symbol', symbol));
  const pair = element(document, 'div', 'ed-scene__count-pair');
  const tracks = ['main', 'other'].map((tone) => {
    const track = element(document, 'div', 'ed-scene__track');
    const label = element(document, 'span', 'ed-scene__track-label');
    const readout = element(document, 'span', 'ed-scene__track-value');
    const bar = meter(document, tone);
    track.append(label, bar.svg, readout);
    pair.append(track);
    return { label, readout, bar };
  });
  row.append(pair);
  return { row, tracks };
}

function balanceView(root, commit, translate) {
  const document = root.ownerDocument;
  const equationLine = element(document, 'p', 'ed-scene__equation ed-scene__reaction');
  const abstraction = element(document, 'p', 'ed-scene__assumption');
  const settings = element(document, 'fieldset', 'ed-scene__coefficients');
  const legend = element(document, 'legend');
  settings.append(legend);
  const inputs = element(document, 'div', 'ed-scene__coefficient-list');
  settings.append(inputs);
  const chart = element(document, 'div', 'ed-scene__count-chart');
  const summary = element(document, 'p', 'ed-scene__readout');
  const data = createDataTable(document, translate('scene.atomCounts'));
  root.append(equationLine, abstraction, settings, chart, summary, data.details);

  let scene;
  let formulaKey;
  let selectors = [];
  let meterKey;
  let meters = [];
  function render() {
    const { species, counts } = scene;
    const before = translate('scene.before');
    const after = translate('scene.after');
    abstraction.hidden = !scene.abstract;
    abstraction.textContent = translate('scene.atomAssumption');
    legend.textContent = translate('scene.coefficients');
    data.setLabel(translate('scene.atomCounts'));
    data.columns([translate('scene.element'), before, after]);
    function sideText(side) {
      return species.filter((item) => item.side === side).map(({ coefficient, formula }) =>
        `${coefficient === 1 ? '' : `${coefficient} `}${formulaText(formula)}`).join(' + ');
    }
    equationLine.textContent = `${sideText('reactant')} → ${sideText('product')}`;
    const nextKey = JSON.stringify(species.map(({ formula, side }) => [formula, side]));
    if (formulaKey !== nextKey) {
      selectors = species.map((_, index) => {
        const label = element(document, 'label', 'ed-scene__coefficient');
        const select = element(document, 'select');
        const options = Array.from({ length: 24 }, (_, option) => element(document, 'option', null, String(option + 1)));
        select.append(...options);
        select.addEventListener('change', () => {
          const nextSpecies = scene.species.map((item, itemIndex) => itemIndex === index
            ? { ...item, coefficient: Number(select.value) }
            : item);
          const next = patchScene(scene, { species: nextSpecies });
          if (next) {
            scene = next;
            render();
            commit(next, summary.textContent);
          }
        });
        label.append(element(document, 'span'), select);
        return select;
      });
      inputs.replaceChildren(...selectors.map((select) => select.parentNode));
      formulaKey = nextKey;
    }
    selectors.forEach((select, index) => {
      const { formula, side, coefficient } = species[index];
      const locked = scene.locked?.includes(formula) ?? false;
      select.previousElementSibling.textContent = translate(locked ? 'scene.lockedCoefficient' : 'scene.coefficient', {
        side: side === 'reactant' ? before : after, formula: formulaText(formula),
      });
      select.value = String(coefficient);
      select.disabled = locked;
    });
    const max = Math.max(...counts.map(({ reactant, product }) => Math.max(reactant, product)));
    const elements = counts.map(({ element }) => element).join(' ');
    if (meterKey !== elements) {
      meters = counts.map(({ element }) => meterRow(document, element));
      chart.replaceChildren(...meters.map(({ row }) => row));
      meterKey = elements;
    }
    counts.forEach(({ reactant, product }, index) => {
      for (const [i, count] of [reactant, product].entries()) {
        const { label, readout, bar } = meters[index].tracks[i];
        label.textContent = i === 0 ? before : after;
        readout.textContent = String(count);
        bar.set(0, count / max * 100);
      }
    });
    const differing = counts.filter((item) => item.reactant !== item.product);
    summary.textContent = differing.length
      ? translate('scene.unbalanced', {
        elements: differing.map(({ element: symbol }) => symbol).join(translate('scene.listSeparator')),
      })
      : translate('scene.balanced');
    data.rows(counts.map(({ element: symbol, reactant, product }) => [symbol, String(reactant), String(product)]));
  }
  return { update(next) { scene = next; render(); }, refreshLocale: render };
}

function evidenceView(root, _commit, translate) {
  const document = root.ownerDocument;
  const chart = element(document, 'div', 'ed-scene__evidence-chart');
  const data = createDataTable(document, translate('scene.dataTable'));
  root.append(chart, data.details);
  let scene;
  let labelsKey;
  let meters = [];
  function render() {
    const { labels, values, unit } = scene;
    const min = Math.min(0, ...values);
    const max = Math.max(0, ...values);
    const scale = (value) => (value - min) / (max - min || 1) * 100;
    const zero = scale(0);
    const key = JSON.stringify(labels);
    if (key !== labelsKey) {
      meters = labels.map((label) => {
        const row = element(document, 'div', 'ed-scene__evidence-row');
        const readout = element(document, 'strong', 'ed-scene__track-value');
        const bar = meter(document, 'main', true);
        row.append(element(document, 'span', 'ed-scene__track-label', label), readout, bar.svg);
        return { row, readout, bar };
      });
      chart.replaceChildren(...meters.map(({ row }) => row));
      labelsKey = key;
    }
    values.forEach((value, index) => {
      const { readout, bar } = meters[index];
      readout.textContent = showNumber(value) + (unit ? ' ' + unit : '');
      bar.set(zero, scale(value));
    });
    data.setLabel(translate('scene.dataTable'));
    data.columns([translate('scene.condition'), unit ? translate('scene.valueUnit', { unit }) : translate('scene.value')]);
    data.rows(labels.map((label, index) => [label, showNumber(values[index])]));
  }
  return { update(next) { scene = next; render(); }, refreshLocale: render };
}

function geneticsView(root, _commit, translate) {
  const document = root.ownerDocument;
  const parentLine = element(document, 'p', 'ed-scene__equation');
  const grid = createDataTable(document, translate('scene.gameteTable'));
  grid.details.open = true;
  grid.details.classList.add('ed-scene__punnett');
  const summary = element(document, 'p', 'ed-scene__readout');
  const assumption = element(document, 'p', 'ed-scene__assumption');
  root.append(parentLine, grid.details, summary, assumption);
  let scene;
  function render() {
    const [first, second] = scene.parents;
    const possibilities = new Map();
    parentLine.textContent = `${first} × ${second}`;
    grid.setLabel(translate('scene.gameteTable'));
    grid.columns([translate('scene.gametePairs'), ...[...second].map((allele) => translate('scene.gameteSecond', { allele }))]);
    grid.rows([...first].map((a) => [translate('scene.gameteFirst', { allele: a }), ...[...second].map((b) => {
      const genotype = [a, b].sort().join('');
      possibilities.set(genotype, (possibilities.get(genotype) ?? 0) + 1);
      return genotype;
    })]));
    summary.textContent = [...possibilities].map(([genotype, count]) => `${genotype} ${count * 25}%`).join(' · ');
    assumption.textContent = translate('scene.geneticsAssumption');
  }
  return { update(next) { scene = next; render(); }, refreshLocale: render };
}

const mounts = {
  line: (root, commit, translate) => graphView(root, commit, translate, 'line'),
  'line-interval': intervalView,
  motion: (root, commit, translate) => graphView(root, commit, translate, 'motion'),
  balance: balanceView,
  evidence: evidenceView,
  genetics: geneticsView,
  triangle: (root, commit, translate) => triangleView(root, commit, translate, getLocale),
};

/** Mounts a local teaching figure. A same-kind update preserves its graph, focus, and expanded table. */
export function createSceneView(container, { onChange, translate = t } = {}) {
  const document = container.ownerDocument;
  const root = element(document, 'section', 'ed-scene');
  root.setAttribute('aria-label', translate('figure'));
  root.hidden = true;
  container.append(root);

  let view;
  let kind;
  let snapshot = '';
  let announcement;
  let title;
  function commit(scene, message) {
    const serialized = JSON.stringify(scene);
    if (serialized === snapshot) return;
    snapshot = serialized;
    announcement.textContent = message;
    onChange?.(scene);
  }
  function unmount() {
    view?.destroy?.();
    view = undefined;
    kind = undefined;
    snapshot = '';
    root.hidden = true;
    root.replaceChildren();
    delete root.dataset.kind;
  }

  return {
    pause() {
      view?.pause?.();
    },
    update(candidate) {
      const scene = validateScene(candidate);
      if (!scene) {
        unmount();
        return false;
      }
      const serialized = JSON.stringify(scene);
      if (serialized === snapshot) return true;
      if (scene.kind !== kind) {
        unmount();
        kind = scene.kind;
        root.dataset.kind = kind;
        title = element(document, 'h3', 'ed-scene__title', translate('scene.' + kind));
        root.append(title);
        view = mounts[kind](root, commit, translate);
        announcement = element(document, 'span', 'ed-scene__announcement');
        announcement.setAttribute('role', 'status');
        root.append(announcement);
      }
      snapshot = serialized;
      root.hidden = false;
      view.update(scene);
      return true;
    },
    refreshLocale() {
      root.setAttribute('aria-label', translate('figure'));
      if (!view) return;
      title.textContent = translate('scene.' + kind);
      announcement.textContent = '';
      view.refreshLocale();
    },
    destroy() {
      unmount();
      root.remove();
    },
  };
}
