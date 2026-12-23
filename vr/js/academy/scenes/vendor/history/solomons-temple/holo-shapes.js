// What the hologram (lesson3d/holo.js) needs to know about Solomon’s Temple: which node of model/solomon-temple-parts.glb is which
// part, which parts a selection lights up and how brightly, how the view is framed, and which measurements are drawn on it.
//
// The nodes are named by the Blender export: House_walls | roof | windows | chambers | chamber_roofs | porch | porch_roof,
// Pillar_Jachin | Pillar_Boaz, Altar_body | horns, Sea_basin | oxen, Stand_1 to 10 and Laver_1 to 10, Court_wall | beams | gate | floor,
// Palace_1 to 3 and Palace_roof_1 to 3, Platform_wall, Ground, and inside the house In_floor | debir | cherubim | ark | incense | lamps.
// The numbers for the measurements are in model/solomon-temple-parts.json, in the same axes as the model: x east, y up from the
// platform, z south. The measurements are given in cubits, as the text gives them; a measurement the text does not give is the
// model’s and glows amber.
import * as THREE from 'three';

const DEG = Math.PI / 180;
const ITEM = { In_debir: 1, In_cherubim: 2, In_ark: 3, In_incense: 4, In_lamps: 5 };
const cub = (n) => `${n} cubit${n === 1 ? '' : 's'}`;

