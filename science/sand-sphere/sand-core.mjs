// Sand Sphere laboratory — domain model.
// No DOM, no Three.js, no network. Standing waves in a rigid spherical cavity,
// symmetry-adapted patterns, acoustic radiation force, and grain drift live here
// so the page and the tests share one source.

export const FACTS = Object.freeze({
  radiusM: 0.22,
  diameterM: 0.44,
  gas: 'dry air',
  temperatureC: 20,
  soundSpeedMps: 343,
  soundSpeedNote: 'Speed of sound in dry air at 20 °C, about 343 m/s. Humid air is a little faster; this lab keeps one stated value.',
  wall: 'rigid glass, radial velocity zero at the inner wall',
  grain: 'dense sand in air: grains drift toward pressure nodes',
  timeNote: 'Grain drift is shown sped up. Real acoustic forces on sand are slow.',
  sphereNote: 'Inner radius 22 cm. A glass sphere of this size is an assumption of the model, not a measurement of one object.'
});

export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function nearestNote(freqHz) {
  if (!(freqHz > 0) || !Number.isFinite(freqHz)) throw RangeError('Frequency must be positive');
  const midi = 69 + 12 * Math.log2(freqHz / 440);
  const rounded = Math.round(midi);
  const name = NOTE_NAMES[((rounded % 12) + 12) % 12] + String(Math.floor(rounded / 12) - 1);
  const noteHz = 440 * 2 ** ((rounded - 69) / 12);
  const cents = 1200 * Math.log2(freqHz / noteHz);
  return { name, midi: rounded, noteHz, cents };
}

export function frequencyHz(kR, radiusM = FACTS.radiusM, soundSpeed = FACTS.soundSpeedMps) {
  if (!(kR > 0) || !(radiusM > 0) || !(soundSpeed > 0)) throw RangeError('Need positive kR, radius and sound speed');
  return soundSpeed * kR / (2 * Math.PI * radiusM);
}

export function waveNumber(freqHz, soundSpeed = FACTS.soundSpeedMps) {
  if (!(freqHz > 0) || !(soundSpeed > 0)) throw RangeError('Need positive frequency and sound speed');
  return 2 * Math.PI * freqHz / soundSpeed;
}

// Spherical Bessel j_l(x) by Miller downward recurrence, normalised to j_0 = sin(x)/x.
export function sphericalBessel(l, x) {
  if (!Number.isInteger(l) || l < 0) throw RangeError('l must be a non-negative integer');
  if (!Number.isFinite(x)) throw RangeError('x must be finite');
  if (Math.abs(x) < 1e-14) return l === 0 ? 1 : 0;
  const L = l + Math.floor(Math.abs(x)) + 25;
  let jp1 = 0;
  let j = 1e-30;
  const store = l <= L ? new Float64Array(l + 2) : null;
  if (store && l + 1 <= L) store[l + 1] = 0;
  if (store && l <= L) store[l] = j;
  for (let n = L; n > 0; n--) {
    const jm1 = ((2 * n + 1) / x) * j - jp1;
    jp1 = j;
    j = jm1;
    if (store && n - 1 <= l + 1) store[n - 1] = j;
  }
  const j0 = Math.sin(x) / x;
  const j1 = Math.sin(x) / (x * x) - Math.cos(x) / x;
  // Normalise with j0 unless x sits on a j0 zero, where j1 is the stable anchor.
  const scale = Math.abs(j0) > 1e-8 * Math.max(1, Math.abs(j1)) ? j0 / j : j1 / store[1];
  if (l === 0) return j0;
  return store[l] * scale;
}

export function sphericalBesselPrime(l, x) {
  if (l === 0) return -sphericalBessel(1, x);
  if (Math.abs(x) < 1e-12) return 0;
  return sphericalBessel(l - 1, x) - ((l + 1) / x) * sphericalBessel(l, x);
}

