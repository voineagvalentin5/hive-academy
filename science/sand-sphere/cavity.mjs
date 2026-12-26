// Sand Sphere: the sound inside the glass, and the push it gives a grain.
// No DOM, no Three.js, no network. The page, its worker and the tests all use this file.
//
// Sound. Small round speakers sit on the inner wall of a rigid sphere and all play one pitch. The pressure is the
// exact series for that problem, p = sum over l of A_l j_l(kr) V_l(direction), with V_l set by where the speakers are
// and whether they push together or take turns, and A_l = 1 / (j_l'(kR) + i b j_l(kR)). b is a small loss at the wall.
//
// Force. A grain much smaller than the wavelength feels Gor'kov's potential,
//   U  ~  f1 <p^2> / (rho c^2)  -  (3/2) f2 rho <v^2>.
// The first part pushes it out of loud places. The second pulls it to where the air moves fastest, and for a grain as
// heavy as sand (f2 close to 1) it is just as important. Lengths are in sphere radii, so kR is the only wave number.

export const AIR = Object.freeze({ density: 1.204, speed: 343 });
export const SAND = Object.freeze({ density: 2650, stiffness: 3.7e10, note: 'quartz' });
export const RADIUS_M = 0.22;
// Real glass rings much more sharply. This broader ring lets nearby notes still move the sand.
export const WALL_LOSS = 0.02;
export const SPEAKER_HALF_ANGLE = 12 * Math.PI / 180;

export const F1 = 1 - AIR.density * AIR.speed ** 2 / SAND.stiffness;
export const F2 = 2 * (SAND.density - AIR.density) / (2 * SAND.density + AIR.density);

export const frequencyHz = (kR, radiusM = RADIUS_M, speed = AIR.speed) => speed * kR / (2 * Math.PI * radiusM);
export const kRadius = (freqHz, radiusM = RADIUS_M, speed = AIR.speed) => 2 * Math.PI * freqHz * radiusM / speed;

// j_0 .. j_L at one x, by downward recurrence scaled to the closed forms of j_0 or j_1.
export function besselRow(L, x) {
  const out = new Float64Array(L + 1);
  if (Math.abs(x) < 1e-9) { out[0] = 1; if (L > 0) out[1] = x / 3; return out; }
  const top = L + Math.ceil(Math.abs(x)) + 24;
  let next = 0, cur = 1e-280;
  for (let n = top; n > 0; n--) {
    const down = ((2 * n + 1) / x) * cur - next;
    next = cur; cur = down;
    if (n - 1 <= L) out[n - 1] = cur;
    if (Math.abs(cur) > 1e200) { cur *= 1e-200; next *= 1e-200; for (let m = n - 1; m <= L; m++) out[m] *= 1e-200; }
  }
  const j0 = Math.sin(x) / x, j1 = Math.sin(x) / (x * x) - Math.cos(x) / x;
  const s = Math.abs(j0) > Math.abs(j1) ? j0 / cur : j1 / (L > 0 ? out[1] : next);
  for (let l = 0; l <= L; l++) out[l] *= s;
  return out;
}
export const besselPrime = (row, l, x) => (l === 0 ? -row[1] : row[l - 1] - (l + 1) / x * row[l]);

const rootCache = new Map();
// n-th pitch at which wave family l rings, as kR (zero of j_l' above zero).
export function ringingRoot(l, n) {
  const key = l + ':' + n;
  if (rootCache.has(key)) return rootCache.get(key);
  const f = (x) => besselPrime(besselRow(l + 1, x), l, x);
  let count = 0, a = 0.4, fa = f(a);
  for (let b = 0.42; b < 60; b += 0.02) {
    const fb = f(b);
    if (fa * fb <= 0) {
      let lo = a, hi = b, flo = fa;
      for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2, fm = f(m); if (flo * fm <= 0) hi = m; else { lo = m; flo = fm; } }
      if (++count === n) { rootCache.set(key, (lo + hi) / 2); return (lo + hi) / 2; }
    }
    a = b; fa = fb;
  }
  throw RangeError(`No ringing pitch ${n} for family ${l}`);
}

