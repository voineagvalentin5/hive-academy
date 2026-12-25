import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { pixelRatio } from '../lab-core/runtime.mjs';
import { mountEvidence } from '../lab-core/evidence.mjs';
import {
  FACTS,
  PRESETS,
  EVIDENCE,
  modeTable,
  presetById,
  presetFrequency,
  nearestNote,
  buildPotentialGrid,
  makeCloud,
  stepGrains,
  resonanceWeight
} from './sand-core.mjs';

const $ = (id) => document.getElementById(id);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = matchMedia('(max-width: 700px)').matches;
const grainMax = mobile ? 28000 : (reduceMotion ? 28000 : 52000);
let grainCount = mobile ? 20000 : (reduceMotion ? 22000 : 40000);
// Degree-10 dodecahedral nodes are finer than the cube, so the sample stays dense.
const gridSize = mobile ? 44 : 52;
const GLASS_RADIUS = 1.035;

const state = {
  preset: 'cloud',
  freq: presetFrequency('cube'),
  playing: false,
  muted: false,
  gravity: false,
  overlay: false,
  oneSpeaker: false,
  speed: 1,
  speakerYaw: 20,
  speakerPitch: 18,
  autoplay: false,
  autoT: 0,
  time: 0,
  loosen: 0
};

const table = modeTable();
fillTable();
mountEvidence($('evidence'), EVIDENCE);
buildPresets();
buildPiano();

