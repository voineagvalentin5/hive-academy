// How sand and glass look. Shared by the Sand Sphere and Surround Studio, so THREE is passed in and nothing here is tied
// to one version of it. Colors are written as they should appear on screen.

const GRAIN_VERTEX = `
attribute vec3 off; attribute float tint; attribute float room; attribute float speed;
uniform float uSize, uScale, uBy, uPitch, uMany, uFocus, uBeat;
varying vec3 vClump; varying float vPacked, vDeep, vTint, vT, vFar, vRad;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  vRad = length(position);
  float node = smoothstep(0.84, 0.93, vRad);
  float size = uSize * (0.82 + 0.4 * tint) * uScale / -mv.z * mix(1.0, 0.04 + 5.4 * node, step(0.5, uFocus));
  gl_PointSize = max(1.5, size * (1.0 + uBeat * 0.28));
  vClump = normalize(normalMatrix * off); vDeep = length(off); vPacked = smoothstep(0.012, 0.045, room); vTint = tint;
  vec4 mid = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); vFar = clamp((mid.z - mv.z) / length(modelViewMatrix[0].xyz) * 0.5 + 0.5, 0.0, 1.0);
  float local = uBy < 0.5 ? uPitch : (uBy < 1.5 ? vRad / 0.96 : clamp(speed * 1.6, 0.0, 1.0));
  float band = fract(atan(position.z, position.x) * 0.318 + position.y * 0.92 + local * 0.18);
  vT = uMany > 0.5 ? band : local;
}`;

const GRAIN_FRAGMENT = `
precision highp float;
uniform vec3 uA, uB, uC; uniform float uPaint, uGlow, uMany, uFocus, uBeat;
varying vec3 vClump; varying float vPacked, vDeep, vTint, vT, vFar, vRad;
void main(){
  vec2 q = gl_PointCoord * 2.0 - 1.0; float r2 = dot(q, q); if (r2 > 1.0) discard;
  if (uFocus > 0.5 && vRad < 0.72) discard;
  vec3 n = vec3(q.x, -q.y, sqrt(1.0 - r2));
  vec3 N = normalize(n * 0.75 + vClump * vPacked * 1.15);
  float key = max(0.0, dot(N, normalize(vec3(-0.5, 0.78, 0.5)))), fill = max(0.0, dot(N, normalize(vec3(0.8, -0.25, 0.45))));
  float shade = mix(1.0, smoothstep(0.1, 1.0, vDeep), vPacked * 0.55);
  vec3 sand = mix(vec3(0.97, 0.80, 0.52), vec3(0.74, 0.53, 0.31), vTint); sand = mix(sand, vec3(1.0, 0.95, 0.85), step(0.9, vTint));
  float t = clamp(vT, 0.0, 1.0); vec3 paint = t < 0.5 ? mix(uA, uB, t * 2.0) : mix(uB, uC, t * 2.0 - 1.0);
  vec3 bright = paint * (1.18 + 0.42 * vTint);
  vec3 base = mix(sand, mix(paint * (0.86 + 0.28 * vTint), bright, step(0.5, uMany)), uPaint);
  float node = smoothstep(0.84, 0.93, vRad);
  float lift = mix(1.0, 0.015 + 1.7 * node, step(0.5, uFocus));
  vec3 c = base * (0.24 + 1.05 * key * vec3(1.0, 0.96, 0.88) + 0.26 * fill * vec3(0.6, 0.78, 1.0)) * shade * lift;
  c += pow(max(0.0, N.z * 0.6 + key * 0.5), 18.0) * 0.12;
  c *= mix(mix(1.08, 0.5, vFar), mix(1.28, 0.86, vFar), step(0.5, uMany)) * uGlow * (1.0 + uBeat * 0.22);
  gl_FragColor = vec4(c, 1.0);
}`;

export const PALETTES = Object.freeze({
  tan: { name: 'Sand', paint: 0, stops: [[0.92, 0.72, 0.38], [0.98, 0.82, 0.48], [1, 0.92, 0.68]] },
  tide: { name: 'Tide', paint: 1, stops: [[0.12, 0.52, 1], [0.18, 0.94, 0.98], [1, 0.72, 0.12]] },
  dusk: { name: 'Dusk', paint: 1, stops: [[0.78, 0.42, 1], [1, 0.42, 0.62], [1, 0.88, 0.28]] },
  grove: { name: 'Grove', paint: 1, stops: [[0.18, 0.92, 0.48], [0.86, 0.98, 0.28], [1, 0.78, 0.22]] }
});

