// The parts of Machu Picchu that a visitor can select, and what the lesson says about each.
//
// A selection is null, or
//   { kind: 'site' }                         the whole citadel and its mountains, as a map in light (hologram only)
//   { kind: 'terraces' }                     the farmland terraces on the southern and eastern slopes
//   { kind: 'plaza' }                        the main plaza
//   { kind: 'sun' }                          the Temple of the Sun (the Torreón) and the rock under it
//   { kind: 'sacred' }, { kind: 'sacred', n }          the Sacred Plaza (n: 1 Temple of the Three Windows, 2 Main Temple, 3 Priest's House)
//   { kind: 'inti' }, { kind: 'inti', n }              the Intihuatana (n: 1 the carved stone, 2 its hill and stair)
//   { kind: 'residences' }, { kind: 'residences', n }  houses and compounds (n: 1 Royal Residence, 2 the compounds of the lower town, 3 the huts)
//   { kind: 'water' }, { kind: 'water', n }            the water supply (n: 1 the Stairway of the Fountains, 2 the canal)
//   { kind: 'ridge' }, { kind: 'ridge', n }            the mountain setting (n: 1 Huayna Picchu, 2 Machu Picchu Mountain, 3 the slopes and the forest)
//
// The numbers come from the published figures listed in the lesson's table, and from the model's own file
// (model/machu-picchu-parts.json, made from the same layout code as the pictures). Every fact says which it is: "published"
// (a source gives it) or "model" (the model had to choose it, or worked it out).

const SINGLES = { site: 'Machu Picchu', terraces: 'Farming terraces', plaza: 'The main plaza', sun: 'Temple of the Sun' };
const GROUPS = {
  sacred: { name: 'Sacred Plaza', members: ['Temple of the Three Windows', 'Main Temple', 'Priest’s House'] },
  inti: { name: 'Intihuatana', members: ['The Intihuatana stone', 'The hill and its stair'] },
  residences: { name: 'Houses and compounds', members: ['Royal Residence', 'Compounds of the lower town', 'Huts and gatehouses'] },
  water: { name: 'Water supply and fountains', members: ['Stairway of the Fountains', 'The canal'] },
  ridge: { name: 'Mountain setting', members: ['Huayna Picchu', 'Machu Picchu Mountain', 'Slopes and forest'] },
};
export const NAMES = { ...SINGLES, ...Object.fromEntries(Object.entries(GROUPS).map(([k, g]) => [k, g.name])) };

export const key = (s) => {
  if (!s) return '';
  return s.n ? `${s.kind}:${s.n}` : s.kind;
};
export const same = (a, b) => key(a) === key(b);

export function parse(text) {
  if (!text) return null;
  const [k, v] = text.split(':');
  if (SINGLES[k] && v === undefined) return { kind: k };
  const g = GROUPS[k];
  if (!g) return null;
  if (v === undefined) return { kind: k };
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= g.members.length ? { kind: k, n } : null;
}

export function label(s) {
  if (!s) return '';
  if (SINGLES[s.kind]) return SINGLES[s.kind];
  const g = GROUPS[s.kind];
  return s.n ? g.members[s.n - 1] : g.name;
}

// The ID map's codes: red the part (1 terraces, 2 plaza, 3 sun, 4 Sacred Plaza, 5 Intihuatana, 6 residences, 7 water, 8 ridge),
// green the sub-part, blue which one of several. Every pair (red, green) that the map can hold, and the largest blue:
const GREEN = { 1: 2, 2: 1, 3: 3, 4: 4, 5: 2, 6: 3, 7: 2, 8: 3 };
const BLUE = 6;

/** Can the ID map hold this (red, green, blue)? The viewer distrusts a map with any other value: some browsers add noise to what a canvas gives back. */
export const isCode = (r, g, b) => (r === 0 && g === 0 && b === 0) || (r >= 1 && r <= 8 && g >= 1 && g <= GREEN[r] && b >= 0 && b <= BLUE);

const KIND = { 1: 'terraces', 2: 'plaza', 3: 'sun', 4: 'sacred', 5: 'inti', 6: 'residences', 7: 'water', 8: 'ridge' };

/** The selection that the ID map's code stands for: red is the part, green the member of a group (the Sacred Plaza's own floor is the whole group). */
export function fromCode(r, g, b) {
  const kind = KIND[r];
  if (!kind) return null;
  const grp = GROUPS[kind];
  if (!grp) return { kind };
  return g >= 1 && g <= grp.members.length ? { kind, n: g } : { kind };
}

