import assert from 'node:assert/strict';
import { SHAPES, MATERIALS, wall, lattice, testBlock, endlessSheet, alongTubes, rate, sandwich } from './structures-core.mjs';
const near = (a, b, tol, msg) => assert.ok(Math.abs(a / b - 1) < tol, `${msg}: ${a} vs ${b}`);
const names = Object.keys(SHAPES);

// 1. Endless sheets against the closed-form Gibson-Ashby thin-wall results.
{
  const r = 0.01, s = (k) => wall(k, r).slender;
  const hex = endlessSheet('hexagon', r), sq = endlessSheet('square', r), tri = endlessSheet('triangle', r);
  near(hex.E, 4 / Math.sqrt(3) * s('hexagon') ** 3, 0.01, 'hexagon E'); near(hex.E, 1.5 * r ** 3, 0.01, 'hexagon E = 1.5 rho^3');
  near(hex.G, hex.E / 4, 0.01, 'hexagon G'); near(hex.poisson, 1, 0.01, 'hexagon Poisson ratio');
  near(sq.E, r / 2, 0.01, 'square E'); near(sq.G, s('square') ** 3 / 2, 0.01, 'square G');
  near(tri.E, r / 3, 0.01, 'triangle E'); near(tri.G, r / 8, 0.01, 'triangle G'); near(tri.poisson, 1 / 3, 0.01, 'triangle Poisson ratio');
}
// 2. Blocks: geometry, energy balance, right scaling with density.
const err = {};
for (const k of names) {
  const b = lattice(k, 9), { l, t } = wall(k, 0.1);
  for (const [p, q] of b.walls) near(Math.hypot(b.nodes[p][0] - b.nodes[q][0], b.nodes[p][1] - b.nodes[q][1]), l, 1e-6, `${k} wall length`);
  assert.ok(Math.abs(b.width - 9) < 1.2 && Math.abs(b.height - 9) < 1.2, `${k} block size ${b.width} x ${b.height}`);
  for (const load of ['press', 'slide']) { const r = testBlock(b, t, load); near(r.energy, r.force / 2, 1e-6, `${k} ${load}: work in = energy stored`); assert.ok(r.buckle > 0); }
  // Bigger blocks approach the endless sheet.
  const gap = (size) => { const c = lattice(k, size); return Math.abs(testBlock(c, t, 'press').modulus / endlessSheet(k, 0.1).E - 1); };
  err[k] = [gap(6), gap(20)]; assert.ok(err[k][1] < 0.12, `${k} converges ${err[k]}`); assert.ok(err[k][1] <= err[k][0] + 1e-9);
}
{ const b = lattice('hexagon'), e = (r) => testBlock(b, wall('hexagon', r).t, 'press').modulus; near(e(0.02) / e(0.01), 8, 0.02, 'bending sheet: double the wall, 8x stiffer'); }
{ const b = lattice('triangle'), e = (r) => testBlock(b, wall('triangle', r).t, 'press').modulus; near(e(0.02) / e(0.01), 2, 0.02, 'stretching sheet: double the wall, 2x stiffer'); }
// 3. Buckling against a hand case: one square storey of columns between plates is bounded by the pinned and fixed Euler loads.
{ const b = { nodes: [[0, 0], [0, 1]], walls: [[0, 1]], width: 1, height: 1 }, t = 0.02, r = testBlock(b, t, 'slide'); assert.ok(Number.isFinite(r.force)); near(r.force, 12 * t ** 3 / 12, 1e-6, 'guided cantilever 12EI/L^3'); }
{ const b = { nodes: [[0, 0], [1, 0], [0, 1], [1, 1]], walls: [[0, 2], [1, 3], [0, 1], [2, 3]], width: 1, height: 1 }, t = 0.01, r = testBlock(b, t, 'press');
  const P = r.force * r.buckle / 2, euler = Math.PI ** 2 * t ** 3 / 12; assert.ok(P > 0.2 * euler && P < 4 * euler, `portal frame ${P / euler}`); 
  // Unbraced single-bay frame, equal beams top and bottom: kL = pi/K with tan(kL/2) = 6/(kL) in antisymmetric sway.
  let lo = 0.1, hi = Math.PI - 1e-6; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (m / 2 * Math.tan(m / 2) < 3) lo = m; else hi = m; } near(P, lo ** 2 * t ** 3 / 12, 0.02, 'sway buckling of a portal frame'); }
// 4. What the page says.
const table = Object.fromEntries(names.map((k) => { const b = lattice(k), t = wall(k, 0.1).t; return [k, { press: rate(b, testBlock(b, t, 'press'), 'aluminium'), slide: rate(b, testBlock(b, t, 'slide'), 'aluminium'), tubes: alongTubes(k, 0.1, 'aluminium') }]; }));
assert.ok(table.triangle.slide.modulus > 10 * table.hexagon.slide.modulus, 'triangles resist sliding best');
assert.ok(table.hexagon.press.modulus < table.square.press.modulus && table.hexagon.press.modulus < table.triangle.press.modulus, 'hexagons are softest squeezed from the side');
assert.equal(table.hexagon.tubes.modulus, table.square.tubes.modulus); near(table.hexagon.tubes.crinkle / table.square.tubes.crinkle, 3, 1e-9, 'hexagon walls crinkle later'); near(table.hexagon.tubes.crinkle / table.triangle.tubes.crinkle, 9, 1e-9, 'and later still than triangles');
// 5. Sandwich: thin core limits. A solid sheet split by a core of 1x then 3x its thickness is 7x and 37x stiffer in bending.
{ const f = (core) => { const r = sandwich({ material: 'aluminium', skin: 0.5, core, rho: 1e-9, load: 1 }); return r.solidDeflection / r.bend; }; near(f(1), 7, 1e-6, '7x'); near(f(3), 37, 1e-6, '37x'); }
assert.throws(() => wall('hexagon', 0.6)); assert.throws(() => testBlock(lattice('square'), 0.05, 'twist'));
for (const [k, v] of Object.entries(table)) console.log(k.padEnd(9), Object.entries(v).map(([n, r]) => `${n}: E ${r.modulus.toFixed(1)} limit ${r.limit.toFixed(3)} ${r.mode}`).join(' | '), 'gap', err[k].map((x) => x.toFixed(3)).join('->'));
const t0 = performance.now(); testBlock(lattice('hexagon'), 0.05, 'press'); console.log('solve ms', (performance.now() - t0).toFixed(0)); console.log('structures-core: all checks passed');
