// The hologram: a small 3D view of the model's own parts, drawn as light.
//
// The lesson's model/*.glb holds the parts that the 360° pictures' model is made of (one node per part, plus a strip of
// ground for context), exported from the same Blender layout code. Here each part is drawn twice: a faint fill that glows
// at its edges (a Fresnel rim, scan lines, a bright line that sweeps up it now and then) and its edges as thin lines. The
// selection is bright, the rest a faint ghost, and a projector base glows under it.
//
// What is particular to a monument is in the lesson's own shapes object (history/<lesson>/holo-shapes.js): which node is
// which part, which parts a selection lights up and how brightly, how the view is framed, and which dimensions are drawn.
// This file is the machinery and knows none of that:
//
//     shapes.classify(nodeName) -> { role, wire?, ...whatever the shapes need to tell parts apart }
//     shapes.membership(sel, part) -> 'sel' | 'support' | 'ghost'
//     shapes.weights(part, membership, showContext, sel) -> { f: fill, l: lines }, each 0 to about 1
//     shapes.color(sel, part, membership) -> 'cyan' | 'amber'                       (optional)
//     shapes.view(sel, box, info) -> { clip: [a, b] | null, clipAxis?: 'x' | 'z', special: { target, dist, yaw, amp } | null, base: bool, pitch: radians }   (optional; clip keeps what lies between a and b on the axis, x by default)
//     shapes.dims(sel, info, box) -> [{ a: [x, y, z], b: [x, y, z], text, kind: 'published' | 'model' }]
//
//     const holo = await createHolo({ canvas, tags, glb, info, reduceMotion, shapes });
//     holo.show(selection);  holo.hide();  holo.setContext(false);  holo.setSpin(false);  holo.reset();
//
// Nothing is sent anywhere. Three.js and its glTF loader are the ones vendored in /tour/vendor.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const DEG = Math.PI / 180;
const CYAN = [0.30, 0.89, 1.0];
const AMBER = [1.0, 0.80, 0.38];

const VERT = `
  varying vec3 vW;
  void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FILL = `
  uniform vec3 uColor; uniform float uAlpha; uniform float uTime; uniform float uScan; uniform float uBeamY; uniform float uBeamW; uniform float uFlick; uniform vec2 uClip; uniform float uClipZ;
  varying vec3 vW;
  void main() {
    float cv = mix(vW.x, vW.z, uClipZ);
    if (cv < uClip.x || cv > uClip.y) discard;
    vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
    float f = 1.0 - abs(dot(n, normalize(cameraPosition - vW)));
    float rim = pow(f, 2.0);
    float scan = 0.62 + 0.38 * sin(vW.y * uScan - uTime * 2.2);
    float beam = exp(-pow((vW.y - uBeamY) / uBeamW, 2.0));
    float a = uAlpha * ((0.10 + 0.55 * rim) * scan * uFlick + beam * 0.45);
    gl_FragColor = vec4(uColor * (0.8 + 0.6 * rim + beam), a);
  }`;
const LINE = `
  uniform vec3 uColor; uniform float uAlpha; uniform float uTime; uniform float uScan; uniform float uBeamY; uniform float uBeamW; uniform float uFlick; uniform vec2 uClip; uniform float uClipZ;
  varying vec3 vW;
  void main() {
    float cv = mix(vW.x, vW.z, uClipZ);
    if (cv < uClip.x || cv > uClip.y) discard;
    float scan = 0.72 + 0.28 * sin(vW.y * uScan - uTime * 2.2);
    float beam = exp(-pow((vW.y - uBeamY) / uBeamW, 2.0));
    gl_FragColor = vec4(uColor * (1.0 + beam), uAlpha * (scan * uFlick + beam * 0.9));
  }`;
const BASE_V = `
  varying vec2 vP;
  void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const DISC = `
  uniform vec3 uColor; uniform float uAlpha; uniform float uTime;
  varying vec2 vP;
  void main() {
    float r = length(vP);
    float ring = 1.0 - smoothstep(0.0, 0.012, abs(r - 1.0));
    float ring2 = (1.0 - smoothstep(0.0, 0.008, abs(r - 0.62))) * 0.5;
    float sweep = 0.5 + 0.5 * sin(atan(vP.y, vP.x) * 3.0 - uTime * 1.6);
    float glow = (1.0 - smoothstep(0.0, 1.0, r)) * 0.10;
    float a = (ring * (0.7 + 0.3 * sweep) + ring2 + glow) * uAlpha;
    gl_FragColor = vec4(uColor, a);
  }`;
