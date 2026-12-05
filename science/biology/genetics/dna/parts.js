/* Hive Academy · The DNA double helix. Selection logic, wording and activities.
   No DOM and no network, so the page and `node science/biology/genetics/dna/dna-fold.test.mjs` use exactly the same rules.
   Every fact here comes from the lesson's two sources (OpenStax Biology 2e, section 14.2, and the NHGRI DNA fact
   sheet) or from the original DNA model kit's README. The sequence is a made-up teaching example. */

export const SEQ = 'ATGGCTTGGTTCGGATAA';            // strand 0, read 5′ → 3′ from pair 1 to pair 18
export const PAIR = { A: 'T', T: 'A', G: 'C', C: 'G' };
export const COMPLEMENT = [...SEQ].map((b) => PAIR[b]).join(''); // strand 1, aligned under strand 0 (3′ → 5′)
export const PAIRS = SEQ.length;
export const BASE_NAMES = { A: 'Adenine', T: 'Thymine', G: 'Guanine', C: 'Cytosine' };
export const PURINES = new Set(['A', 'G']);
export const BASE_COLORS = { A: '#2f6fe0', T: '#d9442a', G: '#3f9a32', C: '#f2a516' };
export const LEVEL_NAMES = ['Seeds', 'Discoverer', 'Explorer', 'Investigator', 'Scholar', 'Researcher'];

/* Anchors for the five live callouts, in model units (1 unit = 1 nm), copied from model/model_metadata.json.
   The test checks they still match the file. `group` is the part each callout selects. */
export const CALLOUTS = [
  { id: 'base_pair', label: 'Base pair', anchor: [-0.2114142043200486, 1.1900000000000002, -0.22537865254776698], side: -1 },
  { id: 'sugar', label: 'Sugar (deoxyribose)', short: 'Sugar', anchor: [-0.34627617129083577, -0.51, 0.938132620260142], side: -1 },
  { id: 'phosphate', label: 'Phosphate group', short: 'Phosphate', anchor: [-0.9613866618702567, -1.36, -0.27520117437606406], side: -1 },
  { id: 'hydrogen_bonds', label: 'Hydrogen bonds', short: 'H-bonds', anchor: [0.3082739933467604, -0.17, 0.021416064964596526], side: 1 },
  { id: 'nucleotide', label: 'Nucleotide', anchor: [0.9999546891385422, -0.8500000000000001, 0.009519436424570423], side: 1 },
];
// What each callout selects, chosen from build_asset.py: the anchors sit on these exact parts.
export const CALLOUT_SELECTION = {
  base_pair: { kind: 'base_pair', pair: 13 },
  sugar: { kind: 'sugar', strand: 0, pair: 8 },
  phosphate: { kind: 'phosphate', strand: 0, pair: 5 },
  hydrogen_bonds: { kind: 'hydrogen_bonds', pair: 9 },
  nucleotide: { kind: 'nucleotide', strand: 1, pair: 7 },
};

const two = (n) => String(n).padStart(2, '0');

/* Mesh name → the pickable group it belongs to. Letters belong to their base; the four dots of a row are one bond. */
export function groupOf(name) {
  let m;
  if ((m = /^Sugar_([01])_(\d\d)$/.exec(name))) return `sugar:${+m[1]}:${+m[2]}`;
  if ((m = /^Phosphate_([01])_(\d\d)$/.exec(name))) return `phosphate:${+m[1]}:${+m[2]}`;
  if ((m = /^Link[AB]_([01])_(\d\d)$/.exec(name))) return `link:${+m[1]}:${+m[2]}`;
  if ((m = /^Base_([01])_(\d\d)_([ATGC])$/.exec(name))) return `base:${+m[1]}:${+m[2]}`;
  if ((m = /^Letter_([01])_(\d\d)_([ATGC])_/.exec(name))) return `base:${+m[1]}:${+m[2]}`;
  if ((m = /^Glycosidic_([01])_(\d\d)$/.exec(name))) return `glyco:${+m[1]}:${+m[2]}`;
  if ((m = /^HBond_(\d\d)_(\d)_(\d)$/.exec(name))) return `hbond:${+m[1]}:${+m[2]}`;
  return null;
}

export function baseAt(strand, pair) { return strand === 0 ? SEQ[pair - 1] : COMPLEMENT[pair - 1]; }
export function bondsFor(base) { return base === 'A' || base === 'T' ? 2 : 3; }
export function pairLabel(pair) { const a = SEQ[pair - 1]; return `${a}–${PAIR[a]}`; }

