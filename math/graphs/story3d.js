/* Graph Stories lab · 3D walks. A walker crosses a 3D hill or walks a track from home, two walkers race, or taxis drive
   a road with a coin stack for the fare, while a graph board behind them draws the same story as it happens.
   In a lesson (?embed=1) the lesson's time slider, steppers and Play drive it; standalone and in VR it plays the rounds. */
import { createLab3D, THREE, HONEY, AMBER, LEVEL, QA, QB } from '/math/labs/lab3d.js';

const E = window.HiveGraphs, M = window.HiveGraph3D;
const view = document.getElementById('view');
// the full-screen page on a phone: a closer camera, so the walk and the board are easy to read
const PHONE_FULL = !document.documentElement.classList.contains('embed') && Math.min(window.innerWidth, window.innerHeight) <= 600;
const SCENE_OF = { hill: 'hill', stop: 'track', rate: 'race', draw: 'track', taxi: 'taxi', plans: 'taxi' };
let model = null;          // { round, t, km, who, t1, t2, pts }
let roundIdx = 0, playing = false;

const lab = createLab3D({
  view, target: [0.1, 0.85, -0.3], dist: PHONE_FULL ? 5.6 : 6.7, fitAspect: PHONE_FULL ? 1.35 : 1.55, camDir: [0, 0.42, 1], tableRadius: 3.4, shadowBox: 4.5,
  panelPos: [0, 3.6, -1.6], previewLift: 0.9,
  previewRays: [[[-1.4, 0.5, 3.4], [-0.6, 0.35, 0]], [[1.6, 0.5, 3.4], [1.2, 1.4, -1.38]]],
  onTrigger: () => { if (!lab.EMBED) triggerAction(); },
  onNext: () => { if (!lab.EMBED) startRound(roundIdx + 1); },
  // Quest hands: drag a taxi along the road to set the kilometres; pick up a walker to look at it (it walks back)
  grabbables: () => grabbablesNow(),
  onGrab: (obj) => { obj.userData.homeQ = obj.quaternion.clone(); },
  onMove: (obj, wp) => dragTaxi(obj, wp),
  onDrop: (obj, wp, hand, cancelled) => dropTaxi(obj, cancelled),
  onReducedChange: () => snap()
});
const { rig, mats } = lab;
const R = () => E.ROUNDS.find((r) => r.id === model.round);

/* ---------------- shared props ---------------- */
function walker(color) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.15 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1b20, roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.18, 6, 14), mat); body.position.y = 0.36; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 18, 14), mat); head.position.y = 0.56; g.add(head);
  const legs = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(0, 0.24, s * 0.04);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.16, 4, 8), dark); leg.position.y = -0.11; pivot.add(leg);
    g.add(pivot); legs.push(pivot);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData.legs = legs; g.userData.phase = 0; g.userData.x = { x: 0, v: 0 };
  return g;
}
function swing(w, travelled, reduced) {
  if (reduced) { w.userData.legs.forEach((l) => { l.rotation.z = 0; }); return; }
  w.userData.phase += travelled * 9;
  const a = Math.sin(w.userData.phase) * 0.5 * Math.min(1, Math.abs(travelled) * 60);
  w.userData.legs[0].rotation.z = a; w.userData.legs[1].rotation.z = -a;
}
function house() {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.42), new THREE.MeshStandardMaterial({ color: 0x2c2e36, roughness: 0.6 })); box.position.y = 0.17; g.add(box);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.26, 4), mats.brass); roof.position.y = 0.47; roof.rotation.y = Math.PI / 4; g.add(roof);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.18), new THREE.MeshStandardMaterial({ color: HONEY, emissive: AMBER, emissiveIntensity: 0.7 })); door.position.set(0, 0.09, 0.211); g.add(door);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const tag = lab.label({ scale: 0.7 }); tag.position.set(0, 0.85, 0); tag.userData.set('Home'); g.add(tag);
  return g;
}
function tree(text) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.3, 10), new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.8 })); trunk.position.y = 0.15; g.add(trunk);
  const top = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), new THREE.MeshStandardMaterial({ color: 0x2f7d52, roughness: 0.7, flatShading: true })); top.position.y = 0.45; g.add(top);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  if (text) { const tag = lab.label({ scale: 0.7 }); tag.position.set(0, 0.92, 0); tag.userData.set(text); g.add(tag); }
  return g;
}
function road(len, width, z) {
  const g = new THREE.Group();
  const r = new THREE.Mesh(new THREE.BoxGeometry(len, 0.02, width), new THREE.MeshStandardMaterial({ color: 0x23252c, roughness: 0.85 })); r.receiveShadow = true; r.position.y = 0.01; g.add(r);
  const dashMat = new THREE.MeshBasicMaterial({ color: HONEY });
  for (let x = -len / 2 + 0.15; x < len / 2; x += 0.4) { const d = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.004, 0.025), dashMat); d.position.set(x + 0.09, 0.022, 0); g.add(d); }
  g.position.z = z;
  return g;
}
function posts(maxV, step, unitText, z, xOf) {
  const g = new THREE.Group();
  for (let v = 0; v <= maxV + 1e-9; v += step) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.16, 0.025), mats.brass); p.position.set(xOf(v), 0.08, z); p.castShadow = true; g.add(p);
    const tag = lab.label({ scale: 0.42, w: 256, h: 96 }); tag.position.set(xOf(v), 0.25, z); tag.userData.set(v + unitText); g.add(tag);
  }
  return g;
}

