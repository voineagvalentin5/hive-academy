import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { pixelRatio, createClock } from '../lab-core/runtime.mjs';
import { mountEvidence } from '../lab-core/evidence.mjs';
import {
  FACTS,
  packingComparison,
  hexCluster,
  hexAxialToPixel,
  packingSites,
  formationProgress,
  waxPlasticity,
  leakageRisk,
  measuredMaraldiAngle,
  visualWallInset,
  backToBackOffset,
  honeyFillFraction,
  shearStrain,
  morphRadius,
  heatShade,
  EVIDENCE
} from './honeycomb-core.mjs';

const $ = (id) => document.getElementById(id);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = matchMedia('(max-width: 700px)').matches;
const pack = packingComparison(1);
const maraldi = measuredMaraldiAngle(1);

const state = {
  tab: 1,
  xray: false,
  cutaway: true,
  explode: true,
  playing: false,
  formT: 0,
  bioPlaying: false,
  bioT: 0.2,
  simPlaying: false,
  simElapsed: 0,
  temp: 34,
  thickness: 0.07,
  tilt: 12,
  packing: 'hexagon',
  load: 0.35,
  packLoad: 0.55
};

function setClock() {
  $('clock').textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
setClock();
setInterval(setClock, 30000);

function fillPacking() {
  $('tri-waste').textContent = `+${pack.triangle.extraPerimeterPct.toFixed(1)}% wall vs hexagon`;
  $('sq-waste').textContent = `+${pack.square.extraPerimeterPct.toFixed(1)}% wall vs hexagon`;
  const cards = $('pack-cards');
  const rows = [
    ['Equilateral triangle', pack.triangle],
    ['Square / cube', pack.square],
    ['Regular hexagon', pack.hexagon]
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

const canvas = $('scene');
const viewMain = $('view-main');
if (!$('leaders')) {
  const leaders = document.createElement('div');
  leaders.id = 'leaders';
  leaders.className = 'hc-leaders';
  leaders.innerHTML = '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"></svg>';
  viewMain.append(leaders);
}

let renderer, scene, camera, controls, webglOk = false;
let waxMat, honeyMat, xrayMat, edgeMat, heatMat;
let combRoot, formRoot, packRoot, simRoot, xrayGroup, explodeCell, honeyMeshes = [];
let honeyPlane, clipPlane;
let tween = null;
const anchors = {};
const RADIUS = 0.56;
const LENGTH = 1.72;
const DROP = maraldi.drop * RADIUS;

function hexPoint(radius, i, z) {
  const a = Math.PI / 6 + i * Math.PI / 3;
  return new THREE.Vector3(radius * Math.cos(a), radius * Math.sin(a), z);
}

function makeCellGeometry(radius, length, drop, inset) {
  const outer = radius;
  const inner = Math.max(radius - inset, radius * 0.78);
  const mouthO = [], mouthI = [], rimO = [], rimI = [];
  for (let i = 0; i < 6; i++) {
    const zRim = i % 2 === 0 ? 0 : -drop;
    mouthO.push(hexPoint(outer, i, length));
    mouthI.push(hexPoint(inner, i, length));
    rimO.push(hexPoint(outer, i, zRim));
    rimI.push(hexPoint(inner, i, zRim * (inner / outer)));
  }
  const apexO = new THREE.Vector3(0, 0, -2 * drop);
  const apexI = new THREE.Vector3(0, 0, -2 * drop * (inner / outer) + inset * 0.35);
  const positions = [];
  const pushTri = (a, b, c) => positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    pushTri(mouthO[i], rimO[i], mouthO[j]);
    pushTri(mouthO[j], rimO[i], rimO[j]);
    pushTri(mouthI[j], rimI[i], mouthI[i]);
    pushTri(rimI[j], rimI[i], mouthI[j]);
    pushTri(mouthO[i], mouthO[j], mouthI[i]);
    pushTri(mouthO[j], mouthI[j], mouthI[i]);
  }
  for (const i of [0, 2, 4]) {
    const prev = (i + 5) % 6, next = (i + 1) % 6;
    pushTri(rimO[prev], rimO[i], apexO);
    pushTri(rimO[i], rimO[next], apexO);
    pushTri(apexI, rimI[i], rimI[prev]);
    pushTri(apexI, rimI[next], rimI[i]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function makeHoneyGeometry(radius, length, drop) {
  const r = radius * 0.9;
  const geo = makeCellGeometry(r, length * 0.78, drop * 0.72, r * 0.08);
  return geo;
}

function makeTubeGeometry(sides, radius, length, morph, segs = 36) {
  const positions = [];
  const push = (x, y, z) => positions.push(x, y, z);
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const r0 = morphRadius(a0, sides, radius, morph);
    const r1 = morphRadius(a1, sides, radius, morph);
    const x0 = Math.cos(a0) * r0, y0 = Math.sin(a0) * r0;
    const x1 = Math.cos(a1) * r1, y1 = Math.sin(a1) * r1;
    push(x0, y0, 0); push(x1, y1, 0); push(x1, y1, length);
    push(x0, y0, 0); push(x1, y1, length); push(x0, y0, length);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function makeMaterials() {
  waxMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0a24a,
    roughness: 0.36,
    metalness: 0.04,
    transmission: mobile ? 0.08 : 0.22,
    thickness: 0.45,
    ior: 1.46,
    clearcoat: 0.42,
    clearcoatRoughness: 0.35,
    transparent: true,
    opacity: 0.96,
    side: THREE.DoubleSide
  });
  honeyMat = new THREE.MeshPhysicalMaterial({
    color: 0xf0b020,
    roughness: 0.08,
    metalness: 0,
    transmission: mobile ? 0.25 : 0.58,
    thickness: 0.9,
    ior: 1.49,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide
  });
  xrayMat = new THREE.MeshBasicMaterial({
    color: 0x8aeeff,
    wireframe: true,
    transparent: true,
    opacity: 0.9
  });
  edgeMat = new THREE.LineBasicMaterial({ color: 0xf3c56e, transparent: true, opacity: 0.8 });
  heatMat = waxMat.clone();
}

function addCell(parent, xrayParent, geo, x, y, z, rotX = 0, honey = false) {
  const mesh = new THREE.Mesh(geo, waxMat);
  mesh.position.set(x, y, z);
  mesh.rotation.x = rotX;
  parent.add(mesh);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 16), edgeMat);
  edges.position.copy(mesh.position);
  edges.rotation.copy(mesh.rotation);
  parent.add(edges);
  mesh.userData.edge = edges;
  if (xrayParent) {
    const wire = new THREE.Mesh(geo, xrayMat);
    wire.position.copy(mesh.position);
    wire.rotation.copy(mesh.rotation);
    xrayParent.add(wire);
  }
  if (honey) {
    const fill = new THREE.Mesh(makeHoneyGeometry(RADIUS, LENGTH, DROP), honeyMat);
    fill.position.copy(mesh.position);
    fill.rotation.copy(mesh.rotation);
    fill.userData.honey = true;
    parent.add(fill);
    honeyMeshes.push(fill);
  }
  return mesh;
}

function buildComb() {
  combRoot = new THREE.Group();
  xrayGroup = new THREE.Group();
  honeyMeshes = [];
  const inset = visualWallInset(FACTS.wallThicknessMm, RADIUS);
  const geo = makeCellGeometry(RADIUS, LENGTH, DROP, inset);
  const rings = mobile ? 1 : 2;
  const cells = hexCluster(rings);
  cells.forEach((cell, idx) => {
    const p = hexAxialToPixel(cell.q, cell.r, RADIUS);
    const cut = state.cutaway && cell.q > 0;
    const mesh = addCell(combRoot, xrayGroup, geo, p.x, p.y, 0, 0, idx % 3 === 0);
    mesh.userData.cut = cut;
    if (cut) mesh.visible = false;
  });
  const back = backToBackOffset(RADIUS);
  hexCluster(Math.max(1, rings - 0)).forEach((cell, idx) => {
    if (mobile && idx > 6) return;
    const p = hexAxialToPixel(cell.q, cell.r, RADIUS);
    addCell(combRoot, xrayGroup, geo, p.x + back.x, p.y + back.y, -LENGTH - 2 * DROP, Math.PI, false);
  });

  explodeCell = new THREE.Group();
  const ex = new THREE.Mesh(geo, waxMat);
  explodeCell.add(ex);
  explodeCell.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 16), edgeMat));
  explodeCell.add(new THREE.Mesh(geo, xrayMat));
  const honey = new THREE.Mesh(makeHoneyGeometry(RADIUS, LENGTH, DROP), honeyMat);
  explodeCell.add(honey);
  honeyMeshes.push(honey);
  explodeCell.position.set(3.2, -0.15, 0.35);
  explodeCell.rotation.set(0.35, 0.55, 0.1);
  combRoot.add(explodeCell);

  anchors.length = combRoot.children[0];
  anchors.wall = combRoot.children[0];
  anchors.tilt = combRoot;
  anchors.join = explodeCell;
  anchors.base = explodeCell;

  combRoot.rotation.x = THREE.MathUtils.degToRad(state.tilt);
  xrayGroup.rotation.copy(combRoot.rotation);
  scene.add(combRoot);
  scene.add(xrayGroup);
  xrayGroup.visible = false;
}

