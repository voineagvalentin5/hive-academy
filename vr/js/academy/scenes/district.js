// A district as a place to walk: the lesson's own buildings (vendor/history/<lesson>/world.js, which builds them in code) in the lesson's
// own light, with the five stops labelled in the air. It answers the same calls as a walked model (lesson3d/walk-world.js), so scenes.js
// moves you through it the same way. It downloads nothing. dispose() lets go of everything and gives the renderer back as it was.
import * as THREE from 'three';
import { createGround, rayToBox } from './districts.js';
import { createStory } from './district-story.js';

const REACH = 45; // metres: how far away a place can be pointed at
// Each lesson's sky, as its page draws it: `warm` is 0 by day, 1 at sunset, 2 at night.
const SKIES = {
  uruk: `vec3 n=normalize(d);float h=clamp(n.y*2.1,0.,1.);vec3 c=mix(mix(vec3(1.,.84,.67),vec3(1.,.59,.31),warm),mix(vec3(.21,.57,.8),vec3(.12,.18,.38),warm),pow(h,.62));float a=distance(n,normalize(vec3(-.68,.095,-1.)));c+=vec3(1.,.8,.43)*(.45*exp(-a*5.)+1.-smoothstep(.031,.034,a));gl_FragColor=vec4(c,1.);`,
  daniel: `vec3 n=normalize(d);float h=clamp(n.y*1.8,0.,1.);float dusk=clamp(warm,0.,1.),night=clamp(warm-1.,0.,1.);
vec3 day=mix(vec3(.78,.78,.73),vec3(.22,.45,.65),pow(h,.58));vec3 evening=mix(vec3(.75,.44,.27),vec3(.12,.2,.34),pow(h,.58));vec3 c=mix(mix(day,evening,dusk),mix(vec3(.055,.075,.13),vec3(.014,.025,.065),h),night);
float a=distance(n,normalize(vec3(-.68,.5,.25)));c+=vec3(1.,.79,.48)*(.12*exp(-a*7.)+1.-smoothstep(.025,.029,a))*(1.-night);
vec2 star=floor(n.xz/max(.15,n.y)*300.);float v=fract(sin(dot(star,vec2(12.9898,78.233)))*43758.5453);c+=vec3(.6,.72,1.)*step(.9994,v)*smoothstep(.1,.6,n.y)*night;gl_FragColor=vec4(c,1.);`,
};

/** The soft light all round that the Daniel page reflects in its bronze and glazed brick. */
function surroundings(renderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color('#9aaab6');
  for (const [x, y, z, w, h, color] of [[0, 10, 0, 25, 25, '#f4e5d0'], [-12, 2, 0, 18, 8, '#d8b985'], [12, 4, 0, 16, 12, '#aec9e0']]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.12);
  pmrem.dispose();
  room.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return target;
}

function createLabel(place, index) {
  const canvas = document.createElement('canvas');
  canvas.width = 640; canvas.height = 128;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(5, 1), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
  mesh.name = `district-label-${index}`;
  mesh.renderOrder = 1000;
  mesh.position.set(...place.label);
  let was = '';
  return {
    mesh,
    draw(done, lit) {
      const now = `${done}${lit}`;
      if (now === was) return;
      was = now;
      const c = canvas.getContext('2d');
      c.clearRect(0, 0, 640, 128);
      c.beginPath();
      c.roundRect(6, 10, 628, 108, 54);
      c.fillStyle = lit ? '#6C5937' : 'rgba(36,39,45,0.86)';
      c.fill();
      c.lineWidth = lit ? 7 : 4;
      c.strokeStyle = lit ? '#FFDC8C' : '#E8B964';
      c.stroke();
      c.fillStyle = done ? '#BBE09E' : '#FFDC8C';
      c.font = '600 58px "Academy Sans", "Segoe UI", sans-serif';
      c.textBaseline = 'middle';
      c.textAlign = 'center';
      c.fillText(done ? '✓' : String(index + 1), 62, 66);
      c.fillStyle = '#EFEBE0';
      c.font = '500 58px "Academy Sans", "Segoe UI", sans-serif';
      c.fillText(place.name, 350, 66, 500);
      texture.needsUpdate = true;
    },
  };
}

/**
 * @param o.def       one entry of DISTRICTS
 * @param o.mods      what its load() gave: [world.js, history.js]
 * @param o.pos       the walker's feet: the host owns it, move() and place() set it
 * @param o.renderer  the host's renderer: shadows, tone and reflections need it
 */
