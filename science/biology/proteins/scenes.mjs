// Hive Academy · Protein Architecture · scene builders.
// Turn the real coordinates into the scene description that mol-view.mjs draws, and recolour it for each lesson view.
// Pure (no DOM, no WebGL): scenes.test.mjs builds every scene in Node.
//
// Scene format
//   ribbons   [{ id, mesh, colors: Float32Array(3 * residues), opacity, on }]        cartoon ribbons (mol-geometry.mjs)
//   spheres   { n, p, r, color, on }                                                  atoms as balls
//   cylinders { n, a, b, r, color, on }                                               bonds, dashes
//   polys     [{ positions, indices, color, opacity, on }]                            flat translucent polygons (peptide planes)
//   focus     { whole: {center, radius}, site?: {center, radius} }
//   groups    { name: { sph: [indices], cyl: [indices] } }                            what a toggle switches on and off
//   res       Map 'A:62' → { chain, n, aa, ss, ca, ri, sph: [], cyl: [] }            residues, with their atoms and bonds
//   picks     [{ key, p }]                                                            what a click can select
//   anchors   { name: [x, y, z] }                                                     where callouts point
import { AMINO } from './data/aminoacids.mjs';
import { enzyme } from './data/enzyme-1pwc.mjs';
import { dimer } from './data/hivpr-1qbs.mjs';
import { derived } from './data/derived.mjs';
import * as A from './analysis.mjs';
import * as G from './mol-geometry.mjs';

const VIEW_TILT = { yaw: -0.5, pitch: 0.25 };

// ---------------------------------------------------------------------------------------------------------------------------------
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
export const COLORS = {
  helix: hex('#4fc2f3'), sheet: hex('#f6b84e'), loop: hex('#b3a4ee'),
  C: hex('#c3cfd8'), N: hex('#4f86f7'), O: hex('#f0604d'), S: hex('#f2d04a'),
  aliphatic: hex('#7cc6ee'), aromatic: hex('#b79cf2'), polar: hex('#6fd6a6'), positive: hex('#5f8dff'), negative: hex('#ff8a73'),
  A: hex('#56d3c9'), B: hex('#f2a65e'),
  gold: hex('#f1ca78'), hot: hex('#ffe38a'), bg: hex('#04111e'), steel: hex('#a7bfce'), glow: hex('#9fe9ff'),
  plane: hex('#7fd8f0'), hbond: hex('#8fe3ff'), ionic: hex('#ff8fd0'), hydrophobic: hex('#f1ca78'), link: hex('#ffd35c'),
};
export const CLASS_LABEL = { aliphatic: 'Nonpolar, aliphatic', aromatic: 'Aromatic', polar: 'Polar, uncharged', positive: 'Positively charged', negative: 'Negatively charged' };
export const MODES = ['ss', 'hydropathy', 'burial', 'class', 'rainbow', 'chain'];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const scl = (a, k) => a.map((v) => v * k);
export const hydropathyColor = (kd) => { const t = clamp((kd + 4.5) / 9, 0, 1); return t < 0.5 ? mix(hex('#3f78e0'), hex('#e8eef2'), t * 2) : mix(hex('#e8eef2'), hex('#f0a31e'), (t - 0.5) * 2); };
export const burialColor = (rsa, cut) => mix(hex('#ffb13b'), hex('#58b8ea'), clamp((rsa - cut) / 0.12 + 0.5, 0, 1));
export function rainbow(t) {
  const h = (1 - clamp(t, 0, 1)) * 0.72, s = 0.6, v = 0.95, i = Math.floor(h * 6), f = h * 6 - i;
  const p = v * (1 - s), q = v * (1 - f * s), u = v * (1 - (1 - f) * s);
  return [[v, u, p], [q, v, p], [p, v, u], [p, q, v], [u, p, v], [v, p, q]][i % 6];
}
const elementColor = (el) => COLORS[el] || COLORS.C;

