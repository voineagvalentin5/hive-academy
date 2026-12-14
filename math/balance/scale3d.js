/* Balance lab · 3D scale. Three.js r160 (vendored, no network). Physics: scale-physics.js (torque on a beam balance).
   Two ways in:
   - inside the lesson (?embed=1): the lesson's own controls drive it through postMessage ('hive-balance-show');
     it posts 'hive-balance-ready', 'hive-balance-height' and, without WebGL, 'hive-balance-nogl' back.
   - standalone / Quest 3S WebXR: free play with the lesson's rounds. Click (or trigger) a pan to add a weight,
     a weight to take it off; grip (or "Next round") moves on. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createDarkroomStudioEnv } from '/science/matter/optics/photonics-darkroom.js';
import { attachXRHands } from '/learning/xr-hands.js';

const P = window.HiveScalePhysics, E = window.HiveBalance;
const EMBED = document.documentElement.classList.contains('embed');
const QS = new URLSearchParams(location.search);
const XR_PREVIEW = QS.get('xrpanel') === '1';           // shows the in-VR panel and rays on a desktop (for checking)
const mqReduce = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
const reduced = () => !!(mqReduce && mqReduce.matches);
const HONEY = 0xF2A900, AMBER = 0xC87600, LEVEL = 0x7ee2a8, OFF = 0xff8f78;
const PIVOT_Y = 2.15, PAN_DROP = 1.05, PAN_R = P.PAN_R;

const view = document.getElementById('view');
const parentPost = (msg) => { if (EMBED && window.parent !== window) window.parent.postMessage(msg, location.origin); };

/* ---------- model: what is on each pan ---------- */
let model = { L: { x: 0, c: 0 }, R: { x: 0, c: 0 }, xv: 1, xTry: null, bagText: 'x', labels: null };
let roundIdx = 0, roundStart = null;
let awake = true, last = performance.now();
function wake() { awake = true; }

/* ---------- renderer ---------- */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!renderer.getContext()) throw new Error('no gl');
} catch (err) {
  document.getElementById('nogl').hidden = false;
  parentPost({ type: 'hive-balance-nogl' });
  throw err;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
view.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d0e12);
scene.fog = new THREE.Fog(0x0d0e12, 12, 26);
scene.environment = createDarkroomStudioEnv(renderer);

const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 60);
const rig = new THREE.Group();          // everything that scales for VR
scene.add(rig);

/* lights: warm key, honey rim, cool fill */
rig.add(new THREE.HemisphereLight(0xfff3dc, 0x15161b, 0.55));
const key = new THREE.DirectionalLight(0xfff0d6, 2.1);
key.position.set(3.2, 6.5, 4.5); key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
Object.assign(key.shadow.camera, { left: -4, right: 4, top: 5, bottom: -2, near: 1, far: 16 });
key.shadow.bias = -0.0006;
rig.add(key);
const rim = new THREE.PointLight(HONEY, 26, 12, 2); rim.position.set(-3.4, 3.6, -2.2); rig.add(rim);
const fill = new THREE.PointLight(0x9fb4ff, 6, 12, 2); fill.position.set(3.5, 2.2, 3.2); rig.add(fill);

/* ---------- materials ---------- */
const brass = new THREE.MeshStandardMaterial({ color: 0xd2a04a, metalness: 0.9, roughness: 0.28 });
const darkMetal = new THREE.MeshStandardMaterial({ color: 0x22242b, metalness: 0.7, roughness: 0.42 });
const steel = new THREE.MeshStandardMaterial({ color: 0xf4efe4, metalness: 0.55, roughness: 0.3 });
const panMat = new THREE.MeshStandardMaterial({ color: 0xc6913e, metalness: 0.92, roughness: 0.2, side: THREE.DoubleSide });
const lampMat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: LEVEL, emissiveIntensity: 1.6, roughness: 0.4 });

/* table */
const table = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.8, 0.16, 72), new THREE.MeshStandardMaterial({ color: 0x15161a, metalness: 0.2, roughness: 0.75 }));
table.position.y = -0.08; table.receiveShadow = true; rig.add(table);
const tableRim = new THREE.Mesh(new THREE.TorusGeometry(2.72, 0.016, 8, 120), new THREE.MeshStandardMaterial({ color: HONEY, emissive: AMBER, emissiveIntensity: 0.6, metalness: 0.6, roughness: 0.35 }));
tableRim.rotation.x = Math.PI / 2; tableRim.position.y = 0.002; rig.add(tableRim);

