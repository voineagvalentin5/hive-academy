// The Hive Academy HUD: the HIVE Academy HUD design (the Blender scene
// tools/academy-hud/hud_build.py draws), exported for the web by
// tools/academy-hud/export_hud.py into hive_academy_hud.glb.
//
// The design is a flat composition, 1672 x 941 mockup pixels (100 to a
// design unit). Here it is made of pieces in the room around you:
//
//  * Every piece floats at its own distance (the title crown far off, the
//    menu and quest panels at about 1.5 m, the subject bar nearer, the globe
//    and compass nearest). Each point keeps its direction from your head, so
//    from where you stand the composition is the design's, and everywhere else
//    the pieces slide against each other: parallax, and a different image in
//    each eye.
//  * Each piece is a stack: shadows behind, a glass slab, details and rims on
//    it, icons and lettering floating clear in front.
//  * The HUD stays where it is in the room. Lean in, step aside, walk round:
//    it comes after you only when you have walked away from it, and it turns
//    lazily to face you.
//  * What you point at comes toward you: a menu row, a subject, a button.
//  * The globe is a real ball on a pad with an orbit and a travelling spark
//    (globe3d.js).
//
// The parts the HUD changes are tagged per vertex in the model, so one
// uniform array shows, hides, recolours, brightens or lifts them: the chosen
// menu row, the chosen subject, quest ticks, notice dots, hover rims.
//
// Text is set live, on the design's own baselines and at its sizes, in open
// fonts like the design's. The pointer is tested against the design's own
// shapes, on each piece's own surface.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FONT, fitText } from './ui.js';
import { createGlobe3d } from './globe3d.js';
import { lin, mixSrgb, MAP_GLSL, FRAG_END, depthOf } from './hud-common.js';

export const HUD_SIZES = { compact: 0.094, standard: 0.106, large: 0.12 }; // radians per design unit
// Drawing order: the HUD's pieces, then the centre stage and its 3D objects.
// All of it is "transparent", so it draws after anything on your real room
// in passthrough (the Hive Sense honeycomb can't paint over it).
export const LAYER = { hud: 1000, stage: 5000, stageObject: 5010, reticle: 5100 };
// The six subjects of the design's bar, left to right.
export const BAR_SUBJECTS = ['history', 'scripture', 'science', 'mathematics', 'languages', 'creation'];

// Metres from your eyes to each piece's glass. Higher things are farther,
// like the far wall of a bowl opening toward you; what you reach for is
// nearer. Sizes follow: a nearer piece is smaller, so it looks as designed.
export const PIECE_DISTANCE = {
  title: 1.95, visor: 1.9, brand: 1.64, profile: 1.6, halo: 1.56, reticle: 1.5,
  menu: 1.46, quest: 1.46, 'pad-notify': 1.42, 'pad-mail': 1.42, shells: 1.34,
  subjects: 1.32, compass: 1.24, badge: 1.2, globe: 1.18,
};
// How far a piece comes toward you when you point at it, in metres.
const PIECE_POP = { brand: 0.02, title: 0.015, profile: 0.02, 'pad-notify': 0.035, 'pad-mail': 0.035, badge: 0.035, compass: 0.03, globe: 0.03 };

// The clear view: a place seen with nothing in the way. Every piece fades away except the few that stay, which are the way back:
// the hex below you (point at it to bring the rest back) and the compass.
export const CLEAR_KEEPS = ['badge', 'compass'];

const REF = 1.6; // the distance the design's own scale (HUD_SIZES) is given at
const DROP = 0.09; // metres below eye level the design's middle (the reticle) sits, at REF
const STAGE_DISTANCE = 1.36; // the centre stage floats in front of the HUD
const FOLLOW_ANGLE = THREE.MathUtils.degToRad(58);
const FOLLOW_DELAY = 0.7; // seconds looking away before the HUD turns to you
const FOLLOW_DISTANCE = 0.55; // metres you may move before the HUD comes after you
const PPU = 3; // text canvas pixels per mockup pixel

const _v = new THREE.Vector3();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function yawOf(quaternion) {
  _e.setFromQuaternion(quaternion, 'YXZ');
  return _e.y;
}

function inside(poly, x, y) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

// A straight stroke in the design's style (its stroke()): a line with soft
// edges and a gold glow, fading in and out at the ends. Mockup pixels in.
function strokeArrays([a, b], width, colour, alpha, { glow = null, taper = 0, samples = 40, z = 0.6 }) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const d = [(b[0] - a[0]) / (len || 1), (b[1] - a[1]) / (len || 1)];
  const n = [-d[1], d[0]];
  const pts = [];
  for (let i = 0; i < samples; i++) {
    const t = i / (samples - 1);
    pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, t * len]);
  }
  const fade = (s) => {
    if (taper <= 0) return 1;
    const t = Math.min(1, Math.max(0, Math.min(s / taper, (len - s) / taper)));
    return t * t * (3 - 2 * t);
  };
  const pos = [], col = [], idx = [];
  function ribbon(rows, zz) {
    const base = pos.length / 3;
    for (const [off, paint] of rows) {
      for (const [x, y, s] of pts) {
        const o = off(s);
        pos.push(x + n[0] * o, y + n[1] * o, zz);
        col.push(...paint(s));
      }
    }
    for (let r = 0; r < rows.length - 1; r++) {
      for (let i = 0; i < samples - 1; i++) {
        const p = base + r * samples + i, q = base + (r + 1) * samples + i;
        idx.push(p, p + 1, q + 1, p, q + 1, q);
      }
    }
  }
  if (glow) {
    const g = glow[0] * 0.8, ga = glow[1] * 0.78;
    const gc = mixSrgb(colour, '#F0A530', 0.45);
    const c = (k) => (s) => lin(gc, ga * k * fade(s) * Math.min(1, alpha * 1.15));
    ribbon([[() => -g, c(0)], [() => -g * 0.5, c(0.22)], [() => -g * 0.18, c(0.75)], [() => 0, c(1)],
      [() => g * 0.18, c(0.75)], [() => g * 0.5, c(0.22)], [() => g, c(0)]], z - 0.0004);
  }
  const half = (s) => width * 0.5 * (0.35 + 0.65 * fade(s));
  const c = (k) => (s) => lin(colour, alpha * fade(s) * k);
  ribbon([[(s) => -half(s) - 0.55, c(0)], [(s) => -half(s) + 0.2, c(1)], [(s) => half(s) - 0.2, c(1)], [(s) => half(s) + 0.55, c(0)]], z);
  return { pos, col, idx };
}