/* A group key → what clicking it selects. */
export function selectionFor(group) {
  if (!group) return null;
  const [kind, a, b] = group.split(':');
  const x = +a, y = +b;
  switch (kind) {
    case 'sugar': return { kind: 'sugar', strand: x, pair: y };
    case 'phosphate': return { kind: 'phosphate', strand: x, pair: y };
    case 'link': return { kind: 'link', strand: x, pair: y };
    case 'base': return { kind: 'base', strand: x, pair: y };
    case 'glyco': return { kind: 'glyco', strand: x, pair: y };
    case 'hbond': return { kind: 'hydrogen_bonds', pair: x };
    default: return null;
  }
}

/* The phosphate of a nucleotide sits on its sugar's 5′ carbon (OpenStax 14.2). Strand 0 runs 5′→3′ with the pair
   number, so its 5′-side phosphate is the one before the sugar; strand 1 runs the other way. Phosphate_s_k sits
   between sugar k and sugar k+1. The nucleotides at each 5′ end have no modeled phosphate (none are modeled there). */
export function nucleotidePhosphate(strand, pair) {
  const k = strand === 0 ? pair - 1 : pair;
  return k >= 1 && k <= PAIRS - 1 ? k : null;
}

/* A selection → the groups it lights up. */
export function groupsFor(sel) {
  if (!sel) return [];
  const { kind, strand, pair } = sel;
  const rows = (p) => Array.from({ length: bondsFor(SEQ[p - 1]) }, (_, i) => `hbond:${p}:${i + 1}`);
  switch (kind) {
    case 'helix': return ['*'];
    case 'sugar': return [`sugar:${strand}:${pair}`];
    case 'phosphate': return [`phosphate:${strand}:${pair}`];
    case 'link': return [`link:${strand}:${pair}`];
    case 'glyco': return [`glyco:${strand}:${pair}`];
    case 'base': return [`base:${strand}:${pair}`];
    case 'hydrogen_bonds': return rows(pair);
    case 'base_pair': return [`base:0:${pair}`, `base:1:${pair}`, ...rows(pair), `glyco:0:${pair}`, `glyco:1:${pair}`];
    case 'nucleotide': {
      const p = nucleotidePhosphate(strand, pair);
      return [`sugar:${strand}:${pair}`, `base:${strand}:${pair}`, `glyco:${strand}:${pair}`, ...(p ? [`phosphate:${strand}:${p}`] : [])];
    }
    case 'bases': return []; // legend filter, handled by baseFilterGroups
    default: return [];
  }
}

export function baseFilterGroups(letters) {
  const out = [];
  for (let p = 1; p <= PAIRS; p++) for (const s of [0, 1]) if (letters.has(baseAt(s, p))) out.push(`base:${s}:${p}`);
  return out;
}

export function key(sel) {
  if (!sel) return '';
  return [sel.kind, sel.strand ?? '', sel.pair ?? ''].join(':');
}
export function parse(k) {
  if (!k || typeof k !== 'string') return null;
  const [kind, s, p] = k.split(':');
  const kinds = ['helix', 'sugar', 'phosphate', 'link', 'glyco', 'base', 'hydrogen_bonds', 'base_pair', 'nucleotide'];
  if (!kinds.includes(kind)) return null;
  const sel = { kind };
  if (s !== '' && s !== undefined) { if (!/^[01]$/.test(s)) return null; sel.strand = +s; }
  if (p !== '' && p !== undefined) { if (!/^\d+$/.test(p) || +p < 1 || +p > PAIRS) return null; sel.pair = +p; }
  return sel;
}

const strandName = (s) => (s === 0 ? 'strand 1 (read 5′→3′)' : 'strand 2, the partner (3′→5′ as lined up)');

export function title(sel) {
  if (!sel) return '';
  const { kind, strand, pair } = sel;
  switch (kind) {
    case 'helix': return 'The double helix';
    case 'sugar': return 'Sugar (deoxyribose)';
    case 'phosphate': return 'Phosphate group';
    case 'link': return 'Backbone connector';
    case 'glyco': return 'Base-to-sugar connector';
    case 'base': { const b = baseAt(strand, pair); return `${BASE_NAMES[b]} (${b})`; }
    case 'hydrogen_bonds': return `Hydrogen bonds · ${pairLabel(pair)} pair`;
    case 'base_pair': return `Base pair ${pair} · ${pairLabel(pair)}`;
    case 'nucleotide': return `Nucleotide · ${BASE_NAMES[baseAt(strand, pair)].toLowerCase()} (${baseAt(strand, pair)})`;
    default: return '';
  }
}