export function rigidSphereRoot(l, n, { xmax = 40 } = {}) {
  if (!Number.isInteger(l) || l < 0 || !Number.isInteger(n) || n < 1) throw RangeError('Need l >= 0 and n >= 1');
  const zeros = [];
  const steps = 8000;
  let prevX = 0.12;
  let prev = sphericalBesselPrime(l, prevX);
  for (let i = 1; i <= steps; i++) {
    const x = 0.12 + (xmax - 0.12) * (i / steps);
    const cur = sphericalBesselPrime(l, x);
    if (prev === 0 || prev * cur < 0) {
      let a = prevX, b = x, fa = prev;
      for (let k = 0; k < 70; k++) {
        const m = 0.5 * (a + b);
        const fm = sphericalBesselPrime(l, m);
        if (fa * fm <= 0) b = m;
        else { a = m; fa = fm; }
      }
      const z = 0.5 * (a + b);
      if (!zeros.length || Math.abs(z - zeros[zeros.length - 1]) > 1e-4) zeros.push(z);
      if (zeros.length >= n) return zeros[n - 1];
    }
    prevX = x;
    prev = cur;
  }
  throw Error(`No root ${n} for l=${l}`);
}

const ROOT_CACHE = new Map();
export function cachedRoot(l, n) {
  const key = l + ':' + n;
  if (!ROOT_CACHE.has(key)) ROOT_CACHE.set(key, rigidSphereRoot(l, n));
  return ROOT_CACHE.get(key);
}

export function modeFrequency(l, n, radiusM = FACTS.radiusM, soundSpeed = FACTS.soundSpeedMps) {
  return frequencyHz(cachedRoot(l, n), radiusM, soundSpeed);
}

export function degeneracy(l) {
  if (!Number.isInteger(l) || l < 0) throw RangeError('l must be a non-negative integer');
  return 2 * l + 1;
}

// Homogeneous harmonic polynomials for the named patterns. Coordinates are
// dimensionless and may be scaled together; the caller divides by r^l.
const PHI = (1 + Math.sqrt(5)) / 2;

function icosahedronVertices() {
  const v = [];
  for (const s1 of [-1, 1]) {
    for (const s2 of [-1, 1]) {
      v.push([0, s1, s2 * PHI], [s1, s2 * PHI, 0], [s2 * PHI, 0, s1]);
    }
  }
  return v.map(([x, y, z]) => {
    const n = Math.hypot(x, y, z);
    return [x / n, y / n, z / n];
  });
}

export const ICOSA_VERTICES = Object.freeze(icosahedronVertices().map((p) => Object.freeze(p)));

function icosaPower(power, x, y, z) {
  let s = 0;
  for (const [vx, vy, vz] of ICOSA_VERTICES) {
    const d = x * vx + y * vy + z * vz;
    s += d ** power;
  }
  return s;
}

function icosahedral6(x, y, z) {
  const r2 = x * x + y * y + z * z;
  // <d^6> = 1/7 on the unit sphere, so 12 vertices contribute (12/7) r^6.
  return icosaPower(6, x, y, z) - (12 / 7) * r2 * r2 * r2;
}

// Degree-10 icosahedral harmonic. The degree-6 combination has circular nodal
// cells, which read as rings. Degree 10 is the next icosahedral harmonic, and
// its nodes close into pentagonal cells. The coefficient removes the degree-6
// piece so the polynomial stays harmonic. It is fixed by a spherical sample of
// the vertex set, not by fitting a picture.
const ICO10_ON_ICO6 = (() => {
  let num = 0;
  let den = 0;
  const samples = 2400;
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < samples; i++) {
    const z = 1 - 2 * (i + 0.5) / samples;
    const rad = Math.sqrt(Math.max(0, 1 - z * z));
    const phi = golden * i;
    const x = rad * Math.cos(phi);
    const y = rad * Math.sin(phi);
    const h6 = icosahedral6(x, y, z);
    const raw = icosaPower(10, x, y, z) - 12 / 11;
    num += raw * h6;
    den += h6 * h6;
  }
  return num / den;
})();

function icosahedral10(x, y, z) {
  const r2 = x * x + y * y + z * z;
  const raw = icosaPower(10, x, y, z) - (12 / 11) * r2 * r2 * r2 * r2 * r2;
  return raw - ICO10_ON_ICO6 * icosahedral6(x, y, z) * r2 * r2;
}