/* stand: plinth, column, knife-edge */
const stand = new THREE.Group(); rig.add(stand);
const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.16, 48), darkMetal); plinth.position.y = 0.08;
const plinthTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 0.06, 48), brass); plinthTrim.position.y = 0.19;
const column = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, PIVOT_Y - 0.12, 32), brass); column.position.y = 0.16 + (PIVOT_Y - 0.12) / 2;
const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.26), darkMetal); yoke.position.y = PIVOT_Y - 0.1;
const knife = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.24, 3), steel); knife.rotation.x = Math.PI / 2; knife.rotation.z = Math.PI / 2; knife.position.y = PIVOT_Y - 0.03;
[plinth, plinthTrim, column, yoke, knife].forEach((m) => { m.castShadow = true; m.receiveShadow = true; stand.add(m); });

/* the dial: ±18° arc with ticks behind the pointer */
const dial = new THREE.Group(); dial.position.set(0, PIVOT_Y, 0.15); rig.add(dial);
{
  const R0 = 0.62, R1 = 0.7, a0 = Math.PI * 1.5 - P.MAX, a1 = Math.PI * 1.5 + P.MAX;
  const arc = new THREE.Mesh(new THREE.RingGeometry(R0, R1, 48, 1, a0, a1 - a0), new THREE.MeshStandardMaterial({ color: 0x1c1d23, metalness: 0.4, roughness: 0.5, side: THREE.DoubleSide }));
  dial.add(arc);
  for (let d = -18; d <= 18; d += 6) {
    const a = Math.PI * 1.5 + d * Math.PI / 180;
    const t = new THREE.Mesh(new THREE.PlaneGeometry(d === 0 ? 0.018 : 0.01, d === 0 ? 0.1 : 0.06), new THREE.MeshBasicMaterial({ color: d === 0 ? LEVEL : HONEY }));
    t.position.set(Math.cos(a) * (R1 - 0.04), Math.sin(a) * (R1 - 0.04), 0.002); t.rotation.z = a + Math.PI / 2; dial.add(t);
  }
}

/* beam (rotates on the knife edge) */
const beam = new THREE.Group(); beam.position.y = PIVOT_Y; rig.add(beam);
{
  const bar = new THREE.Mesh(new THREE.BoxGeometry(2 * P.A + 0.16, 0.085, 0.11), brass);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.2, 32), darkMetal); cap.rotation.x = Math.PI / 2;
  const capRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 8, 32), brass); capRing.position.z = 0.1;
  const pointer = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.62, 0.012), steel); pointer.position.set(0, -0.36, 0.17);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.06, 12), new THREE.MeshBasicMaterial({ color: HONEY })); tip.rotation.z = Math.PI; tip.position.set(0, -0.69, 0.17);
  [bar, cap, capRing, pointer, tip].forEach((m) => { m.castShadow = true; beam.add(m); });
  for (const s of [-1, 1]) {
    const end = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 14), brass); end.position.x = s * P.A; end.castShadow = true; beam.add(end);
  }
}
const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.045, 20, 14), lampMat); lamp.position.set(0, 0, 0.12); beam.add(lamp);
const lampLight = new THREE.PointLight(LEVEL, 1.6, 1.6, 2); lampLight.position.set(0, 0, 0.3); beam.add(lampLight);

/* pans hang from the beam ends and stay upright */
function makePan(side) {
  const g = new THREE.Group(); g.userData.side = side;
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(PAN_R + 0.06, PAN_R - 0.06, 0.07, 56, 1, true), panMat);
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(PAN_R - 0.05, PAN_R - 0.05, 0.02, 56), panMat); floor.position.y = -0.03;
  const lip = new THREE.Mesh(new THREE.TorusGeometry(PAN_R + 0.06, 0.016, 8, 64), brass); lip.rotation.x = Math.PI / 2; lip.position.y = 0.035;
  [dish, floor, lip].forEach((m) => { m.castShadow = true; m.receiveShadow = true; m.userData.pan = side; g.add(m); });
  const hanger = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 10), brass); hanger.position.y = PAN_DROP; g.add(hanger);
  const strPos = [];
  for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + Math.PI / 6; strPos.push(0, PAN_DROP, 0, Math.cos(a) * (PAN_R + 0.04), 0.035, Math.sin(a) * (PAN_R + 0.04)); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(strPos, 3));
  g.add(new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: 0xe8c78b, transparent: true, opacity: 0.85 })));
  // invisible, generous hit target for clicking / pointing at the pan
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(PAN_R + 0.12, PAN_R + 0.12, 0.9, 24), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 0.35; hit.userData.pan = side; g.add(hit);
  const items = new THREE.Group(); items.position.y = -0.02; g.add(items);
  g.userData.items = items; g.userData.hit = hit;
  rig.add(g);
  return g;
}
const pans = { L: makePan('L'), R: makePan('R') };

