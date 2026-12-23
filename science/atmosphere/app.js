/* Hive Academy · layers of the atmosphere.
   The edge of the Earth with a slice through the air standing on it. The slice is drawn by sky-section.mjs, the ground is the
   Academy's shared Earth (science/lab-core/earth.mjs) and the things that fly are pictures from tools/atmosphere/.
   Not a scale model and not a forecast. Textbook wording lives in the HTML. Three.js r187 is the MIT build in /tour/vendor/. */

import * as THREE from 'three';
import { pixelRatio, clamp } from '../lab-core/runtime.mjs';
import { createEarth } from '../lab-core/earth.mjs';
import { atmosphere } from './standard-atmosphere.mjs';
import { createSky, EARTH_R, LAYERS, THERMO_TOP, radiusAt, kmAt, tropopause } from './sky-section.mjs';

const ORDER = [...document.querySelectorAll('.lesson[data-layer]')].map((n) => n.dataset.layer);
const $ = (id) => document.getElementById(id);
const card = $('card'), boot = $('boot'), fallback = $('fallback'), statsEl = $('stats'), stepEl = $('step'), chipsEl = $('chips'), labelsEl = $('labels'), canvas = $('scene');
const globeEl = canvas.closest('.globe');
const slot = (name) => card.querySelector(`[data-slot="${name}"]`);
const slots = { kicker: slot('kicker'), title: $('card-title'), range: slot('range'), trend: slot('trend'), facts: slot('facts'), flies: slot('flies') };
const overview = { kicker: slots.kicker.textContent, title: slots.title.textContent, range: slots.range.textContent };
const DEG = Math.PI / 180;

let current = null, hovered = null, sceneApi = null, earthOnly = false, animate = false, reduce = motionPref();
const stats = { calls: 0, triangles: 0 };
$('motion').setAttribute('aria-pressed', String(reduce));

function motionPref() {
  try {
    const v = localStorage.getItem('hive-academy-science-motion');
    if (v === 'reduce') return true;
    if (v === 'full') return false;
  } catch (e) { /* private mode */ }
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
}
function persistMotion(on) { try { localStorage.setItem('hive-academy-science-motion', on ? 'reduce' : 'full'); } catch (e) { /* ignore */ } }
function fail(message) {
  document.body.classList.remove('has-webgl');
  document.body.classList.add('no-webgl');
  boot.hidden = false;
  boot.textContent = message + ' The text lesson below lists every layer.';
  fallback.open = true;
  statsEl.textContent = '3D view off. Draw calls: 0. Triangles: 0.';
}

/* ---------- the text side of the lesson ---------- */

const lesson = (id) => document.querySelector(`.lesson[data-layer="${id}"]`);
const nameOf = (id) => lesson(id).querySelector('h3').textContent;

function showCard(id) {
  slots.kicker.textContent = id ? `Layer ${ORDER.indexOf(id) + 1} of ${ORDER.length}` : overview.kicker;
  slots.title.textContent = id ? nameOf(id) : overview.title;
  slots.trend.textContent = '';
  slots.facts.replaceChildren();
  slots.flies.replaceChildren();
  if (!id) { slots.range.textContent = overview.range; card.removeAttribute('data-layer'); return; }
  const section = lesson(id);
  slots.range.textContent = section.querySelector('.range').textContent.replace(/^\s*Approximate\.\s*/, '');
  slots.trend.append(...[...section.querySelector('.trend').childNodes].map((n) => n.cloneNode(true)));
  slots.facts.replaceChildren(...[...section.querySelectorAll('.facts li')].map((li) => li.cloneNode(true)));
  slots.flies.replaceChildren(...[...section.querySelector('.flies').childNodes].map((n) => n.cloneNode(true)));
  card.dataset.layer = id;
}

function buildChips() {
  ORDER.forEach((id, i) => {
    const btn = document.createElement('button'), num = document.createElement('b');
    btn.type = 'button'; btn.className = 'chip'; btn.dataset.layer = id; btn.setAttribute('aria-pressed', 'false');
    num.className = 'chip__n'; num.textContent = String(i + 1);
    btn.append(num, document.createTextNode(nameOf(id)));
    btn.addEventListener('click', () => select(id, { camera: true }));
    chipsEl.append(btn);
  });
}

