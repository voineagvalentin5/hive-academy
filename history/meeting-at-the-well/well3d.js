/* Original dry-laid stone well. Three.js is the copy already vendored in
   /tour/vendor. No figures of people. No remote assets. */
import * as THREE from '/tour/vendor/build/three.module.js';

const LIGHTS = {
  dawn: { sky: 0x4a3548, sun: 0xffc08a, ground: 0x6d5a40, amb: 0.62, hemi: 0.7 },
  day: { sky: 0x8eb7d4, sun: 0xfff1d0, ground: 0x8a7350, amb: 0.9, hemi: 0.85 },
  noon: { sky: 0x9ec4dc, sun: 0xfff6e0, ground: 0x93805a, amb: 0.98, hemi: 0.95 },
  evening: { sky: 0x2c2438, sun: 0xffb060, ground: 0x5c4a34, amb: 0.5, hemi: 0.55 },
  dusk: { sky: 0x161820, sun: 0xc9a078, ground: 0x3e3830, amb: 0.38, hemi: 0.42 }
};

const STONE = [0xe2d0aa, 0xcbb892, 0xd8c49a, 0xbba57e, 0xd2be96, 0xc4ae86, 0xe6d4b0, 0xc0a882, 0xd6c29c];

function hash(n) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

function noise2(x, y) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const n00 = hash(x0 * 19.1 + y0 * 47.7);
  const n10 = hash((x0 + 1) * 19.1 + y0 * 47.7);
  const n01 = hash(x0 * 19.1 + (y0 + 1) * 47.7);
  const n11 = hash((x0 + 1) * 19.1 + (y0 + 1) * 47.7);
  return n00 + (n10 - n00) * sx + (n01 - n00) * sy + (n00 - n10 - n01 + n11) * sx * sy;
}

function fbm(x, y) {
  return noise2(x, y) * 0.55 + noise2(x * 2.1, y * 2.1) * 0.28 + noise2(x * 4.3, y * 4.3) * 0.17;
}

function makeLimestone() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');
  const bimg = bctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm(x * 0.045, y * 0.045);
      const grain = hash(x * 0.37 + y * 0.91);
      const crack = Math.abs(noise2(x * 0.08, y * 0.03) - 0.5) < 0.018 ? 0.72 : 1;
      const v = (188 + n * 52 + grain * 14) * crack;
      const i = (y * size + x) * 4;
      img.data[i] = Math.min(255, v * 1.02);
      img.data[i + 1] = Math.min(255, v * 0.94);
      img.data[i + 2] = Math.min(255, v * 0.78);
      img.data[i + 3] = 255;
      const b = 70 + n * 140 + grain * 30;
      bimg.data[i] = bimg.data[i + 1] = bimg.data[i + 2] = b;
      bimg.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  bctx.putImageData(bimg, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = 4;
  return { map, bump };
}

function stoneMaterial(color, maps, rough = 0.9) {
  return new THREE.MeshStandardMaterial({
    color,
    map: maps.map,
    bumpMap: maps.bump,
    bumpScale: 0.06,
    roughness: rough,
    metalness: 0.03
  });
}