/* ---------- text textures ---------- */
function textCanvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
function labelSprite() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(1.4, 0.35, 1); sp.userData.c = c; sp.userData.text = null; sp.renderOrder = 5;
  return sp;
}
function setLabel(sp, text) {
  if (sp.userData.text === text) return; sp.userData.text = text;
  const c = sp.userData.c, g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
  if (text) {
    g.font = '800 64px Montserrat, system-ui, sans-serif'; const w = Math.min(500, g.measureText(text).width + 56);
    g.fillStyle = 'rgba(13,14,18,.82)'; g.strokeStyle = 'rgba(242,169,0,.75)'; g.lineWidth = 4;
    g.beginPath(); g.roundRect((c.width - w) / 2, 14, w, 100, 50); g.fill(); g.stroke();
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, c.width / 2, 66);
  }
  sp.material.map.needsUpdate = true;
}
const labels = { L: labelSprite(), R: labelSprite() };
rig.add(labels.L, labels.R);

/* bags: a lathe sack with the bag's letter or number on it */
const bagGeo = (() => {
  const pts = [[0, 0], [0.1, 0.004], [0.128, 0.04], [0.132, 0.11], [0.112, 0.18], [0.06, 0.225], [0.035, 0.24], [0.05, 0.262], [0.04, 0.275], [0, 0.278]].map((p) => new THREE.Vector2(p[0], p[1]));
  return new THREE.LatheGeometry(pts, 40);
})();
const bagCanvas = document.createElement('canvas'); bagCanvas.width = 512; bagCanvas.height = 256;
const bagTex = new THREE.CanvasTexture(bagCanvas); bagTex.colorSpace = THREE.SRGBColorSpace; bagTex.anisotropy = 4;
const bagMat = new THREE.MeshStandardMaterial({ map: bagTex, roughness: 0.78, metalness: 0.05 });
let bagTextNow = null;
function drawBagText(t) {
  if (t === bagTextNow) return; bagTextNow = t;
  const g = bagCanvas.getContext('2d'), W = 512, H = 256;
  const grd = g.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, '#f6c24a'); grd.addColorStop(1, '#c87600');
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(0,0,0,.08)'; for (let i = 0; i < 40; i++) g.fillRect(i * 13, 0, 2, H);
  g.fillStyle = '#16130d'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 ' + (String(t).length > 1 ? 74 : 92) + 'px Montserrat, system-ui, sans-serif';
  for (const u of [0.25, 0.75]) g.fillText(String(t), W * u, H * 0.52);
  bagTex.needsUpdate = true;
}
drawBagText('x');
const unitGeo = new THREE.CylinderGeometry(0.062, 0.066, 0.13, 28);
const unitTopGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.03, 20);
function makeItem(kind) {
  let m;
  if (kind === 'bag') { m = new THREE.Mesh(bagGeo, bagMat); m.userData.h = 0.0; }
  else {
    m = new THREE.Group();
    const body = new THREE.Mesh(unitGeo, steel); body.position.y = 0.065; body.castShadow = true; m.add(body);
    const knob = new THREE.Mesh(unitTopGeo, brass); knob.position.y = 0.145; knob.castShadow = true; m.add(knob);
  }
  m.castShadow = true; m.userData.kind = kind;
  m.traverse((o) => { o.userData.item = m; });
  return m;
}