// ---------------------------------------------------------------------------------------------------------------------------------
class Builder {
  constructor() { this.sph = []; this.cyl = []; this.groups = {}; this.polys = []; }
  group(name) { return (this.groups[name] ||= { sph: [], cyl: [] }); }
  atom(p, r, color, groups = []) { const i = this.sph.length; this.sph.push({ p, r, color, on: 1 }); for (const g of groups) this.group(g).sph.push(i); return i; }
  cylinder(c, groups = []) { const i = this.cyl.length; this.cyl.push({ ...c, on: 1 }); for (const g of groups) this.group(g).cyl.push(i); return i; }
  pack() {
    const n = this.sph.length, m = this.cyl.length;
    const spheres = { n, p: new Float32Array(n * 3), r: new Float32Array(n), color: new Float32Array(n * 3), on: new Uint8Array(n) };
    this.sph.forEach((s, i) => { spheres.p.set(s.p, i * 3); spheres.r[i] = s.r; spheres.color.set(s.color, i * 3); spheres.on[i] = s.on; });
    const cylinders = { n: m, a: new Float32Array(m * 3), b: new Float32Array(m * 3), r: new Float32Array(m), color: new Float32Array(m * 3), on: new Uint8Array(m) };
    this.cyl.forEach((c, i) => { cylinders.a.set(c.a, i * 3); cylinders.b.set(c.b, i * 3); cylinders.r[i] = c.r; cylinders.color.set(c.color, i * 3); cylinders.on[i] = c.on; });
    return { spheres, cylinders };
  }
}
const centroid = (pts) => pts.reduce((s, p) => A.add(s, p), [0, 0, 0]).map((v) => v / pts.length);
const SIDE = (name) => !['N', 'CA', 'C', 'O', 'OXT'].includes(name);

// ---------------------------------------------------------------------------------------------------------------------------------
/** One amino acid on its own: the heavy atoms of the free amino acid, with the amino group, alpha carbon, carboxyl group and side chain as groups. */
export function aminoScene(code) {
  const t = AMINO[code];
  const b = new Builder();
  const atoms = t.atoms.map((a) => ({ name: a[0], el: a[1], p: [a[2], a[3], a[4]] }));
  const role = (n) => (n === 'N' ? 'amino' : n === 'CA' ? 'alpha' : ['C', 'O', 'OXT'].includes(n) ? 'carboxyl' : 'side');
  atoms.forEach((a, i) => {
    const r = role(a.name);
    const base = a.el === 'C' ? (r === 'side' ? COLORS[t.cls] : COLORS.C) : elementColor(a.el);
    a.base = base; a.role = r;
    b.atom(a.p, a.el === 'C' ? 0.36 : 0.34, base, [r, 'all']);
  });
  const pos = atoms.map((a) => a.p), colors = atoms.map((a) => a.base);
  for (const c of G.halfBonds(t.bonds, pos, colors, 0.13)) b.cylinder(c, [role(atoms[c.atoms[0]].name), 'all']);
  const f = G.bounds(pos);
  const side = atoms.filter((a) => a.role === 'side').map((a) => a.p);
  const ca = atoms.find((a) => a.name === 'CA').p;
  const sceneOut = {
    id: `amino:${code}`, kind: 'amino', code, ribbons: [], polys: [], groups: b.groups, res: new Map(),
    focus: { whole: { center: f.center, radius: f.radius + 1.6 } },
    anchors: {
      amino: atoms.find((a) => a.name === 'N').p, alpha: ca, carboxyl: atoms.find((a) => a.name === 'C').p,
      side: side.length ? centroid(side) : A.add(ca, [0.2, 1.1, 0.4]),
    },
    picks: atoms.map((a, i) => ({ key: `atom:${a.role}`, p: a.p, i })),
    atoms,
    defaultCam: { ...G.viewFromNormal(G.flattestAxis(pos), VIEW_TILT), zoom: 1 },
    ...b.pack(),
  };
  sceneOut.cylBase = Array.from({ length: sceneOut.cylinders.n }, (_, j) => Array.from(sceneOut.cylinders.color.subarray(j * 3, j * 3 + 3)));
  return sceneOut;
}
/** Colours the amino acid scene: with a role chosen, that part is bright and the rest is dimmed; atoms of the role are drawn larger. */
export function paintAmino(scene, { role = null, dim = true } = {}) {
  const { spheres, cylinders, atoms } = scene;
  const isOn = (r) => !role || role === 'all' || r === role;
  atoms.forEach((a, i) => {
    const on = isOn(a.role);
    spheres.color.set(on ? a.base : scl(a.base, dim ? 0.3 : 1), i * 3);
    spheres.r[i] = on && role && role !== 'all' ? 0.46 : 0.36;
  });
  for (const g of ['amino', 'alpha', 'carboxyl', 'side']) for (const j of scene.groups[g]?.cyl || []) {
    cylinders.color.set(isOn(g) ? scene.cylBase[j] : scl(scene.cylBase[j], dim ? 0.3 : 1), j * 3);
  }
}

