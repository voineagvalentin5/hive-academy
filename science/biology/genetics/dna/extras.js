/* Hive Academy · DNA Double Helix · lesson extras folded in from the Biology DNA preview.
   - six-depth explanations for every part you tap (Seeds … Researcher, read from /learning/depth.js's setting)
   - a six-stop guided tour
   - the base-highlight legend (tap A, T, G or C to light every base of that kind)
   - the base-pairing builder (A–T has 2 hydrogen bonds, G–C has 3)
   It talks to dna.js only through window.__dnaShow / __dnaBases / __dnaView and the dna:part / dna:bases events.
   Nothing is stored except what /learning/depth.js already keeps (the chosen depth). No network requests. */
import * as P from './parts.js';

const $ = (id) => document.getElementById(id);
const DEPTH_KEY = 'hive-academy-learning-depth-v1';
let depth = readDepth();
let current = { id: 'base_pair', pair: 13, strand: -1, mark: false };
let tourAt = -1;
let touring = false; // true while the tour itself is moving the selection

function readDepth() {
  const u = new URLSearchParams(location.search).get('depth');
  if (/^[0-5]$/.test(u || '')) return Number(u);
  try { const v = localStorage.getItem(DEPTH_KEY); if (v !== null && /^[0-5]$/.test(v)) return Number(v); } catch (e) { /* private mode */ }
  return 1;
}
function toSel(c) {
  const st = c.strand < 0 ? 0 : c.strand;
  if (c.id === 'base_pair' || c.id === 'hydrogen_bonds') return { kind: c.id, pair: c.pair };
  return { kind: c.id, strand: st, pair: c.pair };
}
const show = (id, p, s, mark = true) => { if (window.__dnaShow) window.__dnaShow(id, p, s, mark); };

/* ---------- depth-aware text for the inspector and the in-scene card ---------- */
function renderPartText() {
  const text = P.explain(toSel(current), depth);
  const pd = $('part-detail'); if (pd) pd.textContent = text;
  const sd = $('scene-detail'); if (sd && current.mark) sd.textContent = text;
  const lvl = $('part-depth'); if (lvl) lvl.textContent = `Learning depth: ${P.LEVEL_NAMES[depth]}`;
}
document.addEventListener('dna:part', (e) => {
  current = e.detail;
  if (!touring && tourAt >= 0) { tourAt = -1; syncTour(); } // the learner picked something else: leave the tour
  renderPartText();
});

/* ---------- guided tour ---------- */
function syncTour() {
  const next = $('tour-next'), prev = $('tour-prev'), step = $('tour-step'), h = $('tour-heading'), t = $('tour-text');
  prev.disabled = tourAt <= 0;
  if (tourAt < 0) {
    next.textContent = 'Start the tour'; step.textContent = `${P.TOUR.length} stops`;
    h.textContent = 'Six stops through the helix'; t.textContent = 'Each stop highlights one part in the model and explains it at your learning depth.';
  } else {
    const stop = P.TOUR[tourAt];
    next.textContent = tourAt === P.TOUR.length - 1 ? 'Finish' : 'Next stop';
    step.textContent = `Stop ${tourAt + 1} of ${P.TOUR.length}`;
    h.textContent = stop.heading; t.textContent = P.explain(stop.sel, depth);
  }
}
function goTour(i) {
  if (i >= P.TOUR.length) { tourAt = -1; touring = true; show('base_pair', 13, -1, false); touring = false; syncTour(); return; }
  tourAt = Math.max(0, i);
  const s = P.TOUR[tourAt].sel;
  touring = true;
  try {
    if (s.kind === 'helix') show('base_pair', 13, -1, false);
    else show(s.kind, s.pair, s.strand == null ? -1 : s.strand, true);
  } finally { touring = false; }
  syncTour();
}
$('tour-next').addEventListener('click', () => goTour(tourAt + 1));
$('tour-prev').addEventListener('click', () => goTour(tourAt - 1));

/* ---------- base-highlight legend ---------- */
const letters = new Set();
function syncLegend() {
  document.querySelectorAll('.legend-btn').forEach((b) => b.setAttribute('aria-pressed', String(letters.has(b.dataset.base))));
  const note = $('legend-note');
  if (note) note.textContent = letters.size ? `Highlighting ${[...letters].map((b) => P.BASE_NAMES[b].toLowerCase()).join(' and ')}. ` + P.explain({ kind: 'base', strand: 0, pair: P.SEQ.indexOf([...letters][0]) + 1 }, depth) : '';
}
document.querySelectorAll('.legend-btn').forEach((b) => b.addEventListener('click', () => {
  const l = b.dataset.base;
  if (letters.has(l)) letters.delete(l); else letters.add(l);
  if (window.__dnaBases) window.__dnaBases([...letters]);
  syncLegend();
}));
document.addEventListener('dna:bases', (e) => {
  const list = e.detail || [];
  if (list.length === letters.size && list.every((x) => letters.has(x))) return;
  letters.clear(); list.forEach((x) => letters.add(x)); syncLegend();
});

/* ---------- depth changes (made by /learning/depth.js) ---------- */
function recheckDepth() {
  const d = readDepth();
  if (d !== depth) { depth = d; renderPartText(); syncTour(); syncLegend(); }
}
const depthHost = $('hive-depth');
if (depthHost) depthHost.addEventListener('click', () => setTimeout(recheckDepth, 0));
window.addEventListener('popstate', recheckDepth);
window.addEventListener('storage', (e) => { if (e.key === DEPTH_KEY) recheckDepth(); });