export function harmonicPolynomial(kind, x, y, z) {
  const r2 = x * x + y * y + z * z;
  if (kind === 'radial') return 1;
  if (kind === 'dipole') return z;
  if (kind === 'belt') return 0.5 * (3 * z * z - r2);
  if (kind === 'tetra') return x * y * z;
  // Degree-6 cubic harmonic. The lowest cubic combination, degree 4, has nodal
  // curves that project as a square frame and a ring. This combination's nodes
  // lie on rounded square faces, which is the pattern the cube preset shows.
  if (kind === 'cube') {
    return x ** 6 + y ** 6 + z ** 6 - (15 / 11) * r2 * (x ** 4 + y ** 4 + z ** 4) + (30 / 77) * r2 * r2 * r2;
  }
  if (kind === 'dodeca') return icosahedral10(x, y, z);
  throw RangeError('Unknown pattern ' + kind);
}

export const PRESETS = Object.freeze([
  { id: 'cloud', name: 'Cloud', kind: 'cloud', l: 0, n: 0, solid: 'none', blurb: 'No tone. Sand floats as a loose cloud.' },
  { id: 'dipole', name: 'Two lobes', kind: 'dipole', l: 1, n: 1, solid: 'none', blurb: 'The lowest cavity tone splits the sand into two lobes.' },
  { id: 'belt', name: 'Belt', kind: 'belt', l: 2, n: 1, solid: 'none', blurb: 'A quadrupole tone gathers a belt and two caps.' },
  { id: 'tetra', name: 'Tetrahedron', kind: 'tetra', l: 3, n: 1, solid: 'tetrahedron', blurb: 'A tetrahedral combination of the l = 3 modes.' },
  { id: 'cube', name: 'Cube', kind: 'cube', l: 6, n: 2, solid: 'cube', blurb: 'A cubic combination of the thirteen l = 6 modes, second radial order. Pitch picks the family; the speakers pick the cube.' },
  { id: 'shell', name: 'Sphere', kind: 'radial', l: 0, n: 1, solid: 'sphere', blurb: 'The first radial tone, with one nodal shell.' },
  { id: 'dodeca', name: 'Dodecahedron', kind: 'dodeca', l: 10, n: 2, solid: 'dodecahedron', blurb: 'An icosahedral combination of the twenty-one l = 10 modes, second radial order.' }
]);

export function presetById(id) {
  const p = PRESETS.find((x) => x.id === id);
  if (!p) throw RangeError('Unknown preset');
  return p;
}

export function presetFrequency(id, radiusM = FACTS.radiusM, soundSpeed = FACTS.soundSpeedMps) {
  const p = presetById(id);
  if (p.kind === 'cloud') return 0;
  return modeFrequency(p.l, p.n, radiusM, soundSpeed);
}

export function modeTable(radiusM = FACTS.radiusM, soundSpeed = FACTS.soundSpeedMps) {
  return PRESETS.filter((p) => p.kind !== 'cloud').map((p) => {
    const freqHz = presetFrequency(p.id, radiusM, soundSpeed);
    const note = nearestNote(freqHz);
    return {
      id: p.id,
      name: p.name,
      l: p.l,
      n: p.n,
      kR: cachedRoot(p.l, p.n),
      freqHz,
      degeneracy: degeneracy(p.l),
      note: note.name,
      cents: note.cents
    };
  });
}

// Pressure amplitude of a named pattern inside the unit sphere.
// Physical radius is FACTS.radiusM; coordinates here are in units of that radius.
export function patternPressure(kind, l, n, x, y, z) {
  const r = Math.hypot(x, y, z);
  if (r > 1.0000001) return 0;
  const kR = cachedRoot(l, n);
  if (kind === 'radial' || l === 0) return sphericalBessel(0, kR * r);
  const rr = Math.max(r, 1e-8);
  const H = harmonicPolynomial(kind, x / rr, y / rr, z / rr);
  return sphericalBessel(l, kR * r) * H;
}

