/* Hive Academy · ocean currents.
   A Blue Marble globe with simplified current paths and moving dots for direction.
   Paths are hand-drawn sketches, not survey data. Wording is in the HTML.
   Three.js r187 is the MIT build in /tour/vendor/. The surface map is the NASA Blue Marble
   already vendored for the atmosphere lesson. */

import * as THREE from 'three';

const R = 1.4;
// Atlas state follows the Cellular Atlas pattern: selection, isolation, layer visibility and spacing.
const atlas = { layer: 'surface', isolate: false, spacing: 0 };
const D = Math.PI / 180;
const COLORS = { warm: 0xff8a3d, cold: 0x57b3ff, deep: 0x7c9cff };

// Each current: one or more parts, waypoints as [lat, lon] in flow order. view = [lat, lon, camera distance].
const CURRENTS = [
  { id: 'gulf', view: [32, -62, 3.9], parts: [{ kind: 'warm', pts: [[23, -84], [26, -80], [31, -79], [36, -75], [40, -69], [43, -60], [46, -48]] }] },
  { id: 'drift', view: [52, -20, 3.9], parts: [{ kind: 'warm', pts: [[46, -48], [49, -37], [53, -26], [57, -16], [62, -7], [68, 2]] }] },
  { id: 'labrador', view: [52, -52, 3.9], parts: [{ kind: 'cold', pts: [[64, -62], [58, -58], [52, -54], [46, -51], [42, -53]] }] },
  { id: 'canary', view: [28, -20, 3.9], parts: [{ kind: 'cold', pts: [[44, -13], [38, -13], [31, -16], [24, -18], [17, -22]] }] },
  { id: 'brazil', view: [-22, -38, 3.9], parts: [{ kind: 'warm', pts: [[-7, -34], [-14, -37], [-22, -41], [-30, -48], [-37, -54]] }] },
  { id: 'benguela', view: [-24, 4, 3.9], parts: [{ kind: 'cold', pts: [[-36, 17], [-30, 14], [-23, 11], [-15, 7], [-9, 2]] }] },
  { id: 'agulhas', view: [-26, 36, 3.9], parts: [{ kind: 'warm', pts: [[-15, 41], [-22, 37], [-29, 32], [-34, 26], [-38, 20]] }] },
  { id: 'acc', view: [-50, 30, 4.6], parts: [{ kind: 'cold', closed: true, pts: [[-56, 0], [-59, 30], [-57, 60], [-60, 90], [-57, 120], [-61, 150], [-59, 180], [-61, -150], [-58, -120], [-57, -90], [-59, -60], [-56, -30]] }] },
  { id: 'humboldt', view: [-24, -88, 3.9], parts: [{ kind: 'cold', pts: [[-44, -76], [-36, -74], [-28, -72], [-18, -73], [-9, -80], [-3, -84]] }] },
  { id: 'equatorial', view: [12, 170, 4.6], parts: [{ kind: 'warm', pts: [[10, -110], [11, -135], [11, -160], [11, -185], [11, -210], [12, -230], [13, -238]] }] },
  { id: 'kuroshio', view: [28, 135, 3.9], parts: [{ kind: 'warm', pts: [[14, 125], [20, 124], [26, 128], [31, 133], [35, 139], [37, 145], [38, 152]] }] },
  { id: 'california', view: [36, -128, 3.9], parts: [{ kind: 'cold', pts: [[50, -130], [44, -128], [38, -125], [32, -120], [26, -114]] }] },
  { id: 'eac', view: [-30, 160, 3.9], parts: [{ kind: 'warm', pts: [[-16, 150], [-22, 154], [-28, 154], [-34, 152], [-40, 150]] }] },
  { id: 'conveyor', hidden: true, view: [8, -10, 5.2], parts: [
    { kind: 'deep', pts: [[62, -36], [48, -38], [30, -40], [8, -34], [-18, -24], [-40, -8], [-56, 12]] },
    { kind: 'deep', pts: [[-56, 12], [-60, 70], [-58, 120], [-58, 170], [-50, -170], [-30, -150], [-5, -140], [30, -150]] },
    { kind: 'warm', pts: [[30, -150], [15, -190], [-3, -232], [-12, -262], [-25, -290], [-35, -320], [-37, -345], [-30, -368], [-10, -378], [8, -390], [22, -405], [38, -412], [55, -396]] },
  ] },
];

