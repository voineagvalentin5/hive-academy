// Node checks for the WebXR (VR) mode: layout, picking on the real model, panel hit-testing, depth text, wiring.
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import * as X from './dna-xr.js';
import * as P from './parts.js';

const here = new URL('.', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, here), 'utf8');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

// Build the same interleaved 14-float layout dna.js produces (positions + info are what picking uses).
function load() {
  const g = zlib.gunzipSync(Buffer.from(read('model.glb.gz.b64').replace(/\s/g, ''), 'base64'));
  const buf = g.buffer.slice(g.byteOffset, g.byteOffset + g.byteLength), dv = new DataView(buf), l = dv.getUint32(12, true);
  const j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, l))), base = 28 + l;
  const acc = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], off = base + (v.byteOffset || 0) + (a.byteOffset || 0), k = a.count * { VEC3: 3, SCALAR: 1 }[a.type]; const T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array }[a.componentType]; return new T(buf.slice(off, off + k * T.BYTES_PER_ELEMENT)); };
  const role = (name) => { const m = name.split('_'), t = m[0]; if (t === 'HBond') return [4, 4, +m[1], -1]; if (t === 'Letter' || t === 'Base') return [3, 2, +m[2], +m[1]]; if (t === 'Sugar') return [1, 1, +m[2], +m[1]]; if (t === 'Phosphate') return [2, 1, +m[2], +m[1]]; if (t === 'Glycosidic') return [5, 2, +m[2], +m[1]]; return [5, 1, +m[2], +m[1]]; };
  const count = j.meshes.reduce((s, m) => s + j.accessors[m.primitives[0].indices].count, 0), out = new Float32Array(count * 14); let k = 0;
  j.meshes.forEach((m, mi) => { const pr = m.primitives[0], p = acc(pr.attributes.POSITION), idx = acc(pr.indices), [r, ly, pa, st] = role(m.name); for (const ix of idx) { out.set([p[ix * 3], p[ix * 3 + 1], p[ix * 3 + 2], 0, 0, 1, 1, 1, 1, mi + 1, r, ly, pa, st], k); k += 14; } });
  return { data: out, count };
}
const { data, count } = load();
ok(count === 149760, 'model vertex count matches the lesson');

// 1. Layout: bigger default (1.2–1.5 m tall), chest height, 1–1.3 m ahead
ok(Math.abs(X.heightOf(X.SCALE.min) - 0.3) < 1e-3 && Math.abs(X.heightOf(X.SCALE.max) - 3) < 1e-3, 'scale range is 0.3–3 m tall');
ok(X.heightOf(X.SCALE.default) >= 1.2 && X.heightOf(X.SCALE.default) <= 1.5, `default height is 1.2–1.5 m (${X.heightOf(X.SCALE.default).toFixed(2)} m)`);
ok(X.LAYOUT.scale === X.SCALE.default, 'LAYOUT.scale is the default');
let lo = Infinity, hi = -Infinity;
const M = X.modelMatrix(0, 0);
for (let i = 0; i < data.length; i += 14 * 97) { const w = X.applyPoint(M, [data[i], data[i + 1], data[i + 2]]); lo = Math.min(lo, w[1]); hi = Math.max(hi, w[1]); }
ok(Math.abs((hi - lo) - X.heightOf(X.SCALE.default)) < 0.02, `placed helix matches the default height (${(hi - lo).toFixed(2)} m)`);
ok(lo > 0.45 && hi < 2.15 && Math.abs((lo + hi) / 2 - 1.25) < 0.03, 'helix is centred at chest height and does not force a crane of the neck');
ok(Math.abs(X.LAYOUT.center[2]) >= 1 && Math.abs(X.LAYOUT.center[2]) <= 1.3, 'helix centre is 1–1.3 m in front of the user');

// 2. rayToModel inverts modelMatrix
for (const [yaw, pitch] of [[0, 0], [0.7, -0.4], [2.5, 1.1]]) {
  for (const sc of [X.SCALE.min, X.SCALE.default, X.SCALE.max]) {
    const Mm = X.modelMatrix(yaw, pitch, X.LAYOUT.center, sc), p = [0.3, -1.2, 0.8], w = X.applyPoint(Mm, p), r = X.rayToModel(w, [0, 0, -1], yaw, pitch, X.LAYOUT.center, sc);
    ok(r.o.every((v, k) => Math.abs(v - p[k]) < 1e-5), `model inverse round-trips at yaw ${yaw}, pitch ${pitch}, scale ${sc.toFixed(3)}`);
  }
}

