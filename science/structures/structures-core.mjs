// Strong Shapes: the mechanics. No DOM and no Three.js here, so every number on the page can be tested in Node.
//
// Model: a sheet of cells is a 2D frame. Every wall is one Euler-Bernoulli beam-column of unit depth, rigidly joined
// to its neighbours, linear and small-deflection. Cells have area 1 and shapes are compared at the same relative
// density: the same mass of the same wall material for the same size of sheet.
// Units: lengths in cell units, stress and modulus in MPa (N/mm2), density in kg/m3.

export const SHAPES = {
  hexagon:  { name: 'Hexagon',  k: 2 / Math.sqrt(3), l: Math.sqrt(2 / (3 * Math.sqrt(3))) },
  square:   { name: 'Square',   k: 2,                l: 1 },
  triangle: { name: 'Triangle', k: 2 * Math.sqrt(3), l: Math.sqrt(4 / Math.sqrt(3)) },
  // Tri-comb (our nickname): a triangle sheet with every third corner of every third row taken out. Each missing corner leaves a hexagon, and a
  // repeat holds 12 triangles and 1 hexagon on 21 walls, so the 13 cells have area 1 on average. Picked by the search in tools/structures-mix.
  // Not a new pattern: Markou and others (2026) study a triangle and hexagon lattice with the same weight formula, 14 sqrt(3)/9 t/l.
  mix:      { name: 'Tri-comb', k: 14 / (3 * Math.sqrt(3)), l: Math.sqrt(26 / (9 * Math.sqrt(3))) },
};
// Rounded, typical room-temperature values; real grades, prints and hives vary. Wax yield is near the 1.5 MPa published for
// Apis mellifera at 23 C. Published wax stiffness runs from tens to a few hundred MPa, so E here is a rough choice.
export const MATERIALS = {
  wax:       { name: 'Beeswax',         E: 50,     yield: 1.5, density: 960,  nu: 0.4 },
  pla:       { name: 'PLA plastic',     E: 3500,   yield: 55,  density: 1240, nu: 0.36 },
  aluminum: { name: 'Aluminum 5052',  E: 70000,  yield: 255, density: 2680, nu: 0.33 },
  steel:     { name: 'Mild steel',      E: 200000, yield: 275, density: 7850, nu: 0.29 },
  titanium:  { name: 'Titanium 6Al-4V', E: 114000, yield: 880, density: 4430, nu: 0.34 },
};
/** Wall length and thickness in an endless thin-walled sheet, where relative density rho = k t/l. */
export function wall(shape, rho) {
  const s = SHAPES[shape];
  if (!s) throw new RangeError('Unknown shape');
  if (!(rho > 0 && rho <= 0.3)) throw new RangeError('Relative density must be in (0, 0.3]');
  return { l: s.l, t: rho * s.l / s.k, slender: rho / s.k };
}
/** In the mix, is corner c of row r left out? Rooms open in rows 1, 4, 7..., so the rows against the plates stay whole. */
const room = (r, c) => { const a = c - Math.floor(r / 2); return (r + 2) % 3 === 0 && ((a % 3) + 3) % 3 === ROOM; }, ROOM = 1;
const key = (x, y) => `${Math.round(x * 1e4)},${Math.round(y * 1e4)}`;