export function canWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/* Curved voussoir: the long faces follow the ring, radial depth stays small. */
function arcStoneGeometry(innerR, outerR, a0, a1, height, seed) {
  const steps = 10;
  const positions = [];
  const uvs = [];
  const indices = [];
  const y0 = -height / 2;
  const y1 = height / 2;
  const bevel = Math.min(0.02, height * 0.26);

  function push(x, y, z, u, v) {
    positions.push(x, y, z);
    uvs.push(u, v);
    return positions.length / 3 - 1;
  }

  const rings = [
    { y: y0, inset: bevel * 0.7 },
    { y: y0 + bevel, inset: 0 },
    { y: y1 - bevel, inset: 0 },
    { y: y1, inset: bevel * 0.85 }
  ];

  const outer = rings.map(() => []);
  const inner = rings.map(() => []);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = a0 + (a1 - a0) * t;
    const chip = (hash(seed + i * 1.7) - 0.5) * 0.012;
    const wear = (hash(seed * 3 + i) - 0.5) * 0.006;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    for (let r = 0; r < rings.length; r++) {
      const ro = outerR + chip + wear - rings[r].inset;
      const ri = innerR + rings[r].inset * 0.35;
      outer[r].push(push(ca * ro, rings[r].y, sa * ro, t, r / 3));
      inner[r].push(push(ca * ri, rings[r].y, sa * ri, t, r / 3));
    }
  }

  function quad(a, b, c, d) {
    indices.push(a, b, c, a, c, d);
  }
  for (let i = 0; i < steps; i++) {
    for (let r = 0; r < rings.length - 1; r++) {
      quad(outer[r][i], outer[r][i + 1], outer[r + 1][i + 1], outer[r + 1][i]);
      quad(inner[r][i + 1], inner[r][i], inner[r + 1][i], inner[r + 1][i + 1]);
    }
    quad(outer[3][i], outer[3][i + 1], inner[3][i + 1], inner[3][i]);
    quad(outer[0][i + 1], outer[0][i], inner[0][i], inner[0][i + 1]);
  }
  for (let r = 0; r < rings.length - 1; r++) {
    quad(outer[r][0], outer[r + 1][0], inner[r + 1][0], inner[r][0]);
    quad(outer[r + 1][steps], outer[r][steps], inner[r][steps], inner[r + 1][steps]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function courseSpans(count, seed, gap) {
  const weights = [];
  let sum = 0;
  for (let i = 0; i < count; i++) {
    const w = 0.78 + hash(seed * 13.1 + i * 2.4) * 0.5;
    weights.push(w);
    sum += w;
  }
  const usable = Math.PI * 2 - gap * count;
  const spans = [];
  let a = (seed % 2) * 0.28 + hash(seed) * 0.08;
  for (let i = 0; i < count; i++) {
    const span = usable * (weights[i] / sum);
    spans.push([a, a + span]);
    a += span + gap;
  }
  return spans;
}

function addCourse(group, y, innerR, outerR, count, height, seed, maps, gap = 0.007) {
  const spans = courseSpans(count, seed, gap);
  spans.forEach(([a0, a1], i) => {
    const depth = (hash(seed + i * 2.2) - 0.5) * 0.008;
    const mesh = new THREE.Mesh(
      arcStoneGeometry(innerR, outerR + depth, a0, a1, height * (0.97 + hash(seed + i) * 0.04), seed * 20 + i),
      stoneMaterial(STONE[(i + seed) % STONE.length], maps, 0.86 + hash(i + seed) * 0.1)
    );
    mesh.position.y = y;
    group.add(mesh);
  });
}

function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
  g.addColorStop(0, 'rgba(18,12,8,0.58)');
  g.addColorStop(0.5, 'rgba(18,12,8,0.24)');
  g.addColorStop(1, 'rgba(18,12,8,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function dirtTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm(x * 0.08, y * 0.08);
      const v = 88 + n * 50;
      const i = (y * size + x) * 4;
      img.data[i] = v * 1.05;
      img.data[i + 1] = v * 0.9;
      img.data[i + 2] = v * 0.62;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWell(canvas, { reducedMotion = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const maps = makeLimestone();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 4 / 3, 0.1, 40);

  const hemi = new THREE.HemisphereLight(0xfff6e8, 0x5a4a34, 1.05);
  const sun = new THREE.DirectionalLight(0xffe2b0, 1.7);
  sun.position.set(2.6, 4.8, 1.8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 14;
  sun.shadow.camera.left = -3.2;
  sun.shadow.camera.right = 3.2;
  sun.shadow.camera.top = 3.2;
  sun.shadow.camera.bottom = -3.2;
  sun.shadow.bias = -0.0007;
  const fill = new THREE.DirectionalLight(0xb9d4ea, 0.34);
  fill.position.set(-2.4, 1.9, -1.5);
  const shaftLight = new THREE.PointLight(0xd7f2ff, 1.6, 2.4);
  shaftLight.position.set(0.02, 1.05, 0.08);
  scene.add(hemi, sun, fill, shaftLight);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(4.8, 56),
    new THREE.MeshStandardMaterial({ color: 0x7a6848, roughness: 1, map: dirtTexture() })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const contact = new THREE.Mesh(
    new THREE.CircleGeometry(1.42, 36),
    new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false })
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.007;
  scene.add(contact);

  const well = new THREE.Group();
  const courses = 6;
  const innerR = 0.58;
  const outerR = 0.9;
  const courseH = 0.112;
  const baseY = 0.03;
  for (let c = 0; c < courses; c++) {
    addCourse(well, baseY + courseH * (c + 0.5), innerR, outerR, 8, courseH * 0.985, c + 1, maps, 0.0011);
  }

  const wallH = courses * courseH;
  const jointFill = new THREE.Mesh(
    new THREE.CylinderGeometry(innerR + 0.045, innerR + 0.05, wallH + 0.01, 40, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x2a231c, roughness: 1, side: THREE.DoubleSide })
  );
  jointFill.position.y = baseY + wallH / 2;
  well.add(jointFill);

  const capY = baseY + wallH + 0.028;
  addCourse(well, capY, innerR - 0.02, outerR + 0.09, 11, 0.058, 17, maps, 0.001);

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(innerR - 0.012, innerR - 0.004, wallH + 0.12, 40, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x241e18, roughness: 1, side: THREE.BackSide })
  );
  shaft.position.y = baseY + wallH / 2;
  well.add(shaft);

  const shaftFloor = new THREE.Mesh(
    new THREE.CircleGeometry(innerR - 0.01, 32),
    new THREE.MeshStandardMaterial({ color: 0x161310, roughness: 1 })
  );
  shaftFloor.rotation.x = -Math.PI / 2;
  shaftFloor.position.y = 0.04;
  well.add(shaftFloor);

  const waterY = 0.4;
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(innerR - 0.028, 36),
    new THREE.MeshPhysicalMaterial({
      color: 0x4ea8c4,
      roughness: 0.04,
      metalness: 0.18,
      transmission: 0.12,
      thickness: 0.35,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.96
    })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = waterY;
  well.add(water);

  const waterHi = new THREE.Mesh(
    new THREE.CircleGeometry(0.16, 20),
    new THREE.MeshBasicMaterial({ color: 0xf3fbff, transparent: true, opacity: 0.38 })
  );
  waterHi.rotation.x = -Math.PI / 2;
  waterHi.position.set(-0.09, waterY + 0.005, 0.05);
  well.add(waterHi);

  const woodMap = maps.map;
  const wood = new THREE.MeshStandardMaterial({
    color: 0x6a4e34,
    roughness: 0.78,
    map: woodMap,
    bumpMap: maps.bump,
    bumpScale: 0.03
  });
  const postH = 1.48;
  const postGeo = new THREE.BoxGeometry(0.085, postH, 0.085);
  const postL = new THREE.Mesh(postGeo, wood);
  const postR = new THREE.Mesh(postGeo, wood);
  postL.position.set(-1.08, postH / 2, 0.02);
  postR.position.set(1.08, postH / 2, 0.02);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.08, 0.1), wood);
  beam.position.set(0, postH + 0.01, 0.02);
  const pegL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.12), wood);
  const pegR = pegL.clone();
  pegL.position.set(-1.08, postH - 0.02, 0.02);
  pegR.position.set(1.08, postH - 0.02, 0.02);
  const rope = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011, 0.011, 0.78, 10),
    new THREE.MeshStandardMaterial({ color: 0xd4be90, roughness: 0.82 })
  );
  rope.position.set(0, beam.position.y - 0.44, 0.02);
  const bucket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.085, 0.14, 14),
    stoneMaterial(0x8d7658, maps, 0.72)
  );
  bucket.position.set(0, rope.position.y - 0.44, 0.02);
  well.add(postL, postR, beam, pegL, pegR, rope, bucket);

  const lid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 0.8, 0.055, 28),
    stoneMaterial(0x8f785c, maps)
  );
  lid.position.y = capY + 0.05;
  lid.visible = false;
  well.add(lid);

  const trough = new THREE.Group();
  const troughStone = stoneMaterial(0xb49c78, maps, 0.9);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.07, 0.46), troughStone);
  base.position.y = 0.035;
  const wallN = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.2, 0.07), troughStone);
  const wallS = wallN.clone();
  const wallE = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.2, 0.46), troughStone);
  const wallW = wallE.clone();
  wallN.position.set(0, 0.145, 0.195);
  wallS.position.set(0, 0.145, -0.195);
  wallE.position.set(0.455, 0.145, 0);
  wallW.position.set(-0.455, 0.145, 0);
  const troughWater = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.04, 0.28),
    new THREE.MeshPhysicalMaterial({
      color: 0x3f97b4,
      roughness: 0.04,
      metalness: 0.14,
      clearcoat: 0.8,
      transparent: true,
      opacity: 0.96
    })
  );
  troughWater.position.y = 0.12;
  const troughHi = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.006, 0.06),
    new THREE.MeshBasicMaterial({ color: 0xe7f7ff, transparent: true, opacity: 0.35 })
  );
  troughHi.position.set(-0.12, 0.142, 0.02);
  trough.add(base, wallN, wallS, wallE, wallW, troughWater, troughHi);
  trough.position.set(1.34, 0, 0.58);
  trough.rotation.y = -0.38;
  trough.visible = false;
  well.add(trough);

  const pitcher = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.105, 0.23, 12), stoneMaterial(0xc4a06a, maps, 0.7));
  pitcher.position.set(-1.18, 0.115, 0.52);
  pitcher.visible = false;
  well.add(pitcher);

  const waterpot = pitcher.clone();
  waterpot.position.set(1.18, 0.115, -0.48);
  waterpot.visible = false;
  well.add(waterpot);

  const dirt = new THREE.Mesh(
    new THREE.RingGeometry(0.86, 1.28, 36),
    new THREE.MeshStandardMaterial({ color: 0x6a5840, roughness: 1, map: dirtTexture() })
  );
  dirt.rotation.x = -Math.PI / 2;
  dirt.position.y = 0.012;
  well.add(dirt);

  for (let i = 0; i < 22; i++) {
    const a = hash(i * 3.7) * Math.PI * 2;
    const r = 0.94 + hash(i * 5.1) * 0.32;
    const pebble = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.022 + hash(i) * 0.028, 0),
      stoneMaterial(STONE[i % STONE.length], maps, 0.95)
    );
    pebble.position.set(Math.cos(a) * r, 0.018, Math.sin(a) * r);
    pebble.rotation.set(hash(i + 2), hash(i + 4), hash(i + 6));
    pebble.scale.y = 0.55 + hash(i + 8) * 0.3;
    well.add(pebble);
  }

  well.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  water.castShadow = false;
  waterHi.castShadow = false;
  troughWater.castShadow = false;
  troughHi.castShadow = false;
  scene.add(well);

  let frame = 0;
  let running = true;
  const started = performance.now();

  function frameCamera() {
    const aspect = camera.aspect || 4 / 3;
    if (aspect < 1.2) camera.position.set(2.55, 1.72, 3.25);
    else camera.position.set(2.28, 1.58, 2.95);
    camera.lookAt(0.1, 0.62, 0.06);
  }

  function resize() {
    const box = canvas.parentElement.getBoundingClientRect();
    const w = Math.max(1, Math.round(box.width));
    const h = Math.max(1, Math.round(box.height));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
    frameCamera();
  }

  function apply(sceneCfg = {}) {
    const L = LIGHTS[sceneCfg.light] || LIGHTS.day;
    scene.background = new THREE.Color(L.sky);
    sun.color.set(L.sun);
    sun.intensity = L.amb + 0.85;
    hemi.intensity = Math.max(L.hemi, 0.72);
    ground.material.color.set(L.ground);
    lid.visible = !!sceneCfg.lid;
    water.visible = !sceneCfg.lid;
    waterHi.visible = !sceneCfg.lid;
    trough.visible = !!sceneCfg.trough;
    pitcher.visible = !!sceneCfg.pitcher || !!sceneCfg.bottle || !!sceneCfg.vessels;
    waterpot.visible = !!sceneCfg.waterpot;
    water.material.color.set(sceneCfg.living ? 0x8fdff0 : 0x4ea8c4);
  }

  function draw() {
    if (!running) return;
    const t = (performance.now() - started) / 1000;
    if (!reducedMotion) {
      well.rotation.y = Math.sin(t * 0.12) * 0.1;
      water.position.y = waterY + Math.sin(t * 1.3) * 0.003;
      waterHi.position.y = water.position.y + 0.005;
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
