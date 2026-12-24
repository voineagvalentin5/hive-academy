// One Earth for the Academy's globes: NASA Blue Marble with topography and sea floor, land relief from NOAA ETOPO 2022,
// daylight, a soft shine on water only and a thin blue limb. A picture of the surface only: no lesson reads a number from it.
// The page passes in its own copy of three.js, so each lesson keeps the build it already loads.
// Sources and sizes: /assets/earth/CREDITS.md. Longitude 0 points along +x, 90 E along -z, north along +y.
const file = (name) => new URL(`../../assets/earth/${name}`, import.meta.url).href;

const COVER = `
uniform float wedge, wedgeAz;
// Smooth coverage of an opening in the globe: 0 inside the opening, 1 outside. wedge is half of its width in radians.
float fromCut(vec3 p){
  float a = atan(p.z, p.x) - wedgeAz; a = abs(a - 6.2831853 * floor(a / 6.2831853 + 0.5)) - wedge;
  return length(p.xz) * (a > 1.5707963 ? 1.0 : sin(a));
}
// the surface reaches one pixel past the cut, so nothing shows through between it and the cut face
float wedgeCover(vec3 p){ if (wedge <= 0.0) return 1.0; float away = fromCut(p); return clamp(away / max(fwidth(away), 1e-5) + 1.5, 0.0, 1.0); }`;