function fillTable() {
  const body = $('mode-table').querySelector('tbody');
  for (const row of table) {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${row.name}</td><td>l=${row.l}, n=${row.n}</td><td>${row.degeneracy}</td><td>${row.freqHz.toFixed(2)} Hz</td><td>${row.note} (${row.cents >= 0 ? '+' : ''}${row.cents.toFixed(0)} cents)</td>`;
    body.append(tr);
  }
}

function buildPresets() {
  const host = $('presets');
  for (const p of PRESETS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ss-chip';
    b.dataset.preset = p.id;
    b.textContent = p.name;
    b.setAttribute('aria-pressed', String(p.id === 'cloud'));
    b.addEventListener('click', () => choosePreset(p.id, true));
    host.append(b);
  }
}

function midiToHz(m) {
  return 440 * 2 ** ((m - 69) / 12);
}

function buildPiano() {
  const host = $('piano');
  // C5 to E8 covers the computed cavity tones of this sphere, including the dodecahedron.
  for (let midi = 72; midi <= 112; midi++) {
    const name = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][midi % 12];
    const black = name.includes('#');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ss-key' + (black ? ' ss-key--black' : '');
    b.dataset.midi = String(midi);
    b.dataset.hz = String(midiToHz(midi));
    b.textContent = black ? '' : name + (Math.floor(midi / 12) - 1);
    b.setAttribute('aria-label', name + (Math.floor(midi / 12) - 1));
    b.addEventListener('click', () => {
      setPitch(midiToHz(midi), true);
      startTone();
    });
    host.append(b);
  }
}

function speakerDir() {
  const yaw = state.speakerYaw * Math.PI / 180;
  const pit = state.speakerPitch * Math.PI / 180;
  return {
    x: Math.cos(pit) * Math.sin(yaw),
    y: Math.sin(pit),
    z: Math.cos(pit) * Math.cos(yaw)
  };
}

function currentSpec() {
  const preset = presetById(state.preset);
  const shaped = !state.oneSpeaker && preset.kind !== 'cloud';
  return {
    freqHz: state.playing || state.preset !== 'cloud' ? state.freq : 0,
    drive: state.freq > 0 && state.preset !== 'cloud' ? 1 : 0,
    pattern: shaped ? preset.kind : (state.oneSpeaker ? 'speaker' : 'cloud'),
    l: preset.l,
    n: preset.n,
    speaker: speakerDir()
  };
}

let grid = buildPotentialGrid({ freqHz: 0, drive: 0 }, { size: gridSize });
let positions = makeCloud(grainMax, 11);

function rebuildGrid() {
  const spec = currentSpec();
  if (state.preset === 'cloud' || state.freq <= 0) {
    grid = buildPotentialGrid({ freqHz: 0, drive: 0 }, { size: gridSize });
    return;
  }
  grid = buildPotentialGrid(spec, { size: gridSize });
}

function choosePreset(id, play) {
  const preset = presetById(id);
  state.preset = id;
  state.loosen = 1;
  if (preset.kind === 'cloud') {
    state.freq = 0;
    stopTone(false);
  } else {
    state.freq = presetFrequency(id);
    $('pitch').value = String(Math.round(state.freq));
    if (play) startTone();
  }
  for (const b of $('presets').querySelectorAll('button')) {
    b.setAttribute('aria-pressed', String(b.dataset.preset === id));
  }
  rebuildGrid();
  syncReadouts();
  setCameraFor(id);
  if (play) revealStage();
}

function revealStage() {
  // A preset tap often happens after the visitor has scrolled to the chips.
  // Bring the sphere back so the sand can be watched, and put Play back in reach.
  const panel = document.querySelector('.ss-panel');
  if (panel) panel.scrollTop = 0;
  const box = canvas.getBoundingClientRect();
  const playBox = $('play-tone').getBoundingClientRect();
  const canvasHidden = box.bottom < 48 || box.top > innerHeight - 48 || box.top < -8;
  const playHidden = playBox.bottom < 8 || playBox.top > innerHeight - 8;
  if (canvasHidden || playHidden) {
    $('view').scrollIntoView({ block: 'start', inline: 'nearest' });
  }
}

function setPitch(hz, fromKey) {
  state.freq = Math.max(400, Math.min(4800, hz));
  $('pitch').value = String(Math.round(state.freq));
  if (!fromKey) {
    // Keep the named shape only while the pitch is still near that mode.
    const preset = presetById(state.preset);
    if (preset.kind !== 'cloud') {
      const target = presetFrequency(preset.id);
      if (resonanceWeight(state.freq, target) < 0.45) state.oneSpeaker = true;
    }
  } else {
    const near = table.filter((row) => Math.abs(row.freqHz - state.freq) < 18);
    if (near.length && !state.oneSpeaker && !near.some((row) => row.id === state.preset)) {
      state.preset = near[0].id;
    }
  }
  state.loosen = 0.8;
  rebuildGrid();
  syncReadouts();
  if (audio.osc) audio.osc.frequency.setTargetAtTime(state.freq, audio.ctx.currentTime, 0.03);
}

function syncReadouts() {
  const preset = presetById(state.preset);
  $('shape-name').textContent = state.gravity ? 'Fallen sand' : preset.name;
  if (!state.freq || state.preset === 'cloud' && !state.playing) {
    $('freq-read').textContent = 'silent';
    $('note-read').textContent = '—';
  } else {
    const note = nearestNote(state.freq);
    $('freq-read').textContent = `${state.freq.toFixed(0)} Hz`;
    $('note-read').textContent = `${note.name}`;
  }
  $('pitch-out').textContent = `${Math.round(state.freq || 0)} Hz`;
  $('speed-out').textContent = `${state.speed.toFixed(1)}× sped up`;
  $('ref-label').textContent = preset.solid === 'none' ? 'No solid' : preset.name;
  $('drive-note').textContent = state.oneSpeaker
    ? 'One speaker is on. Pitch picks a family of waves; the speaker direction picks the mixture.'
    : 'A preset uses a speaker pattern that matches the shape. One speaker at a random spot usually makes a mixed pattern.';
  markPiano();
  drawReference(preset.solid);
}

function markPiano() {
  if (!state.freq) {
    for (const key of $('piano').children) key.classList.remove('is-on');
    return;
  }
  const note = nearestNote(state.freq);
  for (const key of $('piano').children) {
    key.classList.toggle('is-on', Number(key.dataset.midi) === note.midi);
    key.setAttribute('aria-pressed', String(Number(key.dataset.midi) === note.midi));
  }
}

const audio = { ctx: null, osc: null, gain: null };

function ensureAudio() {
  if (audio.ctx) return audio.ctx;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  audio.ctx = new Ctx();
  audio.gain = audio.ctx.createGain();
  audio.gain.gain.value = 0;
  audio.gain.connect(audio.ctx.destination);
  return audio.ctx;
}

function startTone() {
  const ctx = ensureAudio();
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume();
  if (!state.freq) {
    state.freq = presetFrequency(state.preset === 'cloud' ? 'cube' : state.preset);
    if (state.preset === 'cloud') choosePreset('cube', false);
  }
  if (!audio.osc) {
    audio.osc = ctx.createOscillator();
    audio.osc.type = 'sine';
    audio.osc.frequency.value = state.freq;
    audio.osc.connect(audio.gain);
    audio.osc.start();
  } else {
    audio.osc.frequency.setTargetAtTime(state.freq, ctx.currentTime, 0.02);
  }
  state.playing = true;
  const level = state.muted ? 0 : 0.035;
  audio.gain.gain.setTargetAtTime(level, ctx.currentTime, 0.03);
  rebuildGrid();
  syncReadouts();
}

function stopTone(clearPreset) {
  state.playing = false;
  if (audio.gain && audio.ctx) audio.gain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.03);
  if (clearPreset) {
    state.preset = 'cloud';
    state.freq = 0;
    rebuildGrid();
  }
  syncReadouts();
}

$('play-tone').addEventListener('click', () => startTone());
$('stop-tone').addEventListener('click', () => stopTone(false));
$('mute-tone').addEventListener('click', () => {
  state.muted = !state.muted;
  $('mute-tone').setAttribute('aria-pressed', String(state.muted));
  $('mute-tone').textContent = state.muted ? 'Unmute' : 'Mute';
  if (audio.gain && audio.ctx) audio.gain.gain.setTargetAtTime(state.muted || !state.playing ? 0 : 0.035, audio.ctx.currentTime, 0.02);
});
$('pitch').addEventListener('input', () => setPitch(Number($('pitch').value), false));
$('release').addEventListener('click', () => {
  positions.set(makeCloud(grainMax, (Math.random() * 1e9) | 0));
  if (points) points.geometry.attributes.position.needsUpdate = true;
  choosePreset('cloud', false);
});
$('speed').addEventListener('input', () => {
  state.speed = Number($('speed').value);
  syncReadouts();
});
$('gravity').addEventListener('change', () => {
  state.gravity = $('gravity').checked;
  syncReadouts();
});
$('overlay').addEventListener('change', () => {
  state.overlay = $('overlay').checked;
  if (overlayMesh) overlayMesh.visible = state.overlay;
});
$('one-speaker').addEventListener('change', () => {
  state.oneSpeaker = $('one-speaker').checked;
  rebuildGrid();
  syncReadouts();
});
$('spk-yaw').addEventListener('input', () => {
  state.speakerYaw = Number($('spk-yaw').value);
  $('spk-yaw-out').textContent = `${state.speakerYaw}°`;
  if (state.oneSpeaker) rebuildGrid();
});
$('spk-pitch').addEventListener('input', () => {
  state.speakerPitch = Number($('spk-pitch').value);
  $('spk-pitch-out').textContent = `${state.speakerPitch}°`;
  if (state.oneSpeaker) rebuildGrid();
});

const TOUR = ['cloud', 'cube', 'dodeca', 'shell', 'cloud'];
$('autoplay').addEventListener('click', () => {
  state.autoplay = !state.autoplay;
  state.autoT = 0;
  $('autoplay').setAttribute('aria-pressed', String(state.autoplay));
  if (state.autoplay) choosePreset('cube', true);
});

window.addEventListener('keydown', (e) => {
  if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
  const map = { 1: 'cloud', 2: 'dipole', 3: 'belt', 4: 'tetra', 5: 'cube', 6: 'dodeca', 7: 'shell' };
  if (map[e.key]) choosePreset(map[e.key], true);
  if (e.key === 'm' || e.key === 'M') $('mute-tone').click();
  if (e.key === ' ') { e.preventDefault(); state.playing ? stopTone(false) : startTone(); }
  if (e.key === 'r' || e.key === 'R') $('release').click();
  if (e.key === 'g' || e.key === 'G') { $('gravity').checked = !$('gravity').checked; $('gravity').dispatchEvent(new Event('change')); }
});

const canvas = $('scene');
let renderer, scene, camera, controls, points, overlayMesh, glass, webglOk = false;
const refCanvas = $('ref-solid');
const refCtx = refCanvas.getContext('2d');

const DEFAULT_DIR = {
  cloud: [0.42, 0.32, 1.85],
  dipole: [1.7, 0.35, 0.7],
  belt: [0.55, 0.38, 1.8],
  tetra: [0.85, 0.72, 1.55],
  // Face-on, the cubic nodes close into rounded square faces. A strong tilt
  // opens those curves into loops, so the default stays close to a face axis.
  cube: [0.16, 0.12, 1],
  // Look along an icosahedron vertex. The degree-10 nodes then read as
  // pentagonal cells instead of loose rings.
  dodeca: [0, -0.525731, -0.850651],
  shell: [0.35, 0.28, 1.85]
};

let userAdjustedView = false;
let zoomRatio = 1;
let fittedDistance = 3.2;

function fitDistance() {
  const vFov = camera.fov * Math.PI / 180;
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
  const fov = Math.min(vFov, hFov);
  return (GLASS_RADIUS * 1.08) / Math.sin(fov / 2);
}

function placeCamera(dir, distance) {
  const len = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  camera.position.set(dir[0] / len * distance, dir[1] / len * distance, dir[2] / len * distance);
  controls.target.set(0, 0, 0);
  controls.update();
}

function setCameraFor(id) {
  if (!camera || !controls) return;
  userAdjustedView = false;
  zoomRatio = 1;
  fittedDistance = fitDistance();
  placeCamera(DEFAULT_DIR[id] || DEFAULT_DIR.cube, fittedDistance);
  controls.minDistance = fittedDistance * 0.55;
  controls.maxDistance = fittedDistance * 2.4;
}

function refitCamera() {
  if (!camera || !controls) return;
  const nextFit = fitDistance();
  const offset = camera.position.clone().sub(controls.target);
  const dir = [offset.x, offset.y, offset.z];
  if (!userAdjustedView) {
    zoomRatio = 1;
    placeCamera(DEFAULT_DIR[state.preset] || DEFAULT_DIR.cube, nextFit);
  } else {
    const distance = Math.max(nextFit * 0.55, Math.min(nextFit * 2.4, zoomRatio * nextFit));
    placeCamera(dir, distance);
  }
  fittedDistance = nextFit;
  controls.minDistance = nextFit * 0.55;
  controls.maxDistance = nextFit * 2.4;
}

function noteUserView() {
  if (!camera || !controls) return;
  userAdjustedView = true;
  const distance = camera.position.distanceTo(controls.target);
  zoomRatio = distance / (fittedDistance || fitDistance());
}

function makeSolid(kind) {
  if (kind === 'cube') return new THREE.BoxGeometry(1.15, 1.15, 1.15);
  if (kind === 'dodecahedron') return new THREE.DodecahedronGeometry(0.78);
  if (kind === 'tetrahedron') return new THREE.TetrahedronGeometry(0.95);
  if (kind === 'sphere') return new THREE.SphereGeometry(0.72, 28, 20);
  return null;
}

function drawReference(kind) {
  const g = refCtx;
  const w = refCanvas.width, h = refCanvas.height;
  g.clearRect(0, 0, w, h);
  if (!kind || kind === 'none') return;
  g.save();
  g.translate(w / 2, h / 2);
  g.rotate(state.time * (reduceMotion ? 0 : 0.35));
  g.strokeStyle = '#e7eef5';
  g.fillStyle = 'rgba(190,200,210,.28)';
  g.lineWidth = 2.4;
  g.beginPath();
  if (kind === 'cube') {
    g.moveTo(-28, -18); g.lineTo(8, -18); g.lineTo(8, 18); g.lineTo(-28, 18); g.closePath();
    g.moveTo(-28, -18); g.lineTo(-12, -34); g.lineTo(24, -34); g.lineTo(8, -18);
    g.moveTo(8, 18); g.lineTo(24, 2); g.lineTo(24, -34);
    g.moveTo(-28, 18); g.lineTo(-12, 2); g.lineTo(24, 2);
  } else if (kind === 'sphere') {
    g.arc(0, 0, 36, 0, Math.PI * 2);
  } else if (kind === 'tetrahedron') {
    g.moveTo(0, -38); g.lineTo(34, 28); g.lineTo(-34, 28); g.closePath();
  } else {
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + i * 2 * Math.PI / 5;
      const x = Math.cos(a) * 36, y = Math.sin(a) * 36;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath();
  }
  g.fill();
  g.stroke();
  g.restore();
}

function boot() {
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, alpha: false, powerPreference: 'high-performance' });
  } catch (err) {
    webglOk = false;
    $('boot').hidden = false;
    $('fallback').hidden = false;
    return;
  }
  webglOk = true;
  renderer.setPixelRatio(pixelRatio(window.devicePixelRatio || 1, { cap: 2 }));
  renderer.setClearColor(0x030406, 1);
  scene = new THREE.Scene();
  // A narrow field keeps the front and back nodal curves from sliding apart.
  // A narrow field keeps the front and back nodal curves nearly overlapped,
  // so the face-on cubic pattern can close into a square.
  camera = new THREE.PerspectiveCamera(8, 1, 0.05, 120);
  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = !reduceMotion;
  controls.enablePan = false;
  controls.rotateSpeed = 0.7;
  controls.zoomSpeed = 0.8;
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY };
  controls.addEventListener('start', () => { userAdjustedView = true; });
  controls.addEventListener('end', noteUserView);
  setCameraFor('cloud');

  scene.add(new THREE.AmbientLight(0x6d7c8c, 0.35));
  const key = new THREE.DirectionalLight(0xfff2d2, 0.55);
  key.position.set(2.2, 2.4, 3.2);
  scene.add(key);

  const glassMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {},
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float fresnel = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 5.2);
        float alpha = 0.02 + fresnel * 0.92;
        vec3 color = mix(vec3(0.62, 0.76, 0.88), vec3(0.95, 0.98, 1.0), fresnel);
        gl_FragColor = vec4(color, alpha);
      }
    `
  });
  glass = new THREE.Mesh(
    new THREE.SphereGeometry(1.02, mobile ? 36 : 56, mobile ? 24 : 40),
    glassMat
  );
  glass.renderOrder = 2;
  scene.add(glass);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setDrawRange(0, grainCount);
  const mat = new THREE.PointsMaterial({
    color: 0xffe2b0,
    map: grainSprite(),
    size: 0.02,
    sizeAttenuation: true,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.95
  });
  points = new THREE.Points(geo, mat);
  points.renderOrder = 1;
  scene.add(points);

  overlayMesh = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.15, 1.15, 1.15)), new THREE.LineBasicMaterial({ color: 0x9ad7ea, transparent: true, opacity: 0.55 }));
  overlayMesh.visible = false;
  scene.add(overlayMesh);

  $('boot').hidden = true;
  resize();
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    $('boot').hidden = false;
    $('boot').textContent = 'The 3D view lost its graphics context. Reload the page, or use the text lesson.';
    $('fallback').hidden = false;
  });
}