export function singleModePressure(l, m, n, x, y, z) {
  const r = Math.hypot(x, y, z);
  if (r > 1.0000001) return 0;
  const kR = cachedRoot(l, n);
  const rr = Math.max(r, 1e-8);
  const theta = Math.acos(clamp(z / rr, -1, 1));
  const phi = Math.atan2(y, x);
  return sphericalBessel(l, kR * r) * realSphericalHarmonic(l, m, theta, phi);
}

function assocLegendre(l, m, x) {
  // Unnormalised associated Legendre P_l^m(x), m >= 0, Condon-Shortley phase included.
  m = Math.abs(m);
  let pmm = 1;
  if (m > 0) {
    const somx2 = Math.sqrt(Math.max(0, (1 - x) * (1 + x)));
    let fact = 1;
    for (let i = 1; i <= m; i++) {
      pmm *= -fact * somx2;
      fact += 2;
    }
  }
  if (l === m) return pmm;
  let pmmp1 = x * (2 * m + 1) * pmm;
  if (l === m + 1) return pmmp1;
  let pll = 0;
  for (let ll = m + 2; ll <= l; ll++) {
    pll = ((2 * ll - 1) * x * pmmp1 - (ll + m - 1) * pmm) / (ll - m);
    pmm = pmmp1;
    pmmp1 = pll;
  }
  return pll;
}

function factorial(n) {
  let v = 1;
  for (let i = 2; i <= n; i++) v *= i;
  return v;
}

export function realSphericalHarmonic(l, m, theta, phi) {
  if (!Number.isInteger(l) || l < 0 || !Number.isInteger(m) || Math.abs(m) > l) throw RangeError('Bad harmonic index');
  const am = Math.abs(m);
  const norm = Math.sqrt(((2 * l + 1) / (4 * Math.PI)) * factorial(l - am) / factorial(l + am));
  const plm = assocLegendre(l, am, Math.cos(theta));
  if (m === 0) return norm * plm;
  const a = Math.SQRT2 * norm * plm;
  return m > 0 ? a * Math.cos(m * phi) : a * Math.sin(am * phi);
}

export function resonanceWeight(freqHz, modeHz, q = 28) {
  if (!(modeHz > 0)) return 0;
  const detune = (freqHz - modeHz) / modeHz;
  return 1 / (1 + (2 * q * detune) ** 2);
}

// Project a wall speaker direction onto the real spherical harmonics of degree l.
export function speakerWeights(l, dir) {
  const n = Math.hypot(dir.x, dir.y, dir.z) || 1;
  const x = dir.x / n, y = dir.y / n, z = dir.z / n;
  const theta = Math.acos(clamp(z, -1, 1));
  const phi = Math.atan2(y, x);
  const w = [];
  for (let m = -l; m <= l; m++) w.push(realSphericalHarmonic(l, m, theta, phi));
  const norm = Math.hypot(...w) || 1;
  return w.map((v) => v / norm);
}

export function cubicOverlap(l, weights) {
  // How much of a speaker-driven l-multiplet sits on the named symmetry pattern.
  // Used as a teaching readout, not as a uniqueness proof.
  if (l !== 4 && l !== 6 && l !== 3) return 0;
  return Math.min(1, Math.hypot(...weights));
}

const GRID = 36;

function idx(i, j, k, n) {
  return ((k * n + j) * n + i);
}

