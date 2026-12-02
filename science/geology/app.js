/* Hive Academy · inside the Earth.
   Cutaway sketch. Crust and asthenosphere are thickened so they can be seen.
   Textbook wording is in the HTML. Three.js r187 is the MIT build in /tour/vendor/.
   The surface map is the NASA Blue Marble already vendored for the atmosphere lesson. */

import * as THREE from 'three';

const SURFACE = 1.42;
const GAP = 1.15;
const AZ0 = GAP / 2;
const AZ1 = Math.PI * 2 - GAP / 2;
// The wedge opens toward the camera's home side. Turning is limited to this arc so the cutaway never swings out of view.
const THETA_MID = 0.72;
const THETA_SPAN = 0.8;
const clampTheta = (t) => Math.max(THETA_MID - THETA_SPAN, Math.min(THETA_MID + THETA_SPAN, t));
const SUN = new THREE.Vector3(0.72, 0.22, -0.55).normalize();

const LAYERS = [
  { id: 'crust', r0: 1.30, r1: SURFACE },
  { id: 'astheno', r0: 1.14, r1: 1.30 },
  { id: 'upper', r0: 1.00, r1: 1.14 },
  { id: 'lower', r0: 0.68, r1: 1.00 },
  { id: 'outer', r0: 0.28, r1: 0.68 },
  { id: 'inner', r0: 0, r1: 0.28 },
];

const ORDER = [...document.querySelectorAll('.lesson[data-layer]')].map((n) => n.dataset.layer);
const $ = (id) => document.getElementById(id);
const card = $('card');
const boot = $('boot');
const fallback = $('fallback');
const statsEl = $('stats');
const stepEl = $('step');
const chipsEl = $('chips');
const labelsEl = $('labels');
const seismic = $('seismic');
const wavePanel = seismic.closest('.graphpanel');
const canvas = $('scene');
const globeEl = canvas.closest('.globe');
const slots = {
  kicker: card.querySelector('[data-slot="kicker"]'),
  title: $('card-title'),
  blurb: card.querySelector('[data-slot="blurb"]'),
  facts: card.querySelector('[data-slot="facts"]'),
};
const overview = { kicker: slots.kicker.textContent, title: slots.title.textContent, blurb: slots.blurb.textContent };
let current = null;
let reduce = motionPref();
let sceneApi = null;
let requestDraw = () => {};
const stats = { calls: 0, triangles: 0 };
$('motion').setAttribute('aria-pressed', reduce ? 'true' : 'false');

function motionPref() {
  try {
    const v = localStorage.getItem('hive-academy-geology-motion');
    if (v === 'reduce') return true;
    if (v === 'full') return false;
  } catch (e) { /* private mode */ }
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
}
function persistMotion(on) {
  try { localStorage.setItem('hive-academy-geology-motion', on ? 'reduce' : 'full'); } catch (e) { /* ignore */ }
}
function fail(message) {
  document.body.classList.remove('has-webgl');
  document.body.classList.add('no-webgl');
  boot.hidden = false;
  boot.textContent = message + ' The text lesson below lists every layer.';
  fallback.open = true;
  statsEl.textContent = '3D view off. Draw calls: 0. Triangles: 0.';
}
function lesson(id) { return document.querySelector(`.lesson[data-layer="${id}"]`); }

function showCard(id) {
  wavePanel.classList.toggle('is-on', id === 'outer');
  if (!id) {
    slots.kicker.textContent = overview.kicker;
    slots.title.textContent = overview.title;
    slots.blurb.hidden = false;
    slots.blurb.textContent = overview.blurb;
    slots.facts.hidden = true;
    slots.facts.replaceChildren();
    card.removeAttribute('data-layer');
    return;
  }
  const section = lesson(id);
  slots.kicker.textContent = 'Layer';
  slots.title.textContent = section.querySelector('h3').textContent;
  slots.blurb.hidden = true;
  const rows = [
    ['Depth', '.depth'],
    ['Temperature', '.temp'],
    ['State', '.state'],
    ['Materials', '.materials'],
    ['Fact', '.fact'],
  ];
  slots.facts.replaceChildren();
  for (const [label, sel] of rows) {
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = section.querySelector(sel).textContent.replace(/^Approximate\.\s*/, '');
    slots.facts.append(dt, dd);
  }
  slots.facts.hidden = false;
  card.dataset.layer = id;
}

