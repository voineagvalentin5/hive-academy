// node science/biology/proteins/analysis.test.mjs
// 1. The geometry functions give the textbook answer on small hand-checkable cases.
// 2. They agree with two independent programs (Biopython and freesasa; see tools/reference_check.py) on the real structures.
// 3. data/derived.mjs is exactly what tools/derive.mjs computes now, so the numbers on the page cannot drift from the coordinates.
// 4. Every fact the lesson text states about the structures is asserted here against the data.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as A from './analysis.mjs';
import { enzyme } from './data/enzyme-1pwc.mjs';
import { dimer } from './data/hivpr-1qbs.mjs';
import { crambin1EJG } from './data/crambin-1ejg.mjs';
import { AMINO, ORDER } from './data/aminoacids.mjs';
import { derived } from './data/derived.mjs';
import { protein as crambin1CRN } from './protein-data.mjs';
import { derive } from './tools/derive.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const ref = JSON.parse(readFileSync(join(here, 'tools', 'reference-values.json'), 'utf8'));
let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('ok', name); };
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} vs ${b} (±${tol})`);
const wrap = (d) => ((d + 540) % 360) - 180;

// ---------------------------------------------------------------------------------------------------------------------------------
test('dihedral angle: cis 0, trans 180, quarter turns ±90 (IUPAC sign)', () => {
  const p0 = [1, 1, 0], p1 = [0, 0, 0], p2 = [1, 0, 0];
  near(A.dihedral(p0, p1, p2, [0, 1, 0]), 0, 1e-9);
  near(Math.abs(A.dihedral(p0, p1, p2, [0, -1, 0])), 180, 1e-9);
  near(A.dihedral(p0, p1, p2, [0, 0, 1]), 90, 1e-9); // looking along p1→p2 with +z up, +y is on the left: left to up is clockwise, so positive
  near(A.dihedral(p0, p1, p2, [0, 0, -1]), -90, 1e-9);
});
test('SASA of one atom is the area of its probe-inflated sphere; far atoms add; touching atoms hide each other', () => {
  const one = A.sasa([{ el: 'C', p: [0, 0, 0] }])[0];
  near(one, 4 * Math.PI * (1.7 + 1.4) ** 2, 1e-9);
  const two = A.sasa([{ el: 'C', p: [0, 0, 0] }, { el: 'C', p: [20, 0, 0] }]);
  near(two[0] + two[1], 2 * one, 1e-9);
  const near2 = A.sasa([{ el: 'C', p: [0, 0, 0] }, { el: 'C', p: [1.5, 0, 0] }]);
  assert.ok(near2[0] < one * 0.8 && near2[1] < one * 0.8);
  near(near2[0], near2[1], 0.005 * near2[0]); // equal up to the finite number of test points (the two spheres see different points)
});
test('SASA of a sphere of 13 carbons: the buried centre atom has no exposed surface', () => {
  const atoms = [{ el: 'C', p: [0, 0, 0] }];
  for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [1, 1, 1], [-1, 1, 1], [1, -1, 1], [1, 1, -1], [-1, -1, 1], [-1, 1, -1]]) atoms.push({ el: 'C', p: [x * 1.4, y * 1.4, z * 1.4] });
  assert.equal(A.sasa(atoms)[0], 0);
});
test('RMSD: zero for a rotated and shifted copy, nonzero for a mirror image, known value for a stretch', () => {
  const P = [[0, 0, 0], [3, 0, 0], [0, 4, 0], [1, 2, 5]];
  const rot = (p) => [-p[1] + 7, p[0] - 2, p[2] + 3]; // a quarter turn about z, then a shift
  near(A.rmsd(P, P.map(rot)), 0, 1e-6);
  assert.ok(A.rmsd(P, P.map((p) => [-p[0], p[1], p[2]])) > 0.5);
  near(A.rmsd([[0, 0, 0], [2, 0, 0]], [[0, 0, 0], [4, 0, 0]]), 1, 1e-9); // the two points move 1 each, after centring
});
test('radius of gyration, centroid distances and contacts', () => {
  near(A.radiusOfGyration([[0, 0, 0], [4, 0, 0]]), 2, 1e-12);
  const a = [{ el: 'N', p: [0, 0, 0] }, { el: 'C', p: [0, 0, 5] }], b = [{ el: 'O', p: [2.9, 0, 0] }, { el: 'O', p: [9, 0, 0] }];
  assert.equal(A.atomContacts(a, b, 4).length, 1);
  assert.equal(A.hbondCandidates(a, b).length, 1); // N···O at 2.9 A; the carbon is not a hydrogen-bond partner
  assert.equal(A.hbondCandidates([{ el: 'N', p: [0, 0, 0] }], [{ el: 'O', p: [2.0, 0, 0] }]).length, 0, 'closer than 2.3 A is not counted');
  assert.equal(A.hbondCandidates([{ el: 'O', p: [0, 0, 0] }], [{ el: 'O', p: [2.42, 0, 0] }]).length, 1, 'a very short carboxylate-hydroxyl pair still counts');
});
test('bond guessing reproduces the bonds of all twenty amino-acid templates', () => {
  for (const a of ORDER) {
    const t = AMINO[a], atoms = t.atoms.map((x) => ({ name: x[0], el: x[1], p: [x[2], x[3], x[4]] }));
    const mine = A.bondsByDistance(atoms).map((b) => b.join('-')).sort();
    const theirs = t.bonds.map((b) => [...b].sort((p, q) => p - q).join('-')).sort();
    assert.deepEqual(mine, theirs, `bonds of ${t.name}`);
  }
});
test('bond guessing reproduces the ligand bonds', () => {
  const atoms = enzyme.ligand.atoms.map((x) => ({ name: x[0], el: x[1], p: [x[2], x[3], x[4]] }));
  const mine = A.bondsByDistance(atoms).map((b) => b.join('-')).sort();
  const theirs = enzyme.ligand.bonds.map((b) => [...b].sort((p, q) => p - q).join('-')).sort();
  assert.deepEqual(mine, theirs);
});

// ---------------------------------------------------------------------------------------------------------------------------------
const res = enzyme.residues;
const atoms = A.atomsOf(res);
test('1PWC: heavy-atom count matches Biopython', () => assert.equal(atoms.length, ref['1PWC'].atoms));
test('1PWC: backbone angles match Biopython to 0.01 degree', () => {
  const mine = new Map(A.backboneAngles(res).map((x) => [x.n, x]));
  let compared = 0, worst = 0;
  for (const [n, phi, psi] of ref['1PWC'].phiPsi) {
    const m = mine.get(n);
    for (const [a, b] of [[m.phi, phi], [m.psi, psi]]) {
      if (b == null) { assert.equal(a, null, `residue ${n}: Biopython has no angle`); continue; }
      assert.notEqual(a, null, `residue ${n}: missing angle`);
      worst = Math.max(worst, Math.abs(wrap(a - b))); compared++;
    }
  }
  console.log('   compared', compared, 'angles; largest difference', worst.toExponential(2), 'degrees');
  assert.ok(worst < 0.01);
  assert.ok(compared >= 686);
});
test('1PWC: peptide-bond omega angles and the mean C-N length match Biopython', () => {
  const bonds = A.peptideBonds(res);
  assert.equal(bonds.length, ref['1PWC'].omega.length);
  let worst = 0;
  bonds.forEach((b, i) => { assert.equal(b.from, ref['1PWC'].omega[i][0]); worst = Math.max(worst, Math.abs(wrap(b.omega - ref['1PWC'].omega[i][1]))); });
  assert.ok(worst < 0.01, `omega differs by ${worst}`);
  near(bonds.reduce((s, b) => s + b.cn, 0) / bonds.length, ref['1PWC'].cnMean, 2e-4);
});
test('1PWC: solvent-accessible surface agrees with Biopython (0.3%) and with freesasa (different radii, so looser)', () => {
  const areas = A.sasa(atoms);
  const total = areas.reduce((s, v) => s + v, 0);
  const bio = ref['1PWC'].sasaTotal, fs = ref['1PWC'].freesasaTotalProtOr;
  console.log('   total', total.toFixed(1), 'A^2; Biopython', bio.toFixed(1), `(${(100 * (total / bio - 1)).toFixed(2)}%); freesasa ProtOr radii`, fs.toFixed(1), `(${(100 * (total / fs - 1)).toFixed(1)}%)`);
  assert.ok(Math.abs(total / bio - 1) < 0.003);
  assert.ok(Math.abs(total / fs - 1) < 0.1);
  const per = A.residueSasa(atoms, areas);
  let worst = 0;
  for (const r of res) { const mine = per.get(`A${r.n}`) / AMINO[r.aa].maxASA; worst = Math.max(worst, Math.abs(mine - ref['1PWC'].rsa[String(r.n)])); }
  console.log('   relative accessibility, largest per-residue difference from Biopython:', worst.toFixed(4));
  assert.ok(worst < 0.02);
});
test('1PWC: radius of gyration of the C-alpha atoms matches', () => near(A.radiusOfGyration(res.map((r) => r.ca)), ref['1PWC'].rg, 1e-3));
test('1QBS: buried surface of the dimer interface agrees with Biopython (0.5%)', () => {
  const dA = A.atomsOf(dimer.chains.A, 'A'), dB = A.atomsOf(dimer.chains.B, 'B');
  const sum = (xs) => xs.reduce((a, b) => a + b, 0);
  const both = sum(A.sasa([...dA, ...dB])), alone = sum(A.sasa(dA)) + sum(A.sasa(dB));
  console.log('   buried', (alone - both).toFixed(1), 'A^2; Biopython', ref['1QBS'].buried.toFixed(1));
  assert.ok(Math.abs((alone - both) / ref['1QBS'].buried - 1) < 0.005);
  assert.ok(Math.abs(both / ref['1QBS'].sasaDimer - 1) < 0.003);
});
test('crambin: the lesson-draft 1CRN C-alpha atoms match the independent 1EJG structure to about 0.1 A', () => {
  const P = crambin1CRN.residues.map((r) => r.xyz), Q = crambin1EJG.ca;
  assert.equal(P.length, Q.length);
  const mine = A.rmsd(P, Q);
  near(mine, ref.crambin.rmsdCA, 2e-3);
  assert.ok(mine < 0.15);
  // Natural crambin is a mixture of isoforms (Pro22/Ser22 and Leu25/Ile25). The two entries agree everywhere except residue 25, where
  // 1CRN's model has isoleucine and 1EJG's first conformation has leucine; neither is an error.
  const a = crambin1CRN.residues.map((r) => r.aa), b = [...crambin1EJG.sequenceFirstConformer];
  const diff = a.map((x, i) => (x === b[i] ? null : `${i + 1}:${x}/${b[i]}`)).filter(Boolean);
  assert.deepEqual(diff, ['25:I/L']); // draft (1CRN) / 1EJG
});

// ---------------------------------------------------------------------------------------------------------------------------------
test('data/derived.mjs is exactly what tools/derive.mjs computes now', () => {
  assert.equal(JSON.stringify(derive()), JSON.stringify(derived));
});

test('provenance: every source file is identified by a SHA-256, and the entries carry their citation', () => {
  for (const s of [enzyme.source, dimer.source, crambin1EJG.source]) { assert.match(s.sha256, /^[0-9a-f]{64}$/); assert.ok(s.file.length > 5); }
  assert.match(enzyme.title, /PENICILLOYL ACYL ENZYME/);
  assert.equal(enzyme.doi, '10.1016/J.JMB.2004.10.076'); assert.equal(enzyme.pmid, '15581896'); assert.equal(enzyme.resolution, 1.1);
  assert.equal(enzyme.ec, '3.4.16.4');
  assert.equal(dimer.id, '1QBS');
  assert.match(dimer.note, /no header/);
});

// What the lesson says about the structures, checked against the coordinates.
test('1PWC: the three conserved motifs of the penicillin-recognizing enzymes are in the sequence where the text says', () => {
  const at = (n) => res.find((r) => r.n === n).aa;
  assert.equal([62, 63, 64, 65].map(at).join(''), 'SVTK'); // S-x-x-K, with the active-site serine
  assert.equal([159, 160, 161].map(at).join(''), 'YSN'); // Y-x-N
  assert.equal([298, 299, 300].map(at).join(''), 'HTG'); // (K/H)-T-G
  assert.equal(res.length, 345); assert.equal(res[0].n, 3); assert.equal(res.at(-1).n, 347);
});
test('1PWC: serine 62 is covalently bonded to the opened penicillin (an ester, 1.43 A)', () => {
  const og = atoms.find((a) => a.n === 62 && a.name === 'OG').p;
  const c7 = enzyme.ligand.atoms.find((a) => a[0] === 'C7');
  near(A.dist(og, [c7[2], c7[3], c7[4]]), 1.43, 0.005);
  near(enzyme.link.distance, 1.43, 0.005);
  assert.equal(enzyme.link.residue, 62); assert.equal(enzyme.link.atom, 'OG'); assert.equal(enzyme.link.ligandAtom, 'C7');
});
test('1PWC: the oxyanion hole (backbone N-H of Ser62 and Thr301 beside the carbonyl oxygen O8) and the arginine-carboxylate pair', () => {
  const h = derived.ligand.hbonds;
  const find = (n, atom, lig) => h.find((x) => x.n === n && x.atom === atom && x.ligAtom === lig);
  near(find(62, 'N', 'O8').d, 2.84, 0.005); near(find(301, 'N', 'O8').d, 2.83, 0.005);
  near(derived.ligand.ionic[0].d, 2.641, 0.001); assert.equal(derived.ligand.ionic[0].n, 285); assert.equal(derived.ligand.ionic[0].aa, 'R');
  assert.equal(h.length, 12);
  near(find(299, 'OG1', 'O13').d, 2.42, 0.005); // threonine 299 of the H-T-G motif to the carboxylate: a short, strong candidate
  assert.equal(derived.ligand.pocket.length, 11);
  assert.deepEqual(derived.ligand.hydrophobic.residues.map((r) => r.n).sort((a, b) => a - b), [120, 159, 233]);
});
test('1PWC: one cis peptide bond, before a proline; all the others are trans and planar to a few degrees', () => {
  const p = derived.enzyme.peptide;
  assert.equal(p.cis.length, 1); assert.deepEqual([p.cis[0].from, p.cis[0].to, p.cis[0].aa], [200, 201, 'HP']);
  assert.equal(p.nTrans, 343); assert.equal(p.n, 344);
  assert.ok(p.meanTransOmega > 172 && p.meanTransOmega < 178 && p.sdTransOmega < 6);
  assert.ok(p.meanCN > 1.32 && p.meanCN < 1.34, 'partial double bond: shorter than a C-N single bond (about 1.45 A)');
});
test('1PWC: the folded chain is far smaller than its stretched-out length', () => {
  const e = derived.enzyme;
  assert.ok(e.contour > 1300 && e.contour < 1320 && e.span < 60 && e.contour / e.span > 20);
  assert.ok(e.meanCaCa > 3.78 && e.meanCaCa < 3.82, 'trans peptides keep neighbouring C-alpha atoms 3.8 A apart');
});
test('1PWC: buried fraction falls from nonpolar to polar to charged residues', () => {
  const b = derived.enzyme.burial, f = (g) => g.buried / g.n;
  assert.ok(f(b.nonpolar) > f(b.polar) && f(b.polar) > f(b.charged));
  assert.ok(b.nonpolar.meanRsa < b.polar.meanRsa && b.polar.meanRsa < b.charged.meanRsa);
  assert.equal(b.nonpolar.n + b.polar.n + b.charged.n, 345);
});
test('1PWC: the helix and strand regions cluster in their Ramachandran boxes', () => {
  const ss = new Map(res.map((r) => [r.n, r])); const kind = (n) => ss.get(n).ss, aa = (n) => ss.get(n).aa;
  const rama = derived.enzyme.rama.filter(([n]) => aa(n) !== 'G' && aa(n) !== 'P');
  const inAlpha = ([, phi, psi]) => phi > -110 && phi < -30 && psi > -80 && psi < -5;
  const inBeta = ([, phi, psi]) => phi < -45 && (psi > 90 || psi < -170);
  const helix = rama.filter(([n]) => kind(n) === 'helix'), sheet = rama.filter(([n]) => kind(n) === 'sheet');
  assert.ok(helix.filter(inAlpha).length / helix.length > 0.8, 'helix residues in the alpha box');
  assert.ok(sheet.filter(inBeta).length / sheet.length > 0.9, 'strand residues in the beta box');
  assert.ok(rama.length > 290);
});
test('1QBS: two identical 99-residue chains with the Asp-Thr-Gly active-site triplet at 25-27 of each', () => {
  const m = derived.dimer;
  assert.equal(m.identicalSequences, true); assert.equal(m.residuesPerChain, 99);
  assert.equal(dimer.chains.A.length, 99); assert.equal(dimer.chains.B.length, 99);
  assert.equal(m.sequence.slice(24, 27), 'DTG');
  assert.equal(dimer.chains.B[0].n, 101); assert.equal(dimer.chains.B[24].n, 125); assert.equal(dimer.chains.B[24].aa, 'D');
  assert.ok(m.caRmsdAB < 0.6, 'the two chains are nearly the same shape');
  assert.ok(m.buried > 3000 && m.fractionOfChain > 0.2 && m.fractionOfChain < 0.35);
});
test('1QBS: the chain ends take part in the interface (the two termini of each chain make a four-stranded sheet)', () => {
  const m = derived.dimer.contactResidues;
  for (const side of ['A', 'B']) {
    const off = side === 'A' ? 0 : 100;
    for (const n of [1, 2, 3, 4, 96, 97, 98, 99]) assert.ok(m[side].includes(off + n), `residue ${off + n} touches the other chain`);
  }
});
test('1QBS: the two catalytic Asp25 carboxylates lie close together across the interface', () => {
  const d = derived.dimer.asp25;
  assert.ok(Math.min(...d.map((x) => x.d)) < 3.5);
  assert.equal(d.length, 4);
});
test('assignSS: from backbone angles alone it agrees with the deposited 1PWC annotation for most residues', () => {
  const mine = A.assignSS(res);
  const agree = res.filter((r, i) => mine[i] === r.ss).length / res.length;
  const sheetHit = res.filter((r, i) => r.ss === 'sheet' && mine[i] === 'sheet').length / res.filter((r) => r.ss === 'sheet').length;
  const helixHit = res.filter((r, i) => r.ss === 'helix' && mine[i] === 'helix').length / res.filter((r) => r.ss === 'helix').length;
  console.log('   three-state agreement', (100 * agree).toFixed(1) + '%; helix residues found', (100 * helixHit).toFixed(1) + '%; strand residues found', (100 * sheetHit).toFixed(1) + '%');
  assert.ok(agree > 0.83, `agreement ${agree}`);
  assert.ok(helixHit > 0.85 && sheetHit > 0.85);
  assert.equal(mine.length, res.length);
  // too-short runs are loops
  const fake = Array.from({ length: 6 }, (_, i) => ({ n: i + 1, atoms: [] }));
  assert.ok(A.assignSS(fake).every((x) => x === 'loop'));
});
test('caContacts: crambin has the 114 nonlocal pairs within 8 A that the first draft of this lesson counted; widening the cut-off never loses a pair', () => {
  const ca = crambin1CRN.residues.map((r) => r.xyz);
  assert.equal(A.caContacts(ca, 8, 3).length, 114);
  assert.ok(A.caContacts(ca, 8, 4).length < 114);
  assert.ok(A.caContacts(ca, 12, 3).length > 114 && A.caContacts(ca, 6, 3).length < 114);
  assert.ok(A.caContacts(ca, 8, 3).every(([i, j, d]) => j - i >= 3 && d <= 8));
  assert.throws(() => A.caContacts(ca, 0));
  const big = A.caContacts(res.map((r) => r.ca), 8, 4).length;
  assert.ok(big > 800 && big < 1500, `${big} contacts in the enzyme at 8 A`);
});
test('amino-acid templates: twenty residues, with the textbook atom counts and the same bonds as the formulas imply', () => {
  assert.equal(ORDER.length, 20); assert.equal(new Set(ORDER).size, 20);
  const heavy = { G: 5, A: 6, V: 8, L: 9, I: 9, M: 9, P: 8, F: 12, W: 15, Y: 13, S: 7, T: 8, C: 7, N: 9, Q: 10, K: 10, R: 12, H: 11, D: 9, E: 10 }; // non-hydrogen atoms of the free amino acid
  for (const [a, n] of Object.entries(heavy)) {
    const formula = AMINO[a].formula, count = [...formula.matchAll(/([CNOS])(\d*)/g)].reduce((s, m) => s + (m[2] === '' ? 1 : +m[2]), 0);
    assert.equal(count, n, `${a} ${formula}`);
    assert.ok(AMINO[a].atoms.length === n - 1 || AMINO[a].atoms.length === n, `${a}: ${AMINO[a].atoms.length} template atoms vs ${n} in the formula (the template may omit the second carboxylate oxygen)`);
  }
});

console.log(`\n${passed} analysis checks passed`);