/* ---------------- the graph board ---------------- */
const BW = 3.9, BH = 2.13;
const boardMesh = lab.canvasPlane(BW, BH, 1100, 600);
boardMesh.position.set(0.1, 1.5, -1.5); rig.add(boardMesh);
const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(BW + 0.1, BH + 0.1, 0.05), mats.dark); boardFrame.position.set(0.1, 1.5, -1.53); boardFrame.castShadow = true; rig.add(boardFrame);
const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 10), mats.brass); leg1.position.set(-1.4, 0.2, -1.53); rig.add(leg1);
const leg2 = leg1.clone(); leg2.position.x = 1.6; rig.add(leg2);
function drawBoard() {
  const r = R(), ax = r.axes, g = boardMesh.userData.ctx, W = 1100, H = 600;
  const B = M.board(ax, W, H, { l: 112, r: 36, t: 34, b: 92 });
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#0c0d11'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(242,169,0,.75)'; g.lineWidth = 6; g.strokeRect(3, 3, W - 6, H - 6);
  g.font = '600 24px Montserrat, system-ui, sans-serif'; g.fillStyle = '#bdb8ad'; g.lineWidth = 1.5;
  for (let v = ax.x.min; v <= ax.x.max + 1e-9; v += ax.x.step) { g.strokeStyle = 'rgba(255,255,255,.12)'; line(g, B.X(v), B.Y(ax.y.min), B.X(v), B.Y(ax.y.max)); g.textAlign = 'center'; g.fillText(String(v), B.X(v), B.Y(ax.y.min) + 32); }
  for (let v = ax.y.min; v <= ax.y.max + 1e-9; v += ax.y.step) { g.strokeStyle = 'rgba(255,255,255,.12)'; line(g, B.X(ax.x.min), B.Y(v), B.X(ax.x.max), B.Y(v)); g.textAlign = 'right'; g.fillText(String(v), B.X(ax.x.min) - 12, B.Y(v) + 8); }
  g.strokeStyle = '#e9e6df'; g.lineWidth = 3; line(g, B.X(ax.x.min), B.Y(ax.y.max), B.X(ax.x.min), B.Y(ax.y.min)); line(g, B.X(ax.x.min), B.Y(ax.y.min), B.X(ax.x.max), B.Y(ax.y.min));
  g.fillStyle = '#e9e6df'; g.font = '700 25px Montserrat, system-ui, sans-serif'; g.textAlign = 'center';
  g.fillText(ax.x.label, B.X((ax.x.min + ax.x.max) / 2), H - 22);
  g.save(); g.translate(36, B.Y((ax.y.min + ax.y.max) / 2)); g.rotate(-Math.PI / 2); g.fillText(ax.y.label, 0, 0); g.restore();
  const sc = SCENE_OF[r.id];
  const poly = (pts, color, w, dash) => { g.strokeStyle = color; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); pts.forEach((p, i) => { const X = B.X(p[0]), Y = B.Y(p[1]); if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.stroke(); g.setLineDash([]); };
  const dot = (x, y, color, rad) => { g.fillStyle = color; g.beginPath(); g.arc(B.X(x), B.Y(y), rad || 11, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#0c0d11'; g.lineWidth = 3; g.stroke(); };
  if (sc === 'hill' || (sc === 'track' && r.kind === 'match')) {
    const tr = M.traceTo(r.truth, model.t, E.valueAt);
    poly(tr, '#F2A900', 7); dot(model.t, E.valueAt(r.truth, model.t), '#ffd36b');
  } else if (sc === 'track') {
    const pts = model.pts || E.leoPoints(E.LEO);
    poly(pts, '#F2A900', 7); if (model.t > 0) dot(model.t, E.valueAt(pts, model.t), '#ffd36b', 9);
  } else if (sc === 'race') {
    const wk = r.walkers, sel = model.who;
    poly(wk.ana.pts, '#ffd36b', sel === 'ben' ? 3 : 7); poly(wk.ben.pts, '#5ec8e5', sel === 'ana' ? 3 : 7);
    if (sel) {
      const m = E.rateBetween(wk[sel].pts, model.t1, model.t2);
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3; g.setLineDash([10, 8]);
      line(g, B.X(m.t1), B.Y(m.d1), B.X(m.t2), B.Y(m.d1)); line(g, B.X(m.t2), B.Y(m.d1), B.X(m.t2), B.Y(m.d2)); g.setLineDash([]);
      g.fillStyle = '#fff'; g.font = '700 24px Montserrat, system-ui, sans-serif'; g.textAlign = 'center';
      g.fillText('run ' + m.run + ' s', (B.X(m.t1) + B.X(m.t2)) / 2, B.Y(m.d1) + 30); g.textAlign = 'left'; g.fillText('rise ' + m.rise + ' m', B.X(m.t2) + 10, (B.Y(m.d1) + B.Y(m.d2)) / 2);
      const c = sel === 'ana' ? '#ffd36b' : '#5ec8e5'; dot(m.t1, m.d1, c, 10); dot(m.t2, m.d2, c, 10);
    } else {
      dot(model.t, E.valueAt(wk.ana.pts, model.t), '#ffd36b', 9); dot(model.t, E.valueAt(wk.ben.pts, model.t), '#5ec8e5', 9);
    }
    g.font = '800 26px Montserrat, system-ui, sans-serif'; g.fillStyle = '#ffd36b'; g.textAlign = 'center'; g.fillText('Ana', B.X(4), B.Y(8) - 12); g.fillStyle = '#5ec8e5'; g.textAlign = 'right'; g.fillText('Ben', B.X(8) - 6, B.Y(8) - 12);
  } else if (sc === 'taxi') {
    const ks = []; for (let k = 0; k <= 8; k++) ks.push(k);
    poly(ks.map((k) => [k, E.cost('A', k)]), '#ffd36b', 6);
    if (r.kind === 'compare') poly(ks.map((k) => [k, E.cost('B', k)]), '#5ec8e5', 6);
    dot(model.km, E.cost('A', model.km), '#ffd36b');
    if (r.kind === 'compare') { dot(model.km, E.cost('B', model.km), '#5ec8e5'); if (model.km === E.equalAt()) { g.strokeStyle = '#7ee2a8'; g.lineWidth = 4; g.beginPath(); g.arc(B.X(model.km), B.Y(E.cost('A', model.km)), 20, 0, Math.PI * 2); g.stroke(); } }
  }
  boardMesh.userData.update();
}
function line(g, x1, y1, x2, y2) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }

/* ---------------- scenes ---------------- */
const roots = {};
for (const k of ['hill', 'track', 'race', 'taxi']) { roots[k] = new THREE.Group(); roots[k].visible = false; rig.add(roots[k]); }
// hill
{
  const s = new THREE.Shape();
  s.moveTo(M.HILL[0][0] - 0.25, -0.001);
  M.HILL.forEach((p) => s.lineTo(p[0], p[1]));
  s.lineTo(M.HILL[3][0] + 0.25, -0.001); s.lineTo(M.HILL[0][0] - 0.25, -0.001);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.9, bevelEnabled: false }); geo.translate(0, 0, -0.45);
  const hill = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x2a3a30, roughness: 0.85 })); hill.castShadow = hill.receiveShadow = true; roots.hill.add(hill);
  const pathPts = M.HILL.map((p) => new THREE.Vector3(p[0], p[1] + 0.006, 0));
  const pathGeo = new THREE.BufferGeometry().setFromPoints(pathPts);
  roots.hill.add(new THREE.Line(pathGeo, new THREE.LineBasicMaterial({ color: HONEY })));
  const h = house(); h.position.set(M.TRACK.x0 - 0.45, 0, 0); h.scale.setScalar(0.85); roots.hill.add(h);
  const t = tree('Park'); t.position.set(M.TRACK.x1 + 0.4, 0, 0); roots.hill.add(t);
}
const wHill = walker(QA); roots.hill.add(wHill);
const tagHill = lab.label({ scale: 1.0 }); roots.hill.add(tagHill);
// track (Sam, Leo)
let trackMax = 8;
const trackRoad = road(M.TRACK.x1 - M.TRACK.x0 + 0.4, 0.5, 0.15); trackRoad.position.x = (M.TRACK.x0 + M.TRACK.x1) / 2; roots.track.add(trackRoad);
let trackPosts = null;
{ const h = house(); h.position.set(M.TRACK.x0 - 0.45, 0, 0.15); roots.track.add(h); }
const wTrack = walker(QA); roots.track.add(wTrack);
const tagTrack = lab.label({ scale: 1.0 }); roots.track.add(tagTrack);
// race (Ana and Ben)
const laneZ = { ana: -0.25, ben: 0.45 };
for (const k of ['ana', 'ben']) { const rd = road(M.TRACK.x1 - M.TRACK.x0 + 0.4, 0.42, laneZ[k]); rd.position.x = (M.TRACK.x0 + M.TRACK.x1) / 2; roots.race.add(rd); }
roots.race.add(posts(8, 2, ' m', 0.78, (v) => M.trackX(v, 8)));
{ const h = house(); h.position.set(M.TRACK.x0 - 0.45, 0, 0.1); roots.race.add(h); const t = tree('Park'); t.position.set(M.TRACK.x1 + 0.4, 0, 0.1); roots.race.add(t); }
const wAna = walker(QA), wBen = walker(QB); roots.race.add(wAna, wBen);
const tagAna = lab.label({ scale: 0.6 }), tagBen = lab.label({ scale: 0.6 }); roots.race.add(tagAna, tagBen);
const ghost = walker(0xffffff); ghost.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.35; } }); roots.race.add(ghost);
const riseBar = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 0.06), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.4 })); roots.race.add(riseBar);
const riseTag = lab.label({ scale: 1.1 }); riseTag.material.depthTest = false; riseTag.renderOrder = 6; // always readable, never hidden behind a walker
roots.race.add(riseTag);
// taxi
const kmX = (k) => M.trackX(k, 8);
const taxiLane = { A: -0.5, B: 0.4 };
const taxiRoads = {};
for (const k of ['A', 'B']) { const rd = road(M.TRACK.x1 - M.TRACK.x0 + 0.4, 0.5, taxiLane[k]); rd.position.x = (M.TRACK.x0 + M.TRACK.x1) / 2; roots.taxi.add(rd); taxiRoads[k] = rd; }
const taxiPosts = posts(8, 1, ' km', 0.95, kmX); roots.taxi.add(taxiPosts);
function car(color) {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, metalness: 0.4, roughness: 0.35 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.26), paint); body.position.y = 0.1; g.add(body);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.22), new THREE.MeshStandardMaterial({ color: 0x1a1b20, metalness: 0.3, roughness: 0.2 })); cab.position.set(-0.02, 0.21, 0); g.add(cab);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.06), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.5 })); sign.position.set(-0.02, 0.28, 0); g.add(sign);
  for (const sx of [-0.16, 0.16]) for (const sz of [-0.13, 0.13]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 16), mats.dark); w.rotation.x = Math.PI / 2; w.position.set(sx, 0.05, sz); g.add(w); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const stack = new THREE.Group(); stack.position.set(-0.02, 0.3, 0); g.add(stack);
  const tag = lab.label({ scale: 0.6 }); g.add(tag);
  g.userData = { stack, tag, x: { x: 0, v: 0 }, shown: -1 };
  return g;
}
const cars = { A: car(QA), B: car(QB) };
roots.taxi.add(cars.A, cars.B);
const coinGeo = new THREE.CylinderGeometry(0.075, 0.075, M.COIN_H * 0.9, 24);
const coinStart = new THREE.MeshStandardMaterial({ color: 0xe9e6df, metalness: 0.9, roughness: 0.25 });
const coinKm = new THREE.MeshStandardMaterial({ color: HONEY, metalness: 0.9, roughness: 0.25, emissive: 0x2a1c00 });
function fillCoins(plan, kmShown) {
  const c = cars[plan], cc = M.coins(plan, kmShown, E.PLANS);
  if (c.userData.shown === cc.total) return;
  c.userData.shown = cc.total;
  c.userData.stack.clear();
  M.coinStack(cc.total).forEach((y, i) => { const m = new THREE.Mesh(coinGeo, i < cc.start ? coinStart : coinKm); m.position.y = y; m.castShadow = true; c.userData.stack.add(m); });
  c.userData.tag.position.set(-0.02, 0.42 + cc.total * M.COIN_H, 0);
  c.userData.tag.userData.set('$' + cc.total);
}

