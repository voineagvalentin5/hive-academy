// Sand Sphere: the page. One state says what the speakers do; the sound, the sand and every label follow from it.
import { mountEvidence } from '../lab-core/evidence.mjs';
import { LAYOUTS, forceGrid, kRadius, soundSlice } from './cavity.mjs';
import { fallSand, gatheringSpots, makeSand, shakeLoose, shiftSandRadius, stepSand } from './grains.mjs';
import { EVIDENCE, PRESETS, clamp, modeTable, nearestNote, noteHz, noteName, outlineOf, presetById, presetFrequency, pushShare, shapeOf, shownPull, speakerDirection } from './sand-core.mjs';
import { PALETTES } from './look.mjs';
import { createStage } from './stage.mjs';
import { createMusic } from './music.mjs';

const $ = (id) => document.getElementById(id), canvas = $('scene');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, mobile = matchMedia('(max-width: 700px), (max-height: 500px)').matches;
const MOST = mobile ? 24000 : 44000, LEAST = mobile ? 9000 : 16000;
const TOUR = PRESETS.filter((p) => p.layout).map((p) => p.id), LOW = 400, HIGH = 4200, SHAKE = still ? 0.9 : 0.55;

const state = { on: false, layout: 'one', around: 0, up: 90, freqHz: presetFrequency('ball'), heard: false, muted: false, gravity: false, fallFor: 0, shake: 0, speed: 1, outline: false, map: false, tour: false, tourFor: 0, mode: 'notes', palette: 'tan', colorBy: 'pitch', time: 0, share: 0, count: mobile ? 18000 : 34000, clumps: null, countAt: 0, calmFor: 0 };
const sand = makeSand(MOST, 11);
let grid = forceGrid(null, 8), stage = null, awake = true;

// ---------- the sound inside the sphere, worked out in a worker ----------
const solver = (() => {
  let worker = null, busy = null, next = null, id = 0;
  const local = (job) => setTimeout(() => done({ id: job.id, grid: forceGrid(job.spec, 44), slice: job.slice ? soundSlice(job.spec, 96) : null }), 0);
  try { worker = new Worker(new URL('./field-worker.mjs', import.meta.url), { type: 'module' }); worker.onmessage = (e) => done(e.data); worker.onerror = (e) => { e.preventDefault(); worker = null; if (busy) local(busy); }; } catch { worker = null; }
  function run(job) { busy = job; if (worker) worker.postMessage(job); else local(job); }
  function done(data) { const job = busy; busy = null; if (job && data.id === job.id && !next) job.use(data); if (next) { const n = next; next = null; run(n); } }
  return { ask(spec, size, slice, use) { const job = { id: ++id, spec, size, slice }; Object.defineProperty(job, 'use', { value: use }); if (busy) next = job; else run(job); }, get busy() { return !!busy; } };
})();
const spec = () => ({ freqHz: state.freqHz, layout: state.layout, direction: state.layout === 'one' ? speakerDirection(state.around, state.up) : null });
function solve() {
  if (!state.on) return;
  const kR = kRadius(state.freqHz), size = mobile ? clamp(Math.round(22 + kR * 3), 44, 58) : clamp(Math.round(34 + kR * 3), 56, 78);
  solver.ask(spec(), size, state.map, (r) => { grid = r.grid; if (stage) stage.setMap(state.map && state.on ? r.slice : null); });
}

// Every control ends up here. What is not given stays as it is.
function setSound(change, { shake = false } = {}) {
  const layout = state.layout;
  Object.assign(state, change); state.clumps = null; state.calmFor = 0;
  if (shake) state.shake = SHAKE;
  if (!state.on) { state.heard = false; hush(); if (stage) stage.setMap(null); }
  state.share = state.on ? pushShare(spec()) : 0;
  if (stage && ('layout' in change || 'around' in change || 'up' in change)) stage.setSpeakers(state.layout, spec().direction);
  if (layout !== state.layout) markRinging();
  if (state.heard) tune();
  solve(); sync();
}
function showShape(id, { shake = true, look = true } = {}) {
  const p = presetById(id);
  if (p.layout) setSound({ on: true, layout: p.layout, freqHz: presetFrequency(id), around: 0, up: 90 }, { shake }); else setSound({ on: false }, { shake });
  if (look && stage) stage.setView(p.view);
}