const ORDER = [...document.querySelectorAll('.lesson[data-current]')].map((n) => n.dataset.current);
const $ = (id) => document.getElementById(id);
const card = $('card');
const boot = $('boot');
const fallback = $('fallback');
const statsEl = $('stats');
const stepEl = $('step');
const chipsEl = $('chips');
const labelsEl = $('labels');
const canvas = $('scene');
const globeEl = canvas.closest('.globe');
const slots = {
  kicker: card.querySelector('[data-slot="kicker"]'),
  title: $('card-title'),
  blurb: card.querySelector('[data-slot="blurb"]'),
  facts: card.querySelector('[data-slot="facts"]'),
};
const overview = { kicker: slots.kicker.textContent, title: slots.title.textContent, blurb: slots.blurb.textContent };
let current = null;
let reduce = motionPref();
let sceneApi = null;
const stats = { calls: 0, triangles: 0 };
$('motion').setAttribute('aria-pressed', reduce ? 'true' : 'false');

function motionPref() {
  try {
    const v = localStorage.getItem('hive-academy-oceans-motion');
    if (v === 'reduce') return true;
    if (v === 'full') return false;
  } catch (e) { /* private mode */ }
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
}
function persistMotion(on) {
  try { localStorage.setItem('hive-academy-oceans-motion', on ? 'reduce' : 'full'); } catch (e) { /* ignore */ }
}
function fail(message) {
  document.body.classList.remove('has-webgl');
  document.body.classList.add('no-webgl');
  boot.hidden = false;
  boot.textContent = message + ' The text lesson below describes every current.';
  fallback.open = true;
  statsEl.textContent = '3D view off. Draw calls: 0. Triangles: 0.';
}
function lesson(id) { return document.querySelector(`.lesson[data-current="${id}"]`); }

function showCard(id) {
  if (!id) {
    slots.kicker.textContent = overview.kicker;
    slots.title.textContent = overview.title;
    slots.blurb.hidden = false;
    slots.blurb.textContent = overview.blurb;
    slots.facts.hidden = true;
    slots.facts.replaceChildren();
    card.removeAttribute('data-current');
    return;
  }
  const section = lesson(id);
  const kind = section.dataset.kind;
  slots.kicker.textContent = kind === 'deep' ? 'Deep current' : kind === 'warm' ? 'Warm current' : 'Cold current';
  slots.title.textContent = section.querySelector('h3').textContent;
  slots.blurb.hidden = true;
  const rows = [['Where', '.where'], ['Water', '.water'], ['Fact', '.fact']];
  slots.facts.replaceChildren();
  for (const [label, sel] of rows) {
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = section.querySelector(sel).textContent.replace(/^Approximate\.\s*/, '').replace(/^Water:\s*/, '');
    slots.facts.append(dt, dd);
  }
  slots.facts.hidden = false;
  card.dataset.current = id;
}

function buildChips() {
  for (const id of ORDER) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip';
    btn.dataset.current = id;
    btn.dataset.kind = lesson(id).dataset.kind;
    btn.setAttribute('aria-pressed', 'false');
    const sw = document.createElement('span');
    sw.className = 'swatch';
    sw.setAttribute('aria-hidden', 'true');
    btn.append(sw, document.createTextNode(lesson(id).querySelector('h3').textContent));
    btn.addEventListener('click', () => select(id, { camera: true }));
    chipsEl.append(btn);
  }
}