const BEAM = `
  uniform vec3 uColor; uniform float uAlpha;
  varying vec2 vP;
  void main() { gl_FragColor = vec4(uColor, uAlpha * 0.10 * (1.0 - smoothstep(0.0, 1.0, vP.y))); }`;
const BEAM_V = `
  varying vec2 vP;
  void main() { vP = vec2(0.0, uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const additive = { transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };

export async function createHolo({ canvas, tags, glb, info, reduceMotion = false, shapes }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 6000);
  const shared = {
    uTime: { value: 0 }, uScan: { value: 1 }, uBeamY: { value: -999 }, uBeamW: { value: 1 }, uFlick: { value: 1 }, uClip: { value: new THREE.Vector2(-1e9, 1e9) }, uClipZ: { value: 0 },
  };

  const gltf = await new GLTFLoader().loadAsync(glb);
  gltf.scene.updateMatrixWorld(true);
  const parts = [];
  const world = new THREE.Group();
  scene.add(world);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const geom = o.geometry.clone().applyMatrix4(o.matrixWorld);
    geom.computeBoundingBox();
    const part = {
      name: o.name, geom, box: geom.boundingBox.clone(), ...shapes.classify(o.name),
      cur: { f: 0, l: 0 }, tgt: { f: 0, l: 0 }, color: CYAN.slice(), colorTgt: CYAN.slice(), kind: 'sel',
    };
    const uniform = () => ({ ...shared, uColor: { value: new THREE.Color(...CYAN) }, uAlpha: { value: 0 } });
    part.fillMat = new THREE.ShaderMaterial({ uniforms: uniform(), vertexShader: VERT, fragmentShader: FILL, ...additive });
    part.fill = new THREE.Mesh(geom, part.fillMat);
    const edges = part.wire ? new THREE.WireframeGeometry(geom) : new THREE.EdgesGeometry(geom, part.edgeAngle || 25);
    part.lineMat = new THREE.ShaderMaterial({ uniforms: uniform(), vertexShader: VERT, fragmentShader: LINE, ...additive });
    part.lines = new THREE.LineSegments(edges, part.lineMat);
    part.fill.visible = part.lines.visible = false;
    world.add(part.fill, part.lines);
    parts.push(part);
  });

  // --- what is selected -------------------------------------------------------------------
  let sel = null;
  let showContext = true;
  let spin = !reduceMotion;
  let visible = false;
  const frameBox = new THREE.Box3();
  let longShape = false;
  let sway = { c: 0, a: 0.62 }; // a long shape sways to and fro round this yaw instead of turning right round
  let special = null; // { target, dist, yaw, amp }: a hand-picked view, when the shapes ask for one

  /** 'sel' (bright), 'support' (half bright: what carries the selection) or 'ghost' (the rest of the monument) for a part. */
  function membership(p) { return sel ? shapes.membership(sel, p) : 'ghost'; }
  function targetsFor(p) { return shapes.weights(p, membership(p), showContext, sel); }

  // --- the camera: a slow orbit round what is shown -------------------------------------------
  const orbit = { yaw: 0, pitch: 16 * DEG, dist: 100, target: new THREE.Vector3() };
  const goal = { dist: 100, target: new THREE.Vector3(), pitch: 16 * DEG };
  let userYawAt = -1e9;
  let dragging = false;
  let t = 0;
  let last = 0;
  let lastRender = 0;

  const longShape0 = (size) => size.x > 2.2 * Math.max(size.y, size.z);
  let minDist = 8; // how close the visitor can zoom: 8 m for a monument, less for a small thing framed close (a piece of furniture)

  function frame(box) {
    frameBox.copy(box);
    const size = box.getSize(new THREE.Vector3());
    const centre = box.getCenter(new THREE.Vector3());
    const aspect = Math.max(0.5, canvas.clientWidth / Math.max(1, canvas.clientHeight));
    const tanV = Math.tan(camera.fov * DEG / 2);
    const distW = (Math.max(size.x, size.z * 0.8) / 2) / (tanV * aspect);
    const distH = (size.y / 2) / tanV;
    goal.dist = Math.max(distW, distH) * (longShape0(size) ? 1.28 : 1.5) + size.z / 2 + 4;
    goal.target.copy(centre);
    longShape = size.x > 2.2 * Math.max(size.y, size.z);
    sway = { c: 0, a: 0.62 };
    if (special) {
      goal.target.copy(special.target);
      goal.dist = special.dist;
      sway = { c: special.yaw, a: special.amp };
    }
    minDist = Math.min(8, goal.dist * 0.3);
  }

  // --- the projector base, the dimension lines ------------------------------------------------
  const base = new THREE.Group();
  const dims = new THREE.Group();
  scene.add(base, dims);
  const disposables = [];
  let tagEls = [];

  function clearGroup(g) {
    for (const c of [...g.children]) { g.remove(c); if (c.geometry) c.geometry.dispose(); if (c.material) c.material.dispose(); }
  }

  function buildBase(box) {
    clearGroup(base);
    const size = box.getSize(new THREE.Vector3());
    const c = box.getCenter(new THREE.Vector3());
    const rx = size.x * 0.58 + 2;
    const rz = Math.max(size.z * 1.25, rx * 0.34, 4);
    const y = box.min.y - Math.max(0.6, size.y * 0.02);
    const mat = new THREE.ShaderMaterial({ uniforms: { uColor: { value: new THREE.Color(...CYAN) }, uAlpha: { value: 1 }, uTime: shared.uTime }, vertexShader: BASE_V, fragmentShader: DISC, ...additive });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 96), mat);
    disc.rotation.x = -Math.PI / 2;
    disc.scale.set(rx, rz, 1);
    disc.position.set(c.x, y, c.z);
    const h = Math.max(size.y * 1.1, 8);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.78, 1, 64, 1, true),
      new THREE.ShaderMaterial({ uniforms: { uColor: { value: new THREE.Color(...CYAN) }, uAlpha: { value: 1 } }, vertexShader: BEAM_V, fragmentShader: BEAM, ...additive }));
    beam.scale.set(rx * 0.97, h, rz * 0.97);
    beam.position.set(c.x, y + h / 2, c.z);
    base.add(disc, beam);
    shared.uBeamW.value = Math.max(size.y * 0.035, 0.18);
    shared.uScan.value = (2 * Math.PI) / Math.max(size.y / 18, 0.4);
  }

  function dimension(a, b, text, kind) {
    const mat = new THREE.LineBasicMaterial({ color: new THREE.Color(...(kind === 'model' ? AMBER : CYAN)), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false });
    const dir = new THREE.Vector3().subVectors(b, a).normalize();
    const perp = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const tick = perp.multiplyScalar(Math.max(a.distanceTo(b) * 0.018, 0.5));
    const pts = [a, b, a.clone().add(tick), a.clone().sub(tick), b.clone().add(tick), b.clone().sub(tick)];
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    g.setIndex([0, 1, 2, 3, 4, 5]);
    dims.add(new THREE.LineSegments(g, mat));
    const el = document.createElement('span');
    el.className = 'holo__dim';
    el.dataset.kind = kind;
    el.textContent = text;
    tags.appendChild(el);
    tagEls.push({ el, p: new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5) });
  }

  function buildDims() {
    clearGroup(dims);
    tags.textContent = '';
    tagEls = [];
    if (!sel || !info) return;
    for (const d of shapes.dims(sel, info, frameBox)) dimension(new THREE.Vector3(...d.a), new THREE.Vector3(...d.b), d.text, d.kind);
  }

  // --- show / hide ------------------------------------------------------------------------------
  let hadSpecial = false;
  function show(next) {
    sel = next;
    if (!next) { hide(); return; }
    const box = new THREE.Box3();
    for (const p of parts) if (membership(p) === 'sel') box.union(p.box);
    const view = (shapes.view && shapes.view(next, box, info)) || {};
    special = view.special || null;
    shared.uClip.value.set(view.clip ? view.clip[0] : -1e9, view.clip ? view.clip[1] : 1e9);
    shared.uClipZ.value = view.clipAxis === 'z' ? 1 : 0;
    frame(box);
    goal.pitch = view.pitch != null ? view.pitch : 16 * DEG;
    for (const p of parts) {
      p.tgt = targetsFor(p);
      p.colorTgt = shapes.color && shapes.color(next, p, membership(p)) === 'amber' ? AMBER.slice() : CYAN.slice();
    }
    if (view.base === false) clearGroup(base); else buildBase(box);
    buildDims();
    if (!visible) { orbit.dist = goal.dist * 1.6; orbit.target.copy(goal.target); orbit.yaw = special ? special.yaw : -0.5; orbit.pitch = goal.pitch; }
    else if (special || hadSpecial) { orbit.yaw = sway.c; orbit.pitch = goal.pitch; }
    hadSpecial = Boolean(special);
    visible = true;
    userYawAt = -1e9;
    wake();
  }
  function hide() {
    visible = false;
    for (const p of parts) { p.tgt = { f: 0, l: 0 }; p.fill.visible = p.lines.visible = false; p.cur = { f: 0, l: 0 }; }
    clearGroup(base);
    clearGroup(dims);
    tags.textContent = '';
    tagEls = [];
    sel = null;
    special = null;
    hadSpecial = false;
    shared.uClip.value.set(-1e9, 1e9);
    shared.uClipZ.value = 0;
    stop();
  }
  function setContext(on) {
    showContext = on;
    for (const p of parts) p.tgt = targetsFor(p);
    wake();
  }
  function setSpin(on) { spin = on && !reduceMotion; wake(); }
  function reset() { orbit.yaw = 0; orbit.pitch = goal.pitch; userYawAt = -1e9; wake(); }

  // --- the loop ----------------------------------------------------------------------------------
  let raf = 0;
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  function wake() { if (visible && !raf) { last = 0; raf = requestAnimationFrame(tick); } }

  function resize() {
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (sel) { frame(frameBox); }
  }

  const v = new THREE.Vector3();
  function tick(now) {
    raf = 0;
    if (!visible) return;
    if (!dragging && now - lastRender < 28) { raf = requestAnimationFrame(tick); return; }
    lastRender = now;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016;
    last = now;
    if (!reduceMotion) t += dt;
    shared.uTime.value = t;
    shared.uFlick.value = reduceMotion ? 1 : 1 - 0.05 * Math.abs(Math.sin(t * 47.0) * Math.sin(t * 13.0));
    const size = frameBox.getSize(new THREE.Vector3());
    if (!reduceMotion) {
      const cyc = (t % 4.6) / 3.4;
      shared.uBeamY.value = cyc <= 1 ? frameBox.min.y + size.y * cyc : -999;
    } else {
      shared.uBeamY.value = -999;
    }
    let busy = !reduceMotion;
    // parts fade towards what they should be
    const k = 1 - Math.exp(-dt * 9);
    for (const p of parts) {
      p.cur.f += (p.tgt.f - p.cur.f) * k;
      p.cur.l += (p.tgt.l - p.cur.l) * k;
      if (Math.abs(p.tgt.f - p.cur.f) > 0.004 || Math.abs(p.tgt.l - p.cur.l) > 0.004) busy = true;
      for (let i = 0; i < 3; i++) p.color[i] += (p.colorTgt[i] - p.color[i]) * k;
      p.fill.visible = p.cur.f > 0.004;
      p.lines.visible = p.cur.l > 0.004;
      p.fillMat.uniforms.uAlpha.value = p.cur.f;
      p.lineMat.uniforms.uAlpha.value = p.cur.l;
      p.fillMat.uniforms.uColor.value.setRGB(p.color[0], p.color[1], p.color[2]);
      p.lineMat.uniforms.uColor.value.setRGB(p.color[0], p.color[1], p.color[2]);
    }
    // the orbit
    const sinceUser = performance.now() - userYawAt;
    if (spin && !dragging && sinceUser > 3500) {
      if (longShape) orbit.yaw += (sway.c + Math.sin(t * 0.5) * sway.a - orbit.yaw) * Math.min(1, dt * 2.5);
      else orbit.yaw += dt * 0.42;
    }
    const e = 1 - Math.exp(-dt * 4);
    orbit.dist += (goal.dist - orbit.dist) * e;
    orbit.target.lerp(goal.target, e);
    if (Math.abs(goal.dist - orbit.dist) > 0.05 * goal.dist * 0.01) busy = true;
    const cp = Math.cos(orbit.pitch);
    camera.position.set(orbit.target.x + orbit.dist * Math.sin(orbit.yaw) * cp, orbit.target.y + orbit.dist * Math.sin(orbit.pitch), orbit.target.z + orbit.dist * Math.cos(orbit.yaw) * cp);
    camera.lookAt(orbit.target);
    camera.updateMatrixWorld();
    renderer.render(scene, camera);
    // the dimension labels
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    for (const tg of tagEls) {
      v.copy(tg.p).project(camera);
      const ok = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
      tg.el.style.opacity = ok ? '1' : '0';
      tg.el.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -50%)`;
    }
    if (visible && (busy || dragging)) raf = requestAnimationFrame(tick);
  }

  // --- turning it by hand ------------------------------------------------------------------------
  const ptr = new Map();
  let pinch = 0;
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dragging = true;
    if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
    wake();
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = ptr.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (ptr.size === 1) {
      orbit.yaw -= dx * 0.008;
      orbit.pitch = Math.max(-5 * DEG, Math.min(70 * DEG, orbit.pitch + dy * 0.006));
    } else if (ptr.size === 2) {
      const [a, b] = [...ptr.values()];
      const s = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch > 0 && s > 0) { goal.dist = Math.max(minDist, Math.min(goal.dist * 3, goal.dist * pinch / s)); }
      pinch = s;
    }
    userYawAt = performance.now();
    wake();
  });
  const up = (e) => { ptr.delete(e.pointerId); pinch = 0; dragging = ptr.size > 0; userYawAt = performance.now(); wake(); };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); goal.dist = Math.max(minDist, goal.dist * Math.exp(e.deltaY * 0.0012)); userYawAt = performance.now(); wake(); }, { passive: false });
  canvas.addEventListener('dblclick', reset);
  canvas.addEventListener('keydown', (e) => {
    const keys = {
      ArrowLeft: () => { orbit.yaw += 0.15; }, ArrowRight: () => { orbit.yaw -= 0.15; },
      ArrowUp: () => { orbit.pitch = Math.min(70 * DEG, orbit.pitch + 0.08); }, ArrowDown: () => { orbit.pitch = Math.max(-5 * DEG, orbit.pitch - 0.08); },
      '+': () => { goal.dist = Math.max(minDist, goal.dist * 0.88); }, '=': () => { goal.dist = Math.max(minDist, goal.dist * 0.88); }, '-': () => { goal.dist /= 0.88; }, Home: reset,
    };
    if (keys[e.key]) { e.preventDefault(); keys[e.key](); userYawAt = performance.now(); wake(); }
  });

  new ResizeObserver(() => { resize(); wake(); }).observe(canvas);
  resize();
  void disposables;

  return { show, hide, setContext, setSpin, reset, resize, wake, get spinning() { return spin; }, get context() { return showContext; } };
}