/** A block of whole cells about `size` by `size` cell units: nodes [x, y] and walls [a, b]. */
export function lattice(shape, size = 9) {
  const { l } = SHAPES[shape], pts = new Map(), walls = new Map();
  const add = (P, Q) => {
    const a = key(...P), b = key(...Q); pts.set(a, P); pts.set(b, Q);
    walls.set(a < b ? `${a}|${b}` : `${b}|${a}`, a < b ? [a, b] : [b, a]);
  };
  if (shape === 'square') {
    const n = Math.round(size);
    for (let r = 0; r <= n; r++) for (let c = 0; c <= n; c++) { if (c < n) add([c, r], [c + 1, r]); if (r < n) add([c, r], [c, r + 1]); }
  } else if (shape === 'hexagon') {
    const w = Math.sqrt(3) * l, cols = Math.round(size / w), rows = Math.round((size / (1.5 * l) - 1) / 2) * 2 + 1;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols - (r % 2); c++) {
      const cx = (c + 0.5 + 0.5 * (r % 2)) * w, cy = r * 1.5 * l;
      const P = Array.from({ length: 6 }, (_, i) => { const q = Math.PI / 6 + i * Math.PI / 3; return [cx + l * Math.cos(q), cy + l * Math.sin(q)]; });
      P.forEach((p, i) => add(p, P[(i + 1) % 6]));
    }
  } else {
    const h = l * Math.sqrt(3) / 2, cols = Math.round(size / l), rows = 2 * Math.round(size / h / 2);
    const at = (r, c) => [(c + 0.5 * (r % 2)) * l, r * h], n = (r) => cols + 1 - (r % 2);
    const join = (r, c, R, C) => { if (shape !== 'mix' || !(room(r, c) || room(R, C))) add(at(r, c), at(R, C)); };
    for (let r = 0; r <= rows; r++) for (let c = 0; c < n(r); c++) {
      if (c + 1 < n(r)) join(r, c, r, c + 1);
      if (r < rows) for (const d of r % 2 ? [0, 1] : [-1, 0]) if (c + d >= 0 && c + d < n(r + 1)) join(r, c, r + 1, c + d);
    }
  }
  const P = [...pts.entries()].sort((p, q) => p[1][1] - q[1][1] || p[1][0] - q[1][0]);
  const x0 = Math.min(...P.map((p) => p[1][0])), y0 = P[0][1][1], id = new Map(P.map(([k], i) => [k, i]));
  const nodes = P.map(([, [x, y]]) => [x - x0, y - y0]);
  return { shape, nodes, walls: [...walls.values()].map(([p, q]) => [id.get(p), id.get(q)]), width: Math.max(...nodes.map((p) => p[0])), height: nodes.at(-1)[1] };
}

/** Wall thickness that makes a finite block weigh exactly rho times a solid one. Its edge walls are not shared, so it is a little thinner than in an endless sheet. */
export function fill(block, rho) {
  if (!(rho > 0 && rho <= 0.3)) throw new RangeError('Relative density must be in (0, 0.3]');
  return rho * block.width * block.height / (block.walls.length * SHAPES[block.shape].l);
}

/** Local stiffness (unit modulus, unit depth) and local geometric stiffness (per unit axial tension), both rotated to global axes. */
function element(dx, dy, t) {
  const L = Math.hypot(dx, dy), c = dx / L, s = dy / L, I = t ** 3 / 12;
  const a = t / L, b = 12 * I / L ** 3, d = 6 * I / L ** 2, e = 4 * I / L, f = 2 * I / L, g = 1.2 / L, h = 2 * L / 15, j = -L / 30;
  const k = [[a, 0, 0, -a, 0, 0], [0, b, d, 0, -b, d], [0, d, e, 0, -d, f], [-a, 0, 0, a, 0, 0], [0, -b, -d, 0, b, -d], [0, d, f, 0, -d, e]];
  const kg = [[0, 0, 0, 0, 0, 0], [0, g, 0.1, 0, -g, 0.1], [0, 0.1, h, 0, -0.1, j], [0, 0, 0, 0, 0, 0], [0, -g, -0.1, 0, g, -0.1], [0, 0.1, j, 0, -0.1, h]];
  const R = [[c, s, 0, 0, 0, 0], [-s, c, 0, 0, 0, 0], [0, 0, 1, 0, 0, 0], [0, 0, 0, c, s, 0], [0, 0, 0, -s, c, 0], [0, 0, 0, 0, 0, 1]];
  const turn = (m) => R.map((_, i) => R.map((__, q) => { let v = 0; for (let p = 0; p < 6; p++) if (R[p][i]) for (let r = 0; r < 6; r++) if (R[r][q]) v += R[p][i] * m[p][r] * R[r][q]; return v; }));
  return { k, R, K: turn(k), G: turn(kg) };
}
const mul = (m, v) => m.map((r) => r.reduce((q, x, i) => q + x * v[i], 0));