// 3. Picking on the real geometry
const head = [0, 1.25, 0];
const ahead = [0.16, 0, -1], an = Math.hypot(...ahead);
let r = X.rayToModel(head, ahead.map((v) => v / an), 0, 0), hit = X.pickTriangle(data, 7, r.o, r.d);
ok(hit && hit.part && hit.pair >= 1 && hit.pair <= 18, `a ray toward the helix hits a part (${hit && hit.part} pair ${hit && hit.pair})`);
ok(hit.t * X.SCALE.default > 0.7 && hit.t * X.SCALE.default < 1.3, `hit distance at the default size is about a metre (${(hit.t * X.SCALE.default).toFixed(2)} m)`);
ok(X.pickTriangle(data, 0, r.o, r.d) === null, 'hidden layers are not pickable');
const noBases = X.pickTriangle(data, 1, r.o, r.d);
ok(!noBases || noBases.role === 1 || noBases.role === 2 || noBases.role === 5, 'with only the backbone shown, only backbone parts are picked');
r = X.rayToModel(head, [0, 0, 1], 0, 0);
ok(X.pickTriangle(data, 7, r.o, r.d) === null, 'a ray pointing away misses');
const seen = new Set(), Mv = X.modelMatrix(0.3, 0);
for (const role of [1, 2, 3, 4, 5]) {
  // aim at the front-most triangles of each kind (largest world z = closest to the user); thin connectors may hide behind spheres
  const tris = [];
  for (let i = 0; i < data.length; i += 42) if (data[i + 10] === role) { const c = [0, 1, 2].map((k) => (data[i + k] + data[i + 14 + k] + data[i + 28 + k]) / 3); tris.push(X.applyPoint(Mv, c)); }
  tris.sort((a, b) => b[2] - a[2]);
  for (const w of tris.slice(0, 60)) {
    const d = w.map((v, k) => v - [0, 1.25, 0][k]), m = Math.hypot(...d), rr = X.rayToModel([0, 1.25, 0], d.map((v) => v / m), 0.3, 0), h = X.pickTriangle(data, 7, rr.o, rr.d);
    if (h && h.role === role) { seen.add(h.part); break; }
  }
}
ok(['sugar', 'phosphate', 'base_pair', 'hydrogen_bonds', 'nucleotide'].every((p) => seen.has(p)), `all five part kinds are pickable in VR (${[...seen].join(', ')})`);
for (const sc of [X.SCALE.min, X.SCALE.default, X.SCALE.max]) {
  const rr = X.rayToModel(head, [0, 0, -1], 0, 0, X.LAYOUT.center, sc), h = X.pickTriangle(data, 7, rr.o, rr.d);
  ok(h && h.part && h.pair >= 1, `picking stays accurate at ${X.heightOf(sc).toFixed(2)} m (${h && h.part})`);
}

// 4. Panel buttons: every button is hit by a ray aimed at its centre, and big enough to pinch
const eye = [0, 1.6, 0];
for (const b of X.PANEL_BUTTONS) {
  const t = X.panelButtonWorld(b.id), d = t.map((v, k) => v - eye[k]), m = Math.hypot(...d), h = X.rayQuad(X.panelQuad(), eye, d.map((v) => v / m));
  ok(h && X.panelButtonAt(h.u, h.v) === b.id, `panel button ${b.id} is hit by a ray at its centre`);
  const hM = (b.h / X.LAYOUT.panel.px[1]) * X.LAYOUT.panel.h, wM = (b.w / X.LAYOUT.panel.px[0]) * X.LAYOUT.panel.w;
  ok(hM >= 0.05 && wM >= 0.05, `panel button ${b.id} is at least 5 cm square (${(wM * 100).toFixed(1)}×${(hM * 100).toFixed(1)} cm)`);
}
ok(X.PANEL_BUTTONS.map((b) => b.id).join() === 'smaller,larger,reset-size,A,T,G,C,labels,exit', 'panel has −, +, Reset size, A, T, G, C, Labels and Exit VR');
const qFront = X.panelQuad(); ok(X.rayQuad(qFront, [qFront.pos[0] - qFront.f[0], qFront.pos[1], qFront.pos[2] - qFront.f[2]], qFront.f) === null, 'panel only answers from the front');