function buildFormCluster() {
  formRoot = new THREE.Group();
  scene.add(formRoot);
  formRoot.visible = false;
}

function rebuildForm(morph, temp) {
  while (formRoot.children.length) {
    const child = formRoot.children.pop();
    child.geometry?.dispose();
  }
  const shade = heatShade(temp);
  heatMat.color.setRGB(shade.r, shade.g, shade.b);
  heatMat.emissive = new THREE.Color(shade.r * 0.25, shade.g * 0.12, 0.02);
  heatMat.emissiveIntensity = 0.35 + shade.plastic * 0.5;
  hexCluster(mobile ? 1 : 2).forEach((cell) => {
    const p = hexAxialToPixel(cell.q, cell.r, RADIUS);
    const mesh = new THREE.Mesh(makeTubeGeometry(6, RADIUS * 0.92, LENGTH, morph), heatMat);
    mesh.position.set(p.x, p.y, 0);
    formRoot.add(mesh);
  });
  formRoot.rotation.x = THREE.MathUtils.degToRad(10);
}

function buildPack() {
  packRoot = new THREE.Group();
  scene.add(packRoot);
  packRoot.visible = false;
}

function rebuildPack() {
  while (packRoot.children.length) {
    const child = packRoot.children.pop();
    child.traverse?.((n) => n.geometry?.dispose());
    child.geometry?.dispose();
  }
  const modes = [
    { mode: 'triangle', sides: 3, x: -3.3 },
    { mode: 'square', sides: 4, x: 0 },
    { mode: 'hexagon', sides: 6, x: 3.3 }
  ];
  for (const item of modes) {
    const group = new THREE.Group();
    const strain = shearStrain(item.mode, state.packLoad, 0.07);
    packingSites(item.mode, 9, 0.42).slice(0, 9).forEach((site, i) => {
      const mesh = new THREE.Mesh(makeTubeGeometry(item.sides, 0.4, 1.15, 1, item.sides === 6 ? 36 : 24), waxMat);
      mesh.position.set(site.x * 0.9, site.y * 0.9, 0);
      mesh.rotation.z = strain * (i % 2 === 0 ? 1 : -0.6);
      mesh.position.x += strain * 0.8;
      group.add(mesh);
    });
    group.position.x = item.x;
    packRoot.add(group);
  }
  packRoot.rotation.x = 0.35;
}