function buildChips() {
  for (const id of ORDER) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip';
    btn.dataset.layer = id;
    btn.setAttribute('aria-pressed', 'false');
    const sw = document.createElement('span');
    sw.className = 'swatch';
    sw.setAttribute('aria-hidden', 'true');
    btn.append(sw, document.createTextNode(lesson(id).querySelector('h3').textContent));
    btn.addEventListener('click', () => select(id, { camera: true }));
    chipsEl.append(btn);
  }
}

function frameFor(id) {
  if (!id) return { radius: 4.15, theta: 0.82, phi: 1.16 };
  return { radius: 3.65, theta: 0.62, phi: 1.14 };
}

function select(id, opts = {}) {
  if (id && !ORDER.includes(id)) id = null;
  current = id;
  showCard(id);
  chipsEl.querySelectorAll('.chip').forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.layer === id ? 'true' : 'false');
  });
  const i = ORDER.indexOf(id);
  stepEl.textContent = id ? `Layer ${i + 1} of ${ORDER.length}` : 'Overview';
  labelsEl.querySelectorAll('.tag').forEach((el) => {
    const on = !!id && el.dataset.for === id;
    el.classList.toggle('is-on', on);
    el.classList.toggle('is-dim', !!id && !on);
  });
  if (sceneApi) {
    sceneApi.highlight(id);
    if (opts.camera !== false) sceneApi.frame(id);
  }
  if (opts.hash !== false) {
    const url = location.pathname + location.search + (id ? `#${id}` : '');
    if (location.pathname + location.search + location.hash !== url) history.replaceState(null, '', url);
  }
}
function step(dir) {
  const i = ORDER.indexOf(current);
  const n = ORDER.length;
  const j = i < 0 ? (dir > 0 ? 0 : n - 1) : (i + dir + n) % n;
  select(ORDER[j], { camera: true });
}
function layerFromHash() {
  const id = decodeURIComponent(location.hash.replace(/^#/, ''));
  return ORDER.includes(id) ? id : null;
}

function buildShell(r0, r1, nAz, nPhi, az0, az1) {
  const pos = [], nrm = [], uv = [], idx = [];
  const push = (x, y, z, nx, ny, nz, u, v) => {
    pos.push(x, y, z); nrm.push(nx, ny, nz); uv.push(u, v);
    return pos.length / 3 - 1;
  };
  const row = nAz + 1;
  const grid = (r, sign) => {
    const ids = [];
    for (let iy = 0; iy <= nPhi; iy++) {
      const polar = Math.PI * iy / nPhi;
      const sp = Math.sin(polar), cp = Math.cos(polar);
      for (let ix = 0; ix <= nAz; ix++) {
        const az = az0 + (az1 - az0) * ix / nAz;
        const ca = Math.cos(az), sa = Math.sin(az);
        const nx = sp * ca, ny = cp, nz = sp * sa;
        // u runs against the azimuth so the map is not mirrored. It stays continuous, so the texture repeats instead of wrapping inside the shell.
        const u = 0.5 - az / (Math.PI * 2);
        ids.push(push(r * nx, r * ny, r * nz, sign * nx, sign * ny, sign * nz, u, 1 - polar / Math.PI));
      }
    }
    return ids;
  };
  const outer = grid(r1, 1);
  const inner = grid(r0, -1);
  const quad = (ids) => {
    for (let iy = 0; iy < nPhi; iy++) {
      for (let ix = 0; ix < nAz; ix++) {
        const a = ids[iy * row + ix];
        const b = a + 1;
        const c = ids[(iy + 1) * row + ix];
        idx.push(a, c, b, b, c, c + 1);
      }
    }
  };
  quad(outer);
  quad(inner);
  const wall = (ix) => {
    for (let iy = 0; iy < nPhi; iy++) {
      const o0 = outer[iy * row + ix], o1 = outer[(iy + 1) * row + ix];
      const i0 = inner[iy * row + ix], i1 = inner[(iy + 1) * row + ix];
      idx.push(o0, i0, o1, o1, i0, i1);
    }
  };
  wall(0);
  wall(nAz);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

function rockMaterial({ color, emissive, intensity, opacity, metalness, roughness }) {
  return new THREE.MeshStandardMaterial({
    color, emissive, emissiveIntensity: intensity,
    metalness, roughness, transparent: true, opacity,
    side: THREE.DoubleSide, depthWrite: true,
  });
}

function makePlates(radius) {
  const pts = [];
  const add = (line) => {
    for (let i = 0; i < line.length - 1; i++) pts.push(line[i].x, line[i].y, line[i].z, line[i + 1].x, line[i + 1].y, line[i + 1].z);
  };
  const ll = (lat, lon) => {
    const polar = (90 - lat) * Math.PI / 180;
    const az = -lon * Math.PI / 180;
    return new THREE.Vector3(
      radius * Math.sin(polar) * Math.cos(az),
      radius * Math.cos(polar),
      radius * Math.sin(polar) * Math.sin(az),
    );
  };
  const arc = (a, b, n) => {
    const line = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      line.push(ll(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t));
    }
    return line;
  };
  // Simplified major boundaries, not a survey. Real longitudes (east positive); the shell's azimuth runs the other way.
  add(arc([70, -20], [-55, -15], 18));
  add(arc([60, 140], [-50, 150], 16));
  add(arc([55, 160], [30, 220], 12));
  add(arc([30, -140], [-40, -110], 12));
  add(arc([-40, -110], [-60, -150], 8));
  add(arc([35, 20], [10, 95], 10));
  add(arc([10, 95], [-10, 120], 8));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0.85, depthTest: true }));
  lines.visible = false;
  lines.renderOrder = 6;
  return lines;
}

