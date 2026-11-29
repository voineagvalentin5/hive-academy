/* Hive Academy · layers of the atmosphere.
   Stylized cutaway, not a scale model and not a forecast.
   radiusAt() gives the low 100 km more visual room than the exosphere.
   Textbook wording lives in the HTML. Three.js r187 is the MIT build
   already vendored for the tour at /tour/vendor/build/ (no CDN). */

import * as THREE from 'three';

const EARTH_R = 1.42;
const SPAN_LOW = 1.08;  // 0–100 km
const SPAN_MID = 0.64;  // 100–700 km
const SPAN_HIGH = 0.46; // 700–10,000 km
const THERMO_TOP = 650; // drawing split inside the approximate 500–700 km top
const GAP = 1.22;
const AZ0 = GAP / 2;
const AZ1 = Math.PI * 2 - GAP / 2;

const LAYERS = [
  { id: 'troposphere', km0: 0, km1: 12, color: 0xc99a4b, opacity: 0.42, emissive: 0.28 },
  { id: 'stratosphere', km0: 12, km1: 50, color: 0x6e9ec4, opacity: 0.34, emissive: 0.22 },
  { id: 'mesosphere', km0: 50, km1: 85, color: 0x8d78b8, opacity: 0.3, emissive: 0.22 },
  { id: 'thermosphere', km0: 85, km1: THERMO_TOP, color: 0x4e86a8, opacity: 0.2, emissive: 0.2 },
  { id: 'exosphere', km0: THERMO_TOP, km1: 10000, color: 0xd2c6b4, opacity: 0.12, emissive: 0.16 },
];

const ORDER = [...document.querySelectorAll('.lesson[data-layer]')].map((n) => n.dataset.layer);

function radiusAt(km) {
  if (km <= 100) return EARTH_R + (km / 100) * SPAN_LOW;
  if (km <= 700) return EARTH_R + SPAN_LOW + ((km - 100) / 600) * SPAN_MID;
  const t = Math.min(Math.max(km - 700, 0) / 9300, 1);
  return EARTH_R + SPAN_LOW + SPAN_MID + t * SPAN_HIGH;
}

const $ = (id) => document.getElementById(id);
const card = $('card');
const boot = $('boot');
const fallback = $('fallback');
const statsEl = $('stats');
const stepEl = $('step');
const chipsEl = $('chips');
const labelsEl = $('labels');
const canvas = $('scene');
const globeEl = canvas.closest('.globe');

const slots = {
  kicker: card.querySelector('[data-slot="kicker"]'),
  title: $('card-title'),
  range: card.querySelector('[data-slot="range"]'),
  trend: card.querySelector('[data-slot="trend"]'),
  facts: card.querySelector('[data-slot="facts"]'),
  flies: card.querySelector('[data-slot="flies"]'),
};
const overview = {
  kicker: slots.kicker.textContent,
  title: slots.title.textContent,
  range: slots.range.textContent,
};

let current = null;
let reduce = motionPref();
let sceneApi = null;
const stats = { calls: 0, triangles: 0 };

$('motion').setAttribute('aria-pressed', reduce ? 'true' : 'false');

function motionPref() {
  try {
    const v = localStorage.getItem('hive-academy-science-motion');
    if (v === 'reduce') return true;
    if (v === 'full') return false;
  } catch (e) { /* private mode */ }
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function persistMotion(on) {
  try { localStorage.setItem('hive-academy-science-motion', on ? 'reduce' : 'full'); } catch (e) { /* ignore */ }
}

function fail(message) {
  document.body.classList.remove('has-webgl');
  document.body.classList.add('no-webgl');
  boot.hidden = false;
  boot.textContent = message + ' The text lesson below lists every layer.';
  fallback.open = true;
  statsEl.textContent = '3D view off. Draw calls: 0. Triangles: 0.';
}

function lesson(id) {
  return document.querySelector(`.lesson[data-layer="${id}"]`);
}

function showCard(id) {
  if (!id) {
    slots.kicker.textContent = overview.kicker;
    slots.title.textContent = overview.title;
    slots.range.textContent = overview.range;
    slots.trend.textContent = '';
    slots.facts.replaceChildren();
    slots.flies.replaceChildren();
    card.removeAttribute('data-layer');
    return;
  }
  const section = lesson(id);
  slots.kicker.textContent = 'Layer';
  slots.title.textContent = section.querySelector('h3').textContent;
  slots.range.textContent = section.querySelector('.range').textContent;
  slots.trend.textContent = section.querySelector('.trend').textContent;
  slots.facts.replaceChildren(...[...section.querySelectorAll('.facts li')].map((li) => li.cloneNode(true)));
  slots.flies.replaceChildren(section.querySelector('.flies').cloneNode(true));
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

function setPressed(id) {
  chipsEl.querySelectorAll('.chip').forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.layer === id ? 'true' : 'false');
  });
  const i = ORDER.indexOf(id);
  stepEl.textContent = id ? `Layer ${i + 1} of ${ORDER.length}` : 'Overview';
}

