// Worlds: the place around you, behind the HUD.
//
// 'hub' is the Discovery Hub (the stars and the honeycomb floor, built in
// main.js). 'aqua-romana' is a 360-degree picture of the Aqua Romana valley
// and 'pont-du-gard' one of the Gardon gorge with the Pont du Gard (France):
// each a band rendered in Blender (hivelens/blender/aqua_romana and
// pont_du_gard, --panorama) from the riverbank, drawn on the inside of a
// sphere that stays centred on your head, so it is as far away as the sky.
// Whatever the scene behind it holds, it costs one texture and a few draw
// calls, which is what makes it safe on a headset. It has no parallax:
// walking about does not move the world.
//
// The places of the Academy's History lessons are worlds too: Giza, Solomon's
// Temple, Machu Picchu and the Tabernacle (four of them: the camp, the court,
// and the two rooms of the tent). Their pictures are the ones the Academy site
// shows (tools/academy-worlds copies them), a band of 90, 100 or 130 degrees
// each, so a picture says what it covers (`lat`) and where its middle should
// face when you arrive (`heading`, the lesson's first view).
//
// A world with a `lights` list in content.js (the Pont du Gard, Giza, ...) has one
// picture for each light, such as sunset and golden hour: the same place and the
// same camera, only the sun, the sky and the exposure differ. A picture is fetched
// the first time it is wanted, and the one on show stays until the chosen one has
// loaded. Only a few pictures are kept ready at once (see KEEP): each is a 6144-pixel
// texture, and a headset has little memory to spare.
//
// Never in passthrough: there the room is the world.

import * as THREE from 'three';
import { worldById, lightById, lightFor } from './content.js';

const VISTAS = {
  'aqua-romana': {
    url: new URL('./worlds/aqua-romana/vista.webp', import.meta.url).href,
    lat: [-25, 65], // degrees below and above the horizon that the picture covers
    radius: 100, // metres; the camera sees to 200
    dim: 0.86, // a little darker, so the glass of the HUD stays readable on it
    zenith: '#3c5a94', // straight up, where the picture stops: the caps fade from its edge to this
    fade: [9, 4], // degrees at the top and at the bottom where the picture fades into the caps
  },
  // 'world:light' for a world that comes in more than one light
  'pont-du-gard:golden': {
    url: new URL('./worlds/pont-du-gard/vista-golden.webp', import.meta.url).href,
    lat: [-25, 65],
    radius: 100,
    dim: 0.86,
    zenith: '#3c5a94',
    fade: [9, 4],
  },
  'pont-du-gard:sunset': {
    url: new URL('./worlds/pont-du-gard/vista-sunset.webp', import.meta.url).href,
    lat: [-25, 65],
    radius: 100,
    dim: 0.86,
    zenith: '#3b3578',
    fade: [9, 4],
  },
  // The History places: the pictures of the Academy site's lessons. `zenith` and the bands are the lessons' own (their world.js),
  // `heading` is the lesson's first view (degrees turned to the left, negative to the right), so you arrive looking at what it opens on.
  ...Object.fromEntries([
    ['giza:morning', 'giza', 'vista-morning', [-25, 65], '#223258'],
    ['giza:sunset', 'giza', 'vista-sunset', [-25, 65], '#3e456f'],
    ['solomons-temple:morning', 'solomons-temple', 'vista-morning', [-25, 65], '#273a61'],
    ['solomons-temple:evening', 'solomons-temple', 'vista-evening', [-25, 65], '#354068'],
    ['tabernacle-camp:morning', 'tabernacle-camp', 'vista-morning', [-25, 65], '#314876'],
    ['tabernacle-camp:evening', 'tabernacle-camp', 'vista-evening', [-25, 65], '#495d8f'],
    ['tabernacle-court:morning', 'tabernacle-court', 'vista-morning', [-30, 70], '#3a4f77', -22],
    ['tabernacle-court:evening', 'tabernacle-court', 'vista-evening', [-30, 70], '#53628d', -22],
    ['tabernacle-holy', 'tabernacle-holy', 'vista', [-58, 72], '#723a11', 0],
    ['tabernacle-most', 'tabernacle-most', 'vista', [-58, 72], '#3d1605', -45],
    ['machu-picchu:morning', 'machu-picchu', 'vista-morning', [-25, 65], '#6e6e79', -150],
    ['machu-picchu:sunset', 'machu-picchu', 'vista-sunset', [-25, 65], '#97909a', -150],
  ].map(([key, dir, file, lat, zenith, heading = 0]) => [key, {
    url: new URL(`./worlds/${dir}/${file}.webp`, import.meta.url).href,
    lat,
    radius: 100,
    dim: 0.86,
    zenith,
    fade: [9, 4],
    heading,
  }])),
};