function init3D() {
  const small = Math.min(window.innerWidth, window.innerHeight) < 760;
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: !small, alpha: true,
    powerPreference: small ? 'low-power' : 'high-performance',
    failIfMajorPerformanceCaveat: false,
  });
  if (!renderer.getContext()) throw new Error('no webgl');
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.04, 40);
  const home = frameFor(null);
  const view = { ...home };
  const target = { ...view };
  const shells = [];
  const pickables = [];
  const nAz = small ? 18 : 24;
  const nPhi = small ? 12 : 16;

  scene.add(new THREE.AmbientLight(0xc8d0dc, 0.38));
  scene.add(new THREE.HemisphereLight(0xffe6c8, 0x2a140c, 0.28));
  const sun = new THREE.DirectionalLight(0xfff4e4, 2.1);
  sun.position.copy(SUN).multiplyScalar(8);
  scene.add(sun);
  const coreLight = new THREE.PointLight(0xff7a32, small ? 1.4 : 2.2, 2.4, 2);
  scene.add(coreLight);

  const day = new THREE.TextureLoader().load(`/science/atmosphere/textures/earth-day-${small ? '1k' : '2k'}.jpg`, () => requestDraw());
  day.colorSpace = THREE.SRGBColorSpace;
  day.wrapS = THREE.RepeatWrapping;
  day.anisotropy = small ? 2 : 4;

  const skin = new THREE.Mesh(
    buildShell(SURFACE - 0.012, SURFACE, nAz, nPhi, AZ0, AZ1),
    new THREE.MeshStandardMaterial({ map: day, roughness: 0.78, metalness: 0.04, side: THREE.DoubleSide, transparent: true, opacity: 1 }),
  );
  skin.userData.layer = 'crust';
  scene.add(skin);
  pickables.push(skin);

  const specs = [
    { id: 'crust', r0: 1.345, r1: 1.408, az0: AZ0, az1: AZ1, color: 0x3e4c5c, emissive: 0x1a120e, intensity: 0.08, metalness: 0.05, roughness: 0.86 },
    { id: 'crust', r0: 1.275, r1: 1.408, az0: 1.15, az1: 2.5, color: 0xc4a882, emissive: 0x3a2414, intensity: 0.1, metalness: 0.04, roughness: 0.9 },
    { id: 'astheno', r0: 1.14, r1: 1.27, az0: AZ0, az1: AZ1, color: 0xc45a32, emissive: 0x8a3018, intensity: 0.35, metalness: 0.08, roughness: 0.7 },
    { id: 'upper', r0: 1.00, r1: 1.135, az0: AZ0, az1: AZ1, color: 0x6d7a42, emissive: 0x3a2810, intensity: 0.16, metalness: 0.06, roughness: 0.78 },
    { id: 'lower', r0: 0.68, r1: 0.995, az0: AZ0, az1: AZ1, color: 0x7a3424, emissive: 0x5a2014, intensity: 0.32, metalness: 0.08, roughness: 0.7 },
    { id: 'outer', r0: 0.29, r1: 0.675, az0: AZ0, az1: AZ1, color: 0xe07a2f, emissive: 0xff5a12, intensity: 0.75, metalness: 0.55, roughness: 0.28 },
  ];
  specs.forEach((spec, i) => {
    const mat = rockMaterial(spec);
    const mesh = new THREE.Mesh(buildShell(spec.r0, spec.r1, nAz, nPhi, spec.az0, spec.az1), mat);
    mesh.userData.layer = spec.id;
    mesh.userData.baseOpacity = 1;
    mesh.userData.baseIntensity = spec.intensity;
    mesh.renderOrder = i;
    scene.add(mesh);
    shells.push(mesh);
    pickables.push(mesh);
  });

  const innerMat = rockMaterial({ color: 0xffe7a8, emissive: 0xfff2c4, intensity: 1.15, opacity: 1, metalness: 0.62, roughness: 0.22 });
  const inner = new THREE.Mesh(new THREE.SphereGeometry(0.275, small ? 14 : 18, small ? 10 : 12), innerMat);
  inner.userData.layer = 'inner';
  inner.userData.baseOpacity = 1;
  inner.userData.baseIntensity = 1.15;
  scene.add(inner);
  shells.push(inner);
  pickables.push(inner);

  const plates = makePlates(SURFACE + 0.02);
  scene.add(plates);

  const starPos = [];
  const count = small ? 80 : 140;
  for (let i = 0; i < count; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(12 + Math.random() * 4);
    starPos.push(v.x, v.y, v.z);
  }
  scene.add(new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3)),
    new THREE.PointsMaterial({ color: 0xd9d3c6, size: 1.2, sizeAttenuation: false, depthWrite: false, transparent: true, opacity: 0.7 }),
  ));

  for (const layer of LAYERS) {
    const el = document.createElement('span');
    el.className = 'tag';
    el.dataset.for = layer.id;
    el.textContent = lesson(layer.id).querySelector('h3').textContent;
    labelsEl.append(el);
  }
  const labelPts = LAYERS.map((layer) => {
    const r = (layer.r0 + layer.r1) / 2 || 0.14;
    return new THREE.Vector3(r * Math.cos(AZ0), 0.15, r * Math.sin(AZ0));
  });

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const tmp = new THREE.Vector3();
  let outerPulse = 0;

  function applyCamera() {
    const sp = Math.sin(view.phi), cp = Math.cos(view.phi);
    camera.position.set(view.radius * sp * Math.cos(view.theta), view.radius * cp, view.radius * sp * Math.sin(view.theta));
    camera.lookAt(0, 0, 0);
  }
  function placeLabels() {
    const w = globeEl.clientWidth, h = globeEl.clientHeight;
    const tags = [...labelsEl.children];
    const shown = [];
    tags.forEach((el, i) => {
      tmp.copy(labelPts[i]).project(camera);
      if (tmp.z > 1) { el.style.opacity = '0'; return; }
      shown.push({ el, y: Math.min(h - 16, Math.max(28, (-tmp.y * 0.5 + 0.5) * h)) });
    });
    shown.sort((a, b) => a.y - b.y);
    for (let i = 1; i < shown.length; i++) if (shown[i].y < shown[i - 1].y + 24) shown[i].y = shown[i - 1].y + 24;
    if (shown.length && shown[shown.length - 1].y > h - 14) {
      const shift = shown[shown.length - 1].y - (h - 14);
      shown.forEach((item) => { item.y -= shift; });
    }
    shown.forEach((item) => {
      item.el.style.opacity = item.el.classList.contains('is-dim') ? '0.35' : '1';
      item.el.style.transform = `translate(10px, ${item.y}px) translateY(-50%)`;
    });
  }
  function render() {
    applyCamera();
    renderer.render(scene, camera);
    placeLabels();
    stats.calls = renderer.info.render.calls;
    stats.triangles = renderer.info.render.triangles;
    const text = `Draw calls: ${stats.calls}. Triangles: ${stats.triangles}.`;
    if (statsEl.textContent !== text) statsEl.textContent = text;
  }
  function resize() {
    const w = globeEl.clientWidth || 800;
    const hgt = globeEl.clientHeight || 480;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small || w < 760 ? 1.25 : 1.5));
    renderer.setSize(w, hgt, false);
    camera.aspect = w / Math.max(1, hgt);
    camera.updateProjectionMatrix();
  }
  let running = false, last = 0;
  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
    last = now;
    const k = reduce ? 1 : 1 - Math.exp(-dt * 5.5);
    let dT = target.theta - view.theta;
    dT = Math.atan2(Math.sin(dT), Math.cos(dT));
    view.radius += (target.radius - view.radius) * k;
    view.theta += dT * k;
    view.phi += (target.phi - view.phi) * k;
    const settled = Math.abs(target.radius - view.radius) < 0.01 && Math.abs(dT) < 0.002 && Math.abs(target.phi - view.phi) < 0.002;
    if (!reduce) {
      outerPulse += dt;
      const outer = shells.find((m) => m.userData.layer === 'outer');
      if (outer && (!current || current === 'outer')) {
        outer.material.emissiveIntensity = outer.userData.baseIntensity * (0.85 + 0.15 * Math.sin(outerPulse * 1.4));
      }
    }
    render();
    if (reduce && settled) { running = false; return; }
    requestAnimationFrame(loop);
  }
  function poke() {
    if (!running) { running = true; last = 0; requestAnimationFrame(loop); }
  }
  sceneApi = {
    highlight(id) {
      for (const mesh of shells) {
        const dim = !!id && mesh.userData.layer !== id;
        mesh.material.opacity = dim ? 0.14 : mesh.userData.baseOpacity;
        mesh.material.emissiveIntensity = dim ? mesh.userData.baseIntensity * 0.25 : mesh.userData.baseIntensity;
        mesh.material.depthWrite = !dim;
      }
      skin.material.opacity = id && id !== 'crust' ? 0.55 : 1;
      skin.material.transparent = true;
      poke();
    },
    frame(id) {
      const f = frameFor(id);
      target.radius = f.radius; target.theta = f.theta; target.phi = f.phi;
      if (reduce) Object.assign(view, f);
      poke();
    },
    zoom(factor) {
      target.radius = Math.min(8, Math.max(1.7, target.radius * factor));
      view.radius = target.radius;
      poke();
    },
    plates(on) { plates.visible = on; poke(); },
    drag(dx, dy) {
      target.theta = clampTheta(target.theta - dx * 0.0055);
      target.phi = Math.max(0.35, Math.min(Math.PI - 0.35, target.phi - dy * 0.0055));
      view.theta = target.theta;
      view.phi = target.phi;
      poke();
    },
    pick(x, y) {
      const rect = canvas.getBoundingClientRect();
      ndc.x = ((x - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((y - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      if (hits.length && hits[0].object.userData.layer) select(hits[0].object.userData.layer, { camera: false });
    },
  };
  const pointers = new Map();
  let pinch = null, drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
    if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, moved: false };
    pinch = null;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size >= 2) {
      const pts = [...pointers.values()];
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pinch && d > 0) sceneApi.zoom(pinch / d);
      pinch = d;
      if (drag) drag.moved = true;
      return;
    }
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (dx * dx + dy * dy > 16) drag.moved = true;
    sceneApi.drag(dx, dy);
    drag.x = e.clientX; drag.y = e.clientY;
  });
  const end = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 0 && drag && !drag.moved) sceneApi.pick(e.clientX, e.clientY);
    if (pointers.size === 0) drag = null;
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); sceneApi.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); running = false; fail('The 3D view stopped.'); });
  new ResizeObserver(() => { resize(); poke(); }).observe(globeEl);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) poke(); });
  resize();
  requestDraw = poke;
  poke();
  window.__atmoStats = () => ({ calls: stats.calls, triangles: stats.triangles, layer: current, reduce });
}

