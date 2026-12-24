/**
 * A drawing of a shape the machine knows, for the not-sure round. Samples are made by chance, and about one ring in seven looks no more like
 * the machine's examples than a zigzag does: then no level is right, and the round cannot be finished. So draw again until the match is
 * clearly better than that of every shape it has never seen (and keep the best drawing if none is).
 */
export function knownSample(E, machine, kind, rng) {
  const floor = Math.max(...Object.values(E.UNKNOWN).map((u) => E.classify(machine, u.make(), 0).score)) + 0.06;
  let best = null;
  for (let i = 0; i < 40; i++) {
    const cells = E.synth(kind, 'any', rng, 2);
    const { score } = E.classify(machine, cells, 0);
    if (!best || score > best.score) best = { cells, score };
    if (score >= floor) break;
  }
  return best.cells;
}
