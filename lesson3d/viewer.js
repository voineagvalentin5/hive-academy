// A 360-degree look around a monument, with parts you can select. The same code serves every lesson that has one:
// the lesson's own folder has a world.js (named in <html data-world="...">) that says which pictures, which lights, how
// the codes in the ID map are named and what each part is called; nothing here is about any one monument.
//
// The pictures are renders of a 3D model made from the monument's published dimensions (not photographs): the same place
// and camera in two lights. Each is a band of an equirectangular picture, usually from 25 degrees below the horizon to 65
// above it. One full-screen shader turns every pixel into a direction, reads the picture there, and fades the sky above
// and the ground below the band into plain colour.
//
// A third picture, the ID map, was rendered from the same scene, camera and random seed with every surface painted a flat
// code: red = which part of the monument, green = what sort of surface, blue = which one of several. It lines up with the
// pictures pixel for pixel, so the shader can light up whatever is selected, and a click or a tap can say what is under it.
// A selection is a code with zeros for "any": (2, 0, 0) is everything with red 2, (1, 0, 5) is red 1 and blue 5.
// Selecting is the other scripts' business (sections.js); this file only draws it and reports what was picked, with events
// on the document:
//     pdg:pick  { sel, source }   the visitor tapped, clicked or pressed Enter on a part (sel is null for empty space)
//     pdg:set   { sel, center }   (listened to) show this selection, and turn to it if center is true
//     pdg:seen  { key, seen }     (sent back) whether any of the selection can be seen from here
//     pdg:ids   { ready }         the ID map has loaded, or could not be trusted
//     pdg:view  { station, band, rot, tan }   (sent) the view has just been drawn: where it points, for labels over the picture
//
// Three.js (vendored in /tour/vendor) only provides the WebGL context and the textures.
// Nothing is sent anywhere.
import * as THREE from 'three';

const world = (await import(document.documentElement.dataset.world)).default;
const { fromCode, label, key, codeOf } = world.parts;
// which (red, green, blue) can occur in this world's ID map; a world that does not say gets the Pont du Gard's ranges
const isCode = world.parts.isCode || ((r, g, b) => r <= 3 && g <= 3 && b <= 35);
// Optional: where to turn when a selection is chosen from the controls and the middle of its own pixels is nowhere in particular (a
// part that runs all round the picture, like a ring of mountains). Returns the code to turn to instead ({ r, g, b }, 0 for "any"),
// false to stay where the view is, or null for the usual: the middle of the selection's own pixels.
const turnCode = world.parts.turnCode || (() => null);

const stage = document.getElementById('pano');
const canvas = document.getElementById('scene');
const poster = document.getElementById('poster');
const boot = document.getElementById('boot');
const live = document.getElementById('live');
const tip = document.getElementById('tip');
const lightButtons = Array.from(document.querySelectorAll('[data-light]'));
const stationButtons = Array.from(document.querySelectorAll('[data-station]'));

// A world has one set of pictures, or several "stations": places to look from, each with its own pictures, its own ID map and its
// own band. world.stations = { key: { name, lights, defaultLight, band, start, ids, minSeen, dive } } and world.defaultStation;
// dive: { otherStation: { yaw, pitch } } is where the view turns toward before it goes to that other station. A world without
// stations is one station, 'main', made of the world's own lights, band, start, ids and minSeen.
const STATIONS = world.stations || { main: { name: 'View', lights: world.lights, defaultLight: world.defaultLight, band: world.band, start: world.start, ids: world.ids, minSeen: world.minSeen } };
const FIRST = world.defaultStation || Object.keys(STATIONS)[0];
const IMG = new URL('img/', world.dir).href;
const DEG = Math.PI / 180;
const FULL_WIDTH = 6144;
let station = FIRST;
let LIGHTS; // this station's lights: { key: { name, file, zenith, nadir } }; the pictures are img/<file>-<size>.webp
let BAND; // degrees below and above the horizon that this station's pictures cover
let START; // the view you first see from here
// The smallest area, in pixels of the full-size (6144 wide) map, that makes a part "in sight". A world whose map has parts only
// a few pixels across sets this above 1, so that they count as out of sight and light nothing up instead of showing a few
// stray dots. (The half-size map gives the same answer: areas are worked out for the full size.)
let MIN_SEEN;
function useStation(key) {
  const S = STATIONS[key];
  station = key;
  LIGHTS = S.lights;
  BAND = S.band;
  START = { yaw: S.start.yaw * DEG, pitch: S.start.pitch * DEG, hfov: S.start.hfov * DEG };
  MIN_SEEN = Math.max(1, Number(S.minSeen) || 1);
}
// the place and the light the address asks for: #evening, #holy, #court-evening
function fromHash() {
  const out = { station: FIRST, light: null };
  for (const t of location.hash.replace('#', '').split('-')) { if (STATIONS[t]) out.station = t; else if (t) out.light = t; }
  return out;
}
const hashFor = (st, light) => '#' + [st === FIRST ? '' : st, Object.keys(STATIONS[st].lights).length > 1 ? light : ''].filter(Boolean).join('-');
useStation(fromHash().station);

