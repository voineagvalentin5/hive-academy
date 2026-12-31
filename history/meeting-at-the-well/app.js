import { STEPS, OPENING, STOPS, CLOSE, SOURCES } from './stops.js';
import { PASSAGES } from './passages.js';
import { wellSvg } from './well-svg.js';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);

const state = {
  id: 'opening',
  compare: false,
  left: 'rebekah',
  right: 'samaritan'
};

function isPanel(item) {
  return item && item.kind === 'panel';
}

function meetings() {
  return STOPS.filter((s) => !isPanel(s));
}

function stopById(id) {
  if (id === 'opening') return OPENING;
  if (id === 'close') return CLOSE;
  return STOPS.find((s) => s.id === id);
}

function allIds() {
  return ['opening', ...STOPS.map((s) => s.id), 'close'];
}

function sceneFor(id) {
  const stop = STOPS.find((s) => s.id === id);
  if (stop && stop.scene) return stop.scene;
  return { light: id === 'close' ? 'dusk' : 'day' };
}

function setWell(scene) {
  $('#well-fallback').innerHTML = wellSvg(scene);
  if (window.__well3d) window.__well3d.apply(scene);
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function markScripts(text) {
  return escapeHtml(text).replace(/[\u0590-\u05FF]+|[\u0370-\u03FF\u1F00-\u1FFF]+/g, (run) => {
    const hebrew = /[\u0590-\u05FF]/.test(run);
    return hebrew
      ? `<span lang="he" dir="rtl">${run}</span>`
      : `<span lang="el">${run}</span>`;
  });
}

function setMarked(el, text) {
  el.innerHTML = markScripts(text);
}

function quoteBlock(q) {
  const fig = document.createElement('blockquote');
  fig.className = 'quote';
  const p = document.createElement('p');
  p.textContent = q.text;
  const c = document.createElement('cite');
  c.textContent = q.ref;
  fig.append(p, c);
  return fig;
}

function kind(label, cls) {
  const p = document.createElement('p');
  p.className = 'kind ' + cls;
  p.textContent = label;
  return p;
}

function renderSteps(stop) {
  const list = $('#steps');
  const stage = list.closest('.well-col');
  list.replaceChildren();
  const note = $('#panel-note');
  if (!stop || isPanel(stop) || !stop.steps) {
    list.hidden = true;
    list.setAttribute('aria-hidden', 'true');
    if (stage) stage.classList.add('is-panel');
    if (note) note.hidden = !(stop && isPanel(stop));
    return;
  }
  list.hidden = false;
  list.removeAttribute('aria-hidden');
  if (stage) stage.classList.remove('is-panel');
  if (note) note.hidden = true;
  STEPS.forEach((step, i) => {
    const info = stop.steps[step.id];
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'step';
    btn.dataset.step = step.id;
    if (info) btn.dataset.status = info.status;
    if (stop.changed === step.id) btn.classList.add('is-changed');
    const line = info ? statusWord(info.status) + ' · ' + info.line : 'These five steps stay with you at every meeting.';
    btn.innerHTML = `<span class="step__n">${i + 1}</span><span><span class="step__label">${step.label}</span><span class="step__line"></span></span>`;
    setMarked(btn.querySelector('.step__line'), line);
    btn.addEventListener('click', () => {
      const shown = btn.querySelector('.step__line');
      if (shown) shown.style.display = 'block';
    });
    li.append(btn);
    list.append(li);
  });
}

function statusWord(status) {
  if (status === 'here') return 'Here';
  if (status === 'different') return 'Different';
  return 'Not in this scene';
}

function renderNav() {
  const nav = $('#stop-nav');
  nav.replaceChildren();
  const items = [
    { id: 'opening', name: 'Start' },
    ...STOPS.map((s) => ({ id: s.id, name: s.name, panel: isPanel(s) })),
    { id: 'close', name: 'Close' }
  ];
  items.forEach((item) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.textContent = item.name;
    b.dataset.stop = item.id;
    if (item.panel) {
      b.classList.add('is-panel-tab');
      b.setAttribute('aria-label', item.name + ', side panel');
    }
    if (!state.compare && state.id === item.id) b.setAttribute('aria-current', 'true');
    b.addEventListener('click', () => go(item.id));
    nav.append(b);
  });
}

