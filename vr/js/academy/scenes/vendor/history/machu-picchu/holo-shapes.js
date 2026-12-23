// What the hologram (lesson3d/holo.js) needs to know about Machu Picchu: which node of model/machu-picchu-parts.glb is which
// part, which parts a selection lights up and how brightly, how the view is framed, and which measurements are drawn on it.
//
// The nodes are named by the Blender export: Terraces (and Terraces_storehouse0 to 6), Plaza_lower and Plaza_upper,
// Sun_torreon, Sun_rock, Sun_tomb, Sun_platform, Sacred_windows, Sacred_temple, Sacred_niches, Sacred_priest, Sacred_platform,
// Inti_stone, Inti_stair, Inti_hill1 to 3, Res_royal, Res_<compound>, Res_hut_<name>, Water_stair, Water_basins, Water_canal,
// Ridge (a relief of the saddle and its two mountains), and Ground (a strip of the citadel's ground). The numbers for the
// measurements are in model/machu-picchu-parts.json, in the same axes as the model: x east, y up from the main plaza, z south.

const DEG = Math.PI / 180;
const fmt = (x, d = 1) => (Math.round(x * 10 ** d) / 10 ** d).toString();
const v3 = (a) => [a[0], a[1], a[2]];

export const shapes = {
  classify(name) {
    let m;
    if (name === 'Ground') return { group: 'ground', role: 'ground', wire: true };
    if (name === 'Ridge') return { group: 'ridge', n: 0, role: 'relief', wire: true };
    if (name === 'Terraces') return { group: 'terraces', n: 0, role: 'terraces' };
    if (/^Terraces_storehouse\d+$/.test(name)) return { group: 'terraces', n: 0, role: 'storehouse' };
    if (/^Plaza_(lower|upper)$/.test(name)) return { group: 'plaza', n: 0, role: 'plaza' };
    if ((m = /^Sun_(torreon|rock|tomb|platform)$/.exec(name))) return { group: 'sun', n: 0, role: m[1] };
    if ((m = /^Sacred_(windows|temple|niches|priest|platform)$/.exec(name))) return { group: 'sacred', n: { windows: 1, temple: 2, niches: 2, priest: 3, platform: 0 }[m[1]], role: m[1] };
    if ((m = /^Inti_(stone|stair|hill\d)$/.exec(name))) return { group: 'inti', n: m[1] === 'stone' ? 1 : 2, role: m[1].startsWith('hill') ? 'hill' : m[1] };
    if (name === 'Res_royal') return { group: 'residences', n: 1, role: 'house' };
    if (/^Res_hut_/.test(name)) return { group: 'residences', n: 3, role: 'hut' };
    if (/^Res_/.test(name)) return { group: 'residences', n: 2, role: 'house' };
    if ((m = /^Water_(stair|basins|canal)$/.exec(name))) return { group: 'water', n: m[1] === 'canal' ? 2 : 1, role: m[1] };
    return { group: 'other', n: 0, role: name.toLowerCase() };
  },

  /** 'sel' (bright), 'support' (half bright: what goes with the selection) or 'ghost' (the rest). */
  membership(sel, p) {
    if (p.group === 'ground') return 'ghost';
    if (sel.kind === 'site') return p.group === 'ridge' ? 'support' : 'sel';
    if (p.group !== sel.kind) return 'ghost';
    if (!sel.n || p.role === 'relief') return 'sel';                 // the relief is one node for all three of the mountain setting's members
    return p.n === sel.n ? 'sel' : 'support';
  },

  weights(p, m, showContext, sel) {
    if (p.role === 'ground') return { f: 0, l: showContext ? 0.12 : 0.05 };
    if (p.role === 'relief') {
      if (m === 'sel') return { f: 0.08, l: 0.85 };
      if (m === 'support') return showContext ? { f: 0, l: 0.2 } : { f: 0, l: 0 };
      return { f: 0, l: 0 };                                   // the relief is two kilometres across: only shown when it is the subject
    }
    if (m === 'sel') return { f: sel.kind === 'site' ? 0.3 : 0.62, l: 1.0 };
    if (m === 'support') return { f: 0.1, l: 0.5 };
    return showContext ? { f: 0, l: 0.14 } : { f: 0, l: 0 };
  },

  /** What the model drew with no source for its shape glows amber: the niches, the tomb, the storehouses, the canal drawn four times its width. */
  color(sel, p, m) {
    if (m !== 'sel') return 'cyan';
    return ['niches', 'tomb', 'storehouse', 'canal', 'hut'].includes(p.role) ? 'amber' : 'cyan';
  },

  view(sel, box, info) {
    if (sel.kind === 'site' || sel.kind === 'ridge') return { clip: null, special: null, base: false, pitch: 34 * DEG };
    if (sel.kind === 'terraces' || sel.kind === 'water') return { clip: null, special: null, base: true, pitch: 30 * DEG };
    return { clip: null, special: null, base: true };
  },

  dims(sel, info, box) {
    const out = [];
    if (!info) return out;
    if (sel.kind === 'plaza' && info.plaza) {
      const [cx, cy, cz] = info.plaza.c;
      const [w, l] = info.plaza.size;
      out.push({ a: [cx - w / 2, cy + 0.6, cz + l / 2 + 6], b: [cx + w / 2, cy + 0.6, cz + l / 2 + 6], text: `${fmt(w, 0)} m`, kind: 'model' });
      out.push({ a: [cx + w / 2 + 6, cy + 0.6, cz - l / 2], b: [cx + w / 2 + 6, cy + 0.6, cz + l / 2], text: `${fmt(l, 0)} m`, kind: 'model' });
    } else if (sel.kind === 'water' && info.water && sel.n !== 2) {
      const W = info.water;
      out.push({ a: v3(W.a), b: [W.b[0], W.a[1], W.b[2]], text: `${fmt(W.length, 0)} m`, kind: 'published' });
      out.push({ a: [W.b[0], W.b[1], W.b[2]], b: [W.b[0], W.a[1], W.b[2]], text: `${fmt(W.fall, 0)} m fall`, kind: 'published' });
    } else if (sel.kind === 'sun' && info.sun) {
      const S = info.sun;
      const [tx, ty, tz] = S.torreon;
      out.push({ a: [tx - S.r_out, ty + S.height + 1.2, tz], b: [tx + S.r_out, ty + S.height + 1.2, tz], text: `${fmt(S.r_out * 2, 1)} m`, kind: 'model' });
      out.push({ a: [tx - S.r_out - 2, ty, tz], b: [tx - S.r_out - 2, ty + S.height, tz], text: `${fmt(S.height, 1)} m`, kind: 'model' });
    } else if (sel.kind === 'inti' && info.intihuatana) {
      const I = info.intihuatana;
      const [sx, sy, sz] = I.stone;
      if (sel.n !== 2) out.push({ a: [sx + 1.8, sy, sz], b: [sx + 1.8, sy + 1.8, sz], text: '1.8 m', kind: 'model' });
      if (sel.n !== 1) out.push({ a: [sx + I.rings[0].r + 3, I.rings[0].z, sz], b: [sx + I.rings[0].r + 3, sy, sz], text: `${fmt(sy - I.rings[0].z, 1)} m up`, kind: 'model' });
    } else if (sel.kind === 'ridge' && info.ridge) {
      const [hx, hy, hz] = info.ridge.huayna_picchu;
      out.push({ a: [hx, 0, hz], b: [hx, hy, hz], text: `${fmt(hy, 0)} m above the plaza`, kind: 'published' });
    } else if (sel.kind === 'site' && info.ridge) {
      const [hx, , hz] = info.ridge.huayna_picchu;
      const d = Math.hypot(hx, hz);
      out.push({ a: [0, 0, 0], b: [hx, 0, hz], text: `${fmt(Math.round(d / 10) * 10, 0)} m to Huayna Picchu`, kind: 'model' });
    }
    return out;
  },
};
