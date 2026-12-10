// Significant earthquakes (USGS ComCat, significance >= 600, 1990 to the snapshot date). Dot size from magnitude,
// colour from hypocentre depth. Optional "follow the clock" mode shows the 12 months before the clock date.
import * as THREE from 'three';
import { loadJSON, esc } from '../core/draw.js';
import { latLonToXYZ, distanceKm } from '../core/coords.js';
let core, D, pts, ev = [], follow = false, ui = null;
const DAY = 86400000;
export const depthColor = (km) => km < 70 ? '#ff5a3c' : km < 300 ? '#ffd23f' : '#4da3ff';
export default {
  id: 'earthquakes', title: 'Significant earthquakes', category: 'geology', dataMode: 'observed',
  source: { name: 'U.S. Geological Survey, ANSS Comprehensive Earthquake Catalog (ComCat), significant events (significance ≥ 600)', url: 'https://earthquake.usgs.gov/earthquakes/search/', date: 'Snapshot 2026-12-09, events from 1990-01-01' },
  attribution: 'Earthquakes: U.S. Geological Survey, ANSS ComCat (public domain). Snapshot taken 9 Dec 2026; not live.',
  license: 'Public domain (U.S. Government)',
  quality: { low: { size: 0.8 }, medium: { size: 1 }, high: { size: 1 } },
  async init(c) {
    core = c; D = await loadJSON('../data/earthquakes.json', import.meta.url);
    const n = D.events.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), mag = new Float32Array(n), day = new Float32Array(n), cc = new THREE.Color();
    D.events.forEach((e, i) => { const p = latLonToXYZ(e[0], e[1], 1.004); pos.set(p, i * 3); cc.set(depthColor(e[2])); col.set([cc.r, cc.g, cc.b], i * 3); mag[i] = e[3]; day[i] = Date.parse(e[4] + 'T00:00:00Z') / DAY; ev.push({ lat: e[0], lon: e[1], e, i }); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aMag', new THREE.BufferAttribute(mag, 1)); g.setAttribute('aDay', new THREE.BufferAttribute(day, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uPx: { value: core.renderer.getPixelRatio() * (core.quality === 'low' ? 0.85 : 1) }, uNow: { value: 0 }, uFollow: { value: 0 }, uSel: { value: -1 }, uCam: { value: new THREE.Vector3() } },
      vertexShader: `attribute float aMag; attribute float aDay; attribute vec3 color; uniform float uPx; uniform float uNow; uniform float uFollow; uniform float uSel; varying vec3 vC; varying float vA; varying float vSel;
        void main(){ vC = color; float age = uNow - aDay; vA = uFollow > 0.5 ? (age < 0.0 || age > 365.0 ? 0.0 : 1.0 - 0.75 * age / 365.0) : 0.9;
          vSel = abs(float(gl_VertexID) - uSel) < 0.5 ? 1.0 : 0.0;
          vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
          vec3 n = normalize((modelMatrix * vec4(position, 0.0)).xyz); vec3 toCam = normalize(cameraPosition - (modelMatrix * vec4(position, 1.0)).xyz);
          float face = dot(n, toCam); if (face < 0.0) vA = 0.0;
          gl_PointSize = (vA > 0.0 ? (2.5 + max(aMag - 5.8, 0.0) * 4.2) * uPx * (1.0 + vSel * 0.8) : 0.0); }`,
      fragmentShader: `varying vec3 vC; varying float vA; varying float vSel; void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float r = dot(p, p); if (r > 1.0 || vA <= 0.0) discard;
          float ring = smoothstep(0.62, 0.75, r) * (1.0 - smoothstep(0.9, 1.0, r)); vec3 c = mix(vC, vec3(1.0), ring * 0.55 + vSel * 0.4);
          gl_FragColor = vec4(c, vA * (1.0 - smoothstep(0.85, 1.0, r)) * 0.92); }`,
      transparent: true, depthWrite: false, toneMapped: false,
    });
    pts = new THREE.Points(g, mat); pts.renderOrder = 8; pts.frustumCulled = false; pts.visible = false; core.earth.add(pts);
  },
  enable() { pts.visible = true; },
  disable() { pts.visible = false; },
  update(ms) { const u = pts.material.uniforms; u.uNow.value = ms / DAY; u.uFollow.value = follow ? 1 : 0; return false; },
  onPick(hit) {
    const tolKm = Math.max(30, hit.kmPerPx * 14); let best = null, bs = Infinity; const nowDay = core.clock.ms / DAY;
    for (const q of ev) { if (Math.abs(q.lat - hit.lat) * 111 > tolKm) continue; if (follow) { const age = nowDay - Date.parse(q.e[4]) / DAY; if (age < 0 || age > 365) continue; }
      const k = distanceKm(hit.lat, hit.lon, q.lat, q.lon); const px = k / hit.kmPerPx - (q.e[3] - 6) * 2; if (k < tolKm && px < bs) { bs = px; best = q; } }
    if (!best) return null; const e = best.e; pts.material.uniforms.uSel.value = best.i;
    return { score: Math.max(0, bs), title: `M${e[3].toFixed(1)} earthquake`, subtitle: e[5], color: depthColor(e[2]),
      rows: [['Date (UTC)', e[4]], ['Magnitude', e[3].toFixed(1)], ['Depth', `${e[2]} km (${e[2] < 70 ? 'shallow' : e[2] < 300 ? 'intermediate' : 'deep'})`], ['Location', `${e[0].toFixed(2)}°, ${e[1].toFixed(2)}°`], ['Tsunami flag', e[7] ? 'yes (USGS flag)' : 'no'], ['USGS event id', e[8]]] };
  },
  legend(host) {
    host.innerHTML = `<p class="ea-legend__row"><span class="ea-sw" style="background:#ff5a3c"></span>Shallow, under 70 km <span class="ea-sw" style="background:#ffd23f"></span>70–300 km <span class="ea-sw" style="background:#4da3ff"></span>Deeper than 300 km</p><p class="ea-legend__row">Bigger dot = bigger magnitude. ${esc(D.events.length.toLocaleString('en-US'))} events.</p><label class="ea-check"><input type="checkbox" data-follow> Follow the time slider (show the 12 months before that date)</label>`;
    const cb = host.querySelector('[data-follow]'); cb.checked = follow; cb.addEventListener('change', () => { follow = cb.checked; core.requestRender(); }); ui = host;
  },
  setFollow(v) { follow = !!v; core.requestRender(); },
  count() { return D.events.length; },
  dispose() { core.earth.remove(pts); pts.geometry.dispose(); pts.material.dispose(); },
};