/** Banded Cholesky. rows[i][j - i + w - 1] holds entry (i, j) for i - w < j <= i. */
function factor(rows, w) {
  const n = rows.length;
  for (let i = 0; i < n; i++) {
    const A = rows[i], lo = Math.max(0, i - w + 1);
    for (let j = lo; j <= i; j++) {
      const B = rows[j], from = Math.max(lo, j - w + 1), oa = w - 1 - i, ob = w - 1 - j;
      let v = A[j + oa];
      for (let p = from; p < j; p++) v -= A[p + oa] * B[p + ob];
      if (j < i) A[j + oa] = v / B[w - 1];
      else { if (!(v > 1e-15)) throw new Error('The structure is a mechanism'); A[w - 1] = Math.sqrt(v); }
    }
  }
  return (f) => {
    const x = Float64Array.from(f);
    for (let i = 0; i < n; i++) { const A = rows[i]; for (let j = Math.max(0, i - w + 1); j < i; j++) x[i] -= A[j - i + w - 1] * x[j]; x[i] /= A[w - 1]; }
    for (let i = n - 1; i >= 0; i--) { const A = rows[i]; x[i] /= A[w - 1]; for (let j = Math.max(0, i - w + 1); j < i; j++) x[j] -= A[j - i + w - 1] * x[i]; }
    return x;
  };
}

/**
 * Test a block between two flat plates. load 'press': the top plate moves down, plates are frictionless.
 * load 'slide': both plates grip the sheet and the top one moves sideways without rising.
 * Results are for unit wall modulus and a plate movement of 1 cell unit; everything scales linearly from there.
 */
