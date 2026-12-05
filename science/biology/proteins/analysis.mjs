// Geometry of real structures: the calculations behind the numbers in the Protein Architecture lesson.
// Pure functions (no DOM, no network), tested in analysis.test.mjs and checked against Biopython and freesasa in
// tools/reference_check.py. Coordinates are in angstroms; angles in degrees.

export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const dist = (a, b) => len(sub(a, b));
export const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** The signed dihedral angle p0-p1-p2-p3 in degrees (IUPAC sign: looking along p1 to p2, clockwise is positive). */
export function dihedral(p0, p1, p2, p3) {
  const b0 = sub(p0, p1);
  const b1 = norm(sub(p2, p1));
  const b2 = sub(p3, p2);
  const v = sub(b0, mul(b1, dot(b0, b1)));
  const w = sub(b2, mul(b1, dot(b2, b1)));
  return (Math.atan2(dot(cross(b1, v), w), dot(v, w)) * 180) / Math.PI;
}

export const atomOf = (residue, name) => {
  const a = residue.atoms.find((x) => x[0] === name);
  return a ? [a[1], a[2], a[3]] : null;
};

/** The backbone angles of each residue of one chain (in order): phi, psi and omega (the peptide bond to the next residue), null where undefined. */
export function backboneAngles(residues) {
  return residues.map((r, i) => {
    const prev = residues[i - 1];
    const next = residues[i + 1];
    const joined = (a, b) => a && b && b.n - a.n === 1;
    const N = atomOf(r, 'N'), CA = atomOf(r, 'CA'), C = atomOf(r, 'C');
    const phi = joined(prev, r) && atomOf(prev, 'C') ? dihedral(atomOf(prev, 'C'), N, CA, C) : null;
    const psi = joined(r, next) && atomOf(next, 'N') ? dihedral(N, CA, C, atomOf(next, 'N')) : null;
    const omega = joined(r, next) && atomOf(next, 'N') && atomOf(next, 'CA') ? dihedral(CA, C, atomOf(next, 'N'), atomOf(next, 'CA')) : null;
    return { n: r.n, aa: r.aa, phi, psi, omega };
  });
}

/** Every peptide bond of a chain: the C-N distance and the omega angle, where the next residue follows directly. */
export function peptideBonds(residues) {
  const out = [];
  const angles = backboneAngles(residues);
  for (let i = 0; i < residues.length - 1; i++) {
    const r = residues[i], q = residues[i + 1];
    if (q.n - r.n !== 1) continue;
    const C = atomOf(r, 'C'), N = atomOf(q, 'N');
    if (C && N) out.push({ from: r.n, to: q.n, cn: dist(C, N), omega: angles[i].omega });
  }
  return out;
}

/** Statistics of a list of numbers. */
export function stats(xs) {
  const n = xs.length;
  const mean = xs.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / n);
  return { n, mean, sd, min: Math.min(...xs), max: Math.max(...xs) };
}

export function radiusOfGyration(points) {
  const n = points.length;
  const c = points.reduce((a, p) => add(a, p), [0, 0, 0]).map((v) => v / n);
  return Math.sqrt(points.reduce((a, p) => a + dot(sub(p, c), sub(p, c)), 0) / n);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Solvent-accessible surface: the Shrake-Rupley rolling-probe method. Test points are spread evenly over each atom's sphere
// (van der Waals radius plus the probe radius); a point counts as exposed if no other atom's sphere contains it.
export const RADII = { C: 1.70, N: 1.55, O: 1.52, S: 1.80 }; // angstroms, Bondi (1964) with the updates of Mantina et al. (2009)
export const PROBE = 1.4; // angstroms, a water molecule

const spherePoints = (n) => {
  const out = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let k = 0; k < n; k++) {
    const y = 1 - (2 * (k + 0.5)) / n;
    const r = Math.sqrt(1 - y * y);
    out.push([Math.cos(golden * k) * r, y, Math.sin(golden * k) * r]);
  }
  return out;
};

