// Real stars from the Yale Bright Star Catalogue (BSC5, Hoffleit & Warren 1991): 9,096 stars, J2000 positions,
// V magnitudes and B-V colours. Shader ported from the Skyborne starfield (photographic magnitude curve, sun
// wash-out). The sky turns with Greenwich sidereal time from the shared clock, so the stars stand where they
// really are over the Earth at the chosen moment (precession since J2000 ignored, <0.4°).
import * as THREE from 'three';
let core, points, group, data, tier = 'high';
const RADIUS = 600;
function parse(buf) {
  if (String.fromCharCode(...new Uint8Array(buf, 0, 4)) !== 'SBE1') throw new Error('bad star catalogue');
  const n = new DataView(buf).getUint32(4, true), f = new Float32Array(buf, 8, n * 8), u = new Uint32Array(buf, 8, n * 8);
  const dir = new Float32Array(n * 3), mag = new Float32Array(n), col = new Float32Array(n * 3), hr = new Uint32Array(n);
  for (let i = 0; i < n; i++) { // equatorial (x->RA 0h, z->north pole) to the Earth-frame axes (+Y north, -Z = +90° east)
    dir[i * 3] = f[i * 8]; dir[i * 3 + 1] = f[i * 8 + 2]; dir[i * 3 + 2] = -f[i * 8 + 1]; mag[i] = f[i * 8 + 3];
    col[i * 3] = f[i * 8 + 4]; col[i * 3 + 1] = f[i * 8 + 5]; col[i * 3 + 2] = f[i * 8 + 6]; hr[i] = u[i * 8 + 7];
  }
  return { n, dir, mag, col, hr };
}
const NAMES = { 2491: 'Sirius', 2326: 'Canopus', 5340: 'Arcturus', 5459: 'Alpha Centauri', 7001: 'Vega', 1708: 'Capella', 1713: 'Rigel', 2943: 'Procyon', 472: 'Achernar', 2061: 'Betelgeuse', 5267: 'Hadar', 7557: 'Altair', 1457: 'Aldebaran', 6134: 'Antares', 5056: 'Spica', 2990: 'Pollux', 8728: 'Fomalhaut', 7924: 'Deneb', 3982: 'Regulus', 424: 'Polaris' };
export default {
  id: 'stars', title: 'Real stars (Yale BSC5)', category: 'atmosphere', dataMode: 'observed',
  source: { name: 'Yale Bright Star Catalogue, 5th revised ed. (Hoffleit & Warren 1991), NASA ADC / CDS VizieR V/50', url: 'https://cdsarc.cds.unistra.fr/viz-bin/cat/V/50', date: '1991 (J2000 positions)' },
  attribution: 'Stars: Yale Bright Star Catalogue, 5th rev. ed. (Hoffleit & Warren 1991), via NASA ADC / CDS. Catalogue facts, no licence restriction stated.',
  license: 'Catalogue data (facts); no restriction stated by NASA ADC / CDS',
  quality: { low: { magLimit: 5.0 }, medium: { magLimit: 6.5 }, high: { magLimit: 8.0 } },
  async init(c, { quality }) {
    core = c; tier = quality;
    const buf = await (await fetch(new URL('../assets/stars/bsc5_eq.bin', import.meta.url))).arrayBuffer(); data = parse(buf);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(data.dir, 3)); g.setAttribute('aMag', new THREE.BufferAttribute(data.mag, 1)); g.setAttribute('aColor', new THREE.BufferAttribute(data.col, 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), RADIUS * 1.1);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uRadius: { value: RADIUS }, uPx: { value: Math.min(devicePixelRatio || 1, 2) }, uStarI: { value: 9.0 }, uSun: { value: new THREE.Vector3(1, 0, 0) }, uMagLimit: { value: 8 }, uHalo: { value: 1 } },
      vertexShader: `attribute float aMag; attribute vec3 aColor; uniform float uRadius; uniform float uPx; uniform float uStarI; uniform float uMagLimit;
        varying vec3 vColor; varying float vI; varying float vHalo; varying vec3 vDir;
        void main(){ float flux = pow(10.0, -0.4 * aMag); vI = uStarI * pow(flux, 0.62) * (1.0 - smoothstep(uMagLimit - 0.6, uMagLimit, aMag));
          vHalo = smoothstep(0.25, 2.5, flux); vColor = aColor; vDir = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position * uRadius, 1.0); gl_PointSize = clamp(3.0 + 1.6 * log2(1.0 + flux * 4.0), 3.0, 9.0) * uPx; }`,
      fragmentShader: `uniform vec3 uSun; uniform float uHalo; varying vec3 vColor; varying float vI; varying float vHalo; varying vec3 vDir;
        void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float r2 = dot(p, p); if (r2 > 1.0) discard;
          float a = (exp(-r2 * 3.2) + exp(-r2 * 1.1) * 0.07 * vHalo * uHalo) * vI;
          float mu = dot(normalize(vDir), uSun); a *= 1.0 - (0.85 * pow(max(mu, 0.0), 6.0) + 0.15 * pow(max(mu, 0.0), 1.5));
          gl_FragColor = vec4(vColor * a, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    points = new THREE.Points(g, mat); points.frustumCulled = false; points.renderOrder = -10; points.name = 'stars';
    group = new THREE.Group(); group.add(points); group.visible = false; core.earth.add(group); this.setQuality(tier);
  },
  enable() { group.visible = true; },
  disable() { group.visible = false; },
  update() {
    if (!group.visible) return false;
    const rot = -core.gmst * Math.PI / 180; if (group.rotation.y !== rot) group.rotation.y = rot;
    // sun direction in the rotated sky frame for the wash-out term
    points.material.uniforms.uSun.value.copy(core.sunDir).applyAxisAngle(new THREE.Vector3(0, 1, 0), -rot);
    return false;
  },
  /** star nearest to a screen point is not pickable on the globe; expose a lookup for tests and the inspector */
  starInfo(hr) { const i = data.hr.indexOf(hr); if (i < 0) return null; const d = new THREE.Vector3(data.dir[i * 3], data.dir[i * 3 + 1], data.dir[i * 3 + 2]).applyAxisAngle(new THREE.Vector3(0, 1, 0), group.rotation.y); return { hr, name: NAMES[hr] || '', mag: data.mag[i], dirEarth: d }; },
  onPick() { return null; },
  setQuality(q) { tier = q; if (!data) return; const lim = q === 'low' ? 5.0 : q === 'medium' ? 6.5 : 8.0; points.material.uniforms.uMagLimit.value = lim; points.material.uniforms.uHalo.value = q === 'low' ? 0 : 1; let n = 0; while (n < data.n && data.mag[n] < lim + 0.01) n++; points.geometry.setDrawRange(0, n); this.count = n; },
  dispose() { core.earth.remove(group); points.geometry.dispose(); points.material.dispose(); },
};
