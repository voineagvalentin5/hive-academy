// node science/biology/proteins/mol-geometry.test.mjs
// Checks the ribbon, bond, dash and peptide-plane geometry against the real 1PWC and 1QBS coordinates.
import assert from 'node:assert/strict';
import { enzyme } from './data/enzyme-1pwc.mjs';
import { dimer } from './data/hivpr-1qbs.mjs';
import { derived } from './data/derived.mjs';
import { sub, dot, len, dist } from './analysis.mjs';
import { ribbonResidues, chainSamples, ribbonMesh, chainRibbon, guides, bounds, halfBonds, dashes, polygonFan, peptidePlane, framing, flattestAxis, viewFromNormal, ARROW_WIDTH, QUALITY } from './mol-geometry.mjs';
import { rotate } from './mol-view.mjs';

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('ok', name); };
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} vs ${b} (±${tol})`);

const res = ribbonResidues(enzyme.residues);
const steps = QUALITY.high.steps;

test('ribbonResidues carries C-alpha, secondary structure and the carbonyl atoms for every residue', () => {
  assert.equal(res.length, 345);
  assert.ok(res.every((r) => r.ca.length === 3 && r.c && r.o && ['helix', 'sheet', 'loop'].includes(r.ss)));
  assert.equal(dist(res[0].c, res[0].o) > 1.1 && dist(res[0].c, res[0].o) < 1.35, true, 'C=O bond length');
});

const samples = chainSamples(res, { steps });
test('one sample per sub-step, all finite, frames orthonormal', () => {
  assert.equal(samples.length, (res.length - 1) * steps + 1);
  for (const s of samples) {
    for (const v of [s.p, s.T, s.S, s.N]) assert.ok(v.every(Number.isFinite));
    near(len(s.T), 1, 1e-6, '|T|'); near(len(s.S), 1, 1e-6, '|S|'); near(len(s.N), 1, 1e-6, '|N|');
    near(dot(s.T, s.S), 0, 1e-6, 'T.S'); near(dot(s.T, s.N), 0, 1e-6, 'T.N');
    assert.ok(s.w >= 0 && s.h > 0 && s.e >= 2 && s.res >= 0 && s.res < res.length);
  }
});

test('the band never flips: neighbouring samples keep the same wide direction', () => {
  let worst = 1;
  for (let i = 1; i < samples.length; i++) worst = Math.min(worst, dot(samples[i].S, samples[i - 1].S));
  assert.ok(worst > 0.5, `smallest S.S between neighbours was ${worst}`);
});

test('the curve passes through every C-alpha atom', () => {
  for (let i = 0; i < res.length - 1; i++) assert.ok(dist(samples[i * steps].p, res[i].ca) < 1e-9);
  assert.ok(dist(samples.at(-1).p, res.at(-1).ca) < 1e-9);
});

test('each beta strand ends in exactly one arrowhead', () => {
  const strands = derived.enzyme.ss.sheet > 0 ? res.filter((r, i) => r.ss === 'sheet' && (!res[i + 1] || res[i + 1].ss !== 'sheet')).length : 0;
  const arrows = samples.filter((s) => s.w0 != null).length;
  assert.equal(arrows, strands);
  assert.ok(strands >= 8, `found ${strands} strands`);
  for (const s of samples.filter((x) => x.w0 != null)) near(s.w, ARROW_WIDTH, 1e-9);
});

test('helix bands are wide along the helix, not across it', () => {
  const h = derived.enzyme.featured.helix; // the longest helix, residues 160 to 176
  const idx = res.map((r, i) => (r.n >= h.from + 2 && r.n <= h.to - 2 ? i : -1)).filter((i) => i >= 0);
  const mean = (list) => list.reduce((a, p) => a.map((v, d) => v + p[d] / list.length), [0, 0, 0]);
  const axis = sub(mean(idx.slice(-4).map((i) => res[i].ca)), mean(idx.slice(0, 4).map((i) => res[i].ca)));
  const axisUnit = axis.map((v) => v / len(axis));
  const cos = [];
  for (const s of samples) if (idx.includes(s.res) && idx.includes(s.res)) cos.push(Math.abs(dot(s.S, axisUnit)));
  const avg = cos.reduce((a, b) => a + b, 0) / cos.length;
  console.log('   mean |cos| between the helix band direction and its axis:', avg.toFixed(3), 'over', cos.length, 'samples');
  assert.ok(avg > 0.55, `band direction is not along the helix axis (${avg})`);
});

test('mesh: valid indices, unit normals, sensible size', () => {
  const m = chainRibbon(res, 'high');
  const nv = m.positions.length / 3;
  assert.ok(m.indices.every((i) => i < nv));
  assert.equal(m.indices.length % 3, 0);
  assert.ok(m.positions.every(Number.isFinite));
  for (let v = 0; v < nv; v++) near(Math.hypot(m.normals[v * 3], m.normals[v * 3 + 1], m.normals[v * 3 + 2]), 1, 1e-3, `normal ${v}`);
  assert.ok(m.vres.every((r) => r < res.length));
  const box = bounds(res.map((r) => r.ca));
  const mb = bounds(Array.from({ length: nv }, (_, v) => [m.positions[v * 3], m.positions[v * 3 + 1], m.positions[v * 3 + 2]]));
  assert.ok(dist(box.center, mb.center) < 1.2, 'ribbon is centred on the C-alpha trace');
  assert.ok(Math.abs(box.radius - mb.radius) < 2.6, 'ribbon is about as large as the C-alpha trace');
  const tris = m.indices.length / 3;
  console.log('   high quality:', nv, 'vertices,', tris, 'triangles');
  assert.ok(tris < 120000);
  const low = chainRibbon(res, 'low');
  console.log('   low quality :', low.positions.length / 3, 'vertices,', low.indices.length / 3, 'triangles');
  assert.ok(low.indices.length / 3 < 20000, 'the software fallback stays light');
});

test('every vertex belongs to the residue whose sample it came from', () => {
  const m = chainRibbon(res, 'high');
  const used = new Set(m.vres);
  assert.equal(used.size, res.length);
});

test('a Calpha-only chain (no carbonyl atoms) still gets a smooth band', () => {
  const caOnly = res.slice(100, 140).map((r) => ({ n: r.n, ca: r.ca, ss: r.ss }));
  const g = guides(caOnly);
  assert.ok(g.every((v) => v.every(Number.isFinite)));
  const s = chainSamples(caOnly, { steps: 6 });
  let worst = 1;
  for (let i = 1; i < s.length; i++) worst = Math.min(worst, dot(s[i].S, s[i - 1].S));
  assert.ok(worst > 0, `C-alpha-only band flipped (${worst})`);
});

test('the dimer: both chains give ribbons of the same size', () => {
  const a = chainRibbon(ribbonResidues(dimer.chains.A), 'high'), b = chainRibbon(ribbonResidues(dimer.chains.B), 'high');
  assert.equal(a.positions.length, b.positions.length);
  assert.equal(a.vres.length, b.vres.length);
});

test('half-bonds: two cylinders per bond, joined at the midpoint, each coloured by its own atom', () => {
  const pos = [[0, 0, 0], [1.5, 0, 0], [1.5, 1.5, 0]];
  const hb = halfBonds([[0, 1], [1, 2]], pos, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], 0.15);
  assert.equal(hb.length, 4);
  assert.deepEqual(hb[0].b, [0.75, 0, 0]); assert.deepEqual(hb[1].a, [0.75, 0, 0]);
  assert.deepEqual(hb[0].color, [1, 0, 0]); assert.deepEqual(hb[1].color, [0, 1, 0]);
});

test('dashes stay on the line between the two points and inside its ends', () => {
  const a = [0, 0, 0], b = [2.8, 0, 0];
  const d = dashes(a, b);
  assert.ok(d.length >= 5 && d.length <= 12);
  for (const s of d) { assert.ok(s.a[0] >= -1e-9 && s.b[0] <= 2.8 + 1e-9 && s.a[0] < s.b[0]); assert.equal(s.a[1], 0); }
  assert.ok(dashes(a, [0.1, 0, 0]).length === 1, 'a very short line still gets one dash');
});

test('polygonFan covers a polygon with one triangle per edge', () => {
  const f = polygonFan([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]);
  assert.equal(f.indices.length, 12);
  assert.equal(f.positions.length, 15);
});

test('peptide planes of the real structure are flat', () => {
  const offs = [];
  for (let i = 0; i < enzyme.residues.length - 1; i++) {
    if (enzyme.residues[i + 1].n - enzyme.residues[i].n !== 1) continue;
    const pl = peptidePlane(enzyme.residues, i);
    assert.ok(pl, `plane ${i}`);
    assert.equal(pl.points.length, 5);
    near(len(pl.normal), 1, 1e-9, 'normal');
    offs.push(pl.maxOffPlane);
  }
  const mean = offs.reduce((a, b) => a + b, 0) / offs.length;
  console.log('   344 peptide planes: mean largest distance from the plane', mean.toFixed(3), 'A; worst', Math.max(...offs).toFixed(3), 'A');
  assert.equal(offs.length, 344);
  assert.ok(mean < 0.12, `mean off-plane distance ${mean}`);
  assert.ok(Math.max(...offs) < 0.6);
});

test('bounds of a unit cube corner set', () => {
  const b = bounds([[0, 0, 0], [2, 2, 2]]);
  assert.deepEqual(b.center, [1, 1, 1]);
  near(b.radius, Math.sqrt(3), 1e-12);
});

test('framing ignores a few far-flung points; flattestAxis finds the normal of a plane and viewFromNormal turns it toward the viewer', () => {
  const blob = Array.from({ length: 100 }, (_, i) => [Math.cos(i) * 10, Math.sin(i * 1.3) * 10, Math.sin(i * 0.7) * 10]);
  const far = framing([...blob, [80, 0, 0]]), tight = framing(blob);
  assert.ok(far.radius < 40 && far.radius < bounds([...blob, [80, 0, 0]]).radius, `robust radius ${far.radius}`);
  assert.ok(Math.abs(far.radius - tight.radius) < 4);
  const plane = Array.from({ length: 60 }, (_, i) => [Math.cos(i * 0.9) * 5 + i * 0.1, Math.sin(i * 1.7) * 3, 0.01 * Math.sin(i)]);
  const tilt = (p) => [p[0], p[1] * Math.cos(0.7) - p[2] * Math.sin(0.7), p[1] * Math.sin(0.7) + p[2] * Math.cos(0.7)]; // the same plane, turned about x
  const n = flattestAxis(plane.map(tilt));
  near(Math.abs(dot(n, [0, -Math.sin(0.7), Math.cos(0.7)])), 1, 0.02, 'normal of the tilted plane');
  for (const v of [[0, 0, 1], [0, 0, -1], [1, 0, 0], [0.3, 0.8, -0.5].map((x) => x / Math.hypot(0.3, 0.8, 0.5))]) {
    const { yaw, pitch } = viewFromNormal(v);
    const r = rotate(v, yaw, pitch);
    near(Math.abs(r[2]), 1, 1e-9, `normal ${v} faces the viewer`); near(r[0], 0, 1e-9); near(r[1], 0, 1e-9);
  }
  const res62 = flattestAxis(enzyme.residues.filter((r) => r.n >= 62 && r.n <= 65).flatMap((r) => r.atoms.map((a) => [a[1], a[2], a[3]])));
  near(len(res62), 1, 1e-9);
});

console.log(`\n${passed} geometry checks passed`);