/** The exposed area of every atom (angstroms squared). `atoms` is a list of {el, p: [x, y, z]}. */
export function sasa(atoms, { probe = PROBE, points = 960 } = {}) {
  const unit = spherePoints(points);
  const R = atoms.map((a) => (RADII[a.el] ?? 1.7) + probe);
  const cell = 2 * Math.max(...R);
  const key = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  const grid = new Map();
  atoms.forEach((a, i) => {
    const k = key(...a.p);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(i);
  });
  const near = (i) => {
    const [x, y, z] = atoms[i].p;
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
    const list = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      for (const j of grid.get(`${cx + dx},${cy + dy},${cz + dz}`) ?? []) if (j !== i && dist(atoms[i].p, atoms[j].p) < R[i] + R[j]) list.push(j);
    }
    return list;
  };
  return atoms.map((a, i) => {
    const nb = near(i);
    let free = 0;
    for (const u of unit) {
      const q = [a.p[0] + u[0] * R[i], a.p[1] + u[1] * R[i], a.p[2] + u[2] * R[i]];
      let covered = false;
      for (const j of nb) {
        const d2 = (q[0] - atoms[j].p[0]) ** 2 + (q[1] - atoms[j].p[1]) ** 2 + (q[2] - atoms[j].p[2]) ** 2;
        if (d2 < R[j] * R[j]) { covered = true; break; }
      }
      if (!covered) free++;
    }
    return (4 * Math.PI * R[i] * R[i] * free) / points;
  });
}

/** Flatten residues to {el, p, n, chain} atoms (the element is the first letter of the atom name: C, N, O or S in a protein). */
export function atomsOf(residues, chain = 'A') {
  return residues.flatMap((r) => r.atoms.map((a) => ({ el: a[0][0], name: a[0], p: [a[1], a[2], a[3]], n: r.n, aa: r.aa, chain })));
}

/** The accessible area of each residue, summed over its atoms. */
export function residueSasa(atoms, areas) {
  const out = new Map();
  atoms.forEach((a, i) => { const k = `${a.chain}${a.n}`; out.set(k, (out.get(k) ?? 0) + areas[i]); });
  return out;
}


// ---------------------------------------------------------------------------------------------------------------------------------
/**
 * A simple secondary-structure label for each residue from its backbone angles alone: 'helix' where phi and psi fall in the
 * alpha-helix window for at least four residues in a row (and the run is extended by one residue at each end where phi still looks
 * helical), 'sheet' where they fall in the extended window for at least three in a row, 'loop' otherwise. This is far simpler than DSSP,
 * which also uses hydrogen bonds. The window limits were fitted to the deposited annotation of 1PWC, so the agreement measured in
 * analysis.test.mjs (about 86%) is a fit, not an independent test. It is used only for the 1QBS dimer, whose file has no HELIX or SHEET records.
 */
export function assignSS(residues) {
  const ang = backboneAngles(residues);
  const raw = ang.map((x) => {
    if (x.phi == null || x.psi == null) return 'loop';
    if (x.phi > -110 && x.phi < -25 && x.psi > -90 && x.psi < 0) return 'helix';
    if (x.phi < -70 && (x.psi > 90 || x.psi < -150)) return 'sheet';
    return 'loop';
  });
  const min = { helix: 4, sheet: 3 };
  const out = raw.slice();
  let start = 0;
  for (let i = 1; i <= raw.length; i++) {
    if (i === raw.length || raw[i] !== raw[start]) {
      const kind = raw[start];
      if (kind !== 'loop' && i - start < min[kind]) for (let k = start; k < i; k++) out[k] = 'loop';
      start = i;
    }
  }
  const grown = out.slice();
  for (let i = 0; i < out.length; i++) {
    if (out[i] !== 'loop' || ang[i].phi == null || !(ang[i].phi < -30 && ang[i].phi > -140)) continue;
    if (out[i - 1] === 'helix' && out[i + 1] !== 'sheet') grown[i] = 'helix';
  }
  return grown;
}

