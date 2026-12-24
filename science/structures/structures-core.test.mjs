// node science/structures/structures-core.test.mjs
import assert from 'node:assert/strict';
import { SHAPES, MATERIALS, CRINKLE, wall, fill, lattice, testBlock, endlessSheet, alongTubes, crinkledShape, rate, sandwich } from './structures-core.mjs';
const near = (a, b, tol, msg) => assert.ok(Math.abs(a / b - 1) < tol, `${msg}: ${a} vs ${b}`);
const names = Object.keys(SHAPES), blocks = Object.fromEntries(names.map((k) => [k, lattice(k)]));
const run = (k, rho, load) => testBlock(blocks[k], fill(blocks[k], rho), load);

// 1. Endless sheets against the closed-form thin-wall (Gibson-Ashby) results.
{
  const r = 0.01, s = (k) => wall(k, r).slender;
  const hex = endlessSheet('hexagon', r), sq = endlessSheet('square', r), tri = endlessSheet('triangle', r), mix = endlessSheet('mix', r);
  assert.ok(mix.E / tri.E > 0.8 && mix.E / tri.E < 0.95, 'mix: 5 to 20% less stiff than triangles, as published for such lattices'); near(mix.G, mix.E / (2 * (1 + mix.poisson)), 0.01, 'mix is equally stiff in every direction');
  near(hex.E, 4 / Math.sqrt(3) * s('hexagon') ** 3, 0.01, 'hexagon E'); near(hex.E, 1.5 * r ** 3, 0.01, 'hexagon E = 1.5 rho^3');
  near(hex.G, hex.E / 4, 0.01, 'hexagon G'); near(hex.poisson, 1, 0.01, 'hexagon Poisson ratio');
  near(sq.E, r / 2, 0.01, 'square E'); near(sq.G, s('square') ** 3 / 2, 0.01, 'square G');
  near(tri.E, r / 3, 0.01, 'triangle E'); near(tri.G, r / 8, 0.01, 'triangle G'); near(tri.poisson, 1 / 3, 0.01, 'triangle Poisson ratio');
}

// 2. Blocks: whole cells, equal weight for their size, energy balance, and convergence to the endless sheet.
const gap = {};
for (const k of names) {
  const b = blocks[k], { l } = SHAPES[k], t = fill(b, 0.1);
  for (const [p, q] of b.walls) near(Math.hypot(b.nodes[p][0] - b.nodes[q][0], b.nodes[p][1] - b.nodes[q][1]), l, 1e-6, `${k} wall length`);
  assert.ok(Math.abs(b.width - 9) < 1.2 && Math.abs(b.height - 9) < 1.2, `${k} block size ${b.width} x ${b.height}`);
  near(b.walls.length * l * t / (b.width * b.height), 0.1, 1e-12, `${k} weighs 10% of a solid block`);
  for (const load of ['press', 'slide']) { const r = run(k, 0.1, load); near(r.energy, r.force / 2, 1e-6, `${k} ${load}: work in = energy stored`); }
  const off = (size) => { const c = lattice(k, size); return Math.abs(testBlock(c, fill(c, 0.1), 'press').modulus / endlessSheet(k, 0.1).E - 1); };
  gap[k] = [off(9), off(20)]; assert.ok(gap[k][1] < 0.13 && gap[k][1] <= gap[k][0] + 1e-9, `${k} approaches the endless sheet: ${gap[k]}`);
  assert.ok(gap[k][0] < ({ hexagon: 0.27, mix: 0.14 }[k] || 0.04), `${k}: edge effect stated on the page, ${gap[k][0]}`);
}
near(run('hexagon', 0.02, 'press').modulus / run('hexagon', 0.01, 'press').modulus, 8, 0.02, 'bending sheet: double the wall, 8x stiffer');
near(run('triangle', 0.02, 'press').modulus / run('triangle', 0.01, 'press').modulus, 2, 0.02, 'stretching sheet: double the wall, 2x stiffer');

// 3. Hand cases.
{ const b = { nodes: [[0, 0], [0, 1]], walls: [[0, 1]], width: 1, height: 1 }, t = 0.02; near(testBlock(b, t, 'slide').force, 12 * t ** 3 / 12, 1e-6, 'guided cantilever 12EI/L^3'); }
{ // Unbraced square frame, sway buckling: (kL/2) tan(kL/2) = 3 for equal beams top and bottom.
  const b = { nodes: [[0, 0], [1, 0], [0, 1], [1, 1]], walls: [[0, 2], [1, 3], [0, 1], [2, 3]], width: 1, height: 1 }, t = 0.01, r = testBlock(b, t, 'press');
  let lo = 0.1, hi = Math.PI - 1e-6; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (m / 2 * Math.tan(m / 2) < 3) lo = m; else hi = m; }
  near(r.force * r.buckle / 2, lo ** 2 * t ** 3 / 12, 0.02, 'sway buckling of a portal frame');
  const top = r.pieces.flatMap((p) => [[p.p, p.buckled], [p.q, p.buckled.slice(3)]]).filter(([q]) => q[1] === 1); // the frame leans as one
  assert.ok(top.every(([, d]) => Math.abs(d[0] - top[0][1][0]) < 1e-3) && Math.abs(top[0][1][0]) > 0.9, 'the buckled shape is a lean');
}

