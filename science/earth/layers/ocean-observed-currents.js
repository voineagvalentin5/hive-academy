// OBSERVED surface currents: OSCAR (Ocean Surface Current Analyses Real-time, ESR/NASA) 5-day surface currents at
// 15 m depth, averaged over 2008-2017 (one field about every 30 days, 120+ fields) on a 1° grid and baked to Int16 cm/s
// (232 KB, loaded only when switched on). Thousands of tracer streaks drift through that mean field on the globe.
// OSCAR itself is an analysis of satellite sea-surface height, wind and temperature (geostrophy + Ekman), checked
// against drifting buoys; the mean is a climatology, not today's currents.
import * as THREE from 'three';
import { loadGrid, sampleGrid } from './ocean/grids.js';
import { latLonToXYZ } from '../core/coords.js';
let core, G, lines, pos, col, N = 0, P, H, on = false, wet = [], acc = 0;
const TIER = { low: 4000, medium: 8000, high: 14000 }, R = 1.0042, SPEEDUP = 4e5, DEG = 180 / Math.PI, KM = 6371, T = 8, TICK = 0.07;
const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
function uv(lat, lon) { const u = sampleGrid(G.meta, G.data, lat, lon, 0), v = sampleGrid(G.meta, G.data, lat, lon, 1); return u == null || v == null ? null : [u / 100, v / 100]; }
function spawn(i, rnd = Math.random) { for (let t = 0; t < 20; t++) { const k = wet[Math.floor(rnd() * wet.length)], W = G.meta.width;
  const lat = G.meta.lat0 + (Math.floor(k / W) + rnd() - 0.5) * G.meta.dlat, lon = G.meta.lon0 + (k % W + rnd() - 0.5) * G.meta.dlon;
  const w = uv(lat, lon); if (w && rnd() < 0.3 + 0.7 * Math.min(1, Math.hypot(w[0], w[1]) / 0.3)) { P[i * 4] = lat; P[i * 4 + 1] = lon; P[i * 4 + 2] = 0; P[i * 4 + 3] = 3 + rnd() * 5; for (let h = 0; h < T; h++) { H[(i * T + h) * 2] = lat; H[(i * T + h) * 2 + 1] = lon; } return; } } P[i * 4 + 3] = 0; }