export function where(sel) {
  if (!sel || sel.pair == null) return '';
  if (sel.strand == null) return `Pair ${sel.pair} of ${PAIRS}`;
  return `Pair ${sel.pair} of ${PAIRS} · ${strandName(sel.strand)}`;
}

/* Explanations at the six voluntary learning depths. These are presentation choices, not grades. */
const T = {
  helix: [
    'DNA looks like a twisted ladder. Two long sides wind around each other.',
    'DNA is a double helix: two strands twisted around each other, like a twisted ladder. The sides are sugar and phosphate. The rungs are pairs of bases.',
    'The two strands run in opposite directions and twist into a right-handed helix. A base on one strand pairs with a base on the other: A with T, and G with C. So if you know one strand, you can work out the other.',
    'In textbook DNA, neighbouring base pairs are about 0.34 nm apart and the helix is about 2 nm wide. OpenStax rounds one full turn to 3.4 nm, about 10 base pairs. This model was built with 0.34 nm per step and about 10.5 base pairs per turn.',
    'This model has 18 base pairs. At 0.34 nm per step, the first pair is 17 × 0.34 = 5.78 nm from the last. At about 10.5 pairs per turn, 18 pairs make a little more than 1.7 turns (18 ÷ 10.5 ≈ 1.71).',
    'Treat this as an idealized, schematic B-form helix. Shapes, colours and marker sizes are chosen for teaching; they are not measured atom positions, and no molecular simulation is run. The 144° offset between the strands only suggests the unequal major and minor grooves.',
  ],
  sugar: [
    'The blue shapes are sugars. They help make the sides of the ladder.',
    'Each blue shape is a sugar called deoxyribose. Along each side of the ladder, sugars and phosphates take turns.',
    'Deoxyribose is a five-carbon sugar. Each base is attached to a sugar, and phosphate groups link one sugar to the next. Sugars and phosphates together make the backbone.',
    'There are 36 sugar markers in this model: one for every base on both strands (18 pairs × 2).',
    'Chemists number the sugar’s five carbons 1′ to 5′. The base is attached at the 1′ carbon. A phosphate joins the 5′ carbon of one sugar to the 3′ carbon of the next, which is why each strand has a 5′ end and a 3′ end.',
    'The pentagon is a symbol. It does not show the real ring atoms or their angles. It also cannot show what makes deoxyribose different from ribose, RNA’s sugar, which has an extra hydroxyl (OH) group on its 2′ carbon.',
  ],
  phosphate: [
    'The gold balls are phosphates. They link the sugars together.',
    'A phosphate group joins one sugar to the next, so each side of the ladder goes sugar, phosphate, sugar, phosphate.',
    'Phosphate groups link neighbouring sugars into a long chain called the sugar-phosphate backbone. The backbone is on the outside of the helix, and the bases are stacked inside.',
    'This model has 34 phosphate markers, 17 on each strand: one between each pair of neighbouring sugars. The phosphates at the very ends of the strands are not modeled.',
    'Each link is a 5′–3′ phosphodiester bond: the phosphate on the 5′ carbon of one sugar bonds to the 3′ carbon of the next sugar. The phosphates make DNA acidic and give it a negative charge.',
    'The gold sphere stands for a whole phosphate group, not one atom. Its size and metal look are art choices, and the gold rods are schematic links, not bond lengths.',
  ],
  link: [
    'The gold sticks join the sugars and the phosphates.',
    'The gold connectors show how each phosphate joins the sugar before it to the sugar after it.',
    'The gold connectors are a schematic way to show the backbone: sugar, phosphate, sugar, phosphate, all linked in a chain.',
    'There are 68 of these connectors: two for each of the 34 phosphates.',
    'In the molecule, each phosphate makes a 5′–3′ phosphodiester bond between two sugars. The two rods here stand for that link.',
    'Rod thickness and length are art choices. They are not bond lengths, and the model does not show individual atoms.',
  ],
  glyco: [
    'This short gold stick holds a base onto its sugar.',
    'Every base is attached to a sugar. The short gold rod shows that attachment.',
    'Each base is attached to a sugar on its own strand, and the bases point inward, toward the middle of the helix.',
    'There are 36 of these short connectors, one for every base.',
    'In the molecule, the base is attached to the 1′ carbon of the sugar.',
    'The rod is a symbol for the attachment, not a measured bond.',
  ],
  base: [
    'Each coloured badge is a base. There are four kinds: A, T, G and C.',
    '{name} ({b}) is one of DNA’s four bases. Across the middle, it pairs with {partnerName} ({p}).',
    'The four bases are adenine (A), thymine (T), guanine (G) and cytosine (C). A always pairs with T, and G with C. The order of the bases carries DNA’s instructions.',
    '{name} is a {family}. Purines (A and G) have two rings; pyrimidines (C and T) have one. Every pair joins one purine and one pyrimidine. This {b}–{p} pair has {bonds} hydrogen bonds.',
    'Because every rung is one purine plus one pyrimidine, and the strands are antiparallel, the helix keeps the same width, about 2 nm, all along its length.',
    'The badges are flat hexagons with letters so you can read them. Real bases are ring molecules, and purines are larger than pyrimidines; this model draws all four the same size.',
  ],
  base_pair: [
    'Two bases hold on to each other across the middle. Together they make one rung of the ladder.',
    'A base pair is two bases, one from each strand, joined in the middle. A pairs with T. G pairs with C.',
    'Base pairing is complementary: A–T and G–C. Hydrogen bonds hold each pair together. Because pairing follows these rules, one strand tells you the other.',
    'A–T pairs are held by 2 hydrogen bonds and G–C pairs by 3. Neighbouring base pairs are about 0.34 nm apart. This one is {pair}: {bonds} hydrogen bonds.',
    'This sequence has 10 A–T pairs and 8 G–C pairs. Hydrogen bonds: 10 × 2 + 8 × 3 = 44. Count the bond rows in the model: there are 44.',
    'ATGGCTTGGTTCGGATAA is a made-up teaching example, not a real gene. The pairs sit on an idealized helix, not a measured structure.',
  ],
  hydrogen_bonds: [
    'The little white dots help hold the two bases together.',
    'Hydrogen bonds hold the two bases of a pair together. In this model, each row of four dots is one bond.',
    'A–T pairs have 2 hydrogen bonds and G–C pairs have 3. That is why you see two rows of dots between A and T, and three between G and C.',
    'Each row of four small dots stands for ONE hydrogen bond, not four. This is a {pair} pair, so it has {bonds} rows.',
    'All the rows in the model add up to 44: 10 A–T pairs × 2 + 8 G–C pairs × 3.',
    'The dots, their size and their straight rows are symbols. The model does not show which atoms take part in each bond, or how long the bonds are.',
  ],
  nucleotide: [
    'A nucleotide is one building block of DNA: a sugar, a phosphate and a base.',
    'DNA is built from nucleotides. Each one has three parts: a phosphate group, a sugar and a base.',
    'Nucleotides link into a chain with sugars and phosphates taking turns. A nucleotide is named for its base. The highlighted one has {nameLower} ({b}).',
    'Each strand here has 18 nucleotides, so the model shows 36. The highlighted group is one sugar, its base and one phosphate.',
    'A nucleotide’s phosphate is attached to its sugar’s 5′ carbon. The model highlights one sugar, its base and one neighboring phosphate marker as a schematic grouping. On the partner strand, 5′ and 3′ run the other way, because the strands are antiparallel.',
    'Phosphates at the strands’ ends are not modeled, so the nucleotide at each 5′ end appears without one. The grouping is a teaching choice; the geometry is schematic.',
  ],
};

