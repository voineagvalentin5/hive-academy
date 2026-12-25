import assert from 'node:assert/strict';
import {
  FACTS,
  sphericalBessel,
  sphericalBesselPrime,
  rigidSphereRoot,
  frequencyHz,
  modeFrequency,
  nearestNote,
  degeneracy,
  harmonicPolynomial,
  patternPressure,
  realSphericalHarmonic,
  speakerWeights,
  resonanceWeight,
  modeTable,
  presetFrequency,
  buildPotentialGrid,
  makeCloud,
  stepGrains,
  cloudSpread,
  meanRadius,
  sampleGrid,
  PRESETS
} from './sand-core.mjs';

assert.ok(Math.abs(sphericalBessel(0, 1e-12) - 1) < 1e-9);
assert.ok(Math.abs(sphericalBessel(0, Math.PI) ) < 1e-12);
assert.ok(Math.abs(sphericalBessel(1, Math.PI) - 1 / Math.PI) < 1e-9);

const j1zero = 4.493409457909064;
assert.ok(Math.abs(sphericalBessel(1, j1zero)) < 1e-8);

const roots = {
  '0,1': 4.493409,
  '1,1': 2.081576,
  '2,1': 3.342094,
  '3,1': 4.514100,
  '4,1': 5.646704,
  '4,2': 9.840446,
  '6,1': 7.851078,
  '6,2': 12.279334,
  '0,2': 7.725252
};
for (const [key, expected] of Object.entries(roots)) {
  const [l, n] = key.split(',').map(Number);
  const z = rigidSphereRoot(l, n);
  assert.ok(Math.abs(z - expected) < 2e-5, `${key} root ${z} vs ${expected}`);
  assert.ok(Math.abs(sphericalBesselPrime(l, z)) < 1e-8, `${key} wall slope`);
}

assert.equal(degeneracy(0), 1);
assert.equal(degeneracy(4), 9);
assert.equal(degeneracy(6), 13);

const cubeHz = modeFrequency(4, 2);
const dodecaHz = modeFrequency(6, 2);
const shellHz = modeFrequency(0, 1);
assert.ok(Math.abs(cubeHz - frequencyHz(roots['4,2'])) < 0.05);
assert.ok(cubeHz > 2400 && cubeHz < 2480);
assert.ok(dodecaHz > 3000 && dodecaHz < 3100);
assert.ok(shellHz > 1080 && shellHz < 1150);
const tetraHz = modeFrequency(3, 1);
const radialHz = modeFrequency(0, 1);
assert.ok(Math.abs(tetraHz - shellHz) < 12, 'radial shell and tetrahedron sit close in this sphere');
assert.ok(Math.abs(tetraHz - radialHz) < 12, 'l=0 and l=3 first modes nearly share a pitch');

const table = modeTable();
assert.equal(table.length, PRESETS.length - 1);
for (const row of table) {
  assert.ok(row.freqHz > 0);
  assert.equal(row.degeneracy, 2 * row.l + 1);
  const note = nearestNote(row.freqHz);
  assert.equal(note.name, row.note);
}

assert.equal(presetFrequency('cloud'), 0);
assert.ok(Math.abs(presetFrequency('cube') - cubeHz) < 1e-9);

// Cubic harmonic: larger on a face axis than on a corner.
const face = harmonicPolynomial('cube', 1, 0, 0);
const corner = harmonicPolynomial('cube', 1 / Math.sqrt(3), 1 / Math.sqrt(3), 1 / Math.sqrt(3));
assert.ok(face > 0);
assert.ok(corner < 0);

// Dodecahedral / icosahedral harmonic peaks on icosahedron vertices.
const ico = harmonicPolynomial('dodeca', 0, 1 / Math.hypot(1, (1 + Math.sqrt(5)) / 2), ((1 + Math.sqrt(5)) / 2) / Math.hypot(1, (1 + Math.sqrt(5)) / 2));
const axis = harmonicPolynomial('dodeca', 0, 0, 1);
assert.ok(ico > axis);

// Pressure vanishes in the sense of the wall slope, not necessarily p=0.
const kR = rigidSphereRoot(4, 1);
const pWall = patternPressure('cube', 4, 1, 0, 0, 1);
const pIn = patternPressure('cube', 4, 1, 0, 0, 0.7);
assert.ok(Number.isFinite(pWall) && Number.isFinite(pIn));

const y00 = realSphericalHarmonic(0, 0, 0.3, 0.4);
assert.ok(Math.abs(y00 - 0.5 / Math.sqrt(Math.PI)) < 1e-12);
const y10 = realSphericalHarmonic(1, 0, 0, 0);
assert.ok(y10 > 0);

const wA = speakerWeights(4, { x: 0, y: 0, z: 1 });
const wB = speakerWeights(4, { x: 1, y: 0.2, z: 0.1 });
assert.equal(wA.length, 9);
assert.ok(Math.abs(Math.hypot(...wA) - 1) < 1e-9);
const same = wA.every((v, i) => Math.abs(v - wB[i]) < 1e-6);
assert.equal(same, false, 'two speaker directions excite different l=4 mixtures');

assert.ok(resonanceWeight(cubeHz, cubeHz) > 0.99);
assert.ok(resonanceWeight(cubeHz * 1.08, cubeHz) < 0.2);

const grid = buildPotentialGrid({
  freqHz: cubeHz,
  drive: 1,
  pattern: 'cube',
  l: 4,
  n: 2
}, { size: 28 });
// cube drive uses the second radial order of the l=4 family
assert.equal(grid.n, 28);
assert.ok(grid.peak > 0);
assert.ok(grid.modes.some((m) => m.l === 4 && m.n === 2));

function meanAbsPressure(pos, fieldGrid) {
  const n = pos.length / 3;
  let s = 0;
  for (let i = 0; i < n; i++) s += Math.abs(sampleGrid(fieldGrid, fieldGrid.pressure, pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]));
  return s / n;
}

const cloud = makeCloud(400, 7);
assert.equal(cloud.length, 1200);
const p0 = meanAbsPressure(cloud, grid);
for (let t = 0; t < 50; t++) {
  stepGrains(cloud, grid, 0.06, { drive: 1, noise: 0.002, seed: 3, time: t * 0.06, mobility: 0.45 });
}
const p1 = meanAbsPressure(cloud, grid);
assert.ok(p1 < p0 * 0.72, `cube drive should move grains toward quieter pressure, ${p0} -> ${p1}`);
assert.ok(cloudSpread(cloud) > 0.25, 'the gathered cube should still fill a visible volume');

const fallen = makeCloud(200, 9);
for (let t = 0; t < 30; t++) {
  stepGrains(fallen, null, 0.08, { drive: 0, gravity: 1.6, noise: 0.002, seed: 4, time: t * 0.08 });
}
assert.ok(meanRadius(fallen) > 0);
let meanY = 0;
for (let i = 0; i < 200; i++) meanY += fallen[i * 3 + 1];
meanY /= 200;
assert.ok(meanY < -0.2, 'gravity should drop sand toward the bottom');

assert.equal(FACTS.radiusM, 0.22);
assert.equal(FACTS.soundSpeedMps, 343);
assert.ok(FACTS.timeNote.includes('sped up'));

console.log('sand-core tests passed');
console.log(table.map((r) => `${r.name} ${r.freqHz.toFixed(2)} Hz ${r.note}`).join('\n'));
