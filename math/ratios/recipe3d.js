/* Ratios lab · 3D kitchen. Recipe rounds: every batch is a tray of real ingredients that lands on the counter, and two
   measuring columns climb one batch-step at a time, so both amounts always stay in the batch's ratio.
   Paint rounds: scoops fly from the blue and yellow cans into a bucket; the paint takes the shade of the mix, and the
   scoops stack beside it as copies of the target mix when the shade is the same.
   In a lesson (?embed=1) the lesson's buttons drive it; standalone and in VR it plays the lesson's rounds by itself. */
import { createLab3D, THREE, HONEY, LEVEL, OFF, QA, QB } from '/math/labs/lab3d.js';

const E = window.HiveRatios, M = window.HiveRatio3D;
const view = document.getElementById('view');
let st = null;           // { round, mode, unit, count, split } or { round, mode:'paint', blue, yellow, targetOnly }
let roundIdx = 0;

const lab = createLab3D({
  view, target: [0.25, 0.6, 0], dist: 7.2, fitAspect: 1.55, camDir: [0, 0.5, 1], tableRadius: 3.35, shadowBox: 4.5,
  panelPos: [0, 3.55, -1.2], previewLift: 0.8,
  previewRays: [[[-1.2, 0.6, 3.4], [-1.0, 0.15, 0.4]], [[1.6, 0.6, 3.4], [2.2, 0.9, 0]]],
  pickables: () => [trayGroup, cans, bucketMine],
  onPick: (hit) => pickAction(hit),
  onNext: () => { if (!lab.EMBED) startRound(roundIdx + 1); },
  // Quest hands: carry a tray off the table to take that batch away; pour a paint can into your bucket for a scoop
  grabbables: () => (lab.EMBED || !st ? [] : st.mode === 'recipe' ? trays.map((t) => t.g) : (st.targetOnly ? [] : [canBlue, canYellow])),
  onDrop: (obj, wp, hand, cancelled) => (cancelled ? false : dropAction(obj, wp)),
  onReducedChange: () => { snapAll(); }
});
const { scene, rig, mats } = lab;