/* ---------- base-pairing builder ---------- */
let seg = 0, slot = 0, filled = [];
const cols = $('builder-cols');
const fb = $('pair-feedback');
function bondsMarkup(n) { return Array.from({ length: n }, () => '<span class="bond" aria-hidden="true"></span>').join(''); }
function renderBuilder() {
  const s = P.SEGMENTS[seg];
  cols.replaceChildren();
  for (let p = s.from, i = 0; p <= s.to; p++, i++) {
    const b = P.SEQ[p - 1];
    const li = document.createElement('li'); li.className = 'col';
    const top = document.createElement('span'); top.className = 'base'; top.dataset.b = b; top.textContent = b;
    top.setAttribute('aria-label', `Base ${p}: ${P.BASE_NAMES[b]}`);
    const mid = document.createElement('span'); mid.className = 'bonds';
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'slot'; btn.dataset.i = String(i);
    if (filled[i]) {
      btn.textContent = filled[i]; btn.dataset.b = filled[i]; btn.classList.add('is-done');
      mid.innerHTML = bondsMarkup(P.bondsFor(b)); mid.dataset.n = String(P.bondsFor(b));
      btn.setAttribute('aria-label', `Partner for base ${p}: ${P.BASE_NAMES[filled[i]]}, correct, ${P.bondsFor(b)} hydrogen bonds`);
    } else {
      btn.textContent = '?'; btn.setAttribute('aria-label', `Partner for base ${p} (${P.BASE_NAMES[b]}): empty`);
    }
    btn.setAttribute('aria-pressed', String(i === slot && !filled[i]));
    btn.addEventListener('click', () => { slot = i; renderBuilder(); fb.textContent = filled[i] ? `Base ${p} is done: ${b}–${filled[i]}.` : `Slot ${i + 1}: which base pairs with ${b}?`; });
    li.append(top, mid, btn); cols.append(li);
  }
}
function nextEmpty(from) {
  const n = P.SEGMENTS[seg].to - P.SEGMENTS[seg].from + 1;
  for (let k = 0; k < n; k++) { const i = (from + k) % n; if (!filled[i]) return i; }
  return -1;
}
function pick(letter) {
  const s = P.SEGMENTS[seg];
  if (slot < 0 || filled[slot]) { slot = nextEmpty(0); if (slot < 0) return; }
  const pair = s.from + slot;
  const hadFocus = $('pairing').contains(document.activeElement);
  const r = P.check(pair, letter);
  if (r.ok) {
    filled[slot] = letter;
    show('base_pair', pair, -1, true);
    if (filled.filter(Boolean).length === s.to - s.from + 1) {
      fb.textContent = `${r.message} You built 3′-${filled.join('')}-5′. That part holds ${P.segmentBonds(s)} hydrogen bonds in all.`;
      fb.dataset.state = 'done'; slot = -1;
    } else { fb.textContent = r.message; fb.dataset.state = 'ok'; slot = nextEmpty(slot + 1); }
  } else { fb.textContent = r.message; fb.dataset.state = 'try'; }
  renderBuilder();
  if (!r.ok) cols.querySelector(`.slot[data-i="${slot}"]`)?.classList.add('is-wrong');
  // re-rendering replaces the slot buttons, so keep keyboard focus in the activity
  if (hadFocus && !$('pairing').contains(document.activeElement)) (cols.querySelector(`.slot[data-i="${slot}"]`) || $('pair-reset')).focus({ preventScroll: true });
}
function resetSeg(i) {
  seg = i; slot = 0; filled = [];
  document.querySelectorAll('.seg').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.seg) === seg)));
  fb.textContent = 'Choose a slot in strand 2, then a base. The first empty slot is ready.';
  delete fb.dataset.state;
  renderBuilder();
}
document.querySelectorAll('.seg').forEach((b) => b.addEventListener('click', () => resetSeg(Number(b.dataset.seg))));
document.querySelectorAll('.pick').forEach((b) => b.addEventListener('click', () => pick(b.dataset.pick)));
$('pair-reset').addEventListener('click', () => resetSeg(seg));
$('pairing').addEventListener('keydown', (e) => {
  const k = e.key.toUpperCase();
  if (k.length === 1 && 'ATGC'.includes(k) && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); pick(k); }
});

syncTour(); resetSeg(0); renderPartText();
window.__dnaExtras = () => ({ depth, tourAt, current, letters: [...letters], seg, filled: filled.slice() });

/* ---------- VR (WebXR immersive-vr): button appears only on headsets that support it ---------- */
import { setupDnaXR, markQuest } from './dna-xr.js';
markQuest();
setupDnaXR({
  button: $('enter-vr'),
  status: $('vr-status'),
  getData: () => window.__dnaData || null,
  getLayers: () => ($('backbone').checked ? 1 : 0) | ($('bases').checked ? 2 : 0) | ($('bonds').checked ? 4 : 0),
  getState: () => (window.__dnaView ? window.__dnaView() : null),
  onPart: (id, p, s) => show(id, p, s, true),
  onBases: (list) => { if (window.__dnaBases) window.__dnaBases(list); },
  onLabels: (v) => { if (window.__dnaLabels) window.__dnaLabels(v); },
  onEnter: () => { if (window.__dnaPlay) window.__dnaPlay(false); },
  onExit: () => { if (window.__dnaRedraw) window.__dnaRedraw(); },
}).catch((e) => console.warn('VR setup skipped', e));
