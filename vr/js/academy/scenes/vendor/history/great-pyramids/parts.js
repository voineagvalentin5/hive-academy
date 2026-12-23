// The parts of the Giza pyramid complex that a visitor can select, and what the lesson says about each.
//
// A selection is null, or
//   { kind: 'plateau' }                  the whole complex, as a map in light (hologram only)
//   { kind: 'pyramid', id }              id is 'khufu' (the Great Pyramid), 'khafre' or 'menkaure'
//   { kind: 'queens' }, { kind: 'queen', n }    the six small pyramids: n 1 to 3 are G1-a, G1-b, G1-c beside the Great Pyramid, 4 to 6 G3-a, G3-b, G3-c beside Menkaure's
//   { kind: 'sphinx' }                   the Great Sphinx
//   { kind: 'temples' }, { kind: 'temple', n }  Khafre's causeway (1), valley temple (2), the Sphinx Temple (3), his mortuary temple (4)
//   { kind: 'fields' }, { kind: 'field', n }    the fields of mastabas, the tombs of nobles: east (1) and west (2) of the Great Pyramid
//   { kind: 'inside' }                   the passages and chambers inside the Great Pyramid (hologram only; the view lights up the pyramid)
//
// The numbers come from the published figures listed in the lesson's table, and from the model's own file
// (model/giza-parts.json, made from the same layout code as the pictures). Every fact says which it is: "published" (a
// source gives it) or "model" (the model had to choose it, or worked it out).

const PYRAMIDS = ['khufu', 'khafre', 'menkaure'];
export const NAMES = {
  khufu: 'Great Pyramid (Khufu)', khafre: 'Pyramid of Khafre', menkaure: 'Pyramid of Menkaure',
};
const QUEEN_NAMES = ['G1-a', 'G1-b', 'G1-c', 'G3-a', 'G3-b', 'G3-c'];
const TEMPLE_NAMES = ['', 'Khafre’s causeway', 'Khafre’s valley temple', 'The Sphinx Temple', 'Khafre’s mortuary temple'];
const FIELD_NAMES = ['', 'Eastern field of tombs', 'Western field of tombs'];

export const key = (s) => {
  if (!s) return '';
  if (s.kind === 'pyramid') return `pyramid:${s.id}`;
  if (s.kind === 'queen' || s.kind === 'temple' || s.kind === 'field') return `${s.kind}:${s.n}`;
  return s.kind;
};
export const same = (a, b) => key(a) === key(b);

const COUNT = { queen: 6, temple: 4, field: 2 }; // the small pyramids, the temples and causeway, the fields of tombs

export function parse(text) {
  if (!text) return null;
  const [k, v] = text.split(':');
  if (k === 'pyramid' && PYRAMIDS.includes(v)) return { kind: 'pyramid', id: v };
  if (COUNT[k]) {
    const n = Number(v);
    return Number.isInteger(n) && n >= 1 && n <= COUNT[k] ? { kind: k, n } : null;
  }
  if (['plateau', 'queens', 'sphinx', 'temples', 'fields', 'inside'].includes(k)) return { kind: k };
  return null;
}

export function label(s) {
  if (!s) return '';
  switch (s.kind) {
    case 'plateau': return 'The Giza plateau';
    case 'pyramid': return NAMES[s.id];
    case 'queens': return 'Small pyramids';
    case 'queen': return `Small pyramid ${QUEEN_NAMES[s.n - 1]}`;
    case 'sphinx': return 'The Great Sphinx';
    case 'temples': return 'Temples and causeway';
    case 'temple': return TEMPLE_NAMES[s.n];
    case 'fields': return 'Tombs of nobles';
    case 'field': return FIELD_NAMES[s.n];
    default: return 'Inside the Great Pyramid';
  }
}

/** Can the ID map hold this (red, green, blue)? The viewer distrusts a map with any other value: some browsers add noise to what a canvas gives back. */
export const isCode = (r, g, b) => (r === 0 && g === 0 && b === 0)
  || ([1, 2, 3, 5].includes(r) && (g === 1 || g === 2) && b === 0)
  || (r === 4 && g === 1 && b >= 1 && b <= 6)
  || (r === 6 && g === 1 && b >= 1 && b <= 4)
  || (r === 7 && g === 1 && b >= 1 && b <= 2);