function buildSim() {
  simRoot = new THREE.Group();
  scene.add(simRoot);
  simRoot.visible = false;
}

function rebuildSim(morph) {
  while (simRoot.children.length) {
    const child = simRoot.children.pop();
    child.geometry?.dispose();
  }
  const sides = state.packing === 'square' ? 4 : state.packing === 'triangle' ? 3 : 6;
  const strain = shearStrain(state.packing, state.load, state.thickness);
  const shade = heatShade(state.temp);
  heatMat.color.setRGB(shade.r, shade.g, shade.b);
  packingSites(state.packing, 12, RADIUS * 0.85).slice(0, 12).forEach((site, i) => {
    const mesh = new THREE.Mesh(makeTubeGeometry(sides, RADIUS * 0.8, LENGTH, morph, 32), heatMat);
    mesh.position.set(site.x, site.y + strain * (i % 2 ? 0.2 : -0.1), 0);
    mesh.rotation.z = strain * 0.8;
    simRoot.add(mesh);
    if (i % 2 === 0) {
      const honey = new THREE.Mesh(makeTubeGeometry(sides, RADIUS * 0.62, LENGTH * honeyFillFraction(state.tilt), 1, 24), honeyMat);
      honey.position.copy(mesh.position);
      honey.rotation.copy(mesh.rotation);
      honey.userData.honey = true;
      simRoot.add(honey);
    }
  });
  simRoot.rotation.x = THREE.MathUtils.degToRad(state.tilt);
}

