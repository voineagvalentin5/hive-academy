// node science/biology/proteins/calc.test.mjs
import assert from 'node:assert/strict';
import { AMINO } from './data/aminoacids.mjs';
import * as C from './calc.mjs';

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('ok', name); };
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} vs ${b} (±${tol})`);

test('Levinthal: 100 residues, 3 states each, 10^13 conformations per second', () => {
  const r = C.levinthal(100, 3, 1e13);
  near(r.log10Conformations, 47.712, 0.001); // 3^100 = 5.15e47
  near(r.log10Seconds, 34.712, 0.001);
  near(r.log10Years, 27.213, 0.001); // 1.6e27 years
  near(r.log10Universes, 17.07, 0.01); // about 10^17 ages of the universe
  assert.equal(C.sci(r.log10Conformations), '5.15 × 10⁴⁷');
});
test('Levinthal: small chains are quick, and bad input is refused', () => {
  const r = C.levinthal(10, 3, 1e13); // 3^10 = 59049 conformations: milliseconds
  assert.ok(r.log10Seconds < -7);
  assert.throws(() => C.levinthal(0)); assert.throws(() => C.levinthal(10, 1)); assert.throws(() => C.levinthal(10, 3, 0));
});
test('sci formatting rounds up across a power of ten and writes small numbers plainly', () => {
  assert.equal(C.sci(Math.log10(9.999e12)), '1.00 × 10¹³');
  assert.equal(C.sci(Math.log10(42)), '42');
  assert.equal(C.sci(3), '1.00 × 10³');
  assert.equal(C.sup(-12), '⁻¹²');
});

test('occupancy: half at [L] = Kd, nine tenths at nine Kd, and a check on bad input', () => {
  near(C.occupancy(5, 5), 0.5, 1e-12); near(C.occupancy(45, 5), 0.9, 1e-12); near(C.occupancy(0, 5), 0, 1e-12);
  near(C.occupancy(10, 5), 2 / 3, 1e-12);
  assert.throws(() => C.occupancy(-1, 5)); assert.throws(() => C.occupancy(1, 0)); assert.throws(() => C.occupancy(NaN, 1));
});
test('ligandFor inverts occupancy', () => {
  for (const th of [0.1, 0.5, 0.9, 0.99]) near(C.occupancy(C.ligandFor(th, 3.7), 3.7), th, 1e-12);
  near(C.ligandFor(0.9, 1), 9, 1e-12); near(C.ligandFor(0.99, 1), 99, 1e-9);
  assert.throws(() => C.ligandFor(1, 1)); assert.throws(() => C.ligandFor(0, 1));
});
test('binding energy: Kd 1 uM is about -8.18 kcal/mol at 25 C, 1 M is zero, tenfold is 1.364 kcal/mol', () => {
  const g = C.bindingEnergy(1e-6);
  near(g.kcal, -8.185, 0.005); near(g.kJ, -34.25, 0.05);
  near(C.bindingEnergy(1).kcal, 0, 1e-12);
  const t = C.tenfold();
  near(t.kcal, 1.364, 0.001); near(t.kJ, 5.708, 0.001);
  near(C.bindingEnergy(1e-7).kcal - C.bindingEnergy(1e-6).kcal, -t.kcal, 1e-9);
  assert.throws(() => C.bindingEnergy(0));
});

test('amino-acid table matches the Kyte-Doolittle scale and the Nelson & Cox pKa values (typed here independently)', () => {
  const KD = { A: 1.8, R: -4.5, N: -3.5, D: -3.5, C: 2.5, Q: -3.5, E: -3.5, G: -0.4, H: -3.2, I: 4.5, L: 3.8, K: -3.9, M: 1.9, F: 2.8, P: -1.6, S: -0.8, T: -0.7, W: -0.9, Y: -1.3, V: 4.2 };
  const PKA = { D: 3.65, E: 4.25, H: 6.0, C: 8.18, Y: 10.07, K: 10.53, R: 12.48 };
  for (const [a, v] of Object.entries(KD)) assert.equal(AMINO[a].hydropathy, v, `hydropathy of ${a}`);
  for (const a of Object.keys(KD)) assert.equal(AMINO[a].pKa, PKA[a] ?? null, `pKa of ${a}`);
});
test('residue masses: a dipeptide is two residues plus one water (glycylglycine 132.12)', () => {
  near(C.mass('GG'), 132.12, 0.01);
  near(C.mass('A'), 89.09, 0.01); // free alanine 89.09
  assert.equal(C.mass(''), 0);
});
test('residue masses agree with the element counts of each formula (free amino acid minus water)', () => {
  const m = { C: 12.011, H: 1.008, N: 14.007, O: 15.999, S: 32.06 };
  for (const [a, d] of Object.entries(AMINO)) {
    let free = 0;
    for (const [, el, n] of d.formula.matchAll(/([A-Z])(\d*)/g).map((x) => [x[0], x[1], x[2] === '' ? 1 : +x[2]])) free += m[el] * n;
    near(free - C.WATER_MASS, d.mass, 0.06, `${a} ${d.formula}`);
  }
});
test('GRAVY and composition', () => {
  near(C.gravy('IVL'), (4.5 + 4.2 + 3.8) / 3, 1e-12);
  near(C.gravy('KRD'), (-3.9 - 4.5 - 3.5) / 3, 1e-12);
  assert.equal(C.gravy(''), 0);
  assert.deepEqual(C.composition('AFSKD'), { aliphatic: 1, aromatic: 1, polar: 1, positive: 1, negative: 1 });
});
test('net charge by Henderson-Hasselbalch', () => {
  near(C.netCharge('G', 7), 0, 0.01); // the two termini cancel
  near(C.netCharge('K', 7), 1, 0.01);
  near(C.netCharge('D', 7), -1, 0.01);
  near(C.netCharge('GKRG', 7), 2, 0.02);
  near(C.netCharge('DEDE', 7), -4, 0.02);
  near(C.netCharge('H', 7), 0.09, 0.02); // histidine, pKa 6.0: about 9% protonated at pH 7
  assert.ok(C.netCharge('GG', 1) > 0.9 && C.netCharge('GG', 13) < -0.9);
  assert.equal(C.netCharge('', 7), 0);
});
test('the three peptide challenges can each be met, and an empty peptide meets none', () => {
  const by = Object.fromEntries(C.CHALLENGES.map((c) => [c.id, c]));
  assert.ok(by.positive.test('KRG') && !by.positive.test('GGG'));
  assert.ok(by.greasy.test('LIVA') && !by.greasy.test('LIV') && !by.greasy.test('DEKR'));
  assert.ok(by.negative.test('DEGA') && !by.negative.test('KKKK'));
  for (const c of C.CHALLENGES) assert.ok(!c.test(''));
});
test('peptideProps bundles them', () => {
  const p = C.peptideProps('CKRC', 7);
  assert.equal(p.length, 4); assert.equal(p.cysteines, 2); assert.ok(p.mass > 400 && p.mass < 600); assert.ok(p.charge > 1.5);
});

console.log(`\n${passed} calculation checks passed`);
