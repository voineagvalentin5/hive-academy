// The parts of the Pont du Gard that a visitor can select, and what the lessons say about each.
//
// A selection is null, or
//   { kind: 'tier',    tier: 1 | 2 | 3 }              a whole tier
//   { kind: 'arch',    tier: 1 | 2 | 3, n: 1.. }      one arch with its bay (counted along the bridge)
//   { kind: 'channel' }                               the water channel: hidden inside the top tier, so only the hologram shows it
//
// The numbers come from the model's own file (model/pdg-parts.json, made from the same layout code as the pictures)
// and from the published figures listed in each lesson's table. Every fact says which it is: "published" (a source
// gives it) or "model" (the model had to choose it, or counted it itself).

export const TIER_NAMES = { 1: 'Lowest tier', 2: 'Middle tier', 3: 'Top tier' };
export const TIER_COUNTS = { 1: 6, 2: 11, 3: 35 };

export const key = (s) => (!s ? '' : s.kind === 'channel' ? 'channel' : s.kind === 'tier' ? `tier:${s.tier}` : `arch:${s.tier}:${s.n}`);
export const same = (a, b) => key(a) === key(b);

/** The selection that the ID map's code stands for: [tier, kind, arch] with kind 1 masonry, 2 an arch ring, 3 an arch opening. */
export function fromCode(tier, kind, arch) {
  if (!tier) return null;
  return kind >= 2 && arch ? { kind: 'arch', tier, n: arch } : { kind: 'tier', tier };
}

export function parse(text) {
  if (!text) return null;
  const p = text.split(':');
  if (p[0] === 'channel') return { kind: 'channel' };
  if (p[0] === 'tier') return { kind: 'tier', tier: Number(p[1]) };
  if (p[0] === 'arch') return { kind: 'arch', tier: Number(p[1]), n: Number(p[2]) };
  return null;
}

export function label(s) {
  if (!s) return '';
  if (s.kind === 'channel') return 'Water channel';
  if (s.kind === 'tier') return TIER_NAMES[s.tier];
  return `Arch ${s.n} of ${TIER_COUNTS[s.tier]} · ${TIER_NAMES[s.tier].toLowerCase()}`;
}

const fixed = (x, d = 1) => (Math.round(x * 10 ** d) / 10 ** d).toString();

const LEADS = {
  history: {
    tier: {
      1: 'Six large arches carry the two tiers above. The widest, about 24.5 m across, is over the river.',
      2: 'Eleven arches. This tier is about 100 m longer than the lowest one, so it runs on past it, over the valley sides.',
      3: 'Thirty-five small arches carry the covered water channel along the top of the bridge.',
    },
    channel: 'The water channel, the specus, ran along the top of the bridge under cover slabs, carrying the aqueduct’s water on toward Nîmes. You cannot see it from the ground: it is inside the top tier, so the hologram cuts a short slice off the end of the bridge to show it.',
    arch: 'One arch and the piers on either side of it.',
  },
  science: {
    tier: {
      1: 'The lowest tier carries the weight of everything above it down to the ground, through six wide arches and their piers.',
      2: 'The middle tier carries the top tier and the channel, and passes the load down into the tier below.',
      3: 'The top tier carries the covered water channel, and passes its own weight down through its small arches.',
    },
    channel: 'The water ran in a covered channel along the top: no pumps, only gravity, with a fall of about a quarter of a metre in every kilometre. That slope is far too small to show in a hologram, which cuts a short slice off the end of the bridge to show the channel.',
    arch: 'Each wedge-shaped stone presses on its neighbours and passes its weight down into the piers. The top stone of each ring, the keystone, locks it.',
  },
};

/**
 * What to show for a selection: { title, lead, facts: [{ kind: 'published' | 'model', text }], hidden }.
 * info is the parsed model/pdg-parts.json; seen says whether any of it can be seen in the 360° picture.
 */
