// Where a stem is at any moment of the song. Everything depends only on the song's time, so what you hear live and what
// is saved to a file are the same. Meters; the listener is at 0, 0, 0 and faces -z; x is right, y is up.
const RAD = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const NEAR = 0.35, FAR = 8, wrap = (a) => ((a + 180) % 360 + 360) % 360 - 180;
export const MOVES = Object.freeze({
  still: { name: 'Stay', says: 'stays where you put it' }, circle: { name: 'Circle', says: 'circles around you' }, eight: { name: 'Figure 8', says: 'draws an eight in the air' },
  over: { name: 'Over the top', says: 'goes over your head and back' }, swing: { name: 'Swing', says: 'swings from side to side' }, path: { name: 'My moves', says: 'follows the moves you recorded' } });

export function toPoint(az, el, r) { const c = Math.cos(el * RAD) * r; return [c * Math.sin(az * RAD), Math.sin(el * RAD) * r, -c * Math.cos(az * RAD)]; }
export function toAngles([x, y, z]) { const r = Math.hypot(x, y, z); return { az: r ? Math.atan2(x, -z) / RAD : 0, el: r ? Math.asin(clamp(y / r, -1, 1)) / RAD : 0, r }; }
export const inReach = (p) => { const r = Math.hypot(...p); if (r >= NEAR && r <= FAR) return p; if (r < 1e-6) return [0, 0, -NEAR]; const k = clamp(r, NEAR, FAR) / r; return p.map((v) => v * k); };

// A whole number of turns fits into the song, so a loop has no jump.
export const turnTime = (seconds, song) => song / Math.max(1, Math.round(song / seconds));
export function pointOf(stem, t, song) {
  if (stem.move === 'path' && stem.path?.length) return alongPath(stem.path, t);
  if (stem.move === 'still' || !MOVES[stem.move] || stem.move === 'path') return toPoint(stem.az, stem.el, stem.r);
  const a = 2 * Math.PI * (t - (stem.from || 0)) / turnTime(stem.period, song) * (stem.way < 0 ? -1 : 1);      // zero at the moment you let go
  if (stem.move === 'circle') return toPoint(stem.az + a / RAD, stem.el, stem.r);
  if (stem.move === 'eight') return toPoint(stem.az + 75 * Math.sin(a), clamp(stem.el + 28 * Math.sin(2 * a), -85, 85), stem.r);
  if (stem.move === 'swing') return toPoint(stem.az + 70 * Math.sin(a), stem.el, stem.r);
  const lift = (90 - stem.el) * (1 - Math.cos(a)); return toPoint(stem.az, stem.el + lift, stem.r);              // past 90 degrees it comes down on the far side
}