/* ---------------- ingredients (a: gold square key, b: cyan round key, as in the lesson's legend) ---------------- */
const G = {
  cup: new THREE.CylinderGeometry(0.07, 0.06, 0.11, 24, 1, true),
  cupBase: new THREE.CircleGeometry(0.06, 24),
  fill: new THREE.CylinderGeometry(0.064, 0.058, 0.08, 24),
  plate: new THREE.CylinderGeometry(0.085, 0.07, 0.016, 28),
  pancake: new THREE.CylinderGeometry(0.06, 0.062, 0.022, 24),
  lemon: new THREE.SphereGeometry(0.07, 20, 14),
  bowl: new THREE.SphereGeometry(0.075, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
  nug: new THREE.IcosahedronGeometry(0.022, 0),
  bubble: new THREE.SphereGeometry(0.012, 8, 6)
};
const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 0.0, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0, side: THREE.DoubleSide });
const M3 = {
  flour: new THREE.MeshStandardMaterial({ color: 0xfbf7ee, roughness: 0.9 }),
  pancake: new THREE.MeshStandardMaterial({ color: 0xd99a45, roughness: 0.7 }),
  lemon: new THREE.MeshStandardMaterial({ color: 0xffd23a, roughness: 0.55 }),
  water: new THREE.MeshStandardMaterial({ color: QB, roughness: 0.15, transparent: true, opacity: 0.85 }),
  nut: new THREE.MeshStandardMaterial({ color: 0xc8955a, roughness: 0.7 }),
  raisin: new THREE.MeshStandardMaterial({ color: 0x3b2140, roughness: 0.6 }),
  juice: new THREE.MeshStandardMaterial({ color: 0xffb02e, roughness: 0.2, transparent: true, opacity: 0.9 }),
  bubble: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1 })
};
function cupWith(rimMat, fillMat) {
  const g = new THREE.Group();
  const c = new THREE.Mesh(G.cup, rimMat); c.position.y = 0.055; g.add(c);
  const b = new THREE.Mesh(G.cupBase, rimMat); b.rotation.x = -Math.PI / 2; b.position.y = 0.001; g.add(b);
  if (fillMat) { const f = new THREE.Mesh(G.fill, fillMat); f.position.y = 0.045; g.add(f); }
  return g;
}
function bowlWith(bowlMat, nugMat) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(G.bowl, bowlMat); b.position.y = 0.075; b.rotation.x = Math.PI; g.add(b);
  for (let i = 0; i < 6; i++) { const n = new THREE.Mesh(G.nug, nugMat); const a = i / 6 * Math.PI * 2; n.position.set(Math.cos(a) * 0.035, 0.08, Math.sin(a) * 0.035); n.rotation.set(a, a * 2, 0); g.add(n); }
  const top = new THREE.Mesh(G.nug, nugMat); top.position.y = 0.095; g.add(top);
  return g;
}
const THEMES = {
  pancakes: { a: () => cupWith(mats.a, M3.flour), b: () => { const g = new THREE.Group(); const p = new THREE.Mesh(G.plate, mats.b); p.position.y = 0.008; g.add(p); for (let i = 0; i < 3; i++) { const k = new THREE.Mesh(G.pancake, M3.pancake); k.position.y = 0.027 + i * 0.022; g.add(k); } return g; } },
  lemonade: { a: () => { const g = new THREE.Group(); const l = new THREE.Mesh(G.lemon, M3.lemon); l.scale.set(1.15, 0.85, 0.85); l.position.y = 0.06; g.add(l); return g; }, b: () => { const g = cupWith(glass, M3.water); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.006, 6, 24), mats.b); ring.rotation.x = Math.PI / 2; ring.position.y = 0.11; g.add(ring); return g; } },
  'trail-mix': { a: () => bowlWith(mats.a, M3.nut), b: () => bowlWith(mats.b, M3.raisin) },
  'fruit-punch': { a: () => { const g = cupWith(glass, M3.juice); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.006, 6, 24), mats.a); ring.rotation.x = Math.PI / 2; ring.position.y = 0.11; g.add(ring); return g; },
    b: () => { const g = cupWith(glass, M3.water); for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(G.bubble, M3.bubble); s.position.set((i % 2 - 0.5) * 0.04, 0.04 + i * 0.015, (i < 2 ? -1 : 1) * 0.02); g.add(s); } return g; } }
};
function token(roundId, k) {
  const th = THEMES[roundId] || THEMES.pancakes;
  const t = th[k](); t.scale.setScalar(1.45); t.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return t;
}

