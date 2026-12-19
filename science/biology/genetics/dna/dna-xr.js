/* Hive Academy · Life Atlas · WebXR (immersive-vr) mode for the DNA Double Helix.
   Used by the DNA lesson and the Genetics preview. Shown only when navigator.xr reports immersive-vr
   (Meta Quest browser, other WebXR headsets). Raw WebGL2, no libraries, no network requests:
   the geometry is the same parsed model.glb the 2D viewer already loaded (passed in by getData()).
   Comfort: the helix stands still at chest height about 1.15 m ahead, 1.35 m tall by default (scalable 0.3–3 m); nothing moves the camera.
   Input: pinch (hands) or trigger (controllers) on a part = pick; pinch/trigger/grip and move = turn;
   two-hand pinch or grip, pulling apart or together, resizes it (also −, + and Reset size on the panel).
   The floating panel shows the part and the depth text from parts.js, plus A/T/G/C, size controls, Labels and Exit VR. */
import * as P from './parts.js';

const DEPTH_KEY = 'hive-academy-learning-depth-v1';
export const ROLE_PART = { 1: 'sugar', 2: 'phosphate', 3: 'base_pair', 4: 'hydrogen_bonds', 5: 'nucleotide' };
export const PART_ROLE = { sugar: 1, phosphate: 2, base_pair: 3, hydrogen_bonds: 4, nucleotide: 5 };
export const DEFAULTS = { base_pair: [13, -1], sugar: [8, 0], phosphate: [5, 0], hydrogen_bonds: [9, -1], nucleotide: [7, 1] };
/* World layout in metres, local-floor space (y = 0 is the floor). Model units are ~nm; the helix is
   ~6.1 units tall, so 0.1 m/unit makes it ~0.61 m tall and ~0.22 m wide: arm's-length, life-size feel. */
/* Model-space extents of the 18-pair helix (metres once multiplied by scale). */
export const MODEL_SPAN_Y = 6.13942;
export const MODEL_RADIUS = 1.09195;
export const SCALE = {
  default: 1.35 / 6.13942, // ~1.35 m tall, in the 1.2–1.5 m range
  min: 0.30 / 6.13942,     // 0.30 m: a compact table-top size
  max: 3.00 / 6.13942,     // 3.00 m: walk around and inside
  step: 1.25,              // − / + button factor
  faceClearance: 0.18,     // metres of space kept between the surface and the viewer's head
};
export const LAYOUT = {
  scale: 1.35 / 6.13942,
  center: [0, 1.25, -1.15], // chest height, 1.15 m in front (still in the 1–1.3 m range)
  panel: { center: [0.78, 1.25, -0.70], w: 0.62, h: 0.54, px: [1024, 900] },
  label: { w: 0.22, h: 0.055, px: [512, 128] },
  noFloorDrop: 1.55, // with a plain 'local' space (origin at the head) the whole scene moves down by this
};
export const PANEL_BUTTONS = [
  { id: 'smaller', x: 32, y: 548, w: 140, h: 108 }, { id: 'larger', x: 184, y: 548, w: 140, h: 108 },
  { id: 'reset-size', x: 336, y: 548, w: 300, h: 108 },
  { id: 'A', x: 32, y: 672, w: 104, h: 108 }, { id: 'T', x: 148, y: 672, w: 104, h: 108 },
  { id: 'G', x: 264, y: 672, w: 104, h: 108 }, { id: 'C', x: 380, y: 672, w: 104, h: 108 },
  { id: 'labels', x: 508, y: 672, w: 230, h: 108 }, { id: 'exit', x: 762, y: 672, w: 230, h: 108 },
];
export const HIGHLIGHT = { dim: 0.30, sat: 0.28, pop: 1.10, shell: 0.05, pulseHz: 1.25, reducedPulse: 0.85 };
export const QUEST_CAPS = { bokeh: 34, dust: 120 }; // same caps backdrop.js uses on small screens and Quest
const GRAB_GAIN = 5.0, MOVE_EPS = 0.02, STICK_SPEED = 1.6;

export function readDepth() {
  try { const u = new URLSearchParams(location.search).get('depth'); if (/^[0-5]$/.test(u || '')) return Number(u); } catch (e) { /* no location */ }
  try { const v = localStorage.getItem(DEPTH_KEY); if (v !== null && /^[0-5]$/.test(v)) return Number(v); } catch (e) { /* private mode */ }
  return 1;
}
export function toSel(id, pair, strand) {
  if (id === 'base_pair' || id === 'hydrogen_bonds') return { kind: id, pair };
  return { kind: id, strand: strand < 0 ? 0 : strand, pair };
}
export function baseMasks(bases) {
  const set = bases instanceof Set ? bases : new Set(bases || []), m = [0, 0];
  let bonds = 0;
  for (let i = 0; i < P.SEQ.length; i++) {
    if (set.has(P.SEQ[i]) || set.has(P.PAIR[P.SEQ[i]])) { m[0] |= 1 << i; m[1] |= 1 << i; bonds |= 1 << i; }
  }
  return [m[0], m[1], bonds];
}
export function heightOf(scale) { return scale * MODEL_SPAN_Y; }
export function radiusOf(scale) { return scale * MODEL_RADIUS; }
/* Clamp a requested scale to [min, max] and keep the helix from growing or shrinking through the viewer's face. */
export function clampScale(requested, scale0, head = [0, 1.6, 0], center = LAYOUT.center) {
  let s = Math.max(SCALE.min, Math.min(SCALE.max, requested));
  const dist = Math.hypot((head[0] || 0) - center[0], (head[2] || 0) - center[2]);
  const r0 = radiusOf(scale0);
  if (requested > scale0 && dist >= r0) {
    const maxR = dist - SCALE.faceClearance;
    if (maxR <= r0) return scale0;
    s = Math.min(s, maxR / MODEL_RADIUS);
  } else if (requested < scale0 && dist < r0) {
    const minR = dist + SCALE.faceClearance;
    if (minR >= r0) return scale0;
    s = Math.max(s, minR / MODEL_RADIUS);
  }
  return Math.max(SCALE.min, Math.min(SCALE.max, s));
}
/* Two-hand pinch/grip: scale is the start scale times the change in hand distance, then clamped. */
export function scaleFromPinch(startDist, startScale, currentDist, head, center) {
  return clampScale(startScale * (currentDist / Math.max(1e-4, startDist)), startScale, head, center);
}
/* Labels grow and shrink softly with the helix so they stay readable without covering it. */
export function labelSize(scale) {
  const k = Math.min(1.7, Math.max(0.7, Math.pow(scale / SCALE.default, 0.55)));
  return { w: LAYOUT.label.w * k, h: LAYOUT.label.h * k };
}
export function labelOffset(scale) {
  const { w } = labelSize(scale);
  return { side: 0.12 + w * 0.5, lift: 0.02 + heightOf(scale) * 0.008 };
}
/* Keep the panel at arm's reach to the right, pushed aside so a grown helix does not bury it. */
export function panelPlacement(scale, drop = 0) {
  const c = LAYOUT.center, r = radiusOf(scale), halfW = LAYOUT.panel.w / 2, gap = 0.14;
  const x = Math.max(LAYOUT.panel.center[0], r + halfW + gap);
  const front = c[2] + r;
  // stay at arm's reach, but come forward if the helix front would overtake the panel; never closer than 0.45 m
  const z = Math.min(-0.45, Math.max(LAYOUT.panel.center[2], front + 0.08));
  return [x, c[1] - drop, z];
}