export function createDistrict({ def, mods: [worldMod, words], pos, renderer }) {
  const group = new THREE.Group();
  group.name = 'district';
  const was = { on: renderer.shadowMap.enabled, type: renderer.shadowMap.type, auto: renderer.shadowMap.autoUpdate };
  const place = worldMod.district(group); // it only ever adds to what it is given
  const shadows = () => { renderer.shadowMap.needsUpdate = true; }; // nothing here moves by itself, so shadows are drawn only when asked for
  const story = createStory({ def, words, world: place, changed: () => { shadows(); if (still) clock += 5; } }); // with reduced motion the writing is there at once
  const ground = createGround(def.walk, place.walls, story.on);

  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -41, right: 41, top: 40, bottom: -40, near: 1, far: 139 });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.00026;
  sun.shadow.normalBias = 0.025;
  const skyLight = new THREE.HemisphereLight('#ffffff', def.ground, 1);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(174, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { warm: { value: 0 } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform float warm;void main(){${SKIES[def.sky]}}`,
  }));
  const labels = def.places.map(createLabel);
  group.add(sun, skyLight, sky, ...labels.map((l) => l.mesh));
  const fog = new THREE.FogExp2('#ffffff', 0.01);
  const around = def.toneMapped ? surroundings(renderer) : null;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  let light = def.lights[0];
  let clock = 0;
  let last = null;
  let still = false;
  const eye = new THREE.Vector3();
  const ray = new THREE.Raycaster();
  function setLook(id) {
    light = def.lights.find((l) => l.id === id) ?? def.lights[0];
    sun.position.set(...light.sun);
    sun.color.set(light.sunColor);
    sun.intensity = light.sunLight;
    skyLight.color.set(light.sky);
    skyLight.intensity = light.skyLight;
    sky.material.uniforms.warm.value = light.warm;
    fog.color.set(light.fog);
    fog.density = light.haze;
    shadows();
  }
  setLook(light.id);

  const spots = { start: def.walk.start, ...Object.fromEntries(def.places.map((p, i) => [`stop-${i}`, { ...p.stand, label: p.name }])) };
  /** What a ray points at: a label, or the thing a stop is about. { part: the stop, distance }, or null. */
  function hitAt(origin, direction) {
    let best = null;
    const near = (part, distance) => { if (distance !== null && distance < REACH && (!best || distance < best.distance)) best = { part, distance }; };
    const o = origin.toArray(), d = direction.clone().normalize().toArray();
    def.places.forEach((p, i) => p.boxes.forEach((b) => near(i, rayToBox(o, d, b))));
    ray.set(origin, direction);
    // a label is drawn over everything, so it is also what you point at first
    const on = labels.map((l, i) => ({ i, hit: l.mesh.visible ? ray.intersectObject(l.mesh, false)[0] : null })).filter((h) => h.hit).sort((a, b) => a.hit.distance - b.hit.distance)[0];
    return on ? { part: on.i, distance: on.hit.distance } : best;
  }

  return {
    group,
    story,
    config: { eye: def.walk.eye, speed: def.walk.speed, sprint: def.walk.sprint, start: 'start', spots },
    // what scenes.js asks a lesson about its parts: here a part is a stop
    world: { parts: { key: (s) => `stop-${s.stop}`, describe: (s) => ({ title: words.historyStops[s.stop].title, lead: words.historyStops[s.stop].story, facts: [] }) } },
    selFor: (part) => ({ stop: part }),
    opened: (s) => story.open(s ? s.stop : null),
    hitAt,
    heightsAt: ground.heightsAt,
    floorAt: ground.floorAt,
    move: (dx, dz) => ground.move(pos, dx, dz),
    place(spot) {
      pos.set(spot.x, def.walk.heightAt(spot.x, spot.z), spot.z);
      return spot.yaw ?? Math.atan2(-(spot.look[0] - spot.x), -(spot.look[1] - spot.z));
    },
    paint(sel, hover) {
      const done = story.done();
      labels.forEach((l, i) => l.draw(done.includes(i), sel?.stop === i || hover?.stop === i));
    },
    setLook,
    lights: def.lights.map(({ id, label }) => ({ id, label })),
    get look() { return light.id; },
    get clear() { return new THREE.Color(light.fog).getHex(); },
    get fog() { return fog; },
    /** What the scene is lit by and drawn through, beside its own lights: scenes.js sets these for this scene alone. */
    get environment() { return around?.texture ?? null; },
    get environmentIntensity() { return light.shine ?? 1; },
    get tone() { return def.toneMapped ? { mapping: THREE.ACESFilmicToneMapping, exposure: light.exposure } : null; },
    update(seconds, reduceMotion = false, head = null) {
      still = reduceMotion;
      if (last !== null && !reduceMotion) clock += Math.min(0.1, Math.max(0, seconds - last));
      last = seconds;
      if (place.tick(clock)) shadows();
      sky.position.set(pos.x, 0, pos.z);
      eye.set(pos.x, pos.y + def.walk.eye, pos.z);
      if (head) eye.copy(head);
      for (const { mesh } of labels) {
        const far = Math.hypot(mesh.position.x - eye.x, mesh.position.z - eye.z);
        mesh.visible = far > 5; // where you stand needs no sign
        mesh.scale.setScalar(THREE.MathUtils.clamp(far * 0.042, 0.35, 1.8)); // so that it can be read from across the court
        mesh.rotation.y = Math.atan2(eye.x - mesh.position.x, eye.z - mesh.position.z);
      }
    },
    dispose() {
      group.removeFromParent();
      group.traverse((o) => {
        o.geometry?.dispose();
        for (const m of [o.material ?? []].flat()) {
          for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
          m.dispose();
        }
        if (o.isInstancedMesh || o.isLight) o.dispose();
      });
      around?.dispose();
      Object.assign(renderer.shadowMap, { enabled: was.on, type: was.type, autoUpdate: was.auto, needsUpdate: was.auto });
    },
  };
}
