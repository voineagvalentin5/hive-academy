/* Hive Academy · layers of the atmosphere.
   Stylized cutaway, not a scale model and not a forecast.
   radiusAt() gives the low 100 km more visual room than the exosphere.
   Textbook wording lives in the HTML. Three.js r187 is the MIT build
   already vendored for the tour at /tour/vendor/build/ (no CDN). */

import * as THREE from 'three';
import {pixelRatio} from '../lab-core/runtime.mjs';

const EARTH_R = 1.42;
const SPAN_LOW = 0.78;  // 0–100 km
const SPAN_MID = 0.33;  // 100–700 km
const SPAN_HIGH = 0.19; // 700–10,000 km
const THERMO_TOP = 650; // drawing split inside the approximate 500–700 km top
const GAP = Math.PI; // Open hemisphere exposes the actual radial section faces.
const AZ0 = GAP / 2;
const AZ1 = Math.PI * 2 - GAP / 2;

const LAYERS = [
  { id: 'troposphere', km0: 0, km1: 12, color: 0x8fb4d4, opacity: 0.31 },
  { id: 'stratosphere', km0: 12, km1: 50, color: 0x6aa4d8, opacity: 0.24 },
  { id: 'mesosphere', km0: 50, km1: 85, color: 0x4a62b0, opacity: 0.22 },
  { id: 'thermosphere', km0: 85, km1: THERMO_TOP, color: 0x3a4a86, opacity: 0.18 },
  { id: 'exosphere', km0: THERMO_TOP, km1: 10000, color: 0x6a625c, opacity: 0.13 },
];
const SUN = new THREE.Vector3(0.62, 0.38, 0.69).normalize();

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
let earthOnly = !layerFromHash();
let animate = false;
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
  // 34° vertical FOV. Distance is chosen so the selected shell, the Earth, and the cut all sit in frame.
  if (!id) return { radius: earthOnly ? 5.55 : 9.35, theta: earthOnly ? 0.78 : 0.12, phi: earthOnly ? 1.18 : 1.42 };
  const layer = LAYERS.find((l) => l.id === id);
  const inner = layer.km0 === 0 ? EARTH_R : radiusAt(layer.km0);
  const outer = radiusAt(layer.km1);
  const dist = (Math.max(outer, EARTH_R) * 1.18) / Math.tan(THREE.MathUtils.degToRad(17));
  return {
    radius: THREE.MathUtils.clamp(dist, inner + 1.35, 15.5),
    theta: 0.12,
    phi: 1.42,
  };
}

