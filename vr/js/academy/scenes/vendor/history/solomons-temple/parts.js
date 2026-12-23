// The parts of Solomon’s Temple and its neighbours that a visitor can select, and what the lesson says about each.
//
// A selection is null, or
//   { kind: 'complex' }                          the whole hill as a plan: the house, its court, and Solomon’s buildings (hologram only)
//   { kind: 'house' }                            the house: its walls, windows and roof
//   { kind: 'porch' }                            the porch across the front of the house, on the east
//   { kind: 'chambers' }                         the three storeys of side chambers built against the house
//   { kind: 'pillars' }, { kind: 'pillar', n }   the two bronze pillars: 1 Jachin (south), 2 Boaz (north)
//   { kind: 'altar' }                            the bronze altar in the court
//   { kind: 'sea' }                              the Sea: a great bronze basin on twelve oxen
//   { kind: 'stands' }, { kind: 'stand', n }     the ten stands with their basins: 1 to 5 on the south side, 6 to 10 on the north
//   { kind: 'court' }                            the court’s wall, gate and pavement
//   { kind: 'palace' }, { kind: 'building', n }  Solomon’s own buildings: 1 the House of the Forest of Lebanon, 2 the Hall of Pillars and the Hall of the Throne, 3 the king’s house and Pharaoh’s daughter’s
//   { kind: 'inside' }, { kind: 'item', n }      what is inside the house: 1 the inner sanctuary, 2 the cherubim, 3 the ark, 4 the altar of incense, 5 the lampstands (hologram only)
//
// The sizes are given in cubits in the text (1 Kings 6 to 8, 2 Chronicles 3 and 4); the length of the cubit is not, so every size in
// metres is the model’s: it uses 0.4445 m. Every fact says which it is: "published" (the text gives it: the panel labels it
// "Scripture") or "model" (the model had to choose it, or worked it out).

export const ITEMS = ['The inner sanctuary', 'The two cherubim', 'The ark of the covenant', 'The altar of incense', 'The ten lampstands'];
const BUILDINGS = ['The House of the Forest of Lebanon', 'The Hall of Pillars and the Hall of the Throne', 'The king’s house and Pharaoh’s daughter’s'];
const PILLARS = ['Jachin (south)', 'Boaz (north)'];
const COUNT = { pillar: 2, stand: 10, building: 3, item: 5 };
const SIMPLE = ['complex', 'house', 'porch', 'chambers', 'pillars', 'altar', 'sea', 'stands', 'court', 'palace', 'inside'];
const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth'];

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
    case 'complex': return 'The temple and Solomon’s buildings';
    case 'house': return 'The house';
    case 'porch': return 'The porch';
    case 'chambers': return 'The side chambers';
    case 'pillars': return 'The two bronze pillars';
    case 'pillar': return PILLARS[s.n - 1];
    case 'altar': return 'The bronze altar';
    case 'sea': return 'The Sea';
    case 'stands': return 'The ten stands';
    case 'stand': return `Stand ${s.n} (${s.n <= 5 ? 'south' : 'north'})`;
    case 'court': return 'The court';
    case 'palace': return 'Solomon’s buildings';
    case 'building': return BUILDINGS[s.n - 1];
    case 'inside': return 'Inside the house';
    default: return ITEMS[s.n - 1];
  }
}

/** The selection that the ID map's code stands for: red is the part, green the kind of surface, blue which one of a group. */
export function fromCode(r, g, b) {
  if (r === 1) return g === 2 ? { kind: 'chambers' } : g === 3 ? { kind: 'porch' } : { kind: 'house' };
  if (r === 2) return b ? { kind: 'pillar', n: b } : { kind: 'pillars' };
  if (r === 3) return { kind: 'altar' };
  if (r === 4) return { kind: 'sea' };
  if (r === 5) return b ? { kind: 'stand', n: b } : { kind: 'stands' };
  if (r === 6) return { kind: 'court' };
  if (r === 7) return b ? { kind: 'building', n: b } : { kind: 'palace' };
  return null;
}