/* ---------------- recipe: trays and the two measuring columns ---------------- */
const recipeRoot = new THREE.Group(); rig.add(recipeRoot);
const trayGroup = new THREE.Group(); recipeRoot.add(trayGroup);
const trayMat = new THREE.MeshStandardMaterial({ color: 0x1f2026, metalness: 0.5, roughness: 0.45 });
let trays = [];             // { g, drop:{x,v}, x, z, scale, gone }
let trayKey = '';
function buildTray(r, unit, split) {
  const t = M.traySize(unit), g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(t.w, 0.035, t.d), trayMat); base.position.y = 0.018; base.castShadow = base.receiveShadow = true; g.add(base);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(t.w + 0.02, 0.012, t.d + 0.02), split ? mats.b : mats.brass); edge.position.y = 0.006; g.add(edge);
  const slots = M.tokenSlots(unit);
  for (const k of ['a', 'b']) for (const p of slots[k]) { const tk = token(r.id, k); tk.position.set(p[0], 0.036, p[1]); g.add(tk); }
  g.userData.tray = true;
  return g;
}
const COL_X = { a: 1.45, b: 2.45 };
const columns = {};
for (const k of ['a', 'b']) {
  const g = new THREE.Group(); g.position.set(COL_X[k], 0, -0.2); recipeRoot.add(g);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, M.TOWER_MAX, 40, 1, true), glass); tube.position.y = M.TOWER_MAX / 2 + 0.08; g.add(tube);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.08, 40), mats.dark); foot.position.y = 0.04; foot.castShadow = true; g.add(foot);
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 1, 40), new THREE.MeshStandardMaterial({ color: k === 'a' ? QA : QB, roughness: 0.25, metalness: 0.05, emissive: k === 'a' ? 0x3a2a00 : 0x002a33 }));
  liquid.position.y = 0.08; liquid.scale.y = 0.0001; g.add(liquid);
  const ticks = new THREE.Group(); g.add(ticks);
  const lab2 = lab.label({ scale: 1.0, w: 640, h: 128 }); lab2.position.set(0, 0, 0.1); g.add(lab2);
  columns[k] = { g, liquid, ticks, label: lab2, h: { x: 0, v: 0 } };
}
const goalRing = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.022, 10, 48), new THREE.MeshStandardMaterial({ color: HONEY, emissive: HONEY, emissiveIntensity: 0.8 }));
goalRing.rotation.x = Math.PI / 2; recipeRoot.add(goalRing);
const goalTag = lab.label({ scale: 0.75 }); recipeRoot.add(goalTag);
const countTag = lab.label({ scale: 1.5 }); countTag.position.set(-0.8, 1.05, -0.9); recipeRoot.add(countTag);
const tickGeo = new THREE.TorusGeometry(0.205, 0.006, 6, 40);
const tickMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });

let hUnit = 0.1;
function showRecipe(next, instant) {
  const r = E.ROUNDS.find((x) => x.id === next.round);
  const unit = { a: +next.unit.a, b: +next.unit.b }, count = Math.max(1, Math.min(60, +next.count || 1)), split = !!next.split;
  const prev = st && st.mode === 'recipe' && st.round === r.id ? st : null;
  st = { round: r.id, mode: 'recipe', unit, count, split };
  recipeRoot.visible = true; paintRoot.visible = false;
  hUnit = M.unitHeight(r, E.solve);
  const key = r.id + '|' + unit.a + ':' + unit.b;
  const L = M.trayLayout(count, unit);
  if (key !== trayKey) { // a new round, or the batch was cut in half: lay out fresh trays
    for (const t of trays) trayGroup.remove(t.g);
    trays = [];
    trayKey = key;
  }
  while (trays.length > L.length) { const t = trays.pop(); trayGroup.remove(t.g); }
  const cutNow = prev && prev.unit.a !== unit.a;
  for (let i = 0; i < L.length; i++) {
    if (!trays[i]) {
      const g = buildTray(r, unit, split); trayGroup.add(g);
      const fresh = !instant && !lab.reduced() && (prev || i === 0 || true);
      const startY = fresh ? (cutNow ? 0.35 : 1.1 + i * 0.04) : 0;
      trays[i] = { g, drop: { x: startY, v: 0 } };
    }
    Object.assign(trays[i], L[i]);
    trays[i].g.position.set(L[i].x, trays[i].drop.x, L[i].z); trays[i].g.scale.setScalar(L[i].scale);
  }
  // column ticks: one ring for every batch step, so the two columns climb in matching steps
  for (const k of ['a', 'b']) {
    const c = columns[k]; c.ticks.clear();
    for (let n = 1; n * unit[k] * hUnit <= M.TOWER_MAX + 1e-9 && n <= 40; n++) { const t = new THREE.Mesh(tickGeo, tickMat); t.rotation.x = Math.PI / 2; t.position.y = 0.08 + n * unit[k] * hUnit; c.ticks.add(t); }
  }
  const gk = E.givenKey(r);
  goalRing.position.set(COL_X[gk], 0.08 + Math.min(M.TOWER_MAX, r.given * hUnit), -0.2);
  goalTag.position.set(COL_X[gk] + (gk === 'a' ? -0.5 : 0.5), goalRing.position.y, -0.2);
  goalTag.userData.set('goal ' + r.given);
  if (instant || lab.reduced()) snapAll();
  updateLabels(); updateReadout(); lab.wake();
}
function updateLabels() {
  if (!st || st.mode !== 'recipe') return;
  const r = E.ROUNDS.find((x) => x.id === st.round), t = E.totals(r, st.unit, st.count);
  for (const k of ['a', 'b']) {
    const c = columns[k];
    c.label.userData.set(L_fmt(t[k]) + ' ' + (t[k] === 1 ? r.names[k + 'One'] : r.names[k]), k === 'a' ? 'rgba(255,211,107,.9)' : 'rgba(94,200,229,.9)');
    c.label.position.y = 0.08 + Math.max(Math.min(M.TOWER_MAX, t[k] * hUnit) + 0.2, M.TOWER_MAX + 0.28);
  }
  countTag.userData.set(st.count + ' ' + (st.split ? 'small batch' : 'batch') + (st.count === 1 ? '' : 'es') + (st.count > M.MAX_TRAYS ? ' (' + M.MAX_TRAYS + ' shown)' : ''));
}
function L_fmt(n) { return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100); }

