// The districts: two History lessons whose place is built in code (history/uruk/ and history/daniel/ on the Academy site), as places to
// walk in the HUD. The buildings and the words of the five stops are the lesson's own files, pinned in vendor/. What is written here is
// what the lesson's page keeps in its own script (app.js): the light, where a walker can go, and where each stop is. `district.js` builds
// the place from it, `district-story.js` keeps the story. This file is data and arithmetic only, so it can be tested without a browser.
//
// Lengths are metres, in the lesson's own axes. A box is [x0, x1, y0, y1, z0, z1]; a rectangle on the ground is [x0, x1, z0, z1].

const inside = ([x0, x1, z0, z1], x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1;

// The stairway up to the White Temple, as world.js builds it: 36 steps of 0.48 m, each 0.255 m higher.
const STAIRS = { x0: -5.845, run: 0.48, rise: 0.255, steps: 36, z: [-11.8, -9] };
const urukHeight = (x, z) => {
  if (inside([-6.42, 14.42, -28.62, -13.38], x, z)) return 9.19; // the top of the terrace
  if (inside([10.5, 13.5, -14.3, -10.3], x, z)) return 9.18; // the landing at the head of the stairs
  const step = Math.floor((x - STAIRS.x0) / STAIRS.run);
  if (step >= 0 && step < STAIRS.steps && z >= STAIRS.z[0] && z <= STAIRS.z[1]) return (step + 1) * STAIRS.rise;
  if (Math.abs(z - 7) < 1.25 && [-5, 4].some((b) => Math.abs(x - b) < 1.1)) return 0.19; // the two footbridges
  if (inside([-16.1, -12.5, 8.9, 13.1], x, z)) return 0.13; // the landing stage
  return 0;
};

const danielHeight = (x, z) => {
  if (inside([-23.5, -8.5, -19, -7], x, z) || inside([8.5, 23.5, 2.5, 15.5], x, z) || inside([-5.5, 5.5, -34, -24], x, z)) return 0.09;
  if (inside([10, 22, -19, -9], x, z)) return 0.2; // the furnace's platform
  if (Math.hypot(x + 16, z - 13) < 5.5) return 0.16; // the floor of the den
  return 0.095; // the paving
};

export const DISTRICTS = {
  uruk: {
    dir: 'history/uruk',
    name: 'Uruk, about 3200 BC',
    record: 'uruk-history-1', // where the lesson's page keeps the finished stops, on this device
    load: () => Promise.all([import('./vendor/history/uruk/world.js'), import('./vendor/history/uruk/history.js')]),
    journal: { title: 'How Uruk grew', intro: 'You are in a district of Uruk, on the plain of southern Iraq. Choose a place, or point at one. Each question you answer adds a finding here.' },
    about: 'This teaching district brings places together at a compressed scale. The raised sanctuary, the houses and the canal are artistic reconstructions. The streets, the planting, the water gate and all quantities are illustrative.',
    walk: {
      eye: 1.6, speed: 1.8, sprint: 3, radius: 0.22, stepUp: 0.4, drop: 0.6,
      start: { x: -10, z: 11, yaw: -0.84 },
      extent: [-24, 22, -31, 24],
      heightAt: urukHeight,
      zones: [
        [-12.55, 20.7, -8.6, 19.6], // the page's own limits
        [-15.9, -12.5, 9.1, 13], // and, here, the landing stage...
        [-8.2, -5, -11.2, -8.5], [-5.9, 13.4, -11.7, -9.1], [10.6, 13.4, -14.2, -10.4], [-6.3, 14.3, -28.5, -13.5], // ...and the stairs to the temple
      ],
      // The page stops its walker at the foot of the stairs with this wall. Here they can be climbed, so it is left out.
      open: [[-6, 12, -12, -9]],
      walls: [[-16, -15.8, 8.9, 9.1], [-13.3, -13.1, 10.9, 11.1]], // two posts of the landing stage
      upper: [[-3.48, 11.48, -25.98, -16]], // the sanctuary, for a walker on the terrace
      stops: (x, z) => Math.abs(z - 7) < 0.93 && x < 8.2 && Math.abs(x + 5) >= 1.03 && Math.abs(x - 4) >= 1.03, // the canal, away from its bridges
    },
    sky: 'uruk',
    toneMapped: false,
    ground: '#e4ac83',
    lights: [
      { id: 'day', label: 'Daylight', warm: 0, sun: [-42, 39, 17], sunColor: '#ffdeb1', sunLight: 2.65, sky: '#fffcf1', skyLight: 1.65, fog: '#ffe3c0', haze: 0.0106 },
      { id: 'sunset', label: 'Sunset', warm: 1, sun: [-42, 14, -22], sunColor: '#ff9950', sunLight: 2.65, sky: '#bfc4fb', skyLight: 1.05, fog: '#ffa777', haze: 0.0106 },
    ],
    places: [
      { name: 'River landing', label: [-15.65, 1.9, 9], stand: { x: -14, z: 12.2, look: [-17, 10] }, boxes: [[-18, -16, -0.5, 1.4, 8.3, 13.7]] },
      { name: 'Barley fields', label: [-5, 1.9, 2], stand: { x: -9.6, z: 10, look: [-7, 5] }, boxes: [[-9.5, -0.3, 0, 0.9, -3.7, 5.3], [-8.4, -7.6, 0, 2.1, 5.9, 8.2]],
        acts: [{ id: 'raise', label: 'Raise the gate', run: (w) => w.setFlow(2), says: 'Water runs into the channel, and the barley grows. A season passes in seconds here.' }, { id: 'lower', label: 'Lower the gate', run: (w) => w.setFlow(0), says: 'Less water reaches these fields. More stays in the river for others.' }] },
      { name: 'Courtyard house', label: [10, 4.6, 1], stand: { x: 10, z: 5.8, look: [10, 1] }, boxes: [[7, 13, 0, 3.9, -3.9, 2.4]] },
      { name: 'Scribe’s table', label: [10, 3.7, 11], stand: { x: 10.33, z: 12.4, look: [10.3, 11] }, boxes: [[8.2, 11.8, 0, 1.1, 10.4, 11.6]], onOpen: (w) => w.impress([5, 1, 1]) },
      { name: 'White Temple', label: [4, 16, -21], stand: { x: 12.6, z: -13.4, look: [0, -12.6] }, boxes: [[-3.5, 11.5, 9.2, 14.8, -25.5, -15.5], [-8.5, 16.5, 0, 9.1, -30.5, -11.3]] },
    ],
  },
  daniel: {
    dir: 'history/daniel',
    name: 'Daniel in Babylon',
    record: 'daniel-babylon-history-2',
    load: () => Promise.all([import('./vendor/history/daniel/world.js'), import('./vendor/history/daniel/history.js')]),
    journal: { title: 'Daniel in exile', intro: 'Five scenes from the Book of Daniel stand round this court. Choose one, or point at it. Each question you answer adds a finding here.' },
    about: 'The world of Daniel, in sixth-century BC Babylonia. The gate is inspired by glazed brick remains. The court, furnace, feast, den and prayer chamber are arranged for learning: where they stood and how far apart is not known.',
    walk: {
      eye: 1.6, speed: 1.8, sprint: 3, radius: 0.22, stepUp: 0.4, drop: 0.6,
      start: { x: 0, z: 15, yaw: 0 },
      extent: [-31, 31, -36, 27],
      heightAt: danielHeight,
      zones: [[-31, 31, -36, 27]],
      open: [],
      walls: [
        [12.6, 19.4, -17, -10.9], // the fire: nobody walks into it here
        [-18.5, -13.5, -17.9, -14.1], // the steps of the throne
        [-5.8, 5.8, -34.3, -33.7], // the back of the prayer chamber, which the page's list leaves out
      ],
      upper: [],
      // the stone that closes the den, until it is rolled away
      stops: (x, z, on) => (on[3] ? inside([-14, -11.1, 17.5, 18.5], x, z) : inside([-18, -14, 17.5, 18.5], x, z)),
    },
    sky: 'daniel',
    toneMapped: true, // the page draws it through the ACES film curve
    ground: '#685540',
    lights: [
      { id: 'day', label: 'Daylight', warm: 0, sun: [-32, 48, 20], sunColor: '#fff0d9', sunLight: 3.2, sky: '#dbe7f0', skyLight: 1.15, fog: '#bec6cb', haze: 0.0035, shine: 0.45, exposure: 1.12 },
      { id: 'dusk', label: 'Dusk', warm: 1, sun: [-32, 13, -20], sunColor: '#ffab65', sunLight: 2.2, sky: '#c2b7d0', skyLight: 0.65, fog: '#b68c75', haze: 0.0035, shine: 0.32, exposure: 1.05 },
      { id: 'night', label: 'Night', warm: 2, sun: [-32, 35, 20], sunColor: '#a9c6ff', sunLight: 0.35, sky: '#879ebf', skyLight: 0.36, fog: '#18253d', haze: 0.006, shine: 0.12, exposure: 0.95 },
    ],
    places: [
      { name: 'Royal court', label: [-16, 7.4, -11], stand: { x: -16, z: -5.2, look: [-16, -13] }, undo: 'Bring back the royal food', boxes: [[-20, -12, 0, 1.8, -11.1, -8.9], [-18.5, -13.5, 0, 3.8, -18, -14.1], [-23.5, -8.5, 0, 6.2, -19.3, -18.7]] },
      { name: 'Fiery furnace', label: [16, 9.4, -12], stand: { x: 16, z: -6.5, look: [16, -14] }, undo: 'Hide the fourth figure', boxes: [[11.3, 20.7, 0, 8, -18, -10]] },
      { name: 'Feast hall', label: [16, 8.2, 7], stand: { x: 16, z: 14.4, look: [16, 3] }, undo: 'Clear the wall', boxes: [[11, 21, 0, 1.8, 8.6, 11.4], [8.5, 23.5, 0, 6.8, 2.2, 3.4]] },
      { name: 'Lions’ den', label: [-16, 5.6, 13], stand: { x: -16, z: 23.6, look: [-16, 13] }, undo: 'Close the stone entrance', boxes: [[-21.5, -10.5, 0, 3.8, 7.5, 18.7]] },
      { name: 'Prayer chamber', label: [0, 7.2, -29], stand: { x: 0.2, z: -23, look: [0, -30] }, undo: 'Roll up the guide', boxes: [[0.4, 3.6, 0, 1.7, -29.9, -28.1], [-5.7, -4.6, 0, 5, -31, -27], [-5.6, 5.6, 0, 5.7, -34.4, -33]] },
    ],
  },
};

/** Where a walker can stand, and what stops them. `walls` is the list the lesson's world returns; `on` says which scenes are changed. */
export function createGround(walk, walls = [], on = []) {
  const same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6);
  const low = [...walls.filter((w) => !walk.open.some((o) => same(o, w))), ...walk.walls];
  const hits = (list, x, z) => list.some((w) => inside([w[0] - walk.radius, w[1] + walk.radius, w[2] - walk.radius, w[3] + walk.radius], x, z));
  /** Is a walker whose feet are `y` high free to be here? The walls of the ground do not reach a walker up on the stairs or the terrace. */
  const free = (x, z, y) => walk.zones.some((r) => inside(r, x, z)) && !(y < 0.5 ? hits(low, x, z) || walk.stops(x, z, on) : hits(walk.upper, x, z));
  const floorAt = (x, z, ref, up = walk.stepUp) => {
    const y = walk.heightAt(x, z);
    return y <= ref + up && free(x, z, y) ? y : null;
  };
  /** One step of `pos` along the ground, sliding along what is in the way. A walker who is inside something may always step out of it. */
  function move(pos, dx, dz) {
    const stuck = !free(pos.x, pos.z, pos.y);
    for (const [ax, az] of [[dx, dz], [dx, 0], [0, dz]]) {
      if (!ax && !az) continue;
      const x = pos.x + ax, z = pos.z + az, y = walk.heightAt(x, z);
      if (y - pos.y > walk.stepUp || pos.y - y > walk.drop) continue;
      if (!stuck && !free(x, z, y)) continue;
      pos.x = x; pos.z = z; pos.y = y;
      return true;
    }
    return false;
  }
  return { free, floorAt, move, heightsAt: (x, z) => (inside(walk.extent, x, z) ? [{ y: walk.heightAt(x, z) }] : []) };
}

/** How far along a ray (from `o`, unit direction `d`, both [x, y, z]) a box begins, or null. A box you stand in is not pointed at. */
export function rayToBox(o, d, box) {
  let near = -Infinity, far = Infinity;
  for (let i = 0; i < 3; i++) {
    const lo = box[2 * i] - o[i], hi = box[2 * i + 1] - o[i];
    if (Math.abs(d[i]) < 1e-9) { if (lo > 0 || hi < 0) return null; continue; }
    near = Math.max(near, Math.min(lo / d[i], hi / d[i]));
    far = Math.min(far, Math.max(lo / d[i], hi / d[i]));
  }
  return near <= far && near > 0 ? near : null;
}
