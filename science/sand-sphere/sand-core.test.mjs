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
  presetById,
  buildPotentialGrid,
  makeCloud,
  stepGrains,
  stepRadialShell,
  shellCoverage,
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
  '10,2': 16.977550,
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

const cubeHz = modeFrequency(6, 2);
const dodecaHz = modeFrequency(10, 2);
const squareFrameHz = modeFrequency(4, 2);
const cubeFirstHz = modeFrequency(4, 1);
const roundCellHz = modeFrequency(6, 2);
const shellHz = modeFrequency(0, 1);
assert.ok(Math.abs(cubeHz - frequencyHz(roots['6,2'])) < 0.05);
assert.ok(Math.abs(dodecaHz - frequencyHz(roots['10,2'])) < 0.05);
assert.ok(cubeHz > 3000 && cubeHz < 3100);
assert.ok(dodecaHz > 4150 && dodecaHz < 4280);
assert.ok(Math.abs(presetFrequency('cube') - cubeHz) < 1e-9);
assert.ok(Math.abs(presetFrequency('dodeca') - dodecaHz) < 1e-9);
assert.ok(Math.abs(roundCellHz - cubeHz) < 1e-9, 'the degree-6 icosahedral pattern shares the cube pitch');
assert.ok(squareFrameHz > 2400 && squareFrameHz < 2480, 'the lowest cubic family stays a real cavity tone');
assert.ok(cubeFirstHz > 1350 && cubeFirstHz < 1450, 'the first cubic order stays a real cavity tone');
assert.equal(presetById('cube').l, 6);
assert.equal(presetById('cube').n, 2);
assert.equal(presetById('dodeca').l, 10);
assert.equal(presetById('dodeca').n, 2);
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

// Degree-6 cubic harmonic: a face axis and a corner share one sign, an edge midpoint the other.
const face = harmonicPolynomial('cube', 1, 0, 0);
const edge = harmonicPolynomial('cube', Math.SQRT1_2, Math.SQRT1_2, 0);
const corner = harmonicPolynomial('cube', 1 / Math.sqrt(3), 1 / Math.sqrt(3), 1 / Math.sqrt(3));
assert.ok(face > 0);
assert.ok(corner > 0);
assert.ok(edge < 0);

// Degree-10 icosahedral harmonic peaks on icosahedron vertices, and its
// Laplacian stays near zero so the pattern is a real cavity harmonic.
const icoVertex = [0, 1 / Math.hypot(1, (1 + Math.sqrt(5)) / 2), ((1 + Math.sqrt(5)) / 2) / Math.hypot(1, (1 + Math.sqrt(5)) / 2)];
const ico = harmonicPolynomial('dodeca', ...icoVertex);
const axis = harmonicPolynomial('dodeca', 0, 0, 1);
assert.ok(Math.abs(ico) > Math.abs(axis));
function dodecaLaplacian(x, y, z) {
  const e = 1e-3;
  const f = (a, b, c) => harmonicPolynomial('dodeca', a, b, c);
  return (f(x + e, y, z) + f(x - e, y, z) + f(x, y + e, z) + f(x, y - e, z) + f(x, y, z + e) + f(x, y, z - e) - 6 * f(x, y, z)) / (e * e);
}
assert.ok(Math.abs(dodecaLaplacian(0.2, 0.3, 0.4)) < 2e-5, 'dodecahedral polynomial must be harmonic');
assert.ok(Math.abs(dodecaLaplacian(-0.4, 0.5, -0.3)) < 2e-5, 'dodecahedral polynomial must be harmonic');

// Pressure vanishes in the sense of the wall slope, not necessarily p=0.
const kR = rigidSphereRoot(6, 2);
const pWall = patternPressure('cube', 6, 2, 0, 0, 1);
const pIn = patternPressure('cube', 6, 2, 0, 0, 0.7);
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
  l: 6,
  n: 2
}, { size: 32 });
// cube drive uses the second radial order of the l=6 family
assert.equal(grid.n, 32);
assert.ok(grid.peak > 0);
assert.ok(grid.modes.some((m) => m.l === 6 && m.n === 2));

function meanAbsPressure(pos, fieldGrid) {
  const n = pos.length / 3;
  let s = 0;
  for (let i = 0; i < n; i++) s += Math.abs(sampleGrid(fieldGrid, fieldGrid.pressure, pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]));
  return s / n;
}