// ---------------------------------------------------------------------------------------------------------------------------------
/** The root-mean-square deviation between two equal-length lists of points after the best rotation and shift (Horn's quaternion method). */
export function rmsd(P, Q) {
  const n = P.length;
  const cp = P.reduce((a, p) => add(a, p), [0, 0, 0]).map((v) => v / n);
  const cq = Q.reduce((a, p) => add(a, p), [0, 0, 0]).map((v) => v / n);
  const p = P.map((x) => sub(x, cp)), q = Q.map((x) => sub(x, cq));
  let E0 = 0;
  const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let k = 0; k < n; k++) {
    E0 += dot(p[k], p[k]) + dot(q[k], q[k]);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) S[i][j] += p[k][i] * q[k][j];
  }
  const [Sxx, Sxy, Sxz] = S[0], [Syx, Syy, Syz] = S[1], [Szx, Szy, Szz] = S[2];
  const M = [
    [Sxx + Syy + Szz, Syz - Szy, Szx - Sxz, Sxy - Syx],
    [Syz - Szy, Sxx - Syy - Szz, Sxy + Syx, Szx + Sxz],
    [Szx - Sxz, Sxy + Syx, -Sxx + Syy - Szz, Syz + Szy],
    [Sxy - Syx, Szx + Sxz, Syz + Szy, -Sxx - Syy + Szz],
  ];
  const lambda = largestEigenvalue(M);
  return Math.sqrt(Math.max(0, (E0 - 2 * lambda) / n));
}

/** The largest eigenvalue of a small symmetric matrix, by Jacobi rotations. */
export function largestEigenvalue(M) {
  const n = M.length;
  const A = M.map((r) => r.slice());
  for (let sweep = 0; sweep < 60; sweep++) {
    let off = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += A[i][j] * A[i][j];
    if (off < 1e-24) break;
    for (let p = 0; p < n - 1; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(A[p][q]) < 1e-30) continue;
      const theta = (A[q][q] - A[p][p]) / (2 * A[p][q]);
      const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
      const c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const akp = A[k][p], akq = A[k][q]; A[k][p] = c * akp - s * akq; A[k][q] = s * akp + c * akq; }
      for (let k = 0; k < n; k++) { const apk = A[p][k], aqk = A[q][k]; A[p][k] = c * apk - s * aqk; A[q][k] = s * apk + c * aqk; }
    }
  }
  return Math.max(...A.map((r, i) => r[i]));
}

// ---------------------------------------------------------------------------------------------------------------------------------
/** Covalent radii in angstroms (Cordero et al., 2008) and the tolerance added when guessing bonds from distances. */
export const COVALENT = { C: 0.76, N: 0.71, O: 0.66, S: 1.05 };
export const BOND_TOLERANCE = 0.45;

/** Bonds guessed from distances: two atoms are bonded when closer than the sum of their covalent radii plus 0.45 angstrom. Returns [[i, j]] with i < j. */
export function bondsByDistance(atoms) {
  const out = [];
  for (let i = 0; i < atoms.length; i++) for (let j = i + 1; j < atoms.length; j++) {
    const d = dist(atoms[i].p, atoms[j].p);
    if (d > 0.4 && d <= (COVALENT[atoms[i].el] ?? 0.76) + (COVALENT[atoms[j].el] ?? 0.76) + BOND_TOLERANCE) out.push([i, j]);
  }
  return out;
}

/** Pairs of atoms from two lists within `cutoff` angstroms of each other: [{a, b, d}] (indices into the lists). */
export function atomContacts(A, B, cutoff) {
  const out = [];
  for (let i = 0; i < A.length; i++) for (let j = 0; j < B.length; j++) {
    const d = dist(A[i].p, B[j].p);
    if (d <= cutoff) out.push({ a: i, b: j, d });
  }
  return out;
}

/** Pairs of residues whose C-alpha atoms are within `cutoff` angstroms and at least `minSep` places apart in the sequence: [[i, j, d]] with i < j (indices into the list). */
export function caContacts(points, cutoff, minSep = 3) {
  if (!Number.isFinite(cutoff) || cutoff <= 0) throw new RangeError('Invalid distance cutoff');
  const out = [];
  for (let i = 0; i < points.length; i++) for (let j = i + minSep; j < points.length; j++) {
    const d = dist(points[i], points[j]);
    if (d <= cutoff) out.push([i, j, d]);
  }
  return out;
}

/** A pair of nitrogen/oxygen atoms close enough to share a hydrogen bond (distance only: 2.3 to 3.5 angstroms; the short end admits the very short bonds between carboxylates and hydroxyls), which is a hint, not a proof. */
export const hbondCandidates = (A, B, max = 3.5, min = 2.3) => atomContacts(A, B, max).filter(({ a, b, d }) => d >= min && 'NO'.includes(A[a].el) && 'NO'.includes(B[b].el));
