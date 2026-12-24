/* Original light 3D well. Three.js is the copy already vendored in /tour/vendor.
   No figures of people. No remote assets. */
import * as THREE from '/tour/vendor/build/three.module.js';

const LIGHTS = {
  dawn: { sky: 0x3a2a38, sun: 0xffc08a, ground: 0x6b5a3e, amb: 0.55 },
  day: { sky: 0x8eb7d4, sun: 0xfff1d0, ground: 0x7a6848, amb: 0.85 },
  noon: { sky: 0x9ec4dc, sun: 0xfff6e0, ground: 0x8a7654, amb: 0.95 },
  evening: { sky: 0x2a2438, sun: 0xffb060, ground: 0x5a4a34, amb: 0.45 },
  dusk: { sky: 0x141820, sun: 0xc9a078, ground: 0x3a342c, amb: 0.35 }
};

function stoneMat(color) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0.02 });
}

export function canWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export function createWell(canvas, { reducedMotion = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 4 / 3, 0.1, 40);
  camera.position.set(1.9, 1.35, 2.5);
  camera.lookAt(0, 0.5, 0);

  const hemi = new THREE.HemisphereLight(0xfff2d8, 0x3a3028, 0.7);
  const sun = new THREE.DirectionalLight(0xffe2b0, 1.15);
  sun.position.set(3, 5, 2);
  scene.add(hemi, sun);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(4.2, 32),
    new THREE.MeshStandardMaterial({ color: 0x7a6848, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const well = new THREE.Group();
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.78, 0.72, 18, 1, true), stoneMat(0x8a7358));
  wall.position.y = 0.36;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.08, 8, 24), stoneMat(0x9c8466));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.72;
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(0.62, 24),
    new THREE.MeshStandardMaterial({ color: 0x2f6d82, roughness: 0.25, metalness: 0.15 })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.42;
  well.add(wall, rim, water);

  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.05, 0.08), stoneMat(0x5a4630));
  const postR = postL.clone();
  postL.position.set(-0.62, 1.2, 0);
  postR.position.set(0.62, 1.2, 0);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.1), stoneMat(0x6b5340));
  beam.position.set(0, 1.72, 0);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.85, 6), stoneMat(0xd8c39a));
  rope.position.set(0, 1.25, 0);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.16, 10), stoneMat(0x6d5a45));
  bucket.position.set(0, 0.82, 0);
  well.add(postL, postR, beam, rope, bucket);

  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.08, 20), stoneMat(0x6d5a45));
  lid.position.y = 0.78;
  lid.visible = false;
  well.add(lid);

  const trough = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.18, 0.32), stoneMat(0x7d6a52));
  trough.position.set(1.25, 0.12, 0.35);
  trough.visible = false;
  well.add(trough);

  const pitcher = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.28, 10), stoneMat(0xc4a06a));
  pitcher.position.set(-1.15, 0.16, 0.45);
  pitcher.visible = false;
  well.add(pitcher);

  const waterpot = pitcher.clone();
  waterpot.position.set(1.15, 0.16, -0.4);
  waterpot.visible = false;
  well.add(waterpot);

  scene.add(well);

  let frame = 0;
  let running = true;
  const started = performance.now();

  function resize() {
    const box = canvas.parentElement.getBoundingClientRect();
    const w = Math.max(1, Math.round(box.width));
    const h = Math.max(1, Math.round(box.height));
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
  }

  function apply(sceneCfg = {}) {
    const L = LIGHTS[sceneCfg.light] || LIGHTS.day;
    scene.background = new THREE.Color(L.sky);
    sun.color.set(L.sun);
    hemi.intensity = L.amb;
    ground.material.color.set(L.ground);
    lid.visible = !!sceneCfg.lid;
    water.visible = !sceneCfg.lid;
    trough.visible = !!sceneCfg.trough;
    pitcher.visible = !!sceneCfg.pitcher || !!sceneCfg.bottle || !!sceneCfg.vessels;
    waterpot.visible = !!sceneCfg.waterpot;
    water.material.color.set(sceneCfg.living ? 0x7fd4ea : 0x2f6d82);
    water.material.emissive = new THREE.Color(sceneCfg.living ? 0x1a4a58 : 0x000000);
  }

  function draw() {
    if (!running) return;
    const t = (performance.now() - started) / 1000;
    if (!reducedMotion) well.rotation.y = Math.sin(t * 0.15) * 0.18;
    renderer.render(scene, camera);
    frame = requestAnimationFrame(draw);
  }

  function onLost(e) {
    e.preventDefault();
    stop();
  }
  canvas.addEventListener('webglcontextlost', onLost, false);

  resize();
  draw();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  function stop() {
    running = false;
    cancelAnimationFrame(frame);
  }

  function dispose() {
    stop();
    ro.disconnect();
    canvas.removeEventListener('webglcontextlost', onLost);
    renderer.dispose();
  }

  return { apply, resize, stop, dispose, renderer };
}
