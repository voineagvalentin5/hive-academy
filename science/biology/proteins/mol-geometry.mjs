// Hive Academy · Protein Architecture · the shapes drawn in the 3D views.
// Pure functions: no DOM, no WebGL, no network. mol-geometry.test.mjs checks them in Node; mol-view.mjs draws what they return.
// Everything is built from the deposited atom positions (angstroms). The ribbon is the usual "cartoon": a smooth curve through the
// C-alpha atoms with a cross-section chosen by secondary structure (a flat band for a helix, a flat arrow for a strand, a thin tube for a
// loop). It is a picture of the backbone, not a surface or a measured shape.
import { sub, add, mul, dot, cross, norm, len } from './analysis.mjs';

export const SS_STYLE = {
  helix: { w: 1.25, h: 0.27, e: 2.4 }, // half-width, half-thickness (angstroms) and superellipse exponent (2 = ellipse, larger = boxier)
  sheet: { w: 1.05, h: 0.2, e: 4.5 },
  loop: { w: 0.27, h: 0.27, e: 2 },
};
export const ARROW_WIDTH = 1.8;
export const QUALITY = { high: { steps: 8, sides: 16 }, low: { steps: 3, sides: 8 } };

const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const cr = (p0, p1, p2, p3, t) => p1.map((v, j) => 0.5 * (2 * v + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * v + 4 * p2[j] - p3[j]) * t * t + (-p0[j] + 3 * v - 3 * p2[j] + p3[j]) * t * t * t));
const crd = (p0, p1, p2, p3, t) => p1.map((v, j) => 0.5 * ((-p0[j] + p2[j]) + 2 * (2 * p0[j] - 5 * v + 4 * p2[j] - p3[j]) * t + 3 * (-p0[j] + 3 * v - 3 * p2[j] + p3[j]) * t * t));

/** Residues of a deposited chain in the form the ribbon needs: C-alpha, secondary structure, and the carbonyl C and O that orient the band. */
export function ribbonResidues(residues) {
  const at = (r, name) => { const a = r.atoms?.find((x) => x[0] === name); return a ? [a[1], a[2], a[3]] : undefined; };
  return residues.map((r) => ({ n: r.n, aa: r.aa, ca: r.ca, ss: r.ss || 'loop', c: at(r, 'C'), o: at(r, 'O') }));
}

/**
 * The direction each residue's band is wide in. With the carbonyl oxygen it is the C=O direction (the standard cartoon rule: along the
 * axis in a helix, in the plane of the sheet in a strand); with C-alpha atoms only it is the binormal of the trace. Signs are made
 * consistent along the chain and the result is smoothed.
 */
