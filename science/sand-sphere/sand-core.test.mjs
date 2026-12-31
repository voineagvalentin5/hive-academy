import assert from 'node:assert/strict';
import { AIR, F1, F2, LAYOUTS, SAND, besselRow, forceGrid, frequencyHz, kRadius, makeEvaluator, potential, ringingRoot, soundField, soundSlice } from './cavity.mjs';
import { fallSand, gatheringSpots, makeSand, shakeLoose, shiftSandRadius, stepSand } from './grains.mjs';
import { EVIDENCE, PRESETS, modeFrequency, modeTable, nearestNote, outlineOf, presetById, presetFrequency, pushShare, shapeOf, shownPull, speakerDirection } from './sand-core.mjs';
import { validateManifest } from '../lab-core/evidence.mjs';

const close = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} should be within ${tol} of ${b}`);
const angle = (a, b) => Math.acos(Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / Math.hypot(...a) / Math.hypot(...b))) * 180 / Math.PI;
const settle = (spec, { grains = 9000, seconds = 7, size = 56, seed = 5 } = {}) => { const g = forceGrid(spec, size), s = makeSand(grains, seed); for (let i = 0; i < seconds * 60; i++) stepSand(s, g, 1 / 60); return s; };
const clumps = (s) => { const all = gatheringSpots(s, 0.08); return all.filter((c) => c.share > 0.25 * all[0].share); };

// ---- Bessel functions against closed forms, and the ringing pitches against published zeros of j_l'.
for (const x of [0.3, 1.7, 4.4934, 7.85, 16.2]) {
  const j = besselRow(6, x), s = Math.sin(x), c = Math.cos(x);
  close(j[0], s / x, 1e-12, 'j0'); close(j[1], s / x ** 2 - c / x, 1e-12, 'j1'); close(j[2], (3 / x ** 2 - 1) * s / x - 3 * c / x ** 2, 1e-11, 'j2');
}
for (const [l, n, root] of [[0, 1, 4.493409], [1, 1, 2.081576], [2, 1, 3.342094], [3, 1, 4.514100], [4, 1, 5.646704]]) close(ringingRoot(l, n), root, 2e-6, `root ${l},${n}`);
close(modeFrequency(1, 1), 516.52, 0.02, 'one ball'); close(modeFrequency(6, 1), 1948.14, 0.05, 'twelve pentagons');
close(frequencyHz(kRadius(1234)), 1234, 1e-9, 'pitch and wave number');

// ---- The sound must obey the wave equation, and its slope must match its own pressure (checked numerically, not with the same formula).
for (const [layout, hz, direction] of [['one', 700, [0.3, 0.5, -0.8]], ['eight', 1120, null], ['twelve', 1948, null], ['hexagon', 1500, null]]) {
  const f = soundField({ freqHz: hz, layout, direction }), at = makeEvaluator(f), h = 1e-2, p = (x, y, z) => at(x, y, z)[0];
  let worst = 0, worstSlope = 0, size = 0; const pts = [[0.21, -0.33, 0.4], [0.55, 0.12, -0.3], [-0.4, 0.5, 0.31]];
  for (const [x, y, z] of pts) size = Math.max(size, Math.abs(p(x, y, z)), Math.hypot(...[2, 4, 6].map((i) => at(x, y, z)[i])) / f.kR);
  for (const [x, y, z] of pts) {
    const lap = (p(x + h, y, z) + p(x - h, y, z) + p(x, y + h, z) + p(x, y - h, z) + p(x, y, z + h) + p(x, y, z - h) - 6 * p(x, y, z)) / h ** 2;
    worst = Math.max(worst, Math.abs(lap + f.kR ** 2 * p(x, y, z)) / f.kR ** 2 / size);
    const e = Array.from(at(x, y, z)), d = [(p(x + h, y, z) - p(x - h, y, z)) / 2 / h, (p(x, y + h, z) - p(x, y - h, z)) / 2 / h, (p(x, y, z + h) - p(x, y, z - h)) / 2 / h];
    worstSlope = Math.max(worstSlope, ...d.map((v, i) => Math.abs(v - e[2 + 2 * i]) / f.kR / size));
  }
  assert.ok(worst < 0.01 && worstSlope < 0.01, `${layout} at ${hz} Hz breaks the wave equation: ${worst}, slope ${worstSlope}`);
}

// ---- The push must match the textbook result for a flat standing wave: contrast factor f1/3 + f2/2.
close(F1, 1, 1e-4, 'f1 for quartz in air'); close(F2, 1, 1e-3, 'f2 for quartz in air');
{ const k = 7, wave = (x) => [Math.cos(k * x), 0, -k * Math.sin(k * x), 0, 0, 0, 0, 0], x = 0.31, h = 1e-5, push = -(potential(wave(x + h), k) - potential(wave(x - h), k)) / 2 / h;
  close(push, 3 * (F1 / 3 + F2 / 2) * k * Math.sin(2 * k * x), 1e-4, 'flat standing wave'); }

// ---- Grid against exact math, and a finer grid must be closer.
{ const spec = { freqHz: presetFrequency('sixty'), layout: 'twelve' }, f = soundField(spec), at = makeEvaluator(f), U = (x, y, z) => potential(at(x, y, z), f.kR), h = 1e-3, err = [];
  for (const size of [40, 58, 80]) {
    const g = forceGrid(spec, size), s = makeSand(400, 2), bad = []; let dot = 0, gg = 0; const pairs = [];
    for (let i = 0; i < 400; i++) { const [x, y, z] = s.pos.subarray(i * 3, i * 3 + 3); if (Math.hypot(x, y, z) > 0.9) continue; const exact = [U(x - h, y, z) - U(x + h, y, z), U(x, y - h, z) - U(x, y + h, z), U(x, y, z - h) - U(x, y, z + h)].map((v) => v / 2 / h), c = (v) => (v + g.half) * (size - 1) / 2 / g.half, a = [c(x), c(y), c(z)], o = a.map(Math.floor), got = [0, 0, 0];
      for (let m = 0; m < 8; m++) { const w = [0, 1, 2].reduce((q, d) => q * ((m >> d) & 1 ? a[d] - o[d] : 1 - a[d] + o[d]), 1), q = ((o[2] + (m >> 2 & 1)) * size + o[1] + (m >> 1 & 1)) * size + o[0] + (m & 1); for (let d = 0; d < 3; d++) got[d] += w * g.force[q * 3 + d]; }
      pairs.push([exact, got]); for (let d = 0; d < 3; d++) { dot += exact[d] * got[d]; gg += exact[d] ** 2; } }
    const scale = dot / gg; let e2 = 0, n2 = 0; for (const [a, b] of pairs) for (let d = 0; d < 3; d++) { e2 += (b[d] - scale * a[d]) ** 2; n2 += (scale * a[d]) ** 2; } err.push(Math.sqrt(e2 / n2));
  }
  assert.ok(err[0] > err[1] && err[1] > err[2] && err[1] < 0.09 && err[2] < 0.05, `grid errors ${err.map((v) => v.toFixed(3))}`); console.log('push, grid against exact math: off by', err.map((v) => (v * 100).toFixed(1) + '%').join(', '), 'at 40, 58 and 80 points'); }

// ---- Every named shape, grown from loose sand, on two grids.
for (const p of PRESETS.filter((q) => q.clumps)) for (const size of [48, 66]) {
  const s = settle({ freqHz: presetFrequency(p.id), layout: p.layout }, { size, grains: p.clumps > 30 ? 16000 : 9000 }), c = clumps(s);
  assert.equal(c.length, p.clumps, `${p.name} on a ${size} grid`);
  if (p.at) for (const q of c) close(Math.hypot(q.x, q.y, q.z), p.at, 0.02, `${p.name} distance from the middle`);
  const spots = c.map((q) => [q.x, q.y, q.z]);
  if (p.id === 'cube') for (const v of spots) { const m = v.map(Math.abs).sort((a, b) => a - b); assert.ok(angle(m, [0, 1, 1]) < 2.5, `cube clump off its edge middle: ${v}`); }
  if (p.id === 'sixty') for (const v of LAYOUTS.twelve.at) assert.equal(spots.filter((q) => angle(q, v) < 22).length, 5, 'five clumps around each speaker');
  if (p.id === 'squares') for (const v of LAYOUTS.six.at) assert.equal(spots.filter((q) => angle(q, v) < 31).length, 4, 'four clumps in front of each speaker');
  const loops = outlineOf(p.id).filter((l) => l.length > 2);
  if (p.id === 'cube') for (const v of spots) { const h = p.at / Math.SQRT2; assert.ok(v.filter((x) => Math.abs(Math.abs(x) - h) < 0.05).length === 2 && v.filter((x) => Math.abs(x) < 0.05).length === 1); }
  else if (loops.length) for (const v of spots) assert.ok(loops.flat().some((q) => Math.hypot(q[0] - v[0], q[1] - v[1], q[2] - v[2]) < 0.05), `${p.name}: the outline misses a clump`);
}
{ const s = settle({ freqHz: presetFrequency('shell'), layout: 'six' }); let r = 0, out = 0; for (let i = 0; i < s.count; i++) { const d = Math.hypot(...s.pos.subarray(i * 3, i * 3 + 3)); r += d / s.count; if (Math.abs(d - 0.586) < 0.05) out++; } close(r, presetById('shell').at, 0.02, 'hollow ball radius'); assert.ok(out > 0.9 * s.count); }
{ const s = settle({ freqHz: presetFrequency('rings'), layout: 'one', direction: [0, 1, 0] }); let on = 0; for (let i = 0; i < s.count; i++) { const [x, y, z] = s.pos.subarray(i * 3, i * 3 + 3); if (Math.hypot(Math.hypot(x, z) - 0.545, Math.abs(y) - 0.478) < 0.07) on++; } assert.ok(on > 0.93 * s.count, `two rings hold ${on / s.count}`); }

// ---- One speaker can only make round patterns, and the pattern turns with the speaker.
{ const d = speakerDirection(40, 25), f = soundField({ freqHz: 1900, layout: 'one', direction: d }), at = makeEvaluator(f), side = Math.hypot(d[1], d[2]), e = [0, d[2] / side, -d[1] / side], g = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]], u = [];
  for (let i = 0; i < 9; i++) { const t = i * 0.7, q = [0, 1, 2].map((k) => 0.3 * d[k] + 0.55 * (Math.cos(t) * e[k] + Math.sin(t) * g[k])); u.push(potential(at(...q), f.kR)); }
  assert.ok(Math.max(...u) - Math.min(...u) < 1e-9 * Math.abs(u[0]) + 1e-12, 'one speaker is not round'); close(angle(d, [0, 1, 0]), 65, 1e-6, 'speaker height'); }

// ---- Same pitch, different speakers, different shape. Between ringing pitches the push is weak but still moves the sand.
assert.equal(presetFrequency('rings'), presetFrequency('square')); assert.equal(presetFrequency('hexagon'), presetFrequency('cube'));
for (const p of PRESETS.filter((q) => q.layout)) assert.ok(pushShare({ freqHz: presetFrequency(p.id), layout: p.layout }) > 0.9, `${p.name} should ring`);
{ const weak = { freqHz: 659.26, layout: 'one' }, share = pushShare(weak); assert.ok(share < 0.1, `E5 should be weak, got ${share}`); assert.ok(shownPull(share) >= 0.3 && shownPull(1) === 1);
  const s = makeSand(4000, 5), was = s.pos.slice(), g = forceGrid(weak, 48); for (let i = 0; i < 240; i++) stepSand(s, g, 1 / 60, { pull: shownPull(share) }); let moved = 0; for (let i = 0; i < s.count; i++) if (Math.hypot(s.pos[i * 3] - was[i * 3], s.pos[i * 3 + 1] - was[i * 3 + 1], s.pos[i * 3 + 2] - was[i * 3 + 2]) > 0.1) moved++; assert.ok(moved > 0.7 * s.count, `a weak note moved only ${moved} of ${s.count} grains`); }

// ---- Labels come from the speakers and the pitch, not from the last button.
assert.equal(shapeOf({ on: true, layout: 'eight', freqHz: presetFrequency('cube') }).id, 'cube'); assert.equal(shapeOf({ on: true, layout: 'one', freqHz: presetFrequency('cube') }).name, 'Rings');
assert.equal(shapeOf({ on: true, layout: 'eight', freqHz: 659.26 }).name, 'Mixed pattern'); assert.equal(shapeOf({ on: false, layout: 'eight', freqHz: presetFrequency('cube') }).id, 'cloud');

// ---- Sand: amount, walls, gravity, and a fresh start that does not remember the last pattern.
{ const s = makeSand(800, 4); let before = 0; for (let i = 0; i < s.count; i++) before += Math.hypot(...s.pos.subarray(i * 3, i * 3 + 3)); before /= s.count; shiftSandRadius(s, 0.1); let after = 0; for (let i = 0; i < s.count; i++) after += Math.hypot(...s.pos.subarray(i * 3, i * 3 + 3)); after /= s.count; assert.ok(after > before + 0.08, `a kick should push the sand out, ${before} to ${after}`); shiftSandRadius(s, -0.1); let back = 0; for (let i = 0; i < s.count; i++) back += Math.hypot(...s.pos.subarray(i * 3, i * 3 + 3)); back /= s.count; close(back, before, 0.01, 'the sand should come back after the kick'); }
{ const s = settle({ freqHz: presetFrequency('ball'), layout: 'one' }, { seconds: 10 }), r = []; for (let i = 0; i < s.count; i++) r.push(Math.hypot(...s.pos.subarray(i * 3, i * 3 + 3))); r.sort((a, b) => a - b); close(r[Math.floor(s.count * 0.9)], Math.cbrt(0.0045) * Math.cbrt(0.9), 0.025, 'size of one ball');
  const t = makeSand(s.count, 9); for (let i = 0; i < 40; i++) { shakeLoose(s, 1 / 60); shakeLoose(t, 1 / 60); } let far = 0; for (let i = 0; i < s.count * 3; i++) far = Math.max(far, Math.abs(s.pos[i] - t.pos[i])); assert.ok(far < 0.02, `shaken sand still remembers: ${far}`);
  for (let i = 0; i < 240; i++) fallSand(s, 1 / 60, i / 60); let low = 0; for (let i = 0; i < s.count; i++) { const [x, y, z] = s.pos.subarray(i * 3, i * 3 + 3); assert.ok(Number.isFinite(x + y + z) && Math.hypot(x, y, z) < 1); low += y / s.count; } assert.ok(low < -0.93, `sand should lie at the bottom, mean height ${low}`); }

// ---- Sound map, table, notes, evidence.
{ const c = soundSlice({ freqHz: presetFrequency('cube'), layout: 'eight' }), v = c.values.filter(Number.isFinite); assert.ok(Math.min(...v) < -0.3 && Math.max(...v) > 0.3, 'the map should show both pushes'); }
assert.equal(modeTable().length, 8); assert.equal(nearestNote(440).name, 'A4'); assert.equal(nearestNote(presetFrequency('rings')).name, 'G♯5');
assert.throws(() => soundField({ freqHz: -3 })); assert.throws(() => stepSand(makeSand(3), forceGrid(null, 8), -1));
validateManifest(EVIDENCE); assert.ok(EVIDENCE.sources.every((s) => !s.url.includes('0041-624X(62)')));
{ const k = 2 * Math.PI * 1120 / AIR.speed, pa = Math.sqrt(SAND.density * 9.81 * AIR.density * AIR.speed ** 2 * 8 / 5 / k); close(20 * Math.log10(pa / Math.SQRT2 / 2e-5), 175, 3, 'decibels to hold sand up on Earth'); }
console.log('sand-core tests passed');
