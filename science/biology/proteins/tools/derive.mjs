// Derives the numbers the Protein Architecture lesson quotes from the real coordinates and writes ../data/derived.mjs.
//
//     node science/biology/proteins/tools/derive.mjs
//
// Everything here is computed by analysis.mjs (checked against Biopython and freesasa by analysis.test.mjs); nothing is typed in by hand.
// The page imports derived.mjs so it does not repeat the 960-point surface calculation on every visit. analysis.test.mjs recomputes
// the same values and fails if this file is out of date.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as A from '../analysis.mjs';
import { peptidePlane } from '../mol-geometry.mjs';
import { enzyme } from '../data/enzyme-1pwc.mjs';
import { dimer } from '../data/hivpr-1qbs.mjs';
import { AMINO } from '../data/aminoacids.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const r = (x, d = 3) => Math.round(x * 10 ** d) / 10 ** d;

export const CONTACT = 4.0; // angstroms: a heavy-atom pair this close or closer counts as "in contact"
export const BURIED = 0.2; // relative accessibility below this counts as "buried" (a common convention; the lesson lets you move it)
export const GROUPS = { nonpolar: ['aliphatic', 'aromatic'], polar: ['polar'], charged: ['positive', 'negative'] };

export function derive() {
  const res = enzyme.residues;
  const atoms = A.atomsOf(res);
  const areas = A.sasa(atoms);
  const per = A.residueSasa(atoms, areas);
  const rsa = res.map((q) => per.get(`A${q.n}`) / AMINO[q.aa].maxASA);

  // ----- the chain: sequence, size, shape ------------------------------------------------------------------------
  const ca = res.map((q) => q.ca);
  const consecutive = [];
  for (let i = 1; i < res.length; i++) if (res[i].n - res[i - 1].n === 1) consecutive.push(A.dist(ca[i - 1], ca[i]));
  let span = 0;
  for (let i = 0; i < ca.length; i++) for (let j = i + 1; j < ca.length; j++) span = Math.max(span, A.dist(ca[i], ca[j]));
  const meanCaCa = consecutive.reduce((a, b) => a + b, 0) / consecutive.length;
  const ss = { helix: 0, sheet: 0, loop: 0 };
  res.forEach((q) => { ss[q.ss]++; });
  const runs = [];
  let start = 0;
  for (let i = 1; i <= res.length; i++) {
    if (i === res.length || res[i].ss !== res[start].ss || res[i].n - res[i - 1].n !== 1) {
      runs.push({ ss: res[start].ss, from: res[start].n, to: res[i - 1].n, len: i - start });
      start = i;
    }
  }
  const longest = (kind) => runs.filter((x) => x.ss === kind).sort((a, b) => b.len - a.len)[0];

  // ----- burial by residue class (the folding chapter) -----------------------------------------------------------
  const burial = {};
  for (const [g, classes] of Object.entries(GROUPS)) {
    const members = res.map((q, i) => ({ q, i })).filter(({ q }) => classes.includes(AMINO[q.aa].cls));
    const buried = members.filter(({ i }) => rsa[i] < BURIED).length;
    burial[g] = { n: members.length, buried, meanRsa: r(members.reduce((a, { i }) => a + rsa[i], 0) / members.length) };
  }

  // ----- backbone angles and the peptide bond (the structural-layers chapter) ------------------------------------
  const angles = A.backboneAngles(res);
  const rama = angles.filter((x) => x.phi != null && x.psi != null).map((x) => [x.n, r(x.phi, 2), r(x.psi, 2)]);
  const bonds = A.peptideBonds(res);
  const cn = A.stats(bonds.map((b) => b.cn));
  const cis = bonds.filter((b) => Math.abs(b.omega) < 30).map((b) => ({ from: b.from, to: b.to, aa: `${res.find((q) => q.n === b.from).aa}${res.find((q) => q.n === b.to).aa}`, omega: r(b.omega, 1) }));
  const trans = A.stats(bonds.filter((b) => Math.abs(b.omega) > 150).map((b) => Math.abs(b.omega)));
  const planes = res.slice(0, -1).map((q, i) => (res[i + 1].n - q.n === 1 ? peptidePlane(res, i)?.maxOffPlane : null)).filter((x) => x != null);

  // ----- the ligand in the pocket (the enzyme and binding chapters) ----------------------------------------------
  const lig = enzyme.ligand.atoms.map((a) => ({ el: a[1], name: a[0], p: [a[2], a[3], a[4]], n: 0, aa: 'LIG', chain: 'L' }));
  const ligAlone = A.sasa(lig).reduce((a, b) => a + b, 0);
  const withProtein = A.sasa([...atoms, ...lig]);
  const ligInComplex = withProtein.slice(atoms.length).reduce((a, b) => a + b, 0);
  const near = new Map();
  for (const c of A.atomContacts(atoms, lig, CONTACT)) {
    const a = atoms[c.a];
    const old = near.get(a.n);
    if (!old || c.d < old.d) near.set(a.n, { n: a.n, aa: a.aa, atom: a.name, ligAtom: lig[c.b].name, d: r(c.d) });
  }
  const pocket = [...near.values()].sort((a, b) => a.n - b.n);
  const hbonds = A.hbondCandidates(atoms, lig).map((h) => ({ n: atoms[h.a].n, aa: atoms[h.a].aa, atom: atoms[h.a].name, ligAtom: lig[h.b].name, d: r(h.d) })).sort((a, b) => a.d - b.d);
  const POS = { K: ['NZ'], R: ['NE', 'NH1', 'NH2'] };
  const ionic = A.atomContacts(atoms, lig, CONTACT).filter((c) => (POS[atoms[c.a].aa] || []).includes(atoms[c.a].name) && ['O12', 'O13'].includes(lig[c.b].name))
    .map((c) => ({ n: atoms[c.a].n, aa: atoms[c.a].aa, atom: atoms[c.a].name, ligAtom: lig[c.b].name, d: r(c.d) })).sort((a, b) => a.d - b.d);
  const nonpolarRes = new Set(res.filter((q) => GROUPS.nonpolar.includes(AMINO[q.aa].cls)).map((q) => q.n));
  const hydrophobic = A.atomContacts(atoms, lig, CONTACT).filter((c) => atoms[c.a].el === 'C' && lig[c.b].el === 'C' && nonpolarRes.has(atoms[c.a].n));
  const hydrophobicByRes = new Map();
  for (const c of hydrophobic) hydrophobicByRes.set(atoms[c.a].n, (hydrophobicByRes.get(atoms[c.a].n) || 0) + 1);

  // ----- the dimer (quaternary structure and protein-protein binding) --------------------------------------------
  const dA = A.atomsOf(dimer.chains.A, 'A');
  const dB = A.atomsOf(dimer.chains.B, 'B');
  const both = [...dA, ...dB];
  const areaBoth = A.sasa(both);
  const areaA = A.sasa(dA);
  const areaB = A.sasa(dB);
  const sum = (xs) => xs.reduce((a, b) => a + b, 0);
  const perBoth = A.residueSasa(both, areaBoth);
  const perA = A.residueSasa(dA, areaA);
  const perB = A.residueSasa(dB, areaB);
  const lost = (chain, perAlone, residues) => residues.map((q) => ({ n: q.n, aa: q.aa, drop: (perAlone.get(`${chain}${q.n}`) || 0) - (perBoth.get(`${chain}${q.n}`) || 0) }));
  const dropA = lost('A', perA, dimer.chains.A);
  const dropB = lost('B', perB, dimer.chains.B);
  const iface = (drops) => drops.filter((x) => x.drop >= 1).map((x) => x.n);
  const pairs = A.atomContacts(dA, dB, CONTACT);
  const touch = (side, key) => [...new Set(pairs.map((p) => (side === 'A' ? dA : dB)[p[key]].n))].sort((x, y) => x - y);
  const atomOf = (list, n, name) => list.find((a) => a.n === n && a.name === name).p;
  const aspPairs = ['OD1', 'OD2'].flatMap((x) => ['OD1', 'OD2'].map((y) => ({ a: x, b: y, d: r(A.dist(atomOf(dA, 25, x), atomOf(dB, 125, y)), 2) })));
  const caA = dimer.chains.A.map((q) => q.ca);
  const caB = dimer.chains.B.map((q) => q.ca);

  return {
    note: 'Generated by tools/derive.mjs from the coordinates in this folder. Do not edit by hand; analysis.test.mjs recomputes it.',
    constants: { contactAngstrom: CONTACT, buriedRsa: BURIED, probeAngstrom: A.PROBE, spherePoints: 960 },
    enzyme: {
      id: enzyme.id,
      residues: res.length,
      heavyAtoms: atoms.length,
      sequence: res.map((q) => q.aa).join(''),
      ss,
      featured: { helix: longest('helix'), sheet: longest('sheet'), loop: longest('loop') },
      sasaTotal: r(sum(areas), 1),
      rsa: rsa.map((x) => r(x)),
      burial,
      rg: r(A.radiusOfGyration(ca), 3),
      meanCaCa: r(meanCaCa, 3),
      contour: r((res.length - 1) * meanCaCa, 1),
      span: r(span, 1),
      rama,
      peptide: { n: bonds.length, meanCN: r(cn.mean, 4), sdCN: r(cn.sd, 4), minCN: r(cn.min, 3), maxCN: r(cn.max, 3), meanTransOmega: r(trans.mean, 2), sdTransOmega: r(trans.sd, 2), nTrans: trans.n, cis, planeOffMean: r(planes.reduce((a, b) => a + b, 0) / planes.length, 3), planeOffMax: r(Math.max(...planes), 3) },
    },
    ligand: {
      id: enzyme.ligand.id,
      atoms: lig.length,
      sasaAlone: r(ligAlone, 1),
      sasaInComplex: r(ligInComplex, 1),
      buriedFraction: r(1 - ligInComplex / ligAlone),
      pocket,
      hbonds,
      ionic,
      hydrophobic: { pairs: hydrophobic.length, residues: [...hydrophobicByRes.entries()].map(([n, c]) => ({ n, aa: res.find((q) => q.n === n).aa, pairs: c })).sort((a, b) => b.pairs - a.pairs) },
    },
    dimer: {
      id: dimer.id,
      residuesPerChain: dimer.chains.A.length,
      identicalSequences: dimer.chains.A.map((q) => q.aa).join('') === dimer.chains.B.map((q) => q.aa).join(''),
      sequence: dimer.chains.A.map((q) => q.aa).join(''),
      sasaDimer: r(sum(areaBoth), 1),
      sasaSeparate: r(sum(areaA) + sum(areaB), 1),
      buried: r(sum(areaA) + sum(areaB) - sum(areaBoth), 1),
      buriedPerChain: r((sum(areaA) + sum(areaB) - sum(areaBoth)) / 2, 1),
      fractionOfChain: r(((sum(areaA) + sum(areaB) - sum(areaBoth)) / 2) / sum(areaA)),
      contactPairs: pairs.length,
      contactResidues: { A: touch('A', 'a'), B: touch('B', 'b') },
      interface: { A: iface(dropA), B: iface(dropB) },
      asp25: aspPairs,
      caRmsdAB: r(A.rmsd(caA, caB), 3),
    },
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const d = derive();
  const out = join(here, '..', 'data', 'derived.mjs');
  writeFileSync(out, `// Numbers derived from the real coordinates by tools/derive.mjs (see that file). Regenerate with: node science/biology/proteins/tools/derive.mjs\nexport const derived = ${JSON.stringify(d)};\n`);
  console.log('wrote', out);
  const e = d.enzyme, l = d.ligand, m = d.dimer;
  console.log('enzyme', e.residues, 'residues', e.heavyAtoms, 'atoms; SASA', e.sasaTotal, 'A^2; Rg', e.rg, 'contour', e.contour, 'span', e.span, 'ss', JSON.stringify(e.ss));
  console.log('featured', JSON.stringify(e.featured));
  console.log('burial', JSON.stringify(e.burial));
  console.log('peptide', JSON.stringify(e.peptide));
  console.log('ligand', l.atoms, 'atoms; SASA alone', l.sasaAlone, 'in complex', l.sasaInComplex, 'buried', l.buriedFraction, '| pocket', l.pocket.length, 'residues; hbonds', l.hbonds.length, '; ionic', JSON.stringify(l.ionic), '; hydrophobic pairs', l.hydrophobic.pairs, JSON.stringify(l.hydrophobic.residues));
  console.log('dimer', m.residuesPerChain, 'x2; identical', m.identicalSequences, '; SASA dimer', m.sasaDimer, 'separate', m.sasaSeparate, 'buried', m.buried, 'per chain', m.buriedPerChain, `(${(100 * m.fractionOfChain).toFixed(1)}% of a chain)`, '; contact pairs', m.contactPairs, '; contact residues', m.contactResidues.A.length, m.contactResidues.B.length, '; interface (drop>=1)', m.interface.A.length, m.interface.B.length, '; asp25', JSON.stringify(m.asp25), '; CA rmsd A/B', m.caRmsdAB);
}
