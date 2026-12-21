import assert from 'node:assert/strict';
import {
  FACTS,
  packingComparison,
  regularPolygonPerimeter,
  waxPlasticity,
  leakageRisk,
  hexCluster,
  hexAxialToPixel,
  formationProgress,
  measuredMaraldiAngle,
  mixPolygons,
  circlePoints,
  hexVertices,
  packingSites,
  solveMaraldiDrop,
  rhombicBaseVertices
} from './honeycomb-core.mjs';

const pack = packingComparison(1);
assert.ok(Math.abs(pack.hexagon.perimeter - 3.7224194364083987) < 1e-12);
assert.ok(pack.triangle.perimeter > pack.square.perimeter);
assert.ok(pack.square.perimeter > pack.hexagon.perimeter);
assert.ok(pack.hexagon.perimeter > pack.circle);
assert.ok(Math.abs(pack.square.extraPerimeterPct - 7.456993182354177) < 1e-9);
assert.ok(Math.abs(pack.triangle.extraPerimeterPct - 22.474487139158896) < 1e-9);
assert.equal(pack.hexagon.efficiencyPct, 100);
assert.ok(Math.abs(regularPolygonPerimeter(4, 1) - 4) < 1e-12);

assert.ok(waxPlasticity(35) > waxPlasticity(33));
assert.ok(waxPlasticity(33) > waxPlasticity(30));
assert.ok(waxPlasticity(38) > waxPlasticity(35));
assert.ok(leakageRisk(0) > leakageRisk(12));
assert.ok(leakageRisk(12) < 0.4);

assert.equal(hexCluster(0).length, 1);
assert.equal(hexCluster(1).length, 7);
assert.equal(hexCluster(2).length, 19);
const origin = hexAxialToPixel(0, 0, 10);
assert.equal(origin.x, 0);
assert.equal(origin.y, 0);

const still = formationProgress({ tempC: 34, thicknessMm: 0.07, packing: 'hexagon', elapsed: 0, playing: false });
const run = formationProgress({ tempC: 34, thicknessMm: 0.07, packing: 'hexagon', elapsed: 4, playing: true });
const cold = formationProgress({ tempC: 30, thicknessMm: 0.07, packing: 'hexagon', elapsed: 4, playing: true });
const square = formationProgress({ tempC: 34, thicknessMm: 0.07, packing: 'square', elapsed: 4, playing: true });
assert.ok(run > still);
assert.ok(run > cold);
assert.ok(run > square);

const maraldi = measuredMaraldiAngle(1);
assert.ok(Math.abs(maraldi.angleDeg - FACTS.maraldiDeg) < 1e-6);
assert.ok(solveMaraldiDrop(2) > solveMaraldiDrop(1));
const base = rhombicBaseVertices(1, maraldi.drop);
assert.equal(base.faces.length, 3);
assert.equal(base.rim.length, 6);

const mixed = mixPolygons(circlePoints(0, 0, 1), hexVertices(0, 0, 1), 1);
assert.deepEqual(mixed, hexVertices(0, 0, 1));
assert.equal(packingSites('hexagon', 19, 1).length, 19);
assert.ok(packingSites('square', 16, 1).length >= 16);
assert.ok(packingSites('triangle', 16, 1).length >= 16);

assert.equal(FACTS.junctionDeg, 120);
assert.equal(FACTS.wallThicknessMm, 0.07);
assert.equal(FACTS.cellLengthMm, 12.5);
assert.equal(FACTS.waxEnergyHoneyG, 8.4);

console.log('Honeycomb core checks passed');