// 4. REFERENCE: a second solver (frame_reference.py, SciPy, 8 elements per wall) at rho = 0.10: stiffness, peak stress, buckling factor.
const REFERENCE = {
  hexagon: { press: [0.00108365, 0.045718, 0.93594], slide: [0.000222064, 0.032229, 3.8319] },
  square: { press: [0.05, 0.11111, 0.0082073], slide: [5.05382e-5, 0.0098683, 7.5843] },
  triangle: { press: [0.0321783, 0.10587, 0.014865], slide: [0.00899547, 0.078525, 0.026164] },
  mix: { press: [0.025365, 0.11019, 0.024097], slide: [0.00783858, 0.069171, 0.044776] },
};
for (const k of names) for (const load of ['press', 'slide']) { const r = run(k, 0.1, load), [E, s, b] = REFERENCE[k][load]; near(r.modulus, E, 1e-3, `${k} ${load} stiffness`); near(r.maxStress, s, 5e-3, `${k} ${load} stress`); near(r.buckle, b, 0.02, `${k} ${load} buckling`); }

// 5. Crinkling coefficient from the plate equation, for walls that share corner lines. ratio is the lowest eigenvalue of the
//    corner graph over its degree: -1 when corners can turn by turns (square, hexagon), -1/2 for triangles.
const coefficient = (ratio) => {
  const at = (m) => { // smallest load for m = pi * width / half wavelength
    const root = (f, lo, hi) => { for (let i = 0; i < 80; i++) { const h = (lo + hi) / 2; if (f(h) > 0) hi = h; else lo = h; } return (lo + hi) / 2; };
    const parts = (q) => { const a = Math.sqrt(m * q + m * m), c = Math.sqrt(m * q - m * m); return [a * Math.tanh(a / 2) + c * Math.tan(c / 2), a / Math.tanh(a / 2) - c / Math.tan(c / 2)]; };
    const pinned = m + Math.PI ** 2 / m; if (ratio === -1) return (pinned / Math.PI) ** 2; // edges free to turn
    const clamped = root((q) => parts(q)[0], pinned + 1e-9, m + (1.999 * Math.PI) ** 2 / m); // edges held still
    return (root((q) => { const [even, odd] = parts(q); return -(1 + ratio) / odd - (1 - ratio) / even; }, pinned + 1e-9, clamped - 1e-9) / Math.PI) ** 2;
  };
  let best = Infinity; for (let m = 2; m < 6; m += 0.01) best = Math.min(best, at(m)); return best;
};
near(coefficient(-1), CRINKLE.hexagon, 1e-3, 'walls that take turns'); near(coefficient(-0.5), CRINKLE.triangle, 1e-3, 'walls around a triangle');
for (const k of names) { const { turn } = crinkledShape(blocks[k]); for (const [a, b] of blocks[k].walls) assert.ok(k === 'mix' ? Math.abs(turn[a] - turn[b]) >= 1 : k === 'triangle' ? turn[a] + turn[b] === 0.5 || turn[a] + turn[b] === -1 : turn[a] + turn[b] === 0, `${k} corners`); }

// 6. A real product. Hexcel CR III 1/8-5052-.002 aluminum core, 8.1 lb/ft3: typical stabilized compressive strength 1560 psi,
//    plate shear moduli 135 ksi (L) and 54 ksi (W). Perfect walls should come out a little strong, not weak.
{
  const rho = 8.1 * 16.0185 / MATERIALS.aluminum.density, lab = alongTubes('hexagon', rho, 'aluminum').limit, real = 1560 * 0.00689476;
  assert.ok(lab / real > 1 && lab / real < 1.2, `along the tubes: lab ${lab.toFixed(1)} MPa, listed ${real.toFixed(1)} MPa`);
  near(MATERIALS.aluminum.E / (2 * (1 + MATERIALS.aluminum.nu)) * rho / 2, (135 + 54) / 2 * 6.89476, 0.05, 'core shear modulus used by the sandwich panel');
}