/** The selection that the ID map's code stands for: red is the monument, blue which one of several. */
export function fromCode(r, g, b) {
  if (r >= 1 && r <= 3) return { kind: 'pyramid', id: PYRAMIDS[r - 1] };
  if (r === 4) return b ? { kind: 'queen', n: b } : { kind: 'queens' };
  if (r === 5) return { kind: 'sphinx' };
  if (r === 6) return b ? { kind: 'temple', n: b } : { kind: 'temples' };
  if (r === 7) return b ? { kind: 'field', n: b } : { kind: 'fields' };
  return null;
}

/** The code (red, green, blue of the ID map, 0 for "any") that a selection lights up in the picture. The inside of the Great Pyramid lights up the pyramid. */
export function codeOf(s) {
  if (!s) return { r: 0, g: 0, b: 0 };
  switch (s.kind) {
    case 'pyramid': return { r: PYRAMIDS.indexOf(s.id) + 1, g: 0, b: 0 };
    case 'inside': return { r: 1, g: 0, b: 0 };
    case 'queens': return { r: 4, g: 0, b: 0 };
    case 'queen': return { r: 4, g: 0, b: s.n };
    case 'sphinx': return { r: 5, g: 0, b: 0 };
    case 'temples': return { r: 6, g: 0, b: 0 };
    case 'temple': return { r: 6, g: 0, b: s.n };
    case 'fields': return { r: 7, g: 0, b: 0 };
    case 'field': return { r: 7, g: 0, b: s.n };
    default: return { r: 0, g: 0, b: 0 }; // the plateau: the whole picture is the plateau, so nothing is singled out
  }
}

/**
 * The stepper under the view: null when there is nothing to step through, else the text to show, the selection before and
 * after this one, and the one "up" goes to. The three great pyramids go round in a circle; the small pyramids, the
 * temples and the fields of tombs each step through their own members.
 */
export function nav(s) {
  if (!s) return null;
  const circle = (list, text, up) => {
    const i = list.findIndex((x) => same(x, s));
    return { text, prev: list[(i + list.length - 1) % list.length], next: list[(i + 1) % list.length], up };
  };
  if (s.kind === 'pyramid') {
    const list = PYRAMIDS.map((id) => ({ kind: 'pyramid', id }));
    return circle(list, `Pyramid ${PYRAMIDS.indexOf(s.id) + 1} of 3`, null);
  }
  const groups = { queens: ['queen', 6, 'Small pyramids'], temples: ['temple', 4, 'Temples and causeway'], fields: ['field', 2, 'Tombs of nobles'] };
  const childOf = { queen: 'queens', temple: 'temples', field: 'fields' };
  if (groups[s.kind]) {
    const [child, n] = groups[s.kind];
    return { text: `${n} in all`, prev: { kind: child, n }, next: { kind: child, n: 1 }, up: null };
  }
  if (childOf[s.kind]) {
    const n = groups[childOf[s.kind]][1];
    const list = Array.from({ length: n }, (_, i) => ({ kind: s.kind, n: i + 1 }));
    return circle(list, `${s.n} of ${n}`, { kind: childOf[s.kind] });
  }
  return null;
}

/** Does the button for chip (a selection) show as pressed when s is selected? And is s one of the members of what the chip stands for? */
export const chipOn = (chip, s) => Boolean(s) && same(chip, s);
export const chipParent = (chip, s) => Boolean(s) && ((chip.kind === 'queens' && s.kind === 'queen') || (chip.kind === 'temples' && s.kind === 'temple') || (chip.kind === 'fields' && s.kind === 'field'));

