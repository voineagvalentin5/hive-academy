import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createMenu } from './menu.js?v=20261129b';

const EYE = 1.62, STEP_LIMIT = 0.35, SPEED = 1.8;
const status = document.getElementById('status');
const $ = id => document.getElementById(id);
// Launch context (HiveXR v0.1 brief): simple deep links only. Known keys are validated, unknown keys are ignored,
// and no user or student identifiers are ever read from or written to the URL.
//   /tour/?mode=desktop   /tour/?mode=vr
const MODES = ['desktop', 'vr'];
function launchContext(search) {
  const q = new URLSearchParams(search);
  const mode = MODES.includes(q.get('mode')) ? q.get('mode') : 'desktop';
  return Object.freeze({ app: 'academy', scene: 'academy-hall-route', mode, schemaVersion: 1 });
}
const context = launchContext(location.search);
const DEBUG = new URLSearchParams(location.search).has('debug');
const WANT_VR = context.mode === 'vr';
if (DEBUG) status.hidden = false;
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (isTouch) document.body.classList.add('touch');
if (WANT_VR) document.body.classList.add('vrmode');

const renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.xr.setFoveation(1);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa9c3d8);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 900);
const rig = new THREE.Group();
rig.add(camera);
scene.add(rig);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.42;
scene.add(new THREE.HemisphereLight(0xfff1dd, 0x5a4a38, 0.9));
const sun = new THREE.DirectionalLight(0xffe3bc, 1.5);
sun.position.set(30, 40, 18);
scene.add(sun);
for (const [x, y, z, power] of [[0, 4.6, -1, 28], [0, 4.4, -7, 18], [8, 4.4, -2, 10], [-8, 4.4, -2, 10], [12.1, 3.9, -3.35, 4]]) {
  const lamp = new THREE.PointLight(0xffd2a0, power, 16, 1.7);
  lamp.position.set(x, y, z);
  scene.add(lamp);
}

let route = null, ready = false, tour = null;
const doors = [];                       // {node, angle, leaf}
const openness = { inner: 0, outer: 0 };
let yaw = 0, pitch = 0, ground = 0;
const keys = new Set();

// Walk logic works in the Blender plane: bx = three x, by = -three z.
function heightIn(poly, x, y) {
  const p = poly.pts;
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[0], p[i], p[i + 1]];
    const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
    if (Math.abs(d) < 1e-9) continue;
    const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d;
    const v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d;
    const w = 1 - u - v;
    if (u >= -1e-6 && v >= -1e-6 && w >= -1e-6) return u * a[2] + v * b[2] + w * c[2];
  }
  return null;
}

const swing = k => k * k * (3 - 2 * k);

/** Is (x, y) inside a door leaf at its current swing? */
function hitsLeaf(x, y, clearance = 0.12) {
  return doors.some(d => {
    const gate = route.gates.find(g => g.leaf === d.leaf);
    const hx = d.node.position.x, hy = -d.node.position.z;      // hinge
    const toMiddle = Math.atan2(gate.center[1] - hy, gate.center[0] - hx);
    const a = toMiddle + d.angle * swing(openness[d.leaf]);
    const length = Math.hypot(gate.center[0] - hx, gate.center[1] - hy);
    const ux = Math.cos(a), uy = Math.sin(a);
    const t = THREE.MathUtils.clamp((x - hx) * ux + (y - hy) * uy, 0, length);
    return Math.hypot(x - hx - ux * t, y - hy - uy * t) < clearance;
  });
}

/** Height of walkable ground at (x, y) reachable from height h, or null if blocked. */
function walkable(x, y, h) {
  for (const g of route.gates) {
    if (openness[g.leaf] > 0.8) continue;
    const dx = x - g.center[0], dy = y - g.center[1];
    const along = dx * g.axis[0] + dy * g.axis[1];
    const across = -dx * g.axis[1] + dy * g.axis[0];
    if (Math.abs(along) < g.half + 0.2 && Math.abs(across) < 0.3 && h > 1.2) return null;
  }
  if (h > 1.2 && hitsLeaf(x, y)) return null;
  let best = null;
  for (const poly of route.nav) {
    const z = heightIn(poly, x, y);
    if (z === null || Math.abs(z - h) > STEP_LIMIT) continue;
    if (poly.tag === 'floor') {
      const t = route.table;
      if (((x - t.center[0]) / t.rx) ** 2 + ((y - t.center[1]) / t.ry) ** 2 < 1) continue;
    }
    if (best === null || z > best) best = z;
  }
  return best;
}

