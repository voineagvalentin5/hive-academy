// A clay tablet you can press wedges into, as a three.js object. It draws the clay of clay.js: a domed slab whose face carries the normal
// map, so the wedges catch a low light the way real ones do.
//
// No page and no renderer here: add `tablet.group` to a scene, call `tablet.update()` each frame (it uploads the clay only when a wedge was
// pressed), and ask `tablet.pick(origin, direction)` where a ray meets the face. Three.js is the copy the page's import map names; this
// uses only parts that r160 (the site) and r187 (the Hive Academy HUD) share.
//
// The tablet's own space: x to the right, y up the face, z out of it, in metres, centred. A standard wedge is UNIT metres long: about two
// and a half times life size, so that a controller can aim at one.
import * as THREE from 'three';
import { FACE } from './engine.js';
import { createClay } from './clay.js';

export const UNIT = 0.026;
export const THICK = 0.04;
const DOME = 0.012; // how much higher the middle of the face is than its edge
const CLAY = 0xb98b5f;
const RADIUS = 0.028; // the rounded corners of the body
const FACE_RADIUS = 0.012; // and of the face, which is less so: a wedge is never pressed there
/** The least distance, in units, between a wedge and the edge of the face. */
export const PRESS_MARGIN = 0.5;

/** The face's height above the tablet's middle plane at a point: a gentle pillow. */
export const domeAt = (x, y, w = FACE.w * UNIT, h = FACE.h * UNIT) => THICK / 2 + DOME * Math.max(0, 1 - (2 * x / w) ** 2) * Math.max(0, 1 - (2 * y / h) ** 2);

