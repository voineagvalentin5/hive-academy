// The picture behind the clouds lab: a sky, farmland and one cumulus cloud drawn by marching rays through it.
// The base, the top, how the water increases with height and how solid the cloud looks all come from the parcel
// calculation. The cloud's outline, the light and the landscape are drawings. Lengths are in kilometers.
const FRAGMENT = (steps) => `
precision highp float; precision highp sampler3D;
varying vec2 vAt;
uniform vec3 eye, right, up, ahead, sun; uniform vec2 lens; uniform sampler2D profile; uniform sampler3D lumps;
uniform float base, top, wide, present, drop, peak;
const vec3 HORIZON = vec3(0.50, 0.66, 0.80), ZENITH = vec3(0.055, 0.17, 0.46);

float hash(vec2 p){ p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float soft(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }

// more than 0 inside the cloud
float inside(vec3 p, float fine){
  float h = (p.y - base) / (top - base); if (h <= 0.0 || h >= 1.0) return -1.0;
  float bulge = h < 0.2 ? mix(0.84, 1.0, h * 5.0) : sqrt(max(0.0, 1.0 - (h - 0.2) * (h - 0.2) * 1.56)) * mix(1.0, 0.80, h);
  float r = length(p.xz - vec2(0.16, -0.10) * h * wide) / (wide * max(bulge, 0.05));
  float d = (1.0 - r) * 1.15 + (texture(lumps, p * 0.37 + 0.13).r - 0.56) * 1.15 + (texture(lumps, p * 1.02).r - 0.52) * 0.50 - smoothstep(0.98, 1.3, r) * 0.55;
  if (fine > 0.0) d += (texture(lumps, p * 2.9).r - 0.5) * 0.20;
  return min(d - 0.10, min(h * 9.0, (1.0 - h) * 5.0) * 0.5);
}
// how much a kilometer of this air hides; it follows the calculated water and the droplet size, squeezed so that both stay visible
float solid(float y){ return 70.0 * pow(texture2D(profile, vec2(clamp(y / 4.0, 0.0, 1.0), 0.5)).r * peak * 15.0 / drop, 0.7); }

vec3 heaven(vec3 d){
  float s = max(dot(d, sun), 0.0);
  return mix(HORIZON, ZENITH, 1.0 - exp(-max(d.y, 0.0) * 3.4)) + vec3(1.0, 0.88, 0.66) * (pow(s, 1400.0) * 5.0 + pow(s, 90.0) * 0.16 + pow(s, 9.0) * 0.07);
}
vec3 land(vec2 p, float far){
  vec2 q = mat2(0.94, 0.34, -0.34, 0.94) * p, w = q * vec2(2.3, 1.7) + 0.22 * vec2(soft(q * 1.1), soft(q * 1.1 + 9.0)), id = floor(w); id.x += floor(hash(id.yy) * 3.0); vec2 f = fract(w);
  float k = hash(id), g = hash(id + 7.0);
  vec3 c = k < 0.30 ? vec3(0.075, 0.150, 0.040) : k < 0.55 ? vec3(0.130, 0.190, 0.055) : k < 0.76 ? vec3(0.255, 0.225, 0.090) : k < 0.90 ? vec3(0.170, 0.115, 0.060) : vec3(0.050, 0.110, 0.040);
  c *= 0.82 + 0.36 * g; c *= 0.92 + 0.10 * sin((g > 0.5 ? q.x : q.y) * 190.0) * (1.0 - smoothstep(3.0, 8.0, far));
  float edge = min(min(f.x, 1.0 - f.x) / 2.3, min(f.y, 1.0 - f.y) / 1.7); c = mix(vec3(0.030, 0.060, 0.022), c, smoothstep(0.008, 0.022, edge));
  float trees = smoothstep(0.60, 0.68, soft(p * 0.62 + 4.0) + 0.16 * soft(p * 7.0)); c = mix(c, vec3(0.022, 0.052, 0.020) * (0.7 + 0.8 * soft(p * 26.0)), trees);
  return mix(c, vec3(0.115, 0.150, 0.060), smoothstep(7.0, 26.0, far));
}
// sunlight left after passing through the cloud on the way from here to the Sun
float sunlight(vec3 p){
  float t = 0.03, gap = 0.05, sum = 0.0;
  for (int i = 0; i < 6; i++){ vec3 q = p + sun * t; sum += smoothstep(0.0, 0.16, inside(q, 0.0)) * gap; gap *= 1.75; t += gap; }
  return sum * min(1.0, solid(p.y) / 16.0);
}
void main(){
  vec3 d = normalize(ahead + right * vAt.x * lens.x + up * vAt.y * lens.y), col;
  if (d.y < 0.0){
    float t = -eye.y / d.y; vec2 g = eye.xz + d.xz * t; float shade = 0.0;
    if (present > 0.5) for (int i = 0; i < 7; i++){ float y = mix(base, top, (float(i) + 0.5) / 7.0); shade += smoothstep(0.0, 0.3, inside(vec3(g.x, 0.0, g.y) + sun * (y / sun.y), 0.0)); }
    shade = 1.0 - exp(-shade * min(1.0, solid(mix(base, top, 0.5)) / 26.0) * 0.9);
    col = land(g, t) * mix(vec3(2.65, 2.45, 2.05), vec3(0.66, 0.78, 1.02), shade);
    col = mix(col, HORIZON, 1.0 - exp(-t / 17.0));
  } else col = heaven(d);
  if (present > 0.5){
    float side = wide * 1.35; vec3 inv = 1.0 / d, a = (vec3(-side, base, -side) - eye) * inv, b = (vec3(side, top, side) - eye) * inv, lo = min(a, b), hi = max(a, b);
    float t = max(0.0, max(lo.x, max(lo.y, lo.z))), end = min(hi.x, min(hi.y, hi.z)), A = 0.0; vec3 C = vec3(0.0);
    t += fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 0.04;
    float back = max(dot(d, sun), 0.0), rim = 0.10 * pow(back, 6.0);
    for (int i = 0; i < ${steps}; i++){
      if (t > end || A > 0.985) break;
      vec3 p = eye + d * t; float k = inside(p, 1.0);
      if (k < -0.24){ t += 0.10; continue; }
      float dense = smoothstep(0.0, 0.09, k), gap = 0.032;
      if (dense > 0.004){
        float opacity = 1.0 - exp(-solid(p.y) * dense * gap), tau = sunlight(p) * 17.0, h = (p.y - base) / (top - base);
        float lit = 0.55 * exp(-tau) + 0.27 * exp(-tau * 0.30) + 0.10 * exp(-tau * 0.07) + rim * exp(-tau * 0.4), crease = smoothstep(-0.02, 0.34, k);
        vec3 glow = mix(vec3(0.17, 0.20, 0.24), vec3(0.24, 0.34, 0.52), smoothstep(0.0, 0.75, h));
        C += (1.0 - A) * (vec3(1.0, 0.955, 0.88) * lit * 1.10 * (0.80 + 0.20 * (1.0 - crease)) + glow * (0.44 + 0.22 * (1.0 - crease))) * opacity; A += (1.0 - A) * opacity;
      }
      t += gap;
    }
    col = mix(col, mix(C / max(A, 1e-4), HORIZON, 0.10), A);
  }
  gl_FragColor = vec4(col * 1.10 / (1.0 + col * 0.16), 1.0);
  #include <colorspace_fragment>
}`;