/** The code (red, green, blue of the ID map, 0 for "any") that a selection lights up in the picture. The whole site lights nothing: the whole picture is the site. */
export function codeOf(s) {
  if (!s || s.kind === 'site') return { r: 0, g: 0, b: 0 };
  const r = Number(Object.keys(KIND).find((k) => KIND[k] === s.kind));
  return { r, g: s.n || 0, b: 0 };
}

/**
 * Where the look-around turns when a part is chosen from the controls. Most parts turn to the middle of their own pixels in the map. The
 * mountains run all the way round the picture, so their middle is nowhere in particular: the group turns to Huayna Picchu, the peak
 * behind the town, and "the slopes and the forest" (which is everything else, all round) stays where the view is. The whole group
 * and the slopes still light up wherever they are in view.
 */
export const turnCode = (s) => {
  if (!s || s.kind !== 'ridge') return null;
  if (!s.n) return { r: 8, g: 1, b: 0 };
  return s.n === 3 ? false : null;
};

/**
 * The stepper under the view: null when there is nothing to step through, else the text to show, the selection before and
 * after this one, and the one "up" goes to. A group steps through its own members.
 */
export function nav(s) {
  if (!s || !GROUPS[s.kind]) return null;
  const members = GROUPS[s.kind].members;
  const N = members.length;
  if (!s.n) return { text: `${N} parts`, prev: { kind: s.kind, n: N }, next: { kind: s.kind, n: 1 }, up: null };
  return { text: `${s.n} of ${N}`, prev: { kind: s.kind, n: (s.n + N - 2) % N + 1 }, next: { kind: s.kind, n: s.n % N + 1 }, up: { kind: s.kind } };
}

/** Does the button for chip (a selection) show as pressed when s is selected? And is s one of the members of what the chip stands for? */
export const chipOn = (chip, s) => Boolean(s) && same(chip, s);
export const chipParent = (chip, s) => Boolean(s) && !chip.n && chip.kind === s.kind && Boolean(s.n);

const LEAD = {
  site: 'Machu Picchu sits on a saddle between two mountains, Huayna Picchu and Machu Picchu Mountain, high above the Urubamba River in the Peruvian Andes. The Inca built it in the fifteenth century, on terraces cut into the slopes: farmland to the south, the town to the north, and a long open plaza that divides the town in two.',
  terraces: 'Stepped retaining walls created usable ground on the steep slopes. Drainage and soil stewardship helped protect the built landscape. Under each terrace, layers of stone, gravel and sand carried the rain away, so the walls did not burst.',
  plaza: 'Open space organized the settlement between groups of buildings. Subsurface studies suggest that the plaza was modified over time.',
  sun: 'A curved masonry enclosure associated with the Sun and ceremonial activity incorporates natural rock into its architecture. A chamber beneath it is usually called the Royal Tomb.',
  sacred: 'The Main Temple and the Temple of the Three Windows are prominent stone buildings around this ceremonial area, which is open on one side to the valley.',
  inti: 'The carved stone is often interpreted in relation to solar observation and ritual. Its precise original functions should not be treated as settled.',
  residences: 'Stone-built rooms and enclosed compounds accommodated people and activities in the settlement.',
  water: 'A spring supplied a gravity-fed canal and sixteen principal fountains documented by engineering studies.',
  ridge: 'The site sits at approximately 2,430 m elevation, on a ridge between Machu Picchu and Huayna Picchu above the Urubamba River.',
};
const MEMBER_LEAD = {
  'sacred:1': 'The Temple of the Three Windows has a long wall with three large trapezoidal windows that look east, over the main plaza.',
  'sacred:2': 'The Main Temple has three walls and an open front, on the north side of the Sacred Plaza in the model.',
  'sacred:3': 'Beside the Main Temple stands a smaller building, often called the Priest’s House or the Sacristy.',
  'inti:1': 'The Intihuatana is a carved granite stone on a platform at the top of its hill, the highest ground of the town.',
  'inti:2': 'The stone stands on a hill built as three terraces, with a stair of stones that stick out of the walls.',
  'residences:1': 'The Royal Residence is a compound of finely built houses round a courtyard, in the upper sector beside the Temple of the Sun.',
  'residences:2': 'The lower town was a maze of compounds: houses round courtyards, joined by narrow lanes and stairs.',
  'residences:3': 'Small thatched huts: the Guardhouse at the top of the terraces, which every visitor knows, and a gate house on the path to Huayna Picchu.',
  'water:1': 'The Stairway of the Fountains is a flight of sixteen stone fountains, each filling the next as the water falls down the town.',
  'water:2': 'The canal is a narrow stone-lined channel that carried spring water, by gravity alone, to the first fountain.',
  'ridge:1': 'Huayna Picchu is the steep peak behind the town that appears in most photographs of Machu Picchu.',
  'ridge:2': 'Machu Picchu Mountain rises on the other side of the saddle, to the south, higher than Huayna Picchu.',
  'ridge:3': 'The mountain slopes round the town are covered in cloud forest, with bare granite where they are too steep for trees.',
};