function select(id, opts = {}) {
  if (id && !ORDER.includes(id)) id = null;
  current = id;
  if(id && earthOnly){earthOnly=false;sceneApi?.mode();}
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
    const on = !!id && owners.includes(id);
    el.classList.toggle('is-on', on);
    el.classList.toggle('is-dim', !!id && !on);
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

const EARTH_VS = `
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying vec2 vUv;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

let requestDraw = () => {};
function loadMap(url, anisotropy, ready=()=>{}) {
  const tex = new THREE.TextureLoader().load(url, () => {ready();requestDraw();},undefined,()=>{ready(false);requestDraw();});
  tex.colorSpace = THREE.NoColorSpace || THREE.LinearSRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

function buildShell(r0, r1, bias, nAz = 32, nPhi = 22) {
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

function buildSheet(r, nAz = 40, nPhi = 28) {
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

function layerMaterial(color, opacity, additive) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uSun: { value: SUN.clone() },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vWorld;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vWorld;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform vec3 uSun;
      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - abs(dot(N, V)), 1.55);
        float ndl = dot(N, normalize(uSun));
        float light = 0.42 + 0.58 * smoothstep(-0.35, 0.55, ndl);
        float wall = 1.0-smoothstep(0.08,0.30,abs(dot(N,normalize(vWorld))));
        float shell = 0.16 + 0.58 * fres;
        vec3 shellCol = uColor * (0.7 + 0.6 * fres) * light;
        vec3 faceCol = mix(uColor, vec3(0.28,0.43,0.59), 0.12) * (0.84+0.16*light);
        vec3 col = mix(shellCol,faceCol,wall);
        float alpha = mix(uOpacity * shell, min(0.91,uOpacity*3.1),wall);
        if (alpha < 0.012) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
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

function curtainGeometry(ribbons) {
  const pos = [], col = [], uv = [], idx = [];
  for (const ribbon of ribbons) {
    const { r0, r1, phi, az, azLen, c0, c1, segs } = ribbon;
    const base = pos.length / 3;
    for (let i = 0; i <= segs; i++) {
      const a = az + (azLen * i) / segs;
      const wave = Math.sin(i * 1.7) * 0.04;
      const u = i / segs;
      for (const [r, v, c] of [[r0, 0, c0], [r1, 1, c1]]) {
        const p = phi + wave * (v ? 1.4 : 0.6);
        const sp = Math.sin(p), cp = Math.cos(p);
        pos.push(r * sp * Math.cos(a), r * cp, r * sp * Math.sin(a));
        col.push(c[0], c[1], c[2]);
        uv.push(u, v);
      }
    }
    for (let i = 0; i < segs; i++) {
      const a = base + i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

function curtainMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0.85 } },
    vertexShader: `
      attribute vec3 color;
      varying vec3 vColor;
      varying vec2 vUv;
      void main() {
        vColor = color;
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying vec2 vUv;
      uniform float uTime;
      uniform float uOpacity;
      void main() {
        float columns = 0.55 + 0.45 * sin(vUv.x * 28.0 + uTime * 1.6);
        float body = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.2, vUv.y);
        float alpha = body * columns * uOpacity;
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(vColor, alpha);
      }
    `,
  });
}

function makeAurora(segs) {
  const green = [0.25, 1.0, 0.55];
  const red = [1.0, 0.28, 0.32];
  const gold = [0.85, 0.95, 0.55];
  const ribbons = [];
  for (let i = 0; i < 4; i++) {
    ribbons.push({
      r0: radiusAt(120), r1: radiusAt(155), phi: 0.58 + i * 0.035,
      az: 0.35 + i * 0.14, azLen: 0.16, c0: green, c1: gold, segs,
    });
    ribbons.push({
      r0: radiusAt(155), r1: radiusAt(195), phi: 0.52 + i * 0.03,
      az: 0.4 + i * 0.14, azLen: 0.14, c0: gold, c1: red, segs,
    });
  }
  const mesh = new THREE.Mesh(curtainGeometry(ribbons), curtainMaterial());
  mesh.userData.layer = 'thermosphere';
  mesh.userData.dimmable = true;
  mesh.userData.baseOpacity = 0.9;
  mesh.userData.aurora = true;
  mesh.renderOrder = 12;
  return mesh;
}

function appendGeometry(target, geometry, matrix, color) {
  const g = geometry.clone();
  g.applyMatrix4(matrix);
  const pos = g.getAttribute('position');
  const nrm = g.getAttribute('normal');
  const base = target.pos.length / 3;
  for (let i = 0; i < pos.count; i++) {
    target.pos.push(pos.getX(i), pos.getY(i), pos.getZ(i));
    target.nrm.push(nrm.getX(i), nrm.getY(i), nrm.getZ(i));
    target.col.push(color[0], color[1], color[2]);
  }
  const index = g.getIndex();
  for (let i = 0; i < index.count; i++) target.idx.push(base + index.getX(i));
  g.dispose();
}

function appendBox(target, size, center, color) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]));
  mesh.position.set(center[0], center[1], center[2]);
  mesh.updateMatrix();
  appendGeometry(target, mesh.geometry, mesh.matrix, color);
  mesh.geometry.dispose();
}

function coloredMesh(parts) {
  const bag = { pos: [], nrm: [], col: [], idx: [] };
  for (const part of parts) appendBox(bag, part.size, part.at, part.color);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(bag.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(bag.nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(bag.col, 3));
  g.setIndex(bag.idx);
  g.computeBoundingSphere();
  return g;
}

function makeISS() {
  const white = [0.86, 0.88, 0.9];
  const module = [0.78, 0.8, 0.84];
  const panel = [0.18, 0.32, 0.55];
  const gold = [0.72, 0.58, 0.28];
  const parts = [
    { size: [0.22, 0.012, 0.012], at: [0, 0, 0], color: white },
    { size: [0.05, 0.02, 0.02], at: [0.02, 0, 0], color: module },
    { size: [0.04, 0.018, 0.018], at: [-0.04, 0, 0], color: module },
    { size: [0.028, 0.016, 0.016], at: [0.07, 0, 0], color: white },
    { size: [0.09, 0.0022, 0.028], at: [0.16, 0, 0.02], color: panel },
    { size: [0.09, 0.0022, 0.028], at: [0.16, 0, -0.02], color: panel },
    { size: [0.09, 0.0022, 0.028], at: [-0.12, 0, 0.02], color: panel },
    { size: [0.09, 0.0022, 0.028], at: [-0.12, 0, -0.02], color: panel },
    { size: [0.02, 0.0016, 0.045], at: [0.04, 0.01, 0], color: gold },
  ];
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.45, metalness: 0.35,
    emissive: 0x223044, emissiveIntensity: 0.35,
    transparent: true, opacity: 1,
  });
  const mesh = new THREE.Mesh(coloredMesh(parts), mat);
  mesh.userData.layer = 'thermosphere';
  mesh.userData.dimmable = true;
  mesh.userData.baseOpacity = 1;
  return mesh;
}

function init3D() {
  const small = matchMedia('(pointer: coarse)').matches || Math.min(window.innerWidth, window.innerHeight) < 760;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'default',
    failIfMajorPerformanceCaveat: false,
  });
  if (!renderer.getContext()) throw new Error('no webgl');
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.08, 160);
  const home = frameFor(null);
  const view = { radius: home.radius, theta: home.theta, phi: home.phi };
  const target = { ...view };
  const pickables = [];
  const dimmable = [];
  const q = small ? '1k' : '2k';
  const aniso = small ? 2 : 4;
  const seg = small
    ? { earth: [80, 48], sheet: [48, 32], shell: [36, 24], stars: 90 }
    : { earth: [64, 40], sheet: [40, 28], shell: [32, 22], stars: 180 };

  scene.add(new THREE.AmbientLight(0x1a2438, 0.22));
  const sun = new THREE.DirectionalLight(0xfff2dd, 2.35);
  sun.position.copy(SUN).multiplyScalar(12);
  scene.add(sun);

  let dayReady=false,cloudReady=false,renderCount=0,firstEarthMs=null,firstRenderMs=null;
  const solid=(r,g,b)=>{const t=new THREE.DataTexture(new Uint8Array([r,g,b,255]),1,1,THREE.RGBAFormat);t.needsUpdate=true;return t;};
  const dayMap = loadMap(`textures/earth-day-${q}.jpg`, aniso,ok=>{if(ok!==false){dayReady=true;firstEarthMs=performance.now();earth.material.uniforms.dayMap.value=dayMap;}});
  const cloudMap = loadMap(`textures/clouds-${q}.jpg`, aniso,ok=>{if(ok!==false){cloudReady=true;clouds.material.uniforms.cloudMap.value=cloudMap;}});
  const nightFallback=solid(4,9,16),specFallback=solid(12,12,12),dayFallback=solid(29,69,99),cloudFallback=solid(0,0,0);
  // Start with two critical maps. Desktop detail textures arrive after the first frame; mobile avoids two extra uploads.
  let nightMap=nightFallback,specMap=specFallback;

  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(EARTH_R * 0.992, seg.earth[0], seg.earth[1]),
    new THREE.ShaderMaterial({
      toneMapped: false,
      uniforms: {
        dayMap: { value: dayFallback },
        nightMap: { value: nightFallback },
        specMap: { value: specFallback },
        uSun: { value: SUN.clone() },
      },
      vertexShader: EARTH_VS,
      fragmentShader: `
        varying vec3 vNormal;
        varying vec3 vWorld;
        varying vec2 vUv;
        uniform sampler2D dayMap;
        uniform sampler2D nightMap;
        uniform sampler2D specMap;
        uniform vec3 uSun;
        void main() {
          vec3 N = normalize(vNormal);
          vec3 L = normalize(uSun);
          vec3 V = normalize(cameraPosition - vWorld);
          float ndl = dot(N, L);
          float day = smoothstep(-0.15, 0.22, ndl);
          vec3 dayC = texture2D(dayMap, vUv).rgb;
          vec3 nightC = max(texture2D(nightMap, vUv).rgb - vec3(0.02, 0.02, 0.05), 0.0);
          nightC = pow(nightC, vec3(0.72)) * vec3(1.05, 0.98, 0.82);
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 42.0) * texture2D(specMap, vUv).r * smoothstep(-0.05, 0.35, ndl);
          vec3 daylight = dayC * (0.68 + 0.32 * max(ndl,0.0));
          vec3 color = mix(dayC * 0.12 + nightC, daylight, day) + vec3(1.0, 0.97, 0.92) * spec * 0.45;
          gl_FragColor = vec4(color, 1.0);
        }
      `,
    }),
  );
  earth.userData.layer = 'troposphere';
  scene.add(earth);
  pickables.push(earth);

  const rim = new THREE.Mesh(
    new THREE.SphereGeometry(EARTH_R * 1.035, seg.sheet[0], seg.sheet[1]),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      toneMapped: false,
      blending: THREE.NormalBlending,
      uniforms: { uSun: { value: SUN.clone() } },
      vertexShader: EARTH_VS,
      fragmentShader: `
        varying vec3 vNormal;
        varying vec3 vWorld;
        uniform vec3 uSun;
        void main() {
          vec3 N = normalize(vNormal);
          vec3 V = normalize(cameraPosition - vWorld);
          float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.6);
          float ndl = dot(N, normalize(uSun));
          float warm = 1.0-smoothstep(-0.35, 0.4, ndl);
          vec3 col = mix(vec3(0.40, 0.66, 1.0), vec3(1.0, 0.52, 0.26), warm);
          float alpha = fres * mix(0.63, 0.38, warm);
          if (alpha < 0.02) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    }),
  );
  rim.renderOrder = 2;
  scene.add(rim);

  for (const layer of LAYERS) {
    const r0 = layer.km0 === 0 ? EARTH_R * 1.004 : radiusAt(layer.km0) + 0.012;
    const r1 = radiusAt(layer.km1) - 0.008;
    const mat = layerMaterial(layer.color, layer.opacity, false);
    const mesh = new THREE.Mesh(buildShell(r0, r1, 0, seg.shell[0], seg.shell[1]), mat);
    mesh.userData.layer = layer.id;
    mesh.userData.dimmable = true;
    mesh.userData.baseOpacity = layer.opacity;
    mesh.renderOrder = 3 + LAYERS.indexOf(layer);
    scene.add(mesh);
    pickables.push(mesh);
    dimmable.push(mesh);
  }

  const ozone = new THREE.Mesh(
    buildShell(radiusAt(26), radiusAt(38), 0.02, seg.shell[0], Math.max(10, seg.shell[1] - 4)),
    layerMaterial(0x7dffc4, 0.09, true),
  );
  ozone.userData.layer = 'stratosphere';
  ozone.userData.dimmable = true;
  ozone.userData.baseOpacity = 0.09;
  ozone.renderOrder = 9;
  scene.add(ozone);
  pickables.push(ozone);
  dimmable.push(ozone);

  const clouds = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R * 1.008, seg.earth[0], seg.earth[1]), new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    toneMapped: false,
    uniforms: {
      cloudMap: { value: cloudFallback },
      uOffset: { value: 0 },
      uOpacity: { value: 0.72 },
      uSun: { value: SUN.clone() },
    },
    vertexShader: EARTH_VS,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vWorld;
      varying vec2 vUv;
      uniform sampler2D cloudMap;
      uniform float uOffset;
      uniform float uOpacity;
      uniform vec3 uSun;
      void main() {
        float d = texture2D(cloudMap, vUv + vec2(uOffset, 0.0)).r;
        if (d < 0.08) discard;
        float ndl = dot(normalize(vNormal), normalize(uSun));
        float light = 0.25 + 0.75 * smoothstep(-0.2, 0.45, ndl);
        float alpha = smoothstep(0.08, 0.55, d) * uOpacity * light;
        gl_FragColor = vec4(vec3(0.95, 0.96, 0.98) * light, alpha);
      }
    `,
  }));
  clouds.userData.layer = 'troposphere';
  clouds.userData.dimmable = true;
  clouds.userData.baseOpacity = 0.72;
  clouds.renderOrder = 8;
  scene.add(clouds);
  pickables.push(clouds);
  dimmable.push(clouds);

  const stormBag = { pos: [], nrm: [], col: [], idx: [] };
  const puff = new THREE.SphereGeometry(1, 10, 8);
  const puffMesh = new THREE.Mesh(puff);
  for (const [x, y, z, s] of [[0, 0, 0, 0.07], [0.045, 0.04, 0.01, 0.055], [-0.03, 0.055, 0.015, 0.045], [0.01, 0.09, 0, 0.032]]) {
    puffMesh.position.set(x, y, z);
    puffMesh.scale.set(s, s * 1.15, s);
    puffMesh.updateMatrix();
    appendGeometry(stormBag, puff, puffMesh.matrix, [0.96, 0.97, 1]);
  }
  puff.dispose();
  const storm = new THREE.Mesh(
    new THREE.BufferGeometry(),
    new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.78, roughness: 1, depthWrite: false, emissive: 0xe7eef6, emissiveIntensity: 0.2 }),
  );
  storm.geometry.setAttribute('position', new THREE.Float32BufferAttribute(stormBag.pos, 3));
  storm.geometry.setAttribute('normal', new THREE.Float32BufferAttribute(stormBag.nrm, 3));
  storm.geometry.setAttribute('color', new THREE.Float32BufferAttribute(stormBag.col, 3));
  storm.geometry.setIndex(stormBag.idx);
  storm.position.copy(anchor(radiusAt(11), 0.08, 1.2));
  storm.lookAt(0, 0, 0);
  storm.userData.layer = 'troposphere';
  storm.userData.dimmable = true;
  storm.userData.baseOpacity = 0.72;
  storm.renderOrder = 8;
  scene.add(storm);
  pickables.push(storm);
  dimmable.push(storm);

  const nlc = new THREE.Mesh(curtainGeometry([{
    r0: radiusAt(80), r1: radiusAt(86), phi: 0.34, az: -0.2, azLen: 0.7,
    c0: [0.75, 0.9, 1], c1: [0.9, 0.95, 1], segs: small ? 10 : 16,
  }]), curtainMaterial());
  nlc.material.uniforms.uOpacity.value = 0.45;
  nlc.userData.layer = 'mesosphere';
  nlc.userData.dimmable = true;
  nlc.userData.baseOpacity = 0.45;
  nlc.userData.aurora = true;
  nlc.renderOrder = 11;
  scene.add(nlc);
  dimmable.push(nlc);

  const meteor = new THREE.Mesh(curtainGeometry([{
    r0: radiusAt(62), r1: radiusAt(74), phi: 1.35, az: 0.05, azLen: 0.01,
    c0: [1, 0.45, 0.15], c1: [1, 0.95, 0.8], segs: 1,
  }]), curtainMaterial());
  // A long streak: rebuild as a thin ribbon along azimuth.
  meteor.geometry.dispose();
  meteor.geometry = curtainGeometry([{
    r0: radiusAt(72), r1: radiusAt(76), phi: 1.05, az: 1.05, azLen: 0.7,
    c0: [1.0, 0.28, 0.08], c1: [1.0, 0.95, 0.8], segs: 14,
  }]);
  meteor.material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { uOpacity: { value: 1 } },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uOpacity;
      void main() {
        float head = smoothstep(0.15, 1.0, vUv.x);
        float alpha = head * uOpacity;
        vec3 col = mix(vec3(0.55, 0.12, 0.04), vec3(1.0, 0.96, 0.86), head);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  meteor.userData.layer = 'mesosphere';
  meteor.userData.dimmable = true;
  meteor.userData.baseOpacity = 1;
  meteor.renderOrder = 11;
  scene.add(meteor);
  pickables.push(meteor);
  dimmable.push(meteor);

  // Trace boundaries on the exposed meridional section, never as equatorial orbit rings.
  const sectionEdges = [];
  for(const km of [12,50,85,100,THERMO_TOP,10000]){
    const rr=radiusAt(km),pts=[];
    for(let j=0;j<=80;j++)pts.push(new THREE.Vector3(0,rr*Math.cos(j*Math.PI/40),rr*Math.sin(j*Math.PI/40)));
    const line=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts.slice(0,-1)),new THREE.LineBasicMaterial({color:km===100?0xe9bc74:0x8aa9c2,transparent:true,opacity:km===100?.78:.48,depthWrite:false}));
    line.renderOrder=12;scene.add(line);sectionEdges.push(line);
  }
  const ringBag = { pos: [], nrm: [], col: [], idx: [] };
  for (const [km, tube, color] of [[12, 0.0042, [0.88, 0.72, 0.42]], [50, 0.0042, [0.88, 0.72, 0.42]], [85, 0.0042, [0.88, 0.72, 0.42]], [100, 0.0065, [1.0, 0.83, 0.42]]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radiusAt(km) + 0.01, tube, 4, small ? 40 : 56));
    ring.rotation.x = Math.PI / 2;
    ring.updateMatrix();
    const g = ring.geometry;
    g.applyMatrix4(ring.matrix);
    const pos = g.getAttribute('position');
    const nrm = g.getAttribute('normal');
    const base = ringBag.pos.length / 3;
    for (let i = 0; i < pos.count; i++) {
      ringBag.pos.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      ringBag.nrm.push(nrm.getX(i), nrm.getY(i), nrm.getZ(i));
      ringBag.col.push(color[0], color[1], color[2]);
    }
    const index = g.getIndex();
    for (let i = 0; i < index.count; i++) ringBag.idx.push(base + index.getX(i));
    g.dispose();
  }
  const rings = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false,
  }));
  rings.geometry.setAttribute('position', new THREE.Float32BufferAttribute(ringBag.pos, 3));
  rings.geometry.setAttribute('normal', new THREE.Float32BufferAttribute(ringBag.nrm, 3));
  rings.geometry.setAttribute('color', new THREE.Float32BufferAttribute(ringBag.col, 3));
  rings.geometry.setIndex(ringBag.idx);
  rings.renderOrder = 13;
  scene.add(rings);rings.visible=false;

  const issR = radiusAt(400);
  const orbitPts = [];
  for (let i = 0; i < 128; i++) orbitPts.push(orbitXYZ((i / 128) * Math.PI * 2, issR));
  const orbit = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(orbitPts),
    new THREE.LineBasicMaterial({ color: 0xe0b56a, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }),
  );
  orbit.renderOrder = 13;
  scene.add(orbit);

  const iss = makeISS();
  scene.add(iss);
  pickables.push(iss);
  dimmable.push(iss);
  let issT = 0.35;
  let meteorT = 0.2;

  const aurora = makeAurora(small ? 6 : 10);
  scene.add(aurora);
  pickables.push(aurora);
  dimmable.push(aurora);

  const satGeo = new THREE.BoxGeometry(0.035, 0.012, 0.012);
  const satMat = new THREE.MeshStandardMaterial({ color: 0xd5d8df, roughness: 0.4, metalness: 0.5, emissive: 0x334455, emissiveIntensity: 0.4, transparent: true, opacity: 1 });
  const sats = new THREE.InstancedMesh(satGeo, satMat, 6);
  const satDummy = new THREE.Object3D();
  const satOrbit = [800, 1400, 2200, 3200, 4500, 7000].map((km, i) => ({ km, phase: i * 0.9, inc: 0.3 + i * 0.22 }));
  sats.userData.layer = 'exosphere';
  sats.userData.dimmable = true;
  sats.userData.baseOpacity = 1;
  sats.count = satOrbit.length;
  scene.add(sats);
  pickables.push(sats);
  dimmable.push(sats);
  let satT = 0;

  const starPos = [];
  for (let i = 0; i < seg.stars; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(48 + Math.random() * 18);
    starPos.push(v.x, v.y, v.z);
  }
  const stars = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3)),
    new THREE.PointsMaterial({ color: 0xd9d3c6, size: small ? 1.15 : 1.35, sizeAttenuation: false, depthWrite: false, transparent: true, opacity: 0.75 }),
  );
  stars.renderOrder = -2;
  scene.add(stars);

  const labels = [
    [makeTag('Tropopause · ~12 km', 'troposphere stratosphere', false), anchor(radiusAt(12), AZ0, 2.05)],
    [makeTag('Stratopause · ~50 km', 'stratosphere mesosphere', false), anchor(radiusAt(50), AZ0, 1.78)],
    [makeTag('Mesopause · ~85 km', 'mesosphere thermosphere', false), anchor(radiusAt(85), AZ0, 1.48)],
    [makeTag('Kármán line · 100 km', 'thermosphere', false), anchor(radiusAt(100), AZ0, 1.18)],
    [makeTag('Thermopause · ~650 km', 'thermosphere exosphere', false), anchor(radiusAt(THERMO_TOP), AZ0, 0.85)],
    [makeTag('Ozone', 'stratosphere', true), anchor(radiusAt(32), AZ0, Math.PI / 2)],
    [makeTag('Aurora', 'thermosphere', true), anchor(radiusAt(180), 0.15, 0.42)],
    [makeTag('ISS · ~400 km', 'thermosphere', true), orbitXYZ(0.35, issR).multiplyScalar(1.04)],
  ];

  const leaderSvg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  leaderSvg.setAttribute('class','section-leaders');leaderSvg.setAttribute('aria-hidden','true');labelsEl.prepend(leaderSvg);
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const tmp = new THREE.Vector3();
  const tmpN = new THREE.Vector3();
  const camN = new THREE.Vector3();

  function applyCamera() {
    const sp = Math.sin(view.phi), cp = Math.cos(view.phi);
    const fitScale=Math.max(1,1/Math.max(.4,camera.aspect));
    const radius=view.radius*fitScale;
    camera.position.set(radius * sp * Math.cos(view.theta), radius * cp, radius * sp * Math.sin(view.theta));
    camera.lookAt(0, 0, 0);
  }

  function placeISS() {
    iss.position.copy(orbitXYZ(issT, issR));
    iss.lookAt(0, 0, 0);
    iss.rotateZ(Math.PI / 2);
  }
  function placeSats(t) {
    satOrbit.forEach((o, i) => {
      const r = radiusAt(o.km);
      const ang = t * 0.12 + o.phase;
      satDummy.position.set(Math.cos(ang) * r, Math.sin(ang) * Math.sin(o.inc) * r * 0.35, Math.sin(ang) * r);
      satDummy.lookAt(0, 0, 0);
      satDummy.updateMatrix();
      sats.setMatrixAt(i, satDummy.matrix);
    });
    sats.instanceMatrix.needsUpdate = true;
  }

  function placeLabels() {
    const w = globeEl.clientWidth, h = globeEl.clientHeight;
    camN.copy(camera.position).normalize();
    const shown = [];
    for (const [el, point] of labels) {
      if (getComputedStyle(el).display === 'none') { el.style.opacity = '0'; continue; }
      tmpN.copy(point).normalize();
      tmp.copy(point).project(camera);
      const seen = tmp.z < 1 && tmp.z > -1 && Math.abs(tmp.x)<1.05 && Math.abs(tmp.y)<1.05;
      if (!seen) { el.style.opacity = '0'; continue; }
      const x = 12;
      let y = Math.min(h - 16, Math.max(28, (-tmp.y * 0.5 + 0.5) * h));
      shown.push({ el, x, y, ax:(tmp.x*.5+.5)*w, ay:(-.5*tmp.y+.5)*h });
    }
    shown.sort((a, b) => a.y - b.y);
    const gap = 24;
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
    leaderSvg.setAttribute('viewBox','0 0 '+w+' '+h);leaderSvg.replaceChildren();
    for (const item of shown) {
      const dim=item.el.classList.contains('is-dim');
      item.el.style.opacity = dim ? '0.4' : '1';
      item.el.style.transform = `translate(10px, ${item.y}px) translateY(-50%)`;
      const x=Math.min(w*.53,10+item.el.offsetWidth+3),line=document.createElementNS('http://www.w3.org/2000/svg','polyline'),dot=document.createElementNS('http://www.w3.org/2000/svg','circle');
      line.setAttribute('points',x+','+item.y+' '+Math.max(x+4,item.ax-10)+','+item.y+' '+item.ax+','+item.ay);
      line.setAttribute('fill','none');line.setAttribute('stroke','#d8c092');line.setAttribute('stroke-width','.8');line.setAttribute('opacity',dim?'.22':'.65');
      dot.setAttribute('cx',item.ax);dot.setAttribute('cy',item.ay);dot.setAttribute('r','1.8');dot.setAttribute('fill','#e7d0a1');dot.setAttribute('opacity',dim?'.25':'.9');leaderSvg.append(line,dot);
    }
  }

  function render() {
    applyCamera();
    placeISS();
    renderer.render(scene, camera);
    renderCount++;
    if(firstRenderMs===null){firstRenderMs=performance.now();if(!small){setTimeout(()=>{nightMap=loadMap(`textures/earth-night-${q}.jpg`,aniso,ok=>{if(ok!==false)earth.material.uniforms.nightMap.value=nightMap;});specMap=loadMap(`textures/earth-spec-${q}.jpg`,aniso,ok=>{if(ok!==false)earth.material.uniforms.specMap.value=specMap;});},0);}}
    if(!earthOnly)placeLabels();
    stats.calls = renderer.info.render.calls;
    stats.triangles = renderer.info.render.triangles;
    const text = `Draw calls: ${stats.calls}. Triangles: ${stats.triangles}.`;
    if (statsEl.textContent !== text) statsEl.textContent = text;
  }

  function resize() {
    const w = globeEl.clientWidth || 800;
    const h = globeEl.clientHeight || 480;
    const ratio = Math.min(pixelRatio(window.devicePixelRatio || 1,{cap:1.5}),Math.sqrt((small?420000:1500000)/(w*h)));
    if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
    if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }

  let running = false;
  let last = 0;
  let inView=true;
  function loop(now) {
    if (!running) return;
    if(document.hidden||(!inView&&firstRenderMs!==null)){running=false;last=0;return;}
    if(last && now-last<1000/30){requestAnimationFrame(loop);return;}
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
    last = now;
    const easeK = reduce ? 1 : 1 - Math.exp(-dt * 5.5);
    let dT = target.theta - view.theta;
    dT = Math.atan2(Math.sin(dT), Math.cos(dT));
    view.radius += (target.radius - view.radius) * easeK;
    view.theta += dT * easeK;
    view.phi += (target.phi - view.phi) * easeK;
    const settled = Math.abs(target.radius - view.radius) < 0.01 && Math.abs(dT) < 0.002 && Math.abs(target.phi - view.phi) < 0.002;
    if (!reduce && animate) {
      issT += dt * 0.18;
      meteorT += dt * 0.05;
      satT += dt;
      clouds.material.uniforms.uOffset.value = (clouds.material.uniforms.uOffset.value + dt * 0.006) % 1;
      const time = now * 0.001;
      aurora.material.uniforms.uTime.value = time;
      nlc.material.uniforms.uTime.value = time * 0.6;
      meteor.rotation.y = meteorT;
    }
    placeSats(reduce ? 0.6 : satT);
    render();
    if ((!animate || reduce) && settled) { running = false; return; }
    requestAnimationFrame(loop);
  }
  function poke() {
    if (!running && (inView||firstRenderMs===null) && !document.hidden) { running = true; last = 0; requestAnimationFrame(loop); }
  }

  sceneApi = {
    mode(){for(const o of dimmable)o.visible=!earthOnly||o===clouds;for(const o of sectionEdges)o.visible=!earthOnly;rings.visible=false;orbit.visible=!earthOnly&&current==='thermosphere';labelsEl.hidden=earthOnly; $('earth-mode').setAttribute('aria-pressed',String(earthOnly));$('cutaway-mode').setAttribute('aria-pressed',String(!earthOnly));$('scale-badge').hidden=earthOnly;poke();},
    highlight(id) {
      orbit.visible=!earthOnly&&id==='thermosphere';
      for (const mesh of dimmable) {
        const dim = !!id && mesh.userData.layer !== id;
        const base = mesh.userData.baseOpacity ?? 1;
        const shown = !id ? base : dim ? base * 0.14 : Math.min(0.7, base * 2.5);
        if (mesh.material.uniforms && mesh.material.uniforms.uOpacity) {
          mesh.material.uniforms.uOpacity.value = shown;
        } else if ('opacity' in mesh.material) {
          mesh.material.opacity = dim ? 0.18 : 1;
        }
      }
      poke();
    },
    frame(id) {
      const f = frameFor(id);
      target.radius = f.radius;
      target.theta = f.theta;
      target.phi = f.phi;
      if (reduce || !animate) { view.radius = f.radius; view.theta = f.theta; view.phi = f.phi; }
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
      const hits = raycaster.intersectObjects(pickables.filter(o=>o.visible), false);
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
  if('IntersectionObserver' in window)new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;if(inView)poke();},{rootMargin:'80px'}).observe(globeEl);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) poke(); });
  resize();
  placeISS();
  placeSats(0.6);
  requestDraw = poke;
  sceneApi.mode();
  poke();
  window.__atmoStats = () => ({ calls: stats.calls, triangles: stats.triangles, layer: current, reduce, earthOnly, animate, dayReady, cloudReady, firstEarthMs, firstRenderMs, renderCount, running, sectionBoundaryCount:sectionEdges.filter(o=>o.visible).length, orbitVisible:orbit.visible, leaderCount:leaderSvg.querySelectorAll('polyline').length, pixelRatio:renderer.getPixelRatio(),width:canvas.width,height:canvas.height });
}

function ignoreKey(el) {
  if (!el || !el.tagName) return false;
  const t = el.tagName;
  return t === 'A' || t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || t === 'SUMMARY' || el.isContentEditable;
}

function wire() {
  buildChips();
  buildGraph();
  $('earth-mode').addEventListener('click',()=>{earthOnly=true;select(null,{camera:false});sceneApi?.mode();sceneApi?.frame(null);});
  $('cutaway-mode').addEventListener('click',()=>{earthOnly=false;select(null,{camera:false});sceneApi?.mode();sceneApi?.frame(null);});
  $('animate-scene').addEventListener('click',()=>{animate=!animate;$('animate-scene').setAttribute('aria-pressed',String(animate));sceneApi?.frame(current);});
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
