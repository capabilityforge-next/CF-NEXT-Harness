function button(document) {
  const node = document.createElement('button');
  node.type = 'button';
  return node;
}

export function drawTimeline(container, { render, commit, translate }) {
  const document = container.ownerDocument;
  const window = document.defaultView;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const controls = document.createElement('div');
  controls.className = 'ed-scene__timeline';
  const label = document.createElement('label');
  const labelText = document.createElement('span');
  const range = document.createElement('input');
  range.type = 'range';
  range.step = 'any';
  label.append(labelText, range);

  const buttons = document.createElement('div');
  buttons.className = 'ed-scene__buttons';
  const playButton = button(document);
  const stepButton = button(document);
  const replayButton = button(document);
  buttons.append(playButton, stepButton, replayButton);
  controls.append(label, buttons);
  container.append(controls);

  let spec;
  let position = 0;
  let frame = 0;
  let drag = null;

  function syncButtons() {
    buttons.hidden = !spec?.playForMs;
    playButton.hidden = reduced.matches;
    playButton.textContent = translate(frame ? 'scene.timeline.pause' : 'scene.timeline.play');
    replayButton.textContent = translate(reduced.matches ? 'scene.timeline.reset' : 'scene.timeline.replay');
  }

  function show(value) {
    position = Math.min(Math.max(value, spec.min), spec.max);
    range.value = String(position);
    range.setAttribute('aria-valuetext', render(position));
  }

  function fromPointer(value) {
    if (value <= spec.min || value >= spec.max) return value;
    if (spec.discrete) return Math.round(value);
    const increment = Math.min(0.05, (spec.max - spec.min) / 100);
    if (!increment) return value;
    return spec.min + Math.round((value - spec.min) / increment) * increment;
  }

  function stop(save = false) {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
    syncButtons();
    if (save) commit(position);
  }

  function play() {
    if (!spec?.playForMs || reduced.matches) return;
    if (position === spec.max) show(spec.min);
    const from = position;
    let started;
    function draw(now) {
      started ??= now;
      const advance = (now - started) / spec.playForMs * (spec.max - spec.min);
      const value = from + advance;
      show(value);
      if (value < spec.max) {
        frame = window.requestAnimationFrame(draw);
      } else {
        frame = 0;
        syncButtons();
        commit(position);
      }
    }
    frame = window.requestAnimationFrame(draw);
    syncButtons();
  }

  function step(steps) {
    stop();
    show(position + steps * spec.step);
    commit(position);
  }

  range.addEventListener('input', () => {
    stop();
    show(fromPointer(range.valueAsNumber));
  });
  range.addEventListener('change', () => commit(position));
  range.addEventListener('keydown', (event) => {
    const increments = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 };
    if (Object.hasOwn(increments, event.key)) {
      event.preventDefault();
      step(increments[event.key]);
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      stop();
      show(event.key === 'Home' ? spec.min : spec.max);
      commit(position);
    }
  });
  playButton.addEventListener('click', () => {
    if (frame) stop(true);
    else play();
  });
  stepButton.addEventListener('click', () => step(1));
  replayButton.addEventListener('click', () => {
    stop();
    show(spec.min);
    commit(position);
    play();
  });

  function motionPreferenceChanged() {
    if (reduced.matches) {
      if (document.activeElement === playButton) stepButton.focus();
      if (frame) stop(true);
    }
    syncButtons();
  }

  function pauseWhenHidden() {
    if (document.hidden && frame) stop(true);
  }

  reduced.addEventListener('change', motionPreferenceChanged);
  document.addEventListener('visibilitychange', pauseWhenHidden);

  return {
    pause() {
      if (frame) stop();
    },
    configure(next) {
      stop();
      drag = null;
      spec = next;
      range.min = String(spec.min);
      range.max = String(spec.max);
      range.step = spec.discrete ? String(spec.step) : 'any';
      range.disabled = spec.min === spec.max;
      labelText.textContent = translate(spec.label);
      stepButton.textContent = translate('scene.timeline.step');
      syncButtons();
      show(spec.value);
    },
    refreshLocale() {
      labelText.textContent = translate(spec.label);
      stepButton.textContent = translate('scene.timeline.step');
      syncButtons();
      show(position);
    },
    bindGraphPointer(target, locate) {
      function preview(event) {
        const value = locate(event);
        if (Number.isFinite(value)) show(fromPointer(value));
      }
      target.addEventListener('pointerdown', (event) => {
        if (range.disabled || drag || event.button !== 0 || event.isPrimary === false) return;
        event.preventDefault();
        stop();
        drag = { id: event.pointerId, from: position };
        target.setPointerCapture(event.pointerId);
        preview(event);
      });
      target.addEventListener('pointermove', (event) => {
        if (drag?.id === event.pointerId) preview(event);
      });
      target.addEventListener('pointerup', (event) => {
        if (drag?.id !== event.pointerId) return;
        preview(event);
        drag = null;
        commit(position);
      });
      function cancelDrag(event) {
        if (drag?.id !== event.pointerId) return;
        show(drag.from);
        drag = null;
      }
      target.addEventListener('pointercancel', cancelDrag);
      target.addEventListener('lostpointercapture', cancelDrag);
    },
    destroy() {
      stop();
      document.removeEventListener('visibilitychange', pauseWhenHidden);
      reduced.removeEventListener('change', motionPreferenceChanged);
    },
  };
}