const unit = (v) => { const n = Math.hypot(...v); return v.map((x) => x / n); };
const G = (1 + Math.sqrt(5)) / 2;
const around = (n) => Array.from({ length: n }, (_, i) => [Math.cos(2 * Math.PI * i / n), 0, Math.sin(2 * Math.PI * i / n)]);
const corners = []; for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) corners.push(unit([x, y, z]));
const twelve = []; for (const a of [-1, 1]) for (const b of [-1, 1]) twelve.push(unit([0, a, b * G]), unit([a, b * G, 0]), unit([b * G, 0, a]));

// sign +1 and -1: while one pushes in, the other pulls back.
export const LAYOUTS = Object.freeze({
  one: { name: 'One', at: [[0, 1, 0]], sign: [1], note: 'one speaker', plane: null },
  square: { name: 'Four, taking turns', at: around(4), sign: [1, -1, 1, -1], note: 'four speakers around the middle, taking turns', plane: [[1, 0, 0], [0, 0, -1]] },
  hexagon: { name: 'Six, taking turns', at: around(6), sign: [1, -1, 1, -1, 1, -1], note: 'six speakers around the middle, taking turns', plane: [[1, 0, 0], [0, 0, -1]] },
  six: { name: 'Six together', at: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], sign: [1, 1, 1, 1, 1, 1], note: 'six speakers, one on each side, pushing together', plane: [[Math.SQRT1_2, 0, -Math.SQRT1_2], [0, 1, 0]] },
  eight: { name: 'Eight, taking turns', at: corners, sign: corners.map((v) => Math.sign(v[0] * v[1] * v[2])), note: 'eight speakers at the corners of a cube, neighbors taking turns', plane: [[1, 0, 0], [0, Math.SQRT1_2, -Math.SQRT1_2]] },
  twelve: { name: 'Twelve together', at: twelve, sign: twelve.map(() => 1), note: 'twelve evenly spaced speakers pushing together', plane: [[1, 0, 0], [0, 1, 0]] }
});

function legendreRow(L, c) {
  const p = new Float64Array(L + 2); p[0] = 1; p[1] = c;
  for (let l = 1; l <= L; l++) p[l + 1] = ((2 * l + 1) * c * p[l] - l * p[l - 1]) / (l + 1);
  return p;
}

// Everything about one pitch and one set of speakers that does not depend on the place inside the sphere.
export function soundField({ freqHz, layout = 'one', direction = null, loss = WALL_LOSS, radiusM = RADIUS_M, speed = AIR.speed }) {
  const def = LAYOUTS[layout];
  if (!def) throw RangeError('Unknown speaker layout');
  if (!(freqHz > 0) || !Number.isFinite(freqHz)) throw RangeError('Frequency must be positive');
  const at = layout === 'one' && direction ? [unit(direction)] : def.at, sign = def.sign;
  const kR = kRadius(freqHz, radiusM, speed), L = Math.ceil(kR) + 8, wall = besselRow(L + 1, kR);
  const cap = legendreRow(L + 1, Math.cos(SPEAKER_HALF_ANGLE)), open = 1 - Math.cos(SPEAKER_HALF_ANGLE);
  const all = [], together = new Float64Array(L + 1);
  for (let a = 0; a < at.length; a++) for (let b = 0; b < at.length; b++) {
    const row = legendreRow(L, at[a][0] * at[b][0] + at[a][1] * at[b][1] + at[a][2] * at[b][2]);
    for (let l = 0; l <= L; l++) together[l] += sign[a] * sign[b] * row[l];
  }
  for (let l = 0; l <= L; l++) {
    const power = together[l];
    const size = l === 0 ? 1 : (cap[l - 1] - cap[l + 1]) / ((2 * l + 1) * open);
    const spread = Math.sqrt(Math.max(0, power * (2 * l + 1))) * Math.abs(size);      // rms of V_l over directions
    const re = besselPrime(wall, l, kR), im = loss * wall[l], d = re * re + im * im;
    all.push({ l, gain: (2 * l + 1) * size, spread, re: re / d, im: -im / d, wall: spread * Math.abs(wall[l]) / Math.sqrt(d), wallJ: wall[l] });
  }
  const top = Math.max(...all.map((m) => m.wall));
  const modes = all.filter((m) => m.wall > top * 2e-3);
  let w2 = 0, ref = 0;
  for (const m of modes) { w2 += m.wall ** 2; ref += (m.wall * m.spread) ** 2; }
  const reference = Math.sqrt(ref / w2) / loss;                                        // wall loudness if the leading family rang fully
  const lead = modes.reduce((a, b) => (b.wall > a.wall ? b : a));
  return { freqHz, kR, L: Math.max(...modes.map((m) => m.l)), at, sign, modes, reference, answer: Math.sqrt(w2) / reference, lead: lead.l };
}