/* ---------------- show ---------------- */
function show(next, instant) {
  const r = E.ROUNDS.find((x) => x.id === next.round);
  if (!r) return;
  const sc = SCENE_OF[r.id], prevRound = model && model.round;
  model = { round: r.id, t: clamp(+next.t || 0, 0, r.axes.x.max), km: clamp(Math.round(+next.km || 0), 0, 8),
    who: next.who === 'ana' || next.who === 'ben' ? next.who : null, t1: +next.t1 || 0, t2: +next.t2 || 0,
    pts: Array.isArray(next.pts) ? next.pts.map((p) => [+p[0], +p[1]]) : null };
  for (const k in roots) roots[k].visible = k === sc;
  if (sc === 'track') {
    const max = r.axes.y.max;
    if (max !== trackMax || !trackPosts) { if (trackPosts) roots.track.remove(trackPosts); trackMax = max; trackPosts = posts(max, 2, ' m', 0.55, (v) => M.trackX(v, max)); roots.track.add(trackPosts); }
  }
  if (sc === 'taxi') { cars.B.visible = taxiRoads.B.visible = r.kind === 'compare'; taxiPosts.position.z = r.kind === 'compare' ? 0 : -0.55; }
  if (instant || lab.reduced() || prevRound !== r.id) snap();
  drawBoard(); updateReadout(); lab.wake();
}
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function targets() { // where everything should be for the current model
  const r = R(), sc = SCENE_OF[r.id], out = {};
  if (sc === 'hill') { out.hill = E.valueAt(r.truth, model.t) / r.axes.y.max; }
  else if (sc === 'track') { const pts = r.kind === 'match' ? r.truth : (model.pts || E.leoPoints(E.LEO)); out.track = M.trackX(E.valueAt(pts, model.t), r.axes.y.max); out.trackD = E.valueAt(pts, model.t); }
  else if (sc === 'race') {
    const wk = r.walkers, tA = model.who ? model.t2 : model.t;
    out.ana = M.trackX(E.valueAt(wk.ana.pts, tA), 8); out.ben = M.trackX(E.valueAt(wk.ben.pts, tA), 8);
  } else if (sc === 'taxi') { out.car = kmX(model.km); }
  return out;
}
function snap() {
  if (!model) return;
  const tg = targets();
  if (tg.hill != null) wHill.userData.x = { x: tg.hill, v: 0 };
  if (tg.track != null) wTrack.userData.x = { x: tg.track, v: 0 };
  if (tg.ana != null) { wAna.userData.x = { x: tg.ana, v: 0 }; wBen.userData.x = { x: tg.ben, v: 0 }; }
  if (tg.car != null) { cars.A.userData.x = { x: tg.car, v: 0 }; cars.B.userData.x = { x: tg.car, v: 0 }; }
  place(0, true);
  lab.wake();
}
function sp(s, target, dt, reduced) { if (reduced) { s.x = target; s.v = 0; return false; } const k = 90, c = 2 * 0.9 * Math.sqrt(k); const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n; for (let i = 0; i < n; i++) { s.v += (k * (target - s.x) - c * s.v) * h; s.x += s.v * h; } if (Math.abs(target - s.x) < 1e-4 && Math.abs(s.v) < 1e-4) { s.x = target; s.v = 0; return false; } return true; }
function place(dt, reduced) {
  const r = R(), sc = SCENE_OF[r.id], tg = targets();
  let moving = false;
  if (sc === 'hill') {
    const before = wHill.position.x;
    if (sp(wHill.userData.x, tg.hill, dt, reduced)) moving = true;
    const p = M.hillAt(wHill.userData.x.x); wHill.position.set(p[0], p[1], 0);
    const p2 = M.hillAt(Math.min(1, wHill.userData.x.x + 0.01)), slope = Math.atan2(p2[1] - p[1], p2[0] - p[0]);
    wHill.rotation.set(0, -Math.PI / 2 + Math.PI / 2, 0);
    swing(wHill, wHill.position.x - before, reduced);
    tagHill.position.set(p[0], p[1] + 0.85, 0);
    tagHill.userData.set('Walked ' + fmt(E.valueAt(r.truth, model.t)) + ' m');
    void slope;
  } else if (sc === 'track') {
    const before = wTrack.position.x;
    if (sp(wTrack.userData.x, tg.track, dt, reduced)) moving = true;
    wTrack.position.set(wTrack.userData.x.x, 0.02, 0.15);
    const dir = tg.track < before - 1e-4 ? Math.PI : 0; if (Math.abs(wTrack.position.x - before) > 1e-4) wTrack.rotation.y = dir;
    swing(wTrack, wTrack.position.x - before, reduced);
    tagTrack.position.set(wTrack.position.x, 0.88, 0.15);
    tagTrack.userData.set(fmt(tg.trackD) + ' m from home');
  } else if (sc === 'race') {
    for (const [w, k, tagW] of [[wAna, 'ana', tagAna], [wBen, 'ben', tagBen]]) {
      const before = w.position.x;
      if (sp(w.userData.x, tg[k], dt, reduced)) moving = true;
      w.position.set(w.userData.x.x, 0.02, laneZ[k]); swing(w, w.position.x - before, reduced);
      tagW.position.set(w.position.x, 0.82, laneZ[k]); tagW.userData.set(k === 'ana' ? 'Ana' : 'Ben', k === 'ana' ? 'rgba(255,211,107,.9)' : 'rgba(94,200,229,.9)');
    }
    const sel = model.who;
    ghost.visible = riseBar.visible = riseTag.visible = !!sel;
    if (sel) {
      const m = E.rateBetween(r.walkers[sel].pts, model.t1, model.t2);
      const x1 = M.trackX(m.d1, 8), x2 = M.trackX(m.d2, 8), z = laneZ[sel];
      ghost.position.set(x1, 0.02, z);
      riseBar.position.set((x1 + x2) / 2, 0.06, z + 0.2); riseBar.scale.x = Math.max(0.001, Math.abs(x2 - x1));
      riseTag.position.set((x1 + x2) / 2, 0.14, z + 0.42); riseTag.userData.set(fmt(m.rise) + ' m in ' + fmt(m.run) + ' s');
    }
  } else if (sc === 'taxi') {
    for (const k of ['A', 'B']) {
      const c = cars[k];
      if (sp(c.userData.x, tg.car, dt, reduced)) moving = true;
      c.position.set(c.userData.x.x, 0.02, taxiLane[k]);
      const kmShown = Math.round(((c.userData.x.x - M.TRACK.x0) / (M.TRACK.x1 - M.TRACK.x0)) * 8 * 1000) / 1000;
      fillCoins(k, clamp(Math.floor(kmShown + 1e-6), 0, 8));
    }
  }
  return moving;
}
function grabbablesNow() {
  if (lab.EMBED || !model) return [];
  const sc = SCENE_OF[model.round];
  if (sc === 'taxi') return R().kind === 'compare' ? [cars.A, cars.B] : [cars.A];
  if (sc === 'hill') return [wHill];
  if (sc === 'track') return [wTrack];
  if (sc === 'race') return [wAna, wBen];
  return [];
}
function isCar(obj) { return obj === cars.A || obj === cars.B; }
function dragTaxi(obj, wp) {
  if (!isCar(obj) || lab.EMBED) return;
  const x = rig.worldToLocal(wp.clone()).x;
  const km = clamp(Math.round(((x - M.TRACK.x0) / (M.TRACK.x1 - M.TRACK.x0)) * 8), 0, 8);
  if (km !== model.km) setT(km);
}
function dropTaxi(obj, cancelled) {
  if (!isCar(obj)) return false;
  if (obj.userData.homeQ) obj.quaternion.copy(obj.userData.homeQ);
  obj.scale.set(1, 1, 1);
  return !cancelled;                                   // the taxi rolls to the kilometre post it was dropped at
}
function fmt(n) { return Number.isInteger(n) ? String(n) : (Math.round(n * 10) / 10).toString(); }
lab.onFrame((dt, reduced) => {
  if (!model) return false;
  let moving = false;
  if (playing && !lab.EMBED) {
    const r = R();
    if (SCENE_OF[r.id] === 'taxi') playing = false;
    else { model.t = Math.min(r.axes.x.max, model.t + dt * 1.2); if (model.t >= r.axes.x.max) { playing = false; setPlayLabel(); } syncSlider(); drawBoard(); updateReadout(); moving = true; }
  }
  if (place(dt, reduced)) moving = true;
  return moving;
});