// The diameter each dot needs so that "count" dots hold this much sand, in sphere radii.
export const grainSize = (count, share = 0.0045) => 2 * Math.cbrt(share * 0.64 / count) * 1.14;

export function makeGrains(THREE, sand, { size = grainSize(sand.count) } = {}) {
  const g = new THREE.BufferGeometry(), live = (a, n) => { const b = new THREE.BufferAttribute(a, n); b.setUsage(THREE.DynamicDrawUsage); return b; };
  const tint = new Float32Array(sand.count); for (let i = 0; i < sand.count; i++) tint[i] = (i * 0.6180339887) % 1;
  g.setAttribute('position', live(sand.pos, 3)); g.setAttribute('room', live(sand.room, 1)); g.setAttribute('speed', live(sand.speed, 1));
  g.setAttribute('off', new THREE.BufferAttribute(sand.off, 3)); g.setAttribute('tint', new THREE.BufferAttribute(tint, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.05);
  const s = PALETTES.tan.stops, m = new THREE.ShaderMaterial({ vertexShader: GRAIN_VERTEX, fragmentShader: GRAIN_FRAGMENT, uniforms: {
    uSize: { value: size }, uScale: { value: 600 }, uBy: { value: 0 }, uPitch: { value: 0.4 }, uPaint: { value: 0 }, uGlow: { value: 1 }, uMany: { value: 0 }, uFocus: { value: 0 }, uBeat: { value: 0 },
    uA: { value: new THREE.Vector3(...s[0]) }, uB: { value: new THREE.Vector3(...s[1]) }, uC: { value: new THREE.Vector3(...s[2]) } } });
  return new THREE.Points(g, m);
}
export function setPalette(material, id) {
  const p = PALETTES[id] || PALETTES.tan, u = material.uniforms; u.uPaint.value = p.paint;
  u.uA.value.set(...p.stops[0]); u.uB.value.set(...p.stops[1]); u.uC.value.set(...p.stops[2]);
}

const GLASS_VERTEX = `
varying vec3 vN, vV;
void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const GLASS_FRAGMENT = `
precision highp float;
uniform vec3 uTint; uniform float uGlow, uBack;
varying vec3 vN, vV;
float pane(vec3 R, vec3 A, vec2 size){
  vec3 X = normalize(cross(vec3(0.0, 1.0, 0.0), A)), Y = cross(A, X); float d = dot(R, A); if (d < 0.15) return 0.0;
  vec2 q = abs(vec2(dot(R, X), dot(R, Y)) / d), e = 1.0 - smoothstep(size - 0.07, size, q), bars = smoothstep(0.0, 0.035, q);
  return e.x * e.y * mix(0.2, 1.0, bars.x * bars.y);
}
void main(){
  vec3 N = normalize(vN), V = normalize(vV); if (uBack > 0.5) N = -N;
  float edge = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.4);
  vec3 R = reflect(-V, N);
  float a = uBack > 0.5 ? edge * 0.35 + pane(R, normalize(vec3(0.62, -0.7, 0.2)), vec2(0.34, 0.24)) * 0.16
                        : edge * 0.78 + pane(R, normalize(vec3(-0.86, 0.52, -0.12)), vec2(0.3, 0.42)) * 0.42 + 0.012;
  gl_FragColor = vec4(mix(uTint, vec3(0.96, 0.99, 1.0), edge * 0.6) * (1.0 + uGlow), clamp(a + uGlow * edge * 0.5, 0.0, 1.0));
}`;
export function makeGlass(THREE, radius = 1.02, detail = 48) {
  const geo = new THREE.SphereGeometry(radius, detail, Math.round(detail * 0.66)), group = new THREE.Group();
  const shared = { uTint: { value: new THREE.Vector3(0.62, 0.78, 0.94) }, uGlow: { value: 0 } };
  for (const back of [1, 0]) {
    const m = new THREE.ShaderMaterial({ vertexShader: GLASS_VERTEX, fragmentShader: GLASS_FRAGMENT, transparent: true, depthWrite: false, side: back ? THREE.BackSide : THREE.FrontSide, uniforms: { ...shared, uBack: { value: back } } });
    const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = back ? 1 : 5; group.add(mesh);
  }
  group.userData.uniforms = shared;
  return group;
}