function buildScene() {
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, alpha: true });
  } catch (err) {
    $('boot').textContent = 'WebGL is unavailable. Use the text lesson below.';
    return;
  }
  webglOk = true;
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(pixelRatio(window.devicePixelRatio || 1, { cap: mobile ? 1.15 : 1.5 }));
  renderer.localClippingEnabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = !reduceMotion;
  controls.minDistance = 2.8;
  controls.maxDistance = 22;
  scene.add(new THREE.HemisphereLight(0xffe6b0, 0x102033, 0.7));
  const key = new THREE.DirectionalLight(0xffe1a8, 1.25);
  key.position.set(4, 6, 8);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x7ee7ff, 0.45);
  rim.position.set(-6, 2, -3);
  scene.add(rim);
  const fill = new THREE.PointLight(0xffc978, 0.55, 18);
  fill.position.set(0, -2, 3);
  scene.add(fill);

  honeyPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.15);
  makeMaterials();
  honeyMat.clippingPlanes = [honeyPlane];
  buildComb();
  buildFormCluster();
  buildPack();
  buildSim();
  rebuildForm(0.25, 34);
  rebuildPack();
  rebuildSim(0.2);
  cameraHome(true);
  applyTilt();
  $('boot').hidden = true;
  resize();
  window.__honeycombStats = () => ({
    triangles: renderer.info.render.triangles,
    calls: renderer.info.render.calls,
    xray: state.xray,
    tab: state.tab,
    webgl: webglOk,
    tilt: state.tilt
  });
}

function resize() {
  if (!renderer) return;
  const w = canvas.clientWidth || 640;
  const h = canvas.clientHeight || 420;
  renderer.setSize(w, h, false);
  camera.aspect = w / Math.max(h, 1);
  camera.updateProjectionMatrix();
}

function setXray(on) {
  state.xray = on;
  if (xrayGroup) xrayGroup.visible = on && (state.tab === 1 || state.tab === 4);
  if (waxMat) {
    waxMat.opacity = on ? 0.34 : 0.96;
    waxMat.transmission = on ? 0.55 : (mobile ? 0.08 : 0.22);
  }
  $('toggle-xray')?.setAttribute('aria-pressed', String(on));
  $('base-xray')?.setAttribute('aria-pressed', String(on));
}