// Recorded moves: a list of [seconds, x, y, z], sorted by time, straight lines in between.
export function alongPath(path, t) {
  let a = 0, b = path.length - 1; if (t <= path[a][0]) return path[a].slice(1); if (t >= path[b][0]) return path[b].slice(1);
  while (b - a > 1) { const m = (a + b) >> 1; if (path[m][0] <= t) a = m; else b = m; }
  const p = path[a], q = path[b], k = (t - p[0]) / (q[0] - p[0] || 1); return [1, 2, 3].map((i) => p[i] + (q[i] - p[i]) * k);
}
// Drops points that lie within "loose" meters of the straight line between their neighbors (in space and time).
export function simplify(path, loose = 0.012) {
  if (path.length < 3) return path; const keep = new Uint8Array(path.length), work = [[0, path.length - 1]]; keep[0] = keep[path.length - 1] = 1;
  while (work.length) { const [a, b] = work.pop(); let far = loose, at = -1; for (let i = a + 1; i < b; i++) { const k = (path[i][0] - path[a][0]) / (path[b][0] - path[a][0] || 1), d = Math.hypot(...[1, 2, 3].map((j) => path[a][j] + (path[b][j] - path[a][j]) * k - path[i][j])); if (d > far) { far = d; at = i; } } if (at > 0) { keep[at] = 1; work.push([a, at], [at, b]); } }
  return path.filter((_, i) => keep[i]);
}
// Puts one new take into the moves already there: the take replaces its own stretch of time, and the stem waits where the
// take ended until just before the older move goes on.
export function punchIn(old, take, song) {
  if (!take.length) return old || []; const a = take[0][0], b = take[take.length - 1][0], before = (old || []).filter((p) => p[0] < a), after = (old || []).filter((p) => p[0] > b), out = [...before];
  if (before.length && a - before[before.length - 1][0] > 0.35) out.push([a - 0.3, ...before[before.length - 1].slice(1)]);
  out.push(...simplify(take)); if (after.length && after[0][0] - b > 0.35) out.push([after[0][0] - 0.3, ...take[take.length - 1].slice(1)]); out.push(...after);
  return out.filter((p) => p[0] >= 0 && p[0] <= song);
}
// Letting go of a stem while your hand is moving sets it circling. "speed" is the hand's movement in meters a second.
export function throwSpin(point, speed) {
  const flat = point[0] ** 2 + point[2] ** 2; if (flat < 0.04) return null; const spin = (point[0] * speed[2] - point[2] * speed[0]) / flat;           // radians a second, clockwise from above
  if (Math.abs(spin) < 0.6 || Math.abs(spin) * Math.sqrt(flat) < 0.7) return null; return { way: spin > 0 ? 1 : -1, period: clamp(2 * Math.PI / Math.abs(spin), 2.5, 24) };
}

// The hand's speed at the end of a trail of [seconds, x, y, z]: the last tenth of a second, or the last three points when
// the device draws slowly. A hand that stopped before letting go has no speed.
export function handSpeed(trail, end) {
  const n = trail.length, last = trail[n - 1]; if (n < 3 || end - last[0] > Math.max(0.08, 1.5 * (last[0] - trail[n - 2][0]))) return [0, 0, 0];
  let k = n - 3; while (k > 0 && last[0] - trail[k][0] < 0.1) k--; const d = last[0] - trail[k][0]; return d > 0.005 ? [1, 2, 3].map((j) => (last[j] - trail[k][j]) / d) : [0, 0, 0];
}

// Ready-made places for a whole song.
export const SCENES = Object.freeze({
  stage: { name: 'On a stage', says: 'Everyone in front of you, like a band.' }, around: { name: 'All around', says: 'The parts stand in a ring and you are in the middle.' },
  orbit: { name: '8D orbit', says: 'The whole song circles you together. This is the well-known 8D sound.' }, planets: { name: 'Planets', says: 'Every part has its own orbit, speed and height.' } });
export function sceneFor(id, stems) {
  const n = stems.length, low = (s) => /drum|bass|beat|kick/i.test(s.name);
  return stems.map((s, i) => { const k = n > 1 ? i / (n - 1) : 0.5, base = { move: 'still', way: 1, from: 0, path: null, period: 12 };
    if (id === 'stage') return { ...base, az: Math.round(-55 + 110 * k), el: low(s) ? -8 : 6, r: low(s) ? 2 : 1.7 };
    if (id === 'around') return { ...base, az: wrap(Math.round(i * 360 / n)), el: i % 2 ? 18 : -4, r: 1.6 };
    if (id === 'orbit') return { ...base, move: 'circle', az: wrap(Math.round(-40 + 80 * k)), el: 0, r: 1.5, period: 10 };
    return low(s) ? { ...base, move: 'swing', az: i % 2 ? 40 : -10, el: i % 2 ? -24 : 2, r: i % 2 ? 1.4 : 1.9, period: 16, way: i % 2 ? -1 : 1 } : { ...base, move: ['circle', 'eight', 'circle', 'over'][i % 4], az: wrap(Math.round(i * 137.5)), el: [10, 0, 35, 0][i % 4], r: 1.2 + 0.25 * (i % 4), period: [8, 12, 16, 10][i % 4], way: i % 2 ? -1 : 1 }; });
}
