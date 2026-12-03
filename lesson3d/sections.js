// The lesson's parts: what is selected, the buttons that choose it, and the hologram panel that shows it.
//
// A part is chosen three ways: by tapping it in the 360° view (viewer.js says so with a pdg:pick event), with the
// chips and the stepper under the view (for keyboards, and for parts that cannot be seen from where the pictures were
// taken), or by pressing Enter in the middle of the view. Whichever way, this file is the one place that knows the
// selection: it tells the view (pdg:set), fills the panel, and loads the hologram (holo.js and the model) only when the
// first part is chosen, so a visitor who never selects anything never downloads them.
//
// Everything about a particular monument comes from the lesson's world.js (named in <html data-world="...">): what a part
// is called and says, how the stepper moves between parts, where the model is, what the fact labels read.
const world = (await import(document.documentElement.dataset.world)).default;
const { key, same, parse, label, describe, nav, chipOn, chipParent } = world.parts;
// Optional, for a world with several stations (places to look from, see viewer.js): which station a selection belongs to, given the
// one the visitor is in (null: it can be shown from wherever they are).
const stationOf = world.parts.stationOf || (() => null);

const $ = (id) => document.getElementById(id);
const panel = $('holo');

if (panel) init();

function init() {
  const lesson = document.documentElement.dataset.lesson || world.defaultLesson;
  const modelUrl = (file) => new URL(file, world.dir).href;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stacked = window.matchMedia('(max-width: 800px)');
  const el = {
    title: $('holo-title'), lead: $('holo-lead'), facts: $('holo-facts'), note: $('holo-note'), foot: $('holo-foot'),
    close: $('holo-close'), canvas: $('holo-canvas'), tags: $('holo-tags'), status: $('holo-status'),
    context: $('holo-context'), spin: $('holo-spin'), reset: $('holo-reset'),
    step: $('arch-step'), prev: $('arch-prev'), next: $('arch-next'), up: $('arch-up'), now: $('arch-now'),
    glance: document.querySelector('.studio > .glass'), live: $('live'), scene: $('scene'), go: $('holo-go'),
  };
  const chips = Array.from(document.querySelectorAll('[data-part]'));

  let selection = null;
  let station = world.stations ? (world.defaultStation || Object.keys(world.stations)[0]) : null; // where the visitor is looking from
  let pending = null; // a selection that belongs to another station, waiting for the visitor to get there
  let info = null;
  let infoPromise = null;
  let holo = null;
  let holoPromise = null;
  let holoFailed = false;
  let lastCenter = false;
  const seen = new Map(); // selection key -> can it be seen in the 360° picture?

  const say = (text) => { if (el.live) el.live.textContent = text; };

  function ensureInfo() {
    if (!infoPromise) {
      infoPromise = fetch(modelUrl(world.model.info)).then((r) => r.json()).then((j) => { info = j; return j; }).catch(() => null);
    }
    return infoPromise;
  }

  function ensureHolo() {
    if (holo || holoFailed) return Promise.resolve(holo);
    if (!holoPromise) {
      el.status.hidden = false;
      el.status.textContent = 'Building the hologram…';
      holoPromise = (async () => {
        try {
          const [mod, inf] = await Promise.all([import('./holo.js'), ensureInfo()]);
          holo = await mod.createHolo({ canvas: el.canvas, tags: el.tags, glb: modelUrl(world.model.glb), info: inf, reduceMotion, shapes: world.shapes });
          holo.setContext(el.context.getAttribute('aria-pressed') === 'true');
          holo.setSpin(el.spin.getAttribute('aria-pressed') === 'true');
          el.status.hidden = true;
          return holo;
        } catch (err) {
          console.warn('hologram:', err && err.message ? err.message : err);
          holoFailed = true;
          el.status.hidden = false;
          el.status.textContent = 'The hologram could not be drawn in this browser. The facts below still apply.';
          return null;
        }
      })();
    }
    return holoPromise;
  }

  function fillText() {
    if (!selection) return;
    const d = describe(selection, info, lesson, seen.has(key(selection)) ? seen.get(key(selection)) : true, station);
    el.title.textContent = d.title;
    if (el.go) { // some parts have a place of their own to go to: a button in the panel takes the visitor there
      el.go.hidden = !d.go;
      el.go.textContent = d.go ? d.go.label : '';
      el.go.dataset.station = d.go ? d.go.station : '';
    }
    el.lead.textContent = d.lead;
    el.facts.textContent = '';
    for (const f of d.facts) {
      const li = document.createElement('li');
      const tag = document.createElement('span');
      tag.className = `holo__tag holo__tag--${f.kind}`;
      tag.textContent = world.tags[f.kind] || world.tags.model;
      li.append(tag, ` ${f.text}`);
      el.facts.appendChild(li);
    }
    el.note.hidden = !d.hidden;
    el.note.textContent = d.hidden ? world.outOfSight : '';
    el.foot.textContent = world.parts.foot(lesson);
  }

  function syncControls() {
    for (const c of chips) {
      const s = parse(c.dataset.part);
      c.setAttribute('aria-pressed', String(chipOn(s, selection)));
      c.classList.toggle('is-parent', chipParent(s, selection));
    }
    const go = nav(selection, station);
    el.step.hidden = !go;
    if (go) {
      el.now.textContent = go.text;
      el.up.hidden = !go.up;
    }
  }

  /** Show what is on the buttons for the place the visitor is in: a button with data-stations lists the stations it belongs to. */
  function placeControls() {
    for (const c of chips) {
      const only = c.dataset.stations;
      c.hidden = Boolean(only && station && !only.split(/\s+/).includes(station));
    }
    for (const g of document.querySelectorAll('[data-station-only]')) g.hidden = Boolean(station) && !g.dataset.stationOnly.split(/\s+/).includes(station);
  }

  function setSelection(next, center = false, quiet = false) {
    const elsewhere = next && station ? stationOf(next, station) : null;
    if (elsewhere && elsewhere !== station) { // it is somewhere else: go there first, and select it when we arrive
      pending = { next, center };
      selection = null;
      panel.hidden = true;
      if (el.glance) el.glance.hidden = false;
      syncControls();
      if (holo) holo.hide();
      document.dispatchEvent(new CustomEvent('pdg:go', { detail: { station: elsewhere } }));
      return;
    }
    selection = next;
    lastCenter = center;
    panel.hidden = !next;
    if (el.glance) el.glance.hidden = Boolean(next);
    syncControls();
    fillText();
    document.dispatchEvent(new CustomEvent('pdg:set', { detail: { sel: next, center } }));
    if (next) {
      ensureInfo().then(fillText);
      const want = next;
      ensureHolo().then((h) => { if (h && same(selection, want)) { h.show(want); h.resize(); } });
      if (center && stacked.matches) panel.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
      say(`${label(next)} selected. A hologram of it is shown ${stacked.matches ? 'below' : 'beside'} the view.`);
    } else {
      if (holo) holo.hide();
      if (!quiet) say('Selection cleared.');
    }
  }

  const toggle = (next, center) => setSelection(same(next, selection) ? null : next, center);

  // from the view
  document.addEventListener('pdg:pick', (e) => {
    const s = e.detail && e.detail.sel;
    if (!s) { if (selection) setSelection(null); return; }
    toggle(s, false);
  });
  document.addEventListener('pdg:seen', (e) => {
    seen.set(e.detail.key, e.detail.seen);
    if (selection && e.detail.key === key(selection)) fillText();
  });
  document.addEventListener('pdg:stationed', (e) => { // the visitor has arrived somewhere (or has been put back where they were)
    station = e.detail.station;
    seen.clear(); // what can be seen depends on where the picture was taken
    placeControls();
    const want = pending;
    pending = null;
    // keyboard focus: if it was on the panel's button (which goes out of sight now), put it on the view, so that the keys still work
    if (el.scene && (!document.activeElement || document.activeElement === document.body || document.activeElement === el.go)) el.scene.focus({ preventScroll: true });
    if (want) setSelection(want.next, want.center);
    else if (selection) setSelection(null, false, true);
    else syncControls();
  });
  document.addEventListener('pdg:ids', (e) => {
    document.documentElement.classList.toggle('no-ids', !e.detail.ready);
    if (e.detail.ready && selection) document.dispatchEvent(new CustomEvent('pdg:set', { detail: { sel: selection, center: lastCenter } }));
  });

  // from the buttons
  for (const c of chips) c.addEventListener('click', () => toggle(parse(c.dataset.part), true));
  if (el.go) el.go.addEventListener('click', () => { if (el.go.dataset.station) document.dispatchEvent(new CustomEvent('pdg:go', { detail: { station: el.go.dataset.station } })); });
  placeControls();
  const step = (which) => {
    const go = nav(selection, station);
    if (go && go[which]) setSelection(go[which], true);
  };
  el.prev.addEventListener('click', () => step('prev'));
  el.next.addEventListener('click', () => step('next'));
  el.up.addEventListener('click', () => step('up'));
  el.close.addEventListener('click', () => { setSelection(null); if (el.scene) el.scene.focus(); });
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { setSelection(null); if (el.scene) el.scene.focus(); } });

  // the hologram's own controls
  const flip = (button, apply) => button.addEventListener('click', () => {
    const on = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(on));
    if (holo) apply(on);
  });
  flip(el.context, (on) => holo.setContext(on));
  flip(el.spin, (on) => holo.setSpin(on));
  el.reset.addEventListener('click', () => { if (holo) holo.reset(); });
  if (reduceMotion) el.spin.setAttribute('aria-pressed', 'false');
}