export function testBlock(block, t, load) {
  if (load !== 'press' && load !== 'slide') throw new RangeError('Unknown load');
  // Split each wall in two so that wall buckling is captured, then order by height to keep the matrix narrow.
  const raw = block.nodes.map((p, i) => ({ p, i })), mids = block.walls.map(([a, b], i) => ({ p: [(block.nodes[a][0] + block.nodes[b][0]) / 2, (block.nodes[a][1] + block.nodes[b][1]) / 2], i: raw.length + i }));
  const all = [...raw, ...mids].sort((a, b) => a.p[1] - b.p[1] || a.p[0] - b.p[0]), at = new Int32Array(all.length);
  all.forEach((q, i) => { at[q.i] = i; });
  const N = all.length, bars = [];
  block.walls.forEach(([a, b], w) => { const m = at[raw.length + w]; bars.push([at[a], m, w], [m, at[b], w]); });
  const fixed = new Map(), eps = 1e-6, top = [], bottom = [];
  all.forEach(({ p }, i) => { if (p[1] < eps) bottom.push(i); if (p[1] > block.height - eps) top.push(i); });
  for (const i of bottom) { fixed.set(3 * i + 1, 0); if (load === 'slide') { fixed.set(3 * i, 0); fixed.set(3 * i + 2, 0); } }
  for (const i of top) { fixed.set(3 * i + 1, load === 'press' ? -1 : 0); if (load === 'slide') { fixed.set(3 * i, 1); fixed.set(3 * i + 2, 0); } }
  if (load === 'press') fixed.set(3 * bottom[bottom.length >> 1], 0);
  const free = new Int32Array(3 * N).fill(-1); let n = 0;
  for (let i = 0; i < 3 * N; i++) if (!fixed.has(i)) free[i] = n++;
  const els = bars.map(([a, b, w]) => ({ a, b, w, dof: [3 * a, 3 * a + 1, 3 * a + 2, 3 * b, 3 * b + 1, 3 * b + 2], ...element(all[b].p[0] - all[a].p[0], all[b].p[1] - all[a].p[1], t) }));
  let band = 1;
  for (const e of els) { const q = e.dof.map((d) => free[d]).filter((d) => d >= 0); if (q.length) band = Math.max(band, Math.max(...q) - Math.min(...q) + 1); }
  const rows = Array.from({ length: n }, () => new Float64Array(band)), f = new Float64Array(n);
  for (const e of els) for (let i = 0; i < 6; i++) {
    const r = free[e.dof[i]]; if (r < 0) continue;
    for (let j = 0; j < 6; j++) { const c = free[e.dof[j]]; if (c < 0) f[r] -= e.K[i][j] * fixed.get(e.dof[j]); else if (c <= r) rows[r][c - r + band - 1] += e.K[i][j]; }
  }
  const solve = factor(rows, band), x = solve(f), u = new Float64Array(3 * N);
  for (let i = 0; i < 3 * N; i++) u[i] = free[i] < 0 ? fixed.get(i) : x[free[i]];
  const isTop = new Set(top), stress = new Float64Array(block.walls.length), axial = new Float64Array(block.walls.length);
  let force = 0, energy = 0;
  for (const e of els) {
    const v = e.dof.map((d) => u[d]), q = mul(e.k, mul(e.R, v)), g = mul(e.K, v); // end forces, local then global
    e.N = q[3]; energy += v.reduce((p, z, i) => p + z * g[i], 0) / 2;
    stress[e.w] = Math.max(stress[e.w], Math.abs(e.N) / t + 6 * Math.max(Math.abs(q[2]), Math.abs(q[5])) / t ** 2); axial[e.w] = e.N;
    for (const [end, o] of [[e.a, 0], [e.b, 3]]) if (isTop.has(end)) force += load === 'press' ? -g[o + 1] : g[o];
  }
  // Linear buckling: the smallest factor with (K + factor Kg) x = 0. Inverse iteration on the squared operator, because a
  // symmetric sheet can buckle at the same load pushed either way; the last step keeps the shape that belongs to this push.
  const at6 = (e, v) => e.dof.map((d) => (free[d] < 0 ? 0 : v[free[d]])), size = (v) => Math.sqrt(v.reduce((q, y) => q + y * y, 0));
  const pull = (v) => { const o = new Float64Array(n); for (const e of els) { const g = mul(e.G, at6(e, v)); for (let i = 0; i < 6; i++) if (free[e.dof[i]] >= 0) o[free[e.dof[i]]] += e.N * g[i]; } return solve(o); };
  let z = Float64Array.from({ length: n }, (_, i) => Math.sin(1 + i * 1.7) + 0.3), mu = 0;
  for (let i = 0; i < 150; i++) { const s = size(z); z = pull(pull(z.map((v) => v / s))); const m = Math.sqrt(size(z)), done = Math.abs(m - mu) < 1e-7 * m; mu = m; if (done) break; }
  const other = pull(z), mode = z.map((v, i) => v - other[i] / mu);
  let bend = 0, geo = 0; for (const e of els) { const v = at6(e, mode), k = mul(e.K, v), g = mul(e.G, v); for (let i = 0; i < 6; i++) { bend += v[i] * k[i]; geo += e.N * v[i] * g[i]; } }
  const buckle = mu > 1e-9 ? -bend / geo : Infinity; // nothing is squeezed, so nothing can buckle
  if (!(buckle > 0)) throw new Error('No buckling load found for this push');
  let far = 1e-30; for (let i = 0; i < 3 * N; i += 3) far = Math.max(far, Math.hypot(free[i] < 0 ? 0 : mode[free[i]], free[i + 1] < 0 ? 0 : mode[free[i + 1]]));
  const ends = (v, e) => [...v.slice(3 * e.a, 3 * e.a + 3), ...v.slice(3 * e.b, 3 * e.b + 3)], shape = Float64Array.from({ length: 3 * N }, (_, i) => (free[i] < 0 ? 0 : mode[free[i]] / far));
  return { load, t, force, energy, modulus: (force / block.width) * block.height, maxStress: Math.max(...stress), stress, axial, buckle,
    // For drawing, every half wall: end positions, then [u, v, rotation] at each end for the movement and for the buckled shape
    // (scaled so that its largest movement is 1; linear theory gives the shape but not the size).
    pieces: els.map((e) => ({ w: e.w, p: all[e.a].p, q: all[e.b].p, move: ends(u, e), buckled: ends(shape, e) })) };
}

