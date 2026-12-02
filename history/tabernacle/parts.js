// The parts of the Tabernacle and its camp that a visitor can select, and what the lesson says about each.
//
// A selection is null, or
//   { kind: 'camp' }                       the whole camp as a plan: the tent in the middle, the Levites, the twelve tribes (hologram only)
//   { kind: 'court' }                      the court: hangings, pillars and bases
//   { kind: 'gate' }                       the screen across the court's entrance, on the east
//   { kind: 'tent' }                       the tent of meeting: its frame and four coverings
//   { kind: 'altar' }                      the altar of burnt offering
//   { kind: 'laver' }                      the bronze basin for washing
//   { kind: 'inside' }, { kind: 'item', n }   what is inside the tent: 1 the ark, 2 the altar of incense, 3 the table, 4 the lampstand, 5 the veil (hologram only)
//   { kind: 'levites' }, { kind: 'levite', n }   the Levites' camps round the tabernacle: 1 east (Moses, Aaron and his sons), 2 south, 3 west, 4 north
//   { kind: 'tribes' }, { kind: 'tribe', n }     the twelve tribes in four camps: 1 east, 2 south, 3 west, 4 north
//
// The sizes are given in cubits in the text (Exodus 25 to 27 and 30 to 40, Numbers 1 to 4); the length of the cubit is not, so
// every size in metres is the model's: it uses 0.4445 m. Every fact says which it is: "published" (the text gives it: the
// panel labels it "Scripture") or "model" (the model had to choose it, or worked it out).

export const ITEMS = ['The ark of the covenant', 'The altar of incense', 'The table of the bread of the Presence', 'The lampstand', 'The veil'];
const LEVITES = ['Moses, Aaron and his sons (east)', 'The Kohathites (south)', 'The Gershonites (west)', 'The Merarites (north)'];
const TRIBES = ['Judah, Issachar and Zebulun (east)', 'Reuben, Simeon and Gad (south)', 'Ephraim, Manasseh and Benjamin (west)', 'Dan, Asher and Naphtali (north)'];
const COUNT = { item: 5, levite: 4, tribe: 4 };
const SIMPLE = ['camp', 'court', 'gate', 'tent', 'altar', 'laver', 'inside', 'levites', 'tribes'];

export const key = (s) => {
  if (!s) return '';
  return COUNT[s.kind] ? `${s.kind}:${s.n}` : s.kind;
};
export const same = (a, b) => key(a) === key(b);

export function parse(text) {
  if (!text) return null;
  const [k, v] = text.split(':');
  if (COUNT[k]) {
    const n = Number(v);
    return Number.isInteger(n) && n >= 1 && n <= COUNT[k] ? { kind: k, n } : null;
  }
  return SIMPLE.includes(k) ? { kind: k } : null;
}

export function label(s) {
  if (!s) return '';
  switch (s.kind) {
    case 'camp': return 'The camp of Israel';
    case 'court': return 'The court';
    case 'gate': return 'The gate of the court';
    case 'tent': return 'The tent of meeting';
    case 'altar': return 'The altar of burnt offering';
    case 'laver': return 'The bronze basin';
    case 'inside': return 'Inside the tent';
    case 'item': return ITEMS[s.n - 1];
    case 'levites': return 'The Levites’ camps';
    case 'levite': return LEVITES[s.n - 1];
    case 'tribes': return 'The camps of the tribes';
    default: return TRIBES[s.n - 1];
  }
}

/** The selection that the ID map's code stands for: red is the part, green the kind of surface, blue which one of four. */
export function fromCode(r, g, b) {
  if (r === 1) return g === 2 ? { kind: 'gate' } : { kind: 'court' };
  if (r === 2) return { kind: 'tent' };
  if (r === 3) return { kind: 'altar' };
  if (r === 4) return { kind: 'laver' };
  if (r === 5) return b ? { kind: 'levite', n: b } : { kind: 'levites' };
  if (r === 6) return b ? { kind: 'tribe', n: b } : { kind: 'tribes' };
  return null;
}

