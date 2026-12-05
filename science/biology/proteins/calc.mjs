// Hive Academy · Protein Architecture · the small calculations behind the interactive panels.
// Pure functions (no DOM, no network), tested in calc.test.mjs. Formulas and constants are stated next to each function.
import { AMINO, ORDER } from './data/aminoacids.mjs';

export const R_J = 8.314462618; // J / (mol K), CODATA 2018 exact value of the gas constant
export const KCAL = 4184; // joules in a kilocalorie (thermochemical)
export const T_ROOM = 298.15; // kelvin (25 C)
export const WATER_MASS = 18.015; // g/mol: a free peptide is the residues plus one water
export const SECONDS_PER_YEAR = 31557600; // Julian year
export const AGE_UNIVERSE_YEARS = 13.8e9; // about 13.8 billion years (Planck 2018: 13.787 +/- 0.020)

// ---------------------------------------------------------------------------------------------------------------------------------
// Levinthal's paradox. If each of n residues could take `states` conformations independently, a chain has states^n conformations in all.
// A random search at `perSecond` conformations per second would need conformations / perSecond seconds. The numbers are huge, so they are
// carried as base-10 logarithms. This is Levinthal's argument, a deliberately crude count, not a model of how real proteins fold.
export function levinthal(n, states = 3, perSecond = 1e13) {
  if (!(n >= 1) || !(states >= 2) || !(perSecond > 0)) throw new RangeError('Expected n >= 1, states >= 2 and a positive rate');
  const log10Conformations = n * Math.log10(states);
  const log10Seconds = log10Conformations - Math.log10(perSecond);
  const log10Years = log10Seconds - Math.log10(SECONDS_PER_YEAR);
  return { log10Conformations, log10Seconds, log10Years, log10Universes: log10Years - Math.log10(AGE_UNIVERSE_YEARS) };
}
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
/** An integer written in superscript digits (for exponents). */
export const sup = (n) => [...String(n)].map((c) => SUP[c]).join('');
/** Writes 10^x as "m × 10ᵉ" with m rounded to two decimals (values below 1000 are written plainly). */
export function sci(log10) {
  if (log10 < 3) return String(Math.round(10 ** log10 * 100) / 100);
  let e = Math.floor(log10), m = Math.round(10 ** (log10 - e) * 100) / 100;
  if (m >= 10) { m = 1; e += 1; }
  return `${m.toFixed(2)} × 10${sup(e)}`;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// One class of independent binding sites at equilibrium: fraction occupied = [L] / (Kd + [L]) (free ligand concentration given).
export function occupancy(L, Kd) {
  if (!Number.isFinite(L) || !Number.isFinite(Kd) || L < 0 || Kd <= 0) throw new RangeError('Expected free ligand >= 0 and Kd > 0');
  return L / (L + Kd);
}
/** The free ligand concentration at which a fraction theta of sites is occupied: [L] = Kd * theta / (1 - theta). */
export function ligandFor(theta, Kd) {
  if (!(theta > 0 && theta < 1) || !(Kd > 0)) throw new RangeError('Expected 0 < theta < 1 and Kd > 0');
  return (Kd * theta) / (1 - theta);
}
/** Standard binding free energy of the reaction written as dissociation reversed: dG = R T ln(Kd / 1 M), which is negative for Kd < 1 M. */
export function bindingEnergy(KdMolar, T = T_ROOM) {
  if (!(KdMolar > 0) || !(T > 0)) throw new RangeError('Expected Kd > 0 (molar) and T > 0');
  const J = R_J * T * Math.log(KdMolar);
  return { kJ: J / 1000, kcal: J / KCAL };
}
/** The change in dG for a tenfold change in Kd: R T ln 10 (about 1.36 kcal/mol, 5.71 kJ/mol at 25 C). */
export const tenfold = (T = T_ROOM) => ({ kJ: (R_J * T * Math.LN10) / 1000, kcal: (R_J * T * Math.LN10) / KCAL });

// ---------------------------------------------------------------------------------------------------------------------------------
// Peptides built from the twenty amino acids.
export const MAX_PEPTIDE = 16;
/** Charge of each ionizable group at a given pH by the Henderson-Hasselbalch equation. pKa: Nelson & Cox, Lehninger Principles of Biochemistry (Table 3-1). */
export const TERMINI = { amino: 9.69, carboxyl: 2.34 };
const frac = (pH, pKa, sign) => (sign > 0 ? 1 / (1 + 10 ** (pH - pKa)) : -1 / (1 + 10 ** (pKa - pH)));
const POSITIVE = new Set(['K', 'R', 'H']);
const NEGATIVE = new Set(['D', 'E', 'C', 'Y']);

export function netCharge(seq, pH = 7) {
  if (!seq) return 0;
  let q = frac(pH, TERMINI.amino, +1) + frac(pH, TERMINI.carboxyl, -1);
  for (const a of seq) {
    const pKa = AMINO[a]?.pKa;
    if (pKa == null) continue;
    if (POSITIVE.has(a)) q += frac(pH, pKa, +1);
    else if (NEGATIVE.has(a)) q += frac(pH, pKa, -1);
  }
  return q;
}
export const mass = (seq) => (seq ? [...seq].reduce((s, a) => s + AMINO[a].mass, 0) + WATER_MASS : 0);
/** Grand average of hydropathy: the mean Kyte-Doolittle value of the residues (Kyte & Doolittle 1982). */
export const gravy = (seq) => (seq ? [...seq].reduce((s, a) => s + AMINO[a].hydropathy, 0) / seq.length : 0);
export function composition(seq) {
  const out = { aliphatic: 0, aromatic: 0, polar: 0, positive: 0, negative: 0 };
  for (const a of seq) out[AMINO[a].cls]++;
  return out;
}
export function peptideProps(seq, pH = 7) {
  return { length: seq.length, mass: mass(seq), gravy: gravy(seq), charge: netCharge(seq, pH), composition: composition(seq), cysteines: [...seq].filter((a) => a === 'C').length };
}

/** Three challenges for the peptide builder. Each `test` gets the sequence and returns true when it is met. */
export const CHALLENGES = [
  { id: 'positive', text: 'Build a peptide with a net charge of +2 or more at pH 7 (the charge is rounded to the nearest whole number).', hint: 'Lysine (K) and arginine (R) carry a positive charge on their side chains.', test: (s) => s.length >= 3 && Math.round(netCharge(s, 7)) >= 2 },
  { id: 'greasy', text: 'Build a peptide of at least 4 residues that is mostly water-hating: an average hydropathy (GRAVY) above +2.', hint: 'Isoleucine (I), valine (V) and leucine (L) have the highest hydropathy values.', test: (s) => s.length >= 4 && gravy(s) > 2 },
  { id: 'negative', text: 'Build a peptide with a net charge of −2 or less at pH 7 and at least 4 residues.', hint: 'Aspartate (D) and glutamate (E) carry a negative charge on their side chains.', test: (s) => s.length >= 4 && Math.round(netCharge(s, 7)) <= -2 },
];

export { ORDER };
