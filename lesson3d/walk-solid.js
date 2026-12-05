// The Solid look for walk mode (lesson3d/walk.js): the same model the hologram draws, shaded and lit, with a colour per part
// (stone, wood, cloth, gold, bronze, sand, grass...) and a small pattern drawn by the shader from the world position (stone
// courses, wood grain, a weave, sand ripples), so there are no texture files to download and it stays light enough for a
// headset. Which part is which material is in the lesson's walk-config.js (`solid`: a list of [pattern, kind, colour]).
// The colours are the model's choices for a picture, not claims about the monument; the lesson's own text is unchanged.
import * as THREE from 'three';

const KIND = { plain: 0, stone: 1, wood: 2, cloth: 3, metal: 4, sand: 5, grass: 6, water: 7, glow: 8, rock: 9 };
const COLOR = {
  plain: '#b8b1a4', stone: '#cdbf9f', wood: '#8a5a33', cloth: '#e9e3d3', metal: '#d4a640', sand: '#d6b77c',
  grass: '#7f8f55', water: '#4f7f9a', glow: '#ffb347', rock: '#8c8478',
};
const SCALE = { plain: 1.3, stone: 1.6, wood: 3, cloth: 6, metal: 2, sand: 0.35, grass: 0.5, water: 0.4, glow: 1, rock: 0.4 };

const NOISE = `
  varying vec3 vWp;
  uniform float uScale;
  float hsh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float vno(vec3 x) {
    vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hsh(i), hsh(i + vec3(1, 0, 0)), f.x), mix(hsh(i + vec3(0, 1, 0)), hsh(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hsh(i + vec3(0, 0, 1)), hsh(i + vec3(1, 0, 1)), f.x), mix(hsh(i + vec3(0, 1, 1)), hsh(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { return 0.6 * vno(p) + 0.3 * vno(p * 2.7) + 0.1 * vno(p * 7.1); }
  vec3 pat(vec3 w) {
    float n = fbm(w * uScale);
  #if KIND == 1
    vec3 fn = abs(normalize(cross(dFdx(w), dFdy(w))));
    float along = fn.x > fn.z ? w.z : w.x;           // the joints run along the face, whichever way it faces
    float h = 0.6; float row = floor(w.y / h); float off = mod(row, 2.0) * 0.55;
    float u = fract(along / 1.25 + off); float v = fract(w.y / h);
    float joint = fn.y > 0.8 ? 1.0 : smoothstep(0.0, 0.035, v) * smoothstep(0.0, 0.025, u) * smoothstep(0.0, 0.025, 1.0 - u);
    float tone = 0.88 + 0.22 * hsh(vec3(floor(along / 1.25 + off), row, 3.0));
    return vec3((0.80 + 0.30 * n) * tone * mix(0.62, 1.0, joint));
  #elif KIND == 2
    float g = sin((w.x + w.z) * 9.0 + n * 6.0) * 0.5 + 0.5;
    return vec3(0.78 + 0.22 * g + 0.12 * n);
  #elif KIND == 3
    float weave = 0.94 + 0.06 * sin(w.x * 140.0) * sin(w.y * 140.0 + w.z * 140.0);
    float fold = 0.9 + 0.1 * sin((w.x + w.z) * 5.0);
    return vec3(weave * fold * (0.92 + 0.12 * n));
  #elif KIND == 4
    return vec3(0.86 + 0.32 * n);
  #elif KIND == 5
    float rip = 0.95 + 0.05 * sin(w.x * 1.7 + w.z * 0.6 + n * 5.0);
    return vec3(rip * (0.82 + 0.28 * n));
  #elif KIND == 6
    return vec3(0.75 + 0.4 * n) * vec3(0.95, 1.03, 0.92);
  #elif KIND == 9
    return vec3(0.7 + 0.45 * n);
  #else
    return vec3(0.9 + 0.18 * n);
  #endif
  }`;

function material(kind, color) {
  if (kind === 'glow') return new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, fog: true });
  const m = new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide });
  if (kind === 'metal') m.emissive = new THREE.Color(color).multiplyScalar(0.18);
  if (kind === 'water') { m.transparent = true; m.opacity = 0.85; }
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uScale = { value: SCALE[kind] || 1 };
    sh.defines = { ...(sh.defines || {}), KIND: KIND[kind] ?? 0 };
    sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = NOISE + '\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= pat(vWp);');
  };
  m.customProgramCacheKey = () => `walk-solid-${kind}`;
  return m;
}