function fallback(message) {
  stage.classList.add('no-webgl');
  stage.classList.remove('is-ready');
  document.documentElement.classList.add('no-3d');
  boot.hidden = false;
  boot.textContent = message;
  document.querySelectorAll('[data-view]').forEach((b) => { b.disabled = true; });
}

function setPoster(light) {
  const base = IMG + LIGHTS[light].file;
  poster.srcset = `${base}-640.webp 640w, ${base}-1280.webp 1280w`;
  poster.src = `${base}-1280.webp`;
}

function chosenLight() {
  const h = fromHash();
  return LIGHTS[h.light] ? h.light : STATIONS[station].defaultLight;
}

function markLight(light, announce) {
  lightButtons.forEach((b) => {
    b.hidden = !LIGHTS[b.dataset.light]; // a place with a single light (inside the tent) has no light switch
    b.setAttribute('aria-pressed', String(b.dataset.light === light));
  });
  for (const row of new Set(lightButtons.map((b) => b.closest('.tools__row')).filter(Boolean))) row.hidden = !Array.from(row.querySelectorAll('[data-light]')).some((b) => !b.hidden);
  if (announce) live.textContent = `Light: ${LIGHTS[light].name}`;
  setPoster(light);
}

function markStation(key) {
  stationButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.station === key)));
}

let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false });
} catch (err) {
  renderer = null;
}

if (!renderer) {
  let light = chosenLight();
  markLight(light);
  markStation(station);
  lightButtons.forEach((b) => b.addEventListener('click', () => { light = b.dataset.light; markLight(light, true); }));
  const plainGo = (key) => { // no WebGL: going somewhere else just changes the flat picture
    if (!STATIONS[key] || key === station) return;
    const from = station;
    useStation(key);
    light = LIGHTS[light] ? light : STATIONS[key].defaultLight;
    markStation(key);
    markLight(light);
    document.dispatchEvent(new CustomEvent('pdg:stationed', { detail: { station: key, from, light } }));
  };
  stationButtons.forEach((b) => b.addEventListener('click', () => plainGo(b.dataset.station)));
  document.addEventListener('pdg:go', (e) => plainGo(e.detail && e.detail.station));
  fallback('The 3D view is not available in this browser, so this is the picture instead.');
} else {
  start();
}