function passageButton(stop) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'tool-btn passage-btn';
  b.textContent = 'Read the full passage';
  b.addEventListener('click', () => openPassage(stop));
  return b;
}

function openPassage(stop) {
  const body = $('#passage-body');
  const title = $('#passage-title');
  title.textContent = stop.refs || stop.title;
  body.replaceChildren();
  (stop.passages || []).forEach((label) => {
    const h = document.createElement('p');
    h.innerHTML = '<strong></strong>';
    h.querySelector('strong').textContent = label;
    body.append(h);
    Object.values(PASSAGES)
      .filter((v) => `${v.book} ${v.chapter}` === label)
      .forEach((v) => {
        const p = document.createElement('p');
        p.textContent = `${v.chapter}:${v.verse} ${v.text}`;
        body.append(p);
      });
  });
  const d = $('#passage-sheet');
  if (typeof d.showModal === 'function') d.showModal();
  else d.setAttribute('open', '');
}

function keyVerses(stop) {
  const all = stop.textSays || [];
  const keyed = all.filter((q) => q.key);
  if (keyed.length) return keyed.slice(0, 3);
  return all.slice(0, 3);
}

function fillStop(panel, stop, { compact = false } = {}) {
  panel.replaceChildren();
  const panelKind = isPanel(stop);
  panel.className = panelKind ? 'panel panel--side' : 'panel';
  if (panelKind) panel.setAttribute('aria-label', 'Side panel: ' + stop.title);
  else panel.removeAttribute('aria-label');

  const k = document.createElement('p');
  k.className = 'kicker';
  k.textContent = (panelKind ? 'Side panel · ' : '') + (stop.refs || stop.kicker || '');
  const h = document.createElement('h2');
  h.textContent = stop.title;
  const lead = document.createElement('p');
  lead.className = 'lead';
  lead.textContent = stop.lead || '';
  panel.append(k, h, lead);

  if (stop.text) {
    stop.text.forEach((t) => {
      const p = document.createElement('p');
      p.textContent = t;
      panel.append(p);
    });
  }

  const verses = stop.textSays || [];
  const shown = compact ? verses : keyVerses(stop);
  const rest = compact ? [] : verses.filter((q) => !shown.includes(q));

  if (shown.length) {
    panel.append(kind('What the text says', 'kind--text'));
    shown.forEach((q) => panel.append(quoteBlock(q)));
    if (stop.passages) panel.append(passageButton(stop));
  }

  const foldPanel = panelKind && !compact;
  const foldVerses = !panelKind && rest.length > 0 && !compact;

  if (!foldPanel && stop.comparison && stop.comparison.length) {
    panel.append(kind('A comparison you can check', 'kind--compare'));
    const ul = document.createElement('ul');
    ul.className = 'plain-list';
    stop.comparison.forEach((line) => {
      const li = document.createElement('li');
      setMarked(li, line);
      ul.append(li);
    });
    panel.append(ul);
  }

  if (!foldPanel && stop.interpretation && stop.interpretation.length) {
    panel.append(kind('Interpretation', 'kind--read'));
    stop.interpretation.forEach((line) => {
      const p = document.createElement('p');
      setMarked(p, line);
      panel.append(p);
    });
  }

  if (stop.quotes) {
    panel.append(kind('What the text says', 'kind--text'));
    stop.quotes.forEach((q) => panel.append(quoteBlock(q)));
  }

  if (!compact && (foldPanel || foldVerses)) {
    const more = document.createElement('details');
    more.className = 'deeper more-text';
    const summary = document.createElement('summary');
    summary.textContent = panelKind ? 'Read the rest of this panel' : 'Read the other verses';
    more.append(summary);
    if (rest.length) {
      more.append(kind('What the text says', 'kind--text'));
      rest.forEach((q) => more.append(quoteBlock(q)));
    }
    if (foldPanel && stop.comparison && stop.comparison.length) {
      more.append(kind('A comparison you can check', 'kind--compare'));
      const ul = document.createElement('ul');
      ul.className = 'plain-list';
      stop.comparison.forEach((line) => {
        const li = document.createElement('li');
        setMarked(li, line);
        ul.append(li);
      });
      more.append(ul);
    }
    if (foldPanel && stop.interpretation && stop.interpretation.length) {
      more.append(kind('Interpretation', 'kind--read'));
      stop.interpretation.forEach((line) => {
        const p = document.createElement('p');
        setMarked(p, line);
        more.append(p);
      });
    }
    panel.append(more);
  }

  if (!compact && stop.deeper) {
    const d = document.createElement('details');
    d.className = 'deeper';
    d.innerHTML = '<summary>A deeper note</summary>';
    stop.deeper.forEach((line) => {
      const p = document.createElement('p');
      setMarked(p, line);
      d.append(p);
    });
    panel.append(d);
  }

  if (!compact && stop.id !== 'opening' && stop.id !== 'close') {
    const pager = document.createElement('div');
    pager.className = 'pager';
    const ids = allIds();
    const i = ids.indexOf(stop.id);
    const prev = document.createElement('button');
    prev.type = 'button';
    prev.className = 'tool-btn';
    prev.textContent = 'Previous';
    prev.addEventListener('click', () => go(ids[Math.max(0, i - 1)]));
    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'tool-btn';
    next.textContent = i === ids.length - 2 ? 'Close' : 'Next';
    next.addEventListener('click', () => go(ids[Math.min(ids.length - 1, i + 1)]));
    pager.append(prev, next);
    panel.append(pager);
  }
}