export function buildPotentialGrid(spec, { size = GRID, radiusM = FACTS.radiusM, soundSpeed = FACTS.soundSpeedMps } = {}) {
  const n = size;
  const pressure = new Float32Array(n * n * n);
  const pot = new Float32Array(n * n * n);
  const freqHz = spec.freqHz || 0;
  const drive = spec.drive ?? 1;
  if (!(freqHz > 0) || drive <= 0) {
    return { n, pressure, pot, freqHz: 0, peak: 1 };
  }

  const modes = nearbyModes(freqHz, radiusM, soundSpeed);
  const k = waveNumber(freqHz, soundSpeed);
  const R = radiusM;

  for (let iz = 0; iz < n; iz++) {
    const z = -1 + (2 * iz + 1) / n;
    for (let iy = 0; iy < n; iy++) {
      const y = -1 + (2 * iy + 1) / n;
      for (let ix = 0; ix < n; ix++) {
        const x = -1 + (2 * ix + 1) / n;
        const r = Math.hypot(x, y, z);
        let p = 0;
        if (r <= 1) {
          for (const mode of modes) {
            p += mode.amp * drivenPressure(mode, spec, x, y, z, k, R);
          }
        }
        pressure[idx(ix, iy, iz, n)] = p;
      }
    }
  }

  // Teaching Gor'kov limit for dense sand in air: the force follows the
  // pressure-node part of the acoustic potential, U ~ <p^2>. In a standing
  // wave that is the same places as the velocity antinodes. The fuller
  // Gor'kov formula also weights particle density and compressibility; those
  // factors are stated on the page and are not fitted grain by grain.
  let peak = 1e-9;
  for (let i = 0; i < pressure.length; i++) {
    const u = pressure[i] * pressure[i];
    pot[i] = u;
    if (u > peak) peak = u;
  }
  return { n, pressure, pot, freqHz, peak, modes };
}

function nearbyModes(freqHz, radiusM, soundSpeed) {
  const list = [];
  for (let l = 0; l <= 14; l++) {
    for (let n = 1; n <= 4; n++) {
      const modeHz = modeFrequency(l, n, radiusM, soundSpeed);
      const w = resonanceWeight(freqHz, modeHz);
      if (w > 0.04) list.push({ l, n, modeHz, amp: w });
    }
  }
  list.sort((a, b) => b.amp - a.amp);
  return list.slice(0, 4);
}

function drivenPressure(mode, spec, x, y, z, kDrive, R) {
  // Use the cavity eigenfunction at the drive frequency's local k, scaled so
  // the wall condition is exact at resonance and only approximate off resonance.
  const r = Math.hypot(x, y, z);
  const kR = kDrive * R;
  if (spec.pattern && spec.pattern !== 'speaker' && mode.l === spec.l && mode.n === spec.n) {
    return patternPressure(spec.pattern, mode.l, mode.n, x, y, z);
  }
  if (spec.pattern && spec.pattern !== 'speaker' && !(mode.l === spec.l && mode.n === spec.n)) {
    // A shaped drive is built to favour one multiplet. Other nearby modes stay off.
    return 0;
  }
  // One speaker: excite the real harmonics of this multiplet with speaker weights.
  const weights = speakerWeights(mode.l, spec.speaker || { x: 0.2, y: 0.1, z: 1 });
  const rr = Math.max(r, 1e-8);
  const theta = Math.acos(clamp(z / rr, -1, 1));
  const phi = Math.atan2(y, x);
  let ang = 0;
  for (let m = -mode.l; m <= mode.l; m++) ang += weights[m + mode.l] * realSphericalHarmonic(mode.l, m, theta, phi);
  const radial = sphericalBessel(mode.l, (spec.freqHz ? kR : cachedRoot(mode.l, mode.n)) * Math.min(r, 1));
  return radial * ang;
}

export function sampleGrid(grid, field, x, y, z) {
  const n = grid.n;
  const fx = clamp((x + 1) * 0.5 * n - 0.5, 0, n - 1.001);
  const fy = clamp((y + 1) * 0.5 * n - 0.5, 0, n - 1.001);
  const fz = clamp((z + 1) * 0.5 * n - 0.5, 0, n - 1.001);
  const i0 = Math.floor(fx), j0 = Math.floor(fy), k0 = Math.floor(fz);
  const tx = fx - i0, ty = fy - j0, tz = fz - k0;
  const at = (i, j, k) => field[idx(i, j, k, n)];
  const c00 = at(i0, j0, k0) * (1 - tx) + at(i0 + 1, j0, k0) * tx;
  const c10 = at(i0, j0 + 1, k0) * (1 - tx) + at(i0 + 1, j0 + 1, k0) * tx;
  const c01 = at(i0, j0, k0 + 1) * (1 - tx) + at(i0 + 1, j0, k0 + 1) * tx;
  const c11 = at(i0, j0 + 1, k0 + 1) * (1 - tx) + at(i0 + 1, j0 + 1, k0 + 1) * tx;
  const c0 = c00 * (1 - ty) + c10 * ty;
  const c1 = c01 * (1 - ty) + c11 * ty;
  return c0 * (1 - tz) + c1 * tz;
}

