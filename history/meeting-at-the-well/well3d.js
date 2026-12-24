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

const STONE = [0xd5cbb8, 0xc4b8a4, 0xe0d6c4, 0xb3a894, 0xcbbfae, 0xbdb19e, 0xa89c8a, 0xd8cebc, 0xb7ab98];

function hash(n) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

function hash2(x, y) {
  return hash(x * 127.1 + y * 311.7);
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
  return noise2(x, y) * 0.52 + noise2(x * 2.07, y * 2.07) * 0.28 + noise2(x * 4.3, y * 4.3) * 0.14 + noise2(x * 8.6, y * 8.6) * 0.06;
}

function makeLimestone() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm(x * 0.022, y * 0.022);
      const pit = fbm(x * 0.07 + 8, y * 0.07);
      const pore = hash2(Math.floor(x * 0.85), Math.floor(y * 0.85));
      const speck = pore > 0.86 ? 0.72 : 1;
      const h = n * 0.5 + pit * 0.34 + pore * 0.16;
      height[y * size + x] = h * speck;
      const v = (168 + n * 42 + pit * 34 + pore * 12) * speck;
      const warm = 0.92 + n * 0.08;
      const i = (y * size + x) * 4;
      img.data[i] = Math.min(255, v * 1.01);
      img.data[i + 1] = Math.min(255, v * 0.97 * warm);
      img.data[i + 2] = Math.min(255, v * 0.88);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const nCanvas = document.createElement('canvas');
  nCanvas.width = nCanvas.height = size;
  const nctx = nCanvas.getContext('2d');
  const nimg = nctx.createImageData(size, size);
  const rCanvas = document.createElement('canvas');
  rCanvas.width = rCanvas.height = size;
  const rctx = rCanvas.getContext('2d');
  const rimg = rctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xl = height[y * size + ((x + size - 1) % size)];
      const xr = height[y * size + ((x + 1) % size)];
      const yd = height[((y + size - 1) % size) * size + x];
      const yu = height[((y + 1) % size) * size + x];
      let nx = (xl - xr) * 4.2;
      let ny = (yd - yu) * 4.2;
      let nz = 1;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;
      const i = (y * size + x) * 4;
      nimg.data[i] = Math.round((nx * 0.5 + 0.5) * 255);
      nimg.data[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      nimg.data[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      nimg.data[i + 3] = 255;
      const rough = 168 + height[y * size + x] * 70;
      rimg.data[i] = rimg.data[i + 1] = rimg.data[i + 2] = rough;
      rimg.data[i + 3] = 255;
    }
  }
  nctx.putImageData(nimg, 0, 0);
  rctx.putImageData(rimg, 0, 0);

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const normal = new THREE.CanvasTexture(nCanvas);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.anisotropy = 4;
  const rough = new THREE.CanvasTexture(rCanvas);
  rough.wrapS = rough.wrapT = THREE.RepeatWrapping;
  return { map, normal, rough };
}

