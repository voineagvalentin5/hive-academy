// Sand Sphere: how the grains move. No DOM and no Three.js, so the page and the tests share it.
//
// Each grain drifts down the pull from cavity.mjs, sped up so a class can watch. Real grains cannot sit inside each
// other, so a clump has a size: every grain keeps its own small offset from the spot it is pulled to, and the offsets
// grow until the sand is packed no tighter than SAND_SHARE of the sphere would allow.

export const SAND_SHARE = 0.0045;      // sand as a share of the sphere's volume
const CELL = 0.04, CELLS = 52, WALL = 0.985;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function inBall(out, i, r, rand) {
  const u = rand() * 2 - 1, a = rand() * Math.PI * 2, s = Math.sqrt(1 - u * u), m = r * Math.cbrt(rand());
  out[i] = m * s * Math.cos(a); out[i + 1] = m * u; out[i + 2] = m * s * Math.sin(a);
}

export function makeSand(count, seed = 11, radius = 0.93) {
  if (!Number.isInteger(count) || count < 1) throw RangeError('Need at least one grain');
  const rand = mulberry32(seed), pos = new Float32Array(count * 3), off = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { inBall(pos, i * 3, radius, rand); inBall(off, i * 3, 1, rand); }
  return { count, pos, off, room: new Float32Array(count), speed: new Float32Array(count), rest: poolPlaces(count, rand), cells: new Float32Array(CELLS ** 3), soft: new Float32Array(CELLS ** 3), sincePack: 0, seed };
}

// Where each grain lies when gravity is on: a level pool at the bottom that holds the same amount of sand.
function poolPlaces(count, rand) {
  let depth = 0.05; for (let i = 0; i < 30; i++) depth = Math.sqrt(4 * SAND_SHARE / (3 - depth));
  const out = new Float32Array(count * 3), wide = Math.sqrt(1 - (1 - depth) ** 2);
  for (let i = 0; i < count; i++) for (;;) {
    const x = (rand() * 2 - 1) * wide, z = (rand() * 2 - 1) * wide, y = -1 + rand() * depth;
    if (x * x + y * y + z * z < 0.985) { out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z; break; }
  }
  return out;
}

// Shakes the sand loose, so a new pattern never depends on the last one. Call every frame while it lasts (about half a second).
export function shakeLoose(sand, dt, { count = sand.count, seed = 11, radius = 0.93, haste = 9 } = {}) {
  const rand = mulberry32(seed), k = 1 - Math.exp(-dt * haste), t = [0, 0, 0], { pos, room } = sand;
  for (let i = 0; i < count; i++) { inBall(t, 0, radius, rand); const p = i * 3; pos[p] += (t[0] - pos[p]) * k; pos[p + 1] += (t[1] - pos[p + 1]) * k; pos[p + 2] += (t[2] - pos[p + 2]) * k; room[i] *= 1 - k * 0.6; }
}

// Gravity on: the grains fall, slide down the glass and settle in the pool. "since" is the time since it was switched on.
export function fallSand(sand, dt, since, { count = sand.count, gravity = 2.6 } = {}) {
  const { pos, rest, room } = sand, drop = Math.min(3.2, gravity * since) * dt;
  for (let i = 0; i < count; i++) {
    const p = i * 3; let x = pos[p], y = pos[p + 1], z = pos[p + 2]; const near = Math.max(0, Math.min(1, (-0.25 - y) / 0.6)), k = Math.min(1, near * dt * 7);
    x += (rest[p] - x) * k; z += (rest[p + 2] - z) * k; y = y - drop > rest[p + 1] ? y - drop : y + (rest[p + 1] - y) * Math.min(1, dt * 14);
    const R = Math.sqrt(x * x + y * y + z * z); if (R > 0.995) { const s = 0.995 / R; x *= s; y *= s; z *= s; }
    pos[p] = x; pos[p + 1] = y; pos[p + 2] = z; room[i] *= 1 - Math.min(1, dt * 3);
  }
}