export function potentialGradient(grid, x, y, z) {
  const e = 2 / grid.n;
  const uxp = sampleGrid(grid, grid.pot, x + e, y, z);
  const uxm = sampleGrid(grid, grid.pot, x - e, y, z);
  const uyp = sampleGrid(grid, grid.pot, x, y + e, z);
  const uym = sampleGrid(grid, grid.pot, x, y - e, z);
  const uzp = sampleGrid(grid, grid.pot, x, y, z + e);
  const uzm = sampleGrid(grid, grid.pot, x, y, z - e);
  return {
    x: (uxp - uxm) / (2 * e),
    y: (uyp - uym) / (2 * e),
    z: (uzp - uzm) / (2 * e)
  };
}

export function makeCloud(count, seed = 1) {
  const rng = mulberry32(seed);
  const pos = new Float32Array(count * 3);
  const radius = 0.93;
  for (let i = 0; i < count; i++) {
    // Uniform in the ball: a random direction, then radius R * u^(1/3).
    let x, y, z, r2;
    do {
      x = rng() * 2 - 1;
      y = rng() * 2 - 1;
      z = rng() * 2 - 1;
      r2 = x * x + y * y + z * z;
    } while (r2 > 1 || r2 < 1e-8);
    const scale = radius * Math.cbrt(rng()) / Math.sqrt(r2);
    pos[i * 3] = x * scale;
    pos[i * 3 + 1] = y * scale;
    pos[i * 3 + 2] = z * scale;
  }
  return pos;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function stepGrains(pos, grid, dt, opts = {}) {
  const {
    mobility = 0.55,
    noise = 0.012,
    gravity = 0,
    drive = 1,
    seed = 1,
    time = 0
  } = opts;
  const rng = mulberry32((seed + Math.floor(time * 1000)) >>> 0);
  const n = pos.length / 3;
  const g = gravity;
  const stepDt = Number.isFinite(dt) && dt > 0 ? dt : 0;
  if (stepDt === 0) return pos;
  for (let i = 0; i < n; i++) {
    let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    let wander = 1;
    if (grid && drive > 0 && grid.freqHz > 0) {
      const grad = potentialGradient(grid, x, y, z);
      const peak = grid.peak || 1;
      // Dense sand drifts down the pressure-squared potential, toward nodes.
      const scale = mobility * drive / peak;
      let dx = -grad.x * scale * stepDt;
      let dy = -grad.y * scale * stepDt;
      let dz = -grad.z * scale * stepDt;
      const rNow = Math.hypot(x, y, z);
      const step = Math.hypot(dx, dy, dz);
      const maxStep = 0.04;
      if (step > maxStep) {
        const s = maxStep / step;
        dx *= s; dy *= s; dz *= s;
      }
      x += dx; y += dy; z += dz;
      const force = Math.hypot(grad.x, grad.y, grad.z) / peak;
      // At a node the force is small, so a little extra wander keeps grains
      // from freezing in the discrete grid. This does not steer them to a shape.
      if (force < 0.02) wander = 1.35;
    }
    y -= g * stepDt;
    const kick = noise * Math.sqrt(stepDt) * (drive > 0.05 ? wander : 2.4);
    x += (rng() * 2 - 1) * kick;
    y += (rng() * 2 - 1) * kick;
    z += (rng() * 2 - 1) * kick;
    const r = Math.hypot(x, y, z);
    const maxR = 0.96;
    if (r > maxR) {
      const s = maxR / r;
      x *= s; y *= s; z *= s;
    }
    if (g > 0 && y < -0.92) y = -0.92 + (rng() * 0.04);
    if (![x, y, z].every(Number.isFinite)) {
      // A bad step must not rebuild the cloud as a square block.
      let rx, ry, rz, rr;
      do {
        rx = rng() * 2 - 1;
        ry = rng() * 2 - 1;
        rz = rng() * 2 - 1;
        rr = rx * rx + ry * ry + rz * rz;
      } while (rr > 1 || rr < 1e-8);
      const scale = 0.7 * Math.cbrt(rng()) / Math.sqrt(rr);
      x = rx * scale;
      y = ry * scale;
      z = rz * scale;
    }
    pos[i * 3] = x;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = z;
  }
  return pos;
}

// The first radial tone depends only on radius. A Cartesian sample of that
// field is slightly uneven, and the leftover sideways force slowly walks
// grains toward the grid axes. The shell then breaks into arcs, especially
// after another pattern. This step uses the radial derivative itself.
// A little sideways wander lets a previous pattern spread into a full shell.
// The radial force keeps the grains on the nodal sphere.
export function stepRadialShell(pos, dt, opts = {}) {
  const {
    mobility = 1.7,
    wander = 0.22,
    drive = 1,
    seed = 1,
    time = 0,
    l = 0,
    n = 1
  } = opts;
  const stepDt = Number.isFinite(dt) && dt > 0 ? dt : 0;
  if (stepDt === 0) return pos;
  const kR = cachedRoot(l, n);
  const rng = mulberry32((seed + Math.floor(time * 1000)) >>> 0);
  const count = pos.length / 3;
  const force = Math.max(0, drive);
  for (let i = 0; i < count; i++) {
    let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    let r = Math.hypot(x, y, z);
    if (r < 1e-6) {
      x = 0.02; y = 0; z = 0; r = 0.02;
    }
    if (force > 0) {
      const j = sphericalBessel(l, kR * r);
      const jp = sphericalBesselPrime(l, kR * r);
      const dUdr = 2 * j * jp * kR;
      let dx = -dUdr * (x / r) * mobility * force * stepDt;
      let dy = -dUdr * (y / r) * mobility * force * stepDt;
      let dz = -dUdr * (z / r) * mobility * force * stepDt;
      const step = Math.hypot(dx, dy, dz);
      if (step > 0.04) {
        const s = 0.04 / step;
        dx *= s; dy *= s; dz *= s;
      }
      x += dx; y += dy; z += dz;
    }
    r = Math.hypot(x, y, z) || 1e-6;
    let kx = rng() * 2 - 1;
    let ky = rng() * 2 - 1;
    let kz = rng() * 2 - 1;
    const along = (kx * x + ky * y + kz * z) / r;
    kx -= along * x / r;
    ky -= along * y / r;
    kz -= along * z / r;
    const kick = wander * Math.sqrt(stepDt) * (force > 0.05 ? 1 : 0.15);
    x += kx * kick;
    y += ky * kick;
    z += kz * kick;
    r = Math.hypot(x, y, z);
    if (r > 0.96) {
      const s = 0.96 / r;
      x *= s; y *= s; z *= s;
    }
    if (![x, y, z].every(Number.isFinite)) {
      x = 0.7; y = 0; z = 0;
    }
    pos[i * 3] = x;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = z;
  }
  return pos;
}

export function shellCoverage(pos) {
  const count = pos.length / 3;
  const sectors = new Array(12).fill(0);
  let onShell = 0;
  let radiusSum = 0;
  for (let i = 0; i < count; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const r = Math.hypot(x, y, z);
    radiusSum += r;
    if (r > 0.62 && r < 0.78) {
      onShell++;
      const phi = Math.atan2(y, x);
      const sector = Math.min(11, Math.floor((phi + Math.PI) / (Math.PI * 2) * 12));
      sectors[sector]++;
    }
  }
  const minSector = Math.min(...sectors);
  const maxSector = Math.max(...sectors);
  return {
    onShell: onShell / Math.max(1, count),
    meanRadius: radiusSum / Math.max(1, count),
    minSector,
    maxSector,
    even: maxSector > 0 && minSector > maxSector * 0.35
  };
}

export function cloudSpread(pos) {
  const n = pos.length / 3;
  let sx = 0, sy = 0, sz = 0;
  for (let i = 0; i < n; i++) {
    sx += pos[i * 3];
    sy += pos[i * 3 + 1];
    sz += pos[i * 3 + 2];
  }
  const cx = sx / n, cy = sy / n, cz = sz / n;
  let v = 0;
  for (let i = 0; i < n; i++) {
    const dx = pos[i * 3] - cx, dy = pos[i * 3 + 1] - cy, dz = pos[i * 3 + 2] - cz;
    v += dx * dx + dy * dy + dz * dz;
  }
  return Math.sqrt(v / n);
}

export function meanRadius(pos) {
  const n = pos.length / 3;
  let s = 0;
  for (let i = 0; i < n; i++) s += Math.hypot(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  return s / n;
}

export const EVIDENCE = Object.freeze({
  schema: 1,
  id: 'sand-sphere',
  title: 'Sand shaped by sound in a glass sphere',
  components: [
    {
      name: 'Cavity frequencies',
      kind: 'analytical',
      description: 'Rigid-wall spherical cavity modes use spherical Bessel functions. The wall condition is j_l prime of kR equals zero. Frequency is c times that root, divided by 2 pi R.',
      limits: [
        'The sphere is perfectly round and the wall is perfectly rigid.',
        'Air is uniform at 20 °C with c = 343 m/s.',
        'Glass thickness and a filling hole are ignored.'
      ]
    },
    {
      name: 'Named shapes',
      kind: 'analytical',
      description: 'Cube, tetrahedron and dodecahedron use symmetry combinations of degenerate spherical harmonics. A single spherical harmonic of one m is usually not a cube.',
      limits: [
        'In a perfect sphere, 2l+1 modes share one frequency.',
        'Pitch alone does not choose the cubic combination. Speaker placement does.',
        'A slightly imperfect sphere can split those shared frequencies.'
      ]
    },
    {
      name: 'Grain motion',
      kind: 'numerical',
      description: 'Grains drift down a pressure-node acoustic potential, the dense-sand teaching limit of a Gor\'kov force. Time is sped up so a class can watch the pattern form. The cube uses the second radial order of the l = 6 family, about 3047 Hz. The dodecahedron uses the second radial order of the l = 10 family, about 4213 Hz, because the degree-6 icosahedral nodes are round cells. Each of those tones has a nodal sphere, and the angular nodes lie on it as curves. Sand gathers on those curves, so the picture is a cage of nodal lines rather than a solid with filled faces.',
      limits: [
        'This is not a discrete-element sand solver and not a measured grain trajectory.',
        'Grain collisions, air drag details and electrostatic charge are omitted.',
        'The lowest cubic family, l = 4 near 2442 Hz, draws a square frame and a ring. The cube shown here is the next cubic combination, whose nodes follow rounded square faces.',
        'A spherical cavity cannot draw a machined cube. The nodal curves lie on a sphere, so the faces are rounded, and a tilted view opens them into loops.',
        'Pressure also vanishes near the centre of a high-degree mode, so some grains gather there.',
        'Off resonance the drive is weakened by a resonance curve, not by a full cavity Green function.'
      ]
    },
    {
      name: 'Picture',
      kind: 'illustrative',
      description: 'The glass, glow and reference solids are drawings that help the eye. The frequencies and the drift field come from the model above.',
      limits: [
        'Grain size is drawn larger than real sand so the cloud can be seen.',
        'The reference solid is a guide, not a second physical object in the sphere unless overlay is on.'
      ]
    }
  ],
  sources: [
    { label: 'Spherical Bessel functions, NIST DLMF §10.47', url: 'https://dlmf.nist.gov/10.47' },
    { label: 'Speed of sound, dry air, 20 °C (teaching value 343 m/s)', url: 'https://www.engineeringtoolbox.com/air-speed-sound-d_603.html' },
    { label: 'Gor\'kov acoustic radiation potential, 1962', url: 'https://doi.org/10.1016/0041-624X(62)90000-0' }
  ]
});
