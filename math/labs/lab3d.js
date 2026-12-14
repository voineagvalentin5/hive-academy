/* Math concept labs · shared 3D stage. Three.js r160 (vendored in the repo, loaded through the page's import map; no network).
   One place for what every 3D lab page needs:
   - the renderer, a warm studio light set, a round table with a honey rim, orbit controls (no zoom inside a lesson)
   - ?embed=1: posts its height to the lesson ('hive-lab3d-height'), says when it is ready, and takes the lesson's
     state from 'hive-lab3d-show' messages (same origin, from the parent window only). Without WebGL it posts 'hive-lab3d-nogl'.
   - Quest 3S WebXR: gold controller rays, trigger (select), and a readout panel that floats in VR. Grip picks up the
     lab's objects (o.grabbables / o.onGrab / o.onMove / o.onDrop) or grabs the whole scene, both grips resize and turn it,
     the thumbstick turns it, A / X runs o.onNext and B / Y or a stick click resets the view (shared /learning/xr-hands.js).
   - reduced motion, and a render loop that rests when nothing moves. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createDarkroomStudioEnv } from '/science/matter/optics/photonics-darkroom.js';
import { attachXRHands } from '/learning/xr-hands.js';

export { THREE };
export const HONEY = 0xF2A900, AMBER = 0xC87600, LEVEL = 0x7ee2a8, OFF = 0xff8f78, QA = 0xffd36b, QB = 0x5ec8e5;

export function createLab3D(o) {
  const view = o.view;
  const EMBED = document.documentElement.classList.contains('embed');
  const QS = new URLSearchParams(location.search);
  const XR_PREVIEW = QS.get('xrpanel') === '1';
  const mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = () => !!(mq && mq.matches);
  const post = (msg) => { if (EMBED && window.parent !== window) window.parent.postMessage(msg, location.origin); };

  let renderer, NOGL = false;
  try {
    // check first, so a device without WebGL gets the flat view without renderer errors in the console
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) throw new Error('no gl');
    const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    if (!renderer.getContext()) throw new Error('no gl');
  } catch (err) {
    const n = document.getElementById('nogl'); if (n) n.hidden = false;
    post({ type: 'hive-lab3d-nogl' });
    // stop this module quietly: the page already shows its "needs WebGL" note (or the lesson swaps in the flat picture)
    NOGL = true;
    renderer = null;
  }
  if (NOGL) {
    // a quiet stand-in, so the page's own setup finishes without errors; nothing is drawn
    const stub = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : (k in t ? t[k] : stub())), apply: () => stub(), set: () => true });
    const noop = () => {};
    return { THREE, scene: stub(), rig: stub(), camera: stub(), renderer: stub(), controls: stub(), mats: stub(), EMBED, XR_PREVIEW, QS,
      reduced: () => false, wake: noop, label: () => { const g = stub(); g.userData = { set: noop }; return g; }, canvasPlane: () => stub(), drawPanel: noop, panel: stub(),
      onFrame: noop, busy: () => false, start: noop, setupVRButton: noop, nogl: true };
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local-floor');
  view.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0d0e12);
  scene.fog = new THREE.Fog(0x0d0e12, 14, 30);
  scene.environment = createDarkroomStudioEnv(renderer);
  const camera = new THREE.PerspectiveCamera(o.fov || 36, 1, 0.05, 80);
  const rig = new THREE.Group(); scene.add(rig);

  rig.add(new THREE.HemisphereLight(0xfff3dc, 0x15161b, 0.6));
  const key = new THREE.DirectionalLight(0xfff0d6, 2.1);
  key.position.set(3.2, 7, 5); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  const sb = o.shadowBox || 5;
  Object.assign(key.shadow.camera, { left: -sb, right: sb, top: sb, bottom: -sb, near: 1, far: 20 });
  key.shadow.bias = -0.0006;
  rig.add(key);
  const rim = new THREE.PointLight(HONEY, 26, 14, 2); rim.position.set(-4, 4, -3); rig.add(rim);
  const fill = new THREE.PointLight(0x9fb4ff, 6, 14, 2); fill.position.set(4, 2.5, 4); rig.add(fill);

  const mats = {
    brass: new THREE.MeshStandardMaterial({ color: 0xd2a04a, metalness: 0.9, roughness: 0.28 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x22242b, metalness: 0.7, roughness: 0.42 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xf4efe4, metalness: 0.55, roughness: 0.3 }),
    honey: new THREE.MeshStandardMaterial({ color: HONEY, emissive: AMBER, emissiveIntensity: 0.55, metalness: 0.6, roughness: 0.35 }),
    a: new THREE.MeshStandardMaterial({ color: QA, roughness: 0.45, metalness: 0.1 }),
    b: new THREE.MeshStandardMaterial({ color: QB, roughness: 0.45, metalness: 0.1 })
  };

  if (o.table !== false) {
    const tr = o.tableRadius || 3.2;
    const table = new THREE.Mesh(new THREE.CylinderGeometry(tr, tr + 0.1, 0.16, 80), new THREE.MeshStandardMaterial({ color: 0x15161a, metalness: 0.2, roughness: 0.75 }));
    table.position.y = -0.08; table.receiveShadow = true; rig.add(table);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(tr + 0.02, 0.016, 8, 140), mats.honey);
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.002; rig.add(ring);
  }

  /* text: sprites and canvas planes */
  function label(opts) {
    opts = opts || {};
    const c = document.createElement('canvas'); c.width = opts.w || 512; c.height = opts.h || 128;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    const sc = opts.scale || 1.2; sp.scale.set(sc, sc * c.height / c.width, 1); sp.renderOrder = 5;
    let now = null;
    sp.userData.set = (text, color) => {
      const key = text + '|' + (color || '');
      if (key === now) return; now = key;
      const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
      if (text) {
        let fs = Math.round(c.height * 0.46);
        g.font = '800 ' + fs + 'px Montserrat, system-ui, sans-serif';
        while (fs > 12 && g.measureText(text).width + c.height * 0.5 > c.width - 8) { fs -= 2; g.font = '800 ' + fs + 'px Montserrat, system-ui, sans-serif'; }
        const w = Math.min(c.width - 8, g.measureText(text).width + c.height * 0.5);
        g.fillStyle = 'rgba(13,14,18,.84)'; g.strokeStyle = color || 'rgba(242,169,0,.8)'; g.lineWidth = 4;
        g.beginPath(); g.roundRect((c.width - w) / 2, c.height * 0.12, w, c.height * 0.76, c.height * 0.38); g.fill(); g.stroke();
        g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, c.width / 2, c.height * 0.52);
      }
      tex.needsUpdate = true; wake();
    };
    return sp;
  }
  function canvasPlane(w, h, pxW, pxH) {
    const c = document.createElement('canvas'); c.width = pxW; c.height = pxH;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }));
    m.userData.ctx = c.getContext('2d'); m.userData.canvas = c; m.userData.update = () => { tex.needsUpdate = true; wake(); };
    return m;
  }

  /* the in-VR readout panel: { title, big, rows: [[label, value], ...], status, ok, help } */
  const panel = canvasPlane(3.4, 3.4 * 400 / 1024, 1024, 400);
  panel.position.fromArray(o.panelPos || [0, 3.5, -0.8]); panel.visible = XR_PREVIEW; rig.add(panel);
  function drawPanel(p) {
    const g = panel.userData.ctx, W = 1024, H = 400;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(10,11,15,.92)'; g.strokeStyle = 'rgba(242,169,0,.8)'; g.lineWidth = 6;
    g.beginPath(); g.roundRect(6, 6, W - 12, H - 12, 28); g.fill(); g.stroke();
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#F2A900'; g.font = '700 30px Montserrat, system-ui, sans-serif'; g.fillText(p.title || '', 40, 62);
    g.fillStyle = '#ffffff'; g.font = '800 60px Montserrat, system-ui, sans-serif'; fitText(g, p.big || '', 40, 140, W - 80, 60);
    let y = 205;
    (p.rows || []).slice(0, 2).forEach((r) => {
      g.font = '700 34px Montserrat, system-ui, sans-serif'; g.fillStyle = '#F2A900'; g.fillText(r[0], 40, y);
      const lw = g.measureText(r[0] + '  ').width; g.fillStyle = '#ffffff'; fitText(g, r[1], 40 + lw, y, W - 80 - lw, 34); y += 50;
    });
    g.fillStyle = p.ok ? '#7ee2a8' : '#ffd36b'; g.font = '800 36px Montserrat, system-ui, sans-serif'; fitText(g, p.status || '', 40, Math.max(y + 6, 316), W - 80, 36);
    g.fillStyle = '#bdb8ad'; g.font = '600 23px Montserrat, system-ui, sans-serif'; fitText(g, p.help || '', 40, 368, W - 80, 23);
    panel.userData.update();
  }
  function fitText(g, t, x, y, maxW, size) {
    let s = size; const f = g.font;
    while (s > 14 && g.measureText(t).width > maxW) { s -= 2; g.font = f.replace(/\d+px/, s + 'px'); }
    g.fillText(t, x, y); g.font = f;
  }

  /* camera and controls */
  const controls = new OrbitControls(camera, renderer.domElement);
  const target = new THREE.Vector3().fromArray(o.target || [0, 1, 0]);
  if (XR_PREVIEW) target.y += o.previewLift || 0.9;
  controls.target.copy(target);
  controls.enablePan = false;
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.minPolarAngle = 0.5; controls.maxPolarAngle = 1.5;
  controls.minAzimuthAngle = -1.15; controls.maxAzimuthAngle = 1.15;
  controls.enableZoom = !EMBED;
  controls.minDistance = 3; controls.maxDistance = 16;
  controls.addEventListener('change', () => wake());
  let framed = false;
  function frame() {
    const w = view.clientWidth || 640, h = view.clientHeight || 400;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const fit = Math.max(1, (o.fitAspect || 1.62) / camera.aspect);
    const dist = (o.dist || 5) * fit * (XR_PREVIEW ? 1.35 : 1);
    const dir = camera.position.clone().sub(controls.target);
    if (!framed) { dir.fromArray(o.camDir || [0, 0.32, 1]); framed = true; }
    camera.position.copy(controls.target).add(dir.normalize().multiplyScalar(dist));
    camera.updateProjectionMatrix();
    wake();
  }
  function postHeight() {
    if (!EMBED) return;
    post({ type: 'hive-lab3d-height', height: Math.ceil(document.documentElement.getBoundingClientRect().height) });
  }
  new ResizeObserver(() => { frame(); postHeight(); }).observe(view);

  /* picking */
  const ray = new THREE.Raycaster();
  function pick(origin, dir, isXR) {
    if (!o.pickables || !o.onPick) return;
    ray.set(origin, dir);
    ray.camera = isXR && renderer.xr.isPresenting ? renderer.xr.getCamera() : camera; // labels are sprites, which need a camera
    const hits = ray.intersectObjects(o.pickables(), true);
    o.onPick(hits[0] || null, isXR);
  }
  if (!EMBED && o.onPick) {
    let down = null;
    renderer.domElement.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
    renderer.domElement.addEventListener('pointerup', (e) => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
      const r = renderer.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      pick(ray.ray.origin.clone(), ray.ray.direction.clone(), false);
    });
  }

  /* WebXR */
  const XR_SCALE = o.xrScale || 0.3;
  for (let i = 0; i < 2; i++) {
    const ctrl = renderer.xr.getController(i);
    const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -3.5)]);
    ctrl.add(new THREE.Line(lg, new THREE.LineBasicMaterial({ color: HONEY, transparent: true, opacity: 0.85 })));
    const m4 = new THREE.Matrix4();
    ctrl.addEventListener('selectstart', () => {
      m4.identity().extractRotation(ctrl.matrixWorld);
      const org = new THREE.Vector3().setFromMatrixPosition(ctrl.matrixWorld), d = new THREE.Vector3(0, 0, -1).applyMatrix4(m4).normalize();
      if (o.onTrigger) o.onTrigger(); else pick(org, d, true);
      wake();
    });
    scene.add(ctrl);
  }
  const hands = attachXRHands(THREE, renderer, scene, camera, {
    grabbables: () => (o.grabbables ? o.grabbables() : []),
    onGrab: (obj, h) => { if (o.onGrab) o.onGrab(obj, h); wake(); },
    onMove: (obj, wp, h) => { if (o.onMove) o.onMove(obj, wp, h); },
    onRelease: (obj, wp, h, cancelled) => { const used = o.onDrop ? o.onDrop(obj, wp, h, cancelled) : false; wake(); return used; },
    onPrimary: () => { if (o.onNext) o.onNext(); wake(); },
    wake: () => wake()
  });
  renderer.xr.addEventListener('sessionstart', () => {
    rig.scale.setScalar(XR_SCALE); rig.position.set(0, o.xrHeight || 0.72, -1.1);
    panel.visible = true; wake();
  });
  renderer.xr.addEventListener('sessionend', () => { rig.scale.setScalar(1); rig.position.set(0, 0, 0); panel.visible = XR_PREVIEW; frame(); });
  if (XR_PREVIEW && o.previewRays) {
    for (const [from, to] of o.previewRays) {
      rig.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3().fromArray(from), new THREE.Vector3().fromArray(to)]), new THREE.LineBasicMaterial({ color: HONEY, transparent: true, opacity: 0.9 })));
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: HONEY })); dot.position.fromArray(to); rig.add(dot);
    }
  }
  function setupVRButton(btn) {
    if (EMBED || !btn || !navigator.xr || !navigator.xr.isSessionSupported) return;
    navigator.xr.isSessionSupported('immersive-vr').then((ok) => {
      if (!ok) return;
      btn.hidden = false;
      let session = null;
      btn.addEventListener('click', async () => {
        if (session) { session.end(); return; }
        try {
          session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] });
          session.addEventListener('end', () => { session = null; btn.textContent = 'Enter VR · Quest 3S'; });
          await renderer.xr.setSession(session); btn.textContent = 'Leave VR';
        } catch (e) { session = null; }
      });
    }).catch(() => {});
  }

  /* loop */
  let awake = true, last = performance.now();
  function wake() { awake = true; }
  const updaters = [];
  function animate(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    if (!awake && !renderer.xr.isPresenting) return;
    let moving = false;
    for (const u of updaters) if (u(dt, reduced())) moving = true;
    if (controls.update()) moving = true;
    renderer.render(scene, camera);
    if (!moving) awake = false;
  }

  function start(onShow) {
    frame();
    renderer.setAnimationLoop(animate);
    if (mq && mq.addEventListener) mq.addEventListener('change', () => { if (o.onReducedChange) o.onReducedChange(); wake(); });
    if (EMBED) {
      window.addEventListener('message', (e) => {
        if (e.origin !== location.origin || e.source !== window.parent || !e.data) return;
        if (e.data.type === 'hive-lab3d-show' && e.data.payload && typeof e.data.payload === 'object') { onShow(e.data.payload); wake(); }
        else if (e.data.type === 'hive-lab3d-measure') postHeight();
      });
      post({ type: 'hive-lab3d-ready' });
      postHeight();
    }
  }

  return {
    THREE, scene, rig, camera, renderer, controls, mats, EMBED, XR_PREVIEW, QS,
    reduced, wake, label, canvasPlane, drawPanel, panel, onFrame: (fn) => updaters.push(fn),
    busy: () => awake, start, setupVRButton, hands
  };
}