const cellOf = (x) => Math.max(1, Math.min(CELLS - 2, ((x + CELLS * CELL / 2) / CELL) | 0));
// How crowded is it around each grain? Counts per cell are smoothed and read between cells, so clumps come out round.
function pack(sand, count, dt) {
  const { pos, room, cells, soft } = sand, full = count / (SAND_SHARE * 4 / 3 * Math.PI) * CELL ** 3, rate = Math.min(1, dt * 5), Y = CELLS, Z = CELLS * CELLS, h = CELLS / 2 - 0.5;
  cells.fill(0);
  for (let i = 0; i < count; i++) cells[cellOf(pos[i * 3 + 2]) * Z + cellOf(pos[i * 3 + 1]) * Y + cellOf(pos[i * 3])]++;
  for (const [step, from, to] of [[1, cells, soft], [Y, soft, cells], [Z, cells, soft]]) for (let i = Z; i < Z * (CELLS - 1); i++) to[i] = 0.25 * (from[i - step] + from[i + step]) + 0.5 * from[i];
  for (let i = 0; i < count; i++) {
    const x = pos[i * 3] / CELL + h, y = pos[i * 3 + 1] / CELL + h, z = pos[i * 3 + 2] / CELL + h, a = x | 0, b = y | 0, c = z | 0, fx = x - a, fy = y - b, fz = z - c, o = c * Z + b * Y + a;
    const n = ((soft[o] * (1 - fx) + soft[o + 1] * fx) * (1 - fy) + (soft[o + Y] * (1 - fx) + soft[o + Y + 1] * fx) * fy) * (1 - fz) + ((soft[o + Z] * (1 - fx) + soft[o + Z + 1] * fx) * (1 - fy) + (soft[o + Z + Y] * (1 - fx) + soft[o + Z + Y + 1] * fx) * fy) * fz;
    room[i] += (Math.max(0.006, Math.min(0.2, (room[i] || 0.01) * Math.cbrt(Math.min(8, n / full * 1.25)))) - room[i]) * rate;
  }
}

// pull = 0..1 share of the full push, jitter = tiny random motion that keeps the sand alive.
export function stepSand(sand, grid, dt, { count = sand.count, pull = 1, jitter = 0.0022, mobility = 0.62, topSpeed = 1.5, tight = 1 } = {}) {
  if (!(dt >= 0) || !Number.isFinite(dt)) throw RangeError('Bad time step');
  const { pos, off, room, speed } = sand, { n, half, force } = grid, scale = (n - 1) / (2 * half), n3 = n * 3, nn3 = n * n * 3, m = mobility * pull;
  const cap = topSpeed * dt, shake = jitter * Math.sqrt(dt * 60); let seed = (sand.seed = (sand.seed * 1664525 + 1013904223) >>> 0);
  sand.sincePack += dt;
  if (sand.sincePack > 0.05) { pack(sand, count, sand.sincePack); sand.sincePack = 0; }
  for (let i = 0; i < count; i++) {
    const p = i * 3, q = room[i] * tight; let x = pos[p], y = pos[p + 1], z = pos[p + 2];
    let a = x - off[p] * q, b = y - off[p + 1] * q, c = z - off[p + 2] * q; const r = Math.sqrt(a * a + b * b + c * c); if (r > 1) { a /= r; b /= r; c /= r; }
    const gx = (a + half) * scale, gy = (b + half) * scale, gz = (c + half) * scale, ix = gx | 0, iy = gy | 0, iz = gz | 0, fx = gx - ix, fy = gy - iy, fz = gz - iz;
    const o = (iz * n + iy) * n3 + ix * 3, ex = 1 - fx, ey = 1 - fy, ez = 1 - fz;
    const w0 = ex * ey * ez, w1 = fx * ey * ez, w2 = ex * fy * ez, w3 = fx * fy * ez, w4 = ex * ey * fz, w5 = fx * ey * fz, w6 = ex * fy * fz, w7 = fx * fy * fz;
    const o2 = o + n3, o4 = o + nn3, o6 = o4 + n3;
    let dx = (force[o] * w0 + force[o + 3] * w1 + force[o2] * w2 + force[o2 + 3] * w3 + force[o4] * w4 + force[o4 + 3] * w5 + force[o6] * w6 + force[o6 + 3] * w7) * m * dt;
    let dy = (force[o + 1] * w0 + force[o + 4] * w1 + force[o2 + 1] * w2 + force[o2 + 4] * w3 + force[o4 + 1] * w4 + force[o4 + 4] * w5 + force[o6 + 1] * w6 + force[o6 + 4] * w7) * m * dt;
    let dz = (force[o + 2] * w0 + force[o + 5] * w1 + force[o2 + 2] * w2 + force[o2 + 5] * w3 + force[o4 + 2] * w4 + force[o4 + 5] * w5 + force[o6 + 2] * w6 + force[o6 + 5] * w7) * m * dt;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz); speed[i] += (Math.min(d, cap) / (dt || 1) - speed[i]) * 0.2; if (d > cap) { const k = cap / d; dx *= k; dy *= k; dz *= k; }
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; const s1 = (seed >>> 22) / 512 - 1, s2 = ((seed >>> 12) & 1023) / 512 - 1, s3 = ((seed >>> 2) & 1023) / 512 - 1;
    x += dx + s1 * shake; y += dy + s2 * shake; z += dz + s3 * shake;
    const R = Math.sqrt(x * x + y * y + z * z); if (R > WALL) { const k = WALL / R; x *= k; y *= k; z *= k; }
    pos[p] = x; pos[p + 1] = y; pos[p + 2] = z;
  }
}

