// Draws solver output. Nothing here decides who wins: positions and stresses come from structures-core.mjs.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SHAPES, MATERIALS, wall } from './structures-core.mjs';

const DEPTH = 1.5, TALL = 4, GAP = 11.6, SEG = 4, HOT = new THREE.Color(0xff1408);
export function createView({ canvas, tags, note, blocks, state, LOOK, names, get, bindOrbit, pixelRatio, clamp }) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true });
  gl.setPixelRatio(pixelRatio(devicePixelRatio || 1, { cap: 2 })); gl.toneMapping = THREE.ACESFilmicToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 1, 300); scene.background = new THREE.Color(0x15171c); scene.fog = new THREE.Fog(0x15171c, 60, 190);
  const pm = new THREE.PMREMGenerator(gl); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); scene.environmentIntensity = 0.5;
  const sun = new THREE.DirectionalLight(0xfff1dd, 1.7); sun.position.set(-14, 26, 22); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 20, bottom: -14, near: 1, far: 80 }); sun.shadow.normalBias = 0.03; scene.add(sun);
  const steel = new THREE.MeshStandardMaterial({ color: 0x3b4048, metalness: 0.8, roughness: 0.4 }), glass = new THREE.MeshStandardMaterial({ color: 0x9fd8e6, metalness: 0, roughness: 0.1, transparent: true, opacity: 0.22, depthWrite: false });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 1, metalness: 0 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const units = names.map((k, i) => {
    const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
    const top = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), steel), base = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), steel); top.castShadow = base.castShadow = true;
    g.position.x = (i - 1) * GAP; g.add(mesh, top, base); scene.add(g);
    const tag = document.createElement('span'); tag.append(SHAPES[k].name, document.createElement('small')); tags.append(tag);
    return { k, g, mesh, mat, top, base, tag, b: blocks[k] };
  });
  const home = { yaw: -0.2, pitch: 0.13 }; let orbit = { ...home }, zoom = 1, queued = false, lost = false;
  const tubes = () => state.load === 'tubes';

  function build() {
    const [color, metal, rough] = LOOK[state.material];
    // One enlargement for all three sheets, so the movements can be compared fairly.
    const most = Math.max(...names.map((k) => get()[k].limit / get()[k].modulus)); zoom = 0.13 / most;
    note.textContent = `Movement drawn ${zoom >= 10 ? Math.round(zoom) : zoom.toFixed(1)} times larger than life. Redder walls are nearer their limit.`;
    for (const u of units) {
      u.mat.metalness = metal; u.mat.roughness = rough; u.color = new THREE.Color(color);
      const { b } = u, W = b.width, H = b.height, t = wall(u.k, state.rho).t, raw = get()[u.k].raw;
      u.pieces = raw ? raw.pieces : b.walls.map(([p, q], w) => ({ w, p: b.nodes[p], q: b.nodes[q], d: [0, 0, 0, 0, 0, 0] })); u.t = t;
      const n = u.pieces.length * SEG * 24, geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      u.mesh.geometry.dispose(); u.mesh.geometry = geo;
      u.mesh.rotation.x = tubes() ? -Math.PI / 2 : 0; u.mesh.position.set(-W / 2, 0.4, tubes() ? H / 2 : -DEPTH / 2);
      u.top.material = tubes() ? glass : steel; u.top.scale.set(W + 1, 0.4, tubes() ? H + 1 : DEPTH + 0.8); u.base.scale.copy(u.top.scale); u.base.position.y = 0.2;
    }
  }
  function update(stress) {
    for (const u of units) {
      const r = get()[u.k], s = Math.min(stress, r.limit), broke = stress >= r.limit, H = u.b.height, E = MATERIALS[state.material].E;
      const strain = (s / r.modulus) * zoom, move = tubes() ? strain * TALL : r.raw ? strain * H : 0; // displayed plate movement
      const depth = tubes() ? TALL - move : DEPTH, P = u.mesh.geometry.attributes.position, C = u.mesh.geometry.attributes.color; let i = 0;
      const actual = r.raw ? (s / (r.modulus)) * H * E : 0, limit = MATERIALS[state.material].yield, c = new THREE.Color(), worst = r.raw ? Math.max(...r.raw.axial.map((v) => -v)) : 1; // hardest-squeezed wall
      const put = (x, y, z) => { P.array[i] = x; P.array[i + 1] = y; P.array[i + 2] = z; C.array[i] = c.r; C.array[i + 1] = c.g; C.array[i + 2] = c.b; i += 3; };
      const quad = (a, b, d, e) => { put(...a); put(...b); put(...d); put(...a); put(...d); put(...e); };
      for (const { w, p, q, d } of u.pieces) {
        const hot = r.raw ? Math.max(r.raw.stress[w] * actual / limit, s / r.buckleAt * Math.max(0, -r.raw.axial[w]) / worst) : s / r.limit;
        c.copy(u.color).lerp(HOT, clamp(hot, 0, 1) ** 1.4 * 0.95);
        const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy), cs = dx / L, sn = dy / L, m = move;
        const a1 = (cs * d[0] + sn * d[1]) * m, v1 = (-sn * d[0] + cs * d[1]) * m, a2 = (cs * d[3] + sn * d[4]) * m, v2 = (-sn * d[3] + cs * d[4]) * m, r1 = d[2] * m * L, r2 = d[5] * m * L;
        const at = (x) => { const x2 = x * x, x3 = x2 * x, a = L * x + a1 + (a2 - a1) * x, v = v1 * (1 - 3 * x2 + 2 * x3) + r1 * (x - 2 * x2 + x3) + v2 * (3 * x2 - 2 * x3) + r2 * (x3 - x2);
          const dv = (v1 * (6 * x2 - 6 * x) + r1 * (1 - 4 * x + 3 * x2) + v2 * (6 * x - 6 * x2) + r2 * (3 * x2 - 2 * x)) / L, k = Math.hypot(1, dv), h = u.t / 2;
          const X = p[0] + cs * a - sn * v, Y = p[1] + sn * a + cs * v, nx = (-sn - cs * dv) / k * h, ny = (cs - sn * dv) / k * h; return [X + nx, Y + ny, X - nx, Y - ny]; };
        let A = at(0);
        for (let j = 1; j <= SEG; j++) { const B = at(j / SEG);
          quad([A[0], A[1], 0], [A[0], A[1], depth], [B[0], B[1], depth], [B[0], B[1], 0]); quad([A[2], A[3], 0], [B[2], B[3], 0], [B[2], B[3], depth], [A[2], A[3], depth]);
          quad([A[0], A[1], depth], [A[2], A[3], depth], [B[2], B[3], depth], [B[0], B[1], depth]); quad([A[0], A[1], 0], [B[0], B[1], 0], [B[2], B[3], 0], [A[2], A[3], 0]); A = B; }
      }
      P.needsUpdate = C.needsUpdate = true; u.mesh.geometry.computeVertexNormals();
      u.top.position.set(state.load === 'slide' ? move : 0, 0.4 + (tubes() ? depth : H - (state.load === 'press' ? move : 0)) + 0.2, 0);
      u.tag.className = broke ? 'broke' : ''; u.tag.lastChild.textContent = broke ? r.mode : 'holding';
    }
    draw();
  }
  function draw() { if (!queued) { queued = true; requestAnimationFrame(render); } }
  function render() {
    queued = false; const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || lost) return;
    const s = gl.getSize(new THREE.Vector2()); if (s.x !== w || s.y !== h) gl.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix();
    const mid = tubes() ? 2 : 4.6, half = GAP * 1.5 + 0.6, tan = Math.tan(cam.fov * Math.PI / 360), dist = Math.max(half / (tan * cam.aspect), (tubes() ? 6.5 : 6.6) / tan) + 5, pitch = orbit.pitch + (tubes() ? 0.5 : 0);
    cam.position.set(Math.sin(orbit.yaw) * Math.cos(pitch) * dist, mid + Math.sin(pitch) * dist, Math.cos(orbit.yaw) * Math.cos(pitch) * dist); cam.lookAt(0, mid - 0.6, 0);
    gl.render(scene, cam);
    for (const u of units) { const v = new THREE.Vector3(u.g.position.x, -0.5, tubes() ? u.b.height / 2 + 1 : DEPTH / 2 + 0.6).project(cam); u.tag.style.left = `${clamp((v.x + 1) / 2 * w, 44, w - 44)}px`; u.tag.style.top = `${Math.min(h - 44, (1 - v.y) / 2 * h + 4)}px`; }
  }
  bindOrbit(canvas, { move: (dx, dy) => { orbit = { yaw: clamp(orbit.yaw - dx * 0.008, -1.1, 1.1), pitch: clamp(orbit.pitch + dy * 0.006, 0.03, 0.8) }; draw(); }, reset: () => { orbit = { ...home }; draw(); } });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; }); canvas.addEventListener('webglcontextrestored', () => { lost = false; draw(); });
  new ResizeObserver(draw).observe(canvas);
  return { build, update };
}
