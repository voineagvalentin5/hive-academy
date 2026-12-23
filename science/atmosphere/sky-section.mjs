// A slice through the air for the Atmosphere lesson: one flat picture that stands behind the Earth's edge and always faces
// the viewer. Clouds, ozone, meteors and aurora are drawings at the right heights, not a weather model.
//
// Two ways to draw height, and everything between them:
//   m = 0  true size: 100 km of air is 1.6 % of the Earth's radius
//   m = 1  stretched: the lowest 100 km is drawn about 35 times too tall, and the exosphere is squeezed
import * as THREE from 'three';

export const EARTH_R = 1.42;
export const THERMO_TOP = 650; // drawing split inside the approximate 500-700 km top
export const LAYERS = [
  { id: 'troposphere', km0: 0, km1: 12, color: '#7fb9ea' },
  { id: 'stratosphere', km0: 12, km1: 50, color: '#3f7fd0' },
  { id: 'mesosphere', km0: 50, km1: 85, color: '#4757ae' },
  { id: 'thermosphere', km0: 85, km1: THERMO_TOP, color: '#7a5fb4' },
  { id: 'exosphere', km0: THERMO_TOP, km1: 10000, color: '#a79f93' },
];
const KM = [0, 100, 700, 10000], TALL = [0, 0.78, 1.11, 1.30].map((x) => EARTH_R + x), REAL = KM.map((km) => EARTH_R * (1 + km / 6371));

/** the four fixed points of the height scale for a mix m between true size (0) and stretched (1) */
export const knots = (m) => TALL.map((t, i) => REAL[i] + (t - REAL[i]) * m);
export function radiusAt(km, m = 1) { const k = knots(m), i = km <= 100 ? 0 : km <= 700 ? 1 : 2; return k[i] + (Math.min(km, 10000) - KM[i]) / (KM[i + 1] - KM[i]) * (k[i + 1] - k[i]); }
export function kmAt(r, m = 1) { const k = knots(m), i = r < k[1] ? 0 : r < k[2] ? 1 : 2; return KM[i] + (r - k[i]) / (k[i + 1] - k[i]) * (KM[i + 1] - KM[i]); }
/** top of the troposphere in km: lower near the poles, higher near the equator (sinLat is the sine of the latitude) */
export function tropopause(sinLat) { const x = Math.max(0, Math.min(1, (Math.abs(sinLat) - 0.40) / 0.50)); return 18 - 10.5 * x * x * (3 - 2 * x); }

