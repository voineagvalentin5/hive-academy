// Walk mode: the lesson's own 3D model (the same model/*.glb the hologram uses), drawn as light at full human size, that a
// visitor walks through, on a desktop (click, then W A S D or the arrow keys and the mouse), a phone (the stick and a drag) or a
// VR headset (Enter VR: the left stick walks, the right stick turns in steps and, pushed forward, aims a teleport arc).
//
// Two kinds of thing are in a lesson's model:
//   places   (the court, the tent, the plaza, the terraces): you walk in and around them;
//   objects  (the ark, the lampstand, the Intihuatana stone): you do not walk into them. Select one, or come close to it, and
//            it floats as a hologram in HUD space: on a screen, the lesson's own hologram panel floats over the view (drag to
//            turn it, scroll or pinch to zoom); in VR, a charcoal-and-gold panel floats near you with the hologram above it
//            (squeeze the grip to take hold of it and turn it with your hand).
// Which selections are objects, where a walker can stand and what they can pass through is in the lesson's walk-config.js,
// beside its world.js. The names, facts and Scripture a visitor reads are the lesson's own (parts.js through sections.js):
// walk mode adds no lesson text. It talks to the rest of the page only through the events viewer.js and sections.js already use
// (pdg:pick, pdg:set, pdg:go, pdg:stationed).
//
// Two looks (the switch over the view, V on a keyboard, Y on the left controller or the wrist panel in VR): Solid, the model
// shaded and lit with a colour per part (lesson3d/walk-solid.js), and Hologram, the model drawn as light. The choice is kept for
// the browser tab only (sessionStorage). Hurrying: Shift on a keyboard, the Run button or a double push on the stick on a phone,
// and in VR holding the left trigger while the left stick walks; all ease up to about 3.5 times walking pace.
//
// Three.js is the copy vendored in /tour/vendor. Nothing is sent anywhere.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createSolid } from './walk-solid.js?v=20261205pub';

const world = (await import(document.documentElement.dataset.world)).default;
let config = null;
try { config = (await import(new URL('walk-config.js?v=spots1', world.dir).href)).default; } catch { config = null; }
const host = document.getElementById('pano');
if (config && host && window.WebGLRenderingContext) setup();