/* ---------- physics state ---------- */
const beamState = { theta: 0, omega: 0 };
const live = { L: [], R: [] };     // { mesh, kind, slot:[x,y,z], drop:{y,vy,rest} }
const effX = () => (model.xTry == null ? model.xv : model.xTry);
function landedMass(side) {
  let m = 0; for (const it of live[side]) if (it.drop.rest && !it.mesh.userData.held) m += it.kind === 'bag' ? effX() : 1; return m;   // a weight lifted in VR no longer presses on its pan
}
function syncItems(instant) {
  for (const side of ['L', 'R']) {
    const want = model[side], list = live[side], grp = pans[side].userData.items;
    for (const kind of ['bag', 'unit']) {
      const n = kind === 'bag' ? want.x : want.c;
      const have = list.filter((it) => it.kind === kind);
      for (let i = have.length; i < n; i++) {
        const mesh = makeItem(kind); grp.add(mesh);
        const it = { mesh, kind, slot: [0, 0, 0], drop: { y: instant ? 0 : 0.9 + Math.random() * 0.45 + i * 0.05, vy: 0, rest: !!instant }, spin: (Math.random() - 0.5) * 0.8 };
        list.push(it);
      }
      for (let i = have.length; i > n; i--) {
        const it = have[i - 1]; grp.remove(it.mesh); list.splice(list.indexOf(it), 1);
      }
    }
    const slots = P.layoutPan(want.x, want.c);
    let bi = 0, ui = 0;
    const bags = list.filter((it) => it.kind === 'bag'), units = list.filter((it) => it.kind === 'unit');
    for (const s of slots) { const it = s.kind === 'bag' ? bags[bi++] : units[ui++]; if (it) it.slot = s.p; }
  }
}
function placeItems() {
  for (const side of ['L', 'R']) for (const it of live[side]) {
    it.mesh.position.set(it.slot[0], it.slot[1] + it.drop.y, it.slot[2]);
    it.mesh.rotation.y = it.spin + (it.kind === 'bag' ? 0.4 : 0);
  }
}

/* ---------- show a state (from the lesson, or from free play) ---------- */
function show(next, instant) {
  model = next;
  drawBagText(model.bagText || 'x');
  const lab = model.labels;
  setLabel(labels.L, lab ? lab[0] : sideName(model.L));
  setLabel(labels.R, lab ? lab[1] : sideName(model.R));
  syncItems(instant || reduced());
  if (instant || reduced()) { beamState.theta = P.equilibrium(landedMass('L'), landedMass('R')); beamState.omega = 0; }
  updateReadout();
  wake();
}

/* ---------- layout each frame ---------- */
const hookL = new THREE.Vector3(), hookR = new THREE.Vector3();
function layout() {
  beam.rotation.z = -beamState.theta;                    // theta > 0: right side down
  const c = Math.cos(beamState.theta), s = Math.sin(beamState.theta);
  hookL.set(-P.A * c, PIVOT_Y + P.A * s, 0); hookR.set(P.A * c, PIVOT_Y - P.A * s, 0);
  pans.L.position.set(hookL.x, hookL.y - PAN_DROP, 0);
  pans.R.position.set(hookR.x, hookR.y - PAN_DROP, 0);
  labels.L.position.set(pans.L.position.x, pans.L.position.y - 0.3, 0.35);
  labels.R.position.set(pans.R.position.x, pans.R.position.y - 0.3, 0.35);
  const lvl = isLevel();
  lampMat.emissive.setHex(lvl ? LEVEL : OFF); lampLight.color.setHex(lvl ? LEVEL : OFF);
}
function isLevel() { return E.level(model, model.xTry == null ? undefined : model.xTry); }

/* ---------- camera framing ---------- */
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, XR_PREVIEW ? 2.0 : 1.32, 0);
controls.enablePan = false;
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.minPolarAngle = 0.55; controls.maxPolarAngle = 1.52;
controls.minAzimuthAngle = -1.1; controls.maxAzimuthAngle = 1.1;
controls.enableZoom = !EMBED;                           // in the lesson the wheel / pinch scrolls the page
controls.minDistance = 3.2; controls.maxDistance = 11;
controls.addEventListener('change', wake);
function frame() {
  const w = view.clientWidth || 640, h = view.clientHeight || 400;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const fit = Math.max(1, 1.62 / camera.aspect);         // narrow screens step back so both pans stay in view
  const dist = (XR_PREVIEW ? 6.6 : 4.7) * fit;
  const dir = camera.position.clone().sub(controls.target);
  if (!frame.done) { dir.set(0, 0.3, 1).normalize(); frame.done = true; }
  camera.position.copy(controls.target).add(dir.normalize().multiplyScalar(dist));
  camera.updateProjectionMatrix();
  wake();
}
new ResizeObserver(() => { frame(); postHeight(); }).observe(view);
frame();