const cloud = makeCloud(400, 7);
assert.equal(cloud.length, 1200);
let maxAbs = 0, maxR = 0, cornerish = 0, sumR = 0;
for (let i = 0; i < 400; i++) {
  const x = cloud[i * 3], y = cloud[i * 3 + 1], z = cloud[i * 3 + 2];
  const r = Math.hypot(x, y, z);
  maxAbs = Math.max(maxAbs, Math.abs(x), Math.abs(y), Math.abs(z));
  maxR = Math.max(maxR, r);
  sumR += r;
  if (Math.abs(x) > 0.62 && Math.abs(y) > 0.62 && Math.abs(z) > 0.62) cornerish++;
}
assert.ok(maxR < 0.94, 'cloud stays inside the glass');
assert.ok(maxR > 0.86, 'cloud reaches the outer part of the sphere');
assert.ok(sumR / 400 > 0.55 && sumR / 400 < 0.78, 'cloud fills the ball instead of a shell or a point');
assert.ok(cornerish < 8, 'cloud is round, not a square block with filled corners');
const kept = makeCloud(300, 4);
const beforeMean = meanRadius(kept);
stepGrains(kept, null, -0.02, { drive: 0, noise: 0.02, seed: 2, time: 0 });
assert.ok(Math.abs(meanRadius(kept) - beforeMean) < 1e-6, 'a negative time step must leave the round cloud unchanged');
let keptCorner = 0;
for (let i = 0; i < 300; i++) {
  if (Math.abs(kept[i * 3]) > 0.7 && Math.abs(kept[i * 3 + 1]) > 0.7) keptCorner++;
}
assert.ok(keptCorner < 6, 'a negative time step must not rebuild the cloud as a square');
assert.ok(maxAbs < 0.94);
const p0 = meanAbsPressure(cloud, grid);
for (let t = 0; t < 50; t++) {
  stepGrains(cloud, grid, 0.06, { drive: 1, noise: 0.002, seed: 3, time: t * 0.06, mobility: 0.45 });
}
const p1 = meanAbsPressure(cloud, grid);
assert.ok(p1 < p0 * 0.72, `cube drive should move grains toward quieter pressure, ${p0} -> ${p1}`);
assert.ok(cloudSpread(cloud) > 0.25, 'the gathered cube should still fill a visible volume');
const settledCube = makeCloud(500, 11);
for (let t = 0; t < 140; t++) {
  stepGrains(settledCube, grid, 0.05, { drive: 1, noise: 0.002, seed: 5, time: t * 0.05, mobility: 1.6 });
}
let shell = 0, radiusSum = 0;
for (let i = 0; i < 500; i++) {
  const r = Math.hypot(settledCube[i * 3], settledCube[i * 3 + 1], settledCube[i * 3 + 2]);
  radiusSum += r;
  if (r > 0.74 && r < 0.92) shell++;
}
assert.ok(shell > 180, `cube grains should gather on the nodal shell, only ${shell}`);
assert.ok(radiusSum / 500 > 0.55, 'the cubic pattern should still fill a visible volume');

function cubicNodeScore(pos) {
  const n = pos.length / 3;
  let h = 0, ratio = 0, used = 0, planar = 0;
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const r = Math.hypot(x, y, z);
    if (r < 0.2) continue;
    h += Math.abs(harmonicPolynomial('cube', x / r, y / r, z / r));
    const rad = Math.hypot(x, y);
    if (rad > 0.15) {
      ratio += Math.max(Math.abs(x), Math.abs(y)) / rad;
      planar++;
    }
    used++;
  }
  return { meanH: h / Math.max(1, used), meanRatio: ratio / Math.max(1, planar), used };
}

const cubeCage = cubicNodeScore(settledCube);
assert.ok(cubeCage.used > 300, 'enough grains to judge the cube');
assert.ok(cubeCage.meanH < 0.012, `settled cube grains should sit on the cubic nodes, mean |H| ${cubeCage.meanH}`);

// Face-on, the cubic nodes should outline rounded square faces, not fill a disk
// and not collapse to one outer square frame.
let faceBand = 0, faceCore = 0, outerOnly = 0;
for (let i = 0; i < 500; i++) {
  const x = settledCube[i * 3], y = settledCube[i * 3 + 1], z = settledCube[i * 3 + 2];
  const r = Math.hypot(x, y, z);
  if (r < 0.62 || Math.abs(z) < 0.2) continue;
  const ax = Math.abs(x), ay = Math.abs(y);
  if (ax < 0.34 && ay > 0.18 && ay < 0.62) faceBand++;
  if (ax < 0.16 && ay < 0.16) faceCore++;
  if (Math.max(ax, ay) > 0.7) outerOnly++;
}
assert.ok(faceBand > faceCore, `face-on cube sand should outline the square faces, band ${faceBand} core ${faceCore}`);
assert.ok(faceBand > 12, `enough face-edge grains to read a cube, only ${faceBand}`);
assert.ok(outerOnly < faceBand * 3, 'the cube should not be only an outer square frame');