// ---------- hearing the tone ----------
let ctx = null, osc = null, gain = null;
function tone() {
  const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) { $('drive-note').textContent = 'This browser cannot play the tone. The sand still works.'; return; }
  if (!ctx) { ctx = new Ctx(); gain = ctx.createGain(); gain.gain.value = 0; gain.connect(ctx.destination); }
  if (!osc) { osc = ctx.createOscillator(); osc.type = 'sine'; osc.connect(gain); osc.start(); }
  if (awake) ctx.resume(); state.heard = true; tune();
}
function tune() { if (!osc) return; osc.frequency.setTargetAtTime(state.freqHz, ctx.currentTime, 0.015); gain.gain.setTargetAtTime(state.muted ? 0 : 0.035, ctx.currentTime, 0.02); }
function hush() { if (gain) gain.gain.setTargetAtTime(0, ctx.currentTime, 0.02); }

// ---------- labels ----------
function sync() {
  const shape = shapeOf(state), p = presetById(shape.id), hz = Math.round(state.freqHz), one = state.layout === 'one';
  $('shape-count').textContent = 'Shape'; $('shape-name').textContent = state.gravity ? 'Pool of sand' : shape.name; $('freq-read').textContent = state.on ? `${hz} Hz` : 'silent'; $('note-read').textContent = state.on ? nearestNote(state.freqHz).name : '—';
  const pct = state.share * 100; $('ring-read').textContent = state.on ? (pct < 1 ? 'under 1%' : `${Math.round(pct)}%`) : '—'; $('ring-bar').style.width = `${state.on ? Math.max(2, pct) : 0}%`;
  $('pitch').value = String(hz); $('pitch-out').textContent = `${hz} Hz`;
  $('play-tone').textContent = state.heard ? 'Playing' : 'Play tone'; $('play-tone').setAttribute('aria-pressed', String(state.heard)); $('stop-tone').disabled = !state.on; $('mute-tone').setAttribute('aria-pressed', String(state.muted)); $('mute-tone').textContent = state.muted ? 'Unmute' : 'Mute';
  for (const b of $('presets').children) b.setAttribute('aria-pressed', String(b.dataset.preset === shape.id));
  for (const b of $('layouts').children) b.setAttribute('aria-pressed', String(b.dataset.layout === state.layout));
  $('aim').hidden = !one; $('spk-yaw').value = String(state.around); $('spk-pitch').value = String(state.up); $('spk-yaw-out').textContent = `${state.around}°`; $('spk-pitch-out').textContent = `${state.up}°`;
  const near = state.on ? nearestNote(state.freqHz) : null; for (const k of $('piano').children) k.setAttribute('aria-pressed', String(!!near && Math.abs(near.cents) < 30 && Number(k.dataset.midi) === near.midi));
  let says = p.says;
  if (state.gravity) says = 'Gravity wins. Holding this sand up on Earth would take about 175 decibels, louder than a jet engine up close. That is why this lab floats.';
  else if (shape.id === 'mixed') says = pct < 25 ? 'This pitch falls between ringing notes, so the push is weak. The lab speeds time up more so you can still see it. Keys with a gold dot ring best.' : one ? 'One speaker always makes round patterns, lined up with the speaker.' : 'These speakers and this pitch make a pattern without a name of its own.';
  else if (state.on && !state.heard && state.mode === 'notes') says += ' The tone is silent until you press Play tone.';
  $('shape-says').textContent = says;
  if (stage) stage.setOutline(state.outline && !state.gravity ? outlineOf(shape.id) : []);
}
function markRinging() {
  for (const k of $('piano').children) { const rings = pushShare({ freqHz: noteHz(Number(k.dataset.midi)), layout: state.layout }) > 0.3; k.classList.toggle('rings', rings); k.setAttribute('aria-label', noteName(Number(k.dataset.midi)) + (rings ? ', rings strongly' : '')); }
}
function countClumps() {
  const want = presetById(shapeOf(state).id).clumps; if (!want || state.gravity) return null;
  const spots = gatheringSpots(sand, 0.08, 0.002, Math.min(state.count, 9000)); return spots.filter((s) => s.share > 0.25 * spots[0].share).length;
}

