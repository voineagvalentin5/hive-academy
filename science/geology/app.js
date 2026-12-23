/* Hive Academy · inside the Earth.
   A globe opened over the Atlantic. The cut faces, core and labels are drawn by interior.mjs; the surface is the Academy's
   shared Earth (science/lab-core/earth.mjs). Textbook wording is in the HTML. Three.js r187 is the MIT build in /tour/vendor/. */

import * as THREE from 'three';
import { createEarth, onGlobe } from '../lab-core/earth.mjs';
import { createInterior, SURFACE, RADII, CUT_MID, crustAt } from './interior.mjs';
import { PLATE_LABELS, BOUNDARY_COLORS, BOUNDARY_TYPE, EXAMPLE_VIEWS } from './plates.js';

// The opening faces the viewer's home side. Turning is limited to this arc so the cutaway never swings out of view.
const THETA_MID = CUT_MID;
const THETA_SPAN = 0.5;
const clampTheta = (t) => Math.max(THETA_MID - THETA_SPAN, Math.min(THETA_MID + THETA_SPAN, t));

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
    // the text lesson names each line ("State: solid."); here the heading above already does
    const text = section.querySelector(sel).textContent.replace(/^Approximate\.\s*/, '').replace(/^(Temperature|State|Materials):\s*/, '').replace(/\s*Approximate\.$/, '');
    dd.textContent = text[0].toUpperCase() + text.slice(1);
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
    const num = document.createElement('b');
    num.className = 'chip__n';
    num.textContent = String(ORDER.indexOf(id) + 1);
    btn.append(num, document.createTextNode(lesson(id).querySelector('h3').textContent));
    btn.addEventListener('click', () => select(id, { camera: true }));
    chipsEl.append(btn);
  }
}

// How close to stand for each layer: a share of the distance at which the whole globe fits, and how far up to look.
const FRAMES = { crust: [0.72, 0.62], astheno: [0.72, 0.56], upper: [0.74, 0.5], lower: [0.92, 0.1], outer: [0.74, 0], inner: [0.6, 0] };
function frameFor(id) {
  const [near, up] = FRAMES[id] || [1, 0];
  return { near, up, theta: THETA_MID - 0.2, phi: id === 'outer' || id === 'inner' ? 1.32 : 1.2 };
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
  globeEl.querySelectorAll('.tag, .leaders > *').forEach((el) => {
    const on = !!id && el.dataset.for === id;
    el.classList.toggle('is-on', on);
    el.classList.toggle('is-dim', !!id && !on);
  });
  document.querySelectorAll('.truescale [data-band]').forEach((el) => el.classList.toggle('is-on', el.dataset.band === id));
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
  $('inside').setAttribute('aria-pressed', String(!on));
  labelsEl.hidden = on;
  $('plate-labels').hidden = !on;
  chipsEl.hidden = on;
  $('kinds').hidden = !on;
  document.body.classList.toggle('is-plates', on);
  if (on) showPlateCard(); else showCard(current);
  $('wave-title').textContent = on ? 'Continents ride on plates.' : waveCopy.title;
  seismic.textContent = on ? 'A plate can carry ocean floor, continental crust, or both. The edges drawn on this globe are plate boundaries, rather than coastlines. Labels on the far side appear as you turn the globe.' : waveCopy.seismic;
  wavePanel.querySelector('.graphpanel__desc').textContent = on ? 'Major plates shown: Pacific, North American, South American, Eurasian, African, Antarctic, Indian and Australian. Several smaller plates are labeled too.' : waveCopy.desc;
  canvas.setAttribute('aria-label', on ? 'Earth with labeled tectonic plates and three colored boundary types. Drag to explore every side; compare the boundary types below.' : 'Earth cut open to show the crust, mantle and core. Drag to turn, scroll or pinch to zoom, click or tap a layer.');
  $('scale-badge').textContent = on ? 'Mapped plate boundaries · Bird (2003)' : 'Crust drawn five times too thick';
  $('view-hint').textContent = on ? 'Drag to see every side.' : 'Drag to turn. Tap a layer, or press 1 to 6.';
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

/** a dark studio backdrop, painted once */
function backdrop() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d'), a = g.createRadialGradient(32, 30, 4, 32, 32, 46);
  a.addColorStop(0, '#1a2233'); a.addColorStop(0.55, '#0f131c'); a.addColorStop(1, '#08090d'); g.fillStyle = a; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function stars(n) {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pos = [], col = [];
  for (let i = 0; i < n; i++) { const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z) * 26, b = 0.25 + 0.75 * rnd() ** 3; pos.push(r * Math.cos(a), z * 26, r * Math.sin(a)); col.push(b, b * 0.97, b * 0.92); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ vertexColors: true, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.8, depthWrite: false }));
}