function grainSprite() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255, 250, 232, 1)');
  grd.addColorStop(0.24, 'rgba(255, 226, 168, 1)');
  grd.addColorStop(0.58, 'rgba(236, 184, 104, 0.72)');
  grd.addColorStop(1, 'rgba(196, 140, 72, 0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function syncGrainSize() {
  if (!points || !camera) return;
  const h = Math.max(1, canvas.clientHeight);
  const dist = camera.position.distanceTo(controls.target);
  const vFov = camera.fov * Math.PI / 180;
  // Soft grains a few CSS pixels across, scaled with the view so a phone
  // does not draw the same world size as a projector and turn sand into blocks.
  // A little larger than a CSS pixel so neighbouring grains join into filaments,
  // still small enough that a phone does not draw blocky sand.
  const desiredPx = Math.max(4.0, Math.min(5.8, h / 118));
  points.material.size = desiredPx * dist * Math.tan(vFov / 2) * 2 / h;
}

function resize() {
  if (!renderer) return;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  renderer.setPixelRatio(pixelRatio(window.devicePixelRatio || 1, { cap: 2 }));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  refitCamera();
  syncGrainSize();
}

function sphereFitsCanvas() {
  if (!camera || !canvas) return null;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const v = new THREE.Vector3();
  for (let lat = 0; lat <= 16; lat++) {
    const theta = (lat / 16) * Math.PI;
    const st = Math.sin(theta), ct = Math.cos(theta);
    for (let lon = 0; lon < 32; lon++) {
      const phi = (lon / 32) * Math.PI * 2;
      v.set(GLASS_RADIUS * st * Math.cos(phi), GLASS_RADIUS * ct, GLASS_RADIUS * st * Math.sin(phi)).project(camera);
      const x = (v.x * 0.5 + 0.5) * w;
      const y = (-v.y * 0.5 + 0.5) * h;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
  }
  const margin = 4;
  return {
    minX, minY, maxX, maxY, width: w, height: h,
    inside: minX >= margin && minY >= margin && maxX <= w - margin && maxY <= h - margin
  };
}

function updateOverlay(kind) {
  if (!overlayMesh) return;
  const geo = makeSolid(kind);
  overlayMesh.geometry.dispose();
  if (!geo) {
    overlayMesh.visible = false;
    return;
  }
  overlayMesh.geometry = new THREE.EdgesGeometry(geo);
  geo.dispose();
  overlayMesh.visible = state.overlay;
}

let lastKind = '';
let frames = 0, fpsT = 0, fps = 0;

function tick(dt) {
  state.time += dt;
  if (state.autoplay) {
    state.autoT += dt;
    if (state.autoT > 5.5) {
      state.autoT = 0;
      const i = TOUR.indexOf(state.preset);
      choosePreset(TOUR[(i + 1) % TOUR.length], true);
    }
  }
  if (state.loosen > 0) state.loosen = Math.max(0, state.loosen - dt * 0.7);
  const drive = state.preset === 'cloud' || state.gravity ? 0 : 1;
  stepGrains(positions.subarray(0, grainCount * 3), grid, dt * state.speed * 5.4, {
      drive: drive * (1 - state.loosen * 0.65),
      noise: state.preset === 'cloud' ? 0.016 : 0.0024 + state.loosen * 0.012,
      gravity: state.gravity ? 1.35 : 0,
      mobility: 1.7,
      seed: 19,
      time: state.time
    });
  if (points) {
    points.geometry.attributes.position.needsUpdate = true;
    points.geometry.setDrawRange(0, grainCount);
    const settled = state.preset !== 'cloud' && !state.gravity;
    points.material.color.set(settled ? 0xffe7b0 : 0xf3d2a0);
    points.material.opacity = settled ? 0.96 : 0.78;
    syncGrainSize();
  }
  const kind = presetById(state.preset).solid;
  if (kind !== lastKind) {
    updateOverlay(kind);
    lastKind = kind;
  }
  if (overlayMesh && state.overlay && !reduceMotion) overlayMesh.rotation.y += dt * 0.25;
  drawReference(kind);
  if (controls) controls.update();
  if (renderer) renderer.render(scene, camera);
}

boot();
if (!webglOk) $('fallback').hidden = false;

let canvasVisible = true;
let paused = false;
const viewObserver = new IntersectionObserver((entries) => {
  canvasVisible = entries.some((entry) => entry.isIntersecting && entry.intersectionRatio > 0.05);
}, { threshold: [0, 0.05, 0.2] });
viewObserver.observe(canvas);

function adaptQuality() {
  if (!fps) return;
  if (fps < 20 && grainCount > (mobile ? 9000 : 20000)) {
    grainCount = Math.max(mobile ? 9000 : 20000, Math.floor(grainCount * 0.92));
  } else if (fps > 46 && grainCount < grainMax) {
    grainCount = Math.min(grainMax, Math.floor(grainCount * 1.04) + 240);
  }
}

let prev = performance.now();
function frame(now) {
  // The first animation timestamp can precede the clock sampled at startup.
  // A negative step makes sqrt(dt) NaN and used to rebuild the cloud as a square.
  const dt = Math.max(0, Math.min(0.05, (now - prev) / 1000));
  prev = now;
  paused = document.hidden || !canvasVisible;
  if (!paused) tick(dt);
  frames++;
  fpsT += dt;
  if (fpsT >= 0.5) {
    fps = frames / fpsT;
    frames = 0;
    fpsT = 0;
    if (!paused) adaptQuality();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function onViewportChange() { resize(); }
window.addEventListener('resize', onViewportChange);
window.addEventListener('orientationchange', onViewportChange);
if (window.visualViewport) window.visualViewport.addEventListener('resize', onViewportChange);
const viewBox = $('view');
if (window.ResizeObserver) {
  const ro = new ResizeObserver(() => resize());
  ro.observe(viewBox);
  ro.observe(canvas);
}

// A clear vertical swipe on the canvas scrolls the page. A drag that turns
// sideways, or a pinch, stays with the sphere.
let touchScroll = null;
canvas.addEventListener('touchstart', (e) => {
  if (e.touches.length !== 1) { touchScroll = null; controls && (controls.enabled = true); return; }
  touchScroll = { x: e.touches[0].clientX, y: e.touches[0].clientY, decided: false, scroll: false };
}, { passive: true });
canvas.addEventListener('touchmove', (e) => {
  if (!touchScroll || e.touches.length !== 1) return;
  const dx = e.touches[0].clientX - touchScroll.x;
  const dy = e.touches[0].clientY - touchScroll.y;
  if (!touchScroll.decided && Math.hypot(dx, dy) > 10) {
    touchScroll.decided = true;
    touchScroll.scroll = Math.abs(dy) > Math.abs(dx) * 1.35 && Math.abs(dy) > 14;
    if (controls) controls.enabled = !touchScroll.scroll;
  }
  if (touchScroll.scroll) {
    window.scrollBy(0, -dy);
    touchScroll.x = e.touches[0].clientX;
    touchScroll.y = e.touches[0].clientY;
  }
}, { passive: true });
canvas.addEventListener('touchend', () => {
  touchScroll = null;
  if (controls) controls.enabled = true;
}, { passive: true });

canvas.addEventListener('keydown', (e) => {
  if (!camera || !controls) return;
  const step = 0.12;
  const offset = camera.position.clone().sub(controls.target);
  const sph = new THREE.Spherical().setFromVector3(offset);
  if (e.key === 'ArrowLeft') sph.theta -= step;
  else if (e.key === 'ArrowRight') sph.theta += step;
  else if (e.key === 'ArrowUp') sph.phi = Math.max(0.15, sph.phi - step);
  else if (e.key === 'ArrowDown') sph.phi = Math.min(Math.PI - 0.15, sph.phi + step);
  else return;
  e.preventDefault();
  userAdjustedView = true;
  camera.position.copy(controls.target).add(offset.setFromSpherical(sph));
  controls.update();
  noteUserView();
});

window.__sandStats = () => {
  let nan = 0, min = Infinity, max = -Infinity;
  const n = grainCount * 3;
  for (let i = 0; i < n; i++) {
    const v = positions[i];
    if (!Number.isFinite(v)) nan++;
    else { if (v < min) min = v; if (v > max) max = v; }
  }
  return {
    webgl: webglOk,
    grains: grainCount,
    preset: state.preset,
    freq: state.freq,
    playing: state.playing,
    muted: state.muted,
    fps,
    paused,
    gravity: state.gravity,
    nan,
    min,
    max,
    peak: grid && grid.peak,
    userAdjustedView,
    meanRadius: (() => {
      let s = 0;
      for (let i = 0; i < grainCount; i++) s += Math.hypot(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
      return s / grainCount;
    })(),
    sphere: sphereFitsCanvas()
  };
};

choosePreset('cloud', false);
syncReadouts();

