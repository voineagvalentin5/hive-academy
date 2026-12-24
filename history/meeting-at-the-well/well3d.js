/* Original 3D well with fitted stone courses. Three.js is the copy already
   vendored in /tour/vendor. No figures of people. No remote assets. */
import * as THREE from '/tour/vendor/build/three.module.js';

const LIGHTS = {
  dawn: { sky: 0x4a3548, sun: 0xffc08a, ground: 0x6d5a40, amb: 0.62, hemi: 0.7 },
  day: { sky: 0x8eb7d4, sun: 0xfff1d0, ground: 0x8a7350, amb: 0.9, hemi: 0.85 },
  noon: { sky: 0x9ec4dc, sun: 0xfff6e0, ground: 0x93805a, amb: 0.98, hemi: 0.95 },
  evening: { sky: 0x2c2438, sun: 0xffb060, ground: 0x5c4a34, amb: 0.5, hemi: 0.55 },
  dusk: { sky: 0x161820, sun: 0xc9a078, ground: 0x3e3830, amb: 0.38, hemi: 0.42 }
};

const STONE = [0x8d765c, 0x9a8468, 0x7a6750, 0xa89070, 0x6f5c48, 0x86725a, 0x746450];

function hash(n) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

function stoneMaterial(color, rough = 0.94) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.03 });
}

export function canWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

function addCourse(group, y, radius, count, h, seed, rim = false) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (rim ? 0.08 : (seed % 2) * 0.12);
    const wobble = (hash(seed + i * 3.1) - 0.5) * 0.035;
    const w = (Math.PI * 2 * radius) / count * (0.86 + hash(seed + i) * 0.12);
    const d = rim ? 0.16 + hash(seed + i + 2) * 0.04 : 0.13 + hash(seed + i + 4) * 0.04;
    const stone = new THREE.Mesh(
      new THREE.BoxGeometry(w, h * (0.88 + hash(seed + i + 8) * 0.18), d),
      stoneMaterial(STONE[(i + seed) % STONE.length], 0.9 + hash(i + seed) * 0.08)
    );
    const r = radius + wobble;
    stone.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    stone.rotation.y = -a + (hash(seed + i + 5) - 0.5) * 0.08;
    stone.rotation.z = (hash(seed + i + 9) - 0.5) * 0.05;
    stone.rotation.x = (hash(seed + i + 1) - 0.5) * 0.04;
    group.add(stone);
  }
}