const FRAGMENT = `
varying vec2 vP;
uniform vec4 uKnots; uniform vec3 uRight, uUp, uToward, uSun; uniform float uTime, uShow, uCos, uAim, uOrbit, uLit[5], uDim[5];
float hash(vec3 p){ p = fract(p * 0.3183099 + vec3(0.1, 0.23, 0.37)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec2 q, float z){ vec3 p = vec3(q, z); float a = 0.5, s = 0.0; for (int i = 0; i < OCT; i++) { s += a * noise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; } return s; }
float kmAt(float r){ return r < uKnots.y ? (r - uKnots.x) / (uKnots.y - uKnots.x) * 100.0 : r < uKnots.z ? 100.0 + (r - uKnots.y) / (uKnots.z - uKnots.y) * 600.0 : 700.0 + (r - uKnots.z) / (uKnots.w - uKnots.z) * 9300.0; }
float radius(float km){ return km < 100.0 ? uKnots.x + km / 100.0 * (uKnots.y - uKnots.x) : km < 700.0 ? uKnots.y + (km - 100.0) / 600.0 * (uKnots.z - uKnots.y) : uKnots.z + (km - 700.0) / 9300.0 * (uKnots.w - uKnots.z); }
float bump(float x){ return exp(-x * x); }

// clouds, in kilometers along the ground and up: low puffs, a few storm towers that flatten out at the top, thin high streaks.
// x is how solid the cloud is here, y how brightly the Sun, up on the left, lights it
vec2 clouds(vec2 q, float top, float t){
  float x = q.x + t, y = q.y, lumps = fbm(vec2(x * 0.40, y * 0.46), 2.0) - 0.47, fine = fbm(vec2(x * 1.25, y * 1.35), 5.0) - 0.47;
  float body = smoothstep(0.6, 1.2, y) * (1.0 - smoothstep(2.4, 5.4, y)), field = fbm(vec2(x * 0.15, y * 0.22), 7.0) + 0.17 * body - 0.15 + fine * 0.10;
  float low = smoothstep(0.49, 0.585, field) * body, lowLight = 0.46 + 0.30 * smoothstep(0.8, 3.4, y) + 1.5 * (field - 0.50) + 0.45 * fine;
  float cell = floor(x / 52.0), lot = hash(vec3(cell, 3.0, 5.0)), from = x - (cell + 0.3 + 0.4 * hash(vec3(cell, 8.0, 1.0))) * 52.0;
  float grown = smoothstep(0.60, 0.97, y / top), wide = 3.0 + 1.6 * (1.0 - y / top) + 13.0 * grown * grown * grown, d = abs(from) - wide + lumps * 7.0 + fine * 3.0;
  float tower = lot > 0.42 ? smoothstep(0.7, -0.9, d) * smoothstep(0.7, 1.3, y) * (1.0 - smoothstep(top * 0.955, top * 1.0, y + fine * 1.2)) : 0.0;
  float towerLight = 0.60 - 0.30 * clamp(from / wide, -1.0, 1.0) + 0.85 * lumps + 0.55 * fine + 0.16 * (y / top) - 0.20 * grown * (1.0 - smoothstep(0.80, 0.97, y / top));
  float streaks = smoothstep(0.50, 0.82, fbm(vec2(x * 0.045, y * 0.95), 4.0)) * smoothstep(0.60, 0.76, y / top) * (1.0 - smoothstep(0.86, 0.98, y / top)) * 0.5;
  return tower > max(low, streaks) ? vec2(tower, towerLight) : low > streaks ? vec2(low, lowLight) : vec2(streaks, 0.92);
}
float streak(vec2 p, vec2 a, vec2 b, float w, out float u){ vec2 d = b - a; u = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0); return smoothstep(w * mix(0.25, 1.0, u), 0.0, length(p - a - d * u)); }
vec2 polar(float a, float km){ return vec2(sin(a), cos(a)) * radius(km); }

void main(){
  float r = length(vP), ang = atan(vP.x, vP.y), at = ang + uAim, px = fwidth(r) + 1e-6; // at: the angle in the picture, whichever way the view is panned
  if (r < uKnots.x * 0.98 || uShow < 0.002) discard;
  float h = max(kmAt(r), 0.0);
  vec3 dir = uToward * uCos + (uRight * sin(ang) + uUp * cos(ang)) * sqrt(1.0 - uCos * uCos); // the place on the horizon below this point
  float lat = abs(dir.y), ground = dot(dir, uSun), mu = ground + 0.13 * sqrt(clamp(h / 400.0, 0.0, 1.0)); // sunlight lasts longer high up
  float day = smoothstep(-0.13, 0.20, mu), night = 1.0 - smoothstep(-0.13, 0.03, ground), dusk = bump((mu + 0.03) / 0.10);
  float top = 18.0 - 10.5 * smoothstep(0.40, 0.90, lat), rT = radius(top), rS = radius(50.0), rM = radius(85.0), rE = radius(${THERMO_TOP.toFixed(1)});

  int i = r < rT ? 0 : r < rS ? 1 : r < rM ? 2 : r < rE ? 3 : 4;
  float lo = i == 0 ? uKnots.x : i == 1 ? rT : i == 2 ? rS : i == 3 ? rM : rE, hi = i == 0 ? rT : i == 1 ? rS : i == 2 ? rM : i == 3 ? rE : uKnots.w, t = clamp((r - lo) / (hi - lo), 0.0, 1.0);
  vec3 dayC = i == 0 ? mix(vec3(0.74, 0.87, 0.97), vec3(0.37, 0.64, 0.93), t) : i == 1 ? mix(vec3(0.235, 0.475, 0.80), vec3(0.090, 0.245, 0.57), t)
            : i == 2 ? mix(vec3(0.105, 0.230, 0.580), vec3(0.075, 0.140, 0.420), t) : i == 3 ? mix(vec3(0.082, 0.115, 0.335), vec3(0.050, 0.050, 0.165), t) : mix(vec3(0.052, 0.050, 0.120), vec3(0.020, 0.021, 0.036), t);
  vec3 nightC = i == 0 ? mix(vec3(0.070, 0.115, 0.235), vec3(0.050, 0.092, 0.215), t) : i == 1 ? mix(vec3(0.048, 0.090, 0.225), vec3(0.036, 0.066, 0.180), t)
            : i == 2 ? mix(vec3(0.052, 0.066, 0.195), vec3(0.042, 0.050, 0.155), t) : i == 3 ? mix(vec3(0.054, 0.048, 0.150), vec3(0.036, 0.030, 0.098), t) : mix(vec3(0.036, 0.031, 0.075), vec3(0.017, 0.017, 0.030), t);
  vec3 col = mix(nightC, dayC, day) * (1.0 + 0.20 * exp(-t * 8.0));
  col = mix(col, vec3(0.99, 0.60, 0.27), dusk * exp(-h / 6.5) * 0.82); col = mix(col, vec3(0.74, 0.44, 0.50), dusk * exp(-h / 24.0) * 0.30); col += vec3(0.72, 0.86, 1.0) * exp(-h / 1.5) * 0.30 * day;

  if (i == 0) {
    vec2 c = clouds(vec2(at * uKnots.x / (uKnots.y - uKnots.x) * 100.0, h), top, uTime * 0.35);
    vec3 lit = mix(vec3(0.47, 0.56, 0.70), vec3(1.0, 0.985, 0.955), smoothstep(0.0, 1.0, c.y)); lit = mix(lit * vec3(0.12, 0.15, 0.24), lit, day); lit = mix(lit, vec3(1.0, 0.62, 0.36) * (0.35 + 0.65 * c.y), dusk * 0.55);
    col = mix(col, lit, c.x * 0.96);
  } else if (i == 1) {
    col += (fbm(vec2(at * 22.0, h * 0.42), uTime * 0.01) - 0.47) * 0.075 * (0.25 + 0.75 * day);
    float band = bump((h - 31.0) / 7.5) * (0.80 + 0.45 * fbm(vec2(at * 30.0 + uTime * 0.01, h * 0.12), 5.0)); col += mix(vec3(0.03, 0.10, 0.11), vec3(0.09, 0.27, 0.24), day) * band * (0.55 + 0.7 * uLit[1]);
  } else if (i == 2) {
    float ice = bump((h - 82.5) / 1.7) * smoothstep(0.70, 0.84, lat) * (0.25 + 0.75 * max(dusk, 0.6 * night)); // clouds of ice at the very top
    col += vec3(0.56, 0.82, 1.0) * ice * (0.18 + 0.82 * smoothstep(0.38, 0.72, fbm(vec2(at * 62.0, h * 0.30 - at * 9.0), uTime * 0.03))) * 0.62;
  } else if (i == 3) {
    col += vec3(0.24, 0.50, 0.28) * bump((h - 97.0) / 5.0) * (0.20 - 0.13 * day);
    float along = at * 118.0, fold = fbm(vec2(along * 0.11, uTime * 0.03), 1.0), foot = 103.0 + 16.0 * fbm(vec2(along * 0.20 + fold * 3.0, uTime * 0.05), 6.0);
    float ray = 0.22 + 1.25 * pow(noise(vec3(along * 1.05 + fold * 9.0, uTime * 0.22, 3.0)), 1.7) + 0.35 * noise(vec3(along * 5.0 + fold * 20.0, uTime * 0.5, 9.0));
    float curtain = smoothstep(foot - 5.0, foot + 7.0, h) * exp(-max(h - foot, 0.0) / 150.0) * ray * smoothstep(0.800, 0.840, lat) * night;
    col += mix(vec3(0.24, 0.98, 0.56), vec3(0.80, 0.20, 0.58), smoothstep(150.0, 330.0, h)) * curtain * (0.95 + 0.25 * uLit[3]);
  } else { // a few lone atoms, farther and farther apart
    vec2 g = vec2(at * 62.0, r * 25.0 - uTime * 0.05), id = floor(g), f = fract(g) - 0.5, o = vec2(hash(vec3(id, 1.0)), hash(vec3(id, 2.0))) * 0.7 - 0.35;
    col += vec3(0.80, 0.86, 1.0) * step(hash(vec3(id, 3.0)), 0.42 * (1.0 - t)) * smoothstep(0.075, 0.0, length(f - o)) * (0.3 + 0.6 * hash(vec3(id, 4.0)));
  }
  // meteors: bright heads that burn out in the mesosphere; the same few streaks repeat all the way round
  if (h > 55.0 && h < 130.0) { float turn = mod(at + 0.4, 1.0) - 0.4; vec2 m = vec2(sin(turn), cos(turn)) * r;
    for (int k = 0; k < 3; k++) {
      float n = float(k), run = fract(uTime * 0.09 + n * 0.37 + 0.30), a0 = 0.150 + n * 0.072, live = smoothstep(0.0, 0.08, run) * (1.0 - smoothstep(0.55, 0.75, run)), go = min(run * 2.6, 1.0), u;
      vec2 a = polar(a0, 112.0 - 4.0 * n), b = mix(a, polar(a0 + 0.052 - 0.010 * n, 66.0 + 6.0 * n), go); float s = streak(m, a, b, 0.0075, u);
      col += (vec3(1.0, 0.45, 0.14) * u + vec3(1.0, 0.94, 0.82) * pow(u, 5.0)) * s * live * (0.25 + 0.75 * night) * 1.25;
    }
  }

  for (int k = 0; k < 5; k++) if (k == i) col = mix(col, vec3(dot(col, vec3(0.3, 0.55, 0.15))) * vec3(0.78, 0.88, 1.0), 0.45 * uDim[k]) * (1.0 - 0.52 * uDim[k]) * (1.0 + 0.16 * uLit[k]);
  // fine lines where one layer ends and the next begins; a dashed gold one at 100 km, where space is said to start
  float edge = min(min(abs(r - rT), abs(r - rS)), min(abs(r - rM), abs(r - rE)));
  col += vec3(0.75, 0.88, 1.0) * (1.0 - smoothstep(0.0, px * 1.5, edge)) * (0.17 + 0.15 * day);
  col += vec3(0.95, 0.74, 0.38) * (1.0 - smoothstep(0.0, px * 1.4, abs(r - uKnots.y))) * step(0.45, fract(at * r / px / 11.0)) * 0.62;
  if (uOrbit > 0.0) col += vec3(1.0, 0.86, 0.60) * (1.0 - smoothstep(0.0, px * 1.3, abs(r - radius(400.0)))) * step(0.4, fract(at * r / px / 9.0)) * 0.7 * uOrbit; // the station's height
  float w = px * 2.4, pick = 0.0;
  for (int k = 0; k < 5; k++) if (k == i) pick = uLit[k] * (1.0 - smoothstep(0.0, w, min(r - lo, hi - r)));
  col += vec3(1.0, 0.80, 0.46) * pick * 0.55;
  gl_FragColor = vec4(col, uShow * (i == 4 ? 1.0 - smoothstep(0.45, 1.0, t) : 1.0));
}`;