const SURFACE_VERTEX = `
varying vec2 vMap; varying vec3 vObj, vWorld;
void main(){ vMap = uv; vObj = position; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

const SURFACE_FRAGMENT = `
uniform mat4 modelMatrix;
uniform sampler2D map, reliefMap, waterMap, cloudMap, nightMap; uniform float hasMap, hasCloud, hasNight, cloudShift, relief, glint, dim, fill, limb; uniform vec3 sun;
varying vec2 vMap; varying vec3 vObj, vWorld;
${COVER}
void main(){
  float cover = wedgeCover(vObj); if (cover <= 0.0) discard;
  vec3 n = normalize(vObj), e = normalize(vec3(n.z, 0.0, -n.x) + vec3(1e-6, 0.0, 0.0)), k = cross(n, e);
  vec3 t = texture2D(reliefMap, vMap).xyz * 2.0 - 1.0; t.xy *= relief;
  vec3 G = normalize(mat3(modelMatrix) * n), N = normalize(mat3(modelMatrix) * (n * t.z + e * t.x + k * t.y));
  vec3 V = normalize(cameraPosition - vWorld), L = normalize(sun);
  vec3 c = mix(vec3(0.016, 0.055, 0.12), texture2D(map, vMap).rgb, hasMap);
  float sea = texture2D(waterMap, vMap).r;
  c = mix(pow(c, vec3(0.86)) * vec3(1.16, 1.13, 1.06), pow(c, vec3(0.88)) * vec3(0.95, 1.12, 1.2) + vec3(0.0, 0.007, 0.019), sea);
  float cloud = 0.0;
  if (hasCloud > 0.0) { // clouds from a map, with a soft shadow beside each one
    vec3 Lo = transpose(mat3(modelMatrix)) * L; vec2 u = vMap + vec2(cloudShift, 0.0);
    cloud = smoothstep(0.07, 0.78, texture2D(cloudMap, u).r); c *= 1.0 - 0.4 * smoothstep(0.1, 0.9, texture2D(cloudMap, u + vec2(dot(Lo, e), dot(Lo, k)) * 0.0024).r); sea *= 1.0 - cloud;
  }
  float d = clamp((dot(N, L) + 0.16) / 1.16, 0.0, 1.0), lit = smoothstep(-0.18, 0.5, dot(G, L));
  vec3 H = normalize(V + L); float h = max(dot(G, H), 0.0), f = pow(1.0 - max(dot(G, V), 0.0), 3.2);
  vec3 col = c * (fill + 1.62 * d);
  col = mix(col, vec3(0.78, 0.83, 0.90) * (fill + 1.5 * clamp((dot(G, L) + 0.12) / 1.12, 0.0, 1.0)), cloud * 0.92);
  if (hasNight > 0.0) col += pow(max(texture2D(nightMap, vMap).rgb - vec3(0.012, 0.012, 0.03), 0.0), vec3(0.85)) * vec3(1.5, 1.12, 0.66) * (1.0 - smoothstep(-0.16, 0.04, dot(G, L))) * (1.0 - 0.8 * cloud);
  col += sea * glint * lit * (vec3(0.85, 0.92, 1.0) * pow(h, 60.0) * 0.07 + vec3(0.25, 0.5, 0.8) * pow(h, 8.0) * 0.05);
  col = mix(col, vec3(0.32, 0.6, 1.0) * (0.12 + 0.88 * lit), clamp(f * limb, 0.0, 0.85));
  gl_FragColor = vec4(col * dim, cover);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// The glow outside the edge. It is worked out from how close each line of sight passes to the Earth, so it is a perfect
// circle however many triangles the globe has.
const LIMB_FRAGMENT = `
uniform vec3 sun, center; uniform float radius, strength, height;
varying vec3 vWorld;
${COVER}
void main(){
  vec3 D = normalize(vWorld - cameraPosition), C = cameraPosition - center; vec3 P = C - D * dot(C, D);
  float b = length(P) / radius, h = (b - 1.0) / height; if (b < 0.996) discard;
  float lit = smoothstep(-0.45, 0.55, dot(P / (b * radius), normalize(sun)));
  float a = exp(-max(h, 0.0) * 2.6) * (1.0 - smoothstep(1.4, 2.4, h)) * (wedge > 0.0 ? smoothstep(-0.05 * radius, 0.35 * radius, fromCut(P)) : 1.0);
  gl_FragColor = vec4(mix(vec3(0.1, 0.3, 0.86), vec3(0.5, 0.78, 1.0), exp(-max(h, 0.0) * 3.4)), a * strength * (0.1 + 0.9 * lit));
  #include <colorspace_fragment>
}`;

const pixel = (THREE, r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };

/** detail: 'high' (4096 px picture), 'medium' or 'low' (2048 px). clouds: address of a cloud map. onChange runs whenever a picture arrives. */
export function createEarth(THREE, { radius = 1, detail = 'high', relief = 1, glint = 1, fill = 0.34, limb = 0.8, glow = 0.9, glowHeight = 0.075, clouds = null, onChange = () => {} } = {}) {
  const wide = detail === 'low' ? 96 : detail === 'medium' ? 144 : 192;
  const uniforms = {
    map: { value: pixel(THREE, 12, 34, 62) }, reliefMap: { value: pixel(THREE, 128, 128, 255) }, waterMap: { value: pixel(THREE, 0, 0, 0) }, hasMap: { value: 0 },
    cloudMap: { value: pixel(THREE, 0, 0, 0) }, hasCloud: { value: 0 }, cloudShift: { value: 0 }, nightMap: { value: pixel(THREE, 0, 0, 0) }, hasNight: { value: 0 },
    relief: { value: relief }, glint: { value: glint }, dim: { value: 1 }, fill: { value: fill }, limb: { value: limb },
    sun: { value: new THREE.Vector3(1, 0.4, 0.6) }, wedge: { value: 0 }, wedgeAz: { value: 0 },
  };
  const surface = new THREE.Mesh(new THREE.SphereGeometry(radius, wide, wide / 2), new THREE.ShaderMaterial({ uniforms, vertexShader: SURFACE_VERTEX, fragmentShader: SURFACE_FRAGMENT }));
  surface.name = 'earth-surface';
  const limbUniforms = { sun: uniforms.sun, wedge: uniforms.wedge, wedgeAz: uniforms.wedgeAz, center: { value: new THREE.Vector3() }, radius: { value: radius }, strength: { value: glow }, height: { value: glowHeight } };
  const halo = new THREE.Mesh(new THREE.SphereGeometry(radius * (1 + glowHeight * 2.6), 48, 32), new THREE.ShaderMaterial({
    uniforms: limbUniforms, vertexShader: 'varying vec3 vWorld; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: LIMB_FRAGMENT, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  halo.name = 'earth-limb'; halo.renderOrder = -1;
  const loader = new THREE.TextureLoader(); let waiting = clouds ? 4 : 3, failed = false;
  const settle = () => { waiting--; onChange(); };
  loader.load(file(detail === 'high' ? 'blue-marble-relief-4k.webp' : 'blue-marble-relief-2k.webp'), (t) => {
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = detail === 'high' ? 8 : 4;
    uniforms.map.value = t; uniforms.hasMap.value = 1; settle();
  }, undefined, () => { failed = true; settle(); });
  loader.load(file('relief-normal.webp'), (t) => { t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; uniforms.reliefMap.value = t; settle(); }, undefined, settle);
  loader.load(file('water.webp'), (t) => { t.wrapS = THREE.RepeatWrapping; uniforms.waterMap.value = t; settle(); }, undefined, settle);
  const extra = (url, name, on, done = onChange) => loader.load(url, (t) => { t.colorSpace = name === 'nightMap' ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; uniforms[name].value = t; uniforms[on].value = 1; done(); }, undefined, done);
  if (clouds) extra(clouds, 'cloudMap', 'hasCloud', settle);
  return {
    surface, halo, uniforms, limbUniforms,
    /** city lights for the dark side; load them late, they are a detail */
    addNight(url) { extra(url, 'nightMap', 'hasNight'); },
    get ready() { return waiting <= 0; }, get failed() { return failed; },
    /** direction from the Earth toward the Sun, in world space */
    setSun(v) { uniforms.sun.value.copy(v).normalize(); },
    /** opens the globe: halfWidth in radians either side of azimuth az (az = -longitude) */
    setWedge(halfWidth, az = uniforms.wedgeAz.value) { uniforms.wedge.value = Math.max(0, halfWidth); uniforms.wedgeAz.value = az; surface.material.alphaToCoverage = halfWidth > 0; },
    dispose() { for (const m of [surface, halo]) { m.geometry.dispose(); m.material.dispose(); } for (const k of ['map', 'reliefMap', 'waterMap', 'cloudMap', 'nightMap']) uniforms[k].value.dispose(); },
  };
}

/** latitude and longitude in degrees to a point on the globe */
export function onGlobe(THREE, lat, lon, r = 1) { const a = lat * Math.PI / 180, o = lon * Math.PI / 180, c = Math.cos(a) * r; return new THREE.Vector3(c * Math.cos(o), Math.sin(a) * r, -c * Math.sin(o)); }