// ---------------------------------------------------------------------------------------------------------------------------------
/** A stretch of the real enzyme's backbone, joined by peptide bonds, with the peptide planes drawn: residues 62 to 65 (the S-x-x-K motif of the active site). */
export function peptideScene(from = 62, count = 4) {
  const list = enzyme.residues.filter((r) => r.n >= from && r.n < from + count);
  const b = new Builder();
  const atoms = [];
  list.forEach((r, k) => r.atoms.forEach((a) => atoms.push({ name: a[0], el: a[0][0], p: [a[1], a[2], a[3]], n: r.n, aa: r.aa, k })));
  const roleOf = (a) => (SIDE(a.name) ? 'side' : 'backbone');
  atoms.forEach((a) => {
    a.base = a.el === 'C' ? (SIDE(a.name) ? COLORS[AMINO[a.aa].cls] : COLORS.C) : elementColor(a.el);
    b.atom(a.p, 0.34, a.base, ['all', roleOf(a)]);
  });
  const bonds = A.bondsByDistance(atoms);
  const pbond = (i, j) => { const [x, y] = [atoms[i], atoms[j]].sort((p, q) => p.k - q.k); return x.name === 'C' && y.name === 'N' && y.k === x.k + 1 ? x.k : -1; };
  const pos = atoms.map((a) => a.p), colors = atoms.map((a) => a.base);
  const peptide = A.peptideBonds(list).map((q) => ({ ...q }));
  for (const [i, j] of bonds) {
    const k = pbond(i, j);
    const m = A.mul(A.add(pos[i], pos[j]), 0.5);
    const gold = k >= 0;
    b.cylinder({ a: pos[i], b: m, r: gold ? 0.2 : 0.13, color: gold ? COLORS.link : colors[i] }, gold ? ['all', 'pbond'] : ['all']);
    b.cylinder({ a: m, b: pos[j], r: gold ? 0.2 : 0.13, color: gold ? COLORS.link : colors[j] }, gold ? ['all', 'pbond'] : ['all']);
  }
  const polys = [];
  for (let i = 0; i < list.length - 1; i++) {
    const pl = G.peptidePlane(list, i);
    if (!pl) continue;
    const fan = G.polygonFan(pl.points);
    polys.push({ ...fan, color: COLORS.plane, opacity: 0.3, on: 1, normal: pl.normal, centroid: pl.centroid, maxOffPlane: pl.maxOffPlane });
  }
  peptide.forEach((q, i) => {
    const C = atoms.find((a) => a.n === q.from && a.name === 'C').p, N = atoms.find((a) => a.n === q.to && a.name === 'N').p;
    q.mid = A.mul(A.add(C, N), 0.5);
  });
  const f = G.bounds(pos);
  return {
    id: `peptide:${from}`, kind: 'peptide', from, count, ribbons: [], groups: b.groups, res: new Map(), polys, peptide, atoms,
    focus: { whole: { center: f.center, radius: f.radius + 1.8 } },
    anchors: {
      pbond: peptide[Math.min(1, peptide.length - 1)].mid, plane: polys[Math.min(1, polys.length - 1)].centroid,
      nterm: atoms.find((a) => a.n === from && a.name === 'N').p, cterm: atoms.find((a) => a.n === from + count - 1 && a.name === 'C').p,
      side: centroid(atoms.filter((a) => a.n === from + 3 && SIDE(a.name)).map((a) => a.p)),
    },
    picks: atoms.map((a, i) => ({ key: `atom:${roleOf(a)}`, p: a.p, i })),
    defaultCam: { ...G.viewFromNormal(G.flattestAxis(pos), { yaw: -0.3, pitch: 0.3 }), zoom: 1 },
    ...b.pack(),
  };
}
export function paintPeptide(scene, { role = null } = {}) {
  const { spheres, cylinders, atoms } = scene;
  atoms.forEach((a, i) => {
    const on = !role || (role === 'pbond' ? ['C', 'N'].includes(a.name) : role === 'backbone' ? !SIDE(a.name) : SIDE(a.name));
    spheres.color.set(on ? a.base : scl(a.base, 0.35), i * 3);
  });
  scene.polys.forEach((p) => { p.on = role === 'plane' || !role || role === 'pbond' ? 1 : 0; p.opacity = role === 'plane' ? 0.5 : 0.3; });
}