function makeWood() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const grain = fbm(x * 0.035, y * 0.18);
      const ring = Math.sin((x + grain * 18) * 0.22) * 0.5 + 0.5;
      const v = 78 + grain * 36 + ring * 22;
      const i = (y * size + x) * 4;
      img.data[i] = Math.min(255, v * 1.18);
      img.data[i + 1] = Math.min(255, v * 0.82);
      img.data[i + 2] = Math.min(255, v * 0.52);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1.4, 3.2);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function makeRope() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(64, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < 64; x++) {
      const twist = Math.sin((y * 0.42) + x * 0.38) * 0.5 + 0.5;
      const fiber = hash2(x, y);
      const v = 132 + twist * 48 + fiber * 18;
      const i = (y * 64 + x) * 4;
      img.data[i] = v * 1.05;
      img.data[i + 1] = v * 0.92;
      img.data[i + 2] = v * 0.68;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 8);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function stoneMaterial(color, maps, rough = 0.94) {
  return new THREE.MeshStandardMaterial({
    color,
    map: maps.map,
    normalMap: maps.normal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: maps.rough,
    roughness: 1,
    metalness: 0.0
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

/* Curved block: long faces follow the ring. Edges are chipped, not square. */
function arcStoneGeometry(innerR, outerR, a0, a1, height, seed, bevel = 0.014) {
  const steps = 16;
  const positions = [];
  const uvs = [];
  const indices = [];
  const y0 = -height / 2;
  const y1 = height / 2;

  function push(x, y, z, u, v) {
    positions.push(x, y, z);
    uvs.push(u, v);
    return positions.length / 3 - 1;
  }

  const rings = [
    { y: y0, inset: bevel },
    { y: y0 + bevel * 0.85, inset: bevel * 0.25 },
    { y: y0 + bevel * 1.7, inset: 0 },
    { y: y1 - bevel * 1.7, inset: 0 },
    { y: y1 - bevel * 0.85, inset: bevel * 0.3 },
    { y: y1, inset: bevel * 1.05 }
  ];

  const outer = rings.map(() => []);
  const inner = rings.map(() => []);
  const topOuter = [];
  const topInner = [];
  const botOuter = [];
  const botInner = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const edge = i === 0 || i === steps;
    const a = a0 + (a1 - a0) * t;
    const chip = (fbm(seed * 0.7 + t * 3.2, seed * 0.3) - 0.5) * 0.016;
    const wear = edge ? -0.006 - hash(seed + i) * 0.006 : 0;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    for (let r = 0; r < rings.length; r++) {
      const face = fbm(a * 4.5 + seed, rings[r].y * 9 + seed) - 0.5;
      const ro = outerR + chip + wear + face * 0.01 - rings[r].inset;
      const ri = innerR + rings[r].inset * 0.4 + (edge ? 0.004 : 0);
      const u = a * outerR * 2.4;
      const v = rings[r].y * 2.6 + seed * 0.17;
      outer[r].push(push(ca * ro, rings[r].y, sa * ro, u, v));
      inner[r].push(push(ca * ri, rings[r].y, sa * ri, u, v));
    }
    const topR = rings.length - 1;
    const ox = ca * (outerR + chip + wear - rings[topR].inset);
    const oz = sa * (outerR + chip + wear - rings[topR].inset);
    const ix = ca * (innerR + rings[topR].inset * 0.4);
    const iz = sa * (innerR + rings[topR].inset * 0.4);
    topOuter.push(push(ox, rings[topR].y, oz, ox * 2.4 + seed, oz * 2.4));
    topInner.push(push(ix, rings[topR].y, iz, ix * 2.4 + seed, iz * 2.4));
    const bx = ca * (outerR + chip + wear - rings[0].inset);
    const bz = sa * (outerR + chip + wear - rings[0].inset);
    const bix = ca * (innerR + rings[0].inset * 0.4);
    const biz = sa * (innerR + rings[0].inset * 0.4);
    botOuter.push(push(bx, rings[0].y, bz, bx * 2.4 + seed, bz * 2.4));
    botInner.push(push(bix, rings[0].y, biz, bix * 2.4 + seed, biz * 2.4));
  }

  function quad(a, b, c, d) {
    indices.push(a, b, c, a, c, d);
  }
  for (let i = 0; i < steps; i++) {
    for (let r = 0; r < rings.length - 1; r++) {
      quad(outer[r][i], outer[r + 1][i], outer[r + 1][i + 1], outer[r][i + 1]);
      quad(inner[r][i + 1], inner[r + 1][i + 1], inner[r + 1][i], inner[r][i]);
    }
    quad(topOuter[i], topInner[i], topInner[i + 1], topOuter[i + 1]);
    quad(botOuter[i + 1], botInner[i + 1], botInner[i], botOuter[i]);
  }
  for (let r = 0; r < rings.length - 1; r++) {
    quad(outer[r][0], inner[r][0], inner[r + 1][0], outer[r + 1][0]);
    quad(outer[r + 1][steps], inner[r + 1][steps], inner[r][steps], outer[r][steps]);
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
    const w = 0.82 + hash(seed * 13.1 + i * 2.4) * 0.4;
    weights.push(w);
    sum += w;
  }
  const usable = Math.PI * 2 - gap * count;
  const spans = [];
  let a = (seed % 2) * 0.31 + hash(seed) * 0.05;
  for (let i = 0; i < count; i++) {
    const span = usable * (weights[i] / sum);
    spans.push([a, a + span]);
    a += span + gap;
  }
  return spans;
}

function addCourse(group, y, innerR, outerR, count, height, seed, maps, gap, bevel) {
  const spans = courseSpans(count, seed, gap);
  spans.forEach(([a0, a1], i) => {
    const depth = (hash(seed + i * 2.2) - 0.5) * 0.012;
    const h = height * (0.96 + hash(seed + i) * 0.06);
    const mesh = new THREE.Mesh(
      arcStoneGeometry(innerR, outerR + depth, a0, a1, h, seed * 20 + i, bevel),
      stoneMaterial(STONE[(i + seed) % STONE.length], maps, 0.93 + hash(i + seed) * 0.05)
    );
    mesh.position.y = y + (hash(seed * 3 + i) - 0.5) * 0.006;
    group.add(mesh);
  });
}

function addCapstones(group, y, innerR, outerR, maps) {
  const spans = courseSpans(11, 19, 0.016);
  spans.forEach(([a0, a1], i) => {
    const wear = hash(40 + i) * 0.012;
    const h = 0.046 + hash(21 + i) * 0.014;
    const mesh = new THREE.Mesh(
      arcStoneGeometry(innerR, outerR + wear, a0, a1, h, 80 + i, 0.016),
      stoneMaterial(STONE[(i + 3) % STONE.length], maps, 0.96)
    );
    mesh.position.y = y + (hash(i + 9) - 0.5) * 0.008;
    group.add(mesh);
  });
}

function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
  g.addColorStop(0, 'rgba(16,10,6,0.72)');
  g.addColorStop(0.42, 'rgba(16,10,6,0.34)');
  g.addColorStop(1, 'rgba(16,10,6,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

function dirtTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm(x * 0.06, y * 0.06);
      const grit = hash2(x, y);
      const v = 78 + n * 46 + grit * 18;
      const i = (y * size + x) * 4;
      img.data[i] = v * 1.08;
      img.data[i + 1] = v * 0.9;
      img.data[i + 2] = v * 0.6;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function waterMaps() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm(x * 0.08, y * 0.08);
      const i = (y * size + x) * 4;
      img.data[i] = 40 + n * 30;
      img.data[i + 1] = 90 + n * 40;
      img.data[i + 2] = 110 + n * 36;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function makePitcher(maps, color) {
  const pts = [
    new THREE.Vector2(0.02, 0),
    new THREE.Vector2(0.07, 0.01),
    new THREE.Vector2(0.095, 0.06),
    new THREE.Vector2(0.088, 0.14),
    new THREE.Vector2(0.055, 0.2),
    new THREE.Vector2(0.048, 0.24),
    new THREE.Vector2(0.058, 0.26)
  ];
  return new THREE.Mesh(new THREE.LatheGeometry(pts, 16), stoneMaterial(color, maps, 0.7));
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

  const hemi = new THREE.HemisphereLight(0xfff6ea, 0x6a5840, 1.15);
  const sun = new THREE.DirectionalLight(0xffe6c0, 1.55);
  sun.position.set(2.4, 4.2, 2.8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 14;
  sun.shadow.camera.left = -3.2;
  sun.shadow.camera.right = 3.2;
  sun.shadow.camera.top = 3.2;
  sun.shadow.camera.bottom = -3.2;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  const fill = new THREE.DirectionalLight(0xc5d8ea, 0.42);
  fill.position.set(-2.6, 1.6, -1.2);
  const shaftLight = new THREE.PointLight(0xd7f2ff, 1.1, 1.4);
  shaftLight.position.set(0.02, 0.38, 0.04);
  scene.add(hemi, sun, fill, shaftLight);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(4.8, 56),
    new THREE.MeshStandardMaterial({ color: 0x8d7858, roughness: 1, map: dirtTexture() })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const contact = new THREE.Mesh(
    new THREE.CircleGeometry(1.55, 40),
    new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false })
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.006;
  scene.add(contact);

  const well = new THREE.Group();
  const courses = 5;
  const innerR = 0.56;
  const outerR = 0.9;
  const courseH = 0.128;
  const baseY = 0.02;
  const jointGap = 0.007;
  for (let c = 0; c < courses; c++) {
    addCourse(well, baseY + courseH * (c + 0.5), innerR, outerR, 9, courseH - 0.002, c + 1, maps, jointGap, 0.009);
  }

  const wallH = courses * courseH;
  const jointFill = new THREE.Mesh(
    new THREE.CylinderGeometry(innerR + 0.07, innerR + 0.08, wallH - 0.02, 48, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x2a221c, roughness: 1, side: THREE.DoubleSide })
  );
  jointFill.position.y = baseY + wallH / 2;
  well.add(jointFill);

  const capY = baseY + wallH + 0.03;
  addCapstones(well, capY, innerR - 0.05, outerR + 0.12, maps);

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(innerR - 0.008, innerR - 0.002, wallH + 0.16, 48, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x2a241e,
      map: maps.map,
      roughness: 1,
      metalness: 0,
      side: THREE.BackSide
    })
  );
  shaft.position.y = baseY + wallH / 2;
  well.add(shaft);

  const shaftFloor = new THREE.Mesh(
    new THREE.CircleGeometry(innerR - 0.01, 32),
    new THREE.MeshStandardMaterial({ color: 0x12100e, roughness: 1 })
  );
  shaftFloor.rotation.x = -Math.PI / 2;
  shaftFloor.position.y = 0.03;
  well.add(shaftFloor);

  const waterY = 0.52;
  const waterMap = waterMaps();
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(innerR - 0.02, 40),
    new THREE.MeshStandardMaterial({
      color: 0x2f7f98,
      map: waterMap,
      roughness: 0.14,
      metalness: 0.42
    })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = waterY;
  well.add(water);

  const waterHi = new THREE.Mesh(
    new THREE.CircleGeometry(0.09, 20),
    new THREE.MeshBasicMaterial({ color: 0xcfeaf4, transparent: true, opacity: 0.16, depthWrite: false })
  );
  waterHi.rotation.x = -Math.PI / 2;
  waterHi.scale.set(1.35, 1, 0.5);
  waterHi.position.set(-0.08, waterY + 0.002, 0.01);
  well.add(waterHi);

  const woodMap = makeWood();
  const wood = new THREE.MeshStandardMaterial({
    color: 0x8a5a38,
    roughness: 0.88,
    metalness: 0,
    map: woodMap
  });
  const postH = 1.5;
  const postGeo = new THREE.CylinderGeometry(0.068, 0.078, postH, 12);
  const postL = new THREE.Mesh(postGeo, wood);
  const postR = new THREE.Mesh(postGeo, wood);
  postL.position.set(-1.14, postH / 2, 0.02);
  postR.position.set(1.14, postH / 2, 0.02);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.52, 10), wood);
  beam.rotation.z = Math.PI / 2;
  beam.position.set(0, postH + 0.04, 0.02);
  const pegL = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.18, 8), wood);
  const pegR = pegL.clone();
  pegL.rotation.x = Math.PI / 2;
  pegR.rotation.x = Math.PI / 2;
  pegL.position.set(-1.14, postH - 0.02, 0.02);
  pegR.position.set(1.14, postH - 0.02, 0.02);
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xc4ae86, map: makeRope(), roughness: 0.92 });
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 10), ropeMat);
  rope.position.set(0, beam.position.y - 0.5, 0.02);
  const knot = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.012, 8, 14), ropeMat);
  knot.rotation.x = Math.PI / 2;
  knot.position.set(0, beam.position.y - 0.07, 0.02);
  const bucket = new THREE.Group();
  const bucketBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.105, 0.088, 0.15, 16),
    stoneMaterial(0x8a7356, maps, 0.78)
  );
  const bucketRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.105, 0.012, 8, 18),
    stoneMaterial(0x7a654c, maps, 0.8)
  );
  bucketRim.rotation.x = Math.PI / 2;
  bucketRim.position.y = 0.07;
  const bucketWater = new THREE.Mesh(
    new THREE.CircleGeometry(0.08, 16),
    new THREE.MeshStandardMaterial({ color: 0x2f6f86, roughness: 0.12, metalness: 0.2 })
  );
  bucketWater.rotation.x = -Math.PI / 2;
  bucketWater.position.y = 0.04;
  bucket.add(bucketBody, bucketRim, bucketWater);
  bucket.position.set(0, rope.position.y - 0.46, 0.02);
  well.add(postL, postR, beam, pegL, pegR, rope, knot, bucket);

  const lid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.78, 0.8, 0.05, 32),
    stoneMaterial(0x8f785c, maps)
  );
  lid.position.y = capY + 0.055;
  lid.visible = false;
  well.add(lid);

  const trough = new THREE.Group();
  const troughStone = stoneMaterial(0xcfc6b4, maps, 0.95);
  const troughEnd = stoneMaterial(0xc2b8a6, maps, 0.95);
  const troughInner = stoneMaterial(0x8f8778, maps, 0.97);
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.12, 0.58), troughStone);
  base.position.y = 0.06;
  const wallN = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.22, 0.12), troughStone);
  const wallS = wallN.clone();
  const wallE = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.58), troughEnd);
  const wallW = wallE.clone();
  wallN.position.set(0, 0.17, 0.23);
  wallS.position.set(0, 0.17, -0.23);
  wallE.position.set(0.5, 0.17, 0);
  wallW.position.set(-0.5, 0.17, 0);
  const rimN = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.04, 0.14), troughStone);
  const rimS = rimN.clone();
  const rimE = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.6), troughEnd);
  const rimW = rimE.clone();
  rimN.position.set(0, 0.29, 0.23);
  rimS.position.set(0, 0.29, -0.23);
  rimE.position.set(0.51, 0.29, 0);
  rimW.position.set(-0.51, 0.29, 0);
  const troughFloor = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.04, 0.32), troughInner);
  troughFloor.position.y = 0.13;
  const troughWater = new THREE.Mesh(
    new THREE.BoxGeometry(0.82, 0.04, 0.28),
    new THREE.MeshStandardMaterial({
      color: 0x2f7f98,
      map: waterMap,
      roughness: 0.1,
      metalness: 0.4,
      transparent: true,
      opacity: 0.94
    })
  );
  troughWater.position.y = 0.175;
  const troughHi = new THREE.Mesh(
    new THREE.CircleGeometry(0.07, 16),
    new THREE.MeshBasicMaterial({ color: 0xd7eef6, transparent: true, opacity: 0.2 })
  );
  troughHi.rotation.x = -Math.PI / 2;
  troughHi.scale.set(1.6, 1, 0.45);
  troughHi.position.set(-0.12, 0.198, -0.01);
  trough.add(base, wallN, wallS, wallE, wallW, rimN, rimS, rimE, rimW, troughFloor, troughWater, troughHi);
  trough.position.set(1.18, 0, 0.92);
  trough.rotation.y = -0.18;
  trough.visible = false;
  well.add(trough);

  const pitcher = makePitcher(maps, 0xc4a06a);
  pitcher.position.set(-1.22, 0, 0.55);
  pitcher.visible = false;
  well.add(pitcher);

  const waterpot = makePitcher(maps, 0xb08958);
  waterpot.position.set(1.22, 0, -0.5);
  waterpot.visible = false;
  well.add(waterpot);

  const dirt = new THREE.Mesh(
    new THREE.RingGeometry(0.84, 1.34, 40),
    new THREE.MeshStandardMaterial({ color: 0x8a7354, roughness: 1, map: dirtTexture() })
  );
  dirt.rotation.x = -Math.PI / 2;
  dirt.position.y = 0.014;
  well.add(dirt);

  for (let i = 0; i < 28; i++) {
    const a = hash(i * 3.7) * Math.PI * 2;
    const r = 0.92 + hash(i * 5.1) * 0.38;
    const pebble = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.018 + hash(i) * 0.03, 0),
      stoneMaterial(STONE[i % STONE.length], maps, 0.95)
    );
    pebble.position.set(Math.cos(a) * r, 0.012, Math.sin(a) * r);
    pebble.rotation.set(hash(i + 2), hash(i + 4), hash(i + 6));
    pebble.scale.y = 0.45 + hash(i + 8) * 0.28;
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
    if (aspect < 1.2) camera.position.set(2.15, 1.78, 2.85);
    else camera.position.set(1.95, 1.72, 2.62);
    camera.lookAt(0.12, 0.48, 0.16);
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
    hemi.intensity = Math.max(L.hemi, 0.95);
    ground.material.color.set(L.ground);
    lid.visible = !!sceneCfg.lid;
    water.visible = !sceneCfg.lid;
    waterHi.visible = !sceneCfg.lid;
    trough.visible = !!sceneCfg.trough;
    pitcher.visible = !!sceneCfg.pitcher || !!sceneCfg.bottle || !!sceneCfg.vessels;
    waterpot.visible = !!sceneCfg.waterpot;
    water.material.color.set(sceneCfg.living ? 0x8fe0f0 : 0x4aa8c2);
  }

  function draw() {
    if (!running) return;
    const t = (performance.now() - started) / 1000;
    if (!reducedMotion) {
      well.rotation.y = Math.sin(t * 0.12) * 0.08;
      water.position.y = waterY + Math.sin(t * 1.3) * 0.003;
      waterHi.position.y = water.position.y + 0.004;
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