/* Column-major model matrix: translate(center) · scale · Rx(pitch) · Ry(yaw). Yaw matches the 2D viewer. */
export function modelMatrix(yaw, pitch, center = LAYOUT.center, s = LAYOUT.scale) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch);
  return new Float32Array([
    s * cy, s * sx * sy, -s * cx * sy, 0,
    0, s * cx, s * sx, 0,
    s * sy, -s * sx * cy, s * cx * cy, 0,
    center[0], center[1], center[2], 1]);
}
export function applyPoint(m, p) {
  return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
}
/* World ray -> model-space ray (inverse of modelMatrix; rotation is orthonormal, scale uniform). */
export function rayToModel(o, d, yaw, pitch, center = LAYOUT.center, s = LAYOUT.scale) {
  const m = modelMatrix(yaw, pitch, [0, 0, 0], 1);
  const inv = (v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[4] * v[0] + m[5] * v[1] + m[6] * v[2], m[8] * v[0] + m[9] * v[1] + m[10] * v[2]];
  const oo = inv([(o[0] - center[0]) / s, (o[1] - center[1]) / s, (o[2] - center[2]) / s]);
  return { o: oo, d: inv(d) };
}
/* CPU picking: nearest triangle hit (Möller–Trumbore) over the interleaved 14-float vertices. */
export function pickTriangle(data, mask, o, d) {
  let best = Infinity, at = -1;
  const ox = o[0], oy = o[1], oz = o[2], dx = d[0], dy = d[1], dz = d[2];
  for (let i = 0; i + 41 < data.length; i += 42) {
    if (!(mask & data[i + 11])) continue;
    const ax = data[i], ay = data[i + 1], az = data[i + 2];
    const e1x = data[i + 14] - ax, e1y = data[i + 15] - ay, e1z = data[i + 16] - az;
    const e2x = data[i + 28] - ax, e2y = data[i + 29] - ay, e2z = data[i + 30] - az;
    const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (det > -1e-9 && det < 1e-9) continue;
    const inv = 1 / det, tx = ox - ax, ty = oy - ay, tz = oz - az;
    const u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
    const v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue;
    const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
    if (t > 1e-6 && t < best) { best = t; at = i; }
  }
  if (at < 0) return null;
  const role = Math.round(data[at + 10]), p = Math.round(data[at + 12]), st = Math.round(data[at + 13]);
  const part = ROLE_PART[role];
  return { t: best, id: Math.round(data[at + 9]), role, part, pair: p, strand: part === 'base_pair' || part === 'hydrogen_bonds' ? -1 : st };
}
/* A camera-facing (or fixed) quad: unit vectors r,u,f and a centre; half sizes hw,hh. */
export function facingQuad(pos, toward, hw, hh) {
  let f = [toward[0] - pos[0], 0, toward[2] - pos[2]], n = Math.hypot(f[0], f[2]) || 1; f = [f[0] / n, 0, f[2] / n];
  const r = [f[2], 0, -f[0]], u = [0, 1, 0];
  return { pos, r, u, f, hw, hh };
}
export function quadMatrix(q) {
  return new Float32Array([q.r[0] * q.hw, q.r[1] * q.hw, q.r[2] * q.hw, 0, q.u[0] * q.hh, q.u[1] * q.hh, q.u[2] * q.hh, 0, q.f[0], q.f[1], q.f[2], 0, q.pos[0], q.pos[1], q.pos[2], 1]);
}
export function rayQuad(q, o, d) {
  const dn = d[0] * q.f[0] + d[1] * q.f[1] + d[2] * q.f[2];
  if (dn >= -1e-6) return null; // must hit the front face
  const t = ((q.pos[0] - o[0]) * q.f[0] + (q.pos[1] - o[1]) * q.f[1] + (q.pos[2] - o[2]) * q.f[2]) / dn;
  if (t <= 0) return null;
  const h = [o[0] + d[0] * t - q.pos[0], o[1] + d[1] * t - q.pos[1], o[2] + d[2] * t - q.pos[2]];
  const lx = (h[0] * q.r[0] + h[1] * q.r[1] + h[2] * q.r[2]) / q.hw, ly = (h[0] * q.u[0] + h[1] * q.u[1] + h[2] * q.u[2]) / q.hh;
  if (Math.abs(lx) > 1 || Math.abs(ly) > 1) return null;
  return { t, u: (lx + 1) / 2, v: (1 - ly) / 2 };
}
export function panelButtonAt(u, v, px = LAYOUT.panel.px) {
  const x = u * px[0], y = v * px[1];
  const b = PANEL_BUTTONS.find((k) => x >= k.x && x <= k.x + k.w && y >= k.y && y <= k.y + k.h);
  return b ? b.id : null;
}
export function panelQuad(scale = SCALE.default, drop = 0) {
  const pos = panelPlacement(scale, drop);
  return facingQuad(pos, [0, pos[1], 0], LAYOUT.panel.w / 2, LAYOUT.panel.h / 2);
}
/* World point of a panel button's centre (used by tests to aim an emulated controller). */
export function panelButtonWorld(id, scale = SCALE.default, drop = 0) {
  const b = PANEL_BUTTONS.find((k) => k.id === id), q = panelQuad(scale, drop), [W, H] = LAYOUT.panel.px;
  const lx = ((b.x + b.w / 2) / W) * 2 - 1, ly = 1 - ((b.y + b.h / 2) / H) * 2;
  return [0, 1, 2].map((k) => q.pos[k] + q.r[k] * lx * q.hw + q.u[k] * ly * q.hh);
}
export function panelCopy(state, depth) {
  if (state.highlight && state.selected) {
    const sel = toSel(state.selected, state.pair, state.strand);
    return { title: P.title(sel), body: P.explain(sel, depth) };
  }
  if (state.bases && state.bases.length) {
    const names = state.bases.map((b) => P.BASE_NAMES[b].toLowerCase()).join(' and ');
    return { title: `Highlighting ${names}`, body: P.explain({ kind: 'base', strand: 0, pair: P.SEQ.indexOf(state.bases[0]) + 1 }, depth) };
  }
  return { title: 'DNA double helix', body: 'Pinch (or pull the trigger) on a part to name it and read about it at your learning depth. Pinch and move one hand to turn the helix. Pinch or grip with both hands and pull apart or together to resize it, or use −, + and Reset size. Thumbsticks turn it too.' };
}

