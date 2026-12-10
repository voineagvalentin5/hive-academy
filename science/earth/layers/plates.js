// Tectonic plate boundaries: PB2002 (Bird 2003), 52 plates, boundary steps classified into 7 types, with
// relative plate velocities. Lines coloured by boundary type; plate names as labels; click for details.
import * as THREE from 'three';
import { loadJSON, ribbonGeometry, ribbonMaterial, setRibbonWidth } from '../core/draw.js';
import { nearestOnLines, withBBox, polygonAt } from '../core/geo-index.js';
import { latLonToXYZ, xyzToLatLon } from '../core/coords.js';
let core, D, group, lines, polys, labels = [], names = {}, mats = [];
export const CLASS_STYLE = {
  SUB: ['#ff5a4f', 'Subduction zone', 'One plate dives under another. Deep trenches, strong earthquakes, volcanic arcs.'],
  OCB: ['#ff9a4a', 'Oceanic convergent', 'Ocean plates pushing together without a clear subduction zone.'],
  CCB: ['#ffc861', 'Continental collision', 'Continents push together and fold up mountains, like the Himalaya.'],
  OSR: ['#4fe0c2', 'Spreading ridge', 'Plates pull apart under the ocean and new crust forms, like the Mid-Atlantic Ridge.'],
  CRB: ['#7fe36b', 'Continental rift', 'A continent being pulled apart, like the East African Rift.'],
  OTF: ['#b48cff', 'Oceanic transform', 'Plates slide past each other along an ocean fracture.'],
  CTF: ['#e58cff', 'Continental transform', 'Plates slide past each other on land, like the San Andreas Fault.'],
};
const BIG = ['PA', 'NA', 'SA', 'AF', 'EU', 'AU', 'IN', 'AN', 'NZ', 'CO', 'PS', 'AR', 'CA', 'SC', 'JF', 'OK', 'SU', 'AM', 'YA', 'SO', 'ON', 'BU', 'TO', 'KE', 'FT', 'NB', 'BS', 'MA', 'RI', 'CL'];
export default {
  id: 'plates', title: 'Tectonic plate boundaries', category: 'geology', dataMode: 'observed',
  modeNote: 'A compiled scientific dataset: boundaries mapped from bathymetry, topography and earthquakes; the velocities are model values from the same paper.',
  source: { name: 'Bird, P. (2003) An updated digital model of plate boundaries. G³ 4(3):1027 (PB2002); GeoJSON by Hugo Ahlenius, Nordpil', url: 'https://github.com/fraxen/tectonicplates', date: '2003 (data); conversion 2014' },
  attribution: 'Plate boundaries: Peter Bird (2003), PB2002, doi:10.1029/2001GC000252; conversion by Hugo Ahlenius, Nordpil (github.com/fraxen/tectonicplates). Open Data Commons Attribution License (ODC-BY 1.0).',
  license: 'ODC-BY 1.0',
  quality: { low: { labels: 12 }, medium: { labels: 20 }, high: { labels: 30 } },
  async init(c) {
    core = c; D = await loadJSON('../data/plates.json', import.meta.url);
    lines = withBBox(D.boundaries.map((b) => ({ flat: b[5], ref: b })));
    polys = D.plates.map(([code, name, rings]) => ({ rings, ref: code })); for (const [code, name] of D.plates) names[code] = name;
    const colorOf = (L) => CLASS_STYLE[D.classOrder[L.ref[1]]][0];
    group = new THREE.Group(); mats = [ribbonMaterial({ px: 2.4, opacity: 0.95 }), ribbonMaterial({ px: 6, opacity: 0.22 })];
    const ls = new THREE.Mesh(ribbonGeometry(lines, { r: 1.0025, colorOf }), mats[0]); ls.renderOrder = 5; group.add(ls);
    const glow = new THREE.Mesh(ls.geometry, mats[1]); ls.frustumCulled = glow.frustumCulled = false;
    glow.renderOrder = 4; group.add(glow); group.visible = false; core.earth.add(group);
    // plate-name labels at each plate's mean direction (big plates first)
    const n = { low: 12, medium: 20, high: 30 }[core.quality] || 20;
    for (const code of BIG.slice(0, n)) {
      const P = D.plates.find((p) => p[0] === code); if (!P) continue; let x = 0, y = 0, z = 0, k = 0;
      for (const r of P[2]) for (let i = 0; i < r.length; i += 2) { const v = latLonToXYZ(r[i], r[i + 1]); x += v[0]; y += v[1]; z += v[2]; k++; }
      let ll = xyzToLatLon(x / k, y / k, z / k); if (code === 'AN') ll = { lat: -80, lon: 30 }; if (code === 'PA') ll = { lat: -10, lon: -140 }; if (code === 'NA') ll = { lat: 48, lon: -100 }; if (code === 'EU') ll = { lat: 55, lon: 60 };
      if (polygonAt(ll.lat, ll.lon, polys) !== code) continue;
      const l = core.addLabel(ll.lat, ll.lon, P[1] + ' Plate', { cls: 'ea-label--plate', maxD: code.length && BIG.indexOf(code) < 10 ? 99 : 3.2 }); l.visible = false; labels.push(l);
    }
  },
  enable() { group.visible = true; for (const l of labels) l.visible = true; },
  disable() { group.visible = false; for (const l of labels) l.visible = false; },
  update() { if (group.visible) for (const m of mats) setRibbonWidth(core, m); return false; },
  onPick(hit) {
    const tolKm = Math.max(25, hit.kmPerPx * 14);
    const near = nearestOnLines(hit.lat, hit.lon, lines, tolKm), plate = polygonAt(hit.lat, hit.lon, polys);
    const context = plate ? [['Tectonic plate', `${names[plate]} (${plate})`]] : [];
    if (!near.ref) return { score: Infinity, context };
    const [pair, ci, vMean, vMin, vMax] = near.ref, cls = D.classOrder[ci], st = CLASS_STYLE[cls];
    const [a, b] = pair.split(/[-\/\\]/);
    return {
      score: near.km / hit.kmPerPx, title: st[1] + ' boundary', subtitle: `${names[a] || a} and ${names[b] || b} plates`, color: st[0],
      rows: [['Boundary type', `${D.classes[cls]} (${cls})`], ['Plates', `${names[a] || a} (${a}) · ${names[b] || b} (${b})`], ['Relative speed', `${vMean} mm/yr (model; range ${vMin}–${vMax})`], ['What happens here', st[2]], ['That speed means', `about ${(vMean / 10).toFixed(1)} cm a year, ${vMean < 15 ? 'slower than' : vMean <= 60 ? 'about as fast as' : 'faster than'} fingernails grow (3–4 cm a year)`]],
      context,
    };
  },
  legend() { return Object.entries(CLASS_STYLE).map(([k, [c, label]]) => ({ color: c, label })); },
  dispose() { core.earth.remove(group); group.children[0].geometry.dispose(); for (const m of mats) m.dispose(); for (const l of labels) l.remove(); labels = []; },
};