function speedColor(s, c) { const a = Math.min(1, s / 0.9); return c.setRGB(0.15 + 0.85 * a ** 0.7, 0.45 + 0.5 * a ** 0.5, 0.95 - 0.55 * a); }
const c3 = new THREE.Color();
export default {
  id: 'ocean-observed-currents', title: 'Observed surface currents (OSCAR)', category: 'ocean', dataMode: 'observed',
  modeNote: 'Measured: a 10-year average (2008–2017) of OSCAR surface currents, which are worked out from satellite sea height, winds and temperature and checked against drifting buoys. 1° grid, 15 m deep. An average, so storms and eddies are smoothed out. Not available within ~1° of the coast or in sea ice.',
  source: { name: 'ESR (Earth & Space Research), OSCAR third-degree 5-day surface currents (Bonjean & Lagerloef 2002, J. Phys. Oceanogr. 32:2938), NASA MEaSUREs; served by NOAA PIFSC OceanWatch ERDDAP (dataset yearly_336c_0b32_9cd3)', url: 'https://www.esr.org/research/oscar/', date: '2008–2017 mean · baked 2026-12-10' },
  attribution: 'Observed currents: OSCAR surface currents, ESR / NASA (Bonjean & Lagerloef 2002), via NOAA OceanWatch ERDDAP; 2008–2017 mean, 1° grid.',
  license: 'Free to use and redistribute (OSCAR/ERDDAP terms; no warranty)',
  quality: { low: { tracers: 4000 }, medium: { tracers: 8000 }, high: { tracers: 14000 } },
  async init(c) {
    core = c; G = await loadGrid('oscar_2008_2017_mean_1deg');
    const W = G.meta.width, WH = W * G.meta.height; for (let k = 0; k < WH; k++) if (G.data[k] !== -32768 && G.data[WH + k] !== -32768) { const lat = G.meta.lat0 + Math.floor(k / W) * G.meta.dlat; if (Math.random() < Math.cos(lat / DEG)) wet.push(k); }
    N = TIER[core.quality] || TIER.medium; P = new Float32Array(N * 4); H = new Float32Array(N * T * 2); let seed = 7; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < N; i++) { spawn(i, rnd); P[i * 4 + 2] = rnd() * P[i * 4 + 3]; }
    pos = new Float32Array(N * (T - 1) * 6); col = new Float32Array(N * (T - 1) * 6); const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
    lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    lines.frustumCulled = false; lines.renderOrder = 6; lines.visible = false; core.earth.add(lines); for (let k = 0; k < T; k++) this.step(TICK);
  },
  step(dt) {
    acc += dt; const push = acc >= TICK; if (push) acc = 0;
    for (let i = 0; i < N; i++) { const o = i * 4; let lat = P[o], lon = P[o + 1]; const w = P[o + 3] > 0 ? uv(lat, lon) : null;
      if (!w || (P[o + 2] += dt) > P[o + 3] || lat > 80 || lat < -80) { spawn(i); this.draw(i); continue; }
      const k = dt * SPEEDUP / (KM * 1000) * DEG; lat += w[1] * k; lon += w[0] * k / Math.max(0.05, Math.cos(lat / DEG));
      P[o] = lat; P[o + 1] = ((lon + 540) % 360) - 180; const hb = i * T * 2;
      if (push) H.copyWithin(hb + 2, hb, hb + (T - 1) * 2); H[hb] = P[o]; H[hb + 1] = P[o + 1]; this.draw(i, Math.hypot(w[0], w[1])); }
    lines.geometry.attributes.position.needsUpdate = true; lines.geometry.attributes.color.needsUpdate = true;
  },
  draw(i, s = 0) { // trail of T history points: bright head fading to black (additive) at the tail
    const o = i * 4, age = P[o + 2] / Math.max(0.01, P[o + 3]), fade = P[o + 3] > 0 ? Math.min(1, age * 5, (1 - age) * 5) : 0, hb = i * T * 2, vb = i * (T - 1) * 6;
    speedColor(s, c3); const b = (0.3 + 0.7 * Math.min(1, s / 0.4) ** 0.8) * fade;
    for (let h = 0; h < T - 1; h++) { const q = vb + h * 6; let la1 = H[hb + (h + 1) * 2], lo1 = H[hb + (h + 1) * 2 + 1]; const la0 = H[hb + h * 2], lo0 = H[hb + h * 2 + 1];
      if (Math.abs(lo1 - lo0) > 180) lo1 = lo0; pos.set(latLonToXYZ(la0, lo0, R), q); pos.set(latLonToXYZ(la1, lo1, R), q + 3);
      const k0 = b * (1 - h / (T - 1)), k1 = b * (1 - (h + 1) / (T - 1)); col[q] = c3.r * k0; col[q + 1] = c3.g * k0; col[q + 2] = c3.b * k0; col[q + 3] = c3.r * k1; col[q + 4] = c3.g * k1; col[q + 5] = c3.b * k1; }
  },
  enable() { on = true; lines.visible = true; },
  disable() { on = false; lines.visible = false; },
  update(ms, dt) { if (!on || core.reduceMotion) return false; this.step(Math.min(0.05, dt)); return true; },
  sample(lat, lon) { return G ? uv(lat, lon) : null; },
  onPick(hit) {
    if (!on) return null; const w = uv(hit.lat, hit.lon); if (!w) return null; const s = Math.hypot(w[0], w[1]), dir = COMPASS[Math.round(((Math.atan2(w[0], w[1]) * DEG + 360) % 360) / 45) % 8];
    return { score: 10, title: `Surface current ${(s * 100).toFixed(0)} cm/s toward the ${dir}`, subtitle: 'OSCAR · 2008–2017 average', color: '#7fd6ff',
      rows: [['Speed', `${(s * 100).toFixed(0)} cm/s (${(s * 3.6).toFixed(1)} km/h)`], ['Flows toward', dir], ['Distance in a day', `${(s * 86.4).toFixed(0)} km`], ['Eastward / northward', `${(w[0] * 100).toFixed(0)} / ${(w[1] * 100).toFixed(0)} cm/s`]],
      context: [['Observed current', `${(s * 100).toFixed(0)} cm/s toward the ${dir} (OSCAR mean)`]] };
  },
  legend(host) { host.innerHTML = `<p class="ea-legend__row">${[[0.05, '5 cm/s'], [0.25, '25'], [0.5, '50'], [1, '100+ cm/s']].map(([s, l]) => `<span class="ea-sw" style="background:#${speedColor(s, c3).getHexString()}"></span>${l}`).join(' ')}</p><p class="ea-legend__row ea-legend__small">Streaks are denser where currents are faster and drift about ${(SPEEDUP / 86400).toFixed(1)} days of real current per second. Fastest average in this grid: ${(G.meta.maxSpeed * 100).toFixed(0)} cm/s; typical open ocean: ${(G.meta.meanSpeed * 100).toFixed(0)} cm/s.</p>`; },
  stats() { return { tracers: N, fields: G.meta.fields, first: G.meta.first, last: G.meta.last, maxSpeed: G.meta.maxSpeed }; },
  dispose() { core.earth.remove(lines); lines.geometry.dispose(); lines.material.dispose(); G = null; wet = []; },
};