function setup() {
  const P = world.parts;
  const DEG = Math.PI / 180;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  const stationOf = P.stationOf || (() => null);

  // --- the switch between the 360° view and Walk -------------------------------------------------------------------------
  const ui = el('div', 'walkui');
  ui.innerHTML = `
    <div class="walkui__switch" role="group" aria-label="View">
      <button type="button" class="walkui__opt" data-walk="pano" aria-pressed="true">360°</button>
      <button type="button" class="walkui__opt" data-walk="walk" aria-pressed="false">Walk</button>
    </div>`;
  host.appendChild(ui);
  const optPano = ui.querySelector('[data-walk="pano"]');
  const optWalk = ui.querySelector('[data-walk="walk"]');
  optPano.addEventListener('click', () => leave());
  optWalk.addEventListener('click', () => enter());

  let active = false;
  // A part chosen with its own button (the chips and stepper under the view, or a page's pins) rather than by walking up to it.
  // Where the lesson's walk-config names a place to stand for that part (partSpots), Walk takes the walker there: at once while
  // walking, or on the way in if the part was chosen in the 360° view.
  let chosen = null;
  document.addEventListener('pdg:set', (e) => { const d = e.detail || {}; chosen = d.sel && d.center ? d.sel : null; });
  let W = null; // the walk scene, built the first time Walk is chosen
  let building = null;
  const panel = document.getElementById('holo');
  const home = panel ? { parent: panel.parentNode, next: panel.nextSibling } : null;

  async function enter() {
    if (active) return;
    active = true;
    optWalk.setAttribute('aria-pressed', 'true');
    optPano.setAttribute('aria-pressed', 'false');
    host.classList.add('is-walk');
    document.documentElement.classList.add('walking');
    if (panel) { host.appendChild(panel); panel.classList.add('holo--hud'); }
    try {
      if (!W) { building = building || build(); W = await building; }
      if (!active) return;
      W.start();
      const r = host.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight) host.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
    } catch (err) {
      console.warn('walk:', err && err.message ? err.message : err);
      host.querySelector('.walk__msg').textContent = 'Walk mode could not start in this browser. The 360° view still works.';
    }
    const u = new URL(location.href); u.searchParams.set('walk', '1'); history.replaceState(null, '', u);
  }
  function leave() {
    if (!active) return;
    active = false;
    optWalk.setAttribute('aria-pressed', 'false');
    optPano.setAttribute('aria-pressed', 'true');
    host.classList.remove('is-walk');
    document.documentElement.classList.remove('walking');
    if (W) W.stop();
    if (panel && home) { home.parent.insertBefore(panel, home.next); panel.classList.remove('holo--hud'); }
    const u = new URL(location.href); u.searchParams.delete('walk'); history.replaceState(null, '', u);
    window.dispatchEvent(new Event('resize'));
  }
  // the parts of the overlay that only Walk shows
  const layer = el('div', 'walk');
  layer.innerHTML = `
    <canvas class="walk__canvas" tabindex="0" aria-label="Walk through the 3D model. Click, then use W A S D or the arrow keys to walk and the mouse to look; on a touch screen drag to look and use the stick to walk. Select a part to see it as a hologram."></canvas>
    <div class="walk__reticle" aria-hidden="true"></div>
    <p class="walk__tip" hidden></p>
    <p class="walk__msg" role="status">Building the walk…</p>
    <div class="walk__look" role="group" aria-label="Look">
      <button type="button" class="walk__lookopt" data-look="solid" aria-pressed="true">Solid</button>
      <button type="button" class="walk__lookopt" data-look="holo" aria-pressed="false">Hologram</button>
    </div>
    <label class="walk__go" hidden><span>Go to</span><select class="walk__goto"></select></label>
    <p class="walk__hint walk__hint--desk">Click to look · <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk · <kbd>Shift</kbd> run · <kbd>E</kbd> select · <kbd>V</kbd> look · double-click to jump · <kbd>Esc</kbd> let go</p>
    <p class="walk__hint walk__hint--touch">Drag to look · stick to walk · double-push the stick or Run to run · double-tap to jump</p>
    <div class="walk__btns">
      <button type="button" class="walk__btn walk__btn--full" aria-label="Full screen">Full screen</button>
      <button type="button" class="walk__btn walk__btn--vr" hidden>Enter VR</button>
    </div>
    <button type="button" class="walk__run" aria-pressed="false">Run</button>
    <div class="walk__joy" aria-hidden="true"><div class="walk__knob"></div></div>`;
  host.appendChild(layer);
  if (touch) host.classList.add('walk-touch');
  const $ = (s) => layer.querySelector(s);

  if (new URLSearchParams(location.search).get('walk') === '1') enter();

  // --- building the walk ---------------------------------------------------------------------------------------------
  async function build() {
    const canvas = $('.walk__canvas');
    const msg = $('.walk__msg');
    const tip = $('.walk__tip');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setClearColor(0x0b0c0f, 1);
    renderer.xr.enabled = true;
    renderer.xr.setReferenceSpaceType('local-floor');
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 3000);
    const rig = new THREE.Group(); // stands at the walker's feet; the camera is the eyes
    rig.add(camera);
    scene.add(rig);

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

    msg.textContent = 'Building the walk…';
    const gltf = await new GLTFLoader().loadAsync(new URL(world.model.glb, world.dir).href);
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
      scene.add(p.fill, p.lines);
      parts.push(p);
      if (config.floors.test(o.name)) floors.push(p.fill);
      if (!config.passable.test(o.name)) solids.push(p);
      for (const g of config.ghosts || []) if (g.re.test(o.name)) p.ghostAbove = g.above; // walked through by a walker standing this high (e.g. inside a channel cut in it)
    });
    // the Solid look, and the switch between it and the Hologram
    const solid = createSolid({ parts, config, scene, camera });
    config.environment?.({ parts, scene, renderer });
    const LOOK_KEY = 'ha-walk-look';
    let look = 'solid';
    try { look = sessionStorage.getItem(LOOK_KEY) === 'holo' ? 'holo' : 'solid'; } catch { /* storage off: Solid */ }
    const lookBtns = Array.from(layer.querySelectorAll('[data-look]'));
    function setLook(next) {
      look = next === 'holo' ? 'holo' : 'solid';
      try { sessionStorage.setItem(LOOK_KEY, look); } catch { /* storage off */ }
      solid.set(look === 'solid');
      renderer.setClearColor(look === 'solid' ? 0x9fb3c8 : 0x0b0c0f, 1);
      if (gridRef.grid) gridRef.grid.visible = look === 'holo';
      for (const b of lookBtns) b.setAttribute('aria-pressed', String(b.dataset.look === look));
      host.classList.toggle('walk-solid', look === 'solid');
      paint();
      vr.drawWrist();
    }
    lookBtns.forEach((b) => b.addEventListener('click', () => setLook(b.dataset.look)));
    const gridRef = { grid: null };
    function baseWeights(p) {
      if (p.role === 'ground') return { f: 0, l: 0.13 };
      if (p.role === 'relief') return { f: 0, l: 0.1 };
      if (p.wire) return { f: 0, l: 0.2 };
      if (p.role === 'cover') return p.layer === 1 ? { f: 0.02, l: 0.16 } : { f: 0, l: 0.06 };
      if (config.floors.test(p.name)) return { f: 0.04, l: 0.32 };
      return { f: 0.09, l: 0.5 };
    }

    // a faint gold ring on the floor where the walker stands, and the projector disc under a floating hologram
    const ringGeo = new THREE.RingGeometry(0.22, 0.25, 48).rotateX(-Math.PI / 2);
    // a fine floor grid round the walker, for a sense of the floor and of moving over it (worlds whose floor is flat)
    if (config.grid) {
      const pts = [];
      const R = config.grid.r || 30;
      for (let i = -R; i <= R; i++) { pts.push(-R, 0, i, R, 0, i, i, 0, -R, i, 0, R); }
      const gg = new THREE.BufferGeometry();
      gg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const gm = new THREE.ShaderMaterial({ uniforms: { ...shared, uColor: { value: CYAN.clone() }, uAlpha: { value: 0.16 }, uR: { value: R * 0.8 } }, vertexShader: VERT,
        fragmentShader: `uniform vec3 uColor; uniform float uAlpha; uniform float uR; varying vec3 vW; void main() { float d = length(cameraPosition.xz - vW.xz); gl_FragColor = vec4(uColor, uAlpha * (1.0 - smoothstep(uR * 0.3, uR, d))); }`, ...additive });
      const grid = new THREE.LineSegments(gg, gm);
      grid.frustumCulled = false;
      grid.onBeforeRender = () => { grid.position.set(Math.round(pos.x), (config.grid.y ?? pos.y) + 0.005, Math.round(pos.z)); };
      scene.add(grid);
      gridRef.grid = grid;
    }
    const feet = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xF2A900, transparent: true, opacity: 0.35, depthWrite: false }));
    rig.add(feet);

    // --- the selections a part belongs to -----------------------------------------------------------------------------
    const cands = new Map();
    const addCand = (text) => { const s = P.parse(text); if (s && !cands.has(P.key(s))) cands.set(P.key(s), s); };
    document.querySelectorAll('[data-part]').forEach((c) => {
      addCand(c.dataset.part);
      const k = c.dataset.part.split(':')[0];
      for (let n = 1; n <= 16; n++) addCand(`${k}:${n}`);
    });
    for (const o of config.objects) addCand(o);
    const members = new Map(); // key -> the parts it lights up
    for (const [k, s] of cands) members.set(k, parts.filter((p) => safe(() => world.shapes.membership(s, p)) === 'sel'));
    function safe(f) { try { return f(); } catch { return null; } }
    const objects = config.objects.map((t) => P.parse(t)).filter(Boolean).map((s) => {
      const box = new THREE.Box3();
      for (const p of members.get(P.key(s)) || []) box.union(p.box);
      return { sel: s, key: P.key(s), box };
    }).filter((o) => !o.box.isEmpty());
    const isObject = (s) => Boolean(s) && objects.some((o) => o.key === P.key(s));

    function selFor(p) { // the most particular selection that lights this part up and can be shown from where the walker is
      let best = null;
      let size = Infinity;
      for (const [k, s] of cands) {
        const m = members.get(k);
        if (!m.includes(p) || m.length >= size) continue;
        if (world.stations && stationOf(s, here())) continue;
        best = s; size = m.length;
      }
      return best;
    }

    // --- where the walker is ------------------------------------------------------------------------------------------
    let yaw = 0;
    let pitch = 0;
    const pos = rig.position;
    let station = world.stations ? (document.querySelector('[data-station][aria-pressed="true"]')?.dataset.station || world.defaultStation) : null;
    let requested = null;
    const ray = new THREE.Raycaster();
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
    function move(dx, dz) {
      for (let i = 0; i < 2; i++) {
        const hit = blocked(pos.x, pos.z, pos.y, dx, dz);
        if (!hit) break;
        const push = dx * hit.n.x + dz * hit.n.z; // slide along the wall
        dx -= hit.n.x * push; dz -= hit.n.z * push;
        if (i === 1 && blocked(pos.x, pos.z, pos.y, dx, dz)) return;
      }
      const h = floorAt(pos.x + dx, pos.z + dz, pos.y);
      if (h === null) return;
      pos.x += dx; pos.z += dz;
      pos.y = h;
    }
    function place(spot) {
      if (!spot) return;
      const top = heightsAt(spot.x, spot.z).map((h) => h.y).filter((y) => spot.y === undefined || y <= spot.y + 0.3); // spot.y: a floor under others
      pos.set(spot.x, top.length ? Math.max(...top) : 0, spot.z);
      if (spot.look) yaw = Math.atan2(-(spot.look[0] - spot.x), -(spot.look[1] - spot.z));
      pitch = 0;
      cellCache.clear();
    }
    // lessons without "Look from" places of their own: a small Go to list of the walk's places
    const go = $('.walk__go'); const goSel = $('.walk__goto');
    const named = Object.entries(config.spots).filter(([, v]) => v.label);
    if (!world.stations && named.length > 1) {
      goSel.innerHTML = named.map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
      go.hidden = false;
      goSel.addEventListener('change', () => { place(config.spots[goSel.value]); goSel.blur(); });
    }
    const region = () => (config.region ? config.region(pos.x, pos.z) : null);
    const here = () => region() || station; // the place the walker is in, which the rest of the page learns a moment later

    // the lesson's places to look from: walking into one tells the rest of the page, choosing one takes the walker there
    document.addEventListener('pdg:stationed', (e) => {
      const st = e.detail && e.detail.station;
      if (!st) return;
      station = st;
      const mine = requested !== null;
      requested = null;
      if (active && !mine && world.stations && region() !== st) place(config.spots[st]);
    });
    function syncStation() {
      if (!world.stations || requested) return;
      const r = region();
      if (r && r !== station) { requested = r; document.dispatchEvent(new CustomEvent('pdg:go', { detail: { station: r } })); }
    }

    // --- what is selected -----------------------------------------------------------------------------------------------
    let sel = null;
    let hover = null;
    const auto = { key: null };
    const dismissed = new Set();
    let placed = false;
    const spotFor = (s) => {
      const v = s && config.partSpots ? config.partSpots[P.key(s)] : null;
      return typeof v === 'string' ? config.spots[v] : v || null;
    };
    document.addEventListener('pdg:set', (e) => {
      const next = e.detail ? e.detail.sel : null;
      if (active && e.detail && e.detail.center && spotFor(next)) { place(spotFor(next)); placed = true; chosen = null; }
      if (!next && sel && auto.key === P.key(sel)) dismissed.add(auto.key); // closed by hand while still close: leave it shut
      if (!next || P.key(next) !== auto.key) auto.key = null;
      sel = next;
      paint();
      vr.refresh();
    });
    const pick = (s) => document.dispatchEvent(new CustomEvent('pdg:pick', { detail: { sel: s, source: 'walk' } }));
    function paint() {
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
    paint();
    const pickable = parts.filter((p) => p.role !== 'ground').map((p) => p.fill);
    function partAt(origin3, dir3) {
      ray.set(origin3, dir3);
      ray.far = config.reach || 120;
      const h = ray.intersectObjects(pickable, false)[0];
      return h ? h.object.userData.part : null;
    }
    const ndc = new THREE.Vector2();
    function selAtScreen(x, y) {
      const r = canvas.getBoundingClientRect();
      ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const p = partAt(ray.ray.origin.clone(), ray.ray.direction.clone());
      return p ? selFor(p) : null;
    }
    function nearestObject(maxD) {
      let best = null;
      let bd = maxD;
      for (const o of objects) {
        if (world.stations && stationOf(o.sel, here())) continue;
        if (pos.y + 2.2 < o.box.min.y || pos.y - 0.5 > o.box.max.y) continue;
        const dx = Math.max(o.box.min.x - pos.x, 0, pos.x - o.box.max.x);
        const dz = Math.max(o.box.min.z - pos.z, 0, pos.z - o.box.max.z);
        const d = Math.hypot(dx, dz);
        if (d < bd) { bd = d; best = { ...o, d }; }
      }
      return best;
    }
    function approach() { // coming close to an object opens its hologram; walking away closes the one that opened by itself
      const o = nearestObject(config.approach + 1.5);
      for (const k of [...dismissed]) { const ob = objects.find((x) => x.key === k); if (!o || o.key !== k || (ob && o.d > config.approach + 1.2)) dismissed.delete(k); }
      if (o && o.d <= config.approach && !dismissed.has(o.key) && !(sel && P.key(sel) === o.key) && (!sel || auto.key || isObject(sel))) {
        pick(o.sel);
        auto.key = o.key;
      } else if (auto.key && sel && P.key(sel) === auto.key && (!o || o.key !== auto.key)) {
        auto.key = null;
        pick(null);
      }
    }

    // --- desktop and phone controls ---------------------------------------------------------------------------------------
    const keys = new Set();
    const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '');
    window.addEventListener('keydown', (e) => {
      if (!active || typing() || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const mine = ['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Shift', 'e', 'v'];
      if (!mine.includes(k)) return;
      if (!locked && document.activeElement !== canvas && !host.contains(document.activeElement)) return;
      if (k.startsWith('Arrow') || k === 'e') e.preventDefault();
      if (k === 'e') { interact(); return; }
      if (k === 'v') { if (!e.repeat) setLook(look === 'solid' ? 'holo' : 'solid'); return; }
      keys.add(k);
    });
    window.addEventListener('keyup', (e) => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
    window.addEventListener('blur', () => keys.clear());
    function interact() {
      const s = locked || !touch ? selAtScreen(innerCenter().x, innerCenter().y) : null;
      if (s) { pick(s); auto.key = null; return; }
      const o = nearestObject(config.approach + 1);
      if (o) pick(o.sel);
    }
    const innerCenter = () => { const r = canvas.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
    let locked = false;
    document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; host.classList.toggle('walk-locked', locked); });
    document.addEventListener('mousemove', (e) => {
      if (!locked) return;
      yaw -= e.movementX * 0.0022;
      pitch = clampPitch(pitch - e.movementY * 0.0022);
    });
    const clampPitch = (v) => Math.max(-1.35, Math.min(1.35, v));
    let drag = null;
    canvas.addEventListener('pointerdown', (e) => {
      canvas.focus({ preventScroll: true });
      if (locked) { if (e.button === 0) { const s = selAtScreen(innerCenter().x, innerCenter().y); pick(s); auto.key = null; } return; }
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), type: e.pointerType };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!drag || drag.id !== e.pointerId) {
        if (!locked && e.pointerType === 'mouse') hoverAt(e.clientX, e.clientY);
        return;
      }
      const k = drag.type === 'mouse' ? 0.004 : 0.0055;
      yaw += (e.clientX - drag.x) * k;
      pitch = clampPitch(pitch + (e.clientY - drag.y) * k);
      drag.x = e.clientX; drag.y = e.clientY;
    });
    const end = (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      const still = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 7 && performance.now() - drag.t < 450;
      const type = drag.type;
      drag = null;
      if (!still || e.type === 'pointercancel') return;
      if (type === 'mouse' && canvas.requestPointerLock && !touch) {
        const s = selAtScreen(e.clientX, e.clientY);
        if (s) { pick(s); auto.key = null; } else { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch { /* not allowed here */ } }
      } else { const s = selAtScreen(e.clientX, e.clientY); pick(s); auto.key = null; }
    };
    // a double click or a double tap on the floor jumps there (for the terraces and platforms the model gives no stairs)
    function hop(x, y) {
      const r = canvas.getBoundingClientRect();
      ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      ray.far = config.reach || 120;
      const h = ray.intersectObjects(floors, false)[0];
      if (!h) return false;
      const f = floorAt(h.point.x, h.point.z, h.point.y + 0.3, 0.6);
      if (f === null) return false;
      pos.set(h.point.x, f, h.point.z);
      return true;
    }
    canvas.addEventListener('dblclick', (e) => { const c = innerCenter(); if (locked) hop(c.x, c.y); else hop(e.clientX, e.clientY); });
    let lastTap = 0;
    canvas.addEventListener('pointerup', (e) => { if (e.pointerType !== 'touch') return; const now = performance.now(); if (now - lastTap < 320) { hop(e.clientX, e.clientY); lastTap = 0; } else lastTap = now; });
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    let hoverT = 0;
    function hoverAt(x, y) {
      const now = performance.now();
      if (now - hoverT < 90) return;
      hoverT = now;
      const s = selAtScreen(x, y);
      if (P.key(s) !== P.key(hover)) { hover = s; paint(); }
      tip.hidden = !s;
      if (s) {
        tip.textContent = P.label(s);
        const r = host.getBoundingClientRect();
        tip.style.transform = `translate(${x - r.left + 14}px, ${y - r.top + 14}px)`;
      }
    }
    // the stick
    const joy = $('.walk__joy');
    const knob = $('.walk__knob');
    const stick = { x: 0, y: 0, id: null };
    let stickUpAt = 0;
    joy.addEventListener('pointerdown', (e) => {
      stick.id = e.pointerId; joy.setPointerCapture(e.pointerId);
      stick.run = performance.now() - stickUpAt < 350; // a second push straight after the first: run while it is held
      host.classList.toggle('walk-running', stick.run || runBtn.getAttribute('aria-pressed') === 'true');
      moveStick(e); e.preventDefault();
    });
    const runBtn = $('.walk__run');
    runBtn.addEventListener('click', () => {
      const on = runBtn.getAttribute('aria-pressed') !== 'true';
      runBtn.setAttribute('aria-pressed', String(on));
      host.classList.toggle('walk-running', on);
    });
    joy.addEventListener('pointermove', (e) => { if (e.pointerId === stick.id) moveStick(e); });
    const release = (e) => {
      if (e.pointerId !== stick.id) return;
      stick.id = null; stick.x = stick.y = 0; stick.run = false; knob.style.transform = ''; stickUpAt = performance.now();
      host.classList.toggle('walk-running', runBtn.getAttribute('aria-pressed') === 'true');
    };
    joy.addEventListener('pointerup', release);
    joy.addEventListener('pointercancel', release);
    function moveStick(e) {
      const r = joy.getBoundingClientRect();
      let x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      let y = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      const m = Math.hypot(x, y);
      if (m > 1) { x /= m; y /= m; }
      stick.x = x; stick.y = y;
      knob.style.transform = `translate(${x * r.width * 0.32}px, ${y * r.height * 0.32}px)`;
    }
    $('.walk__btn--full').addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (host.requestFullscreen) host.requestFullscreen().catch(() => {});
    });
    document.addEventListener('fullscreenchange', () => { $('.walk__btn--full').textContent = document.fullscreenElement === host ? 'Exit full screen' : 'Full screen'; });

    // --- VR -------------------------------------------------------------------------------------------------------------
    const vr = makeVR();
    function makeVR() {
      const btn = $('.walk__btn--vr');
      let session = null;
      const hands = [0, 1].map((i) => {
        const c = renderer.xr.getController(i);
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xF2A900, transparent: true, opacity: 0.7 }));
        line.scale.z = 4;
        c.add(line);
        const h = { c, line, source: null, turned: false, aiming: false, grab: null };
        c.addEventListener('connected', (e) => { h.source = e.data; });
        c.addEventListener('disconnected', () => { h.source = null; });
        c.addEventListener('selectstart', () => triggered(h));
        c.addEventListener('squeezestart', () => grab(h));
        c.addEventListener('squeezeend', () => { h.grab = null; });
        rig.add(c);
        return h;
      });
      // the teleport arc and where it lands
      const ARC = 40;
      const arc = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: ARC }, () => new THREE.Vector3())), new THREE.LineBasicMaterial({ color: 0xF2A900, transparent: true, opacity: 0.9 }));
      arc.frustumCulled = false;
      arc.visible = false;
      scene.add(arc);
      const marker = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.26, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xF2A900, transparent: true, opacity: 0.85, depthWrite: false }));
      marker.visible = false;
      scene.add(marker);
      let landing = null;

      // the wrist panel on the left controller: Solid | Hologram, chosen with the right trigger (or Y on the left controller)
      const wc = document.createElement('canvas');
      wc.width = 512; wc.height = 192;
      const wtex = new THREE.CanvasTexture(wc);
      wtex.colorSpace = THREE.SRGBColorSpace;
      const wrist = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.06), new THREE.MeshBasicMaterial({ map: wtex, transparent: true, fog: false }));
      wrist.position.set(0, 0.06, 0.05);
      wrist.rotation.x = -0.9;
      wrist.visible = false;
      function drawWrist() {
        const x = wc.getContext('2d');
        x.clearRect(0, 0, 512, 192);
        x.fillStyle = 'rgba(16,16,19,0.94)'; rounded(x, 4, 4, 504, 184, 40); x.fill();
        x.lineWidth = 6; x.strokeStyle = '#F2A900'; x.stroke();
        ['solid', 'holo'].forEach((k, i) => {
          const on = look === k;
          if (on) { x.fillStyle = '#F2A900'; rounded(x, 20 + i * 240, 24, 232, 144, 30); x.fill(); }
          x.fillStyle = on ? '#16130d' : '#f4f2ee';
          x.font = '600 44px Inter, Montserrat, system-ui, sans-serif';
          x.textAlign = 'center'; x.textBaseline = 'middle';
          x.fillText(k === 'solid' ? 'Solid' : 'Hologram', 136 + i * 240, 98);
        });
        x.textAlign = 'left'; x.textBaseline = 'alphabetic';
        wtex.needsUpdate = true;
      }

      // the floating HUD: a charcoal-and-gold panel with the lesson's own title and words, and the object's hologram above it
      const hud = new THREE.Group();
      hud.visible = false;
      scene.add(hud);
      const tc = document.createElement('canvas');
      tc.width = 1024; tc.height = 640;
      const tex = new THREE.CanvasTexture(tc);
      tex.colorSpace = THREE.SRGBColorSpace;
      const board = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.4), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
      hud.add(board);
      const disc = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.16, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xF2A900, transparent: true, opacity: 0.8, depthWrite: false }));
      disc.position.set(0, 0.24, 0.08);
      hud.add(disc);
      const holder = new THREE.Group(); // turned by the grip
      holder.position.set(0, 0.42, 0.08);
      hud.add(holder);
      const spin = new THREE.Group();
      holder.add(spin);
      const holoMats = [];
      function fillHolo() {
        spin.clear();
        holoMats.forEach((m) => m.dispose());
        holoMats.length = 0;
        if (!sel) return;
        const list = members.get(P.key(sel)) || [];
        const box = new THREE.Box3();
        list.forEach((p) => box.union(p.box));
        if (box.isEmpty()) return;
        const size = box.getSize(new THREE.Vector3());
        const s = 0.32 / Math.max(size.x, size.y, size.z, 0.01);
        const c = box.getCenter(new THREE.Vector3());
        const g = new THREE.Group();
        g.scale.setScalar(s);
        g.position.set(-c.x * s, -c.y * s, -c.z * s);
        const amber = list.some((p) => safe(() => world.shapes.color && world.shapes.color(sel, p, 'sel')) === 'amber');
        for (const p of list) {
          const fm = new THREE.ShaderMaterial({ uniforms: { ...shared, uFar: { value: 1e6 }, uColor: { value: (amber ? AMBER : CYAN).clone() }, uAlpha: { value: 0.55 } }, vertexShader: VERT, fragmentShader: FILL, ...additive });
          const lm = new THREE.ShaderMaterial({ uniforms: { ...shared, uFar: { value: 1e6 }, uColor: { value: (amber ? AMBER : CYAN).clone() }, uAlpha: { value: 1 } }, vertexShader: VERT, fragmentShader: LINE, ...additive });
          holoMats.push(fm, lm);
          g.add(new THREE.Mesh(p.geom, fm), new THREE.LineSegments(p.lines.geometry, lm));
        }
        spin.add(g);
      }
      function drawBoard() {
        const x = tc.getContext('2d');
        const W2 = tc.width;
        const H2 = tc.height;
        x.clearRect(0, 0, W2, H2);
        x.fillStyle = 'rgba(16,16,19,0.92)';
        rounded(x, 6, 6, W2 - 12, H2 - 12, 34); x.fill();
        x.lineWidth = 5; x.strokeStyle = '#F2A900'; x.stroke();
        const read = (id) => (document.getElementById(id)?.textContent || '').trim();
        x.fillStyle = '#F2A900';
        x.font = '600 30px Inter, Montserrat, system-ui, sans-serif';
        x.fillText((read('holo-title') ? 'HOLOGRAM' : '').toUpperCase(), 44, 70);
        x.fillStyle = '#ffffff';
        x.font = '700 50px Inter, Montserrat, system-ui, sans-serif';
        x.fillText(read('holo-title'), 44, 132, W2 - 88);
        x.fillStyle = '#dcd7ce';
        x.font = '400 30px Inter, Montserrat, system-ui, sans-serif';
        let y = wrap(x, read('holo-lead'), 44, 188, W2 - 88, 40, 4);
        const facts = Array.from(document.querySelectorAll('#holo-facts li')).slice(0, 3);
        x.font = '400 26px Inter, Montserrat, system-ui, sans-serif';
        for (const li of facts) { if (y > H2 - 70) break; y = wrap(x, li.textContent.trim(), 44, y + 14, W2 - 88, 34, 2); }
        x.fillStyle = '#a7a29a';
        x.font = '400 22px Inter, Montserrat, system-ui, sans-serif';
        x.fillText('Grip: turn it · A or X: close · Y: Solid or Hologram', 44, H2 - 34);
        tex.needsUpdate = true;
      }
      function rounded(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
      function wrap(x, text, a, y, max, lh, lines) {
        const words = text.split(/\s+/); let line = ''; let n = 0;
        for (const w of words) {
          const t = line ? `${line} ${w}` : w;
          if (x.measureText(t).width > max && line) { n++; if (n >= lines) { x.fillText(`${line}…`, a, y); return y + lh; } x.fillText(line, a, y); y += lh; line = w; } else line = t;
        }
        if (line) { x.fillText(line, a, y); y += lh; }
        return y;
      }
      const head = new THREE.Vector3();
      const headQ = new THREE.Quaternion();
      const fwd = new THREE.Vector3();
      function anchor(snap) {
        camera.getWorldPosition(head);
        camera.getWorldQuaternion(headQ);
        fwd.set(0, 0, -1).applyQuaternion(headQ); fwd.y = 0;
        if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1);
        fwd.normalize();
        const goal = head.clone().addScaledVector(fwd, 0.75); goal.y = head.y - 0.32;
        if (snap) hud.position.copy(goal); else hud.position.lerp(goal, 0.08);
        hud.lookAt(head.x, hud.position.y, head.z);
      }
      // when the lesson's panel changes its words, the board follows
      const watch = new MutationObserver(() => { if (session && hud.visible) drawBoard(); });
      ['holo-title', 'holo-lead', 'holo-facts'].forEach((id) => { const n = document.getElementById(id); if (n) watch.observe(n, { childList: true, characterData: true, subtree: true }); });
      function refresh() {
        if (!session) return;
        hud.visible = Boolean(sel);
        if (!sel) return;
        fillHolo();
        holder.quaternion.identity();
        drawBoard();
        anchor(true);
      }
      function triggered(h) {
        if (!h.c.visible) return;
        if (h.source && h.source.handedness === 'left' && h.source.gamepad) return; // the left trigger is for running
        const o = new THREE.Vector3(); const d = new THREE.Vector3(0, 0, -1);
        h.c.getWorldPosition(o); d.applyQuaternion(h.c.getWorldQuaternion(new THREE.Quaternion()));
        if (wrist.visible) {
          const r = new THREE.Raycaster(o, d, 0, 2);
          const w = r.intersectObject(wrist, false)[0];
          if (w && w.uv) { setLook(w.uv.x < 0.5 ? 'solid' : 'holo'); return; }
        }
        const p = partAt(o, d);
        const s = p ? selFor(p) : null;
        pick(s); auto.key = null;
      }
      function grab(h) {
        if (!hud.visible) return;
        h.grab = { q: h.c.getWorldQuaternion(new THREE.Quaternion()).invert(), start: holder.quaternion.clone() };
      }
      async function start() {
        try {
          session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] });
        } catch (err) { console.warn('VR session failed', err); return; }
        session.addEventListener('end', () => {
          session = null; btn.textContent = 'Enter VR'; hud.visible = false; arc.visible = marker.visible = false;
          camera.position.set(0, config.eye, 0); camera.rotation.set(pitch, 0, 0);
        });
        camera.position.set(0, 0, 0);
        camera.rotation.set(0, 0, 0);
        rig.rotation.set(0, yaw, 0);
        await renderer.xr.setSession(session);
        btn.textContent = 'Exit VR';
        refresh();
      }
      btn.addEventListener('click', () => { if (session) session.end(); else start(); });
      if (navigator.xr && navigator.xr.isSessionSupported) {
        navigator.xr.isSessionSupported('immersive-vr').then((ok) => { btn.hidden = !ok; host.classList.toggle('walk-xr', ok); }).catch(() => {});
      }
      const g = new THREE.Vector3(0, -9.8, 0);
      function aimArc(h) {
        const o = new THREE.Vector3(); h.c.getWorldPosition(o);
        const v = new THREE.Vector3(0, 0, -1).applyQuaternion(h.c.getWorldQuaternion(new THREE.Quaternion())).multiplyScalar(8);
        const pts = arc.geometry.attributes.position;
        landing = null;
        const p = o.clone();
        let n = 0;
        for (; n < ARC; n++) {
          pts.setXYZ(n, p.x, p.y, p.z);
          if (n > 0) {
            const hs = heightsAt(p.x, p.z).map((h) => h.y);
            if (!hs.length && p.y < pos.y - 30) break;
            if (hs.length && p.y <= Math.max(...hs)) { // it has come down through the highest floor here: it lands there
              const y = Math.max(...hs);
              const f = floorAt(p.x, p.z, y + 0.01, 0.05);
              if (f !== null && Math.abs(f - pos.y) < 40) landing = new THREE.Vector3(p.x, f, p.z);
              break;
            }
          }
          p.addScaledVector(v, 0.06); v.addScaledVector(g, 0.06);
        }
        for (let k = n; k < ARC; k++) pts.setXYZ(k, p.x, p.y, p.z);
        pts.needsUpdate = true;
        arc.visible = true;
        arc.material.color.set(landing ? 0xF2A900 : 0x7a3b2a);
        marker.visible = Boolean(landing);
        if (landing) marker.position.copy(landing).add(new THREE.Vector3(0, 0.02, 0));
      }
      function teleport() {
        if (!landing) return;
        camera.getWorldPosition(head);
        // keep the walker's own place in their room: move the rig so that the head arrives over the landing spot
        pos.x += landing.x - head.x; pos.z += landing.z - head.z; pos.y = landing.y;
        landing = null;
      }
      let last = 0;
      let yWas = false;
      function update(dt, t) {
        if (!session) return;
        camera.getWorldPosition(head);
        const left = hands.find((h) => h.source && h.source.handedness === 'left');
        if (left && wrist.parent !== left.c) { left.c.add(wrist); wrist.visible = true; drawWrist(); }
        const lgp = left && left.source.gamepad;
        // running: the left trigger held while the left stick walks
        const lmove = lgp ? Math.hypot(lgp.axes.length >= 4 ? lgp.axes[2] : lgp.axes[0] || 0, lgp.axes.length >= 4 ? lgp.axes[3] : lgp.axes[1] || 0) > 0.15 : false;
        ease(dt, Boolean(lgp && lgp.buttons[0] && lgp.buttons[0].value > 0.5 && lmove));
        const yNow = Boolean(lgp && lgp.buttons[5] && lgp.buttons[5].pressed); // Y on the left controller
        if (yNow && !yWas) setLook(look === 'solid' ? 'holo' : 'solid');
        yWas = yNow;
        for (const h of hands) {
          const src = h.source;
          const gp = src && src.gamepad;
          if (h.grab) { const q = h.c.getWorldQuaternion(new THREE.Quaternion()); holder.quaternion.copy(q.multiply(h.grab.q)).multiply(h.grab.start); }
          if (!gp) continue;
          const ax = gp.axes.length >= 4 ? gp.axes[2] : gp.axes[0] || 0;
          const ay = gp.axes.length >= 4 ? gp.axes[3] : gp.axes[1] || 0;
          if (src.handedness === 'left') { // smooth walking, where the head faces
            if (Math.hypot(ax, ay) > 0.15) {
              camera.getWorldQuaternion(headQ);
              fwd.set(0, 0, -1).applyQuaternion(headQ); fwd.y = 0; fwd.normalize();
              const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
              const sp = config.speed * boost * dt;
              move((fwd.x * -ay + right.x * ax) * sp, (fwd.z * -ay + right.z * ax) * sp);
            }
          } else { // snap turn, and the teleport arc
            if (Math.abs(ax) > 0.7 && !h.turned && Math.abs(ay) < 0.6) {
              h.turned = true;
              const a = -Math.sign(ax) * 30 * DEG;
              const before = head.clone();
              rig.rotation.y += a; rig.updateMatrixWorld(true);
              camera.getWorldPosition(head);
              pos.x += before.x - head.x; pos.z += before.z - head.z;
            } else if (Math.abs(ax) < 0.3) h.turned = false;
            if (ay < -0.6) { h.aiming = true; aimArc(h); } else if (h.aiming && ay > -0.3) { h.aiming = false; arc.visible = marker.visible = false; teleport(); }
          }
          const b = gp.buttons;
          if (b[4] && b[4].pressed && t - last > 400 && sel) { last = t; pick(null); } // A or X closes the hologram
        }
        if (hud.visible) {
          const to = hud.position.clone().sub(head); to.y = 0;
          camera.getWorldQuaternion(headQ);
          fwd.set(0, 0, -1).applyQuaternion(headQ); fwd.y = 0; fwd.normalize();
          if (to.length() > 1.6 || to.normalize().dot(fwd) < 0.45) anchor(false);
          else hud.lookAt(head.x, hud.position.y, head.z);
          if (!reduceMotion && !hands.some((h) => h.grab)) spin.rotation.y += dt * 0.5;
        }
      }
      return { refresh, update, drawWrist, get wrist() { return wrist.visible; }, get on() { return Boolean(session); }, start, button: btn, get hud() { return hud.visible; }, get title() { return hud.visible ? (document.getElementById('holo-title')?.textContent || '') : ''; } };
    }

    setLook(look);

    // --- every frame ----------------------------------------------------------------------------------------------------
    function size() {
      const w = host.clientWidth; const h = host.clientHeight;
      if (!w || !h || renderer.xr.isPresenting) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    new ResizeObserver(size).observe(host);
    let lastT = performance.now();
    // running eases in and out (about a third of a second) up to config.sprint times walking pace, so it is comfortable in a headset
    let boost = 1;
    const SPRINT = config.sprint || 3.5;
    function ease(dt, on) { boost += ((on ? SPRINT : 1) - boost) * (1 - Math.exp(-dt / 0.3)); }
    let tick = 0;
    let frames = 0;
    let fpsT = performance.now();
    let fps = 0;
    function frame(t) {
      const dt = Math.min(Math.max((t - lastT) / 1000, 0), 0.1);
      lastT = t;
      shared.uTime.value = t / 1000;
      shared.uBeamY.value = reduceMotion ? -999 : (((t / 1000) % 9) / 9) * 14 - 2;
      if (vr.on) {
        rig.rotation.y = rig.rotation.y; // the headset turns the view; the right stick turns the rig
        vr.update(dt, t);
      } else {
        let fx = 0; let fz = 0;
        if (keys.has('w') || keys.has('ArrowUp')) fz -= 1;
        if (keys.has('s') || keys.has('ArrowDown')) fz += 1;
        if (keys.has('a')) fx -= 1;
        if (keys.has('d')) fx += 1;
        if (keys.has('ArrowLeft')) yaw += 1.8 * dt;
        if (keys.has('ArrowRight')) yaw -= 1.8 * dt;
        fx += stick.x; fz += stick.y;
        ease(dt, keys.has('Shift') || stick.run || runBtn.getAttribute('aria-pressed') === 'true');
        const m = Math.hypot(fx, fz);
        if (m > 0.08) {
          const sp = config.speed * boost * dt * Math.min(1, m) / m;
          const s = Math.sin(yaw); const c = Math.cos(yaw);
          move((fx * c + fz * s) * sp, (-fx * s + fz * c) * sp);
          host.classList.add('walk-moved');
        }
        rig.rotation.set(0, yaw, 0);
        camera.position.set(0, config.eye, 0);
        camera.rotation.set(pitch, 0, 0, 'YXZ');
        if (locked && ++tick % 6 === 0) hoverAt(innerCenter().x, innerCenter().y);
      }
      if (++tick % 12 === 0) { syncStation(); approach(); }
      renderer.render(scene, camera);
      frames++;
      if (t - fpsT > 1000) { fps = Math.round((frames * 1000) / (t - fpsT)); frames = 0; fpsT = t; }
    }
    // for checking by hand or by a test: where the walker is, and what is drawn
    window.__walk = {
      get pos() { return { x: +pos.x.toFixed(2), y: +pos.y.toFixed(2), z: +pos.z.toFixed(2) }; },
      get region() { return region(); }, get station() { return station; }, get sel() { return sel ? P.key(sel) : null; },
      get fps() { return fps; }, tris: Math.round(tris), get drawn() { return renderer.info.render; }, place: (x, z, look) => place({ x, z, look }),
      objects: objects.map((o) => o.key), floors: (x, z) => heightsAt(x, z), blocked: (dx, dz) => blocked(pos.x, pos.z, pos.y, dx, dz), get xr() { return vr.on; }, get look() { return look; }, get boost() { return +boost.toFixed(2); }, setLook: (k) => setLook(k), get wrist() { return vr.wrist; }, solidTris: solid.tris, hop: (x, y) => hop(x, y), get vrHud() { return vr.hud; }, get yaw() { return +(vr.on ? rig.rotation.y : yaw).toFixed(3); }, get vrButton() { return !vr.button.hidden; },
    };
    msg.textContent = '';
    msg.hidden = true;
    return {
      start() {
        if (chosen && spotFor(chosen)) { place(spotFor(chosen)); placed = true; chosen = null; }
        else if (!placed) { place(config.spots[station || config.start] || config.spots[config.start]); placed = true; }
        else if (world.stations && region() !== station) place(config.spots[station]);
        size();
        lastT = performance.now();
        renderer.setAnimationLoop(frame);
        canvas.focus({ preventScroll: true });
      },
      stop() {
        renderer.setAnimationLoop(null);
        if (document.pointerLockElement === canvas) document.exitPointerLock();
        keys.clear();
        if (vr.on) renderer.xr.getSession()?.end();
      },
    };
  }
}

function el(tag, cls) { const n = document.createElement(tag); n.className = cls; return n; }