export function createSky({ fine = true } = {}) {
  const uniforms = {
    uKnots: { value: new THREE.Vector4() }, uRight: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3() }, uToward: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3() },
    uTime: { value: 0 }, uShow: { value: 1 }, uCos: { value: 0 }, uAim: { value: 0 }, uOrbit: { value: 0 }, uLit: { value: [0, 0, 0, 0, 0] }, uDim: { value: [0, 0, 0, 0, 0] },
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShaderMaterial({
    defines: { OCT: fine ? 5 : 3 }, uniforms, transparent: true, depthWrite: false, toneMapped: false, fragmentShader: FRAGMENT,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  }));
  mesh.name = 'sky-section'; mesh.frustumCulled = false; mesh.renderOrder = -1;
  const lit = [0, 0, 0, 0, 0], dim = [0, 0, 0, 0, 0], ids = LAYERS.map((l) => l.id);
  return {
    mesh, uniforms,
    /** turns the slice to the camera; distance is the camera's distance from the middle of the Earth, aim is how far the view is panned along the horizon */
    face(camera, distance, m, sun, aim) {
      const e = camera.matrixWorld.elements; uniforms.uRight.value.set(e[0], e[1], e[2]); uniforms.uUp.value.set(e[4], e[5], e[6]); uniforms.uToward.value.set(e[8], e[9], e[10]);
      uniforms.uCos.value = EARTH_R / distance; uniforms.uAim.value = aim; uniforms.uKnots.value.fromArray(knots(m)); uniforms.uSun.value.copy(sun); uniforms.uShow.value = Math.min(1, m * 1.6); mesh.visible = m > 0.002;
      mesh.quaternion.copy(camera.quaternion); mesh.scale.setScalar(distance / Math.sqrt(distance * distance - EARTH_R * EARTH_R));
    },
    choose(id, hovered) { ids.forEach((l, i) => { lit[i] = l === hovered ? 0.8 : l === id ? 0.6 : 0; dim[i] = id && l !== id && l !== hovered ? 1 : 0; }); },
    /** eases the highlight; returns true while something is still changing */
    step(k) {
      let moving = false; for (let i = 0; i < 5; i++) for (const [now, to] of [[uniforms.uLit.value, lit], [uniforms.uDim.value, dim]]) { const d = to[i] - now[i]; if (Math.abs(d) > 0.004) { now[i] += d * k; moving = true; } else now[i] = to[i]; }
      return moving;
    },
  };
}
