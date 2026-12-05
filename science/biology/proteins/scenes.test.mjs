// node science/biology/proteins/scenes.test.mjs
// Builds every 3D scene from the real data and checks its structure, colours and switches. No browser is needed.
import assert from 'node:assert/strict';
import { AMINO, ORDER } from './data/aminoacids.mjs';
import { enzyme } from './data/enzyme-1pwc.mjs';
import { derived } from './data/derived.mjs';
import * as S from './scenes.mjs';
import { frameFor, rotate, projectPoint, sliceDepth, DEFAULT_CAM } from './mol-view.mjs';

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('ok', name); };
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} vs ${b} (±${tol})`);
const finite = (arr) => Array.from(arr).every(Number.isFinite);
const unit = (arr) => Array.from(arr).every((v) => v >= 0 && v <= 1.0001);
const pointOk = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);

test('amino-acid scenes: every one of the twenty builds with the right atoms, groups and bonds', () => {
  for (const a of ORDER) {
    const sc = S.aminoScene(a), t = AMINO[a];
    assert.equal(sc.spheres.n, t.atoms.length, `${a} atoms`);
    assert.equal(sc.cylinders.n, 2 * t.bonds.length, `${a} half-bonds`);
    assert.equal(sc.groups.amino.sph.length, 1); assert.equal(sc.groups.alpha.sph.length, 1);
    assert.ok(sc.groups.carboxyl.sph.length >= 2 && sc.groups.carboxyl.sph.length <= 3);
    const side = t.atoms.filter((x) => !['N', 'CA', 'C', 'O', 'OXT'].includes(x[0])).length;
    assert.equal((sc.groups.side?.sph || []).length, side, `${a} side-chain atoms`);
    assert.ok(finite(sc.spheres.p) && finite(sc.cylinders.a) && unit(sc.spheres.color));
    for (const k of ['amino', 'alpha', 'carboxyl', 'side']) assert.ok(pointOk(sc.anchors[k]), `${a} anchor ${k}`);
    assert.ok(sc.focus.whole.radius > 2 && sc.focus.whole.radius < 9);
  }
});
test('amino-acid scene: choosing a part brightens it and dims the rest', () => {
  const sc = S.aminoScene('W');
  S.paintAmino(sc, { role: 'side' });
  const on = sc.groups.side.sph[0], off = sc.groups.amino.sph[0];
  const lum = (i) => sc.spheres.color[i * 3] + sc.spheres.color[i * 3 + 1] + sc.spheres.color[i * 3 + 2];
  assert.ok(sc.spheres.r[on] > sc.spheres.r[off]);
  S.paintAmino(sc, { role: null });
  const all = lum(sc.groups.amino.sph[0]);
  S.paintAmino(sc, { role: 'side' });
  assert.ok(lum(off) < all * 0.5, 'unselected parts are dimmed');
  S.paintAmino(sc, { role: null });
  assert.ok(Math.abs(lum(off) - all) < 1e-6, 'and restored');
});
test('glycine has no side chain and still gets a callout anchor; tryptophan has ten side-chain heavy atoms', () => {
  assert.equal(S.aminoScene('G').groups.side, undefined);
  assert.ok(pointOk(S.aminoScene('G').anchors.side));
  assert.equal(S.aminoScene('W').groups.side.sph.length, 10);
});

test('peptide scene: residues 62 to 65 of the real enzyme, three trans peptide bonds, three flat planes', () => {
  const sc = S.peptideScene(62, 4);
  const expected = enzyme.residues.filter((r) => r.n >= 62 && r.n <= 65).reduce((n, r) => n + r.atoms.length, 0);
  assert.equal(sc.spheres.n, expected);
  assert.equal(sc.peptide.length, 3);
  for (const q of sc.peptide) { assert.ok(q.cn > 1.28 && q.cn < 1.38, `C-N ${q.cn}`); assert.ok(Math.abs(q.omega) > 160, `omega ${q.omega}`); assert.ok(pointOk(q.mid)); }
  assert.equal(sc.groups.pbond.cyl.length, 6);
  assert.equal(sc.polys.length, 3);
  assert.ok(sc.polys.every((p) => p.maxOffPlane < 0.4 && p.opacity > 0 && p.positions.length === 18));
  for (const k of ['pbond', 'plane', 'nterm', 'cterm', 'side']) assert.ok(pointOk(sc.anchors[k]), `anchor ${k}`);
  assert.equal(sc.atoms.filter((a) => a.n === 62 && a.name === 'OG').length, 1, 'serine 62 has its hydroxyl');
  S.paintPeptide(sc, { role: 'plane' });
  assert.ok(sc.polys.every((p) => p.on === 1 && p.opacity === 0.5));
  S.paintPeptide(sc, { role: 'side' });
  assert.ok(sc.polys.every((p) => p.on === 0));
});

const enzymeScene = S.proteinScene('enzyme', 'high');
test('enzyme scene: 345 residues, every atom, the ligand, the covalent link and the dashed interactions', () => {
  const sc = enzymeScene;
  assert.equal(sc.ribbons.length, 1);
  assert.equal(sc.ribbons[0].colors.length, 345 * 3);
  assert.equal(sc.res.size, 345);
  assert.equal(sc.picks.length, 345);
  assert.equal(sc.spheres.n, 2602 + 23);
  assert.equal(sc.groups.ligand.sph.length, 23);
  assert.equal(sc.groups.ligand.cyl.length, 2 * 24);
  assert.equal(sc.groups.link.cyl.length, 2);
  assert.ok(sc.groups.hbond.cyl.length >= derived.ligand.hbonds.length * 3);
  assert.ok(sc.groups.ionic.cyl.length >= 3 && sc.groups.oxyanion.cyl.length >= 6 && sc.groups.hydrophobic.cyl.length >= 3);
  for (const [k, p] of Object.entries(sc.anchors)) assert.ok(pointOk(p), `anchor ${k}`);
  assert.ok(sc.focus.site.radius > 8 && sc.focus.site.radius < 20, `site radius ${sc.focus.site.radius}`);
  assert.ok(sc.focus.whole.radius > 25 && sc.focus.whole.radius < 45);
  assert.ok(finite(sc.spheres.p) && finite(sc.cylinders.a) && finite(sc.cylinders.b));
  assert.ok(sc.meta.sheetRun.to - sc.meta.sheetRun.from >= 3);
});
test('enzyme scene: the active-site serine is where its covalent bond ends', () => {
  const og = enzymeScene.anchors.ser62, lig = enzymeScene.anchors.ligand;
  assert.ok(Math.hypot(og[0] - lig[0], og[1] - lig[1], og[2] - lig[2]) < 6, 'serine 62 is within the pocket');
  const j = enzymeScene.groups.link.cyl[0];
  near(Math.hypot(...[0, 1, 2].map((k) => enzymeScene.cylinders.a[j * 3 + k] - og[k])), 0, 1e-4);
});
test('enzyme scene: every colouring mode gives valid colours; burial turns more residues "buried" as the cut-off rises', () => {
  for (const mode of S.MODES) {
    S.paintProtein(enzymeScene, { mode });
    assert.ok(finite(enzymeScene.ribbons[0].colors) && unit(enzymeScene.ribbons[0].colors), mode);
  }
  const warm = (cut) => { S.paintProtein(enzymeScene, { mode: 'burial', cut }); const c = enzymeScene.ribbons[0].colors; let n = 0; for (let i = 0; i < 345; i++) if (c[i * 3] > c[i * 3 + 2]) n++; return n; };
  const a = warm(0.05), b = warm(0.2), c = warm(0.5);
  assert.ok(a < b && b < c, `${a} < ${b} < ${c}`);
  S.paintProtein(enzymeScene, { mode: 'ss' });
  const col = (i) => Array.from(enzymeScene.ribbons[0].colors.subarray(i * 3, i * 3 + 3));
  const helixIdx = enzyme.residues.findIndex((r) => r.ss === 'helix'), loopIdx = enzyme.residues.findIndex((r) => r.ss === 'loop');
  assert.notDeepEqual(col(helixIdx), col(loopIdx));
});
test('enzyme scene: sticks, focus and the group switches show exactly what they should', () => {
  const on = () => Array.from(enzymeScene.spheres.on).reduce((a, b) => a + b, 0);
  S.paintProtein(enzymeScene, {});
  assert.equal(on(), 0, 'nothing but the ribbon by default');
  S.paintProtein(enzymeScene, { sticks: new Set(['A:62']), show: { ligand: true } });
  assert.equal(on(), enzymeScene.res.get('A:62').sph.length + 23);
  S.paintProtein(enzymeScene, { focus: new Set(['A:62', 'A:65']), dim: true, show: { link: true, hbond: true } });
  assert.equal(on(), enzymeScene.res.get('A:62').sph.length + enzymeScene.res.get('A:65').sph.length);
  const cylOn = Array.from(enzymeScene.cylinders.on).reduce((a, b) => a + b, 0);
  assert.ok(cylOn > enzymeScene.groups.hbond.cyl.length, 'dashes, the link and the sticks of two residues');
  const dimmed = Array.from(enzymeScene.ribbons[0].colors.subarray(0, 3)).reduce((a, b) => a + b, 0);
  const chosen = Array.from(enzymeScene.ribbons[0].colors.subarray((62 - 3) * 3, (62 - 3) * 3 + 3)).reduce((a, b) => a + b, 0);
  assert.ok(chosen > dimmed * 2, 'a chosen residue is much brighter than a dimmed one');
  S.paintProtein(enzymeScene, { ribbon: false, opacity: 0.3 });
  assert.equal(enzymeScene.ribbons[0].on, false); assert.equal(enzymeScene.ribbons[0].opacity, 0.3);
});

const dimerScene = S.proteinScene('dimer', 'low');
test('dimer scene: two chains of 99 residues with secondary structure assigned from the angles, and the catalytic aspartates joined by a dashed line', () => {
  const sc = dimerScene;
  assert.equal(sc.ribbons.length, 2);
  assert.ok(sc.ribbons.every((r) => r.colors.length === 99 * 3));
  assert.equal(sc.res.size, 198);
  assert.ok(sc.res.has('A:25') && sc.res.has('B:125') && sc.res.has('B:101'));
  const kinds = new Set([...sc.res.values()].map((r) => r.ss));
  assert.ok(kinds.has('sheet') && kinds.has('loop'), 'strands and loops found');
  assert.ok([...sc.res.values()].filter((r) => r.ss === 'sheet').length > 40, 'HIV protease is mostly strands');
  assert.ok(sc.groups.asp.cyl.length >= 3);
  for (const [k, p] of Object.entries(sc.anchors)) assert.ok(pointOk(p), `anchor ${k}`);
  S.paintProtein(sc, { mode: 'chain', focus: new Set(derived.dimer.interface.A.map((n) => `A:${n}`)), show: { asp: true } });
  const c0 = Array.from(sc.ribbons[1].colors.subarray(0, 3));
  c0.forEach((v, k) => near(v, S.COLORS.B[k], 1e-6, 'chain B keeps its own colour when only chain A residues are in focus'));
  assert.ok(!sc.res.get('B:101').sph.some((i) => sc.spheres.on[i]), 'and shows no sticks');
});
test('the lower-detail ribbon for the software fallback is much lighter', () => {
  const hi = enzymeScene.ribbons[0].mesh.indices.length, lo = S.proteinScene('enzyme', 'low').ribbons[0].mesh.indices.length;
  assert.ok(lo < hi / 4, `${lo} vs ${hi}`);
});

test('trace scene: one bead per residue, joined in order, coloured by amino-acid class', () => {
  const sc = S.traceScene();
  assert.equal(sc.spheres.n, 345); assert.equal(sc.cylinders.n, 344);
  assert.equal(sc.picks.length, 345);
  S.paintTrace(sc, { focus: new Set(['A:100']) });
  assert.ok(sc.spheres.r[sc.res.get('A:100').sph[0]] > sc.spheres.r[0]);
  S.paintTrace(sc, {});
  near(sc.spheres.r[0], 0.62, 1e-6);
});

test('residueFacts: names, accessibility and backbone angles come from the data', () => {
  const f = S.residueFacts('enzyme', 'A:62');
  assert.equal(f.name, 'Serine'); assert.equal(f.three, 'SER'); assert.equal(f.cls, 'polar');
  assert.ok(f.rsa >= 0 && f.rsa < 1); assert.ok(Number.isFinite(f.phi) && Number.isFinite(f.psi));
  const g = S.residueFacts('dimer', 'B:125');
  assert.equal(g.name, 'Aspartate'); assert.equal(g.cls, 'negative');
  assert.equal(S.residueFacts('enzyme', 'A:1'), null, 'residues 1 and 2 are not in the model');
});

test('colour scales: hydropathy runs blue to amber, burial runs amber to cyan, the rainbow never leaves 0..1', () => {
  const lo = S.hydropathyColor(-4.5), mid = S.hydropathyColor(0.0), hi = S.hydropathyColor(4.5);
  assert.ok(lo[2] > lo[0] && hi[0] > hi[2] && mid.every((v) => v > 0.6));
  assert.ok(S.burialColor(0, 0.2)[0] > S.burialColor(0, 0.2)[2] && S.burialColor(0.9, 0.2)[2] > S.burialColor(0.9, 0.2)[0]);
  for (let t = 0; t <= 1.0001; t += 0.05) assert.ok(unit(S.rainbow(t)));
});

test('camera maths: a quarter turn about the vertical axis swaps x and depth; the slice removes the front', () => {
  const q = rotate([1, 0, 0], Math.PI / 2, 0);
  near(q[0], 0, 1e-12); near(q[2], -1, 1e-12);
  const up = rotate([0, 1, 0], 0, Math.PI / 2);
  near(up[1], 0, 1e-12); near(up[2], 1, 1e-12);
  const cam = { ...DEFAULT_CAM, yaw: 0, pitch: 0, target: [1, 1, 1], radius: 10 };
  const fr = frameFor(1000, 700, cam);
  const p = projectPoint([1, 1, 1], cam, fr);
  near(p[0], fr.cx, 1e-9); near(p[1], fr.cy, 1e-9); near(p[2], 0, 1e-9);
  const right = projectPoint([2, 1, 1], cam, fr);
  assert.ok(right[0] > p[0] && right[1] === p[1]);
  assert.equal(sliceDepth({ ...cam, slice: 0 }), null);
  near(sliceDepth({ ...cam, slice: 0.5 }), 0, 1e-12);
  assert.ok(sliceDepth({ ...cam, slice: 0.9 }) < 0);
  assert.ok(frameFor(390, 844, cam).px > 0 && frameFor(1440, 900, cam).cx > 1440 / 2);
});

console.log(`\n${passed} scene checks passed`);