export async function createHud({ url, onSubject = () => {} }) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const layout = gltf.userData;
  const { W, H, S } = layout.design;
  const PARTS = layout.parts;
  const part = Object.fromEntries(PARTS.map((name, i) => [name, i]));
  const unit = ([x, y]) => [(x - W / 2) * S, (H / 2 - y) * S]; // mockup pixels to design units

  // --- uniforms every HUD material shares ---------------------------------------
  const CENTER_Y = unit([layout.reticle.cx, layout.reticle.cy])[1];
  const U = {
    uK: { value: HUD_SIZES.standard },
    uRef: { value: REF },
    uCurved: { value: 1 },
    uCenterY: { value: CENTER_Y },
    uDrop: { value: DROP },
    uAlphaGamma: { value: 0.6 },
  };
  // What is particular to a piece: how far away it is, and how far it has come to you.
  const pieceUniforms = {};
  const clear = { on: false, keep: new Set(CLEAR_KEEPS) }; // see CLEAR_KEEPS: the clear view, and what stays in it
  const pu = (piece) => (pieceUniforms[piece] ??= { uDist: { value: PIECE_DISTANCE[piece] ?? 1.5 }, uPop: { value: 0 }, uFade: { value: 1 } });
  // One tint per part (rgb multiplier, alpha multiplier) and one lift (in
  // design units, toward you), eased to their targets.
  const tints = PARTS.map(() => new THREE.Vector4(1, 1, 1, 1));
  const tintTarget = PARTS.map(() => new THREE.Vector4(1, 1, 1, 1));
  const pops = new Float32Array(PARTS.length);
  const popTarget = new Float32Array(PARTS.length);
  const uParts = { value: tints };
  const uPartPop = { value: pops };

  const common = { transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true };
  function vcMaterial(piece) {
    return new THREE.ShaderMaterial({
      ...common,
      vertexColors: true,
      uniforms: { ...U, ...pu(piece), uParts, uPartPop, uDesign: { value: new THREE.Matrix3() }, uOpacity: { value: 1 } },
      vertexShader: /* glsl */`${MAP_GLSL}
        attribute float part;
        uniform vec4 uParts[${PARTS.length}];
        uniform float uPartPop[${PARTS.length}];
        uniform mat3 uDesign;
        varying vec4 vColor;
        void main() {
          int pi = int(part + 0.5);
          vec4 tint = uParts[pi];
          // A hidden part (a highlight not in use) is moved out of view, so
          // it costs no drawing at all.
          if (tint.a <= 0.001) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          vColor = color * tint;
          vec3 p = position;
          p.xy = (uDesign * vec3(p.xy, 1.0)).xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(hudMap(p, uPartPop[pi]), 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform float uAlphaGamma;
        uniform float uFade;
        uniform float uOpacity;
        varying vec4 vColor;
        void main() {
          vec3 rgb = vColor.rgb;
          float alpha = vColor.a * uOpacity;
        ${FRAG_END}`,
    });
  }
  // Text and the logo: a picture, tinted per vertex (text is white coverage),
  // each quad liftable by its own `pop`.
  function mapMaterial(map, piece, { coverage = true } = {}) {
    return new THREE.ShaderMaterial({
      ...common,
      uniforms: { ...U, ...pu(piece), map: { value: map }, uOpacity: { value: 1 } },
      vertexShader: /* glsl */`${MAP_GLSL}
        attribute vec4 tint;
        attribute float pop;
        varying vec2 vUv;
        varying vec4 vTint;
        void main() {
          vUv = uv;
          vTint = tint;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(hudMap(position, pop), 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D map;
        uniform float uAlphaGamma;
        uniform float uFade;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec4 vTint;
        void main() {
          vec4 t = texture2D(map, vUv);
          vec3 rgb = ${coverage ? 'vTint.rgb' : 't.rgb * vTint.rgb'};
          float alpha = t.a * vTint.a * uOpacity;
        ${FRAG_END}`,
    });
  }

  // --- the design's layers, a piece at a time -----------------------------------------------
  const root = new THREE.Group();
  root.name = 'academy-hud';
  const layers = new THREE.Group();
  root.add(layers);
  const nodes = gltf.scene.children.filter((o) => o.userData.seq !== undefined);
  // Far pieces draw first, so a nearer piece is in front of one behind it.
  const pieceNames = [...new Set([...nodes.map((o) => o.userData.piece), 'globe'])].sort((a, b) => (PIECE_DISTANCE[b] ?? 1.5) - (PIECE_DISTANCE[a] ?? 1.5) || a.localeCompare(b));
  const rank = new Map(pieceNames.map((p, i) => [p, i]));
  const orderOf = (piece, seq) => LAYER.hud + rank.get(piece) * 30 + seq;
  const staticMaterials = {};
  const staticMaterial = (piece) => (staticMaterials[piece] ??= vcMaterial(piece));
  const slot = {};
  const meshes = {};
  for (const o of nodes) {
    const { piece, seq, dynamic } = o.userData;
    const order = orderOf(piece, seq);
    if (o.userData.slot) { slot[o.userData.slot] = order; continue; }
    const geometry = o.geometry;
    geometry.setAttribute('part', geometry.getAttribute('_part'));
    geometry.deleteAttribute('_part');
    const mesh = new THREE.Mesh(geometry, dynamic ? vcMaterial(piece) : staticMaterial(piece));
    mesh.name = o.userData.name ?? o.name;
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    layers.add(mesh);
    if (dynamic) meshes[dynamic] = mesh;
  }
  const land = gltf.scene.children.find((o) => o.userData.dots);

  function vcMesh(pos, col, idx, order, piece) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    g.setAttribute('part', new THREE.Uint8BufferAttribute(new Uint8Array(pos.length / 3), 1));
    g.setIndex(idx);
    const mesh = new THREE.Mesh(g, staticMaterial(piece));
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    layers.add(mesh);
    return mesh;
  }

  // --- text ----------------------------------------------------------------------------
  // Every line of the design, set on its own baseline (letters upright on a
  // sloping baseline, as the design does it), one canvas per piece.
  const LIVE = {
    Title_Text_DiscoveryHub: { align: 'center', max: 470 },
    Profile_Text_Explorer: { max: 110 },
    Profile_Text_Level: { max: 96 },
    Profile_Text_XP: { align: 'right', max: 150 },
    Quest_Text_Header: { max: 280 },
    Quest_Text_Title: { max: 318 },
    Quest_Text_Subtitle: { max: 330 },
    Quest_Text_Task1: { max: 292 },
    Quest_Text_Task2: { max: 292 },
    Quest_Text_Task3: { max: 292 },
  };
  const FAMILY = {
    sans: (w = 400) => `${w} %px ${FONT.sans}`,
    title: () => `500 %px ${FONT.title}`,
    serif: () => `400 %px ${FONT.serif}`,
    italic: () => `italic 400 %px ${FONT.serif}`,
    math: () => `400 %px ${FONT.glyphs}`,
    cjk: () => `400 %px ${FONT.glyphs}`,
  };
  const measure = document.createElement('canvas').getContext('2d');
  const ratios = new Map();
  // Font size per cap height: the design sizes a line by the height of a
  // reference letter (H, or x for π, or 口 for 文).
  function ratio(font, ref) {
    const key = `${font}|${ref}`;
    if (!ratios.has(key)) {
      measure.font = FAMILY[font]().replace('%', 100);
      const m = measure.measureText(ref === '口' ? '文' : ref);
      const h = (m.actualBoundingBoxAscent + (ref === 'x' ? 0 : m.actualBoundingBoxDescent)) / 100;
      ratios.set(key, h > 0.2 ? h * (ref === '口' ? 0.92 : 1) : 0.7);
    }
    return ratios.get(key);
  }
  const groupOfText = (name) => ({ Brand: 'brand', Title: 'title', Profile: 'profile', Menu: 'menu', Quest: 'quest', Subjects: 'subjects', Compass: 'compass' }[name.split('_')[0]]);

  const texts = {};
  const atlases = {};
  for (const spec of layout.texts) {
    const group = groupOfText(spec.name);
    const live = LIVE[spec.name] ?? null;
    const [x0, y0] = spec.p0, [x1, y1] = spec.p1;
    const slope = x1 !== x0 ? (y1 - y0) / (x1 - x0) : 0;
    const asc = spec.cap * 1.6, desc = spec.cap * 0.62, pad = spec.cap * 0.5 + 2;
    let left = x0 - pad, right = x1 + pad;
    if (live?.align === 'center') { const mid = (x0 + x1) / 2; left = mid - live.max / 2 - pad; right = mid + live.max / 2 + pad; }
    else if (live?.align === 'right') left = x1 - live.max - pad;
    else if (live) right = x0 + live.max + pad;
    if (!spec.fit) right = Math.max(right, x0 + spec.cap * 3);
    const t = {
      spec, live, group, left, right, slope, asc, desc,
      w: Math.ceil((right - left) * PPU), h: Math.ceil((asc + desc) * PPU),
      body: spec.body, colour: spec.colour, ls: null,
    };
    texts[spec.name] = t;
    (atlases[group] ??= { items: [] }).items.push(t);
  }
  // Shelf-pack each piece's lines into one canvas.
  for (const [group, atlas] of Object.entries(atlases)) {
    const width = 2048;
    let x = 0, y = 0, row = 0;
    for (const t of [...atlas.items].sort((a, b) => b.h - a.h)) {
      if (x + t.w > width) { x = 0; y += row + 2; row = 0; }
      t.ax = x;
      t.ay = y;
      x += t.w + 2;
      row = Math.max(row, t.h);
    }
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = Math.max(4, y + row);
    atlas.canvas = canvas;
    atlas.ctx = canvas.getContext('2d');
    atlas.texture = new THREE.CanvasTexture(canvas);
    atlas.texture.colorSpace = THREE.SRGBColorSpace;
    atlas.texture.anisotropy = 4;
    const n = atlas.items.length;
    const pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), tint = new Float32Array(n * 16), pop = new Float32Array(n * 4);
    const idx = [];
    atlas.items.forEach((t, i) => {
      t.index = i;
      const base = (xx) => t.spec.p0[1] + t.slope * (xx - t.spec.p0[0]);
      t.corners = [[t.left, base(t.left) - t.asc], [t.right, base(t.right) - t.asc], [t.right, base(t.right) + t.desc], [t.left, base(t.left) + t.desc]];
      t.corners.forEach((c, k) => { const [u, v] = unit(c); pos.set([u, v, t.spec.z], i * 12 + k * 3); });
      const u0 = t.ax / width, u1 = (t.ax + t.w) / width, v0 = 1 - t.ay / canvas.height, v1 = 1 - (t.ay + t.h) / canvas.height;
      uv.set([u0, v0, u1, v0, u1, v1, u0, v1], i * 8);
      idx.push(i * 4, i * 4 + 3, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 1);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('tint', new THREE.BufferAttribute(tint, 4));
    g.setAttribute('pop', new THREE.BufferAttribute(pop, 1));
    g.setIndex(idx);
    const mesh = new THREE.Mesh(g, mapMaterial(atlas.texture, group));
    mesh.name = `text-${group}`;
    mesh.renderOrder = slot[`text-${group}`] ?? orderOf(group, 20);
    mesh.frustumCulled = false;
    layers.add(mesh);
    atlas.mesh = mesh;
  }
  function tintText(name, colour, alpha = 1) {
    const t = texts[name];
    if (!t) return;
    const attr = atlases[t.group].mesh.geometry.getAttribute('tint');
    const c = lin(colour, alpha);
    for (let k = 0; k < 4; k++) attr.setXYZW(t.index * 4 + k, ...c);
    attr.needsUpdate = true;
  }
  // A line's lift toward you (design units), eased in update().
  const textPop = new Map();
  const textPopTarget = new Map();
  const popText = (name, v) => { if (texts[name]) textPopTarget.set(name, v); };
  function drawText(name, body = texts[name]?.body) {
    const t = texts[name];
    if (!t) return;
    const { spec, live } = t;
    const atlas = atlases[t.group];
    const ctx = atlas.ctx;
    t.body = body;
    ctx.save();
    ctx.clearRect(t.ax, t.ay, t.w, t.h);
    ctx.beginPath();
    ctx.rect(t.ax, t.ay, t.w, t.h);
    ctx.clip();
    const fontPx = (spec.cap / ratio(spec.font, spec.ref)) * PPU;
    const weight = spec.font === 'sans' && spec.cap < 14 ? 500 : 400;
    ctx.font = (spec.font === 'sans' ? FAMILY.sans(weight) : FAMILY[spec.font]()).replace('%', fontPx.toFixed(2));
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'alphabetic';
    const span = (spec.p1[0] - spec.p0[0]) * PPU; // the design's line, across
    const chars = [...body].length;
    // Letter spacing as the design's: what spreads its own wording across
    // its line. Live wording keeps that spacing and may run shorter.
    if (t.ls === null) {
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      const natural = ctx.measureText(spec.body).width;
      const n = [...spec.body].length;
      t.ls = spec.fit && n > 1 && 'letterSpacing' in ctx ? Math.max(-0.08 * fontPx, Math.min(0.9 * fontPx, (span - natural) / (n - 1))) : 0;
    }
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${t.ls}px`;
    const measured = (str) => Math.max(1, ctx.measureText(str).width - ([...str].length > 1 ? t.ls : 0));
    let text = body;
    let width = measured(text);
    let sx = 1, scale = 1;
    if (!live && spec.fit && chars > 1) sx = span / width; // a fixed line spans its design exactly
    const room = live ? live.max * PPU : Infinity;
    if (width > room) {
      // Too long for its place: a little narrower, then a little smaller,
      // then cut short. Never squeezed past easy reading.
      sx = Math.max(0.9, room / width);
      scale = Math.max(0.8, room / (width * sx));
      if (width * sx * scale > room) {
        text = fitText(ctx, body, room / (sx * scale));
        width = measured(text);
      }
    }
    const shown = width * sx * scale;
    let x = t.ax + (spec.p0[0] - t.left) * PPU;
    if (live?.align === 'center') x = t.ax + t.w / 2 - shown / 2;
    else if (live?.align === 'right') x = t.ax + (spec.p1[0] - t.left) * PPU - shown;
    ctx.translate(x, t.ay + t.asc * PPU);
    ctx.scale(sx * scale, scale);
    ctx.fillText(text, 0, 0);
    ctx.restore();
    atlas.texture.needsUpdate = true;
  }
  for (const [name, t] of Object.entries(texts)) {
    tintText(name, t.colour);
    drawText(name);
  }

  // Compass letters ride the rose, upright: their quads move as it turns.
  const compassC = unit([layout.compass.cx, layout.compass.cy]);
  const letters = Object.values(texts).filter((t) => t.group === 'compass').map((t) => {
    const box = t.corners.map(unit);
    const cx = (box[0][0] + box[2][0]) / 2, cy = (box[0][1] + box[2][1]) / 2;
    // Turn about the middle of the letter's ink, not of its (wider) quad.
    const ink = unit([t.spec.p0[0] + t.spec.cap * 0.38, t.spec.p0[1] - t.spec.cap / 2]);
    return { t, box: box.map(([x, y]) => [x - cx, y - cy]), offset: [cx - ink[0], cy - ink[1]], at: [ink[0] - compassC[0], ink[1] - compassC[1]] };
  });
  function placeLetters(angle) {
    if (!letters.length) return;
    const attr = atlases.compass.mesh.geometry.getAttribute('position');
    const c = Math.cos(angle), s = Math.sin(angle);
    for (const L of letters) {
      const x = compassC[0] + L.at[0] * c - L.at[1] * s + L.offset[0];
      const y = compassC[1] + L.at[0] * s + L.at[1] * c + L.offset[1];
      L.box.forEach(([bx, by], k) => attr.setXY(L.t.index * 4 + k, x + bx, y + by));
    }
    attr.needsUpdate = true;
  }

  // --- the logo, as supplied ------------------------------------------------------------
  {
    const tex = await new THREE.TextureLoader().loadAsync(new URL(layout.logo.file, url).href);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const { left, top, width, height } = layout.logo;
    const corners = [[left, top], [left + width, top], [left + width, top + height], [left, top + height]].map(unit);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(corners.flatMap(([x, y]) => [x, y, 0.62]), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
    g.setAttribute('tint', new THREE.Float32BufferAttribute(new Array(16).fill(1), 4));
    g.setAttribute('pop', new THREE.Float32BufferAttribute(new Array(4).fill(0), 1));
    g.setIndex([0, 3, 2, 0, 2, 1]);
    const mesh = new THREE.Mesh(g, mapMaterial(tex, 'brand', { coverage: false }));
    mesh.name = 'logo';
    mesh.renderOrder = slot.logo ?? orderOf('brand', 10);
    mesh.frustumCulled = false;
    layers.add(mesh);
  }

  // --- the XP bar's fill and its glint ----------------------------------------------------
  const xpBar = (() => {
    const { track, fill } = layout.profile;
    const S0 = [track.x0, track.y0];
    const L = Math.hypot(track.x1 - track.x0, track.y1 - track.y0);
    const d = [(track.x1 - track.x0) / L, (track.y1 - track.y0) / L];
    const n = [-d[1], d[0]];
    const h = fill.h;
    const reach = L + h / 2 - (track.h - fill.h) / 2; // the fill's far cap stays inside the track's
    let mesh = null, glint = null;
    function outline(end) {
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const t = (Math.PI * i) / 9;
        pts.push([S0[0] + n[0] * (h / 2) * Math.cos(t) - d[0] * (h / 2) * Math.sin(t), S0[1] + n[1] * (h / 2) * Math.cos(t) - d[1] * (h / 2) * Math.sin(t)]);
      }
      for (let i = 0; i < 10; i++) {
        const t = (Math.PI * i) / 9;
        pts.push([end[0] - n[0] * (h / 2) * Math.cos(t) + d[0] * (h / 2) * Math.sin(t), end[1] - n[1] * (h / 2) * Math.cos(t) + d[1] * (h / 2) * Math.sin(t)]);
      }
      return pts;
    }
    function set(f) {
      if (mesh) { layers.remove(mesh); mesh.geometry.dispose(); mesh = null; }
      if (glint) { layers.remove(glint); glint.geometry.dispose(); glint = null; }
      if (f <= 0.004) return;
      const len = h + Math.min(1, f) * (reach - h); // from the start cap's back to the end cap's front
      const end = [S0[0] + d[0] * (len - h), S0[1] + d[1] * (len - h)];
      const pts = outline(end);
      const pos = [], col = [], idx = [];
      for (const p of pts) {
        pos.push(...unit(p), 0.62);
        col.push(...lin(mixSrgb('#C58C32', '#FFE6A2', (p[0] - track.x0) / 180), 1));
      }
      for (let i = 1; i < pts.length - 1; i++) idx.push(0, i, i + 1);
      const order = slot.xp ?? orderOf('profile', 15);
      mesh = vcMesh(pos, col, idx, order, 'profile');
      if (len > 16) {
        const s = strokeArrays([[S0[0] + d[0] * 3, S0[1] + d[1] * 3], [end[0] - d[0] * 2, end[1] - d[1] * 2]], 1.0, '#FFE9B0', 0.7, { glow: [9, 0.28], taper: 10, z: 0.63 });
        const p2 = [];
        for (let i = 0; i < s.pos.length; i += 3) p2.push(...unit([s.pos[i], s.pos[i + 1]]), s.pos[i + 2]);
        glint = vcMesh(p2, s.col, s.idx, order + 0.5, 'profile');
      }
    }
    return { set };
  })();
  const xp = { shown: 0, target: 0 };

  // --- the globe: a ball in the room -----------------------------------------------------------
  const G = layout.globe;
  const globe = { lon: G.lon0, target: G.lon0, idle: true, location: null };
  const globe3d = createGlobe3d({ layout: G, land, uniforms: U, fade: pu('globe').uFade, order: (seq) => orderOf('globe', seq) });
  layers.add(globe3d.group);
  const unitOf = (lat, lon) => {
    const p = THREE.MathUtils.degToRad(lat), l = THREE.MathUtils.degToRad(lon);
    return [Math.cos(p) * Math.sin(l), Math.sin(p), Math.cos(p) * Math.cos(l)];
  };

  // --- the compass rose ---------------------------------------------------------------------
  const compass = { heading: 0, angle: 0 };
  const rose = meshes['compass-rose'];
  function turnRose(angle) {
    if (rose) {
      const [cx, cy] = compassC, c = Math.cos(angle), s = Math.sin(angle);
      rose.material.uniforms.uDesign.value.set(c, -s, cx - c * cx + s * cy, s, c, cy - s * cx - c * cy, 0, 0, 1);
    }
    placeLetters(angle);
  }
  turnRose(0);

  // --- the reticle: part of the design, at its centre ------------------------------------------
  const reticle = meshes.reticle ?? null;

  // --- parts: what is shown, hidden, recoloured, lit or lifted -----------------------------------
  const set4 = (name, r, g, b, a, pop = 0) => {
    const i = part[name];
    if (i === undefined) return;
    tintTarget[i].set(r, g, b, a);
    popTarget[i] = pop;
  };
  // The cream of the chosen row's icon, as a multiplier of the icon gold (linear light).
  const CREAM_ON_GOLD = [1.18, 1.71, 4.6];
  const rowText = (label) => `Menu_Text_${label.split(' ').map((w) => w[0] + w.slice(1).toLowerCase()).join('')}`;
  const SUBJECT_TEXT = ['History', 'Scripture', 'Science', 'Mathematics', 'Languages', 'CreationAndLife'].map((l) => `Subjects_Text_${l}`);
  const ICON_TEXT = { 3: 'Subjects_Icon_Pi', 4: ['Subjects_Icon_LatinA', 'Subjects_Icon_Character'] };
  const nav = { index: 0, hover: -1 };
  const bar = { index: -1, hover: -1, id: null };
  let hoveredKind = null;
  const pieceTarget = {};
  function applyParts() {
    const rows = layout.menu.rows;
    rows.forEach((row, k) => {
      const chosen = k === nav.index, hover = k === nav.hover;
      set4(`menu-sel-${k}`, 1, 1, 1, chosen ? 1 : hover ? 0.38 : 0, chosen ? 0.05 : hover ? 0.12 : 0);
      // The design draws HUB's icon cream (chosen) and the rest gold.
      const [r, g, b] = k === 0 ? (chosen ? [1, 1, 1] : CREAM_ON_GOLD.map((v) => 1 / v)) : (chosen ? CREAM_ON_GOLD : [1, 1, 1]);
      set4(`menu-icon-${k}`, r, g, b, 1, chosen ? 0.09 : hover ? 0.2 : 0);
      tintText(rowText(row.label), chosen ? '#FFF6DC' : '#EFEBE0');
      popText(rowText(row.label), chosen ? 0.09 : hover ? 0.2 : 0);
    });
    // No separators against the chosen row: its highlight's rim is its edge.
    for (let j = 0; j < rows.length - 1; j++) set4(`menu-rule-${j}`, 1, 1, 1, j === nav.index - 1 || j === nav.index ? 0 : 1);
    BAR_SUBJECTS.forEach((id, i) => {
      const lit = i === bar.index, hover = i === bar.hover;
      const lift = lit ? 0.07 : hover ? 0.16 : 0;
      set4(`subject-sel-${i}`, 1, 1, 1, lit ? 1 : hover ? 0.42 : 0, lit ? 0.05 : hover ? 0.12 : 0);
      set4(`subject-icon-${i}`, lit ? 1.12 : 1, lit ? 1.25 : 1, lit ? 1.9 : 1, 1, lift);
      tintText(SUBJECT_TEXT[i], lit ? '#FFE9B8' : '#EFEBE0');
      popText(SUBJECT_TEXT[i], lift);
      for (const name of [ICON_TEXT[i]].flat().filter(Boolean)) {
        tintText(name, lit ? '#FFF0C6' : '#EDBD62');
        popText(name, lift);
      }
    });
    const questHover = hoveredKind === 'quest-button';
    popText('Quest_Text_Button', questHover ? 0.16 : 0);
    for (const kind of ['brand', 'title', 'profile', 'notices', 'inbox', 'quest-button', 'quest', 'badge', 'globe', 'compass']) {
      const on = hoveredKind === kind;
      set4(`hover-${kind}`, on ? 1.55 : 1, on ? 1.45 : 1, on ? 1.3 : 1, on ? 1.5 : 1, kind === 'quest-button' && on ? 0.12 : 0);
    }
  }
  const dots = { notices: 0, inbox: 0 };

  // --- where the pointer can land, in mockup pixels, on its own piece -----------------------------
  const regions = [];
  const byPiece = new Map();
  function region(hit, piece, [test, centre]) {
    const proxy = new THREE.Object3D();
    proxy.name = `hud-${hit.kind}`;
    proxy.userData.hit = hit;
    const r = { proxy, test, centre, piece };
    regions.push(r);
    if (!byPiece.has(piece)) byPiece.set(piece, []);
    byPiece.get(piece).push(r);
  }
  const poly = (points) => [(x, y) => inside(points, x, y), points.reduce((a, [x, y]) => [a[0] + x / points.length, a[1] + y / points.length], [0, 0])];
  const circle = (cx, cy, r) => [(x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r, [cx, cy]];
  const square = (cx, cy, r) => [(x, y) => Math.abs(x - cx) <= r && Math.abs(y - cy) <= r, [cx, cy]];
  const P = layout.profile;
  region({ kind: 'notices' }, 'pad-notify', square(P.pads.Notify.cx, P.pads.Notify.cy, 33));
  region({ kind: 'inbox' }, 'pad-mail', square(P.pads.Mail.cx, P.pads.Mail.cy, 33));
  region({ kind: 'profile' }, 'profile', poly(P.pill));
  region({ kind: 'brand' }, 'brand', poly(layout.brand.pill));
  region({ kind: 'title' }, 'title', poly(layout.title.glass));
  layout.menu.rows.forEach((row, index) => region({ kind: 'nav', index }, 'menu', poly(row.hit)));
  region({ kind: 'quest-action' }, 'quest', poly(layout.quest.button));
  region({ kind: 'quest' }, 'quest', poly(layout.quest.panel));
  const badge = layout.subjects.badge;
  const bc = badge.reduce((a, [x, y]) => [a[0] + x / badge.length, a[1] + y / badge.length], [0, 0]);
  region({ kind: 'subjects-badge' }, 'badge', poly(badge.map(([x, y]) => [bc[0] + (x - bc[0]) * 1.25, bc[1] + (y - bc[1]) * 1.25])));
  layout.subjects.cells.forEach((cell, index) => region({ kind: 'subject', slot: index, id: BAR_SUBJECTS[index] }, 'subjects', poly(cell.hit)));
  region({ kind: 'globe' }, 'globe', [() => false, [G.cx, G.cy]]); // a ball: found by its own test
  region({ kind: 'compass' }, 'compass', circle(layout.compass.cx, layout.compass.cy, layout.compass.r));
  const HOVER_KIND = { 'quest-action': 'quest-button', 'subjects-badge': 'badge' };
  const HOVER_PIECE = { brand: 'brand', title: 'title', profile: 'profile', notices: 'pad-notify', inbox: 'pad-mail', 'subjects-badge': 'badge', globe: 'globe', compass: 'compass' };

  // --- the centre stage ---------------------------------------------------------------------
  const stageAnchor = new THREE.Group();
  stageAnchor.name = 'academy-stage';
  root.add(stageAnchor);
  // In the gap between the title and the subject bar, and between the menu
  // and the quest panel.
  const titleBottom = Math.max(...layout.title.glass.map((p) => p[1]));
  const barTop = Math.min(...layout.subjects.face.map((p) => p[1]));
  const menuRight = Math.max(...layout.menu.panel.map((p) => p[0]));
  const questLeft = Math.min(...layout.quest.panel.map((p) => p[0]));
  const stageAt = unit([(menuRight + questLeft) / 2, (titleBottom + barTop) / 2]);

  // --- layout: size, curved or flat --------------------------------------------------------------
  let curved = true;
  // Where a design point (x, y in design units) is at radius r from the
  // head: the same mapping the shaders use.
  function mapPoint(r, x, y, out = new THREE.Vector3()) {
    const k = U.uK.value, s0 = REF * k, f = r / REF;
    const Y = ((y - CENTER_Y) * s0 - DROP) * f;
    if (curved) return out.set(Math.sin(x * k) * r, Y, -Math.cos(x * k) * r);
    return out.set(x * s0 * f, Y, -r);
  }
  const globeAt = unit([G.cx, G.cy]);
  const _right = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);
  const _toward = new THREE.Vector3();
  const _c = new THREE.Vector3();
  function placeGlobe() {
    const k = U.uK.value;
    const u = pu('globe');
    const r = u.uDist.value - u.uPop.value;
    mapPoint(r, globeAt[0], globeAt[1], _c);
    const th = curved ? globeAt[0] * k : 0;
    _right.set(Math.cos(th), 0, Math.sin(th));
    _toward.set(-Math.sin(th), 0, Math.cos(th));
    globe3d.place(_c, _right, _up, _toward, G.r * S * r * k);
  }
  function layoutAll() {
    const k = U.uK.value;
    U.uCurved.value = curved ? 1 : 0;
    mapPoint(STAGE_DISTANCE, stageAt[0], stageAt[1], stageAnchor.position);
    stageAnchor.rotation.set(0, curved ? -stageAt[0] * k : 0, 0);
    stageAnchor.scale.setScalar((k / HUD_SIZES.standard) * 0.93 * (STAGE_DISTANCE / 1.38));
    placeGlobe();
  }
  layoutAll();

  // --- following you ------------------------------------------------------------------------------
  const follow = { enabled: true, yaw: 0, target: 0, away: 0, catching: false, walking: false, settleY: false, ready: false };
  const headPos = new THREE.Vector3();
  const eye = new THREE.Vector3();
  let hovered = null;
  let time = 0;
  let stageOpen = false;
  const _inv = new THREE.Matrix4();
  const _o = new THREE.Vector3();
  const _d = new THREE.Vector3();

  // Where a ray meets the surface of a piece at radius r (root space), as design pixels.
  function onSurface(r) {
    const k = U.uK.value, s0 = REF * k;
    let t;
    if (curved) {
      const a = _d.x * _d.x + _d.z * _d.z, b = 2 * (_o.x * _d.x + _o.z * _d.z), c = _o.x * _o.x + _o.z * _o.z - r * r;
      const disc = b * b - 4 * a * c;
      if (a < 1e-9 || disc < 0) return null;
      t = (-b + Math.sqrt(disc)) / (2 * a);
    } else {
      if (_d.z > -1e-6) return null;
      t = (-r - _o.z) / _d.z;
    }
    if (!(t > 0)) return null;
    const x = _o.x + _d.x * t, y = _o.y + _d.y * t, z = _o.z + _d.z * t;
    const f = r / REF;
    const X = curved ? Math.atan2(x, -z) / k : x / (s0 * f);
    const Y = (y / f + DROP) / s0 + CENTER_Y;
    return { t, px: X / S + W / 2, py: H / 2 - Y / S, p: new THREE.Vector3(x, y, z) };
  }
  const glassDepth = depthOf(0.26); // design units: where the pointer meets a piece's glass

  const hud = {
    root,
    reticle: new THREE.Group(), // the reticle is part of the design's layers
    targets: [],
    stageAnchor,
    layout,
    get heading() { return compass.heading; },
    get centerSubject() { return bar.id; },
    get sizeFactor() { return U.uK.value / HUD_SIZES.standard; },
    get wheelBusy() { return false; },
    get hovered() { return hovered; },
    set stageOpen(on) { stageOpen = on; },
    // How far a named part (or text line) has lifted toward you now, in design units, for tools and tests.
    lift(name) { return part[name] !== undefined ? pops[part[name]] : (textPop.get(name) ?? 0); },
    // Each piece's distance now (metres), for tools and tests.
    pieces() { return Object.fromEntries(pieceNames.map((p) => [p, +(pu(p).uDist.value - pu(p).uPop.value).toFixed(3)])); },

    setSize(name) {
      U.uK.value = HUD_SIZES[name] ?? HUD_SIZES.standard;
      layoutAll();
    },
    setFollow(on) { follow.enabled = on; },
    // Curved round your head (headset) or flat as designed (a screen).
    setCurved(on) { curved = on; layoutAll(); },
    // The view angles the flat layout needs: half its width, and its top and
    // bottom (tangents, from eye level).
    get flatExtent() {
      const k = U.uK.value;
      return {
        half: (W / 2) * S * k * 1.01,
        top: ((H / 2) * S - CENTER_Y) * k - DROP / REF,
        bottom: (-(H / 2) * S - CENTER_Y) * k - DROP / REF,
      };
    },
    // Bring the HUD round to face you, and to where you stand.
    recenter() { follow.catching = true; follow.walking = true; follow.settleY = true; },
    // Passthrough: a bright room behind, so the glows are kept gentler.
    setPassthrough(on) { U.uAlphaGamma.value = on ? 0.75 : 0.6; },
    // The clear view: every piece but the few that stay (CLEAR_KEEPS, or `keep`) fades down so the place behind is what you see, and
    // the pointer passes through what has faded. The stage is not a piece: what is open on it stays.
    setClear(on, keep = CLEAR_KEEPS) { clear.on = Boolean(on); clear.keep = new Set(keep); },
    get clear() { return clear.on; },
    get pieces() { return [...pieceNames]; },
    // How much of a piece shows now (1 whole, 0 gone), for tests and tools.
    shown(piece) { return pu(piece).uFade.value; },
    // Snap straight to the next head pose (a new session).
    resetFollow() { follow.ready = false; follow.catching = false; follow.walking = false; follow.away = 0; },

    setNav(index) {
      nav.index = index;
      applyParts();
    },

    // The subject bar: the chosen subject is lit; step left or right.
    focusSubject(id) {
      bar.id = id;
      bar.index = BAR_SUBJECTS.indexOf(id);
      applyParts();
    },
    stepSubject(d) {
      const n = BAR_SUBJECTS.length;
      const i = bar.index < 0 ? (d > 0 ? -1 : n) : bar.index;
      const next = BAR_SUBJECTS[(((i + Math.sign(d)) % n) + n) % n];
      hud.focusSubject(next);
      onSubject(next);
    },
    rotateWheel(steps) { if (steps) hud.stepSubject(steps); },
    subjectAtSlot(slotIndex) { return BAR_SUBJECTS[slotIndex]; },

    setQuest(view) {
      const objectives = view?.objectives ?? [];
      drawText('Quest_Text_Header', !view ? 'ALL QUESTS COMPLETE' : view.status === 'done' ? 'QUEST COMPLETE' : 'CURRENT QUEST');
      drawText('Quest_Text_Title', view?.title ?? 'Your path is clear');
      drawText('Quest_Text_Subtitle', !view ? 'Choose a subject on the bar to keep learning.' : view.status === 'done' ? 'Complete. Choose your next quest.' : view.desc);
      for (let i = 0; i < 3; i++) {
        const o = objectives[i];
        const name = `Quest_Text_Task${i + 1}`;
        const progress = o && o.goal && !o.done ? `  ${o.value}/${o.goal}` : '';
        drawText(name, o ? o.text + progress : '');
        tintText(name, o?.done ? '#C9BFA9' : '#EFEBE0');
        set4(`quest-done-${i}`, 1, 1, 1, o?.done ? 1 : 0);
      }
    },
    setProfile({ rank: rankName, level, xp: points = null, to = null, fraction }) {
      drawText('Profile_Text_Explorer', rankName);
      drawText('Profile_Text_Level', `Lv. ${level}`);
      const fmt = (v) => Math.round(v).toLocaleString('en-US');
      drawText('Profile_Text_XP', points === null ? '' : to === null ? `${fmt(points)} XP` : `${fmt(points)} / ${fmt(to)} XP`);
      xp.target = THREE.MathUtils.clamp(fraction, 0, 1);
    },
    setBadges(alerts, mail) {
      dots.notices = alerts;
      dots.inbox = mail;
    },
    setLocation(place) {
      globe.location = place;
      drawText('Title_Text_DiscoveryHub', place ? `${place.name} · ${place.region}`.toUpperCase() : 'THE DISCOVERY HUB');
      if (!place) {
        globe3d.setPin(null);
        globe.idle = true;
        return;
      }
      globe3d.setPin(unitOf(place.lat, place.lon));
      globe.idle = false;
      // Turn the shortest way round to face it.
      globe.target = globe.lon + THREE.MathUtils.radToDeg(wrap(THREE.MathUtils.degToRad(place.lon - globe.lon)));
    },
    spinGlobe(radians) {
      globe.idle = false;
      globe.lon -= THREE.MathUtils.radToDeg(radians);
      globe.target = globe.lon;
    },
    // A 3D copy of the globe for the Atlas: the same continents as small
    // discs on a sphere, a dark core with a gold rim light, a graticule.
    // Spins about +Y; latLon puts 0° on +X and 90°E on -Z (at spin 0).
    cloneGlobe() {
      const group = new THREE.Group();
      const spin = new THREE.Group();
      group.add(spin);
      const radius = 1;
      const centre = land.geometry.getAttribute('position');
      const colour = land.geometry.getAttribute('color');
      const size = land.geometry.getAttribute('_size');
      const K = 6;
      const pos = [], col = [], idx = [];
      const n = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
      for (let i = 0; i < centre.count; i++) {
        // The data has x toward 90°E and z toward 0°.
        n.set(centre.getZ(i), centre.getY(i), -centre.getX(i));
        t1.crossVectors(up, n);
        if (t1.lengthSq() < 1e-6) t1.set(1, 0, 0);
        t1.normalize();
        t2.crossVectors(n, t1);
        const r = (size.getX(i) / G.r) * 1.05;
        const base = pos.length / 3;
        const c = [colour.getX(i), colour.getY(i), colour.getZ(i), colour.getW(i)];
        pos.push(n.x * 1.004, n.y * 1.004, n.z * 1.004);
        col.push(...c);
        for (let k = 0; k < K; k++) {
          const a = (k * Math.PI) / 3;
          _v.copy(n).multiplyScalar(1.004).addScaledVector(t1, Math.cos(a) * r).addScaledVector(t2, Math.sin(a) * r);
          pos.push(_v.x, _v.y, _v.z);
          col.push(...c);
        }
        for (let k = 0; k < K; k++) idx.push(base, base + 1 + k, base + 1 + ((k + 1) % K));
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
      g.setIndex(idx);
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(radius, 48, 32),
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: true,
          uniforms: { uEdge: { value: new THREE.Color('#E8B964') }, uBody: { value: new THREE.Color('#2b2d33') } },
          vertexShader: 'varying vec3 vN; varying vec3 vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
          fragmentShader: 'uniform vec3 uEdge; uniform vec3 uBody; varying vec3 vN; varying vec3 vV; void main() { float f = pow(1.0 - max(dot(normalize(vN), normalize(vV)), 0.0), 3.0); gl_FragColor = vec4(mix(uBody, uEdge, f), 0.85 + 0.15 * f); }',
        }),
      );
      group.add(core);
      spin.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })));
      const lines = [];
      const ll = (la, lo, rr = radius * 1.002) => {
        const p = THREE.MathUtils.degToRad(la), l = THREE.MathUtils.degToRad(lo);
        return [Math.cos(p) * Math.cos(l) * rr, Math.sin(p) * rr, -Math.cos(p) * Math.sin(l) * rr];
      };
      for (let lo = -180; lo < 180; lo += 15) for (let la = -87; la < 87; la += 3) lines.push(...ll(la, lo), ...ll(la + 3, lo));
      for (let la = -75; la <= 75; la += 15) for (let lo = -180; lo < 180; lo += 3) lines.push(...ll(la, lo), ...ll(la, lo + 3));
      spin.add(new THREE.LineSegments(
        new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)),
        new THREE.LineBasicMaterial({ color: new THREE.Color('#C9A86A'), transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false }),
      ));
      return { group, spin, radius, latLon: (lat, lon, r = radius) => new THREE.Vector3(...ll(lat, lon, r)) };
    },

    // The pointer, against the design's shapes on each piece's own surface
    // (and the globe as a ball). The nearest piece under the ray wins.
    pick(origin, direction) {
      root.updateMatrixWorld();
      _inv.copy(root.matrixWorld).invert();
      _o.copy(origin).applyMatrix4(_inv);
      _d.copy(direction).transformDirection(_inv);
      const k = U.uK.value;
      let best = null;
      for (const [piece, list] of byPiece) {
        if (pu(piece).uFade.value < 0.35) continue; // faded away in the clear view: it cannot be pressed
        if (piece === 'globe') {
          const t = globe3d.hit(_o, _d);
          if (t !== null && (!best || t < best.distance)) best = { object: list[0].proxy, distance: t, point: _o.clone().addScaledVector(_d, t).applyMatrix4(root.matrixWorld) };
          continue;
        }
        const u = pu(piece);
        const dist = u.uDist.value - u.uPop.value;
        const hit = onSurface(dist - glassDepth * dist * k);
        if (!hit || (best && hit.t >= best.distance)) continue;
        for (const r of list) {
          if (r.test(hit.px, hit.py)) {
            best = { object: r.proxy, distance: hit.t, point: hit.p.applyMatrix4(root.matrixWorld), px: hit.px, py: hit.py };
            break;
          }
        }
      }
      return best;
    },
    // Where a pointer target sits in the world (its middle), for tests and
    // tools: match by its hit fields, e.g. { kind: 'nav', index: 2 }.
    whereIs(match) {
      const r = regions.find((g) => Object.entries(match).every(([key, v]) => g.proxy.userData.hit[key] === v));
      if (!r) return null;
      root.updateMatrixWorld();
      if (r.piece === 'globe') return globe3d.center.clone().applyMatrix4(root.matrixWorld);
      const k = U.uK.value;
      const u = pu(r.piece);
      const dist = u.uDist.value - u.uPop.value;
      const [X, Y] = unit(r.centre);
      return mapPoint(dist - glassDepth * dist * k, X, Y).applyMatrix4(root.matrixWorld);
    },

    setHover(proxy) {
      if (hovered === proxy) return;
      hovered = proxy;
      const h = proxy?.userData.hit;
      hoveredKind = h ? (HOVER_KIND[h.kind] ?? h.kind) : null;
      nav.hover = h?.kind === 'nav' ? h.index : -1;
      bar.hover = h?.kind === 'subject' ? h.slot : -1;
      for (const key of Object.keys(pieceTarget)) delete pieceTarget[key];
      const piece = h ? HOVER_PIECE[h.kind] : null;
      if (piece) pieceTarget[piece] = PIECE_POP[piece] ?? 0;
      applyParts();
    },

    update(dt, head) {
      time += dt;
      // Follow: turn lazily to face you; stay put in the room unless you
      // walk away from it (so leaning in and stepping aside show parallax).
      const yaw = yawOf(head.quaternion);
      headPos.copy(head.position);
      if (!follow.ready) {
        follow.ready = true;
        follow.yaw = follow.target = yaw;
        root.position.copy(headPos);
      }
      const off = wrap(yaw - follow.yaw);
      if (follow.enabled && Math.abs(off) > FOLLOW_ANGLE) follow.away += dt; else follow.away = 0;
      if (follow.away > FOLLOW_DELAY) follow.catching = true;
      if (follow.catching) {
        // Come round to where you look; once nearly there, settle and stop
        // tracking, so a glance afterwards doesn't drag the HUD along.
        follow.target = yaw;
        if (Math.abs(wrap(follow.target - follow.yaw)) < 0.17) follow.catching = false;
      }
      follow.yaw += wrap(follow.target - follow.yaw) * (1 - Math.exp(-dt * 3.5));
      const dx = headPos.x - root.position.x, dz = headPos.z - root.position.z;
      const apart = Math.hypot(dx, dz);
      if (follow.enabled && apart > FOLLOW_DISTANCE) follow.walking = true;
      if (follow.walking) {
        const e = 1 - Math.exp(-dt * 2.5);
        root.position.x += dx * e;
        root.position.z += dz * e;
        if (apart < 0.08) follow.walking = false;
      }
      const dy = headPos.y - root.position.y;
      if (Math.abs(dy) > 0.12) follow.settleY = true;
      if (follow.settleY) {
        root.position.y += dy * (1 - Math.exp(-dt * 1.2));
        if (Math.abs(dy) < 0.02) follow.settleY = false;
      }
      root.rotation.set(0, follow.yaw, 0);
      root.updateMatrixWorld(true);
      eye.copy(headPos);
      root.worldToLocal(eye);

      // Compass: heading 0 is the direction you first faced, clockwise; the
      // rose turns so its N keeps pointing there.
      compass.heading = ((THREE.MathUtils.radToDeg(-yaw) % 360) + 360) % 360;
      const angle = THREE.MathUtils.degToRad(compass.heading);
      if (Math.abs(wrap(angle - compass.angle)) > 0.002) { compass.angle = angle; turnRose(angle); }

      // XP bar.
      if (xp.shown !== xp.target) {
        xp.shown += (xp.target - xp.shown) * (1 - Math.exp(-dt * 5));
        if (Math.abs(xp.target - xp.shown) <= 0.0005) xp.shown = xp.target;
        xpBar.set(xp.shown);
      }

      // Globe: drift when idle, otherwise ease round to the place.
      if (globe.idle) globe.target += dt * 6;
      globe.lon += (globe.target - globe.lon) * (1 - Math.exp(-dt * 3));
      globe3d.setLongitude(globe.lon);

      // Dots for unread notices and messages, breathing; the hovered rim pulses.
      const breathe = 0.72 + 0.28 * Math.sin(time * 3);
      set4('dot-notices', 1, 1, 1, dots.notices > 0 ? breathe : 0);
      set4('dot-inbox', 1, 1, 1, dots.inbox > 0 ? breathe : 0);
      if (hoveredKind && part[`hover-${hoveredKind}`] !== undefined) {
        const p = 1 + 0.12 * Math.sin(time * 5);
        tintTarget[part[`hover-${hoveredKind}`]].set(1.55 * p, 1.45 * p, 1.3 * p, 1.5);
      }
      // Ease everything to where it is going: tints, lifts, pieces under the pointer.
      const ease = 1 - Math.exp(-dt * 14);
      for (let i = 0; i < tints.length; i++) {
        tints[i].lerp(tintTarget[i], ease);
        pops[i] += (popTarget[i] - pops[i]) * ease;
      }
      // the clear view: a piece fades to nothing and back, a little slower than a pointer lifts it
      const fadeEase = 1 - Math.exp(-dt * 7);
      for (const piece of pieceNames) {
        const f = pu(piece).uFade;
        const want = clear.on && !clear.keep.has(piece) ? 0 : 1;
        if (f.value !== want) f.value = Math.abs(want - f.value) < 0.004 ? want : f.value + (want - f.value) * fadeEase;
      }
      let globeMoved = false;
      for (const [piece, u] of Object.entries(pieceUniforms)) {
        const want = pieceTarget[piece] ?? 0;
        if (u.uPop.value !== want) {
          u.uPop.value += (want - u.uPop.value) * ease;
          if (Math.abs(want - u.uPop.value) < 0.0003) u.uPop.value = want;
          if (piece === 'globe') globeMoved = true;
        }
      }
      if (globeMoved) placeGlobe();
      for (const [name, want] of textPopTarget) {
        const cur = textPop.get(name) ?? 0;
        if (cur === want) continue;
        const next = Math.abs(want - cur) < 0.002 ? want : cur + (want - cur) * ease;
        textPop.set(name, next);
        const t = texts[name];
        const attr = atlases[t.group].mesh.geometry.getAttribute('pop');
        for (let k = 0; k < 4; k++) attr.setX(t.index * 4 + k, next);
        attr.needsUpdate = true;
      }
      globe3d.update(dt, time, eye);

      // The reticle steps back while the stage is open.
      if (reticle) {
        const u = reticle.material.uniforms.uOpacity;
        u.value += ((stageOpen ? 0.2 : hovered ? 1 : 0.85) - u.value) * (1 - Math.exp(-dt * 8));
      }
    },
  };
  hud.setNav(0);
  placeGlobe();
  for (let i = 0; i < tints.length; i++) tints[i].copy(tintTarget[i]);
  return hud;
}
