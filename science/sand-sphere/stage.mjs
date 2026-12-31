// Sand Sphere: the 3D stage. Draws the glass, the grains, the speakers, the outline and the sound map, and moves the camera.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { pixelRatio } from '../lab-core/runtime.mjs';
import { LAYOUTS } from './cavity.mjs';
import { grainSize, makeGlass, makeGrains, setPalette } from './look.mjs';

const REACH = 1.13;                          // glass and speakers together, in sphere radii
const PUSH = 0xf3c667, PULL = 0x7ee7ff;

function coneTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), f = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  f.addColorStop(0, '#7d8a99'); f.addColorStop(0.28, '#5b6775'); f.addColorStop(0.32, '#1a222d'); f.addColorStop(0.8, '#3a4654'); f.addColorStop(1, '#10161e'); g.fillStyle = f; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createStage(canvas, { sand, mobile = false, still = false, onLost = () => {} }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 0.05, 60), controls = new OrbitControls(camera, canvas);
  controls.enableDamping = !still; controls.enablePan = false; controls.rotateSpeed = 0.7; controls.zoomSpeed = 0.8;
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };
  const grains = makeGrains(THREE, sand), glass = makeGlass(THREE, 1.02, mobile ? 40 : 64); grains.renderOrder = 2; scene.add(glass, grains);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); onLost(); });

  // Speakers sit on the glass. Gold pushes in while blue pulls back.
  const speakers = new THREE.Group(); scene.add(speakers);
  const disc = new THREE.CircleGeometry(0.056, 28), rim = new THREE.RingGeometry(0.064, 0.08, 40), wave = new THREE.RingGeometry(0.09, 0.097, 40);
  const face = new THREE.MeshBasicMaterial({ map: coneTexture(), side: THREE.DoubleSide });
  let pulses = [];
  function setSpeakers(layout, direction) {
    for (const s of [...speakers.children]) { speakers.remove(s); s.traverse((o) => { if (o.material && o.material !== face) o.material.dispose(); }); }
    const def = LAYOUTS[layout]; pulses = [];
    (layout === 'one' && direction ? [direction] : def.at).forEach((at, i) => {
      const g = new THREE.Group(), color = def.sign[i] > 0 ? PUSH : PULL, w = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
      const ring = new THREE.Mesh(wave, w), cone = new THREE.Mesh(disc, face); cone.position.z = -0.006; g.add(cone, new THREE.Mesh(rim, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })), ring);
      g.position.set(...at).multiplyScalar(1.034); g.lookAt(g.position.clone().multiplyScalar(2)); speakers.add(g); pulses.push({ g, ring, w, sign: def.sign[i] });
    });
  }

  const outline = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x9adfee, transparent: true, opacity: 0.6 })); outline.renderOrder = 3; outline.visible = false; scene.add(outline);
  function setOutline(loops) {
    const p = []; for (const loop of loops) for (let i = 0; i < (loop.length > 2 ? loop.length : 1); i++) p.push(...loop[i], ...loop[(i + 1) % loop.length]);
    outline.geometry.dispose(); outline.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); outline.visible = p.length > 0;
  }

  const mapMaterial = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), map = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mapMaterial); map.visible = false; map.renderOrder = 4; scene.add(map);
  function setMap(slice) {
    map.visible = !!slice; if (!slice) return;
    const { size, values, u, v } = slice, px = new Uint8Array(size * size * 4);
    for (let i = 0; i < values.length; i++) { const w = values[i]; if (!Number.isFinite(w)) continue; const c = w < 0 ? [255, 186, 74] : [74, 134, 255]; px[i * 4] = c[0]; px[i * 4 + 1] = c[1]; px[i * 4 + 2] = c[2]; const x = (i % size + 0.5) / size * 2 - 1, y = (Math.floor(i / size) + 0.5) / size * 2 - 1, rim = Math.max(0, Math.min(1, (1.005 - Math.hypot(x, y)) * 40));
      px[i * 4 + 3] = 205 * Math.min(1, Math.abs(w) ** 0.8 * 1.15) * rim; }
    const t = new THREE.DataTexture(px, size, size); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    if (mapMaterial.map) mapMaterial.map.dispose(); mapMaterial.map = t; mapMaterial.needsUpdate = true;
    const U = new THREE.Vector3(...u), V = new THREE.Vector3(...v); map.matrixAutoUpdate = false; map.matrix.makeBasis(U, V, U.clone().cross(V)); map.matrixWorldNeedsUpdate = true;
  }

  // Camera: fits the sphere and its speakers to the canvas, and keeps the visitor's own view once they have turned it.
  let home = [0.5, 0.34, 1], own = false, fitted = 5, glide = null;
  const fit = () => { const v = camera.fov * Math.PI / 180, h = 2 * Math.atan(Math.tan(v / 2) * camera.aspect); return REACH / Math.sin(Math.min(v, h) / 2); };
  const put = (dir, d) => { const n = Math.hypot(...dir); camera.position.set(dir[0] / n * d, dir[1] / n * d, dir[2] / n * d); controls.target.set(0, 0, 0); controls.update(); };
  const limits = () => { controls.minDistance = fitted * 0.42; controls.maxDistance = fitted * 1.8; };
  function setView(dir, instant = still) { home = dir; if (own) return; if (instant) put(home, fitted); else glide = { from: camera.position.clone().normalize(), to: new THREE.Vector3(...dir).normalize(), t: 0 }; }
  function takeOver() { own = true; glide = null; }
  controls.addEventListener('start', takeOver);
  function resetView() { own = false; glide = null; fitted = fit(); limits(); put(home, fitted); }

  let lastW = 0, lastH = 0;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    const p = pixelRatio(window.devicePixelRatio || 1, { cap: 2 }); if (w === lastW && h === lastH && p === renderer.getPixelRatio()) return;
    lastW = w; lastH = h; renderer.setPixelRatio(p); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    const was = fitted; fitted = fit(); limits(); if (own) put(camera.position.toArray(), camera.position.length() / was * fitted); else put(home, fitted);
    grains.material.uniforms.uScale.value = h * p / (2 * Math.tan(camera.fov * Math.PI / 360));
  }

  function turn(dx, dy) { takeOver(); const s = new THREE.Spherical().setFromVector3(camera.position); s.theta += dx; s.phi = Math.max(0.12, Math.min(Math.PI - 0.12, s.phi + dy)); camera.position.setFromSpherical(s); controls.update(); }

  function draw(dt, time, { count, ringing = 0, colorBy = 'pitch', pitch = 0.4, glow = 1, many = 0, focus = 0, beat = 0 } = {}) {
    if (glide) { glide.t = Math.min(1, glide.t + dt / 1.1); const e = glide.t * glide.t * (3 - 2 * glide.t), d = glide.from.clone().lerp(glide.to, e); if (d.lengthSq() < 1e-4) d.copy(glide.to); put(d.toArray(), fitted); if (glide.t >= 1) glide = null; }
    const a = grains.geometry.attributes, u = grains.material.uniforms; a.position.needsUpdate = a.room.needsUpdate = true; a.speed.needsUpdate = true;
    grains.geometry.setDrawRange(0, count); u.uSize.value = grainSize(count); u.uBy.value = colorBy === 'pitch' ? 0 : colorBy === 'radius' ? 1 : 2; u.uPitch.value = pitch; u.uGlow.value = glow; u.uMany.value = many; u.uFocus.value = focus; u.uBeat.value = beat;
    for (const p of pulses) { const s = still ? 0.35 * p.sign : Math.sin(time * 5.2) * p.sign; p.g.children[0].position.z = -0.006 - 0.012 * s * ringing; p.ring.scale.setScalar(1 + 0.3 * (0.5 + 0.5 * s)); p.w.opacity = ringing * 0.75 * (0.5 + 0.5 * s); }
    controls.update(); renderer.render(scene, camera);
  }

  // For the tests: does the whole sphere fit inside the canvas?
  function sphereBox() {
    const w = canvas.clientWidth, h = canvas.clientHeight, v = new THREE.Vector3(); let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (let i = 0; i < 400; i++) { const y = 1 - 2 * (i + 0.5) / 400, r = Math.sqrt(1 - y * y), t = i * 2.39996; v.set(r * Math.cos(t), y, r * Math.sin(t)).multiplyScalar(1.02).project(camera); const x = (v.x + 1) / 2 * w, z = (1 - v.y) / 2 * h; a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, z); d = Math.max(d, z); }
    return { minX: a, minY: b, maxX: c, maxY: d, width: w, height: h, inside: a >= 2 && b >= 2 && c <= w - 2 && d <= h - 2 };
  }
  resize(); resetView();
  return { renderer, controls, setSpeakers, setOutline, setMap, setView, resetView, resize, turn, draw, sphereBox, setPalette: (id) => setPalette(grains.material, id), get ownView() { return own; } };
}
