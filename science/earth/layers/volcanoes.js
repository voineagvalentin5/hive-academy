// Volcanoes: NOAA NCEI Global Volcano Location Database (public domain). Triangles coloured by the most recent
// known eruption. (Smithsonian GVP was not used: its terms could not be confirmed for this use; see README.)
import * as THREE from 'three';
import { loadJSON } from '../core/draw.js';
import { latLonToXYZ, distanceKm } from '../core/coords.js';
let core, D, pts, list = [];
const RECENCY = { D1: ['#ff4b3e', 'Erupted 1964 or later'], D2: ['#ff9440', '1900–1963'], D3: ['#ff9440', '1800–1899'], D4: ['#ffd36b', '1700–1799'], D5: ['#ffd36b', '1500–1699'], D6: ['#ffd36b', 'A.D. 1–1499'], D7: ['#c9a27e', 'Before A.D. 1 (Holocene)'], U: ['#9c8f84', 'Undated, probably Holocene'], Q: ['#9c8f84', 'Quaternary, hydrothermal activity only'], '?': ['#9c8f84', 'Uncertain Holocene eruption'] };
const rec = (code) => RECENCY[code] || ['#9c8f84', code || 'unknown'];
export default {
  id: 'volcanoes', title: 'Volcanoes', category: 'geology', dataMode: 'observed',
  source: { name: 'NOAA NCEI / WDS Global Volcano Location Database (doi:10.7289/V5TB14V7), via the NCEI Hazard Service API', url: 'https://www.ngdc.noaa.gov/hazel/view/hazards/volcano/loc-search', date: 'Snapshot 2026-12-09' },
  attribution: 'Volcanoes: NOAA National Centers for Environmental Information, Global Volcano Location Database (public domain).',
  license: 'Public domain (U.S. Government)',
  quality: { low: {}, medium: {}, high: {} },
  async init(c) {
    core = c; D = await loadJSON('../data/volcanoes.json', import.meta.url);
    const n = D.volcanoes.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), cc = new THREE.Color();
    D.volcanoes.forEach((v, i) => { pos.set(latLonToXYZ(v[0], v[1], 1.0045), i * 3); cc.set(rec(v[7])[0]); col.set([cc.r, cc.g, cc.b], i * 3); list.push({ lat: v[0], lon: v[1], v, i }); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uPx: { value: core.renderer.getPixelRatio() } },
      vertexShader: `attribute vec3 color; uniform float uPx; varying vec3 vC; varying float vA; void main(){ vC = color;
        vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz; vec3 n = normalize((modelMatrix * vec4(position, 0.0)).xyz); vA = dot(n, normalize(cameraPosition - wp)) > 0.0 ? 1.0 : 0.0;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0); gl_PointSize = vA * 9.0 * uPx; }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main(){ if (vA <= 0.0) discard; vec2 p = gl_PointCoord; p.y = 1.0 - p.y;
        float inside = step(0.08, p.y) * step(p.y, 0.92) * step(abs(p.x - 0.5) * 1.75, 0.92 - p.y); if (inside < 0.5) discard;
        float edge = step(abs(p.x - 0.5) * 1.75, 0.92 - p.y - 0.16) * step(0.2, p.y); gl_FragColor = vec4(mix(vec3(0.08, 0.05, 0.03), vC, edge), 0.95); }`,
      transparent: true, depthWrite: false, toneMapped: false,
    });
    pts = new THREE.Points(g, mat); pts.renderOrder = 7; pts.frustumCulled = false; pts.visible = false; core.earth.add(pts);
  },
  enable() { pts.visible = true; },
  disable() { pts.visible = false; },
  update() { return false; },
  onPick(hit) {
    const tolKm = Math.max(20, hit.kmPerPx * 10); let best = null, bk = tolKm;
    for (const q of list) { if (Math.abs(q.lat - hit.lat) * 111 > bk) continue; const k = distanceKm(hit.lat, hit.lon, q.lat, q.lon); if (k < bk) { bk = k; best = q; } }
    if (!best) return null; const v = best.v, r = rec(v[7]);
    return { score: bk / hit.kmPerPx, title: v[3] || 'Volcano', subtitle: [v[5], v[4]].filter(Boolean).join(' · '), color: r[0],
      rows: [['Type', v[5] || 'unknown'], ['Country / region', v[4] || '—'], ['Summit elevation', v[2] != null ? `${Number(v[2]).toLocaleString('en-US')} m` : '—'], ['Most recent known eruption', r[1]], ['Dating evidence', v[6] || '—'], ['Location', `${v[0].toFixed(2)}°, ${v[1].toFixed(2)}°`]] };
  },
  legend(host) { host.innerHTML = `<p class="ea-legend__row"><span class="ea-tri" style="--c:#ff4b3e"></span>Erupted since 1964 <span class="ea-tri" style="--c:#ff9440"></span>1800–1963 <span class="ea-tri" style="--c:#ffd36b"></span>A.D. 1–1799 <span class="ea-tri" style="--c:#9c8f84"></span>Older or undated</p><p class="ea-legend__row">${D.volcanoes.length.toLocaleString('en-US')} volcanoes.</p>`; },
  count() { return D.volcanoes.length; },
  dispose() { core.earth.remove(pts); pts.geometry.dispose(); pts.material.dispose(); },
};