/* ---------- height for the lesson iframe ---------- */
function postHeight() {
  if (!EMBED) return;
  const h = Math.ceil(document.documentElement.getBoundingClientRect().height);
  parentPost({ type: 'hive-balance-height', height: h });
}

/* ---------- in-VR readout panel ---------- */
const panelCanvas = document.createElement('canvas'); panelCanvas.width = 1024; panelCanvas.height = 380;
const panelTex = new THREE.CanvasTexture(panelCanvas); panelTex.colorSpace = THREE.SRGBColorSpace; panelTex.anisotropy = 4;
const panel = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2 * 380 / 1024), new THREE.MeshBasicMaterial({ map: panelTex, transparent: true, depthWrite: false }));
panel.position.set(0, 3.45, -0.5); panel.visible = XR_PREVIEW; rig.add(panel);
function drawPanel() {
  const g = panelCanvas.getContext('2d'), W = 1024, H = 380, lvl = isLevel();
  g.clearRect(0, 0, W, H);
  g.fillStyle = 'rgba(10,11,15,.92)'; g.strokeStyle = 'rgba(242,169,0,.8)'; g.lineWidth = 6;
  g.beginPath(); g.roundRect(6, 6, W - 12, H - 12, 28); g.fill(); g.stroke();
  g.fillStyle = '#F2A900'; g.font = '700 30px Montserrat, system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillText(EMBED ? 'BALANCE THE SCALE' : ('BALANCE THE SCALE · ROUND ' + (roundIdx + 1) + ' OF ' + E.ROUNDS.length), 40, 62);
  g.fillStyle = '#ffffff'; g.font = '800 76px Montserrat, system-ui, sans-serif';
  g.fillText(eqText(), 40, 160);
  g.font = '700 40px Montserrat, system-ui, sans-serif';
  g.fillStyle = '#F2A900'; g.fillText('LEFT', 40, 232); g.fillText('RIGHT', 540, 232);
  g.fillStyle = '#ffffff'; g.fillText(sideTotal('L'), 150, 232); g.fillText(sideTotal('R'), 680, 232);
  g.fillStyle = lvl ? '#7ee2a8' : '#ffb3a5'; g.font = '800 42px Montserrat, system-ui, sans-serif';
  g.fillText(stateText(), 40, 296);
  g.fillStyle = '#bdb8ad'; g.font = '600 23px Montserrat, system-ui, sans-serif';
  g.font = '600 21px Montserrat, system-ui, sans-serif';
  g.fillText('Trigger: add or take off a weight · Grip: pick up a weight, or grab the scene', 40, 330);
  g.fillText('Both grips: resize and turn · Stick: turn · A: next round · B: reset view', 40, 360);
  panelTex.needsUpdate = true;
}
function sideName(p) { const t = E.sideText(p); return model.letter ? t.replace(/x/g, model.letter) : t; }
function eqText() {
  const lt = model.labels ? model.labels[0] : sideName(model.L), rt = model.labels ? model.labels[1] : sideName(model.R);
  return lt + (isLevel() ? ' = ' : ' ≠ ') + rt;
}
function sideTotal(side) {
  const p = model[side];
  if (model.xTry != null) return String(E.weight(model, side, model.xTry));
  return sideName(p);
}
function stateText() {
  if (isLevel()) return 'Level: both sides weigh the same.';
  return (E.diff(model, model.xTry == null ? undefined : model.xTry) > 0 ? 'The right side is heavier.' : 'The left side is heavier.');
}