// The key of the picture for a world in a light (a world with one light has just its id).
const baseOf = (key) => key.split(':')[0];
function keyFor(id, light) {
  if (!worldById(id)?.lights) return id;
  return `${id}:${lightFor(id, light)}`;
}
// What to call a picture in a message: 'Pont du Gard (France) (sunset)'.
function pictureName(key) {
  const w = worldById(baseOf(key));
  const l = w?.lights ? lightById(key.split(':')[1]) : null;
  return `${w?.name ?? key}${l ? ` (${l.name.toLowerCase()})` : ''}`;
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('the picture did not load'));
    img.src = url;
  });
}

// The colours along a line of the picture (yFrac: 0 top, 1 bottom), n of them round the circle.
function edgeSamples(img, yFrac, n) {
  const c = document.createElement('canvas');
  c.width = n;
  c.height = 1;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  const rows = Math.max(2, Math.round(img.naturalHeight / 64));
  const y = Math.min(img.naturalHeight - rows, Math.max(0, Math.round(yFrac * img.naturalHeight - rows / 2)));
  ctx.drawImage(img, 0, y, img.naturalWidth, rows, 0, 0, n, 1);
  const d = ctx.getImageData(0, 0, n, 1).data;
  const out = [];
  for (let i = 0; i < n; i++) out.push(new THREE.Color().setRGB(d[i * 4] / 255, d[i * 4 + 1] / 255, d[i * 4 + 2] / 255, THREE.SRGBColorSpace));
  // Blur them round the circle, so one bright cloud at the edge does not become a streak up the cap.
  const reach = Math.max(1, Math.round(n / 32));
  return out.map((_, i) => {
    const c2 = new THREE.Color(0, 0, 0);
    for (let k = -reach; k <= reach; k++) {
      const o = out[(i + k + n) % n];
      c2.r += o.r; c2.g += o.g; c2.b += o.b;
    }
    return c2.multiplyScalar(1 / (2 * reach + 1));
  });
}
function averageOf(colours) {
  const c = new THREE.Color(0, 0, 0);
  for (const k of colours) c.r += k.r, c.g += k.g, c.b += k.b;
  return c.multiplyScalar(1 / colours.length);
}
// A cap that closes the sphere above or below the picture. Its rim takes the picture's own edge colours, azimuth by
// azimuth, so there is no seam, and it fades to one colour toward the pole.
function cap(radius, segs, rows, thetaFrom, thetaLength, rim, middle, shade, rimFirst) {
  const geo = new THREE.SphereGeometry(radius, segs, rows, 0, Math.PI * 2, thetaFrom, thetaLength);
  geo.scale(-1, 1, 1);
  const colours = new Float32Array(geo.attributes.position.count * 3);
  const tmp = new THREE.Color();
  for (let row = 0; row <= rows; row++) {
    const t = rimFirst ? 1 - row / rows : row / rows; // 1 at the rim, 0 at the pole
    const k = t * t; // the picture's colour fades toward the pole, quickly at first
    for (let col = 0; col <= segs; col++) {
      tmp.copy(middle).lerp(rim[col % segs], k).multiply(shade);
      tmp.toArray(colours, (row * (segs + 1) + col) * 3);
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false, depthWrite: false }));
  mesh.renderOrder = -1001;
  mesh.frustumCulled = false;
  return mesh;
}