/** In-plane moduli of an endless sheet, from one repeating cell with periodic boundaries (unit wall modulus). */
export function endlessSheet(shape, rho) {
  const { l, t } = wall(shape, rho), q = Math.sqrt(3) / 2;
  const E = shape === 'square' ? [[0, 0, l, 0], [0, 0, 0, l]] : shape === 'triangle' ? [[0, 0, l, 0], [0, 0, l / 2, q * l], [0, 0, -l / 2, q * l]] : [[0, 1, 0, l], [0, 1, q * l, -l / 2], [0, 1, -q * l, -l / 2]];
  if (shape === 'mix') { // eight corners repeat, on axes at 60 degrees; corner (0, 0) is the room
    const id = (a, b) => ((a + 3) % 3) * 3 + ((b + 3) % 3) - 1; E.length = 0;
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) for (const [x, y] of [[1, 0], [0, 1], [-1, 1]]) { const i = id(a, b), j = id(a + x, b + y); if (i >= 0 && j >= 0) E.push([i, j, (x + y / 2) * l, y * q * l]); }
  }
  const count = { hexagon: 2, mix: 8 }[shape] || 1, n = 3 * count - 2; // every corner turns, and every corner but the first moves
  const dof = (node) => (node === 0 ? [-1, -1, 0] : [3 * node - 2, 3 * node - 1, 3 * node]);
  const run = ([ex, ey, g]) => {
    const A = Array.from({ length: n }, () => new Float64Array(n + 1)), els = [];
    for (const [a, b, dx, dy] of E) {
      const { K } = element(dx, dy, t), jump = [0, 0, 0, ex * dx + g * dy / 2, ey * dy + g * dx / 2, 0], d = [...dof(a), ...dof(b)];
      els.push({ K, jump, d });
      for (let i = 0; i < 6; i++) if (d[i] >= 0) for (let j = 0; j < 6; j++) { if (d[j] >= 0) A[d[i]][d[j]] += K[i][j]; A[d[i]][n] -= K[i][j] * jump[j]; }
    }
    for (let i = 0; i < n; i++) for (let r = 0; r < n; r++) if (r !== i) { const m = A[r][i] / A[i][i]; for (let c = i; c <= n; c++) A[r][c] -= m * A[i][c]; }
    const x = A.map((r, i) => r[n] / r[i]);
    return els.map(({ K, jump, d }) => ({ K, v: jump.map((z, i) => z + (d[i] >= 0 ? x[d[i]] : 0)) }));
  };
  const cases = [run([1, 0, 0]), run([0, 1, 0]), run([0, 0, 1])];
  // A hexagon or square repeat covers one cell of area 1. One triangle corner serves two cells, and a repeat of the mix holds 13.
  const C = cases.map((p) => cases.map((r) => p.reduce((s, e, i) => s + e.v.reduce((w, z, k) => w + z * mul(e.K, r[i].v)[k], 0), 0)));
  for (const r of C) for (let i = 0; i < 3; i++) r[i] /= { triangle: 2, mix: 13 }[shape] || 1;
  const det = C[0][0] * C[1][1] - C[0][1] ** 2;
  return { E: det / C[0][0], G: C[2][2], poisson: C[0][1] / C[0][0] };
}

