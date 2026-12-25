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
const grainCount = mobile ? 7000 : 18000;
const gridSize = mobile ? 24 : 32;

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
  // C5 to B7 covers the computed cavity tones of this sphere.
  for (let midi = 72; midi <= 108; midi++) {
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
let positions = makeCloud(grainCount, 11);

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
}

function setPitch(hz, fromKey) {
  state.freq = Math.max(400, Math.min(3600, hz));
  $('pitch').value = String(Math.round(state.freq));
  if (!fromKey) {
    // Keep the named shape only while the pitch is still near that mode.
    const preset = presetById(state.preset);
    if (preset.kind !== 'cloud') {
      const target = presetFrequency(preset.id);
      if (resonanceWeight(state.freq, target) < 0.45) state.oneSpeaker = true;
    }
  } else {
    const near = table.find((row) => Math.abs(row.freqHz - state.freq) < 18);
    if (near && !state.oneSpeaker) state.preset = near.id;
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
  positions = makeCloud(grainCount, (Math.random() * 1e9) | 0);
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

function setCameraFor(id) {
  if (!camera || !controls) return;
  const views = {
    cloud: [0.35, 0.22, 2.55],
    dipole: [2.35, 0.28, 0.85],
    belt: [0.45, 0.18, 2.5],
    tetra: [1.55, 1.15, 1.55],
    cube: [0.02, 0.04, 2.35],
    dodeca: [0.18, 0.12, 2.38],
    shell: [0.02, 0.04, 2.4]
  };
  const v = views[id] || views.cube;
  camera.position.set(v[0], v[1], v[2]);
  controls.target.set(0, 0, 0);
  controls.update();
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
  renderer.setPixelRatio(pixelRatio(window.devicePixelRatio || 1, { cap: mobile ? 1.25 : 1.6 }));
  renderer.setClearColor(0x05070b, 1);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(42, 1, 0.1, 40);
  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = !reduceMotion;
  controls.enablePan = false;
  controls.minDistance = 1.6;
  controls.maxDistance = 6.5;
  setCameraFor('cube');

  scene.add(new THREE.AmbientLight(0x8899aa, 0.55));
  const key = new THREE.DirectionalLight(0xfff2d2, 1.15);
  key.position.set(2.2, 2.4, 3.2);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x7ec8ff, 0.35);
  rim.position.set(-2.5, -0.4, -1.5);
  scene.add(rim);

  glass = new THREE.Mesh(
    new THREE.SphereGeometry(1.02, mobile ? 32 : 48, mobile ? 24 : 36),
    new THREE.MeshPhongMaterial({
      color: 0x9ec4dc,
      transparent: true,
      opacity: 0.07,
      shininess: 110,
      specular: 0xe8f6ff,
      side: THREE.FrontSide,
      depthWrite: false
    })
  );
  scene.add(glass);
  const rimLine = new THREE.Mesh(
    new THREE.SphereGeometry(1.03, 48, 32),
    new THREE.MeshBasicMaterial({ color: 0xd5e6f2, transparent: true, opacity: 0.16, side: THREE.BackSide, depthWrite: false })
  );
  scene.add(rimLine);
  const glassRim = new THREE.Mesh(
    new THREE.SphereGeometry(1.028, 48, 32),
    new THREE.MeshBasicMaterial({ color: 0xf2f7fb, transparent: true, opacity: 0.22, wireframe: false, side: THREE.FrontSide, depthWrite: false })
  );
  glassRim.scale.setScalar(1.0);
  // A thin front shell reads as glass without hiding the sand.
  glassRim.material.opacity = 0.05;
  scene.add(glassRim);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xf3d7a0,
    size: mobile ? 0.026 : 0.02,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.88,
    depthWrite: false
  });
  points = new THREE.Points(geo, mat);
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

function resize() {
  if (!renderer) return;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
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
  const steps = reduceMotion ? 1 : 1;
  for (let s = 0; s < steps; s++) {
    stepGrains(positions, grid, dt * state.speed * 3.4, {
      drive: drive * (1 - state.loosen * 0.65),
      noise: state.preset === 'cloud' ? 0.02 : 0.006 + state.loosen * 0.03,
      gravity: state.gravity ? 1.35 : 0,
      mobility: 1.15,
      seed: 19,
      time: state.time
    });
  }
  if (points) {
    points.geometry.attributes.position.needsUpdate = true;
    const settled = state.preset !== 'cloud' && !state.gravity;
    points.material.color.set(settled ? 0xffe2a8 : 0xd7c09a);
    points.material.size = settled ? (mobile ? 0.028 : 0.022) : (mobile ? 0.024 : 0.018);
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

let prev = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;
  if (!document.hidden) tick(dt);
  frames++;
  fpsT += dt;
  if (fpsT >= 0.5) {
    fps = frames / fpsT;
    frames = 0;
    fpsT = 0;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.addEventListener('resize', resize);

window.__sandStats = () => {
  let nan = 0, min = Infinity, max = -Infinity;
  for (let i = 0; i < positions.length; i++) {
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
    gravity: state.gravity,
    nan,
    min,
    max,
    peak: grid && grid.peak
  };
};

choosePreset('cloud', false);
syncReadouts();

