// What the hologram (lesson3d/holo.js) needs to know about the Pont du Gard: which node of model/pdg-parts.glb is which
// part, which parts a selection lights up and how brightly, how the view is framed, and which dimensions are drawn on it.
//
// The nodes are named by the Blender export: T<tier>_A<arch>_core | ring | key for each bay, T<tier>_ledge, T<tier>_cover,
// Channel, Cutwaters, Ground and Water. A selection is { kind: 'tier', tier }, { kind: 'arch', tier, n } or { kind: 'channel' }.
import * as THREE from 'three';

const fmt = (x, d = 1) => (Math.round(x * 10 ** d) / 10 ** d).toString();

export const shapes = {
  classify(name) {
    const m = /^T(\d)_A(\d+)_(core|ring|key)$/.exec(name) || /^T(\d)_(ledge|cover)$/.exec(name);
    const role = m ? (m[3] || m[2]) : name.toLowerCase();
    return {
      role,
      wire: role === 'ground',
      tier: m ? Number(m[1]) : (name === 'Cutwaters' ? 1 : name === 'Channel' ? 3 : 0),
      arch: m && m[3] ? Number(m[2]) : 0,
    };
  },

  /** 'sel' (bright), 'support' (half bright: what carries the selection) or 'ghost' (the rest of the bridge). */
  membership(sel, p) {
    if (p.role === 'ground' || p.role === 'water') return 'ghost';
    if (sel.kind === 'channel') return p.role === 'channel' ? 'sel' : (p.tier === 3 ? 'support' : 'ghost');
    if (p.role === 'channel') return 'ghost';
    if (sel.kind === 'tier') return p.tier === sel.tier ? 'sel' : 'ghost';
    return p.tier === sel.tier && p.arch === sel.n ? 'sel' : 'ghost';
  },

  weights(p, m, showContext) {
    if (p.role === 'ground') return { f: 0, l: showContext ? 0.11 : 0.07 };
    if (p.role === 'water') return { f: showContext ? 0.05 : 0.03, l: 0 };
    if (m === 'sel') return { f: p.role === 'channel' ? 1.3 : 0.9, l: 1.0 };
    if (m === 'support') return { f: 0.12, l: 0.5 };
    return showContext ? { f: 0, l: 0.14 } : { f: 0, l: 0 };
  },

  /** The keystones of a selected arch glow amber. */
  color(sel, p, m) { return sel.kind === 'arch' && p.role === 'key' && m === 'sel' ? 'amber' : 'cyan'; },

  /** The channel is a thin tube 275 m long inside the top tier: show a short slice cut off the end of the bridge, from a hand-picked view. */
  view(sel, box) {
    if (sel.kind !== 'channel') return { clip: null, special: null, base: true };
    const c = box.getCenter(new THREE.Vector3());
    const slice = 14;
    return {
      clip: [box.max.x - slice, box.max.x + 0.05],
      special: { target: new THREE.Vector3(box.max.x - slice * 0.45, c.y - 0.9, c.z), dist: 23, yaw: 0.95, amp: 0.3 },
      base: false,
    };
  },

  dims(sel, info, box) {
    const out = [];
    const size = box.getSize(new THREE.Vector3());
    const z = box.max.z + Math.max(0.6, size.z * 0.06);
    const T = info.tiers;
    if (sel.kind === 'arch') {
      const a = info.arches.find((x) => x.tier === sel.tier && x.n === sel.n);
      if (a) {
        out.push({ a: [a.x0, a.springY, z], b: [a.x1, a.springY, z], text: `${fmt(a.span, 2)} m`, kind: a.published ? 'published' : 'model' });
        const t = T[String(sel.tier)];
        const bottom = sel.tier === 1 ? info.footY : sel.tier === 2 ? T['1'].topY : T['2'].topY;
        out.push({ a: [a.bayX0, bottom, z], b: [a.bayX0, t.topY, z], text: `${fmt(t.height, 2)} m`, kind: 'published' });
      }
    } else if (sel.kind === 'tier') {
      const t = T[String(sel.tier)];
      const bottom = sel.tier === 1 ? info.footY : sel.tier === 2 ? T['1'].topY : T['2'].topY;
      const y = bottom - Math.max(1.2, t.height * 0.08);
      out.push({ a: [t.x0, y, z], b: [t.x1, y, z], text: `${fmt(t.length, 2)} m`, kind: 'published' });
      out.push({ a: [t.x0 - 2, bottom, z], b: [t.x0 - 2, t.topY, z], text: `${fmt(t.height, 2)} m`, kind: 'published' });
    } else if (info.channel) {
      const c = info.channel;
      const x = box.max.x + 0.15;
      out.push({ a: [x, c.floorY, box.max.z + 0.9], b: [x, c.ceilingY, box.max.z + 0.9], text: `${fmt(c.height)} m`, kind: 'published' });
      out.push({ a: [x, c.floorY - 0.6, box.min.z], b: [x, c.floorY - 0.6, box.min.z + size.z], text: `${fmt(c.width)} m`, kind: 'model' });
    }
    return out;
  },
};