export function explain(sel, depth = 1) {
  if (!sel) return '';
  const d = Math.max(0, Math.min(5, depth | 0));
  const kind = sel.kind === 'bases' ? 'base' : sel.kind;
  let s = (T[kind] || T.helix)[d];
  const b = sel.strand != null && sel.pair != null ? baseAt(sel.strand, sel.pair) : sel.pair != null ? SEQ[sel.pair - 1] : null;
  if (b) {
    const p = PAIR[b];
    s = s.replaceAll('{name}', BASE_NAMES[b]).replaceAll('{nameLower}', BASE_NAMES[b].toLowerCase()).replaceAll('{b}', b)
      .replaceAll('{partnerName}', BASE_NAMES[p].toLowerCase()).replaceAll('{p}', p)
      .replaceAll('{family}', PURINES.has(b) ? 'purine' : 'pyrimidine')
      .replaceAll('{bonds}', String(bondsFor(b))).replaceAll('{pair}', `${b}–${p}`);
  }
  return s;
}
export const TEXT = T;

/* Guided tour: six stops. */
export const TOUR = [
  { sel: { kind: 'helix' }, heading: 'A twisted ladder' },
  { sel: { kind: 'sugar', strand: 0, pair: 8 }, heading: 'The sugar' },
  { sel: { kind: 'phosphate', strand: 0, pair: 5 }, heading: 'The phosphate group' },
  { sel: { kind: 'base_pair', pair: 13 }, heading: 'A base pair' },
  { sel: { kind: 'hydrogen_bonds', pair: 9 }, heading: 'Hydrogen bonds' },
  { sel: { kind: 'nucleotide', strand: 1, pair: 7 }, heading: 'One nucleotide' },
];