export function guides(res) {
  const n = res.length;
  const T = res.map((_, i) => norm(sub(res[Math.min(n - 1, i + 1)].ca, res[Math.max(0, i - 1)].ca)));
  const g = res.map((r, i) => {
    let v = r.o && r.c ? sub(r.o, r.c) : cross(T[i], sub(add(res[Math.max(0, i - 1)].ca, res[Math.min(n - 1, i + 1)].ca), mul(r.ca, 2)));
    v = sub(v, mul(T[i], dot(v, T[i])));
    return len(v) < 1e-6 ? null : norm(v);
  });
  let prev = null;
  for (let i = 0; i < n; i++) {
    if (!g[i]) g[i] = prev || norm(cross(T[i], Math.abs(T[i][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    if (prev && dot(g[i], prev) < 0) g[i] = mul(g[i], -1);
    prev = g[i];
  }
  return g.map((v, i) => {
    const s = add(add(g[Math.max(0, i - 1)], mul(v, 2)), g[Math.min(n - 1, i + 1)]);
    return norm(sub(s, mul(T[i], dot(s, T[i]))));
  });
}

/** Points along the backbone with a frame (tangent T, wide direction S, thin direction N) and a cross-section (w, h, e). */
export function chainSamples(res, { steps = 8 } = {}) {
  const n = res.length;
  if (n < 2) return [];
  const G = guides(res);
  const P = res.map((r) => r.ca);
  const prm = res.map((r, i) => ({ ...(SS_STYLE[r.ss] || SS_STYLE.loop), arrow: r.ss === 'sheet' && (!res[i + 1] || res[i + 1].ss !== 'sheet') }));
  const out = [];
  for (let i = 0; i < n - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n - 1, i + 2)];
    const a = prm[i], b = prm[i + 1];
    const last = i === n - 2 ? 1 : 0;
    for (let k = 0; k < steps + last; k++) {
      const t = k / steps, st = smooth(t);
      const p = cr(p0, p1, p2, p3, t);
      const T = norm(crd(p0, p1, p2, p3, t));
      let S = add(mul(G[i], 1 - t), mul(G[i + 1], t));
      S = norm(sub(S, mul(T, dot(S, T))));
      const N = cross(T, S);
      const s = { p, T, S, N, res: t < 0.5 ? i : i + 1 };
      if (a.arrow) { // the arrowhead: a step out to the full width, then a straight taper down to the loop that follows
        s.w = lerp(ARROW_WIDTH, b.w, t); s.h = lerp(a.h, b.h, st); s.e = lerp(a.e, b.e, st);
        if (k === 0) s.w0 = a.w;
      } else { s.w = lerp(a.w, b.w, st); s.h = lerp(a.h, b.h, st); s.e = lerp(a.e, b.e, st); }
      out.push(s);
    }
  }
  return out;
}

const sgn = (x) => (x < 0 ? -1 : 1);

/** A triangle mesh for the samples: positions, normals, the residue each vertex belongs to, and triangle indices. */
export function ribbonMesh(samples, { sides = 16 } = {}) {
  const rings = [];
  for (const s of samples) { if (s.w0 != null) rings.push({ ...s, w: s.w0 }); rings.push(s); }
  const m = rings.length;
  const nv = m * sides + 2;
  const positions = new Float32Array(nv * 3), normals = new Float32Array(nv * 3), vres = new Uint16Array(nv);
  for (let k = 0; k < m; k++) {
    const r = rings[k];
    for (let j = 0; j < sides; j++) {
      const ang = (j / sides) * Math.PI * 2, c = Math.cos(ang), s = Math.sin(ang);
      const x = r.w * sgn(c) * Math.abs(c) ** (2 / r.e), y = r.h * sgn(s) * Math.abs(s) ** (2 / r.e);
      let nx = sgn(c) * Math.abs(c) ** (2 - 2 / r.e) / Math.max(r.w, 1e-3), ny = sgn(s) * Math.abs(s) ** (2 - 2 / r.e) / Math.max(r.h, 1e-3);
      const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
      const v = k * sides + j;
      for (let d = 0; d < 3; d++) {
        positions[v * 3 + d] = r.p[d] + r.S[d] * x + r.N[d] * y;
        normals[v * 3 + d] = r.S[d] * nx + r.N[d] * ny;
      }
      vres[v] = r.res;
    }
  }
  const idx = [];
  for (let k = 0; k < m - 1; k++) for (let j = 0; j < sides; j++) {
    const jj = (j + 1) % sides, a = k * sides + j, b = (k + 1) * sides + j, c = (k + 1) * sides + jj, d = k * sides + jj;
    idx.push(a, b, c, a, c, d);
  }
  // end caps: a fan from a centre vertex
  const cap = (k, vi, dir) => {
    const r = rings[k];
    for (let d = 0; d < 3; d++) { positions[vi * 3 + d] = r.p[d]; normals[vi * 3 + d] = r.T[d] * dir; }
    vres[vi] = r.res;
    for (let j = 0; j < sides; j++) idx.push(vi, k * sides + j, k * sides + ((j + 1) % sides));
  };
  cap(0, m * sides, -1);
  cap(m - 1, m * sides + 1, 1);
  return { positions, normals, vres, indices: new Uint32Array(idx), sides, rings: m };
}

/** One call: a ribbon mesh for a chain of ribbonResidues(). */
export function chainRibbon(res, quality = 'high') {
  const q = QUALITY[quality] || QUALITY.high;
  return ribbonMesh(chainSamples(res, { steps: q.steps }), { sides: q.sides });
}

// ---------------------------------------------------------------------------------------------------------------------------------
/** The centre of the bounding box of some points and the radius of the sphere around that centre that holds them all. */
export function bounds(points) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const p of points) for (let d = 0; d < 3; d++) { lo[d] = Math.min(lo[d], p[d]); hi[d] = Math.max(hi[d], p[d]); }
  const center = lo.map((v, d) => (v + hi[d]) / 2);
  let radius = 0;
  for (const p of points) radius = Math.max(radius, len(sub(p, center)));
  return { center, radius };
}

/** A bond drawn the ball-and-stick way: two half-cylinders, each in the colour of the atom at its end. */
export function halfBonds(bonds, pos, colors, radius) {
  const out = [];
  for (const [i, j] of bonds) {
    const m = mul(add(pos[i], pos[j]), 0.5);
    out.push({ a: pos[i], b: m, r: radius, color: colors[i], atoms: [i, j] }, { a: m, b: pos[j], r: radius, color: colors[j], atoms: [i, j] });
  }
  return out;
}