const LEAD = {
  plateau: 'The pyramids stand on the Giza plateau, a shelf of limestone above the Nile’s floodplain. The three great pyramids lie along a line running from the north-east to the south-west, a few hundred metres apart. The Sphinx and the temples stand at the foot of the plateau, to the south-east of the Great Pyramid.',
  khufu: 'The Great Pyramid, the tallest and the oldest of the three, built for King Khufu. For more than 3,800 years it was the tallest structure in the world.',
  khafre: 'The second pyramid, built for King Khafre, a later king of the same dynasty. It is a little lower than the Great Pyramid but looks as tall, because it stands on higher ground and its sides are steeper. It is the one that still wears some of its smooth casing, near the top.',
  menkaure: 'The third pyramid, built for King Menkaure. It is much smaller: less than half the height of the other two. Its lowest courses were covered in granite, and some of it was left rough.',
  queens: 'Six small pyramids stand beside the great ones: three on the east side of the Great Pyramid, usually called the queens’ pyramids, and three beside Menkaure’s. They are thought to have been tombs for royal women, though sources disagree about whose.',
  queen: 'One of the small pyramids that stand beside the great ones.',
  sphinx: 'The Great Sphinx is a lion with a king’s head, carved from the plateau’s own rock at its eastern foot. It looks due east, over the floodplain. It is usually thought to show Khafre, though that is debated.',
  temples: 'Each pyramid had a temple against its east face, a long causeway running down the slope, and a valley temple at the edge of the floodplain. Only Khafre’s causeway and temples, and the Sphinx Temple, are shown here.',
  temple: 'Part of Khafre’s pyramid complex: the temples and the causeway that linked the pyramid with the floodplain below.',
  fields: 'Around the great pyramids lie fields of flat-topped tombs called mastabas, built for royal relatives and officials of the same dynasty, in rows like streets.',
  field: 'A field of mastabas, the flat-topped tombs of royal relatives and officials.',
  inside: 'The Great Pyramid is not solid. Passages lead to chambers inside it, and one passage runs down into the rock beneath. You cannot see them from outside, so the hologram cuts the pyramid open, from the side, to show them.',
};

/** The length of the model's causeway in whole metres, from the model's file (470 if the file has not loaded: the figure the layout gives). */
const causeway = (info) => Math.round(info && info.causeway ? info.causeway.length : 471.6);