/* ---------------- WebGL2 programs ---------------- */
const HELIX_VS = `#version 300 es
precision highp float;precision highp int;in vec3 aPos;in vec3 aNorm;in vec3 aColor;in vec4 aInfo;in float aStrand;uniform mat4 uProj;uniform mat4 uView;uniform mat4 uModel;uniform int uRole;uniform int uPair;uniform int uStrand;uniform bool uHighlight;uniform int uBase0;uniform int uBase1;uniform int uBonds;uniform bool uShell;out vec3 vNorm;out vec3 vColor;flat out vec4 vInfo;flat out float vStrand;flat out float vOn;bool litOf(vec4 info,float strand){int role=int(info.y+.5),pair=int(info.w+.5),st=int(round(strand));bool picked=pair==uPair&&(uStrand<0||st==uStrand)&&((uRole==5&&role!=4)||(uRole==3&&(role==3||role==4))||(uRole==4&&(role==3||role==4))||role==uRole);bool baseLit=(uBase0|uBase1)!=0&&role==3&&pair>0&&(((st==0?uBase0:uBase1)>>(pair-1))&1)==1;bool bondLit=uBonds!=0&&role==4&&pair>0&&((uBonds>>(pair-1))&1)==1;return (uHighlight&&picked)||baseLit||bondLit;}void main(){bool on=litOf(aInfo,aStrand);vOn=on?1.0:0.0;vec3 p=aPos*(on?1.10:1.0)+aNorm*(uShell&&on?0.05:0.0);mat4 mv=uView*uModel;gl_Position=uProj*mv*vec4(p,1.0);vNorm=mat3(mv)*aNorm;vColor=aColor;vInfo=aInfo;vStrand=aStrand;}`;
const HELIX_FS = `#version 300 es
precision highp float;precision highp int;in vec3 vNorm;in vec3 vColor;flat in vec4 vInfo;flat in float vStrand;flat in float vOn;uniform int uMask;uniform int uRole;uniform int uPair;uniform int uStrand;uniform bool uHighlight;uniform bool uPick;uniform int uBase0;uniform int uBase1;uniform int uBonds;uniform bool uShell;uniform float uPulse;out vec4 frag;void main(){int layer=int(vInfo.z+.5),role=int(vInfo.y+.5),pair=int(vInfo.w+.5),strand=int(round(vStrand));if((uMask&layer)==0)discard;bool picked=pair==uPair&&(uStrand<0||strand==uStrand)&&((uRole==5&&role!=4)||(uRole==3&&(role==3||role==4))||(uRole==4&&(role==3||role==4))||role==uRole);if(uPick){int id=int(vInfo.x+.5);frag=vec4(float(id&255)/255.0,float((id>>8)&255)/255.0,0.0,1.0);return;}vec3 n=normalize(vNorm),L=normalize(vec3(-.35,.65,1.0)),F=normalize(vec3(.8,.15,.6)),B=normalize(vec3(-.3,.5,-1.0));float d=.24+.78*max(dot(n,L),0.0)+.36*max(dot(n,F),0.0)+.3*max(dot(n,B),0.0);float spec=pow(max(dot(n,normalize(L+vec3(0,0,1))),0.0),role==2?68.0:35.0)*.47;float rim=pow(1.0-abs(n.z),1.7);vec3 c=vColor*d+vec3(spec)+vec3(.05,.24,.36)*rim*.26;if(role==4)c=mix(c,vec3(.95,.98,1.0),.68);bool on=vOn>0.5;/*HIVE_HIGHLIGHT_V2*/if(uShell){if(!on)discard;vec3 g=mix(vColor,vec3(1.0,.96,.78),.35)*(0.75+0.45*uPulse);if(role==4)g=vec3(.75,.92,1.0)*(0.8+0.4*uPulse);frag=vec4(g,1.0);return;}if(uHighlight||(uBase0|uBase1)!=0){if(on){vec3 glow=vColor*(0.50+0.38*uPulse);vec3 rimC=mix(vColor,vec3(1.0,.95,.75),.5)*(0.45+0.40*uPulse);c=c*1.08+glow+rimC*rim;if(role==4)c=c+vec3(.20,.35,.50)*(0.5+0.5*uPulse);}else{float g=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(g),c,.28)*.30;}}frag=vec4(clamp(c,0.0,1.0),1.0);}`;
const FLAT_VS = `#version 300 es
precision highp float;precision highp int;in vec3 aPos;in vec4 aColor;in float aSize;uniform mat4 uProj;uniform mat4 uView;uniform mat4 uModel;out vec4 vColor;void main(){gl_Position=uProj*uView*uModel*vec4(aPos,1.0);gl_PointSize=aSize;vColor=aColor;}`;
const FLAT_FS = `#version 300 es
precision highp float;precision highp int;in vec4 vColor;uniform bool uRound;out vec4 frag;void main(){vec4 c=vColor;if(uRound){float r=length(gl_PointCoord-.5)*2.0;if(r>1.0)discard;c.a*=1.0-smoothstep(.3,1.0,r);}frag=c;}`;
const TEX_VS = `#version 300 es
precision highp float;precision highp int;in vec2 aXY;uniform mat4 uProj;uniform mat4 uView;uniform mat4 uModel;out vec2 vUV;void main(){vUV=aXY*.5+.5;gl_Position=uProj*uView*uModel*vec4(aXY,0.0,1.0);}`;
const TEX_FS = `#version 300 es
precision highp float;precision highp int;in vec2 vUV;uniform sampler2D uTex;uniform float uAlpha;out vec4 frag;void main(){vec4 c=texture(uTex,vUV);frag=vec4(c.rgb,c.a*uAlpha);}`;
export const SHADERS = { HELIX_VS, HELIX_FS, FLAT_VS, FLAT_FS, TEX_VS, TEX_FS };