function init3D() {
  const small = matchMedia('(pointer: coarse)').matches || Math.min(window.innerWidth, window.innerHeight) < 760;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false });
  if (!renderer.getContext()) throw new Error('no webgl');
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  scene.background = backdrop();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.04, 60);
  const earth = createEarth(THREE, { radius: SURFACE, detail: small ? 'low' : 'high', glow: 0.8, onChange: () => requestDraw() });
  const inside = createInterior({ fine: !small });
  scene.add(earth.halo, inside.group, earth.surface, stars(small ? 260 : 620));

  const view = { ...frameFor(null) }, target = { ...view };
  let fit = 6, opened = reduce ? 1 : 0, openTo = 1, plates = null, clock = 0;
  if (!reduce) view.theta = target.theta - 0.4;

  // numbered labels: three on the left cut, three on the right
  const SVG = 'http://www.w3.org/2000/svg', leaders = $('leaders');
  const spots = {
    crust: [0, () => inside.point(0, SURFACE - crustAt(0, 50) * 0.5, 50)], astheno: [0, () => inside.point(0, (RADII.upper + RADII.astheno) / 2, 35)], upper: [0, () => inside.point(0, (RADII.lower + RADII.upper) / 2, 20)],
    lower: [1, () => inside.point(1, 1.0, 36)], outer: [1, () => inside.middle(0.36, 0.2)], inner: [1, () => inside.middle(0.17, -0.1, 0.19)],
  };
  // on a phone the labels shrink to numbered pins, set where they have room
  const pinSpots = {
    lower: () => inside.point(1, 1.0, -4), outer: () => inside.middle(-0.36, 0.26), inner: () => inside.middle(0.02, -0.02, 0.27),
  };
  const tags = ORDER.map((id, i) => {
    const el = document.createElement('button');
    el.type = 'button'; el.tabIndex = -1; el.className = 'tag'; el.dataset.for = id;
    const b = document.createElement('b'); b.textContent = String(i + 1); const t = document.createElement('span'); t.textContent = lesson(id).querySelector('h3').textContent;
    el.append(b, t); el.addEventListener('click', () => select(id, { camera: true })); labelsEl.append(el);
    const line = document.createElementNS(SVG, 'path'), dot = document.createElementNS(SVG, 'circle'); dot.setAttribute('r', '3'); line.dataset.for = dot.dataset.for = id; leaders.append(line, dot);
    return { id, el, line, dot, side: spots[id][0], at: spots[id][1] };
  });
  const plateTags = PLATE_LABELS.map(([name, lat, lon]) => {
    const el = document.createElement('span');
    el.className = 'plate-tag'; el.textContent = name;
    $('plate-labels').append(el);
    return { el, point: onGlobe(THREE, lat, lon, SURFACE * 1.02) };
  });

  const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2(), tmp = new THREE.Vector3(), sun = new THREE.Vector3();
  let width = 800, height = 480;

  function applyCamera() {
    const d = fit * view.near, sp = Math.sin(view.phi), cp = Math.cos(view.phi);
    camera.position.set(d * sp * Math.cos(view.theta), d * cp + view.up, d * sp * Math.sin(view.theta));
    camera.lookAt(0, view.up, 0);
    camera.updateMatrixWorld();
    // the light stays up and to the left of the viewer, so there is no dark side to get lost on
    const a = view.theta + 0.72, e = 0.5; sun.set(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)); earth.setSun(sun);
  }
  const screen = (p) => { tmp.copy(p).project(camera); return { x: (tmp.x * 0.5 + 0.5) * width, y: (-tmp.y * 0.5 + 0.5) * height, z: tmp.z }; };
  function placeLabels() {
    if (plateMode) {
      labelsEl.classList.remove('is-ready'); leaders.classList.remove('is-ready');
      const placed = [];
      for (const { el, point } of plateTags) {
        el.hidden = false;
        const facing = point.dot(tmp.copy(camera.position).sub(point)) > 0, { x, y, z } = screen(point), half = el.offsetWidth / 2;
        const overlap = placed.some((p) => Math.abs(p.y - y) < 23 && Math.abs(p.x - x) < p.half + half + 5);
        el.hidden = !facing || z > 1 || x < half || x > width - half || y < 55 || y > height - 20 || overlap;
        if (!el.hidden) { el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`; placed.push({ x, y, half }); }
      }
      return;
    }
    const pins = width < 600, show = opened > 0.97;
    labelsEl.classList.toggle('is-pins', pins); labelsEl.classList.toggle('is-ready', show); leaders.classList.toggle('is-ready', show && !pins);
    if (!show) return;
    for (const side of [0, 1]) {
      const all = tags.filter((t) => t.side === side).map((t) => ({ t, ...screen(((pins && pinSpots[t.id]) || t.at)()) }));
      for (const { t, x, y } of all) { t.out = x < 14 || x > width - 14 || y < 14 || y > height - 14; for (const n of [t.el, t.line, t.dot]) n.classList.toggle('is-out', t.out); }
      const list = all.filter(({ t }) => !t.out).sort((a, b) => a.y - b.y);
      let last = 26; for (const it of list) { it.ly = Math.max(last, Math.min(height - 40 - (list.length - 1 - list.indexOf(it)) * 42, it.y)); last = it.ly + 42; }
      for (const { t, x, y, ly } of list) {
        if (pins) { t.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`; continue; }
        const w = t.el.offsetWidth, lx = side === 0 ? 16 : width - 16 - w, from = side === 0 ? lx + w : lx, bend = side === 0 ? Math.min(from + 26, x - 8) : Math.max(from - 26, x + 8);
        t.el.style.transform = `translate(${lx}px, ${ly}px) translateY(-50%)`;
        t.line.setAttribute('d', `M${from.toFixed(1)} ${ly.toFixed(1)}H${bend.toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}`); t.dot.setAttribute('cx', x.toFixed(1)); t.dot.setAttribute('cy', y.toFixed(1));
      }
    }
  }
  function render() {
    applyCamera();
    if (plates) for (const m of plates.mats) m.uniforms.uW.value = (fit * view.near - SURFACE) * 2 * Math.tan(camera.fov * Math.PI / 360) / height / SURFACE * m.userData.px * 0.5;
    renderer.render(scene, camera);
    placeLabels();
    stats.calls = renderer.info.render.calls;
    stats.triangles = renderer.info.render.triangles;
    const text = `Draw calls: ${stats.calls}. Triangles: ${stats.triangles}.`;
    if (statsEl.textContent !== text) statsEl.textContent = text;
  }
  function resize() {
    width = globeEl.clientWidth || 800; height = globeEl.clientHeight || 480;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.75 : 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(1, height); camera.updateProjectionMatrix();
    const v = camera.fov * Math.PI / 360, h = Math.atan(Math.tan(v) * camera.aspect); // the whole globe, with a little air
    fit = SURFACE / Math.sin(Math.min(v, h) * (width < 600 ? 0.95 : 0.9));
  }
  let running = false, last = 0, visible = true;
  function loop(now) {
    if (!running) return;
    if (document.hidden || !visible) { running = false; last = 0; return; }
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0), k = reduce ? 1 : 1 - Math.exp(-dt * 5);
    last = now; let gap = 0;
    for (const key of ['near', 'up', 'theta', 'phi']) { const d = target[key] - view[key]; view[key] += d * k; gap = Math.max(gap, Math.abs(target[key] - view[key])); }
    const step = reduce ? 1 : dt / 1.5; opened += Math.max(-step, Math.min(step, openTo - opened));
    const eased = opened * opened * (3 - 2 * opened); earth.setWedge(inside.open(eased), CUT_MID);
    const fading = inside.step(k), dimEarth = !plateMode && current && current !== 'crust' && hovered !== 'crust' ? 0.5 : 1, u = earth.uniforms.dim;
    u.value += (dimEarth - u.value) * k; if (!reduce) clock += dt; inside.shared.uTime.value = clock;
    render();
    const busy = gap > 0.002 || fading || Math.abs(opened - openTo) > 0.001 || Math.abs(dimEarth - u.value) > 0.004;
    if ((reduce || plateMode) && !busy) { running = false; return; }
    requestAnimationFrame(loop);
  }
  function poke() {
    if (!running) { running = true; last = 0; requestAnimationFrame(loop); }
  }
  async function loadPlates() {
    const { ribbonGeometry, ribbonMaterial, loadJSON } = await import('../earth/core/draw.js');
    const data = await loadJSON('../earth/data/plates.json', import.meta.url), group = new THREE.Group(), mats = [], byKind = {};
    for (const kind of Object.keys(BOUNDARY_COLORS)) {
      const lines = data.boundaries.filter((b) => BOUNDARY_TYPE[data.classOrder[b[1]]] === kind).map((b) => ({ flat: b[5] })), geometry = ribbonGeometry(lines, { r: 1.004 });
      const color = new THREE.Color().setHex(BOUNDARY_COLORS[kind], THREE.LinearSRGBColorSpace); // the ribbon shader writes colors as they are
      const line = ribbonMaterial({ px: 3, color }), glow = ribbonMaterial({ px: 11, opacity: 0.2, color }); byKind[kind] = [line, glow]; mats.push(line, glow);
      for (const m of [glow, line]) { const mesh = new THREE.Mesh(geometry, m); mesh.scale.setScalar(SURFACE); mesh.frustumCulled = false; mesh.renderOrder = m === line ? 5 : 4; group.add(mesh); }
    }
    scene.add(group); return { group, mats, byKind };
  }
  let loadingPlates = null;
  const shade = () => { if (plates) for (const [kind, [line, glow]] of Object.entries(plates.byKind)) { line.uniforms.uOpacity.value = kind === boundary ? 1 : 0.4; glow.uniforms.uOpacity.value = kind === boundary ? 0.32 : 0.06; } };
  const go = (f) => { Object.assign(target, f); if (reduce) Object.assign(view, f); };
  const exampleFrame = () => { const e = EXAMPLE_VIEWS[boundary]; return { near: 1, up: 0, theta: e.theta, phi: e.phi }; };
  sceneApi = {
    highlight(id) { inside.choose(id, hovered); poke(); },
    frame(id) { go(frameFor(id)); poke(); },
    zoom(factor) { target.near = Math.min(1.5, Math.max(0.34, target.near * factor)); if (reduce) view.near = target.near; poke(); },
    plates(on) {
      openTo = on ? 0 : 1; earth.uniforms.glint.value = on ? 0 : 1; // no shine over the mapped lines
      if (reduce) opened = openTo;
      if (on && !loadingPlates) loadingPlates = loadPlates().then((p) => { plates = p; plates.group.visible = plateMode; shade(); poke(); }).catch(() => { $('scale-badge').textContent = 'The plate boundaries could not load'; });
      if (plates) plates.group.visible = on;
      // take the short way round
      const f = on ? exampleFrame() : frameFor(current); view.theta -= Math.PI * 2 * Math.round((view.theta - f.theta) / (Math.PI * 2)); go(f); poke();
    },
    boundary() { shade(); if (plateMode) { const f = exampleFrame(); view.theta -= Math.PI * 2 * Math.round((view.theta - f.theta) / (Math.PI * 2)); go(f); } poke(); },
    drag(dx, dy) {
      const s = 0.0055 * Math.min(1, view.near);
      target.theta = plateMode ? target.theta + dx * s : clampTheta(target.theta + dx * s);
      target.phi = Math.max(0.35, Math.min(Math.PI - 0.35, target.phi - dy * s));
      view.theta = target.theta; view.phi = target.phi; poke();
    },
    hit(x, y) {
      if (plateMode || opened < 0.95) return null;
      const rect = canvas.getBoundingClientRect();
      ndc.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      return inside.pick(raycaster.ray);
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
  window.__geologyStats = () => ({ calls: stats.calls, triangles: stats.triangles, layer: current, hovered, plateMode, boundary, reduce, running, opened, turn: view.theta - THETA_MID, ready: earth.ready, plates: !!plates });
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
$('plates').addEventListener('click', () => { if (!plateMode) setPlateMode(true); });
$('inside').addEventListener('click', () => { if (plateMode) setPlateMode(false); });
$('on-globe').addEventListener('click', () => { if (!plateMode) setPlateMode(true); globeEl.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); canvas.focus({ preventScroll: true }); });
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
    document.querySelectorAll('[data-boundary]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.boundary === boundary)));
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
