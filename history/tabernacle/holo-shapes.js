// What the hologram (lesson3d/holo.js) needs to know about the Tabernacle: which node of model/tabernacle-parts.glb is which
// part, which parts a selection lights up and how brightly, how the view is framed, and which measurements are drawn on it.
//
// The nodes are named by the Blender export: Court_hangings, Court_pillar_bases | posts | caps, Gate_screen, Gate_pillar_*,
// Tent_boards | sockets | bars, Tent_door_screen | pillars | sockets, Cover_linen | goat | ram | tachash, Altar_body | fittings,
// Laver, In_ark | In_ark_mercy | In_ark_cherubim | In_incense | In_table | In_lamp | In_veil | In_veil_pillars,
// Camp_levites_1 to 4, Camp_tribes_1 to 4 and Ground. The numbers for the measurements are in model/tabernacle-parts.json, in
// the same axes as the model: x east, y up from the court's ground, z south. The measurements are given in cubits, as the text
// gives them; a measurement the text does not give is the model's and glows amber.
import * as THREE from 'three';

const DEG = Math.PI / 180;
const ITEM = { In_ark: 1, In_ark_mercy: 1, In_ark_cherubim: 1, In_incense: 2, In_table: 3, In_lamp: 4, In_veil: 5, In_veil_pillars: 5 };
const cub = (n) => `${n} cubit${n === 1 ? '' : 's'}`;

