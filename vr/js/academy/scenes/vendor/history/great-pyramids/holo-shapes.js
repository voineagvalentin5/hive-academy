// What the hologram (lesson3d/holo.js) needs to know about the Giza complex: which node of model/giza-parts.glb is which
// part, which parts a selection lights up and how brightly, how the view is framed, and which measurements are drawn on it.
//
// The nodes are named by the Blender export: Khufu, Khafre, Menkaure (each with _apex, the top that is missing, and _casing,
// the casing that is left), Queen_G1A to Queen_G3C, Sphinx_body, Sphinx_head, Temple_causeway | valley | sphinx | mortuary,
// Field_east, Field_west, In_<room or passage> for the inside of the Great Pyramid, and Ground. The numbers for the
// measurements are in model/giza-parts.json, in the same axes as the model: x east, y up from the Great Pyramid's base, z south.
import * as THREE from 'three';

const DEG = Math.PI / 180;
const fmt = (x, d = 1) => (Math.round(x * 10 ** d) / 10 ** d).toString();
const v3 = (a) => [a[0], a[1], a[2]];

export const shapes = {
  classify(name) {
    let m;
    if ((m = /^(Khufu|Khafre|Menkaure)(?:_(apex|casing))?$/.exec(name))) return { group: 'pyramid', id: m[1].toLowerCase(), role: m[2] || 'body' };
    if ((m = /^Queen_G(\d)([ABC])$/.exec(name))) return { group: 'queen', n: (m[1] === '1' ? 0 : 3) + 'ABC'.indexOf(m[2]) + 1, role: 'body' };
    if ((m = /^Sphinx_(body|head)$/.exec(name))) return { group: 'sphinx', role: m[1], wire: true };
    if ((m = /^Temple_(causeway|valley|sphinx|mortuary)$/.exec(name))) return { group: 'temple', n: ['causeway', 'valley', 'sphinx', 'mortuary'].indexOf(m[1]) + 1, role: 'body' };
    if ((m = /^Field_(east|west)$/.exec(name))) return { group: 'field', n: m[1] === 'east' ? 1 : 2, role: 'body' };
    if ((m = /^In_(\w+)$/.exec(name))) return { group: 'inside', part: m[1], role: 'inside' };
    if (name === 'Ground') return { group: 'ground', role: 'ground', wire: true };
    return { group: 'other', role: name.toLowerCase() };
  },

  /** 'sel' (bright), 'support' (half bright: what goes with the selection) or 'ghost' (the rest). */
  membership(sel, p) {
    if (p.group === 'ground') return 'ghost';
    switch (sel.kind) {
      case 'plateau': return p.group === 'inside' ? 'ghost' : 'sel';
      case 'pyramid': return p.group === 'pyramid' && p.id === sel.id ? 'sel' : 'ghost';
      case 'inside': return p.group === 'inside' ? 'sel' : (p.group === 'pyramid' && p.id === 'khufu' ? 'support' : 'ghost');
      case 'queens': return p.group === 'queen' ? 'sel' : 'ghost';
      case 'queen': return p.group === 'queen' ? (p.n === sel.n ? 'sel' : 'support') : 'ghost';
      case 'sphinx': return p.group === 'sphinx' ? 'sel' : (p.group === 'temple' && p.n === 3 ? 'support' : 'ghost');
      case 'temples': return p.group === 'temple' ? 'sel' : 'ghost';
      case 'temple': return p.group === 'temple' ? (p.n === sel.n ? 'sel' : 'support') : 'ghost';
      case 'fields': return p.group === 'field' ? 'sel' : 'ghost';
      case 'field': return p.group === 'field' ? (p.n === sel.n ? 'sel' : 'support') : 'ghost';
      default: return 'ghost';
    }
  },

  weights(p, m, showContext, sel) {
    if (p.role === 'ground') return { f: 0, l: showContext ? 0.1 : 0.06 };
    if (p.group === 'inside') return m === 'sel' ? { f: p.part === 'relieving' ? 0.55 : 1.0, l: 1.0 } : { f: 0, l: 0 };
    if (p.role === 'apex') return m === 'sel' ? { f: 0.04, l: 0.75 } : { f: 0, l: showContext ? 0.05 : 0 };
    if (m === 'sel') return { f: sel.kind === 'plateau' ? 0.36 : 0.8, l: 1.0 };
    if (m === 'support') return { f: sel && sel.kind === 'inside' ? 0.05 : 0.12, l: sel && sel.kind === 'inside' ? 0.38 : 0.5 };
    if (sel && sel.kind === 'inside') return { f: 0, l: 0 };         // inside the Great Pyramid, nothing else is drawn: the rooms are small
    return showContext ? { f: 0, l: 0.14 } : { f: 0, l: 0 };
  },

  /** The casing that is left, the top that is missing and the void found in 2017 glow amber: they are the parts the lesson is about, and the model's own. */
  color(sel, p, m) {
    if (m !== 'sel') return 'cyan';
    return p.role === 'casing' || p.role === 'apex' || p.part === 'void' ? 'amber' : 'cyan';
  },

  view(sel, box, info) {
    if (sel.kind === 'inside' && info && info.interior) {
      // the pyramid is cut open down its middle, and seen from the side the cut faces
      const h = info.interior.height;
      return {
        clip: [-1e9, info.interior.cutX + 0.01],
        special: { target: new THREE.Vector3(0, 26, -47), dist: 205, yaw: Math.PI / 2, amp: 0.22 },
        base: false,
        pitch: 7 * DEG,
      };
    }
    if (sel.kind === 'plateau') return { clip: null, special: null, base: false, pitch: 40 * DEG };
    return { clip: null, special: null, base: true };
  },

  dims(sel, info, box) {
    const out = [];
    if (sel.kind === 'pyramid') {
      const P = info.pyramids[sel.id];
      const [cx, cy, cz] = P.c;
      const zf = cz + P.sy / 2 + 8;
      const baseKind = sel.id === 'menkaure' ? 'model' : 'published'; // Menkaure's base is given as 102 to 109 m, depending on the source
      out.push({ a: [cx - P.sx / 2, cy, zf], b: [cx + P.sx / 2, cy, zf], text: sel.id === 'menkaure' ? `${fmt(P.sx)} × ${fmt(P.sy)} m` : `${fmt(P.sx)} m`, kind: baseKind });
      out.push({ a: [cx - P.sx / 2 - 14, cy, zf], b: [cx - P.sx / 2 - 14, cy + P.h, zf], text: `${fmt(P.h)} m`, kind: 'published' });
      out.push({ a: [cx - P.sx / 2 - 38, cy, zf], b: [cx - P.sx / 2 - 38, cy + P.h_now, zf], text: `${fmt(P.h_now)} m now`, kind: 'published' });
    } else if (sel.kind === 'queen') {
      const Q = info.queens[sel.n - 1];
      const [cx, cy, cz] = Q.c;
      const zf = cz + Q.side / 2 + 4;
      const kind = sel.n <= 3 ? 'published' : 'model';
      out.push({ a: [cx - Q.side / 2, cy, zf], b: [cx + Q.side / 2, cy, zf], text: `${fmt(Q.side, 2)} m`, kind });
      out.push({ a: [cx - Q.side / 2 - 3, cy, zf], b: [cx - Q.side / 2 - 3, cy + Q.h, zf], text: `${fmt(Q.h, 2)} m`, kind });
    } else if (sel.kind === 'sphinx') {
      const S = info.sphinx;
      const zf = S.front[2] + 14;
      out.push({ a: [S.back[0], S.base, zf], b: [S.front[0], S.base, zf], text: `${fmt(S.length)} m`, kind: 'published' });
      out.push({ a: [S.head[0] + 5, S.base, zf], b: [S.head[0] + 5, S.base + S.height, zf], text: `${fmt(S.height)} m`, kind: 'published' });
      out.push({ a: [S.back[0] + 8, S.base + 11, S.front[2] - S.width / 2], b: [S.back[0] + 8, S.base + 11, S.front[2] + S.width / 2], text: `${fmt(S.width)} m`, kind: 'published' });
    } else if (sel.kind === 'temple' && sel.n === 1 || sel.kind === 'temples') {
      const C = info.causeway;
      out.push({ a: v3(C.a), b: v3(C.b), text: `${fmt(C.length, 0)} m`, kind: 'model' });
    } else if (sel.kind === 'plateau') {
      const P = info.pyramids;
      const at = (id) => [P[id].c[0], P[id].c[1], P[id].c[2]];
      // worked out from coordinates that are rounded to the second of arc (30 m), so given to the nearest 5 m, as the panel's text gives them
      const near5 = (x) => fmt(Math.round(x / 5) * 5, 0);
      out.push({ a: at('khufu'), b: at('khafre'), text: `${near5(info.layout.khufu_khafre)} m`, kind: 'model' });
      out.push({ a: at('khafre'), b: at('menkaure'), text: `${near5(info.layout.khafre_menkaure)} m`, kind: 'model' });
    } else if (sel.kind === 'inside') {
      const I = info.interior.parts;
      const lift = (a, dy) => [a[0], a[1] + dy, a[2]];
      out.push({ a: lift(I.kings.a, 9), b: lift(I.kings.b, 9), text: `${fmt(I.kings.len, 2)} m`, kind: 'published' });
      out.push({ a: lift(I.gallery.a, 6), b: lift(I.gallery.b, 6), text: `${fmt(I.gallery.len, 0)} m`, kind: 'published' });
      out.push({ a: lift(I.descending.a, 5), b: lift(I.descending.b, 5), text: `${fmt(I.descending.len, 1)} m`, kind: 'published' });
    }
    return out;
  },
};
