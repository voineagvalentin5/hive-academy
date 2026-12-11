// Rivers & lakes: Natural Earth 1:50m rivers + lake centerlines and lakes + reservoirs (public domain).
// Rivers are great-circle polylines; lakes are drawn into an equirectangular canvas texture at load time.
import * as THREE from 'three';
import { loadJSON, polylineGeometry, ribbonGeometry, ribbonMaterial, setRibbonWidth } from '../core/draw.js';
import { nearestOnLines, withBBox, polygonAt } from '../core/geo-index.js';
let core, D, group, rivers, lakes, labels = [], tex, rmat;
const DISPLAY = { Amazonas: 'Amazon', Huang: 'Huang He (Yellow River)' };
const MAJOR = ['Amazonas', 'Nile', 'Mississippi', 'Missouri', 'Yangtze', 'Congo', 'Mekong', 'Danube', 'Volga', 'Ob', 'Lena', 'Yenisey', 'Paraná', 'Niger', 'Ganges', 'Indus', 'Mackenzie', 'St. Lawrence', 'Murray', 'Huang', 'Zambezi', 'Orinoco', 'Yukon', 'Amur', 'Euphrates', 'Rhine', 'Colorado', 'Brahmaputra'];
const nameOf = (n) => DISPLAY[n] || n;
function lakeTexture(w) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = w / 2; const g = cv.getContext('2d');
  g.fillStyle = 'rgba(86,170,235,0.92)'; g.strokeStyle = 'rgba(160,215,255,0.9)'; g.lineWidth = Math.max(1, w / 4096);
  const X = (lon) => (lon + 180) / 360 * w, Y = (lat) => (90 - lat) / 180 * (w / 2);
  for (const [, , rings] of D.lakes) { g.beginPath(); for (const r of rings) { for (let i = 0; i < r.length; i += 2) { const x = X(r[i + 1]), y = Y(r[i]); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); } g.fill('evenodd'); g.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export default {
  id: 'water', title: 'Rivers & lakes', category: 'water', dataMode: 'observed',
  modeNote: 'Mapped rivers and lakes (cartographic data). Lines are simplified to about 1–2 km, and lake shores move with seasons and dams.',
  source: { name: 'Natural Earth 1:50m Rivers + lake centerlines; Lakes + Reservoirs (v5)', url: 'https://www.naturalearthdata.com/', date: 'Natural Earth v5 (downloaded 2026-12-09)' },
  attribution: 'Rivers and lakes: Made with Natural Earth (public domain). HydroSHEDS is not used (non-commercial licence).',
  license: 'Public domain (Natural Earth)',
  quality: { low: { lakeTexture: 2048 }, medium: { lakeTexture: 4096 }, high: { lakeTexture: 4096 } },
  async init(c) {
    core = c; D = await loadJSON('../data/water.json', import.meta.url);
    rivers = withBBox(D.rivers.map((r) => ({ flat: r[3], ref: r })));
    lakes = D.lakes.filter((l) => l[0]).map((l) => ({ rings: l[2], ref: l }));
    group = new THREE.Group();
    const strong = rivers.filter((L) => L.ref[1] <= 3), weak = rivers.filter((L) => L.ref[1] > 3);
    rmat = ribbonMaterial({ px: 1.8, opacity: 0.95, color: 0x6fc4ff });
    const a = new THREE.Mesh(ribbonGeometry(strong, { r: 1.0018, maxDeg: 0.8 }), rmat); a.frustumCulled = false;
    const b = new THREE.LineSegments(polylineGeometry(weak, { r: 1.0016, maxDeg: 0.8 }), new THREE.LineBasicMaterial({ color: 0x6fc4ff, transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false }));
    a.renderOrder = 3; b.renderOrder = 3; group.add(a, b);
    tex = lakeTexture(core.quality === 'low' ? 2048 : 4096);
    const lakeMesh = new THREE.Mesh(new THREE.SphereGeometry(1.0012, 160, 80), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
    lakeMesh.renderOrder = 2; group.add(lakeMesh);
    group.visible = false; core.earth.add(group);
    for (const name of MAJOR) {
      const pieces = rivers.filter((L) => L.ref[0] === name); if (!pieces.length) continue;
      const longest = pieces.reduce((m, L) => L.flat.length > m.flat.length ? L : m); const k = Math.floor(longest.flat.length / 4) * 2;
      const l = core.addLabel(longest.flat[k], longest.flat[k + 1], nameOf(name), { cls: 'ea-label--river', maxD: MAJOR.indexOf(name) < 12 ? 99 : 2.6 }); l.visible = false; labels.push(l);
    }
  },
  enable() { group.visible = true; for (const l of labels) l.visible = true; },
  disable() { group.visible = false; for (const l of labels) l.visible = false; },
  update() { if (group.visible) setRibbonWidth(core, rmat); return false; },
  onPick(hit) {
    const lake = polygonAt(hit.lat, hit.lon, lakes);
    const tolKm = Math.max(15, hit.kmPerPx * 10), near = nearestOnLines(hit.lat, hit.lon, rivers, tolKm);
    if (near.ref) { const [name, rank, cls] = near.ref; return { score: near.km / hit.kmPerPx, title: nameOf(name) || 'River', subtitle: cls, color: '#6fc4ff', rows: [['Feature', cls], ['Natural Earth importance rank', `${rank} (0 = most important)`], ['Location', `${hit.lat.toFixed(2)}°, ${hit.lon.toFixed(2)}°`]], context: lake ? [['Lake', lake[0]]] : [] }; }
    if (lake) return { score: 0, title: lake[0], subtitle: 'Lake or reservoir', color: '#56aaeb', rows: [['Feature', 'Lake or reservoir (Natural Earth 1:50m)'], ['Natural Earth importance rank', `${lake[1]} (0 = most important)`]] };
    return null;
  },
  legend(host) { host.innerHTML = `<p class="ea-legend__row"><span class="ea-sw ea-sw--line" style="background:#6fc4ff"></span>Rivers (brighter = more important) <span class="ea-sw" style="background:#56aaeb"></span>Lakes and reservoirs</p><p class="ea-legend__row">${D.rivers.length} river lines, ${D.lakes.length} lakes. Major rivers are labelled.</p>`; },
  dispose() { core.earth.remove(group); group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); tex.dispose(); for (const l of labels) l.remove(); labels = []; },
};
