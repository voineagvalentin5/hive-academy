// Latitude/longitude graticule every 15°, plus the equator, tropics and polar circles (from Earth's axial tilt).
import * as THREE from 'three';
import { polylineGeometry } from '../core/draw.js';
let core, group, labels = [];
const TILT = 23.44;
const parallel = (lat) => { const f = []; for (let lon = -180; lon <= 180; lon += 2) f.push(lat, lon); return f; };
const meridian = (lon) => { const f = []; for (let lat = -90; lat <= 90; lat += 2) f.push(lat, lon); return f; };
export default {
  id: 'grid', title: 'Latitude & longitude grid', category: 'reference', dataMode: 'analytical',
  modeNote: 'Computed lines. The tropics and polar circles follow from Earth’s 23.44° axial tilt.',
  source: { name: 'Geographic coordinates (WGS 84 sphere approximation); axial tilt 23.44°', date: 'computed' },
  attribution: 'Grid: computed by Codex Hive Labs.', license: '© Codex Hive Labs',
  quality: { low: {}, medium: {}, high: {} },
  init(c) {
    core = c; group = new THREE.Group();
    const minor = []; for (let la = -75; la <= 75; la += 15) if (la) minor.push(parallel(la)); for (let lo = -165; lo <= 180; lo += 15) if (lo) minor.push(meridian(lo));
    const m = (color, op) => new THREE.LineBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, toneMapped: false });
    group.add(new THREE.LineSegments(polylineGeometry(minor, { r: 1.0015 }), m(0xffffff, 0.16)));
    group.add(new THREE.LineSegments(polylineGeometry([parallel(0), meridian(0)], { r: 1.0016 }), m(0xffe08a, 0.6)));
    group.add(new THREE.LineSegments(polylineGeometry([parallel(TILT), parallel(-TILT), parallel(90 - TILT), parallel(-(90 - TILT))], { r: 1.0016 }), m(0x9fd8ff, 0.5)));
    group.traverse((o) => { o.renderOrder = 2; }); group.visible = false; core.earth.add(group);
    for (const [lat, t] of [[0, 'Equator'], [TILT, 'Tropic of Cancer'], [-TILT, 'Tropic of Capricorn'], [90 - TILT, 'Arctic Circle'], [-(90 - TILT), 'Antarctic Circle']]) for (const lon of [-150, -30, 90]) { const l = core.addLabel(lat, lon, t, { cls: 'ea-label--grid', r: 1.003 }); l.visible = false; labels.push(l); }
  },
  enable() { group.visible = true; for (const l of labels) l.visible = true; },
  disable() { group.visible = false; for (const l of labels) l.visible = false; },
  update() { return false; },
  onPick(hit) { const a = Math.abs(hit.lat); const zone = a < TILT ? 'Tropics (the Sun can be straight overhead)' : a < 90 - TILT ? 'Mid-latitudes (temperate)' : 'Polar region (24-hour day or night happens)'; return { score: Infinity, context: [['Climate zone (by latitude)', zone]] }; },
  dispose() { core.earth.remove(group); group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); for (const l of labels) l.remove(); labels = []; },
};