// A beat swells the sand outward, then the usual pull gathers it back into the pattern.
export function pulseSand(sand, amount, { count = sand.count } = {}) {
  if (!(amount > 0)) return;
  const { pos, speed } = sand, grow = 1 + Math.min(0.22, amount * 0.22);
  for (let i = 0; i < count; i++) {
    const p = i * 3; let x = pos[p] * grow, y = pos[p + 1] * grow, z = pos[p + 2] * grow;
    const R = Math.hypot(x, y, z); if (R > WALL) { const s = WALL / R; x *= s; y *= s; z *= s; }
    pos[p] = x; pos[p + 1] = y; pos[p + 2] = z; speed[i] = Math.min(2.6, speed[i] + amount * 1.8);
  }
}

// The spots the sand is pulled to, without the room the grains take up. Used for labels, tests and pictures.
export function gatheringSpots(sand, reach = 0.06, least = 0.002, count = sand.count) {
  const cell = reach, side = Math.ceil(2.4 / cell), bins = new Map(), at = (i, k) => sand.pos[i * 3 + k] - sand.off[i * 3 + k] * sand.room[i];
  for (let i = 0; i < count; i++) { const key = (((at(i, 2) + 1.2) / cell | 0) * side + ((at(i, 1) + 1.2) / cell | 0)) * side + ((at(i, 0) + 1.2) / cell | 0); (bins.get(key) || bins.set(key, []).get(key)).push(i); }
  const used = new Uint8Array(count), spots = [], order = [...bins.values()].sort((a, b) => b.length - a.length);
  for (const list of order) for (const s of list) {
    if (used[s]) continue; const cx = at(s, 0), cy = at(s, 1), cz = at(s, 2); let m = 0, x = 0, y = 0, z = 0; const I = (v) => (v + 1.2) / cell | 0;
    for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) for (const i of bins.get(((I(cz) + dz) * side + I(cy) + dy) * side + I(cx) + dx) || []) {
      if (used[i]) continue; const a = at(i, 0), b = at(i, 1), c = at(i, 2); if ((a - cx) ** 2 + (b - cy) ** 2 + (c - cz) ** 2 < reach * reach) { used[i] = 1; m++; x += a; y += b; z += c; }
    }
    if (m >= least * count) spots.push({ x: x / m, y: y / m, z: z / m, share: m / count });
  }
  return spots.sort((a, b) => b.share - a.share);
}
