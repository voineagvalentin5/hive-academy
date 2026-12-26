// The room you see: a listener in the middle, one glass ball of sand per stem, and the paths they follow.
// "world" is the space around the listener: its middle is the point between the ears.
import * as THREE from 'three';
import { grainSize, makeGlass, makeGrains } from '/science/sand-sphere/look.mjs';
import { mulberry32 } from '/science/sand-sphere/grains.mjs';
import { pointOf, turnTime } from './moves.mjs';
export const BALL = 0.17, FLOOR = -1.15;
export const COLORS = ['#e76624', '#338ced', '#d28e05', '#00a888', '#e24d8b', '#9887ef', '#0aac23', '#eb6263'];

const sprite = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const words = (text, color = '#f3f0ea', size = 60) => { const t = sprite(640, 128, (g, w, h) => { g.font = `600 ${size}px Montserrat, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = 'rgba(4,7,12,.9)'; const fit = Math.min(1, 600 / g.measureText(text).width); g.setTransform(fit, 0, 0, fit, w / 2, h / 2); g.strokeText(text, 0, 0); g.fillStyle = color; g.fillText(text, 0, 0); }); return t; };

export function createStage(canvas, { sand, mobile = false, still = false, onLost = () => {} }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.setClearColor(0x06090e, 1);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 0.03, 60), world = new THREE.Group(); scene.add(world);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); onLost(); });
  scene.add(new THREE.HemisphereLight(0xcfe2ff, 0x1a1410, 1.5)); const sun = new THREE.DirectionalLight(0xffe2b0, 2.2); sun.position.set(-2, 4, 2.5); scene.add(sun);
  // far wall of night, so the headset does not show an empty black room
  const sky = new THREE.Mesh(new THREE.SphereGeometry(30, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec3 p; void main(){ float h = p.y; vec3 c = mix(vec3(.066,.094,.132), vec3(.022,.03,.046), smoothstep(-.05, .8, abs(h))); c += vec3(.02,.05,.085) * exp(-pow(h * 4. + .3, 2.)); gl_FragColor = vec4(c, 1.); }' })); sky.renderOrder = -10; scene.add(sky);
  // floor
  const floor = new THREE.Mesh(new THREE.CircleGeometry(4.4, 72), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: sprite(1024, 1024, (g) => {
    const f = g.createRadialGradient(512, 512, 0, 512, 512, 512); f.addColorStop(0, 'rgba(60,86,116,.55)'); f.addColorStop(0.5, 'rgba(26,38,54,.42)'); f.addColorStop(1, 'rgba(8,12,18,0)'); g.fillStyle = f; g.fillRect(0, 0, 1024, 1024); g.translate(512, 512); const m = 512 / 4.4;
    for (let r = 1; r <= 4; r++) { g.beginPath(); g.arc(0, 0, r * m, 0, 7); g.lineWidth = 2; g.strokeStyle = `rgba(240,200,120,${0.5 - r * 0.09})`; g.stroke(); g.fillStyle = 'rgba(213,224,234,.6)'; g.font = '500 20px system-ui'; g.fillText(`${r} m`, 8, r * m - 8); }
    g.strokeStyle = 'rgba(170,196,224,.16)'; for (let a = 0; a < 12; a++) { g.beginPath(); g.moveTo(Math.cos(a * Math.PI / 6) * 0.4 * m, Math.sin(a * Math.PI / 6) * 0.4 * m); g.lineTo(Math.cos(a * Math.PI / 6) * 4 * m, Math.sin(a * Math.PI / 6) * 4 * m); g.stroke(); } }) })); floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR; floor.renderOrder = -5; world.add(floor);
  for (const [text, a] of [['FRONT', 0], ['RIGHT', 90], ['BACK', 180], ['LEFT', -90]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.19), new THREE.MeshBasicMaterial({ map: words(text, '#f0c878', 72), transparent: true, depthWrite: false, opacity: 0.9 })), q = a * Math.PI / 180; m.position.set(2.5 * Math.sin(q), FLOOR + 0.01, -2.5 * Math.cos(q)); m.rotation.set(-Math.PI / 2, 0, a === 180 ? 0 : -q); m.renderOrder = -4; world.add(m); }
  // the listener
  const head = new THREE.Group(), skin = new THREE.MeshStandardMaterial({ color: 0x8fa3ba, roughness: 0.55, metalness: 0.1 }), gold = new THREE.MeshStandardMaterial({ color: 0xe0a94a, roughness: 0.35, metalness: 0.55 }), dark = new THREE.MeshStandardMaterial({ color: 0x1c232d, roughness: 0.7 });
  const add = (geo, mat, x, y, z, set) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (set) set(m); head.add(m); return m; };
  add(new THREE.SphereGeometry(0.1, 32, 24), skin, 0, 0.02, 0, (m) => m.scale.set(0.82, 1.14, 0.98)); add(new THREE.ConeGeometry(0.018, 0.045, 16), skin, 0, 0.005, -0.1, (m) => { m.rotation.x = -1.35; }); add(new THREE.CylinderGeometry(0.042, 0.055, 0.1, 20), skin, 0, -0.12, 0.012); add(new THREE.SphereGeometry(0.15, 28, 14, 0, 7, 0, 1.45), dark, 0, -0.29, 0.015, (m) => m.scale.set(1.25, 0.9, 0.62));
  add(new THREE.TorusGeometry(0.108, 0.009, 12, 40, Math.PI), gold, 0, 0.022, 0.006, (m) => m.scale.set(0.93, 1.13, 1)); for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(0.036, 0.036, 0.026, 28), gold, s * 0.096, 0.01, 0.006, (m) => { m.rotation.z = Math.PI / 2; }); add(new THREE.CylinderGeometry(0.027, 0.034, 0.014, 28), dark, s * 0.079, 0.01, 0.006, (m) => { m.rotation.z = Math.PI / 2; }); }
  head.scale.setScalar(1.7); world.add(head);

  // one ball per stem
  const shapes = new DataView(sand), kinds = shapes.getUint32(0, true), count = shapes.getUint32(4, true), glow = sprite(128, 128, (g) => { const f = g.createRadialGradient(64, 64, 0, 64, 64, 64); f.addColorStop(0, 'rgba(255,255,255,.9)'); f.addColorStop(0.4, 'rgba(255,255,255,.28)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); });
  let balls = [], reach = 2;
  function makeBall(name, color, i) {
    const group = new THREE.Group(), tint = new THREE.Color(color), rand = mulberry32(31 + i), loose = new Float32Array(count * 3), home = new Float32Array(count * 3), off = new Float32Array(count * 3), room = new Float32Array(count), lag = new Float32Array(count), base = 8 + (i % kinds) * count * 7;
    for (let k = 0; k < count; k++) { let x, y, z; do { x = rand() * 2 - 1; y = rand() * 2 - 1; z = rand() * 2 - 1; } while (x * x + y * y + z * z > 1); loose[3 * k] = x * 0.92; loose[3 * k + 1] = y * 0.92; loose[3 * k + 2] = z * 0.92; lag[k] = rand(); for (let j = 0; j < 3; j++) { home[3 * k + j] = shapes.getInt8(base + 7 * k + j) / 127; off[3 * k + j] = shapes.getInt8(base + 7 * k + 3 + j) / 127; } room[k] = shapes.getInt8(base + 7 * k + 6) / 600; }
    const grains = makeGrains(THREE, { count, pos: loose.slice(), off, room: new Float32Array(count), speed: new Float32Array(count) }, { size: grainSize(count, 0.0075) * BALL }), u = grains.material.uniforms, srgb = tint.clone().convertLinearToSRGB(); u.uPaint.value = 0.62; const lift = (v, k) => new THREE.Vector3(v.r, v.g, v.b).lerp(new THREE.Vector3(1, 0.96, 0.88), k); u.uA.value = lift(srgb, 0.12); u.uB.value = lift(srgb, 0.3); u.uC.value = lift(srgb, 0.5); u.uBy.value = 1; grains.renderOrder = 2; grains.frustumCulled = false;
    const glass = makeGlass(THREE, 1.02, mobile ? 28 : 40), gu = glass.userData.uniforms; gu.uTint.value.set(srgb.r, srgb.g, srgb.b).lerp(new THREE.Vector3(0.75, 0.88, 1), 0.35);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: tint, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); halo.renderOrder = 0;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.022, 10, 72), new THREE.MeshBasicMaterial({ color: 0xffe3a6 })); ring.visible = false;
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: words(name), transparent: true, depthWrite: false })); label.position.y = 1.5; label.renderOrder = 8;
    const scale = new THREE.Group(); scale.scale.setScalar(BALL); scale.add(grains, glass, halo, ring, label); group.add(scale); world.add(group);
    const line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)), new THREE.LineBasicMaterial({ color: tint, transparent: true, opacity: 0.45 })); line.frustumCulled = false; const spot = new THREE.Mesh(new THREE.CircleGeometry(0.16, 28), new THREE.MeshBasicMaterial({ color: tint, map: glow, transparent: true, depthWrite: false, opacity: 0.75 })); spot.rotation.x = -Math.PI / 2; spot.renderOrder = -3;
    const trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: tint, transparent: true, opacity: 0.55 })); trail.frustumCulled = false; world.add(line, spot, trail);
    return { group, scale, grains, glass, halo, ring, label, line, spot, trail, loose, home, room, lag, pull: 0, turn: 0, key: '', at: new THREE.Vector3() };
  }
  const drop = (o) => { o.removeFromParent(); o.traverse((c) => { c.geometry?.dispose(); const m = c.material; if (m) { if (m.map && m.map !== glow) m.map.dispose(); m.dispose(); } }); };
  function setStems(stems) { balls.forEach((b) => [b.group, b.line, b.spot, b.trail].forEach(drop)); balls = stems.map((s, i) => makeBall(s.name, s.color, i)); }
  function trailOf(b, s, song) {
    const key = s.held || s.move === 'still' ? '' : [s.move, s.az, s.el, s.r, s.period, s.way, s.from, s.path?.length, s.path?.[0]?.[0], s.path?.[s.path.length - 1]?.[1], song].join(); if (key === b.key) return; b.key = key; b.trail.visible = !!key; if (!key) return;
    let p; if (s.move === 'path' && s.path?.length) p = s.path.map((q) => q.slice(1)); else { const span = turnTime(s.period, song); p = Array.from({ length: 145 }, (_, i) => pointOf(s, (s.from || 0) + span * i / 144, song)); }
    b.trail.geometry.dispose(); b.trail.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3));
  }
  // camera: orbits the listener, or looks out from between the ears
  const VIEWS = { behind: [0, 0.5], above: [0, 1.53], ears: [0, 0] }; let view = 'behind', yaw = 0, pitch = 0.5, zoom = 1, now = null;
  const aim = () => {
    const ears = view === 'ears', fov = ears ? 78 : 38, w = canvas.clientWidth || 1, h = canvas.clientHeight || 1; camera.aspect = w / h; const tall = Math.tan(fov * Math.PI / 360) / Math.min(1, ears ? 1 : 1); camera.fov = ears && camera.aspect < 1 ? 92 : fov; camera.near = 0.03; camera.far = 60;
    if (!now) now = { yaw, pitch, zoom, reach }; const k = still ? 1 : 0.16; now.yaw += (yaw - now.yaw) * k; now.pitch += (pitch - now.pitch) * k; now.zoom += (zoom - now.zoom) * k; now.reach += (reach - now.reach) * k * 0.6;
    if (ears) { camera.position.set(0, 0, 0); camera.rotation.set(now.pitch, now.yaw, 0, 'YXZ'); } else { const d = (now.reach + 0.45) / (tall * Math.min(1, camera.aspect * (camera.aspect < 1 ? 1.02 : 1))) * now.zoom * (0.86 + 0.1 * Math.sin(now.pitch)); camera.position.set(Math.sin(now.yaw) * Math.cos(now.pitch) * d, Math.sin(now.pitch) * d, Math.cos(now.yaw) * Math.cos(now.pitch) * d); camera.up.set(0, 1, 0); camera.lookAt(0, -0.22 * Math.cos(now.pitch), 0); }
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  };
  function setView(id) { view = id; [yaw, pitch] = VIEWS[id]; zoom = 1; if (id === 'ears' || now === null) now = { yaw, pitch, zoom, reach }; }
  function turn(dx, dy) { if (view === 'ears') { yaw += dx; pitch = Math.max(-1.45, Math.min(1.45, pitch + dy)); } else { yaw -= dx; pitch = Math.max(-0.15, Math.min(1.53, pitch + dy)); } }
  let lastW = 0, lastH = 0, lastP = 0;
  function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || renderer.xr.isPresenting) return; const p = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / (w * h))); if (w === lastW && h === lastH && p === lastP) return; lastW = w; lastH = h; lastP = p; renderer.setPixelRatio(p); renderer.setSize(w, h, false); }
  const v = new THREE.Vector3(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(), ball = new THREE.Sphere();
  const shoot = (x, y) => { ndc.set(x / canvas.clientWidth * 2 - 1, 1 - y / canvas.clientHeight * 2); ray.setFromCamera(ndc, camera); return ray.ray; };
  const screen = (i) => { v.copy(balls[i].at).project(camera); return { x: (v.x + 1) / 2 * canvas.clientWidth, y: (1 - v.y) / 2 * canvas.clientHeight, z: v.z }; };
  function pick(x, y) { let best = -1, far = Infinity; balls.forEach((b, i) => { const s = screen(i); if (s.z > 1) return; const size = BALL * canvas.clientHeight / (2 * Math.tan(camera.fov * Math.PI / 360) * camera.position.distanceTo(b.at)), d = Math.hypot(s.x - x, s.y - y); if (d < Math.max(26, size * 1.1) && d < far) { far = d; best = i; } }); return best; }
  // Where a ball goes when the pointer moves: along the floor's direction, straight up and down, or on a globe around the ears.
  function dragTo(x, y, from, upright) {
    const r = shoot(x, y), out = new THREE.Vector3(); if (view === 'ears') { ball.center.set(0, 0, 0); ball.radius = Math.hypot(...from); return r.intersectSphere(ball, out) ? out.toArray() : null; }
    if (upright) { v.set(camera.position.x, 0, camera.position.z).normalize(); plane.setFromNormalAndCoplanarPoint(v, new THREE.Vector3(...from)); } else plane.set(new THREE.Vector3(0, 1, 0), -from[1]);
    return r.intersectPlane(plane, out) && out.length() < 30 ? out.toArray() : null;
  }
  function frame(dt, { stems, points, levels, selected, song, silent }) {
    const xr = renderer.xr.isPresenting; let far = 1.6; head.visible = !xr && view !== 'ears';
    if (!xr) { resize(); aim(); } const cam = xr ? renderer.xr.getCamera() : camera; let scale = lastH * lastP / (2 * Math.tan(camera.fov * Math.PI / 360)); if (xr) { const eye = cam.cameras?.[0]; if (eye) scale = eye.viewport.w * eye.projectionMatrix.elements[5] / 2; }
    balls.forEach((b, i) => {
      const s = stems[i], p = points[i], level = levels[i], quiet = silent[i], a = b.grains.geometry.attributes; b.at.set(...p); b.group.position.copy(b.at); far = Math.max(far, Math.min(4, s.r || 1));
      const want = quiet ? 0 : Math.min(1, level * 1.35); b.pull += (want - b.pull) * Math.min(1, dt * (want > b.pull ? 9 : 2.2)); if (!still) b.turn += dt * (0.12 + 0.3 * level); const c = Math.cos(b.turn), n = Math.sin(b.turn), pos = a.position.array, rm = a.room.array;
      for (let k = 0; k < count; k++) { let g = Math.min(1, Math.max(0, b.pull * 1.45 - b.lag[k] * 0.45)); g = g * g * (3 - 2 * g); const q = 3 * k, h = 1 - g; pos[q] = b.loose[q] * h + b.home[q] * g; pos[q + 1] = b.loose[q + 1] * h + b.home[q + 1] * g; pos[q + 2] = b.loose[q + 2] * h + b.home[q + 2] * g; rm[k] = b.room[k] * g; }
      a.position.needsUpdate = a.room.needsUpdate = true; b.grains.rotation.y = Math.atan2(n, c); b.grains.material.uniforms.uScale.value = scale; b.grains.material.uniforms.uGlow.value = quiet ? 0.4 : 0.85 + 0.6 * level; b.glass.userData.uniforms.uGlow.value = quiet ? 0 : 0.15 + 0.9 * level; b.halo.scale.setScalar(2.7 + 1.5 * level); b.halo.material.opacity = quiet ? 0.04 : 0.16 + 0.5 * level; b.label.material.opacity = quiet ? 0.45 : 1; const wide = xr ? 3.4 : Math.min(9, 150 * v.setFromMatrixPosition(cam.matrixWorld).distanceTo(b.at) / (scale / lastP) / BALL); b.label.scale.set(wide, wide / 5, 1); b.label.position.y = 1.2 + wide / 11;
      b.scale.scale.setScalar(BALL * (s.held ? 1.12 : 1)); b.ring.visible = i === selected; if (b.ring.visible) { v.setFromMatrixPosition(cam.matrixWorld); b.ring.lookAt(v); }
      const l = b.line.geometry.attributes.position; l.setXYZ(0, p[0], p[1] - BALL * Math.sign(p[1] - FLOOR), p[2]); l.setXYZ(1, p[0], FLOOR + 0.01, p[2]); l.needsUpdate = true; b.spot.position.set(p[0], FLOOR + 0.012, p[2]); trailOf(b, s, song);
    });
    reach = far; renderer.render(scene, camera);
  }
  resize(); setView('behind');
  return { THREE, renderer, scene, camera, world, get balls() { return balls; }, get view() { return view; }, setStems, setView, turn, zoom: (k) => { zoom = Math.max(0.45, Math.min(2, zoom * k)); }, pick, dragTo, screen, frame, look: () => { if (view !== 'ears') return null; const f = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion), u = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion); return { p: [0, 0, 0], f: f.toArray(), u: u.toArray() }; } };
}
