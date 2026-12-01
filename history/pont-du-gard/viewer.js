// A 360-degree look around the Pont du Gard.
//
// The two pictures are renders of a 3D model made from the monument's published
// dimensions (not photographs): the same place and camera, with the sun at 3.5 and at 12
// degrees. Each is a band of an equirectangular picture, from 25 degrees below the horizon
// to 65 above it. One full-screen shader turns every pixel into a direction, reads the
// picture there, and fades the sky above and the ground below the band into plain colour.
// Three.js (vendored in /tour/vendor) only provides the WebGL context and the textures.
// Nothing is sent anywhere.
import * as THREE from 'three';

const stage = document.getElementById('pano');
const canvas = document.getElementById('scene');
const poster = document.getElementById('poster');
const boot = document.getElementById('boot');
const live = document.getElementById('live');
const lightButtons = Array.from(document.querySelectorAll('[data-light]'));

const LIGHTS = {
  sunset: { name: 'Sunset', file: 'pdg-sunset', zenith: '#3b3578', nadir: '#2a2a20' },
  golden: { name: 'Golden hour', file: 'pdg-golden', zenith: '#3c5a94', nadir: '#6a6244' },
};
const BAND = [-25, 65]; // degrees below and above the horizon that the pictures cover
const IMG = new URL('./img/', import.meta.url).href;
const DEG = Math.PI / 180;
const START = { yaw: 0, pitch: 9 * DEG, hfov: 86 * DEG };

function fallback(message) {
  stage.classList.add('no-webgl');
  stage.classList.remove('is-ready');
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
  const h = location.hash.replace('#', '');
  return LIGHTS[h] ? h : 'sunset';
}

function markLight(light, announce) {
  lightButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.light === light)));
  if (announce) live.textContent = `Light: ${LIGHTS[light].name}`;
  setPoster(light);
}

let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false });
} catch (err) {
  renderer = null;
}

if (!renderer) {
  const light = chosenLight();
  markLight(light);
  lightButtons.forEach((b) => b.addEventListener('click', () => markLight(b.dataset.light, true)));
  fallback('The 3D view is not available in this browser, so this is the picture instead.');
} else {
  start();
}

