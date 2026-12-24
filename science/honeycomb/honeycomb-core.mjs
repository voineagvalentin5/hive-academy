// Honeycomb Exploration Module — domain model.
// No DOM, no Three.js, no network. Geometry, packing math and the teaching
// simulation live here so the page and the tests share one source.

export const FACTS = Object.freeze({
  species: 'Apis mellifera',
  cellLengthMm: 12.5,
  cellLengthNote: 'Typical worker-cell depth used in this classroom model. Published worker cells are often about 10–12 mm; drone cells are deeper. Treat 12.5 mm as a representative teaching value, not a measurement of one comb.',
  wallThicknessMm: 0.07,
  wallThicknessNote: 'A commonly cited worker-cell wall thickness, about 0.07 mm. Real walls vary with age, caste and whether the comb is newly drawn or reused.',
  tiltMinDeg: 9,
  tiltMaxDeg: 14,
  tiltNote: 'Honey cells slope upward toward the opening, commonly reported around 9°–14°, so stored honey is less likely to run out. The exact angle varies.',
  junctionDeg: 120,
  maraldiDeg: 109 + 28 / 60,
  maraldiLabel: "109° 28'",
  waxSoftenMinC: 33,
  waxSoftenMaxC: 35,
  waxMeltC: 62,
  waxEnergyHoneyG: 8.4,
  waxEnergyNote: 'A widely repeated beekeeping figure: bees spend on the order of 8.4 g of honey to secrete 1 g of wax. The true cost depends on colony conditions and is not a universal constant.',
  workerWidthMm: 5.3
});

export const MARALDI_RAD = Math.acos(-1 / 3);

export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export function regularPolygonPerimeter(n, area = 1) {
  if (!Number.isInteger(n) || n < 3) throw RangeError('Need a regular polygon');
  if (!(area > 0) || !Number.isFinite(area)) throw RangeError('Area must be positive');
  const side = Math.sqrt((4 * area * Math.tan(Math.PI / n)) / n);
  return n * side;
}

export function packingComparison(area = 1) {
  const hex = regularPolygonPerimeter(6, area);
  const square = regularPolygonPerimeter(4, area);
  const triangle = regularPolygonPerimeter(3, area);
  const circle = 2 * Math.sqrt(Math.PI * area);
  const row = (id, name, perimeter, extras) => ({
    id,
    name,
    perimeter,
    perimeterToHex: perimeter / hex,
    extraPerimeterPct: (perimeter / hex - 1) * 100,
    isoperimetric: (perimeter * perimeter) / area,
    ...extras
  });
  return {
    area,
    circle,
    hexagon: row('hexagon', 'Regular hexagon', hex, {
      jointsDeg: 120,
      efficiencyPct: 100,
      note: 'Among tilings of the plane by equal-area cells, Hales proved the regular hexagonal honeycomb has the least perimeter.'
    }),
    square: row('square', 'Square / cube', square, {
      jointsDeg: 90,
      note: 'Equal-area squares need more wall than hexagons. Right-angle joints are weaker in shear than 120° triple junctions.'
    }),
    triangle: row('triangle', 'Equilateral triangle', triangle, {
      jointsDeg: 60,
      note: 'Equal-area equilateral triangles need still more wall and leave a less compact cell for the same enclosed area.'
    })
  };
}

export function waxPlasticity(tempC) {
  if (!Number.isFinite(tempC)) throw RangeError('Temperature must be finite');
  if (tempC < 30) return 0.08;
  if (tempC >= FACTS.waxMeltC) return 1;
  if (tempC < FACTS.waxSoftenMinC) return 0.18 + 0.22 * (tempC - 30) / 3;
  if (tempC <= FACTS.waxSoftenMaxC) return 0.72 + 0.22 * (tempC - FACTS.waxSoftenMinC) / 2;
  return clamp(0.94 + 0.06 * (tempC - FACTS.waxSoftenMaxC) / (FACTS.waxMeltC - FACTS.waxSoftenMaxC), 0, 1);
}

export function leakageRisk(tiltDeg) {
  if (!Number.isFinite(tiltDeg)) throw RangeError('Tilt must be finite');
  if (tiltDeg >= FACTS.tiltMinDeg) return clamp((FACTS.tiltMaxDeg + 4 - tiltDeg) / 12, 0.04, 0.35);
  if (tiltDeg <= 0) return 0.92;
  return clamp(0.92 - 0.7 * (tiltDeg / FACTS.tiltMinDeg), 0.22, 0.92);
}

