// SCHEMATIC global winds and pressure belts: the three-cell model (Hadley, Ferrel, polar cells), trade winds,
// westerlies and polar easterlies, with the belts shifted toward the Sun's latitude in a simplified way.
// A teaching sketch only: real winds change every day and are not shown here. No weather data is used.
import * as THREE from 'three';
import { latLonToXYZ } from '../core/coords.js';
let core, group, belts, trails, N, P, labels = [], shift = 0, on = false;
const BELTS = [
  { lat: 0, kind: 'L', name: 'Equatorial low (ITCZ)', text: 'Warm air rises near the equator, forms tall clouds and heavy rain. The trade winds from both hemispheres meet here.' },
  { lat: 30, kind: 'H', name: 'Subtropical high', text: 'Air from the Hadley cell sinks around 30°, warms and dries. Many of the world’s great deserts lie under these belts.' },
  { lat: -30, kind: 'H', name: 'Subtropical high', text: 'Air from the Hadley cell sinks around 30°, warms and dries. Many of the world’s great deserts lie under these belts.' },
  { lat: 60, kind: 'L', name: 'Subpolar low', text: 'Mild westerlies meet cold polar air and rise along the polar front, bringing storms.' },
  { lat: -60, kind: 'L', name: 'Subpolar low', text: 'Mild westerlies meet cold polar air and rise along the polar front, bringing storms.' },
];
const ZONES = [
  [0, 30, 'Trade winds', 'Hadley cell', 'Surface air flows back toward the equator. Earth’s spin (the Coriolis effect) turns it so it blows from the east: from the northeast in the Northern Hemisphere and the southeast in the Southern.', '#ffd36b'],
  [30, 60, 'Westerlies', 'Ferrel cell', 'Surface air flows toward the poles and is turned to blow from the west. They carry weather systems across North America, Europe and the Southern Ocean.', '#6fe0ff'],
  [60, 90, 'Polar easterlies', 'Polar cell', 'Cold, dense air sinks over the poles and spreads outward, turned to blow from the east.', '#e8f1ff'],
];
/** schematic surface wind (east m/s, north m/s) at latitude, relative to the shifted belts */
export function schematicWind(lat) {
  const p = Math.max(-90, Math.min(90, lat - shift * (1 - Math.abs(lat) / 90))), a = Math.abs(p), s = Math.sign(p) || 1;
  if (a < 30) { const k = Math.sin(Math.PI * a / 30); return [-6.5 * k, -s * 3 * k]; }
  if (a < 60) { const k = Math.sin(Math.PI * (a - 30) / 30); return [8 * k, s * 2 * k]; }
  const k = Math.sin(Math.PI * (a - 60) / 30); return [-4 * k, -s * 1.5 * k];
}
function zoneOf(lat) { const p = lat - shift * (1 - Math.abs(lat) / 90), a = Math.abs(p); return ZONES.find((z) => a >= z[0] && a < z[1]) || ZONES[2]; }
function beltGeometry() {
  const pos = [], col = [], c = new THREE.Color();
  for (const b of BELTS) { c.set(b.kind === 'L' ? '#4fb6ff' : '#ffb347'); const lat0 = b.lat === 0 ? shift : b.lat + shift * (1 - Math.abs(b.lat) / 90);
    for (let lon = -180; lon < 180; lon += 4) { for (const [la, lo] of [[lat0 - 3, lon], [lat0 + 3, lon], [lat0 + 3, lon + 4], [lat0 - 3, lon], [lat0 + 3, lon + 4], [lat0 - 3, lon + 4]]) { pos.push(...latLonToXYZ(la, lo, 1.0013)); col.push(c.r, c.g, c.b, 1 - Math.abs(la - lat0) / 3); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); return g;
}
function seed(i) { const u = Math.random() * 2 - 1, lon = Math.random() * 360 - 180; P[i * 4] = Math.asin(u) * 180 / Math.PI; P[i * 4 + 1] = lon; P[i * 4 + 2] = Math.random() * 6; P[i * 4 + 3] = 0; }
export default {
  id: 'winds', title: 'Global winds & pressure belts', category: 'weather', dataMode: 'schematic',
  modeNote: 'A simplified three-cell picture of average surface winds. It is not today’s weather, and real winds are far more complex.',
  source: { name: 'Codex Hive Labs schematic of the classic three-cell general circulation model (Hadley, Ferrel and polar cells)', date: 'schematic' },
  attribution: 'Winds and pressure belts: schematic drawing by Codex Hive Labs (no weather data).', license: '© Codex Hive Labs',
  quality: { low: { particles: 700 }, medium: { particles: 1400 }, high: { particles: 2400 } },
  init(c) {
    core = c; N = { low: 700, medium: 1400, high: 2400 }[core.quality] || 1400; P = new Float32Array(N * 4); for (let i = 0; i < N; i++) seed(i);
    group = new THREE.Group();
    belts = new THREE.Mesh(beltGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    belts.renderOrder = 2; group.add(belts);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 8), 4).setUsage(THREE.DynamicDrawUsage));
    trails = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false })); trails.frustumCulled = false; trails.renderOrder = 6; group.add(trails);
    group.visible = false; core.earth.add(group); this.relabel();
  },
  relabel() { for (const l of labels) l.remove(); labels = []; for (const b of BELTS) { const lat0 = b.lat === 0 ? shift : b.lat + shift * (1 - Math.abs(b.lat) / 90); for (const lon of [-140, -20, 100]) { const l = core.addLabel(lat0, lon, b.kind, { cls: 'ea-label--' + (b.kind === 'H' ? 'high' : 'low'), r: 1.004 }); l.visible = on; labels.push(l); } }
    for (const [lat, t] of [[15, 'Trade winds'], [-15, 'Trade winds'], [45, 'Westerlies'], [-45, 'Westerlies'], [75, 'Polar easterlies'], [-75, 'Polar easterlies']]) { const l = core.addLabel(lat + shift * (1 - Math.abs(lat) / 90), 160, t, { cls: 'ea-label--wind', r: 1.004 }); l.visible = on; labels.push(l); } },
  enable() { on = true; group.visible = true; for (const l of labels) l.visible = true; },
  disable() { on = false; group.visible = false; for (const l of labels) l.visible = false; },
  update(ms, dt) {
    if (!on) return false;
    const ns = Math.round(core.subsolar.lat * 0.4 * 2) / 2; if (ns !== shift) { shift = ns; belts.geometry.dispose(); belts.geometry = beltGeometry(); this.relabel(); }
    const pos = trails.geometry.attributes.position.array, col = trails.geometry.attributes.color.array, c = new THREE.Color(); const step = Math.min(dt, 0.05) * 0.9;
    for (let i = 0; i < N; i++) {
      let lat = P[i * 4], lon = P[i * 4 + 1]; const [u, v] = schematicWind(lat);
      const nlat = lat + v * step, nlon = lon + u * step / Math.max(0.15, Math.cos(lat * Math.PI / 180));
      const t0 = latLonToXYZ(lat - v * 0.9, lon - u * 0.9 / Math.max(0.15, Math.cos(lat * Math.PI / 180)), 1.004), t1 = latLonToXYZ(nlat, nlon, 1.004);
      pos.set(t0, i * 6); pos.set(t1, i * 6 + 3); c.set(zoneOf(lat)[5]); const life = P[i * 4 + 2], a = Math.min(1, life, 6 - life) * 0.85;
      col.set([c.r, c.g, c.b, 0, c.r, c.g, c.b, a], i * 8);
      P[i * 4] = Math.max(-89, Math.min(89, nlat)); P[i * 4 + 1] = ((nlon + 540) % 360) - 180; P[i * 4 + 2] += step * 1.2; if (P[i * 4 + 2] > 6) seed(i);
    }
    trails.geometry.attributes.position.needsUpdate = true; trails.geometry.attributes.color.needsUpdate = true;
    return !core.reduceMotion;
  },
  onPick(hit) {
    const z = zoneOf(hit.lat); const [u, v] = schematicWind(hit.lat); const from = Math.atan2(-u, -v) * 180 / Math.PI; const dirs = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
    const belt = BELTS.find((b) => Math.abs(hit.lat - (b.lat === 0 ? shift : b.lat + shift * (1 - Math.abs(b.lat) / 90))) < 4);
    if (belt) return { score: 6, title: belt.name, subtitle: 'Schematic pressure belt', color: belt.kind === 'L' ? '#4fb6ff' : '#ffb347', rows: [['Pressure', belt.kind === 'L' ? 'Low: air rises' : 'High: air sinks'], ['What happens', belt.text], ['Season shift', `Belts drawn ${Math.abs(shift).toFixed(1)}° ${shift >= 0 ? 'north' : 'south'}, following the Sun (simplified)`]] };
    return { score: 8, title: z[2], subtitle: `${z[3]} · schematic`, color: z[5], rows: [['Blows from the', dirs[Math.round(((from + 360) % 360) / 45) % 8]], ['Circulation cell', z[3]], ['Why', z[4]], ['Note', 'Average pattern only; real winds change every day.']] };
  },
  legend(host) { host.innerHTML = `<p class="ea-legend__row"><span class="ea-sw" style="background:#ffd36b"></span>Trade winds (Hadley cell) <span class="ea-sw" style="background:#6fe0ff"></span>Westerlies (Ferrel cell) <span class="ea-sw" style="background:#e8f1ff"></span>Polar easterlies (polar cell)</p><p class="ea-legend__row"><span class="ea-sw" style="background:#4fb6ff"></span>L = low pressure, rising air <span class="ea-sw" style="background:#ffb347"></span>H = high pressure, sinking air</p>`; },
  dispose() { core.earth.remove(group); group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); for (const l of labels) l.remove(); labels = []; },
};