export const shapes = {
  classify(name) {
    let m;
    if (/^House_(roof|chamber_roofs|porch_roof)$/.test(name)) return { group: name === 'House_roof' ? 'house' : name === 'House_porch_roof' ? 'porch' : 'chambers', role: 'roof' };
    if (name === 'House_chambers') return { group: 'chambers', role: 'body' };
    if (name === 'House_porch') return { group: 'porch', role: 'body' };
    if (/^House_(walls|windows)$/.test(name)) return { group: 'house', role: name === 'House_windows' ? 'window' : 'wall' };
    if ((m = /^Pillar_(Jachin|Boaz)$/.exec(name))) return { group: 'pillar', n: m[1] === 'Jachin' ? 1 : 2, role: 'body' };
    if (/^Altar_/.test(name)) return { group: 'altar', role: 'body' };
    if (/^Sea_/.test(name)) return { group: 'sea', role: 'body' };
    if ((m = /^(Stand|Laver)_(\d+)$/.exec(name))) return { group: 'stand', n: Number(m[2]), role: 'body' };
    if (/^Court_/.test(name)) return { group: 'court', role: 'body' };
    if ((m = /^Palace_(?:roof_)?(\d)$/.exec(name))) return { group: 'building', n: Number(m[1]), role: 'body' };
    if (name === 'Platform_wall') return { group: 'platform', role: 'wall' };
    if (name === 'Ground') return { group: 'ground', role: 'ground', wire: true };
    if (name === 'In_floor') return { group: 'inside', item: 0, role: 'floor' };
    if (ITEM[name]) return { group: 'inside', item: ITEM[name], role: 'body' };
    return { group: 'other', role: name.toLowerCase() };
  },

  /** 'sel' (bright), 'support' (half bright: what goes with the selection) or 'ghost' (the rest). */
  membership(sel, p) {
    if (p.group === 'ground') return 'ghost';
    const k = sel.kind;
    const frame = p.group === 'house' && p.role !== 'roof';                 // the house's walls, which frame what is inside
    if (k === 'complex') return p.group === 'inside' ? 'ghost' : p.group === 'platform' ? 'support' : 'sel';
    if (k === 'house') return p.group === 'house' ? 'sel' : p.group === 'chambers' || p.group === 'porch' ? 'support' : 'ghost';
    if (k === 'chambers') return p.group === 'chambers' ? 'sel' : p.group === 'house' ? 'support' : 'ghost';
    if (k === 'porch') return p.group === 'porch' ? 'sel' : p.group === 'house' || p.group === 'pillar' ? 'support' : 'ghost';
    if (k === 'pillars') return p.group === 'pillar' ? 'sel' : p.group === 'porch' ? 'support' : 'ghost';
    if (k === 'pillar') return p.group === 'pillar' ? (p.n === sel.n ? 'sel' : 'support') : p.group === 'porch' ? 'support' : 'ghost';
    if (k === 'altar') return p.group === 'altar' ? 'sel' : 'ghost';
    if (k === 'sea') return p.group === 'sea' ? 'sel' : 'ghost';
    if (k === 'stands') return p.group === 'stand' ? 'sel' : 'ghost';
    if (k === 'stand') return p.group === 'stand' ? (p.n === sel.n ? 'sel' : 'support') : 'ghost';
    if (k === 'court') return p.group === 'court' ? 'sel' : p.group === 'platform' ? 'support' : 'ghost';
    if (k === 'palace') return p.group === 'building' ? 'sel' : 'ghost';
    if (k === 'building') return p.group === 'building' ? (p.n === sel.n ? 'sel' : 'support') : 'ghost';
    if (k === 'inside') return p.group === 'inside' ? 'sel' : frame ? 'support' : 'ghost';
    if (k === 'item') return p.group === 'inside' ? (p.item === sel.n ? 'sel' : 'support') : frame ? 'support' : 'ghost';
    return 'ghost';
  },

  weights(p, m, showContext, sel) {
    if (p.role === 'ground') return { f: 0, l: showContext ? 0.1 : 0.06 };
    const insideView = Boolean(sel) && (sel.kind === 'inside' || sel.kind === 'item');
    if (p.group === 'inside') return insideView ? (m === 'sel' ? { f: 0.8, l: 1.0 } : { f: 0.06, l: 0.5 }) : { f: 0, l: 0 };
    if (insideView && p.role === 'roof') return { f: 0, l: 0 };              // the roofs are lifted off while looking inside
    if (insideView && p.group !== 'house') return { f: 0, l: showContext ? 0.1 : 0 };
    if (m === 'sel') return { f: sel && (sel.kind === 'complex' || sel.kind === 'palace') ? 0.22 : p.role === 'window' ? 0.4 : 0.75, l: 1.0 };
    if (m === 'support') return { f: insideView ? 0.05 : 0.12, l: insideView ? 0.3 : 0.5 };
    return showContext ? { f: 0, l: 0.14 } : { f: 0, l: 0 };
  },

  /** What the model chose for itself glows amber: the court (its size and gate are not in the text), the third palace building, the altar of incense and the lampstands. */
  color(sel, p, m) {
    if (m !== 'sel') return 'cyan';
    if (p.group === 'court' || p.group === 'platform') return 'amber';
    if (p.group === 'building' && p.n === 3) return 'amber';
    if (p.group === 'inside' && (p.item === 4 || p.item === 5)) return 'amber';
    return 'cyan';
  },

  view(sel, box, info) {
    if ((sel.kind === 'inside' || sel.kind === 'item') && info) {
      // the house is cut open along its length: the north half goes, and the south half is seen from the north
      const H = info.house, D = info.debir;
      const mid = (H.a[0] + H.b[0]) / 2;
      let target = new THREE.Vector3(mid, H.height * 0.36, 0);
      let dist = 52;
      if (sel.kind === 'item') {
        if (sel.n === 1) { target = new THREE.Vector3(D.c[0], D.h * 0.45, 0); dist = 24; }
        else if (sel.n === 2) { target = new THREE.Vector3(info.cherubim.c[0], info.cherubim.h * 0.5, 0); dist = 13; }
        else if (sel.n === 3) { target = new THREE.Vector3(info.ark.c[0], info.ark.h * 0.5, 0); dist = 4.6; }
        else if (sel.n === 4) { target = new THREE.Vector3(info.incense.c[0], info.incense.h * 0.5, 0); dist = 5.2; }
        else { target = new THREE.Vector3(info.lamps.xs[2], info.lamps.h * 0.5, info.lamps.y * 0.5); dist = 17; }
      }
      return { clip: [-0.05, 1e9], clipAxis: 'z', special: { target, dist, yaw: Math.PI, amp: 0.26 }, base: false, pitch: 9 * DEG };
    }
    if (sel.kind === 'chambers' && info) {
      // seen from the east, where the ends of the three storeys show their stepped profile, 5, 6 and 7 cubits broad
      const H = info.house;
      return { clip: null, special: { target: new THREE.Vector3(H.x1, H.height * 0.4, 0), dist: 36, yaw: Math.PI / 2, amp: 0.5 }, base: false, pitch: 10 * DEG };
    }
    if (sel.kind === 'complex') {                    // the whole hill from above, a little nearer than the frame that fits everything
      const P = info && info.platform ? info.platform : null;
      const target = P ? new THREE.Vector3(21.7, 3, 31.5) : null;
      return { clip: null, special: target ? { target, dist: 215, yaw: -0.5, amp: 0 } : null, base: false, pitch: 55 * DEG };
    }
    if (sel.kind === 'court' || sel.kind === 'palace' || sel.kind === 'building') return { clip: null, special: null, base: false, pitch: 42 * DEG };
    if (sel.kind === 'stands' || sel.kind === 'stand') return { clip: null, special: null, base: false, pitch: 30 * DEG };
    return { clip: null, special: null, base: true };
  },

  dims(sel, info, box) {
    const out = [];
    const published = 'published';
    const v = (x, y, z) => [x, y, z];
    const c = info.cubit;
    const H = info.house, Pr = info.porch;
    if (sel.kind === 'house') {
      const z = H.hy + 2.6;
      out.push({ a: v(H.x0, 0, z), b: v(H.x1, 0, z), text: cub(60), kind: published });
      out.push({ a: v(H.x1 + 1.8, 0, -H.hy), b: v(H.x1 + 1.8, 0, H.hy), text: cub(20), kind: published });
      out.push({ a: v(H.x0 - 4.0, 0, H.hy + 3.4), b: v(H.x0 - 4.0, H.height, H.hy + 3.4), text: cub(30), kind: published });
    } else if (sel.kind === 'porch') {
      const z = Pr.width / 2 + 3 * c + 1.6;
      out.push({ a: v(Pr.x0, 0, z), b: v(Pr.x1, 0, z), text: cub(10), kind: published });
      out.push({ a: v(Pr.x1 + 1.5, 0, -Pr.width / 2), b: v(Pr.x1 + 1.5, 0, Pr.width / 2), text: cub(20), kind: published });
      out.push({ a: v(Pr.x1 + 1.5, 0, Pr.width / 2 + 3 * c + 0.5), b: v(Pr.x1 + 1.5, Pr.height, Pr.width / 2 + 3 * c + 0.5), text: cub(30), kind: 'model' });
    } else if (sel.kind === 'chambers') {
      const Ch = info.chambers;
      const x = H.x1 + 0.4;                                                  // at the east end of the chambers, where their ends show
      const w = Ch.widths;
      for (let k = 0; k < 3; k++) {                                          // the three storeys, on the south side (positive z), each measured across at its own height
        const t = H.wall[k];
        out.push({ a: v(x, (k + 0.5) * Ch.height, H.hy + t), b: v(x, (k + 0.5) * Ch.height, H.hy + t + w[k]), text: cub(Math.round(w[k] / c)), kind: published });
      }
      out.push({ a: v(x, 0, -(H.hy + 9 * c + 1.0)), b: v(x, Ch.height, -(H.hy + 9 * c + 1.0)), text: cub(5), kind: published });   // and the height of one storey, on the north side
    } else if (sel.kind === 'pillars' || sel.kind === 'pillar') {
      const Pl = info.pillars;
      const c0 = sel.kind === 'pillar' && sel.n === 2 ? Pl.boaz : Pl.jachin;
      const x = c0[0] - Pl.radius * 1.6 - 0.9, z = c0[2];
      out.push({ a: v(x, 0, z), b: v(x, Pl.height, z), text: cub(18), kind: published });
      out.push({ a: v(x, Pl.height, z), b: v(x, Pl.height + Pl.capital, z), text: cub(5), kind: published });
      out.push({ a: v(c0[0], 0.5, c0[2] - Pl.radius - 0.8), b: v(c0[0], 0.5, c0[2] + Pl.radius + 0.8), text: '12 cubits round', kind: published });
    } else if (sel.kind === 'altar') {
      const A = info.altar, x = A.c[0], z = A.c[2], s = A.side / 2;
      out.push({ a: v(x - s, 0, z + s + 1.2), b: v(x + s, 0, z + s + 1.2), text: cub(20), kind: published });
      out.push({ a: v(x + s + 1.2, 0, z - s), b: v(x + s + 1.2, 0, z + s), text: cub(20), kind: published });
      out.push({ a: v(x - s - 1.2, 0, z + s), b: v(x - s - 1.2, A.h, z + s), text: cub(10), kind: published });
    } else if (sel.kind === 'sea') {
      const S = info.sea, x = S.c[0], z = S.c[2], r = S.d / 2;
      out.push({ a: v(x - r, S.ox + S.h + 0.5, z), b: v(x + r, S.ox + S.h + 0.5, z), text: cub(10), kind: published });
      out.push({ a: v(x - r - 1.0, S.ox, z), b: v(x - r - 1.0, S.ox + S.h, z), text: cub(5), kind: published });
    } else if (sel.kind === 'stands' || sel.kind === 'stand') {
      const St = info.stands;
      const at = sel.kind === 'stand' ? St.places[sel.n - 1] : St.places[2];
      const x = at[0], z = at[2];
      out.push({ a: v(x - St.l / 2, 0, z + St.l / 2 + 1.0), b: v(x + St.l / 2, 0, z + St.l / 2 + 1.0), text: cub(4), kind: published });
      out.push({ a: v(x + St.l / 2 + 0.9, 0, z - St.l / 2), b: v(x + St.l / 2 + 0.9, 0, z + St.l / 2), text: cub(4), kind: published });
      out.push({ a: v(x - St.l / 2 - 0.9, 0, z + St.l / 2), b: v(x - St.l / 2 - 0.9, St.h, z + St.l / 2), text: cub(3), kind: published });
    } else if (sel.kind === 'court') {
      const Co = info.court;
      const hw = (Co.y1 - Co.y0) / 2;
      out.push({ a: v(Co.x0, 0, hw + 2.4), b: v(Co.x1, 0, hw + 2.4), text: `${Math.round((Co.x1 - Co.x0) / c)} cubits`, kind: 'model' });
      out.push({ a: v(Co.x1 + 2.4, 0, -hw), b: v(Co.x1 + 2.4, 0, hw), text: `${Math.round((Co.y1 - Co.y0) / c)} cubits`, kind: 'model' });
    } else if (sel.kind === 'building' || sel.kind === 'palace') {
      const ids = sel.kind === 'building' ? [String(sel.n)] : ['1', '2', '3'];
      for (const id of ids) {
        const B = info.palace[id];
        const z = Math.max(B.a[2], B.b[2]) + 1.6;
        const pub = id !== '3';
        out.push({ a: v(B.a[0], 0, z), b: v(B.b[0], 0, z), text: cub(Math.round(B.length / c)), kind: pub ? published : 'model' });
        if (sel.kind === 'building') {
          const x = B.b[0] + 1.6;
          out.push({ a: v(x, 0, Math.min(B.a[2], B.b[2])), b: v(x, 0, Math.max(B.a[2], B.b[2])), text: cub(Math.round(B.width / c)), kind: pub ? published : 'model' });
          out.push({ a: v(B.a[0] - 1.6, 0, Math.max(B.a[2], B.b[2])), b: v(B.a[0] - 1.6, B.h, Math.max(B.a[2], B.b[2])), text: cub(Math.round(B.h / c)), kind: id === '1' ? published : 'model' });
        }
      }
    } else if (sel.kind === 'complex') {
      const Co = info.court;
      out.push({ a: v(H.x0, 0, H.hy + 9 * c + 3), b: v(H.x1, 0, H.hy + 9 * c + 3), text: cub(60), kind: published });
      out.push({ a: v(Co.x0, 0, -((Co.y1 - Co.y0) / 2 + 3)), b: v(Co.x1, 0, -((Co.y1 - Co.y0) / 2 + 3)), text: `${Math.round((Co.x1 - Co.x0) / c)} cubits`, kind: 'model' });   // the court's length on the north side, the house's on the south, so the two labels do not meet
    } else if (sel.kind === 'item') {
      const D = info.debir;
      if (sel.n === 1) {
        out.push({ a: v(D.x0, 0, D.size / 2 + 0.6), b: v(D.x1, 0, D.size / 2 + 0.6), text: cub(20), kind: published });
        out.push({ a: v(D.x0 - 0.7, 0, D.size / 2), b: v(D.x0 - 0.7, D.h, D.size / 2), text: cub(20), kind: published });
      } else if (sel.n === 2) {
        const Ch = info.cherubim;
        out.push({ a: v(Ch.c[0] + 1.2, 0, Ch.y + 0.6), b: v(Ch.c[0] + 1.2, Ch.h, Ch.y + 0.6), text: cub(10), kind: published });
        out.push({ a: v(Ch.c[0] + 1.6, Ch.h * 0.98, 0), b: v(Ch.c[0] + 1.6, Ch.h * 0.98, Ch.y * 2), text: cub(10), kind: published });
      } else if (sel.n === 3) {
        const A = info.ark, x = A.c[0], z = A.c[2];
        out.push({ a: v(x - A.l / 2, 0, z + A.w / 2 + 0.5), b: v(x + A.l / 2, 0, z + A.w / 2 + 0.5), text: '2.5 cubits', kind: published });
        out.push({ a: v(x - A.l / 2 - 0.4, 0, z + A.w / 2), b: v(x - A.l / 2 - 0.4, A.h, z + A.w / 2), text: '1.5 cubits', kind: published });
      } else if (sel.n === 4) {
        const I = info.incense, x = I.c[0], z = I.c[2];
        out.push({ a: v(x - I.s / 2 - 0.4, 0, z + I.s / 2), b: v(x - I.s / 2 - 0.4, I.h, z + I.s / 2), text: cub(3), kind: 'model' });
        out.push({ a: v(x - I.s / 2, 0, z + I.s / 2 + 0.4), b: v(x + I.s / 2, 0, z + I.s / 2 + 0.4), text: cub(2), kind: 'model' });
      } else {
        const L = info.lamps;
        out.push({ a: v(L.xs[0] - 0.6, 0, L.y), b: v(L.xs[0] - 0.6, L.h, L.y), text: cub(4), kind: 'model' });
      }
    }
    return out;
  },
};