/* ---------------- readout ---------------- */
const $ = (id) => document.getElementById(id);
function metres(n) { return fmt(n) + ' ' + (n === 1 ? 'metre' : 'metres'); }
function readout() {
  const r = R(), sc = SCENE_OF[r.id];
  const title = 'GRAPH STORIES' + (lab.EMBED ? '' : ' · ROUND ' + (roundIdx + 1) + ' OF ' + E.ROUNDS.length);
  if (sc === 'hill' || sc === 'track') {
    const pts = r.kind === 'match' ? r.truth : (model.pts || E.leoPoints(E.LEO));
    const w = M.walkerAt(pts, model.t, E.valueAt), end = model.t >= r.axes.x.max;
    const big = 'Time ' + fmt(model.t) + ' s. ' + (r.scene === 'hill' ? 'Walked ' : 'Distance from home ') + metres(w.d) + '.';
    let status = end ? 'You watched the whole walk' : (w.speed > 0 ? 'The line goes up' : (w.speed < 0 ? 'The line comes down' : (model.t > 0 ? 'The line stays flat' : 'Press Play, or slide the time')));
    return { title, big, rows: [['Time', fmt(model.t) + ' s'], [r.scene === 'hill' ? 'Walked' : 'From home', metres(w.d)]], k: ['Time', r.scene === 'hill' ? 'Walked' : 'From home'], v: [fmt(model.t) + ' s', metres(w.d)], status, ok: end,
      help: 'Trigger: play or pause the walk · Grip: pick up the walker, or grab the scene · A: next round' };
  }
  if (sc === 'race') {
    const wk = r.walkers, sel = model.who || 'ana', t1 = model.who ? model.t1 : 0, t2 = model.who ? model.t2 : model.t;
    const m = E.rateBetween(wk[sel].pts, t1, t2);
    const big = m.run > 0 ? 'Rise ÷ run = ' + fmt(m.rise) + ' ÷ ' + fmt(m.run) + ' = ' + fmt(m.rate) + ' metres each second.' : 'Time ' + fmt(model.t) + ' s.';
    const tA = model.who ? model.t2 : model.t;
    return { title, big, rows: [['Ana', metres(E.valueAt(wk.ana.pts, tA))], ['Ben', metres(E.valueAt(wk.ben.pts, tA))]], k: ['Ana', 'Ben'], v: [metres(E.valueAt(wk.ana.pts, tA)), metres(E.valueAt(wk.ben.pts, tA))],
      status: 'Measuring ' + wk[sel].name, ok: false, help: 'Trigger: play or pause · Grip: pick up a walker, or grab the scene · A: next round' };
  }
  const a = E.cost('A', model.km), b = E.cost('B', model.km);
  if (r.kind === 'rule') return { title, big: 'At ' + model.km + ' km: $3 to start, plus ' + model.km + ' × $2 = $' + a + '.', rows: [['Plan A', '$' + a]], k: ['Kilometres', 'Plan A cost'], v: [model.km + ' km', '$' + a],
    status: model.km === r.goalKm ? 'You reached 5 km' : 'Goal: 5 km', ok: model.km === r.goalKm, help: 'Trigger: drive one more kilometre · Grip: drag a taxi along the road · A: next round' };
  const c = E.cheaper(model.km);
  return { title, big: 'At ' + model.km + ' km, Plan A costs $' + a + ' and Plan B costs $' + b + '. ' + (c === 'same' ? 'They cost the same.' : 'Plan ' + c + ' is cheaper.'),
    rows: [['Plan A', '$' + a], ['Plan B', '$' + b]], k: ['Plan A cost', 'Plan B cost'], v: ['$' + a, '$' + b], status: c === 'same' ? 'They cost the same.' : 'Plan ' + c + ' is cheaper.', ok: c === 'same',
    help: 'Trigger: drive one more kilometre · Grip: drag a taxi along the road · A: next round' };
}
function updateReadout() {
  if (!model) return;
  const p = readout();
  lab.drawPanel(p);
  if (lab.EMBED) return;
  const r = R(), sc = SCENE_OF[r.id];
  $('rnum').textContent = String(roundIdx + 1); $('rtot').textContent = String(E.ROUNDS.length); $('rtitle').textContent = r.title;
  $('big').textContent = p.big; $('k1').textContent = p.k[0]; $('k2').textContent = p.k[1]; $('v1').textContent = p.v[0]; $('v2').textContent = p.v[1];
  const s = $('state'); s.textContent = p.status; s.className = 's3-state ' + (p.ok ? 'is-level' : '');
  $('play').hidden = sc === 'taxi' || lab.reduced(); $('who').hidden = sc !== 'race';
  $('help').textContent = sc === 'taxi' ? 'Slide the distance and watch the coins stack up. In VR: trigger drives one more kilometre · grip drags a taxi · A goes to the next round.'
    : 'Press Play, or slide the time. In VR: trigger plays or pauses · grip picks things up · A goes to the next round.';
}