// ---------- controls ----------
const chip = (host, text, data, click) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ss-chip'; b.textContent = text; Object.assign(b.dataset, data); b.setAttribute('aria-pressed', 'false'); b.addEventListener('click', () => click(b)); host.append(b); return b; };
for (const p of PRESETS) chip($('presets'), p.name, { preset: p.id }, () => { endTour(); showShape(p.id); });
for (const [id, l] of Object.entries(LAYOUTS)) chip($('layouts'), l.name, { layout: id }, () => { endTour(); setSound({ layout: id, on: true }, { shake: true }); });
for (let midi = 72; midi <= 108; midi++) {
  const b = document.createElement('button'), black = noteName(midi).includes('♯'); b.type = 'button'; b.className = 'ss-key' + (black ? ' ss-key--black' : ''); b.dataset.midi = String(midi); b.textContent = black ? '' : noteName(midi); b.setAttribute('aria-pressed', 'false');
  b.addEventListener('click', () => { endTour(); setSound({ freqHz: noteHz(midi), on: true }, { shake: true }); tone(); sync(); }); $('piano').append(b);
}
$('pitch').min = String(LOW); $('pitch').max = String(HIGH);
$('pitch').addEventListener('input', () => { endTour(); setSound({ freqHz: Number($('pitch').value), on: true }); });
$('pitch').addEventListener('change', () => { state.shake = SHAKE; });
$('play-tone').addEventListener('click', () => { const first = !state.on; if (first) setSound({ on: true }, { shake: true }); tone(); sync(); });
$('stop-tone').addEventListener('click', () => { endTour(); setSound({ on: false }); });
$('mute-tone').addEventListener('click', () => { state.muted = !state.muted; if (state.heard) tune(); sync(); });
$('release').addEventListener('click', () => { endTour(); showShape('cloud'); });
$('outline').addEventListener('change', () => { state.outline = $('outline').checked; sync(); });
$('sound-map').addEventListener('change', () => { state.map = $('sound-map').checked; $('map-key').hidden = !state.map; if (stage && !state.map) stage.setMap(null); solve(); });
function setGravity(on) { if (state.gravity && !on) state.shake = SHAKE; state.gravity = on; state.fallFor = 0; state.clumps = null; state.calmFor = 0; $('gravity').checked = on; sync(); }
$('gravity').addEventListener('change', () => setGravity($('gravity').checked));
$('speed').addEventListener('input', () => { state.speed = Number($('speed').value); $('speed-out').textContent = `${state.speed.toFixed(1)}×`; });
for (const [id, key] of [['spk-yaw', 'around'], ['spk-pitch', 'up']]) $(id).addEventListener('input', () => { endTour(); setSound({ [key]: Number($(id).value), on: true }); });
function endTour() { state.tour = false; $('autoplay').setAttribute('aria-pressed', 'false'); }
$('autoplay').addEventListener('click', () => { if (state.tour) { endTour(); return; } state.tour = true; state.tourFor = 0; $('autoplay').setAttribute('aria-pressed', 'true'); showShape(TOUR[0]); });
$('reset-view').addEventListener('click', () => { if (stage) { stage.resetView(); } });

// Shortcuts work only when no control has the focus, so Space and the numbers never take over a button or a slider.
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || state.mode !== 'notes' || !(e.target === document.body || e.target === canvas)) return;
  if (e.key === ' ') { e.preventDefault(); $(state.heard ? 'stop-tone' : 'play-tone').click(); }
  else if (/^[1-9]$/.test(e.key) && PRESETS[Number(e.key) - 1]) { endTour(); showShape(PRESETS[Number(e.key) - 1].id); }
});
canvas.addEventListener('keydown', (e) => { const d = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] }[e.key]; if (!d || !stage) return; e.preventDefault(); stage.turn(...d); });

// ---------- color and music ----------
let kept = null;
const music = createMusic({ still, onPattern: (id) => { if (state.mode === 'music') showShape(id); } });
for (const [id, p] of Object.entries(PALETTES)) chip($('palettes'), p.name, { palette: id }, () => { state.palette = id; paint(); });
for (const b of $('color-by').children) b.addEventListener('click', () => { state.colorBy = b.dataset.colorby; paint(); });
function paint() {
  const id = state.mode === 'music' ? state.palette : 'tan'; if (stage) stage.setPalette(id);
  for (const b of $('palettes').children) b.setAttribute('aria-pressed', String(b.dataset.palette === state.palette));
  for (const b of $('color-by').children) b.setAttribute('aria-pressed', String(b.dataset.colorby === state.colorBy));
  $('palette-note').textContent = state.palette === 'tan' ? 'Sand keeps its natural color. Pick another palette to color it by the sound.' : `Several colors show across the sand at once. ${{ pitch: 'Pitch', radius: 'Distance from the middle', speed: 'Grain speed' }[state.colorBy]} shifts which color sits where.`;
}
function setMode(mode) {
  if (mode === state.mode) return; endTour();
  if (mode === 'music') { kept = { on: state.on, layout: state.layout, around: state.around, up: state.up, freqHz: state.freqHz, gravity: state.gravity }; if (state.gravity) setGravity(false); state.mode = mode; if (state.palette === 'tan') state.palette = 'tide'; showShape('cloud', { look: false }); }
  else { music.stop(); state.mode = mode; const { gravity, ...sound } = kept; setSound(sound, { shake: true }); if (gravity) setGravity(true); }
  $('notes-panel').hidden = mode !== 'notes'; $('music-panel').hidden = mode !== 'music'; $('mode-notes').setAttribute('aria-pressed', String(mode === 'notes')); $('mode-music').setAttribute('aria-pressed', String(mode === 'music')); paint(); sync();
}
$('mode-notes').addEventListener('click', () => setMode('notes'));
$('mode-music').addEventListener('click', () => setMode('music'));