/* ---------- standalone readout and controls ---------- */
const $ = (id) => document.getElementById(id);
function updateReadout() {
  drawPanel();
  if (EMBED) return;
  $('rnum').textContent = String(roundIdx + 1); $('rtot').textContent = String(E.ROUNDS.length);
  $('rtitle').textContent = E.ROUNDS[roundIdx].title;
  $('eq').textContent = eqText();
  $('tl').textContent = sideTotal('L'); $('tr').textContent = sideTotal('R');
  const st = $('state'); st.textContent = stateText(); st.className = 's3-state ' + (isLevel() ? 'is-level' : 'is-off');
}
function roundState(i) {
  const r = E.ROUNDS[i];
  return r.state ? E.copy(r.state) : E.generate(3, Math.random);
}
function startRound(i, instant) {
  roundIdx = (i + E.ROUNDS.length) % E.ROUNDS.length;
  const r = E.ROUNDS[roundIdx], st = roundState(roundIdx);
  roundStart = E.copy(st);
  show({ L: st.L, R: st.R, xv: st.xv, xTry: null, bagText: r.bagLabel || 'x', letter: r.bagLabel && r.bagLabel !== 'x' ? r.bagLabel : null, labels: null }, instant);
}
function change(side, delta) {
  if (EMBED) return;                                   // in the lesson, the lesson's own controls change the scale
  const p = { L: { ...model.L }, R: { ...model.R } };
  const c = p[side].c + delta;
  if (c < 0 || c > 20) return;
  p[side].c = c;
  show({ ...model, L: p.L, R: p.R });
}
if (!EMBED) {
  document.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => change(b.dataset.side, b.dataset.act === 'add' ? 1 : -1)));
  $('next').addEventListener('click', () => startRound(roundIdx + 1));
  $('reset').addEventListener('click', () => show({ ...model, L: { ...roundStart.L }, R: { ...roundStart.R } }));
  const qr = E.ROUNDS.findIndex((r) => r.id === QS.get('round'));
  startRound(qr >= 0 ? qr : 0, true);
}

/* ---------- picking: mouse / touch on the page, rays in VR ---------- */
const ray = new THREE.Raycaster();
function pickFrom(origin, dir) {
  ray.set(origin, dir);
  const targets = [];
  for (const s of ['L', 'R']) { targets.push(pans[s].userData.items); }
  const hitItem = ray.intersectObjects(targets, true).find((h) => h.object.userData.item && h.object.userData.item.userData.kind === 'unit');
  if (hitItem) { const side = hitItem.object.userData.item.parent.parent.userData.side; return { side, act: -1 }; }
  const hitPan = ray.intersectObjects([pans.L.userData.hit, pans.R.userData.hit, ...pans.L.children, ...pans.R.children], false).find((h) => h.object.userData.pan);
  if (hitPan) return { side: hitPan.object.userData.pan, act: 1 };
  return null;
}
if (!EMBED) {
  let down = null;
  renderer.domElement.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
    const r = renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const p = pickFrom(ray.ray.origin.clone(), ray.ray.direction.clone());
    if (p) change(p.side, p.act);
  });
}

/* ---------- WebXR (Quest 3S) ---------- */
const XR_RIG_SCALE = 0.3;
const rays = [];
for (let i = 0; i < 2; i++) {
  const ctrl = renderer.xr.getController(i);
  const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -3.5)]);
  const line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: HONEY, transparent: true, opacity: 0.85 }));
  ctrl.add(line); rays.push(line);
  const tmpM = new THREE.Matrix4();
  ctrl.addEventListener('selectstart', () => {
    tmpM.identity().extractRotation(ctrl.matrixWorld);
    const o = new THREE.Vector3().setFromMatrixPosition(ctrl.matrixWorld), d = new THREE.Vector3(0, 0, -1).applyMatrix4(tmpM).normalize();
    const p = pickFrom(o, d); if (p) change(p.side, p.act);
  });
  scene.add(ctrl);
}
/* Quest hands: lift a weight off a pan (the beam feels it), drop it on the other pan to move it, or away from the
   scale to take it off; grab the scene to move, turn or resize it; A: next round, B / stick click: reset view */
