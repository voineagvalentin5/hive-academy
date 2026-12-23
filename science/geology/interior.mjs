// The inside of the Earth for the Geology lesson: two cut faces through crust and mantle, and behind them the molten outer
// core, cut away further so that the whole inner core shows as a ball.
// The rock texture, the slow loops in the mantle and the swirls in the core are drawings, not a simulation.
//
// Scale, with the surface at radius 1.42: both cores are true to scale and the lower mantle nearly so. The upper mantle and
// asthenosphere are drawn thicker, and the crust five times too thick everywhere, so its thin and thick parts still compare.
import * as THREE from 'three';

export const SURFACE = 1.42;
export const RADII = { inner: 0.2723, outer: 0.7757, lower: 1.185, upper: 1.265, astheno: 1.345 };
/** the globe is opened over the Atlantic: the cuts follow 76 W and 8 E */
export const CUT_LON = [-76, 8];
export const CUT_MID = 34 * Math.PI / 180, CUT_HALF = 42 * Math.PI / 180;
export const ORDER = ['inner', 'outer', 'lower', 'upper', 'astheno', 'crust'];
const KM = SURFACE / 6371 * 5; // scene units per km of crust, times five
// kilometres of crust every 2 degrees from pole to pole: tools/earth/crust_profile.py
const CRUST = [
  [8,15,18,29,40,40,35,31,31,37,37,35,35,35,36,36,36,36,37,37,37,37,37,36,37,36,35,33,23,11,7,7,7,20,26,21,17,11,7,8,25,37,42,44,43,38,36,36,38,42,51,54,36,9,7,7,7,7,7,7,7,7,7,7,7,7,7,13,18,21,22,16,7,7,7,7,7,7,7,15,30,32,36,36,36,36,37,38,40,42,43],
  [7,7,7,7,20,27,18,13,13,12,10,18,30,35,41,41,36,35,35,36,37,40,43,31,20,23,23,36,37,36,37,38,41,42,40,39,39,38,38,39,39,37,36,30,18,18,15,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,7,8,7,7,7,7,7,7,7,7,7,7,25,40,44,44,44,43,43,43,43,43,43],
];
export const crustAt = (face, lat) => { const x = Math.max(0, Math.min(90, (90 - lat) / 2)), i = Math.min(89, Math.floor(x)), c = CRUST[face]; return (c[i] + (c[i + 1] - c[i]) * (x - i)) * KM; };

/** which layer a point on a cut face belongs to; r is its distance from the centre */
export function layerAt(face, r, lat) {
  if (r > SURFACE) return null;
  if (r > SURFACE - crustAt(face, lat)) return 'crust';
  if (r > RADII.astheno) return 'upper'; // the stiff top of the mantle, which moves with the crust as a plate
  if (r > RADII.upper) return 'astheno';
  if (r > RADII.lower) return 'upper';
  return r > RADII.outer ? 'lower' : r > RADII.inner ? 'outer' : 'inner';
}

const NOISE = `
float hash(vec3 p){ p = fract(p * 0.3183099 + vec3(0.1, 0.23, 0.37)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < OCT; i++) { s += a * noise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; } return s; }`;

const LOOK = `
uniform float uTime, uGlow; uniform float uLit[6], uDim[6];
vec3 choose(vec3 c, float dim, float lit){ float g = dot(c, vec3(0.3, 0.55, 0.15)); c = mix(c, vec3(g) * vec3(0.9, 0.78, 0.72), dim * 0.5) * (1.0 - 0.6 * dim); return c * (1.0 + 0.3 * lit); }`;

