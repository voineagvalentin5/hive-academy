import assert from 'node:assert/strict';
import { alongPath, handSpeed, inReach, pointOf, punchIn, sceneFor, SCENES, simplify, throwSpin, toAngles, toPoint, turnTime, MOVES } from './moves.mjs';
import { FIVE_ONE, speakerGains, wavFile } from './files.mjs';
const near = (a, b, e = 1e-6, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} is not ${b}`), same = (p, q, e) => p.forEach((v, i) => near(v, q[i], e));
// directions
same(toPoint(0, 0, 2), [0, 0, -2]); same(toPoint(90, 0, 1), [1, 0, 0]); same(toPoint(-90, 0, 1), [-1, 0, 0]); same(toPoint(0, 90, 1), [0, 1, 0]);
for (const [az, el, r] of [[33, 12, 1.4], [-170, -40, 3], [91, 60, 0.5]]) { const b = toAngles(toPoint(az, el, r)); near(b.az, az, 1e-9); near(b.el, el, 1e-9); near(b.r, r, 1e-9); }
near(Math.hypot(...inReach([0.01, 0, 0])), 0.35); near(Math.hypot(...inReach([30, 0, 0])), 8);
// every move starts where the stem was put, keeps its distance, and ends the song where it began
for (const move of Object.keys(MOVES)) for (const from of [0, 7.3]) { const s = { move, az: 20, el: 10, r: 1.5, period: 7, way: -1, from }; same(pointOf(s, from, 48), toPoint(20, 10, 1.5), 1e-9); same(pointOf(s, 0, 48), pointOf(s, 48, 48), 1e-6); for (let t = 0; t < 48; t += 0.7) near(Math.hypot(...pointOf(s, t, 48)), 1.5, 1e-9, move); }
near(turnTime(7, 48), 48 / 7); near(turnTime(100, 48), 48);
{ const s = { move: 'circle', az: 0, el: 0, r: 1, period: 8, way: 1, from: 0 }; same(pointOf(s, 2, 48), [1, 0, 0]); same(pointOf(s, 4, 48), [0, 0, 1]); same(pointOf({ ...s, way: -1 }, 2, 48), [-1, 0, 0]); same(pointOf({ ...s, move: 'over' }, 4, 48), [0, 0, 1]); same(pointOf({ ...s, move: 'over' }, 2, 48), [0, 1, 0]); }
// recorded moves
const take = Array.from({ length: 91 }, (_, i) => [10 + i / 30, Math.sin(i / 20), 0, -1 - i / 90]); const thin = simplify(take); assert.ok(thin.length < 30, `${thin.length} points`); for (const p of take) assert.ok(Math.hypot(...alongPath(thin, p[0]).map((v, j) => v - p[j + 1])) < 0.02);
const both = punchIn(take, [[11, 5, 0, 0], [11.5, 5, 1, 0]], 48); same(alongPath(both, 11.25), [5, 0.5, 0], 1e-9); same(alongPath(both, 10.5), alongPath(thin, 10.5), 0.03); same(alongPath(both, 12.6), alongPath(thin, 12.6), 0.03); assert.ok(both.every((p, i) => !i || p[0] >= both[i - 1][0]), 'in order of time');
{ const later = punchIn([[20, 1, 0, 0], [21, 2, 0, 0]], [[5, 0, 0, -1], [6, 0, 1, -1]], 48); same(alongPath(later, 15), [0, 1, -1], 1e-9); same(alongPath(later, 20), [1, 0, 0], 1e-9); }
// throwing
assert.equal(throwSpin([0, 0, -1], [0.1, 0, 0]), null); assert.equal(throwSpin([0, 0, -1], [2, 0, 0]).way, 1); assert.equal(throwSpin([0, 0, -1], [-2, 0, 0]).way, -1); near(throwSpin([0, 0, -1], [2, 0, 0]).period, Math.PI, 1e-9); assert.equal(throwSpin([0, 0, -1], [0, 3, 0]), null);
{ const p = [0, 0, -1], spin = throwSpin(p, [1.5, 0, 0]), s = { move: 'circle', az: 0, el: 0, r: 1, from: 0, ...spin }; assert.ok(pointOf(s, 0.1, 480)[0] > 0.1, 'it goes on in the direction of the hand'); }
{ const line = (gap) => Array.from({ length: 8 }, (_, i) => [i * gap, 2 * i * gap, 0, -1]); for (const gap of [0.008, 0.016, 0.13]) { const t = line(gap), end = t[7][0]; same(handSpeed(t, end + gap * 0.7), [2, 0, 0], 1e-6); same(handSpeed(t, end + 0.4), [0, 0, 0]); } same(handSpeed([[0, 0, 0, 0]], 0), [0, 0, 0]); }
// ready-made places
const names = ['Drums', 'Bass', 'Keys', 'Plucks', 'Lead', 'Choir'].map((name) => ({ name })); for (const id of Object.keys(SCENES)) { const a = sceneFor(id, names); assert.equal(a.length, 6); for (const s of a) assert.ok(MOVES[s.move] && s.r >= 0.35 && Math.abs(s.az) <= 180); const spots = a.map((s) => toPoint(s.az, s.el, s.r)); spots.forEach((p, i) => spots.slice(i + 1).forEach((q) => assert.ok(id === 'planets' || Math.hypot(...p.map((v, k) => v - q[k])) > 0.36, `${id}: two stems in one place`))); }
// 5.1: a speaker's own direction uses only that speaker, loudness is even all around, nothing goes to the low channel
FIVE_ONE.angles.forEach((a, i) => { if (a === null) return; const g = speakerGains(toPoint(a, 0, 1)); near(g[i], 1, 1e-6); near(g.reduce((s, v) => s + v * v, 0), 1, 1e-6); });
for (let a = -180; a < 180; a += 7) for (const el of [0, 40, 90, -30]) for (const r of [0.5, 1, 4]) { const g = speakerGains(toPoint(a, el, r)); near(g.reduce((s, v) => s + v * v, 0), 1 / Math.max(1, r) ** 2, 1e-5, `at ${a}`); assert.equal(g[3], 0); assert.ok(g.every((v) => v >= -1e-6)); }
{ const g = speakerGains(toPoint(180, 0, 1)); near(g[4], g[5], 1e-6); near(g[0] + g[1] + g[2], 0, 1e-6); }
// files
{ const x = Float32Array.from({ length: 4410 }, (_, i) => 0.5 * Math.sin(i / 10)), two = wavFile([x, x.map((v) => -v)], 44100), v = new DataView(two.buffer); assert.equal(two.buffer.byteLength, 44 + 4410 * 4); assert.equal(v.getUint16(20, true), 1); assert.equal(v.getUint32(40, true), 4410 * 4); near(v.getInt16(44 + 4 * 100, true) / 32767, x[100], 1e-4); assert.equal(two.gain, 1);
  const six = wavFile([x, x, x, new Float32Array(4410), x, x], 44100), w = new DataView(six.buffer); assert.equal(w.getUint16(20, true), 0xfffe); assert.equal(w.getUint16(22, true), 6); assert.equal(w.getUint32(40, true), 0x3f); assert.equal(w.getInt16(68 + 12 * 50 + 6, true), 0); assert.ok(wavFile([x.map((v) => v * 4)], 44100).gain < 0.5); if (process.argv[2]) (await import('node:fs')).writeFileSync(process.argv[2], new Uint8Array(six.buffer)); }
console.log('studio tests passed');