/* ---------------- paint: two buckets, two cans, flying scoops ---------------- */
const paintRoot = new THREE.Group(); paintRoot.visible = false; rig.add(paintRoot);
function bucket(x) {
  const g = new THREE.Group(); g.position.set(x, 0, 0);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.52, M.BUCKET_H + 0.1, 48, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0, side: THREE.DoubleSide, depthWrite: false }));
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.535, 0.525, 0.06, 48, 1, true), mats.brass); band.position.y = 0.03; g.add(band);
  wall.position.y = (M.BUCKET_H + 0.1) / 2; wall.castShadow = true; g.add(wall);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(0.52, 48), mats.dark); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.01; g.add(floor);
  const rimm = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.02, 8, 64), mats.brass); rimm.rotation.x = Math.PI / 2; rimm.position.y = M.BUCKET_H + 0.1; g.add(rimm);
  const paint = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 48), new THREE.MeshStandardMaterial({ color: 0x2a2b31, roughness: 0.28, metalness: 0.0 }));
  paint.position.y = 0.01; paint.scale.y = 0.0001; g.add(paint);
  const tag = lab.label({ scale: 1.5, w: 768 }); tag.position.set(0, M.BUCKET_H + 0.42, 0); g.add(tag);
  const stack = new THREE.Group(); stack.position.set(0, 0, 0.95); g.add(stack);
  paintRoot.add(g);
  return { g, paint, tag, stack, level: { x: 0, v: 0 }, color: [42, 43, 49] };
}
const bTarget = bucket(-1.75), bMine = bucket(0.35);
const bucketMine = bMine.g;
function can(x, z, color, name) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.userData.can = name;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.5, 36), new THREE.MeshStandardMaterial({ color: 0xcfcac0, metalness: 0.85, roughness: 0.3 })); body.position.y = 0.25; body.castShadow = true; g.add(body);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.265, 0.265, 0.24, 36), new THREE.MeshStandardMaterial({ color, roughness: 0.5 })); band.position.y = 0.26; g.add(band);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.02, 36), new THREE.MeshStandardMaterial({ color, roughness: 0.3 })); top.position.y = 0.505; g.add(top);
  g.traverse((o) => { o.userData.can = name; });
  return g;
}
const BLUE_HEX = 0x054df2, YELLOW_HEX = 0xfce005;
const cans = new THREE.Group(); paintRoot.add(cans);
const canBlue = can(2.15, -0.55, BLUE_HEX, 'blue'), canYellow = can(2.15, 0.55, YELLOW_HEX, 'yellow');
cans.add(canBlue, canYellow);
const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 14), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: OFF, emissiveIntensity: 1.6 }));
lamp.position.set(-0.7, 0.45, 0); paintRoot.add(lamp);
const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.04, 0.38, 12), mats.brass); lampPost.position.set(-0.7, 0.19, 0); paintRoot.add(lampPost);
const verdictTag = lab.label({ scale: 1.3, w: 768 }); verdictTag.position.set(-0.7, 0.8, 0.5); paintRoot.add(verdictTag);
const cubeGeo = new THREE.BoxGeometry(0.13, 0.13, 0.13);
const cubeMat = { blue: new THREE.MeshStandardMaterial({ color: BLUE_HEX, roughness: 0.5 }), yellow: new THREE.MeshStandardMaterial({ color: YELLOW_HEX, roughness: 0.5 }) };
let shown = { blue: 0, yellow: 0 };   // scoops that have landed in your bucket
let flying = [];                       // { mesh, from, to, u, color }
function fillStack(stack, blue, yellow) {
  stack.clear();
  const cols = M.scoopColumns(blue, yellow, E.simplest);
  const w = 0.17, n = cols.length;
  cols.forEach((c, i) => {
    let y = 0.065;
    const x = (i - (n - 1) / 2) * w;
    for (let b = 0; b < c.blue; b++) { const m = new THREE.Mesh(cubeGeo, cubeMat.blue); m.position.set(x, y, 0); m.castShadow = true; stack.add(m); y += 0.135; }
    for (let k = 0; k < c.yellow; k++) { const m = new THREE.Mesh(cubeGeo, cubeMat.yellow); m.position.set(x, y, 0); m.castShadow = true; stack.add(m); y += 0.135; }
  });
}
function showPaint(next, instant) {
  const r = E.ROUNDS.find((x) => x.id === next.round);
  const blue = Math.max(0, Math.min(r.max, +next.blue || 0)), yellow = Math.max(0, Math.min(r.max, +next.yellow || 0));
  const prev = st && st.mode === 'paint' && st.round === r.id ? st : null;
  st = { round: r.id, mode: 'paint', blue, yellow, targetOnly: !!next.targetOnly };
  recipeRoot.visible = false; paintRoot.visible = true;
  bMine.g.visible = !st.targetOnly; cans.visible = !st.targetOnly; lamp.visible = lampPost.visible = verdictTag.visible = !st.targetOnly;
  bTarget.g.position.x = st.targetOnly ? -0.2 : -1.75;
  const tc = E.mixColor(r.base.blue, r.base.yellow);
  bTarget.paint.material.color.setRGB(tc.r / 255, tc.g / 255, tc.b / 255, THREE.SRGBColorSpace);
  bTarget.level.x = M.bucketLevel(r.base.blue + r.base.yellow, r.max);
  bTarget.tag.userData.set('Target · ' + r.base.blue + ' blue : ' + r.base.yellow + ' yellow');
  fillStack(bTarget.stack, r.base.blue, r.base.yellow);
  if (!prev || instant || lab.reduced()) { flying.forEach((f) => paintRoot.remove(f.mesh)); flying = []; shown = { blue, yellow }; }
  else {
    for (const k of ['blue', 'yellow']) {
      const pending = flying.filter((f) => f.color === k).length;
      let diff = st[k] - (shown[k] + pending);
      while (diff > 0) { launch(k, flying.length); diff--; }
      if (diff < 0) { // taking scoops out happens at once
        let take = -diff;
        for (let i = flying.length - 1; i >= 0 && take > 0; i--) if (flying[i].color === k) { paintRoot.remove(flying[i].mesh); flying.splice(i, 1); take--; }
        shown[k] = Math.max(0, shown[k] - take);
      }
    }
  }
  refreshMine(instant || lab.reduced() || !prev);
  updateReadout(); lab.wake();
}
const blobGeo = new THREE.SphereGeometry(0.08, 16, 12);
function launch(k, i) {
  const from = (k === 'blue' ? canBlue : canYellow).position.toArray(); from[1] = 0.62;
  const to = [bMine.g.position.x + (Math.random() - 0.5) * 0.3, M.BUCKET_H * 0.9, (Math.random() - 0.5) * 0.3];
  const m = new THREE.Mesh(blobGeo, cubeMat[k]); m.position.fromArray(from); paintRoot.add(m);
  flying.push({ mesh: m, from, to, u: -i * 0.12, color: k });
}
function refreshMine(snap) {
  const r = E.ROUNDS.find((x) => x.id === st.round);
  const n = shown.blue + shown.yellow;
  const lvl = M.bucketLevel(n, r.max);
  if (snap) bMine.level.x = lvl;
  const c = E.mixColor(shown.blue, shown.yellow);
  bMine.targetColor = [c.r, c.g, c.b];
  if (snap) bMine.color = bMine.targetColor.slice();
  bMine.tag.userData.set('Your mix · ' + shown.blue + ' blue : ' + shown.yellow + ' yellow');
  fillStack(bMine.stack, shown.blue, shown.yellow);
  const v = E.verdict(r.base, { blue: shown.blue, yellow: shown.yellow });
  const col = v === 'same' ? LEVEL : (v === 'close' ? HONEY : OFF);
  lamp.material.emissive.setHex(col);
  verdictTag.userData.set(VERDICT[v], v === 'same' ? 'rgba(126,226,168,.9)' : undefined);
}
const VERDICT = { empty: 'Empty bucket', same: 'Same shade', close: 'Close, but not the same', different: 'Different shade' };