export function createWell(canvas, { reducedMotion = false } = {}) {
  const phone = Math.min(window.innerWidth || 800, window.innerHeight || 800) < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !phone, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, phone ? 1.25 : 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = !phone;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 4 / 3, 0.1, 40);
  camera.position.set(1.85, 2.05, 2.35);
  camera.lookAt(0, 0.38, 0);

  const hemi = new THREE.HemisphereLight(0xfff4e0, 0x3a3024, 0.72);
  const sun = new THREE.DirectionalLight(0xffe2b0, 1.25);
  sun.position.set(2.6, 4.4, 1.8);
  if (!phone) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(512, 512);
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 12;
    sun.shadow.camera.left = -3;
    sun.shadow.camera.right = 3;
    sun.shadow.camera.top = 3;
    sun.shadow.camera.bottom = -3;
  }
  const fill = new THREE.DirectionalLight(0xb9d4ea, 0.28);
  fill.position.set(-2.2, 1.6, -1.4);
  scene.add(hemi, sun, fill);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(4.4, 40),
    new THREE.MeshStandardMaterial({ color: 0x7a6848, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = !phone;
  scene.add(ground);

  const contact = new THREE.Mesh(
    new THREE.CircleGeometry(1.15, 28),
    new THREE.MeshStandardMaterial({ color: 0x4a3c2c, roughness: 1 })
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.004;
  scene.add(contact);

  const well = new THREE.Group();
  const courses = phone ? 4 : 5;
  for (let c = 0; c < courses; c++) {
    addCourse(well, 0.1 + c * 0.15, 0.78, phone ? 12 : 16, 0.14, c + 1);
  }
  addCourse(well, 0.1 + courses * 0.15, 0.8, phone ? 12 : 16, 0.09, 9, true);

  const inner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.6, 0.7, 20, 1, true),
    stoneMaterial(0x4a4036, 0.98)
  );
  inner.position.y = 0.38;
  well.add(inner);

  const water = new THREE.Mesh(
    new THREE.CircleGeometry(0.56, 28),
    new THREE.MeshPhysicalMaterial({
      color: 0x3d8eaa,
      roughness: 0.08,
      metalness: 0.12,
      transmission: phone ? 0 : 0.28,
      thickness: 0.35,
      transparent: true,
      opacity: 0.88
    })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.46;
  well.add(water);

  const waterHi = new THREE.Mesh(
    new THREE.CircleGeometry(0.22, 16),
    new THREE.MeshBasicMaterial({ color: 0xd7f3ff, transparent: true, opacity: 0.18 })
  );
  waterHi.rotation.x = -Math.PI / 2;
  waterHi.position.set(-0.12, 0.465, 0.08);
  well.add(waterHi);

  const postMat = stoneMaterial(0x5a4630, 0.86);
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.12, 0.09), postMat);
  const postR = postL.clone();
  postL.position.set(-0.7, 1.28, 0);
  postR.position.set(0.7, 1.28, 0);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.09, 0.11), postMat);
  beam.position.set(0, 1.84, 0);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.9, 6), stoneMaterial(0xd8c39a, 0.8));
  rope.position.set(0, 1.34, 0);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.16, 10), stoneMaterial(0x6d5a45, 0.7));
  bucket.position.set(0, 0.88, 0);
  well.add(postL, postR, beam, rope, bucket);

  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.07, 20), stoneMaterial(0x6a5844));
  lid.position.y = 0.9;
  lid.visible = false;
  well.add(lid);

  const trough = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.3), stoneMaterial(0x7d6a52));
  trough.position.set(1.28, 0.1, 0.38);
  trough.visible = false;
  well.add(trough);
  const troughWater = new THREE.Mesh(
    new THREE.BoxGeometry(0.78, 0.03, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x2f6d82, roughness: 0.2 })
  );
  troughWater.position.set(1.28, 0.18, 0.38);
  troughWater.visible = false;
  well.add(troughWater);

  const pitcher = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.26, 10), stoneMaterial(0xc4a06a, 0.7));
  pitcher.position.set(-1.18, 0.14, 0.48);
  pitcher.visible = false;
  well.add(pitcher);

  const waterpot = pitcher.clone();
  waterpot.position.set(1.18, 0.14, -0.42);
  waterpot.visible = false;
  well.add(waterpot);

  well.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = !phone;
      obj.receiveShadow = !phone;
    }
  });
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
    sun.intensity = L.amb + 0.35;
    hemi.intensity = L.hemi;
    ground.material.color.set(L.ground);
    lid.visible = !!sceneCfg.lid;
    water.visible = !sceneCfg.lid;
    waterHi.visible = !sceneCfg.lid;
    trough.visible = !!sceneCfg.trough;
    troughWater.visible = !!sceneCfg.trough;
    pitcher.visible = !!sceneCfg.pitcher || !!sceneCfg.bottle || !!sceneCfg.vessels;
    waterpot.visible = !!sceneCfg.waterpot;
    water.material.color.set(sceneCfg.living ? 0x7fd4ea : 0x3d8eaa);
  }

  function draw() {
    if (!running) return;
    const t = (performance.now() - started) / 1000;
    if (!reducedMotion) {
      well.rotation.y = Math.sin(t * 0.12) * 0.16;
      water.position.y = 0.46 + Math.sin(t * 1.4) * 0.006;
    }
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
  ro.observe(canvas.parentElement);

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