// 5. Depth text on the floating panel comes from parts.js at the chosen depth
const st = { highlight: true, selected: 'sugar', pair: 8, strand: 0, bases: [] };
const c1 = X.panelCopy(st, 0), c5 = X.panelCopy(st, 5);
ok(c1.title === P.title({ kind: 'sugar', strand: 0, pair: 8 }) && c1.body === P.explain({ kind: 'sugar', strand: 0, pair: 8 }, 0), 'panel copy is the lesson title + depth text');
ok(c1.body !== c5.body, 'panel text changes with learning depth');
ok(X.panelCopy({ highlight: false, bases: ['A'] }, 2).title.includes('adenine'), 'legend highlight is described on the panel');
ok(/Pinch/.test(X.panelCopy({ highlight: false, bases: [] }, 1).body), 'idle panel explains pinch and turn');

// 6. Base masks: a selected letter also lights its partner and the hydrogen bonds of those pairs
const bm = X.baseMasks(['A']);
ok(bm.length === 3, 'baseMasks returns [strand0, strand1, bonds]');
ok([...P.SEQ].every((b, i) => ((bm[0] >> i) & 1) === ((b === 'A' || b === 'T') ? 1 : 0)), 'selecting A lights every A–T pair on strand 1');
ok([...P.COMPLEMENT].every((b, i) => ((bm[1] >> i) & 1) === ((b === 'A' || b === 'T') ? 1 : 0)), 'selecting A lights the T (and A) partners on strand 2');
ok(bm[2] === (bm[0] & bm[1]) && bm[2] !== 0, 'hydrogen bonds of those A–T pairs are lit too');
ok(X.baseMasks([]).every((v) => v === 0), 'an empty legend lights nothing');

// 7. Backdrop in VR: distant sky + Quest particle caps, static
const bd = X.buildBackdrop();
ok(bd.pointCount === 34 + 120 && X.QUEST_CAPS.bokeh === 34 && X.QUEST_CAPS.dust === 120, 'VR bokeh uses the Quest caps (34 bokeh, 120 dust)');
let minR = Infinity; for (let i = bd.skyCount * 8; i < bd.data.length; i += 8) minR = Math.min(minR, Math.hypot(bd.data[i], bd.data[i + 1], bd.data[i + 2]));
ok(minR > 6, 'bokeh points stay far away (no near-eye particles)');

// 8. Shading: the lesson, the shared viewer and VR share the stronger highlight (HIVE_HIGHLIGHT_V2)
const dna = read('dna.js'), view = read('dna-view.js');
for (const frag of ['/*HIVE_HIGHLIGHT_V2*/', 'c=mix(vec3(g),c,.28)*.30;', 'vec3 glow=vColor*(0.50+0.38*uPulse);', 'aPos*(on?1.10:1.0)+aNorm*(uShell&&on?0.05:0.0)']) {
  ok(dna.includes(frag) && view.includes(frag) && (X.SHADERS.HELIX_FS.includes(frag) || X.SHADERS.HELIX_VS.includes(frag)), 'highlight shading is shared: ' + frag.slice(0, 36));
}
ok(X.HIGHLIGHT.dim === 0.30 && X.HIGHLIGHT.pop === 1.10 && X.HIGHLIGHT.pulseHz === 1.25 && X.HIGHLIGHT.reducedPulse === 0.85, 'highlight: 30% dim, 10% pop, 1.25 Hz pulse (static with reduced motion)');
ok(dna.includes('uShell,1') && view.includes('uShell, 1') && read('dna-xr.js').includes('uShell, 1'), 'a second inflated shell draw runs only while something is highlighted');
ok(dna.includes('reduced.matches') && view.includes('reduced.matches') && read('dna-xr.js').includes('prefers-reduced-motion'), 'the highlight pulse stays still when reduced motion is on');