function renderCompare() {
  const host = $('#stage-panel');
  host.replaceChildren();
  const wrap = document.createElement('div');
  const picks = document.createElement('div');
  picks.className = 'compare-picks';
  picks.append(selectPick('left', state.left), selectPick('right', state.right));
  const grid = document.createElement('div');
  grid.className = 'compare';
  const a = document.createElement('div');
  const b = document.createElement('div');
  fillStop(a, stopById(state.left), { compact: true });
  fillStop(b, stopById(state.right), { compact: true });
  grid.append(a, b);
  wrap.append(picks, grid);
  host.append(wrap);
  renderSteps(stopById(state.left));
  setWell(sceneFor(state.left));
  $('#well-place').textContent = `${stopById(state.left).name} and ${stopById(state.right).name}, side by side.`;
}

function selectPick(side, value) {
  const lab = document.createElement('label');
  lab.textContent = side === 'left' ? 'First meeting' : 'Second meeting';
  const sel = document.createElement('select');
  sel.setAttribute('aria-label', lab.textContent);
  meetings().forEach((s) => {
    const o = document.createElement('option');
    o.value = s.id;
    o.textContent = s.name;
    if (s.id === value) o.selected = true;
    sel.append(o);
  });
  sel.addEventListener('change', () => {
    state[side] = sel.value;
    render();
  });
  lab.append(sel);
  return lab;
}

function renderOpening(panel) {
  fillStop(panel, { ...OPENING, id: 'opening' });
  const p = document.createElement('p');
  p.className = 'note-preview';
  p.textContent = 'Use Next, the meeting names, or the arrow keys. Compare any two meetings side by side. Side panels are not meetings.';
  panel.append(p);
  const deeper = document.createElement('details');
  deeper.className = 'deeper';
  deeper.innerHTML = '<summary>Sources and a deeper note</summary>';
  const s = document.createElement('p');
  s.textContent = SOURCES.scripture;
  deeper.append(s);
  SOURCES.deeper.forEach((line) => {
    const n = document.createElement('p');
    setMarked(n, line);
    deeper.append(n);
  });
  panel.append(deeper);
  const next = document.createElement('button');
  next.type = 'button';
  next.className = 'tool-btn';
  next.textContent = 'Begin with Hagar';
  next.addEventListener('click', () => go('hagar'));
  panel.append(next);
}

function render() {
  renderNav();
  const toggle = $('#compare-toggle');
  toggle.setAttribute('aria-pressed', String(state.compare));
  const panel = $('#stage-panel');
  if (state.compare) {
    renderCompare();
    history.replaceState(null, '', `#compare-${state.left}-${state.right}`);
    return;
  }
  const stop = stopById(state.id) || OPENING;
  if (state.id === 'opening') renderOpening(panel);
  else fillStop(panel, { ...stop, id: state.id });
  renderSteps(STOPS.find((s) => s.id === state.id) || null);
  setWell(sceneFor(state.id));
  const named = STOPS.find((s) => s.id === state.id);
  $('#well-place').textContent = named
    ? (isPanel(named) ? named.title : named.title)
    : (state.id === 'close' ? 'The well remains. The story has moved on.' : 'The same well, meeting after meeting.');
  history.replaceState(null, '', '#' + state.id);
}

