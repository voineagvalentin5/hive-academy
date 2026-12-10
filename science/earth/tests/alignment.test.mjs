// node science/earth/tests/alignment.test.mjs
// Data-alignment checks: bundled observed earthquakes must land on the right PB2002 plate boundaries/plates.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nearestOnLines, withBBox, polygonAt } from '../core/geo-index.js';
const J = (f) => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url)));
const P = J('plates.json'), Q = J('earthquakes.json'), V = J('volcanoes.json'), W = J('water.json');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const lines = withBBox(P.boundaries.map((b) => ({ flat: b[5], ref: b })));
const polys = P.plates.map(([code, name, rings]) => ({ rings, ref: code }));
const byId = (id) => Q.events.find((e) => e[8] === id);
// [USGS id, expected plate pair (unordered), expected class, label]
const KNOWN = [
  ['official20110311054624120_30', ['PA', 'OK'], 'SUB', '2011 M9.1 Tohoku, Japan'],
  ['official20100227063411530_30', ['NZ', 'SA'], 'SUB', '2010 M8.8 Maule, Chile'],
  ['official20041226005853450_30', ['IN', 'BU'], 'SUB', '2004 M9.1 Sumatra-Andaman'],
  ['us20002926', ['IN', 'EU'], 'CCB', '2015 M7.8 Gorkha, Nepal'],
];
for (const [id, pair, cls, label] of KNOWN) {
  const e = byId(id); ok(e, label + ' present in snapshot ' + id);
  const hit = nearestOnLines(e[0], e[1], lines, 400);
  ok(hit.ref, `${label}: a PB2002 boundary within 400 km (nearest ${hit.km.toFixed(0)} km)`);
  // megathrust epicentres sit 100-200 km landward of the trench line, so test the matching boundary, not just the nearest one
  const match = nearestOnLines(e[0], e[1], lines.filter((l) => P.classOrder[l.ref[1]] === cls && pair.every((p) => l.ref[0].split(/[-\/\\]/).includes(p))), 250);
  ok(match.ref, `${label}: a ${cls} boundary joining ${pair.join('+')} within 250 km (got ${match.km.toFixed(0)} km)`);
  console.log(`  ${label}: ${match.km.toFixed(0)} km from ${match.ref[0]} (${P.classes[cls]}); nearest boundary overall ${hit.ref[0]} at ${hit.km.toFixed(0)} km`);
}
// interior points sit in the right plate polygon
const INTERIOR = [[39.0, -98.0, 'NA', 'Kansas'], [-25.0, 134.0, 'AU', 'central Australia'], [0.0, 20.0, 'AF', 'Congo basin'], [-20, -130, 'PA', 'South Pacific'], [-80, 0, 'AN', 'Antarctica'], [-10, -55, 'SA', 'Brazil'], [52, 10, 'EU', 'Germany']];
for (const [la, lo, code, label] of INTERIOR) { const got = polygonAt(la, lo, polys); ok(got === code, `${label} in plate ${code} (got ${got})`); }
// population statistic: shallow significant quakes cluster on boundaries
let near = 0, shallow = 0;
for (const e of Q.events) { if (e[2] > 70 || e[3] < 6.5) continue; shallow++; if (nearestOnLines(e[0], e[1], lines, 300).ref) near++; }
const frac = near / shallow; ok(frac > 0.85, `share of shallow M6.5+ quakes within 300 km of a boundary: ${(frac * 100).toFixed(1)}%`);
console.log(`  ${near}/${shallow} shallow M6.5+ quakes (${(frac * 100).toFixed(1)}%) lie within 300 km of a PB2002 boundary`);
// volcano + water sanity
const vol = (name) => V.volcanoes.find((v) => v[3] === name);
for (const [name, la, lo] of [['Fujisan', 35.36, 138.73], ['Kilauea', 19.42, -155.29], ['Etna', 37.75, 14.99]]) { const v = vol(name); ok(v && Math.abs(v[0] - la) < 0.2 && Math.abs(v[1] - lo) < 0.2, `volcano ${name} at ${la},${lo}`); }
const river = (name) => W.rivers.filter((r) => r[0] === name);
ok(river('Amazonas').length && river('Nile').length && river('Mississippi').length, 'major rivers present');
const nile = river('Nile').flatMap((r) => r[3]); const nlat = nile.filter((_, i) => i % 2 === 0);
ok(Math.max(...nlat) > 30 && Math.min(...nlat) < 16, 'Nile runs from Sudan to the Mediterranean');
ok(Q.snapshot === '2026-12-09' && Q.events.length > 3000, 'earthquake snapshot dated and populated');
console.log(`alignment: ${n} assertions passed`);