function start() {
  let light = chosenLight();
  markLight(light);
  markStation(station);
  const dpr = () => Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr());
  const maxTexture = renderer.capabilities.maxTextureSize;
  const saveData = Boolean(navigator.connection && navigator.connection.saveData);
  const SIZE = maxTexture >= 6144 && window.innerWidth >= 900 && !saveData ? 6144 : 3072;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const colour = (hex) => { const c = new THREE.Color(); c.setStyle(hex, THREE.NoColorSpace); return new THREE.Vector3(c.r, c.g, c.b); };
  const blank = new THREE.DataTexture(new Uint8Array([16, 17, 22, 255]), 1, 1);
  blank.needsUpdate = true;
  const none = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  none.needsUpdate = true;

  const uniforms = {
    uA: { value: blank }, uB: { value: blank }, uMix: { value: 0 },
    uTan: { value: new THREE.Vector2(1, 1) },
    uRot: { value: new THREE.Matrix3() },
    uLat: { value: new THREE.Vector2(BAND[0] * DEG, BAND[1] * DEG) }, uLatB: { value: new THREE.Vector2(BAND[0] * DEG, BAND[1] * DEG) },
    uZenA: { value: colour(LIGHTS[light].zenith) }, uZenB: { value: colour(LIGHTS[light].zenith) },
    uNadA: { value: colour(LIGHTS[light].nadir) }, uNadB: { value: colour(LIGHTS[light].nadir) },
    uId: { value: none }, uSel: { value: new THREE.Vector3(0, 0, 0) }, uHov: { value: new THREE.Vector3(0, 0, 0) },
    uOn: { value: 0 }, uTime: { value: 0 }, uAge: { value: 9 }, uAnim: { value: reduceMotion ? 0 : 1 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 vNdc;
      void main() { vNdc = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      uniform sampler2D uA; uniform sampler2D uB; uniform float uMix;
      uniform vec2 uTan; uniform mat3 uRot; uniform vec2 uLat; uniform vec2 uLatB;
      uniform vec3 uZenA; uniform vec3 uZenB; uniform vec3 uNadA; uniform vec3 uNadB;
      uniform sampler2D uId; uniform vec3 uSel; uniform vec3 uHov;
      uniform float uOn; uniform float uTime; uniform float uAge; uniform float uAnim;
      varying vec2 vNdc;
      const float PI = 3.14159265358979;

      // The picture in a direction. v is how far up the band it is (0 the bottom edge, 1 the top edge);
      // past an edge the blurred edge row fades into the colour of the sky or the ground.
      vec3 pic(sampler2D map, vec3 zen, vec3 nad, float u, vec2 gx, vec2 gy, float v) {
        float vc = clamp(v, 0.0, 1.0);
        vec3 c = textureGrad(map, vec2(u, vc), gx, gy).rgb;
        float over = max(v - 1.0, -v);
        if (over > 0.0) {
          vec3 edge = textureLod(map, vec2(u, vc), 5.0).rgb;
          c = mix(edge, v > 1.0 ? zen : nad, smoothstep(0.0, 0.3, over));
        }
        return c;
      }
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

      // What the ID map says is at a place in the picture: (red, green, blue), as whole numbers.
      vec3 idAt(vec2 uv) { return floor(textureLod(uId, uv, 0.0).rgb * 255.0 + 0.5); }
      // Is that place part of the selection s? A zero in s means "any" (red must always match).
      bool inSel(vec3 id, vec3 s) {
        if (s.x < 0.5 || abs(id.x - s.x) > 0.5) return false;
        if (s.y > 0.5 && abs(id.y - s.y) > 0.5) return false;
        if (s.z > 0.5 && abs(id.z - s.z) > 0.5) return false;
        return true;
      }
      float edgeOf(vec2 uv, vec2 ex, vec2 ey, vec3 s, bool here) {
        float n = float(inSel(idAt(uv + ex), s)) + float(inSel(idAt(uv - ex), s)) + float(inSel(idAt(uv + ey), s)) + float(inSel(idAt(uv - ey), s));
        return here ? (n < 3.5 ? 1.0 : 0.0) : (n > 0.5 ? 1.0 : 0.0);
      }

      void main() {
        vec3 d = normalize(uRot * vec3(vNdc.x * uTan.x, vNdc.y * uTan.y, -1.0));
        float lat = asin(clamp(d.y, -1.0, 1.0));
        float v = (lat - uLat.x) / (uLat.y - uLat.x);
        float vB = (lat - uLatB.x) / (uLatB.y - uLatB.x); // the picture fading in may cover another band (another station)
        // Two readings of the same longitude, one with its seam at the back and one at the front,
        // so the texture's mip level does not jump where the picture wraps round.
        float ua = atan(d.x, -d.z) / (2.0 * PI) + 0.5;
        float ub = atan(-d.x, d.z) / (2.0 * PI) + 1.0;
        vec2 dxa = dFdx(vec2(ua, v)); vec2 dya = dFdy(vec2(ua, v));
        vec2 dxb = dFdx(vec2(ub, v)); vec2 dyb = dFdy(vec2(ub, v));
        bool useA = fwidth(ua) <= fwidth(ub);
        float u = useA ? ua : ub;
        vec2 gx = useA ? dxa : dxb;
        vec2 gy = useA ? dya : dyb;
        vec3 c = pic(uA, uZenA, uNadA, u, gx, gy, v);
        if (uMix > 0.0) c = mix(c, pic(uB, uZenB, uNadB, u, gx, gy, vB), uMix);

        // The parts. A selected part turns into a hologram of itself (cyan, scan lines, a glowing edge) and everything
        // else dims; a part under the pointer gets a lighter touch of the same.
        if (uOn > 0.5 && v >= 0.0 && v <= 1.0) {
          vec2 uv0 = vec2(u, v);
          vec2 ex = gx * 1.4;
          vec2 ey = gy * 1.4;
          vec3 i0 = idAt(uv0);
          vec3 holo = vec3(0.30, 0.89, 1.0);
          float lum = dot(c, vec3(0.299, 0.587, 0.114));
          bool onHov = inSel(i0, uHov);
          float hovEdge = uHov.x > 0.5 ? edgeOf(uv0, ex, ey, uHov, onHov) : 0.0;
          if (uSel.x > 0.5) {
            bool onSel = inSel(i0, uSel);
            float selEdge = edgeOf(uv0, ex, ey, uSel, onSel);
            // when something is chosen, a bright line sweeps down the view and the hologram appears behind it
            float sy = vNdc.y * 0.5 + 0.5;
            float r = clamp(uAge / 0.8, 0.0, 1.0);
            float sweeping = (uAnim > 0.5 && r < 1.0) ? 1.0 : 0.0;
            float beamY = 1.0 - r;
            float shown = mix(1.0, smoothstep(beamY - 0.02, beamY + 0.02, sy), sweeping);
            float beam = sweeping * exp(-pow((sy - beamY) / 0.02, 2.0));
            vec3 dimmed = mix(c, vec3(lum) * vec3(0.62, 0.72, 0.90), 0.5) * 0.52;
            if (onSel) {
              float scan = 0.5 + 0.5 * sin(gl_FragCoord.y * 1.3 - uTime * 3.0 * uAnim);
              float flick = 1.0 - 0.07 * uAnim * hash(vec2(floor(uTime * 20.0), 7.0));
              vec3 lit = mix(c, holo * (0.22 + 0.95 * lum), 0.64) * (0.80 + 0.32 * scan) * flick + holo * 0.07;
              c = mix(dimmed, lit, shown);
              c += holo * beam * 0.8;
            } else {
              c = dimmed;
            }
            c += holo * selEdge * (0.85 + 0.25 * sin(uTime * 5.0 * uAnim)) * shown;
            c += holo * hovEdge * 0.55;
          } else if (uHov.x > 0.5) {
            if (onHov) c = mix(c, holo * (0.25 + 0.95 * lum), 0.38);
            c += holo * hovEdge * 0.75;
          }
        }

        c += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

  // --- the view: where you look and how wide ---------------------------------------------
  const view = { yaw: START.yaw, pitch: START.pitch, hfov: START.hfov };
  const LIMIT = { pitchLo: -40 * DEG, pitchHi: 75 * DEG, fovLo: 38 * DEG, fovHi: 110 * DEG };
  const rotation = new THREE.Matrix4();
  const pitchM = new THREE.Matrix4();
  let vx = 0;
  let vy = 0; // radians per millisecond, for the drift after a drag
  let fade = null; // { from, ms }
  let fly = null; // turning to a selection: { t0, ms, y0, dy, p0, p1, f0, f1 }
  let raf = 0;
  let last = 0;
  let lastDraw = 0;

  /** How far up and down the view may tilt (radians) at this field of view. In a room (a station with closed: true) the picture's own band is the limit,
   *  so that the plain colour above and below it (a flat disc overhead, one underfoot) never comes into view; elsewhere it is LIMIT. */
  function pitchRange(hfov) {
    if (!STATIONS[station].closed) return [LIMIT.pitchLo, LIMIT.pitchHi];
    const half = Math.atan(Math.tan(hfov / 2) / aspect); // half the vertical field of view
    let lo = BAND[0] * DEG + half;
    let hi = BAND[1] * DEG - half;
    if (lo > hi) lo = hi = (lo + hi) / 2; // a very tall view cannot avoid it: split the difference
    return [Math.max(LIMIT.pitchLo, lo), Math.min(LIMIT.pitchHi, hi)];
  }
  function clampView() {
    view.hfov = Math.max(LIMIT.fovLo, Math.min(LIMIT.fovHi, view.hfov));
    if (STATIONS[station].closed) { // in a room, a tall screen must not see more than the picture holds: no wider than that
      const span = (BAND[1] - BAND[0]) * DEG;
      view.hfov = Math.max(LIMIT.fovLo, Math.min(view.hfov, 2 * Math.atan(Math.tan(span / 2) * aspect)));
    }
    const [pLo, pHi] = pitchRange(view.hfov);
    view.pitch = Math.max(pLo, Math.min(pHi, view.pitch));
    view.yaw = ((view.yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  }
  function size() {
    const w = Math.max(1, stage.clientWidth);
    const h = Math.max(1, stage.clientHeight);
    renderer.setPixelRatio(dpr());
    renderer.setSize(w, h, false);
    return w / h;
  }
  let aspect = size();
  function draw() {
    clampView();
    const tx = Math.tan(view.hfov / 2);
    uniforms.uTan.value.set(tx, tx / aspect);
    rotation.makeRotationY(view.yaw);
    pitchM.makeRotationX(view.pitch);
    rotation.multiply(pitchM);
    uniforms.uRot.value.setFromMatrix4(rotation);
    renderer.render(scene, camera);
    // Tell the page where the view now points, so a page can place its own labels over the picture (the Great Pyramids
    // lesson's gold pins). rot is the view's rotation, column by column; a picture direction d is on screen at
    // ndc = (c.x / -c.z / tan.x, c.y / -c.z / tan.y) with c = rot transposed times d, when c.z < 0.
    document.dispatchEvent(new CustomEvent('pdg:view', { detail: {
      station, band: BAND, rot: Array.from(uniforms.uRot.value.elements), tan: [tx, tx / aspect],
    } }));
  }

  // --- the parts: what is under every pixel, from the ID map -------------------------------
  let ids = null; // { w, h, rgba (the bottom row first, like the texture), cache }
  let sel = { r: 0, g: 0, b: 0 }; // what is selected, as a code with zeros for "any" (r 0 is nothing)
  let hov = { r: 0, g: 0, b: 0 };
  let selSince = 0;
  const pointerAt = { x: -1, y: -1, pending: false };
  const shimmering = () => !reduceMotion && (sel.r > 0 || hov.r > 0);

  async function loadIds() {
    const forStation = station; // the map is this place's: if the visitor has gone elsewhere by the time it arrives, it is not wanted
    const tell = (ready) => { if (forStation === station) document.dispatchEvent(new CustomEvent('pdg:ids', { detail: { ready } })); };
    try {
      const img = new Image();
      img.decoding = 'async';
      img.src = `${IMG}${STATIONS[station].ids}-${SIZE}.png`;
      await img.decode();
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      const cx = cv.getContext('2d', { willReadFrequently: true });
      cx.drawImage(img, 0, 0);
      const top = cx.getImageData(0, 0, w, h).data;
      // Trust the map only if it still holds codes: some browsers add noise to what a canvas gives back.
      for (let k = 0; k < 4000; k++) {
        const i = ((k * 2654435761) % (w * h)) * 4;
        if (!isCode(top[i], top[i + 1], top[i + 2], station) || top[i + 3] !== 255) throw new Error('the ID map was changed on its way');
      }
      if (forStation !== station) return;
      const rgba = new Uint8Array(w * h * 4);
      const row = w * 4;
      for (let y = 0; y < h; y++) rgba.set(top.subarray(y * row, (y + 1) * row), (h - 1 - y) * row);
      const tex = new THREE.DataTexture(rgba, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      tex.colorSpace = THREE.NoColorSpace;
      tex.needsUpdate = true;
      ids = { w, h, rgba, cache: new Map() };
      uniforms.uId.value = tex;
      tell(true);
    } catch (err) {
      if (forStation === station) ids = null;
      tell(false);
    }
  }

  /** The code under a point of the stage, in CSS pixels from its top left: { r, g, b }, or null off the picture. */
  function pickAt(px, py) {
    if (!ids) return null;
    const w = Math.max(1, stage.clientWidth);
    const h = Math.max(1, stage.clientHeight);
    const t = uniforms.uTan.value;
    const e = uniforms.uRot.value.elements;
    const dx = ((px / w) * 2 - 1) * t.x;
    const dy = (1 - (py / h) * 2) * t.y;
    const rx = e[0] * dx + e[3] * dy - e[6];
    const ry = e[1] * dx + e[4] * dy - e[7];
    const rz = e[2] * dx + e[5] * dy - e[8];
    const lat = Math.asin(Math.max(-1, Math.min(1, ry / Math.hypot(rx, ry, rz))));
    const v = (lat - BAND[0] * DEG) / ((BAND[1] - BAND[0]) * DEG);
    if (v < 0 || v >= 1) return null;
    let u = Math.atan2(rx, -rz) / (2 * Math.PI) + 0.5;
    u -= Math.floor(u);
    const X = Math.min(ids.w - 1, Math.floor(u * ids.w));
    const Y = Math.min(ids.h - 1, Math.floor(v * ids.h));
    const i = (Y * ids.w + X) * 4;
    return { r: ids.rgba[i], g: ids.rgba[i + 1], b: ids.rgba[i + 2] };
  }

  /** How much of a selection (a code, zeros for "any") the picture shows, and where its middle is: { n, yaw, pitch, hfov }, from the ID map. */
  function statsOf(r, g, b) {
    if (!ids) return null;
    const k = (r * 256 + g) * 256 + b;
    const matches = (i) => rgba[i] === r && (!g || rgba[i + 1] === g) && (!b || rgba[i + 2] === b);
    if (ids.cache.has(k)) return ids.cache.get(k);
    const { w, h, rgba } = ids;
    const step = 2;
    const lat0 = BAND[0] * DEG;
    const dlat = (BAND[1] - BAND[0]) * DEG;
    let n = 0;
    let sx = 0;
    let sy = 0;
    let sz = 0;
    for (let y = 0; y < h; y += step) {
      const lat = lat0 + ((y + 0.5) / h) * dlat;
      const cl = Math.cos(lat);
      const sl = Math.sin(lat);
      for (let x = 0; x < w; x += step) {
        const i = (y * w + x) * 4;
        if (!matches(i)) continue;
        const lon = ((x + 0.5) / w - 0.5) * 2 * Math.PI;
        sx += cl * Math.sin(lon);
        sy += sl;
        sz -= cl * Math.cos(lon);
        n++;
      }
    }
    let out = { n: 0, area: 0 };
    if (n > 0) {
      const len = Math.hypot(sx, sy, sz);
      const lonC = Math.atan2(sx, -sz);
      const latC = Math.asin(sy / len);
      let dLon = 0;
      let dLat = 0;
      for (let y = 0; y < h; y += step * 2) {
        const lat = lat0 + ((y + 0.5) / h) * dlat;
        for (let x = 0; x < w; x += step * 2) {
          const i = (y * w + x) * 4;
          if (!matches(i)) continue;
          const lon = ((x + 0.5) / w - 0.5) * 2 * Math.PI;
          dLon = Math.max(dLon, Math.abs(Math.atan2(Math.sin(lon - lonC), Math.cos(lon - lonC))));
          dLat = Math.max(dLat, Math.abs(lat - latC));
        }
      }
      // wide enough to show the selection with room round it, never wider than the start view or closer than the zoom limit
      const wide = Math.max(2 * dLon * 1.5, 2 * dLat * 1.5 * aspect);
      out = { n, area: n * step * step * (FULL_WIDTH / w) ** 2, yaw: -lonC, pitch: latC, hfov: Math.max(LIMIT.fovLo, Math.min(START.hfov, wide)) };
    }
    ids.cache.set(k, out);
    return out;
  }

  function applySel(s) {
    sel = codeOf(s, station);
    uniforms.uSel.value.set(sel.r, sel.g, sel.b);
    uniforms.uOn.value = sel.r > 0 || hov.r > 0 ? 1 : 0;
    selSince = performance.now();
    invalidate();
  }

  function setHover(s) {
    const c = codeOf(s, station);
    if (c.r !== hov.r || c.g !== hov.g || c.b !== hov.b) {
      hov = c;
      uniforms.uHov.value.set(c.r, c.g, c.b);
      uniforms.uOn.value = sel.r > 0 || hov.r > 0 ? 1 : 0;
      canvas.style.cursor = s ? 'pointer' : '';
      if (tip) {
        tip.hidden = !s;
        if (s) tip.textContent = label(s);
      }
      invalidate();
    }
    if (tip && s) {
      const x = Math.max(6, Math.min(stage.clientWidth - tip.offsetWidth - 6, pointerAt.x + 14));
      const y = Math.max(6, pointerAt.y - tip.offsetHeight - 12);
      tip.style.transform = `translate(${x}px, ${y}px)`;
    }
  }

  function updateHover() {
    if (!ids || moving || pointerAt.x < 0 || pointers.size > 0) { setHover(null); return; }
    const p = pickAt(pointerAt.x, pointerAt.y);
    setHover(p && p.r ? fromCode(p.r, p.g, p.b) : null);
  }

  function pickAndReport(px, py, source) {
    if (moving) return;
    const p = pickAt(px, py);
    document.dispatchEvent(new CustomEvent('pdg:pick', { detail: { sel: p && p.r ? fromCode(p.r, p.g, p.b) : null, source } }));
  }

  function flyTo(yaw, pitch, hfov) {
    vx = vy = 0;
    if (reduceMotion) { view.yaw = yaw; view.pitch = pitch; view.hfov = hfov; invalidate(); return; }
    let dy = yaw - view.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    fly = { t0: performance.now(), ms: 800, y0: view.yaw, dy, p0: view.pitch, p1: pitch, f0: view.hfov, f1: hfov };
    invalidate();
  }

  document.addEventListener('pdg:set', (e) => {
    if (moving) return; // the map is changing: whoever asked will ask again when the new place has arrived
    const d = e.detail || {};
    let st = null;
    const c = d.sel ? codeOf(d.sel, station) : null;
    if (c && c.r > 0 && ids) { // (a selection with red 0 is one the picture has no part for: it lights nothing and turns nowhere)
      st = statsOf(c.r, c.g, c.b);
      document.dispatchEvent(new CustomEvent('pdg:seen', { detail: { key: key(d.sel), seen: st.area >= MIN_SEEN } }));
    }
    // Light a part up only when the map says some of it is in the picture. A part that cannot be seen from here, or a
    // map that is not there (still loading, or not trusted), lights nothing up and must not dim the whole picture either.
    const inSight = Boolean(st && st.area >= MIN_SEEN);
    applySel(inSight ? d.sel : null);
    // How the view turns to a selection made from a chip or the stepper (to its middle, unless the world says otherwise):
    //   turnTo(sel, station)  false leaves the view alone; { yaw?, pitch?, hfov? } turns only as far as it says; undefined turns to the middle;
    //   turnCode(sel)         a code to turn to instead of the whole selection (a ring-shaped part turns to one of its members), or false to leave the view alone.
    const how = d.sel && world.parts.turnTo ? world.parts.turnTo(d.sel, station) : undefined;
    const t = d.sel ? turnCode(d.sel) : null;
    if (d.center && inSight && how !== false && t !== false) {
      const aim = t ? statsOf(t.r, t.g, t.b) : st; // (statsOf is null until the map has loaded, which it has by here)
      const goal = aim && aim.area >= MIN_SEEN ? aim : st;
      const to = how || {};
      const hf = to.hfov !== undefined ? to.hfov * DEG : how ? view.hfov : goal.hfov;
      const [pLo, pHi] = pitchRange(hf);
      const pitch = to.pitch !== undefined ? to.pitch * DEG : how ? view.pitch : goal.pitch;
      flyTo(to.yaw !== undefined ? to.yaw * DEG : how ? view.yaw : goal.yaw, Math.max(pLo, Math.min(pHi, pitch)), hf);
    }
  });

  function frame(now) {
    raf = 0;
    const dt = last ? Math.min(now - last, 50) : 16;
    last = now;
    let again = false;
    let moved = false;
    if (Math.abs(vx) > 1e-6 || Math.abs(vy) > 1e-6) {
      view.yaw += vx * dt;
      view.pitch += vy * dt;
      const k = Math.pow(0.004, dt / 1000);
      vx *= k;
      vy *= k;
      if (Math.abs(vx) < 2e-6) vx = 0;
      if (Math.abs(vy) < 2e-6) vy = 0;
      again = moved = true;
    }
    if (fade) {
      const t = Math.max(0, Math.min(1, (now - fade.from) / fade.ms)); // a frame's timestamp can come from just before the fade began
      uniforms.uMix.value = t * t * (3 - 2 * t);
      if (t >= 1) finishFade(); else again = moved = true;
    }
    if (fly) {
      const t = Math.max(0, Math.min(1, (now - fly.t0) / fly.ms));
      const k = t * t * (3 - 2 * t);
      view.yaw = fly.y0 + fly.dy * k;
      view.pitch = fly.p0 + (fly.p1 - fly.p0) * k;
      view.hfov = fly.f0 + (fly.f1 - fly.f0) * k;
      if (t >= 1) fly = null; else again = moved = true;
    }
    if (pointerAt.pending) { pointerAt.pending = false; updateHover(); }
    if (shimmering()) again = true;
    // while only the hologram shimmers there is no need for more than about 30 frames a second
    if (!moved && shimmering() && now - lastDraw < 30) { raf = requestAnimationFrame(frame); return; }
    uniforms.uTime.value = now / 1000;
    uniforms.uAge.value = (now - selSince) / 1000;
    draw();
    lastDraw = now;
    if (again) { raf = requestAnimationFrame(frame); } else { last = 0; }
  }
  function invalidate() { if (!raf) raf = requestAnimationFrame(frame); }

  // --- the pictures -----------------------------------------------------------------------
  const loader = new THREE.TextureLoader();
  const cache = {};
  function load(name, st = station) {
    const ck = `${st}:${name}`;
    if (!cache[ck]) {
      cache[ck] = new Promise((resolve, reject) => {
        loader.load(`${IMG}${STATIONS[st].lights[name].file}-${SIZE}.webp`, (t) => {
          t.colorSpace = THREE.NoColorSpace;
          t.wrapS = THREE.RepeatWrapping;
          t.wrapT = THREE.ClampToEdgeWrapping;
          t.minFilter = THREE.LinearMipmapLinearFilter;
          t.magFilter = THREE.LinearFilter;
          t.generateMipmaps = true;
          t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
          resolve(t);
        }, undefined, () => { delete cache[ck]; reject(new Error('picture did not load')); });
      });
    }
    return cache[ck];
  }
  function finishFade() {
    uniforms.uA.value = uniforms.uB.value;
    uniforms.uZenA.value.copy(uniforms.uZenB.value);
    uniforms.uNadA.value.copy(uniforms.uNadB.value);
    uniforms.uLat.value.copy(uniforms.uLatB.value);
    uniforms.uMix.value = 0;
    fade = null;
  }
  function setLooks(side, name, st = station) {
    const L = STATIONS[st].lights[name];
    uniforms[`uZen${side}`].value.copy(colour(L.zenith));
    uniforms[`uNad${side}`].value.copy(colour(L.nadir));
    if (side === 'B') uniforms.uLatB.value.set(STATIONS[st].band[0] * DEG, STATIONS[st].band[1] * DEG);
  }
  let shown = false; // has a picture been put on the screen yet?
  async function show(name, before) {
    let texture;
    try { texture = await load(name); } catch (err) {
      if (name !== light) return; // the visitor has already chosen another light
      if (!shown) { fallback('The 360° picture did not load, so this is the flat picture instead.'); return; }
      light = before;
      markLight(light, true);
      history.replaceState(null, '', hashFor(station, light));
      boot.hidden = false;
      boot.textContent = 'That light did not load. Try again in a moment.';
      setTimeout(() => { if (boot.textContent.startsWith('That light')) boot.hidden = true; }, 4000);
      return;
    }
    if (name !== light) return; // the visitor has already chosen another light
    boot.hidden = true;
    renderer.initTexture(texture); // upload it now, so the first frame (or the fade) does not start with a hitch
    if (!shown) {
      shown = true;
      uniforms.uA.value = texture;
      setLooks('A', name);
      stage.classList.add('is-ready');
      invalidate();
      loadIds(); // the parts come after the first picture
      return;
    }
    if (fade) finishFade();
    uniforms.uB.value = texture;
    setLooks('B', name);
    if (reduceMotion) { uniforms.uMix.value = 1; finishFade(); draw(); return; }
    fade = { from: performance.now(), ms: 700 };
    invalidate();
  }

  // --- going somewhere else: turn toward it, cross-fade to its picture, then open the view out ------------------------------------
  let moving = false; // is a change of station under way?
  const lastLight = {}; // the light the visitor last had in each station, so that coming back outside keeps the morning or the evening
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  async function goTo(target) {
    if (moving || !STATIONS[target] || target === station) return;
    const from = station;
    const T = STATIONS[target];
    const tLight = [light, lastLight[target]].find((n) => n && T.lights[n]) || T.defaultLight; // the light the visitor has now, if the other place has it, else the one they last had there
    moving = true;
    lastLight[from] = light;
    setHover(null);
    applySel(null); // the highlight belongs to this place's map
    pointers.clear();
    vx = vy = 0;
    document.dispatchEvent(new CustomEvent('pdg:leaving', { detail: { station: from, to: target } }));
    const loading = load(tLight, target); // starts at once, while the view turns toward where it is going
    const dive = STATIONS[from].dive && STATIONS[from].dive[target];
    if (dive && !reduceMotion) {
      flyTo(dive.yaw * DEG, dive.pitch * DEG, Math.max(LIMIT.fovLo, view.hfov * 0.5));
      await wait(850);
    }
    let texture;
    try { texture = await loading; } catch (err) {
      moving = false;
      boot.hidden = false;
      boot.textContent = 'That place did not load. Try again in a moment.';
      setTimeout(() => { boot.hidden = true; }, 4000);
      flyTo(view.yaw, view.pitch, START.hfov);
      document.dispatchEvent(new CustomEvent('pdg:stationed', { detail: { station, from: target, light } }));
      return;
    }
    renderer.initTexture(texture);
    if (fade) finishFade();
    uniforms.uB.value = texture;
    setLooks('B', tLight, target);
    useStation(target); // from here on the new place's band, start, map and lights are the ones in use
    light = tLight;
    markStation(target);
    markLight(light);
    history.replaceState(null, '', hashFor(target, light));
    ids = null;
    uniforms.uId.value = none;
    Object.assign(view, { yaw: START.yaw, pitch: START.pitch, hfov: reduceMotion ? START.hfov : Math.max(LIMIT.fovLo, START.hfov * 0.55) });
    if (reduceMotion) {
      uniforms.uMix.value = 1;
      finishFade();
      draw();
    } else {
      fade = { from: performance.now(), ms: 650 };
      invalidate();
      await wait(700);
      flyTo(START.yaw, START.pitch, START.hfov);
    }
    moving = false;
    loadIds();
    live.textContent = `${STATIONS[target].name}.`;
    document.dispatchEvent(new CustomEvent('pdg:stationed', { detail: { station: target, from, light } }));
    invalidate();
  }
  document.addEventListener('pdg:go', (e) => goTo(e.detail && e.detail.station));
  stationButtons.forEach((b) => b.addEventListener('click', () => goTo(b.dataset.station)));

  lightButtons.forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.light === light || moving) return;
    const before = light;
    light = b.dataset.light;
    markLight(light, true);
    history.replaceState(null, '', hashFor(station, light));
    if (!cache[`${station}:${light}`]) { boot.hidden = false; boot.textContent = 'Loading this light…'; }
    show(light, before);
  }));

  // --- looking around: drag, pinch, wheel, keys; tapping a part -------------------------------
  const pointers = new Map();
  let pinch = 0;
  let lastMove = 0;
  let tap = null; // where and when a single finger or button went down, to tell a tap from a drag
  const radPerPx = () => (view.hfov / Math.max(1, stage.clientWidth));
  const spread = () => { const [a, b] = Array.from(pointers.values()); return Math.hypot(a.x - b.x, a.y - b.y); };
  const local = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function zoomBy(factor) { fly = null; view.hfov *= factor; invalidate(); }

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    vx = vy = 0;
    fly = null;
    tap = pointers.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
    if (pointers.size === 2) pinch = spread();
    setHover(null);
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) {
      if (e.pointerType === 'mouse') { const l = local(e); pointerAt.x = l.x; pointerAt.y = l.y; pointerAt.pending = true; invalidate(); }
      return;
    }
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (pointers.size === 1) {
      const k = radPerPx();
      view.yaw += dx * k;
      view.pitch += dy * k;
      const now = performance.now();
      const dt = Math.max(1, now - lastMove);
      lastMove = now;
      vx = (dx * k) / dt;
      vy = (dy * k) / dt;
    } else if (pointers.size === 2) {
      const s = spread();
      if (pinch > 0 && s > 0) view.hfov *= pinch / s;
      pinch = s;
    }
    invalidate();
  });
  canvas.addEventListener('pointerleave', () => { pointerAt.x = -1; pointerAt.pending = true; invalidate(); });
  const release = (e) => {
    const wasTap = e.type === 'pointerup' && tap && pointers.size === 1 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 6 && performance.now() - tap.t < 600;
    pointers.delete(e.pointerId);
    pinch = 0;
    tap = null;
    if (pointers.size === 0 && (reduceMotion || performance.now() - lastMove > 90)) { vx = vy = 0; }
    if (wasTap) { const l = local(e); pickAndReport(l.x, l.y, 'tap'); }
    invalidate();
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  canvas.addEventListener('keydown', (e) => {
    const step = 6 * DEG;
    const keys = {
      ArrowLeft: () => { view.yaw += step; }, ArrowRight: () => { view.yaw -= step; }, // a positive yaw turns the view to the left
      ArrowUp: () => { view.pitch += step; }, ArrowDown: () => { view.pitch -= step; },
      '+': () => { view.hfov *= 0.9; }, '=': () => { view.hfov *= 0.9; }, '-': () => { view.hfov /= 0.9; },
      Home: () => { Object.assign(view, START); },
      Enter: () => { pickAndReport(stage.clientWidth / 2, stage.clientHeight / 2, 'key'); },
      ' ': () => { pickAndReport(stage.clientWidth / 2, stage.clientHeight / 2, 'key'); },
      Escape: () => { document.dispatchEvent(new CustomEvent('pdg:pick', { detail: { sel: null, source: 'key' } })); },
    };
    if (keys[e.key]) { e.preventDefault(); fly = null; keys[e.key](); invalidate(); }
  });
  document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => {
    const a = b.dataset.view;
    fly = null;
    if (a === 'in') zoomBy(0.8);
    else if (a === 'out') zoomBy(1.25);
    else if (a === 'reset') { vx = vy = 0; Object.assign(view, START); invalidate(); }
    else if (a === 'turn') { view.yaw += Math.PI; invalidate(); }
  }));

  canvas.addEventListener('webglcontextrestored', () => invalidate()); // three.js sets itself up again; this draws the picture again
  new ResizeObserver(() => { aspect = size(); invalidate(); }).observe(stage);
  window.addEventListener('orientationchange', () => { aspect = size(); invalidate(); });
  document.addEventListener('pdg:where', () => invalidate()); // a page script that started after the first picture asks where the view points
  show(light, light);
}