export function hexAxialToPixel(q, r, size) {
  return {
    x: size * Math.sqrt(3) * (q + r / 2),
    y: size * 1.5 * r
  };
}

export function hexRing(radius) {
  if (!Number.isInteger(radius) || radius < 0) throw RangeError('Ring radius must be a non-negative integer');
  if (radius === 0) return [{ q: 0, r: 0 }];
  const cells = [];
  let q = radius, r = -radius;
  const dirs = [[0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1], [1, 0]];
  for (const [dq, dr] of dirs) {
    for (let i = 0; i < radius; i++) {
      cells.push({ q, r });
      q += dq;
      r += dr;
    }
  }
  return cells;
}

export function hexCluster(rings = 2) {
  const cells = [];
  for (let k = 0; k <= rings; k++) cells.push(...hexRing(k));
  return cells;
}

export function hexVertices(cx, cy, size, rotation = Math.PI / 6) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = rotation + i * Math.PI / 3;
    pts.push([cx + size * Math.cos(a), cy + size * Math.sin(a)]);
  }
  return pts;
}

export function mixPolygons(circlePts, hexPts, t) {
  const u = clamp(t, 0, 1);
  return circlePts.map((p, i) => [
    p[0] + (hexPts[i][0] - p[0]) * u,
    p[1] + (hexPts[i][1] - p[1]) * u
  ]);
}

export function circlePoints(cx, cy, radius, n = 6, rotation = Math.PI / 6) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = rotation + i * 2 * Math.PI / n;
    pts.push([cx + radius * Math.cos(a), cy + radius * Math.sin(a)]);
  }
  return pts;
}

export function packingSites(mode, countHint, size) {
  const sites = [];
  if (mode === 'square') {
    const n = Math.ceil(Math.sqrt(countHint));
    const origin = -((n - 1) * size * 2) / 2;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      sites.push({ x: origin + x * size * 2, y: origin + y * size * 2, q: x, r: y });
    }
    return sites;
  }
  if (mode === 'triangle') {
    const n = Math.ceil(Math.sqrt(countHint));
    const h = size * Math.sqrt(3);
    for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) {
      const flip = (q + r) % 2 === 0;
      sites.push({
        x: (q - (n - 1) / 2) * size,
        y: (r - (n - 1) / 2) * h * 0.72,
        q, r, flip
      });
    }
    return sites;
  }
  return hexCluster(2).map(({ q, r }) => {
    const p = hexAxialToPixel(q, r, size);
    return { ...p, q, r };
  });
}

export function formationProgress({ tempC, thicknessMm, packing, elapsed, playing }) {
  const plastic = waxPlasticity(tempC);
  const thin = clamp(1.15 - (thicknessMm - 0.04) / 0.12, 0.55, 1.15);
  const pack = packing === 'hexagon' ? 1 : packing === 'square' ? 0.42 : 0.28;
  const drive = clamp(plastic * thin * pack, 0, 1);
  if (!playing) return drive * 0.18;
  return clamp(drive * (1 - Math.exp(-elapsed / 2.4)), 0, 1);
}

export function rhombusAngleDeg(a, b, c) {
  const ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2];
  const vx = c[0] - b[0], vy = c[1] - b[1], vz = c[2] - b[2];
  const nu = Math.hypot(ux, uy, uz), nv = Math.hypot(vx, vy, vz);
  const cos = clamp((ux * vx + uy * vy + uz * vz) / (nu * nv), -1, 1);
  return Math.acos(cos) * 180 / Math.PI;
}

export function rhombicBaseVertices(radius, drop) {
  if (!(radius > 0) || !(drop > 0)) throw RangeError('Radius and drop must be positive');
  const rim = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + i * Math.PI / 3;
    const z = i % 2 === 0 ? 0 : -drop;
    rim.push([radius * Math.cos(a), radius * Math.sin(a), z]);
  }
  const apex = [0, 0, -2 * drop];
  const faces = [0, 2, 4].map((i) => {
    const prev = (i + 5) % 6;
    const next = (i + 1) % 6;
    return [rim[prev], rim[i], rim[next], apex];
  });
  return { rim, apex, faces };
}