// ---------- the picture ----------
try {
  stage = createStage(canvas, { sand, mobile, still, onLost: () => { stage = null; $('boot').hidden = false; $('boot').textContent = 'The 3D view stopped. Reload the page to bring it back. The text below still works.'; } });
  $('boot').hidden = true;
} catch { $('boot').textContent = 'This browser cannot show the 3D view. The table and the text below still work.'; $('fallback').hidden = false; }

let prev = performance.now(), frames = 0, watched = 0, fps = 0, hidden = document.hidden, seen = true, lastBeat = 0;
let burstAge = 1, burstAmp = 0, burstShown = 0, flash = 0;
const burstTarget = () => {
  if (burstAge >= 0.33 || !(burstAmp > 0)) return 0;
  if (burstAge < 0.07) { const u = burstAge / 0.07; return burstAmp * (1 - (1 - u) * (1 - u)); }
  return burstAmp * Math.max(0, 1 - (burstAge - 0.07) / 0.26);
};
function startBurst(strength) {
  burstAmp = 0.08 + 0.04 * Math.max(0, Math.min(1, strength));
  burstAge = 0; flash = 1;
}
function tick(dt) {
  state.time += dt; const simDt = dt * state.speed, count = state.count; let glow = 1, pitch = clamp(Math.log2(state.freqHz / 500) / Math.log2(2000 / 500), 0, 1);
  let beat = 0;
  if (state.mode === 'music') {
    const m = music.update(dt); glow = 0.92 + m.glow * 0.7; beat = m.beat;
    if (!still && m.demoKick > 0) startBurst(m.demoKick);
    else if (!still && m.kind !== 'demo' && m.beat > 0.82 && lastBeat <= 0.82) startBurst(m.beat);
    lastBeat = m.beat;
  } else { lastBeat = 0; flash = 0; }
  if (state.tour) { state.tourFor += dt; if (state.tourFor > 9) { state.tourFor = 0; const i = TOUR.indexOf(shapeOf(state).id); showShape(TOUR[(i + 1) % TOUR.length]); } }
  if (state.gravity) { state.fallFor += simDt; fallSand(sand, simDt, state.fallFor, { count }); }
  else if (state.shake > 0) { state.shake -= dt; shakeLoose(sand, dt, { count }); }
  else { const sixty = shapeOf(state).id === 'sixty'; stepSand(sand, grid, simDt, { count, pull: state.on ? shownPull(state.share) * (sixty ? 1.35 : 1) : 0, jitter: state.on ? (sixty ? 0.00055 : 0.0022) : 0.0032, tight: sixty ? 0.18 : 1 }); state.calmFor += simDt; }
  if (state.mode === 'music' && !still) {
    burstAge += dt; flash = Math.max(0, flash - dt * 3.2);
    const target = burstTarget(); shiftSandRadius(sand, target - burstShown, { count }); burstShown = target;
  } else if (burstShown) { shiftSandRadius(sand, -burstShown, { count }); burstShown = 0; burstAmp = 0; }
  if (state.on && state.calmFor > 3 && state.time > state.countAt) { state.countAt = state.time + 1.5; const n = countClumps(); if (n === state.clumps) $('shape-count').textContent = n > 1 ? `Shape · ${n} clumps` : 'Shape'; state.clumps = n; }   // shown once two counts agree
  if (stage) stage.draw(dt, state.time, { count, ringing: state.on ? 1 : 0, colorBy: state.colorBy, pitch, glow: glow + flash * 0.22, many: state.mode === 'music' && state.palette !== 'tan' ? 1 : 0, focus: shapeOf(state).id === 'sixty' ? 1 : 0, beat: state.mode === 'music' ? flash : 0 });
}
function adapt() { const floor = shapeOf(state).id === 'sixty' ? Math.max(LEAST, mobile ? 14000 : 24000) : LEAST; if (fps < 34 && state.count > floor) { state.count = Math.max(floor, Math.round(state.count * (fps < 20 ? 0.68 : 0.85))); } else if (fps > 54 && state.count < MOST) state.count = Math.min(MOST, state.count + 600); }
function frame(now) {
  const dt = clamp((now - prev) / 1000, 0, 0.05), real = Math.max(0, (now - prev) / 1000); prev = now;
  if (awake) { tick(dt); frames++; watched += real; if (watched >= 0.6) { fps = frames / watched; frames = 0; watched = 0; adapt(); } }
  requestAnimationFrame(frame);
}
// Out of sight means out of mind: no sound, no microphone and no work while the page is hidden or the sphere is scrolled away.
function attend() {
  const now = !hidden && seen; if (now === awake) return; awake = now; frames = 0; watched = 0;
  if (now) { music.wake(); if (ctx && state.heard) ctx.resume(); } else { music.sleep(); if (ctx) ctx.suspend(); }
}
document.addEventListener('visibilitychange', () => { hidden = document.hidden; attend(); });
new IntersectionObserver((e) => { seen = e[e.length - 1].intersectionRatio > 0.05; attend(); }, { threshold: [0, 0.05, 0.1, 0.5] }).observe(canvas);
if (stage) { const fit = () => stage && stage.resize(); new ResizeObserver(fit).observe(canvas); addEventListener('resize', fit); }