function seeded(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
/* Distant gradient sky sphere + capped static bokeh (no animation: free per frame, nothing drifts in view). */
export function buildBackdrop(caps = QUEST_CAPS) {
  const out = [], R = 30, top = [0.043, 0.165, 0.267], mid = [0.024, 0.137, 0.227], low = [0.008, 0.031, 0.071];
  const col = (y) => { const t = y; const a = t >= 0 ? mid : low, b = t >= 0 ? top : mid, k = t >= 0 ? t : 1 + t; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
  const LAT = 12, LON = 18, pt = (i, j) => { const th = (i / LAT) * Math.PI, ph = (j / LON) * 2 * Math.PI, y = Math.cos(th), r = Math.sin(th); return [r * Math.cos(ph) * R, y * R, r * Math.sin(ph) * R, y]; };
  for (let i = 0; i < LAT; i++) for (let j = 0; j < LON; j++) {
    const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1);
    for (const v of [a, b, c, a, c, d]) { const k = col(v[3]); out.push(v[0], v[1], v[2], k[0], k[1], k[2], 1, 1); }
  }
  const skyCount = out.length / 8, rnd = seeded(20261205), pal = [[0.36, 0.86, 1.0], [0.25, 0.7, 0.95], [1.0, 0.82, 0.45], [0.55, 0.95, 0.92]];
  for (let n = 0; n < caps.bokeh + caps.dust; n++) {
    const bok = n < caps.bokeh, th = Math.acos(1 - 2 * rnd() * 0.85), ph = rnd() * 2 * Math.PI, r = bok ? 18 + rnd() * 8 : 9 + rnd() * 14;
    const c = pal[Math.floor(rnd() * pal.length)];
    out.push(r * Math.sin(th) * Math.cos(ph), r * Math.cos(th) * 0.8, r * Math.sin(th) * Math.sin(ph), c[0], c[1], c[2], bok ? 0.18 + rnd() * 0.22 : 0.35 + rnd() * 0.3, bok ? 14 + rnd() * 30 : 1.5 + rnd() * 1.5);
  }
  return { data: new Float32Array(out), skyCount, pointCount: caps.bokeh + caps.dust };
}

function wrap(ctx, text, maxW) {
  const words = String(text).split(/\s+/), lines = []; let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line); return lines;
}

