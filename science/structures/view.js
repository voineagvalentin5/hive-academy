// Draws solver output. Nothing here decides who wins: movements, stresses and buckled shapes come from structures-core.mjs.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SHAPES, MATERIALS, fill, crinkledShape } from './structures-core.mjs';

const DEPTH = 1.6, TALL = 4, GAP = 11.4, HOT = new THREE.Color(0xff1206);
// Cubic beam shape from end movements [u, v, turn]: sliding along the wall, moving across it, and slope.
const bent = (e, cs, sn, L) => {
  const a1 = cs * e[0] + sn * e[1], v1 = -sn * e[0] + cs * e[1], a2 = cs * e[3] + sn * e[4], v2 = -sn * e[3] + cs * e[4], r1 = e[2] * L, r2 = e[5] * L;
  return (x) => { const y = x * x, z = y * x; return [a1 + (a2 - a1) * x, v1 * (1 - 3 * y + 2 * z) + r1 * (x - 2 * y + z) + v2 * (3 * y - 2 * z) + r2 * (z - y), (v1 * (6 * y - 6 * x) + r1 * (1 - 4 * x + 3 * y) + v2 * (6 * x - 6 * y) + r2 * (3 * y - 2 * x)) / L, 0]; };
};

/** Walls as closed boxes with two morph targets: [0] the movement for one unit of plate travel, [1] the buckled shape. */
function sheet(walls, half, seg, levels) {
  const pos = [], nor = [], m0 = [], m1 = [], n0 = [], n1 = [], index = [], ranges = [];
  for (const { p, q, w, fields } of walls) {
    const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy), cs = dx / L, sn = dy / L, start = pos.length / 3, S = seg + 1, Z = levels.length;
    const put = (x, z, s, cap) => { // s: which face; cap: -1 back, 1 front, 0 side
      pos.push(p[0] + dx * x - sn * s * half, p[1] + dy * x + cs * s * half, z); nor.push(cap ? 0 : -sn * s, cap ? 0 : cs * s, cap);
      fields.forEach((f, i) => { const [a, v, slope, rise] = f(x, z), t = a - s * half * slope; (i ? m1 : m0).push(cs * t - sn * v, sn * t + cs * v, 0); (i ? n1 : n0).push(cap ? 0 : -s * slope * cs, cap ? 0 : -s * slope * sn, cap ? 0 : -s * rise); });
    };
    for (const s of [1, -1]) { const o = pos.length / 3; for (const z of levels) for (let j = 0; j < S; j++) put(j / seg, z, s, 0);
      for (let k = 0; k < Z - 1; k++) for (let j = 0; j < seg; j++) { const a = o + k * S + j, b = a + S; s > 0 ? index.push(a, b, a + 1, a + 1, b, b + 1) : index.push(a, a + 1, b, a + 1, b + 1, b); } }
    for (const cap of [1, -1]) { const o = pos.length / 3; for (const s of [-1, 1]) for (let j = 0; j < S; j++) put(j / seg, cap > 0 ? levels[Z - 1] : levels[0], s, cap);
      for (let j = 0; j < seg; j++) { const a = o + j, b = a + S; cap > 0 ? index.push(a, a + 1, b, a + 1, b + 1, b) : index.push(a, b, a + 1, a + 1, b, b + 1); } }
    ranges.push([w, start, pos.length / 3]);
  }
  const g = new THREE.BufferGeometry(), at = (v) => new THREE.Float32BufferAttribute(v, 3);
  g.setAttribute('position', at(pos)); g.setAttribute('normal', at(nor)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.length), 3)); g.setIndex(index);
  g.morphAttributes.position = [at(m0), at(m1)]; g.morphAttributes.normal = [at(n0), at(n1)]; g.morphTargetsRelative = true; g.userData.ranges = ranges;
  return g;
}

