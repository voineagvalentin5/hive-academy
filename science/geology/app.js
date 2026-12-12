/* Hive Academy · inside the Earth.
   Cutaway sketch. Crust and asthenosphere are thickened so they can be seen.
   Textbook wording is in the HTML. Three.js r187 is the MIT build in /tour/vendor/.
   The surface map is the NASA Blue Marble already vendored for the atmosphere lesson. */

import * as THREE from 'three';
import { BOUNDARIES, PLATE_LABELS, BOUNDARY_COLORS, EXAMPLE_VIEWS } from './plates.js';

const SURFACE = 1.42;
const GAP = 1.15;
const AZ0 = GAP / 2;
const AZ1 = Math.PI * 2 - GAP / 2;
// The wedge opens toward the camera's home side. Turning is limited to this arc so the cutaway never swings out of view.
const THETA_MID = 0;
const THETA_SPAN = 0.48;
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
const waveCopy = { title: $('wave-title').textContent, seismic: seismic.textContent, desc: wavePanel.querySelector('.graphpanel__desc').textContent };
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
let hovered = null;
let plateMode = false;
let boundary = 'divergent';
let reduce = motionPref();
let sceneApi = null;
let requestDraw = () => {};
const stats = { calls: 0, triangles: 0 };
$('motion').setAttribute('aria-pressed', reduce ? 'true' : 'false');
document.body.classList.add('has-js');
document.body.classList.toggle('is-reduced', reduce);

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
  if (!id) return { radius: 5.35, theta: 0.12, phi: 1.24 };
  return { radius: 5.05, theta: 0.05, phi: 1.26 };
}