const headWorld = new THREE.Vector3();
function headPosition() {
  if (renderer.xr.isPresenting) { camera.updateWorldMatrix(true, false); camera.getWorldPosition(headWorld); }
  else headWorld.set(rig.position.x, rig.position.y + EYE, rig.position.z);
  return headWorld;
}

/** Move by (mx, mz) in three.js space, sliding along edges. Returns true if any movement happened. */
function move(mx, mz) {
  const head = headPosition();
  const tries = [[mx, mz], [mx, 0], [0, mz]];
  for (const [ax, az] of tries) {
    if (!ax && !az) continue;
    const z = walkable(head.x + ax, -(head.z + az), ground);
    if (z !== null) {
      rig.position.x += ax;
      rig.position.z += az;
      ground = z;
      return true;
    }
  }
  return false;
}

function updateDoors(dt) {
  const head = headPosition();
  for (const g of route.gates) {
    const near = Math.hypot(head.x - g.center[0], -head.z - g.center[1]) < 2.9 && Math.abs(ground - 1.6) < 0.6;
    openness[g.leaf] = THREE.MathUtils.clamp(openness[g.leaf] + (near ? dt : -dt) / 1.1, 0, 1);
  }
  for (const d of doors) {
    d.node.rotation.y = d.angle * swing(openness[d.leaf]);
  }
}

function tourPoints() {
  const [outer, inner] = ['outer', 'inner'].map(n => route.gates.find(g => g.leaf === n).center);
  const polar = (r, deg) => [r * Math.cos(deg * Math.PI / 180), r * Math.sin(deg * Math.PI / 180)];
  const dir = [outer[0] - inner[0], outer[1] - inner[1]];
  const out = [outer[0] + 0.9, outer[1] + 0.3];
  return [[outer[0] + 6.9, outer[1] + 2.15], [outer[0] + 2.6, outer[1] + 0.82], out, outer, inner,
    [inner[0] - dir[0] * 0.38, inner[1] - dir[1] * 0.38 - 0.1], polar(10.55, 14), polar(8, 13.8), polar(5.4, 13.8), [3.1, 0.5], [0.6, -1.4]];
}

function startTour() { reset(); tour = { points: tourPoints(), i: 0, stuck: 0, done: false }; }

function tourStep(dt) {
  const head = headPosition();
  const target = tour.points[tour.i];
  const dx = target[0] - head.x, dz = -target[1] - head.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.12) {
    if (++tour.i >= tour.points.length) { tour.done = true; yawTarget(-0.6, 9.4, dt, true); finishTour(); }
    return;
  }
  const step = Math.min(dist, SPEED * dt);
  const moved = move(dx / dist * step, dz / dist * step);
  tour.stuck = moved ? 0 : tour.stuck + dt;
  yawTarget(target[0], target[1], dt);
}
function yawTarget(bx, by, dt, snap) {
  if (renderer.xr.isPresenting) return;                 // never rotate a headset user's view
  const head = headPosition();
  const want = Math.atan2(-(bx - head.x), -(-by - head.z));
  const diff = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw));
  yaw += snap ? diff : diff * Math.min(1, dt * 3);
  pitch *= 1 - Math.min(1, dt * 2);
}
let lastTour = null;
function finishTour() {
  lastTour = tour; tour = null;
  if (!renderer.xr.isPresenting && !window.hive?.simulating) showCard('done');
}

