import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { pixelRatio, createClock } from '../lab-core/runtime.mjs';
import { mountEvidence } from '../lab-core/evidence.mjs';
import {
  FACTS,
  packingComparison,
  hexCluster,
  hexAxialToPixel,
  hexVertices,
  circlePoints,
  mixPolygons,
  packingSites,
  formationProgress,
  waxPlasticity,
  leakageRisk,
  measuredMaraldiAngle,
  rhombicBaseVertices,
  EVIDENCE
} from './honeycomb-core.mjs';

const $ = (id) => document.getElementById(id);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pack = packingComparison(1);
const maraldi = measuredMaraldiAngle(1);

const state = {
  tab: 1,
  xray: false,
  explode: true,
  playing: false,
  formT: 0,
  bioPlaying: false,
  bioT: 0,
  simPlaying: false,
  simElapsed: 0,
  temp: 34,
  thickness: 0.07,
  tilt: 12,
  packing: 'hexagon',
  yaw: 0.55,
  pitch: 0.42
};

function setClock() {
  const now = new Date();
  $('clock').textContent = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
setClock();
setInterval(setClock, 30000);

function fillPacking() {
  $('tri-waste').textContent = `+${pack.triangle.extraPerimeterPct.toFixed(1)}% wall vs hexagon`;
  $('sq-waste').textContent = `+${pack.square.extraPerimeterPct.toFixed(1)}% wall vs hexagon`;
  const cards = $('pack-cards');
  const rows = [
    ['Equilateral triangle', pack.triangle, '#e0b15a'],
    ['Square / cube', pack.square, '#e0b15a'],
    ['Regular hexagon', pack.hexagon, '#7ee7ff']
  ];
  cards.replaceChildren();
  const tbody = $('pack-table').querySelector('tbody');
  tbody.replaceChildren();
  for (const [name, row] of rows) {
    const card = document.createElement('article');
    card.className = 'hc-shape';
    card.innerHTML = `<strong>${name}</strong><span>Perimeter ${row.perimeter.toFixed(3)}</span><span>${row.id === 'hexagon' ? '100% of the proven planar optimum' : `+${row.extraPerimeterPct.toFixed(1)}% wall vs hexagon`}</span><span>${row.note}</span>`;
    cards.append(card);
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${name}</td><td>${row.perimeter.toFixed(4)}</td><td>${row.id === 'hexagon' ? '0%' : `+${row.extraPerimeterPct.toFixed(1)}%`}</td><td>${row.jointsDeg}°</td>`;
    tbody.append(tr);
  }
  $('model-angle').textContent = `${maraldi.angleDeg.toFixed(2)}° (Maraldi ${FACTS.maraldiLabel})`;
}
fillPacking();
mountEvidence($('evidence'), EVIDENCE);

function hexShape(radius, z) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + i * Math.PI / 3;
    pts.push(new THREE.Vector3(radius * Math.cos(a), radius * Math.sin(a), z));
  }
  return pts;
}

function makeCellGeometry(radius, length, drop, inset = 0) {
  const r = radius - inset;
  const mouth = hexShape(r, length);
  const rim = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + i * Math.PI / 3;
    rim.push(new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), i % 2 === 0 ? 0 : -drop));
  }
  const apex = new THREE.Vector3(0, 0, -2 * drop);
  const positions = [];
  const pushTri = (a, b, c) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    pushTri(mouth[i], rim[i], mouth[j]);
    pushTri(mouth[j], rim[i], rim[j]);
  }
  for (const i of [0, 2, 4]) {
    const prev = (i + 5) % 6;
    const next = (i + 1) % 6;
    pushTri(rim[prev], rim[i], apex);
    pushTri(rim[i], rim[next], apex);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function makeHoneyGeometry(radius, length, drop) {
  return makeCellGeometry(radius * 0.78, length * 0.72, drop * 0.7, 0);
}

const canvas = $('scene');
const viewMain = $('view-main');
let renderer, scene, camera, controls, comb, xrayGroup, explodeCell, waxMat, honeyMat, xrayMat;
let webglOk = false;

function buildScene() {
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch (err) {
    $('boot').textContent = 'WebGL is unavailable. Use the text lesson below.';
    return;
  }
  webglOk = true;
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(pixelRatio(window.devicePixelRatio || 1, { cap: 1.5 }));
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
  camera.position.set(1.6, -3.4, 9.6);
  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = !reduceMotion;
  controls.minDistance = 3.2;
  controls.maxDistance = 20;
  controls.target.set(0.9, -0.15, 0.4);
  scene.add(new THREE.AmbientLight(0xb9c7d6, 0.55));
  const key = new THREE.DirectionalLight(0xffe1a8, 1.15);
  key.position.set(4, -6, 8);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x7ee7ff, 0.35);
  rim.position.set(-6, 4, 2);
  scene.add(rim);

  waxMat = new THREE.MeshStandardMaterial({
    color: 0xd79a3c,
    roughness: 0.42,
    metalness: 0.12,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.96
  });
  honeyMat = new THREE.MeshStandardMaterial({
    color: 0xf0b429,
    roughness: 0.22,
    metalness: 0.05,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide
  });
  xrayMat = new THREE.MeshBasicMaterial({
    color: 0x7ee7ff,
    wireframe: true,
    transparent: true,
    opacity: 0.85
  });

  comb = new THREE.Group();
  xrayGroup = new THREE.Group();
  const radius = 0.58;
  const length = 1.85;
  const drop = maraldi.drop * radius;
  const cells = hexCluster(2);
  const edgeMat = new THREE.LineBasicMaterial({ color: 0xf0c878, transparent: true, opacity: 0.85 });
  cells.forEach((cell, idx) => {
    const p = hexAxialToPixel(cell.q, cell.r, radius);
    const geo = makeCellGeometry(radius * 0.98, length, drop);
    const mesh = new THREE.Mesh(geo, waxMat);
    mesh.position.set(p.x, p.y, 0);
    mesh.userData.cut = idx > 14;
    if (mesh.userData.cut) mesh.visible = false;
    comb.add(mesh);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 18), edgeMat);
    edges.position.copy(mesh.position);
    edges.visible = mesh.visible;
    comb.add(edges);
    const wire = new THREE.Mesh(geo, xrayMat);
    wire.position.copy(mesh.position);
    xrayGroup.add(wire);
    if (idx % 4 === 0) {
      const honey = new THREE.Mesh(makeHoneyGeometry(radius, length, drop), honeyMat);
      honey.position.set(p.x, p.y, 0.12);
      comb.add(honey);
    }
  });
  hexCluster(1).forEach((cell) => {
    const p = hexAxialToPixel(cell.q, cell.r, radius);
    const back = new THREE.Mesh(makeCellGeometry(radius * 0.98, length, drop), waxMat);
    back.position.set(p.x + radius * 0.86, p.y + radius * 1.5, -length - 2 * drop);
    back.rotation.x = Math.PI;
    comb.add(back);
  });

  explodeCell = new THREE.Group();
  const exGeo = makeCellGeometry(radius * 0.98, length, drop);
  const ex = new THREE.Mesh(exGeo, waxMat.clone());
  explodeCell.add(ex);
  explodeCell.add(new THREE.LineSegments(new THREE.EdgesGeometry(exGeo, 18), edgeMat));
  const exWire = new THREE.Mesh(exGeo, xrayMat);
  explodeCell.add(exWire);
  explodeCell.position.set(3.35, 0.15, 0.55);
  explodeCell.rotation.set(0.55, 0.7, 0.15);
  comb.add(explodeCell);

  comb.rotation.x = THREE.MathUtils.degToRad(10);
  scene.add(comb);
  scene.add(xrayGroup);
  xrayGroup.visible = false;
  xrayGroup.rotation.copy(comb.rotation);

  $('boot').hidden = true;
  resize();
  window.__honeycombStats = () => ({
    triangles: renderer.info.render.triangles,
    calls: renderer.info.render.calls,
    xray: state.xray,
    tab: state.tab,
    webgl: webglOk
  });
}

function resize() {
  if (!renderer) return;
  const w = canvas.clientWidth || 640;
  const h = canvas.clientHeight || 420;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

function setXray(on) {
  state.xray = on;
  if (xrayGroup) xrayGroup.visible = on;
  if (waxMat) waxMat.opacity = on ? 0.38 : 0.96;
  $('toggle-xray').setAttribute('aria-pressed', String(on));
  $('base-xray')?.setAttribute('aria-pressed', String(on));
}

function setExplode(on) {
  state.explode = on;
  if (explodeCell) explodeCell.visible = on;
  $('base-explode')?.setAttribute('aria-pressed', String(on));
}

function cameraHome() {
  if (!camera || !controls) return;
  camera.position.set(1.6, -3.4, 9.6);
  controls.target.set(0.9, -0.15, 0.4);
  controls.update();
}

function cameraBase() {
  if (!camera || !controls) return;
  camera.position.set(1.4, -2.8, -4.8);
  controls.target.set(0.25, 0.05, -0.85);
  controls.update();
}

function updateReadout() {
  if (!camera) return;
  const sph = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  const yaw = THREE.MathUtils.radToDeg(sph.theta);
  const tilt = THREE.MathUtils.radToDeg(Math.PI / 2 - sph.phi);
  $('orbit-readout').textContent = `ROTATION: ${yaw.toFixed(0)}° | TILT: ${tilt.toFixed(0)}°`;
}

function placeView(tab) {
  if (tab === 4) {
    const host = $('panel-4').querySelector('.hc-panel');
    host.querySelector('h2').after(viewMain);
    $('callouts').hidden = true;
    cameraBase();
  } else if (tab === 1) {
    $('panel-1').querySelector('.hc-panel').querySelector('h2').after(viewMain);
    $('callouts').hidden = false;
    cameraHome();
  }
  resize();
}

function showTab(n) {
  state.tab = n;
  for (let i = 1; i <= 5; i++) {
    const tab = $(`tab-${i}`);
    const panel = $(`panel-${i}`);
    const on = i === n;
    tab.setAttribute('aria-selected', String(on));
    panel.hidden = !on;
    panel.classList.toggle('is-on', on);
  }
  if (n === 1 || n === 4) placeView(n);
  if (n === 3) $('proof').classList.remove('is-on');
}

function openProof() {
  showTab(3);
  const proof = $('proof');
  proof.classList.add('is-on');
  proof.focus();
}

document.querySelectorAll('.hc-tab').forEach((btn) => {
  btn.addEventListener('click', () => showTab(Number(btn.dataset.tab)));
});
$('play-form').addEventListener('click', () => {
  state.playing = !state.playing;
  state.formT = 0;
  $('play-form').setAttribute('aria-pressed', String(state.playing));
  $('play-form').textContent = state.playing ? 'Pause Formation Simulation' : 'Play Formation Simulation';
});
$('zoom-base').addEventListener('click', cameraBase);
$('toggle-xray').addEventListener('click', () => setXray(!state.xray));
$('reset-view').addEventListener('click', cameraHome);
$('open-proof').addEventListener('click', openProof);
$('open-proof-2').addEventListener('click', openProof);
$('base-xray').addEventListener('click', () => setXray(!state.xray));
$('base-explode').addEventListener('click', () => setExplode(!state.explode));
$('base-flip').addEventListener('click', () => {
  if (comb) comb.rotation.y += Math.PI;
  if (xrayGroup) xrayGroup.rotation.y = comb.rotation.y;
});
$('bio-play').addEventListener('click', () => {
  state.bioPlaying = !state.bioPlaying;
  $('bio-play').textContent = state.bioPlaying ? 'Pause formation' : 'Play formation';
});
$('bio-temp').addEventListener('input', (e) => {
  $('bio-temp-out').textContent = `${e.target.value}°C`;
});
$('sim-temp').addEventListener('input', (e) => {
  state.temp = Number(e.target.value);
  $('sim-temp-out').textContent = `${state.temp}°C`;
});
$('sim-thick').addEventListener('input', (e) => {
  state.thickness = Number(e.target.value);
  $('sim-thick-out').textContent = `${state.thickness.toFixed(2)} mm`;
});
$('sim-tilt').addEventListener('input', (e) => {
  state.tilt = Number(e.target.value);
  $('sim-tilt-out').textContent = `${state.tilt}°`;
  updateLeak();
});
document.querySelectorAll('[data-pack]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.packing = btn.dataset.pack;
    document.querySelectorAll('[data-pack]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
  });
});
$('sim-play').addEventListener('click', () => {
  state.simPlaying = !state.simPlaying;
  $('sim-play').textContent = state.simPlaying ? 'Pause relaxation' : 'Play relaxation';
});
$('sim-reset').addEventListener('click', () => {
  state.simElapsed = 0;
  state.simPlaying = false;
  $('sim-play').textContent = 'Play relaxation';
});

function updateLeak() {
  const risk = leakageRisk(state.tilt);
  $('leak-readout').textContent = risk < 0.4
    ? `low at ${state.tilt}° upward tilt`
    : `higher at ${state.tilt}° — honey is more likely to run toward the opening`;
}
updateLeak();

window.addEventListener('keydown', (e) => {
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return;
  if (e.key >= '1' && e.key <= '5') {
    showTab(Number(e.key));
    e.preventDefault();
  } else if (e.key === 'Enter' && tag !== 'BUTTON' && tag !== 'SUMMARY' && tag !== 'A') {
    setXray(!state.xray);
    e.preventDefault();
  } else if (e.key === 'm' || e.key === 'M') {
    openProof();
    e.preventDefault();
  } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.altKey) {
    const next = e.key === 'ArrowRight' ? Math.min(5, state.tab + 1) : Math.max(1, state.tab - 1);
    showTab(next);
    e.preventDefault();
  } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) && (state.tab === 1 || state.tab === 4) && camera) {
    const step = 0.12;
    const offset = camera.position.clone().sub(controls.target);
    const sph = new THREE.Spherical().setFromVector3(offset);
    if (e.key === 'ArrowLeft') sph.theta -= step;
    if (e.key === 'ArrowRight') sph.theta += step;
    if (e.key === 'ArrowUp') sph.phi = Math.max(0.15, sph.phi - step);
    if (e.key === 'ArrowDown') sph.phi = Math.min(Math.PI - 0.15, sph.phi + step);
    camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(sph));
    controls.update();
    e.preventDefault();
  }
});

function drawPoly(ctx, pts, stroke, fill, width) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
}

function drawLattice(canvasEl, t, packing, thickness) {
  const ctx = canvasEl.getContext('2d');
  const w = canvasEl.width, h = canvasEl.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#08111c';
  ctx.fillRect(0, 0, w, h);
  const size = packing === 'hexagon' ? 28 : 26;
  const sites = packingSites(packing, 19, size);
  const cx = w / 2, cy = h / 2;
  for (const site of sites) {
    const x = cx + site.x, y = cy + site.y;
    let target;
    if (packing === 'square') {
      target = [[x - size, y - size], [x + size, y - size], [x + size, y + size], [x - size, y + size]];
    } else if (packing === 'triangle') {
      target = site.flip
        ? [[x, y - size], [x + size, y + size * 0.7], [x - size, y + size * 0.7]]
        : [[x, y + size], [x + size, y - size * 0.7], [x - size, y - size * 0.7]];
    } else {
      target = hexVertices(x, y, size);
    }
    const circ = circlePoints(x, y, size * 0.92, target.length, packing === 'hexagon' ? Math.PI / 6 : -Math.PI / 2);
    const pts = mixPolygons(circ, target, t);
    drawPoly(ctx, pts, '#f0c878', 'rgba(212,146,58,0.28)', 1.2 + thickness * 10);
  }
}

function drawMini() {
  const c = $('insight-mini');
  drawLattice(c, 0.85, 'hexagon', 0.07);
}

function drawBio() {
  const temp = Number($('bio-temp').value);
  const t = state.bioPlaying ? state.bioT : waxPlasticity(temp) * 0.25;
  drawLattice($('bio-canvas'), t, 'hexagon', 0.07);
}

function drawSim() {
  const t = formationProgress({
    tempC: state.temp,
    thicknessMm: state.thickness,
    packing: state.packing,
    elapsed: state.simElapsed,
    playing: state.simPlaying || state.simElapsed > 0
  });
  drawLattice($('sim-canvas'), t, state.packing, state.thickness);
  const plastic = waxPlasticity(state.temp);
  $('sim-status').textContent = `Relaxation ${(t * 100).toFixed(0)}% · wax plasticity ${(plastic * 100).toFixed(0)}% · packing ${state.packing} · tilt ${state.tilt}°. Teaching interpolation, not a wax-flow solver.`;
}

buildScene();
drawMini();
drawBio();
drawSim();

const clock = createClock({
  minInterval: 0.03,
  maxStep: 0.08,
  enabled: () => true,
  step: (dt) => {
    if (state.playing) {
      state.formT = Math.min(1, state.formT + dt * 0.35);
      if (comb) comb.scale.setScalar(0.88 + 0.12 * state.formT);
    } else if (comb && comb.scale.x !== 1) {
      comb.scale.setScalar(1);
    }
    if (state.bioPlaying) state.bioT = Math.min(1, state.bioT + dt * waxPlasticity(Number($('bio-temp').value)) * 0.45);
    if (state.simPlaying) state.simElapsed += dt;
    if (controls) {
      controls.update();
      updateReadout();
    }
    if (renderer && (state.tab === 1 || state.tab === 4)) renderer.render(scene, camera);
    if (state.tab === 2) drawBio();
    if (state.tab === 5) drawSim();
    if (state.tab === 1) drawMini();
  }
});
clock.sync();
document.addEventListener('visibilitychange', () => clock.sync());
window.addEventListener('resize', resize);

if (reduceMotion) {
  state.playing = false;
  state.bioPlaying = false;
}

canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  $('boot').hidden = false;
  $('boot').textContent = 'The 3D view lost its graphics context. Reload the page, or use the text lesson.';
});
