// Atmosphere & sunlight: physically based Rayleigh/Mie single scattering for the planet rim (limb glow, sunrise
// band) and aerial perspective over the globe, plus the Sun disc with glare, streaks and lens ghosts.
// Ported from the Skyborne web preview atmosphere (Codex Hive Labs). Analytical model, not observed weather.
import * as THREE from 'three';
import { SCATTER_GLSL, ATMO } from '../core/scatter-glsl.js';
let core, shell, glare, tier = 'high', on = false;
const steps = (q) => q === 'low' ? 8 : q === 'medium' ? 12 : 16;
function makeShell(q) {
  const mat = new THREE.ShaderMaterial({
    defines: { ASTEPS: steps(q) },
    uniforms: { uCamKm: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(1, 0, 0) }, uSunI: { value: ATMO.SUN_I } },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uCamKm; uniform vec3 uSun; uniform float uSunI; varying vec3 vP;
      ${SCATTER_GLSL}
      void main(){
        vec3 p = vP * ${ATMO.PR.toFixed(1)}; vec3 d = normalize(p - uCamKm);
        vec3 L, T; scatter(uCamKm, d, normalize(uSun), 1e9, uSunI, L, T);
        gl_FragColor = vec4(L, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const seg = q === 'low' ? 64 : 128;
  const m = new THREE.Mesh(new THREE.SphereGeometry(ATMO.PA / ATMO.PR, seg, seg / 2), mat); m.renderOrder = 1; m.name = 'atmosphere-shell'; m.frustumCulled = false;
  return m;
}
function makeGlare() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uSun: { value: new THREE.Vector2(0.5, 0.5) }, uOn: { value: 0 }, uAspect: { value: 1 }, uDiscR: { value: 0.006 }, uTint: { value: new THREE.Color(1, 0.96, 0.9) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `uniform vec2 uSun; uniform float uOn; uniform float uAspect; uniform float uDiscR; uniform vec3 uTint; varying vec2 vUv;
      void main(){
        if (uOn <= 0.001) discard;
        vec2 v = (vUv - uSun) * vec2(uAspect, 1.0); float r = length(v) + 1e-4; float ang = atan(v.y, v.x);
        float disc = smoothstep(uDiscR, uDiscR * 0.7, r) * 6.0;
        float glare = 0.0016 / (r * r + 0.0016);
        float streak = exp(-abs(v.y) * 300.0) * exp(-abs(v.x) * 7.0);
        float rays = pow(abs(cos(ang * 3.0)), 90.0) * exp(-r * 14.0) + pow(abs(cos(ang * 3.0 + 0.5236)), 130.0) * exp(-r * 22.0) * 0.5;
        float halo = exp(-pow((r - 0.30) * 26.0, 2.0)) * 0.025;
        vec3 halc = vec3(0.6 + 0.4 * sin(r * 60.0), 0.6 + 0.4 * sin(r * 60.0 + 2.1), 0.6 + 0.4 * sin(r * 60.0 + 4.2));
        vec3 gh = vec3(0.0); vec2 axis = vec2(0.5) - uSun;
        for (int k = 0; k < 4; k++) { float fk = float(k); vec2 gc = uSun + axis * (0.7 + fk * 0.55); float gr = 0.03 + 0.025 * fk;
          float gd = length((vUv - gc) * vec2(uAspect, 1.0)); gh += vec3(0.35 + 0.2 * fk, 0.55, 0.9 - 0.15 * fk) * smoothstep(gr, gr * 0.6, gd) * 0.025; }
        vec3 c = uTint * (disc + glare * 0.5 + streak * 0.3 + rays * 0.35) + halc * halo * 0.5 + gh;
        gl_FragColor = vec4(c * uOn, 1.0);
      }`,
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 10000; m.name = 'sun-glare';
  return m;
}
const _c = new THREE.Vector3(), _s = new THREE.Vector3(), _w = new THREE.Vector3(), _f = new THREE.Vector3();
export default {
  id: 'atmosphere', title: 'Atmosphere & sunlight', category: 'atmosphere', dataMode: 'analytical',
  modeNote: 'Single-scattering physics (Rayleigh + Mie) with standard clear-sky coefficients. It shows how sunlight behaves in air, not today’s real clouds or haze.',
  source: { name: 'Codex Hive Labs scattering model (ported from the Skyborne preview); scattering coefficients from Bruneton & Neyret (2008)', date: 'model' },
  attribution: 'Atmosphere and sun glare: original Codex Hive Labs shaders (Rayleigh/Mie single scattering).',
  license: '© Codex Hive Labs',
  quality: { low: { steps: 8, glare: true }, medium: { steps: 12, glare: true }, high: { steps: 16, glare: true } },
  init(c, { quality }) { core = c; tier = quality; shell = makeShell(tier); glare = makeGlare(); shell.visible = glare.visible = false; core.earth.add(shell); core.scene.add(glare); },
  enable() { on = true; shell.visible = true; glare.visible = true; core.globe.setAtmosphere(true); },
  disable() { on = false; shell.visible = false; glare.visible = false; core.globe.setAtmosphere(false); },
  update() {
    if (!on) return false;
    const cam = core.cameraLocal(_c); shell.material.uniforms.uCamKm.value.copy(cam).multiplyScalar(ATMO.PR); shell.material.uniforms.uSun.value.copy(core.sunDir);
    // sun glare (flat screen only): sun screen position + analytic planet occlusion with a soft limb
    const u = glare.material.uniforms; const xr = core.renderer.xr.isPresenting; glare.visible = !xr;
    if (!xr) {
      const s = _s.copy(core.sunDir); const b = cam.dot(s); let vis = 1;
      if (b < 0) { const perp = Math.sqrt(Math.max(cam.lengthSq() - b * b, 0)); vis = THREE.MathUtils.smoothstep((perp - 1) * ATMO.PR, -20, 60); }
      _w.copy(s).multiplyScalar(1000).add(cam); core.earth.localToWorld(_w); _w.project(core.camera);
      core.camera.getWorldDirection(_f); const front = _f.dot(_s.copy(core.sunDir).transformDirection(core.earth.matrixWorld)) > 0.05 && _w.z < 1;
      u.uSun.value.set(_w.x * 0.5 + 0.5, _w.y * 0.5 + 0.5); u.uAspect.value = core.camera.aspect; u.uOn.value = front ? vis : 0;
      u.uDiscR.value = Math.max(0.004, 0.0047 * 40 / core.camera.fov);
    }
    return false;
  },
  onPick(hit) {
    const cos = core.sunDir.dot(hit.point.clone().normalize());
    if (Math.abs(cos) < 0.1) return { score: Infinity, context: [['Atmosphere', cos > 0 ? 'Near the terminator: sunlight crosses a long path of air, so it reddens (Rayleigh scattering removes blue first).' : 'Just past the terminator: the upper air is still lit while the ground is dark.']] };
    return null;
  },
  setQuality(q) { if (q === tier) return; tier = q; const v = shell.visible; core.earth.remove(shell); shell.geometry.dispose(); shell.material.dispose(); shell = makeShell(q); shell.visible = v; core.earth.add(shell); const g = core.globe.material; g.defines.ASTEPS = q === 'low' ? 6 : q === 'medium' ? 8 : 12; g.needsUpdate = true; },
  dispose() { core.earth.remove(shell); core.scene.remove(glare); shell.geometry.dispose(); shell.material.dispose(); glare.geometry.dispose(); glare.material.dispose(); },
};