/* ---------------- motion ---------------- */
lab.onFrame((dt, reduced) => {
  let moving = false;
  if (st && st.mode === 'recipe') {
    for (const t of trays) {
      if (t.drop.x !== 0 || t.drop.v !== 0) {
        if (reduced) { t.drop.x = 0; t.drop.v = 0; }
        else { t.drop.v -= 9.81 * dt; t.drop.x += t.drop.v * dt; if (t.drop.x <= 0) { t.drop.x = 0; t.drop.v = Math.abs(t.drop.v) < 0.5 ? 0 : -t.drop.v * 0.3; } moving = true; }
        t.g.position.y = t.drop.x;
      }
    }
    const r = E.ROUNDS.find((x) => x.id === st.round), tot = E.totals(r, st.unit, st.count);
    for (const k of ['a', 'b']) {
      const c = columns[k], target = M.towerHeight(tot[k], hUnit);
      if (reduced) { c.h.x = target; c.h.v = 0; } else M.spring(c.h, target, dt, 40, 0.8);
      if (!M.springSettled(c.h, target)) moving = true;
      c.liquid.scale.y = Math.max(0.0001, c.h.x); c.liquid.position.y = 0.08 + c.h.x / 2;
    }
  } else if (st && st.mode === 'paint') {
    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i];
      f.u += dt * 1.6; moving = true;
      if (f.u < 0) { f.mesh.visible = false; continue; }
      f.mesh.visible = true;
      f.mesh.position.fromArray(M.arc(f.from, f.to, Math.min(1, f.u), 0.9));
      if (f.u >= 1) { paintRoot.remove(f.mesh); flying.splice(i, 1); shown[f.color]++; refreshMine(false); updateReadout(); }
    }
    const r = E.ROUNDS.find((x) => x.id === st.round);
    for (const b of [bTarget, bMine]) {
      const target = b === bMine ? M.bucketLevel(shown.blue + shown.yellow, r.max) : b.level.x;
      if (b === bMine) { if (reduced) { b.level.x = target; b.level.v = 0; } else M.spring(b.level, target, dt, 30, 0.9); if (!M.springSettled(b.level, target)) moving = true; }
      b.paint.scale.y = Math.max(0.0001, b.level.x); b.paint.position.y = 0.01 + b.level.x / 2;
    }
    if (bMine.targetColor) {
      bMine.color = reduced ? bMine.targetColor.slice() : M.lerpColor(bMine.color, bMine.targetColor, Math.min(1, dt * 5));
      if (bMine.color.some((v, i) => v !== bMine.targetColor[i])) moving = true;
      bMine.paint.material.color.setRGB(bMine.color[0] / 255, bMine.color[1] / 255, bMine.color[2] / 255, THREE.SRGBColorSpace);
    }
  }
  return moving;
});
function snapAll() {
  for (const t of trays) { t.drop.x = 0; t.drop.v = 0; t.g.position.y = 0; }
  if (st && st.mode === 'paint') { flying.forEach((f) => paintRoot.remove(f.mesh)); flying = []; shown = { blue: st.blue, yellow: st.yellow }; refreshMine(true); }
  lab.wake();
}

