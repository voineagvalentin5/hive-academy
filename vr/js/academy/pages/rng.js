// A small seeded random number generator (mulberry32) for the labs that roll dice: a fresh seed every visit, as the pages do.
export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const freshSeed = () => (Date.now() ^ Math.floor(Math.random() * 4294967296)) >>> 0;