const r0 = (x) => Math.round(x);
const fmt = (x, d = 1) => (Math.round(x * 10 ** d) / 10 ** d).toString();

/** What to show for a selection: { title, lead, facts: [{ kind: 'published' | 'model', text }], hidden }. */
export function describe(s, info, lesson, seen = true) {
  if (!s) return null;
  const f = [];
  const P = (text) => f.push({ kind: 'published', text });
  const M = (text) => f.push({ kind: 'model', text });
  const k = key(s);
  let lead = MEMBER_LEAD[k] || LEAD[s.kind] || '';
  const W = (info && info.water) || { length: 55.4, fall: 20, fountains: 16 };
  const PL = (info && info.plaza) || { size: [44, 110], upper_step: 1.3 };
  const SUN = (info && info.sun) || { r_out: 4.6, height: 5.8 };
  const group = !s.n;
  switch (s.kind) {
    case 'site':
      P('About 2,430 m above sea level, on a saddle between Machu Picchu Mountain and Huayna Picchu');
      P('The farmland (agricultural sector) lies to the south of the town, and the main plaza divides the town into an upper sector, Hanan, to the west and a lower sector, Hurin, to the east');
      P('About 180 buildings, by one guide’s count');
      P('Built for the Inca ruler Pachacuti and used for about a century until the Spanish conquest; radiocarbon dates put its start about 1420');
      M(`The model draws about ${info && info.buildings ? info.buildings : 55} of the buildings, in the right neighbourhoods but not on their true plots: no plan I could read gives them`);
      M('The mountains and the gorge are real ground, from NASA elevation data; the citadel on the saddle is the model’s reconstruction');
      break;
    case 'terraces':
      P('Sources count hundreds of terraces: more than 300 giving nearly 6 hectares of farmland in one, about 700 in another');
      P('About 130 drainage holes were counted in the walls; layers of gravel and sand under the terraces carried rain away');
      P('The stone walls lean back at a batter of about 10%');
      M(`Each step of the model’s terraces is ${fmt(info && info.terraces ? info.terraces.step : 2.8)} m high, cut along the contours of the real slope in the elevation data`);
      M('The walls lean back more than the published 10%, so that they show in the pictures; how many there are, and where they run, are the model’s');
      M('The storehouses and the llamas are the model’s: the sources only say that small dwellings and storehouses stood in the farmland');
      break;
    case 'plaza':
      P('The main plaza divides the town into an upper sector (Hanan) to the west and a lower sector (Hurin) to the east');
      P('Machu Picchu has several plazas, built on more than one level; a 2023 survey with ground-penetrating radar found that the main plaza was altered over time');
      M(`The model’s plaza is about ${r0(PL.size[0])} m by ${r0(PL.size[1])} m, in two levels ${fmt(PL.upper_step)} m apart: no source I could read gives its size`);
      M('Its grass is the model’s; llamas keep it short today');
      break;
    case 'sun':
      P('A curved wall of fine masonry built over a natural rock, with two trapezoidal windows');
      P('One window faces about 65° (north-east) and the other about 132° (south-east); these bearings come from the caption of an early photograph, so take them with care');
      P('An inner rock platform is about 1.2 m by 2.7 m, and at the June solstice sunrise a ray through the east window is reported to light a stone inside');
      M('Worked out for Machu Picchu’s latitude, the June solstice sun rises at about 66°, close to the first window’s direction');
      M(`The wall’s size, about ${r0(SUN.r_out * 2)} m across and ${fmt(SUN.height)} m high, is the model’s: no source I could read gives it`);
      M('The Royal Tomb below it is a simple room here, and the rock is the model’s drawing');
      break;
    case 'sacred':
      if (group) {
        P('The Sacred Plaza has important buildings on three of its sides');
        P('It lies in the upper sector, Hanan, west of the main plaza');
        P('One of its buildings, the Temple of the Three Windows, has three large trapezoidal windows facing east');
        M('Which building stands on which side of the plaza is the model’s choice: the sources I could read do not agree about compass directions');
      } else if (s.n === 1) {
        P('Three large trapezoidal windows in a wall of polygonal masonry, facing east');
        P('Dated to the 1450s to 1460s; some researchers think there were once five windows');
        M('Each window is about 1.35 m wide at the sill, narrowing to 1 m at the top, and 1.7 m tall; the wall is about 12 m long: all the model’s sizes');
      } else if (s.n === 2) {
        P('The Main Temple is one of the prominent stone buildings round the Sacred Plaza');
        M('Its three walls, its size and the niches in its back wall are the model’s drawing: I could not find a published plan');
      } else {
        P('A guide describes the building next to the Main Temple as having many well-carved niches, perhaps for storing ceremonial objects');
        M('The model puts it on the south side of the plaza, with its door to the court; its niches are not drawn');
      }
      break;
    case 'inti':
      P('Carved into the bedrock at the top of its hill; an upright column leans 13° to the north from a slightly tilted top');
      P('About 1.8 m tall (one comparison site gives this; I could not confirm it)');
      P('Chipped in 2000 when a crane fell during a filming; what it was for (a sundial, an observatory, a ritual stone) is still argued');
      M(`The model’s hill is three terraces, its top about ${r0(info && info.intihuatana ? info.intihuatana.rings[2].z : 14)} m above the main plaza, with a stair of projecting stones: the sources give no size`);
      break;
    case 'residences':
      if (group) {
        P('About 180 buildings, by one guide’s count');
        P('Houses were roofed with ichu grass on wooden frames at a steep pitch of 45° to 60°; doors, windows and niches were trapezoidal');
        M(`The model draws about ${info && info.buildings ? info.buildings : 55} of the buildings; most are roofless walls, as the ruins stand today, and a few have thatch`);
        M('Their places, sizes and plans are the model’s');
      } else if (s.n === 1) {
        P('The upper sector, Hanan, held the Royal Residence, the Temple of the Sun, the Sacred Plaza and the Intihuatana (one study)');
        M('Its size and plan, and the way it sits on a raised platform, are the model’s');
      } else if (s.n === 2) {
        P('The lower sector, Hurin, held the Sacred Rock, the Group of the Three Gates, the Acllahuasi, the Group of the Condor and the fountains (one study)');
        M('The model draws six compounds, east, north and south of the plaza; where each stands, and what it holds, is the model’s choice');
      } else {
        P('Roofs of ichu grass on wooden frames, with stone pegs in the gables to hold the thatch');
        M('The sources I could read say nothing about the Guardhouse or the gate house, so their size and place are the model’s');
      }
      break;
    case 'water':
      if (group || s.n === 2) {
        P('A canal about 749 m long carried spring water to the town, falling about 3% on average');
        P('Its channel was about 13 cm wide and 12 cm deep');
      }
      if (group || s.n === 1) {
        P('Sixteen fountains in a flight, a cascade about 55 m long falling about 20 m; the fountain walls were about 1.2 m high');
        P('A second series of fountains, on the east side of the ridge and fed by groundwater, was found in 1998');
        M(`The model’s stairway is ${fmt(W.length)} m long with ${W.fountains} fountains, falling ${fmt(W.fall, 0)} m; where it runs is the model’s choice`);
      }
      if (group || s.n === 2) {
        M('The model draws the canal 0.5 m wide, four times the published width, so that it can be seen; its route is the model’s');
      }
      break;
    case 'ridge':
      P('About 2,430 m above sea level at the town');
      if (group || s.n === 1) P('Huayna Picchu rises to 2,693 m, about 260 m above the town (other sources give 2,720 m)');
      if (group) P('The cliffs fall 450 to 600 m to the Urubamba River (sources differ)');
      if (group || s.n === 1) M('The elevation data smooths narrow peaks and gives Huayna Picchu only 2,585 m, so the model raises it by about 120 m to the published height');
      if (s.n === 2) M('Its height, about 3,000 m, is what the elevation data gives: I could not confirm a published figure');
      M('The mountains and the gorge are real ground, from NASA elevation data (SRTM, about 30 m); the forest, the bare granite, the snow on the far peaks and the mist are the model’s');
      break;
    default:
      break;
  }
  return { title: label(s), lead, facts: f, hidden: !seen };
}

export const FOOT = 'A hologram of the 3D model, drawn from published dimensions. Where sources differ, the table below the lesson says so. Amber parts and amber measurements are the model’s own.';
export const foot = () => FOOT;