function setCutaway(on) {
  state.cutaway = on;
  if (!combRoot) return;
  combRoot.children.forEach((child) => {
    if (child.userData && 'cut' in child.userData) {
      child.visible = !(on && child.userData.cut);
      if (child.userData.edge) child.userData.edge.visible = child.visible;
    }
  });
  $('toggle-cutaway')?.setAttribute('aria-pressed', String(on));
}

function setExplode(on) {
  state.explode = on;
  if (explodeCell) explodeCell.visible = on;
  $('toggle-explode')?.setAttribute('aria-pressed', String(on));
  $('base-explode')?.setAttribute('aria-pressed', String(on));
}

function applyTilt() {
  const rad = THREE.MathUtils.degToRad(state.tilt);
  if (combRoot) combRoot.rotation.x = rad;
  if (xrayGroup) xrayGroup.rotation.x = rad;
  if (simRoot) simRoot.rotation.x = rad;
  const fill = honeyFillFraction(state.tilt);
  if (honeyPlane) honeyPlane.constant = -0.35 + (1 - fill) * 0.8;
}

function cameraHome(immediate = false) {
  tweenTo(new THREE.Vector3(1.3, 2.0, 10.4), new THREE.Vector3(0.45, 0.15, 0.05), immediate);
}

function cameraBase(immediate = false) {
  tweenTo(new THREE.Vector3(1.8, -2.6, -8.6), new THREE.Vector3(0.15, 0.0, -0.55), immediate);
}

function cameraPack() {
  tweenTo(new THREE.Vector3(0, 1.5, 9.0), new THREE.Vector3(0, 0, 0.2));
}

function cameraForm() {
  tweenTo(new THREE.Vector3(0.2, 1.4, 11.0), new THREE.Vector3(0, -0.15, 0.35));
}

function tweenTo(pos, target, immediate = false) {
  if (!camera || !controls) return;
  if (immediate || reduceMotion) {
    camera.position.copy(pos);
    controls.target.copy(target);
    controls.update();
    tween = null;
    return;
  }
  tween = {
    t0: performance.now(),
    ms: 700,
    fromP: camera.position.clone(),
    toP: pos.clone(),
    fromT: controls.target.clone(),
    toT: target.clone()
  };
}

function stepTween() {
  if (!tween) return;
  const u = Math.min(1, (performance.now() - tween.t0) / tween.ms);
  const e = u * u * (3 - 2 * u);
  camera.position.lerpVectors(tween.fromP, tween.toP, e);
  controls.target.lerpVectors(tween.fromT, tween.toT, e);
  if (u >= 1) tween = null;
}

function updateReadout() {
  if (!camera) return;
  const sph = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  $('orbit-readout').textContent = `ROTATION: ${THREE.MathUtils.radToDeg(sph.theta).toFixed(0)}° | TILT: ${THREE.MathUtils.radToDeg(Math.PI / 2 - sph.phi).toFixed(0)}°`;
}

function projectCallouts() {
  if (!camera || state.tab !== 1 || !$('leaders')) {
    const svg = $('leaders')?.querySelector('svg');
    if (svg) svg.innerHTML = '';
    return;
  }
  const svg = $('leaders').querySelector('svg');
  const w = canvas.clientWidth, h = canvas.clientHeight;
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const pts = [
    [anchors.length, $('callouts').querySelector('.hc-callout--len')],
    [anchors.wall, $('callouts').querySelector('.hc-callout--wall')],
    [anchors.join, $('callouts').querySelector('.hc-callout--join')],
    [anchors.base, $('callouts').querySelector('.hc-callout--base')]
  ];
  const lines = [];
  for (const [obj, el] of pts) {
    if (!obj || !el) continue;
    const v = new THREE.Vector3();
    obj.getWorldPosition(v);
    v.project(camera);
    const x = (v.x * 0.5 + 0.5) * w;
    const y = (-v.y * 0.5 + 0.5) * h;
    const box = el.getBoundingClientRect();
    const host = canvas.getBoundingClientRect();
    const lx = box.left - host.left + box.width * 0.5;
    const ly = box.top - host.top + box.height * 0.5;
    lines.push(`<line x1="${lx}" y1="${ly}" x2="${x}" y2="${y}" stroke="#7ee7ff" stroke-width="1.2" />`);
  }
  svg.innerHTML = lines.join('');
}