/** The code (red, green, blue of the ID map, 0 for "any") that a selection lights up in the picture. What is inside lights up the whole house. */
export function codeOf(s) {
  if (!s) return { r: 0, g: 0, b: 0 };
  switch (s.kind) {
    case 'house': return { r: 1, g: 1, b: 0 };
    case 'chambers': return { r: 1, g: 2, b: 0 };
    case 'porch': return { r: 1, g: 3, b: 0 };
    case 'inside': case 'item': return { r: 1, g: 0, b: 0 };
    case 'pillars': return { r: 2, g: 0, b: 0 };
    case 'pillar': return { r: 2, g: 0, b: s.n };
    case 'altar': return { r: 3, g: 0, b: 0 };
    case 'sea': return { r: 4, g: 0, b: 0 };
    case 'stands': return { r: 5, g: 0, b: 0 };
    case 'stand': return { r: 5, g: 0, b: s.n };
    case 'court': return { r: 6, g: 0, b: 0 };
    case 'palace': return { r: 7, g: 0, b: 0 };
    case 'building': return { r: 7, g: 0, b: s.n };
    default: return { r: 0, g: 0, b: 0 }; // the whole hill: the picture is all of it, so nothing is singled out
  }
}

/** Can the ID map hold this (red, green, blue)? The viewer distrusts a map with any other value: some browsers add noise to what a canvas gives back. */
export const isCode = (r, g, b) => (r === 0 && g === 0 && b === 0)
  || (r === 1 && g >= 1 && g <= 3 && b === 0)
  || (r === 2 && g === 1 && (b === 1 || b === 2))
  || ((r === 3 || r === 4) && g === 1 && b === 0)
  || (r === 5 && g === 1 && b >= 1 && b <= 10)
  || (r === 6 && (g === 1 || g === 2) && b === 0)
  || (r === 7 && g === 1 && b >= 1 && b <= 3);

/**
 * The stepper under the view: null when there is nothing to step through, else the text to show, the selection before and
 * after this one, and the one "up" goes to. The two pillars, the ten stands, the three buildings and the five things inside
 * the house each go round in a circle.
 */