function select(id, opts = {}) {
  if (id && !ORDER.includes(id)) id = null;
  current = id;
  if (id === 'conveyor' && atlas.layer === 'surface') atlas.layer = 'all';
  if (id && id !== 'conveyor' && atlas.layer === 'deep') atlas.layer = 'all';
  syncAtlas();
  showCard(id);
  chipsEl.querySelectorAll('.chip').forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.current === id ? 'true' : 'false');
  });
  const i = ORDER.indexOf(id);
  stepEl.textContent = id ? `Current ${i + 1} of ${ORDER.length}` : 'Overview';
  if (sceneApi) {
    sceneApi.highlight(id);
    if (opts.camera !== false) sceneApi.frame(id);
  }
  if (opts.hash !== false) {
    const url = location.pathname + location.search + (id ? `#${id}` : '');
    if (location.pathname + location.search + location.hash !== url) history.replaceState(null, '', url);
  }
}
function step(dir) {
  const i = ORDER.indexOf(current);
  const n = ORDER.length;
  const j = i < 0 ? (dir > 0 ? 0 : n - 1) : (i + dir + n) % n;
  select(ORDER[j], { camera: true });
}
function currentFromHash() {
  let id; try { id = decodeURIComponent(location.hash.replace(/^#/, '')); } catch { return null; }
  return ORDER.includes(id) ? id : null;
}

// lat/lon to a point on a sphere. Matches three.js SphereGeometry's UVs, so the Blue Marble map lines up.
function ll(lat, lon, r) {
  const la = lat * D, lo = lon * D;
  return new THREE.Vector3(r * Math.cos(la) * Math.cos(lo), r * Math.sin(la), -r * Math.cos(la) * Math.sin(lo));
}
function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.55, 'rgba(255,255,255,.9)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

function syncAtlas() {
  document.querySelectorAll('[data-ocean-layer]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.oceanLayer === atlas.layer)));
  $('atlas-isolate').setAttribute('aria-pressed', String(atlas.isolate));
  $('atlas-isolate').disabled = !current;
  $('atlas-spacing').disabled = atlas.layer === 'surface';
  $('atlas-spacing').value = String(atlas.spacing);
  $('atlas-spacing-out').textContent = atlas.spacing + '%';
  $('atlas-status').textContent = atlas.layer === 'surface' ? 'Surface circulation · opaque Earth' : 'Subsurface X-ray · radial depth exaggerated';
}
function init3D() {
  const small = Math.min(window.innerWidth, window.innerHeight) < 760;
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: !small, alpha: true,
    powerPreference: small ? 'low-power' : 'high-performance',
    failIfMajorPerformanceCaveat: false,
  });
  if (!renderer.getContext()) throw new Error('no webgl');
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
  const home = { lat: 18, lon: -35, radius: 5.4 };
  const view = { ...home };
  const target = { ...home };

  scene.add(new THREE.AmbientLight(0xc8d0dc, 0.55));
  const sun = new THREE.DirectionalLight(0xfff4e4, 2.0);
  scene.add(sun);

  const day = new THREE.TextureLoader().load(`/science/atmosphere/textures/earth-day-${small ? '1k' : '2k'}.jpg`, () => poke());
  day.colorSpace = THREE.SRGBColorSpace;
  day.anisotropy = small ? 2 : 4;
  const globe = new THREE.Mesh(
    new THREE.SphereGeometry(R, small ? 48 : 72, small ? 32 : 48),
    new THREE.MeshStandardMaterial({ map: day, roughness: 0.82, metalness: 0.02 }),
  );
  scene.add(globe);

  // soft blue rim so the globe reads against the dark panel
  const rim = new THREE.Mesh(
    new THREE.SphereGeometry(R * 1.07, 48, 32),
    new THREE.ShaderMaterial({
      transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 n;void main(){n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 n;void main(){float i=pow(max(0.,0.62-dot(n,vec3(0.,0.,1.))),2.2);gl_FragColor=vec4(.32,.62,1.,1.)*i*1.5;}',
    }),
  );
  scene.add(rim);

  const starPos = [];
  const count = small ? 80 : 140;
  for (let i = 0; i < count; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(12 + Math.random() * 4);
    starPos.push(v.x, v.y, v.z);
  }
  scene.add(new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3)),
    new THREE.PointsMaterial({ color: 0xd9d3c6, size: 1.2, sizeAttenuation: false, depthWrite: false, transparent: true, opacity: 0.7 }),
  ));

  const dot = dotTexture();
  const hitMeshes = [];
  const flows = [];
  const up = new THREE.Vector3(0, 1, 0);
  // An illustrative radial offset, not bathymetry or a literal transparent ocean.
  const depthShell = new THREE.Mesh(new THREE.SphereGeometry(R * .88, 48, 32),
    new THREE.MeshBasicMaterial({color:0x587eaa,wireframe:true,transparent:true,opacity:.075,depthWrite:false}));
  depthShell.visible = false;
  scene.add(depthShell);
  const depthScale = () => .88 - .18 * atlas.spacing / 100;

  for (const cur of CURRENTS) {
    const group = new THREE.Group();
    group.userData.id = cur.id;
    group.visible = !cur.hidden;
    for (const part of cur.parts) {
      const layerGroup = new THREE.Group();
      layerGroup.userData.deep = part.kind === 'deep';
      group.add(layerGroup);
      const raw = part.pts.map(([la, lo]) => ll(la, lo, R + 0.02));
      const spine = new THREE.CatmullRomCurve3(raw, !!part.closed, 'centripetal');
      const samples = spine.getPoints(part.closed ? 240 : 160).map((p) => p.setLength(R + 0.02));
      const curve = new THREE.CatmullRomCurve3(samples, !!part.closed, 'centripetal');
      const color = COLORS[part.kind];

      const tubeMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false });
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, samples.length, 0.0075, 5, !!part.closed), tubeMat);
      tube.renderOrder = 2;
      layerGroup.add(tube);
      // Smooth animated stream ribbons use the TubeGeometry's longitudinal UV.
      // Direction only; the phase rate is intentionally not a measured velocity.
      const streamMat = new THREE.ShaderMaterial({
        uniforms: { tint: {value:new THREE.Color(color)}, phase:{value:0}, alpha:{value:.65} },
        transparent:true, depthWrite:false, blending:THREE.NormalBlending,
        vertexShader:'varying vec2 flowUV; void main(){flowUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
        fragmentShader:'varying vec2 flowUV;uniform vec3 tint;uniform float phase;uniform float alpha;void main(){float wave=.5+.5*sin(6.2831853*(flowUV.x*12.0-phase));float streak=pow(wave,3.0);gl_FragColor=vec4(mix(tint,vec3(1.0),streak*.42),alpha*(.22+.78*streak));}'
      });
      const ribbon = new THREE.Mesh(new THREE.TubeGeometry(curve, small ? 100 : 160, .019, 6, !!part.closed), streamMat);
      ribbon.renderOrder = 2;
      layerGroup.add(ribbon);

      const hit = new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.05, 4, !!part.closed), new THREE.MeshBasicMaterial({ visible: false }));
      hit.userData.id = cur.id;
      layerGroup.add(hit);
      hitMeshes.push(hit);

      const arrows = part.closed ? [0.08, 0.41, 0.74] : [0.985];
      const coneMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false });
      for (const t of arrows) {
        const p = curve.getPointAt(t);
        const tan = curve.getTangentAt(t).normalize();
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.075, 10), coneMat);
        cone.position.copy(p);
        cone.quaternion.setFromUnitVectors(up, tan);
        cone.renderOrder = 3;
        layerGroup.add(cone);
      }

      const n = part.closed ? 70 : small ? 14 : 22;
      const attr = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', attr);
      const dotMat = new THREE.PointsMaterial({ color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.45), map: dot, size: small ? 3 : 4, sizeAttenuation: false, transparent: true, opacity: 1, depthWrite: false });
      const pts = new THREE.Points(geo, dotMat);
      pts.renderOrder = 4;
      pts.frustumCulled = false;
      layerGroup.add(pts);
      flows.push({ curve, n, attr, speed: part.closed ? 0.018 : cur.id === 'conveyor' ? 0.03 : 0.07, phase: Math.random(), group, layerGroup, streamMat, tubeMat, coneMat, dotMat, id: cur.id });
    }
    scene.add(group);
    cur.group = group;
  }

  const tags = new Map();
  for (const id of ORDER) {
    const el = document.createElement('span');
    el.className = 'tag';
    el.dataset.for = id;
    el.hidden = true;
    el.textContent = lesson(id).querySelector('h3').textContent;
    labelsEl.append(el);
    tags.set(id, el);
  }

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const tmp = new THREE.Vector3();
  let clock = 0;

  function placeFlows(t) {
    const p = new THREE.Vector3();
    for (const f of flows) {
      if (!f.group.visible || !f.layerGroup.visible) continue;
      f.streamMat.uniforms.phase.value = t * f.speed * 12;
      for (let i = 0; i < f.n; i++) {
        let u = (i / f.n + f.phase + t * f.speed) % 1;
        if (u < 0) u += 1;
        f.curve.getPointAt(u, p);
        f.attr.setXYZ(i, p.x, p.y, p.z);
      }
      f.attr.needsUpdate = true;
    }
  }
  function applyCamera() {
    camera.position.copy(ll(view.lat, view.lon, view.radius));
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, 0);
    sun.position.copy(camera.position).add(new THREE.Vector3(2, 3, 1));
  }
  function placeLabel() {
    const w = globeEl.clientWidth, h = globeEl.clientHeight;
    for (const [id, el] of tags) {
      if (id !== current) { el.hidden = true; continue; }
      const cur = CURRENTS.find((c) => c.id === id);
      const mid = cur.parts[0].pts[Math.floor(cur.parts[0].pts.length / 2)];
      tmp.copy(ll(mid[0], mid[1], (R + 0.02) * (cur.parts[0].kind === 'deep' ? depthScale() : 1)));
      const facing = tmp.clone().normalize().dot(camera.position.clone().normalize()) > 0.18;
      tmp.project(camera);
      el.hidden = !facing || !cur.group.visible;
      el.classList.add('is-on');
      const x = Math.min(w - 12, Math.max(12, (tmp.x * 0.5 + 0.5) * w));
      const y = Math.min(h - 16, Math.max(24, (-tmp.y * 0.5 + 0.5) * h));
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -150%)`;
    }
  }
  function render() {
    applyCamera();
    renderer.render(scene, camera);
    placeLabel();
    stats.calls = renderer.info.render.calls;
    stats.triangles = renderer.info.render.triangles;
    const text = `Draw calls: ${stats.calls}. Triangles: ${stats.triangles}.`;
    if (statsEl.textContent !== text) statsEl.textContent = text;
  }
  function resize() {
    const w = globeEl.clientWidth || 800;
    const hgt = globeEl.clientHeight || 480;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small || w < 760 ? 1.25 : 1.5));
    renderer.setSize(w, hgt, false);
    camera.aspect = w / Math.max(1, hgt);
    camera.updateProjectionMatrix();
  }
  let running = false, last = 0;
  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
    last = now;
    const k = reduce ? 1 : 1 - Math.exp(-dt * 5.5);
    let dLon = target.lon - view.lon;
    dLon = Math.atan2(Math.sin(dLon * D), Math.cos(dLon * D)) / D;
    view.radius += (target.radius - view.radius) * k;
    view.lon += dLon * k;
    view.lat += (target.lat - view.lat) * k;
    const settled = Math.abs(target.radius - view.radius) < 0.01 && Math.abs(dLon) < 0.1 && Math.abs(target.lat - view.lat) < 0.1;
    if (!reduce) clock += dt;
    placeFlows(clock);
    render();
    if ((reduce && settled) || document.hidden) { running = false; return; }
    requestAnimationFrame(loop);
  }
  function poke() {
    if (!running) { running = true; last = 0; requestAnimationFrame(loop); }
  }
  sceneApi = {
    highlight(id) {
      const xray = atlas.layer !== 'surface';
      globe.material.transparent = xray;
      globe.material.opacity = xray ? .27 : 1;
      globe.material.depthWrite = !xray;
      globe.material.needsUpdate = true;
      globe.renderOrder = 0;
      rim.visible = !xray;
      depthShell.visible = xray;
      depthShell.scale.setScalar(depthScale() / .88);
      for (const cur of CURRENTS) {
        const layerOK = atlas.layer === 'surface' ? cur.id !== 'conveyor' : atlas.layer === 'deep' ? cur.id === 'conveyor' : true;
        cur.group.visible = layerOK && (!atlas.isolate || !id || cur.id === id);
      }
      for (const f of flows) {
        const deep = f.layerGroup.userData.deep;
        f.layerGroup.visible = atlas.layer === 'all' || (atlas.layer === 'deep' ? deep : !deep);
        f.layerGroup.scale.setScalar(deep ? depthScale() : 1);
        const dim = !!id && f.id !== id;
        f.streamMat.uniforms.alpha.value = dim ? .12 : .78;
        f.tubeMat.opacity = dim ? 0.18 : id ? 1 : 0.8;
        f.coneMat.opacity = dim ? 0.22 : 0.95;
        f.dotMat.opacity = dim ? 0.12 : .72;
      }
      poke();
    },
    frame(id) {
      const cur = CURRENTS.find((c) => c.id === id);
      const v = cur ? cur.view : [home.lat, home.lon, home.radius];
      target.lat = v[0]; target.lon = v[1]; target.radius = v[2];
      if (reduce) Object.assign(view, { lat: v[0], lon: v[1], radius: v[2] });
      poke();
    },
    zoom(factor) {
      target.radius = Math.min(8, Math.max(2.1, target.radius * factor));
      view.radius = target.radius;
      poke();
    },
    drag(dx, dy) {
      const scale = 0.0055 * (view.radius / 4) * (180 / Math.PI) * 0.8;
      target.lon -= dx * scale;
      target.lat = Math.max(-78, Math.min(78, target.lat + dy * scale));
      view.lon = target.lon;
      view.lat = target.lat;
      poke();
    },
    pick(x, y) {
      const rect = canvas.getBoundingClientRect();
      ndc.x = ((x - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((y - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const globeHit = raycaster.intersectObject(globe, false)[0];
      const maxD = atlas.layer === 'surface' && globeHit ? globeHit.distance + 0.05 : Infinity;
      const hits = raycaster.intersectObjects(hitMeshes.filter((m) => m.parent.visible && m.parent.parent.visible), false).filter((h) => h.distance < maxD && h.point.dot(camera.position) > 0);
      if (hits.length) select(hits[0].object.userData.id, { camera: false });
    },
  };
  const pointers = new Map();
  let pinch = null, drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
    if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, moved: false };
    pinch = null;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size >= 2) {
      const pts = [...pointers.values()];
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pinch && d > 0) sceneApi.zoom(pinch / d);
      pinch = d;
      if (drag) drag.moved = true;
      return;
    }
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (dx * dx + dy * dy > 16) drag.moved = true;
    sceneApi.drag(dx, dy);
    drag.x = e.clientX; drag.y = e.clientY;
  });
  const end = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (e.type === 'pointerup' && pointers.size === 0 && drag && !drag.moved) sceneApi.pick(e.clientX, e.clientY);
    if (pointers.size === 0) drag = null;
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); sceneApi.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); running = false; fail('The 3D view stopped.'); });
  new ResizeObserver(() => { resize(); poke(); }).observe(globeEl);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) poke(); });
  resize();
  placeFlows(0);
  sceneApi.highlight(null);
  poke();
  window.__oceanStats = () => ({ calls: stats.calls, triangles: stats.triangles, current, reduce });
}

function ignoreKey(el) {
  if (!el || !el.tagName) return false;
  const t = el.tagName;
  return t === 'A' || t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || t === 'SUMMARY' || el.isContentEditable;
}
buildChips();
document.querySelectorAll('[data-ocean-layer]').forEach(b => b.addEventListener('click', () => {
  atlas.layer = b.dataset.oceanLayer;
  if ((atlas.layer === 'deep' && current !== 'conveyor') || (atlas.layer === 'surface' && current === 'conveyor')) select(null, {camera:false});
  syncAtlas(); sceneApi?.highlight(current);
}));
$('atlas-isolate').addEventListener('click', () => {atlas.isolate = !atlas.isolate;syncAtlas();sceneApi?.highlight(current);});
$('atlas-all').addEventListener('click', () => {atlas.isolate = false;atlas.layer = 'all';atlas.spacing = 0;select(null,{camera:true});});
$('atlas-spacing').addEventListener('input', e => {atlas.spacing = Number(e.target.value);syncAtlas();sceneApi?.highlight(current);});
syncAtlas();
$('next').addEventListener('click', () => step(1));
$('prev').addEventListener('click', () => step(-1));
$('zoom-in').addEventListener('click', () => sceneApi && sceneApi.zoom(0.82));
$('zoom-out').addEventListener('click', () => sceneApi && sceneApi.zoom(1.22));
$('reset').addEventListener('click', () => sceneApi && sceneApi.frame(current));
$('motion').addEventListener('click', () => {
  reduce = !reduce;
  $('motion').setAttribute('aria-pressed', reduce ? 'true' : 'false');
  persistMotion(reduce);
  if (sceneApi) sceneApi.frame(current);
});
window.addEventListener('keydown', (e) => {
  if (e.target?.closest('button') || ignoreKey(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); step(1); }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); step(-1); }
  else if (e.key === 'Escape') select(null, { camera: true });
  else if (e.key >= '1' && e.key <= '9') select(ORDER[Number(e.key) - 1], { camera: true });
  else if ((e.key === '+' || e.key === '=') && sceneApi) sceneApi.zoom(0.82);
  else if ((e.key === '-' || e.key === '_') && sceneApi) sceneApi.zoom(1.22);
});
window.addEventListener('hashchange', () => {
  const id = currentFromHash();
  if (id !== current) select(id, { hash: false, camera: true });
});
if (new URLSearchParams(location.search).get('nowebgl') === '1') fail('The 3D view is turned off in this browser.');
else {
  try {
    init3D();
    document.body.classList.add('has-webgl');
    boot.hidden = true;
    fallback.open = false;
    const hashed = currentFromHash();
    if (hashed) select(hashed, { camera: true, hash: false });
  } catch (err) {
    console.error(err);
    fail('The 3D view did not start.');
  }
}