function frameFor(id) {
  if (!id) return { radius: 14.4, theta: 0.52, phi: 1.16 };
  const layer = LAYERS.find((l) => l.id === id);
  const outer = radiusAt(layer.km1);
  return {
    radius: Math.max(3.15, Math.min(13.5, outer * 2.25)),
    theta: 0.42,
    phi: 1.1,
  };
}

function select(id, opts = {}) {
  if (id && !ORDER.includes(id)) id = null;
  current = id;
  showCard(id);
  setPressed(id);
  highlightGraph(id);
  if (sceneApi) sceneApi.highlight(id);
  if (opts.camera !== false && sceneApi) sceneApi.frame(id);
  if (opts.hash !== false) {
    const url = location.pathname + location.search + (id ? `#${id}` : '');
    if (location.pathname + location.search + location.hash !== url) history.replaceState(null, '', url);
  }
  labelsEl.querySelectorAll('.tag').forEach((el) => {
    const owners = (el.dataset.for || '').split(' ');
    el.classList.toggle('is-on', !!id && owners.includes(id));
  });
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

/* ---------- temperature graph (same stretch as the globe) ---------- */

function buildGraph() {
  const svg = $('graph');
  const NS = 'http://www.w3.org/2000/svg';
  const W = 400, H = 540;
  const x0 = 78, x1 = 248, yTop = 26, yBot = 492;
  const span = radiusAt(10000) - EARTH_R;
  const yAt = (km) => yBot - ((radiusAt(km) - EARTH_R) / span) * (yBot - yTop);
  const c0 = -100, c1 = 40;
  const xAt = (c) => x0 + ((c - c0) / (c1 - c0)) * (x1 - x0);
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const el = (name, attrs) => {
    const n = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };
  const add = (name, attrs) => { const n = el(name, attrs); svg.append(n); return n; };

  const defs = add('defs', {});
  const marker = el('marker', {
    id: 'rise', viewBox: '0 0 8 8', markerWidth: '7', markerHeight: '7', refX: '6', refY: '4', orient: 'auto',
  });
  marker.append(el('path', { d: 'M0 1 L7 4 L0 7 Z', fill: '#ffd36b' }));
  const hatch = el('pattern', { id: 'thin', patternUnits: 'userSpaceOnUse', width: '7', height: '7', patternTransform: 'rotate(40)' });
  hatch.append(el('line', { x1: '0', y1: '0', x2: '0', y2: '7', stroke: 'rgba(210,198,180,.45)', 'stroke-width': '1.4' }));
  defs.append(marker, hatch);

  for (const layer of LAYERS) {
    const y = yAt(layer.km1);
    const h = Math.max(1, yAt(layer.km0) - y);
    add('rect', {
      class: 'band',
      'data-layer': layer.id,
      x: x0, y, width: x1 - x0, height: h,
      fill: '#' + layer.color.toString(16).padStart(6, '0'),
    });
  }
  const exo = LAYERS[LAYERS.length - 1];
  add('rect', {
    x: x0, y: yAt(exo.km1), width: x1 - x0, height: Math.max(1, yAt(exo.km0) - yAt(exo.km1)),
    fill: 'url(#thin)',
  });

  for (const c of [-100, -50, 0, 40]) {
    const x = xAt(c);
    add('line', { x1: x, x2: x, y1: yTop, y2: yBot, stroke: 'rgba(236,232,225,.12)', 'stroke-width': '1' });
    add('text', { x, y: yBot + 16, 'text-anchor': 'middle', fill: '#a7a29a', 'font-size': '11', 'font-family': 'Montserrat, system-ui, sans-serif' }).textContent = String(c);
  }
  add('text', { x: (x0 + x1) / 2, y: H - 6, 'text-anchor': 'middle', fill: '#a7a29a', 'font-size': '11', 'font-family': 'Montserrat, system-ui, sans-serif' }).textContent = 'Temperature °C, approximate';

  const marks = [
    [0, '0'],
    [12, '12 km'],
    [50, '50'],
    [85, '85'],
    [100, '100 km'],
    [400, 'ISS'],
    [THERMO_TOP, '≈600–700'],
    [10000, '10,000'],
  ];
  for (const [km, label] of marks) {
    const y = yAt(km);
    const karman = km === 100;
    add('line', {
      x1: x0, x2: x1, y1: y, y2: y,
      stroke: karman ? '#ffd36b' : 'rgba(224,181,106,.45)',
      'stroke-width': karman ? '1.4' : '1',
      'stroke-dasharray': karman ? '4 3' : '2 4',
    });
    add('text', {
      x: x0 - 6, y: y + 3, 'text-anchor': 'end',
      fill: karman ? '#ffd36b' : '#d6d1c8',
      'font-size': '10', 'font-family': 'Montserrat, system-ui, sans-serif',
    }).textContent = label;
  }

  const temps = [[0, 15], [12, -56], [50, -15], [85, -85]];
  const d = temps.map(([km, c], i) => `${i ? 'L' : 'M'}${xAt(c).toFixed(1)} ${yAt(km).toFixed(1)}`).join(' ');
  add('path', { id: 'curve', d, fill: 'none', stroke: '#ffd36b', 'stroke-width': '2.6', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
  for (const [km, c] of temps) {
    add('circle', { cx: xAt(c), cy: yAt(km), r: '3.2', fill: '#111216', stroke: '#ffd36b', 'stroke-width': '1.6' });
  }
  const xA = xAt(-85), yA = yAt(85);
  add('path', {
    d: `M${xA} ${yA} C ${xA + 36} ${yA - 10}, ${x1 - 20} ${yAt(150)}, ${x1 + 8} ${yAt(180)}`,
    fill: 'none', stroke: '#ffd36b', 'stroke-width': '1.6', 'stroke-dasharray': '4 3', 'marker-end': 'url(#rise)',
  });
  add('text', {
    x: x1 + 12, y: yAt(150), fill: '#ffd36b', 'font-size': '11', 'font-family': 'Montserrat, system-ui, sans-serif',
  }).textContent = 'Thermosphere rises';
  add('text', {
    x: x1 + 12, y: yAt(150) + 14, fill: '#d6d1c8', 'font-size': '10', 'font-family': 'Montserrat, system-ui, sans-serif',
  }).textContent = 'off this scale';
  add('text', {
    x: (x0 + x1) / 2, y: (yAt(10000) + yAt(THERMO_TOP)) / 2, 'text-anchor': 'middle',
    fill: '#d6d1c8', 'font-size': '11', 'font-family': 'Montserrat, system-ui, sans-serif',
  }).textContent = 'Exosphere: too thin to plot';

}

function highlightGraph(id) {
  document.querySelectorAll('#graph .band').forEach((node) => {
    const on = node.dataset.layer === id;
    node.classList.toggle('is-on', on);
    node.classList.toggle('is-dim', !!id && !on);
  });
}

/* ---------- 3D ---------- */

function paintEarth() {
  const W = 512, H = 256;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const ocean = g.createLinearGradient(0, 0, 0, H);
  ocean.addColorStop(0, '#1a3d5c');
  ocean.addColorStop(0.5, '#14344e');
  ocean.addColorStop(1, '#1a3d5c');
  g.fillStyle = ocean;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#e4dfd4';
  g.fillRect(0, 0, W, 14);
  g.fillRect(0, H - 14, W, 14);
  g.fillStyle = '#c4a15a';
  const blob = (lon, lat, rx, ry, rot) => {
    const x = ((lon + 180) / 360) * W;
    const y = ((90 - lat) / 180) * H;
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  };
  // Stylized land, centered so Africa and Europe face the opening. Not a chart.
  blob(10, 48, 22, 14, -0.2);
  blob(20, 8, 26, 32, 0.15);
  blob(48, 26, 16, 10, 0);
  blob(80, 50, 36, 16, 0.05);
  blob(100, 28, 24, 14, 0.2);
  blob(130, -22, 18, 12, -0.2);
  blob(-70, -12, 18, 30, 0.45);
  blob(-100, 46, 40, 22, -0.25);
  blob(-150, 64, 18, 10, 0.4);
  blob(-40, 72, 16, 10, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function cloudAlpha() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 128);
  for (const [x, y, rx, ry, a] of [[36, 40, 30, 14, 0.75], [100, 36, 26, 12, 0.6], [168, 48, 34, 16, 0.7], [220, 32, 20, 10, 0.55], [70, 78, 28, 12, 0.5], [150, 80, 36, 14, 0.65], [40, 20, 16, 8, 0.4]]) {
    g.fillStyle = `rgba(255,255,255,${a})`;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  if ('NoColorSpace' in THREE) tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function buildShell(r0, r1, bias) {
  const nAz = 36, nPhi = 24;
  const pos = [], nrm = [], idx = [];
  const push = (x, y, z, nx, ny, nz) => {
    pos.push(x, y, z);
    nrm.push(nx, ny, nz);
    return pos.length / 3 - 1;
  };
  const row = nAz + 1;
  for (let iy = 0; iy <= nPhi; iy++) {
    const phi = (Math.PI * iy) / nPhi;
    const sp = Math.sin(phi), cp = Math.cos(phi);
    for (let ix = 0; ix <= nAz; ix++) {
      const az = AZ0 + ((AZ1 - AZ0) * ix) / nAz;
      const ca = Math.cos(az), sa = Math.sin(az);
      push(r1 * sp * ca, r1 * cp, r1 * sp * sa, sp * ca, cp, sp * sa);
    }
  }
  for (let iy = 0; iy < nPhi; iy++) {
    for (let ix = 0; ix < nAz; ix++) {
      const a = iy * row + ix;
      idx.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    }
  }
  const wall = (az) => {
    const ca = Math.cos(az), sa = Math.sin(az);
    const towardSmaller = az < Math.PI;
    const sign = towardSmaller ? 1 : -1;
    const nx = sign * sa, nz = -sign * ca;
    const ids = [];
    for (let iy = 0; iy <= nPhi; iy++) {
      const phi = (Math.PI * iy) / nPhi;
      const sp = Math.sin(phi), cp = Math.cos(phi);
      const ox = sp * ca, oy = cp, oz = sp * sa;
      const bump = bias || 0;
      ids.push([
        push(r0 * ox + nx * bump, r0 * oy, r0 * oz + nz * bump, nx, 0, nz),
        push(r1 * ox + nx * bump, r1 * oy, r1 * oz + nz * bump, nx, 0, nz),
      ]);
    }
    for (let iy = 0; iy < nPhi; iy++) {
      const a = ids[iy][0], b = ids[iy][1], c = ids[iy + 1][0], d = ids[iy + 1][1];
      idx.push(a, b, c, b, d, c);
    }
  };
  wall(AZ0);
  wall(AZ1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

function buildSheet(r) {
  const nAz = 32, nPhi = 20;
  const pos = [], nrm = [], uv = [], idx = [];
  const push = (x, y, z, nx, ny, nz, u, v) => {
    pos.push(x, y, z); nrm.push(nx, ny, nz); uv.push(u, v);
    return pos.length / 3 - 1;
  };
  const row = nAz + 1;
  for (let iy = 0; iy <= nPhi; iy++) {
    const phi = (Math.PI * iy) / nPhi;
    const sp = Math.sin(phi), cp = Math.cos(phi);
    for (let ix = 0; ix <= nAz; ix++) {
      const az = AZ0 + ((AZ1 - AZ0) * ix) / nAz;
      const ca = Math.cos(az), sa = Math.sin(az);
      const nx = sp * ca, ny = cp, nz = sp * sa;
      push(r * nx, r * ny, r * nz, nx, ny, nz, ix / nAz, iy / nPhi);
    }
  }
  for (let iy = 0; iy < nPhi; iy++) {
    for (let ix = 0; ix < nAz; ix++) {
      const a = iy * row + ix;
      idx.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

function glassMaterial(color, opacity, emissive) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: emissive,
    roughness: 0.48,
    metalness: 0.02,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

function anchor(r, az, phi) {
  const sp = Math.sin(phi), cp = Math.cos(phi);
  return new THREE.Vector3(r * sp * Math.cos(az), r * cp, r * sp * Math.sin(az));
}

function makeTag(text, owners, extra) {
  const el = document.createElement('span');
  el.className = 'tag' + (extra ? ' tag--extra' : '');
  el.dataset.for = owners;
  el.textContent = text;
  labelsEl.append(el);
  return el;
}

function orbitXYZ(t, r) {
  const cy = Math.cos(t) * r;
  const s = Math.sin(-51.6 * Math.PI / 180);
  const c = Math.cos(-51.6 * Math.PI / 180);
  return new THREE.Vector3(-cy * s, cy * c, Math.sin(t) * r);
}

function makeAurora() {
  const pos = [], col = [], idx = [];
  const pushRibbon = (r0, r1, phi, az, azLen) => {
    const segs = 8;
    const base = pos.length / 3;
    for (let i = 0; i <= segs; i++) {
      const a = az + (azLen * i) / segs;
      const wave = Math.sin(i * 1.4) * 0.045;
      for (const [r, top] of [[r0, 0], [r1, 1]]) {
        const p = phi + wave;
        const sp = Math.sin(p), cp = Math.cos(p);
        pos.push(r * sp * Math.cos(a), r * cp, r * sp * Math.sin(a));
        if (top) col.push(0.95, 0.78, 0.42);
        else col.push(0.35, 0.95, 0.58);
      }
    }
    for (let i = 0; i < segs; i++) {
      const a = base + i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  };
  for (let i = 0; i < 4; i++) pushRibbon(radiusAt(125), radiusAt(230), 0.32 + i * 0.035, -0.2 + i * 0.24, 0.2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.userData.layer = 'thermosphere';
  mesh.userData.dimmable = true;
  mesh.userData.baseOpacity = 0.8;
  mesh.userData.gain = 1;
  mesh.userData.aurora = true;
  mesh.renderOrder = 8;
  return mesh;
}

function makeISS() {
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf3efe6, roughness: 0.4, metalness: 0.25, emissive: 0x8a7048, emissiveIntensity: 0.35 });
  const panelMat = new THREE.MeshStandardMaterial({ color: 0xe0b56a, roughness: 0.35, metalness: 0.2, emissive: 0xc99a4b, emissiveIntensity: 0.45 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.028, 0.028), bodyMat);
  const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.004, 0.05), panelMat);
  p1.position.x = 0.12;
  const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.004, 0.05), panelMat);
  p2.position.x = -0.12;
  const group = new THREE.Group();
  group.add(body, p1, p2);
  for (const m of [body, p1, p2]) m.userData.layer = 'thermosphere';
  return group;
}

function init3D() {
  const small = Math.min(window.innerWidth, window.innerHeight) < 760;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !small,
    alpha: true,
    powerPreference: small ? 'low-power' : 'high-performance',
    failIfMajorPerformanceCaveat: false,
  });
  if (!renderer.getContext()) throw new Error('no webgl');
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.08, 140);
  const view = { radius: 14.4, theta: 0.52, phi: 1.16 };
  const target = { ...view };
  const pickables = [];
  const dimmable = [];

  scene.add(new THREE.AmbientLight(0xf4ead8, 0.62));
  scene.add(new THREE.HemisphereLight(0xffe6bf, 0x1a3350, 0.45));
  const sun = new THREE.DirectionalLight(0xfff4e2, 1.7);
  sun.position.set(9, 4.2, 3.2);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0x8eb4d4, 0.38);
  fill.position.set(-6, -2, -4);
  scene.add(fill);

  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(EARTH_R * 0.992, 40, 28),
    new THREE.MeshStandardMaterial({ map: paintEarth(), roughness: 0.82, metalness: 0.04 }),
  );
  earth.userData.layer = 'troposphere';
  scene.add(earth);
  pickables.push(earth);

  for (const layer of LAYERS) {
    const r0 = layer.km0 === 0 ? EARTH_R * 1.002 : radiusAt(layer.km0) + 0.01;
    const r1 = radiusAt(layer.km1) - 0.006;
    const mat = glassMaterial(layer.color, layer.opacity, layer.emissive);
    const mesh = new THREE.Mesh(buildShell(r0, r1, 0), mat);
    mesh.userData.layer = layer.id;
    mesh.userData.dimmable = true;
    mesh.userData.baseOpacity = layer.opacity;
    mesh.userData.baseEmissive = layer.emissive;
    mesh.renderOrder = 1 + LAYERS.indexOf(layer);
    scene.add(mesh);
    pickables.push(mesh);
    dimmable.push(mesh);
  }

  const ozoneMat = glassMaterial(0xb6f3c8, 0.78, 0.7);
  ozoneMat.polygonOffset = true;
  ozoneMat.polygonOffsetFactor = -2;
  ozoneMat.polygonOffsetUnits = -2;
  const ozone = new THREE.Mesh(buildShell(radiusAt(24), radiusAt(40), 0.025), ozoneMat);
  ozone.userData.layer = 'stratosphere';
  ozone.userData.dimmable = true;
  ozone.userData.baseOpacity = 0.55;
  ozone.userData.baseEmissive = 0.45;
  ozone.renderOrder = 6;
  scene.add(ozone);
  pickables.push(ozone);
  dimmable.push(ozone);

  const clouds = new THREE.Mesh(buildSheet(radiusAt(6)), new THREE.MeshStandardMaterial({
    color: 0xf7f4ee,
    alphaMap: cloudAlpha(),
    transparent: true,
    opacity: 1,
    depthWrite: false,
    roughness: 1,
    metalness: 0,
    side: THREE.DoubleSide,
    emissive: 0xe7e2d8,
    emissiveIntensity: 0.2,
  }));
  clouds.userData.layer = 'troposphere';
  clouds.userData.dimmable = true;
  clouds.userData.baseOpacity = 1;
  clouds.userData.baseEmissive = 0.2;
  clouds.renderOrder = 7;
  scene.add(clouds);
  pickables.push(clouds);
  dimmable.push(clouds);

  const ringMat = (color, opacity) => new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false, toneMapped: false,
  });
  const addRing = (km, tube, color, opacity) => {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(radiusAt(km) + 0.012, tube, 5, 64), ringMat(color, opacity));
    mesh.rotation.x = Math.PI / 2;
    mesh.renderOrder = 9;
    scene.add(mesh);
    return mesh;
  };
  addRing(12, 0.008, 0xe0b56a, 0.85);
  addRing(50, 0.008, 0xe0b56a, 0.8);
  addRing(85, 0.008, 0xe0b56a, 0.8);
  addRing(100, 0.014, 0xffd36b, 1);

  const issR = radiusAt(400);
  const orbitPts = [];
  for (let i = 0; i <= 160; i++) orbitPts.push(orbitXYZ((i / 160) * Math.PI * 2, issR));
  const orbit = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(orbitPts),
    new THREE.LineBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }),
  );
  orbit.renderOrder = 9;
  scene.add(orbit);

  const iss = makeISS();
  scene.add(iss);
  pickables.push(...iss.children);
  let issT = 0.35;

  const aurora = makeAurora();
  scene.add(aurora);
  pickables.push(aurora);
  dimmable.push(aurora);

  const starPos = [];
  for (let i = 0; i < 280; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(36 + Math.random() * 14);
    starPos.push(v.x, v.y, v.z);
  }
  const stars = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3)),
    new THREE.PointsMaterial({ color: 0xf3ecdf, size: 1.8, sizeAttenuation: false, depthWrite: false }),
  );
  stars.renderOrder = -2;
  scene.add(stars);

  const labels = [
    [makeTag('Tropopause · ~12 km', 'troposphere stratosphere', false), anchor(radiusAt(12), AZ0, Math.PI / 2)],
    [makeTag('Stratopause · ~50 km', 'stratosphere mesosphere', false), anchor(radiusAt(50), AZ0, Math.PI / 2)],
    [makeTag('Mesopause · ~85 km', 'mesosphere thermosphere', false), anchor(radiusAt(85), AZ0, Math.PI / 2)],
    [makeTag('Kármán line · 100 km', 'thermosphere', false), anchor(radiusAt(100), AZ0, Math.PI / 2)],
    [makeTag('Ozone', 'stratosphere', true), anchor(radiusAt(32), AZ0, Math.PI / 2)],
    [makeTag('Aurora', 'thermosphere', true), anchor(radiusAt(180), 0.15, 0.42)],
    [makeTag('ISS · ~400 km', 'thermosphere', true), orbitXYZ(0.35, issR).multiplyScalar(1.04)],
  ];

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const tmp = new THREE.Vector3();
  const tmpN = new THREE.Vector3();
  const camN = new THREE.Vector3();

  function applyCamera() {
    const sp = Math.sin(view.phi), cp = Math.cos(view.phi);
    camera.position.set(view.radius * sp * Math.cos(view.theta), view.radius * cp, view.radius * sp * Math.sin(view.theta));
    camera.lookAt(0, 0, 0);
  }

  function placeISS() {
    iss.position.copy(orbitXYZ(issT, issR));
    iss.lookAt(0, iss.position.y, 0);
  }

  function placeLabels() {
    const w = globeEl.clientWidth, h = globeEl.clientHeight;
    camN.copy(camera.position).normalize();
    const shown = [];
    for (const [el, point] of labels) {
      if (getComputedStyle(el).display === 'none') { el.style.opacity = '0'; continue; }
      tmpN.copy(point).normalize();
      tmp.copy(point).project(camera);
      const seen = tmpN.dot(camN) > -0.15 && tmp.z < 1;
      if (!seen) { el.style.opacity = '0'; continue; }
      const x = 12;
      let y = Math.min(h - 16, Math.max(28, (-tmp.y * 0.5 + 0.5) * h));
      shown.push({ el, x, y });
    }
    shown.sort((a, b) => a.y - b.y);
    const gap = 30;
    const top = 36;
    const bottom = h - 18;
    for (let i = 1; i < shown.length; i++) {
      if (shown[i].y < shown[i - 1].y + gap) shown[i].y = shown[i - 1].y + gap;
    }
    if (shown.length && shown[shown.length - 1].y > bottom) {
      const shift = shown[shown.length - 1].y - bottom;
      for (const item of shown) item.y -= shift;
    }
    if (shown.length && shown[0].y < top) {
      const shift = top - shown[0].y;
      for (const item of shown) item.y += shift;
    }
    for (const item of shown) {
      item.el.style.opacity = '1';
      item.el.style.transform = `translate(12px, ${item.y}px) translateY(-50%)`;
    }
  }

  function render() {
    applyCamera();
    placeISS();
    renderer.render(scene, camera);
    placeLabels();
    stats.calls = renderer.info.render.calls;
    stats.triangles = renderer.info.render.triangles;
    const text = `Draw calls: ${stats.calls}. Triangles: ${stats.triangles}.`;
    if (statsEl.textContent !== text) statsEl.textContent = text;
  }

  function resize() {
    const w = globeEl.clientWidth || 800;
    const h = globeEl.clientHeight || 480;
    const ratio = Math.min(window.devicePixelRatio || 1, small || w < 760 ? 1.25 : 1.5);
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }

  let running = false;
  let last = 0;
  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
    last = now;
    const easeK = reduce ? 1 : 1 - Math.exp(-dt * 5.5);
    let dT = target.theta - view.theta;
    dT = Math.atan2(Math.sin(dT), Math.cos(dT));
    view.radius += (target.radius - view.radius) * easeK;
    view.theta += dT * easeK;
    view.phi += (target.phi - view.phi) * easeK;
    const settled = Math.abs(target.radius - view.radius) < 0.01 && Math.abs(dT) < 0.002 && Math.abs(target.phi - view.phi) < 0.002;
    const pulse = reduce ? 1 : 0.78 + 0.22 * Math.sin(now * 0.0015);
    aurora.material.opacity = aurora.userData.baseOpacity * (aurora.userData.gain || 1) * pulse;
    if (!reduce) issT += dt * 0.32;
    render();
    if (reduce && settled) { running = false; return; }
    requestAnimationFrame(loop);
  }
  function poke() {
    if (!running) { running = true; last = 0; requestAnimationFrame(loop); }
  }

  sceneApi = {
    highlight(id) {
      for (const mesh of dimmable) {
        const on = mesh.userData.layer === id;
        const dim = !!id && !on;
        const base = mesh.userData.baseOpacity;
        if (mesh.userData.aurora) {
          mesh.userData.gain = on ? 1.2 : dim ? 0.28 : 1;
        } else {
          mesh.material.opacity = on ? Math.min(0.94, base + 0.38) : dim ? Math.max(0.04, base * 0.32) : base;
        }
        if (mesh.material.emissiveIntensity != null && mesh.userData.baseEmissive != null) {
          mesh.material.emissiveIntensity = on ? Math.max(0.7, mesh.userData.baseEmissive + 0.4) : mesh.userData.baseEmissive;
        }
      }
      poke();
    },
    frame(id) {
      const f = frameFor(id);
      target.radius = f.radius;
      target.theta = f.theta;
      target.phi = f.phi;
      if (reduce) { view.radius = f.radius; view.theta = f.theta; view.phi = f.phi; }
      poke();
    },
    zoom(factor) {
      target.radius = Math.min(18, Math.max(2.35, target.radius * factor));
      view.radius = target.radius;
      poke();
    },
    reset() {
      sceneApi.frame(current);
    },
    drag(dx, dy) {
      target.theta -= dx * 0.0055;
      target.phi = Math.max(0.28, Math.min(Math.PI - 0.28, target.phi - dy * 0.0055));
      view.theta = target.theta;
      view.phi = target.phi;
      poke();
    },
    pick(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      if (hits.length && hits[0].object.userData.layer) select(hits[0].object.userData.layer, { camera: false });
    },
  };

  const pointers = new Map();
  let pinch = null;
  let drag = null;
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
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 0 && drag && !drag.moved) sceneApi.pick(e.clientX, e.clientY);
    if (pointers.size === 0) drag = null;
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    sceneApi.zoom(Math.exp(e.deltaY * 0.0012));
  }, { passive: false });

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    running = false;
    fail('The 3D view stopped.');
  });

  new ResizeObserver(() => { resize(); poke(); }).observe(globeEl);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) poke(); });
  resize();
  placeISS();
  poke();
  window.__atmoStats = () => ({ calls: stats.calls, triangles: stats.triangles, layer: current, reduce });
}