function start() {
  let light = chosenLight();
  markLight(light);
  const dpr = () => Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr());
  const maxTexture = renderer.capabilities.maxTextureSize;
  const saveData = Boolean(navigator.connection && navigator.connection.saveData);
  const SIZE = maxTexture >= 6144 && window.innerWidth >= 900 && !saveData ? 6144 : 3072;

  const colour = (hex) => { const c = new THREE.Color(); c.setStyle(hex, THREE.NoColorSpace); return new THREE.Vector3(c.r, c.g, c.b); };
  const blank = new THREE.DataTexture(new Uint8Array([16, 17, 22, 255]), 1, 1);
  blank.needsUpdate = true;

  const uniforms = {
    uA: { value: blank }, uB: { value: blank }, uMix: { value: 0 },
    uTan: { value: new THREE.Vector2(1, 1) },
    uRot: { value: new THREE.Matrix3() },
    uLat: { value: new THREE.Vector2(BAND[0] * DEG, BAND[1] * DEG) },
    uZenA: { value: colour(LIGHTS[light].zenith) }, uZenB: { value: colour(LIGHTS[light].zenith) },
    uNadA: { value: colour(LIGHTS[light].nadir) }, uNadB: { value: colour(LIGHTS[light].nadir) },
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
      uniform vec2 uTan; uniform mat3 uRot; uniform vec2 uLat;
      uniform vec3 uZenA; uniform vec3 uZenB; uniform vec3 uNadA; uniform vec3 uNadB;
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

      void main() {
        vec3 d = normalize(uRot * vec3(vNdc.x * uTan.x, vNdc.y * uTan.y, -1.0));
        float lat = asin(clamp(d.y, -1.0, 1.0));
        float v = (lat - uLat.x) / (uLat.y - uLat.x);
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
        if (uMix > 0.0) c = mix(c, pic(uB, uZenB, uNadB, u, gx, gy, v), uMix);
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
  let raf = 0;
  let last = 0;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function clampView() {
    view.pitch = Math.max(LIMIT.pitchLo, Math.min(LIMIT.pitchHi, view.pitch));
    view.hfov = Math.max(LIMIT.fovLo, Math.min(LIMIT.fovHi, view.hfov));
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
  }
  function frame(now) {
    raf = 0;
    const dt = last ? Math.min(now - last, 50) : 16;
    last = now;
    let again = false;
    if (Math.abs(vx) > 1e-6 || Math.abs(vy) > 1e-6) {
      view.yaw += vx * dt;
      view.pitch += vy * dt;
      const k = Math.pow(0.004, dt / 1000);
      vx *= k;
      vy *= k;
      if (Math.abs(vx) < 2e-6) vx = 0;
      if (Math.abs(vy) < 2e-6) vy = 0;
      again = true;
    }
    if (fade) {
      const t = Math.max(0, Math.min(1, (now - fade.from) / fade.ms)); // a frame's timestamp can come from just before the fade began
      uniforms.uMix.value = t * t * (3 - 2 * t);
      if (t >= 1) finishFade(); else again = true;
    }
    draw();
    if (again) { raf = requestAnimationFrame(frame); } else { last = 0; }
  }
  function invalidate() { if (!raf) raf = requestAnimationFrame(frame); }

  // --- the pictures -----------------------------------------------------------------------
  const loader = new THREE.TextureLoader();
  const cache = {};
  function load(name) {
    if (!cache[name]) {
      cache[name] = new Promise((resolve, reject) => {
        loader.load(`${IMG}${LIGHTS[name].file}-${SIZE}.webp`, (t) => {
          t.colorSpace = THREE.NoColorSpace;
          t.wrapS = THREE.RepeatWrapping;
          t.wrapT = THREE.ClampToEdgeWrapping;
          t.minFilter = THREE.LinearMipmapLinearFilter;
          t.magFilter = THREE.LinearFilter;
          t.generateMipmaps = true;
          t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
          resolve(t);
        }, undefined, () => { delete cache[name]; reject(new Error('picture did not load')); });
      });
    }
    return cache[name];
  }
  function finishFade() {
    uniforms.uA.value = uniforms.uB.value;
    uniforms.uZenA.value.copy(uniforms.uZenB.value);
    uniforms.uNadA.value.copy(uniforms.uNadB.value);
    uniforms.uMix.value = 0;
    fade = null;
  }
  function setLooks(side, name) {
    uniforms[`uZen${side}`].value.copy(colour(LIGHTS[name].zenith));
    uniforms[`uNad${side}`].value.copy(colour(LIGHTS[name].nadir));
  }
  let shown = false; // has a picture been put on the screen yet?
  async function show(name, before) {
    let texture;
    try { texture = await load(name); } catch (err) {
      if (name !== light) return; // the visitor has already chosen another light
      if (!shown) { fallback('The 360° picture did not load, so this is the flat picture instead.'); return; }
      light = before;
      markLight(light, true);
      history.replaceState(null, '', `#${light}`);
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
      return;
    }
    if (fade) finishFade();
    uniforms.uB.value = texture;
    setLooks('B', name);
    if (reduceMotion) { uniforms.uMix.value = 1; finishFade(); draw(); return; }
    fade = { from: performance.now(), ms: 700 };
    invalidate();
  }

  lightButtons.forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.light === light) return;
    const before = light;
    light = b.dataset.light;
    markLight(light, true);
    history.replaceState(null, '', `#${light}`);
    if (!cache[light]) { boot.hidden = false; boot.textContent = 'Loading this light…'; }
    show(light, before);
  }));

  // --- looking around: drag, pinch, wheel, keys -------------------------------------------
  const pointers = new Map();
  let pinch = 0;
  let lastMove = 0;
  const radPerPx = () => (view.hfov / Math.max(1, stage.clientWidth));
  const spread = () => { const [a, b] = Array.from(pointers.values()); return Math.hypot(a.x - b.x, a.y - b.y); };
  function zoomBy(factor) { view.hfov *= factor; invalidate(); }

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    vx = vy = 0;
    if (pointers.size === 2) pinch = spread();
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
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
  const release = (e) => {
    pointers.delete(e.pointerId);
    pinch = 0;
    if (pointers.size === 0 && (reduceMotion || performance.now() - lastMove > 90)) { vx = vy = 0; }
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
    };
    if (keys[e.key]) { e.preventDefault(); keys[e.key](); invalidate(); }
  });
  document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => {
    const a = b.dataset.view;
    if (a === 'in') zoomBy(0.8);
    else if (a === 'out') zoomBy(1.25);
    else if (a === 'reset') { vx = vy = 0; Object.assign(view, START); invalidate(); }
    else if (a === 'turn') { view.yaw += Math.PI; invalidate(); }
  }));

  canvas.addEventListener('webglcontextrestored', () => invalidate()); // three.js sets itself up again; this draws the picture again
  new ResizeObserver(() => { aspect = size(); invalidate(); }).observe(stage);
  window.addEventListener('orientationchange', () => { aspect = size(); invalidate(); });
  show(light, light);
}
