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
    glance: document.querySelector('.studio > .glass'), live: $('live'), scene: $('scene'),
  };
  const chips = Array.from(document.querySelectorAll('[data-part]'));

  let selection = null;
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
    const d = describe(selection, info, lesson, seen.has(key(selection)) ? seen.get(key(selection)) : true);
    el.title.textContent = d.title;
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
    const go = nav(selection);
    el.step.hidden = !go;
    if (go) {
      el.now.textContent = go.text;
      el.up.hidden = !go.up;
    }
  }

  function setSelection(next, center = false) {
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
      say('Selection cleared.');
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
  document.addEventListener('pdg:ids', (e) => {
    document.documentElement.classList.toggle('no-ids', !e.detail.ready);
    if (e.detail.ready && selection) document.dispatchEvent(new CustomEvent('pdg:set', { detail: { sel: selection, center: lastCenter } }));
  });

  // from the buttons
  for (const c of chips) c.addEventListener('click', () => toggle(parse(c.dataset.part), true));
  const step = (which) => {
    const go = nav(selection);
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