/* ---------- page UI: start card, end card, HUD ---------- */
function showCard(which) {
  $('intro').hidden = which !== 'intro';
  $('done').hidden = which !== 'done';
  document.body.classList.toggle('touring', !which);
  if (which) (WANT_VR && which === 'intro' && !$('vr').hidden ? $('vr') : document.querySelector(`#${which} .btn`))?.focus({ preventScroll: true });
}
function begin(guided) {
  showCard(null);
  if (!ready) return;
  if (guided) startTour(); else reset();
}

function reset() {
  const [sx, sy, sz] = route.start;
  tour = null;
  openness.inner = openness.outer = 0;
  if (renderer.xr.isPresenting) {
    const head = headPosition();
    rig.position.x += sx - head.x;
    rig.position.z += -sy - head.z;
  } else rig.position.set(sx, sz, -sy);
  ground = sz;
  rig.position.y = sz;
  yaw = Math.atan2(-(route.lookAt[0] - sx), -(-route.lookAt[1] - -sy));
  pitch = 0.08;
  if (!renderer.xr.isPresenting) rig.rotation.y = 0;
}

let turnLatch = false;
function headsetInput(dt) {
  const session = renderer.xr.getSession();
  if (!session) return;
  for (const source of session.inputSources) {
    const axes = source.gamepad?.axes;
    if (!axes) continue;
    const [x = 0, y = 0] = axes.length >= 4 ? [axes[2], axes[3]] : [axes[0], axes[1]];
    if (source.handedness === 'left' && Math.hypot(x, y) > 0.18) {
      tour = null;
      const q = new THREE.Quaternion(); camera.getWorldQuaternion(q);
      const heading = new THREE.Euler().setFromQuaternion(q, 'YXZ').y;
      const s = SPEED * dt;
      move((x * Math.cos(heading) + y * Math.sin(heading)) * s, (-x * Math.sin(heading) + y * Math.cos(heading)) * s);
    }
    if (source.handedness === 'right') {
      if (Math.abs(x) > 0.7 && !turnLatch) {
        turnLatch = true;
        const before = headPosition().clone();
        const angle = -Math.sign(x) * Math.PI / 6;          // 30 degree snap turn about the head
        const off = rig.position.clone().sub(before).applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
        rig.position.x = before.x + off.x;
        rig.position.z = before.z + off.z;
        rig.rotation.y += angle;
      } else if (Math.abs(x) < 0.3) turnLatch = false;
    }
  }
}

function update(dt) {
  if (renderer.xr.isPresenting) headsetInput(dt);
  else {
    let f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    let r = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    if (joy.active && Math.hypot(joy.x, joy.y) > 0.15) { f = -joy.y; r = joy.x; }
    if (f || r) {
      tour = null;
      const s = SPEED * dt * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 2 : 1) / Math.max(1, Math.hypot(f, r));
      move((-Math.sin(yaw) * f + Math.cos(yaw) * r) * s, (-Math.cos(yaw) * f - Math.sin(yaw) * r) * s);
    }
  }
  if (tour) tourStep(dt);
  updateDoors(dt);
  rig.position.y += (ground - rig.position.y) * Math.min(1, dt * 14);
  if (!renderer.xr.isPresenting) {
    camera.position.set(0, EYE, 0);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
  }
  updateMenu();
}

addEventListener('keydown', e => { keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); if (ready && $('intro').hidden === false && /^(Key[WASD]|Arrow)/.test(e.code)) showCard(null); });
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
let drag = null, press = null;
renderer.domElement.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; press = [e.clientX, e.clientY]; renderer.domElement.setPointerCapture(e.pointerId); });
renderer.domElement.addEventListener('pointerup', e => {
  drag = null;
  // a click or tap (not a drag) on a panel opens it
  if (e.button === 0 && press && Math.hypot(e.clientX - press[0], e.clientY - press[1]) < 8) { const hit = pickOnScreen(e); if (hit) openSubject(hit); }
  press = null;
});
renderer.domElement.addEventListener('pointercancel', () => drag = press = null);
renderer.domElement.addEventListener('pointermove', e => {
  if (!drag) { hovered = pickOnScreen(e); renderer.domElement.style.cursor = hovered ? 'pointer' : ''; return; }
  yaw += (e.clientX - drag[0]) * 0.004;
  pitch = THREE.MathUtils.clamp(pitch + (e.clientY - drag[1]) * 0.003, -1.2, 1.2);
  drag = [e.clientX, e.clientY];
});
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
$('tour').onclick = e => { e.currentTarget.blur(); if (ready) startTour(); };
$('reset').onclick = e => { e.currentTarget.blur(); if (ready) reset(); };
$('start').onclick = () => begin(true);
$('free').onclick = () => begin(false);
$('again').onclick = () => begin(true);
$('stay').onclick = () => showCard(null);