function placeView(tab) {
  const hosts = { 1: $('panel-1').querySelector('.hc-panel'), 2: $('host-2'), 3: $('host-3'), 4: $('panel-4').querySelector('.hc-panel'), 5: $('host-5') };
  if (tab === 1) {
    hosts[1].querySelector('h2').after(viewMain);
    $('callouts').hidden = false;
    cameraHome();
  } else if (tab === 4) {
    hosts[4].querySelector('h2').after(viewMain);
    $('callouts').hidden = true;
    cameraBase();
  } else if (hosts[tab]) {
    hosts[tab].append(viewMain);
    $('callouts').hidden = true;
    if (tab === 2) cameraForm();
    if (tab === 3) cameraPack();
    if (tab === 5) cameraForm();
  }
  viewMain.classList.toggle('is-aux', tab !== 1);
  if (combRoot) combRoot.visible = tab === 1 || tab === 4;
  if (xrayGroup) xrayGroup.visible = state.xray && (tab === 1 || tab === 4);
  if (formRoot) formRoot.visible = tab === 2;
  if (packRoot) packRoot.visible = tab === 3;
  if (simRoot) simRoot.visible = tab === 5;
  resize();
}

function showTab(n) {
  state.tab = n;
  for (let i = 1; i <= 5; i++) {
    $(`tab-${i}`).setAttribute('aria-selected', String(i === n));
    $(`panel-${i}`).hidden = i !== n;
    $(`panel-${i}`).classList.toggle('is-on', i === n);
  }
  placeView(n);
  if (n === 3) $('proof').classList.remove('is-on');
}

function openProof() {
  showTab(3);
  $('proof').classList.add('is-on');
  $('proof').focus();
}

document.querySelectorAll('.hc-tab').forEach((btn) => btn.addEventListener('click', () => showTab(Number(btn.dataset.tab))));
$('play-form').addEventListener('click', () => {
  state.playing = !state.playing;
  state.formT = 0;
  $('play-form').setAttribute('aria-pressed', String(state.playing));
  $('play-form').textContent = state.playing ? 'Pause Formation Simulation' : 'Play Formation Simulation';
});
$('zoom-base').addEventListener('click', () => cameraBase());
$('toggle-xray').addEventListener('click', () => setXray(!state.xray));
$('toggle-cutaway').addEventListener('click', () => setCutaway(!state.cutaway));
$('toggle-explode').addEventListener('click', () => setExplode(!state.explode));
$('reset-view').addEventListener('click', () => cameraHome());
$('open-proof').addEventListener('click', openProof);
$('open-proof-2').addEventListener('click', openProof);
$('base-xray').addEventListener('click', () => setXray(!state.xray));
$('base-explode').addEventListener('click', () => setExplode(!state.explode));
$('base-flip').addEventListener('click', () => {
  if (combRoot) combRoot.rotation.y += Math.PI;
  if (xrayGroup) xrayGroup.rotation.y = combRoot.rotation.y;
});
$('bio-play').addEventListener('click', () => {
  state.bioPlaying = !state.bioPlaying;
  $('bio-play').textContent = state.bioPlaying ? 'Pause formation' : 'Play formation';
});
$('bio-temp').addEventListener('input', (e) => {
  $('bio-temp-out').textContent = `${e.target.value}°C`;
  if (!state.bioPlaying) state.bioT = waxPlasticity(Number(e.target.value)) * 0.35;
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
  applyTilt();
  updateLeak();
});
$('sim-load').addEventListener('input', (e) => {
  state.load = Number(e.target.value);
  $('sim-load-out').textContent = state.load.toFixed(2);
});
$('pack-load').addEventListener('input', (e) => {
  state.packLoad = Number(e.target.value);
  $('pack-load-out').textContent = state.packLoad.toFixed(2);
  rebuildPack();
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
    ? `low at ${state.tilt}° upward tilt — honey stays behind a level meniscus`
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
    showTab(e.key === 'ArrowRight' ? Math.min(5, state.tab + 1) : Math.max(1, state.tab - 1));
    e.preventDefault();
  } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) && camera) {
    const step = 0.12;
    const sph = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    if (e.key === 'ArrowLeft') sph.theta -= step;
    if (e.key === 'ArrowRight') sph.theta += step;
    if (e.key === 'ArrowUp') sph.phi = Math.max(0.15, sph.phi - step);
    if (e.key === 'ArrowDown') sph.phi = Math.min(Math.PI - 0.15, sph.phi + step);
    camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(sph));
    controls.update();
    e.preventDefault();
  }
});

