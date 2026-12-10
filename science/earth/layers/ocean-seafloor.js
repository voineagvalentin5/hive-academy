// OBSERVED seafloor depth: NOAA NCEI ETOPO 2022 global relief, baked to a 0.5° grid of point samples (720×360 Int16
// metres, 518 KB, loaded only when this layer is switched on). The globe's own surface shader tints the sea by depth
// (shelves light, abyssal plains and trenches dark); tapping gives the depth plus the V12 Ocean Atlas depth zone and
// hydrostatic pressure at that depth.
import * as THREE from 'three';
import { loadGrid, sampleGrid } from './ocean/grids.js';
import { zoneAt, pressure } from './ocean/depth-model.mjs';
let core, G, tex, on = false;
// linear-light albedo stops for depth (m): shelf turquoise -> slope blue -> abyssal navy -> trench near black
const STOPS = [[0, [0.08, 0.30, 0.34]], [200, [0.025, 0.12, 0.19]], [1500, [0.009, 0.05, 0.12]], [3000, [0.0045, 0.025, 0.075]], [4500, [0.0018, 0.009, 0.036]], [6000, [0.0009, 0.0035, 0.016]], [11000, [0.0003, 0.0006, 0.003]]];
export function depthAlbedo(d) { for (let i = 1; i < STOPS.length; i++) if (d <= STOPS[i][0]) { const [a, p] = STOPS[i - 1], [b, q] = STOPS[i], t = (d - a) / (b - a); return p.map((v, k) => v + (q[k] - v) * t); } return STOPS.at(-1)[1]; }
const toSRGB = (x) => Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055));
export default {
  id: 'ocean-seafloor', title: 'Seafloor depth (ETOPO 2022)', category: 'ocean', dataMode: 'observed',
  modeNote: 'Measured: NOAA’s ETOPO 2022 relief model (ship soundings, satellite gravity and lidar combined), sampled every 0.5° (about 55 km). Single points, not averages, so narrow trenches and seamounts can be missed.',
  source: { name: 'NOAA National Centers for Environmental Information (2022), ETOPO 2022 60 Arc-Second Global Relief Model (ice surface), doi:10.25921/fd45-gt74, via the NOAA PIFSC OceanWatch ERDDAP', url: 'https://www.ncei.noaa.gov/products/etopo-global-relief-model', date: '2022 release · baked 2026-12-10' },
  attribution: 'Seafloor depth: NOAA NCEI ETOPO 2022 Global Relief Model (public domain), 0.5° point samples.',
  license: 'Public domain (U.S. Government)',
  quality: { low: {}, medium: {}, high: {} },
  async init(c) {
    core = c; G = await loadGrid('etopo2022_30m');
    const W = 720, H = 360, px = new Uint8Array(W * H * 4);
    for (let r = 0; r < H; r++) { const lat = -90 + (r + 0.5) * 180 / H; for (let k = 0; k < W; k++) {
      const z = sampleGrid(G.meta, G.data, lat, -180 + (k + 0.5) * 360 / W), o = (r * W + k) * 4;
      if (z == null || z >= 0) { px[o + 3] = 0; continue; }
      const a = depthAlbedo(-z); px[o] = Math.round(a[0] * 255); px[o + 1] = Math.round(a[1] * 255); px[o + 2] = Math.round(a[2] * 255); px[o + 3] = Math.round(255 * Math.min(1, -z / 120)); } }
    tex = new THREE.DataTexture(px, W, H); tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.wrapS = THREE.RepeatWrapping; tex.needsUpdate = true;
  },
  depthAt(lat, lon) { return G ? sampleGrid(G.meta, G.data, lat, lon) : null; },
  enable() { on = true; core.globe.setBathymetry(tex); },
  disable() { on = false; core.globe.setBathymetry(null); },
  onPick(hit) {
    if (!on) return null; const z = sampleGrid(G.meta, G.data, hit.lat, hit.lon); if (z == null) return null;
    if (z >= 0) return { score: Infinity, context: [['ETOPO height', `${Math.round(z).toLocaleString()} m above sea level`]] };
    const d = -z, zone = zoneAt(Math.min(10999, d)).name;
    return { score: 12, title: `Sea floor ${Math.round(d).toLocaleString()} m deep`, subtitle: 'ETOPO 2022 · 0.5° sample', color: '#3d8fb5',
      rows: [['Depth', `${Math.round(d).toLocaleString()} m`], ['Water zone at the bottom', zone], ['Pressure there', `${pressure(Math.min(11000, d)).toFixed(1)} MPa (${Math.round(pressure(Math.min(11000, d)) / 0.101325)} atmospheres)`], ['How we know', 'Echo-sounding ships, and satellites that measure tiny bumps in the sea surface caused by undersea mountains']],
      context: [['Seafloor depth', `${Math.round(d).toLocaleString()} m (ETOPO 2022)`]] };
  },
  legend(host) {
    const sw = [[0, 'shore'], [200, '200 m shelf'], [1500, '1.5 km'], [3000, '3 km ridges'], [4500, '4.5 km'], [6000, '6+ km trenches']].map(([d, l]) => { const a = depthAlbedo(d).map((x) => toSRGB(Math.min(1, x * 2.2))); return `<span class="ea-sw" style="background:rgb(${a.join(',')})"></span>${l}`; }).join(' ');
    host.innerHTML = `<p class="ea-legend__row">${sw}</p><p class="ea-legend__row ea-legend__small">Deepest sample in this grid: ${Math.abs(G.meta.min).toLocaleString()} m (Mariana Trench area; the true deepest point, Challenger Deep, is about 10,935 m).</p>`;
  },
  stats() { return { width: G.meta.width, height: G.meta.height, min: G.meta.min, max: G.meta.max }; },
  dispose() { core.globe.setBathymetry(null); tex?.dispose(); G = null; },
};