function ignoreKey(el) {
  if (!el || !el.tagName) return false;
  const t = el.tagName;
  return t === 'A' || t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || t === 'SUMMARY' || el.isContentEditable;
}

function wire() {
  buildChips();
  buildGraph();
  $('next').addEventListener('click', () => step(1));
  $('prev').addEventListener('click', () => step(-1));
  $('zoom-in').addEventListener('click', () => sceneApi && sceneApi.zoom(0.82));
  $('zoom-out').addEventListener('click', () => sceneApi && sceneApi.zoom(1.22));
  $('reset').addEventListener('click', () => sceneApi && sceneApi.reset());
  $('motion').addEventListener('click', () => {
    reduce = !reduce;
    $('motion').setAttribute('aria-pressed', reduce ? 'true' : 'false');
    persistMotion(reduce);
    if (sceneApi) sceneApi.frame(current);
  });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (e) => {
    let stored = null;
    try { stored = localStorage.getItem('hive-academy-science-motion'); } catch (err) { /* ignore */ }
    if (stored) return;
    reduce = e.matches;
    $('motion').setAttribute('aria-pressed', reduce ? 'true' : 'false');
    if (sceneApi) sceneApi.frame(current);
  });
  window.addEventListener('keydown', (e) => {
    if (ignoreKey(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); step(1); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); step(-1); }
    else if (e.key === 'Escape') { select(null, { camera: true }); }
    else if (e.key >= '1' && e.key <= '5') select(ORDER[Number(e.key) - 1], { camera: true });
    else if ((e.key === '+' || e.key === '=') && sceneApi) sceneApi.zoom(0.82);
    else if ((e.key === '-' || e.key === '_') && sceneApi) sceneApi.zoom(1.22);
    else if ((e.key === 'r' || e.key === 'R') && sceneApi) sceneApi.reset();
  });
  window.addEventListener('hashchange', () => {
    const id = layerFromHash();
    if (id !== current) select(id, { hash: false, camera: true });
  });
}

wire();
const skipGL = new URLSearchParams(location.search).get('nowebgl') === '1';
if (skipGL) {
  fail('The 3D view is turned off in this browser.');
} else {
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