function ignoreKey(el) {
  if (!el || !el.tagName) return false;
  const t = el.tagName;
  return t === 'A' || t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || t === 'SUMMARY' || el.isContentEditable;
}
buildChips();
$('next').addEventListener('click', () => step(1));
$('prev').addEventListener('click', () => step(-1));
$('zoom-in').addEventListener('click', () => sceneApi && sceneApi.zoom(0.82));
$('zoom-out').addEventListener('click', () => sceneApi && sceneApi.zoom(1.22));
$('reset').addEventListener('click', () => sceneApi && sceneApi.frame(current));
$('plates').addEventListener('click', () => {
  const on = $('plates').getAttribute('aria-pressed') !== 'true';
  $('plates').setAttribute('aria-pressed', on ? 'true' : 'false');
  if (sceneApi) sceneApi.plates(on);
});
$('motion').addEventListener('click', () => {
  reduce = !reduce;
  $('motion').setAttribute('aria-pressed', reduce ? 'true' : 'false');
  persistMotion(reduce);
  if (sceneApi) sceneApi.frame(current);
});
window.addEventListener('keydown', (e) => {
  if (ignoreKey(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); step(1); }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); step(-1); }
  else if (e.key === 'Escape') select(null, { camera: true });
  else if (e.key >= '1' && e.key <= String(ORDER.length)) select(ORDER[Number(e.key) - 1], { camera: true });
  else if ((e.key === '+' || e.key === '=') && sceneApi) sceneApi.zoom(0.82);
  else if ((e.key === '-' || e.key === '_') && sceneApi) sceneApi.zoom(1.22);
});
window.addEventListener('hashchange', () => {
  const id = layerFromHash();
  if (id !== current) select(id, { hash: false, camera: true });
});
if (new URLSearchParams(location.search).get('nowebgl') === '1') fail('The 3D view is turned off in this browser.');
else {
  try {
    init3D();
    document.body.classList.add('has-webgl');
    boot.hidden = true;
    fallback.open = false;
    const hashed = layerFromHash();
    if (hashed) select(hashed, { camera: true, hash: false });
  } catch (err) {
    console.error(err);
    fail('The 3D view did not start.');
  }
}
