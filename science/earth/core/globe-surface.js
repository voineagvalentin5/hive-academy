// The single shared globe surface. Imagery layers hand it textures; the atmosphere layer switches on aerial
// perspective (per-fragment scattering between the camera and the ground). Works in the Earth-local frame, so the
// same shader is correct when the Earth group is moved/scaled for WebXR.
import * as THREE from 'three';
import { SCATTER_GLSL, ATMO } from './scatter-glsl.js';
import { EARTH_RADIUS_KM } from './coords.js';

export function createGlobeSurface(quality) {
  const seg = quality === 'low' ? 96 : quality === 'medium' ? 144 : 192;
  const geo = new THREE.SphereGeometry(1, seg, seg / 2);
  const blank = new THREE.DataTexture(new Uint8Array([22, 44, 70, 255]), 1, 1); blank.colorSpace = THREE.SRGBColorSpace; blank.needsUpdate = true;
  const dark = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); dark.needsUpdate = true;
  const uniforms = {
    uDay: { value: blank }, uNight: { value: dark }, uHasImagery: { value: 0 }, uSun: { value: new THREE.Vector3(1, 0, 0) },
    uCamKm: { value: new THREE.Vector3(0, 0, 3 * ATMO.PR) }, uAtmo: { value: 0 }, uSunI: { value: ATMO.SUN_I }, uNightI: { value: 1 },
    uDim: { value: 1 }, uFlatLight: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    defines: { ASTEPS: quality === 'low' ? 6 : quality === 'medium' ? 8 : 12 },
    uniforms,
    vertexShader: `varying vec3 vP; varying vec2 vUv; void main(){ vP = position; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D uDay; uniform sampler2D uNight; uniform float uHasImagery; uniform vec3 uSun; uniform vec3 uCamKm; uniform float uAtmo; uniform float uSunI; uniform float uNightI; uniform float uDim; uniform float uFlatLight;
      varying vec3 vP; varying vec2 vUv;
      ${SCATTER_GLSL}
      void main(){
        vec3 n = normalize(vP); vec3 s = normalize(uSun);
        vec3 alb = texture2D(uDay, vUv).rgb;
        if (uHasImagery < 0.5) { // neutral base globe: dark ocean with a faint latitude/longitude texture
          alb = vec3(0.025, 0.06, 0.11);
        }
        float nl = uHasImagery > 0.5 ? texture2D(uNight, vUv).r : 0.0;
        float ndl = dot(n, s);
        vec3 p = n * PR; vec3 d = normalize(p - uCamKm); float dist = length(p - uCamKm);
        vec3 ts = uAtmo > 0.5 ? sunT(PR + 0.01, 0.01, ndl) : vec3(smoothstep(-0.02, 0.06, ndl));
        float ocean = uHasImagery > 0.5 ? smoothstep(0.012, 0.002, alb.r + alb.g * 0.5 - alb.b * 0.35) : 1.0;
        vec3 E = uSunI * ts * max(ndl, 0.0);
        vec3 amb = vec3(0.012, 0.016, 0.026) * uSunI * 0.12 * smoothstep(-0.15, 0.2, ndl) + vec3(0.002, 0.003, 0.006);
        vec3 surf = alb * (E / 3.14159 + amb);
        vec3 r = reflect(d, n); float fr = 0.02 + 0.98 * pow(1.0 - max(dot(-d, n), 0.0), 5.0);
        float rs = max(dot(r, s), 0.0);
        surf += ocean * (uSunI * ts * (pow(rs, 1400.0) * 1.6 + pow(rs, 90.0) * 0.035) * smoothstep(0.0, 0.05, ndl) + vec3(0.05, 0.09, 0.16) * fr * smoothstep(-0.1, 0.2, ndl));
        // Black Marble also records faint moonlit terrain (~0.1-0.2); keep only the artificial lights bright
        vec3 lights = (vec3(1.0, 0.72, 0.42) * pow(clamp((nl - 0.16) / 0.84, 0.0, 1.0), 1.4) * 3.0 + vec3(0.5, 0.55, 0.7) * nl * 0.025) * uNightI * (1.0 - smoothstep(-0.07, 0.02, ndl));
        surf += lights;
        // flat light: optional even illumination for data reading (no night side)
        surf = mix(surf, alb * 1.25 + lights * 0.0, uFlatLight);
        vec3 col = surf;
        if (uAtmo > 0.5) { vec3 L, T; scatter(uCamKm, d, s, dist, uSunI, L, T); col = L + T * surf; }
        gl_FragColor = vec4(col * uDim, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'globe-surface'; mesh.renderOrder = 0;
  return {
    mesh, material: mat, uniforms,
    setImagery(day, night) { uniforms.uDay.value = day || blank; uniforms.uNight.value = night || dark; uniforms.uHasImagery.value = day ? 1 : 0; },
    setAtmosphere(on) { uniforms.uAtmo.value = on ? 1 : 0; },
    /** camera position in Earth-local units (Earth radii) */
    setCamera(localPos) { uniforms.uCamKm.value.copy(localPos).multiplyScalar(ATMO.PR); },
    setSun(v) { uniforms.uSun.value.copy(v); },
    setFlatLight(x) { uniforms.uFlatLight.value = x; },
    dispose() { geo.dispose(); mat.dispose(); blank.dispose(); dark.dispose(); },
    kmPerUnit: EARTH_RADIUS_KM,
  };
}
