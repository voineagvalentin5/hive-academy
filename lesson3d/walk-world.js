// The walkable model of a lesson, without a page, a renderer or a VR session: the lesson's own 3D model (the same model/*.glb the
// hologram uses) as parts that can be drawn two ways (the Hologram, light on the dark; the Solid, shaded and lit), where a walker
// can stand and what stops them (floors, steps, walls), what a ray points at, and which of the lesson's selections each part
// belongs to. It adds nothing to the page and reads nothing from it: lesson3d/walk.js and the Hive Academy HUD's walk scene (a
// headset session that never leaves the HUD) both build on it, each with its own controls.
//
//   const W = await createWalkWorld({ world, config, glbUrl, candidates, pos });
//   scene.add(W.group);                        // everything it draws; the host places the walker's eyes in it
//   W.place(config.spots.main)                 // stands the walker (pos, a Vector3 the host owns) on a spot; returns the yaw to face
//   W.move(dx, dz)                             // one step along the floor, sliding along walls; pos follows the ground
//   W.paint(sel, hover)                        // lights up a selection and what the pointer is over
//   W.hitAt(origin, direction)                 // the part a ray hits and how far (W.partAt: the part alone), then W.selFor(part, here) the selection it belongs to
//   W.update(seconds, reduceMotion)            // every frame: the scan lines and the sweeping beam
//
// A host that hands over its renderer also gets the scenery a lesson builds round its model (walk-config.js `environment`: a river
// valley, hills, the sun's shadows, the light in a tent). That scenery changes the renderer; W.dispose() puts it back as it was.
//
// All positions are in the model's own metres and axes (the lesson's model/*.json, its walk-config.js). Three.js is the copy the
// page's import map names. Nothing is sent anywhere.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createSolid } from './walk-solid.js';

const CLEAR = { solid: 0x9fb3c8, holo: 0x0b0c0f };
const SQUARE = 90; // metres: the squares a wood is cut into, so that only the trees in view are drawn

/**
 * @param {object} o
 * @param {object} o.world       the lesson's world.js (its default export): parts, shapes, stations, model, dir
 * @param {object} o.config      the lesson's walk-config.js (its default export)
 * @param {string} o.glbUrl      where the model is (absolute), so that a host can take it from the lesson's own site
 * @param {string[]} [o.candidates]  the selections the lesson offers (the data-part of its buttons), each a text parts.parse() reads
 * @param {THREE.Vector3} o.pos  the walker's feet: the host owns it, floor and wall queries read it, move() and place() set it
 * @param {THREE.WebGLRenderer} [o.renderer]  the host's renderer, for the lesson's scenery; without it the model stands on its own ground
 */