/** The code (red, green, blue of the ID map, 0 for "any") that a selection lights up in the picture. What is inside the tent lights up the tent. */
export function codeOf(s) {
  if (!s) return { r: 0, g: 0, b: 0 };
  switch (s.kind) {
    case 'court': return { r: 1, g: 0, b: 0 };
    case 'gate': return { r: 1, g: 2, b: 0 };
    case 'tent': case 'inside': case 'item': return { r: 2, g: 0, b: 0 };
    case 'altar': return { r: 3, g: 0, b: 0 };
    case 'laver': return { r: 4, g: 0, b: 0 };
    case 'levites': return { r: 5, g: 0, b: 0 };
    case 'levite': return { r: 5, g: 0, b: s.n };
    case 'tribes': return { r: 6, g: 0, b: 0 };
    case 'tribe': return { r: 6, g: 0, b: s.n };
    default: return { r: 0, g: 0, b: 0 }; // the camp: the whole picture is the camp, so nothing is singled out
  }
}

/** Can the ID map hold this (red, green, blue)? The viewer distrusts a map with any other value: some browsers add noise to what a canvas gives back. */
export const isCode = (r, g, b) => (r === 0 && g === 0 && b === 0)
  || (r === 1 && (g === 1 || g === 2) && b === 0)
  || (r === 2 && (g === 1 || g === 2) && b === 0)
  || ((r === 3 || r === 4) && g === 1 && b === 0)
  || (r === 5 && g === 1 && b >= 1 && b <= 4)
  || (r === 6 && (g === 1 || g === 2) && b >= 1 && b <= 4);

/**
 * The stepper under the view: null when there is nothing to step through, else the text to show, the selection before and
 * after this one, and the one "up" goes to. The five things inside the tent, the four Levite camps and the four camps of the
 * tribes each go round in a circle.
 */
export function nav(s) {
  if (!s) return null;
  const groups = { inside: ['item', 5, 'Inside the tent'], levites: ['levite', 4, 'The Levites’ camps'], tribes: ['tribe', 4, 'The camps of the tribes'] };
  const childOf = { item: 'inside', levite: 'levites', tribe: 'tribes' };
  if (groups[s.kind]) {
    const [child, n] = groups[s.kind];
    return { text: `${n} in all`, prev: { kind: child, n }, next: { kind: child, n: 1 }, up: null };
  }
  if (childOf[s.kind]) {
    const n = COUNT[s.kind];
    const at = (k) => ({ kind: s.kind, n: ((s.n - 1 + k + n) % n) + 1 });
    return { text: `${s.n} of ${n}`, prev: at(-1), next: at(1), up: { kind: childOf[s.kind] } };
  }
  return null;
}

/** Does the button for chip (a selection) show as pressed when s is selected? And is s one of the members of what the chip stands for? */
export const chipOn = (chip, s) => Boolean(s) && same(chip, s);
export const chipParent = (chip, s) => Boolean(s) && ((chip.kind === 'inside' && s.kind === 'item') || (chip.kind === 'levites' && s.kind === 'levite') || (chip.kind === 'tribes' && s.kind === 'tribe'));