function drawMini() {
  const c = $('insight-mini');
  if (!c) return;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#08111c';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#f0c878';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = Math.PI / 6 + k * Math.PI / 3;
      const x = 28 + i * 32 + Math.cos(a) * 14;
      const y = 46 + Math.sin(a) * 14;
      k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }
}

buildScene();
drawMini();
setCutaway(true);
setExplode(true);

let lastForm = -1, lastSim = -1, lastBio = -1;
const clock = createClock({
  minInterval: 0.03,
  maxStep: 0.08,
  enabled: () => true,
  step: (dt) => {
    if (state.playing) {
      state.formT = Math.min(1, state.formT + dt * 0.28);
      if (combRoot) combRoot.scale.setScalar(0.9 + 0.1 * state.formT);
    } else if (combRoot && Math.abs(combRoot.scale.x - 1) > 0.001) combRoot.scale.setScalar(1);

    if (state.tab === 2) {
      if (state.bioPlaying) state.bioT = Math.min(1, state.bioT + dt * waxPlasticity(Number($('bio-temp').value)) * 0.4);
      else state.bioT = waxPlasticity(Number($('bio-temp').value)) * 0.35;
      if (Math.abs(state.bioT - lastBio) > 0.02) {
        rebuildForm(state.bioT, Number($('bio-temp').value));
        lastBio = state.bioT;
      }
    }
    if (state.tab === 5) {
      if (state.simPlaying) state.simElapsed += dt;
      const t = formationProgress({
        tempC: state.temp,
        thicknessMm: state.thickness,
        packing: state.packing,
        elapsed: state.simElapsed,
        playing: state.simPlaying || state.simElapsed > 0
      });
      const simKey = `${t.toFixed(3)}|${state.packing}|${state.temp}|${state.thickness}|${state.tilt}|${state.load}`;
      if (simKey !== lastSim) {
        rebuildSim(t);
        lastSim = simKey;
      }
      const plastic = waxPlasticity(state.temp);
      $('sim-status').textContent = `Relaxation ${(t * 100).toFixed(0)}% · wax plasticity ${(plastic * 100).toFixed(0)}% · packing ${state.packing} · tilt ${state.tilt}°. Teaching interpolation, not a wax-flow solver. Honey meniscus stays level with gravity.`;
    }
    if (state.playing && Math.abs(state.formT - lastForm) > 0.05) lastForm = state.formT;

    stepTween();
    if (controls) {
      controls.update();
      updateReadout();
    }
    if (renderer) renderer.render(scene, camera);
    projectCallouts();
  }
});
clock.sync();
document.addEventListener('visibilitychange', () => clock.sync());
window.addEventListener('resize', resize);

canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  $('boot').hidden = false;
  $('boot').textContent = 'The 3D view lost its graphics context. Reload the page, or use the text lesson.';
});