// Ground under your feet: speckled in the colour of the picture's lower edge,
// fading out toward the rim so it melts into the picture.
function groundTexture(colour) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const base = `#${colour.getHexString(THREE.SRGBColorSpace)}`;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) {
    const light = rnd() > 0.5;
    ctx.fillStyle = light ? 'rgba(255,248,200,0.10)' : 'rgba(0,0,0,0.14)';
    ctx.fillRect(rnd() * size, rnd() * size, 1 + rnd() * 2.5, 2 + rnd() * 5);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
function rimFade() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.62, '#ffffff');
  g.addColorStop(1, '#000000');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function createWorlds({ renderer, scene, hub, background, maxTexture }) {
  const roots = new Map(); // picture key -> { group, floor, tiles }
  const lastUsed = new Map(); // picture key -> when it was last chosen or on show, to tell which to let go of
  const KEEP = 3; // pictures kept ready at once: both lights of a world, and the place you were in before
  const problems = new Map(); // picture key -> message
  const loading = new Map(); // picture key -> promise
  const listeners = new Set();
  let selected = 'hub'; // the world chosen
  let light = null; // the light chosen (only worlds with a `lights` list use it)
  let selectedKey = 'hub'; // the picture the world and light call for
  let shownKey = null; // the picture on show: it stays while a picture of the same world is still loading
  let mode = null; // null (preview), 'immersive-vr' or 'immersive-ar'
  let held = null; // a THREE.Color while a scene (scenes/) has the place: no picture and no Hub, just its colour behind it
  let needFacing = true;
  let facingY = 0; // how the picture is turned: its middle faces where the head pointed
  const head = new THREE.Vector3();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const fwd = new THREE.Vector3();

  const notify = () => listeners.forEach((fn) => fn(status()));

  const worldsOf = (keys) => [...new Set([...keys].map(baseOf))];
  function status() {
    return {
      selected,
      light: worldById(selected)?.lights ? selectedKey.split(':')[1] : null,
      showing: showing(),
      loaded: worldsOf(roots.keys()), // worlds with a picture ready
      vistas: [...roots.keys()], // the pictures themselves ('pont-du-gard:sunset')
      loading: worldsOf(loading.keys()),
      problems: Object.fromEntries(problems),
      textures: [...roots.values()].map((r) => r.tiles),
    };
  }
  // The picture drawn now: the chosen one once it has loaded, else the one on show if it is of the same world
  // (a change of light does not flash the Hub while the new picture loads), never in passthrough.
  function showingKey() {
    if (mode === 'immersive-ar' || held || selected === 'hub') return null;
    if (roots.has(selectedKey)) return selectedKey;
    return shownKey && baseOf(shownKey) === selected && roots.has(shownKey) ? shownKey : null;
  }
  // What is drawn now: a loaded vista (its world), unless this is passthrough.
  function showing() {
    if (mode === 'immersive-ar') return null;
    if (held) return 'scene';
    const key = showingKey();
    return key ? baseOf(key) : 'hub';
  }

  async function build(id) {
    const v = VISTAS[id];
    const img = await loadImage(v.url);
    // A texture wider than the GPU allows would not show, so the picture is cut
    // into as many equal slices as it takes (one, on a desktop GPU).
    const limit = maxTexture || renderer.capabilities.maxTextureSize || 4096;
    const tiles = Math.max(1, Math.ceil(img.naturalWidth / limit));
    const group = new THREE.Group();
    group.renderOrder = -1000;
    const [lo, hi] = v.lat;
    const thetaStart = THREE.MathUtils.degToRad(90 - hi);
    const thetaLength = THREE.MathUtils.degToRad(hi - lo);
    const shade = new THREE.Color(v.dim, v.dim, v.dim);
    const span = hi - lo;
    const [fadeTop, fadeBottom] = v.fade;
    const rowsH = 48;
    const sliceW = Math.floor(img.naturalWidth / tiles);
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy?.() ?? 1);
    const pad = 2; // each slice carries two pixels of its neighbours on either side, so the joins do not show
    for (let i = 0; i < tiles; i++) {
      let source = img;
      let slice = null;
      if (tiles > 1) {
        source = document.createElement('canvas');
        source.width = sliceW + pad * 2;
        source.height = img.naturalHeight;
        const ctx = source.getContext('2d');
        const total = sliceW + pad * 2;
        const from = (i * sliceW - pad + img.naturalWidth) % img.naturalWidth; // wraps round the back of the picture
        let done = 0;
        while (done < total) {
          const sx = (from + done) % img.naturalWidth;
          const run = Math.min(total - done, img.naturalWidth - sx);
          ctx.drawImage(img, sx, 0, run, img.naturalHeight, done, 0, run, img.naturalHeight);
          done += run;
        }
        slice = { repeat: sliceW / (sliceW + pad * 2), offset: pad / (sliceW + pad * 2) };
      }
      const tex = new THREE.Texture(source);
      if (slice) { tex.repeat.set(slice.repeat, 1); tex.offset.set(slice.offset, 0); }
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.needsUpdate = true;
      const segsW = Math.round(64 / tiles) + 8;
      const geo = new THREE.SphereGeometry(v.radius, segsW, rowsH, (i * Math.PI * 2) / tiles, (Math.PI * 2) / tiles, thetaStart, thetaLength);
      geo.scale(-1, 1, 1); // seen from inside, the picture reads the right way round
      // Fade the picture out at its top and bottom edges (vertex alpha), over the caps that reach under it.
      const rgba = new Float32Array(geo.attributes.position.count * 4);
      for (let row = 0; row <= rowsH; row++) {
        const deg = (row / rowsH) * span; // degrees below the top edge
        const up = Math.min(1, deg / fadeTop);
        const down = Math.min(1, (span - deg) / fadeBottom);
        const a = Math.min(up * up * (3 - 2 * up), down * down * (3 - 2 * down));
        for (let col = 0; col <= segsW; col++) rgba.set([shade.r, shade.g, shade.b, a], (row * (segsW + 1) + col) * 4);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(rgba, 4));
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, transparent: true, toneMapped: false, fog: false, depthWrite: false }));
      mesh.renderOrder = -1000;
      mesh.frustumCulled = false;
      group.add(mesh);
    }
    // Above and below the picture: caps that reach under its faded edges and take their colours from the picture there.
    const segs = 96;
    const topRim = edgeSamples(img, fadeTop / span, segs);
    const bottomRim = edgeSamples(img, 1 - fadeBottom / span, segs);
    const bottomColour = averageOf(bottomRim);
    const zenith = new THREE.Color(v.zenith).lerp(averageOf(topRim), 0.2);
    const rad = THREE.MathUtils.degToRad;
    group.add(
      cap(v.radius * 0.995, segs, 10, 0, thetaStart + rad(fadeTop), topRim, zenith, shade, false),
      cap(v.radius * 0.995, segs, 6, thetaStart + thetaLength - rad(fadeBottom), Math.PI - (thetaStart + thetaLength - rad(fadeBottom)), bottomRim, bottomColour, shade, true),
    );
    const floorTex = groundTexture(bottomColour);
    floorTex.repeat.set(6, 6);
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(4.5, 48),
      new THREE.MeshBasicMaterial({ map: floorTex, alphaMap: rimFade(), color: shade, transparent: true, depthWrite: false, toneMapped: false, fog: false }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.renderOrder = -999;
    group.visible = false;
    floor.visible = false;
    scene.add(group, floor);
    roots.set(id, { group, floor, tiles });
  }

  // Let go of a picture that is not on show: its textures and geometry go back to the GPU.
  function dispose(key) {
    const r = roots.get(key);
    if (!r) return;
    for (const obj of [r.group, r.floor]) {
      scene.remove(obj);
      obj.traverse((o) => {
        o.geometry?.dispose();
        const m = o.material;
        if (m) { m.map?.dispose(); m.alphaMap?.dispose(); m.dispose(); }
      });
    }
    roots.delete(key);
    lastUsed.delete(key);
  }
  // Keep the chosen picture, the one on show and the most recently used others, up to KEEP.
  function trim() {
    const keep = new Set([selectedKey, shownKey]);
    while (roots.size > KEEP) {
      let oldest = null;
      for (const k of roots.keys()) {
        if (!keep.has(k) && (oldest === null || (lastUsed.get(k) ?? 0) < (lastUsed.get(oldest) ?? 0))) oldest = k;
      }
      if (oldest === null) break;
      dispose(oldest);
    }
  }

  function ensure(id) {
    if (id === 'hub' || roots.has(id) || loading.has(id) || !VISTAS[id]) return null;
    const job = build(id)
      .then(() => problems.delete(id))
      .catch((err) => problems.set(id, `The ${pictureName(id)} did not load: ${err.message}.`))
      .finally(() => { loading.delete(id); refresh(); });
    loading.set(id, job);
    return job;
  }

  function refresh() {
    const key = showingKey();
    if (key) { shownKey = key; lastUsed.set(key, performance.now()); }
    for (const [k, r] of roots) {
      const on = k === key;
      r.group.visible = on;
      r.floor.visible = on;
    }
    hub.visible = showing() === 'hub';
    scene.background = mode === 'immersive-ar' ? null : held ?? background;
    trim();
    notify();
  }

  return {
    // Choose a world (and the light it is seen in); the picture is fetched the
    // first time it is wanted, and the Hub shows meanwhile, unless the same
    // world's other light is on show.
    select(id, wantedLight = light) {
      if (!worldById(id)) return;
      const key = keyFor(id, wantedLight);
      light = wantedLight;
      if (id === selected && key === selectedKey) return;
      if (id !== selected) {
        needFacing = true; // a new world faces where you look; a new light keeps the picture as it is
        shownKey = null;
      }
      selected = id;
      selectedKey = key;
      lastUsed.set(key, performance.now());
      problems.delete(key);
      ensure(key);
      refresh();
    },
    // A scene has the place (scenes/): the picture and the Hub give way to the colour behind it (never in passthrough), until release().
    hold(colour) { held = new THREE.Color(colour); refresh(); },
    release() { held = null; refresh(); },
    get held() { return Boolean(held); },
    // Load it ahead of time (for tests and for the start card).
    preload(id, wantedLight = light) {
      const key = keyFor(id, wantedLight);
      return ensure(key) ?? loading.get(key) ?? Promise.resolve();
    },
    apply(newMode) {
      mode = newMode;
      refresh();
    },
    // Turn the picture so its middle is where you are looking: at the start of
    // a session, and when you choose a world.
    faceHead() { needFacing = true; },
    update(headPosition, headQuaternion, floorY = 0) {
      const key = showingKey();
      const r = roots.get(key);
      if (!r) return;
      head.copy(headPosition);
      if (needFacing && headQuaternion) {
        // The picture's middle faces -X when unrotated (see build), so spin it to the way the head points. A picture
        // with a `heading` (the lesson's first view, degrees to the left of its middle) turns so that is what you face.
        fwd.set(0, 0, -1).applyQuaternion(headQuaternion);
        euler.y = Math.atan2(fwd.z, -fwd.x) - THREE.MathUtils.degToRad(VISTAS[key]?.heading ?? 0);
        needFacing = false;
        facingY = euler.y;
      }
      r.group.rotation.y = facingY;
      r.group.position.copy(head);
      r.floor.position.set(head.x, floorY + 0.01, head.z);
    },
    status,
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    get selected() { return selected; },
    get light() { return worldById(selected)?.lights ? selectedKey.split(':')[1] : null; },
    get showing() { return showing(); },
    problem: (id) => problems.get(keyFor(id, light)) ?? null,
  };
}