function select(id, opts = {}) {
  if (plateMode) setPlateMode(false);
  setHover(null);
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
function setHover(id, x, y) {
  const changed = hovered !== id;
  hovered = id;
  const label = $('hover-label');
  label.hidden = !id;
  canvas.classList.toggle('is-hovering', !!id);
  if (id) {
    label.textContent = lesson(id).querySelector('h3').textContent + (id === current ? ' · selected' : ' · click to explore');
    label.style.left = `${Math.max(8, Math.min(globeEl.clientWidth - label.offsetWidth - 8, x + 14))}px`;
    label.style.top = `${Math.max(52, Math.min(globeEl.clientHeight - 40, y - 30))}px`;
  }
  labelsEl.querySelectorAll('.tag').forEach(el => el.classList.toggle('is-hovered', el.dataset.for === id));
  if (changed && sceneApi) sceneApi.highlight(current);
}
function setPlateMode(on) {
  plateMode = on;
  setHover(null);
  $('plates').setAttribute('aria-pressed', String(on));
  labelsEl.hidden = on;
  $('plate-labels').hidden = !on;
  chipsEl.hidden = on;
  document.body.classList.toggle('is-plates', on);
  if (on) showPlateCard(); else showCard(current);
  $('wave-title').textContent = on ? 'Continents ride on plates.' : waveCopy.title;
  seismic.textContent = on ? 'A plate can carry ocean floor, continental crust, or both. The edges drawn on this globe are plate boundaries, rather than coastlines. Labels on the far side appear as you turn the globe.' : waveCopy.seismic;
  wavePanel.querySelector('.graphpanel__desc').textContent = on ? 'Major plates shown: Pacific, North American, South American, Eurasian, African, Antarctic, Indian and Australian. Several smaller plates are labeled too. The diffuse India–Australia boundary is omitted at this scale.' : waveCopy.desc;
  canvas.setAttribute('aria-label', on ? 'Earth with labeled tectonic plates and three colored boundary types. Drag to explore every side; compare the boundary types below.' : 'Earth cut open to show the crust, mantle and core. Drag to turn, scroll or pinch to zoom, click or tap a layer.');
  $('scale-badge').textContent = on ? 'Plate boundaries · simplified USGS map' : 'Crust drawn thicker · depths approximate';
  $('view-hint').textContent = on ? 'Drag to explore the whole globe · compare boundary types below · turn off Plate tectonics to return inside' : 'Hover to preview · click or tap to select · drag to turn · scroll or pinch to zoom';
  if (sceneApi) sceneApi.plates(on);
}
function showPlateCard() {
  const source = document.querySelector(`.boundary-card[data-kind="${boundary}"]`);
  slots.kicker.textContent = `Plate tectonics · ${boundary}`;
  slots.title.textContent = source.querySelector('h3').textContent;
  slots.blurb.hidden = false;
  slots.blurb.textContent = source.querySelector('.boundary-copy > p:not(.eyebrow):not(.speed)').textContent;
  slots.facts.hidden = true;
  card.removeAttribute('data-layer');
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
  // Morph closed shells into the cutaway; this changes no geometry or draw budget.
  if (az0 === AZ0 && az1 === AZ1) {
    const closed = [], normals = [];
    for (let i = 0; i < pos.length; i += 3) {
      let az = Math.atan2(pos[i + 2], pos[i]);
      if (az < 0) az += Math.PI * 2;
      const a = (az - AZ0) * Math.PI * 2 / (AZ1 - AZ0);
      const r = Math.hypot(pos[i], pos[i + 2]);
      closed.push(r * Math.cos(a), pos[i + 1], r * Math.sin(a));
      const sign = pos[i] * nrm[i] + pos[i + 1] * nrm[i + 1] + pos[i + 2] * nrm[i + 2] < 0 ? -1 : 1;
      const len = Math.hypot(...pos.slice(i, i + 3)) || 1;
      normals.push(sign * r * Math.cos(a) / len, nrm[i + 1], sign * r * Math.sin(a) / len);
    }
    g.morphAttributes.position = [new THREE.Float32BufferAttribute(closed, 3)];
    g.morphAttributes.normal = [new THREE.Float32BufferAttribute(normals, 3)];
  }
  g.computeBoundingSphere();
  return g;
}

function rockMaterial({ color, emissive, intensity, opacity = 1, metalness, roughness }) {
  const material = new THREE.MeshStandardMaterial({
    color, emissive, emissiveIntensity: intensity,
    metalness, roughness, transparent: true, opacity,
    side: THREE.DoubleSide, depthWrite: true,
  });
  // Illustrative material microstructure in object space; no inferred rock composition
  // or temperature field. The layer classification and boundaries remain unchanged.
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRockPosition;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRockPosition=position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRockPosition;
      float rockHash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
      float rockNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(mix(rockHash(i),rockHash(i+vec3(1,0,0)),f.x),mix(rockHash(i+vec3(0,1,0)),rockHash(i+vec3(1,1,0)),f.x),f.y),
        mix(mix(rockHash(i+vec3(0,0,1)),rockHash(i+vec3(1,0,1)),f.x),mix(rockHash(i+vec3(0,1,1)),rockHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
      `).replace('#include <color_fragment>', `#include <color_fragment>
        vec3 pRock=vRockPosition;
        float broad=rockNoise(pRock*12.);
        float fine=rockNoise(pRock*48.);
        float grain=mix(broad,fine,.32);
        diffuseColor.rgb*=mix(.82,1.16,grain);
      `).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+(grain-.5)*.14,.08,1.);
      `);
  };
  material.customProgramCacheKey=()=> 'hive-rock-microstructure-v1';
  return material;
}

function latLon(lat, lon, radius) {
    const polar = (90 - lat) * Math.PI / 180;
    const az = -lon * Math.PI / 180;
    return new THREE.Vector3(
      radius * Math.sin(polar) * Math.cos(az),
      radius * Math.cos(polar),
      radius * Math.sin(polar) * Math.sin(az),
    );
}
function makePlates(radius) {
  const group = new THREE.Group();
  for (const [kind, paths] of Object.entries(BOUNDARIES)) {
    const pts = [];
    for (const path of paths) for (let i = 1; i < path.length; i++) {
      const a = latLon(...path[i - 1], radius), b = latLon(...path[i], radius);
      const steps = Math.max(2, Math.ceil(a.angleTo(b) * 50));
      let prev = a;
      for (let j = 1; j <= steps; j++) {
        const p = a.clone().lerp(b, j / steps).normalize().multiplyScalar(radius);
        pts.push(...prev.toArray(), ...p.toArray()); prev = p;
      }
    }
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: BOUNDARY_COLORS[kind], transparent: true, opacity: 0.95 }));
    lines.userData.kind = kind;
    group.add(lines);
  }
  group.visible = false;
  return group;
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
  const cutaway = new THREE.Group();
  scene.add(cutaway);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.04, 40);
  const home = frameFor(null);
  const view = { ...home };
  const target = { ...view };
  const shells = [];
  const pickables = [];
  const nAz = small ? 28 : 48;
  const nPhi = small ? 20 : 32;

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
    new THREE.MeshStandardMaterial({ map: day, emissive: 0x254b54, emissiveIntensity: 0, roughness: 0.78, metalness: 0.04, side: THREE.DoubleSide, transparent: true, opacity: 1 }),
  );
  skin.userData.layer = 'crust';
  cutaway.add(skin);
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
    cutaway.add(mesh);
    shells.push(mesh);
    pickables.push(mesh);
  });

  const innerMat = rockMaterial({ color: 0xffe7a8, emissive: 0xfff2c4, intensity: 1.15, opacity: 1, metalness: 0.62, roughness: 0.22 });
  const inner = new THREE.Mesh(new THREE.SphereGeometry(0.275, small ? 24 : 40, small ? 16 : 28), innerMat);
  inner.userData.layer = 'inner';
  inner.userData.baseOpacity = 1;
  inner.userData.baseIntensity = 1.15;
  cutaway.add(inner);
  shells.push(inner);
  pickables.push(inner);

  const plates = makePlates(SURFACE + 0.02);
  scene.add(plates);
  const fullSkin = new THREE.Mesh(buildShell(SURFACE - 0.012, SURFACE, nAz * 2, nPhi, 0, Math.PI * 2), skin.material.clone());
  fullSkin.visible = false;
  scene.add(fullSkin);
  const plateTags = PLATE_LABELS.map(([name, lat, lon]) => {
    const el = document.createElement('span');
    el.className = 'plate-tag'; el.textContent = name;
    $('plate-labels').append(el);
    return { el, point: latLon(lat, lon, SURFACE + 0.04) };
  });

  // Eight slow circulation hints on the two cut faces; not a fluid simulation.
  const flowPaths = [];
  for (const az of [AZ0 - 0.005, AZ1 + 0.005]) for (const polar of [0.6, 1.2, 1.9, 2.5]) {
    const points = [];
    for (let j = 0; j <= 32; j++) {
      const a = j / 32 * Math.PI * 2;
      const r = 0.83 + Math.cos(a) * 0.105;
      const p = polar + Math.sin(a) * 0.19;
      points.push(new THREE.Vector3(r * Math.sin(p) * Math.cos(az), r * Math.cos(p), r * Math.sin(p) * Math.sin(az)));
    }
    flowPaths.push(points);
  }
  const flowPos = [];
  for (const path of flowPaths) for (let i = 1; i < path.length; i++) flowPos.push(...path[i - 1].toArray(), ...path[i].toArray());
  const flowLines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(flowPos, 3)), new THREE.LineBasicMaterial({ color: 0xffbd75, transparent: true, opacity: 0.38 }));
  const flowDots = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(flowPaths.length * 3), 3)), new THREE.PointsMaterial({ color: 0xffde9f, size: small ? 2 : 3, sizeAttenuation: false, transparent: true, opacity: 0.8 }));
  cutaway.add(flowLines, flowDots);
  const morphing = [skin, ...shells].filter(m => m.morphTargetInfluences?.length);
  let intro = reduce ? 2 : 0;
  const visuals = [skin, ...shells];
  visuals.forEach(mesh => {
    mesh.userData.baseIntensity ??= mesh.material.emissiveIntensity;
    mesh.userData.targetOpacity = 1;
    mesh.userData.targetIntensity = mesh.userData.baseIntensity;
  });
  morphing.forEach(mesh => { mesh.morphTargetInfluences[0] = reduce ? 0 : 1; });
  if (!reduce) view.theta = home.theta - 0.45;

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
    if (plateMode) {
      const placed = [];
      for (const { el, point } of plateTags) {
        el.hidden = false;
        const visible = point.dot(tmp.copy(camera.position).sub(point)) > 0;
        tmp.copy(point).project(camera);
        const x = (tmp.x * 0.5 + 0.5) * w, y = (-tmp.y * 0.5 + 0.5) * h;
        const half = el.offsetWidth / 2;
        const overlap = placed.some(p => Math.abs(p.y - y) < 23 && Math.abs(p.x - x) < p.half + half + 5);
        el.hidden = !visible || tmp.z > 1 || x < half || x > w - half || y < 55 || y > h - 20 || overlap;
        if (!el.hidden) { el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`; placed.push({ x, y, half }); }
      }
      return;
    }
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
  let running = false, last = 0, visible = true;
  function loop(now) {
    if (!running) return;
    if (document.hidden || !visible) { running = false; last = 0; return; }
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
    last = now;
    const k = reduce ? 1 : 1 - Math.exp(-dt * 5.5);
    let dT = target.theta - view.theta;
    dT = Math.atan2(Math.sin(dT), Math.cos(dT));
    view.radius += (target.radius - view.radius) * k;
    view.theta += dT * k;
    view.phi += (target.phi - view.phi) * k;
    const settled = Math.abs(target.radius - view.radius) < 0.01 && Math.abs(dT) < 0.002 && Math.abs(target.phi - view.phi) < 0.002;
    intro = reduce ? 2 : Math.min(2, intro + dt);
    const open = THREE.MathUtils.smoothstep(intro, 0.55, 1.85);
    morphing.forEach(mesh => { mesh.morphTargetInfluences[0] = 1 - open; });
    if (!reduce) outerPulse += dt;
    let fading = false;
    for (const mesh of visuals) {
      const data = mesh.userData;
      mesh.material.opacity += (data.targetOpacity - mesh.material.opacity) * k;
      const shimmer = mesh.userData.layer === 'outer' && !reduce ? 0.93 + 0.07 * Math.sin(outerPulse * 1.4) : 1;
      mesh.material.emissiveIntensity += (data.targetIntensity * shimmer - mesh.material.emissiveIntensity) * k;
      if (Math.abs(mesh.material.opacity - data.targetOpacity) > 0.002) fading = true;
    }
    const flowAttribute = flowDots.geometry.getAttribute('position');
    flowPaths.forEach((path, i) => {
      const t = ((outerPulse * 0.07 + i / flowPaths.length) % 1) * (path.length - 1);
      tmp.copy(path[Math.floor(t)]).lerp(path[Math.floor(t) + 1], t % 1);
      flowAttribute.setXYZ(i, tmp.x, tmp.y, tmp.z);
    });
    flowAttribute.needsUpdate = true;
    flowDots.visible = flowLines.visible = open > 0.9 && (!current || ['astheno', 'upper', 'lower'].includes(current));
    render();
    if ((reduce || plateMode) && settled && !fading && intro >= 2) { running = false; return; }
    requestAnimationFrame(loop);
  }
  function poke() {
    if (!running) { running = true; last = 0; requestAnimationFrame(loop); }
  }
  sceneApi = {
    highlight(id) {
      for (const mesh of visuals) {
        const selected = mesh.userData.layer === id;
        const preview = mesh.userData.layer === hovered;
        const dim = !!id && !selected;
        mesh.userData.targetOpacity = preview ? 0.92 : dim ? (mesh === skin ? 0.35 : 0.14) : 1;
        mesh.userData.targetIntensity = mesh.userData.baseIntensity * (preview && !selected ? 2.1 : dim ? 0.25 : 1.15);
        if (preview) mesh.userData.targetIntensity = Math.max(mesh.userData.targetIntensity, 0.45);
        mesh.material.depthWrite = !dim;
      }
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
    plates(on) {
      plates.visible = fullSkin.visible = on;
      cutaway.visible = !on;
      const f = on ? EXAMPLE_VIEWS[boundary] : frameFor(current);
      Object.assign(target, f);
      if (reduce) Object.assign(view, f);
      poke();
    },
    boundary(kind) {
      for (const line of plates.children) line.material.opacity = line.userData.kind === kind ? 1 : 0.4;
      if (plateMode) { Object.assign(target, EXAMPLE_VIEWS[kind]); if (reduce) Object.assign(view, target); }
      poke();
    },
    drag(dx, dy) {
      target.theta = plateMode ? target.theta - dx * 0.0055 : clampTheta(target.theta - dx * 0.0055);
      target.phi = Math.max(0.35, Math.min(Math.PI - 0.35, target.phi - dy * 0.0055));
      view.theta = target.theta;
      view.phi = target.phi;
      poke();
    },
    hit(x, y) {
      if (plateMode || intro < 1.85) return null;
      const rect = canvas.getBoundingClientRect();
      ndc.x = ((x - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((y - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      return hits[0]?.object.userData.layer || null;
    },
  };
  const pointers = new Map();
  let pinch = null, drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
    setHover(null);
    if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, moved: false };
    pinch = null;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) {
      if (e.pointerType !== 'touch') {
        const rect = canvas.getBoundingClientRect();
        setHover(sceneApi.hit(e.clientX, e.clientY), e.clientX - rect.left, e.clientY - rect.top);
      }
      return;
    }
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
    if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 4) drag.moved = true;
    sceneApi.drag(dx, dy);
    drag.x = e.clientX; drag.y = e.clientY;
  });
  const end = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (e.type === 'pointerup' && pointers.size === 0 && drag && !drag.moved) {
      const id = sceneApi.hit(e.clientX, e.clientY);
      if (id) select(id, { camera: true });
      const rect = canvas.getBoundingClientRect();
      if (e.pointerType === 'touch') setHover(id, e.clientX - rect.left, e.clientY - rect.top);
    }
    if (pointers.size === 0) drag = null;
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') setHover(null); });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); sceneApi.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); running = false; fail('The 3D view stopped.'); });
  new ResizeObserver(() => { resize(); poke(); }).observe(globeEl);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) poke(); });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) poke(); }).observe(globeEl);
  resize();
  requestDraw = poke;
  poke();
  window.__geologyStats = () => ({ calls: stats.calls, triangles: stats.triangles, layer: current, hovered, plateMode, boundary, reduce, running, intro });
  window.__atmoStats = window.__geologyStats;
}

function ignoreKey(el) {
  if (!el || !el.tagName) return false;
  const t = el.tagName;
  return t === 'A' || t === 'BUTTON' || t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || t === 'SUMMARY' || el.isContentEditable;
}
buildChips();
$('next').addEventListener('click', () => step(1));
$('prev').addEventListener('click', () => step(-1));
$('zoom-in').addEventListener('click', () => sceneApi && sceneApi.zoom(0.82));
$('zoom-out').addEventListener('click', () => sceneApi && sceneApi.zoom(1.22));
$('reset').addEventListener('click', () => sceneApi && (plateMode ? sceneApi.boundary(boundary) : sceneApi.frame(current)));
$('plates').addEventListener('click', () => {
  setPlateMode(!plateMode);
});
function setMotion(on) {
  reduce = on;
  $('motion').setAttribute('aria-pressed', reduce ? 'true' : 'false');
  document.body.classList.toggle('is-reduced', reduce);
  requestDraw();
}
$('motion').addEventListener('click', () => { setMotion(!reduce); persistMotion(reduce); });
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => setMotion(motionPref()));
document.querySelectorAll('[data-boundary]').forEach(btn => {
  btn.addEventListener('click', () => {
    boundary = btn.dataset.boundary;
    document.querySelectorAll('[data-boundary]').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    document.querySelectorAll('.boundary-card').forEach(c => { c.hidden = c.dataset.kind !== boundary; });
    if (plateMode) showPlateCard();
    if (sceneApi) sceneApi.boundary(boundary);
  });
});
document.querySelectorAll('.boundary-card').forEach(c => { c.hidden = c.dataset.kind !== boundary; });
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