export function describe(s, info, lesson, seen = true) {
  const L = LEADS[lesson] || LEADS.history;
  if (!s) return null;
  const T = info && info.tiers;
  const facts = [];
  let lead = '';
  if (s.kind === 'channel') {
    lead = L.channel;
    const c = info && info.channel;
    facts.push({ kind: 'published', text: `Height ${c ? fixed(c.height) : '1.8'} m (one source)` });
    facts.push({ kind: 'model', text: `Width ${c ? fixed(c.width) : '1.2'} m` });
    facts.push({ kind: 'published', text: 'Runs the whole length of the top tier, about 275 m' });
  } else if (s.kind === 'tier') {
    lead = L.tier[s.tier];
    const t = T && T[String(s.tier)];
    if (t) {
      facts.push({ kind: 'published', text: `${t.arches} arches` });
      facts.push({ kind: 'published', text: `Height ${fixed(t.height, 2)} m` });
      facts.push({ kind: 'published', text: `Length ${fixed(t.length, 2)} m` });
      facts.push({ kind: 'published', text: `Thickness ${fixed(t.thickness, 2)} m` });
    }
    if (s.tier === 2) facts.push({ kind: 'model', text: 'Where its five extra arches stand' });
    if (s.tier === 3) facts.push({ kind: 'model', text: 'How its 35 arches are spread along the top' });
  } else {
    lead = L.arch;
    const a = info && info.arches.find((x) => x.tier === s.tier && x.n === s.n);
    if (a) {
      const widest = s.tier === 1 && a.span >= 24.4;
      facts.push({ kind: a.published ? 'published' : 'model', text: `Span ${fixed(a.span, 2)} m${widest ? ', the widest, over the river' : ''}` });
      facts.push({ kind: 'published', text: `Tier height ${fixed(T[String(s.tier)].height, 2)} m` });
      if (lesson === 'science') {
        facts.push({ kind: 'model', text: `${a.rows} ${a.rows === 1 ? 'ring' : 'rings'} of ${a.voussoirsPerRow} wedge-shaped stones, ${a.voussoirs} in all` });
        facts.push({ kind: 'model', text: `${a.rows} ${a.rows === 1 ? 'keystone' : 'keystones'}, one in each ring` });
      }
    }
  }
  return { title: label(s), lead, facts, hidden: !seen };
}

/** The code (red, green, blue of the ID map, 0 for "any") that a selection stands for. The channel is inside the top tier. */
export function codeOf(s) {
  if (!s) return { r: 0, g: 0, b: 0 };
  if (s.kind === 'channel') return { r: 3, g: 0, b: 0 };
  return { r: s.tier, g: 0, b: s.kind === 'arch' ? s.n : 0 };
}

/**
 * The stepper under the view: null when there is nothing to step through, else the text to show, the selection that comes
 * before and after this one (the arches of a tier go round in a circle), and the one that "up" goes to (an arch to its tier).
 */
export function nav(s) {
  if (!s || s.kind === 'channel') return null;
  const n = TIER_COUNTS[s.tier];
  if (s.kind === 'tier') return { text: `${n} arches`, prev: { kind: 'arch', tier: s.tier, n }, next: { kind: 'arch', tier: s.tier, n: 1 }, up: null };
  const at = (k) => ({ kind: 'arch', tier: s.tier, n: ((s.n - 1 + k + n) % n) + 1 });
  return { text: `Arch ${s.n} of ${n}`, prev: at(-1), next: at(1), up: { kind: 'tier', tier: s.tier } };
}

/** Does the button for chip (a selection) show as pressed when s is selected? And is s inside what the chip stands for? */
export const chipOn = (chip, s) => Boolean(s) && ((chip.kind === 'channel' && s.kind === 'channel') || (chip.kind === 'tier' && s.kind === 'tier' && s.tier === chip.tier));
export const chipParent = (chip, s) => Boolean(s) && s.kind === 'arch' && chip.kind === 'tier' && s.tier === chip.tier;

export const foot = (lesson) => FOOT[lesson] || FOOT.history;

export const FOOT = {
  history: 'A hologram of the 3D model, drawn from the bridge’s published dimensions. Where sources differ, the table below the lesson says so.',
  science: 'A hologram of the 3D model, drawn from the bridge’s published dimensions. The arch rings and the stone counts are the model’s own.',
};