export async function createWalkWorld({ world, config, glbUrl, candidates = [], pos, renderer = null }) {
  const P = world.parts;
  const stationOf = P.stationOf || (() => null);
  const group = new THREE.Group();
  group.name = 'walk-world';
  // the Solid look keeps its sky, lights and fog in a scene of its own: a stand-in takes them into the group, and holds the fog
  // for the host to put where it likes (a scene's fog is the scene's, not the group's)
  const sceneLike = { fog: null, add: (o) => group.add(o) };
  const ray = new THREE.Raycaster();

  // the holographic look: the same Fresnel fill, scan lines and sweeping beam as lesson3d/holo.js, fading with distance
  const shared = { uTime: { value: 0 }, uFar: { value: config.far || 260 }, uBeamY: { value: -999 } };
  const VERT = `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const FADE = `float fade = 1.0 - smoothstep(uFar * 0.35, uFar, length(cameraPosition - vW));`;
  const FILL = `uniform vec3 uColor; uniform float uAlpha; uniform float uTime; uniform float uFar; uniform float uBeamY; varying vec3 vW;
      void main() { ${FADE}
        vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); float f = 1.0 - abs(dot(n, normalize(cameraPosition - vW)));
        float rim = pow(f, 2.0); float scan = 0.62 + 0.38 * sin(vW.y * 14.0 - uTime * 2.2);
        float beam = exp(-pow((vW.y - uBeamY) / 0.35, 2.0));
        gl_FragColor = vec4(uColor * (0.8 + 0.6 * rim + beam), uAlpha * fade * ((0.10 + 0.55 * rim) * scan + beam * 0.45)); }`;
  const LINE = `uniform vec3 uColor; uniform float uAlpha; uniform float uTime; uniform float uFar; uniform float uBeamY; varying vec3 vW;
      void main() { ${FADE} float scan = 0.72 + 0.28 * sin(vW.y * 14.0 - uTime * 2.2);
        float beam = exp(-pow((vW.y - uBeamY) / 0.35, 2.0));
        gl_FragColor = vec4(uColor * (1.0 + beam), uAlpha * fade * (scan + beam * 0.9)); }`;
  const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
  const CYAN = new THREE.Color(0.30, 0.89, 1.0);
  const AMBER = new THREE.Color(1.0, 0.80, 0.38);
  const mat = (frag, extra = {}) => new THREE.ShaderMaterial({ uniforms: { ...shared, uColor: { value: CYAN.clone() }, uAlpha: { value: 0 }, ...extra }, vertexShader: VERT, fragmentShader: frag, ...additive });

  function baseWeights(p) {
    if (p.role === 'ground') return { f: 0, l: 0.13 };
    if (p.role === 'relief') return { f: 0, l: 0.1 };
    if (p.wire) return { f: 0, l: 0.2 };
    if (p.role === 'cover') return p.layer === 1 ? { f: 0.02, l: 0.16 } : { f: 0, l: 0.06 };
    if (config.floors.test(p.name)) return { f: 0.04, l: 0.32 };
    return { f: 0.09, l: 0.5 };
  }

  // --- the model: one part for each mesh, drawn as a fill and as lines ----------------------------------------------------
  const gltf = await new GLTFLoader().loadAsync(glbUrl);
  gltf.scene.updateMatrixWorld(true);
  const parts = [];
  const floors = [];
  const solids = [];
  let tris = 0;
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const geom = o.geometry.clone().applyMatrix4(o.matrixWorld);
    geom.computeBoundingBox();
    tris += (geom.index ? geom.index.count : geom.attributes.position.count) / 3;
    const p = { name: o.name, geom, box: geom.boundingBox.clone(), ...world.shapes.classify(o.name) };
    p.fill = new THREE.Mesh(geom, mat(FILL));
    p.fill.userData.part = p;
    const wire = p.wire || p.role === 'ground';
    p.lines = new THREE.LineSegments(wire ? new THREE.WireframeGeometry(geom) : new THREE.EdgesGeometry(geom, 25), mat(LINE));
    p.base = baseWeights(p);
    p.fill.visible = p.base.f > 0;
    p.lines.raycast = () => {}; // only the fills are hit
    group.add(p.fill, p.lines);
    parts.push(p);
    if (config.floors.test(o.name)) floors.push(p.fill);
    if (!config.passable.test(o.name)) solids.push(p);
    for (const g of config.ghosts || []) if (g.re.test(o.name)) p.ghostAbove = g.above; // walked through by a walker standing this high (e.g. inside a channel cut in it)
  });

  // the Solid look, and the switch between it and the Hologram
  const solid = createSolid({ parts, config, scene: sceneLike, camera: null });
  // The scenery belongs to the Solid look (it is added to the same group, so it comes and goes with it). It turns on shadows and clipping
  // on the renderer and may listen to its page: a page keeps both for good, a host that comes and goes gets them back in dispose().
  const rendererWas = renderer && { shadows: renderer.shadowMap.enabled, shadowType: renderer.shadowMap.type, clipping: renderer.localClippingEnabled };
  const gone = new AbortController();
  if (renderer) config.environment?.({ parts, scene: sceneLike, renderer, signal: gone.signal });
  // A wood of thousands of trees is one mesh with one bound: all of it is drawn whenever any of it is in view. Cut into squares of the
  // ground it looks the same, and what is behind the walker is not drawn. A headset draws everything twice, so it needs this most.
  for (const wood of (parts.find((p) => p.solid)?.solid.parent.children ?? []).filter((o) => o.isInstancedMesh && o.count > 1000)) {
    const squares = new Map(); // "x,z" of a square -> which of the wood's instances stand in it
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    for (let i = 0; i < wood.count; i++) {
      wood.getMatrixAt(i, m);
      const k = `${Math.floor(m.elements[12] / SQUARE)},${Math.floor(m.elements[14] / SQUARE)}`;
      if (!squares.has(k)) squares.set(k, []);
      squares.get(k).push(i);
    }
    for (const list of squares.values()) {
      const some = new THREE.InstancedMesh(wood.geometry, wood.material, list.length);
      list.forEach((i, n) => {
        wood.getMatrixAt(i, m); some.setMatrixAt(n, m);
        if (wood.instanceColor) { wood.getColorAt(i, c); some.setColorAt(n, c); }
      });
      Object.assign(some, { name: wood.name, castShadow: wood.castShadow, receiveShadow: wood.receiveShadow, raycast: wood.raycast });
      wood.parent.add(some);
    }
    wood.removeFromParent();
    wood.dispose(); // its own list of places only: the squares share its shape and its material
  }
  let look = 'solid';
  // a fine floor grid round the walker, for a sense of the floor and of moving over it (worlds whose floor is flat)
  let grid = null;
  if (config.grid) {
    const pts = [];
    const R = config.grid.r || 30;
    for (let i = -R; i <= R; i++) { pts.push(-R, 0, i, R, 0, i, i, 0, -R, i, 0, R); }
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const gm = new THREE.ShaderMaterial({ uniforms: { ...shared, uColor: { value: CYAN.clone() }, uAlpha: { value: 0.16 }, uR: { value: R * 0.8 } }, vertexShader: VERT,
      fragmentShader: `uniform vec3 uColor; uniform float uAlpha; uniform float uR; varying vec3 vW; void main() { float d = length(cameraPosition.xz - vW.xz); gl_FragColor = vec4(uColor, uAlpha * (1.0 - smoothstep(uR * 0.3, uR, d))); }`, ...additive });
    grid = new THREE.LineSegments(gg, gm);
    grid.frustumCulled = false;
    grid.onBeforeRender = () => { grid.position.set(Math.round(pos.x), (config.grid.y ?? pos.y) + 0.005, Math.round(pos.z)); };
    group.add(grid);
  }

  // --- the selections a part belongs to -----------------------------------------------------------------------------
  function safe(f) { try { return f(); } catch { return null; } }
  const cands = new Map();
  const addCand = (text) => { const s = P.parse(text); if (s && !cands.has(P.key(s))) cands.set(P.key(s), s); };
  for (const c of candidates) {
    addCand(c);
    const k = c.split(':')[0];
    for (let n = 1; n <= 16; n++) addCand(`${k}:${n}`);
  }
  for (const o of config.objects) addCand(o);
  const members = new Map(); // key -> the parts it lights up
  for (const [k, s] of cands) members.set(k, parts.filter((p) => safe(() => world.shapes.membership(s, p)) === 'sel'));
  const objects = config.objects.map((t) => P.parse(t)).filter(Boolean).map((s) => {
    const box = new THREE.Box3();
    for (const p of members.get(P.key(s)) || []) box.union(p.box);
    return { sel: s, key: P.key(s), box };
  }).filter((o) => !o.box.isEmpty());
  const isObject = (s) => Boolean(s) && objects.some((o) => o.key === P.key(s));

  /** The most particular selection that lights this part up and can be shown from where the walker is (`here`: a station, or null). */
  function selFor(p, here = null) {
    let best = null;
    let size = Infinity;
    for (const [k, s] of cands) {
      const m = members.get(k);
      if (!m.includes(p) || m.length >= size) continue;
      if (world.stations && stationOf(s, here)) continue;
      best = s; size = m.length;
    }
    return best;
  }

  // --- where a walker can stand, and what stops them ----------------------------------------------------------------
  const cellCache = new Map();
  function heightsAt(x, z) { // every floor surface above this spot, highest first
    const k = `${Math.round(x * 4)},${Math.round(z * 4)}`;
    let h = cellCache.get(k);
    if (!h) {
      ray.set(new THREE.Vector3(x, 2000, z), new THREE.Vector3(0, -1, 0));
      ray.far = 4000;
      const near = floors.filter((f) => { const b = f.userData.part.box; return x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z; });
      // each surface with how level it is (the up part of its normal): a slope steeper than about 53° is not stood on
      h = ray.intersectObjects(near, false).map((i) => ({ y: i.point.y, ny: i.face ? Math.abs(i.face.normal.y) : 1 }));
      for (const pad of config.pads || []) if (x >= pad.x[0] && x <= pad.x[1] && z >= pad.z[0] && z <= pad.z[1]) h.push({ y: pad.y, ny: 1 }); // flat floors the model draws no ground for
      if (cellCache.size > 60000) cellCache.clear();
      cellCache.set(k, h);
    }
    return h;
  }
  function floorAt(x, z, ref, up = config.stepUp) { // the highest floor a walker at height ref can stand on here, or null
    const b = config.bounds;
    if (x < b.x[0] || x > b.x[1] || z < b.z[0] || z > b.z[1]) return null;
    let best = null;
    for (const { y: h, ny } of heightsAt(x, z)) if (ny >= (config.minLevel ?? 0.6) && h <= ref + up && (best === null || h > best)) best = h;
    if (best === null || ref - best > config.maxDrop) return null;
    if (config.minFloorY !== undefined && best < config.minFloorY) return null; // e.g. a riverbed under the water
    return best;
  }
  const dirV = new THREE.Vector3();
  const origin = new THREE.Vector3();
  function blocked(x, z, y, dx, dz) { // the wall in the way of a step, as { d, n } (distance, flat normal), or null
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) return null;
    for (const d of config.doors || []) { // a doorway the model draws closed: a walker passes through it
      const nx = x + dx, nz = z + dz;
      if (nx >= d.x[0] && nx <= d.x[1] && nz >= d.z[0] && nz <= d.z[1]) return null;
    }
    dirV.set(dx / len, 0, dz / len);
    const reach = len + config.radius;
    const near = solids.filter((p) => !(p.ghostAbove !== undefined && y >= p.ghostAbove) && x > p.box.min.x - reach - 1 && x < p.box.max.x + reach + 1 && z > p.box.min.z - reach - 1 && z < p.box.max.z + reach + 1 && y + 1.4 > p.box.min.y && y + 0.4 < p.box.max.y).map((p) => p.fill);
    if (!near.length) return null;
    let hit = null;
    for (const hgt of [0.45, 1.3]) {
      origin.set(x, y + hgt, z);
      ray.set(origin, dirV);
      ray.far = reach;
      const h = ray.intersectObjects(near, false)[0];
      if (h && (!hit || h.distance < hit.d)) {
        const n = h.face ? h.face.normal.clone() : dirV.clone().negate();
        n.y = 0;
        if (n.lengthSq() < 1e-6) n.copy(dirV).negate();
        n.normalize();
        if (n.dot(dirV) > 0) n.negate();
        hit = { d: h.distance, n };
      }
    }
    return hit;
  }
  /** One step of the walker along the floor (dx, dz metres), sliding along a wall in the way; pos follows the ground under it. */
  function move(dx, dz) {
    for (let i = 0; i < 2; i++) {
      const hit = blocked(pos.x, pos.z, pos.y, dx, dz);
      if (!hit) break;
      const push = dx * hit.n.x + dz * hit.n.z; // slide along the wall
      dx -= hit.n.x * push; dz -= hit.n.z * push;
      if (i === 1 && blocked(pos.x, pos.z, pos.y, dx, dz)) return false;
    }
    const h = floorAt(pos.x + dx, pos.z + dz, pos.y);
    if (h === null) return false;
    pos.x += dx; pos.z += dz;
    pos.y = h;
    return true;
  }
  /** Stand the walker on one of the lesson's spots. Returns the yaw (radians) that faces the way the spot looks, or null for none. */
  function place(spot) {
    if (!spot) return null;
    const top = heightsAt(spot.x, spot.z).map((h) => h.y).filter((y) => spot.y === undefined || y <= spot.y + 0.3); // spot.y: a floor under others
    pos.set(spot.x, top.length ? Math.max(...top) : 0, spot.z);
    cellCache.clear();
    return spot.look ? Math.atan2(-(spot.look[0] - spot.x), -(spot.look[1] - spot.z)) : null;
  }
  /** The nearest of the lesson's objects (the ark, the lampstand...) within maxD metres of the walker on a floor they can reach, or null. */
  function nearestObject(maxD, here = null) {
    let best = null;
    let bd = maxD;
    for (const o of objects) {
      if (world.stations && stationOf(o.sel, here)) continue;
      if (pos.y + 2.2 < o.box.min.y || pos.y - 0.5 > o.box.max.y) continue;
      const dx = Math.max(o.box.min.x - pos.x, 0, pos.x - o.box.max.x);
      const dz = Math.max(o.box.min.z - pos.z, 0, pos.z - o.box.max.z);
      const d = Math.hypot(dx, dz);
      if (d < bd) { bd = d; best = { ...o, d }; }
    }
    return best;
  }

  // --- what a ray points at, and how the parts are lit ----------------------------------------------------------------
  const pickable = parts.filter((p) => p.role !== 'ground').map((p) => p.fill);
  /** The part a ray hits within config.reach metres, with how far away it is: { part, distance }, or null. */
  function hitAt(origin3, dir3) {
    ray.set(origin3, dir3);
    ray.far = config.reach || 120;
    const h = ray.intersectObjects(pickable, false)[0];
    return h ? { part: h.object.userData.part, distance: h.distance } : null;
  }
  /** The part a ray hits within config.reach metres, or null. */
  function partAt(origin3, dir3) {
    const h = hitAt(origin3, dir3);
    return h ? h.part : null;
  }
  /** Light up the parts of the selection `sel` and of what is under the pointer (`hover`), both selections or null. */
  function paint(sel = null, hover = null) {
    const lit = sel ? new Set(members.get(P.key(sel)) || []) : null;
    const hov = hover ? new Set(members.get(P.key(hover)) || []) : null;
    for (const p of parts) {
      let { f, l } = p.base;
      let color = CYAN;
      if (lit && lit.has(p)) {
        f = Math.max(f, p.wire ? 0 : 0.32); l = 1;
        color = safe(() => world.shapes.color && world.shapes.color(sel, p, 'sel')) === 'amber' ? AMBER : CYAN;
      } else if (hov && hov.has(p)) { f = Math.max(f, p.wire ? 0 : 0.2); l = Math.max(l, 0.85); }
      if (look === 'solid') { // shaded parts; the light lines only on what is selected or under the pointer
        const on = (lit && lit.has(p)) || (hov && hov.has(p));
        f = on && !p.wire ? 0.18 : 0;
        l = on ? (lit && lit.has(p) ? 1 : 0.8) : 0;
      }
      p.fill.material.uniforms.uAlpha.value = f;
      p.lines.material.uniforms.uAlpha.value = l;
      p.lines.visible = l > 0;
      p.fill.material.uniforms.uColor.value.copy(color);
      p.lines.material.uniforms.uColor.value.copy(color);
      p.fill.visible = f > 0;
    }
  }

  /** Choose the look, 'solid' or 'holo'. Call paint() afterwards. Returns the colour the view behind it should be cleared to. */
  function setLook(next) {
    look = next === 'holo' ? 'holo' : 'solid';
    solid.set(look === 'solid');
    if (grid) grid.visible = look === 'holo';
    return CLEAR[look];
  }
  setLook(look);
  paint();

  return {
    group,
    parts,
    objects,
    isObject,
    selFor,
    members: (s) => members.get(P.key(s)) || [],
    heightsAt,
    floorAt,
    blocked,
    move,
    place,
    nearestObject,
    partAt,
    hitAt,
    paint,
    setLook,
    get look() { return look; },
    get clear() { return CLEAR[look]; },
    /** The fog the Solid look wants on the scene (null in the Hologram): the scene is the host's, so the host sets it. */
    get fog() { return sceneLike.fog; },
    get tris() { return Math.round(tris); },
    get solidTris() { return solid.tris; },
    /** Every frame: the scan lines and the sweeping beam (seconds since any fixed moment). */
    update(seconds, reduceMotion = false) {
      shared.uTime.value = seconds;
      shared.uBeamY.value = reduceMotion ? -999 : ((seconds % 9) / 9) * 14 - 2;
    },
    /** Let go of everything it holds on the GPU and on the page, and leave the renderer as it was found. */
    dispose() {
      gone.abort();
      group.removeFromParent();
      group.traverse((o) => {
        o.geometry?.dispose();
        for (const m of [o.material ?? []].flat()) {
          for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); // a weave drawn for a curtain
          m.dispose();
        }
        if (o.isInstancedMesh || o.isLight) o.dispose(); // trees and stones; a light lets go of its shadow map
      });
      if (rendererWas) {
        renderer.shadowMap.enabled = rendererWas.shadows;
        renderer.shadowMap.type = rendererWas.shadowType;
        renderer.localClippingEnabled = rendererWas.clipping;
      }
      cellCache.clear();
    },
  };
}