const LEAD = {
  camp: 'The camp of Israel in the wilderness, as the Book of Numbers lays it out: the tent of meeting in the middle, the Levites round it, and the twelve tribes beyond, three on each side, each under its own standard.',
  court: 'The court was a yard of white linen curtains hung on pillars, with the altar and the basin for washing inside it, and the tent at its western end. Its one entrance faced east, toward the sunrise.',
  gate: 'The only way in was a screen across the east side of the court, twenty cubits wide, woven in blue, purple and scarlet. The text calls it the work of an embroiderer.',
  tent: 'The tent of meeting, also called the tabernacle, stood at the western end of the court. It had a frame of gold-covered boards, roofed with four layers of cloth and skins, and was divided in two by a veil. From outside, a visitor saw only the outermost covering.',
  altar: 'The altar of burnt offering stood in the court just inside the gate, before the door of the tent. It was a hollow box of acacia wood, covered with bronze, with a horn at each corner and a grating of bronze halfway down. The text has the people’s offerings burned on it.',
  laver: 'Between the altar and the tent stood a bronze basin, where Aaron and his sons washed their hands and feet before they went into the tent or came to the altar. The text says it was made from the bronze mirrors of the women who served at the entrance.',
  inside: 'The tent was divided into two rooms by a veil: the Holy Place, twenty cubits long, with the table, the lampstand and the altar of incense, and behind the veil the Most Holy Place, a cube ten cubits on each side, with the ark of the covenant. Only the priests went into the first, and only the high priest, once a year, into the second. You cannot see in from outside, so the hologram cuts the tent open from the side.',
  item1: 'The ark of the covenant was a gold-covered chest that held the stone tablets of the law. Its lid, the mercy seat, had two golden cherubim at its ends, their wings spread over it. It stood in the Most Holy Place.',
  item2: 'The altar of incense was a small gold-covered altar that stood in the Holy Place, in front of the veil, where the priest burned incense morning and evening.',
  item3: 'The table of the bread of the Presence stood on the north side of the Holy Place. Twelve loaves lay on it, set out fresh every sabbath.',
  item4: 'The lampstand stood on the south side of the Holy Place, opposite the table: a single piece of beaten gold, with a central shaft, three branches on each side and seven lamps.',
  item5: 'The veil was a curtain of blue, purple and scarlet yarn and fine linen, with cherubim worked into it, hung on four pillars. It divided the Holy Place from the Most Holy Place.',
  levites: 'The tribe of Levi was not counted with the others. Its families camped round the tabernacle, between it and the other tribes, and had charge of it: they took it down, carried it and set it up.',
  levite1: 'Moses, Aaron and Aaron’s sons camped on the east side of the tabernacle, in front of its gate. Aaron’s sons were the priests.',
  levite2: 'The Kohathites camped on the south side. They carried the holiest things: the ark, the table, the lampstand, the altars and the vessels of the sanctuary.',
  levite3: 'The Gershonites camped on the west side, behind the tent. They had charge of its coverings, its screens and the hangings of the court.',
  levite4: 'The Merarites camped on the north side. They had charge of the frames, the crossbars, the pillars and the bases.',
  tribes: 'The twelve tribes of Israel camped in four groups of three round the tabernacle, some distance from it, each man by the standard of his family. They also marched in this order when the cloud lifted.',
  tribe1: 'Judah’s camp, with Issachar and Zebulun, lay on the east, toward the sunrise, and set out first.',
  tribe2: 'Reuben’s camp, with Simeon and Gad, lay on the south and set out second.',
  tribe3: 'Ephraim’s camp, with Manasseh and Benjamin, lay on the west, behind the tabernacle, and set out third.',
  tribe4: 'Dan’s camp, with Asher and Naphtali, lay on the north and set out last.',
};

/** The length of the model's cubit in centimetres, to one decimal place, from the model's file (44.5 if the file has not loaded). */
const cm = (info) => (Math.round((info && info.cubit ? info.cubit : 0.4445) * 1000) / 10).toString();
/** A size in cubits as metres, to one decimal place, with the model's cubit. */
const metres = (cubits, info) => (Math.round(cubits * (info && info.cubit ? info.cubit : 0.4445) * 10) / 10).toString();