/* ---------------- standalone ---------------- */
function setPlayLabel() { if (!lab.EMBED) $('play').textContent = playing ? 'Pause' : 'Play'; }
function syncSlider() {
  if (lab.EMBED) return;
  const r = R(), taxi = SCENE_OF[r.id] === 'taxi', sl = $('slider');
  sl.max = taxi ? 8 : r.axes.x.max; sl.step = taxi ? 1 : 0.5;
  sl.value = taxi ? model.km : model.t;
  $('sliderName').textContent = taxi ? 'Kilometres' : 'Time';
  $('sliderOut').textContent = taxi ? model.km + ' km' : fmt(model.t) + ' s';
}
let whoNow = 'ana';
function startRound(i, instant) {
  roundIdx = (i + E.ROUNDS.length) % E.ROUNDS.length;
  playing = false; setPlayLabel();
  const r = E.ROUNDS[roundIdx];
  show({ round: r.id, t: 0, km: 0, who: SCENE_OF[r.id] === 'race' ? whoNow : null, t1: 0, t2: 0 }, instant);
  syncSlider();
}
function setT(v) {
  const r = R();
  if (SCENE_OF[r.id] === 'taxi') show({ ...model, km: v });
  else show({ ...model, t: v, t1: 0, t2: v });
  syncSlider();
}
function triggerAction() {
  const r = R();
  if (SCENE_OF[r.id] === 'taxi') { setT((model.km + 1) % 9); return; }
  togglePlay();
}
function togglePlay() {
  if (lab.reduced()) return;
  const r = R();
  if (!playing && model.t >= r.axes.x.max) setT(0);
  playing = !playing; setPlayLabel(); lab.wake();
}
if (!lab.EMBED) {
  $('slider').addEventListener('input', () => { playing = false; setPlayLabel(); setT(+$('slider').value); });
  $('play').addEventListener('click', togglePlay);
  $('who').addEventListener('click', () => { whoNow = whoNow === 'ana' ? 'ben' : 'ana'; $('who').textContent = whoNow === 'ana' ? 'Measure Ben' : 'Measure Ana'; show({ ...model, who: whoNow }); });
  $('reset').addEventListener('click', () => startRound(roundIdx));
  $('next').addEventListener('click', () => startRound(roundIdx + 1));
  lab.setupVRButton($('vr'));
  const q = E.ROUNDS.findIndex((r) => r.id === lab.QS.get('round'));
  startRound(q >= 0 ? q : 0, true);
}
lab.start((p) => { if (p && E.ROUNDS.some((r) => r.id === p.round)) { roundIdx = E.ROUNDS.findIndex((r) => r.id === p.round); show(p, false); } });
window.__lab3d = { state: () => model, busy: lab.busy };