/** A tiling block of rounded lumps (distance to scattered points at two sizes, turned upside down). */
function lumpBlock(n) {
  const out = new Uint8Array(n * n * n), sum = new Float32Array(n * n * n);
  let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [cells, weight] of [[4, 0.68], [9, 0.32]]) {
    const pts = new Float32Array(cells ** 3 * 3).map(rand), size = n / cells;
    for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const px = x / size, py = y / size, pz = z / size, cx = Math.floor(px), cy = Math.floor(py), cz = Math.floor(pz); let best = 9;
      for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
        const q = (((cz + k + cells) % cells) * cells * cells + ((cy + j + cells) % cells) * cells + (cx + i + cells) % cells) * 3, a = cx + i + pts[q] - px, b = cy + j + pts[q + 1] - py, c = cz + k + pts[q + 2] - pz, d = a * a + b * b + c * c;
        if (d < best) best = d;
      }
      sum[(z * n + y) * n + x] += weight * (1 - Math.min(1, Math.sqrt(best)));
    }
  }
  for (let i = 0; i < sum.length; i++) out[i] = Math.round(255 * Math.min(1, sum[i] * 1.18));
  return out;
}

export function createCloudSky(THREE, canvas, { small = false, profile } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false }); renderer.outputColorSpace = THREE.SRGBColorSpace;
  const n = small ? 48 : 64, lumps = new THREE.Data3DTexture(lumpBlock(n), n, n, n);
  Object.assign(lumps, { format: THREE.RedFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true });
  const v = () => ({ value: new THREE.Vector3() }), u = { eye: v(), right: v(), up: v(), ahead: v(), sun: { value: new THREE.Vector3(-0.42, 0.62, 0.66).normalize() }, lens: { value: new THREE.Vector2(1, 1) }, profile: { value: profile }, lumps: { value: lumps }, base: { value: 0 }, top: { value: 1.5 }, wide: { value: 1 }, present: { value: 1 }, drop: { value: 10 }, peak: { value: 1 } };
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vAt; void main(){ vAt = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: FRAGMENT(small ? 92 : 128) }));
  mesh.frustumCulled = false; const scene = new THREE.Scene(), camera = new THREE.Camera(); scene.add(mesh);
  let width = 1, height = 1;
  return {
    renderer, uniforms: u,
    /** a cloud from base to top; a shallow one is narrower */
    set({ base, top, present, drop, peak }) { u.base.value = base; u.top.value = Math.max(top, base + 0.03); u.wide.value = 0.62 + 0.86 * Math.min(1, (top - base) / 2.2); u.present.value = present ? 1 : 0; u.drop.value = drop; u.peak.value = peak; },
    /** quick draws fewer pixels, for while a finger or the mouse is moving */
    draw({ yaw, pitch }, quick = false) {
      width = canvas.clientWidth; height = canvas.clientHeight; if (!width || !height) return false;
      const most = (small ? 250000 : 540000) * (quick ? 0.3 : 1), ratio = Math.min(devicePixelRatio || 1, small ? 1.25 : 1.5, Math.sqrt(most / (width * height)));
      const w = Math.max(2, Math.floor(width * ratio)), h = Math.max(2, Math.floor(height * ratio)); if (canvas.width !== w || canvas.height !== h) { renderer.setPixelRatio(1); renderer.setSize(w, h, false); }
      const far = width / height < 1 ? 10.4 : 8.7, tall = Math.tan(0.315), c = Math.cos(pitch);
      u.ahead.value.set(-Math.sin(yaw) * c, -Math.sin(pitch), -Math.cos(yaw) * c); u.right.value.set(Math.cos(yaw), 0, -Math.sin(yaw)); u.up.value.crossVectors(u.right.value, u.ahead.value);
      u.eye.value.copy(u.ahead.value).multiplyScalar(-far); u.eye.value.y = Math.max(0.12, u.eye.value.y + 1.78); u.lens.value.set(tall * width / height, tall);
      renderer.render(scene, camera); return true;
    },
    /** a point this far to the right of the cloud's middle and this high, in pixels on the canvas */
    at(side, km) {
      const r = u.right.value, e = u.eye.value, x = r.x * side - e.x, y = km - e.y, z = r.z * side - e.z, dot = (a) => a.x * x + a.y * y + a.z * z, far = dot(u.ahead.value);
      return { x: width / 2 * (1 + dot(r) / (far * u.lens.value.x)), y: height / 2 * (1 - dot(u.up.value) / (far * u.lens.value.y)) };
    },
    size: () => ({ width, height }),
  };
}