/* ---------------- readout (side panel and the VR panel) ---------------- */
const $ = (id) => document.getElementById(id);
function readout() {
  const r = E.ROUNDS.find((x) => x.id === st.round);
  const title = 'STRETCH THE RECIPE' + (lab.EMBED ? '' : ' · ROUND ' + (roundIdx + 1) + ' OF ' + E.ROUNDS.length);
  if (st.mode === 'recipe') {
    const gk = E.givenKey(r), t = E.totals(r, st.unit, st.count);
    const reached = E.reached(r, st.unit, st.count), over = t[gk] > r.given;
    return { title, big: st.count + ' ' + (st.split ? 'small batch' : 'batch') + (st.count === 1 ? '' : 'es') + ': ' + L_fmt(t.a) + ' ' + r.names.a + ' and ' + L_fmt(t.b) + ' ' + r.names.b,
      rows: [['Goal', r.given + ' ' + r.names[gk]], ['You want', 'the ' + r.names[r.ask]]],
      k: [r.names.a, r.names.b], v: [L_fmt(t.a), L_fmt(t.b)],
      status: reached ? 'You reached it' : (over ? 'A bit too far' : 'Goal: ' + r.given + ' ' + r.names[gk]), ok: reached,
      help: 'Trigger: add a batch, or take a tray away · Grip: lift a tray off the table · A: next round · B: reset view' };
  }
  const v = E.verdict(r.base, { blue: shown.blue, yellow: shown.yellow });
  return { title, big: 'Your mix: ' + st.blue + ' blue : ' + st.yellow + ' yellow',
    rows: [['Target', r.base.blue + ' blue : ' + r.base.yellow + ' yellow'], ['In all', (st.blue + st.yellow) + ' scoops' + (r.goal === 'total' ? ' (make ' + r.total + ')' : '')]],
    k: ['Blue scoops', 'Yellow scoops'], v: [String(st.blue), String(st.yellow)],
    status: VERDICT[v], ok: v === 'same',
    help: 'Trigger: a can adds a scoop, your bucket starts over · Grip: pour a can into your bucket · A: next round' };
}
function updateReadout() {
  if (!st) return;
  const p = readout();
  lab.drawPanel(p);
  if (lab.EMBED) return;
  $('rnum').textContent = String(roundIdx + 1); $('rtot').textContent = String(E.ROUNDS.length);
  $('rtitle').textContent = E.ROUNDS[roundIdx].title;
  $('big').textContent = p.big;
  $('k1').textContent = p.k[0]; $('k2').textContent = p.k[1]; $('v1').textContent = p.v[0]; $('v2').textContent = p.v[1];
  const s = $('state'); s.textContent = p.status; s.className = 's3-state ' + (p.ok ? 'is-level' : '');
  const recipe = st.mode === 'recipe', r = E.ROUNDS[roundIdx];
  $('recipeBtns').hidden = !recipe; $('paintBtns').hidden = recipe;
  if (recipe) { $('less').disabled = st.count <= 1; $('cut').hidden = !r.needsSplit; $('cut').disabled = !E.canSplit(st.unit); }
  $('help').textContent = recipe ? 'Click the counter to add a batch. Click a tray to take one away. In VR: trigger does the same · grip picks things up · A goes to the next round.'
    : 'Click a paint can to add a scoop. Click your bucket to start over. In VR: trigger does the same · grip picks things up · A goes to the next round.';
}