// 9. Wiring, privacy and runtime rules
const xrSrc = read('dna-xr.js'), lesson = read('index.html'), gen = fs.readFileSync(new URL('../index.html', here), 'utf8');
ok(/id="enter-vr"[^>]*hidden/.test(lesson) && /id="dna-vr"[^>]*hidden/.test(gen), 'Enter VR buttons start hidden (shown only when immersive-vr is supported)');
ok(xrSrc.includes("isSessionSupported('immersive-vr')") && xrSrc.includes("requestSession('immersive-vr'"), 'VR mode feature-detects and requests immersive-vr');
ok(xrSrc.includes('xrCompatible: true') && xrSrc.includes('XRWebGLLayer') && xrSrc.includes('pose.views'), 'stereo render through an XRWebGLLayer per view');
ok(xrSrc.includes("'local-floor'") && xrSrc.includes("'hand-tracking'"), 'local-floor space with hand tracking requested');
ok(!/fetch\(|https?:\/\/|import\(['"]http/.test(xrSrc), 'VR module makes no network requests and loads no remote code');
ok(read('extras.js').includes("from './dna-xr.js'") && read('dna-preview.js').includes("import('./dna-xr.js')"), 'lesson and Genetics preview both load the local VR module');
ok(dna.includes('window.__dnaData={data:data.data,count:data.count}'), 'lesson shares its parsed model with VR (no second GLB copy)');
for (const [name, html] of [['lesson', lesson], ['genetics', gen]]) ok(/<meta name="robots" content="noindex,nofollow">/.test(html) && !/googletagmanager|gtag\(|analytics/i.test(html), name + ' stays noindex with no trackers');
ok(lesson.includes('id="hive-depth"') && gen.includes('id="hive-depth"'), 'compact depth banner host kept on both pages');
ok(/html\.is-quest[^{]*\.legend \.legend-btn[^{]*\{min-height:44px;min-width:44px\}/.test(read('dna.css')), 'Quest 2D: legend and controls get 44px targets');

// 10. Scale: default, clamp, two-hand pinch, buttons, labels, panel placement, face clearance
ok(X.clampScale(0, X.SCALE.default) === X.SCALE.min && X.clampScale(99, X.SCALE.default) === X.SCALE.max, 'scale clamps to 0.3 m and 3 m');
ok(Math.abs(X.scaleFromPinch(0.3, X.SCALE.default, 0.3 * X.SCALE.step) - X.SCALE.default * X.SCALE.step) < 1e-9, 'two-hand pull-apart scales by the change in hand distance');
ok(Math.abs(X.scaleFromPinch(0.4, X.SCALE.default, 0.4 / X.SCALE.step) - X.SCALE.default / X.SCALE.step) < 1e-9, 'two-hand pinch-together shrinks by the same rule');
const far = X.scaleFromPinch(0.2, X.SCALE.default, 8);
ok(Math.abs(far - X.SCALE.max) < 1e-9, 'two-hand scaling cannot pass the 3 m cap');
const tiny = X.scaleFromPinch(0.8, X.SCALE.default, 0.01);
ok(Math.abs(tiny - X.SCALE.min) < 1e-9, 'two-hand scaling cannot pass the 0.3 m floor');
const close = [0, 1.6, -0.55], c0 = X.LAYOUT.center, grown = X.clampScale(X.SCALE.max, X.SCALE.default, close, c0);
ok(X.radiusOf(grown) + X.SCALE.faceClearance <= Math.hypot(close[0] - c0[0], close[2] - c0[2]) + 1e-6 && grown < X.SCALE.max, 'scale-up stops before the helix grows into the viewer\'s face');
const inside = [0.12, 1.6, c0[2]], held = X.clampScale(X.SCALE.min, X.SCALE.max, inside, c0);
ok(X.radiusOf(held) >= Math.hypot(inside[0] - c0[0], inside[2] - c0[2]) + X.SCALE.faceClearance - 1e-6 && held > X.SCALE.min, 'scale-down stops before the inner wall shrinks onto a viewer standing inside');
const lsMin = X.labelSize(X.SCALE.min), lsDef = X.labelSize(X.SCALE.default), lsMax = X.labelSize(X.SCALE.max);
ok(lsMin.w < lsDef.w && lsDef.w < lsMax.w && lsMin.w >= 0.14 && lsMax.w <= 0.4, 'labels scale softly and stay in a readable range');
const atMax = X.panelPlacement(X.SCALE.max), rMax = X.radiusOf(X.SCALE.max);
ok(Math.hypot(atMax[0] - c0[0], atMax[2] - c0[2]) >= rMax + X.LAYOUT.panel.w / 2, 'at 3 m the panel sits clear of the grown helix');
ok(atMax[0] > X.panelPlacement(X.SCALE.default)[0], 'the panel moves aside as the helix grows');
ok(/Reset size|both hands/.test(X.panelCopy({ highlight: false, bases: [] }, 1).body), 'idle panel explains two-hand resize and Reset size');
ok(xrSrc.includes('scaleFromPinch') && xrSrc.includes("setScale(scaleFromPinch(") && xrSrc.includes("'hands'"), 'two-hand pinch/grip drives scale in the session');
ok(xrSrc.includes("id === 'smaller'") && xrSrc.includes("id === 'larger'") && xrSrc.includes("id === 'reset-size'"), 'panel −, + and Reset size buttons change the scale');
ok(xrSrc.includes('scale: S.scale') && xrSrc.includes("st.scale != null"), 'scale is carried out of VR and restored on re-enter');
console.log(`${n} VR checks passed`);