/* Base-pairing activity: build the partner strand for six bases at a time. */
export const SEGMENTS = [
  { from: 1, to: 6 },
  { from: 7, to: 12 },
  { from: 13, to: 18 },
];
export function check(pair, answer) {
  const given = String(answer || '').toUpperCase();
  const b = SEQ[pair - 1];
  const want = PAIR[b];
  if (!'ATGC'.includes(given) || given.length !== 1) return { ok: false, want, base: b, bonds: bondsFor(b), message: 'Choose A, T, G or C.' };
  if (given === want) {
    return { ok: true, want, base: b, bonds: bondsFor(b), message: `Yes. ${b} pairs with ${want}: ${bondsFor(b)} hydrogen bonds.` };
  }
  const hint = b === 'A' || b === 'T' ? 'A pairs with T.' : 'G pairs with C.';
  return { ok: false, want, base: b, bonds: bondsFor(b), message: `Not quite. ${b} cannot pair with ${given}. ${hint}` };
}
export function segmentBonds(seg) {
  let n = 0;
  for (let p = seg.from; p <= seg.to; p++) n += bondsFor(SEQ[p - 1]);
  return n;
}

/* Knowledge check. One right answer each; the explanation is shown either way. */
export const QUIZ = [
  { q: 'Which base pairs with adenine (A)?', options: ['Thymine (T)', 'Guanine (G)', 'Cytosine (C)', 'Another adenine (A)'], answer: 0,
    why: 'A always pairs with T, and G with C.' },
  { q: 'How many hydrogen bonds hold a G–C pair together?', options: ['1', '2', '3', '4'], answer: 2,
    why: 'G–C pairs have three hydrogen bonds; A–T pairs have two.' },
  { q: 'What makes up the sides (the backbone) of the DNA ladder?', options: ['Bases only', 'Sugars and phosphates', 'Hydrogen bonds', 'Proteins'], answer: 1,
    why: 'The backbone is sugar and phosphate taking turns. The bases are inside, like the rungs.' },
  { q: 'What are the three parts of a nucleotide?', options: ['Sugar, phosphate and a base', 'Two bases and a sugar', 'A phosphate and two sugars', 'A base and a hydrogen bond'], answer: 0,
    why: 'Each nucleotide has a phosphate group, a sugar (deoxyribose) and one of four bases.' },
  { q: 'In this model, what does one row of four small dots stand for?', options: ['Four hydrogen bonds', 'One hydrogen bond', 'Four atoms of hydrogen', 'One base'], answer: 1,
    why: 'Each row of four dots is a drawing of ONE hydrogen bond. A–T pairs show two rows; G–C pairs show three.' },
  { q: 'One strand reads 5′-ATGC-3′. What does the partner strand read, lined up underneath?', options: ['3′-ATGC-5′', '3′-TACG-5′', '3′-GCAT-5′', '3′-UACG-5′'], answer: 1,
    why: 'Pair each base (A–T, T–A, G–C, C–G). The partner strand runs the other way, so it is written 3′ to 5′.' },
];

export function grade(answers) {
  let right = 0;
  QUIZ.forEach((item, i) => { if (answers[i] === item.answer) right++; });
  return right;
}

export const SOURCES = [
  { label: 'OpenStax, Biology 2e, 14.2 “DNA Structure and Sequencing”', url: 'https://openstax.org/books/biology-2e/pages/14-2-dna-structure-and-sequencing' },
  { label: 'National Human Genome Research Institute, “Deoxyribonucleic Acid (DNA) Fact Sheet”', url: 'https://www.genome.gov/about-genomics/fact-sheets/Deoxyribonucleic-Acid-Fact-Sheet' },
];