/* ---------------- standalone play ---------------- */
function startRound(i, instant) {
  roundIdx = (i + E.ROUNDS.length) % E.ROUNDS.length;
  const r = E.ROUNDS[roundIdx];
  if (r.kind === 'recipe') showRecipe({ round: r.id, unit: { a: r.batch.a, b: r.batch.b }, count: 1, split: false }, instant);
  else showPaint({ round: r.id, blue: r.base.blue, yellow: r.base.yellow }, instant);
}
function addBatch(d) { if (st.mode !== 'recipe') return; const c = st.count + d; if (c < 1 || c > 60) return; showRecipe({ ...st, count: c }); }
function cutHalf() { if (st.mode !== 'recipe' || !E.canSplit(st.unit)) return; showRecipe({ ...st, unit: { a: st.unit.a / 2, b: st.unit.b / 2 }, count: st.count * 2, split: true }); }
function scoop(k, d) { if (st.mode !== 'paint') return; const r = E.ROUNDS[roundIdx]; const v = st[k] + d; if (v < 0 || v > r.max) return; showPaint({ ...st, [k]: v }); }
function dropAction(obj, wp) {
  if (lab.EMBED || !st) return false;
  const p = rig.worldToLocal(wp.clone());
  if (st.mode === 'recipe' && obj.userData.tray) {
    const offTable = Math.hypot(p.x, p.z) > 3.35 || p.y < -0.35;
    if (offTable && st.count > 1) { addBatch(-1); return true; }     // carried away: one batch fewer
    return false;                                                    // set down on the table: it slides back into its row
  }
  if (st.mode === 'paint' && obj.userData.can) {
    const b = bMine.g.position;
    if (Math.hypot(p.x - b.x, p.z - b.z) < 0.8 && p.y > 0.2) scoop(obj.userData.can, 1);   // poured into your bucket
    return false;                                                    // the can goes back to its spot
  }
  return false;
}
function pickAction(hit) {
  if (lab.EMBED || !st) return;
  const o = hit && hit.object;
  if (st.mode === 'recipe') {
    let n = o; while (n && !n.userData.tray) n = n.parent;
    if (n) addBatch(-1); else addBatch(1);
  } else {
    if (o && o.userData.can) scoop(o.userData.can, 1);
    else if (o) { let n = o; while (n && n !== bucketMine) n = n.parent; if (n) { const r = E.ROUNDS[roundIdx]; showPaint({ round: r.id, blue: r.base.blue, yellow: r.base.yellow }); } }
  }
}
if (!lab.EMBED) {
  $('add').addEventListener('click', () => addBatch(1));
  $('less').addEventListener('click', () => addBatch(-1));
  $('cut').addEventListener('click', cutHalf);
  document.querySelectorAll('[data-paint]').forEach((b) => b.addEventListener('click', () => scoop(b.dataset.paint, +b.dataset.d)));
  $('reset').addEventListener('click', () => startRound(roundIdx));
  $('next').addEventListener('click', () => startRound(roundIdx + 1));
  lab.setupVRButton($('vr'));
  const q = E.ROUNDS.findIndex((r) => r.id === lab.QS.get('round'));
  startRound(q >= 0 ? q : 0, true);
}
lab.start((p) => {
  if (!p || !E.ROUNDS.some((r) => r.id === p.round)) return;
  roundIdx = E.ROUNDS.findIndex((r) => r.id === p.round);
  if (p.mode === 'paint') showPaint(p, false); else if (p.unit) showRecipe(p, false);
});
window.__lab3d = { state: () => st, busy: lab.busy, shown: () => shown };