// crust and mantle, on a flat cut from the axis to the surface
const FACE_FRAGMENT = `
${NOISE}
${LOOK}
uniform float uFace; uniform sampler2D uCrust;
varying vec2 vP; varying vec3 vObj;
const float PI = 3.14159265, R = ${SURFACE.toFixed(4)}, R1 = ${RADII.outer.toFixed(4)}, R2 = ${RADII.lower.toFixed(4)}, R3 = ${RADII.upper.toFixed(4)}, R4 = ${RADII.astheno.toFixed(4)};
void main(){
  float r = length(vP), px = fwidth(r) + 1e-6, polar = atan(vP.x, vP.y);
  float cover = clamp((R - r) / px + 0.5, 0.0, 1.0) * clamp((r - R1) / px + 0.5, 0.0, 1.0);
  if (cover <= 0.0) discard;
  vec3 p = vObj; float grain = fbm(p * 26.0), rock = fbm(p * 7.0), speck = noise(p * 95.0);
  float thick = texture2D(uCrust, vec2(0.5, polar / PI)).r * 0.15, Rc = R - thick;

  // Slow turning in the mantle, as a drawing: hot rock rises in narrow plumes, cool rock sinks in sheets, and the loops close
  // under the plates. psi is constant along each loop.
  float s = clamp((r - R1) / (R4 - R1), 0.0, 1.0), bend = (fbm(p * 1.9 + 4.0) - 0.47) * 0.55;
  float c = polar / PI * 6.0 + uFace + bend * sin(PI * s), turn = mod(floor(c), 2.0) * 2.0 - 1.0, up = cos(PI * c), psi = sin(PI * s) * abs(sin(PI * c));
  float plume = pow(max(up, 0.0), mix(26.0, 5.0, s * s)) * (1.0 - 0.62 * s) * smoothstep(1.0, 0.86, s);
  float slab = pow(max(-up, 0.0), mix(10.0, 34.0, s)) * smoothstep(0.02, 0.75, s);
  float around = atan(s - 0.5, (fract(c) - 0.5) * 1.1) * turn, run = 0.5 + 0.5 * cos(around * 3.0 + uTime * 0.55 + floor(c) * 2.1);
  float fp = fwidth(psi) + 1e-5, loops = (1.0 - smoothstep(0.4, 1.7, abs(psi - 0.30) / fp)) + 0.8 * (1.0 - smoothstep(0.4, 1.7, abs(psi - 0.68) / fp));
  loops *= (0.10 + 0.55 * pow(run, 4.0)) * (0.75 + 0.9 * uLit[2]);

  float heat = pow(1.0 - clamp((r - R1) / (R2 - R1), 0.0, 1.0), 2.2);
  vec3 lower = mix(vec3(0.150, 0.026, 0.018), vec3(0.52, 0.100, 0.022), heat) * (0.62 + 0.72 * rock + 0.16 * (grain - 0.5));
  lower = mix(lower, vec3(0.78, 0.20, 0.036) * (0.7 + 0.6 * rock), plume * 0.75);
  lower *= 1.0 - 0.52 * slab;
  vec3 upper = mix(vec3(0.085, 0.068, 0.026), vec3(0.205, 0.160, 0.058), rock) * (0.72 + 0.62 * grain) + vec3(0.040, 0.105, 0.016) * smoothstep(0.70, 0.88, speck);
  float streak = fbm(vec3(polar * 11.0, r * 62.0, uFace * 7.0 + uTime * 0.02));
  vec3 soft = mix(vec3(0.42, 0.080, 0.016), vec3(0.92, 0.285, 0.046), smoothstep(0.25, 0.75, streak)) * (0.84 + 0.32 * grain);
  float land = smoothstep(0.012, 0.030, thick);
  vec3 crust = mix(vec3(0.050, 0.066, 0.082), mix(vec3(0.235, 0.165, 0.105), vec3(0.46, 0.345, 0.235), grain), land) * (0.72 + 0.6 * speck);
  upper = choose(upper, uDim[3], uLit[3]); lower = choose(lower, uDim[2], uLit[2]); soft = choose(soft, uDim[4], uLit[4]); crust = choose(crust, uDim[5], uLit[5]);

  float s2 = smoothstep(R2 - px, R2 + px, r), s3 = smoothstep(R3 - px, R3 + px, r), s4 = smoothstep(R4 - px, R4 + px, r), s5 = smoothstep(Rc - px, Rc + px, r);
  vec3 col = mix(mix(mix(mix(lower, upper, s2), soft, s3), upper * 0.86, s4), crust, s5);
  // a soft shadow under each boundary makes the layers read as steps
  float under = mix(0.58, 1.0, smoothstep(0.0, 0.050, R2 - r) + step(R2, r)); under *= mix(0.62, 1.0, smoothstep(0.0, 0.028, R3 - r) + step(R3, r));
  under *= mix(0.66, 1.0, smoothstep(0.0, 0.028, R4 - r) + step(R4, r)); under *= mix(0.55, 1.0, smoothstep(0.0, 0.018, Rc - r) + step(Rc, r));
  col *= under;
  col += vec3(1.0, 0.62, 0.30) * loops * 0.62 * (1.0 - s5) * (1.0 - 0.75 * uDim[2]);
  // light from the core, a bright lip where the mantle meets it, and shade where the two cuts meet
  col += vec3(1.0, 0.30, 0.055) * (exp(-(r - R1) * 9.0) * 0.30 + exp(-(r - R1) * 70.0) * 0.55) * uGlow * (1.0 - 0.7 * uDim[1]);
  col *= mix(0.55, 1.0, smoothstep(0.0, 0.30, vP.x));
  float l = max(max(1.0 - smoothstep(0.0, px * 1.4, abs(r - R2)), 1.0 - smoothstep(0.0, px * 1.4, abs(r - R3))), max(1.0 - smoothstep(0.0, px * 1.4, abs(r - R4)), 1.0 - smoothstep(0.0, px * 1.4, abs(r - Rc))));
  col += vec3(1.0, 0.72, 0.42) * l * 0.10;
  // the chosen layer gets a fine bright outline
  float w = px * 2.2, o = uLit[2] * (1.0 - smoothstep(0.0, w, min(abs(r - R1), abs(r - R2)))) + uLit[4] * (1.0 - smoothstep(0.0, w, min(abs(r - R3), abs(r - R4))));
  o += uLit[3] * (1.0 - smoothstep(0.0, w, min(min(abs(r - R2), abs(r - R3)), min(abs(r - R4), abs(r - Rc))))) + uLit[5] * (1.0 - smoothstep(0.0, w, min(abs(r - Rc), abs(r - R))));
  col += vec3(1.0, 0.82, 0.5) * clamp(o, 0.0, 1.0) * 0.6;
  gl_FragColor = vec4(col * 1.5, cover);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// the outer core: slow swirls of molten iron on a disc through the middle of the Earth
const POOL_FRAGMENT = `
${NOISE}
${LOOK}
varying vec2 vP;
const float R0 = ${RADII.inner.toFixed(4)}, R1 = ${RADII.outer.toFixed(4)};
void main(){
  float r = length(vP), k = clamp((r - R0) / (R1 - R0), 0.0, 1.0), t = uTime * 0.06;
  float turn = 0.55 * sin(r * 7.0 - t) + t * 0.35 * (1.0 - k); vec2 q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * vP;
  vec3 a = vec3(q * 2.7, t * 0.6); vec3 b = a + 1.15 * vec3(fbm(a + 3.1), fbm(a + 8.7), fbm(a + 1.3));
  float v = smoothstep(0.22, 0.78, fbm(b * 1.25)), vein = 1.0 - abs(2.0 * fbm(b * 1.7 + vec3(0.0, 0.0, t)) - 1.0);
  vec3 col = mix(vec3(0.33, 0.052, 0.009), vec3(0.86, 0.255, 0.026), v) + vec3(1.0, 0.50, 0.12) * pow(vein, 10.0) * 0.34;
  col *= mix(1.1, 0.62, smoothstep(0.0, 0.9, k)) * mix(0.45, 1.0, smoothstep(R1, R1 - 0.09, r)); col += vec3(1.0, 0.44, 0.10) * exp(-(r - R0) * 13.0) * 0.34 * uGlow;
  col = choose(col, uDim[1], uLit[1]);
  gl_FragColor = vec4(col * 1.2, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// the inner core: solid iron, brightest where it faces you, with fine streaks along the axis like the grain of its crystals
const BALL_FRAGMENT = `
${NOISE}
${LOOK}
varying vec3 vObj, vWorld;
void main(){
  vec3 n = normalize(vObj), V = normalize(cameraPosition - vWorld); float f = max(dot(n, V), 0.0);
  float grain = fbm(vec3(vObj.x * 34.0, vObj.y * 6.0, vObj.z * 34.0)), patchy = fbm(vObj * 9.0);
  vec3 col = mix(vec3(0.46, 0.110, 0.016), vec3(1.05, 0.64, 0.25), smoothstep(0.0, 0.95, f)) * (0.58 + 0.62 * grain + 0.46 * patchy);
  col += vec3(1.0, 0.80, 0.52) * pow(max(dot(n, normalize(V + vec3(-0.35, 0.85, 0.1))), 0.0), 16.0) * 0.30 + vec3(1.0, 0.42, 0.10) * pow(1.0 - f, 4.0) * 0.55;
  col = choose(col, uDim[0], uLit[0]);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// the underside of the mantle, seen past the edge of the cut
const WALL_FRAGMENT = `
${NOISE}
${LOOK}
uniform float uHalf, uMid; varying vec3 vObj;
const float R1 = ${RADII.outer.toFixed(4)};
void main(){
  float a = atan(vObj.z, vObj.x) - uMid; a = abs(a - 6.2831853 * floor(a / 6.2831853 + 0.5)) - uHalf; if (a < 0.0) discard;
  float deep = dot(vObj, vec3(cos(uMid), 0.0, sin(uMid))) / R1; // 0 at the pool, 1 at the lip
  vec3 col = mix(vec3(0.60, 0.135, 0.020), vec3(0.17, 0.026, 0.009), smoothstep(0.0, 0.55, deep)) * (0.62 + 0.8 * fbm(vObj * 8.0));
  gl_FragColor = vec4(choose(col, uDim[2], uLit[2]), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createInterior({ fine = true } = {}) {
  const group = new THREE.Group(), defines = { OCT: fine ? 4 : 3 };
  const shared = { uTime: { value: 0 }, uGlow: { value: 1 }, uLit: { value: new Array(6).fill(0) }, uDim: { value: new Array(6).fill(0) }, uLoops: { value: 1 } };
  const profile = CRUST.map((km) => { const d = new Uint8Array(91 * 4); km.forEach((v, i) => { d[i * 4] = Math.round(v * KM / 0.15 * 255); d[i * 4 + 3] = 255; }); const t = new THREE.DataTexture(d, 1, 91); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; });
  const plain = 'varying vec2 vP; varying vec3 vObj, vWorld; void main(){ vP = position.xy; vec4 w = modelMatrix * vec4(position, 1.0); vObj = vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  const add = (geometry, fragmentShader, uniforms = {}, more = {}) => { const m = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ defines, vertexShader: plain, fragmentShader, uniforms: { ...shared, ...uniforms }, ...more })); group.add(m); return m; };
  const faces = [0, 1].map((face) => {
    const g = new THREE.PlaneGeometry(SURFACE, SURFACE * 2); g.translate(SURFACE / 2, 0, 0);
    return add(g, FACE_FRAGMENT, { uFace: { value: face }, uCrust: { value: profile[face] } }, { side: THREE.DoubleSide, alphaToCoverage: true });
  });
  const pool = add(new THREE.CircleGeometry(RADII.outer * 1.004, fine ? 128 : 72), POOL_FRAGMENT); pool.rotation.y = Math.PI / 2 - CUT_MID;
  const inner = add(new THREE.SphereGeometry(RADII.inner, fine ? 72 : 48, fine ? 48 : 32), BALL_FRAGMENT);
  const wall = add(new THREE.SphereGeometry(RADII.outer, fine ? 96 : 60, 48), WALL_FRAGMENT, { uHalf: { value: 0 }, uMid: { value: CUT_MID } }, { side: THREE.BackSide });
  // warm haze around the core, a flat glow that always faces the viewer
  const haze = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { uGlow: shared.uGlow },
    vertexShader: 'varying vec2 v; void main(){ v = position.xy; vec4 c = viewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy * 1.05; gl_Position = projectionMatrix * c; }',
    fragmentShader: 'uniform float uGlow; varying vec2 v; void main(){ float r = length(v); if (r > 1.0) discard; float a = pow(1.0 - r, 2.2) * 0.08 * uGlow; gl_FragColor = vec4(1.0, 0.42, 0.12, a); }' }));
  haze.renderOrder = 6; haze.frustumCulled = false; group.add(haze);
  const lit = new Array(6).fill(0), dim = new Array(6).fill(0); let half = 0;
  const across = new THREE.Vector3(Math.sin(CUT_MID), 0, -Math.cos(CUT_MID)), ahead = new THREE.Vector3(Math.cos(CUT_MID), 0, Math.sin(CUT_MID));
  return {
    group, shared,
    /** opens the cut: k runs from 0 (whole Earth) to 1. Returns half the angle of the opening. */
    open(k) {
      half = CUT_HALF * k; faces[0].rotation.y = -(CUT_MID + half); faces[1].rotation.y = -(CUT_MID - half);
      wall.material.uniforms.uHalf.value = half; shared.uGlow.value = k; group.visible = k > 0.001; return half;
    },
    choose(id, hovered) { ORDER.forEach((l, i) => { lit[i] = l === hovered ? 0.7 : l === id ? 0.55 : 0; dim[i] = id && l !== id && l !== hovered ? 1 : 0; }); },
    /** eases the highlight; returns true while something is still changing */
    step(k) {
      let moving = false; for (let i = 0; i < 6; i++) for (const [now, to] of [[shared.uLit.value, lit], [shared.uDim.value, dim]]) { const d = to[i] - now[i]; if (Math.abs(d) > 0.004) { now[i] += d * k; moving = true; } else now[i] = to[i]; }
      return moving;
    },
    /** first layer a ray meets, or null */
    pick(ray) {
      let best = Infinity, layer = null; const p = new THREE.Vector3(), take = (id, point) => { const d = point.distanceTo(ray.origin); if (id && d < best) { best = d; layer = id; } };
      const open = (q) => { let a = Math.atan2(q.z, q.x) - CUT_MID; a = Math.abs(a - Math.PI * 2 * Math.round(a / (Math.PI * 2))); return a < half; };
      if (ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(), SURFACE), p) && !open(p)) take('crust', p);
      if (ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(), RADII.inner), p)) take('inner', p);
      if (ray.intersectPlane(new THREE.Plane(ahead, 0), p) && p.length() < RADII.outer) take('outer', p);
      faces.forEach((m, face) => {
        const az = -m.rotation.y; if (!ray.intersectPlane(new THREE.Plane(new THREE.Vector3(-Math.sin(az), 0, Math.cos(az)), 0), p)) return;
        const s = p.x * Math.cos(az) + p.z * Math.sin(az), r = Math.hypot(s, p.y); if (s > 0 && r > RADII.outer && r < SURFACE) take(layerAt(face, r, Math.asin(p.y / r) * 180 / Math.PI), p);
      });
      return layer;
    },
    /** a point on a cut face at radius r and latitude lat */
    point(face, r, lat, out = new THREE.Vector3()) { const a = lat * Math.PI / 180, az = CUT_MID + (face === 0 ? half : -half), c = Math.cos(a) * r; return out.set(c * Math.cos(az), Math.sin(a) * r, c * Math.sin(az)); },
    /** a point in the middle plane, x to the viewer's right and y up; lift brings it toward the viewer */
    middle(x, y, lift = 0) { return new THREE.Vector3(0, y, 0).addScaledVector(across, x).addScaledVector(ahead, lift); },
  };
}