/** A dashed line from a to b as a row of short cylinders. `dash` and `gap` are in angstroms. */
export function dashes(a, b, { dash = 0.2, gap = 0.14, r = 0.05, color = [1, 1, 1] } = {}) {
  const d = sub(b, a), L = len(d), u = norm(d), out = [];
  const step = dash + gap, n = Math.max(1, Math.round(L / step));
  const dd = Math.min(dash, (L / n) * 0.7);
  for (let k = 0; k < n; k++) {
    const mid = (k + 0.5) * (L / n);
    out.push({ a: add(a, mul(u, mid - dd / 2)), b: add(a, mul(u, mid + dd / 2)), r, color });
  }
  return out;
}

/** A flat polygon (ordered, roughly convex) as a triangle fan around its centroid. */
export function polygonFan(points) {
  const c = points.reduce((s, p) => add(s, p), [0, 0, 0]).map((v) => v / points.length);
  const all = [c, ...points];
  const idx = [];
  for (let i = 0; i < points.length; i++) idx.push(0, 1 + i, 1 + ((i + 1) % points.length));
  return { positions: new Float32Array(all.flat()), indices: new Uint32Array(idx) };
}

/**
 * The peptide plane of the bond between residue i and i+1: the six atoms that lie in one plane (C-alpha, C, O, N, C-alpha of the next
 * residue; the N-H hydrogen is not in the deposited heavy-atom model). Returns the points ordered around their centroid, the unit
 * normal, and the largest distance of any of them from the best-fit plane (angstroms), or null when an atom is missing.
 */
export function peptidePlane(res, i) {
  const a = res[i], b = res[i + 1];
  const get = (r, name) => { const x = r.atoms.find((q) => q[0] === name); return x ? [x[1], x[2], x[3]] : null; };
  const CA = get(a, 'CA'), C = get(a, 'C'), O = get(a, 'O'), N = get(b, 'N'), CA2 = get(b, 'CA');
  if (!CA || !C || !O || !N || !CA2) return null;
  const pts = [CA, C, O, N, CA2];
  const centroid = pts.reduce((s, p) => add(s, p), [0, 0, 0]).map((v) => v / pts.length);
  const normal = norm(cross(sub(O, C), sub(N, C)));
  const u = norm(sub(O, C)), v = cross(normal, u);
  const ordered = pts.map((p) => ({ p, ang: Math.atan2(dot(sub(p, centroid), v), dot(sub(p, centroid), u)) })).sort((x, y) => x.ang - y.ang).map((x) => x.p);
  const off = Math.max(...pts.map((p) => Math.abs(dot(sub(p, centroid), normal))));
  return { points: ordered, normal, centroid, maxOffPlane: off };
}

// ---------------------------------------------------------------------------------------------------------------------------------
/** Framing for a camera: the centroid and a radius that holds 95% of the points (so a few far-flung loop ends do not shrink the picture), plus a margin. */
export function framing(points, margin = 3) {
  const n = points.length;
  const center = points.reduce((a, p) => add(a, p), [0, 0, 0]).map((v) => v / n);
  const d = points.map((p) => len(sub(p, center))).sort((a, b) => a - b);
  return { center, radius: d[Math.min(n - 1, Math.floor(0.95 * n))] * 1.1 + margin };
}

const matVec = (M, v) => [dot(M[0], v), dot(M[1], v), dot(M[2], v)];
function dominant(M, start = [0.57, 0.62, 0.54]) {
  let v = norm(start), lambda = 0;
  for (let i = 0; i < 80; i++) { const w = matVec(M, v); lambda = len(w); if (lambda < 1e-12) break; v = mul(w, 1 / lambda); }
  return { v, lambda };
}
/**
 * The direction in which a set of points is flattest (the smallest principal axis), as a unit vector. Looking along it shows the molecule
 * with the most spread, so an amino acid or a peptide opens out instead of piling its atoms along the line of sight.
 */
export function flattestAxis(points) {
  const n = points.length, c = points.reduce((a, p) => add(a, p), [0, 0, 0]).map((v) => v / n);
  const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const p of points) { const q = sub(p, c); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) M[i][j] += q[i] * q[j]; }
  const a = dominant(M);
  const M2 = M.map((row, i) => row.map((v, j) => v - a.lambda * a.v[i] * a.v[j]));
  const b = dominant(M2, [0.3, -0.8, 0.5]);
  const w = cross(a.v, b.v);
  return len(w) < 1e-9 ? [0, 0, 1] : norm(w);
}
/** The camera angles (yaw, pitch) that turn the vector n toward the viewer, plus a small tilt so depth stays visible. */
export function viewFromNormal(n, { yaw = 0, pitch = 0 } = {}) {
  return { yaw: Math.atan2(-n[0], n[2]) + yaw, pitch: Math.atan2(n[1], Math.hypot(n[0], n[2])) + pitch };
}