function sideOf(mesh) { return mesh.parent === pans.L.userData.items ? 'L' : (mesh.parent === pans.R.userData.items ? 'R' : null); }
function panUnder(wp) {
  let best = null, bestD = Infinity;
  for (const s of ['L', 'R']) {
    const c = new THREE.Vector3().setFromMatrixPosition(pans[s].matrixWorld);
    const k = new THREE.Vector3().setFromMatrixScale(pans[s].matrixWorld).x;
    const d = Math.hypot(wp.x - c.x, wp.z - c.z);
    if (d < (PAN_R + 0.18) * k && Math.abs(wp.y - c.y) < 0.9 * k && d < bestD) { best = s; bestD = d; }
  }
  return best;
}
function moveWeight(from, to) {
  if (EMBED) return;
  const p = { L: { ...model.L }, R: { ...model.R } };
  if (p[from].c < 1) return;
  p[from].c -= 1;
  if (to) { if (p[to].c >= 20) return; p[to].c += 1; }
  show({ ...model, L: p.L, R: p.R });
}
attachXRHands(THREE, renderer, scene, camera, {
  grabbables: () => EMBED ? [] : [...live.L, ...live.R].filter((it) => it.kind === 'unit' && it.drop.rest).map((it) => it.mesh),
  onGrab: (mesh) => { mesh.userData.held = true; wake(); },
  onRelease: (mesh, wp, hand, cancelled) => {
    mesh.userData.held = false; wake();
    if (cancelled) return false;
    const from = sideOf(mesh); if (!from) return false;
    const to = panUnder(wp);
    if (to === from) return false;                 // back on its own pan: it settles into its spot
    moveWeight(from, to);                          // onto the other pan, or off the scale
    updateReadout();
    return true;
  },
  onPrimary: () => { if (!EMBED) startRound(roundIdx + 1); },
  wake
});
renderer.xr.addEventListener('sessionstart', () => {
  rig.scale.setScalar(XR_RIG_SCALE); rig.position.set(0, 0.72, -1.05);
  scene.background = new THREE.Color(0x0b0c10); panel.visible = true; wake();
});
renderer.xr.addEventListener('sessionend', () => {
  rig.scale.setScalar(1); rig.position.set(0, 0, 0); panel.visible = XR_PREVIEW; frame();
});
/* desktop check of the VR view: the panel plus two gold rays aimed at the pans */
if (XR_PREVIEW) {
  for (const [i, side] of [[0, 'L'], [1, 'R']]) {
    const from = new THREE.Vector3(side === 'L' ? -0.9 : 0.9, 0.5, 2.8), to = new THREE.Vector3(side === 'L' ? -P.A : P.A, 0.95, 0);
    const g = new THREE.BufferGeometry().setFromPoints([from, to]);
    rig.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: HONEY, transparent: true, opacity: 0.9 })));
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshBasicMaterial({ color: HONEY })); dot.position.copy(to); rig.add(dot);
  }
}
if (!EMBED && navigator.xr && navigator.xr.isSessionSupported) {
  navigator.xr.isSessionSupported('immersive-vr').then((ok) => {
    if (!ok) return;
    const b = $('vr'); b.hidden = false;
    let session = null;
    b.addEventListener('click', async () => {
      if (session) { session.end(); return; }
      try {
        session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] });
        session.addEventListener('end', () => { session = null; b.textContent = 'Enter VR · Quest 3S'; });
        await renderer.xr.setSession(session); b.textContent = 'Leave VR';
      } catch (err) { session = null; }
    });
  }).catch(() => {});
}

/* ---------- loop: physics while anything moves, then rest (no work while idle) ---------- */
function animate(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
  if (!awake && !renderer.xr.isPresenting) return;
  let moving = false;
  for (const side of ['L', 'R']) for (const it of live[side]) {
    if (!it.drop.rest) { if (reduced()) { it.drop.y = 0; it.drop.vy = 0; it.drop.rest = true; } else { P.dropStep(it.drop, dt); moving = true; } }
  }
  const mL = landedMass('L'), mR = landedMass('R');
  if (reduced()) { beamState.theta = P.equilibrium(mL, mR); beamState.omega = 0; }
  else P.step(beamState, mL, mR, dt);
  if (!P.settled(beamState, mL, mR)) moving = true;
  if (controls.update()) moving = true;
  layout(); placeItems();
  renderer.render(scene, camera);
  if (!moving) awake = false;
}
renderer.setAnimationLoop(animate);
if (mqReduce && mqReduce.addEventListener) mqReduce.addEventListener('change', () => show(model, true));

/* ---------- lesson messages ---------- */
if (EMBED) {
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || e.source !== window.parent || !e.data) return;
    const d = e.data;
    if (d.type === 'hive-balance-show' && d.state && d.state.L && d.state.R) {
      const first = !live.L.length && !live.R.length && beamState.theta === 0;
      show({ L: { x: +d.state.L.x || 0, c: +d.state.L.c || 0 }, R: { x: +d.state.R.x || 0, c: +d.state.R.c || 0 }, xv: +d.state.xv || 0,
        xTry: d.xTry == null ? null : +d.xTry, bagText: String(d.bagText == null ? 'x' : d.bagText).slice(0, 3), labels: Array.isArray(d.labels) ? d.labels.map(String) : null }, first && !!d.instant);
    } else if (d.type === 'hive-balance-measure') postHeight();
  });
  parentPost({ type: 'hive-balance-ready' });
  postHeight();
}
window.__balance3d = { model: () => model, beam: () => ({ ...beamState }), level: isLevel, busy: () => awake };