export const shapes = {
  classify(name) {
    let m;
    if (name === 'Court_hangings') return { group: 'court', role: 'hanging' };
    if (/^Court_pillar_/.test(name)) return { group: 'court', role: 'pillar' };
    if (name === 'Gate_screen') return { group: 'gate', role: 'screen' };
    if (/^Gate_pillar_/.test(name)) return { group: 'gate', role: 'pillar' };
    if (/^Tent_door_/.test(name)) return { group: 'tent', role: 'door' };
    if (/^Tent_(boards|sockets|bars)$/.test(name)) return { group: 'tent', role: 'frame' };
    if ((m = /^Cover_(linen|goat|ram|tachash)$/.exec(name))) return { group: 'tent', role: 'cover', layer: ['linen', 'goat', 'ram', 'tachash'].indexOf(m[1]) + 1 };
    if (/^Altar_/.test(name)) return { group: 'altar', role: 'body' };
    if (name === 'Laver') return { group: 'laver', role: 'body' };
    if (ITEM[name]) return { group: 'inside', item: ITEM[name], role: name === 'In_ark_cherubim' ? 'cherubim' : 'body' };
    if ((m = /^Camp_levites_(\d)$/.exec(name))) return { group: 'levite', n: Number(m[1]), role: 'tents', wire: true };
    if ((m = /^Camp_tribes_(\d)$/.exec(name))) return { group: 'tribe', n: Number(m[1]), role: 'tents', wire: true };
    if (name === 'Ground') return { group: 'ground', role: 'ground', wire: true };
    return { group: 'other', role: name.toLowerCase() };
  },

  /** 'sel' (bright), 'support' (half bright: what goes with the selection) or 'ghost' (the rest). */
  membership(sel, p) {
    if (p.group === 'ground') return 'ghost';
    const outside = p.group !== 'inside';
    switch (sel.kind) {
      case 'camp': return outside ? 'sel' : 'ghost';
      case 'court': return p.group === 'court' ? 'sel' : p.group === 'gate' ? 'support' : 'ghost';
      case 'gate': return p.group === 'gate' ? 'sel' : p.group === 'court' ? 'support' : 'ghost';
      case 'tent': return p.group === 'tent' ? 'sel' : 'ghost';
      case 'altar': return p.group === 'altar' ? 'sel' : 'ghost';
      case 'laver': return p.group === 'laver' ? 'sel' : 'ghost';
      case 'inside': return p.group === 'inside' ? 'sel' : p.group === 'tent' && p.role !== 'cover' ? 'support' : 'ghost';
      case 'item': return p.group === 'inside' ? (p.item === sel.n ? 'sel' : 'support') : p.group === 'tent' && p.role !== 'cover' ? 'support' : 'ghost';
      case 'levites': return p.group === 'levite' ? 'sel' : 'ghost';
      case 'levite': return p.group === 'levite' ? (p.n === sel.n ? 'sel' : 'support') : 'ghost';
      case 'tribes': return p.group === 'tribe' ? 'sel' : 'ghost';
      case 'tribe': return p.group === 'tribe' ? (p.n === sel.n ? 'sel' : 'support') : 'ghost';
      default: return 'ghost';
    }
  },

  weights(p, m, showContext, sel) {
    if (p.role === 'ground') return { f: 0, l: showContext ? 0.1 : 0.06 };
    const insideView = Boolean(sel) && (sel.kind === 'inside' || sel.kind === 'item');
    if (p.role === 'cover') {                       // the four coverings: only the outer one is drawn strongly; none while looking inside
      if (insideView) return { f: 0, l: 0 };
      return m === 'sel' ? (p.layer === 4 ? { f: 0.3, l: 0.55 } : { f: 0.05, l: 0.2 }) : { f: 0, l: showContext ? 0.14 : 0 };
    }
    if (p.group === 'inside' && !insideView) return { f: 0, l: 0 };
    if (m === 'sel') return { f: (sel && sel.kind === 'camp') || p.role === 'tents' ? 0.25 : 0.8, l: 1.0 };
    if (m === 'support') return { f: insideView ? 0.06 : 0.12, l: insideView && p.group === 'tent' ? 0.22 : 0.5 };
    return showContext ? { f: 0, l: 0.14 } : { f: 0, l: 0 };
  },

  /** The parts that are the model's own choice glow amber: the camp's tents, the coverings' outermost hide, and the lampstand's and the basin's invented sizes. */
  color(sel, p, m) {
    if (m !== 'sel') return 'cyan';
    if (p.role === 'tents') return 'amber';
    return 'cyan';
  },

  view(sel, box, info) {
    if ((sel.kind === 'inside' || sel.kind === 'item') && info) {
      // the tent is cut open along its length: the north half goes, and the south half is seen from the north
      const c = info.cubit;
      const x = (info.tent.a[0] + info.tent.b[0]) / 2;
      return {
        clip: [-0.05, 1e9],
        clipAxis: 'z',
        special: { target: new THREE.Vector3(x, c * 3.2, 0), dist: sel.kind === 'item' ? 13 : 22, yaw: Math.PI, amp: 0.26 },
        base: false,
        pitch: 9 * DEG,
      };
    }
    if (sel.kind === 'camp') return { clip: null, special: null, base: false, pitch: 62 * DEG };
    if (sel.kind === 'levites' || sel.kind === 'levite') return { clip: null, special: null, base: false, pitch: 40 * DEG };
    if (sel.kind === 'tribes' || sel.kind === 'tribe') return { clip: null, special: null, base: false, pitch: 40 * DEG };
    return { clip: null, special: null, base: true };
  },

  dims(sel, info, box) {
    const out = [];
    const c = info.cubit;
    const published = 'published';
    const v = (x, y, z) => [x, y, z];
    if (sel.kind === 'court') {
      const L = info.court.length, W = info.court.width, H = info.court.height;
      out.push({ a: v(-L / 2, 0, W / 2 + 1.6), b: v(L / 2, 0, W / 2 + 1.6), text: cub(100), kind: published });
      out.push({ a: v(L / 2 + 1.6, 0, -W / 2), b: v(L / 2 + 1.6, 0, W / 2), text: cub(50), kind: published });
      out.push({ a: v(-L / 2 - 1.6, 0, W / 2), b: v(-L / 2 - 1.6, H, W / 2), text: cub(5), kind: published });
    } else if (sel.kind === 'gate') {
      const x = info.court.gate[0], G = info.court.gate_width;
      out.push({ a: v(x + 1.4, 0, -G / 2), b: v(x + 1.4, 0, G / 2), text: cub(20), kind: published });
      out.push({ a: v(x + 1.4, 0, G / 2), b: v(x + 1.4, info.court.height, G / 2), text: cub(5), kind: published });
    } else if (sel.kind === 'tent') {
      const T = info.tent;
      const z = T.width / 2 + c + 2.2;
      out.push({ a: v(T.x0 - c, 0, z), b: v(T.x1, 0, z), text: cub(30), kind: published });
      out.push({ a: v(T.x0 - c - 1.8, 0, T.width / 2 + c), b: v(T.x0 - c - 1.8, T.height, T.width / 2 + c), text: cub(10), kind: published });
      out.push({ a: v(T.x1 + 1.2, 0, -T.width / 2), b: v(T.x1 + 1.2, 0, T.width / 2), text: cub(10), kind: 'model' });
    } else if (sel.kind === 'altar') {
      const A = info.altar, x = A.c[0], z = A.c[2], s = A.side / 2;
      out.push({ a: v(x - s, 0, z + s + 0.9), b: v(x + s, 0, z + s + 0.9), text: cub(5), kind: published });
      out.push({ a: v(x - s - 0.9, 0, z + s), b: v(x - s - 0.9, A.h, z + s), text: cub(3), kind: published });
    } else if (sel.kind === 'laver') {
      const Lv = info.laver, x = Lv.c[0], z = Lv.c[2];
      out.push({ a: v(x - Lv.r, 0, z + Lv.r + 0.6), b: v(x + Lv.r, 0, z + Lv.r + 0.6), text: cub(2), kind: 'model' });
      out.push({ a: v(x - Lv.r - 0.6, 0, z), b: v(x - Lv.r - 0.6, Lv.h, z), text: '1.5 cubits', kind: 'model' });
    } else if (sel.kind === 'item') {
      if (sel.n === 1) {
        const A = info.ark, x = A.c[0], z = A.c[2];
        out.push({ a: v(x - A.l / 2, 0, z + A.w / 2 + 0.5), b: v(x + A.l / 2, 0, z + A.w / 2 + 0.5), text: '2.5 cubits', kind: published });
        out.push({ a: v(x - A.l / 2 - 0.4, 0, z + A.w / 2), b: v(x - A.l / 2 - 0.4, A.h, z + A.w / 2), text: '1.5 cubits', kind: published });
      } else if (sel.n === 2) {
        const I = info.incense, x = I.c[0], z = I.c[2];
        out.push({ a: v(x - I.s / 2 - 0.4, 0, z + I.s / 2), b: v(x - I.s / 2 - 0.4, I.h, z + I.s / 2), text: cub(2), kind: published });
        out.push({ a: v(x - I.s / 2, 0, z + I.s / 2 + 0.4), b: v(x + I.s / 2, 0, z + I.s / 2 + 0.4), text: cub(1), kind: published });
      } else if (sel.n === 3) {
        const Tb = info.table, x = Tb.c[0], z = Tb.c[2];
        out.push({ a: v(x - Tb.l / 2, 0, z + Tb.w / 2 + 0.4), b: v(x + Tb.l / 2, 0, z + Tb.w / 2 + 0.4), text: cub(2), kind: published });
        out.push({ a: v(x - Tb.l / 2 - 0.4, 0, z + Tb.w / 2), b: v(x - Tb.l / 2 - 0.4, Tb.h, z + Tb.w / 2), text: '1.5 cubits', kind: published });
      } else if (sel.n === 4) {
        const Lp = info.lamp, x = Lp.c[0], z = Lp.c[2];
        out.push({ a: v(x - 0.6, 0, z + 1.3), b: v(x - 0.6, Lp.h, z + 1.3), text: cub(3), kind: 'model' });
      }
    }
    return out;
  },
};