/* touch joystick */
const joy = { active: false, x: 0, y: 0, id: null };
{
  const pad = $('joy'), knob = $('joy-knob');
  const set = e => {
    const r = pad.getBoundingClientRect(), R = r.width / 2;
    let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R;
    const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
    joy.x = x; joy.y = y; knob.style.transform = `translate(${x * R * 0.6}px, ${y * R * 0.6}px)`;
  };
  pad.addEventListener('pointerdown', e => { joy.active = true; joy.id = e.pointerId; pad.setPointerCapture(e.pointerId); set(e); e.stopPropagation(); });
  pad.addEventListener('pointermove', e => { if (joy.active && e.pointerId === joy.id) set(e); });
  const end = () => { joy.active = false; joy.x = joy.y = 0; knob.style.transform = ''; };
  pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
}

/* study menu: panels on the teaching floor, chosen by click, tap, controller trigger or hand pinch */
let menu = null;
const MENU_SPOT = [0.6, 1.4], MENU_FACING = [-0.6, -9.4];      // where the guided walk ends, and where it looks
async function loadMenu() {
  try {
    const res = await fetch('/subjects.json?v=' + window.TOUR_VERSION);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const { subjects } = await res.json();
    await Promise.all([400, 600].map(w => document.fonts.load(`${w} 40px Inter`))).catch(() => {});
    menu = createMenu(subjects, MENU_SPOT, MENU_FACING);
    scene.add(menu.group);
  } catch (err) { console.warn('Study menu unavailable:', err); }      // the tour still works without it
}

const pointers = [0, 1].map(i => {
  const c = renderer.xr.getController(i);
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -2.5)]),
    new THREE.LineBasicMaterial({ color: 0xf2b632 }));
  line.visible = false;
  c.add(line);
  c.addEventListener('connected', () => c.userData.on = true);
  c.addEventListener('disconnected', () => c.userData.on = false);
  rig.add(c);
  return c;
});
const rayFrom = new THREE.Vector3(), rayDir = new THREE.Vector3(), turn = new THREE.Quaternion();
function pickWithPose(position, orientation) {                  // a target-ray pose inside the rig
  rig.updateMatrixWorld(true);
  rayFrom.copy(position).applyMatrix4(rig.matrixWorld);
  turn.copy(orientation);
  rayDir.set(0, 0, -1).applyQuaternion(turn).applyQuaternion(rig.quaternion);
  return menu?.pick(rayFrom, rayDir) ?? null;
}

const mouse = new THREE.Vector2(), screenRay = new THREE.Raycaster();
function pickOnScreen(e) {
  const r = renderer.domElement.getBoundingClientRect();
  mouse.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  camera.updateMatrixWorld(true);
  screenRay.setFromCamera(mouse, camera);
  return menu?.pick(screenRay.ray.origin, screenRay.ray.direction) ?? null;
}

let hovered = null;
function updateMenu() {
  if (!menu) return;
  const head = headPosition();
  menu.group.visible = !tour && ground < 0.3 && Math.hypot(head.x - MENU_SPOT[0], head.z - MENU_SPOT[1]) < 3.5;
  const hot = new Set();
  for (const c of pointers) {
    const on = renderer.xr.isPresenting && menu.group.visible && !!c.userData.on;
    c.children[0].visible = on;
    const hit = on && pickWithPose(c.position, c.quaternion);
    if (hit) hot.add(hit);
  }
  if (!renderer.xr.isPresenting && hovered) hot.add(hovered);
  menu.highlight(hot);
}