export function solveMaraldiDrop(radius = 1) {
  let lo = radius * 0.05, hi = radius * 1.4;
  const target = FACTS.maraldiDeg;
  for (let i = 0; i < 48; i++) {
    const mid = (lo + hi) / 2;
    const { faces } = rhombicBaseVertices(radius, mid);
    const [p0, p1, p2] = faces[0];
    const angle = rhombusAngleDeg(p0, p1, p2);
    if (angle > target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export function measuredMaraldiAngle(radius = 1) {
  const drop = solveMaraldiDrop(radius);
  const { faces } = rhombicBaseVertices(radius, drop);
  const [p0, p1, p2] = faces[0];
  return { drop, angleDeg: rhombusAngleDeg(p0, p1, p2), faces };
}

export function cellVolumeHex(radiusMm, lengthMm) {
  const area = (3 * Math.sqrt(3) / 2) * radiusMm * radiusMm;
  return area * lengthMm;
}

export function visualWallInset(thicknessMm, radius) {
  if (!(radius > 0) || !Number.isFinite(thicknessMm)) throw RangeError('Invalid wall');
  return clamp(radius * (0.045 + (thicknessMm - 0.04) * 0.55), radius * 0.04, radius * 0.16);
}

export function backToBackOffset(size) {
  if (!(size > 0)) throw RangeError('Size must be positive');
  return { x: size * Math.sqrt(3) / 2, y: size * 0.5 };
}

export function honeyFillFraction(tiltDeg) {
  return 1 - leakageRisk(tiltDeg) * 0.55;
}

export function shearStrain(packing, load, thicknessMm) {
  const force = clamp(load, 0, 1);
  const thin = clamp(0.12 / Math.max(thicknessMm, 0.04), 0.7, 2.2);
  if (packing === 'hexagon') return force * 0.035 * thin;
  if (packing === 'square') return force * 0.22 * thin;
  return force * 0.31 * thin;
}

export function morphRadius(angle, sides, radius, t) {
  const u = clamp(t, 0, 1);
  const circ = radius;
  const sector = (Math.PI * 2) / sides;
  const local = ((angle % sector) + sector) % sector - sector / 2;
  const poly = radius * Math.cos(Math.PI / sides) / Math.max(0.2, Math.cos(local));
  return circ + (poly - circ) * u;
}

export function heatShade(tempC) {
  const plastic = waxPlasticity(tempC);
  return {
    plastic,
    r: 0.55 + 0.4 * plastic,
    g: 0.28 + 0.32 * plastic,
    b: 0.08 + 0.05 * (1 - plastic)
  };
}

export const EVIDENCE = Object.freeze({
  schema: 1,
  id: 'honeycomb-exploration',
  title: 'Honeycomb Exploration Module',
  components: [
    {
      name: 'Worker-cell dimensions',
      kind: 'illustrative',
      description: 'The 3D comb uses representative Apis mellifera worker-cell figures: depth 12.5 mm, wall 0.07 mm, upward tilt 9°–14°.',
      limits: [
        'These are classroom values, not a scan of one hive.',
        'Wall thickness in the renderer is exaggerated so the wax can be seen.'
      ]
    },
    {
      name: 'Rhombic base and Maraldi angle',
      kind: 'analytical',
      description: "Each cell floor is three congruent rhombi meeting at the Maraldi angle, arccos(−1/3) ≈ 109° 28'.",
      limits: [
        'The mesh is a geometric teaching model of the trihedral base.',
        'Natural comb is less perfectly regular than the drawing.'
      ]
    },
    {
      name: 'Honeycomb packing comparison',
      kind: 'analytical',
      description: 'Equal-area perimeter comparison of equilateral triangle, square and regular hexagon, with Hales’ honeycomb theorem for the planar case.',
      limits: [
        'The comparison is the 2D equal-area perimeter, which also scales lateral wax for equal-height prisms.',
        'It is not a 3D foam-energy solver and does not model propolis or brood.'
      ]
    },
    {
      name: 'Thermal formation simulation',
      kind: 'numerical',
      description: 'Circular tubes relax toward the chosen packing as temperature, wall thickness and time change. Soft wax near 33–35°C speeds the relaxation.',
      limits: [
        'This is a teaching interpolation, not a wax rheology or surface-tension PDE.',
        'Bees also shape wax with their mandibles; heat and packing are not the only construction processes.'
      ]
    }
  ],
  sources: [
    { label: 'Hales, T. C. (2001). The Honeycomb Conjecture. Discrete & Computational Geometry.', url: 'https://doi.org/10.1007/s004540010071' },
    { label: 'Wikipedia: Honeycomb (geometry and bee comb overview)', url: 'https://en.wikipedia.org/wiki/Honeycomb' },
    { label: 'Wikipedia: Rhombic dodecahedron and the Maraldi angle', url: 'https://en.wikipedia.org/wiki/Rhombic_dodecahedron' },
    { label: 'OpenStax Biology 2e, animal form and function context', url: 'https://openstax.org/details/books/biology-2e' }
  ]
});