export function createSolid({ parts, config, scene, camera }) {
  const S = config.solid || {};
  const rules = S.parts || [];
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);
  const mats = new Map();
  const get = (kind, color) => {
    const k = `${kind}|${color}`;
    if (!mats.has(k)) mats.set(k, material(kind, color));
    return mats.get(k);
  };
  let tris = 0;
  for (const p of parts) {
    const rule = rules.find((r) => r[0].test(p.name)) || [null, p.role === 'ground' ? 'sand' : 'plain'];
    const kind = rule[1];
    if (kind === 'hide') continue;
    const m = new THREE.Mesh(p.geom, get(kind, rule[2] || COLOR[kind] || COLOR.plain));
    m.raycast = () => {};
    m.userData.part = p;
    p.solid = m;
    group.add(m);
    tris += (p.geom.index ? p.geom.index.count : p.geom.attributes.position.count) / 3;
  }
  // flat floors the model draws no ground for (walk-config `pads`)
  for (const pad of config.pads || []) {
    const g = new THREE.PlaneGeometry(pad.x[1] - pad.x[0], pad.z[1] - pad.z[0]).rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, get(pad.kind || 'sand', pad.color || COLOR.sand));
    m.position.set((pad.x[0] + pad.x[1]) / 2, pad.y + 0.002, (pad.z[0] + pad.z[1]) / 2);
    m.raycast = () => {};
    group.add(m);
  }
  // water the walker does not stand on (walk-config `solid.water`): drawn only in the Solid look
  for (const w of S.water || []) {
    const g = new THREE.PlaneGeometry(w.x[1] - w.x[0], w.z[1] - w.z[0]).rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, get('water', w.color || COLOR.water));
    m.position.set((w.x[0] + w.x[1]) / 2, w.y, (w.z[0] + w.z[1]) / 2);
    m.raycast = () => {};
    group.add(m);
  }
  // doorways the model draws closed (walk-config `doors` with `frame`): a dark opening on the wall, both faces
  for (const d of config.doors || []) {
    if (!d.frame) continue;
    const f = d.frame; // { x } or { z } for the wall's plane, the opening's span along the wall, and its height
    const w = f.span[1] - f.span[0];
    const g = new THREE.PlaneGeometry(w, f.h);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: f.color || '#1b140d', side: THREE.DoubleSide, fog: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    if (f.x !== undefined) { m.rotation.y = Math.PI / 2; m.position.set(f.x, f.y + f.h / 2, (f.span[0] + f.span[1]) / 2); }
    else m.position.set((f.span[0] + f.span[1]) / 2, f.y + f.h / 2, f.z);
    m.raycast = () => {};
    group.add(m);
    if (f.x2 !== undefined) { const m2 = m.clone(); m2.position.x = f.x2; group.add(m2); } // the wall's inner face
  }
  // light: a sky dome, the sky's and the ground's light, and the sun
  const top = new THREE.Color(S.sky || '#5f8fc9');
  const horizon = new THREE.Color(S.horizon || '#dfe6ea');
  const far = Math.min(config.far || 260, 2800);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(far * 0.98, 32, 16), new THREE.ShaderMaterial({
    uniforms: { uTop: { value: top }, uHorizon: { value: horizon }, uGround: { value: new THREE.Color(S.groundTint || '#8b7b62') } },
    vertexShader: 'varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uGround; varying vec3 vD; void main() { float y = vD.y; vec3 c = y > 0.0 ? mix(uHorizon, uTop, pow(y, 0.6)) : mix(uHorizon, uGround, min(1.0, -y * 4.0)); gl_FragColor = vec4(c, 1.0); }',
    side: THREE.BackSide, depthWrite: false, fog: false,
  }));
  dome.renderOrder = -10;
  dome.raycast = () => {};
  dome.frustumCulled = false;
  dome.onBeforeRender = (r, s, cam) => { dome.position.setFromMatrixPosition(cam.matrixWorld); };
  group.add(dome);
  const hemi = new THREE.HemisphereLight(top.clone().lerp(new THREE.Color('#ffffff'), 0.5), new THREE.Color(S.bounce || '#8a7656'), S.ambient ?? 1.7);
  group.add(hemi);
  const sun = new THREE.DirectionalLight(S.sunColor || '#fff1d6', S.sunPower ?? 2.1);
  const d = S.sun || [0.5, 0.8, 0.35];
  sun.position.set(d[0], d[1], d[2]).normalize().multiplyScalar(100);
  group.add(sun);
  group.add(sun.target);
  const fog = new THREE.Fog(horizon, far * (S.fogNear ?? 0.25), far * 0.95);
  void camera;
  return {
    tris: Math.round(tris),
    set(on) {
      group.visible = on;
      scene.fog = on ? fog : null;
    },
  };
}