let leaving = false;
async function openSubject(panel) {
  if (leaving) return;
  leaving = true;
  const { href } = panel.userData.subject;
  try { await renderer.xr.getSession()?.end(); } catch (err) { console.warn(err); }   // lessons are flat pages
  location.assign(href);
}
addEventListener('pageshow', () => leaving = false);

function onSelect(e) {
  if (!ready) return;
  const pose = e.frame.getPose(e.inputSource.targetRaySpace, renderer.xr.getReferenceSpace());
  const hit = pose && pickWithPose(pose.transform.position, pose.transform.orientation);
  if (hit) openSubject(hit);
  else if (tour) tour = null;
  else startTour();
}

/* VR: the button only appears when the browser says immersive VR is supported */
let vrSupported = false;
async function checkVR() {
  try { vrSupported = !!(navigator.xr && await navigator.xr.isSessionSupported('immersive-vr')); } catch { vrSupported = false; }
  $('vr').hidden = $('vr2').hidden = !vrSupported;
  if (vrSupported && WANT_VR && !$('intro').hidden) $('vr').focus({ preventScroll: true });
  if (WANT_VR) {
    $('vr-note').hidden = false;
    if (!vrSupported) $('vr-note').textContent = 'VR isn’t available in this browser. Open this page in your headset’s browser, or take the tour here.';
  }
}
async function enterVR() {
  if (!vrSupported || renderer.xr.isPresenting) return;
  try {
    const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] });
    session.addEventListener('select', onSelect);
    await renderer.xr.setSession(session);
    showCard(null);
  } catch (err) {
    console.warn('Could not start VR:', err);
    $('vr-note').hidden = false;
    $('vr-note').textContent = 'The headset didn’t start VR. Try again, or take the tour on screen.';
  }
}
$('vr').onclick = enterVR;
$('vr2').onclick = enterVR;
checkVR();

const RIDGE_HAZE = [0x35564a, 0x486a70, 0x678596, 0x8aa5ba];
function tune(root) {
  root.traverse(o => {
    if (!o.isMesh) return;
    const list = Array.isArray(o.material) ? o.material : [o.material];
    const swapped = list.map(m => {
      const ridge = /ridge[_ ]?(\d)/i.exec(m.name) || /ridge[_ ]?(\d)/i.exec(o.name);
      if (ridge) return new THREE.MeshBasicMaterial({ name: m.name, color: RIDGE_HAZE[Math.min(3, +ridge[1])], side: THREE.DoubleSide, toneMapped: false });
      if (m.map) m.map.anisotropy = 4;
      if (m.transparent) m.depthWrite = false;
      return m;
    });
    o.material = Array.isArray(o.material) ? swapped : swapped[0];
  });
}

/** Draw repeated meshes (seats, planting, rocks) in one call per geometry + material. */
function batchRepeats(root) {
  root.updateMatrixWorld(true);
  const groups = new Map();
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh) return;
    for (let p = o; p; p = p.parent) if (p.name.startsWith('DOOR_')) return;
    const key = o.geometry.uuid + '|' + o.material.uuid;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(o);
  });
  for (const list of groups.values()) {
    if (list.length < 3) continue;
    const batch = new THREE.InstancedMesh(list[0].geometry, list[0].material, list.length);
    list.forEach((o, i) => { batch.setMatrixAt(i, o.matrixWorld); o.removeFromParent(); });
    batch.computeBoundingSphere();
    scene.add(batch);
  }
}

function progress(loaded, total) {
  const pct = Math.min(100, Math.round(loaded / (total || window.TOUR_SIZE || 1) * 100));
  $('load-bar').style.width = pct + '%';
  $('load-pct').textContent = pct + '%';
  $('loading').setAttribute('aria-valuenow', String(pct));
}
async function load() {
  route = await (await fetch('./assets/route.json?v=' + window.TOUR_VERSION)).json();
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync('./assets/hive_route.glb?v=' + window.TOUR_VERSION, e => progress(e.loaded, e.total));
  progress(1, 1);
  $('load-msg').textContent = '· setting up';
  tune(gltf.scene);
  scene.add(gltf.scene);
  batchRepeats(gltf.scene);
  for (const d of route.doors) {
    const node = gltf.scene.getObjectByName(d.name);
    if (!node) throw new Error('missing door ' + d.name);
    doors.push({ node, angle: d.angle, leaf: d.leaf });
  }
  await loadMenu();
  reset();
  ready = true;
  renderer.compile(scene, camera);
  document.body.classList.add('ready');
  showCard('intro');
}