/** What to show for a selection: { title, lead, facts: [{ kind: 'published' | 'model', text }], hidden }. */
export function describe(s, info, lesson, seen = true) {
  if (!s) return null;
  const f = [];
  const P = (text) => f.push({ kind: 'published', text });
  const M = (text) => f.push({ kind: 'model', text });
  const CUBIT = () => M(`The text gives every size in cubits, not metres. The model takes a cubit as ${cm(info)} cm (17.5 inches), so every size in metres here is the model’s`);
  let lead = LEAD[s.kind === 'item' || s.kind === 'levite' || s.kind === 'tribe' ? s.kind + s.n : s.kind] || '';
  switch (s.kind) {
    case 'camp':
      P('Four camps of three tribes each: Judah, Issachar and Zebulun on the east; Reuben, Simeon and Gad on the south; Ephraim, Manasseh and Benjamin on the west; Dan, Asher and Naphtali on the north (Numbers 2:3 to 31)');
      P('The men of twenty and older counted: 603,550 in all; the four camps held 186,400, 151,450, 108,100 and 157,600 (Numbers 2:9 to 32)');
      P('The Levites, counted separately, camped in the middle round the tabernacle (Numbers 1:50 to 53, 3:21 to 38)');
      P('Each camp lay “some distance” from the tent (Numbers 2:2): the text does not say how far');
      M('The size of the camp and the number and shape of its tents are the model’s: a few hundred tents stand for more than 600,000 men and their families');
      M('The distances, the black goat-hair tents and the plain coloured banners are the model’s too; the text gives no design for a tribe’s standard');
      break;
    case 'court':
      P('100 cubits long on the south and north sides and 50 on the east and west, hangings of fine twisted linen 5 cubits high (Exodus 27:9 to 18)');
      P('Twenty pillars on each long side and ten on each short side, on bronze bases, with silver hooks and bands (Exodus 27:10 to 17)');
      P('The entrance is on the east side, toward the sunrise (Exodus 27:13)');
      M(`${metres(100, info)} m by ${metres(50, info)} m, with a cubit of ${cm(info)} cm`);
      M('The pillars stand 5 cubits apart, the model’s spacing; the size of a pillar is not given');
      break;
    case 'gate':
      P('A screen 20 cubits long, of blue, purple and scarlet yarn and fine twisted linen, the work of an embroiderer (Exodus 27:16)');
      P('Four pillars on four bases (Exodus 27:16); the hangings on each side of it are 15 cubits long, each with three pillars (Exodus 27:14 to 15)');
      M('The pattern woven into it is the model’s: the text says only that it was embroidered');
      CUBIT();
      break;
    case 'tent':
      P('20 frames on the south side, 20 on the north and 6 on the west, with two more at the corners: 48 frames of acacia wood covered with gold, each 10 cubits high and 1.5 cubits wide (Exodus 26:15 to 29)');
      P('Each frame stands on two silver bases: 96 in all (Exodus 26:19 to 25). Five crossbars run along each side and the back (Exodus 26:26 to 28)');
      P('Four coverings: ten curtains of fine linen with cherubim, each 28 by 4 cubits; eleven curtains of goat hair, each 30 by 4 cubits; a covering of ram skins dyed red; and a covering of fine leather (Exodus 26:1 to 14)');
      P('Five pillars of acacia wood, covered with gold and on bronze bases, hold the screen across the door (Exodus 26:36 to 37)');
      M('The tent is 30 cubits long and 10 high; its width, 10 cubits, is worked out from the frames at the back, as most readers do, and is not stated');
      M('The thickness of a frame, the place of the tent in the court and the roof, which the model makes flat, are the model’s choices; the Hebrew word for the outer leather is uncertain, and the model draws a dark hide');
      CUBIT();
      break;
    case 'altar':
      P('5 cubits long, 5 cubits wide and 3 cubits high, of acacia wood covered with bronze, with a horn at each corner (Exodus 27:1 to 2)');
      P('Its pots, shovels, basins, forks and fire pans were of bronze, and a grating of bronze network hung under a ledge, halfway up (Exodus 27:3 to 5)');
      P('It stood before the door of the tent of meeting (Exodus 40:6)');
      M('Its exact place in the court and the shape of the grating are the model’s');
      CUBIT();
      break;
    case 'laver':
      P('A basin and a stand of bronze, between the tent and the altar, with water for the priests to wash their hands and feet (Exodus 30:17 to 21, 40:7)');
      P('Made from the bronze mirrors of the women who served at the entrance of the tent (Exodus 38:8)');
      M('The text gives no size and no shape for it: the model draws a round basin 2 cubits across on a short stand');
      break;
    case 'inside':
      P('The veil divides the Holy Place from the Most Holy Place (Exodus 26:33)');
      P('The table stands on the north side, the lampstand on the south, opposite it (Exodus 26:35); the altar of incense is in front of the veil (Exodus 30:6)');
      P('The ark stands behind the veil, in the Most Holy Place (Exodus 26:33 to 34)');
      M('The Holy Place is 20 cubits long and the Most Holy Place a cube of 10, as the veil is hung 10 cubits from the back; the text gives the place of the veil, not the sizes of the rooms');
      M('Where each piece stands in its room is the model’s; the text says only “in front of” and “on the side”');
      break;
    case 'item':
      if (s.n === 1) {
        P('2.5 cubits long, 1.5 wide and 1.5 high, of acacia wood covered with pure gold inside and out, with a gold molding round it (Exodus 25:10 to 11)');
        P('Four gold rings and two poles of gold-covered acacia wood, to carry it; the poles stay in the rings (Exodus 25:12 to 15)');
        P('The mercy seat, a lid of pure gold 2.5 cubits by 1.5, with a golden cherub at each end, facing one another, wings spread upward (Exodus 25:17 to 20)');
        P('The testimony, the tablets of the law, was placed in the ark (Exodus 25:16, 21)');
        M('The shape of the cherubim and the length of the poles are the model’s: the text does not describe them');
      } else if (s.n === 2) {
        P('1 cubit long, 1 wide and 2 high, of acacia wood covered with pure gold, with horns of one piece with it (Exodus 30:1 to 3)');
        P('It stands in front of the veil, and incense is burned on it every morning and evening (Exodus 30:6 to 8)');
        M('Its exact place in front of the veil, and the shape of its horns and rim, are the model’s');
      } else if (s.n === 3) {
        P('2 cubits long, 1 wide and 1.5 high, of acacia wood covered with pure gold, with a gold molding and a rim a handbreadth wide (Exodus 25:23 to 25)');
        P('The bread of the Presence lies on it always (Exodus 25:30); twelve loaves, in two rows of six (Leviticus 24:5 to 6)');
        M('The length of the table’s legs and the shape of the loaves are the model’s');
      } else if (s.n === 4) {
        P('Made of one piece of pure gold, beaten work: a shaft and six branches, three on each side, with cups like almond blossoms (Exodus 25:31 to 36)');
        P('Seven lamps; the whole, with its tools, from a talent of pure gold (Exodus 25:37 to 39)');
        M('The text gives no height: the model draws it 3 cubits high, with the branches curving up to the height of the shaft');
      } else {
        P('Blue, purple and scarlet yarn and fine twisted linen, with cherubim worked into it (Exodus 26:31)');
        P('Hung from gold hooks on four pillars of acacia wood covered with gold, on four silver bases (Exodus 26:32)');
        M('Where along the pillars the veil hangs, and its pattern, are the model’s');
      }
      break;
    case 'levites':
      P('Moses and Aaron and his sons camped on the east; the Kohathites on the south; the Gershonites on the west; the Merarites on the north (Numbers 3:23, 29, 35, 38)');
      P('The Levites counted: 7,500 Gershonites, 8,600 Kohathites and 6,200 Merarites, and the text gives their total as 22,000 (Numbers 3:22, 28, 34, 39)');
      M('The three numbers add up to 22,300, not 22,000: the text itself, and so the lesson, gives both');
      M('How many tents each Levite camp has, and where, is the model’s');
      break;
    case 'levite': {
      const n = s.n;
      if (n === 1) P('Moses, Aaron and his sons: “on the east, before the tabernacle toward the sunrise”, who keep charge of the sanctuary for Israel (Numbers 3:38)');
      if (n === 2) P('The Kohathites, 8,600 males a month old and upward, camp on the south side (Numbers 3:28 to 29); they carry the ark, the table, the lampstand, the altars and the vessels (Numbers 3:31)');
      if (n === 3) P('The Gershonites, 7,500 males a month old and upward, camp on the west, behind the tabernacle (Numbers 3:22 to 23); they care for the tent, its coverings, the screens and the hangings of the court (Numbers 3:25 to 26)');
      if (n === 4) P('The Merarites, 6,200 males a month old and upward, camp on the north side (Numbers 3:34 to 35); they care for the frames, bars, pillars and bases (Numbers 3:36 to 37)');
      M('The number, size and arrangement of the tents are the model’s');
      break;
    }
    case 'tribes':
      P('The twelve tribes, in four camps, “each by his own standard, with the banners of their fathers’ houses” (Numbers 2:2)');
      P('The camps set out in order: Judah first, Reuben second, Ephraim third and Dan last (Numbers 2:9, 16, 24, 31)');
      M('The plain banners, one colour for each camp, are the model’s: the text gives no design for a standard');
      M('Each group of three tribes is drawn as about 125 tents round three standards; the real camps would have been far larger');
      break;
    default: {
      const n = s.n;
      const camp = [
        ['Judah 74,600, Issachar 54,400 and Zebulun 57,400: 186,400 in all, under Nahshon son of Amminadab (Numbers 2:3 to 9)', 'Judah’s camp sets out first'],
        ['Reuben 46,500, Simeon 59,300 and Gad 45,650: 151,450 in all, under Elizur son of Shedeur (Numbers 2:10 to 16)', 'The camp of Reuben sets out second'],
        ['Ephraim 40,500, Manasseh 32,200 and Benjamin 35,400: 108,100 in all, under Elishama son of Ammihud (Numbers 2:18 to 24)', 'Ephraim’s camp sets out third'],
        ['Dan 62,700, Asher 41,500 and Naphtali 53,400: 157,600 in all, under Ahiezer son of Ammishaddai (Numbers 2:25 to 31)', 'Dan’s camp sets out last, at the rear'],
      ][n - 1];
      P(camp[0]);
      P(camp[1] + ` (Numbers 2:${[9, 16, 24, 31][n - 1]})`);
      M('The tents, the banner and its colour are the model’s');
    }
  }
  return { title: label(s), lead, facts: f, hidden: !seen };
}

export const FOOT = 'A hologram of the 3D model, drawn from the sizes the text gives in cubits. Where the text is silent the model chooses, and says so: amber parts and amber measurements are the model’s own.';
export const foot = () => FOOT;