const dodecaGrid = buildPotentialGrid({
  freqHz: dodecaHz,
  drive: 1,
  pattern: 'dodeca',
  l: 10,
  n: 2
}, { size: 36 });
assert.ok(dodecaGrid.modes.some((m) => m.l === 10 && m.n === 2), 'the dodecahedron drive must include the l = 10 mode');
const settledDodeca = makeCloud(700, 13);
for (let t = 0; t < 160; t++) {
  stepGrains(settledDodeca, dodecaGrid, 0.05, { drive: 1, noise: 0.002, seed: 8, time: t * 0.05, mobility: 1.6 });
}
let dodecaShell = 0, dodecaNode = 0, dodecaUsed = 0;
for (let i = 0; i < 700; i++) {
  const x = settledDodeca[i * 3], y = settledDodeca[i * 3 + 1], z = settledDodeca[i * 3 + 2];
  const r = Math.hypot(x, y, z);
  if (r > 0.78 && r < 0.95) dodecaShell++;
  if (r < 0.25) continue;
  dodecaUsed++;
  if (Math.abs(harmonicPolynomial('dodeca', x / r, y / r, z / r)) < 0.004) dodecaNode++;
}
assert.ok(dodecaShell > 280, `dodecahedron grains should gather on the nodal shell, only ${dodecaShell}`);
assert.ok(dodecaNode > dodecaUsed * 0.45, `dodecahedron grains should sit on the icosahedral nodes, ${dodecaNode} of ${dodecaUsed}`);

const firstGrid = buildPotentialGrid({
  freqHz: cubeFirstHz,
  drive: 1,
  pattern: 'cube',
  l: 4,
  n: 1
}, { size: 28 });
assert.ok(firstGrid.peak > 0);

const fallen = makeCloud(200, 9);
for (let t = 0; t < 30; t++) {
  stepGrains(fallen, null, 0.08, { drive: 0, gravity: 1.6, noise: 0.002, seed: 4, time: t * 0.08 });
}
assert.ok(meanRadius(fallen) > 0);
let meanY = 0;
for (let i = 0; i < 200; i++) meanY += fallen[i * 3 + 1];
meanY /= 200;
assert.ok(meanY < -0.2, 'gravity should drop sand toward the bottom');

function settlePattern(id, count, seed) {
  const preset = presetById(id);
  const pos = makeCloud(count, seed);
  if (preset.kind === 'cloud') return pos;
  if (preset.kind === 'radial') {
    for (let t = 0; t < 70; t++) stepRadialShell(pos, 0.08, { drive: 1, wander: 0.22, seed: 19, time: t * 0.05 });
    return pos;
  }
  const field = buildPotentialGrid({
    freqHz: presetFrequency(id),
    drive: 1,
    pattern: preset.kind,
    l: preset.l,
    n: preset.n
  }, { size: 32 });
  for (let t = 0; t < 90; t++) stepGrains(pos, field, 0.06, { drive: 1, noise: 0.0024, seed: 19, time: t * 0.05, mobility: 1.7 });
  return pos;
}

const shapeIds = PRESETS.filter((preset) => preset.kind !== 'cloud').map((preset) => preset.id);
for (const from of shapeIds) {
  const grains = settlePattern(from, 700, 21);
  for (let t = 0; t < 80; t++) stepRadialShell(grains, 0.08, { drive: 1, wander: 0.22, seed: 19, time: 8 + t * 0.05 });
  const cover = shellCoverage(grains);
  assert.ok(cover.onShell > 0.92, `sphere after ${from} should be a shell, on-shell ${cover.onShell}`);
  assert.ok(cover.even, `sphere after ${from} should cover the shell evenly, sectors ${cover.minSector}-${cover.maxSector}`);
  assert.ok(Math.abs(cover.meanRadius - 0.70) < 0.04, `sphere after ${from} mean radius ${cover.meanRadius}`);
}

const fromShell = settlePattern('shell', 700, 8);
const cubeAgain = buildPotentialGrid({ freqHz: cubeHz, drive: 1, pattern: 'cube', l: 6, n: 2 }, { size: 32 });
for (let t = 0; t < 120; t++) stepGrains(fromShell, cubeAgain, 0.05, { drive: 1, noise: 0.0024, seed: 5, time: t * 0.05, mobility: 1.6 });
let cubeAgainShell = 0;
for (let i = 0; i < 700; i++) {
  const r = Math.hypot(fromShell[i * 3], fromShell[i * 3 + 1], fromShell[i * 3 + 2]);
  if (r > 0.74 && r < 0.92) cubeAgainShell++;
}
assert.ok(cubeAgainShell > 240, `cube after the sphere should gather again, only ${cubeAgainShell}`);

assert.equal(FACTS.radiusM, 0.22);
assert.equal(FACTS.soundSpeedMps, 343);
assert.ok(FACTS.timeNote.includes('sped up'));

console.log('sand-core tests passed');
console.log(table.map((r) => `${r.name} ${r.freqHz.toFixed(2)} Hz ${r.note}`).join('\n'));