/** What to show for a selection: { title, lead, facts: [{ kind: 'published' | 'model', text }], hidden }. */
export function describe(s, info, lesson, seen = true) {
  if (!s) return null;
  const f = [];
  const P = (text) => f.push({ kind: 'published', text });
  const M = (text) => f.push({ kind: 'model', text });
  let lead = LEAD[s.kind === 'pyramid' ? s.id : s.kind] || '';
  switch (s.kind) {
    case 'plateau':
      P('The plateau is about 60 m above sea level; the floodplain below it, in the pyramids’ time, was about 12 m');
      M('The Great Pyramid and Khafre’s are about 480 m apart, centre to centre, and Khafre’s and Menkaure’s about 465 m: worked out from their published coordinates');
      P('Khafre’s causeway, about 494 m long, climbs about 46 m from the valley temple to the pyramid');
      M('The ground in the model is shaped by the model, not surveyed');
      break;
    case 'pyramid':
      if (s.id === 'khufu') {
        P('Height 146.6 m when built, about 138.5 m now');
        P('Each side of the base about 230.3 m, sloping at about 51.8°');
        P('About 2.3 million blocks, about 2.5 tonnes each on average (estimates)');
        P('Built about 4,500 years ago, in the Fourth Dynasty (sources date it by decades)');
        M(`About ${info && info.pyramids ? info.pyramids.khufu.courses : 200} courses of stone, as the model counts them`);
        P('The white casing of Tura limestone is gone; a few stones of the lowest course are left');
      } else if (s.id === 'khafre') {
        P('Height 143.5 m when built, about 136.4 m now');
        P('Each side of the base about 215 m, sloping at about 53.1°, steeper than the Great Pyramid');
        P('Casing stones still cover the top of the pyramid');
        M('The rock under it is about 8 m higher than under the Great Pyramid: the model’s estimate');
      } else {
        P('Height 65.5 m when built, about 61 m now');
        P('Base about 104.6 m by 102.2 m; other sources give up to about 109 m (sources differ)');
        P('The lowest sixteen courses were granite; only some of them are left');
        P('Built around 2500 BC');
        M(`About ${info && info.pyramids ? info.pyramids.menkaure.courses : 85} courses of stone, as the model counts them; how much granite is left is the model’s drawing`);
      }
      break;
    case 'queens':
      P('The three beside the Great Pyramid (G1-a, G1-b, G1-c) are about 49.5, 50 and 46.25 m along each side of the base, and were about 30 m high');
      P('Of the three beside Menkaure’s pyramid (G3-a, G3-b, G3-c), G3-a is the largest; sources disagree about how much of the other two was ever built');
      M('Where they stand, how much of each is left, and the sizes of Menkaure’s three, are the model’s choices');
      break;
    case 'queen': {
      const t = QUEEN_NAMES[s.n - 1];
      if (s.n <= 3) {
        P(`${t}: about ${[49.5, 50, 46.25][s.n - 1]} m along each side of the base, about ${[30.25, 30, 29.6][s.n - 1]} m high when built`);
        P(['Thought to be the pyramid of Queen Hetepheres I', 'Thought to be the pyramid of Queen Meritites I, though one source gives another queen', 'Thought to be the pyramid of Queen Henutsen; it may have been left unfinished'][s.n - 1]);
        M('How much is left of it, and where it stands, are the model’s choices');
      } else {
        P(s.n === 4 ? `${t} is the largest of the three, and a true pyramid` : `${t}: sources disagree about how much of it was built`);
        M('Its size, and how much of it is left, are the model’s choices');
      }
      break;
    }
    case 'sphinx':
      P('About 73 m long');
      P('About 20 m high');
      P('About 19 m wide at the haunches');
      P('Carved from the plateau’s bedrock, with some blocks added');
      M('The model’s Sphinx is a simplified sculpture: its face, headdress and paws are the model’s own drawing');
      break;
    case 'temples':
      P('Khafre’s causeway is about 494 m long and climbs about 46 m');
      M(`The model’s causeway measures about ${causeway(info)} m, a little shorter, because the model places its valley temple closer`);
      M('The sizes and shapes of the three temples are the model’s choices');
      break;
    case 'temple':
      if (s.n === 1) {
        P('About 494 m long, climbing about 46 m from the valley temple to the pyramid');
        M(`The model’s causeway measures about ${causeway(info)} m, a little shorter, because the model places its valley temple closer`);
        M('Its width, walls and course are the model’s choices');
      } else if (s.n === 2) {
        P('It stood at the edge of the floodplain, at the foot of the causeway');
        M('Its size, about 45 m square, and its shape are the model’s choices');
      } else if (s.n === 3) {
        P('It stands in front of the Sphinx, on its east side');
        M('Its size, about 46 m square, and its shape are the model’s choices');
      } else {
        P('It stood against the east face of Khafre’s pyramid, at the top of the causeway');
        M('Its size, about 50 m by 110 m, and its shape are the model’s choices');
      }
      break;
    case 'fields':
    case 'field':
      P('Mastabas were the tombs of royal relatives and officials of the Fourth Dynasty');
      M('The pattern, the sizes and the number of tombs are the model’s: the real fields are denser and more irregular');
      break;
    default:
      P('King’s Chamber about 10.45 m by 5.2 m and 5.8 m high, all of pink granite');
      P('Grand Gallery about 47 m long and 8 to 9 m high, rising at about 26°');
      P('Queen’s Chamber about 5.7 m by 5.2 m and 6.1 m high');
      P('A passage descends about 58.5 m to an unfinished chamber in the rock, about 14 m by 7 m');
      P('Five low chambers above the King’s Chamber help to carry the weight over it');
      P('In 2017 a team found a void at least 30 m long above the Grand Gallery; what it is for is not known');
      M('Where each room sits in the model is approximate');
      lead = LEAD.inside;
      break;
  }
  return { title: label(s), lead, facts: f, hidden: !seen };
}

export const FOOT = 'A hologram of the 3D model, drawn from published dimensions. Where sources differ, the table below the lesson says so. Amber parts and amber measurements are the model’s own.';
export const foot = () => FOOT;
