import * as THREE from '/tour/vendor/build/three.module.js';
import { waveFeedback } from './wave-feedback.mjs';
import { createSeaSlab } from './sea-slab.mjs';
import { lineChart, SERIES } from '../lab-core/line-chart.mjs';
import { bindOrbit } from '../lab-core/runtime.mjs';

const $ = (id) => document.getElementById(id), LENGTH = 4000, charts = {}; let two, one, stats, slab = null, timer = null;
for (const id of ['current', 'height', 'surface', 'change']) charts[id] = lineChart($(`${id}-plot`), { height: 214 });
try { slab = createSeaSlab(THREE, $('feedback-view'), $('slab'), { current: $('tag-current'), push: $('tag-push'), west: $('tag-west'), east: $('tag-east') }, { small: matchMedia('(max-width:700px)').matches }); bindOrbit($('feedback-view'), { move: (dx, dy) => slab.move(dx, dy), reset: () => slab.reset() }); }
catch (e) { $('slab').hidden = true; }

const KM = { min: 0, max: LENGTH, step: 1000, format: (v, here) => `${here ? (v / 1000).toFixed(2) : v / 1000} km` };
const largest = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i]))), tag = (el, name, value) => { const b = document.createElement('b'); b.textContent = value; el.replaceChildren(name, b); };
tag($('tag-west'), '0 km', ''); tag($('tag-east'), '4 km', '');
function draw() {
  const A = two.diagnostics(), B = one.diagnostics(), n = A.x.length, dx = LENGTH / n;
  const push = A.stress.map((_, i) => -(A.stress[(i + 1) % n] - A.stress[(i + n - 1) % n]) / (2 * dx)); // N/m², the force of the waves on each square meter of water column
  const line = (label, color, values) => ({ label, color, points: values.map((v, i) => [A.x[i], v]) }), pair = (key, scale = 1) => [line('One-way', SERIES.cyan, B[key].map((v) => v * scale)), line('Two-way', SERIES.gold, A[key].map((v) => v * scale))];
  charts.current.draw({ title: 'Current', unit: 'm/s', digits: 3, ends: false, x: KM, y: { min: 0, max: 0.5 }, series: pair('current') });
  charts.height.draw({ title: 'Wave height', unit: 'm', digits: 2, ends: false, x: KM, y: { min: 0, max: 1 }, series: pair('height') });
  charts.surface.draw({ title: 'Mean sea level', unit: 'cm', digits: 1, ends: false, x: KM, y: { min: -5, max: 5 }, series: pair('surface', 100) });
  charts.change.draw({ title: 'Current added by the waves', unit: 'mm/s', digits: 2, ends: false, x: KM, y: { min: -2, max: 2 }, series: [line('Two-way − one-way', SERIES.violet, A.current.map((v, i) => (v - B.current[i]) * 1000))] });
  stats = { time: A.time, difference: largest(A.current, B.current), residual: Math.max(...A.residual.map(Math.abs), ...B.residual.map(Math.abs)) };
  $('time').textContent = A.time < 120 ? `${A.time.toFixed(0)} s` : `${(A.time / 60).toFixed(1)} min`; $('difference').textContent = `${(1000 * stats.difference).toFixed(2)} mm/s`; $('level').textContent = `${(1000 * largest(A.surface, B.surface)).toFixed(1)} mm`; $('residual').textContent = stats.residual ? stats.residual.toExponential(1).replace(/-/g, '−') : '0';
  tag($('tag-current'), 'Current', `${Math.min(...A.current).toFixed(2)} to ${Math.max(...A.current).toFixed(2)} m/s`); tag($('tag-push'), 'Push from the waves', `up to ${Math.max(...push.map(Math.abs)).toFixed(1)} N/m²`);
  slab?.set({ ...A, push }); window.__waveFeedbackStats = () => stats;
}
function pause() { clearInterval(timer); timer = null; $('play').textContent = 'Play'; }
function reset() {
  pause(); const opts = { height: Number($('height').value), depth: Number($('depth').value) };
  two = waveFeedback(opts); one = waveFeedback({ ...opts, feedback: false }); $('height-out').textContent = `${opts.height.toFixed(1)} m`; $('exaggeration').textContent = String(Math.round(LENGTH / 8 / opts.depth)); $('status').textContent = 'Both models start from the same sea.'; $('run').disabled = $('play').disabled = false; draw();
}
function advance(seconds) {
  try { two.advance(seconds); one.advance(seconds); draw(); $('status').textContent = 'Same start, same waves: only the two-way model lets the waves push the water.'; if (stats.time >= 1800) pause(); }
  catch (e) { pause(); $('status').textContent = `${e.message}. Start again to continue.`; $('run').disabled = $('play').disabled = true; }
}
$('height').oninput = reset; $('depth').onchange = reset; $('reset').onclick = reset; $('run').onclick = () => { pause(); advance(30); };
$('play').onclick = () => { if (timer) { pause(); return; } $('play').textContent = 'Pause'; timer = setInterval(() => advance(5), 120); };
reset();
