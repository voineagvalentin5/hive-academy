// SCHEMATIC surface ocean currents: the 22 named currents from the Ocean Dynamics Atlas (hand-drawn approximate paths,
// warm and cold), drawn as ribbons with moving tracer dots for the direction of flow. Not measured velocities.
import * as THREE from 'three';
import { ribbonGeometry, ribbonMaterial, setRibbonWidth, dotTexture } from '../core/draw.js';
import { nearestOnLines, withBBox } from '../core/geo-index.js';
import { CURRENTS, WIDTHS, INFO } from './ocean/currents.mjs';
import { ribbonTracer } from './ocean/flow-model.mjs';
import { samplePath, pointAt, flatLatLon } from './ocean/paths.js';
export const KIND = { warm: ['#ff8a3d', 'Warm current'], cold: ['#57b3ff', 'Cold current'], deep: ['#a78bfa', 'Deep current'] };
let core, group, mats = [], dots, flows = [], lines, labels = [], on = false, time = 0, N = 0, pos, col;
const LABELLED = ['gulf', 'kuroshio', 'acc', 'humboldt', 'benguela', 'agulhas', 'california', 'canary', 'brazil', 'eac', 'drift', 'labrador', 'equatorial', 'pacific-sec', 'indian-sec'];
export default {
  id: 'ocean-currents', title: 'Surface ocean currents', category: 'ocean', dataMode: 'schematic',
  modeNote: 'A teaching map: hand-drawn approximate paths of the major surface currents with their usual direction. Widths and dot speeds are not measured; real currents meander, form eddies and change with the seasons.',
  source: { name: 'Ocean Dynamics Atlas current paths (Codex Hive Labs), drawn after standard oceanography textbook maps', date: 'schematic (Ocean Atlas @ 7e46bd2)' },
  attribution: 'Ocean currents: schematic paths from the Codex Hive Labs Ocean Dynamics Atlas (approximate, not measured).', license: '© Codex Hive Labs',
  quality: { low: { dotsPerCurrent: 14 }, medium: { dotsPerCurrent: 24 }, high: { dotsPerCurrent: 36 } },
  init(c) {
    core = c; group = new THREE.Group(); group.visible = false;
    const per = { low: 14, medium: 24, high: 36 }[core.quality] || 24;
    const surf = CURRENTS.filter((cur) => !cur.hidden), pathLines = [];
    for (const cur of surf) for (const part of cur.parts) {
      const path = samplePath(part.pts, { closed: !!part.closed }); const count = Math.max(6, Math.round(per * Math.min(2.2, path.length / 0.5)));
      flows.push({ cur, part, path, count, start: N, width: (WIDTHS[cur.id] || 0.045) / 1.4, speed: part.closed ? 0.035 : 0.06 }); N += count;
      pathLines.push({ flat: flatLatLon(part.pts, part.closed), ref: cur.id, kind: part.kind, raw: part.closed ? [...part.pts, part.pts[0]].flat() : part.pts.flat() });
    }
    lines = withBBox(pathLines);
    mats = [ribbonMaterial({ px: 7, opacity: 0.22 }), ribbonMaterial({ px: 2.2, opacity: 0.85 })];
    const geo = ribbonGeometry(pathLines.map((l) => ({ flat: l.raw, kind: l.kind })), { r: 1.0022, maxDeg: 1, colorOf: (l) => KIND[l.kind][0] });
    for (const [i, m] of mats.entries()) { const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = 4 + i; mesh.frustumCulled = false; group.add(mesh); }
    pos = new Float32Array(N * 3); col = new Float32Array(N * 3); const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
    dots = new THREE.Points(g, new THREE.PointsMaterial({ size: core.quality === 'low' ? 5 : 6, sizeAttenuation: false, map: dotTexture(), vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, alphaTest: 0.02 }));
    dots.frustumCulled = false; dots.renderOrder = 7; group.add(dots); core.earth.add(group); this.step(0);
    for (const id of LABELLED) { const cur = CURRENTS.find((x) => x.id === id); const p = cur.parts[0].pts; const m = p[Math.floor(p.length / 2)]; const l = core.addLabel(m[0], m[1], INFO[id].name, { cls: 'ea-label--ocean ea-label--' + cur.parts[0].kind, r: 1.004, maxD: 4.2 }); l.visible = false; labels.push(l); }
  },
  step(dt) {
    time += dt; const c = new THREE.Color();
    for (const f of flows) { c.set(KIND[f.part.kind][0]); const lift = f.part.kind === 'warm' ? 0.25 : 0.15;
      for (let k = 0; k < f.count; k++) { const i = f.start + k; const tr = ribbonTracer(k, f.count, time, f.speed / Math.max(0.25, f.path.length));
        pointAt(f.path, tr.u, tr.lane * f.width * 0.5, 1.0035, pos, i * 3); const a = tr.fade; col[i * 3] = (c.r + lift) * a; col[i * 3 + 1] = (c.g + lift) * a; col[i * 3 + 2] = (c.b + lift) * a; } }
    dots.geometry.attributes.position.needsUpdate = true; dots.geometry.attributes.color.needsUpdate = true;
  },
  enable() { on = true; group.visible = true; for (const l of labels) l.visible = true; },
  disable() { on = false; group.visible = false; for (const l of labels) l.visible = false; },
  update(ms, dt) { if (!on) return false; for (const m of mats) setRibbonWidth(core, m); if (core.reduceMotion) return false; this.step(Math.min(dt, 0.05)); return true; },
  onPick(hit) {
    const near = nearestOnLines(hit.lat, hit.lon, lines, 900); if (!near.ref) return null; const cur = CURRENTS.find((x) => x.id === near.ref), info = INFO[near.ref], kind = lines.find((l) => l.ref === near.ref).kind;
    return { score: near.km / hit.kmPerPx, title: info.name, subtitle: `${KIND[kind][1]} · schematic path`, color: KIND[kind][0], rows: [['Where', info.where], ...(info.fact ? [['Did you know', info.fact]] : []), ['Water', kind === 'warm' ? 'Warm: carries heat away from the tropics' : 'Cold: brings cooler water toward the equator'], ['Note', 'Approximate path; real currents meander and change.']] };
  },
  legend() { return [{ color: KIND.warm[0], label: 'Warm current' }, { color: KIND.cold[0], label: 'Cold current' }, { color: '#ffffff', label: 'Dots move with the flow' }]; },
  dispose() { core.earth.remove(group); group.children[0].geometry.dispose(); dots.geometry.dispose(); dots.material.map?.dispose(); dots.material.dispose(); for (const m of mats) m.dispose(); for (const l of labels) l.remove(); labels = []; flows = []; N = 0; },
};