export function nav(s) {
  if (!s) return null;
  const groups = { pillars: ['pillar', 2], stands: ['stand', 10], palace: ['building', 3], inside: ['item', 5] };
  const childOf = { pillar: 'pillars', stand: 'stands', building: 'palace', item: 'inside' };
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
export const chipParent = (chip, s) => Boolean(s) && ((chip.kind === 'pillars' && s.kind === 'pillar') || (chip.kind === 'stands' && s.kind === 'stand')
  || (chip.kind === 'palace' && s.kind === 'building') || (chip.kind === 'inside' && s.kind === 'item'));

const LEAD = {
  complex: 'Solomon’s temple stood on a hill in Jerusalem, with its court round it and, beside it, the buildings Solomon put up for himself. The Books of Kings and Chronicles give the sizes of the house and of the bronze work; the rest the model builds as the text allows.',
  house: 'The house was a long hall of cut stone with a roof of cedar. Two rooms lay inside it: the nave, where the priests served, and at the west end the inner sanctuary, the Most Holy Place, where the ark of the covenant stood. The porch and the side chambers were built against it.',
  porch: 'The porch stood across the front of the house, on the east, as wide as the house itself. The two bronze pillars were set up at its front.',
  chambers: 'Three storeys of small rooms were built against the north, south and west walls of the house. Each storey was broader than the one below, because the wall of the house stepped in as it rose and the beams rested on the ledges instead of being built into it.',
  pillars: 'Two pillars of cast bronze stood at the front of the porch, each with a capital worked like lilies and hung with chains and pomegranates. Solomon named the one on the south Jachin and the one on the north Boaz.',
  pillar1: 'Jachin stood on the south side of the porch. The text calls it the pillar on the right; the English Standard Version reads that as the south.',
  pillar2: 'Boaz stood on the north side of the porch, the pillar on the left in the text.',
  altar: 'The bronze altar stood in the court, in front of the house, where the offerings were burned. It was four times as wide as the altar of the tabernacle.',
  sea: 'The Sea was a huge round basin of cast bronze for the priests to wash in. It stood on twelve bronze oxen at the south-east corner of the house, and its brim was shaped like the flower of a lily.',
  stands: 'Ten bronze stands on wheels stood by the house, five on the south side and five on the north. Each carried a bronze basin, in which the burnt offerings were rinsed.',
  stand: 'One of the ten bronze stands that stood beside the house. Each was a square bronze cart on four wheels, carrying a basin four cubits across.',
  court: 'The court was a walled yard round the house and the altar. The wall had three courses of hewn stone and one of cedar beams. The text speaks of an inner court, the court of the priests, and a great court round all the buildings.',
  palace: 'Solomon took thirteen years over his own buildings, nearly twice as long as the seven he took for the house of the Lord. All were of costly stone cut to size, and they stood together in a great court.',
  building1: 'The House of the Forest of Lebanon was a hall of cedar and stone, one hundred cubits long, standing on rows of cedar pillars with cedar beams on top. The text does not say what it was used for.',
  building2: 'The Hall of Pillars had a porch of pillars in front of it. Beside it was the Hall of the Throne, also called the Hall of Judgment, where the king gave judgment, finished in cedar from floor to rafters.',
  building3: 'The king lived in a house in another court, behind the hall, built in the same way. Solomon built a house like it for Pharaoh’s daughter, whom he had married.',
  inside: 'The house was divided into two rooms: the nave, forty cubits long, and the inner sanctuary, twenty cubits each way, at the west end. The inside was lined with cedar and overlaid with gold. You cannot see in from outside, so the hologram cuts the house open from the side.',
  item1: 'The inner sanctuary, the Most Holy Place, was a perfect cube, twenty cubits long, wide and high, overlaid with pure gold. It held the ark of the covenant under two great cherubim.',
  item2: 'Two cherubim of olivewood, overlaid with gold, stood in the inner sanctuary, each ten cubits high. Their wings reached from wall to wall and met in the middle of the room, over the ark.',
  item3: 'The ark of the covenant held the two tablets of stone. The priests brought it into the inner sanctuary when the house was finished and set it under the wings of the cherubim.',
  item4: 'An altar of cedar overlaid with gold belonged to the inner sanctuary. It is usually taken to be the altar of incense, and the model stands it just in front of the doorway.',
  item5: 'Ten lampstands of pure gold stood in the nave in front of the inner sanctuary, five on the south side and five on the north.',
};

/** The length of the model's cubit in centimetres, to one decimal place, from the model's file (44.5 if the file has not loaded). */
const cm = (info) => (Math.round((info && info.cubit ? info.cubit : 0.4445) * 1000) / 10).toString();
/** A size in metres as cubits, to the nearest whole cubit. */
const cubitsOf = (m, info) => Math.round(m / (info && info.cubit ? info.cubit : 0.4445)).toString();

/** What to show for a selection: { title, lead, facts: [{ kind: 'published' | 'model', text }], hidden }. */
export function describe(s, info, lesson, seen = true) {
  if (!s) return null;
  const f = [];
  const P = (text) => f.push({ kind: 'published', text });
  const M = (text) => f.push({ kind: 'model', text });
  const CUBIT = () => M(`The text gives every size in cubits, not metres. The model takes a cubit as ${cm(info)} cm (17.5 inches), so every size in metres here is the model’s; 2 Chronicles 3:3 speaks of “cubits of the old standard”, which does not say how long that was`);
  const lead = LEAD[s.kind + (COUNT[s.kind] ? s.n : '')] || LEAD[s.kind] || '';
  switch (s.kind) {
    case 'complex':
      P('The house was begun in the fourth year of Solomon’s reign and finished in the eleventh: seven years (1 Kings 6:1, 37 to 38)');
      P('Solomon spent thirteen years on his own house (1 Kings 7:1)');
      P('It stood on Mount Moriah, where the Lord had appeared to David, on the threshing floor of Ornan the Jebusite (2 Chronicles 3:1)');
      P('Hiram of Tyre, a worker in bronze, made the two pillars, the Sea, the stands and the bowls and tools (1 Kings 7:13 to 14, 40 to 45)');
      M('The hill, the platform, the size of the court and the places of the altar, the Sea, the stands and Solomon’s buildings are the model’s: the text gives none of them');
      M('Nothing of Solomon’s temple has been found, so there is no plan to check the model against');
      CUBIT();
      break;
    case 'house':
      P('60 cubits long, 20 wide and 30 high (1 Kings 6:2)');
      P('Built of stone cut at the quarry, so that no hammer or axe or tool of iron was heard in the house while it was being built (1 Kings 6:7)');
      P('Windows with recessed frames (1 Kings 6:4); a ceiling of beams and planks of cedar (1 Kings 6:9)');
      P('Inside, the walls were lined with cedar, carved with gourds and open flowers, and overlaid with gold (1 Kings 6:15 to 22)');
      M('The thickness of the walls, the number and places of the windows and the flat roof are the model’s: the text does not give them');
      M('The text does not say which way the front faced: the model faces it east, toward the sunrise, as most readers do, with the inner sanctuary at the west end');
      CUBIT();
      break;
    case 'porch':
      P('20 cubits long, the width of the house, and 10 cubits deep in front of it (1 Kings 6:3)');
      P('2 Chronicles gives its height as 120 cubits (2 Chronicles 3:4); some manuscripts and translations read 20');
      P('The two bronze pillars were set up at the porch (1 Kings 7:21)');
      M('1 Kings gives no height: the model draws the porch as high as the house, 30 cubits, and does not draw a tower of 120');
      M('The thickness of its side walls, its roof and the places of the pillars at its front are the model’s');
      CUBIT();
      break;
    case 'chambers':
      P('Built against the walls of the house all round: three storeys, 5 cubits broad in the lowest, 6 in the middle and 7 in the third (1 Kings 6:5 to 6)');
      P('Each storey was 5 cubits high, joined to the house with timbers of cedar (1 Kings 6:10)');
      P('The wall of the house stepped in, so that the beams were not built into it (1 Kings 6:6)');
      P('The entrance to the lowest storey was on the south side, with stairs up to the middle and the third storeys (1 Kings 6:8)');
      M('The wall steps in 4, 3 and 2 cubits at the three storeys: the text says only that there were “offsets”');
      M('The model draws each storey as one long room, and leaves out the doorway and the stairs');
      CUBIT();
      break;
    case 'pillars':
      P('Two pillars of cast bronze, each 18 cubits high and a line of 12 cubits round (1 Kings 7:15)');
      P('A capital of cast bronze 5 cubits high on each, with lattices of checker work, wreaths of chain work and 200 pomegranates in two rows (1 Kings 7:16 to 20)');
      P('One was set up on the south and named Jachin, the other on the north and named Boaz (1 Kings 7:21)');
      P('The text gives other numbers too: 35 cubits for the pillars (2 Chronicles 3:15) and 3 cubits for a capital (2 Kings 25:17)');
      M('The model draws 18 cubits and a capital of 5, as 1 Kings 7:15 and 16 give them');
      M('The lily-work and the chain work are the model’s drawing, and it has about 56 pomegranates on each pillar, not 200');
      CUBIT();
      break;
    case 'pillar':
      P(`${s.n === 1 ? 'Jachin was the pillar on the south' : 'Boaz was the pillar on the north'}, set up at the porch (1 Kings 7:21; 2 Chronicles 3:17)`);
      P('18 cubits high and 12 round, with a capital of 5 cubits (1 Kings 7:15 to 16)');
      M('The Hebrew says “right” and “left”; the English Standard Version reads them as south and north, and the model does too');
      M('The model draws the shaft plain and the capital as lily-work with two rows of pomegranates');
      CUBIT();
      break;
    case 'altar':
      P('A bronze altar, 20 cubits long, 20 wide and 10 high (2 Chronicles 4:1)');
      P('When the house was dedicated, the bronze altar was too small to take the offerings, so Solomon made holy the middle of the court (1 Kings 8:64)');
      M('Its place in the court, its stepped top and its ramp are the model’s: the text gives no shape');
      CUBIT();
      break;
    case 'sea':
      P('Round, 10 cubits from brim to brim, 5 high, and a line of 30 cubits measured its circumference (1 Kings 7:23)');
      P('A handbreadth thick, its brim like the brim of a cup, like the flower of a lily (1 Kings 7:26)');
      P('Under the brim were gourds in two rows, cast with it (1 Kings 7:24); the Hebrew of 2 Chronicles 4:3 has oxen');
      P('It stood on twelve oxen, three facing each of north, west, south and east, their hindquarters turned inward (1 Kings 7:25)');
      P('It held 2,000 baths (1 Kings 7:26); 2 Chronicles 4:5 says 3,000');
      P('It stood at the south-east corner of the house (1 Kings 7:39), and the priests washed in it (2 Chronicles 4:6)');
      M('A circle 10 cubits across is about 31.4 cubits round, not 30: the model draws the 10 cubits');
      M('The shape of the oxen and of the gourds is the model’s: the text does not describe them');
      CUBIT();
      break;
    case 'stands':
      P('Ten stands of bronze, each 4 cubits long, 4 wide and 3 high (1 Kings 7:27)');
      P('Panels with lions, oxen and cherubim on them, and four bronze wheels, each a cubit and a half high (1 Kings 7:28 to 32)');
      P('On each, a basin of bronze 4 cubits across, holding 40 baths (1 Kings 7:38)');
      P('Five stands on the south side of the house and five on the north (1 Kings 7:39); the burnt offerings were rinsed in the basins (2 Chronicles 4:6)');
      M('The panels are drawn plain: the lions, oxen and cherubim are not');
      M('The two rows of five stand beside the house, 10 cubits apart: the text gives no places');
      CUBIT();
      break;
    case 'stand': {
      const side = s.n <= 5 ? 'south' : 'north';
      P(`One of five stands on the ${side} side of the house, 4 cubits long, 4 wide and 3 high, with a basin of 4 cubits that held 40 baths (1 Kings 7:27, 38 to 39)`);
      P('Four bronze wheels, each a cubit and a half high (1 Kings 7:32)');
      M(`The numbering is the model’s: this is the ${ORDINAL[(s.n - 1) % 5]} from the west on the ${side} side`);
      M('The panels are drawn plain, without the lions, oxen and cherubim');
      CUBIT();
      break;
    }
    case 'court': {
      const L = info && info.court ? cubitsOf(info.court.x1 - info.court.x0, info) : '176';
      const W = info && info.court ? cubitsOf(info.court.y1 - info.court.y0, info) : '96';
      P('The inner court was built with three courses of hewn stone and one course of cedar beams (1 Kings 6:36)');
      P('The great court round Solomon’s buildings was built the same way (1 Kings 7:12)');
      P('There was a court of the priests and a great court, with doors overlaid with bronze (2 Chronicles 4:9)');
      M(`The text gives no size for the court: the model’s is ${L} cubits long and ${W} wide, with a gate on the east, a wall 3.5 m high and a paved floor`);
      CUBIT();
      break;
    }
    case 'palace':
      P('Solomon spent thirteen years on his own house (1 Kings 7:1)');
      P('The House of the Forest of Lebanon, the Hall of Pillars, the Hall of the Throne, his own house, and a house for Pharaoh’s daughter (1 Kings 7:2 to 8)');
      P('All of costly stone cut to size, sawed with saws, within and without (1 Kings 7:9)');
      M('The places of the buildings, and every height but the first, are the model’s; the model draws three blocks and puts the Hall of the Throne in the same block as the Hall of Pillars');
      CUBIT();
      break;
    case 'building':
      if (s.n === 1) {
        P('100 cubits long, 50 wide and 30 high, built on rows of cedar pillars with cedar beams on the pillars (1 Kings 7:2)');
        P('Solomon’s shields of gold were put in it (1 Kings 10:17)');
        M('The model draws it as a block of stone with a row of cedar columns on its east front: it has no windows and no inside');
        M('Its place on the hill is the model’s');
      } else if (s.n === 2) {
        P('The Hall of Pillars was 50 cubits long and 30 wide, with a porch of pillars in front of it and a canopy before them (1 Kings 7:6)');
        P('The Hall of the Throne, the Hall of Judgment, where the king gave judgment, was finished with cedar from floor to rafters (1 Kings 7:7)');
        M('The text gives no height: the model draws the Hall of Pillars 50 by 30 cubits and 20 high, and does not draw the Hall of the Throne separately');
      } else {
        P('The king’s own house stood in another court, behind the hall, built the same way (1 Kings 7:8)');
        P('Solomon also built a house like it for Pharaoh’s daughter, whom he had married (1 Kings 7:8)');
        M('The text gives no size: the model draws one block, 50 by 50 cubits and 20 high, and does not draw the court behind the hall');
      }
      CUBIT();
      break;
    case 'inside':
      P('The nave, in front of the inner sanctuary, was 40 cubits long (1 Kings 6:17)');
      P('The inner sanctuary was 20 cubits long, 20 wide and 20 high, and overlaid with pure gold (1 Kings 6:20)');
      P('The priests brought the ark into the inner sanctuary, under the wings of the cherubim (1 Kings 8:6)');
      P('Ten lampstands of pure gold, five on the right and five on the left, stood before the inner sanctuary (1 Kings 7:49)');
      M('Where each piece stands is the model’s; the model closes the inner sanctuary with a ceiling at 20 cubits and leaves the 10 cubits above it empty');
      M('The golden table of 1 Kings 7:48 and the ten tables of 2 Chronicles 4:8 are not drawn');
      CUBIT();
      break;
    case 'item':
      if (s.n === 1) {
        P('20 cubits long, 20 wide and 20 high, built at the back of the house and overlaid with pure gold, with chains of gold drawn across before it (1 Kings 6:16 to 22)');
        P('Doors of olivewood closed its entrance (1 Kings 6:31)');
        M('The model draws a partition with a doorway about 4 cubits wide, and a ceiling at 20 cubits; the chains and the doors are not drawn');
      } else if (s.n === 2) {
        P('Two cherubim of olivewood, each 10 cubits high, overlaid with gold (1 Kings 6:23, 28)');
        P('Each wing was 5 cubits long: 10 cubits from the tip of one wing to the tip of the other (1 Kings 6:24)');
        P('A wing of one touched one wall, a wing of the other touched the other wall, and their other wings touched in the middle of the house (1 Kings 6:27)');
        P('They stood on their feet, facing the nave (2 Chronicles 3:13)');
        M('The text does not describe their bodies or faces: the model draws a plain body, a round head and two raised wings');
      } else if (s.n === 3) {
        P('The priests brought the ark into the inner sanctuary, under the wings of the cherubim (1 Kings 8:6)');
        P('The poles were so long that their ends were seen from the Holy Place, but not from outside (1 Kings 8:8)');
        P('Nothing was in the ark but the two tablets of stone (1 Kings 8:9)');
        P('The ark made at Sinai was 2.5 cubits long, 1.5 wide and 1.5 high (Exodus 25:10)');
        M('1 Kings gives no size for the ark: the model draws the one Exodus gives, and draws its poles short');
      } else if (s.n === 4) {
        P('An altar of cedar, overlaid with gold, belonged to the inner sanctuary (1 Kings 6:20, 22)');
        P('A golden altar is among the vessels made for the house (1 Kings 7:48)');
        M('The text gives no size: the model draws it 2 cubits square and 3 high, with four horns');
        M('It is usually taken to be the altar of incense; the text here does not say what was burned on it');
      } else {
        P('Ten lampstands of pure gold, five on the right and five on the left, before the inner sanctuary, with flowers, lamps and tongs of gold (1 Kings 7:49)');
        P('Five on the south side and five on the north (2 Chronicles 4:7)');
        M('The text gives no height or shape: the model draws each 4 cubits high, a stem with two arms and three lamps');
      }
      break;
    default:
      break;
  }
  return { title: label(s), lead, facts: f, hidden: !seen };
}

export const FOOT = 'A hologram of the 3D model, drawn from the sizes the text gives in cubits. Where the text is silent the model chooses, and says so: amber parts and amber measurements are the model’s own.';
export const foot = () => FOOT;