// ---------------------------------------------------------------------------------------------------------------------------------
/**
 * A whole protein from the real atoms: cartoon ribbons for every chain, every atom as a hidden ball-and-stick model that the style turns on
 * for chosen residues, an optional ligand, and the dashed lines of the interactions found in derived.mjs.
 * `kind` is 'enzyme' (1PWC with its bound penicillin) or 'dimer' (1QBS).
 */
export function proteinScene(kind = 'enzyme', quality = 'high') {
  const withSS = (list) => { const ss = A.assignSS(list); return list.map((r, i) => ({ ...r, ss: ss[i] })); }; // the 1QBS file has no HELIX or SHEET records
  const chains = kind === 'dimer' ? [{ id: 'A', residues: withSS(dimer.chains.A) }, { id: 'B', residues: withSS(dimer.chains.B) }] : [{ id: 'A', residues: enzyme.residues }];
  const b = new Builder();
  const res = new Map();
  const ribbons = [];
  const picks = [];
  for (const ch of chains) {
    const rr = G.ribbonResidues(ch.residues.map((r) => ({ ...r, ss: r.ss || 'loop' })));
    ribbons.push({ id: ch.id, mesh: G.chainRibbon(rr, quality), colors: new Float32Array(rr.length * 3), opacity: 1, on: true, residues: ch.residues.map((r) => `${ch.id}:${r.n}`) });
    ch.residues.forEach((r, ri) => {
      const key = `${ch.id}:${r.n}`;
      const info = { chain: ch.id, n: r.n, aa: r.aa, ss: r.ss || 'loop', ca: r.ca, ri, sph: [], cyl: [], atoms: [], dimer: kind === 'dimer' };
      res.set(key, info);
      picks.push({ key, p: r.ca });
    });
  }
  // atoms and bonds of every residue (hidden until a style turns them on)
  for (const ch of chains) {
    const list = ch.residues;
    list.forEach((r, ri) => {
      const info = res.get(`${ch.id}:${r.n}`);
      const base = r.atoms.map((a) => ({ name: a[0], el: a[0][0], p: [a[1], a[2], a[3]] }));
      base.forEach((a) => { const i = b.atom(a.p, 0.27, elementColor(a.el), []); b.sph[i].on = 0; info.sph.push(i); info.atoms.push(a); a.index = i; });
      for (const [i, j] of A.bondsByDistance(base)) {
        for (const [from, to] of [[i, j], [j, i]]) {
          const m = A.mul(A.add(base[from].p, base[to].p), 0.5);
          const c = b.cylinder({ a: base[from].p, b: m, r: 0.1, color: elementColor(base[from].el) }, []);
          b.cyl[c].on = 0; info.cyl.push(c);
        }
      }
      const next = list[ri + 1];
      if (next && next.n - r.n === 1) { // the peptide bond to the next residue
        const C = r.atoms.find((a) => a[0] === 'C'), N = next.atoms.find((a) => a[0] === 'N');
        if (C && N) {
          const p = [C[1], C[2], C[3]], q = [N[1], N[2], N[3]], m = A.mul(A.add(p, q), 0.5);
          for (const [x, y, el] of [[p, m, 'C'], [m, q, 'N']]) { const c = b.cylinder({ a: x, b: y, r: 0.1, color: elementColor(el) }, []); b.cyl[c].on = 0; info.cyl.push(c); res.get(`${ch.id}:${next.n}`).cyl.push(c); }
        }
      }
    });
  }
  const caAll = [...res.values()].map((x) => x.ca);
  const whole = G.framing(caAll, 2);
  const anchors = {};
  let site = null;
  const polys = [];
  const meta = {};

  if (kind === 'enzyme') {
    const lig = enzyme.ligand.atoms.map((a) => ({ name: a[0], el: a[1], p: [a[2], a[3], a[4]] }));
    const ligBase = lig.map((a) => (a.el === 'C' ? COLORS.gold : elementColor(a.el)));
    lig.forEach((a, i) => { a.index = b.atom(a.p, 0.36, ligBase[i], ['ligand']); });
    for (const c of G.halfBonds(enzyme.ligand.bonds, lig.map((a) => a.p), ligBase, 0.14)) b.cylinder(c, ['ligand']);
    // the covalent bond from serine 62 to the penicillin's acyl carbon
    const og = res.get('A:62').atoms.find((a) => a.name === 'OG').p, c7 = lig.find((a) => a.name === 'C7').p, m = A.mul(A.add(og, c7), 0.5);
    b.cylinder({ a: og, b: m, r: 0.2, color: COLORS.link }, ['link']); b.cylinder({ a: m, b: c7, r: 0.2, color: COLORS.link }, ['link']);
    // dashed interaction lines from the pocket analysis
    const patom = (n, name) => res.get(`A:${n}`).atoms.find((a) => a.name === name).p;
    const latom = (name) => lig.find((a) => a.name === name).p;
    const dash = (grp, p, q, color, r = 0.05) => { for (const d of G.dashes(p, q, { color, r })) b.cylinder(d, [grp]); };
    for (const h of derived.ligand.hbonds) {
      dash('hbond', patom(h.n, h.atom), latom(h.ligAtom), COLORS.hbond);
      if (h.n === 62 && h.atom === 'N' || h.n === 301 && h.atom === 'N') if (h.ligAtom === 'O8') dash('oxyanion', patom(h.n, h.atom), latom(h.ligAtom), COLORS.hbond, 0.07);
    }
    for (const q of derived.ligand.ionic.filter((x) => x.d < 3.5)) dash('ionic', patom(q.n, q.atom), latom(q.ligAtom), COLORS.ionic, 0.06);
    // hydrophobic contacts: the closest carbon-carbon pair for each residue that touches the ligand's carbon atoms
    const hyd = [];
    for (const row of derived.ligand.hydrophobic.residues) {
      let best = null;
      for (const a of res.get(`A:${row.n}`).atoms.filter((x) => x.el === 'C')) for (const l of lig.filter((x) => x.el === 'C')) { const d = A.dist(a.p, l.p); if (d <= derived.constants.contactAngstrom && (!best || d < best.d)) best = { d, p: a.p, q: l.p }; }
      if (best) { hyd.push(best); dash('hydrophobic', best.p, best.q, COLORS.hydrophobic, 0.045); }
    }
    const pocketAtoms = derived.ligand.pocket.flatMap((x) => res.get(`A:${x.n}`).atoms.map((a) => a.p));
    const sb = G.bounds([...lig.map((a) => a.p), ...pocketAtoms]);
    site = { center: sb.center, radius: sb.radius + 4.5 };
    const near = (key, name) => patom(key, name);
    Object.assign(anchors, {
      ligand: centroid(lig.map((a) => a.p)), ser62: og, oxyanion: latom('O8'), arg285: patom(285, 'NH2'), pocketF120: patom(120, 'CZ'),
      helix: res.get(`A:${Math.round((derived.enzyme.featured.helix.from + derived.enzyme.featured.helix.to) / 2)}`).ca,
      loop: res.get(`A:${Math.round((derived.enzyme.featured.loop.from + derived.enzyme.featured.loop.to) / 2)}`).ca,
      nterm: res.get('A:3').ca, cterm: res.get('A:347').ca, thr301: near(301, 'N'), tyr159: patom(159, 'OH'),
    });
    // a strand well away from the active site, so its callout does not sit on top of the ligand
    const lc = anchors.ligand;
    const runs = [];
    let cur = null;
    for (const r of enzyme.residues) { if (r.ss === 'sheet') { if (cur && r.n === cur.to + 1) cur.to = r.n; else { cur = { from: r.n, to: r.n }; runs.push(cur); } } }
    const far = runs.filter((x) => x.to - x.from >= 3).map((x) => ({ ...x, d: A.dist(res.get(`A:${Math.round((x.from + x.to) / 2)}`).ca, lc) })).sort((p, q) => q.d - p.d)[0] || runs[0];
    anchors.sheet = res.get(`A:${Math.round((far.from + far.to) / 2)}`).ca;
    meta.sheetRun = far;
  } else {
    const patom = (chain, n, name) => res.get(`${chain}:${n}`).atoms.find((a) => a.name === name).p;
    const best = derived.dimer.asp25.reduce((p, q) => (q.d < p.d ? q : p));
    const pA = patom('A', 25, best.a), pB = patom('B', 125, best.b);
    for (const d of G.dashes(pA, pB, { color: COLORS.hbond, r: 0.06 })) b.cylinder(d, ['asp']);
    const iface = [...derived.dimer.interface.A.map((n) => `A:${n}`), ...derived.dimer.interface.B.map((n) => `B:${n}`)];
    Object.assign(anchors, {
      catalytic: A.mul(A.add(pA, pB), 0.5), interface: centroid(iface.map((k) => res.get(k).ca)),
      chainA: res.get('A:80').ca, chainB: res.get('B:180').ca, nA: res.get('A:1').ca, cB: res.get('B:199').ca,
      asp25A: patom('A', 25, 'CG'), asp25B: patom('B', 125, 'CG'),
    });
    const sb = G.bounds([patom('A', 25, 'CG'), patom('B', 125, 'CG')]);
    site = { center: sb.center, radius: 14 };
  }
  const packed = b.pack();
  return {
    id: kind, kind, ribbons, polys, groups: b.groups, res, picks, anchors, meta, quality,
    focus: { whole: { center: whole.center, radius: whole.radius }, site },
    defaultCam: { yaw: -0.45, pitch: 0.2, zoom: 1 },
    chains: chains.map((c) => c.id),
    ...packed,
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------
/** Beads on a string: one ball per residue joined in sequence order, coloured by the residue's class. The picture of primary structure. */
export function traceScene() {
  const b = new Builder();
  const res = new Map(), picks = [];
  const list = enzyme.residues;
  list.forEach((r, ri) => {
    const key = `A:${r.n}`;
    const i = b.atom(r.ca, 0.62, COLORS[AMINO[r.aa].cls], []);
    res.set(key, { chain: 'A', n: r.n, aa: r.aa, ss: r.ss, ca: r.ca, ri, sph: [i], cyl: [], atoms: [] });
    picks.push({ key, p: r.ca });
  });
  list.forEach((r, ri) => { const q = list[ri + 1]; if (q) { const c = b.cylinder({ a: r.ca, b: q.ca, r: 0.16, color: scl(COLORS.C, 0.5) }, []); res.get(`A:${r.n}`).cyl.push(c); } });
  const f = G.framing(list.map((r) => r.ca), 2);
  return {
    id: 'trace', kind: 'trace', ribbons: [], polys: [], groups: b.groups, res, picks,
    focus: { whole: { center: f.center, radius: f.radius } },
    anchors: { nterm: list[0].ca, cterm: list.at(-1).ca, mid: list[Math.floor(list.length / 2)].ca },
    defaultCam: { yaw: -0.45, pitch: 0.2, zoom: 1 },
    ...b.pack(),
  };
}
export function paintTrace(scene, { focus = new Set(), dim = true } = {}) {
  const { spheres, cylinders } = scene;
  for (const [key, info] of scene.res) {
    const base = COLORS[AMINO[info.aa].cls], on = !focus.size || focus.has(key);
    spheres.color.set(on ? (focus.size ? mix(base, COLORS.hot, 0.5) : base) : scl(base, dim ? 0.3 : 1), info.sph[0] * 3);
    spheres.r[info.sph[0]] = focus.has(key) ? 1.0 : 0.62;
    for (const c of info.cyl) cylinders.color.set(scl(COLORS.C, on ? 0.5 : 0.2), c * 3);
  }
}

// ---------------------------------------------------------------------------------------------------------------------------------
/**
 * Recolour and show/hide parts of a proteinScene.
 *   mode     'ss' | 'hydropathy' | 'burial' | 'class' | 'rainbow' | 'chain'
 *   cut      relative accessibility below which a residue counts as buried (burial mode)
 *   opacity  ribbon opacity
 *   focus    Set of residue keys to emphasise (bright ribbon, ball-and-stick)
 *   dim      dim every ribbon residue that is not in focus
 *   sticks   Set of residue keys drawn as ball-and-stick without emphasis
 *   show     { ligand, link, hbond, ionic, hydrophobic, oxyanion, asp } switches for the groups of the scene
 *   ribbon   false hides the ribbons
 */
const carbon = (info, emph) => { const base = info.chain === 'B' ? COLORS.B : info.chain === 'A' && info.dimer ? COLORS.A : COLORS.steel; return emph ? mix(base, [1, 1, 1], 0.45) : base; };
export function paintProtein(scene, st = {}) {
  const { mode = 'ss', cut = 0.2, opacity = 1, focus = new Set(), dim = false, sticks = new Set(), show = {}, ribbon = true } = st;
  const enzymeRsa = scene.kind === 'enzyme' ? derived.enzyme.rsa : null;
  for (const rb of scene.ribbons) {
    rb.opacity = opacity; rb.on = ribbon;
    const n = rb.residues.length;
    rb.residues.forEach((key, i) => {
      const info = scene.res.get(key);
      let c;
      if (mode === 'hydropathy') c = hydropathyColor(AMINO[info.aa].hydropathy);
      else if (mode === 'burial' && enzymeRsa) c = burialColor(enzymeRsa[info.ri], cut);
      else if (mode === 'class') c = COLORS[AMINO[info.aa].cls];
      else if (mode === 'rainbow') c = rainbow(i / (n - 1));
      else if (mode === 'chain') c = COLORS[info.chain];
      else c = COLORS[info.ss];
      if (focus.size) c = focus.has(key) ? mix(c, COLORS.hot, 0.55) : dim ? mix(c, COLORS.bg, 0.72) : c;
      rb.colors.set(c, i * 3);
    });
  }
  const { spheres, cylinders } = scene;
  const draw = new Set([...focus, ...sticks]);
  for (const [key, info] of scene.res) {
    const on = draw.has(key) ? 1 : 0;
    const emph = focus.has(key);
    info.sph.forEach((i, k) => {
      spheres.on[i] = on;
      const a = info.atoms[k];
      if (a) spheres.color.set(a.el === 'C' ? carbon(info, emph) : elementColor(a.el), i * 3);
    });
    for (const j of info.cyl) cylinders.on[j] = on;
  }
  const switchOn = (name, v) => { for (const i of scene.groups[name]?.sph || []) spheres.on[i] = v ? 1 : 0; for (const j of scene.groups[name]?.cyl || []) cylinders.on[j] = v ? 1 : 0; };
  for (const g of ['ligand', 'link', 'hbond', 'ionic', 'hydrophobic', 'oxyanion', 'asp']) if (scene.groups[g]) switchOn(g, !!show[g]);
}

/** Per-residue facts for the inspector card: name, class, secondary structure, accessibility and (enzyme) backbone angles. `kind` is 'enzyme' or 'dimer'. */
export function residueFacts(kind, key) {
  const [chain, n] = key.split(':'); const num = +n;
  const list = kind === 'dimer' ? (chain === 'B' ? dimer.chains.B : dimer.chains.A) : enzyme.residues;
  const r = list.find((x) => x.n === num);
  if (!r) return null;
  const t = AMINO[r.aa];
  const facts = { key, chain, n: num, aa: r.aa, name: t.name, three: t.three, cls: t.cls, hydropathy: t.hydropathy };
  if (kind === 'enzyme') {
    const i = enzyme.residues.indexOf(r);
    facts.ss = r.ss;
    facts.rsa = derived.enzyme.rsa[i];
    const row = derived.enzyme.rama.find((x) => x[0] === num);
    if (row) { facts.phi = row[1]; facts.psi = row[2]; }
  }
  return facts;
}