function landOffset() {
  const header = document.querySelector('.bc');
  const headerH = header ? header.getBoundingClientRect().height : 52;
  const mobile = window.matchMedia('(max-width:800px)').matches;
  if (!mobile) return Math.ceil(headerH + 12);
  const stage = document.querySelector('.well-stage');
  const stageH = stage ? stage.getBoundingClientRect().height : 260;
  return Math.ceil(headerH + stageH + 10);
}

function landOnPanel() {
  const mobile = window.matchMedia('(max-width:800px)').matches;
  const land = mobile
    ? ($('#stop-nav') || $('#stage-panel .kicker') || $('#stage-panel'))
    : ($('#stage-panel .kicker') || $('#stage-panel'));
  if (!land) return;
  const top = land.getBoundingClientRect().top + window.scrollY - landOffset();
  window.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
}

function go(id) {
  state.compare = false;
  state.id = id;
  render();
  landOnPanel();
  $('#stage-panel').focus?.({ preventScroll: true });
}

function readHash() {
  const h = (location.hash || '#opening').slice(1);
  if (h.startsWith('compare-')) {
    const rest = h.slice('compare-'.length);
    const ids = meetings().map((s) => s.id).sort((a, b) => b.length - a.length);
    const left = ids.find((id) => rest === id || rest.startsWith(id + '-'));
    const right = left ? rest.slice(left.length + 1) : '';
    if (left && meetings().some((s) => s.id === right)) {
      state.compare = true;
      state.left = left;
      state.right = right;
      return;
    }
  }
  if (allIds().includes(h)) {
    state.compare = false;
    state.id = h;
  }
}

async function startWell() {
  const view = $('#well-view');
  const canvas = $('#well-canvas');
  try {
    const mod = await import('./well3d.js');
    if (!mod.canWebGL()) return;
    canvas.hidden = false;
    const well = mod.createWell(canvas, { reducedMotion });
    window.__well3d = well;
    view.classList.add('is-webgl');
    $('#well-caption').textContent = 'Original 3D well. No person is shown.';
    well.apply(sceneFor(state.compare ? state.left : state.id));
    canvas.addEventListener('webglcontextlost', () => {
      view.classList.remove('is-webgl');
      canvas.hidden = true;
    });
  } catch {
    view.classList.remove('is-webgl');
    canvas.hidden = true;
  }
}

$('#compare-toggle').addEventListener('click', () => {
  state.compare = !state.compare;
  const current = STOPS.find((s) => s.id === state.id);
  if (state.compare && current && !isPanel(current)) state.left = state.id;
  if (state.compare && isPanel(current)) state.left = 'rebekah';
  if (state.compare && state.left === state.right) {
    state.right = state.left === 'rebekah' ? 'samaritan' : 'rebekah';
  }
  render();
  landOnPanel();
});
$('#passage-close').addEventListener('click', () => $('#passage-sheet').close());
$('#passage-sheet').addEventListener('click', (e) => {
  if (e.target === $('#passage-sheet')) $('#passage-sheet').close();
});

document.addEventListener('keydown', (e) => {
  if (e.target.closest('input,select,textarea,dialog')) return;
  const ids = allIds();
  const i = ids.indexOf(state.id);
  if (e.key === 'ArrowRight') {
    e.preventDefault();
    if (state.compare) return;
    go(ids[Math.min(ids.length - 1, i + 1)]);
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    if (state.compare) return;
    go(ids[Math.max(0, i - 1)]);
  } else if (e.key === 'Escape' && state.compare) {
    state.compare = false;
    render();
  }
});

window.addEventListener('hashchange', () => {
  readHash();
  render();
  if (state.id !== 'opening' || state.compare) landOnPanel();
});

readHash();
setWell(sceneFor(state.id));
render();
startWell().then(() => {
  if (state.id !== 'opening' || state.compare) landOnPanel();
});