// A headset reports whichever way you happen to be facing in your room. On entering VR, turn the rig so that
// direction matches the desktop view (the doors, at the start), and keep your head over the same spot.
let alignPending = false;
renderer.xr.addEventListener('sessionstart', () => { alignPending = true; document.body.classList.add('in-vr'); });
renderer.xr.addEventListener('sessionend', () => {
  alignPending = false;
  rig.position.set(headWorld.x, ground, headWorld.z);   // stay where you were when you took the headset off
  rig.rotation.y = 0;
  document.body.classList.remove('in-vr');
  showCard(null);
});

/** position / orientation: the head pose inside the rig, as the headset reports it. */
function alignHeadset(position, orientation) {
  const q = new THREE.Quaternion(orientation.x, orientation.y, orientation.z, orientation.w);
  const headYaw = new THREE.Euler().setFromQuaternion(q, 'YXZ').y;
  rig.rotation.y = yaw - headYaw;
  const offset = new THREE.Vector3(position.x, 0, position.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), rig.rotation.y);
  rig.position.x -= offset.x;
  rig.position.z -= offset.z;
}

function tryAlign() {
  const space = renderer.xr.getReferenceSpace();
  const pose = space && renderer.xr.getFrame()?.getViewerPose(space);
  if (!pose) return;                                     // tracking not ready yet: try again next frame
  alignHeadset(pose.transform.position, pose.transform.orientation);
  alignPending = false;
}

let lastNow = performance.now();
let frames = 0, since = 0;
renderer.setAnimationLoop(() => {
  const now = performance.now(), elapsed = (now - lastNow) / 1000; lastNow = now;
  const dt = Math.min(elapsed, 0.05);                    // never jump through a wall after a stall
  if (!ready) return;
  // Align first, and hold movement for that one frame: the camera only picks up the new facing when drawn.
  if (alignPending && renderer.xr.isPresenting) tryAlign();
  else provider.update(dt);
  renderer.render(scene, camera);
  frames++; since += elapsed;                            // real time, so the frame rate is honest
  if (DEBUG && since > 1) {
    const i = renderer.info.render;
    status.textContent = `${Math.round(frames / since)} fps · ${i.calls} draw calls · ${(i.triangles / 1000).toFixed(0)}k triangles`;
    frames = 0; since = 0;
  }
});