/* ---------------- Session controller ---------------- */
export async function setupDnaXR(opts = {}) {
  const { button, status } = opts;
  const xr = typeof navigator !== 'undefined' ? navigator.xr : null;
  if (!button || !xr || !xr.isSessionSupported) return null;
  let supported = false;
  try { supported = await xr.isSessionSupported('immersive-vr'); } catch (e) { supported = false; }
  if (!supported) return null;
  button.hidden = false;
  document.documentElement.classList.add('xr-capable');

  let session = null, gl = null, refSpace = null, drop = 0, layerFov = null;
  let helix = null, flat = null, tex = null, sky = null, lines = null, quad = null, panelTex = null, labelTex = [], data = null, count = 0;
  const S = { yaw: Math.PI / 5, pitch: 0, scale: SCALE.default, selected: 'base_pair', pair: 13, strand: -1, highlight: false, bases: [], labels: true, hover: null, frames: 0, picks: 0, lastPick: null, lastButton: null, selects: 0, handSelects: 0, actions: 0, lastSource: null, fps: 0, floor: true, error: null, entered: 0 };
  const held = new Map(); let frameTimes = [], lastT = 0, lastHead = null, scalePair = null, panelDirty = true, panelQ = panelQuad();
  const say = (t) => { if (status) status.textContent = t; };
  const label = (on) => { button.textContent = on ? 'Exit VR' : 'Enter VR'; button.setAttribute('aria-pressed', String(on)); };
  label(false);

  function compile(t, s) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; }
  function program(vs, fs, uniforms) {
    const p = gl.createProgram(); gl.attachShader(p, compile(gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const loc = {}; for (const n of uniforms) loc[n] = gl.getUniformLocation(p, n); return { p, loc };
  }
  function attribs(prog, layout, stride) { for (const [n, size, off] of layout) { const i = gl.getAttribLocation(prog.p, n); if (i < 0) continue; gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride, off * 4); } }
  function texture(canvas) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); return { t, canvas }; }
  function refresh(tx) { gl.bindTexture(gl.TEXTURE_2D, tx.t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tx.canvas); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); }

  function ensureGL() {
    if (gl) return;
    const canvas = opts.xrCanvas || document.createElement('canvas');
    canvas.id = canvas.id || 'xr-canvas'; canvas.setAttribute('aria-hidden', 'true');
    if (!canvas.isConnected) { canvas.className = 'xr-canvas'; canvas.width = 2; canvas.height = 2; document.body.appendChild(canvas); }
    gl = canvas.getContext('webgl2', { xrCompatible: true, antialias: true, alpha: false });
    if (!gl) throw Error('WebGL2 unavailable for VR');
    helix = program(HELIX_VS, HELIX_FS, ['uProj', 'uView', 'uModel', 'uMask', 'uRole', 'uPair', 'uStrand', 'uHighlight', 'uBase0', 'uBase1', 'uBonds', 'uShell', 'uPulse']);
    helix.vao = gl.createVertexArray(); gl.bindVertexArray(helix.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    attribs(helix, [['aPos', 3, 0], ['aNorm', 3, 3], ['aColor', 3, 6], ['aInfo', 4, 9], ['aStrand', 1, 13]], 56);
    flat = program(FLAT_VS, FLAT_FS, ['uProj', 'uView', 'uModel', 'uRound']);
    const bd = buildBackdrop(opts.caps || QUEST_CAPS);
    sky = { vao: gl.createVertexArray(), skyCount: bd.skyCount, pointCount: bd.pointCount };
    gl.bindVertexArray(sky.vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, bd.data, gl.STATIC_DRAW);
    attribs(flat, [['aPos', 3, 0], ['aColor', 4, 3], ['aSize', 1, 7]], 32);
    lines = { vao: gl.createVertexArray(), buf: gl.createBuffer(), arr: new Float32Array(64 * 8) };
    gl.bindVertexArray(lines.vao); gl.bindBuffer(gl.ARRAY_BUFFER, lines.buf); gl.bufferData(gl.ARRAY_BUFFER, lines.arr.byteLength, gl.DYNAMIC_DRAW);
    attribs(flat, [['aPos', 3, 0], ['aColor', 4, 3], ['aSize', 1, 7]], 32);
    tex = program(TEX_VS, TEX_FS, ['uProj', 'uView', 'uModel', 'uTex', 'uAlpha']);
    quad = gl.createVertexArray(); gl.bindVertexArray(quad); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); attribs(tex, [['aXY', 2, 0]], 8);
    gl.bindVertexArray(null);
    const pc = document.createElement('canvas'); [pc.width, pc.height] = LAYOUT.panel.px; panelTex = texture(pc);
    labelTex = P.CALLOUTS.map((c) => { const lc = document.createElement('canvas'); [lc.width, lc.height] = LAYOUT.label.px; drawLabel(lc, c.label); return texture(lc); });
  }
  function drawLabel(cv, text) {
    const c = cv.getContext('2d'), [W, H] = LAYOUT.label.px; c.clearRect(0, 0, W, H);
    c.fillStyle = 'rgba(6,19,35,0.82)'; c.strokeStyle = '#76d5ee'; c.lineWidth = 4; c.beginPath(); c.roundRect ? c.roundRect(4, 4, W - 8, H - 8, 18) : c.rect(4, 4, W - 8, H - 8); c.fill(); c.stroke();
    c.fillStyle = '#e8f7ff'; c.font = '600 52px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text.toUpperCase(), W / 2, H / 2 + 2, W - 40);
  }
  function drawPanel() {
    const cv = panelTex.canvas, c = cv.getContext('2d'), [W, H] = LAYOUT.panel.px, depth = readDepth(), copy = panelCopy(S, depth);
    c.clearRect(0, 0, W, H); c.fillStyle = 'rgba(4,14,26,0.93)'; c.strokeStyle = '#42627a'; c.lineWidth = 4; c.beginPath(); c.roundRect ? c.roundRect(4, 4, W - 8, H - 8, 28) : c.rect(4, 4, W - 8, H - 8); c.fill(); c.stroke();
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.fillStyle = '#a2c8dc'; c.font = '650 24px system-ui, sans-serif'; c.fillText('HIVE ACADEMY · LIFE ATLAS · VR', 36, 58);
    c.fillStyle = '#f3c35c'; c.font = '600 22px system-ui, sans-serif'; c.textAlign = 'right'; c.fillText(`Learning depth: ${P.LEVEL_NAMES[depth]}`, W - 36, 58); c.textAlign = 'left';
    c.fillStyle = '#ffffff'; c.font = '700 44px system-ui, sans-serif'; c.fillText(copy.title, 36, 116, W - 72);
    c.fillStyle = '#d7eef8'; c.font = '400 29px system-ui, sans-serif';
    const ls = wrap(c, copy.body, W - 72); const max = 10; ls.slice(0, max).forEach((l, i) => c.fillText(i === max - 1 && ls.length > max ? l.replace(/\s*\S*$/, ' …') : l, 36, 150 + i * 32));
    c.fillStyle = '#8fb3c6'; c.font = '500 20px system-ui, sans-serif'; c.fillText('SCHEMATIC B-DNA · NOT ATOMISTIC', 36, 524);
    c.fillStyle = '#e8f7ff'; c.font = '600 22px system-ui, sans-serif'; c.textAlign = 'right'; c.fillText(`${heightOf(S.scale).toFixed(2)} m tall`, W - 36, 524); c.textAlign = 'left';
    const btnLabel = { smaller: '−', larger: '+', 'reset-size': 'Reset size', exit: 'Exit VR', labels: S.labels ? 'Labels on' : 'Labels off' };
    for (const b of PANEL_BUTTONS) {
      const on = (b.id === 'labels' && S.labels) || (b.id.length === 1 && S.bases.includes(b.id)) || (b.id === 'reset-size' && Math.abs(S.scale - SCALE.default) < 1e-6);
      const dim = (b.id === 'smaller' && S.scale <= SCALE.min + 1e-6) || (b.id === 'larger' && S.scale >= SCALE.max - 1e-6);
      const hov = S.hover === b.id;
      c.fillStyle = on ? '#183f52' : hov ? '#123247' : '#0c2133'; c.strokeStyle = on || hov ? '#85d8ef' : '#42627a'; c.lineWidth = on ? 6 : 4;
      c.globalAlpha = dim ? 0.45 : 1; c.beginPath(); c.roundRect ? c.roundRect(b.x, b.y, b.w, b.h, 18) : c.rect(b.x, b.y, b.w, b.h); c.fill(); c.stroke(); c.globalAlpha = 1;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      if (b.id.length === 1) { c.fillStyle = P.BASE_COLORS[b.id]; c.font = '800 54px system-ui, sans-serif'; c.fillText(b.id, b.x + b.w / 2, b.y + b.h / 2 - 12); c.fillStyle = '#cfe6f2'; c.font = '500 17px system-ui, sans-serif'; c.fillText(P.BASE_NAMES[b.id].toUpperCase(), b.x + b.w / 2, b.y + b.h - 20); }
      else { c.fillStyle = b.id === 'exit' ? '#ffd9a0' : '#e8f7ff'; c.font = (b.id === 'smaller' || b.id === 'larger') ? '700 64px system-ui, sans-serif' : '700 34px system-ui, sans-serif'; c.fillText(btnLabel[b.id], b.x + b.w / 2, b.y + b.h / 2); }
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    }
    refresh(panelTex); panelDirty = false;
  }

  function layers() { try { return opts.getLayers ? opts.getLayers() : 7; } catch (e) { return 7; } }
  function setPart(id, pair, strand, from = 'xr') {
    S.selected = id; S.pair = pair; S.strand = strand; S.highlight = true; S.bases = []; S.picks++; S.lastPick = { id, pair, strand, from }; panelDirty = true;
    if (opts.onPart) try { opts.onPart(id, pair, strand); } catch (e) { console.warn(e); }
  }
  function toggleBase(b) {
    const set = new Set(S.bases); set.has(b) ? set.delete(b) : set.add(b); S.bases = [...set]; if (S.bases.length) S.highlight = false; panelDirty = true;
    if (opts.onBases) try { opts.onBases(S.bases.slice()); } catch (e) { console.warn(e); }
  }
  function setLabels(v) { S.labels = !!v; panelDirty = true; if (opts.onLabels) try { opts.onLabels(S.labels); } catch (e) { console.warn(e); } }
  function setScale(v, from = 'api') {
    const next = clampScale(v, S.scale, lastHead || [0, 1.6, 0], center());
    if (Math.abs(next - S.scale) < 1e-9) { S.lastScaleFrom = from; return S.scale; }
    S.scale = next; S.lastScaleFrom = from; panelDirty = true; panelQ = panelQuad(S.scale, drop);
    return S.scale;
  }
  function pressButton(id) {
    S.lastButton = id;
    if (id === 'exit') { if (session) session.end(); return; }
    if (id === 'labels') return setLabels(!S.labels);
    if (id === 'smaller') return setScale(S.scale / SCALE.step, 'button');
    if (id === 'larger') return setScale(S.scale * SCALE.step, 'button');
    if (id === 'reset-size') return setScale(SCALE.default, 'button');
    toggleBase(id);
  }

  function center() { const c = LAYOUT.center; return [c[0], c[1] - drop, c[2]]; }
  function labelQuads(head) {
    const M = modelMatrix(S.yaw, S.pitch, center(), S.scale), sz = labelSize(S.scale), off = labelOffset(S.scale);
    return P.CALLOUTS.map((c, i) => {
      const a = applyPoint(M, c.anchor), pos = [a[0] + c.side * off.side, a[1] + off.lift, a[2] + 0.05];
      return { i, id: c.id, anchor: a, q: facingQuad(pos, head || [0, pos[1], 0], sz.w / 2, sz.h / 2) };
    });
  }
  function rayFrom(pose) { const m = pose.transform.matrix, o = [m[12], m[13], m[14]]; let d = [-m[8], -m[9], -m[10]]; const n = Math.hypot(...d) || 1; return { o, d: d.map((x) => x / n) }; }
  /* What a ray points at: the panel first, then a label, then the helix. */
  function aim(ray, head) {
    const ph = rayQuad(panelQ, ray.o, ray.d);
    if (ph) return { kind: 'panel', t: ph.t, button: panelButtonAt(ph.u, ph.v) };
    if (S.labels) for (const L of labelQuads(head)) { const h = rayQuad(L.q, ray.o, ray.d); if (h) return { kind: 'label', t: h.t, id: L.id }; }
    const m = rayToModel(ray.o, ray.d, S.yaw, S.pitch, center(), S.scale);
    const hit = pickTriangle(data, layers(), m.o, m.d);
    if (hit) return { kind: 'helix', t: hit.t * S.scale, hit };
    return null;
  }

  function onSelectStart(e) { begin(e, true); }
  function onSqueezeStart(e) { begin(e, false); }
  function begin(e, canPick) {
    const src = e.inputSource, pose = e.frame.getPose(src.targetRaySpace, refSpace); if (!pose) return;
    const ray = rayFrom(pose), grip = src.gripSpace ? e.frame.getPose(src.gripSpace, refSpace) : null, head = lastHead;
    const target = canPick ? aim(ray, head) : null;
    if (canPick) { S.selects++; if (src.hand) S.handSelects++; S.lastSource = src.hand ? 'hand' : 'controller'; }
    held.set(src, { canPick, target, start: (grip || pose).transform.position, startDir: ray.d, yaw0: S.yaw, pitch0: S.pitch, moved: false, grip: !!grip, kind: canPick ? 'select' : 'squeeze' });
  }
  function onEnd(e) {
    const src = e.inputSource, h = held.get(src); if (!h) return; held.delete(src);
    if (!h.canPick || h.moved || !h.target) return;
    const t = h.target;
    S.actions++;
    if (t.kind === 'panel') { if (t.button) pressButton(t.button); }
    else if (t.kind === 'label') { const d = DEFAULTS[t.id]; setPart(t.id, d[0], d[1], 'label'); }
    else if (t.kind === 'helix') setPart(t.hit.part, t.hit.pair, t.hit.strand, 'helix');
    try { const act = src.gamepad && src.gamepad.hapticActuators && src.gamepad.hapticActuators[0]; if (act && act.pulse) act.pulse(0.3, 25); } catch (er) { /* optional */ }
  }
  function holdPoint(frame, src, h) {
    const pose = frame.getPose(h.grip && src.gripSpace ? src.gripSpace : src.targetRaySpace, refSpace);
    if (!pose) return null;
    const p = pose.transform.position;
    return [p.x, p.y, p.z];
  }
  function updateInputs(frame, dt) {
    const scaling = [...held.entries()].filter(([, h]) => !(h.target && h.target.kind === 'panel'));
    if (scaling.length >= 2) {
      const pts = scaling.map(([src, h]) => holdPoint(frame, src, h)).filter(Boolean);
      if (pts.length >= 2) {
        const dist = Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1], pts[0][2] - pts[1][2]);
        if (!scalePair) scalePair = { dist: Math.max(0.04, dist), scale: S.scale };
        if (Math.abs(dist - scalePair.dist) > 0.012) scaling.forEach(([, h]) => { h.moved = true; });
        setScale(scaleFromPinch(scalePair.dist, scalePair.scale, dist, lastHead || [0, 1.6, 0], center()), 'hands');
      }
    } else {
      if (scalePair) {
        for (const [src, h] of held) {
          const pose = frame.getPose(h.grip && src.gripSpace ? src.gripSpace : src.targetRaySpace, refSpace); if (!pose) continue;
          h.start = pose.transform.position; h.startDir = rayFrom(pose).d; h.yaw0 = S.yaw; h.pitch0 = S.pitch;
        }
        scalePair = null;
      }
      for (const [src, h] of held) {
        if (h.target && h.target.kind === 'panel') continue; // pressing a panel button never turns the helix
        const pose = frame.getPose(h.grip ? src.gripSpace : src.targetRaySpace, refSpace); if (!pose) continue;
        let dx, dy;
        if (h.grip) { const p = pose.transform.position; dx = p.x - h.start.x; dy = p.y - h.start.y; }
        else { const d = rayFrom(pose).d; dx = (Math.atan2(d[0], -d[2]) - Math.atan2(h.startDir[0], -h.startDir[2])) * 0.5; dy = (d[1] - h.startDir[1]) * 0.5; }
        if (!h.moved && Math.hypot(dx, dy) > MOVE_EPS) h.moved = true;
        if (h.moved) { S.yaw = h.yaw0 + dx * GRAB_GAIN; S.pitch = Math.max(-1.3, Math.min(1.3, h.pitch0 - dy * GRAB_GAIN)); }
      }
    }
    for (const src of session.inputSources) {
      const gp = src.gamepad; if (!gp || gp.axes.length < 4) continue;
      const ax = gp.axes[2], ay = gp.axes[3];
      if (Math.abs(ax) > 0.2) S.yaw += ax * dt * STICK_SPEED;
      if (Math.abs(ay) > 0.4) S.pitch = Math.max(-1.3, Math.min(1.3, S.pitch + ay * dt * STICK_SPEED * 0.6));
    }
    // Hover feedback on the panel for the first pointing source
    let hover = null;
    for (const src of session.inputSources) {
      const pose = frame.getPose(src.targetRaySpace, refSpace); if (!pose) continue;
      const ph = rayQuad(panelQ, ...Object.values(rayFrom(pose))); if (ph) { hover = panelButtonAt(ph.u, ph.v); break; }
    }
    if (hover !== S.hover) { S.hover = hover; panelDirty = true; }
  }

  function drawScene(proj, view, head, rays, pulse) {
    // 1. sky + bokeh, centred on the head, no depth writes
    gl.useProgram(flat.p); gl.uniformMatrix4fv(flat.loc.uProj, false, proj); gl.uniformMatrix4fv(flat.loc.uView, false, view);
    gl.uniformMatrix4fv(flat.loc.uModel, false, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, head[0], head[1], head[2], 1]));
    gl.depthMask(false); gl.disable(gl.BLEND); gl.uniform1i(flat.loc.uRound, 0); gl.bindVertexArray(sky.vao); gl.drawArrays(gl.TRIANGLES, 0, sky.skyCount);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.uniform1i(flat.loc.uRound, 1); gl.drawArrays(gl.POINTS, sky.skyCount, sky.pointCount);
    gl.depthMask(true); gl.disable(gl.BLEND);
    // 2. helix
    gl.useProgram(helix.p); gl.uniformMatrix4fv(helix.loc.uProj, false, proj); gl.uniformMatrix4fv(helix.loc.uView, false, view);
    gl.uniformMatrix4fv(helix.loc.uModel, false, modelMatrix(S.yaw, S.pitch, center(), S.scale));
    gl.uniform1i(helix.loc.uMask, layers()); gl.uniform1i(helix.loc.uRole, PART_ROLE[S.selected] || 3); gl.uniform1i(helix.loc.uPair, S.pair); gl.uniform1i(helix.loc.uStrand, S.strand);
    gl.uniform1i(helix.loc.uHighlight, S.highlight ? 1 : 0); const bm = baseMasks(S.bases); gl.uniform1i(helix.loc.uBase0, bm[0]); gl.uniform1i(helix.loc.uBase1, bm[1]); gl.uniform1i(helix.loc.uBonds, bm[2]); gl.uniform1f(helix.loc.uPulse, pulse); gl.uniform1i(helix.loc.uShell, 0);
    gl.bindVertexArray(helix.vao); gl.drawArrays(gl.TRIANGLES, 0, count);
    if (S.highlight || S.bases.length) { gl.uniform1i(helix.loc.uShell, 1); gl.depthFunc(gl.LEQUAL); gl.drawArrays(gl.TRIANGLES, 0, count); gl.depthFunc(gl.LESS); gl.uniform1i(helix.loc.uShell, 0); }
    // 3. labels, panel (alpha-blended quads)
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(tex.p); gl.uniformMatrix4fv(tex.loc.uProj, false, proj); gl.uniformMatrix4fv(tex.loc.uView, false, view); gl.uniform1i(tex.loc.uTex, 0); gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(quad);
    const Ls = S.labels ? labelQuads(head) : [];
    for (const L of Ls) { gl.bindTexture(gl.TEXTURE_2D, labelTex[L.i].t); gl.uniform1f(tex.loc.uAlpha, 1); gl.uniformMatrix4fv(tex.loc.uModel, false, quadMatrix(L.q)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.bindTexture(gl.TEXTURE_2D, panelTex.t); gl.uniform1f(tex.loc.uAlpha, 1); gl.uniformMatrix4fv(tex.loc.uModel, false, quadMatrix(panelQ)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // 4. leader lines + pointer rays
    const a = lines.arr; let n = 0; const push = (p, c, s = 1) => { a.set([p[0], p[1], p[2], c[0], c[1], c[2], c[3], s], n * 8); n++; };
    for (const L of Ls) { const end = [0, 1, 2].map((k) => L.q.pos[k] - L.q.r[k] * L.q.hw * (P.CALLOUTS[L.i].side > 0 ? 1 : -1)); push(L.anchor, [0.75, 0.93, 1, 0.9]); push(end, [0.75, 0.93, 1, 0.9]); }
    const lineCount = n;
    for (const r of rays) { const len = r.t || 1.2; push(r.o, [0.52, 0.85, 0.94, 0.0]); push([r.o[0] + r.d[0] * len, r.o[1] + r.d[1] * len, r.o[2] + r.d[2] * len], [0.52, 0.85, 0.94, 0.85]); }
    const rayEnd = n;
    for (const r of rays) if (r.t) push([r.o[0] + r.d[0] * r.t, r.o[1] + r.d[1] * r.t, r.o[2] + r.d[2] * r.t], r.pressed ? [1, 0.83, 0.48, 1] : [0.9, 0.98, 1, 0.95], 12);
    gl.useProgram(flat.p); gl.uniformMatrix4fv(flat.loc.uModel, false, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
    gl.bindVertexArray(lines.vao); gl.bindBuffer(gl.ARRAY_BUFFER, lines.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, a, 0, n * 8);
    gl.uniform1i(flat.loc.uRound, 0); if (rayEnd) gl.drawArrays(gl.LINES, 0, rayEnd);
    gl.uniform1i(flat.loc.uRound, 1); if (n > rayEnd) gl.drawArrays(gl.POINTS, rayEnd, n - rayEnd);
    gl.disable(gl.BLEND); gl.bindVertexArray(null);
    return lineCount;
  }

  function onFrame(t, frame) {
    if (!session) return;
    session.requestAnimationFrame(onFrame);
    const dt = lastT ? Math.min(0.1, (t - lastT) / 1000) : 0; if (lastT) { frameTimes.push(t - lastT); if (frameTimes.length > 90) frameTimes.shift(); } lastT = t;
    const pose = frame.getViewerPose(refSpace); if (!pose) return;
    const hp = pose.transform.position; lastHead = [hp.x, hp.y, hp.z];
    updateInputs(frame, dt);
    if (panelDirty) drawPanel();
    const rays = [];
    for (const src of session.inputSources) {
      if (src.targetRayMode === 'gaze' || src.targetRayMode === 'screen') continue;
      const p = frame.getPose(src.targetRaySpace, refSpace); if (!p) continue;
      const r = rayFrom(p), hit = held.has(src) ? null : aim(r, lastHead); rays.push({ ...r, t: hit ? hit.t : (held.get(src) && held.get(src).target ? held.get(src).target.t : 0), pressed: held.has(src) });
    }
    const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pulse = (!(S.highlight || S.bases.length) || reducedMotion) ? HIGHLIGHT.reducedPulse : 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * HIGHLIGHT.pulseHz / 1000);
    const layer = session.renderState.baseLayer;
    gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer);
    gl.clearColor(0.008, 0.03, 0.06, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    for (const view of pose.views) {
      const vp = layer.getViewport(view); if (!vp) continue;
      gl.viewport(vp.x, vp.y, vp.width, vp.height);
      drawScene(view.projectionMatrix, view.transform.inverse.matrix, lastHead, rays, pulse);
    }
    S.frames++;
    if (frameTimes.length) S.fps = Math.round(1000 / (frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length));
  }

  async function enter() {
    if (session) return;
    const d = opts.getData ? opts.getData() : null;
    if (!d || !d.data) { say('The 3D model is still loading. Try Enter VR again in a moment.'); return; }
    let s;
    try { s = await xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking'] }); }
    catch (e) { S.error = String(e && e.message || e); say('VR could not start: ' + S.error); return; }
    try {
      if (!data) { data = d.data; count = d.count; }
      ensureGL();
      if (gl.makeXRCompatible) await gl.makeXRCompatible();
      const layer = new XRWebGLLayer(s, gl, { antialias: true, alpha: false });
      if ('fixedFoveation' in layer) try { layer.fixedFoveation = 0.5; } catch (e) { /* optional */ }
      s.updateRenderState({ baseLayer: layer });
      try { refSpace = await s.requestReferenceSpace('local-floor'); S.floor = true; drop = 0; }
      catch (e) { refSpace = await s.requestReferenceSpace('local'); S.floor = false; drop = LAYOUT.noFloorDrop; }
      panelQ = panelQuad(S.scale, drop);
      if (s.updateTargetFrameRate && s.supportedFrameRates && [...s.supportedFrameRates].includes(72)) s.updateTargetFrameRate(72).catch(() => {});
    } catch (e) { S.error = String(e && e.message || e); say('VR could not start: ' + S.error); try { await s.end(); } catch (er) { /* ended */ } return; }
    session = s; S.entered++; held.clear(); frameTimes = []; lastT = 0;
    const st = opts.getState ? opts.getState() : null;
    if (st) { S.yaw = st.yaw != null ? st.yaw : S.yaw; S.pitch = 0; S.selected = st.selected || S.selected; S.pair = st.pair || S.pair; S.strand = st.strand != null ? st.strand : S.strand; S.highlight = !!st.highlight; S.bases = (st.bases || []).slice(); if (st.labels != null) S.labels = !!st.labels; if (st.scale != null) setScale(st.scale, 'state'); } panelQ = panelQuad(S.scale, drop);
    panelDirty = true;
    s.addEventListener('selectstart', onSelectStart); s.addEventListener('selectend', onEnd);
    s.addEventListener('squeezestart', onSqueezeStart); s.addEventListener('squeezeend', onEnd);
    s.addEventListener('end', ended);
    document.documentElement.classList.add('xr-presenting'); label(true); say('In VR · take the headset off or choose Exit VR to come back');
    if (opts.onEnter) try { opts.onEnter(); } catch (e) { console.warn(e); }
    s.requestAnimationFrame(onFrame);
  }
  function ended() {
    session = null; held.clear(); document.documentElement.classList.remove('xr-presenting'); label(false); say('Back from VR');
    if (opts.onExit) try { opts.onExit({ yaw: S.yaw, scale: S.scale, selected: S.selected, pair: S.pair, strand: S.strand, highlight: S.highlight, bases: S.bases.slice(), labels: S.labels }); } catch (e) { console.warn(e); }
  }
  button.addEventListener('click', () => { if (session) session.end(); else enter(); });

  const api = {
    enter, exit: () => (session ? session.end() : Promise.resolve()),
    presenting: () => !!session,
    state: () => ({ ...S, bases: S.bases.slice(), presenting: !!session, canvas: gl ? gl.canvas.id : null, height: heightOf(S.scale) }),
    setScale: (v) => setScale(v, 'api'),
    showPart: (id, p, st) => setPart(id, p, st, 'api'),
    panelButtonWorld: (id) => panelButtonWorld(id, S.scale, drop),
    helixCenter: () => center(),
  };
  window.__dnaXR = api;
  return api;
}

/* Quest browser 2D: mark the page so CSS can enlarge targets and text (no hover-only controls exist). */
export function markQuest() {
  if (typeof navigator !== 'undefined' && /OculusBrowser|Quest|Pacific/i.test(navigator.userAgent || '')) document.documentElement.classList.add('is-quest');
}