function select(id, opts = {}) {
  if (id && !ORDER.includes(id)) id = null;
  current = id;
  setHover(null);
  if (id && earthOnly) setMode(false, false);
  showCard(id);
  chipsEl.querySelectorAll('.chip').forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.layer === id)));
  stepEl.textContent = id ? `Layer ${ORDER.indexOf(id) + 1} of ${ORDER.length}` : 'Overview';
  document.querySelectorAll('#graph .band, .truescale [data-band]').forEach((n) => { const on = (n.dataset.layer || n.dataset.band) === id; n.classList.toggle('is-on', on); n.classList.toggle('is-dim', !!id && !on); });
  globeEl.querySelectorAll('.tag, .leaders [data-for], .flier').forEach((el) => { const on = !!id && el.dataset.for === id; el.classList.toggle('is-on', on); el.classList.toggle('is-dim', !!id && !on); });
  if (sceneApi) { sceneApi.highlight(); if (opts.camera !== false) sceneApi.frame(id); }
  if (opts.hash !== false) {
    const url = location.pathname + location.search + (id ? `#${id}` : '');
    if (location.pathname + location.search + location.hash !== url) history.replaceState(null, '', url);
  }
}
function setHover(id, x, y, km) {
  const changed = hovered !== id, label = $('hover-label');
  hovered = id; label.hidden = !id; canvas.classList.toggle('is-hovering', !!id);
  if (id) {
    label.textContent = `${nameOf(id)} · about ${km < 100 ? Math.round(km) : Math.round(km / 50) * 50} km up`;
    label.style.left = `${clamp(x + 14, 8, globeEl.clientWidth - label.offsetWidth - 8)}px`;
    label.style.top = `${clamp(y - 34, 64, globeEl.clientHeight - 40)}px`;
  }
  labelsEl.querySelectorAll('.tag').forEach((el) => el.classList.toggle('is-hovered', el.dataset.for === id));
  if (changed && sceneApi) sceneApi.highlight();
}
function setMode(real, move = true) {
  earthOnly = real;
  $('earth-mode').setAttribute('aria-pressed', String(real));
  $('cutaway-mode').setAttribute('aria-pressed', String(!real));
  $('scale-badge').textContent = real ? 'Air drawn at its real height' : 'Lowest 100 km drawn 35 times too tall';
  $('hint').textContent = real ? 'Drag to turn the Earth.' : 'Drag sideways to go from day to night. Tap a layer, or press 1 to 5.';
  if (sceneApi && move) sceneApi.frame(null);
}
function step(dir) {
  const i = ORDER.indexOf(current), n = ORDER.length;
  select(ORDER[i < 0 ? (dir > 0 ? 0 : n - 1) : (i + dir + n) % n], { camera: true });
}
function layerFromHash() { const id = decodeURIComponent(location.hash.replace(/^#/, '')); return ORDER.includes(id) ? id : null; }

/** temperature against height, 0 to 130 km; the four points and their sources are in the caption */
function buildGraph() {
  const svg = $('graph'), W = 300, H = 330, x0 = 44, x1 = 292, y0 = 16, y1 = 282, top = 130;
  const x = (c) => x0 + ((c + 100) / 140) * (x1 - x0), y = (km) => y1 - (km / top) * (y1 - y0);
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const add = (name, attrs, text) => { const n = document.createElementNS('http://www.w3.org/2000/svg', name); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); if (text) n.textContent = text; svg.append(n); return n; };
  for (const l of LAYERS.slice(0, 4)) add('rect', { class: 'band', 'data-layer': l.id, x: x0, y: y(Math.min(top, l.km1)), width: x1 - x0, height: y(l.km0) - y(Math.min(top, l.km1)) });
  for (const c of [-100, -50, 0]) { add('line', { x1: x(c), x2: x(c), y1: y0, y2: y1, stroke: 'rgba(236,232,225,.13)' }); add('text', { class: 'axis', x: x(c), y: y1 + 18, 'text-anchor': c === -100 ? 'start' : 'middle' }, `${String(c).replace('-', '−')}°`); }
  add('text', { class: 'axis', x: x1, y: H - 8, 'text-anchor': 'end' }, 'Temperature, °C');
  for (const km of [0, 12, 50, 85]) { add('line', { x1: x0, x2: x1, y1: y(km), y2: y(km), stroke: 'rgba(236,232,225,.22)' }); add('text', { class: 'axis', x: x0 - 7, y: y(km) + (km ? 4.5 : 0), 'text-anchor': 'end' }, String(km)); }
  add('line', { x1: x0, x2: x1, y1: y(100), y2: y(100), stroke: '#f0c67c', 'stroke-dasharray': '5 4' });
  add('text', { class: 'axis', x: x0 - 7, y: y(100) + 4.5, 'text-anchor': 'end' }, '100');
  add('text', { class: 'axis', x: 2, y: 13 }, 'km');
  const temps = [[0, 15], [12, -56], [50, -15], [85, -85]];
  add('path', { d: temps.map(([km, c], i) => `${i ? 'L' : 'M'}${x(c).toFixed(1)} ${y(km).toFixed(1)}`).join(''), fill: 'none', stroke: '#f6d18a', 'stroke-width': 3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
  add('path', { d: `M${x(-85)} ${y(85)}C${x(-80)} ${y(97)} ${x(-60)} ${y(103)} ${x(-6)} ${y(119)}`, fill: 'none', stroke: '#f6d18a', 'stroke-width': 2, 'stroke-dasharray': '5 4' });
  add('path', { d: `M${x(-6) - 11} ${y(119) - 1}l12 .4l-7 9.4`, fill: 'none', stroke: '#f6d18a', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
  for (const [km, c] of temps) add('circle', { cx: x(c), cy: y(km), r: 4, fill: '#16171c', stroke: '#f6d18a', 'stroke-width': 2 });
  for (const [km, c, text, dx, dy, anchor] of [[0, 15, '15°', -9, -8, 'end'], [12, -56, '−56°', -10, 5, 'end'], [50, -15, '−15°', 10, 5, 'start'], [85, -85, '−85°', 12, 5, 'start']]) add('text', { class: 'name', x: x(c) + dx, y: y(km) + dy, 'text-anchor': anchor }, text);
  add('text', { x: x1 - 6, y: y(119) - 8, 'text-anchor': 'end' }, 'far hotter above');
}

/** how the height and the air itself are shared out; the air is worked out from the standard atmosphere on this page */
function buildShares() {
  const p = (km) => atmosphere(km * 1000).p / atmosphere(0).p, low = 1 - p(12), mid = p(12) - p(50);
  const fill = (id, parts) => $(id).replaceChildren(...parts.map(([layer, share]) => { const i = document.createElement('i'); i.dataset.band = layer; i.style.flex = String(share); return i; }));
  fill('share-height', LAYERS.map((l) => [l.id, l.km1 - l.km0]));
  fill('share-air', [['troposphere', low], ['stratosphere', mid], ['mesosphere', 1 - low - mid]]);
  $('share-low').textContent = `about ${Math.round(low * 20) * 5}%`;
}

/* ---------- the picture ---------- */

// Where each view looks. aim pans along the horizon in degrees: day is on the left, night and the north pole on the right.
const AIM = { troposphere: -15, stratosphere: -5, mesosphere: 14, thermosphere: 19, exosphere: 1 };
// kind, layer, height in km, places around the horizon in degrees, width in pixels, picture shape, caption.
// The ones without a picture only name something that the sky itself shows.
const FLIERS = [
  ['airliner', 'troposphere', 10.5, [-14, 62, 101, 146, -66, -118, -160], 74, 458 / 157, 'Jet airliner'],
  ['balloon', 'stratosphere', 33, [-4, 72, 170, -92], 40, 172 / 431, 'Weather balloon'],
  ['station', 'thermosphere', 400, [16.3], 116, 720 / 410, 'Space Station'],
  ['satellite', 'exosphere', 3000, [2.2, 47, 84, 121, 163, -46, -84, -130], 66, 410 / 172, 'Satellite'],
  ['name', 'stratosphere', 27, [4], 0, 1, 'Ozone layer'],
  ['name', 'mesosphere', 65, [12.8], 0, 1, 'Meteors'],
  ['name', 'thermosphere', 330, [22.5], 0, 1, 'Aurora', true],
  ['name', 'exosphere', 1400, [4.6], 0, 1, 'Stray atoms', true],
]; // true: named only in its own layer's view, where there is room
const DISTANCE = 7.5; // from the middle of the Earth to the viewer; zooming changes the lens, so the horizon never jumps

function init3D() {
  const small = matchMedia('(pointer: coarse)').matches || Math.min(window.innerWidth, window.innerHeight) < 760;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'default', failIfMajorPerformanceCaveat: false });
  if (!renderer.getContext()) throw new Error('no webgl');
  renderer.setClearColor(0x05070c, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  let renderCount = 0, firstEarthMs = null, firstRenderMs = null, sky = null;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  const earth = createEarth(THREE, {
    radius: EARTH_R, detail: small ? 'low' : 'high', glow: 1, glowHeight: 0.02, limb: 0.7, glint: 0.3, clouds: `textures/clouds-${small ? '1k' : '2k'}.jpg`,
    onChange: () => { if (firstEarthMs === null && earth.uniforms.hasMap.value) firstEarthMs = performance.now(); poke(); },
  });
  sky = createSky({ fine: !small });
  scene.add(earth.surface, earth.halo, sky.mesh, stars(small ? 240 : 560));

  // The two ways to stand. pole is where north points in the view (right, up, toward the viewer), lon is the longitude facing the viewer.
  const stand = (pole, lon) => {
    const y = new THREE.Vector3(...pole).normalize(), a = lon * DEG;
    // world directions seen from the camera: find the camera axes so that world +y appears along pole and the longitude faces us
    const z = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(Math.sqrt(1 - y.z * y.z)).add(new THREE.Vector3(0, y.z, 0)).normalize();
    const up0 = new THREE.Vector3(0, 1, 0).addScaledVector(z, -z.y).normalize(), right0 = new THREE.Vector3().crossVectors(up0, z), roll = Math.atan2(y.x, y.y);
    const up = up0.clone().multiplyScalar(Math.cos(roll)).addScaledVector(right0, -Math.sin(roll)), right = new THREE.Vector3().crossVectors(up, z);
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, z));
  };
  const HOME = stand([0.72, 0.69, 0.1], -28), WHOLE = stand([0.16, 0.93, 0.33], -34);
  const SUN_HOME = new THREE.Vector3(-0.9, 0.07, 0.43).normalize(), SUN_WHOLE = new THREE.Vector3(-0.62, 0.42, 0.66).normalize();

  let width = 800, height = 480;
  const view = { m: 0, mid: 0, side: 0, span: 3.4, aim: 0, turn: WHOLE.clone(), sun: SUN_WHOLE.clone() };
  let tween = null, running = false, last = 0, inView = true, clock = 0, before = 0, intro = true;
  const wholeSpan = () => Math.max(2 * EARTH_R / 0.86, 2 * EARTH_R / 0.88 * height / width);
  const roomBeside = () => width / height > 1.12; // is there space for the note next to the globe?
  const overviewSpan = () => (width < 600 ? 1.88 : 1.70); // a phone needs more room for the buttons above the highest layer
  function frameFor(id) {
    if (earthOnly) return { m: 0, mid: roomBeside() ? 0 : -0.24, side: roomBeside() ? wholeSpan() * width / height / 2 - EARTH_R * 1.07 : 0, span: wholeSpan() * (roomBeside() ? 1 : 1.12), aim: 0, turn: WHOLE, sun: SUN_WHOLE };
    if (!id) return { m: 1, mid: EARTH_R + (width < 600 ? 0.65 : 0.545), side: 0, span: overviewSpan(), aim: 0, turn: HOME, sun: SUN_HOME };
    const l = LAYERS.find((x) => x.id === id), lo = id === 'troposphere' ? EARTH_R - 0.02 : radiusAt(l.km0), hi = radiusAt(id === 'troposphere' ? 18 : l.km1), span = Math.max(0.36, (hi - lo) / 0.54);
    return { m: 1, mid: (lo + hi) / 2 + span * 0.035, side: 0, span, aim: AIM[id] * DEG, turn: HOME, sun: SUN_HOME };
  }
  function go(f, seconds) {
    const from = { ...view, turn: view.turn.clone(), sun: view.sun.clone() };
    while (from.aim - f.aim > Math.PI) from.aim -= Math.PI * 2;
    while (from.aim - f.aim < -Math.PI) from.aim += Math.PI * 2;
    tween = { from, to: f, start: null, seconds: reduce ? 0 : seconds };
    poke();
  }
  function moveTo({ from, to }, k) {
    view.m = from.m + (to.m - from.m) * k; view.mid = from.mid + (to.mid - from.mid) * k; view.side = from.side + (to.side - from.side) * k; view.aim = from.aim + (to.aim - from.aim) * k;
    view.span = Math.exp(Math.log(from.span) + (Math.log(to.span) - Math.log(from.span)) * k);
    view.turn.slerpQuaternions(from.turn, to.turn, k); view.sun.lerpVectors(from.sun, to.sun, k).normalize();
  }

  // fliers, layer labels, heights
  const SVG = 'http://www.w3.org/2000/svg', leaders = $('leaders'), fliersEl = $('fliers');
  const fliers = FLIERS.flatMap(([kind, layer, km, places, w, shape, caption, close]) => places.map((deg) => {
    const el = document.createElement('figure'), cap = document.createElement('figcaption');
    el.className = `flier flier--${kind}`; el.dataset.for = layer; cap.textContent = caption;
    if (w) { const img = document.createElement('img'); img.src = `fly/${kind}.webp`; img.alt = ''; img.decoding = 'async'; el.append(img); }
    el.append(cap); fliersEl.append(el);
    return { el, kind, layer, km, close, home: deg * DEG, at: deg * DEG, w, h: w / shape };
  }));
  const line = (cls, layer) => { const n = document.createElementNS(SVG, 'polyline'); if (cls) n.setAttribute('class', cls); if (layer) n.dataset.for = layer; leaders.append(n); return n; };
  const tags = LAYERS.map((l, i) => {
    const el = document.createElement('button'), b = document.createElement('b'), t = document.createElement('span');
    el.type = 'button'; el.tabIndex = -1; el.className = 'tag'; el.dataset.for = l.id; b.textContent = String(i + 1); t.textContent = nameOf(l.id);
    el.append(b, t); el.addEventListener('click', () => select(l.id, { camera: true })); labelsEl.append(el);
    const dot = document.createElementNS(SVG, 'circle'); dot.setAttribute('r', '3'); dot.dataset.for = l.id; const leader = line('', l.id); leaders.append(dot);
    return { l, el, line: leader, dot };
  });
  const heights = [[12, ''], [50, '50 km'], [85, '85 km'], [100, '100 km · space begins'], [THERMO_TOP, '650 km'], [10000, '10,000 km']].map(([km, text]) => {
    const el = document.createElement('span'); el.className = 'ruler' + (km === 100 ? ' ruler--space' : ''); el.textContent = text; labelsEl.append(el);
    return { km, el, line: line(km === 100 ? 'is-space' : '') };
  });

  const axes = { right: new THREE.Vector3(), up: new THREE.Vector3(), toward: new THREE.Vector3() }, sun = new THREE.Vector3(), quat = new THREE.Quaternion(), about = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
  const scale = DISTANCE / Math.sqrt(DISTANCE * DISTANCE - EARTH_R * EARTH_R);
  function applyCamera() {
    quat.copy(view.turn).multiply(about.setFromAxisAngle(Z, -view.aim));
    camera.quaternion.copy(quat); camera.position.set(0, 0, DISTANCE).applyQuaternion(quat); camera.updateMatrixWorld();
    // an off-center lens: the middle of the Earth stays straight ahead, so its edge is always a true circle
    const n = camera.near, half = view.span * scale / 2 / DISTANCE * n, mid = view.mid * scale / DISTANCE * n, side = view.side * scale / DISTANCE * n, wide = half * width / height;
    camera.projectionMatrix.makePerspective(side - wide, side + wide, mid + half, mid - half, n, camera.far, camera.coordinateSystem);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.matrixWorld.extractBasis(axes.right, axes.up, axes.toward);
    // the light belongs to the picture, not to the panning: slide along the horizon and the day turns into night
    sun.copy(view.sun).applyQuaternion(view.turn); earth.setSun(sun);
    earth.limbUniforms.strength.value = 1 - view.m;
    sky.face(camera, DISTANCE, view.m, sun, view.aim);
  }
  /** a point of the slice (angle along the horizon, radius) to stage pixels */
  const at = (angle, r) => { const k = height / view.span, a = angle - view.aim; return { x: width / 2 + (Math.sin(a) * r - view.side) * k, y: height / 2 - (Math.cos(a) * r - view.mid) * k }; };
  /** the height on screen of a circle of radius r at stage column x */
  const crossing = (x, r) => { const k = height / view.span, dx = (x - width / 2) / k; return Math.abs(dx) < r ? height / 2 - (Math.sqrt(r * r - dx * dx) - view.mid) * k : null; };
  /** sine of the latitude of the ground under stage column x */
  const latAt = (x) => { const k = height / view.span, a = Math.asin(clamp((x - width / 2) / k / (EARTH_R + 0.1), -1, 1)), c = EARTH_R / DISTANCE, s = Math.sqrt(1 - c * c); return axes.toward.y * c + (axes.right.y * Math.sin(a) + axes.up.y * Math.cos(a)) * s; };
  const topAt = (x) => tropopause(latAt(x));

  function placeAll() {
    const layered = view.m > 0.97 && !earthOnly, pins = width < 600, zoom = Math.sqrt(overviewSpan() / view.span), k = height / view.span;
    labelsEl.classList.toggle('is-pins', pins); labelsEl.classList.toggle('is-ready', layered); leaders.classList.toggle('is-ready', layered);
    fliersEl.style.opacity = String(clamp((view.m - 0.55) / 0.4, 0, 1)); fliersEl.hidden = view.m < 0.5;
    if (!fliersEl.hidden) for (const f of fliers) {
      const a = Math.atan2(Math.sin(f.at - view.aim), Math.cos(f.at - view.aim)), w = f.w * zoom * (pins ? 0.72 : 1), p = at(view.aim + a, radiusAt(f.km, view.m));
      const edge = w || 90, out = (f.close && current !== f.layer) || Math.abs(a) > 1.3 || p.x < -edge || p.x > width + edge || p.y < -edge * 2 || p.y > height + edge * 2;
      f.el.hidden = out; if (out) continue;
      f.el.style.width = `${w.toFixed(1)}px`; f.el.style.transform = `translate(${(p.x - w / 2).toFixed(1)}px, ${(p.y - (f.w ? f.h * w / f.w / 2 : 0)).toFixed(1)}px) rotate(${a.toFixed(4)}rad)`; f.el.style.setProperty('--level', `${(-a).toFixed(4)}rad`);
    }
    // the real-size view: one note that points at the thin blue line
    const thin = $('thin'), showThin = earthOnly && view.m < 0.02; thin.classList.toggle('is-ready', showThin); $('thin-line').classList.toggle('is-ready', showThin);
    if (showThin) {
      const beside = roomBeside(), p = at(view.aim + (beside ? 1.05 : 2.5), EARTH_R * 1.004);
      const tx = beside ? Math.min(width - thin.offsetWidth - 14, p.x + 46) : (width - thin.offsetWidth) / 2, ty = beside ? Math.max(76, p.y - 128) : height - thin.offsetHeight - 14;
      thin.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px)`;
      $('thin-line').firstElementChild.setAttribute('points', beside ? `${p.x.toFixed(1)},${p.y.toFixed(1)} ${(tx + 24).toFixed(1)},${(ty + thin.offsetHeight).toFixed(1)}` : `${p.x.toFixed(1)},${p.y.toFixed(1)} ${(tx + thin.offsetWidth * 0.78).toFixed(1)},${ty.toFixed(1)}`);
      $('scale-badge').hidden = !beside;
    } else $('scale-badge').hidden = false;
    if (!layered) return;
    const column = pins ? 27 : 210, topKm = topAt(column);
    let last = height - 22;
    for (const t of tags) {
      const lo = t.l.id === 'troposphere' ? EARTH_R : t.l.id === 'stratosphere' ? radiusAt(topKm) : radiusAt(t.l.km0), hi = t.l.id === 'troposphere' ? radiusAt(topKm) : radiusAt(t.l.km1);
      const y = crossing(column, (lo + hi) / 2), out = y === null || y < 66 || y > height - (pins ? 16 : 44);
      for (const n of [t.el, t.line, t.dot]) n.classList.toggle('is-out', out || (pins && n !== t.el)); if (out) continue;
      if (pins) { t.el.style.transform = `translate(${column}px, ${y.toFixed(1)}px) translate(-50%, -50%)`; continue; }
      const ly = Math.min(last, y); last = ly - 40;
      t.el.style.transform = `translate(16px, ${ly.toFixed(1)}px) translateY(-50%)`;
      t.line.setAttribute('points', `${16 + t.el.offsetWidth},${ly.toFixed(1)} ${column - 22},${ly.toFixed(1)} ${column},${y.toFixed(1)}`); t.dot.setAttribute('cx', column); t.dot.setAttribute('cy', y.toFixed(1));
    }
    const edge = width - (pins ? 62 : 84), kmHere = topAt(edge);
    for (const h of heights) {
      const y = crossing(edge, radiusAt(h.km === 12 ? kmHere : h.km)), out = y === null || y < 68 || y > height - 14;
      h.el.classList.toggle('is-out', out); h.line.classList.toggle('is-out', out); if (out) continue;
      if (h.km === 12) h.el.textContent = `${Math.round(kmHere)} km`;
      if (h.km === 100) h.el.textContent = pins ? '100 km · space' : '100 km · space begins';
      h.el.style.transform = `translateY(${y.toFixed(1)}px) translateY(-50%)`;
      const x = width - (pins ? 8 : 12) - h.el.offsetWidth; h.line.setAttribute('points', `${(x - 13).toFixed(1)},${y.toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}`);
    }
  }

  function render() {
    applyCamera();
    renderer.render(scene, camera);
    renderCount++;
    if (firstRenderMs === null) { firstRenderMs = performance.now(); if (!small) setTimeout(() => earth.addNight('textures/earth-night-2k.jpg'), 0); }
    placeAll();
    stats.calls = renderer.info.render.calls;
    stats.triangles = renderer.info.render.triangles;
    const text = `Draw calls: ${stats.calls}. Triangles: ${stats.triangles}.`;
    if (statsEl.textContent !== text) statsEl.textContent = text;
  }
  /** a still picture is drawn sharp; while anything moves it is drawn with fewer pixels */
  function sharpen(still) {
    const w = globeEl.clientWidth || 800, h = globeEl.clientHeight || 480, dpr = window.devicePixelRatio || 1;
    const ratio = small ? Math.min(pixelRatio(dpr, { cap: 1.5 }), Math.sqrt(420000 / (w * h))) : still ? Math.min(pixelRatio(dpr, { cap: 2 }), Math.sqrt(2600000 / (w * h))) : Math.min(pixelRatio(dpr, { cap: 1.5 }), Math.sqrt(1200000 / (w * h)));
    if (Math.abs(renderer.getPixelRatio() - ratio) < 0.01 && canvas.width === Math.floor(w * ratio) && canvas.height === Math.floor(h * ratio)) return;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
  }
  function resize() {
    const was = { w: width, h: height };
    width = globeEl.clientWidth || 800; height = globeEl.clientHeight || 480;
    if (!tween && !intro && (was.w !== width || was.h !== height)) { const f = frameFor(current); view.span = f.span; view.mid = f.mid; view.side = f.side; }
    sharpen(!running);
  }

  function loop(now) {
    if (!running) return;
    if (document.hidden || (!inView && firstRenderMs !== null)) { running = false; last = 0; return; }
    if (last && now - last < 1000 / 31 && !tween) { requestAnimationFrame(loop); return; } // about 30 pictures a second is plenty for drifting clouds
    const dt = Math.min(0.08, last ? (now - last) / 1000 : 0); last = now;
    // the lesson opens with the real thin air, then stretches it; wait for the Earth's picture, but not for long
    if (intro && (earth.uniforms.hasMap.value || earth.failed || now - before > 2500)) { intro = false; go(frameFor(current), 1.9); }
    if (tween) {
      if (tween.start === null) tween.start = now;
      const t = tween.seconds ? clamp((now - tween.start) / 1000 / tween.seconds, 0, 1) : 1; // by the clock, so a slow computer skips pictures instead of taking longer
      moveTo(tween, t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2); if (t >= 1) tween = null;
    }
    const fading = sky.step(reduce ? 1 : 1 - Math.exp(-Math.max(dt, 0.016) * 9)), moving = animate && !reduce;
    if (moving) {
      clock += dt; sky.uniforms.uTime.value = clock; earth.uniforms.cloudShift.value = (clock * 0.0006) % 1;
      const pace = { airliner: 0.006, station: 0.028, satellite: 0.014, balloon: 0 }; for (const f of fliers) { f.at = f.home + clock * pace[f.kind]; if (f.kind === 'balloon') f.km = 31 + 2.5 * Math.sin(clock * 0.35 + f.home); }
    }
    const busy = !!tween || fading || moving || intro;
    sharpen(!busy); render();
    if (!busy) { running = false; last = 0; return; }
    requestAnimationFrame(loop);
  }
  function poke() { if (!running && sky && (inView || firstRenderMs === null) && !document.hidden) { running = true; last = 0; requestAnimationFrame(loop); } }

  sceneApi = {
    highlight() { sky.choose(current, hovered); sky.uniforms.uOrbit.value = current === 'thermosphere' ? 1 : 0; poke(); },
    frame(id) { if (!intro) go(frameFor(id), Math.abs(view.m - (earthOnly ? 0 : 1)) > 0.5 ? 1.6 : 0.9); else poke(); },
    zoom(factor) {
      if (intro) return;
      tween = null;
      const next = clamp(view.span * factor, earthOnly ? 0.9 : 0.24, earthOnly ? 6 : 4.2);
      if (!earthOnly) { const ground = EARTH_R - 0.06 * next; view.mid += (Math.max(ground + next * 0.4, view.mid) - view.mid) * 0.5 * (next > view.span ? 0 : 1); if (next > overviewSpan()) view.mid = Math.min(view.mid, EARTH_R + 0.545 - (next - overviewSpan()) * 0.62); }
      view.span = next; poke();
    },
    motion() { if (reduce && tween) { moveTo(tween, 1); tween = null; } poke(); },
    animate() { poke(); },
    drag(dx, dy) {
      if (intro) return;
      tween = null; const k = height / view.span;
      if (earthOnly) {
        const y = new THREE.Vector3(0, 1, 0), pitch = clamp(-dy / k / EARTH_R, -0.2, 0.2);
        view.turn.premultiply(about.setFromAxisAngle(y, -dx / k / EARTH_R));
        const lat = Math.asin(clamp(new THREE.Vector3(0, 0, 1).applyQuaternion(view.turn).y, -1, 1)); if (Math.abs(lat - pitch) < 1.2 || Math.abs(lat - pitch) < Math.abs(lat)) view.turn.multiply(about.setFromAxisAngle(new THREE.Vector3(1, 0, 0), pitch));
      } else {
        view.aim = Math.atan2(Math.sin(view.aim - dx / k / view.mid), Math.cos(view.aim - dx / k / view.mid));
        view.mid = clamp(view.mid + dy / k, EARTH_R - 0.05, EARTH_R + 1.3);
      }
      poke();
    },
    hit(x, y) {
      if (earthOnly || view.m < 0.97) return null;
      const rect = canvas.getBoundingClientRect(), k = height / view.span, px = (x - rect.left - width / 2) / k, py = (height / 2 - (y - rect.top)) / k + view.mid, r = Math.hypot(px, py);
      if (r < EARTH_R || r > radiusAt(10000)) return null;
      const km = kmAt(r), l = km < topAt(x - rect.left) ? LAYERS[0] : LAYERS.slice(1).find((q) => km <= q.km1);
      return l ? { id: l.id, km } : null;
    },
  };

  const pointers = new Map();
  let pinch = null, drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); canvas.setPointerCapture(e.pointerId); setHover(null);
    if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, moved: false };
    pinch = null;
  });
  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    if (!pointers.has(e.pointerId)) { if (e.pointerType !== 'touch') { const hit = sceneApi.hit(e.clientX, e.clientY); setHover(hit && hit.id, e.clientX - rect.left, e.clientY - rect.top, hit && hit.km); } return; }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size >= 2) {
      const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch && d > 0) sceneApi.zoom(pinch / d);
      pinch = d; if (drag) drag.moved = true; return;
    }
    if (!drag) return;
    if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 4) drag.moved = true;
    if (drag.moved) sceneApi.drag(e.clientX - drag.x, e.clientY - drag.y);
    drag.x = e.clientX; drag.y = e.clientY;
  });
  const end = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (e.type === 'pointerup' && pointers.size === 0 && drag && !drag.moved) { const hit = sceneApi.hit(e.clientX, e.clientY); if (hit) select(hit.id, { camera: true }); }
    if (pointers.size === 0) drag = null;
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') setHover(null); });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); sceneApi.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); running = false; fail('The 3D view stopped.'); });
  new ResizeObserver(() => { resize(); poke(); }).observe(globeEl);
  if ('IntersectionObserver' in window) new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; if (inView) poke(); }, { rootMargin: '80px' }).observe(globeEl);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) poke(); });
  resize(); view.span = wholeSpan(); before = performance.now();
  setMode(false, false);
  poke();
  window.__atmoStats = () => ({
    calls: stats.calls, triangles: stats.triangles, layer: current, reduce, earthOnly, animate, dayReady: earth.uniforms.hasMap.value === 1, cloudReady: earth.uniforms.hasCloud.value === 1, firstEarthMs, firstRenderMs, renderCount, running,
    sectionBoundaryCount: sky.mesh.visible ? heights.length : 0, orbitVisible: sky.uniforms.uOrbit.value > 0, leaderCount: leaders.classList.contains('is-ready') ? leaders.querySelectorAll('polyline:not(.is-out)').length : 0,
    pixelRatio: renderer.getPixelRatio(), width: canvas.width, height: canvas.height, stretch: view.m, aim: view.aim / DEG, span: view.span,
  });
}

function stars(n) {
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pos = [], col = [];
  for (let i = 0; i < n; i++) { const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z) * 40, b = 0.25 + 0.75 * rnd() ** 3; pos.push(r * Math.cos(a), z * 40, r * Math.sin(a)); col.push(b, b * 0.97, b * 0.92); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const points = new THREE.Points(g, new THREE.PointsMaterial({ vertexColors: true, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.8, depthWrite: false })); points.renderOrder = -2; return points;
}

/* ---------- controls ---------- */

function ignoreKey(el) {
  if (!el || !el.tagName) return false;
  const t = el.tagName;
  return t === 'A' || t === 'BUTTON' || t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || t === 'SUMMARY' || el.isContentEditable;
}
buildChips();
buildGraph();
buildShares();
$('earth-mode').addEventListener('click', () => { select(null, { camera: false }); setMode(true); });
$('cutaway-mode').addEventListener('click', () => { select(null, { camera: false }); setMode(false); });
$('animate-scene').addEventListener('click', () => {
  animate = !animate; const b = $('animate-scene'); b.setAttribute('aria-pressed', String(animate)); b.setAttribute('aria-label', animate ? 'Pause the motion' : 'Play the motion');
  if (animate && reduce) setMotion(false);
  if (sceneApi) sceneApi.animate();
});
$('next').addEventListener('click', () => step(1));
$('prev').addEventListener('click', () => step(-1));
$('zoom-in').addEventListener('click', () => sceneApi && sceneApi.zoom(0.8));
$('zoom-out').addEventListener('click', () => sceneApi && sceneApi.zoom(1.25));
$('reset').addEventListener('click', () => sceneApi && sceneApi.frame(current));
function setMotion(on) { reduce = on; $('motion').setAttribute('aria-pressed', String(on)); if (sceneApi) sceneApi.motion(); }
$('motion').addEventListener('click', () => { setMotion(!reduce); persistMotion(reduce); });
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => setMotion(motionPref()));
window.addEventListener('keydown', (e) => {
  if (ignoreKey(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); step(1); }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); step(-1); }
  else if (e.key === 'Escape') select(null, { camera: true });
  else if (e.key >= '1' && e.key <= String(ORDER.length)) select(ORDER[Number(e.key) - 1], { camera: true });
  else if ((e.key === '+' || e.key === '=') && sceneApi) sceneApi.zoom(0.8);
  else if ((e.key === '-' || e.key === '_') && sceneApi) sceneApi.zoom(1.25);
  else if ((e.key === 'r' || e.key === 'R') && sceneApi) sceneApi.frame(current);
});
window.addEventListener('hashchange', () => { const id = layerFromHash(); if (id !== current) select(id, { hash: false, camera: true }); });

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