// Pressure (complex) and its gradient at one point, exactly. Used by the tests and to fill the grid.
export function makeEvaluator(field, rMax = 1.2) {
  const { modes, L, kR, at, sign, reference } = field, N = 1600, M = modes.length;
  const J = new Float64Array((N + 1) * M), D = new Float64Array((N + 1) * M), Q = new Float64Array((N + 1) * M);
  for (let i = 0; i <= N; i++) {
    const r = Math.max(1e-6, i / N * rMax), x = kR * r, row = besselRow(L + 1, x);
    for (let m = 0; m < M; m++) { const l = modes[m].l, g = modes[m].gain / reference; J[i * M + m] = row[l] * g; D[i * M + m] = kR * besselPrime(row, l, x) * g; Q[i * M + m] = row[l] / r * g; }
  }
  const want = new Int32Array(L + 1).fill(-1); modes.forEach((m, i) => { want[m.l] = i; });
  const sP = new Float64Array(M), sD = new Float64Array(M), gx = new Float64Array(M), gy = new Float64Array(M), gz = new Float64Array(M), out = new Float64Array(8);
  return (x, y, z) => {
    const r = Math.hypot(x, y, z), ux = r > 1e-9 ? x / r : 0, uy = r > 1e-9 ? y / r : 0, uz = r > 1e-9 ? z / r : 1;
    sP.fill(0); sD.fill(0); gx.fill(0); gy.fill(0); gz.fill(0);
    for (let s = 0; s < at.length; s++) {
      const a = at[s], c = Math.max(-1, Math.min(1, ux * a[0] + uy * a[1] + uz * a[2])), w = sign[s];
      let p0 = 1, p1 = c, d0 = 0, d1 = 1;
      for (let l = 0; l <= L; l++) {
        const P = l === 0 ? 1 : p1, d = l === 0 ? 0 : d1, m = want[l];
        if (m >= 0) { sP[m] += w * P; sD[m] += w * d * c; gx[m] += w * d * a[0]; gy[m] += w * d * a[1]; gz[m] += w * d * a[2]; }
        if (l > 0) { const pn = ((2 * l + 1) * c * p1 - l * p0) / (l + 1), dn = d0 + (2 * l + 1) * p1; p0 = p1; p1 = pn; d0 = d1; d1 = dn; }
      }
    }
    const t = Math.min(N - 1e-6, r / rMax * N), i = t | 0, f = t - i, A = i * M, B = A + M;
    let pr = 0, pi = 0, xr = 0, xi = 0, yr = 0, yi = 0, zr = 0, zi = 0;
    for (let m = 0; m < M; m++) {
      const j = J[A + m] * (1 - f) + J[B + m] * f, d = D[A + m] * (1 - f) + D[B + m] * f, q = Q[A + m] * (1 - f) + Q[B + m] * f;
      const v = j * sP[m], radial = d * sP[m] - q * sD[m], X = radial * ux + q * gx[m], Y = radial * uy + q * gy[m], Z = radial * uz + q * gz[m], re = modes[m].re, im = modes[m].im;
      pr += re * v; pi += im * v; xr += re * X; xi += im * X; yr += re * Y; yi += im * Y; zr += re * Z; zi += im * Z;
    }
    out[0] = pr; out[1] = pi; out[2] = xr; out[3] = xi; out[4] = yr; out[5] = yi; out[6] = zr; out[7] = zi;
    return out;
  };
}