// One finger up or down scrolls the page; sideways turns the sphere.
let touch = null;
canvas.addEventListener('touchstart', (e) => { touch = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, chosen: false, scroll: false } : null; if (stage) stage.controls.enabled = true; }, { passive: true });
canvas.addEventListener('touchmove', (e) => {
  if (!touch || e.touches.length !== 1) return; const { clientX: x, clientY: y } = e.touches[0], dx = x - touch.x, dy = y - touch.y;
  if (!touch.chosen && Math.hypot(dx, dy) > 10) { touch.chosen = true; touch.scroll = Math.abs(dy) > Math.abs(dx) * 1.35; if (stage) stage.controls.enabled = !touch.scroll; }
  if (touch.scroll) { scrollBy(0, -dy); touch.x = x; touch.y = y; }
}, { passive: true });
canvas.addEventListener('touchend', () => { touch = null; if (stage) stage.controls.enabled = true; }, { passive: true });

for (const r of modeTable()) { const tr = document.createElement('tr'); for (const [i, t] of [r.name, r.speakers, `l = ${r.l}, n = ${r.n}`, `${r.freqHz.toFixed(1)} Hz`, r.note].entries()) { const c = document.createElement(i ? 'td' : 'th'); if (!i) c.scope = 'row'; c.textContent = t; tr.append(c); } $('mode-table').tBodies[0].append(tr); }
mountEvidence($('evidence'), EVIDENCE);
if (stage) { stage.setSpeakers('one', spec().direction); stage.setView(presetById('cloud').view, true); }
markRinging(); paint(); sync(); requestAnimationFrame(frame);

window.__sandStats = () => {
  let bad = 0, r = 0, low = 0; const n = state.count; for (let i = 0; i < n * 3; i++) if (!Number.isFinite(sand.pos[i])) bad++;
  for (let i = 0; i < n; i++) { r += Math.hypot(sand.pos[i * 3], sand.pos[i * 3 + 1], sand.pos[i * 3 + 2]); low += sand.pos[i * 3 + 1]; }
  return { webgl: !!stage, on: state.on, heard: state.heard, muted: state.muted, layout: state.layout, around: state.around, up: state.up, freq: state.freqHz, share: state.share, shape: shapeOf(state), label: $('shape-name').textContent, counted: $('shape-count').textContent, says: $('shape-says').textContent, gravity: state.gravity, mode: state.mode, palette: state.palette, colorBy: state.colorBy, count: n, clumps: countClumps(), meanRadius: r / n, meanHeight: low / n, bad, fps, awake, solving: solver.busy, gridSize: grid.n, tone: ctx ? ctx.state : 'none', sphere: stage && stage.sphereBox(), ownView: !!stage && stage.ownView, music: music.snapshot() };
};
window.__sandMusicTest = (sample) => music.test(sample);