// 7. Every claim the page and its learning guide make in words.
const compare = (rho, material) => Object.fromEntries(['press', 'slide', 'tubes'].map((load) => [load, Object.fromEntries(names.map((k) => [k, load === 'tubes' ? alongTubes(k, rho, material) : rate(blocks[k], run(k, rho, load), material)]))]));
for (const material of Object.keys(MATERIALS)) for (const rho of [0.02, 0.05, 0.1, 0.15, 0.2]) { // true at every setting
  const { press, slide, tubes } = compare(rho, material), at = `${material} ${rho}`;
  assert.ok(press.square.modulus > press.triangle.modulus && press.triangle.modulus > 5 * press.hexagon.modulus, `${at}: square stiffest, hexagon softest from the side`);
  assert.ok(slide.triangle.modulus > slide.hexagon.modulus && slide.hexagon.modulus > slide.square.modulus, `${at}: sliding, triangle stiffest, square softest`);
  assert.ok(tubes.hexagon.limit >= tubes.square.limit && tubes.square.limit >= tubes.triangle.limit, `${at}: down the tubes, the hexagon is never beaten`);
  assert.ok(tubes.hexagon.modulus === tubes.square.modulus && tubes.square.modulus === tubes.triangle.modulus, `${at}: equally stiff down the tubes`);
  assert.ok(tubes.hexagon.limit > press.hexagon.limit, `${at}: a hexagon sheet is stronger down the tubes than from the side`);
  if (rho === 0.02) { near(tubes.hexagon.limit / tubes.square.limit, 3, 1e-9, `${at}: 3 times the square`); assert.equal(tubes.hexagon.mode, 'walls crinkle'); }
}
{ // Which sheet gives way first depends on the walls: thick ones bend and yield, thin ones buckle.
  const { press, slide } = compare(0.1, 'aluminum'), thin = compare(0.03, 'wax');
  assert.ok(press.hexagon.limit < press.square.limit && press.square.limit < press.triangle.limit, 'aluminum 10%, squeezed: the hexagon goes first, then the square');
  assert.ok(slide.square.limit < slide.hexagon.limit && slide.hexagon.limit < slide.triangle.limit, 'aluminum 10%, slid: the square goes first, then the hexagon');
  near(press.mix.limit / press.triangle.limit, 1.15, 0.03, 'Tri-comb holds about 15% more than triangles squeezed'); near(slide.mix.limit / slide.triangle.limit, 1.3, 0.03, 'and 30% more slid');
  const thick = compare(0.2, 'aluminum'); assert.ok(thick.press.square.limit > thick.press.mix.limit && thick.press.triangle.limit > thick.press.mix.limit && thick.slide.triangle.limit > thick.slide.mix.limit && /yield/.test(thick.press.mix.mode), 'aluminum 20%: the triangle and the square pass Tri-comb');
  for (const [load, r] of Object.entries(thin)) assert.ok(r.hexagon.limit > r.square.limit && r.hexagon.limit > r.triangle.limit && r.hexagon.limit > r.mix.limit && /buckle|crinkle/.test(r.square.mode + r.triangle.mode), `beeswax 3%, ${load}: the hexagon holds longest`);
}
for (let i = 2; i <= 20; i++) for (const load of ['press', 'slide']) run('mix', i / 100, load); // the buckling search settles at every slider step
assert.equal(alongTubes('hexagon', 0.2, 'aluminum').mode, 'material crushes');
{ const [a, b] = [0.05, 0.1].map((r) => ['triangle', 'hexagon'].map((k) => run(k, r, 'press').modulus)); near(b[0] / a[0], 2, 0.02, 'triangle 5% to 10%'); near(b[1] / a[1], 8, 0.05, 'hexagon 5% to 10%'); }
near(endlessSheet('triangle', 0.01).E / endlessSheet('hexagon', 0.01).E, 2200, 0.02, 'triangle about 2,200 times stiffer at 1%');

// 8. Sandwich panel: a solid sheet split by a weightless core of 1x and 3x its thickness is 7x and 37x stiffer in bending.
{ const f = (core) => { const r = sandwich({ material: 'aluminum', skin: 0.5, core, rho: 1e-9, load: 1 }); return r.solidDeflection / r.bend; }; near(f(1), 7, 1e-6, '7x'); near(f(3), 37, 1e-6, '37x'); }
assert.throws(() => wall('hexagon', 0.6)); assert.throws(() => fill(blocks.square, 0)); assert.throws(() => testBlock(blocks.square, 0.05, 'twist'));

for (const k of names) console.log(k.padEnd(9), ['press', 'slide'].map((load) => { const r = rate(blocks[k], run(k, 0.1, load), 'aluminum'); return `${load}: E ${r.modulus.toFixed(1)} MPa, holds ${r.limit.toFixed(2)} MPa, ${r.mode}`; }).join(' | '), `| off endless ${(gap[k][0] * 100).toFixed(0)}% -> ${(gap[k][1] * 100).toFixed(0)}%`);
const t0 = performance.now(); run('hexagon', 0.05, 'press'); console.log(`one solve ${(performance.now() - t0).toFixed(0)} ms\nstructures-core: all checks passed`);