// Gor'kov's potential for sand, in units of the reference pressure squared. Loud and still is high; quiet and fast-moving is low.
export function potential(e, kR, f1 = F1, f2 = F2) {
  return f1 * (e[0] * e[0] + e[1] * e[1]) - 1.5 * f2 * (e[2] * e[2] + e[3] * e[3] + e[4] * e[4] + e[5] * e[5] + e[6] * e[6] + e[7] * e[7]) / (kR * kR);
}

// The pull on a grain, worked out on a grid that reaches a little past the glass and scaled so that its usual size is 1
// (a middle value, so the strong push right beside a speaker does not count for the whole sphere).
// "answer" says how strongly the sphere rings at this pitch: 1 on a ringing pitch, less between. The true pull goes with
// its square.
export function forceGrid(spec, size = 60) {
  const n = size, half = 1.08, h = 2 * half / (n - 1), force = new Float32Array(n * n * n * 3);
  if (!spec || !(spec.freqHz > 0)) return { n, half, force, answer: 0, lead: 0, silent: true };
  const field = soundField(spec), at = makeEvaluator(field, half * 1.75), U = new Float32Array(n * n * n), edge = 1 + 2.4 * h;
  for (let k = 0, q = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++, q++) {
    const x = i * h - half, y = j * h - half, z = k * h - half;
    if (x * x + y * y + z * z < edge * edge) U[q] = potential(at(x, y, z), field.kR);
  }
  const typical = [], lim = 1 + 1.2 * h;
  for (let k = 1; k < n - 1; k++) for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
    const x = i * h - half, y = j * h - half, z = k * h - half, r2 = x * x + y * y + z * z;
    if (r2 > lim * lim) continue;
    const q = (k * n + j) * n + i, a = (U[q - 1] - U[q + 1]) / (2 * h), b = (U[q - n] - U[q + n]) / (2 * h), c = (U[q - n * n] - U[q + n * n]) / (2 * h);
    force[q * 3] = a; force[q * 3 + 1] = b; force[q * 3 + 2] = c;
    if (r2 < 0.92 && q % 7 === 0) typical.push(a * a + b * b + c * c);
  }
  typical.sort((a, b) => a - b); const s = 0.8 / Math.sqrt(typical[typical.length >> 1]);
  for (let q = 0; q < force.length; q++) force[q] *= s;
  return { n, half, force, answer: field.answer, lead: field.lead, freqHz: field.freqHz };
}

// One flat cut through the sphere, for the "why here?" picture. +1 is where sand is pushed out hardest (loud, still air);
// -1 is where it is pulled in hardest (quiet, fast air). NaN lies outside the glass.
export function soundSlice(spec, size = 200) {
  const field = soundField(spec), at = makeEvaluator(field, 1.05), out = new Float32Array(size * size).fill(NaN);
  let [u, v] = LAYOUTS[spec.layout || 'one'].plane || [];
  if (!u) { v = field.at[0]; const side = Math.abs(v[2]) < 0.95 ? [0, 0, 1] : [1, 0, 0]; u = unit([v[1] * side[2] - v[2] * side[1], v[2] * side[0] - v[0] * side[2], v[0] * side[1] - v[1] * side[0]]); }
  let top = 0;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const a = (i + 0.5) / size * 2 - 1, b = (j + 0.5) / size * 2 - 1; if (a * a + b * b > 1.02) continue;
    const w = potential(at(a * u[0] + b * v[0], a * u[1] + b * v[1], a * u[2] + b * v[2]), field.kR); out[j * size + i] = w; if (Math.abs(w) > top) top = Math.abs(w);
  }
  for (let i = 0; i < out.length; i++) out[i] /= top;
  return { size, values: out, u, v };
}