function mottle() {
  // Faint blotches, so that clay does not look like plastic. Low contrast: the shading of the wedges must stay what the eye follows.
  const n = 256;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, n, n);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 700; i++) {
    const v = 238 + Math.floor(rnd() * 17);
    g.fillStyle = `rgba(${v - 30},${v - 38},${v - 48},${0.05 + rnd() * 0.07})`;
    const x = rnd() * n;
    const y = rnd() * n;
    const r = 2 + rnd() * 14;
    for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { g.beginPath(); g.arc(x + ox, y + oy, r, 0, Math.PI * 2); g.fill(); } // wraps, so the tile has no seam
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/**
 * @param {object} [o]
 * @param {number} [o.pixels]  clay pixels to the unit (64 is crisp up close; 48 is lighter)
 */
export function createTablet({ pixels = 64 } = {}) {
  const clay = createClay({ unit: pixels });
  const W = FACE.w * UNIT;
  const H = FACE.h * UNIT;
  const group = new THREE.Group();
  group.name = 'cuneiform-tablet';

  const normalMap = new THREE.DataTexture(clay.normals, clay.cols, clay.rows, THREE.RGBAFormat, THREE.UnsignedByteType);
  normalMap.colorSpace = THREE.NoColorSpace;
  normalMap.generateMipmaps = true;
  normalMap.minFilter = THREE.LinearMipmapLinearFilter;
  normalMap.magFilter = THREE.LinearFilter;
  normalMap.anisotropy = 8;
  normalMap.needsUpdate = true;

  const albedo = mottle();
  albedo.repeat.set(2, 1.5);
  const faceMat = new THREE.MeshStandardMaterial({ color: CLAY, map: albedo, roughness: 0.92, metalness: 0, normalMap, normalScale: new THREE.Vector2(1, 1) });
  const geo = new THREE.PlaneGeometry(W, H, 72, 54);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    p.setZ(i, domeAt(x, y, W, H));
    // round the corners: a vertex in a corner is pulled in to the arc (its texture coordinates stay where they were, which is only
    // a shift of a few tenths of a unit, in the corner where nothing is pressed: PRESS_MARGIN keeps wedges out of it)
    const cx = Math.sign(x) * (W / 2 - FACE_RADIUS);
    const cy = Math.sign(y) * (H / 2 - FACE_RADIUS);
    if (Math.abs(x) > Math.abs(cx) && Math.abs(y) > Math.abs(cy)) {
      const dx = x - cx;
      const dy = y - cy;
      const len = Math.hypot(dx, dy);
      if (len > FACE_RADIUS) { p.setX(i, cx + dx * FACE_RADIUS / len); p.setY(i, cy + dy * FACE_RADIUS / len); }
    }
  }
  geo.computeVertexNormals();
  const face = new THREE.Mesh(geo, faceMat);
  face.name = 'face';
  group.add(face);

  // the body under the face, with rounded edges
  const bodyGeo = new THREE.ExtrudeGeometry(roundedRect(W - 0.004, H - 0.004, RADIUS), { depth: THICK * 0.8, bevelEnabled: true, bevelThickness: THICK * 0.1, bevelSize: 0.006, bevelSegments: 10, curveSegments: 20 });
  bodyGeo.translate(0, 0, -THICK / 2 - THICK * 0.1);
  const body = new THREE.Mesh(bodyGeo, new THREE.MeshStandardMaterial({ color: 0xa87b52, map: albedo, roughness: 0.96, metalness: 0 }));
  body.name = 'body';
  group.add(body);

  let uploaded = -1;
  /** Call every frame: uploads the clay if a wedge was pressed since the last time. */
  function update() {
    if (uploaded !== clay.version) { normalMap.needsUpdate = true; uploaded = clay.version; }
  }

  const _inv = new THREE.Matrix4();
  const _o = new THREE.Vector3();
  const _d = new THREE.Vector3();
  /**
   * Where a ray (world space) meets the face: { x, y, distance, point } in clay units and world metres, or null when it misses the face
   * or points away from it. `margin` (units) lets a ray a little outside the face count, and clamps the answer onto it.
   */
  function pick(origin, direction, margin = 0) {
    group.updateWorldMatrix(true, false);
    _inv.copy(group.matrixWorld).invert();
    _o.copy(origin).applyMatrix4(_inv);
    _d.copy(direction).transformDirection(_inv);
    if (Math.abs(_d.z) < 1e-6) return null;
    let t = (THICK / 2 - _o.z) / _d.z;
    if (t <= 0) return null;
    for (let k = 0; k < 2; k++) { // the dome: look again at the height of the face where the ray landed
      const x = _o.x + _d.x * t;
      const y = _o.y + _d.y * t;
      t = (domeAt(x, y, W, H) - _o.z) / _d.z;
      if (t <= 0) return null;
    }
    const lx = _o.x + _d.x * t;
    const ly = _o.y + _d.y * t;
    let ux = lx / UNIT + FACE.w / 2;
    let uy = FACE.h / 2 - ly / UNIT;
    if (ux < -margin || ux > FACE.w + margin || uy < -margin || uy > FACE.h + margin) return null;
    ux = Math.min(FACE.w, Math.max(0, ux));
    uy = Math.min(FACE.h, Math.max(0, uy));
    const point = new THREE.Vector3(lx, ly, domeAt(lx, ly, W, H)).applyMatrix4(group.matrixWorld);
    return { x: ux, y: uy, distance: t, point };
  }

  /** A point on the face, in the tablet's space, for clay coordinates (x, y), `lift` metres above it. */
  function surfacePoint(x, y, lift = 0, out = new THREE.Vector3()) {
    const lx = (x - FACE.w / 2) * UNIT;
    const ly = (FACE.h / 2 - y) * UNIT;
    return out.set(lx, ly, domeAt(lx, ly, W, H) + lift);
  }

  function dispose() {
    for (const m of [face, body]) { m.geometry.dispose(); m.material.dispose(); }
    normalMap.dispose();
    albedo.dispose();
  }

  return { group, face, body, clay, update, pick, surfacePoint, dispose, width: W, height: H };
}