export function createView({ canvas, tags, note, blocks, state, LOOK, names, get, bindOrbit, pixelRatio, clamp }) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.setPixelRatio(pixelRatio(devicePixelRatio || 1, { cap: 2 })); gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 1, 400), FAR = 0x1c2028; scene.background = new THREE.Color(FAR); scene.fog = new THREE.Fog(FAR, 62, 150);
  const studio = () => { const pm = new THREE.PMREMGenerator(gl); scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture; pm.dispose(); }; studio(); scene.environmentIntensity = 0.55;
  const key = new THREE.DirectionalLight(0xfff0dc, 2.1); key.position.set(-14, 24, 20); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.normalBias = 0.03;
  Object.assign(key.shadow.camera, { left: -30, right: 30, top: 20, bottom: -14, near: 1, far: 80 }); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fc4ff, 0.9); rim.position.set(16, 12, -18); scene.add(rim);
  const pool = new THREE.SpotLight(0xffe7c6, 900, 90, 0.55, 1, 1.6); pool.position.set(-6, 34, 6); pool.target.position.set(0, 0, 2); scene.add(pool, pool.target);
  const steel = new THREE.MeshStandardMaterial({ color: 0x4a505a, metalness: 0.9, roughness: 0.32 }), glass = new THREE.MeshStandardMaterial({ color: 0xbfe6f0, metalness: 0, roughness: 0.06, transparent: true, opacity: 0.16, depthWrite: false });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: 0.62, metalness: 0.2 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const units = names.map((k, i) => {
    const g = new THREE.Group(), mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide }), mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
    const top = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), steel), base = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), steel); top.castShadow = base.castShadow = base.receiveShadow = true;
    g.add(mesh, top, base); scene.add(g);
    const tag = document.createElement('span'); tag.append(SHAPES[k].name, document.createElement('small')); tags.append(tag);
    return { k, g, mesh, mat, top, base, tag, b: blocks[k], tint: new THREE.Color() };
  });
  const home = { yaw: -0.26, pitch: 0.16 }; let orbit = { ...home }, zoom = 1, queued = false, lost = false;
  const tubes = () => state.load === 'tubes';

  function build() {
    const [color, metal, rough, coat] = LOOK[state.material];
    scene.environmentIntensity = tubes() ? 0.2 : 0.55; // less light from all round, so that the tubes look deep
    // One enlargement for all the sheets, so their movements can be compared.
    zoom = 0.13 / Math.max(...names.map((k) => get()[k].limit / get()[k].modulus));
    note.textContent = `Movement drawn ${zoom >= 10 ? Math.round(zoom) : zoom.toFixed(1)} times larger than life. Redder walls are nearer their limit.`;
    for (const u of units) {
      Object.assign(u.mat, { metalness: metal, roughness: rough, clearcoat: coat || 0, clearcoatRoughness: 0.35 }); u.tint.set(color);
      const { b } = u, W = b.width, H = b.height, half = fill(b, state.rho) / 2, raw = get()[u.k].raw; let geometry;
      if (raw) {
        let steep = 0; u.squeezed = Math.max(...raw.axial.map((v) => -v), 1e-12);
        const walls = raw.pieces.map(({ w, p, q, move, buckled }) => { const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy), cs = dx / L, sn = dy / L;
          steep = Math.max(steep, Math.abs(buckled[2]), Math.abs(buckled[5]), Math.abs(-sn * (buckled[3] - buckled[0]) + cs * (buckled[4] - buckled[1])) / L);
          return { p, q, w, fields: [bent(move, cs, sn, L), bent(buckled, cs, sn, L)] }; });
        u.reach = Math.min(1.1, 0.5 / steep); geometry = sheet(walls, half, 4, [0, DEPTH]);
      } else {
        const { turn, half: wave } = crinkledShape(b), waves = Math.round(TALL / wave), rows = waves * 5, l = SHAPES[u.k].l, still = () => [0, 0, 0, 0];
        geometry = sheet(b.walls.map(([i, j], w) => ({ w, p: b.nodes[i], q: b.nodes[j], fields: [still, (x, z) => { const c = Math.PI * waves / TALL, up = Math.sin(c * z), f = bent([0, 0, turn[i], 0, 0, turn[j]], 1, 0, l)(x); return [0, f[1] * up, f[2] * up, f[1] * c * Math.cos(c * z)]; }] })), half, 4, Array.from({ length: rows + 1 }, (_, r) => TALL * r / rows));
        u.reach = 0.55;
      }
      u.mesh.geometry.dispose(); u.mesh.geometry = geometry; u.mesh.updateMorphTargets();
      u.mesh.rotation.x = tubes() ? -Math.PI / 2 : 0; u.mesh.position.set(-W / 2, 0.4, tubes() ? H / 2 : -DEPTH / 2);
      u.top.material = tubes() ? glass : steel; u.top.castShadow = !tubes(); u.top.scale.set(W + 1, 0.4, tubes() ? H + 1 : DEPTH + 0.9); u.base.scale.copy(u.top.scale); u.base.position.y = 0.2;
    }
  }
  const c = new THREE.Color();
  function update(stress) {
    for (const u of units) {
      const r = get()[u.k], s = Math.min(stress, r.limit), broke = stress >= r.limit, H = u.b.height, m = MATERIALS[state.material];
      const strain = (s / r.modulus) * zoom, travel = strain * (tubes() ? TALL : H), actual = (s / r.modulus) * H * m.E;
      // The buckled shape grows in over the last few per cent of push. Theory gives its shape, not its size.
      const gone = broke && /buckle|crinkle/.test(r.mode) ? clamp((stress / r.limit - 1) / 0.07, 0, 1) : 0;
      u.mesh.morphTargetInfluences[0] = tubes() ? 0 : travel; u.mesh.morphTargetInfluences[1] = gone * u.reach; u.mesh.scale.z = tubes() ? 1 - strain : 1;
      const paint = u.mesh.geometry.attributes.color, a = paint.array;
      for (const [w, from, to] of u.mesh.geometry.userData.ranges) {
        const hot = r.raw ? Math.max(r.raw.stress[w] * actual / m.yield, s / r.buckleAt * Math.max(0, -r.raw.axial[w]) / u.squeezed) : s / r.limit;
        c.copy(u.tint).lerp(HOT, clamp(hot, 0, 1) ** 1.5 * 0.92); for (let i = from * 3; i < to * 3; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; }
      }
      paint.needsUpdate = true;
      u.top.position.set(state.load === 'slide' ? travel : 0, 0.6 + (tubes() ? TALL - travel : H - (state.load === 'press' ? travel : 0)), 0);
      const cls = broke ? 'broke' : '', text = broke ? r.mode : 'holding'; if (u.tag.className !== cls) u.tag.className = cls; if (u.tag.lastChild.textContent !== text) u.tag.lastChild.textContent = text;
    }
    draw();
  }
  function draw() { if (!queued) { queued = true; requestAnimationFrame(render); } }
  // The nearest camera that still shows every plate, with room above for the note and below for the names.
  function frame(units, pitch, w, h, first) {
    const tan = Math.tan(cam.fov * Math.PI / 360), sideRoom = 1 - 36 / w, topRoom = 1 - (!first ? 24 : w < 520 ? 104 : 76) / h, lowRoom = 1 - 116 / h;
    const [sy, cy, sp, cp] = [Math.sin(orbit.yaw), Math.cos(orbit.yaw), Math.sin(pitch), Math.cos(pitch)], points = [];
    for (const u of units) { const W = (u.b.width + 1) / 2, D = tubes() ? (u.b.height + 1) / 2 : (DEPTH + 0.9) / 2, top = tubes() ? TALL + 0.8 : u.b.height + 0.8; for (const x of [-W, W]) for (const z of [-D, D]) for (const y of [0, top]) points.push([u.g.position.x + x, y, z]); }
    let low = -2, up = 12, dist = 0, mid = 0;
    for (let i = 0; i < 24; i++) {
      mid = (low + up) / 2; let above = 0, below = 0, side = 0;
      for (const [x, y, z] of points) { const near = (x * sy + z * cy) * cp + (y - mid) * sp, right = x * cy - z * sy, rise = (y - mid) * cp - (x * sy + z * cy) * sp; side = Math.max(side, near + Math.abs(right) / (tan * cam.aspect * sideRoom)); if (rise > 0) above = Math.max(above, near + rise / (tan * topRoom)); else below = Math.max(below, near - rise / (tan * lowRoom)); }
      dist = Math.max(side, above, below); if (above > below) low = mid; else up = mid;
    }
    return { dist, mid };
  }
  function render() {
    queued = false; const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || lost) return;
    const size = gl.getSize(new THREE.Vector2()); if (size.x !== w || size.y !== h) gl.setSize(w, h, false);
    // Side by side when there is room. On a phone, two rows of two, drawn one above the other from the same angle and distance.
    const rows = w < 620 ? [units.slice(0, 2), units.slice(2)] : [units], H = h / rows.length, pitch = orbit.pitch + (tubes() ? 0.5 : 0);
    for (const row of rows) row.forEach((u, i) => { u.g.position.x = (i - (row.length - 1) / 2) * GAP; });
    cam.aspect = w / H; cam.updateProjectionMatrix(); gl.setScissorTest(rows.length > 1);
    const { dist, mid } = frame(units, pitch, w, H, true);
    cam.position.set(Math.sin(orbit.yaw) * Math.cos(pitch) * dist, mid + Math.sin(pitch) * dist, Math.cos(orbit.yaw) * Math.cos(pitch) * dist); cam.lookAt(0, mid, 0);
    scene.fog.near = dist + 8; scene.fog.far = dist + 95;
    rows.forEach((row, r) => {
    for (const u of units) u.g.visible = row.includes(u);
    gl.setViewport(0, h - (r + 1) * H, w, H); gl.setScissor(0, h - (r + 1) * H, w, H); gl.render(scene, cam);
    for (const u of row) { const v = new THREE.Vector3(u.g.position.x, -0.5, tubes() ? u.b.height / 2 + 1 : DEPTH / 2 + 0.7).project(cam); u.tag.style.left = `${clamp((v.x + 1) / 2 * w, 44, w - 44)}px`; u.tag.style.top = `${r * H + Math.min(H - 46, (1 - v.y) / 2 * H + 6)}px`; }
    });
  }
  bindOrbit(canvas, { move: (dx, dy) => { orbit = { yaw: clamp(orbit.yaw - dx * 0.008, -1.1, 1.1), pitch: clamp(orbit.pitch + dy * 0.006, 0.03, 0.8) }; draw(); }, reset: () => { orbit = { ...home }; draw(); } });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; }); canvas.addEventListener('webglcontextrestored', () => { lost = false; studio(); draw(); });
  new ResizeObserver(draw).observe(canvas);
  return { build, update };
}