// Test hooks: run the walk logic without waiting for screen frames.
window.hive = {
  get ready() { return ready; },
  get state() { const h = headPosition(); return { x: +h.x.toFixed(2), y: +(-h.z).toFixed(2), ground: +ground.toFixed(2), tourPoint: tour ? tour.i : null }; },
  render() { update(0); renderer.render(scene, camera); const i = renderer.info.render; return { calls: i.calls, triangles: i.triangles }; },
  simulating: false,
  simulate(seconds = 40, upTo = Infinity) {
    this.simulating = true;
    startTour();
    const log = [], dt = 1 / 60;
    let run = tour;
    for (let t = 0; t < seconds && tour; t += dt) {
      const before = run.i;
      update(dt);
      if (run.i !== before) log.push({ point: before, t: +t.toFixed(1), ground: +ground.toFixed(2), doors: { ...openness } });
      if (run.stuck > 2 || run.i >= upTo) break;
    }
    if (tour) tour = null;
    this.simulating = false;
    update(0);
    const head = headPosition();
    return { done: run.done, reached: run.i, of: run.points.length, stuck: run.stuck, head: [head.x, -head.z, ground], log };
  },
  /** Run the current walk forward by simulated seconds (test hook; shows the end card like a real walk). */
  advance(seconds = 60) {
    const dt = 1 / 60;
    for (let t = 0; t < seconds && tour; t += dt) update(dt);
    return { ...this.state, touring: !!tour, finished: !!lastTour?.done };
  },
  walkable: (x, y, h) => walkable(x, y, h),
  /** Run the VR-entry alignment on a made-up head pose; report where that head ends up and faces. */
  testAlign(headYawDeg, pos = { x: 0, y: 1.6, z: 0 }, pitchDeg = 0) {
    reset();
    const rad = Math.PI / 180;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitchDeg * rad, headYawDeg * rad, 0, 'YXZ'));
    alignHeadset(pos, q);
    rig.updateMatrixWorld(true);
    const head = new THREE.Vector3(pos.x, pos.y, pos.z).applyMatrix4(rig.matrixWorld);
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q).applyQuaternion(rig.quaternion).setY(0).normalize();
    const [sx, sy] = route.start;
    const want = new THREE.Vector3(route.lookAt[0] - sx, 0, -(route.lookAt[1] - sy)).normalize();
    const result = { degreesOffDoors: +(fwd.angleTo(want) / rad).toFixed(3), metresOffStart: +Math.hypot(head.x - sx, head.z + sy).toFixed(4) };
    rig.rotation.y = 0;
    reset();
    return result;
  },
  look(y, p = 0) { yaw = y; pitch = p; return this.render(); },
  /** What a straight line between two Blender-space points runs into (glass is ignored). */
  ray(from, to) {
    const a = new THREE.Vector3(from[0], from[2], -from[1]), b = new THREE.Vector3(to[0], to[2], -to[1]);
    scene.updateMatrixWorld(true);
    const cast = new THREE.Raycaster(a, b.clone().sub(a).normalize(), 0.01, a.distanceTo(b));
    return cast.intersectObjects(scene.children, true).filter(h => !h.object.material.transparent).map(h => {
      let door = null;
      for (let p = h.object; p; p = p.parent) if (/^DOOR_(inner|outer)_[ab]$/.test(p.name)) door = p.name;
      return { name: h.object.name, material: h.object.material.name, door, d: +h.distance.toFixed(2),
        at: [+h.point.x.toFixed(2), +(-h.point.z).toFixed(2), +h.point.y.toFixed(2)] };
    });
  },
  /** Stand at (x, y, height) looking at (lx, ly), with the doors held at the given openness. */
  view(x, y, h, lx, ly, open = 1, p = 0) {
    tour = null;
    openness.inner = openness.outer = open;
    rig.position.set(x, h, -y);
    ground = h;
    yaw = Math.atan2(-(lx - x), (ly - y));
    pitch = p;
    for (const d of doors) d.node.rotation.y = d.angle * open;
    camera.position.set(0, EYE, 0);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    updateMenu();
    renderer.render(scene, camera);
  },
  /** Menu test hooks. */
  get menu() { return menu; },
  select: onSelect,
  camera, rig,
};

// Scene provider shape (id, load, update, getDestinations, dispose) so this hall can move onto the shared HiveXR
// runtime later. For now the runtime pieces (renderer, rig, input, XR session) stay in this file.
const provider = {
  id: 'academy-hall-route',
  load: ctx => load(ctx),
  update: (dt, state) => update(dt, state),
  getDestinations: () => [
    { id: 'entrance', label: 'Entrance steps' },
    { id: 'teaching-floor', label: 'Teaching floor' },
  ],
  dispose() {
    renderer.setAnimationLoop(null);
    scene.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      for (const m of [].concat(o.material || [])) { for (const k in m) if (m[k]?.isTexture) m[k].dispose(); m.dispose(); }
    });
    renderer.dispose();
  },
};
window.hiveTourProvider = provider;

provider.load(context).catch(err => {
  document.body.classList.add('failed');
  $('loading').querySelector('.loading__title').textContent = 'The tour didn’t load';
  $('load-msg').textContent = '· please refresh to try again';
  console.error(err);
});