// Plate-buckling coefficient for long walls joined at their corners. Around a square or a hexagon neighbouring walls can bulge
// in and out by turns, so each acts as a simply supported plate: 4. Three walls around a triangle cannot take turns: 4.708.
// The mix, worked out the same way (tools/structures-mix/crinkle.py), comes between: 4.568.
export const CRINKLE = { hexagon: 4, square: 4, triangle: 4.708, mix: 4.568 };
/** Pressing along the tubes: the walls carry the load directly, until they crinkle (thin plates) or the material yields. */
export function alongTubes(shape, rho, material) {
  const m = MATERIALS[material], { slender } = wall(shape, rho);
  const crinkle = rho * CRINKLE[shape] * Math.PI ** 2 * m.E / (12 * (1 - m.nu ** 2)) * slender ** 2, crush = rho * m.yield;
  return { modulus: rho * m.E, crinkle, crush, limit: Math.min(crinkle, crush), mode: crinkle < crush ? 'walls crinkle' : 'material crushes' };
}
/** For drawing: how far each corner turns in the crinkled shape (+1/-1 by turns; 1, -1/2, -1/2 for triangles; +1, -1 or 0 in the mix) and its half wavelength. */
export function crinkledShape(block) {
  const { l } = SHAPES[block.shape], turn = new Array(block.nodes.length);
  if (block.shape === 'triangle') { const h = l * Math.sqrt(3) / 2; block.nodes.forEach(([x, y], i) => { const r = Math.round(y / h), a = Math.round(x / l - r / 2); turn[i] = (((a - r) % 3) + 3) % 3 ? -0.5 : 1; }); return { turn, half: 0.885 * l }; }
  if (block.shape === 'mix') {
    const h = l * Math.sqrt(3) / 2, by = [[0, 1, -1], [-1, 0, 1], [1, -1, 0]]; // measured from a room, on axes at 60 degrees
    block.nodes.forEach(([x, y], i) => { const r = Math.round(y / h), a = Math.round(x / l - r / 2) - ROOM; turn[i] = by[((a % 3) + 3) % 3][(r + 2) % 3]; });
    return { turn, half: 0.901 * l };
  }
  const near = block.nodes.map(() => []); for (const [a, b] of block.walls) { near[a].push(b); near[b].push(a); }
  turn[0] = 1; for (const queue = [0]; queue.length;) { const i = queue.pop(); for (const j of near[i]) if (turn[j] === undefined) { turn[j] = -turn[i]; queue.push(j); } }
  return { turn, half: l };
}
/** Block result in real units for a material: stiffness, and the plate stress at which the first thing gives way. */
export function rate(block, result, material) {
  const m = MATERIALS[material], perUnit = result.force * m.E / block.width; // MPa of plate stress for unit movement
  const yieldAt = perUnit * m.yield / (result.maxStress * m.E), buckleAt = perUnit * result.buckle;
  return { modulus: result.modulus * m.E, yieldAt, buckleAt, limit: Math.min(yieldAt, buckleAt), mode: buckleAt < yieldAt ? 'walls buckle' : 'material yields' };
}

/** Three-point bending of a sandwich panel and of a solid plate with the same mass. Lengths in mm, load in N. */
export function sandwich({ material, skin, core, rho, span = 1000, width = 200, load }) {
  const m = MATERIALS[material], G = m.E / (2 * (1 + m.nu)), solid = 2 * skin + rho * core, total = 2 * skin + core;
  const I = width * (total ** 3 - core ** 3) / 12, Is = width * solid ** 3 / 12, S = (G * rho / 2) * width * (core + skin) ** 2 / core;
  const bend = load * span ** 3 / (48 * m.E * I), shear = load * span / (4 * S), M = load * span / 4;
  return { total, solid, mass: solid * width * span * 1e-9 * m.density, bend, shear, deflection: bend + shear, solidDeflection: load * span ** 3 / (48 * m.E * Is),
    skinStress: M * total / (2 * I), solidStress: M * solid / (2 * Is), stiffer: (load * span ** 3 / (48 * m.E * Is)) / (bend + shear), yield: m.yield };
}
